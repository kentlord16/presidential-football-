// ============================================================
//  OVAL OFFICE FOOTBALL — renderer + snapshot (shared by local play and online guests)
// ============================================================
'use strict';

const PRES_IDX = Object.fromEntries(PRESIDENTS.map((p, i) => [p.id, i]));

// ---------- snapshot: compact, JSON-safe view of the game ----------
const Snap = {
  make(G) {
    const r2 = v => Math.round(v * 100) / 100;
    const b = G.ball;
    const holder = b && b.st === 'held' ? b.h : null;
    const e = G.ents.map(x => {
      let f = 0;
      if (Math.hypot(x.vx, x.vy) > 0.6) f |= 1; if (x.fallen) f |= 2; if (x.celebrate) f |= 4; if (x.dive > 0) f |= 8;
      if (x === holder) f |= 16; if (x.boat && G.fx && G.fx.delaware) f |= 32; if (x.fx.giant) f |= 64; if (x.fx.horse) f |= 128; if (x.fx.jemmy) f |= 256; if (x.juke > 0) f |= 512;
      if (x.eng) f |= 1024;
      return [x.uid, x.t, PRES_IDX[x.id], r2(x.x), r2(x.y), x.face, r2(x.anim % 1000), f, r2(x.vx), r2(x.vy)];
    });
    let bs = null;
    if (b) {
      const p = holder ? { x: holder.x, y: holder.y } : b;
      bs = [b.st, r2(p.x), r2(p.y), r2(b.z || 0), b.rocket ? 1 : 0, b.kick ? 1 : 0];
    }
    let rv = null;
    if (G.phase === 'live' && G.play && !G.play.isReturn && G.play.kind === 'pass' && !G.play.thrown && holder && holder.role === 'QB' && !G.play.crossed && !(G.play.off.flicker && !G.play.flick2)) rv = G.receivers().map(x => x.uid);
    if (G.phase === 'presnap' && G.play && G.play.kind === 'pass') rv = G.receivers().map(x => x.uid);
    return {
      f: G.field.id, q: G.quarter, clk: Math.ceil(G.clock), poss: G.poss, bo: r2(G.ballOn), dn: G.down, tg: r2(G.toGo), los: r2(G.los ?? G.ballOn), fd: r2(G.fdLine ?? 0),
      ph: G.phase, ot: G.ot ? G.ot.round : 0, conv: !!G.conversion, sc: [G.teams[0].score, G.teams[1].score],
      e, b: bs, fx: G.fx ? Object.keys(G.fx) : [], fl: G.fxList.map(f => ({ ...f })),
      bub: G.bubble ? [G.bubble.uid, G.bubble.text] : null,
      m: G.meter ? [G.meter.kind, G.meter.team, G.meter.stage, r2(G.meter.v), r2(G.meter.power)] : null,
      sel: G.sel.map(x => x ? x.uid : 0), rv, cam: r2(G.camX),
      pw: G.teams.map(t => t.powers.map(p => [p.id, p.used ? 1 : 0])),
      calls: G.calls.map(c => !!c), patT: G.phase === 'pat' ? G.poss : -1,
      kind: G.play ? (G.play.isReturn ? 'kick' : G.play.kind) : null, thrown: G.play ? !!G.play.thrown : false,
      over: !!G.over, win: G.winner ?? null, ts: G.t,
    };
  },
};

// ---------- renderer ----------
const Render = (() => {
  const VW = 960, VH = 540, PX = 31, PY = 14.2, FY0 = 140;
  let cv, c, S, T, me = 0, zoom = 1, shake = 0;
  const parts = [];
  function init(canvas) { cv = canvas; c = cv.getContext('2d'); }
  function setShake(v) { shake = Math.max(shake, v); }

  function proj(x, y) {
    const k = 0.86 + 0.14 * (y / W);
    return { x: VW / 2 + (x - S.cam) * PX * k * zoom, y: FY0 + y * PY, k };
  }
  const teamCol = t => T[t].colors;

  function frame(snap, teams, meIdx, dt) {
    S = snap; T = teams; me = meIdx;
    const F = FIELDS.find(f => f.id === S.f) || FIELDS[0];
    c.save();
    if (shake > 0) { c.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake); shake = Math.max(0, shake - dt * 30); }
    drawBackdrop(F);
    drawField(F);
    drawFieldFx('under');
    drawEnts();
    drawFieldFx('over');
    drawParticles(dt);
    if (F.slick) drawSnow(dt);
    drawHUD();
    if (S.m) drawMeter();
    if (S.fl.some(f => f.k === 'flash')) { const f = S.fl.find(f => f.k === 'flash'); c.fillStyle = `rgba(255,255,230,${Math.min(0.85, f.t)})`; c.fillRect(0, 0, VW, VH); }
    c.restore();
  }

  // ---------------------------------------------- backdrop
  function drawBackdrop(F) {
    const g = c.createLinearGradient(0, 0, 0, FY0);
    g.addColorStop(0, Art.shade(F.sky, -0.12)); g.addColorStop(1, F.sky);
    c.fillStyle = g; c.fillRect(0, 0, VW, FY0);
    // clouds
    const off = (S.cam * 3) % 1200;
    c.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 4; i++) { const x = ((i * 330 - off * 0.3) % 1320 + 1320) % 1320 - 180, y = 22 + (i % 2) * 18; Art.ell(c, x, y, 40, 11, 'rgba(255,255,255,0.75)'); Art.ell(c, x + 26, y - 6, 26, 12, 'rgba(255,255,255,0.75)'); Art.ell(c, x - 24, y + 2, 22, 8, 'rgba(255,255,255,0.75)'); }
    // landmark (parallax)
    const px = VW / 2 - (S.cam - 30) * 7;
    c.save(); c.translate(px, FY0 - 26);
    drawLandmark(F.deco);
    c.restore();
    // treeline / hedge
    c.fillStyle = Art.shade(F.edge, -0.15);
    for (let x = -40; x < VW + 40; x += 34) { const ox = ((x - S.cam * 12) % 34 + 34) % 34; Art.circ(c, x + ox - 17, FY0 - 22, 22, Art.shade(F.edge, -0.12)); }
    // crowd bleachers/fence
    c.fillStyle = '#8b6f47'; c.fillRect(0, FY0 - 26, VW, 26);
    c.fillStyle = '#a3845a'; for (let x = 0; x < VW; x += 12) c.fillRect(x + ((-S.cam * PX) % 12 + 12) % 12, FY0 - 26, 3, 26);
    drawCrowd();
  }
  const crowdSeed = Array.from({ length: 70 }, (_, i) => ({ x: i * 26 + (i * 37) % 13, c: ['#e63946', '#457b9d', '#f4a261', '#2a9d8f', '#e9c46a', '#8338ec', '#ff006e', '#fb8500'][i % 8], s: ['#f2d0b5', '#8d5a3b', '#e8b48c', '#c68642', '#f6dcc4'][i % 5], ph: i * 1.7 }));
  function drawCrowd() {
    const t = S.ts || 0;
    const ex = (S.ph === 'post' && S.fl) ? 1 : 0;
    for (const p of crowdSeed) {
      const x = ((p.x - S.cam * PX * 0.95) % 1820 + 1820) % 1820 - 60;
      if (x < -20 || x > VW + 20) continue;
      const jump = Math.max(0, Math.sin(t * (4 + ex * 6) + p.ph)) * (2 + ex * 4);
      const y = FY0 - 24 - jump;
      c.fillStyle = p.c; Art.rr(c, x - 6, y, 12, 14, 4); c.fill();
      Art.circ(c, x, y - 5, 5.5, p.s);
    }
  }
  function drawLandmark(kind) {
    c.save();
    const W1 = '#f5f5f0', SH = '#d9d9d0';
    switch (kind) {
      case 'whitehouse':
        c.fillStyle = W1; c.fillRect(-150, -60, 300, 60); c.fillStyle = SH; c.fillRect(-150, -60, 300, 6);
        c.beginPath(); c.moveTo(-40, -60); c.quadraticCurveTo(0, -105, 40, -60); c.fill();
        c.fillStyle = W1; for (let i = -3; i <= 3; i++) c.fillRect(i * 12 - 3, -58, 6, 58);
        c.fillStyle = '#9fb7c9'; for (let i = 0; i < 8; i++) { c.fillRect(-140 + i * 14, -44, 7, 12); c.fillRect(56 + i * 11, -44, 7, 12); }
        c.fillStyle = '#c33'; c.fillRect(-2, -125, 2, 30); c.fillStyle = '#c33'; c.fillRect(0, -125, 18, 10); c.fillStyle = '#336'; c.fillRect(0, -125, 7, 5);
        break;
      case 'barn':
        c.fillStyle = '#b23a2a'; c.fillRect(-60, -50, 120, 50); c.beginPath(); c.moveTo(-70, -50); c.lineTo(0, -95); c.lineTo(70, -50); c.fill();
        c.fillStyle = '#fff'; c.fillRect(-15, -35, 30, 35); c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(-15, -35); c.lineTo(15, 0); c.moveTo(15, -35); c.lineTo(-15, 0); c.stroke();
        c.fillStyle = '#f5f0e6'; c.fillRect(150, -45, 140, 45); c.beginPath(); c.moveTo(140, -45); c.lineTo(220, -75); c.lineTo(300, -45); c.fill(); for (let i = 0; i < 6; i++) { c.fillStyle = '#fff'; c.fillRect(158 + i * 22, -42, 6, 42); }
        break;
      case 'rushmore':
        c.fillStyle = '#9a958c'; c.beginPath(); c.moveTo(-260, 0); c.lineTo(-180, -90); c.lineTo(-90, -120); c.lineTo(20, -128); c.lineTo(130, -105); c.lineTo(230, -70); c.lineTo(300, 0); c.fill();
        [-120, -50, 25, 95].forEach((x, i) => { Art.ell(c, x, -78 + i * 4, 24, 30, '#b5b0a6'); Art.ell(c, x + 6, -82 + i * 4, 4, 3, '#7d786f'); Art.ell(c, x - 8, -82 + i * 4, 4, 3, '#7d786f'); c.fillStyle = '#8a857c'; c.fillRect(x - 6, -64 + i * 4, 12, 3); });
        break;
      case 'pines':
        for (let i = -6; i < 7; i++) { const x = i * 48, h = 70 + (i * 13 % 3) * 15; c.fillStyle = '#1f4d2b'; c.beginPath(); c.moveTo(x - 24, 0); c.lineTo(x, -h); c.lineTo(x + 24, 0); c.fill(); c.fillStyle = '#5a3a1a'; c.fillRect(x - 3, -6, 6, 6); }
        c.fillStyle = '#7b5a3a'; c.fillRect(-30, -36, 60, 36); c.beginPath(); c.moveTo(-36, -36); c.lineTo(0, -58); c.lineTo(36, -36); c.fillStyle = '#5b3b22'; c.fill();
        break;
      case 'monument':
        c.fillStyle = '#ece8e0'; c.beginPath(); c.moveTo(-10, 0); c.lineTo(-7, -150); c.lineTo(0, -165); c.lineTo(7, -150); c.lineTo(10, 0); c.fill();
        c.fillStyle = '#f2efe8'; c.fillRect(170, -40, 120, 40); c.beginPath(); c.arc(230, -40, 34, Math.PI, 0); c.fill(); c.fillRect(226, -95, 8, 22);
        c.fillStyle = '#e6e1d6'; c.fillRect(-300, -40, 110, 40); for (let i = 0; i < 8; i++) { c.fillStyle = '#fff'; c.fillRect(-296 + i * 13, -36, 6, 36); }
        break;
      case 'cabins':
        for (let i = -3; i <= 3; i++) { const x = i * 95; c.fillStyle = '#6d4c33'; c.fillRect(x - 28, -30, 56, 30); c.fillStyle = '#f0f4f7'; c.beginPath(); c.moveTo(x - 34, -30); c.lineTo(x, -52); c.lineTo(x + 34, -30); c.fill(); c.fillStyle = '#d9a45b'; c.fillRect(x - 6, -18, 12, 18); }
        break;
    }
    c.restore();
  }

  // ---------------------------------------------- field
  function quad(x0, y0, x1, y1, fill) {
    const a = proj(x0, y0), b = proj(x1, y0), d = proj(x1, y1), e = proj(x0, y1);
    c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(d.x, d.y); c.lineTo(e.x, e.y); c.closePath(); c.fillStyle = fill; c.fill();
  }
  function line(x0, y0, x1, y1, col, w) { const a = proj(x0, y0), b = proj(x1, y1); c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); }
  function drawField(F) {
    const xmin = S.cam - 22, xmax = S.cam + 22;
    // out of bounds margins
    quad(xmin - 5, -2.2, xmax + 5, W + 3.4, Art.shade(F.edge, 0.05));
    // stripes
    for (let x = -EZ; x < L + EZ; x += 5) {
      if (x + 5 < xmin || x > xmax) continue;
      quad(x, 0, x + 5, W, F.grass[((x + EZ) / 5) % 2 | 0]);
    }
    // end zones
    const ez = (x0, t) => {
      const col = teamCol(t);
      quad(x0, 0, x0 + EZ, W, Art.shade(col.a, 0.15));
      quad(x0, 0, x0 + EZ, W, 'rgba(0,0,0,0.08)');
      const mid = proj(x0 + EZ / 2, W / 2);
      c.save(); c.translate(mid.x, mid.y); c.rotate(x0 < 0 ? -Math.PI / 2 : Math.PI / 2);
      c.fillStyle = col.c; c.globalAlpha = 0.85; c.font = `900 ${Math.round(34 * mid.k)}px 'Bungee', 'Arial Black', sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(T[t].name.toUpperCase().slice(0, 16), 0, 0); c.restore();
    };
    ez(-EZ, S.poss); ez(L, 1 - S.poss);
    // lines
    line(-EZ, 0, L + EZ, 0, '#fff', 3); line(-EZ, W, L + EZ, W, '#fff', 3);
    for (let x = -EZ; x <= L + EZ; x += 5) {
      if (x < xmin - 2 || x > xmax + 2) continue;
      const goal = x === 0 || x === L;
      line(x, 0, x, W, goal ? '#fff' : 'rgba(255,255,255,0.75)', goal ? 4 : 2);
      if (x > 0 && x < L) {
        for (let h = 0; h < 2; h++) { const hy = h ? W * 0.62 : W * 0.38; line(x, hy - 0.4, x, hy + 0.4, '#fff', 2); }
        if (x % 10 === 0) {
          const n = x <= 30 ? x : L - x;
          for (const yy of [2.4, W - 2.2]) { const p = proj(x, yy); c.fillStyle = 'rgba(255,255,255,0.85)'; c.font = `bold ${Math.round(20 * p.k)}px 'Bungee','Arial Black',sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), p.x, p.y); }
        }
      }
    }
    // hash ticks every yard
    for (let x = Math.ceil(Math.max(0, xmin)); x < Math.min(L, xmax); x++) { if (x % 5) { line(x, 0.1, x, 0.6, 'rgba(255,255,255,0.6)', 1.5); line(x, W - 0.6, x, W - 0.1, 'rgba(255,255,255,0.6)', 1.5); } }
    // scrimmage + first down lines
    const scrim = ['call', 'presnap', 'live', 'pat', 'meter'].includes(S.ph) && S.kind !== 'kick' && !(S.ph === 'live' && S.kind === 'kick');
    if (scrim && S.ph !== 'meter') {
      line(S.los, 0, S.los, W, '#3a7bff', 4);
      if (!S.conv && S.fd > 0 && S.fd < L && (S.ph !== 'call' || true)) line(S.fd, 0, S.fd, W, '#ffd400', 4);
    }
    // goal posts (behind)
    drawPosts(-EZ, true); drawPosts(L + EZ, true);
    // sideline chain crew marker
    if (scrim) { const p = proj(S.fd, W + 1.6); c.fillStyle = '#ff7b00'; c.fillRect(p.x - 2, p.y - 22, 4, 22); c.fillStyle = '#ffd400'; c.fillRect(p.x - 9, p.y - 28, 18, 9); c.fillStyle = '#222'; c.font = 'bold 9px Arial'; c.textAlign = 'center'; c.fillText(String(S.dn || ''), p.x, p.y - 20); }
  }
  function drawPosts(x, back) {
    const a = proj(x, W / 2 - 3), b = proj(x, W / 2 + 3), base = proj(x, W / 2 + 0.5);
    c.strokeStyle = '#ffd400'; c.lineWidth = 5; c.lineCap = 'round';
    c.beginPath(); c.moveTo(base.x, base.y); c.lineTo(base.x, base.y - 70); c.stroke();
    c.beginPath(); c.moveTo(a.x, base.y - 70); c.lineTo(b.x, base.y - 70); c.stroke();
    c.beginPath(); c.moveTo(a.x, base.y - 70); c.lineTo(a.x, base.y - 160); c.moveTo(b.x, base.y - 70); c.lineTo(b.x, base.y - 160); c.stroke();
  }
  function drawObstacle(x, y, r, kind) {
    const p = proj(x, y); const s = p.k;
    Art.ell(c, p.x, p.y + 4, r * PX * 0.9, r * PY * 0.7, 'rgba(0,0,0,0.25)');
    if (kind === 'tree') { c.fillStyle = '#6b4423'; c.fillRect(p.x - 7 * s, p.y - 40 * s, 14 * s, 40 * s); Art.circ(c, p.x, p.y - 62 * s, 34 * s, '#2f7a2f'); Art.circ(c, p.x - 18 * s, p.y - 50 * s, 22 * s, '#3c8c3a'); Art.circ(c, p.x + 16 * s, p.y - 72 * s, 20 * s, '#48a046'); }
    else if (kind === 'rock') { Art.ell(c, p.x, p.y - 10 * s, 30 * s, 20 * s, '#8e8a85'); Art.ell(c, p.x - 6 * s, p.y - 16 * s, 16 * s, 9 * s, '#aaa59f'); }
    else if (kind === 'haybale') { c.fillStyle = '#e0b84c'; Art.rr(c, p.x - 26 * s, p.y - 28 * s, 52 * s, 30 * s, 6 * s); c.fill(); c.strokeStyle = '#b38a2a'; c.lineWidth = 2; c.beginPath(); c.moveTo(p.x - 10 * s, p.y - 28 * s); c.lineTo(p.x - 10 * s, p.y); c.moveTo(p.x + 10 * s, p.y - 28 * s); c.lineTo(p.x + 10 * s, p.y); c.stroke(); }
  }

  // ---------------------------------------------- entities
  function drawEnts() {
    const holderUid = S.e.find(e => e[7] & 16);
    const list = S.e.slice().sort((a, b) => a[4] - b[4]);
    const rv = S.rv && (me < 0 || S.poss === me) ? S.rv : null;
    const fxs = new Set(S.fx);
    // ball shadow & ball if not held
    const drawBallAt = () => {
      if (!S.b) return;
      const [st, bx, by, bz, rocket] = S.b;
      if (st === 'held' && holderUid) return;
      const p = proj(bx, by);
      Art.ell(c, p.x, p.y, 6 * p.k, 2.5 * p.k, 'rgba(0,0,0,0.3)');
      const sy = p.y - bz * 14 * p.k - 6;
      if (rocket) { for (let i = 1; i < 6; i++) Art.circ(c, p.x - i * 7, sy + i * 1.2, 6 - i, `rgba(255,${120 + i * 20},0,${0.8 - i * 0.12})`); }
      Art.drawBall(c, p.x, sy, 1.15 * p.k, (S.ts * 12) % 6.28 * (st === 'air' ? 1 : 0));
    };
    let ballDrawn = false;
    const by = S.b ? S.b[2] : 0;
    const F = FIELDS.find(f => f.id === S.f) || FIELDS[0];
    const obs = (F.obstacles || []).map(ob => ({ x: S.poss === 0 ? ob[0] : L - ob[0], y: ob[1], r: ob[2], k: ob[3], done: false }));
    for (const e of list) {
      for (const ob of obs) if (!ob.done && ob.y < e[4]) { drawObstacle(ob.x, ob.y, ob.r, ob.k); ob.done = true; }
      if (!ballDrawn && e[4] > by) { drawBallAt(); ballDrawn = true; }
      const [uid, t, pi, x, y, face, anim, f, vx, vy] = e;
      const P = PRESIDENTS[pi]; const p = proj(x, y);
      let sc = (0.82 + 0.25 * (y / W)) * 1.32;
      if (f & 64) sc *= 1.9; if (f & 256) sc *= 0.55;
      // selection ring
      const isSel = me >= 0 && S.sel[me] === uid;
      if (isSel) { c.save(); c.globalAlpha = 0.85 + Math.sin(S.ts * 8) * 0.15; c.strokeStyle = '#fff200'; c.lineWidth = 3; c.beginPath(); c.ellipse(p.x, p.y, 16 * sc, 6 * sc, 0, 0, 6.28); c.stroke(); c.restore(); }
      if (f & 32) drawBoat(p.x, p.y, sc, face);
      if (f & 128) drawHorse(p.x, p.y, sc, face);
      if (fxs.has('teflon') && t === S.poss && (f & 16)) { c.save(); c.globalAlpha = 0.5 + Math.sin(S.ts * 10) * 0.2; c.strokeStyle = '#e0f4ff'; c.lineWidth = 4; c.beginPath(); c.ellipse(p.x, p.y - 22 * sc, 20 * sc, 30 * sc, 0, 0, 6.28); c.stroke(); c.restore(); }
      if (fxs.has('yeswecan') && t === S.poss) { Art.circ(c, p.x, p.y - 20 * sc, 22 * sc, 'rgba(255,215,0,0.18)'); }
      if (fxs.has('wolverine') && t === S.poss && P && (f & 16) && !(S.kind === 'run')) { c.save(); c.strokeStyle = 'rgba(255,203,5,0.7)'; c.lineWidth = 3; c.setLineDash([6, 4]); c.beginPath(); c.arc(p.x, p.y - 15, 60, 0, 6.28); c.stroke(); c.restore(); }
      if (f & 512) { c.save(); c.globalAlpha = 0.3; Art.drawPlayer(c, P, p.x - vx * 4, p.y - vy * 3, { colors: teamCol(t), face, anim, moving: true, scale: sc, num: P.num }); c.restore(); }
      const opts = { colors: teamCol(t), face, anim, moving: !!(f & 1), fallen: !!(f & 2), celebrate: !!(f & 4), dive: !!(f & 8), carrier: !!(f & 16), scale: sc, num: P.num };
      if (fxs.has('bigstick') && t !== S.poss) opts.stick = true;
      if (fxs.has('wiretap') && t !== S.poss) opts.headphones = true;
      if (f & 64) drawTub(p.x, p.y, sc);
      Art.drawPlayer(c, P, p.x, p.y - ((f & 32) ? 8 * sc : 0) - ((f & 128) ? 14 * sc : 0), opts);
      // status overlays
      if ((fxs.has('fireside') || fxs.has('silent')) && t !== S.poss && !(f & 2)) { c.fillStyle = '#fff'; c.font = `bold ${Math.round(12 * sc)}px Arial`; c.textAlign = 'center'; c.fillText(fxs.has('fireside') ? 'z Z' : '…', p.x + 10 * sc, p.y - 48 * sc - Math.sin(S.ts * 3 + uid) * 3); }
      if (fxs.has('sax') && t === S.poss && !(f & 16)) { c.fillStyle = '#ffe066'; c.font = `bold ${Math.round(14 * sc)}px Arial`; c.textAlign = 'center'; c.fillText('♪', p.x + Math.sin(S.ts * 5 + uid) * 8, p.y - 50 * sc); }
      if (fxs.has('points') && t !== S.poss) { c.fillStyle = 'rgba(255,255,200,0.9)'; c.font = `bold ${Math.round(12 * sc)}px Arial`; c.textAlign = 'center'; c.fillText('★', p.x + Math.cos(S.ts * 6 + uid) * 12, p.y - 50 * sc + Math.sin(S.ts * 6 + uid) * 4); }
      if (fxs.has('treatment') && t === S.poss && P && (f & 16) && S.kind === 'pass' && !S.thrown) { c.fillStyle = 'rgba(0,0,0,0.25)'; Art.ell(c, p.x + 20, p.y - 30, 26, 38, 'rgba(20,10,10,0.25)'); }
      // receiver badges
      if (rv) { const i = rv.indexOf(uid); if (i >= 0) drawBadge(p.x, p.y - 56 * sc, i + 1, teamCol(t)); }
      if (isSel && (S.ph === 'live' || S.ph === 'presnap')) { c.fillStyle = '#fff200'; c.beginPath(); const ay = p.y - 60 * sc - (rv && rv.includes(uid) ? 22 : 0); c.moveTo(p.x - 6, ay - 8); c.lineTo(p.x + 6, ay - 8); c.lineTo(p.x, ay); c.fill(); }
      // bubble
      if (S.bub && S.bub[0] === uid) drawBubble(p.x, p.y - 64 * sc, S.bub[1]);
    }
    for (const ob of obs) if (!ob.done) drawObstacle(ob.x, ob.y, ob.r, ob.k);
    if (!ballDrawn) drawBallAt();
  }
  function drawBadge(x, y, n, col) {
    Art.circ(c, x, y, 11, '#111'); Art.circ(c, x, y, 9, '#fff200');
    c.fillStyle = '#111'; c.font = "bold 13px 'Bungee', Arial"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), x, y + 1);
  }
  function drawBubble(x, y, text) {
    c.save(); c.font = "bold 13px 'Nunito', Arial, sans-serif";
    const words = text.split(' '), lines = []; let cur = '';
    for (const w of words) { const t = cur ? cur + ' ' + w : w; if (c.measureText(t).width > 190) { lines.push(cur); cur = w; } else cur = t; }
    lines.push(cur);
    const w = Math.max(...lines.map(l => c.measureText(l).width)) + 18, h = lines.length * 16 + 12;
    let bx = Math.min(VW - w - 6, Math.max(6, x - w / 2)), by = Math.max(FY0 - 60, y - h);
    c.fillStyle = '#fff'; c.strokeStyle = '#222'; c.lineWidth = 2.5; Art.rr(c, bx, by, w, h, 10); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(x - 6, by + h - 1); c.lineTo(x, by + h + 9); c.lineTo(x + 6, by + h - 1); c.fill(); c.stroke();
    c.fillStyle = '#222'; c.textAlign = 'center'; c.textBaseline = 'top'; lines.forEach((l, i) => c.fillText(l, bx + w / 2, by + 7 + i * 16));
    c.restore();
  }
  function drawBoat(x, y, s, d) {
    c.save(); c.translate(x, y);
    Art.ell(c, 0, 4 * s, 34 * s, 8 * s, 'rgba(80,160,255,0.55)');
    c.fillStyle = '#7a4a24'; c.beginPath(); c.moveTo(-30 * s * d, -12 * s); c.lineTo(32 * s * d, -12 * s); c.lineTo(22 * s * d, 2 * s); c.lineTo(-22 * s * d, 2 * s); c.closePath(); c.fill();
    c.fillStyle = '#5e3818'; c.fillRect(-26 * s, -12 * s, 52 * s, 3 * s);
    c.strokeStyle = '#d9c09a'; c.lineWidth = 3 * s; c.beginPath(); c.moveTo(-10 * s * d, -14 * s); c.lineTo(-24 * s * d, 6 * s); c.stroke();
    for (let i = 0; i < 4; i++) Art.circ(c, (-34 - i * 9) * s * d, 2 * s + Math.sin(S.ts * 10 + i) * 2, (4 - i) * s, 'rgba(255,255,255,0.7)');
    c.restore();
  }
  function drawHorse(x, y, s, d) {
    c.save(); c.translate(x, y); const g = Math.sin(S.ts * 14) * 3 * s;
    c.fillStyle = '#6b3e1e';
    Art.ell(c, 0, -16 * s, 20 * s, 9 * s, '#6b3e1e');
    c.fillRect(-16 * s, -12 * s, 4 * s, 12 * s + g); c.fillRect(12 * s, -12 * s, 4 * s, 12 * s - g); c.fillRect(-8 * s, -12 * s, 4 * s, 12 * s - g); c.fillRect(6 * s, -12 * s, 4 * s, 12 * s + g);
    c.save(); c.translate(18 * s * d, -22 * s); c.rotate(-0.6 * d); Art.ell(c, 4 * s * d, -4 * s, 6 * s, 11 * s, '#6b3e1e'); c.restore();
    c.strokeStyle = '#2b1a0c'; c.lineWidth = 3 * s; c.beginPath(); c.moveTo(-20 * s * d, -18 * s); c.lineTo(-27 * s * d, -8 * s); c.stroke();
    c.restore();
  }
  function drawTub(x, y, s) {
    c.save(); c.translate(x, y);
    c.fillStyle = '#f4f4f4'; c.strokeStyle = '#999'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(-26 * s, -14 * s); c.lineTo(26 * s, -14 * s); c.quadraticCurveTo(26 * s, 2 * s, 0, 2 * s); c.quadraticCurveTo(-26 * s, 2 * s, -26 * s, -14 * s); c.fill(); c.stroke();
    for (let i = 0; i < 5; i++) Art.circ(c, -18 * s + i * 9 * s, -16 * s - Math.abs(Math.sin(S.ts * 3 + i)) * 4 * s, 4 * s, 'rgba(255,255,255,0.9)');
    c.restore();
  }

  // ---------------------------------------------- effects
  function drawFieldFx(layer) {
    for (const f of S.fl) {
      if (layer === 'under') {
        if (f.k === 'peanuts') { for (const [x, y] of f.pts) { const p = proj(x, y); Art.ell(c, p.x, p.y, 4, 2.5, '#c8955a'); } }
      } else {
        if (f.k === 'burst') burst(f);
        if (f.k === 'hat') { const u = 1 - f.t / 2.2; const x = f.from.x + (f.to.x - f.from.x) * u, y = f.from.y + (f.to.y - f.from.y) * u; const p = proj(x, y); const hy = p.y - Math.sin(u * Math.PI) * 120 - 30; c.save(); c.translate(p.x, hy); c.rotate(u * 18); c.fillStyle = '#111'; Art.ell(c, 0, 10, 22, 5, '#111'); c.fillRect(-13, -22, 26, 32); c.fillStyle = '#4b3b2f'; c.fillRect(-13, 2, 26, 5); c.restore(); for (let i = 0; i < 6; i++) Art.circ(c, p.x - i * 10, hy + Math.sin(i + S.ts * 9) * 6, 3, 'rgba(255,240,150,0.9)'); }
        if (f.k === 'deed') { const u = 1 - f.t / 2.2; const x = f.from.x + (f.to.x - f.from.x) * u; const p = proj(x, MIDY); const hy = p.y - Math.sin(u * Math.PI) * 90 - 30; c.save(); c.translate(p.x, hy); c.rotate(Math.sin(u * 20) * 0.3); c.fillStyle = '#f6efd8'; c.fillRect(-20, -14, 40, 28); c.strokeStyle = '#7a5c2e'; c.strokeRect(-20, -14, 40, 28); c.fillStyle = '#14532d'; c.font = 'bold 12px Arial'; c.textAlign = 'center'; c.fillText('$15', 0, 4); c.restore(); }
        if (f.k === 'truck') { const u = 1 - f.t / 4.2; const x = f.x0 + (u - 0.5) * 24; const p = proj(x, 1.2); c.save(); c.translate(p.x, p.y); c.fillStyle = '#fff'; Art.rr(c, -40, -42, 80, 38, 6); c.fill(); c.fillStyle = '#ff8fb1'; c.fillRect(-40, -22, 80, 8); c.fillStyle = '#9ad1ff'; c.fillRect(20, -38, 16, 14); Art.circ(c, -24, -4, 8, '#222'); Art.circ(c, 24, -4, 8, '#222'); c.fillStyle = '#e85d75'; c.font = "bold 10px 'Bungee', Arial"; c.textAlign = 'center'; c.fillText('ICE CREAM', -6, -28); Art.ell(c, -6, -50, 8, 8, '#ffd1dc'); c.fillStyle = '#d9a35f'; c.beginPath(); c.moveTo(-12, -46); c.lineTo(0, -46); c.lineTo(-6, -36); c.fill(); c.restore(); }
      }
    }
    if (layer === 'under' && S.fx.includes('interstate')) {
      const car = S.e.find(e => e[7] & 16); if (car) { const y = car[4]; const a = proj(car[3], y - 1.2), b = proj(car[3] + 20, y - 1.2), d2 = proj(car[3] + 20, y + 1.2), e2 = proj(car[3], y + 1.2); c.fillStyle = 'rgba(60,60,60,0.55)'; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(d2.x, d2.y); c.lineTo(e2.x, e2.y); c.fill(); c.strokeStyle = '#ffd400'; c.setLineDash([12, 10]); c.lineWidth = 2; c.beginPath(); const m1 = proj(car[3], y), m2 = proj(car[3] + 20, y); c.moveTo(m1.x, m1.y); c.lineTo(m2.x, m2.y); c.stroke(); c.setLineDash([]); }
    }
    if (layer === 'under' && S.fx.includes('wall')) { /* bricks handled by burst */ }
  }
  function burst(f) {
    const p = proj(f.x, f.y); const u = 1 - f.t / 0.7;
    c.save(); c.translate(p.x, p.y - 26); c.globalAlpha = Math.max(0, 1 - u);
    if (f.kind === 'hit') { const r = 10 + u * 22; c.fillStyle = '#fff200'; c.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, rr = i % 2 ? r * 0.5 : r; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.fill(); c.fillStyle = '#e63946'; c.font = "bold 13px 'Bungee', Arial"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(['POW', 'BAM', 'WHAM', 'OOF'][(f.x * 7 | 0) % 4 < 0 ? 0 : (f.x * 7 | 0) % 4], 0, 0); }
    else if (f.kind === 'teflon') { c.strokeStyle = '#bfe9ff'; c.lineWidth = 3; for (let i = 0; i < 6; i++) { const a = i * 1.05; c.beginPath(); c.moveTo(Math.cos(a) * 8, Math.sin(a) * 8); c.lineTo(Math.cos(a) * (14 + u * 24), Math.sin(a) * (14 + u * 24)); c.stroke(); } c.fillStyle = '#fff'; c.font = "bold 11px 'Bungee', Arial"; c.textAlign = 'center'; c.fillText('SLIP!', 0, -18 - u * 10); }
    else if (f.kind === 'splash') { for (let i = 0; i < 9; i++) { const a = -Math.PI * (i / 8); Art.circ(c, Math.cos(a) * (8 + u * 30), Math.sin(a) * (8 + u * 26) + 20, 4, 'rgba(120,190,255,0.9)'); } }
    else if (f.kind === 'brick') { for (let i = 0; i < 7; i++) { c.fillStyle = '#b5523b'; c.fillRect(Math.cos(i) * u * 40 - 5, -Math.abs(Math.sin(i * 2)) * u * 40 + u * u * 30, 10, 6); } }
    else if (f.kind === 'swat') { c.fillStyle = '#fff'; c.font = "bold 15px 'Bungee', Arial"; c.textAlign = 'center'; c.fillText('SWAT!', 0, -u * 16); }
    c.restore();
  }
  const flakes = Array.from({ length: 90 }, () => ({ x: Math.random() * VW, y: Math.random() * VH, s: 1 + Math.random() * 2.5, v: 25 + Math.random() * 40, w: Math.random() * 6.28 }));
  function drawSnow(dt) {
    c.fillStyle = 'rgba(255,255,255,0.85)';
    for (const f of flakes) { f.y += f.v * dt; f.w += dt; f.x += Math.sin(f.w) * 12 * dt; if (f.y > VH) { f.y = -5; f.x = Math.random() * VW; } c.beginPath(); c.arc(f.x, f.y, f.s, 0, 6.28); c.fill(); }
  }
  function addConfetti(colA, colB) { for (let i = 0; i < 120; i++) parts.push({ x: Math.random() * VW, y: -20 - Math.random() * 200, vx: (Math.random() - 0.5) * 60, vy: 60 + Math.random() * 120, r: Math.random() * 6.28, c: [colA, colB, '#fff', '#ffd400'][i % 4], t: 4 }); }
  function drawParticles(dt) {
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.t -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 6; if (p.t <= 0 || p.y > VH + 20) { parts.splice(i, 1); continue; } c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = p.c; c.fillRect(-4, -2, 8, 4); c.restore(); }
  }

  // ---------------------------------------------- HUD
  function yardText(bo) { const b = Math.round(bo); if (b === 30) return 'MIDFIELD'; return b < 30 ? 'OWN ' + b : 'OPP ' + (L - b); }
  const ord = n => ['', '1st', '2nd', '3rd', '4th'][n] || n + 'th';
  function drawHUD() {
    const w = 560, h = 50, x = (VW - w) / 2, y = 8;
    c.save();
    c.fillStyle = 'rgba(15,20,35,0.88)'; Art.rr(c, x, y, w, h, 12); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 2; c.stroke();
    for (const t of [0, 1]) {
      const left = t === 0, tx = left ? x + 8 : x + w - 8, col = T[t].colors;
      c.fillStyle = col.a; Art.rr(c, left ? x + 4 : x + w - 214, y + 4, 210, h - 8, 9); c.fill();
      Art.drawLogo(c, T[t].logo, left ? x + 26 : x + w - 26, y + h / 2, 17, col);
      c.fillStyle = col.c; c.font = "15px 'Bungee', 'Arial Black', sans-serif"; c.textBaseline = 'middle'; c.textAlign = left ? 'left' : 'right';
      const nm = T[t].name.toUpperCase(); c.fillText(nm.length > 11 ? nm.slice(0, 10) + '.' : nm, left ? x + 48 : x + w - 48, y + 19);
      // power pips
      const held = (S.pw[t] || []).filter(p => !p[1]).length;
      for (let i = 0; i < held; i++) { const px = left ? x + 52 + i * 14 : x + w - 52 - i * 14; Art.circ(c, px, y + 37, 5, '#ffd400'); Art.circ(c, px, y + 37, 2.5, '#fff6b0'); }
      if (S.poss === t && S.ph !== 'final') { Art.drawBall(c, left ? x + 52 + held * 14 + 6 : x + w - 52 - held * 14 - 6, y + 37, 0.85); }
      c.fillStyle = col.c; c.font = "26px 'Bungee', 'Arial Black', sans-serif"; c.textAlign = 'center';
      c.fillText(String(S.sc[t]), left ? x + 186 : x + w - 186, y + h / 2 + 1);
    }
    // middle: quarter & clock
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = "13px 'Bungee', Arial";
    const qtxt = S.ot ? 'OT' + (S.ot > 1 ? S.ot : '') : ['', '1ST', '2ND', '3RD', '4TH'][S.q] || 'OT';
    c.fillText(qtxt, VW / 2, y + 17);
    c.font = "20px 'Bungee', Arial"; const m = Math.floor(S.clk / 60), s = S.clk % 60;
    c.fillStyle = S.clk <= 30 && !S.ot ? '#ff6b6b' : '#ffd400';
    c.fillText(S.ot ? '--' : `${m}:${String(s).padStart(2, '0')}`, VW / 2, y + 36);
    // down & distance strip
    if (['call', 'presnap', 'live', 'post'].includes(S.ph) && S.kind !== 'kick') {
      const dd = S.conv ? 'TWO-POINT TRY' : `${ord(S.dn)} & ${S.bo + S.tg >= L - 0.01 ? 'GOAL' : Math.max(1, Math.round(S.tg))}  ·  ${yardText(S.bo)}`;
      c.font = "bold 13px 'Nunito', Arial"; const tw = c.measureText(dd).width + 26;
      c.fillStyle = 'rgba(255,212,0,0.95)'; Art.rr(c, VW / 2 - tw / 2, y + h + 2, tw, 22, 8); c.fill();
      c.fillStyle = '#111'; c.fillText(dd, VW / 2, y + h + 14);
    }
    c.restore();
  }
  function drawMeter() {
    const [kind, team, stage, v, power] = S.m;
    const w = 320, h = 26, x = (VW - w) / 2, y = VH - 64;
    c.save();
    c.fillStyle = 'rgba(15,20,35,0.85)'; Art.rr(c, x - 14, y - 34, w + 28, h + 52, 12); c.fill();
    c.fillStyle = '#fff'; c.font = "14px 'Bungee', Arial"; c.textAlign = 'center';
    const label = { kickoff: 'KICKOFF', punt: 'PUNT', fg: 'FIELD GOAL', pat: 'EXTRA POINT' }[kind];
    const mine = me === team;
    c.fillText(label + (mine ? (stage === 0 ? ' — TAP FOR POWER' : ' — TAP TO AIM') : ''), VW / 2, y - 14);
    if (stage === 0) {
      const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#2ecc71'); g.addColorStop(0.7, '#f1c40f'); g.addColorStop(1, '#e74c3c');
      c.fillStyle = '#333'; Art.rr(c, x, y, w, h, 8); c.fill(); c.fillStyle = g; Art.rr(c, x, y, w * v, h, 8); c.fill();
    } else {
      c.fillStyle = '#333'; Art.rr(c, x, y, w, h, 8); c.fill();
      c.fillStyle = 'rgba(46,204,113,0.8)'; c.fillRect(x + w / 2 - 22, y, 44, h);
      c.fillStyle = 'rgba(241,196,15,0.5)'; c.fillRect(x + w / 2 - 50, y, 28, h); c.fillRect(x + w / 2 + 22, y, 28, h);
      c.fillStyle = '#fff'; c.fillRect(x + w * v - 2, y - 4, 4, h + 8);
      c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(x, y + h + 4, w * power, 4);
    }
    c.restore();
  }

  return { init, frame, proj, addConfetti, setShake, VW, VH, get S() { return S; } };
})();
