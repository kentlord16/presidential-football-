// ============================================================
//  OVAL OFFICE FOOTBALL — menus, team builder, draft, lineup, campaign, online lobby, boards
// ============================================================
'use strict';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const ovr = P => Math.round((P.s.spd + P.s.arm + P.s.hnd + P.s.agl + P.s.str + P.s.tkl) / 6 * 10);
const STAT_LABEL = { spd: 'SPD', arm: 'PASS', hnd: 'CATCH', agl: 'JUKE', str: 'STR', tkl: 'TKL' };
const DIFF_LABEL = { rookie: 'Rookie', varsity: 'Varsity', allpro: 'All-Pro' };
const QLENS = [{ v: 1, n: 'Recess', d: '1-min quarters' }, { v: 2, n: 'Lunch Break', d: '2-min quarters' }, { v: 4, n: 'After School', d: '4-min quarters' }, { v: 8, n: 'Sleepover', d: '8-min quarters' }];

// ------------------------------------------------------------ STORE
const Store = (() => {
  const KEY = 'oof.v1';
  const randTeam = () => {
    const cs = pick(COLOR_SETS);
    return { name: pick(TEAM_NAMES), town: pick(TEAM_TOWNS), colors: { a: cs.a, b: cs.b, c: cs.c }, colorName: cs.name, logo: pick(LOGOS), roster: null, lineup: null };
  };
  const defaults = () => ({
    v: 1, nick: 'Coach ' + pick(['Ballot', 'Gridiron', 'Landslide', 'Stump', 'Rally', 'Huddle', 'Veto', 'Caucus']) + ' ' + ((Math.random() * 90 + 10) | 0),
    team: randTeam(),
    settings: { music: true, sfx: true, voice: true, musicVol: 0.55, sfxVol: 0.8, difficulty: 'varsity', qLen: 2, autoSwitch: true, touch: 'auto', field: 'lawn' },
    record: { w: 0, l: 0, t: 0, pf: 0, pa: 0, titles: 0, games: 0, streak: 0, bestStreak: 0, onlineW: 0, onlineL: 0, cw: 0, bigPlay: 0 },
    campaign: null, seenIntro: false,
  });
  let d;
  function load() {
    let raw = null; try { raw = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { }
    const def = defaults();
    d = raw && raw.v === 1 ? { ...def, ...raw, settings: { ...def.settings, ...(raw.settings || {}) }, record: { ...def.record, ...(raw.record || {}) }, team: { ...def.team, ...(raw.team || {}) } } : def;
    return d;
  }
  let cloudT = null;
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { }
    clearTimeout(cloudT); cloudT = setTimeout(() => Net.saveCloud(d), 1500);
  }
  function adopt(obj) { if (obj && obj.v === 1) { d = obj; save(); } }
  return { load, save, adopt, get d() { return d; }, randTeam };
})();

// ------------------------------------------------------------ helpers
function toast(msg, ms = 2200) {
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t);
  setTimeout(() => t.remove(), ms);
}
function paint(root = document) {
  for (const cv of $$('canvas[data-head]', root)) {
    const P = PRES_BY_ID[cv.dataset.head]; if (!P) continue;
    const r = cv.getBoundingClientRect(), k = Math.min(3, window.devicePixelRatio || 1);
    const w = Math.max(40, r.width || 80), h = Math.max(40, r.height || 80);
    cv.width = w * k; cv.height = h * k; const c = cv.getContext('2d'); c.scale(k, k);
    if (cv.dataset.bg) { c.fillStyle = cv.dataset.bg; c.fillRect(0, 0, w, h); }
    const R = Math.min(w, h) * (P.look.hat === 'tophat' ? 0.25 : 0.3);
    Art.drawHead(c, P, w / 2, h * (P.look.hat === 'tophat' ? 0.62 : 0.54), R, cv.dataset.face === 'l' ? -1 : 1);
  }
  for (const cv of $$('canvas[data-logo]', root)) {
    const r = cv.getBoundingClientRect(), k = Math.min(3, window.devicePixelRatio || 1);
    const w = Math.max(24, r.width || 60); cv.width = cv.height = w * k; const c = cv.getContext('2d'); c.scale(k, k);
    let col; try { col = JSON.parse(cv.dataset.col); } catch (e) { col = { a: '#333', b: '#999', c: '#fff' }; }
    Art.drawLogo(c, cv.dataset.logo, w / 2, w / 2, w * 0.46, col);
  }
  for (const cv of $$('canvas[data-icon]', root)) {
    const r = cv.getBoundingClientRect(), k = Math.min(3, window.devicePixelRatio || 1);
    const w = Math.max(24, r.width || 44); cv.width = cv.height = w * k; const c = cv.getContext('2d'); c.scale(k, k);
    const P = PRES_BY_ID[cv.dataset.icon];
    Art.circ(c, w / 2, w / 2, w * 0.48, '#1b1b1f');
    Art.drawHead(c, P, w / 2, w * 0.56, w * 0.25, 1);
  }
}
const logoCv = (t, cls = '') => `<canvas class="${cls}" data-logo="${esc(t.logo)}" data-col='${esc(JSON.stringify(t.colors))}'></canvas>`;
const headCv = (id, bg = '', cls = 'face') => `<canvas class="${cls}" data-head="${esc(id)}" ${bg ? `data-bg="${esc(bg)}"` : ''}></canvas>`;
function statBars(P, keys = ['spd', 'arm', 'hnd', 'agl', 'str', 'tkl']) {
  return `<div class="bars">${keys.map(k => `<span>${STAT_LABEL[k]}</span><div class="bar"><i style="width:${P.s[k] * 10}%"></i></div>`).join('')}</div>`;
}
function presCard(P, cls = '') {
  return `<button class="card ${cls}" data-id="${P.id}">${headCv(P.id, '#d9ecff')}<span class="ovr">${ovr(P)}</span><span class="num">#${P.num}</span>
    <div class="nm">${esc(P.short)}</div><div class="nk">${esc(P.nick)}</div>${statBars(P, ['spd', 'arm', 'hnd', 'str', 'tkl'])}
    <div class="pw">★ ${esc(POWERS[P.power].name)}</div></button>`;
}
function buildCpuTeam(ct, exclude = []) {
  const ex = new Set(exclude);
  let roster = ct.prefer.filter(id => !ex.has(id));
  const rest = PRESIDENTS.filter(p => !ex.has(p.id) && !roster.includes(p.id)).sort((a, b) => ovr(b) - ovr(a) + (Math.random() - 0.5) * 12);
  while (roster.length < 7) roster.push(rest.shift().id);
  roster = roster.slice(0, 7);
  return { name: ct.name, town: ct.town, colors: { ...ct.colors }, logo: ct.logo, roster, lineup: autoLineup(roster), rating: ct.rating };
}
function myTeam() { const t = Store.d.team; return { ...t, colors: { ...t.colors }, lineup: t.lineup || autoLineup(t.roster) }; }

// ------------------------------------------------------------ UI
const UI = (() => {
  const root = () => $('#scr-ui');
  let cleanup = [];
  function show(name, args) {
    cleanup.forEach(f => { try { f(); } catch (e) { } }); cleanup = [];
    $('#scr-game').hidden = true; root().hidden = false; root().scrollTop = 0;
    (screens[name] || screens.menu)(args || {});
    paint(root());
    try { history.replaceState(null, '', location.pathname + location.search + (location.hash.startsWith('#vs-') ? location.hash : '')); } catch (e) { }
  }
  const S = () => Store.d;
  const click = (sel, fn, r = root()) => $$(sel, r).forEach(el => el.addEventListener('click', e => { Sound.play('click'); fn(e, el); }));
  const topbar = (title, backTo = 'menu') => `<div class="topbar"><button class="btn back" data-back="${backTo}" aria-label="Back">←</button><h2>${title}</h2></div>`;
  const bindBack = () => click('[data-back]', (e, el) => { Sound.play('back'); show(el.dataset.back); });

  const screens = {};

  // ---------------- TITLE
  screens.title = () => {
    root().innerHTML = `<canvas id="title-cv"></canvas><div class="title-box">
      <div class="logo-big"><div class="l1">OVAL OFFICE</div><div class="l2">FOOTBALL</div><div class="l3">BACKYARD EDITION</div></div>
      <p class="tagline">Draft 24 presidents. Earn crazy power plays. Win the Electoral Bowl.</p>
      <button class="btn big yel" id="start">PRESS START</button>
      <p class="tagline blink" style="font-size:14px">Sound on for the full experience</p></div>`;
    const cv = $('#title-cv'), c = cv.getContext('2d');
    let raf, t0 = performance.now();
    const runners = PRESIDENTS.slice().sort(() => Math.random() - 0.5).slice(0, 9).map((P, i) => ({ P, x: (i / 9) * (window.innerWidth + 200) - 100, y: 0.58 + (i % 3) * 0.12, sp: 110 + Math.random() * 90, col: COLOR_SETS[i % COLOR_SETS.length] }));
    const loop = (now) => {
      const dt = Math.min(0.05, (now - t0) / 1000); t0 = now;
      const k = window.devicePixelRatio || 1, W2 = cv.clientWidth, H2 = cv.clientHeight;
      if (cv.width !== W2 * k) { cv.width = W2 * k; cv.height = H2 * k; }
      c.setTransform(k, 0, 0, k, 0, 0);
      const g = c.createLinearGradient(0, 0, 0, H2); g.addColorStop(0, '#7cc6ff'); g.addColorStop(0.42, '#bfe6ff'); g.addColorStop(0.42, '#4aa640'); g.addColorStop(1, '#2f7f2c');
      c.fillStyle = g; c.fillRect(0, 0, W2, H2);
      for (let x = 0; x < W2; x += 90) { c.fillStyle = 'rgba(255,255,255,0.06)'; c.fillRect(x, H2 * 0.42, 45, H2); }
      runners.forEach((r, i) => {
        r.x += r.sp * dt; if (r.x > W2 + 100) { r.x = -100 - Math.random() * 300; }
        Art.drawPlayer(c, r.P, r.x, H2 * r.y, { colors: r.col, face: 1, anim: now / 90 + i, moving: true, scale: Math.max(1, H2 / 420), num: r.P.num, carrier: i === 0 });
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    cleanup.push(() => cancelAnimationFrame(raf));
    const go = () => { Sound.init(); Sound.play('select'); if (S().settings.music) Sound.startMusic(); show(location.hash.startsWith('#vs-') ? 'online' : (S().team.roster ? 'menu' : 'team')); };
    $('#start').addEventListener('click', go);
  };

  // ---------------- MAIN MENU
  screens.menu = () => {
    const t = S().team, r = S().record;
    Sound.init(); if (S().settings.music) Sound.startMusic();
    const items = [
      { id: 'quick', n: 'Quick Game', d: 'Pick a field, pick a foe, play ball.', c: '#e63946', h: 'lincoln' },
      { id: 'campaign', n: 'Campaign', d: S().campaign ? 'Continue the Road to the White House.' : 'Six primaries. Two playoff games. One Electoral Bowl.', c: '#1d4ed8', h: 'washington' },
      { id: 'online', n: 'Online', d: 'Challenge a friend or find a random opponent.', c: '#7b2cbf', h: 'jfk' },
      { id: 'team', n: 'My Team', d: 'Name, colors, logo, roster and lineup.', c: '#2fb344', h: 'troosevelt' },
      { id: 'leaders', n: 'Leaderboards', d: 'See who’s winning the popular vote.', c: '#f4a300', h: 'obama' },
      { id: 'howto', n: 'How to Play', d: 'Controls, power plays and tips.', c: '#0f9bb4', h: 'taft' },
      { id: 'settings', n: 'Settings', d: 'Music, sound, announcers, controls.', c: '#4b5563', h: 'coolidge' },
    ];
    root().innerHTML = `<div class="wrap">
      <div class="team-strip">${logoCv(t)}<div><h2>${esc(t.town)} ${esc(t.name)}</h2><div style="color:#fff;font-weight:900;text-shadow:1px 1px 0 #000">${esc(S().nick)} · ${r.w}-${r.l}${r.t ? '-' + r.t : ''} · ${r.titles} title${r.titles === 1 ? '' : 's'}</div></div></div>
      <div class="menu-grid">${items.map(i => `<button class="mcard" data-go="${i.id}" style="background:${i.c}"><b>${i.n}</b><span>${i.d}</span>${headCv(i.h)}</button>`).join('')}</div>
      <div class="row" style="margin-top:16px;justify-content:space-between"><div class="row"><button class="btn sm" id="mmus">${S().settings.music ? 'Music: ON' : 'Music: OFF'}</button><button class="btn sm" id="mtrk">Next track</button></div>
      <span style="color:#fff;font-weight:800;text-shadow:1px 1px 0 #000" id="netst"></span></div></div>`;
    click('[data-go]', (e, el) => {
      const g = el.dataset.go;
      if ((g === 'quick' || g === 'campaign' || g === 'online') && !S().team.roster) { toast('Draft your team first!'); return show('team'); }
      show(g);
    });
    $('#mmus').onclick = () => { S().settings.music = !S().settings.music; Store.save(); Sound.set('music', S().settings.music); if (S().settings.music) Sound.startMusic(); $('#mmus').textContent = S().settings.music ? 'Music: ON' : 'Music: OFF'; };
    $('#mtrk').onclick = () => { const ids = Object.keys(Sound.TRACKS); Sound.stopMusic(); const n = Sound.startMusic(ids[(Math.random() * ids.length) | 0]); if (n) toast('Now playing: ' + n); };
    const ns = () => { const el = $('#netst'); if (el) el.textContent = Net.st.status === 'online' ? `● Online · ${Net.st.peers.length} in lobby` : Net.st.status === 'connecting' ? 'Connecting…' : 'Offline mode'; };
    ns(); cleanup.push(Net.onChange(ns));
  };

  // ---------------- TEAM BUILDER
  screens.team = () => {
    const t = S().team;
    const draft = { ...t, colors: { ...t.colors } };
    const first = !t.roster;
    root().innerHTML = `<div class="wrap">${topbar(first ? 'Build Your Team' : 'My Team')}
      <div class="tb">
        <div class="paper plain">
          <label class="f">Hometown</label>
          <div class="row" style="flex-wrap:nowrap"><select id="town">${TEAM_TOWNS.map(x => `<option ${x === draft.town ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
          <label class="f">Team name</label>
          <div class="row" style="flex-wrap:nowrap"><select id="tname">${TEAM_NAMES.map(x => `<option ${x === draft.name ? 'selected' : ''}>${esc(x)}</option>`).join('')}<option value="__custom">Custom…</option></select><button class="btn sm yel" id="shuf" aria-label="Shuffle name">Shuffle</button></div>
          <input type="text" id="custom" maxlength="18" placeholder="Type your own team name" style="margin-top:8px;display:none" value="">
          <label class="f">Colors</label>
          <div class="swatches">${COLOR_SETS.map((cs, i) => `<button class="swatch ${cs.a === draft.colors.a && cs.b === draft.colors.b ? 'on' : ''}" data-i="${i}" title="${esc(cs.name)}" style="background:${cs.a}"><i style="background:${cs.b}"></i></button>`).join('')}</div>
          <label class="f">Logo</label>
          <div class="logos">${LOGOS.map(l => `<canvas data-logo="${l}" data-col='${esc(JSON.stringify(draft.colors))}' class="${l === draft.logo ? 'on' : ''}" title="${esc(LOGO_NAMES[l])}"></canvas>`).join('')}</div>
          <label class="f">Coach nickname (shown on leaderboards)</label>
          <input type="text" id="nick" maxlength="20" value="${esc(S().nick)}">
        </div>
        <div class="paper plain preview">
          <canvas id="pv"></canvas>
          <h3 id="pvname" style="text-align:center"></h3>
          ${t.roster ? `<div class="row" style="justify-content:center">${t.roster.map(id => `<canvas data-head="${id}" style="width:44px;height:44px"></canvas>`).join('')}</div>` : '<p class="mut" style="text-align:center;margin:0">Next you’ll draft seven presidents. Every one plays offense AND defense.</p>'}
          <div class="row" style="justify-content:center;margin-top:6px">
            <button class="btn big red" id="next">${first ? 'Draft Players →' : 'Save Team'}</button>
            ${t.roster ? '<button class="btn blue" id="redraft">Re-draft</button><button class="btn yel" id="lineup">Set Lineup</button>' : ''}
          </div>
        </div>
      </div></div>`;
    bindBack();
    const pv = $('#pv');
    const drawPv = () => {
      const k = window.devicePixelRatio || 1, w = pv.clientWidth, h = pv.clientHeight; pv.width = w * k; pv.height = h * k;
      const c = pv.getContext('2d'); c.scale(k, k);
      c.fillStyle = '#5fae3e'; c.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 40) { c.fillStyle = 'rgba(255,255,255,.07)'; c.fillRect(x, 0, 20, h); }
      Art.drawLogo(c, draft.logo, w / 2, h * 0.3, h * 0.2, draft.colors);
      const ids = draft.roster ? draft.roster.slice(0, 3) : ['lincoln', 'washington', 'obama'];
      ids.forEach((id, i) => Art.drawPlayer(c, PRES_BY_ID[id], w * (0.25 + i * 0.25), h * 0.92, { colors: draft.colors, face: i === 2 ? -1 : 1, anim: 0, scale: h / 150, num: PRES_BY_ID[id].num }));
      $('#pvname').textContent = draft.town + ' ' + draft.name;
    };
    requestAnimationFrame(drawPv);
    const repaintLogos = () => { $$('.logos canvas').forEach(cv => cv.dataset.col = JSON.stringify(draft.colors)); paint($('.logos')); };
    $('#town').onchange = e => { draft.town = e.target.value; drawPv(); };
    $('#tname').onchange = e => { if (e.target.value === '__custom') { $('#custom').style.display = 'block'; $('#custom').focus(); } else { $('#custom').style.display = 'none'; draft.name = e.target.value; drawPv(); } };
    $('#custom').oninput = e => { draft.name = e.target.value.replace(/[<>]/g, '').slice(0, 18) || 'Mystery Team'; drawPv(); };
    $('#shuf').onclick = () => { Sound.play('click'); draft.name = pick(TEAM_NAMES); draft.town = pick(TEAM_TOWNS); $('#tname').value = draft.name; $('#town').value = draft.town; $('#custom').style.display = 'none'; drawPv(); };
    click('.swatch', (e, el) => { const cs = COLOR_SETS[+el.dataset.i]; draft.colors = { a: cs.a, b: cs.b, c: cs.c }; draft.colorName = cs.name; $$('.swatch').forEach(s => s.classList.toggle('on', s === el)); repaintLogos(); drawPv(); });
    click('.logos canvas', (e, el) => { draft.logo = el.dataset.logo; $$('.logos canvas').forEach(s => s.classList.toggle('on', s === el)); drawPv(); });
    const commit = () => { const n = $('#nick').value.replace(/[<>]/g, '').trim().slice(0, 20); if (n) S().nick = n; Object.assign(S().team, { name: draft.name, town: draft.town, colors: draft.colors, colorName: draft.colorName, logo: draft.logo }); Store.save(); Net.pushRecord(S()); };
    $('#next').onclick = () => { Sound.play('select'); commit(); if (first) show('draft', { mode: 'solo' }); else { toast('Team saved!'); show('menu'); } };
    if ($('#redraft')) $('#redraft').onclick = () => { commit(); show('draft', { mode: 'solo' }); };
    if ($('#lineup')) $('#lineup').onclick = () => { commit(); show('lineup'); };
  };

  // ---------------- DRAFT
  screens.draft = (args) => {
    const mode = args.mode || 'solo';             // 'solo' | 'schoolyard'
    const mine = [], cpu = [];
    const cpuCap = args.cpuTeam;
    let turn = mode === 'schoolyard' ? (Math.random() < 0.5 ? 'me' : 'cpu') : 'me';
    let selId = null;
    const total = 7;
    root().innerHTML = `<div class="wrap">${topbar(mode === 'solo' ? 'Draft Day' : 'Schoolyard Pick', mode === 'solo' ? 'team' : 'quick')}
      <div class="paper plain" style="margin-bottom:12px;padding:10px 12px">
        <div class="row" style="justify-content:space-between"><b id="dmsg" class="disp" style="font-size:15px"></b><div class="row"><button class="btn sm yel" id="auto">Auto-pick</button>${mode === 'solo' ? '<button class="btn sm" id="clear">Clear</button>' : ''}</div></div>
      </div>
      <div style="color:#fff;font-weight:900;text-shadow:1px 1px 0 #000">You</div><div class="tray" id="tmine"></div>
      ${mode === 'schoolyard' ? `<div style="color:#fff;font-weight:900;text-shadow:1px 1px 0 #000">${esc(cpuCap.town + ' ' + cpuCap.name)}</div><div class="tray" id="tcpu"></div>` : ''}
      <div class="pgrid" id="pg">${PRESIDENTS.map(P => presCard(P)).join('')}</div>
      </div>
      <div class="drawer paper plain" id="drawer"></div>`;
    bindBack();
    const tray = (el, list) => { el.innerHTML = Array.from({ length: total }, (_, i) => list[i] ? `<div class="slot full"><canvas data-head="${list[i]}"></canvas></div>` : `<div class="slot">${i + 1}</div>`).join(''); paint(el); };
    const refresh = () => {
      tray($('#tmine'), mine); if (mode === 'schoolyard') tray($('#tcpu'), cpu);
      $$('#pg .card').forEach(c => { const id = c.dataset.id; c.classList.toggle('mine', mine.includes(id)); c.classList.toggle('taken', cpu.includes(id) || (mine.includes(id) && mode === 'schoolyard')); });
      const done = mine.length >= total;
      $('#dmsg').textContent = done ? 'Draft complete!' : turn === 'me' ? `Your pick (${mine.length + 1} of ${total})` : 'Other captain is picking…';
      if (done && (mode === 'solo' || cpu.length >= total)) finish();
    };
    const openDrawer = (id) => {
      selId = id; const P = PRES_BY_ID[id], pw = POWERS[P.power];
      const picked = mine.includes(id);
      $('#drawer').innerHTML = `<div class="detail">${headCv(id, '#d9ecff', '')}<div>
        <h3>${esc(P.name)} <span class="pill">#${P.num}</span></h3><div class="mut" style="font-weight:900">“${esc(P.nick)}” · Overall ${ovr(P)}</div>
        <p style="margin:.4em 0">${esc(P.bio)}</p></div></div>
        ${statBars(P)}
        <div class="paper plain" style="margin-top:10px;background:#1b1b1f;color:#fff;padding:10px"><div class="disp" style="color:var(--yel);font-size:14px">★ Power play: ${esc(pw.name)} <span class="pill" style="font-size:11px">${pw.side === 'O' ? 'Offense' : 'Defense'}</span></div><div style="font-weight:800;margin-top:4px">${esc(pw.desc)}</div></div>
        <div class="row" style="margin-top:12px"><button class="btn big red" id="dpick" style="flex:1">${picked ? 'Remove' : 'Draft ' + esc(P.short)}</button><button class="btn big" id="dclose">Close</button></div>`;
      paint($('#drawer')); $('#drawer').classList.add('open');
      $('#dpick').onclick = () => { if (picked) { if (mode === 'solo') { mine.splice(mine.indexOf(id), 1); } } else doPick(id, 'me'); close(); refresh(); };
      $('#dclose').onclick = close;
      $('#dpick').disabled = !picked && (turn !== 'me' || mine.length >= total) || (picked && mode !== 'solo');
    };
    const close = () => $('#drawer').classList.remove('open');
    const avail = () => PRESIDENTS.filter(p => !mine.includes(p.id) && !cpu.includes(p.id));
    const doPick = (id, who) => {
      if (who === 'me') { mine.push(id); Sound.play('draft'); }
      else { cpu.push(id); Sound.play('click'); toast(`They picked ${PRES_BY_ID[id].short}!`, 1300); }
      if (mode === 'schoolyard') { turn = who === 'me' ? 'cpu' : 'me'; if (mine.length >= total) turn = 'cpu'; if (cpu.length >= total) turn = 'me'; if (turn === 'cpu' && cpu.length < total) setTimeout(cpuPick, 900); }
    };
    const cpuPick = () => {
      if (!$('#pg')) return;
      const a = avail(); if (!a.length) return;
      // captain likes his own guys, then the best available, with a little randomness
      a.sort((x, y) => (ovr(y) + (cpuCap.prefer && cpuCap.prefer.includes(y.id) ? 6 : 0) + Math.random() * 8) - (ovr(x) + (cpuCap.prefer && cpuCap.prefer.includes(x.id) ? 6 : 0) + Math.random() * 8));
      doPick(a[0].id, 'cpu'); refresh();
    };
    click('#pg .card', (e, el) => openDrawer(el.dataset.id));
    $('#auto').onclick = () => {
      if (mode === 'solo') {
        while (mine.length < total) { const a = avail(); a.sort((x, y) => ovr(y) - ovr(x) + (Math.random() - 0.5) * 14); mine.push(a[0].id); }
        refresh();
      } else if (turn === 'me') { const a = avail().sort((x, y) => ovr(y) - ovr(x) + (Math.random() - 0.5) * 10); doPick(a[0].id, 'me'); refresh(); }
    };
    if ($('#clear')) $('#clear').onclick = () => { mine.length = 0; refresh(); };
    let finished = false;
    const finish = () => {
      if (finished) return; finished = true;
      setTimeout(() => {
        if (mode === 'solo') {
          S().team.roster = mine.slice(); S().team.lineup = autoLineup(mine); Store.save(); Net.pushRecord(S());
          toast('Roster set! Check your lineup.'); show('lineup', { after: 'menu' });
        } else {
          const me = { ...myTeam(), roster: mine.slice(), lineup: autoLineup(mine) };
          const opp = { ...cpuCap, roster: cpu.slice(), lineup: autoLineup(cpu) };
          Play.start({ ...args.game, teams: [me, opp] });
        }
      }, 600);
    };
    refresh();
    if (turn === 'cpu') setTimeout(cpuPick, 1000);
  };

  // ---------------- LINEUP
  screens.lineup = (args) => {
    const t = S().team; if (!t.roster) return show('team');
    const lu = t.lineup ? JSON.parse(JSON.stringify(t.lineup)) : autoLineup(t.roster);
    let picked = null;
    const keyStat = { QB: 'arm', RB: 'agl', WR1: 'hnd', WR2: 'hnd', TE: 'hnd', OL1: 'str', OL2: 'str', DL1: 'str', DL2: 'str', LB1: 'tkl', LB2: 'tkl', CB1: 'spd', CB2: 'spd', S: 'tkl' };
    const posName = { QB: 'Quarterback', RB: 'Running Back', WR1: 'Wide Receiver', WR2: 'Wide Receiver', TE: 'Tight End', OL1: 'Lineman', OL2: 'Lineman', DL1: 'D-Lineman', DL2: 'D-Lineman', LB1: 'Linebacker', LB2: 'Linebacker', CB1: 'Cornerback', CB2: 'Cornerback', S: 'Safety' };
    const render = () => {
      const col = (side, list) => `<div class="paper plain"><h3>${side === 'off' ? 'Offense' : 'Defense'}</h3><table><tbody>${list.map(pos => { const P = PRES_BY_ID[lu[side][pos]]; const k = keyStat[pos]; return `<tr data-s="${side}" data-p="${pos}" style="cursor:pointer;${picked && picked.s === side && picked.p === pos ? 'background:#fff7c2' : ''}"><td style="width:46px"><b class="pill">${POS_LABEL[pos]}</b></td><td style="width:48px"><canvas data-head="${P.id}" style="width:40px;height:40px"></canvas></td><td>${esc(P.short)}<div class="mut" style="font-size:12px">${posName[pos]}</div></td><td class="n">${STAT_LABEL[k]} ${P.s[k]}</td></tr>`; }).join('')}</tbody></table></div>`;
      root().innerHTML = `<div class="wrap">${topbar('Set Lineup', 'team')}
        <p style="color:#fff;font-weight:900;text-shadow:1px 1px 0 #000;margin-top:0">Tap a player, then tap another on the same side to swap them.</p>
        <div class="tb">${col('off', OFF_POS)}${col('def', DEF_POS)}</div>
        <div class="row" style="margin-top:14px"><button class="btn yel" id="auto">Auto Lineup</button><button class="btn big red" id="save">Save Lineup</button></div></div>`;
      bindBack(); paint(root());
      click('tr[data-s]', (e, el) => {
        const s = el.dataset.s, p = el.dataset.p;
        if (picked && picked.s === s && picked.p !== p) { const tmp = lu[s][p]; lu[s][p] = lu[s][picked.p]; lu[s][picked.p] = tmp; picked = null; Sound.play('draft'); }
        else picked = picked && picked.p === p ? null : { s, p };
        render();
      });
      $('#auto').onclick = () => { const a = autoLineup(t.roster); lu.off = a.off; lu.def = a.def; render(); };
      $('#save').onclick = () => { t.lineup = lu; Store.save(); Net.pushRecord(S()); toast('Lineup saved!'); show(args.after || 'team'); };
    };
    render();
  };

  // ---------------- QUICK GAME SETUP
  screens.quick = (args) => {
    const st = S().settings;
    if ((FIELDS.find(f => f.id === st.field) || {}).unlock > (S().record.cw | 0)) st.field = 'lawn';
    const cfg = { opp: 'random', field: st.field || 'lawn', qLen: st.qLen || 2, difficulty: st.difficulty, draft: 'mine', couch: false, ...(args.cfg || {}) };
    const friendTeams = (Net.st.teams || []).filter(t => t.id !== Net.st.uid && Array.isArray(t.roster) && t.roster.length === 7);
    const render = () => {
      root().innerHTML = `<div class="wrap">${topbar('Quick Game')}
        <div class="tb"><div class="paper plain">
          <label class="f">Your squad</label>
          <div class="row"><button class="chip ${cfg.draft === 'mine' ? 'on' : ''}" data-k="draft" data-v="mine">My Team</button><button class="chip ${cfg.draft === 'schoolyard' ? 'on' : ''}" data-k="draft" data-v="schoolyard">Schoolyard Pick (take turns with the other captain)</button></div>
          <label class="f">Opponent</label>
          <select id="opp"><option value="random">Random team</option>${CAMPAIGN_TEAMS.map((t, i) => `<option value="c${i}" ${cfg.opp === 'c' + i ? 'selected' : ''}>${esc(t.town + ' ' + t.name)}</option>`).join('')}
            ${friendTeams.length ? `<optgroup label="Friends’ teams (CPU-controlled)">${friendTeams.map(t => `<option value="f${esc(t.id)}" ${cfg.opp === 'f' + t.id ? 'selected' : ''}>${esc((t.town || '') + ' ' + (t.name || 'Team'))} — ${esc(t.nick || 'Coach')}</option>`).join('')}</optgroup>` : ''}
            <option value="couch" ${cfg.opp === 'couch' ? 'selected' : ''}>Couch Co-op: 2 players, 1 keyboard</option></select>
          <label class="f">Field</label>
          <div class="row">${FIELDS.map(f => { const lock = (S().record.cw | 0) < f.unlock; return `<button class="chip ${cfg.field === f.id ? 'on' : ''} ${lock ? 'locked' : ''}" ${lock ? `data-lock="${f.unlock}"` : `data-k="field" data-v="${f.id}"`}>${esc(f.name)}${lock ? ` <span class="mut">\u00B7 ${f.unlock} campaign win${f.unlock === 1 ? '' : 's'}</span>` : ''}</button>`; }).join('')}</div>
          <p class="mut" style="margin:.4em 0 0;font-weight:800">${esc(FIELDS.find(f => f.id === cfg.field).blurb)}</p>
          <label class="f">Game length</label>
          <div class="row">${QLENS.map(q => `<button class="chip ${cfg.qLen === q.v ? 'on' : ''}" data-k="qLen" data-v="${q.v}">${q.n} <span class="mut">${q.d}</span></button>`).join('')}</div>
          <label class="f">Difficulty</label>
          <div class="row">${Object.keys(DIFF_LABEL).map(d => `<button class="chip ${cfg.difficulty === d ? 'on' : ''}" data-k="difficulty" data-v="${d}">${DIFF_LABEL[d]}</button>`).join('')}</div>
        </div>
        <div class="paper plain" style="display:flex;flex-direction:column;gap:12px;justify-content:center;align-items:center;text-align:center">
          ${logoCv(S().team, 'q-logo')}<h3>${esc(S().team.town + ' ' + S().team.name)}</h3>${cfg.draft === 'mine' ? `<div class="row" style="justify-content:center;gap:4px">${S().team.roster.map(id => `<canvas data-head="${id}" style="width:36px;height:36px"></canvas>`).join('')}</div>` : '<p class="mut" style="font-weight:800;margin:0">You\u2019ll pick your squad next</p>'}<div class="disp" style="font-size:22px">VS</div><div id="oppPrev"></div>
          <button class="btn big red" id="go" style="width:100%">KICKOFF!</button></div></div></div>`;
      bindBack();
      $$('.q-logo').forEach(c => c.style.cssText = 'width:84px;height:84px');
      click('.chip[data-lock]', (e, el) => toast(`Win ${el.dataset.lock} campaign game${el.dataset.lock === '1' ? '' : 's'} to unlock this field!`));
      click('.chip[data-k]', (e, el) => { const k = el.dataset.k; cfg[k] = k === 'qLen' ? +el.dataset.v : el.dataset.v; st.field = cfg.field; st.qLen = cfg.qLen; st.difficulty = cfg.difficulty; Store.save(); render(); });
      $('#opp').onchange = e => { cfg.opp = e.target.value; render(); };
      const op = oppTeam(true);
      $('#oppPrev').innerHTML = op ? `${logoCv(op, 'q-logo')}<h3>${esc(op.town + ' ' + op.name)}</h3>${cfg.draft === 'mine' ? `<div class="row" style="justify-content:center;gap:4px">${op.roster.map(id => `<canvas data-head="${id}" style="width:36px;height:36px"></canvas>`).join('')}</div>` : ''}` : '<h3>Player 2</h3><p class="mut" style="font-weight:800">P1: WASD + F/G + 1-4 · P2: Arrows + K/L + 7-0</p>';
      $$('.q-logo').forEach(c => c.style.cssText = 'width:84px;height:84px'); paint($('#oppPrev'));
      $('#go').onclick = start;
    };
    let cachedOpp = null;
    const oppTeam = (preview) => {
      if (cfg.opp === 'couch') return null;
      if (cachedOpp && cachedOpp.key === cfg.opp + cfg.draft) return cachedOpp.t;
      let t;
      const ex = cfg.draft === 'mine' ? S().team.roster : [];
      if (cfg.opp === 'random') t = buildCpuTeam(pick(CAMPAIGN_TEAMS), ex);
      else if (cfg.opp[0] === 'c') t = buildCpuTeam(CAMPAIGN_TEAMS[+cfg.opp.slice(1)], ex);
      else { const d = friendTeams.find(x => 'f' + x.id === cfg.opp); t = d ? Net.teamFromDoc(d) : buildCpuTeam(pick(CAMPAIGN_TEAMS), ex); }
      cachedOpp = { key: cfg.opp + cfg.draft, t };
      return t;
    };
    const start = () => {
      Sound.play('select');
      const game = { field: cfg.field, qLen: cfg.qLen, difficulty: cfg.difficulty, mode: 'quick' };
      if (cfg.opp === 'couch') {
        const p2 = buildCpuTeam(pick(CAMPAIGN_TEAMS), S().team.roster);
        return Play.start({ ...game, teams: [myTeam(), p2], couch: true });
      }
      const opp = oppTeam();
      if (cfg.draft === 'schoolyard') {
        const ct = CAMPAIGN_TEAMS.find(c => c.name === opp.name) || {};
        return show('draft', { mode: 'schoolyard', cpuTeam: { ...opp, prefer: ct.prefer || [] }, game });
      }
      Play.start({ ...game, teams: [myTeam(), opp] });
    };
    render();
  };

  // ---------------- CAMPAIGN
  const Camp = {
    create(diff, qLen) {
      const me = myTeam();
      const cpu = CAMPAIGN_TEAMS.map(ct => buildCpuTeam(ct, me.roster));
      const teams = [{ ...me, you: true, rating: 1 }, ...cpu].map(t => ({ ...t, w: 0, l: 0, pf: 0, pa: 0 }));
      const weeks = [];
      for (let wk = 0; wk < 6; wk++) {
        const opp = wk + 1;
        const others = [1, 2, 3, 4, 5, 6, 7].filter(i => i !== opp).sort(() => Math.random() - 0.5);
        const games = [[0, opp]]; for (let i = 0; i < others.length; i += 2) games.push([others[i], others[i + 1]]);
        weeks.push({ games, results: [] });
      }
      return { diff, qLen, teams, weeks, week: 0, phase: 'regular', playoffs: null, season: (S().campaign && S().campaign.season || 0) + 1 };
    },
    str(t) { return teamRating(t.roster) * (t.rating || 1); },
    sim(C, a, b) {
      const A = C.teams[a], B = C.teams[b];
      const pa = 0.5 + (Camp.str(A) - Camp.str(B)) * 0.35;
      const aw = Math.random() < pa;
      const hi = 14 + ((Math.random() * 4) | 0) * 7 + (Math.random() < 0.5 ? 3 : 0), lo = Math.max(0, hi - (3 + ((Math.random() * 3) | 0) * 7));
      return aw ? [hi, lo] : [lo, hi];
    },
    apply(C, a, b, sa, sb) {
      const A = C.teams[a], B = C.teams[b];
      A.pf += sa; A.pa += sb; B.pf += sb; B.pa += sa;
      if (sa > sb) { A.w++; B.l++; } else if (sb > sa) { B.w++; A.l++; }
    },
    standings(C) { return C.teams.map((t, i) => ({ t, i })).sort((x, y) => (y.t.w - x.t.w) || ((y.t.pf - y.t.pa) - (x.t.pf - x.t.pa)) || (y.t.pf - x.t.pf)); },
    nextGame(C) {
      if (C.phase === 'regular') { const g = C.weeks[C.week].games[0]; return { opp: g[1], stop: CAMPAIGN_STOPS[C.week] }; }
      if (C.phase === 'semi') { const g = C.playoffs.semi.find(g => g.includes(0)); return g ? { opp: g[0] === 0 ? g[1] : g[0], stop: PLAYOFF_STOPS[0] } : null; }
      if (C.phase === 'final') { const g = C.playoffs.final; return g && g.includes(0) ? { opp: g[0] === 0 ? g[1] : g[0], stop: PLAYOFF_STOPS[1] } : null; }
      return null;
    },
    record(C, myScore, oppScore) {
      const ng = Camp.nextGame(C); if (!ng) return;
      if (C.phase === 'regular') {
        const wk = C.weeks[C.week];
        Camp.apply(C, 0, ng.opp, myScore, oppScore); wk.results[0] = [myScore, oppScore];
        wk.games.slice(1).forEach((g, i) => { const [x, y] = Camp.sim(C, g[0], g[1]); Camp.apply(C, g[0], g[1], x, y); wk.results[i + 1] = [x, y]; });
        C.week++;
        if (C.week >= 6) {
          const s = Camp.standings(C).slice(0, 4).map(x => x.i);
          C.seeds = s;
          if (!s.includes(0)) { C.phase = 'out'; return; }
          C.phase = 'semi'; C.playoffs = { semi: [[s[0], s[3]], [s[1], s[2]]], semiRes: [], final: null };
        }
      } else if (C.phase === 'semi') {
        if (myScore <= oppScore) { C.phase = 'out'; C.playoffs.semiRes.push([0, ng.opp, myScore, oppScore]); return; }
        const other = C.playoffs.semi.find(g => !g.includes(0));
        const [x, y] = Camp.sim(C, other[0], other[1]);
        const ow = x > y ? other[0] : y > x ? other[1] : other[Math.random() < 0.5 ? 0 : 1];
        C.playoffs.semiRes = [[0, ng.opp, myScore, oppScore], [other[0], other[1], x, y]];
        C.playoffs.final = [0, ow]; C.phase = 'final';
      } else if (C.phase === 'final') {
        C.playoffs.finalRes = [myScore, oppScore];
        C.phase = myScore > oppScore ? 'champ' : 'out';
      }
    },
  };
  screens.campaign = () => {
    const C = S().campaign;
    if (!C) {
      let diff = S().settings.difficulty, qLen = S().settings.qLen;
      const r = () => {
        root().innerHTML = `<div class="wrap">${topbar('Road to the White House')}
          <div class="paper"><h3>Your campaign starts in Iowa.</h3>
          <p>Play six primary games against the toughest teams in presidential history. Finish in the top four and you’re off to the <b>Convention Semifinal</b>, then the <b>Electoral Bowl</b>. Win it all and take the oath.</p>
          <p class="mut" style="font-weight:800">Your opponents draft from whoever you didn’t pick, so your roster shapes theirs.</p>
          <label class="f">Difficulty</label><div class="row">${Object.keys(DIFF_LABEL).map(d => `<button class="chip ${diff === d ? 'on' : ''}" data-d="${d}">${DIFF_LABEL[d]}</button>`).join('')}</div>
          <label class="f">Game length</label><div class="row">${QLENS.map(q => `<button class="chip ${qLen === q.v ? 'on' : ''}" data-q="${q.v}">${q.n}</button>`).join('')}</div>
          <div class="row" style="margin-top:14px"><button class="btn big red" id="cgo">Start Campaign</button></div></div></div>`;
        bindBack();
        click('[data-d]', (e, el) => { diff = el.dataset.d; r(); }); click('[data-q]', (e, el) => { qLen = +el.dataset.q; r(); });
        $('#cgo').onclick = () => { S().campaign = Camp.create(diff, qLen); Store.save(); show('campaign'); };
      };
      return r();
    }
    const st = Camp.standings(C);
    const ng = Camp.nextGame(C);
    const tname = i => esc(C.teams[i].town + ' ' + C.teams[i].name);
    const sched = C.weeks.map((wk, i) => { const o = wk.games[0][1], res = wk.results[0]; return `<tr class="${i === C.week && C.phase === 'regular' ? 'you' : ''}"><td>${esc(CAMPAIGN_STOPS[i].name)}</td><td><span class="tlogo">${logoCv(C.teams[o])}${tname(o)}</span></td><td class="n">${res ? `<b style="color:${res[0] > res[1] ? '#1a8a32' : res[0] < res[1] ? '#c0392b' : '#555'}">${res[0] > res[1] ? 'W' : res[0] < res[1] ? 'L' : 'T'} ${res[0]}-${res[1]}</b>` : i === C.week ? 'Next' : ''}</td></tr>`; }).join('');
    let playoffHtml = '';
    if (C.playoffs) {
      const p = C.playoffs;
      playoffHtml = `<div class="paper plain" style="margin-top:12px"><h3>Playoffs</h3><table><tbody>
        ${p.semi.map((g, i) => { const r = (p.semiRes || []).find(x => (x[0] === g[0] && x[1] === g[1]) || (x[0] === g[1] && x[1] === g[0]) || (x[0] === 0 && g.includes(0) && g.includes(x[1]))); return `<tr><td>Convention Semi</td><td>${tname(g[0])} vs ${tname(g[1])}</td><td class="n">${r ? r[2] + '-' + r[3] : ''}</td></tr>`; }).join('')}
        ${p.final ? `<tr><td>Electoral Bowl</td><td>${tname(p.final[0])} vs ${tname(p.final[1])}</td><td class="n">${p.finalRes ? p.finalRes[0] + '-' + p.finalRes[1] : ''}</td></tr>` : ''}</tbody></table></div>`;
    }
    let banner = '';
    if (C.phase === 'champ') banner = `<div class="paper" style="background:#ffd400;text-align:center"><h2 style="color:var(--ink);text-shadow:none">HAIL TO THE CHIEF!</h2><p style="font-weight:900">The ${esc(C.teams[0].name)} won the Electoral Bowl. Four more years!</p><button class="btn big red" id="cnew">Run for Re-election</button></div>`;
    if (C.phase === 'out') banner = `<div class="paper" style="text-align:center"><h3>Campaign over</h3><p style="font-weight:800">${C.week >= 6 && !C.playoffs ? 'You didn’t make the top four. The voters have spoken… for now.' : 'So close! You were knocked out in the playoffs.'}</p><button class="btn big red" id="cnew">Start a New Campaign</button></div>`;
    root().innerHTML = `<div class="wrap">${topbar('Road to the White House')}
      ${banner}
      ${ng ? `<div class="paper" style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;margin-bottom:12px"><div style="flex:1;min-width:220px"><div class="mut disp" style="font-size:13px">Next stop</div><h3 style="font-size:24px">${esc(ng.stop.name)}</h3><div style="font-weight:900">vs ${tname(ng.opp)} · ${esc(FIELDS.find(f => f.id === ng.stop.field).name)}</div></div>${logoCv(C.teams[ng.opp], 'q-logo')}<button class="btn big red" id="cplay">Play Game</button></div>` : ''}
      <div class="tb"><div class="paper plain"><h3>Standings</h3><table><thead><tr><th>#</th><th>Team</th><th class="n">W</th><th class="n">L</th><th class="n">PF</th><th class="n">PA</th></tr></thead><tbody>
        ${st.map((x, i) => `<tr class="${x.t.you ? 'you' : ''}"><td>${i + 1}</td><td><span class="tlogo">${logoCv(x.t)}${esc(x.t.name)}</span></td><td class="n">${x.t.w}</td><td class="n">${x.t.l}</td><td class="n">${x.t.pf}</td><td class="n">${x.t.pa}</td></tr>`).join('')}
      </tbody></table><p class="mut" style="font-size:13px;font-weight:800">Top 4 make the playoffs.</p></div>
      <div class="paper plain"><h3>Primary schedule</h3><table><tbody>${sched}</tbody></table></div></div>
      ${playoffHtml}
      <div class="row" style="margin-top:14px"><button class="btn sm dark" id="cquit">Abandon Campaign</button><span style="color:#fff;font-weight:900;text-shadow:1px 1px 0 #000">Season ${C.season} · ${DIFF_LABEL[C.diff]}</span></div></div>`;
    bindBack();
    $$('.q-logo').forEach(c => c.style.cssText = 'width:72px;height:72px');
    if ($('#cplay')) $('#cplay').onclick = () => {
      Sound.play('select');
      const me = { ...C.teams[0], ...myTeam() };
      const opp = C.teams[ng.opp];
      Play.start({ teams: [me, { ...opp, lineup: opp.lineup || autoLineup(opp.roster) }], field: ng.stop.field, qLen: C.qLen, difficulty: C.diff, mode: 'campaign', stopName: ng.stop.name, allowTie: false });
    };
    if ($('#cnew')) $('#cnew').onclick = () => { S().campaign = Camp.create(C.diff, C.qLen); Store.save(); show('campaign'); };
    let quitArm = false;
    $('#cquit').onclick = () => { if (!quitArm) { quitArm = true; $('#cquit').textContent = 'Tap again to confirm'; return; } S().campaign = null; Store.save(); show('menu'); };
  };

  // ---------------- RESULTS (after any game)
  screens.results = (a) => {
    const { teams, score, mvp, stats, mode, mine, onlineNote } = a;
    const w = score[0] > score[1] ? 0 : score[1] > score[0] ? 1 : -1;
    const youWon = mine >= 0 && w === mine, tie = w === -1;
    const P = mvp ? PRES_BY_ID[mvp.id] : null;
    const head = mine < 0 ? (tie ? 'TIE GAME' : `${esc(teams[w].name.toUpperCase())} WIN!`) : tie ? 'TIE GAME' : youWon ? 'VICTORY!' : 'DEFEAT';
    const C = S().campaign;
    root().innerHTML = `<div class="wrap">
      <div style="text-align:center;margin:8px 0 14px"><h2 style="font-size:clamp(36px,8vw,64px)">${head}</h2></div>
      <div class="paper plain" style="display:grid;grid-template-columns:1fr auto 1fr;gap:10px;align-items:center;text-align:center">
        <div>${logoCv(teams[0], 'r-logo')}<h3>${esc(teams[0].name)}</h3></div><div class="disp" style="font-size:clamp(34px,7vw,56px)">${score[0]} – ${score[1]}</div><div>${logoCv(teams[1], 'r-logo')}<h3>${esc(teams[1].name)}</h3></div></div>
      ${P ? `<div class="paper plain" style="margin-top:12px;display:grid;grid-template-columns:96px 1fr;gap:12px;align-items:center"><canvas data-head="${P.id}" data-bg="#ffd400" style="width:96px;height:96px;border:3px solid var(--ink);border-radius:14px"></canvas><div><div class="disp" style="font-size:13px;color:var(--red)">Game MVP</div><h3 style="font-size:22px">${esc(P.name)}</h3><div style="font-weight:900">${esc(mvpLine(mvp))}</div><div style="font-style:italic;font-weight:800;margin-top:4px">“${esc(pick(P.quotes))}”</div></div></div>` : ''}
      <div class="paper plain" style="margin-top:12px"><table><thead><tr><th></th><th class="n">${esc(teams[0].name.slice(0, 12))}</th><th class="n">${esc(teams[1].name.slice(0, 12))}</th></tr></thead><tbody>
        ${[['Rushing yards', 'rush'], ['Passing yards', 'pass'], ['First downs', 'first'], ['Sacks', 'sacks'], ['Turnovers', 'to']].map(([n, k]) => `<tr><td>${n}</td><td class="n">${stats[0][k]}</td><td class="n">${stats[1][k]}</td></tr>`).join('')}
        <tr><td>Power plays used</td><td class="n">${a.powers[0]}</td><td class="n">${a.powers[1]}</td></tr>
      </tbody></table></div>
      ${onlineNote ? `<p style="color:#fff;font-weight:900;text-align:center;text-shadow:1px 1px 0 #000">${esc(onlineNote)}</p>` : ''}
      <div class="row" style="margin-top:14px;justify-content:center">
        ${mode === 'campaign' ? '<button class="btn big red" id="rcamp">Back to Campaign</button>' : mode === 'online' ? '<button class="btn big red" id="ronl">Online Lobby</button>' : '<button class="btn big red" id="rre">Rematch</button>'}
        <button class="btn big" id="rmenu">Main Menu</button></div></div>`;
    $$('.r-logo').forEach(c => c.style.cssText = 'width:64px;height:64px');
    if ($('#rcamp')) $('#rcamp').onclick = () => show('campaign');
    if ($('#ronl')) $('#ronl').onclick = () => show('online');
    if ($('#rre')) $('#rre').onclick = () => Play.rematch();
    $('#rmenu').onclick = () => show('menu');
    if (youWon) { Sound.play('good'); Sound.startMusic('victory'); } else Sound.startMusic('stroll');
    if (C && mode === 'campaign' && C.phase === 'champ') toast('CHAMPIONS! Check your campaign.', 3000);
  };
  function mvpLine(m) {
    const bits = [];
    if (m.pass) bits.push(m.pass + ' pass yds'); if (m.rush) bits.push(m.rush + ' rush yds'); if (m.rec) bits.push(m.rec + ' rec yds');
    if (m.td) bits.push(m.td + ' TD'); if (m.tkl) bits.push(m.tkl + ' tackles'); if (m.sack) bits.push(m.sack + ' sacks'); if (m.int) bits.push(m.int + ' INT');
    return bits.join(' · ') || 'Did a little bit of everything';
  }

  // ---------------- ONLINE
  screens.online = () => {
    const hashCode = location.hash.startsWith('#vs-') ? location.hash.slice(4).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4) : '';
    let mode = hashCode ? 'joining' : 'lobby', code = hashCode, seekWaited = false, seekT = null;
    cleanup.push(() => clearTimeout(seekT));
    const render = () => {
      const n = Net.st;
      const off = n.status !== 'online' || !n.room;
      const peers = (n.peers || []).filter(p => !p.sameTab);
      root().innerHTML = `<div class="wrap">${topbar('Online Play')}
        ${off ? `<div class="paper"><h3>${n.status === 'connecting' ? 'Connecting…' : 'Online play isn’t available here'}</h3><p style="font-weight:800">${n.status === 'connecting' ? 'Hang tight.' : 'Online play and shared leaderboards work when this game is opened in Claude and shared with your friends. Everything else works right here: Quick Game, Campaign, and Couch Co-op.'}</p>
          ${friendList()}</div>` : `
        <div class="tb"><div class="paper plain">
          ${mode === 'lobby' ? `<h3>Find a game</h3><p style="font-weight:800" class="mut">Live head-to-head. The host runs the game; both players call plays and control their own team.</p>
            <div class="grid"><button class="btn big red" id="seek">Random Opponent</button><button class="btn big blue" id="mk">Challenge a Friend</button></div>
            <label class="f">Got a code?</label><div class="row" style="flex-wrap:nowrap"><input type="text" id="code" maxlength="4" placeholder="ABCD" style="text-transform:uppercase;letter-spacing:4px;font-family:Bungee"><button class="btn yel" id="join">Join</button></div>` : ''}
          ${mode === 'seeking' ? `<h3>Looking for an opponent…</h3><p class="blink" style="font-weight:900">Searching the lobby</p><p class="mut" style="font-weight:800">You’ll be matched with the next coach who taps Random Opponent.</p><button class="btn" id="cancel">Cancel</button>` : ''}
          ${mode === 'hosting' ? `<h3>Your challenge code</h3><div class="code">${esc(code)}</div><p style="font-weight:800">Tell your friend to open Oval Office Football, tap <b>Online</b>, and enter this code. You can also use <b>Share → Copy link</b> right now; the link carries the code.</p><p class="blink" style="font-weight:900">Waiting for your friend…</p><button class="btn" id="cancel">Cancel</button>` : ''}
          ${mode === 'joining' ? `<h3>Joining ${esc(code)}…</h3><p class="blink" style="font-weight:900">Connecting to your friend</p><button class="btn" id="cancel">Cancel</button>` : ''}
        </div>
        <div class="paper plain"><h3>In the lobby (${peers.length})</h3>
          ${peers.length ? `<table><tbody>${peers.slice(0, 30).map(p => { const pr = p.presence || {}; const tm = pr.team || {}; return `<tr><td><span class="tlogo"><canvas data-logo="${esc(LOGOS.includes(tm.l) ? tm.l : 'star')}" data-col='${esc(JSON.stringify({ a: /^#[0-9a-f]{6}$/i.test(tm.a) ? tm.a : '#555', b: /^#[0-9a-f]{6}$/i.test(tm.b) ? tm.b : '#aaa', c: '#fff' }))}'></canvas>${esc(Net.safe(pr.nick, 20) || 'Coach')}</span><div class="mut" style="font-size:12px">${esc(Net.safe(tm.n, 22))}</div></td><td class="n">${pr.st === 'seek' ? '<span class="pill">Looking</span>' : pr.st === 'play' ? 'In a game' : pr.st === 'host' ? 'Hosting' : 'Hanging out'}</td></tr>`; }).join('')}</tbody></table>` : '<p class="mut" style="font-weight:800">Nobody else is here right now. Send your friends the game, or create a code and share it.</p>'}
          ${friendList()}</div></div>`}</div>`;
      bindBack(); paint(root());
      if ($('#seek')) $('#seek').onclick = () => { mode = 'seeking'; seekWaited = false; render(); Net.seek(lobbyProfile(), m => startMatch(m.room, m.role)); clearTimeout(seekT); seekT = setTimeout(() => { seekWaited = true; const b = $('#cpuInstead'); if (b) b.hidden = false; }, 9000); };
      if ($('#cpuInstead')) $('#cpuInstead').onclick = () => { Net.cancelSeek(); mode = 'lobby'; const ft = (Net.st.teams || []).filter(t => t.id !== Net.st.uid && Array.isArray(t.roster) && t.roster.length === 7); const opp = ft.length ? Net.teamFromDoc(pick(ft)) : buildCpuTeam(pick(CAMPAIGN_TEAMS), S().team.roster); Play.start({ teams: [myTeam(), opp], field: pick(FIELDS.filter(f => f.unlock <= (S().record.cw | 0))).id, qLen: S().settings.qLen, difficulty: S().settings.difficulty, mode: 'quick' }); };
      if ($('#mk')) $('#mk').onclick = async () => { code = Net.newCode(); mode = 'hosting'; try { location.hash = 'vs-' + code; } catch (e) { } Net.setLobby({ st: 'host', ...lobbyProfile() }); render(); startMatch('c-' + code.toLowerCase(), 'host'); };
      if ($('#join')) $('#join').onclick = () => { const v = $('#code').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (v.length !== 4) return toast('Codes are 4 letters'); code = v; mode = 'joining'; render(); startMatch('c-' + code.toLowerCase(), 'guest'); };
      if ($('#cancel')) $('#cancel').onclick = () => { Net.cancelSeek(); if (pending) { pending.leave(); pending = null; } try { history.replaceState(null, '', location.pathname); } catch (e) { } mode = 'lobby'; render(); };
      click('[data-fteam]', (e, el) => { const d = (Net.st.teams || []).find(t => t.id === el.dataset.fteam); if (!d) return; Play.start({ teams: [myTeam(), Net.teamFromDoc(d)], field: S().settings.field, qLen: S().settings.qLen, difficulty: S().settings.difficulty, mode: 'quick' }); });
    };
    const friendList = () => {
      const ts = (Net.st.teams || []).filter(t => t.id !== Net.st.uid && Array.isArray(t.roster) && t.roster.length === 7).slice(0, 12);
      if (!ts.length) return '';
      return `<h3 style="margin-top:14px">Play a friend’s team</h3><p class="mut" style="font-weight:800;margin:.2em 0 .5em">Not online right now? Take on their saved team, coached by the computer.</p><div class="grid">${ts.map(t => `<button class="btn sm" data-fteam="${esc(t.id)}">${esc((t.town || '') + ' ' + (t.name || 'Team'))} · ${esc(t.nick || 'Coach')}</button>`).join('')}</div>`;
    };
    const lobbyProfile = () => ({ nick: Net.safe(S().nick, 20), team: { n: Net.safe(S().team.name, 22), l: S().team.logo, a: S().team.colors.a, b: S().team.colors.b } });
    let pending = null;
    const startMatch = async (room, role) => {
      try {
        const sess = await Net.joinMatch(room, role, myTeam(), S().nick);
        pending = sess;
        Play.online(sess, () => { pending = null; });
      } catch (e) { toast('Could not connect: ' + (e && e.code || 'offline')); mode = 'lobby'; render(); }
    };
    render();
    cleanup.push(Net.onChange(() => { if (['lobby', 'seeking'].includes(mode) && !$('#code:focus')) render(); }));
    if (mode === 'joining') { const go = () => { if (Net.st.room) startMatch('c-' + code.toLowerCase(), 'guest'); else setTimeout(go, 600); }; go(); }
    cleanup.push(() => { if (mode === 'seeking') Net.cancelSeek(); });
    Net.setLobby({ st: 'idle', ...lobbyProfile() });
  };

  // ---------------- LEADERBOARDS
  screens.leaders = (args) => {
    let tab = args.tab || 'wins';
    const tabs = { wins: 'Most Wins', pf: 'Points', titles: 'Titles', online: 'Online', best: 'Win Streak' };
    const render = () => {
      const r = S().record;
      let rows = (Net.st.leaders || []).slice();
      const key = tab === 'online' ? 'onlineW' : tab;
      rows.sort((a, b) => (b[key] | 0) - (a[key] | 0) || (b.wins | 0) - (a.wins | 0));
      rows = rows.filter(x => (x.wins | 0) + (x.losses | 0) + (x.ties | 0) > 0 || x.id === Net.st.uid);
      const col = x => ({ a: /^#[0-9a-f]{6}$/i.test(x.a) ? x.a : '#555', b: /^#[0-9a-f]{6}$/i.test(x.b) ? x.b : '#aaa', c: /^#[0-9a-f]{6}$/i.test(x.c) ? x.c : '#fff' });
      root().innerHTML = `<div class="wrap">${topbar('Leaderboards')}
        <div class="paper plain" style="margin-bottom:12px"><h3>Your record</h3><div class="stat-tiles" style="margin-top:8px">
          <div class="tile"><b>${r.w}-${r.l}${r.t ? '-' + r.t : ''}</b><span>Record</span></div><div class="tile"><b>${r.pf}</b><span>Points scored</span></div>
          <div class="tile"><b>${r.titles}</b><span>Electoral Bowls</span></div><div class="tile"><b>${r.onlineW}-${r.onlineL}</b><span>Online</span></div><div class="tile"><b>${r.bestStreak}</b><span>Best streak</span></div></div></div>
        <div class="row" style="margin-bottom:10px">${Object.entries(tabs).map(([k, v]) => `<button class="chip ${tab === k ? 'on' : ''}" data-tab="${k}">${v}</button>`).join('')}</div>
        <div class="paper plain">${Net.st.db ? (rows.length ? `<table class="stack"><thead><tr><th>#</th><th>Coach</th><th class="n">W-L</th><th class="n">${tab === 'pf' ? 'PTS' : tab === 'titles' ? 'TITLES' : tab === 'online' ? 'ONLINE' : tab === 'best' ? 'STREAK' : 'PTS'}</th></tr></thead><tbody>
          ${rows.slice(0, 50).map((x, i) => `<tr class="${x.id === Net.st.uid ? 'you' : ''}"><td>${i + 1}</td><td><span class="tlogo"><canvas data-logo="${esc(LOGOS.includes(x.logo) ? x.logo : 'star')}" data-col='${esc(JSON.stringify(col(x)))}'></canvas><span>${esc(Net.safe(x.nick, 20) || 'Coach')}<div class="mut" style="font-size:12px">${esc(Net.safe(x.town, 22))} ${esc(Net.safe(x.team, 22))}</div></span></span></td><td class="n">${x.wins | 0}-${x.losses | 0}</td><td class="n">${tab === 'online' ? (x.onlineW | 0) + '-' + (x.onlineL | 0) : tab === 'titles' ? x.titles | 0 : tab === 'best' ? x.best | 0 : x.pf | 0}</td></tr>`).join('')}
          </tbody></table>` : '<p style="font-weight:800">No games on the board yet. Win one and you’re in first place!</p>') + (Net.st.leadersStale ? '<p class="mut">The leaderboard can’t be reached right now, it may be out of date.</p>' : '') : '<p style="font-weight:800">Shared leaderboards appear when this game is opened in Claude. Your own record above is always saved on this device.</p>'}</div></div>`;
      bindBack(); paint(root());
      click('[data-tab]', (e, el) => { tab = el.dataset.tab; render(); });
    };
    render();
    cleanup.push(Net.onChange(render));
  };

  // ---------------- SETTINGS
  screens.settings = () => {
    const st = S().settings;
    const tog = (k, label, sub = '') => `<div class="toggle"><span>${label}${sub ? `<div class="mut" style="font-size:13px">${sub}</div>` : ''}</span><button class="sw ${st[k] ? 'on' : ''}" data-k="${k}" role="switch" aria-checked="${!!st[k]}" aria-label="${label}"></button></div>`;
    root().innerHTML = `<div class="wrap" style="max-width:720px">${topbar('Settings')}
      <div class="paper plain">
        ${tog('music', 'Music', 'Chiptune marches, funk and fanfares. Tracks change every loop.')}
        <div class="toggle"><span>Music volume</span><input type="range" min="0" max="1" step="0.05" value="${st.musicVol}" id="mv" style="max-width:220px"></div>
        ${tog('sfx', 'Sound effects', 'Crowd, hits, whistles, power-play jingles.')}
        <div class="toggle"><span>Effects volume</span><input type="range" min="0" max="1" step="0.05" value="${st.sfxVol}" id="sv" style="max-width:220px"></div>
        ${tog('voice', 'Announcer voice', 'Sunny Ballot and Chuck Filibuster call the action out loud (if your device supports speech).')}
        ${tog('autoSwitch', 'Auto-switch defender', 'Jump to the closest defender when the ball changes hands.')}
        <div class="toggle"><span>On-screen controls</span><select id="tc" style="max-width:180px"><option value="auto">Automatic</option><option value="on">Always show</option><option value="off">Hide</option></select></div>
        <div class="toggle"><span>Default difficulty</span><select id="df" style="max-width:180px">${Object.keys(DIFF_LABEL).map(d => `<option value="${d}" ${st.difficulty === d ? 'selected' : ''}>${DIFF_LABEL[d]}</option>`).join('')}</select></div>
        <label class="f">Coach nickname</label><input type="text" id="nick" maxlength="20" value="${esc(S().nick)}">
        <div class="row" style="margin-top:16px"><button class="btn sm" id="test">Test sound</button><button class="btn sm dark" id="reset">Reset all progress</button></div>
      </div></div>`;
    bindBack();
    $('#tc').value = st.touch;
    click('.sw', (e, el) => { const k = el.dataset.k; st[k] = !st[k]; el.classList.toggle('on', st[k]); el.setAttribute('aria-checked', st[k]); Store.save(); if (['music', 'sfx', 'voice'].includes(k)) Sound.set(k, st[k]); if (k === 'music' && st.music) Sound.startMusic(); if (k === 'voice' && st.voice) Sound.speak('Sunny Ballot here, ready to call the game!', 'sunny'); });
    $('#mv').oninput = e => { st.musicVol = +e.target.value; Sound.set('musicVol', st.musicVol); Store.save(); };
    $('#sv').oninput = e => { st.sfxVol = +e.target.value; Sound.set('sfxVol', st.sfxVol); Store.save(); };
    $('#tc').onchange = e => { st.touch = e.target.value; Store.save(); Play.applyTouchPref(); };
    $('#df').onchange = e => { st.difficulty = e.target.value; Store.save(); };
    $('#nick').onchange = e => { const v = e.target.value.replace(/[<>]/g, '').trim().slice(0, 20); if (v) { S().nick = v; Store.save(); Net.pushRecord(S()); } };
    $('#test').onclick = () => { Sound.init(); Sound.play('td'); };
    let arm = false;
    $('#reset').onclick = () => { if (!arm) { arm = true; $('#reset').textContent = 'Tap again to erase everything'; return; } try { localStorage.removeItem('oof.v1'); } catch (e) { } Store.load(); Store.save(); toast('Fresh start!'); show('team'); };
  };

  // ---------------- HOW TO PLAY
  screens.howto = () => {
    root().innerHTML = `<div class="wrap howto">${topbar('How to Play')}
      <div class="tb"><div class="paper plain">
        <h3>The basics</h3>
        <p>Seven presidents a side, and every one of them plays <b>offense and defense</b>. The field is 60 yards, backyard-sized. Get 10 yards in four downs for a first down. Touchdowns are 6, then kick for 1 or go for 2 from the 3. Field goals are 3.</p>
        <p>Before each play you open the <b>playbook</b>: pick a run or pass (tap <span class="pill">Flip</span> to run it the other way). On 4th down you can punt or try a field goal.</p>
        <h3 style="margin-top:12px">On offense</h3>
        <p><span class="kbd">Enter</span> or <span class="kbd">Space</span> / <b>HIKE</b> to snap. On passes, tap a receiver’s yellow number (or press <span class="kbd">1</span>-<span class="kbd">4</span>) to throw. With the ball, move with arrows/WASD or the thumb stick, <span class="kbd">Space</span>/<b>JUKE</b> to dodge, <span class="kbd">X</span>/<b>DIVE</b> for extra yards.</p>
        <h3 style="margin-top:12px">On defense</h3>
        <p>You control the president with the yellow ring. <span class="kbd">X</span>/<b>SWITCH</b> grabs the defender closest to the ball. <span class="kbd">Space</span>/<b>DIVE</b> launches a diving tackle.</p>
        <h3 style="margin-top:12px">Kicking</h3>
        <p>Tap once to set power, then again to aim. Hit the green zone!</p>
        <h3 style="margin-top:12px">Couch Co-op</h3>
        <p>P1: <span class="kbd">WASD</span> move, <span class="kbd">F</span> action, <span class="kbd">G</span> switch/dive, <span class="kbd">1</span>-<span class="kbd">4</span> throw.<br>P2: <span class="kbd">Arrows</span>, <span class="kbd">K</span> action, <span class="kbd">L</span> switch/dive, <span class="kbd">7</span>-<span class="kbd">0</span> throw.</p>
        <h3 style="margin-top:12px">Tips</h3>${FUN_TIPS.map(t => `<p>• ${esc(t)}</p>`).join('')}
      </div>
      <div class="paper plain"><h3>Power plays</h3><p>Big plays (long runs, sacks, picks, three straight first downs, goal-line stands…) <b>earn</b> your team a power play from one of your presidents. It shows up as a gold card in your playbook. Use it once, at the perfect moment.</p>
        <div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(220px,1fr))">${PRESIDENTS.map(P => { const pw = POWERS[P.power]; return `<div class="powc" style="width:auto;cursor:default"><canvas data-icon="${P.id}"></canvas><div><b>${esc(pw.name)}</b><span>${esc(P.short)} · ${pw.side === 'O' ? 'Offense' : 'Defense'}</span><span class="mut">${esc(pw.desc)}</span></div></div>`; }).join('')}</div></div></div></div>`;
    bindBack();
  };

  return { show, Camp, mvpLine };
})();
