// ============================================================
//  OVAL OFFICE FOOTBALL — simulation engine
//  Field coords during a play: x = yards from the OFFENSE's own goal line (offense attacks +x),
//  y = 0..W across.  Goal lines at 0 and L.  End zones are EZ deep.
// ============================================================
'use strict';

const L = 60, W = 26, EZ = 8, MIDY = 13;
const DT = 1 / 60;

const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const pick = a => a[(Math.random() * a.length) | 0];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const dist = (a, b) => hyp(a.x - b.x, a.y - b.y);
function gauss() { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2832 * v); }
function fmt(s, o) { return s.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? ''); }

// ---------- lineup helpers ----------
const POS_SCORE = {
  QB: s => s.arm * 3 + s.agl * 0.5 + s.spd * 0.3,
  RB: s => s.spd * 1.4 + s.agl * 1.5 + s.str * 0.7 + s.hnd * 0.3,
  WR1: s => s.spd * 1.5 + s.hnd * 1.6 + s.agl * 0.4,
  WR2: s => s.spd * 1.5 + s.hnd * 1.6 + s.agl * 0.4,
  TE: s => s.hnd * 1.2 + s.str * 1.2 + s.spd * 0.4,
  OL1: s => s.str * 2 + s.tkl * 0.2,
  OL2: s => s.str * 2 + s.tkl * 0.2,
  DL1: s => s.str * 1.4 + s.tkl * 1.3,
  DL2: s => s.str * 1.4 + s.tkl * 1.3,
  LB1: s => s.tkl * 1.5 + s.spd * 0.8 + s.str * 0.6,
  LB2: s => s.tkl * 1.5 + s.spd * 0.8 + s.str * 0.6,
  CB1: s => s.spd * 1.6 + s.hnd * 0.8 + s.tkl * 0.6 + s.agl * 0.3,
  CB2: s => s.spd * 1.6 + s.hnd * 0.8 + s.tkl * 0.6 + s.agl * 0.3,
  S: s => s.spd * 1.1 + s.tkl * 1.1 + s.hnd * 0.6,
};
function autoLineup(roster) {
  const assign = (order) => {
    const left = roster.slice(), out = {};
    for (const pos of order) {
      let best = 0, bv = -1;
      left.forEach((id, i) => { const v = POS_SCORE[pos](PRES_BY_ID[id].s); if (v > bv) { bv = v; best = i; } });
      out[pos] = left.splice(best, 1)[0];
    }
    return out;
  };
  return { off: assign(['QB', 'RB', 'WR1', 'WR2', 'TE', 'OL1', 'OL2']), def: assign(['CB1', 'LB1', 'DL1', 'S', 'CB2', 'LB2', 'DL2']) };
}
function teamRating(roster) {
  let t = 0; for (const id of roster) { const s = PRES_BY_ID[id].s; t += s.spd + s.arm + s.hnd + s.agl + s.str + s.tkl; }
  return t / roster.length / 6;
}

const DIFF = {
  rookie: { react: 0.42, spd: 0.92, tkl: -0.12, qb: 0.55, catchHelp: 0.12, cpuCatch: -0.06 },
  varsity: { react: 0.24, spd: 1.0, tkl: 0, qb: 0.8, catchHelp: 0.04, cpuCatch: 0 },
  allpro: { react: 0.12, spd: 1.06, tkl: 0.08, qb: 1.0, catchHelp: 0, cpuCatch: 0.05 },
};

// ============================================================
class Game {
  constructor(opt) {
    this.opt = opt;
    this.field = FIELDS.find(f => f.id === opt.field) || FIELDS[0];
    this.qLen = (opt.qLen || 2) * 60;
    this.diff = DIFF[opt.difficulty || 'varsity'];
    this.ctrl = opt.ctrls || ['human', 'cpu'];          // 'human' | 'cpu' | 'remote'
    this.teams = opt.teams.map((t, i) => ({
      ...t, idx: i, score: 0, powers: [], earned: new Set(), lineup: t.lineup || autoLineup(t.roster),
      stats: { rush: 0, pass: 0, first: 0, to: 0, sacks: 0, plays: 0 }, consecFirst: 0, qScores: [0, 0, 0, 0, 0],
    }));
    this.pstats = {};   // key `${team}:${presId}` -> stats
    this.quarter = 1; this.clock = this.qLen;
    this.events = []; this.evId = 1;
    this.ents = []; this.ball = null;
    this.input = [this.blankInput(), this.blankInput()];
    this.sel = [null, null];
    this.calls = [null, null];
    this.phase = 'coin'; this.phaseT = 0; this.t = 0;
    this.ot = null; this.over = false;
    this.camX = 30; this.bubble = null; this.fxList = [];
    this.timeScale = 1;
    // coin toss: random team receives
    this.receiveFirst = Math.random() < 0.5 ? 0 : 1;
    this.kickTeam = 1 - this.receiveFirst;
    this.poss = this.receiveFirst;
    this.ballOn = 12; this.down = 1; this.toGo = 10;
    this.driveFirsts = 0; this.drivePlays = 0;
    this.emit({ k: 'coin', team: this.receiveFirst });
    this.phaseT = 2.2;
  }
  blankInput() { return { mx: 0, my: 0, act: false, alt: false, thr: -1, hike: false }; }
  emit(e) { e.id = this.evId++; e.at = this.t; this.events.push(e); if (this.events.length > 60) this.events.shift(); }
  ann(key, o = {}) { const line = fmt(pick(ANN[key]), o); this.emit({ k: 'ann', text: line, who: 'sunny' }); }
  chuck() {
    const r = Math.random();
    if (r < 0.12) this.emit({ k: 'ann', text: pick(ANN.chuck), who: 'chuck' });
    else if (r < 0.2 && this.ents.length) { const e = pick(this.ents); this.emit({ k: 'ann', text: 'Fun fact, Sunny: ' + e.P.short + '? ' + e.P.bio, who: 'chuck' }); }
  }
  ps(team, id) { const k = team + ':' + id; return this.pstats[k] || (this.pstats[k] = { team, id, rush: 0, rec: 0, pass: 0, tkl: 0, sack: 0, int: 0, td: 0 }); }
  isHuman(t) { return this.ctrl[t] !== 'cpu'; }
  off() { return this.teams[this.poss]; }
  def() { return this.teams[1 - this.poss]; }

  // ------------------------------------------------------------ main step
  step(dt) {
    this.t += dt;
    if (this.over) return;
    switch (this.phase) {
      case 'coin': if ((this.phaseT -= dt) <= 0) this.startKickoff(this.kickTeam); break;
      case 'call': this.stepCall(dt); break;
      case 'presnap': this.stepPresnap(dt); break;
      case 'meter': this.stepMeter(dt); break;
      case 'live': this.stepLive(dt); break;
      case 'post': this.stepPost(dt); break;
      case 'pat': this.stepPat(dt); break;
      case 'break': if ((this.phaseT -= dt) <= 0) this.afterBreak(); break;
      case 'fgflight': this.stepFG(dt); break;
    }
    if (this.bubble && (this.bubble.t -= dt) <= 0) this.bubble = null;
    this.fxList = this.fxList.filter(f => (f.t -= dt) > 0);
    // camera
    const target = this.ball ? this.ballPos().x : this.ballOn;
    this.camX += (target - this.camX) * Math.min(1, dt * 4);
    for (const i of [0, 1]) { const inp = this.input[i]; inp.act = inp.alt = inp.hike = false; inp.thr = -1; }
  }

  // ------------------------------------------------------------ play calling
  enterCall() {
    this.phase = 'call'; this.calls = [null, null]; this.phaseT = 0;
    this.ents = []; this.ball = null;
    this.setupFormationPreview();
    for (const t of [0, 1]) if (!this.isHuman(t)) this.calls[t] = this.cpuCall(t);
    this.emit({ k: 'call' });
  }
  submitCall(t, call) { if (this.phase === 'call' || this.phase === 'pat') this.calls[t] = call; }
  stepCall(dt) {
    this.phaseT += dt;
    if (this.opt.callTimeout && this.phaseT > this.opt.callTimeout) for (const t of [0, 1]) if (!this.calls[t]) this.calls[t] = this.cpuCall(t);
    if (this.calls[0] && this.calls[1]) {
      const oc = this.calls[this.poss], dc = this.calls[1 - this.poss];
      // special teams
      if (oc.special === 'punt') return this.startPunt();
      if (oc.special === 'fg') return this.startFG(false);
      // instant powers
      if (oc.power && POWERS[PRES_BY_ID[oc.power].power].type === 'instant') return this.instantPower(oc.power);
      this.setupScrimmage(oc, dc);
    }
  }
  availablePowers(t, side) {
    return this.teams[t].powers.filter(p => !p.used && POWERS[PRES_BY_ID[p.id].power].side === side);
  }
  cpuCall(t) {
    const isOff = t === this.poss, T = this.teams[t], me = T.score, them = this.teams[1 - t].score;
    const late = this.quarter >= 4 && this.clock < 60;
    if (this.conversion) { // 2-pt try
      if (isOff) return { play: pick(OFF_PLAYS.filter(p => ['slants', 'dive', 'cross', 'sneak'].includes(p.id))).id, flip: Math.random() < 0.5 };
      return { play: 'goal' };
    }
    if (isOff) {
      const fgDist = L - this.ballOn + 7;
      if (this.down === 4) {
        const desperate = late && me < them;
        const goForIt = desperate || (this.toGo <= 2 && this.ballOn > 28) || (this.toGo <= 1 && this.ballOn > 20);
        if (!goForIt) {
          if (fgDist <= 46 && !(late && them - me > 3)) return { special: 'fg' };
          if (!(late && me < them)) return { special: 'punt' };
        }
      }
      // powers
      const pows = this.availablePowers(t, 'O');
      let power = null;
      if (pows.length) {
        const urgency = (this.down >= 3 ? 0.45 : 0.14) + (this.ballOn > 45 ? 0.25 : 0) + (late ? 0.4 : 0);
        if (Math.random() < urgency) {
          const p = pick(pows); const pw = POWERS[PRES_BY_ID[p.id].power];
          if (pw.type === 'instant') { if (this.toGo >= 4 || pw.name === 'Louisiana Purchase') power = p.id; }
          else power = p.id;
        }
      }
      let kind;
      if (power) { const ty = POWERS[PRES_BY_ID[power].power].type; if (ty === 'instant') return { power, play: 'dive' }; if (ty === 'run' || ty === 'pass') kind = ty; }
      if (!kind) {
        let passP = this.toGo >= 8 ? 0.72 : this.toGo <= 2 ? 0.3 : 0.5;
        if (late && me < them) passP = 0.85;
        kind = Math.random() < passP ? 'pass' : 'run';
      }
      let pool = OFF_PLAYS.filter(p => p.kind === kind);
      if (kind === 'pass') {
        if (this.toGo >= 12 || (late && me < them && this.ballOn < 35)) pool = pool.filter(p => ['post', 'bomb', 'cross', 'pa', 'flea'].includes(p.id));
        else if (this.toGo <= 4) pool = pool.filter(p => ['slants', 'screen', 'curl', 'cross'].includes(p.id));
        if (this.ballOn > 52) pool = pool.filter(p => !['bomb'].includes(p.id));
      }
      if (kind === 'run' && this.toGo <= 1 && Math.random() < 0.5) pool = OFF_PLAYS.filter(p => p.id === 'sneak' || p.id === 'dive');
      if (!pool.length) pool = OFF_PLAYS.filter(p => p.kind === kind);
      return { play: pick(pool).id, flip: Math.random() < 0.5, power };
    } else {
      let id;
      if (this.toGo >= 12) id = pick(['zone', 'safety', 'man']);
      else if (this.toGo <= 2) id = pick(['goal', 'blitz', 'man']);
      else id = pick(['man', 'zone', 'blitz', 'contain', 'safetyblitz', 'man']);
      if (late && them < me && this.ballOn < 40) id = 'safety';
      const pows = this.availablePowers(t, 'D');
      let power = null;
      if (pows.length && Math.random() < (this.down >= 3 ? 0.45 : 0.18) + (this.ballOn > 45 ? 0.2 : 0)) power = pick(pows).id;
      return { play: id, power };
    }
  }

  // ------------------------------------------------------------ entities
  mkEnt(t, id, role, x, y) {
    const P = PRES_BY_ID[id], s = P.s;
    return {
      uid: (this._uid = (this._uid || 0) + 1), t, id, P, s, role, x, y, vx: 0, vy: 0,
      spd: (4.6 + s.spd * 0.52), acc: 17 + s.agl * 1.3, r: 0.48 * (P.look.body || 1),
      down: 0, fallen: false, eng: null, engT: 0, engCd: 0, juke: 0, jukeCd: 0, dive: 0, diveCd: 0, tkCd: 0,
      route: null, ri: 0, assign: null, anim: Math.random() * 10, face: t === this.poss ? 1 : -1, scale: 1, fx: {},
      slow: 0, boat: false,
    };
  }
  setupFormationPreview() {
    // show both teams lined up while calling plays (purely visual)
    const los = this.conversion ? L - 3 : this.ballOn; this.los = los;
    const O = this.off(), D = this.def();
    this.ents = [];
    for (const pos of OFF_POS) { const f = OFF_FORMATION[pos]; const e = this.mkEnt(this.poss, O.lineup.off[pos], pos, los + f[0], MIDY + f[1]); this.ents.push(e); }
    for (const pos of DEF_POS) { const f = DEF_FORMATION[pos]; const e = this.mkEnt(1 - this.poss, D.lineup.def[pos], pos, Math.min(los + f[0], L + EZ - 1), MIDY + f[1]); e.face = -1; this.ents.push(e); }
    this.ball = { st: 'held', h: this.ents[0], x: los, y: MIDY, z: 0 };
  }

  setupScrimmage(oc, dc) {
    const O = this.off(), D = this.def();
    const play = OFF_PLAYS.find(p => p.id === oc.play) || OFF_PLAYS[0];
    const dplay = DEF_PLAYS.find(p => p.id === dc.play) || DEF_PLAYS[0];
    const flip = oc.flip ? -1 : 1;
    const los = this.conversion ? L - 3 : this.ballOn;
    this.los = los; this.fdLine = Math.min(L, los + this.toGo);
    this.play = { off: play, def: dplay, flip, kind: play.kind, t: 0, thrown: false, carrierSet: false, crossed: false, oPower: null, dPower: null, maxX: los, startX: los, isReturn: false, special: null };
    // power swaps
    const offLine = { ...O.lineup.off }, defLine = { ...D.lineup.def };
    const usePower = (team, id, side) => {
      const p = team.powers.find(q => q.id === id && !q.used); if (!p) return null;
      p.used = true; const key = PRES_BY_ID[id].power; return { id, key, pw: POWERS[key] };
    };
    if (oc.power) this.play.oPower = usePower(O, oc.power, 'O');
    if (dc.power) this.play.dPower = usePower(D, dc.power, 'D');
    const swapIn = (line, id, pos) => { const cur = Object.keys(line).find(k => line[k] === id); if (cur && cur !== pos) { const tmp = line[pos]; line[pos] = id; line[cur] = tmp; } };
    const op = this.play.oPower;
    if (op) {
      if (['delaware', 'jemmy'].includes(op.key) && play.kind === 'run') swapIn(offLine, op.id, play.carrier);
      if (op.key === 'teflon') { if (play.kind === 'run') swapIn(offLine, op.id, play.carrier); else swapIn(offLine, op.id, 'QB'); }
      if (op.key === 'moonshot' || op.key === 'fireside') swapIn(offLine, op.id, 'QB');
    }
    const dp = this.play.dPower;
    if (dp) {
      if (dp.key === 'bathtub') swapIn(defLine, dp.id, 'DL1');
      if (dp.key === 'surrender') swapIn(defLine, dp.id, 'LB1');
    }
    this.ents = [];
    const byRole = this.byRole = {};
    for (const pos of OFF_POS) {
      const f = OFF_FORMATION[pos];
      const e = this.mkEnt(this.poss, offLine[pos], pos, los + f[0], MIDY + f[1] * flip);
      const r = play.routes[pos];
      if (r) e.route = r.map(([dx, dy]) => ({ x: clamp(e.x + dx, -EZ + 1, L + EZ - 1), y: clamp(e.y + dy * flip, 1, W - 1) }));
      e.blocker = play.block.includes(pos);
      e.face = 1; this.ents.push(e); byRole[pos] = e;
    }
    for (const pos of DEF_POS) {
      const f = DEF_FORMATION[pos];
      let dx = f[0];
      if (dplay.id === 'goal') dx = Math.min(dx, pos === 'S' ? 5 : 3.5);
      if (dplay.id === 'safety' && (pos.startsWith('CB') || pos === 'S')) dx += 3;
      const x = Math.min(los + dx, L + EZ - 1.5);
      const e = this.mkEnt(1 - this.poss, defLine[pos], pos, x, MIDY + f[1]);
      e.assign = dplay.a[pos]; e.face = -1; this.ents.push(e); byRole[pos] = e;
      // man coverage lines up across from his man
      if (e.assign && e.assign.startsWith('man:')) { const m = byRole[e.assign.slice(4)]; if (m) { e.y = clamp(m.y, 1, W - 1); e.x = Math.min(Math.max(los + (pos.startsWith('CB') ? 3.5 : 4.5), m.x + 3.5), L + EZ - 1.5); } }
    }
    // effects on players
    if (op && op.key === 'jemmy') { const c = byRole[play.carrier]; if (c) { c.fx.jemmy = 1; } }
    if (dp && dp.key === 'bathtub') { const tf = byRole.DL1; tf.fx.giant = 1; tf.r *= 1.8; tf.y = MIDY; }
    if (dp && dp.key === 'surrender') { const g = byRole.LB1; g.fx.horse = 1; }
    this.ball = { st: 'held', h: byRole.QB, x: byRole.QB.x, y: byRole.QB.y, z: 0.9 };
    this.carrier = null;
    // human selection
    for (const t of [0, 1]) {
      if (!this.isHuman(t)) { this.sel[t] = null; continue; }
      if (t === this.poss) this.sel[t] = byRole.QB;
      else this.sel[t] = byRole[this.opt.defSel || 'LB1'] || byRole.LB1;
    }
    this.phase = 'presnap'; this.phaseT = 0;
    this.emit({ k: 'presnap', off: play.id, def: dplay.id });
    if (!this.play.oPower && !this.play.dPower && Math.random() < 0.3) { const e = pick(this.ents); this.bubble = { uid: e.uid, text: Math.random() < 0.3 ? pick(e.P.quotes) : pick(TRASH_TALK), t: 1.3 }; }
    if (op) this.announcePower(op, this.poss);
    if (dp) this.announcePower(dp, 1 - this.poss);
  }
  announcePower(p, team) {
    this.emit({ k: 'power', team, pid: p.id, key: p.key, name: p.pw.name });
    this.ann('power', { power: p.pw.name });
    const P = PRES_BY_ID[p.id];
    const e = this.ents.find(x => x.id === p.id && x.t === team);
    if (e) this.say(e, pick(P.quotes), 2.5);
  }
  say(e, text, t = 2.2) { this.bubble = { uid: e.uid, text, t }; this.emit({ k: 'quote', pid: e.id, text, big: t >= 2 }); }

  stepPresnap(dt) {
    this.phaseT += dt;
    for (const e of this.ents) e.anim += dt * 0.5;
    const o = this.poss;
    const humanOff = this.isHuman(o);
    // defensive human can shuffle his selected defender pre-snap
    const dt_ = 1 - o;
    if (this.isHuman(dt_) && this.sel[dt_]) {
      const inp = this.input[dt_], e = this.sel[dt_];
      e.y = clamp(e.y + inp.my * 6 * dt, 1, W - 1);
      e.x = clamp(e.x + inp.mx * 6 * dt, this.los + 1, L + EZ - 1);
      if (inp.alt) this.cycleSel(dt_);
    }
    const minWait = (this.play.oPower || this.play.dPower) ? 1.7 : 0.25;  // let the power-play splash play out
    const autoHike = humanOff ? (this.input[o].hike || this.input[o].act || this.phaseT > 12) : this.phaseT > Math.max(1.1, minWait + 0.4);
    if (autoHike && this.phaseT > minWait) this.snap();
  }
  cycleSel(t) {
    const defs = this.ents.filter(e => e.t === t);
    const i = defs.indexOf(this.sel[t]);
    this.sel[t] = defs[(i + 1) % defs.length];
  }
  snap() {
    this.phase = 'live'; this.play.t = 0; this.playNo = (this.playNo || 0) + 1;
    this.emit({ k: 'sfx', s: 'hike' });
    this.chuck();
    const op = this.play.oPower, dp = this.play.dPower;
    // timed effects
    this.fx = {};
    if (op) this.fx[op.key] = op.pw.dur || 4;
    if (dp) this.fx[dp.key] = dp.pw.dur || 4;
    if (this.fx.wall) for (const e of this.ents) if (e.t !== this.poss && (e.role === 'DL1' || e.role === 'DL2' || e.role === 'LB1' || e.role === 'LB2')) { e.down = 1.6 + rnd(0, 0.5); e.fallen = true; this.burst(e.x, e.y, 'brick'); }
    if (this.fx.icecream) { this.fxList.push({ k: 'truck', t: 4.2, x0: this.los + 8, y: -1 }); }
    if (this.fx.peanut) { const pts = []; for (let i = 0; i < 40; i++) pts.push([this.los + rnd(-8, 18), rnd(1, W - 1)]); this.fxList.push({ k: 'peanuts', t: 8, pts }); }
    if (this.fx.points) this.fxList.push({ k: 'flash', t: 1.0 });
  }
  burst(x, y, k) { this.fxList.push({ k: 'burst', kind: k, x, y, t: 0.7 }); }

  // ------------------------------------------------------------ LIVE PLAY
  stepLive(dt) {
    const pl = this.play; pl.t += dt;
    if (this.fx) for (const k in this.fx) { this.fx[k] -= dt; if (this.fx[k] <= 0) delete this.fx[k]; }
    if (!pl.isReturn && !this.conversion && !this.ot) this.clock = Math.max(0, this.clock - dt);

    // play-type scripted events
    if (!pl.isReturn && pl.kind === 'run' && !pl.carrierSet && this.ball.st === 'held') {
      const c = this.byRole[pl.off.carrier];
      if (pl.off.carrier === 'QB') { if (pl.t > 0.15) this.setCarrier(c); }
      else if (pl.t > 0.25 && (dist(c, this.ball.h) < 1.7 || pl.t > 1.0)) { this.handoff(c); }
    }
    if (!pl.isReturn && pl.kind === 'pass' && pl.off.fake && pl.t < 0.8) { pl.faking = true; } else pl.faking = false;
    if (!pl.isReturn && pl.off.flicker) {
      if (!pl.flick1 && pl.t > 0.25) { pl.flick1 = true; this.giveBall(this.byRole.RB); pl.faking = true; }
      if (pl.flick1 && !pl.flick2 && pl.t > 0.85 && this.ball.st === 'held' && this.ball.h === this.byRole.RB) { pl.flick2 = true; this.throwBall(this.byRole.RB, this.byRole.QB, { toss: true }); }
      if (pl.t < 1.1) pl.faking = true;
    }

    // human input
    for (const t of [0, 1]) if (this.isHuman(t)) this.humanControl(t, dt);

    // AI + movement
    for (const e of this.ents) {
      e.anim += dt * (0.6 + hyp(e.vx, e.vy) * 0.5);
      if (e.down > 0) { e.down -= dt; e.vx *= 0.85; e.vy *= 0.85; e.x += e.vx * dt; e.y += e.vy * dt; if (e.down <= 0) e.fallen = false; continue; }
      if (e.engCd > 0) e.engCd -= dt; if (e.jukeCd > 0) e.jukeCd -= dt; if (e.juke > 0) e.juke -= dt; if (e.tkCd > 0) e.tkCd -= dt; if (e.slow > 0) e.slow -= dt;
      if (e.dive > 0) { e.dive -= dt; e.x += e.vx * dt; e.y += e.vy * dt; if (e.dive <= 0) { if (e === this.carrier) { this.endPlay({ type: 'tackle', x: e.x, team: e.t, dove: true }); return; } e.down = 0.55; e.fallen = true; } continue; }
      if (e.eng) { this.stepEngaged(e, dt); continue; }
      let des;
      if (e.humanDes) { des = e.humanDes; e.humanDes = null; }
      else des = (e.t === this.poss ? this.offAI(e, dt) : this.defAI(e, dt));
      this.moveToward(e, des, dt);
    }
    this.separate();
    this.blocking();
    if (this.phase !== 'live') return;
    this.stepBall(dt);
    if (this.phase !== 'live') return;
    this.checkCarrier();
  }

  speedOf(e) {
    let s = e.spd;
    const isOff = e.t === this.poss;
    if (!this.isHuman(e.t)) s *= this.diff.spd;
    const fx = this.fx || {};
    if (fx.yeswecan && isOff) s *= 1.18;
    if (fx.bigstick && !isOff) s *= 1.12;
    if (fx.strategery && !isOff) s *= 1.08;
    if (fx.peanut && isOff) s *= 0.78;
    if (fx.treatment && isOff && e.role === 'QB') s *= 0.6;
    if (e.fx.jemmy) s *= 1.35;
    if (e.fx.horse) s *= 1.55;
    if (e.fx.giant) s *= 0.75;
    if (e === this.carrier) {
      s *= 0.96;
      if (fx.interstate) s *= 1.45;
      if (e.boat) s *= 1.15;
    }
    if (e.slow > 0) s *= 0.6;
    if (e.juke > 0) s *= 1.12;
    if (this.carrier && e.t !== this.carrier.t && !e.eng) s *= 1.07;
    return s;
  }
  moveToward(e, des, dt) {
    let tx = 0, ty = 0, sp = 0;
    if (des) {
      if (des.vx !== undefined) { tx = des.vx; ty = des.vy; sp = hyp(tx, ty); if (sp > 1) { tx /= sp; ty /= sp; } sp = Math.min(1, sp); }
      else { const dx = des.x - e.x, dy = des.y - e.y, d = hyp(dx, dy); if (d > 0.05) { tx = dx / d; ty = dy / d; sp = Math.min(1, d / 0.6) * (des.pace || 1); } }
    }
    const max = this.speedOf(e) * sp;
    let acc = e.acc * (this.fx && this.fx.peanut && e.t === this.poss ? 0.3 : 1) * (this.field.slick ? 0.62 : 1);
    const wx = tx * max, wy = ty * max;
    const dvx = wx - e.vx, dvy = wy - e.vy, dv = hyp(dvx, dvy), a = acc * dt;
    if (dv <= a) { e.vx = wx; e.vy = wy; } else { e.vx += dvx / dv * a; e.vy += dvy / dv * a; }
    e.x += e.vx * dt; e.y += e.vy * dt;
    if (e !== this.carrier && !(this.ball && this.ball.st === 'held' && this.ball.h === e)) { e.y = clamp(e.y, -1.5, W + 1.5); e.x = clamp(e.x, -EZ - 2, L + EZ + 2); }
    if (Math.abs(e.vx) > 0.4) e.face = e.vx > 0 ? 1 : -1;
    // obstacles
    for (const ob of (this.field.obstacles || [])) {
      const ox = this.obsX(ob), dx = e.x - ox, dy = e.y - ob[1], d = hyp(dx, dy), m = ob[2] + e.r;
      if (d < m && d > 0.001) { e.x = ox + dx / d * m; e.y = ob[1] + dy / d * m; }
    }
  }
  obsX(ob) { return this.poss === 0 ? ob[0] : L - ob[0]; }

  separate() {
    const E = this.ents;
    for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) {
      const a = E[i], b = E[j];
      if (a.eng === b) continue;
      if (a.down > 0 || b.down > 0) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = hyp(dx, dy), m = (a.r + b.r) * (a.t === b.t ? 0.8 : 0.95);
      if (d < m && d > 0.0001) {
        if ((a === this.carrier || b === this.carrier) && a.t !== b.t) continue; // tackle logic handles
        const push = (m - d) / 2, ux = dx / d, uy = dy / d;
        const wa = a.fx.giant ? 0.1 : 0.5, wb = b.fx.giant ? 0.1 : 0.5;
        a.x -= ux * push * wa * 2; a.y -= uy * push * wa * 2; b.x += ux * push * wb * 2; b.y += uy * push * wb * 2;
      }
    }
  }

  // ---------------- blocking
  blocking() {
    const fx = this.fx || {};
    const offense = this.ents.filter(e => e.t === this.poss && e !== this.carrier && !e.eng && e.down <= 0 && e.engCd <= 0 && e.isBlocking);
    if (fx.sax) return;
    for (const b of offense) {
      for (const d of this.ents) {
        if (d.t === this.poss || d.eng || d.down > 0 || d.engCd > 0) continue;
        const passPro = this.play && this.play.kind === 'pass' && !this.carrier;
        if (dist(b, d) < b.r + d.r + (passPro ? 0.65 : 0.5)) {
          if (d.fx.horse) { b.down = 1.0; b.fallen = true; continue; }
          if (d.fx.giant) { b.down = 0.9; b.fallen = true; b.vx = -4; this.burst(b.x, b.y, 'hit'); continue; }
          let dur = (passPro ? 0.95 : 1.4) + (b.s.str - d.s.str) * 0.17 + rnd(0, 1.0);
          if (this.play && this.play.isReturn) dur *= 0.7;
          else if (this.carrier && !['OL1', 'OL2', 'TE'].includes(b.role)) dur *= 0.55;
          if (fx.wolverine) dur *= 3.5;
          if (b.P.id === 'taft' || b.P.id === 'ford') dur += 0.3;
          b.eng = d; d.eng = b; b.engT = d.engT = clamp(dur, 0.25, 6);
          this.emit({ k: 'sfx', s: 'block' });
          break;
        }
      }
    }
  }
  stepEngaged(e, dt) {
    const o = e.eng;
    if (!o || o.eng !== e || o.down > 0) { e.eng = null; return; }
    e.engT -= dt;
    if (e.engT <= 0) {
      e.eng = null; o.eng = null;
      const blocker = e.t === this.poss ? e : o, defd = blocker === e ? o : e;
      blocker.engCd = 0.9; defd.engCd = 1.1;
      if (blocker.s.str - defd.s.str >= 3 && Math.random() < 0.4) { defd.down = 0.8; defd.fallen = true; this.emit({ k: 'sfx', s: 'pancake' }); this.burst(defd.x, defd.y, 'hit'); }
      return;
    }
    if (e.t !== this.poss) {
      // defender pushes toward its target; blocker resists
      const des = this.defAI(e, dt), b = o;
      const tx = (des && des.x !== undefined ? des.x : e.x) - e.x, ty = (des && des.y !== undefined ? des.y : e.y) - e.y, d = hyp(tx, ty) || 1;
      const push = 0.9 + (e.s.str - b.s.str) * 0.2;
      const vx = tx / d * push, vy = ty / d * push;
      e.vx = vx; e.vy = vy; e.x += vx * dt; e.y += vy * dt;
      // blocker sticks to front
      const ux = (b.x - e.x), uy = (b.y - e.y), ud = hyp(ux, uy) || 1, m = b.r + e.r;
      b.x = e.x + ux / ud * m; b.y = e.y + uy / ud * m; b.vx = vx; b.vy = vy;
      e.anim += dt * 3; b.anim += dt * 3;
    }
  }

  // ---------------- human control
  humanControl(t, dt) {
    const inp = this.input[t];
    let e;
    if (t === this.poss) {
      if (this.carrier && this.carrier.t === t) e = this.carrier;
      else if (this.ball.st === 'held' && this.ball.h.t === t) e = this.ball.h;
      else if (this.ball.st === 'air' && this.ball.target && this.ball.target.t === t) e = this.ball.target;
      else e = this.sel[t];
      this.sel[t] = e;
    } else {
      e = this.sel[t];
      if (!e || e.t !== t) e = this.sel[t] = this.nearestTo(t, this.ballPos());
      if (inp.alt && !(this.carrier && this.carrier.t === t)) { e = this.sel[t] = this.nearestTo(t, this.ballPos(), e); }
      if (this.carrier && this.carrier.t === t) e = this.sel[t] = this.carrier; // after a turnover
    }
    if (!e) return;
    // pass
    const qbHas = this.ball.st === 'held' && this.ball.h === e && e.role === 'QB' && this.play.kind === 'pass' && !this.play.thrown && !this.play.crossed && !this.play.isReturn;
    const flickQB = this.play.off && this.play.off.flicker && !(this.play.flick2 && this.ball.h === e);
    if (qbHas && !flickQB && inp.thr >= 0) {
      const tg = this.receivers()[inp.thr];
      if (tg) { this.throwBall(e, tg); return; }
    }
    if (e.down > 0 || e.dive > 0 || e.eng) return;
    if (e.t === this.poss || (this.carrier && this.carrier.t === t)) {
      if (e === this.carrier) {
        if (inp.act) this.doJuke(e, inp);
        if (inp.alt) this.doDive(e);
      }
    } else if (inp.act) this.doDiveTackle(e);
    // movement: if no input and it's a receiver waiting for ball, let AI steer to the ball
    const mag = hyp(inp.mx, inp.my);
    if (mag < 0.15 && (this.ball.st === 'air' && this.ball.target === e)) return;
    if (mag < 0.15 && t !== this.poss && !(this.carrier && this.carrier.t === t)) return; // idle defender gets AI help
    if (mag < 0.15 && qbHas) return; // auto drop-back
    e.humanDes = { vx: inp.mx, vy: inp.my };
  }
  nearestTo(t, p, not) {
    let best = null, bd = 1e9;
    for (const e of this.ents) if (e.t === t && e !== not && e.down <= 0) { const d = dist(e, p) + (e.eng ? 3 : 0); if (d < bd) { bd = d; best = e; } }
    return best || not;
  }
  receivers() {
    const r = this.byRole; if (!r) return [];
    const pl = this.play;
    if (!pl || !pl.off) return [];
    return ['WR1', 'WR2', 'TE', 'RB'].map(k => r[k]).filter(e => e && e.route && !pl.off.block.includes(e.role));
  }
  doJuke(e, inp) {
    if (e.jukeCd > 0) return;
    e.juke = 0.38; e.jukeCd = this.isHuman(e.t) ? 1.0 : 1.7;
    let side = inp && Math.abs(inp.my) > 0.2 ? Math.sign(inp.my) : (e.y < MIDY ? 1 : -1);
    if (!inp) { const nd = this.nearestOpp(e); if (nd) side = nd.y > e.y ? -1 : 1; }
    e.vy += side * 3.6; e.jukeSide = side;
    this.emit({ k: 'sfx', s: 'juke' });
  }
  doDive(e) {
    if (e.diveCd > 0) return;
    const dir = e.t === this.poss ? 1 : -1;
    e.dive = 0.42; e.vx = dir * (6 + e.s.agl * 0.25); e.vy *= 0.5;
    this.emit({ k: 'sfx', s: 'dive' });
  }
  doDiveTackle(e) {
    if (e.diveCd > 0) return;
    e.diveCd = 1.4;
    const tgt = this.carrier || (this.ball.st === 'held' ? this.ball.h : null);
    let vx = e.vx, vy = e.vy;
    if (tgt) { const dx = tgt.x - e.x, dy = tgt.y - e.y, d = hyp(dx, dy) || 1; vx = dx / d; vy = dy / d; } else { const d = hyp(vx, vy) || 1; vx /= d; vy /= d; }
    e.vx = vx * (e.spd + 3); e.vy = vy * (e.spd + 3); e.dive = 0.36;
    this.emit({ k: 'sfx', s: 'dive' });
  }

  // ---------------- offense AI
  offAI(e, dt) {
    const pl = this.play, b = this.ball;
    if (e === this.carrier) return this.runnerAI(e);
    if (this.carrier && this.carrier.t !== e.t) return this.pursue(e, this.carrier); // turnover: chase him down
    if (pl.isReturn) {
      if (b.st === 'air' && b.target === e) return { x: b.tx, y: b.ty };
      e.isBlocking = true; return this.blockAI(e);
    }
    // loose ball
    if (b.st === 'loose') return { x: b.x, y: b.y };
    // ball in the air: target runs to the landing spot
    if (b.st === 'air' && b.target === e) return { x: b.tx, y: b.ty };
    if (e.role === 'QB' && b.h === e) return this.qbAI(e, dt);
    if (this.carrier) { e.isBlocking = true; return this.blockAI(e); }
    if (pl.kind === 'pass' && e.blocker) { e.isBlocking = true; return this.passProAI(e); }
    if (e.route) {
      if (pl.kind === 'run' && pl.carrierSet && e.role !== pl.off.carrier) { e.isBlocking = true; return this.blockAI(e); }
      e.isBlocking = false;
      if (e.ri < e.route.length) {
        const wp = e.route[e.ri];
        if (dist(e, wp) < 0.7) e.ri++;
        return wp;
      }
      // route over: settle / drift to open space
      if (pl.kind === 'pass') {
        const last = e.route[e.route.length - 1], prev = e.route.length > 1 ? e.route[e.route.length - 2] : { x: this.los, y: e.y };
        const dx = last.x - prev.x, dy = last.y - prev.y, d = hyp(dx, dy) || 1;
        // drift away from nearest defender
        const nd = this.nearestOpp(e);
        let ax = dx / d * 0.5, ay = dy / d * 0.5;
        if (nd && dist(nd, e) < 4) { ax += (e.x - nd.x) * 0.2; ay += (e.y - nd.y) * 0.3; }
        return { x: clamp(e.x + ax * 3, -EZ + 1, L + EZ - 1), y: clamp(e.y + ay * 3, 1.5, W - 1.5), pace: 0.55 };
      }
    }
    e.isBlocking = true;
    return pl.kind === 'pass' ? this.passProAI(e) : this.blockAI(e);
  }
  nearestOpp(e) { let best = null, bd = 1e9; for (const o of this.ents) if (o.t !== e.t && o.down <= 0) { const d = dist(o, e); if (d < bd) { bd = d; best = o; } } return best; }
  passProAI(e) {
    const qb = this.byRole.QB, b = this.ball;
    const prot = (b.st === 'held' && b.h) ? b.h : qb;
    let best = null, bd = 1e9;
    for (const d of this.ents) {
      if (d.t === this.poss || d.down > 0) continue;
      if (d.eng && d.eng !== e) continue;
      const dd = dist(d, prot); if (dd > 9) continue;
      const v = dd + dist(d, e) * 0.6; if (v < bd) { bd = v; best = d; }
    }
    if (!best) return { x: prot.x + 1.5, y: e.y, pace: 0.4 };
    const dx = best.x - prot.x, dy = best.y - prot.y, d = hyp(dx, dy) || 1;
    return { x: best.x - dx / d * 0.9, y: best.y - dy / d * 0.9 };
  }
  blockAI(e) {
    const c = this.carrier || (this.ball.st === 'held' ? this.ball.h : null) || e;
    let best = null, bd = 1e9;
    const dir = c.t === this.poss ? 1 : -1;
    for (const d of this.ents) {
      if (d.t === c.t || d.down > 0) continue;
      if (d.eng && d.eng !== e) continue;
      const dc = dist(d, c); if (dc > 14) continue;
      const ahead = (d.x - c.x) * dir > -2 ? 0 : 6;
      const v = dc + dist(d, e) * 0.8 + ahead;
      if (v < bd) { bd = v; best = d; }
    }
    if (!best) return { x: c.x + dir * 4, y: c.y + (e.y > c.y ? 2 : -2), pace: 0.8 };
    const dx = best.x - c.x, dy = best.y - c.y, d = hyp(dx, dy) || 1;
    return { x: best.x - dx / d * 0.8, y: best.y - dy / d * 0.8 };
  }
  qbAI(e, dt) {
    const pl = this.play, human = this.isHuman(e.t);
    const drop = pl.off.drop || 3;
    const dropX = this.los - 3 - drop;
    // QB under pressure?
    let pressure = 99;
    for (const d of this.ents) if (d.t !== e.t && d.down <= 0 && !d.eng) pressure = Math.min(pressure, dist(d, e));
    if (pl.kind === 'run') return { x: e.x - 0.5, y: e.y, pace: 0.3 };
    if (human) return { x: dropX, y: e.y, pace: 0.9 };
    if (pl.off.flicker && !pl.flick2) return { x: e.x - 0.2, y: e.y, pace: 0.3 };
    if (pl.off.flicker && this.ball.st === 'held' && this.ball.h === e && pl.t < 1.25) return { x: e.x, y: e.y, pace: 0.2 };
    // decide
    const rec = this.receivers();
    const settle = pl.t > 0.45 + drop * 0.15;
    if (settle) {
      let best = null, bs = -1e9;
      for (const r of rec) {
        if (r.down > 0) continue;
        const lead = this.leadPoint(e, r);
        let open = 99; for (const d of this.ents) if (d.t !== e.t && d.down <= 0) open = Math.min(open, hyp(d.x - lead.x, d.y - lead.y));
        const gain = lead.x - this.los;
        const need = this.toGo;
        let sc = open * 1.3 + gain * 0.14 - hyp(lead.x - e.x, lead.y - e.y) * 0.03 + (gain >= need ? 1.2 : 0) + rnd(-0.6, 0.6) * (1.2 - this.diff.qb);
        if (this.fx && this.fx.fireside) sc += 2;
        if (sc > bs) { bs = sc; best = { r, open }; }
      }
      const urgent = pressure < 2.4 || pl.t > 3.6;
      const thresh = urgent ? 0.9 : Math.max(1.6, 2.8 - pl.t * 0.5);
      if (best && best.open > thresh) { this.throwBall(e, best.r); return { x: e.x, y: e.y }; }
      if (urgent && pressure < 1.4) {
        // scramble: break outside
        if (Math.random() < 0.02 * (e.s.spd + e.s.agl)) { this.setCarrier(e); return { x: e.x + 4, y: e.y }; }
        if (best && best.open > 0.6) { this.throwBall(e, best.r); return { x: e.x, y: e.y }; }
      }
      // step up / slide away from pressure
      const nd = this.nearestOpp(e);
      if (nd && dist(nd, e) < 3) return { x: e.x + (e.x - nd.x) * 0.5, y: clamp(e.y + (e.y - nd.y) * 1.2, 2, W - 2) };
      return { x: dropX + 1, y: e.y, pace: 0.3 };
    }
    return { x: dropX, y: e.y };
  }
  runnerAI(e) {
    const pl = this.play;
    const dir = e.t === this.poss ? 1 : -1;
    const goal = dir > 0 ? L + 1 : -1;
    // early in a designed run follow the route a bit
    if (!pl.isReturn && pl.kind === 'run' && e.route && e.ri < e.route.length && e.t === this.poss && pl.t < 1.8) {
      const wp = e.route[e.ri]; if (dist(e, wp) < 0.9) e.ri++;
      if (e.ri < e.route.length) {
        // abandon route if a defender is right on it
        const nd = this.nearestOpp(e); if (!nd || dist(nd, e) > 2.2) return wp;
      }
    }
    let best = null, bs = -1e9;
    for (let k = -6; k <= 6; k++) {
      const ang = k * 0.24; const vx = Math.cos(ang) * dir, vy = Math.sin(ang);
      const px = e.x + vx * 3.2, py = e.y + vy * 3.2;
      let sc = vx * dir * 3.0;
      for (const d of this.ents) {
        if (d.t === e.t || d.down > 0) continue;
        const fx = d.x + d.vx * 0.35, fy = d.y + d.vy * 0.35;
        const dd = hyp(px - fx, py - fy);
        const w = d.eng ? 0.3 : 1;
        sc -= w * 6.5 / (dd * dd + 0.7);
      }
      if (py < 1.2 || py > W - 1.2) sc -= 6;
      for (const ob of (this.field.obstacles || [])) { const dd = hyp(px - this.obsX(ob), py - ob[1]); if (dd < ob[2] + 1.2) sc -= 6; }
      if (sc > bs) { bs = sc; best = { x: px, y: py }; }
    }
    // juke when someone is close in front
    const nd = this.nearestOpp(e);
    if (nd && dist(nd, e) < 1.6 && (nd.x - e.x) * dir > -0.5 && Math.random() < 0.02 + e.s.agl * 0.006) this.doJuke(e);
    // dive for the goal line or a first down
    if (nd && dist(nd, e) < 1.2 && e.dive <= 0 && !pl.isReturn) {
      const toGoal = (goal - e.x) * dir;
      if (toGoal < 2.2 && toGoal > 0 && Math.random() < 0.25) this.doDive(e);
    }
    return best || { x: goal, y: e.y };
  }
  leadPoint(qb, r) {
    const v = this.passSpeed(qb);
    let tx = r.x, ty = r.y;
    for (let i = 0; i < 3; i++) { const T = hyp(tx - qb.x, ty - qb.y) / v; tx = r.x + r.vx * T; ty = r.y + r.vy * T; }
    return { x: clamp(tx, -EZ + 0.5, L + EZ - 0.5), y: clamp(ty, 0.6, W - 0.6) };
  }
  passSpeed(qb) { return 13 + qb.s.arm * 1.3 + (this.fx && this.fx.moonshot ? 10 : 0); }

  // ---------------- defense AI
  defAI(e, dt) {
    const pl = this.play, b = this.ball, fx = this.fx || {};
    const off = this.poss;
    if (pl.isReturn) return this.pursue(e, this.carrier || (b.st === 'held' ? b.h : null) || { x: b.tx, y: b.ty, vx: 0, vy: 0 });
    // turnover: defense has the ball → everyone blocks/escorts
    if (this.carrier && this.carrier.t === e.t) { return e === this.carrier ? this.runnerAI(e) : this.blockAI(e); }
    if (fx.silent && pl.t < 2) return { x: e.x, y: e.y, pace: 0 };
    if (fx.fireside && b.st !== 'air' && !this.carrier && pl.t < 3) return { x: e.x, y: e.y, pace: 0 };
    if (fx.points && pl.t < 3) { return { x: e.x + Math.sin(pl.t * 3 + e.uid) * 3, y: e.y + Math.cos(pl.t * 2.3 + e.uid) * 3, pace: 0.4 }; }
    if (fx.icecream && pl.t < 4 && (e.uid % 2 === 0) && e.role !== 'DL1') {
      const tr = this.fxList.find(f => f.k === 'truck'); if (tr) { const p = this.truckPos(tr); return { x: p.x, y: Math.max(p.y, 0.5) }; }
    }
    if (b.st === 'loose') return { x: b.x, y: b.y };
    const react = this.isHuman(e.t) ? 0.1 : this.diff.react;
    if (this.carrier) {
      if (pl.carrierT === undefined) pl.carrierT = pl.t;
      if (pl.t - pl.carrierT < react && e.assign && !e.assign.startsWith('rush')) return null;
      return this.pursue(e, this.carrier);
    }
    if (b.st === 'air' && !b.toss) {
      // go for the ball if reasonably close to the landing spot
      const d = hyp(e.x - b.tx, e.y - b.ty);
      const tLeft = b.T - b.t;
      if (d < this.speedOf(e) * tLeft + 4 || (e.assign && e.assign.startsWith('man:') && this.byRole[e.assign.slice(4)] === b.target)) return { x: b.tx, y: b.ty };
      return this.pursue(e, b.target);
    }
    const qb = b.st === 'held' ? b.h : this.byRole.QB;
    if (pl.faking && (e.assign === 'run' || e.role.startsWith('LB'))) return this.pursue(e, this.byRole.RB);
    const a = e.assign || 'rush';
    if (fx.strategery || fx.wiretap) {
      if (a.startsWith('man:') || a.startsWith('zone') || a === 'deep') {
        // shadow the closest receiver's route endpoint
        const rec = this.receivers(); let best = null, bd = 1e9;
        for (const r of rec) { const d = dist(r, e) + (this.ents.some(o => o !== e && o.t === e.t && o.covering === r) ? 6 : 0); if (d < bd) { bd = d; best = r; } }
        if (best) { e.covering = best; return { x: best.x + best.vx * 0.3 + 0.6, y: best.y + best.vy * 0.3 }; }
      }
    }
    if (a === 'rush') { if (e.fx.horse && qb) return this.pursue(e, qb); return qb ? { x: qb.x, y: qb.y } : null; }
    if (a === 'contain') { const side = e.y < MIDY ? -1 : 1; if (pl.t < 1.2) return { x: this.los - 1, y: clamp(qb.y + side * 6, 1, W - 1) }; return qb ? { x: qb.x, y: qb.y } : null; }
    if (a === 'run') { if (pl.t < 0.6) return { x: this.los + 1, y: e.y }; return qb ? { x: qb.x, y: qb.y } : null; }
    if (a === 'spy') return qb ? { x: Math.max(this.los + 3, qb.x + 5), y: qb.y } : null;
    if (a === 'deep') {
      let deep = null; for (const r of this.receivers()) if (!deep || r.x > deep.x) deep = r;
      const dx = Math.max(this.los + 10, deep ? deep.x + 4 : this.los + 10);
      return { x: Math.min(dx, L + EZ - 1), y: deep ? (deep.y + MIDY) / 2 : MIDY };
    }
    if (a.startsWith('man:')) {
      const m = this.byRole[a.slice(4)];
      if (!m || (m.isBlocking && pl.t > 0.8)) return qb ? { x: qb.x, y: qb.y } : null; // man stays in → rush
      // trail slightly inside and downfield
      const lag = 0.22;
      return { x: m.x + m.vx * lag + 0.7, y: m.y + m.vy * lag + (m.y < MIDY ? 0.3 : -0.3) };
    }
    if (a.startsWith('zone:')) {
      const [zx, zy] = a.slice(5).split(',').map(Number);
      const Z = { x: Math.min(this.los + zx, L + EZ - 1), y: MIDY + zy };
      let best = null, bd = 8;
      for (const r of this.receivers()) { const d = hyp(r.x - Z.x, r.y - Z.y); if (d < bd) { bd = d; best = r; } }
      if (best) return { x: best.x + best.vx * 0.2 + 0.6, y: best.y + best.vy * 0.2 };
      return Z;
    }
    return null;
  }
  pursue(e, c) {
    if (!c) return null;
    const sp = this.speedOf(e) * 0.95, vx = c.vx || 0, vy = c.vy || 0;
    let T = dist(e, c) / sp;
    for (let i = 0; i < 4; i++) { const px = c.x + vx * T, py = c.y + vy * T; T = clamp(hyp(px - e.x, py - e.y) / sp, 0, 1.6); }
    if (dist(e, c) < 2.2) T *= 0.5;
    return { x: c.x + vx * T, y: c.y + vy * T };
  }
  truckPos(tr) { const u = 1 - tr.t / 4.2; return { x: tr.x0 + (u - 0.5) * 24, y: 2 + Math.sin(u * 3) * 0.5 }; }

  // ---------------- ball handling
  ballPos() {
    const b = this.ball; if (!b) return { x: this.ballOn, y: MIDY };
    if (b.st === 'held') return { x: b.h.x, y: b.h.y };
    return { x: b.x, y: b.y };
  }
  giveBall(e) { this.ball = { st: 'held', h: e, x: e.x, y: e.y, z: 0.9 }; }
  handoff(c) { this.giveBall(c); this.setCarrier(c); this.emit({ k: 'sfx', s: 'handoff' }); }
  setCarrier(c) {
    this.carrier = c; this.play.carrierSet = true; this.play.carrierT = this.play.t;
    if (this.play.oPower && this.play.oPower.key === 'delaware' && c.t === this.poss) { c.boat = true; this.say(c, 'To the boats!', 1.5); }
    if (this.play.oPower && this.play.oPower.key === 'teflon' && c.t === this.poss) c.fx.teflon = 1;
    if (this.fx && this.fx.teflon && c.t === this.poss) c.fx.teflon = 1;
    for (const t of [0, 1]) if (this.isHuman(t) && t !== c.t && this.opt.autoSwitch !== false) {
      // keep the human defender if he's close, else switch to the closest
      const cur = this.sel[t]; if (!cur || dist(cur, c) > 7) this.sel[t] = this.nearestTo(t, c);
    }
  }
  throwBall(qb, tg, o = {}) {
    const pl = this.play;
    const v = o.toss ? 9 : this.passSpeed(qb);
    let lp = o.toss ? { x: tg.x, y: tg.y } : this.leadPoint(qb, tg);
    if (!o.toss) {
      let pressure = 99; for (const d of this.ents) if (d.t !== qb.t && d.down <= 0 && !d.eng) pressure = Math.min(pressure, dist(d, qb));
      const dd = hyp(lp.x - qb.x, lp.y - qb.y);
      let sd = 0.28 + (10 - qb.s.arm) * 0.11 + dd * 0.017 + (pressure < 2 ? 0.7 : 0) + (qb.vx * qb.vx + qb.vy * qb.vy > 9 ? 0.4 : 0);
      if (this.fx && this.fx.treatment) sd += 1.8;
      if (this.fx && (this.fx.moonshot || this.fx.yeswecan)) sd *= 0.3;
      lp.x += gauss() * sd; lp.y += gauss() * sd;
      pl.thrown = true; pl.throwX = qb.x;
      this.ps(qb.t, qb.id); this.passer = qb;
      this.emit({ k: 'sfx', s: 'throw' });
    }
    const d = hyp(lp.x - qb.x, lp.y - qb.y);
    const T = Math.max(0.3, d / v);
    this.ball = { st: 'air', from: { x: qb.x, y: qb.y }, tx: lp.x, ty: lp.y, t: 0, T, x: qb.x, y: qb.y, z: 1, peak: o.toss ? 0.6 : Math.min(7, 0.6 + d * 0.11), target: tg, toss: !!o.toss, rocket: !!(this.fx && this.fx.moonshot) };
    if (!o.toss && this.isHuman(tg.t)) this.sel[tg.t] = tg;
  }
  stepBall(dt) {
    const b = this.ball;
    if (b.st === 'held') { b.x = b.h.x; b.y = b.h.y; return; }
    if (b.st === 'air') {
      b.t += dt; const u = Math.min(1, b.t / b.T);
      b.x = b.from.x + (b.tx - b.from.x) * u; b.y = b.from.y + (b.ty - b.from.y) * u;
      b.z = 1 + 4 * b.peak * u * (1 - u) - u * 0.6;
      if (b.kick) { b.z = 4 * b.peak * u * (1 - u); }
      if (u >= 1) b.kick ? this.resolveKickCatch() : this.resolveCatch();
      return;
    }
    if (b.st === 'loose') {
      b.t += dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 0.96; b.vy *= 0.96;
      b.z = Math.abs(Math.sin(b.t * 9)) * Math.max(0, 0.8 - b.t * 0.4);
      if (b.y < 0 || b.y > W) { // out of bounds: last team with possession keeps it
        const t = b.lastT; return this.endPlay({ type: 'oob', x: clamp(b.x, -EZ, L + EZ), team: t });
      }
      if (b.x < -EZ || b.x > L + EZ) { return this.endPlay({ type: 'oob', x: clamp(b.x, -EZ + 0.5, L + EZ - 0.5), team: b.lastT }); }
      if (b.t < 0.35) return;
      let best = null, bd = 1e9;
      for (const e of this.ents) { if (e.down > 0) continue; const d = hyp(e.x - b.x, e.y - b.y); if (d < 0.9 && d < bd) { bd = d; best = e; } }
      if (best && Math.random() < 0.18 + best.s.hnd * 0.03) {
        this.giveBall(best); this.setCarrier(best);
        const turnover = best.t !== b.lastT;
        this.emit({ k: 'sfx', s: 'catch' });
        if (best.t !== this.poss) { this.play.turnover = true; this.ann('pick', { name: best.P.short }); }
        if (turnover) this.trigger(best.t, 'fumbleRec');
      }
      if (b.t > 5) this.endPlay({ type: 'tackle', x: b.x, team: b.lastT });
    }
  }
  resolveCatch() {
    const b = this.ball, pl = this.play;
    if (b.toss) { this.giveBall(b.target); return; }
    const land = { x: b.tx, y: b.ty };
    const fx = this.fx || {};
    const cand = this.ents.filter(e => e.down <= 0 && hyp(e.x - land.x, e.y - land.y) < 1.55 + (e.fx.giant ? 1 : 0));
    const r = b.target;
    const recIn = cand.includes(r);
    const recD = recIn ? hyp(r.x - land.x, r.y - land.y) : 9;
    const defs = cand.filter(e => e.t !== this.poss).sort((a, c) => hyp(a.x - land.x, a.y - land.y) - hyp(c.x - land.x, c.y - land.y));
    // interception / deflection
    for (const d of defs) {
      const dd = hyp(d.x - land.x, d.y - land.y);
      const closer = dd < recD + 0.3;
      let pInt = (closer ? 0.045 : 0.01) + d.s.hnd * (closer ? 0.017 : 0.005);
      if (fx.wiretap) pInt += 0.3; if (fx.strategery) pInt += 0.1;
      if (fx.moonshot || (fx.yeswecan && recIn)) pInt *= 0.15;
      if (!this.isHuman(d.t)) pInt += this.diff.cpuCatch;
      if (Math.random() < pInt) {
        this.giveBall(d); this.setCarrier(d); pl.turnover = true; pl.intercepted = true;
        this.ps(d.t, d.id).int++; this.ps(this.poss, this.passer.id); this.off().stats.to++;
        this.ann('pick', { name: d.P.short }); this.emit({ k: 'sfx', s: 'pick' }); this.say(d, pick(['Mine!', 'Picked!', ...d.P.quotes.slice(0, 1)]), 1.6);
        this.trigger(d.t, 'pick'); return;
      }
      let pDef = (closer ? 0.22 : 0.08) + (d.s.tkl + d.s.hnd) * 0.01;
      if (fx.moonshot) pDef = 0;
      if (Math.random() < pDef) { this.burst(land.x, land.y, 'swat'); this.emit({ k: 'sfx', s: 'swat' }); return this.incomplete(); }
    }
    if (recIn) {
      let pc = 0.64 + r.s.hnd * 0.035 - defs.length * 0.05 - recD * 0.06;
      if (this.isHuman(r.t)) pc += this.diff.catchHelp; else pc += this.diff.cpuCatch;
      if (fx.yeswecan) pc += 0.3; if (fx.moonshot) pc = 1; if (fx.fireside) pc += 0.15;
      if (Math.random() < pc) {
        this.giveBall(r); this.setCarrier(r); pl.caught = true; pl.catchX = r.x;
        this.emit({ k: 'sfx', s: 'catch' });
        if (Math.random() < 0.35) this.say(r, pick(['Got it!', 'Mandate!', 'Caught!', 'Easy!']), 1.1);
        return;
      }
      this.emit({ k: 'sfx', s: 'drop' });
    } else {
      // any other offensive player right there?
      const o = cand.find(e => e.t === this.poss && e !== this.passer);
      if (o && Math.random() < 0.3 + o.s.hnd * 0.03) { this.giveBall(o); this.setCarrier(o); pl.caught = true; pl.catchX = o.x; this.emit({ k: 'sfx', s: 'catch' }); return; }
    }
    this.incomplete();
  }
  incomplete() { this.ball = { st: 'dead', x: this.ball.tx, y: this.ball.ty, z: 0 }; this.endPlay({ type: 'incomplete' }); }

  checkCarrier() {
    const c = this.carrier; if (!c) {
      // QB sacked (pass play, QB holding)
      const b = this.ball;
      if (b.st === 'held' && b.h.role === 'QB' && this.play.kind === 'pass') {
        const qb = b.h;
        if (qb.y < 0 || qb.y > W) return this.endPlay({ type: 'oob', x: qb.x, team: qb.t });
        if (qb.x > this.los + 0.2 && !this.play.thrown) { this.play.crossed = true; this.setCarrier(qb); return; }
        this.tackleCheck(qb, true);
      }
      return;
    }
    const dir = c.t === this.poss ? 1 : -1;
    if (c.t === this.poss && c.role === 'QB' && c.x > this.los + 0.2) this.play.crossed = true;
    // touchdown
    if (dir > 0 && c.x >= L) return this.endPlay({ type: 'td', team: c.t, x: c.x });
    if (dir < 0 && c.x <= 0) return this.endPlay({ type: 'td', team: c.t, x: c.x });
    // out of bounds
    if (c.y < 0 || c.y > W) return this.endPlay({ type: 'oob', x: c.x, team: c.t });
    if (c.dive > 0) return;
    this.play.maxX = Math.max(this.play.maxX, c.x);
    this.tackleCheck(c, false);
  }
  tackleCheck(c, isSack) {
    const fx = this.fx || {};
    const cIsOff = c.t === this.poss;
    for (const d of this.ents) {
      if (d.t === c.t || d.down > 0 || d.tkCd > 0) continue;
      let reach = c.r + d.r + 0.5 + (d.dive > 0 ? 0.5 : 0) + (fx.bigstick && !cIsOff ? 0 : 0) + (fx.bigstick && d.t !== this.poss ? 0.9 : 0) + (d.fx.giant ? 0.9 : 0);
      if (dist(c, d) > reach) continue;
      // resolve
      d.tkCd = 0.5;
      if (cIsOff && fx.teflon) { d.down = 0.7; d.fallen = true; this.burst(d.x, d.y, 'teflon'); this.emit({ k: 'sfx', s: 'teflon' }); if (Math.random() < 0.3) this.emit({ k: 'ann', text: 'It just slides right off! TEFLON!', who: 'sunny' }); continue; }
      if (cIsOff && c.boat && fx.delaware) { d.down = 1.2; d.fallen = true; d.vx = 5; d.vy = (d.y - c.y) * 3; this.burst(d.x, d.y, 'splash'); this.emit({ k: 'sfx', s: 'splash' }); continue; }
      if (isSack && fx.wolverine && cIsOff) { d.down = 0.6; d.fallen = true; continue; }
      let p = 0.56 + 0.055 * (d.s.tkl - (c.s.str * 0.5 + c.s.agl * 0.5));
      if (!this.isHuman(d.t)) p += this.diff.tkl;
      if (c.juke > 0) p -= 0.1 + c.s.agl * 0.022;
      if (d.dive > 0) p += 0.2;
      if (isSack) p += 0.08;
      if (c.fx.jemmy) p *= 0.2;
      if (fx.buck && d.t !== this.poss) p = 1;
      if (d.fx.giant || d.fx.horse) p = Math.max(p, 0.95);
      if (d.eng && !d.fx.giant) p *= 0.2;
      // gang tackle
      const helpers = this.ents.filter(o => o !== d && o.t === d.t && o.down <= 0 && dist(o, c) < c.r + o.r + 0.6).length;
      p += helpers * 0.18;
      p = clamp(p, 0.05, 1);
      if (Math.random() < p) { this.tackled(c, d, isSack); return; }
      // broken tackle
      d.down = 0.65; d.fallen = true; c.slow = 0.3;
      this.burst(c.x, c.y, 'hit'); this.emit({ k: 'sfx', s: 'hit' });
      if (Math.random() < 0.28) this.ann('broken', { name: c.P.short });
    }
  }
  tackled(c, d, isSack) {
    const fx = this.fx || {};
    this.burst(c.x, c.y, 'hit'); this.emit({ k: 'sfx', s: 'tackle' });
    c.down = 3; c.fallen = true; d.down = 2.5; d.fallen = true;
    this.ps(d.t, d.id).tkl++;
    // fumble?
    let pf = 0.011 + Math.max(0, d.s.tkl - c.s.str) * 0.004;
    if (fx.hickory && d.t !== this.poss) { pf = 1; delete this.fx.hickory; }
    if (fx.bigstick && d.t !== this.poss) pf += 0.08;
    if (c.role === 'QB' && isSack) pf += 0.04;
    if (this.play.special === 'kick') pf = 0;
    if (Math.random() < pf && c.y > 0 && c.y < W) {
      const a = rnd(0, 6.28);
      this.ball = { st: 'loose', x: c.x, y: c.y, z: 0.5, vx: Math.cos(a) * rnd(3, 6), vy: Math.sin(a) * rnd(3, 6), t: 0, lastT: c.t };
      this.carrier = null; this.play.fumbled = true;
      this.ann('fumble'); this.emit({ k: 'sfx', s: 'fumble' });
      c.down = 0.8;
      return;
    }
    let x = c.x;
    const dir = c.t === this.poss ? 1 : -1;
    if (fx.buck && d.t !== this.poss) { x -= dir * 3; this.say(d, 'The buck stops HERE!', 1.6); }
    else if (hyp(c.vx, c.vy) > 3 && Math.sign(c.vx) === dir) x += dir * rnd(0.3, 1.0); // fall forward
    if (isSack) { this.ps(d.t, d.id).sack++; this.teams[1 - this.poss].stats.sacks++; }
    this.endPlay({ type: isSack ? 'sack' : 'tackle', x, team: c.t, tackler: d });
  }

  // ------------------------------------------------------------ end of a play
  endPlay(r) {
    if (this.phase !== 'live') return;
    const pl = this.play;
    const O = this.poss, D = 1 - O;
    this.phase = 'post'; this.phaseT = 2.0;
    this.lastResult = r;
    const offT = this.teams[O], defT = this.teams[D];
    let msg = '', big = false;
    let stopClock = false, runoff = this.qLen >= 240 ? 18 : this.qLen >= 120 ? 14 : 10;
    const carrier = this.carrier;
    const team = r.team ?? O;
    if (pl.isReturn) return this.endReturn(r);

    if (r.type === 'td') {
      const scorer = team;
      const pts = this.conversion ? 2 : 6;
      this.addScore(scorer, pts);
      if (carrier) { this.ps(scorer, carrier.id).td++; this.creditYards(carrier, r.x); }
      if (this.passer && pl.caught && scorer === O) this.ps(O, this.passer.id).td++;
      if (this.conversion) { msg = 'TWO-POINT CONVERSION IS GOOD!'; this.emit({ k: 'banner', text: '2 POINTS!', sub: this.teams[scorer].name, color: this.teams[scorer].colors.a }); this.conversion = false; this.afterScoreKick(scorer); return; }
      this.emit({ k: 'td', team: scorer, pid: carrier && carrier.id });
      this.emit({ k: 'banner', text: 'TOUCHDOWN!', sub: carrier ? carrier.P.name : '', color: this.teams[scorer].colors.a, big: true });
      if (carrier) { this.say(carrier, pick(carrier.P.quotes), 3.5); carrier.celebrate = true; }
      this.ann('tdOff', { name: carrier ? carrier.P.short : 'He', team: this.teams[scorer].name });
      this.trigger(scorer, 'touchdown');
      if (scorer !== O) { this.trigger(scorer, 'pick'); offT.stats.to += pl.intercepted ? 0 : 1; }
      this.phaseT = 3.2; this.pendingPAT = scorer;
      this.post = () => this.startPAT(scorer);
      return;
    }
    if (this.conversion) { // failed two point
      this.conversion = false; this.emit({ k: 'banner', text: 'NO GOOD', sub: 'Two-point try fails', color: '#555' });
      const sc = this.pendingConvTeam; this.post = () => this.afterScoreKick(sc); return;
    }
    if (r.type === 'incomplete') {
      this.ann('incomplete'); stopClock = true;
      if (this.passer) this.ps(O, this.passer.id);
      this.advanceDown(this.los, true, stopClock, 0);
      return;
    }
    // ball carrier down / out of bounds
    const x = clamp(r.x, -EZ, L + EZ);
    if (r.type === 'oob') stopClock = true;
    if (team === O) {
      if (carrier) this.creditYards(carrier, x);
      if (x <= 0) { // safety
        this.addScore(D, 2); this.emit({ k: 'banner', text: 'SAFETY!', sub: '+2 ' + defT.name, color: defT.colors.a, big: true }); this.ann('safety');
        this.phaseT = 2.6; this.post = () => this.startKickoff(O, true); return;
      }
      const gain = x - this.los;
      if (r.type === 'sack') { this.trigger(D, 'sack'); this.ann('sack', { name: r.tackler.P.short }); if (Math.random() < 0.5) this.say(r.tackler, pick(r.tackler.P.quotes), 2); }
      else if (gain < 0 && r.type !== 'oob') { this.trigger(D, 'tfl'); if (Math.random() < 0.6) this.ann('stuffed'); }
      else if (pl.caught && gain >= 20) { this.ann('bigCatch', { name: carrier.P.short }); this.trigger(O, 'bigPass'); big = true; }
      else if (!pl.caught && gain >= 15) { this.ann('bigRun', { name: carrier.P.short }); this.trigger(O, 'bigRun'); big = true; }
      if (big && carrier && Math.random() < 0.5) this.say(carrier, pick(carrier.P.quotes), 2.4);
      this.advanceDown(x, false, stopClock, runoff);
    } else {
      // defense recovered / intercepted and was downed
      let nb = L - x;
      if (nb <= 0) nb = 12; // touchback
      if (pl.fumbled) offT.stats.to++;
      this.turnover(nb, true);
    }
  }
  creditYards(c, x) {
    const pl = this.play;
    if (c.t !== this.poss) return;
    const g = Math.round(Math.min(x, L) - (pl.caught ? pl.catchX : this.los));
    if (pl.caught) {
      const tot = Math.round(Math.min(x, L) - this.los);
      this.ps(c.t, c.id).rec += tot; if (this.passer) this.ps(c.t, this.passer.id).pass += tot; this.teams[c.t].stats.pass += tot;
    } else { const tot = Math.round(Math.min(x, L) - this.los); this.ps(c.t, c.id).rush += tot; this.teams[c.t].stats.rush += tot; }
  }
  addScore(t, pts) {
    this.teams[t].score += pts; const q = Math.min(this.quarter, 5) - 1; this.teams[t].qScores[q] += pts;
    this.emit({ k: 'score', team: t, pts });
    if (this.ot) this.ot.scored = true;
  }
  advanceDown(x, incomplete, stopClock, runoff) {
    const O = this.poss, T = this.teams[O];
    T.stats.plays++;
    this.drivePlays++;
    const fd = !incomplete && x >= this.fdLine;
    if (!incomplete) { const g = Math.round(x - this.los); this.emit({ k: 'gain', yds: g, fd, team: O }); }
    if (fd) {
      this.down = 1; this.ballOn = x; this.toGo = Math.min(10, L - x);
      T.stats.first++; T.consecFirst++; this.driveFirsts++;
      if (T.consecFirst === 3) { this.trigger(O, 'threeFirst'); T.consecFirst = 0; }
      if (Math.random() < 0.5) this.ann('firstDown', { team: T.name });
      this.emit({ k: 'sfx', s: 'chain' });
    } else {
      if (!incomplete) { this.ballOn = x; }
      this.toGo = Math.max(0.5, this.fdLine - this.ballOn);
      this.down++;
      if (this.down > 4) {
        // turnover on downs
        this.ann('fourthStop');
        const D = 1 - O;
        if (this.ballOn > 50) this.trigger(D, 'goalStand');
        else if (this.drivePlays <= 4) this.trigger(D, 'stop');
        this.turnover(L - this.ballOn, true); return;
      }
    }
    this.clockAfter(stopClock ? 0 : runoff);
    this.post = () => this.nextSnap();
  }
  turnover(newBallOn, stop) {
    const O = this.poss;
    this.teams[O].consecFirst = 0;
    if (this.ot) { this.otPossessionEnd(); return; }
    this.poss = 1 - O; this.ballOn = clamp(newBallOn, 1, L - 1); this.down = 1; this.toGo = Math.min(10, L - this.ballOn);
    this.driveFirsts = 0; this.drivePlays = 0;
    this.clockAfter(0);
    this.post = () => this.nextSnap();
    this.emit({ k: 'poss', team: this.poss });
  }
  clockAfter(runoff) { if (!this.ot) this.clock = Math.max(0, this.clock - runoff); }
  stepPost(dt) {
    this.phaseT -= dt;
    for (const e of this.ents) { e.anim += dt * (e.celebrate ? 6 : 0.4); if (e.down > 0) e.down = Math.max(0.01, e.down - dt * 0.2); e.vx *= 0.9; e.vy *= 0.9; e.x += e.vx * dt; e.y += e.vy * dt; }
    if (this.ball && this.ball.st === 'loose') this.ball.z = 0;
    if (this.phaseT <= 0) { const f = this.post; this.post = null; this.carrier = null; if (f) f(); }
  }
  nextSnap() {
    if (this.checkClock()) return;
    if (this.clock <= 120 && !this.twoMinWarned && this.quarter % 2 === 0 && !this.ot && this.qLen > 120) { this.twoMinWarned = true; this.ann('twoMin'); }
    this.enterCall();
  }
  checkClock() {
    if (this.ot) return false;
    if (this.clock > 0) return false;
    // end of quarter
    const q = this.quarter;
    if (q === 2) { this.phase = 'break'; this.phaseT = 4; this.breakKind = 'half'; this.ann('half'); this.emit({ k: 'half' }); return true; }
    if (q >= 4) {
      if (this.teams[0].score === this.teams[1].score && this.opt.allowTie !== true) { this.startOT(); return true; }
      this.finish(); return true;
    }
    this.phase = 'break'; this.phaseT = 2.4; this.breakKind = 'quarter'; this.ann('quarter'); this.emit({ k: 'quarter', q });
    return true;
  }
  afterBreak() {
    if (this.breakKind === 'half') {
      this.quarter = 3; this.clock = this.qLen; this.twoMinWarned = false; this.pendingKick = null;
      this.startKickoff(this.receiveFirst);
      return;
    }
    if (this.breakKind === 'ot') { return this.otStartPossession(); }
    this.quarter++; this.clock = this.qLen; this.twoMinWarned = false;
    if (this.pendingKick != null) { const k = this.pendingKick; this.pendingKick = null; return this.startKickoff(k); }
    this.enterCall();
  }
  finish() {
    this.over = true; this.phase = 'final';
    const [a, b] = this.teams; const w = a.score > b.score ? 0 : b.score > a.score ? 1 : -1;
    this.winner = w;
    this.emit({ k: 'final', winner: w });
  }

  // ------------------------------------------------------------ overtime (college-style)
  startOT() {
    this.ot = { round: 1, first: Math.random() < 0.5 ? 0 : 1, turn: 0, pts: [0, 0] };
    this.quarter = 5; this.clock = 0;
    this.phase = 'break'; this.phaseT = 3; this.breakKind = 'ot';
    this.emit({ k: 'banner', text: 'OVERTIME!', sub: 'Each team gets a shot from the 20', color: '#b8860b', big: true });
    this.emit({ k: 'ann', text: 'We’re going to OVERTIME! Sudden recount!', who: 'sunny' });
  }
  otStartPossession() {
    const ot = this.ot;
    this.poss = ot.turn === 0 ? ot.first : 1 - ot.first;
    ot.startScore = this.teams[this.poss].score;
    this.ballOn = L - 20; this.down = 1; this.toGo = 10;
    this.enterCall();
  }
  otPossessionEnd() {
    const ot = this.ot;
    ot.turn++;
    if (ot.turn >= 2) {
      if (this.teams[0].score !== this.teams[1].score) { this.post = () => this.finish(); return; }
      ot.turn = 0; ot.round++; ot.first = 1 - ot.first;
    }
    this.post = () => this.otStartPossession();
  }

  // ------------------------------------------------------------ kicking game
  startKickoff(kicker, safety) {
    this.conversion = false;
    if (this.checkClock()) { this.pendingKick = kicker; return; }
    this.pendingKick = null;
    const R = 1 - kicker;
    this.poss = R; this.kicker = kicker;
    const K = this.teams[kicker], RT = this.teams[R];
    // line up (R coordinates): kicker at 45 → kicking from K's 15
    const kx = safety ? 40 : 45;
    this.ents = []; const byRole = this.byRole = {};
    const kOrder = DEF_POS, rOrder = OFF_POS;
    kOrder.forEach((pos, i) => { const e = this.mkEnt(kicker, K.lineup.def[pos], 'K' + i, kx + 0.5, 2 + i * 3.6); e.face = -1; e.cover = true; this.ents.push(e); });
    const kickerE = this.ents[3]; kickerE.x = kx + 3; kickerE.y = MIDY; kickerE.role = 'K';
    const retId = RT.lineup.off.RB;
    rOrder.forEach((pos, i) => {
      const id = RT.lineup.off[pos];
      let e;
      if (id === retId) { e = this.mkEnt(R, id, 'RET', 6, MIDY); byRole.RET = e; }
      else { e = this.mkEnt(R, id, 'KR' + i, 22 + (i % 2) * 5, 3 + i * 3.4); }
      e.face = 1; this.ents.push(e);
    });
    this.ball = { st: 'held', h: kickerE, x: kickerE.x, y: kickerE.y, z: 0 };
    this.play = { kind: 'kick', isReturn: true, special: 'kickoff', t: 0, los: kx, kickerE, safety };
    this.los = kx; this.carrier = null;
    this.phase = 'meter';
    this.meter = { kind: 'kickoff', team: kicker, stage: 0, v: 0, d: 1, t: 0, power: 0, acc: 0 };
    this.ann('kickoff', { field: this.field.name });
  }
  startPunt() {
    const O = this.poss;
    this.phase = 'meter';
    this.meter = { kind: 'punt', team: O, stage: 0, v: 0, d: 1, t: 0, power: 0, acc: 0 };
    this.setupFormationPreview();
    this.ann('punt');
  }
  startFG(pat) {
    const O = this.poss;
    this.phase = 'meter';
    this.meter = { kind: pat ? 'pat' : 'fg', team: O, stage: 0, v: 0, d: 1, t: 0, power: 0, acc: 0 };
    if (!pat) this.setupFormationPreview();
  }
  stepMeter(dt) {
    const m = this.meter; m.t += dt;
    const human = this.isHuman(m.team);
    const sp = m.stage === 0 ? 1.25 : 1.9;
    m.v += m.d * dt * sp; if (m.v > 1) { m.v = 1; m.d = -1; } if (m.v < 0) { m.v = 0; m.d = 1; }
    const inp = this.input[m.team];
    let tap = human ? (inp.act || inp.hike) : false;
    if (!human) {
      if (m.stage === 0 && m.t > 0.9) { m.power = clamp(0.62 + rnd(0, 0.38) * this.diff.qb + 0.05, 0, 1); m.stage = 1; m.t = 0; }
      else if (m.stage === 1 && m.t > 0.5) { m.acc = gauss() * 0.16 / this.diff.qb; return this.doKick(); }
      return;
    }
    if (m.t > 7 && m.stage === 0) tap = true;
    if (m.t > 7 && m.stage === 1) tap = true;
    if (tap && m.t > 0.15) {
      if (m.stage === 0) { m.power = m.v; m.stage = 1; m.t = 0; m.v = 0; m.d = 1; }
      else { m.acc = (m.v - 0.5) * 2; this.doKick(); }
    }
  }
  doKick() {
    const m = this.meter; this.meter = null; this.playNo = (this.playNo || 0) + 1;
    this.emit({ k: 'sfx', s: 'kick' });
    if (m.kind === 'kickoff') {
      const p = this.play, kE = p.kickerE;
      const distYds = 22 + m.power * 30 + rnd(-2, 2);
      const lx = this.los - distYds, ly = clamp(MIDY + m.acc * 9, 2, W - 2);
      const hang = 1.6 + m.power * 1.1;
      this.ball = { st: 'air', kick: true, from: { x: kE.x, y: kE.y }, tx: lx, ty: ly, t: 0, T: hang, x: kE.x, y: kE.y, z: 0, peak: 4 + m.power * 4, target: this.byRole.RET };
      this.phase = 'live'; p.t = 0; this.fx = {};
      for (const e of this.ents) e.isBlocking = e.t === this.poss;
      if (lx < -2) { this.touchbackPending = true; }
      for (const t of [0, 1]) if (this.isHuman(t)) this.sel[t] = t === this.poss ? this.byRole.RET : this.nearestTo(t, { x: lx, y: ly });
      return;
    }
    if (m.kind === 'punt') {
      const O = this.poss, R = 1 - O, los = this.ballOn;
      const distYds = 20 + m.power * 22 + rnd(-3, 3);
      let land = los + distYds;
      const ly = clamp(MIDY + m.acc * 8, 2, W - 2);
      // set up a return in R's coordinates
      const xr = L - land; // landing in R coords
      const Rt = this.teams[R], Ot = this.teams[O];
      this.poss = R;
      this.ents = []; const byRole = this.byRole = {};
      const lineX = L - los;
      DEF_POS.forEach((pos, i) => { const e = this.mkEnt(O, Ot.lineup.off[OFF_POS[i]], 'PC' + i, lineX + 0.5, MIDY + (i - 3) * 2.6); e.face = -1; this.ents.push(e); });
      const punter = this.ents[0]; punter.x = lineX + 9; punter.y = MIDY;
      const retId = Rt.lineup.def.S || Rt.lineup.off.RB;
      OFF_POS.forEach((pos, i) => {
        const id = Rt.lineup.def[DEF_POS[i]];
        let e;
        if (id === retId) { e = this.mkEnt(R, id, 'RET', Math.max(xr, -EZ + 1) - 2, ly); byRole.RET = e; }
        else e = this.mkEnt(R, id, 'PR' + i, lineX - 1.2, MIDY + (i - 3) * 2.6);
        e.face = 1; this.ents.push(e);
      });
      this.los = lineX;
      this.play = { kind: 'kick', isReturn: true, special: 'punt', t: 0, los: lineX };
      this.ball = { st: 'air', kick: true, from: { x: punter.x, y: punter.y }, tx: xr, ty: ly, t: 0, T: 1.9 + m.power * 0.8, x: punter.x, y: punter.y, z: 0, peak: 5 + m.power * 3, target: byRole.RET };
      if (xr <= 0) this.touchbackPending = true;
      for (const e of this.ents) e.isBlocking = e.t === this.poss;
      this.phase = 'live'; this.fx = {};
      for (const t of [0, 1]) if (this.isHuman(t)) this.sel[t] = t === this.poss ? byRole.RET : this.nearestTo(t, byRole.RET);
      this.carrier = null; this.ann('punt');
      return;
    }
    // field goal / PAT
    const los = m.kind === 'pat' ? L - 3 : this.ballOn;
    const distYds = L - los + 7 + EZ;   // posts at back of end zone
    const need = clamp(distYds / 58, 0.25, 1.1);
    const tol = 0.13 + Math.max(0, (1 - distYds / 58)) * 0.32;
    let good = m.power >= need && Math.abs(m.acc) < tol;
    if (!this.isHuman(m.team)) { const p = clamp(1.07 - distYds * 0.011, 0.25, 0.98) * (m.kind === 'pat' ? 1.04 : 1) * (0.85 + this.diff.qb * 0.15); good = Math.random() < p; }
    const short = m.power < need;
    this.fg = { good, pat: m.kind === 'pat', t: 0, T: 1.4, from: { x: los - 7, y: MIDY }, to: { x: L + EZ + (short ? -4 : 1), y: MIDY + (good ? m.acc * 1.2 : (m.acc >= 0 ? 4.2 : -4.2)) }, short };
    if (!this.ents.length) this.setupFormationPreview();
    this.ball = { st: 'kick', x: los - 7, y: MIDY, z: 0 };
    this.phase = 'fgflight';
  }
  stepFG(dt) {
    const f = this.fg; f.t += dt; const u = Math.min(1, f.t / f.T);
    this.ball.x = f.from.x + (f.to.x - f.from.x) * u; this.ball.y = f.from.y + (f.to.y - f.from.y) * u;
    this.ball.z = 6 * u * (1 - u) * 2 + u * (f.short ? 0 : 3.2);
    if (u < 1) return;
    const O = this.poss;
    this.phase = 'post'; this.phaseT = 2.2;
    if (f.pat) {
      if (f.good) { this.addScore(O, 1); this.emit({ k: 'banner', text: 'GOOD!', sub: 'Extra point', color: this.teams[O].colors.a }); this.emit({ k: 'sfx', s: 'good' }); }
      else { this.emit({ k: 'banner', text: 'NO GOOD!', sub: 'Extra point missed', color: '#555' }); this.emit({ k: 'sfx', s: 'miss' }); }
      this.post = () => this.afterScoreKick(O); return;
    }
    if (f.good) {
      this.addScore(O, 3); this.ann('fg'); this.emit({ k: 'banner', text: 'IT’S GOOD!', sub: '3 points ' + this.teams[O].name, color: this.teams[O].colors.a, big: true }); this.emit({ k: 'sfx', s: 'good' });
      if (this.ot) { this.otPossessionEnd(); return; }
      this.post = () => this.startKickoff(O);
    } else {
      this.ann('fgMiss'); this.emit({ k: 'banner', text: 'NO GOOD!', sub: 'Field goal missed', color: '#555' }); this.emit({ k: 'sfx', s: 'miss' });
      if (this.ot) { this.otPossessionEnd(); return; }
      this.clockAfter(5);
      this.poss = 1 - O; this.ballOn = Math.max(12, L - this.ballOn); this.down = 1; this.toGo = 10;
      this.post = () => this.nextSnap();
    }
  }
  resolveKickCatch() {
    const b = this.ball, r = b.target;
    if (this.touchbackPending) {
      this.touchbackPending = false;
      this.phase = 'post'; this.phaseT = 1.6;
      this.emit({ k: 'banner', text: 'TOUCHBACK', sub: 'Ball at the 12', color: '#2d6a4f' });
      this.ballOn = 12; this.down = 1; this.toGo = 10;
      this.post = () => this.nextSnap(); return;
    }
    // muff chance
    if (Math.random() < 0.04 - r.s.hnd * 0.003) {
      this.ball = { st: 'loose', x: b.tx, y: b.ty, z: 0.5, vx: rnd(-3, 3), vy: rnd(-3, 3), t: 0, lastT: r.t };
      this.ann('fumble'); return;
    }
    // returner catches wherever he is if close, else ball bounces to him
    r.x = b.tx; r.y = b.ty;
    this.giveBall(r); this.setCarrier(r);
    this.play.catchX = r.x; this.play.retStart = r.x;
    this.emit({ k: 'sfx', s: 'catch' });
  }
  endReturn(r) {
    const pl = this.play; const R = this.poss, K = 1 - R;
    const team = r.team ?? R;
    if (r.type === 'td') {
      this.addScore(team, 6);
      const c = this.carrier;
      this.emit({ k: 'td', team, pid: c && c.id });
      this.emit({ k: 'banner', text: 'TOUCHDOWN!', sub: (c ? c.P.name : '') + (team === R ? ' — return!' : ''), color: this.teams[team].colors.a, big: true });
      if (c) { this.say(c, pick(c.P.quotes), 3.5); c.celebrate = true; this.ps(team, c.id).td++; }
      this.ann('tdOff', { name: c ? c.P.short : 'He', team: this.teams[team].name });
      this.trigger(team, 'touchdown');
      this.phaseT = 3.2;
      if (team !== R) this.poss = team;
      this.post = () => this.startPAT(team);
      return;
    }
    const x = clamp(r.x, -EZ, L + EZ);
    if (team === R) {
      let nb = x; if (nb <= 0) nb = 12;
      const ret = Math.round(nb - (pl.retStart ?? nb));
      if (ret >= 25) { this.trigger(R, 'bigReturn'); this.ann('bigRun', { name: this.carrier ? this.carrier.P.short : 'He' }); }
      this.ballOn = clamp(nb, 1, L - 1); this.down = 1; this.toGo = Math.min(10, L - this.ballOn);
      this.driveFirsts = 0; this.drivePlays = 0;
      this.post = () => this.nextSnap();
    } else { // kicking team recovered a fumble
      this.trigger(K, 'fumbleRec');
      this.poss = K; this.ballOn = clamp(L - x, 1, L - 1); this.down = 1; this.toGo = Math.min(10, L - this.ballOn);
      this.post = () => this.nextSnap();
    }
  }

  // ------------------------------------------------------------ PAT / 2-point
  startPAT(team) {
    this.poss = team;
    if (this.ot && this.ot.round >= 3) { this.patChoice('two'); return; }
    this.phase = 'pat'; this.phaseT = 0; this.patTeam = team; this.calls = [null, null];
    this.setupFormationPreview();
    if (!this.isHuman(team)) {
      const diff = this.teams[team].score - this.teams[1 - team].score;
      const late = this.quarter >= 4 && this.clock < 90;
      const two = (late && [-2, -5, 1, -10].includes(diff)) || Math.random() < 0.08;
      setTimeout(() => {}, 0);
      this.cpuPat = two ? 'two' : 'kick';
    } else this.cpuPat = null;
    this.emit({ k: 'patChoice', team });
  }
  stepPat(dt) {
    this.phaseT += dt;
    if (this.opt.callTimeout && this.phaseT > this.opt.callTimeout && !this.cpuPat) { this.patChoice('kick'); return; }
    if (this.cpuPat && this.phaseT > 1) { const c = this.cpuPat; this.cpuPat = null; this.patChoice(c); }
  }
  patChoice(c) {
    if (this.phase !== 'pat' && !(this.ot && this.ot.round >= 3)) return;
    const team = this.poss;
    if (c === 'kick') { this.startFG(true); this.ensurePATFormation(); return; }
    this.conversion = true; this.pendingConvTeam = team; this.down = 1; this.toGo = 3;
    this.ballOn = L - 3;
    this.enterCall();
  }
  ensurePATFormation() { const sv = this.ballOn; this.ballOn = L - 3; this.setupFormationPreview(); this.ballOn = sv; }
  afterScoreKick(scorer) {
    if (this.ot) { this.otPossessionEnd(); const f = this.post; this.post = null; if (f) { this.phase = 'post'; this.phaseT = 1.6; this.post = f; } return; }
    this.startKickoff(scorer);
  }

  // ------------------------------------------------------------ instant powers & triggers
  instantPower(id) {
    const O = this.poss, T = this.teams[O];
    const p = T.powers.find(q => q.id === id && !q.used); if (!p) { this.enterCall(); return; }
    p.used = true;
    const key = PRES_BY_ID[id].power, pw = POWERS[key];
    this.setupFormationPreview();
    const e = this.ents.find(x => x.id === id && x.t === O) || this.ents[0];
    this.announcePower({ id, key, pw }, O);
    this.phase = 'post'; this.phaseT = 2.6;
    if (key === 'tophat') {
      const target = Math.min(L - 1, this.ballOn + this.toGo + 0.5);
      this.fxList.push({ k: 'hat', t: 2.2, from: { x: e.x, y: e.y }, to: { x: target, y: MIDY } });
      this.emit({ k: 'sfx', s: 'magic' });
      this.post = () => { this.ballOn = target; this.down = 1; this.toGo = Math.min(10, L - target); this.teams[O].stats.first++; this.emit({ k: 'banner', text: 'MAGIC FIRST DOWN!', sub: 'Courtesy of Honest Abe', color: '#222' }); this.nextSnap(); };
    } else if (key === 'louisiana') {
      const target = Math.min(L - 1, this.ballOn + 15);
      this.fxList.push({ k: 'deed', t: 2.2, from: { x: this.ballOn, y: MIDY }, to: { x: target, y: MIDY } });
      this.emit({ k: 'sfx', s: 'cash' });
      this.post = () => {
        const gained = target - this.ballOn; this.ballOn = target;
        if (target >= this.fdLineFor()) { this.down = 1; this.toGo = Math.min(10, L - target); } else { this.toGo = Math.max(0.5, this.toGo - gained); }
        this.emit({ k: 'banner', text: '+15 YARDS!', sub: 'Sold, for $15 million', color: '#14532d' }); this.nextSnap();
      };
    }
  }
  fdLineFor() { return this.ballOn + this.toGo; }
  trigger(team, kind) {
    if (!this.trigPlay) this.trigPlay = [-1, -1];
    if (this.trigPlay[team] === this.playNo) return;
    const T = this.teams[team];
    const held = T.powers.filter(p => !p.used).length;
    if (held >= 2) return;
    if (T.lastEarn != null && this.playNo - T.lastEarn < 5) return;
    const chance = { touchdown: 0.4, pick: 0.8, fumbleRec: 0.8, sack: 0.35, bigRun: 0.6, bigPass: 0.55, threeFirst: 0.85, stop: 0.6, tfl: 0.2, bigReturn: 0.7, goalStand: 1 }[kind] ?? 0.4;
    if (Math.random() > chance) return;
    // pick a president on the roster whose power isn't already earned (prefer the side that fits)
    const avail = T.roster.filter(id => !T.earned.has(id));
    if (!avail.length) return;
    const defensive = ['sack', 'pick', 'fumbleRec', 'stop', 'tfl', 'goalStand'].includes(kind);
    const pref = avail.filter(id => (POWERS[PRES_BY_ID[id].power].side === 'D') === defensive);
    const id = pick(pref.length ? pref : avail);
    T.earned.add(id); T.powers.push({ id, used: false }); T.lastEarn = this.playNo;
    this.trigPlay[team] = this.playNo;
    const pw = POWERS[PRES_BY_ID[id].power];
    this.emit({ k: 'earned', team, pid: id, name: pw.name, why: POWER_TRIGGERS[kind].label });
    this.ann('earned', { team: T.name, power: pw.name });
  }

  // summary for game over screens
  summary() {
    const players = Object.values(this.pstats);
    let mvp = null, mv = -1;
    for (const p of players) { const v = p.rush + p.rec + p.pass * 0.5 + p.tkl * 8 + p.sack * 15 + p.int * 25 + p.td * 30 + (p.team === this.winner ? 20 : 0); if (v > mv) { mv = v; mvp = p; } }
    return { mvp, players };
  }
}

if (typeof module !== 'undefined') module.exports = { Game, autoLineup, teamRating, L, W, EZ, MIDY, DIFF, clamp, pick, rnd, hyp };
