// ============================================================
//  OVAL OFFICE FOOTBALL — play controller: loop, input, overlays, online host/guest
// ============================================================
'use strict';

const Play = (() => {
  let G = null, cfg = null, teamsStatic = null, me = 0, couch = false, raf = 0, last = 0, acc = 0, lastEv = 0, paused = false;
  let net = null;       // { sess, role, guestSnap, lastIn:{}, callN, patN, ... }
  let curSnap = null, smooth = new Map();
  const keys = new Set();
  const pend = [{ act: 0, alt: 0, hike: 0, thr: -1 }, { act: 0, alt: 0, hike: 0, thr: -1 }];
  const joy = { x: 0, y: 0, on: false };
  const touchBtn = { a: false, b: false };
  let pbOpenFor = -1, pbArmed = null, pbFlip = false, couchTurn = 0, patOpen = false, modalKind = null;
  const tickerQ = [];

  // ------------------------------------------------ kits
  function hexRGB(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function colDist(a, b) { const x = hexRGB(a), y = hexRGB(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); }
  function awayKit(home, away) {
    if (colDist(home.colors.a, away.colors.a) > 110) return away;
    const a = away.colors;
    const alt = colDist(home.colors.a, a.b) > 110 ? { a: a.b, b: a.a, c: colDist(a.b, '#ffffff') > 200 ? '#ffffff' : '#1b1b1f' } : { a: '#f4f4f4', b: a.a, c: a.a };
    return { ...away, colors: alt };
  }
  // ------------------------------------------------ public
  function start(c) {
    c = { ...c, teams: [c.teams[0], awayKit(c.teams[0], c.teams[1])] };
    cfg = c; couch = !!c.couch; me = 0; net = null;
    const S = Store.d.settings;
    teamsStatic = c.teams.map(t => ({ name: t.name, town: t.town, colors: t.colors, logo: t.logo, roster: t.roster, lineup: t.lineup }));
    G = new Game({ teams: c.teams, field: c.field, qLen: c.qLen, difficulty: c.difficulty, ctrls: couch ? ['human', 'human'] : ['human', 'cpu'], autoSwitch: S.autoSwitch, allowTie: c.mode === 'quick' && false });
    enterGameScreen();
    Sound.stopMusic(); Sound.startCrowd();
    banner('COIN TOSS', `${G.teams[G.receiveFirst].name} will receive`, false, 2.0);
    Sound.play('coin');
  }
  function rematch() { if (cfg) start({ ...cfg }); }
  function enterGameScreen() {
    $('#scr-ui').hidden = true; $('#scr-game').hidden = false;
    lastEv = 0; acc = 0; paused = false; pbOpenFor = -1; finishing = false; pbArmed = null; patOpen = false; modalKind = null; smooth.clear(); curSnap = null;
    $('#playbook').hidden = true; $('#modal').hidden = true; $('#waiting').hidden = true; $('#ticker').innerHTML = ''; $('#banner').innerHTML = ''; $('#earned').innerHTML = '';
    Render.init($('#cv'));
    applyTouchPref(); resize();
    cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop);
  }
  function exitGame(to = 'menu', args) {
    cancelAnimationFrame(raf); raf = 0; Sound.stopCrowd();
    Sound.hush();
    if (net && net.sess) { try { net.sess.leave(); } catch (e) { } }
    net = null; G = null;
    UI.show(to, args);
  }

  // ------------------------------------------------ main loop
  function loop(now) {
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    let snap;
    if (net && net.role === 'guest') {
      snap = net.snap; if (!snap) { drawWaitingField(); return; }
      snap = smoothSnap(snap, dt);
    } else if (G) {
      lastRaf = now;
      simAdvance(dt);
      snap = Snap.make(G);
      processEvents(G.events);
      if (net && net.role === 'host') hostSend(snap, now);
    } else return;
    curSnap = snap;
    const cv = $('#cv'), k = cv.width / Render.VW;
    const c = cv.getContext('2d'); c.setTransform(k, 0, 0, k, 0, 0);
    Render.frame(snap, teamsStatic, couch ? -1 : myT(), dt);
    if (couch) drawCouchRings(c, snap);
    uiState(snap);
    if (net && net.role === 'guest') guestSend(now);
  }
  let lastRaf = 0, lastBg = 0;
  function simAdvance(dt) {
    if (paused || !G) return;
    applyInputs();
    acc += dt;
    let n = 0;
    while (acc >= DT && n < 8) { G.step(DT); acc -= DT; n++; }
  }
  // When the host's tab is in the background the browser throttles animation frames;
  // keep the authoritative simulation (and the guest's view) running anyway.
  setInterval(() => {
    const now = performance.now();
    if (!G || !net || net.role !== 'host' || now - lastRaf < 150) { lastBg = now; return; }
    const dt = Math.min(0.1, (now - (lastBg || now)) / 1000); lastBg = now;
    simAdvance(dt); processEvents(G.events); hostSend(Snap.make(G), now);
  }, 50);
  document.addEventListener('visibilitychange', () => { if (document.hidden && G && !net && !paused && !modalKind && !$('#scr-game').hidden) togglePause(); });
  function drawWaitingField() {
    const cv = $('#cv'), c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#2f7f2c'; c.fillRect(0, 0, cv.width, cv.height);
  }
  function drawCouchRings(c, S) {
    for (const t of [0, 1]) {
      const uid = S.sel[t]; const e = S.e.find(x => x[0] === uid); if (!e) continue;
      const p = Render.proj(e[3], e[4]);
      c.fillStyle = t === 0 ? '#ffd400' : '#7bdff2'; c.font = "bold 13px 'Bungee', Arial"; c.textAlign = 'center';
      c.fillText('P' + (t + 1), p.x, p.y - 72);
      c.strokeStyle = t === 0 ? '#ffd400' : '#7bdff2'; c.lineWidth = 3; c.beginPath(); c.ellipse(p.x, p.y, 17, 6.5, 0, 0, 6.28); c.stroke();
    }
  }

  // ------------------------------------------------ input
  const KMAP1 = { up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'] };
  const KC1 = { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'] };
  const KC2 = { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'] };
  function axis(map) {
    const on = k => map[k].some(c => keys.has(c));
    let x = (on('right') ? 1 : 0) - (on('left') ? 1 : 0), y = (on('down') ? 1 : 0) - (on('up') ? 1 : 0);
    const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
    return { x, y };
  }
  function localTeams() { if (net) return [net.role === 'host' ? 0 : 1]; return couch ? [0, 1] : [0]; }
  function applyInputs() {
    for (const t of localTeams()) {
      const inp = G.input[t];
      let a;
      if (couch) a = axis(t === 0 ? KC1 : KC2);
      else { a = axis(KMAP1); if (joy.on) { a = { x: joy.x, y: joy.y }; } }
      inp.mx = a.x; inp.my = a.y;
      const p = pend[t];
      if (p.act) inp.act = true; if (p.alt) inp.alt = true; if (p.hike) inp.hike = true; if (p.thr >= 0) inp.thr = p.thr;
      p.act = p.alt = p.hike = 0; p.thr = -1;
    }
  }
  function press(t, what, v) {
    if (net && net.role === 'guest') { const n = net.inN; if (what === 'thr') { n.t++; n.ti = v; } else n[what === 'act' ? 'a' : what === 'alt' ? 'b' : 'h']++; return; }
    if (what === 'thr') pend[t].thr = v; else pend[t][what] = 1;
  }
  function myT() { return net ? (net.role === 'host' ? 0 : 1) : 0; }
  window.addEventListener('keydown', e => {
    if ($('#scr-game').hidden) return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
    keys.add(e.code);
    if (e.repeat) return;
    const c = e.code;
    if (c === 'Escape' || c === 'KeyP') { togglePause(); e.preventDefault(); return; }
    if ($('#playbook').hidden === false) { pbKey(e); return; }
    if (patOpen) { if (c === 'Digit1') patPick('kick'); if (c === 'Digit2') patPick('two'); return; }
    if (couch) {
      if (c === 'KeyF') press(0, 'act'); if (c === 'KeyG') press(0, 'alt'); if (c === 'Space') press(0, 'hike');
      if (/^Digit[1-4]$/.test(c)) press(0, 'thr', +c.slice(5) - 1);
      if (c === 'KeyK') press(1, 'act'); if (c === 'KeyL') press(1, 'alt'); if (c === 'Enter') press(1, 'hike');
      const p2 = { Digit7: 0, Digit8: 1, Digit9: 2, Digit0: 3 }[c]; if (p2 != null) press(1, 'thr', p2);
    } else {
      const t = myT();
      if (c === 'Space') press(t, 'act'); if (c === 'KeyX' || c === 'ShiftLeft' || c === 'ShiftRight' || c === 'KeyE') press(t, 'alt'); if (c === 'Enter') press(t, 'hike');
      if (/^Digit[1-4]$/.test(c)) press(t, 'thr', +c.slice(5) - 1);
    }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(c)) e.preventDefault();
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());

  function setupTouch() {
    const joyEl = $('#joy'), base = $('.jbase'), knob = $('.jknob');
    let pid = null, ox = 0, oy = 0;
    joyEl.addEventListener('pointerdown', e => { pid = e.pointerId; joyEl.setPointerCapture(pid); const r = joyEl.getBoundingClientRect(); ox = e.clientX; oy = e.clientY; base.hidden = false; base.style.left = (e.clientX - r.left) + 'px'; base.style.top = (e.clientY - r.top) + 'px'; knob.style.transform = ''; joy.on = true; joy.x = joy.y = 0; $('#thint').hidden = true; Sound.init(); });
    joyEl.addEventListener('pointermove', e => { if (e.pointerId !== pid) return; let dx = e.clientX - ox, dy = e.clientY - oy; const m = Math.hypot(dx, dy), R = 52; if (m > R) { dx = dx / m * R; dy = dy / m * R; } knob.style.transform = `translate(${dx}px,${dy}px)`; const mag = Math.min(1, m / R); joy.x = mag < 0.18 ? 0 : dx / R; joy.y = mag < 0.18 ? 0 : dy / R; });
    const end = e => { if (e.pointerId !== pid) return; pid = null; joy.on = false; joy.x = joy.y = 0; base.hidden = true; };
    joyEl.addEventListener('pointerup', end); joyEl.addEventListener('pointercancel', end);
    const btn = (el, what) => {
      el.addEventListener('pointerdown', e => { e.preventDefault(); el.classList.add('on'); Sound.init(); const t = myT(); const S = curSnap; if (what === 'act' && S && S.ph === 'presnap' && S.poss === t) press(t, 'hike'); press(t, what); try { navigator.vibrate && navigator.vibrate(12); } catch (x) { } });
      const up = () => el.classList.remove('on'); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', up);
    };
    btn($('#btnA'), 'act'); btn($('#btnB'), 'alt');
    $('#recv').addEventListener('pointerdown', e => { const b = e.target.closest('[data-r]'); if (!b) return; e.preventDefault(); press(myT(), 'thr', +b.dataset.r); Sound.play('click'); });
    // tap a receiver on the field
    $('#cv').addEventListener('pointerdown', e => {
      const S = curSnap; if (!S || !S.rv || couch) return; const t = myT(); if (S.poss !== t || S.ph !== 'live') return;
      const r = $('#cv').getBoundingClientRect(); const x = (e.clientX - r.left) / r.width * Render.VW, y = (e.clientY - r.top) / r.height * Render.VH;
      let best = -1, bd = 70;
      S.rv.forEach((uid, i) => { const en = S.e.find(q => q[0] === uid); if (!en) return; const p = Render.proj(en[3], en[4]); const d = Math.hypot(p.x - x, (p.y - 30) - y); if (d < bd) { bd = d; best = i; } });
      if (best >= 0) press(t, 'thr', best);
    });
    $('#pausebtn').addEventListener('click', togglePause);
  }
  function applyTouchPref() {
    const p = Store.d ? Store.d.settings.touch : 'auto';
    const has = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    document.body.classList.toggle('touch', p === 'on' || (p === 'auto' && has));
    resize();
  }
  function resize() {
    const cv = $('#cv'); if (!cv) return;
    const st = $('#stage');
    const portraitTouch = document.body.classList.contains('touch') && window.innerHeight > window.innerWidth;
    document.body.classList.toggle('portrait', portraitTouch);
    const tk = $('#ticker'); if (tk) { const want = portraitTouch ? $('#booth') : $('#stage'); if (tk.parentElement !== want) want.appendChild(tk); }
    if (!document.body.classList.contains('touch') || portraitTouch) {
      const maxH = portraitTouch ? window.innerHeight - 190 : window.innerHeight;
      const w = Math.min(window.innerWidth, maxH * 16 / 9);
      st.style.width = w + 'px'; st.style.height = (w * 9 / 16) + 'px';
    } else { st.style.width = ''; st.style.height = ''; }
    const k = Math.min(2.5, window.devicePixelRatio || 1);
    requestAnimationFrame(() => { cv.width = Math.round(cv.clientWidth * k) || 960; cv.height = Math.round(cv.clientHeight * k) || 540; });
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 200));

  // ------------------------------------------------ UI state each frame
  let lastA = '', lastB = '', lastRv = '', lastPwKey = null;
  function uiState(S) {
    const t = couch ? -1 : myT();
    // playbook
    if (S.ph === 'call') {
      const sentWait = net && net.role === 'guest' && net.callSent;
      const need = couch ? [0, 1].filter(x => !S.calls[x]) : (!S.calls[t] && !sentWait ? [t] : []);
      if (need.length && pbOpenFor === -1 && !paused) openPlaybook(couch ? need[0] : t, S);
      if (!need.length && pbOpenFor !== -1) closePlaybook();
      $('#waiting').hidden = !(net && !need.length && !S.calls[1 - t]);
      if (!$('#waiting').hidden) $('#waiting').textContent = '25-second play clock · Waiting for your opponent to call a play…';
    } else {
      if (pbOpenFor !== -1) closePlaybook();
      if (net) net.callSent = false;
      if (!(net && net.waitMsg)) $('#waiting').hidden = true;
    }
    // portrait booth: show my held power plays
    if (document.body.classList.contains('portrait') && t >= 0) {
      const held = (S.pw[t] || []).filter(x => !x[1]).map(x => x[0]);
      const key = held.join(',');
      if (key !== lastPwKey) {
        lastPwKey = key;
        $('#bpwrap').innerHTML = held.length ? `<div class="bp-h">\u2605 Your power plays</div><div id="bpows">${held.map(id => { const P = PRES_BY_ID[id], pw = POWERS[P.power]; return `<div class="powc"><canvas data-icon="${id}"></canvas><div><b>${esc(pw.name)}</b><span>${pw.side === 'O' ? 'Offense' : 'Defense'} \u00B7 ${esc(P.short)}</span></div></div>`; }).join('')}</div>` : '<div class="bp-h" style="color:rgba(255,255,255,.5)">\u2605 Make big plays to earn power plays</div>';
        paint($('#bpwrap'));
      }
    }
    // coaching tips
    if (!couch && t >= 0) {
      const touch = document.body.classList.contains('touch');
      if (S.ph === 'call' && pbOpenFor === t) tip('call', touch ? 'Tap a play card to call it. Gold cards are power plays!' : 'Click a play card (or press 1-9). Gold cards are power plays!');
      if (S.ph === 'presnap' && S.poss === t) tip('hike', touch ? 'Press HIKE to snap the ball.' : 'Press Enter or Space to snap the ball.');
      if (S.ph === 'live' && S.poss === t && S.rv && S.rv.length) tip('throw', touch ? 'Tap a receiver (or his yellow number button) to throw!' : 'Press 1-4 to throw to the numbered receiver!');
      if (S.ph === 'live' && S.poss !== t && S.kind !== 'kick') tip('defense', touch ? 'You control the defender with the yellow ring. SWITCH jumps to the one nearest the ball.' : 'You control the defender with the yellow ring. X switches, Space dives.');
      if (S.ph === 'live' && S.poss === t && S.e.some(e => (e[7] & 16) && e[1] === t && e[0] === S.sel[t]) && !S.rv) tip('run', touch ? 'Run with the stick. JUKE dodges tacklers, DIVE grabs extra yards.' : 'Run with arrows/WASD. Space jukes, X dives for extra yards.');
      if (S.m && S.m[1] === t) tip('kick', 'Kicking: tap once for power, then again to aim for the green zone.');
    }
    // PAT
    const patMine = S.ph === 'pat' && S.patT >= 0 && (couch || S.patT === t) && !(net && net.patSent);
    if (patMine && !patOpen) openPat(S.patT);
    if (!patMine && patOpen) closeModal('pat');
    if (S.ph !== 'pat' && net) net.patSent = false;
    // halftime modal
    if (S.ph === 'break' && modalKind == null && S.q === 2 && S.clk === 0 && !S.ot) openHalftime(S);
    if (S.ph !== 'break' && modalKind === 'half') closeModal('half');
    // touch labels
    if (document.body.classList.contains('touch') && !couch) {
      let A = 'JUKE', B = 'DIVE';
      const mine = S.poss === t;
      if (S.m && S.m[1] === t) { A = 'KICK'; B = '—'; }
      else if (S.ph === 'presnap') { A = mine ? 'HIKE' : 'READY'; B = mine ? '—' : 'SWITCH'; }
      else if (S.ph === 'live') {
        const carrier = S.e.find(e => e[7] & 16);
        const iHave = carrier && carrier[1] === t;
        if (iHave) { A = 'JUKE'; B = 'DIVE'; } else if (mine) { A = 'JUKE'; B = 'DIVE'; } else { A = 'DIVE'; B = 'SWITCH'; }
      } else { A = '•'; B = '•'; }
      if (A !== lastA) { $('#btnA').textContent = A; lastA = A; }
      if (B !== lastB) { $('#btnB').textContent = B; lastB = B; }
      const rvKey = S.rv && S.poss === t && (S.ph === 'live') ? S.rv.join(',') : '';
      if (rvKey !== lastRv) {
        lastRv = rvKey;
        $('#recv').innerHTML = rvKey ? S.rv.map((uid, i) => { const e = S.e.find(q => q[0] === uid); return `<button class="rb" data-r="${i}">${e ? `<canvas data-head="${PRESIDENTS[e[2]].id}"></canvas>` : ''}${i + 1}</button>`; }).join('') : '';
        paint($('#recv'));
      }
    }
  }

  // ------------------------------------------------ events
  function processEvents(list) {
    for (const e of list) {
      if (e.id <= lastEv) continue;
      lastEv = e.id;
      handleEvent(e);
    }
  }
  const POWER_SFX = { sax: 'sax', surrender: 'horse', icecream: 'truck', fireside: 'radio', tophat: 'hat', louisiana: 'cash', wall: 'boom', delaware: 'splash', teflon: 'teflon', silent: 'click', bathtub: 'splash', bigstick: 'hit', points: 'magic', moonshot: 'kick', yeswecan: 'good' };
  function handleEvent(e) {
    switch (e.k) {
      case 'ann': ticker(e.text, e.who); Sound.speak(e.text, e.who); break;
      case 'sfx': Sound.play(e.s === 'hike' ? 'hike' : e.s); if (e.s === 'tackle' || e.s === 'pancake') Render.setShake(e.s === 'tackle' ? 5 : 3); if (e.s === 'hike') Sound.play('whistle'); break;
      case 'banner': banner(e.text, e.sub, e.big, e.big ? 2.6 : 1.8); break;
      case 'td': { Sound.play('td'); const c = teamsStatic[e.team].colors; Render.addConfetti(c.a, c.b); Render.setShake(8); break; }
      case 'earned': earnedCard(e); Sound.play('earned'); break;
      case 'power': powerSplash(e); Sound.play('power'); if (POWER_SFX[e.key]) setTimeout(() => Sound.play(POWER_SFX[e.key]), 350); break;
      case 'quote': if (e.big) Sound.speak(e.text, 'pres'); break;
      case 'coin': break;
      case 'quarter': banner(`END OF ${['', '1ST', '2ND', '3RD', '4TH'][e.q]} QUARTER`, '', false, 2); Sound.play('whistle'); break;
      case 'half': Sound.play('whistle'); Sound.sting('half'); break;
      case 'poss': break;
      case 'gain': {
        const t = e.fd ? 'FIRST DOWN!' : e.yds > 0 ? `+${e.yds} YARD${e.yds === 1 ? '' : 'S'}` : e.yds < 0 ? `LOSS OF ${-e.yds}` : 'NO GAIN';
        floatText(t, e.fd ? '#ffd400' : e.yds < 0 ? '#ff6b6b' : '#ffffff');
        break;
      }
      case 'call': Sound.sting('call'); break;
      case 'presnap': {
        if (G && G.play && !couch) { const t = myT(); const mine = t === G.poss ? G.play.off.name : G.play.def.name; banner(mine, t === G.poss ? 'Your play' : 'Your defense', false, 1.1); }
        break;
      }
      case 'final': Sound.play('whistle'); setTimeout(() => finishGame(), 1800); break;
    }
  }
  function floatText(text, color) {
    const el = document.createElement('div');
    el.style.cssText = `position:absolute;left:50%;top:24%;transform:translateX(-50%);font-family:Bungee,'Arial Black',sans-serif;font-size:clamp(18px,3.4vw,34px);color:${color};text-shadow:3px 3px 0 #1b1b1f,-1px -1px 0 #1b1b1f;pointer-events:none;z-index:12;transition:transform 1.1s ease-out,opacity 1.1s ease-in;white-space:nowrap`;
    el.textContent = text; $('#stage').appendChild(el);
    requestAnimationFrame(() => requestAnimationFrame(() => { el.style.transform = 'translate(-50%,-40px)'; el.style.opacity = '0'; }));
    setTimeout(() => el.remove(), 1300);
  }
  // first-game coaching tips (shown once each)
  function tip(key, text) {
    const d = Store.d; d.tips = d.tips || {};
    if (d.tips[key] || couch) return; d.tips[key] = 1; Store.save();
    const el = document.createElement('div'); el.className = 'toast'; el.style.cssText = 'position:absolute;left:50%;bottom:24%;top:auto;transform:translateX(-50%);background:#1d4ed8;border:3px solid #1b1b1f;max-width:88%;text-align:center;z-index:13;font-size:clamp(12px,1.8vw,15px)';
    el.textContent = 'COACH\u2019S TIP: ' + text; (document.body.classList.contains('portrait') ? $('#btips') : $('#stage')).appendChild(el); setTimeout(() => el.remove(), 5200);
  }
  function ticker(text, who) {
    const el = document.createElement('div'); el.className = 'tk' + (who === 'chuck' ? ' chuck' : '');
    const b = document.createElement('b'); b.textContent = who === 'chuck' ? 'CHUCK' : 'SUNNY'; const s = document.createElement('span'); s.textContent = text;
    el.append(b, s); const T = $('#ticker'); T.appendChild(el);
    while (T.children.length > 2) T.firstChild.remove();
    setTimeout(() => el.remove(), 4800);
  }
  let bannerT = null;
  function banner(text, sub, big, secs = 1.8) {
    const B = $('#banner'); B.innerHTML = '';
    const d = document.createElement('div'); d.className = 'bn' + (big ? '' : ' sm'); d.textContent = text;
    if (sub) { const s = document.createElement('small'); s.textContent = sub; d.appendChild(s); }
    B.appendChild(d); clearTimeout(bannerT); bannerT = setTimeout(() => { B.innerHTML = ''; }, secs * 1000);
  }
  function earnedCard(e) {
    const P = PRES_BY_ID[e.pid]; if (!P) return;
    const el = document.createElement('div'); el.className = 'ecard';
    el.innerHTML = `<canvas data-icon="${P.id}"></canvas><div><div class="k">POWER PLAY EARNED!</div><div class="n"></div><div class="w"></div></div>`;
    el.querySelector('.n').textContent = POWERS[P.power].name;
    el.querySelector('.w').textContent = `${teamsStatic[e.team].name} · for ${e.why}`;
    $('#earned').appendChild(el); paint(el);
    while ($('#earned').children.length > 2) $('#earned').firstChild.remove();
    setTimeout(() => el.remove(), 4200);
  }
  function powerSplash(e) {
    const P = PRES_BY_ID[e.pid]; if (!P) return;
    const col = teamsStatic[e.team].colors;
    const el = document.createElement('div'); el.className = 'splash'; el.style.background = `linear-gradient(90deg, ${col.a}, ${Art.shade(col.a, -0.3)})`;
    el.innerHTML = `<canvas data-head="${P.id}"></canvas><div class="t"><small></small><span></span></div>`;
    el.querySelector('small').textContent = P.name + ' ★ POWER PLAY';
    el.querySelector('span').textContent = e.name;
    $('#banner').innerHTML = ''; $('#banner').appendChild(el);
    requestAnimationFrame(() => paint(el));
    clearTimeout(bannerT); bannerT = setTimeout(() => { el.remove(); }, 1700);
  }

  // ------------------------------------------------ playbook
  function openPlaybook(t, S) {
    pbOpenFor = t; pbArmed = null; pbFlip = Math.random() < 0.5 && false;
    if (couch) couchTurn = t;
    renderPlaybook(S);
    $('#playbook').hidden = false;
  }
  function closePlaybook() { pbOpenFor = -1; $('#playbook').hidden = true; }
  function renderPlaybook(S) {
    const t = pbOpenFor, off = S.poss === t, T = teamsStatic[t];
    const side = off ? 'O' : 'D';
    const pows = (S.pw[t] || []).filter(p => !p[1]).map(p => p[0]).filter(id => POWERS[PRES_BY_ID[id].power].side === side);
    const ord = ['', '1st', '2nd', '3rd', '4th'][S.dn] || '';
    const dd = S.conv ? 'Two-point try' : `${ord} & ${S.bo + S.tg >= L - 0.01 ? 'Goal' : Math.max(1, Math.round(S.tg))} · ${S.bo < 30 ? 'own ' + Math.round(S.bo) : S.bo === 30 ? 'midfield' : 'opp ' + Math.round(L - S.bo)}`;
    const fgDist = Math.round(L - S.bo + 7 + EZ);
    const canFG = off && !S.conv && fgDist <= 52, canPunt = off && !S.conv;
    const armedPw = pbArmed ? POWERS[PRES_BY_ID[pbArmed].power] : null;
    const who = couch ? `<span class="pill" style="background:${t === 0 ? '#ffd400' : '#7bdff2'}">P${t + 1}</span> ` : '';
    const plays = off ? OFF_PLAYS : DEF_PLAYS;
    $('#playbook').innerHTML = `<div class="pb"><div class="pb-head"><h3>${who}${off ? 'OFFENSE' : 'DEFENSE'} · ${esc(dd)}</h3>
      ${off ? `<button class="chip ${pbFlip ? 'on' : ''}" id="pbflip">⇅ Flip</button>` : ''}</div>
      <div class="pb-body">
        ${pows.length ? `<div class="pb-sec">★ Power plays${armedPw ? ' · armed! now pick a play' : ''}</div><div class="pows">${pows.map(id => { const P = PRES_BY_ID[id], pw = POWERS[P.power]; return `<button class="powc ${pbArmed === id ? 'armed' : ''}" data-pw="${id}"><canvas data-icon="${id}"></canvas><div><b>${esc(pw.name)}</b><span>${esc(pw.type === 'instant' ? 'Tap to use instantly' : pw.type === 'run' ? 'Run plays only' : pw.type === 'pass' ? 'Pass plays only' : (pw.side === 'D' ? 'Any defense' : 'Any play'))}</span></div></button>`; }).join('')}</div>` : ''}
        ${!pows.length ? `<div class="pb-sec" style="color:var(--mut)">\u2605 No power plays yet: big plays, sacks, picks and goal-line stands earn them</div>` : ''}
        <div class="pb-sec">${off ? 'Plays' : 'Defenses'}</div>
        <div class="pcards">${plays.map((p, i) => { const fil = armedPw && off && ((armedPw.type === 'run' && p.kind !== 'run') || (armedPw.type === 'pass' && p.kind !== 'pass')); return `<button class="pcard ${fil ? 'filtered' : ''}" data-play="${p.id}" ${fil ? 'disabled' : ''}><canvas data-pd="${p.id}"></canvas><div class="pn">${esc(p.name)}</div><div class="pt">${esc(p.tag)}${i < 9 ? ' · ' + (i + 1) : ''}</div></button>`; }).join('')}
          ${canPunt ? `<button class="pcard special" data-sp="punt"><canvas data-pd="punt"></canvas><div class="pn">Punt</div><div class="pt">Kick it away</div></button>` : ''}
          ${off && !S.conv ? `<button class="pcard special ${canFG ? '' : 'dis'}" data-sp="fg"><canvas data-pd="fg"></canvas><div class="pn">Field Goal</div><div class="pt">${fgDist} yards${canFG ? '' : ' · too far'}</div></button>` : ''}
        </div></div></div>`;
    for (const cv of $$('canvas[data-pd]', $('#playbook'))) drawPlayDiagram(cv, cv.dataset.pd, off, pbFlip);
    paint($('#playbook'));
    $$('[data-play]', $('#playbook')).forEach(b => b.onclick = () => submit({ play: b.dataset.play, flip: pbFlip, power: pbArmed }));
    $$('[data-sp]', $('#playbook')).forEach(b => b.onclick = () => submit({ special: b.dataset.sp }));
    $$('[data-pw]', $('#playbook')).forEach(b => b.onclick = () => {
      const id = b.dataset.pw, pw = POWERS[PRES_BY_ID[id].power];
      Sound.play('earned');
      if (pw.type === 'instant') return submit({ play: 'dive', power: id });
      pbArmed = pbArmed === id ? null : id; renderPlaybook(curSnap);
    });
    if ($('#pbflip')) $('#pbflip').onclick = () => { pbFlip = !pbFlip; Sound.play('click'); renderPlaybook(curSnap); };
  }
  function pbKey(e) {
    const S = curSnap; if (!S) return;
    const off = S.poss === pbOpenFor;
    const m = /^Digit([1-9])$/.exec(e.code);
    if (m) { const p = (off ? OFF_PLAYS : DEF_PLAYS)[+m[1] - 1]; if (p) submit({ play: p.id, flip: pbFlip, power: pbArmed }); }
    if (e.code === 'KeyF' && off) { pbFlip = !pbFlip; renderPlaybook(S); }
  }
  function submit(call) {
    const t = pbOpenFor; if (t < 0) return;
    Sound.play('select');
    if (call.power) { const pw = POWERS[PRES_BY_ID[call.power].power]; const pl = OFF_PLAYS.find(p => p.id === call.play); if (pl && ((pw.type === 'run' && pl.kind !== 'run') || (pw.type === 'pass' && pl.kind !== 'pass'))) call.power = null; }
    if (net && net.role === 'guest') { net.callN++; net.callSent = true; net.sess.set({ call: { n: net.callN, ...call } }); closePlaybook(); return; }
    G.submitCall(t, call);
    closePlaybook();
    if (couch && !G.calls[1 - t]) { // hand the keyboard over
      showModal('handoff', `<h3>Player ${2 - t}, your turn!</h3><p style="font-weight:800">Player ${t + 1} picked. No peeking!</p><button class="btn big red" id="hgo">Pick my play</button>`);
      $('#hgo').onclick = () => { closeModal('handoff'); openPlaybook(1 - t, curSnap); };
      pbOpenFor = -2; // block auto-open until handoff confirmed
    }
  }
  function drawPlayDiagram(cv, id, off, flip) {
    const k = 2; const w = 160, h = 100; cv.width = w * k; cv.height = h * k; const c = cv.getContext('2d'); c.scale(k, k);
    c.fillStyle = '#3e9a3a'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 5; i++) { c.fillStyle = 'rgba(255,255,255,.06)'; c.fillRect(i * 40, 0, 20, h); }
    const lx = 54, sx = 4.4, sy = 3.2, cy = h / 2;
    const P = (x, y) => [lx + x * sx, cy + y * sy];
    c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(lx, 4); c.lineTo(lx, h - 4); c.stroke();
    c.lineCap = 'round'; c.lineJoin = 'round';
    const arrow = (pts, col, dash) => {
      if (pts.length < 2) return; c.strokeStyle = col; c.lineWidth = 2.4; c.setLineDash(dash ? [4, 3] : []); c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); c.setLineDash([]);
      const a = pts[pts.length - 1], b = pts[pts.length - 2], ang = Math.atan2(a[1] - b[1], a[0] - b[0]);
      c.fillStyle = col; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(a[0] - Math.cos(ang - 0.5) * 7, a[1] - Math.sin(ang - 0.5) * 7); c.lineTo(a[0] - Math.cos(ang + 0.5) * 7, a[1] - Math.sin(ang + 0.5) * 7); c.fill();
    };
    const O = (x, y, col = '#fff') => { const [px, py] = P(x, y); c.fillStyle = col; c.strokeStyle = '#111'; c.lineWidth = 1.5; c.beginPath(); c.arc(px, py, 4.2, 0, 6.28); c.fill(); c.stroke(); };
    const X = (x, y, col = '#ffd400') => { const [px, py] = P(x, y); c.strokeStyle = col; c.lineWidth = 2.6; c.beginPath(); c.moveTo(px - 4, py - 4); c.lineTo(px + 4, py + 4); c.moveTo(px + 4, py - 4); c.lineTo(px - 4, py + 4); c.stroke(); };
    const f = flip ? -1 : 1;
    if (id === 'punt' || id === 'fg') {
      OFF_POS.forEach(pos => { const q = OFF_FORMATION[pos]; O(pos === 'QB' ? (id === 'punt' ? -9 : -6) : q[0], q[1] * 0.7); });
      arrow([P(id === 'punt' ? -9 : -6, 0), [w * 0.6, 14], [w - 10, cy - 6]], '#ffd400', true);
      c.fillStyle = '#fff'; c.font = "bold 11px 'Bungee', Arial"; c.textAlign = 'right'; c.fillText(id === 'punt' ? 'BOOM!' : '3 PTS', w - 6, h - 8);
      return;
    }
    if (off) {
      const pl = OFF_PLAYS.find(p => p.id === id);
      OFF_POS.forEach(pos => { const q = OFF_FORMATION[pos]; O(q[0], q[1] * f, pos === pl.carrier ? '#ffd400' : '#fff'); });
      for (const pos in pl.routes) {
        const q = OFF_FORMATION[pos]; const pts = [P(q[0], q[1] * f), ...pl.routes[pos].map(([dx, dy]) => P(q[0] + dx, (q[1] + dy * f)))];
        const isCarrier = pl.kind === 'run' && pos === pl.carrier;
        arrow(pts.map(([x, y]) => [Math.min(w - 4, x), Math.max(4, Math.min(h - 4, y))]), isCarrier ? '#ffd400' : pl.block.includes(pos) ? 'rgba(255,255,255,.4)' : '#ff4d6d', pos === 'QB');
      }
      for (const pos of pl.block) { if (pl.routes[pos]) continue; const q = OFF_FORMATION[pos]; const [px, py] = P(q[0], q[1] * f); c.strokeStyle = '#fff'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(px + 5, py - 4); c.lineTo(px + 5, py + 4); c.stroke(); }
    } else {
      const dp = DEF_PLAYS.find(p => p.id === id);
      OFF_POS.forEach(pos => { const q = OFF_FORMATION[pos]; O(q[0], q[1], 'rgba(255,255,255,.45)'); });
      DEF_POS.forEach(pos => {
        const q = DEF_FORMATION[pos]; let dx = q[0]; if (id === 'goal') dx = Math.min(dx, pos === 'S' ? 5 : 3.5); if (id === 'safety' && (pos.startsWith('CB') || pos === 'S')) dx += 3;
        X(dx, q[1]);
        const a = dp.a[pos], [px, py] = P(dx, q[1]);
        if (a === 'rush' || a === 'run') arrow([[px, py], P(-3, q[1] * 0.3)], '#ffd400');
        else if (a === 'contain') arrow([[px, py], P(-2, q[1] < 0 ? -7 : 7), P(-4, q[1] < 0 ? -3 : 3)], '#ffd400');
        else if (a === 'spy') arrow([[px, py], P(4, 0)], '#7bdff2', true);
        else if (a === 'deep') arrow([[px, py], P(dx + 6, 0)], '#7bdff2', true);
        else if (a && a.startsWith('zone:')) { const [zx, zy] = a.slice(5).split(',').map(Number); const [zx2, zy2] = P(Math.min(zx, 26), zy); c.strokeStyle = 'rgba(123,223,242,.9)'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(zx2, zy2, 12, 8, 0, 0, 6.28); c.stroke(); arrow([[px, py], [zx2, zy2]], '#7bdff2', true); }
        else if (a && a.startsWith('man:')) { const tq = OFF_FORMATION[a.slice(4)]; if (tq) { const [tx, ty] = P(tq[0], tq[1]); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.4; c.setLineDash([2, 3]); c.beginPath(); c.moveTo(px, py); c.lineTo(tx, ty); c.stroke(); c.setLineDash([]); } }
      });
    }
  }

  // ------------------------------------------------ PAT / modals / pause / halftime
  function openPat(team) {
    patOpen = true;
    const who = couch ? `Player ${team + 1}: ` : '';
    showModal('pat', `<h3>${who}Touchdown! Now what?</h3><p style="font-weight:800">Kick the extra point, or line up at the 3 and go for two.</p><div class="row" style="justify-content:center"><button class="btn big blue" id="pk">Kick it · 1</button><button class="btn big red" id="p2">Go for 2</button></div>`);
    $('#pk').onclick = () => patPick('kick'); $('#p2').onclick = () => patPick('two');
  }
  function patPick(c) {
    Sound.play('select'); closeModal('pat');
    if (net && net.role === 'guest') { net.patN++; net.patSent = true; net.sess.set({ pat: { n: net.patN, c } }); return; }
    G.patChoice(c);
  }
  function showModal(kind, html) { modalKind = kind; const m = $('#modal'); m.innerHTML = `<div class="paper plain">${html}</div>`; m.hidden = false; paint(m); }
  function closeModal(kind) { if (kind && modalKind !== kind) return; modalKind = null; $('#modal').hidden = true; if (kind === 'pat') patOpen = false; }
  function togglePause() {
    if (modalKind === 'pause') { closeModal('pause'); paused = false; return; }
    if (modalKind) return;
    paused = !net; const st = Store.d.settings;
    showModal('pause', `<h3>${net ? 'Menu' : 'Paused'}</h3>${net ? '<p class="mut" style="font-weight:800">Online games keep running.</p>' : ''}
      <div class="grid" style="margin-top:10px"><button class="btn big red" id="pres">Resume</button>
      <div class="row" style="justify-content:center"><button class="btn sm" id="pmus">Music ${st.music ? 'ON' : 'OFF'}</button><button class="btn sm" id="psfx">Sound ${st.sfx ? 'ON' : 'OFF'}</button><button class="btn sm" id="pvoi">Voice ${st.voice ? 'ON' : 'OFF'}</button></div>
      <button class="btn" id="pquit">Quit to Menu</button></div>`);
    $('#pres').onclick = () => { closeModal('pause'); paused = false; };
    $('#pmus').onclick = () => { st.music = !st.music; Sound.set('music', st.music); Store.save(); $('#pmus').textContent = 'Music ' + (st.music ? 'ON' : 'OFF'); };
    $('#psfx').onclick = () => { st.sfx = !st.sfx; Sound.set('sfx', st.sfx); Store.save(); $('#psfx').textContent = 'Sound ' + (st.sfx ? 'ON' : 'OFF'); };
    $('#pvoi').onclick = () => { st.voice = !st.voice; Sound.set('voice', st.voice); Store.save(); $('#pvoi').textContent = 'Voice ' + (st.voice ? 'ON' : 'OFF'); };
    let arm = false;
    $('#pquit').onclick = () => { if (!arm) { arm = true; $('#pquit').textContent = 'Tap again to quit (counts as nothing)'; return; } closeModal('pause'); paused = false; exitGame(cfg && cfg.mode === 'campaign' ? 'campaign' : 'menu'); };
  }
  function openHalftime(S) {
    const ts = G ? G.teams : null;
    const line = pick(['Clinton is warming up the saxophone.', 'Taft has been spotted near the snack table.', 'Coolidge said nothing during the break. Classic.', 'FDR is giving a fireside chat in the locker room.', 'Lincoln is adjusting his hat. Again.', 'Washington insists he did NOT chop down the goalpost.']);
    showModal('half', `<h3>HALFTIME</h3><div class="disp" style="font-size:40px;margin:6px 0">${S.sc[0]} – ${S.sc[1]}</div>
      ${ts ? `<table><tbody><tr><td></td><td class="n">${esc(ts[0].name)}</td><td class="n">${esc(ts[1].name)}</td></tr>${[['Rushing', 'rush'], ['Passing', 'pass'], ['First downs', 'first'], ['Turnovers', 'to']].map(([n, k]) => `<tr><td>${n}</td><td class="n">${ts[0].stats[k]}</td><td class="n">${ts[1].stats[k]}</td></tr>`).join('')}</tbody></table>` : ''}
      <p style="font-weight:800;font-style:italic">${esc(line)}</p>`);
  }

  // ------------------------------------------------ game over
  let finishing = false;
  function finishGame() {
    if (finishing) return;
    if (!G && !(net && net.role === 'guest')) return;
    finishing = true;
    let score, stats, mvp, powers;
    if (G) {
      score = [G.teams[0].score, G.teams[1].score];
      stats = G.teams.map(t => ({ ...t.stats }));
      mvp = G.summary().mvp; powers = G.teams.map(t => t.powers.filter(p => p.used).length);
    } else { const f = net.fin || {}; score = net.snap.sc; stats = f.stats || [{ rush: 0, pass: 0, first: 0, sacks: 0, to: 0 }, { rush: 0, pass: 0, first: 0, sacks: 0, to: 0 }]; mvp = f.mvp || null; powers = f.powers || [0, 0]; }
    const mode = net ? 'online' : (couch ? 'couch' : cfg.mode);
    const mine = couch ? -1 : myT();
    // record keeping
    const r = Store.d.record;
    let onlineNote = '';
    if (mode !== 'couch') {
      const my = score[mine], their = score[1 - mine];
      r.games++; r.pf += my; r.pa += their;
      if (my > their) { r.w++; r.streak++; r.bestStreak = Math.max(r.bestStreak, r.streak); if (mode === 'online') r.onlineW++; }
      else if (my < their) { r.l++; r.streak = 0; if (mode === 'online') r.onlineL++; }
      else r.t++;
      if (mode === 'campaign' && Store.d.campaign) {
        UI.Camp.record(Store.d.campaign, my, their);
        if (Store.d.campaign.phase === 'champ') r.titles++;
        if (my > their) r.cw++;
      }
      Store.save(); Net.pushRecord(Store.d);
      if (mode === 'online') onlineNote = my > their ? 'Online win recorded!' : my < their ? 'Online loss recorded. Rematch?' : 'Tie game.';
    }
    if (net && net.role === 'host') { try { net.sess.set({ fin: { stats, mvp: mvp ? { id: mvp.id, team: mvp.team, rush: mvp.rush, rec: mvp.rec, pass: mvp.pass, tkl: mvp.tkl, sack: mvp.sack, int: mvp.int, td: mvp.td } : null, powers } }); } catch (e) { } }
    const teams = teamsStatic;
    const delay = net && net.role === 'host' ? 1500 : 0;
    setTimeout(() => exitGame('results', { teams, score, mvp, stats, mode, mine, powers, onlineNote }), delay);
  }

  // ------------------------------------------------ ONLINE
  function online(sess, onEnd) {
    net = { sess, role: sess.role, snap: null, inN: { a: 0, b: 0, h: 0, t: 0, ti: 0 }, lastIn: { a: 0, b: 0, h: 0, t: 0 }, callN: 0, patN: 0, lastCall: 0, lastPat: 0, sentAt: 0, guestAt: 0, evSeen: 0, started: false, onEnd, waitMsg: true, fin: null };
    couch = false; cfg = { mode: 'online' }; finishing = false; G = null; pbOpenFor = -1; patOpen = false; modalKind = null; smooth.clear();
    $('#scr-ui').hidden = true; $('#scr-game').hidden = false;
    Render.init($('#cv')); applyTouchPref(); resize();
    const code = sess.name.startsWith('c-') ? sess.name.slice(2).toUpperCase() : '';
    showModal('netwait', `<h3>${sess.role === 'host' ? 'Waiting for opponent…' : 'Connecting to host…'}</h3>${code ? `<p style="font-weight:800">Challenge code</p><div class="code">${esc(code)}</div>` : ''}<p class="blink" style="font-weight:900">Stand by</p><button class="btn" id="nwc">Cancel</button>`);
    $('#nwc').onclick = () => { closeModal('netwait'); exitGame('online'); };
    sess.handlers.left = () => {
      if (!net || net.sess !== sess) return;
      if (G && G.over) return; if (net.role === 'guest' && net.snap && net.snap.over) return;
      cancelAnimationFrame(raf);
      showModal('left', `<h3>Opponent left the game</h3><p style="font-weight:800">No result recorded.</p><button class="btn big red" id="lft">Back to Lobby</button>`);
      $('#lft').onclick = () => { closeModal('left'); exitGame('online'); };
    };
    sess.handlers.peers = (pr) => {
      if (!net || net.sess !== sess) return;
      if (net.role === 'host') {
        if (!net.started && sess.otherTeam) hostStart();
        if (G && pr.in) {
          const i = pr.in, L2 = net.lastIn, inp = G.input[1];
          inp.mx = Math.max(-1, Math.min(1, +i.mx || 0)); inp.my = Math.max(-1, Math.min(1, +i.my || 0));
          if ((i.a | 0) > L2.a) inp.act = true; if ((i.b | 0) > L2.b) inp.alt = true; if ((i.h | 0) > L2.h) inp.hike = true;
          if ((i.t | 0) > L2.t) inp.thr = Math.max(0, Math.min(3, i.ti | 0));
          L2.a = i.a | 0; L2.b = i.b | 0; L2.h = i.h | 0; L2.t = i.t | 0;
        }
        if (G && pr.call && (pr.call.n | 0) > net.lastCall) {
          net.lastCall = pr.call.n | 0; const c = pr.call;
          const call = { play: String(c.play || ''), flip: !!c.flip, power: c.power && PRES_BY_ID[c.power] ? c.power : null, special: c.special === 'punt' || c.special === 'fg' ? c.special : undefined };
          if (G.phase === 'call' && !G.calls[1]) G.submitCall(1, call);
        }
        if (G && pr.pat && (pr.pat.n | 0) > net.lastPat) { net.lastPat = pr.pat.n | 0; if (G.phase === 'pat' && G.poss === 1) G.patChoice(pr.pat.c === 'two' ? 'two' : 'kick'); }
      } else {
        if (pr.meta && !teamsStatic) {
          teamsStatic = [Net.expandTeam(pr.meta.t0), Net.expandTeam(pr.meta.t1)];
        }
        if (pr.s && teamsStatic) {
          if (!net.started) { net.started = true; closeModal('netwait'); Sound.stopMusic(); Sound.startCrowd(); lastEv = 0; net.waitMsg = false; cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop); }
          net.snap = pr.s;
          if (Array.isArray(pr.ev)) for (const e of pr.ev) { if (e && e.id > net.evSeen) { net.evSeen = e.id; handleEvent(sanitizeEv(e)); } }
        }
        if (pr.fin) net.fin = pr.fin;
      }
    };
    if (net.role === 'guest') { teamsStatic = null; }
  }
  function sanitizeEv(e) {
    const o = { k: String(e.k || ''), id: +e.id || 0 };
    for (const k of ['text', 'who', 'sub', 's', 'name', 'why', 'key']) if (e[k] != null) o[k] = String(e[k]).slice(0, 160);
    for (const k of ['team', 'winner']) if (e[k] != null) o[k] = e[k] === 1 ? 1 : 0;
    if (e.q != null) o.q = Math.max(1, Math.min(4, e.q | 0));
    if (e.yds != null) o.yds = Math.max(-99, Math.min(99, e.yds | 0)); if (e.fd) o.fd = true;
    if (e.big) o.big = true;
    if (typeof e.pid === 'string' && PRES_BY_ID[e.pid]) o.pid = e.pid;
    return o;
  }
  function hostStart() {
    const sess = net.sess; net.started = true; net.waitMsg = false;
    closeModal('netwait');
    const mine = myTeam(), theirs = awayKit(mine, sess.otherTeam);
    const S = Store.d.settings;
    teamsStatic = [mine, theirs].map(t => ({ name: t.name, town: t.town, colors: t.colors, logo: t.logo, roster: t.roster, lineup: t.lineup }));
    G = new Game({ teams: [mine, { ...theirs, lineup: theirs.lineup || autoLineup(theirs.roster) }], field: pick(FIELDS).id, qLen: Math.min(2, S.qLen || 2), difficulty: 'varsity', ctrls: ['human', 'remote'], autoSwitch: S.autoSwitch, callTimeout: 25 });
    sess.set({ meta: { t0: Net.compactTeam(mine), t1: Net.compactTeam(theirs) } });
    lastEv = 0; acc = 0; Sound.stopMusic(); Sound.startCrowd();
    cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop);
    banner('KICKOFF!', `${mine.name} vs ${theirs.name}`, false, 2);
  }
  function hostSend(snap, now) {
    if (now - net.sentAt < 50) return; net.sentAt = now;
    const s = { ...snap, fl: snap.fl.map(f => f.k === 'peanuts' ? { k: 'peanuts', t: f.t, pts: f.pts.slice(0, 20).map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]) } : f) };
    const evFixed = G.events.filter(e => ['ann', 'sfx', 'banner', 'td', 'earned', 'power', 'quarter', 'half', 'final', 'gain', 'quote'].includes(e.k)).slice(-8).map(e => { const o = { ...e }; delete o.at; return o; });
    let payload = { s, ev: evFixed };
    if (JSON.stringify(payload).length > 2800) payload = { s: { ...s, fl: s.fl.filter(f => f.k !== 'peanuts') }, ev: evFixed.slice(-4) };
    if (JSON.stringify(payload).length > 2800) payload = { s: { ...s, fl: [], bub: null }, ev: evFixed.slice(-2).map(e => e.text ? { ...e, text: e.text.slice(0, 60) } : e) };
    net.sess.set(payload);
  }
  function guestSend(now) {
    if (now - net.guestAt < 50) return; net.guestAt = now;
    let a = axis(KMAP1); if (joy.on) a = { x: joy.x, y: joy.y };
    const n = net.inN;
    net.sess.set({ in: { mx: Math.round(a.x * 100) / 100, my: Math.round(a.y * 100) / 100, a: n.a, b: n.b, h: n.h, t: n.t, ti: n.ti } });
  }
  function smoothSnap(s, dt) {
    const k = Math.min(1, dt * 14);
    const e = s.e.map(row => {
      const uid = row[0]; let p = smooth.get(uid);
      if (!p || Math.hypot(p.x - row[3], p.y - row[4]) > 5) p = { x: row[3], y: row[4] };
      p.x += (row[3] - p.x) * k; p.y += (row[4] - p.y) * k; smooth.set(uid, p);
      const r = row.slice(); r[3] = p.x; r[4] = p.y; return r;
    });
    if (!smooth.ballP || !s.b) smooth.ballP = s.b ? { x: s.b[1], y: s.b[2] } : null;
    let b = s.b;
    if (b) { const bp = smooth.ballP; if (Math.hypot(bp.x - b[1], bp.y - b[2]) > 6) { bp.x = b[1]; bp.y = b[2]; } bp.x += (b[1] - bp.x) * k; bp.y += (b[2] - bp.y) * k; b = b.slice(); b[1] = bp.x; b[2] = bp.y; }
    if (smooth.cam == null) smooth.cam = s.cam; smooth.cam += (s.cam - smooth.cam) * k;
    smooth.ts = (smooth.ts || 0) + dt;
    if (s.over && !net.overHandled) { net.overHandled = true; setTimeout(finishGame, 1800); }
    return { ...s, e, b, cam: smooth.cam, ts: smooth.ts };
  }

  setupTouch();
  return { start, online, rematch, applyTouchPref, get G() { return G; } };
})();

// ------------------------------------------------ boot
(function boot() {
  Store.load();
  const st = Store.d.settings;
  Sound.set('music', st.music); Sound.set('sfx', st.sfx); Sound.set('voice', st.voice); Sound.set('musicVol', st.musicVol); Sound.set('sfxVol', st.sfxVol);
  UI.show('title');
  Net.init().then(async () => {
    if (Net.st.uid && !Store.d.team.roster) { const c = await Net.loadCloud(); if (c && c.team && c.team.roster) { Store.adopt(c); } }
    if (Store.d.team.roster) Net.pushRecord(Store.d);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && window.speechSynthesis) try { speechSynthesis.cancel(); } catch (e) { } });
})();
