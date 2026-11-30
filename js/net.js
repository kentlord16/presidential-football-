// ============================================================
//  OVAL OFFICE FOOTBALL — online: leaderboards (db), lobby + matchmaking + live sync (room)
//  Everything degrades gracefully: when the page is opened outside Claude (e.g. GitHub Pages)
//  the capabilities resolve to null and the game runs fully offline.
// ============================================================
'use strict';

const Net = (() => {
  const st = { db: null, user: null, room: null, uid: null, ready: false, status: 'offline', leaders: [], teams: [], peers: [], listeners: new Set() };
  const emit = () => st.listeners.forEach(f => { try { f(st); } catch (e) { console.warn(e); } });
  const onChange = f => { st.listeners.add(f); return () => st.listeners.delete(f); };
  const hasClaude = () => typeof claude !== 'undefined' && claude && typeof claude.use === 'function';
  const BAD_CH = new RegExp('[' + [[0, 31], [127, 159], [8203, 8207], [8232, 8238], [8288, 8303], [65279, 65279]].map(([a, b]) => String.fromCharCode(92) + 'u' + a.toString(16).padStart(4, '0') + '-' + String.fromCharCode(92) + 'u' + b.toString(16).padStart(4, '0')).join('') + ']', 'g');
  const safe = (s, n = 24) => String(s ?? '').replace(BAD_CH, '').slice(0, n);

  async function init() {
    if (!hasClaude()) { st.status = 'offline'; emit(); return; }
    st.status = 'connecting'; emit();
    try {
      const [db, user, room] = await Promise.all([claude.use('db').catch(() => null), claude.use('user').catch(() => null), claude.use('room').catch(() => null)]);
      st.db = db; st.user = user; st.room = room;
      if (user) { try { st.uid = await user.id(); } catch (e) { st.uid = null; } }
      st.ready = true; st.status = (db || room) ? 'online' : 'offline';
      emit();
      if (db) subscribeLeaders();
      if (room) watchLobby();
    } catch (e) { st.status = 'offline'; emit(); }
  }

  // ------------------------------------------------ leaderboard
  let unsubL = null, unsubT = null;
  function subscribeLeaders() {
    if (!st.db || unsubL) return;
    const timer = setTimeout(() => { st.leadersStale = true; emit(); }, 10000);
    try {
      unsubL = st.db.collection('leaders').orderBy('wins', 'desc').limit(100).onSnapshot(snap => {
        clearTimeout(timer); st.leadersStale = false;
        st.leaders = snap.docs.filter(d => d.exists).map(d => ({ id: d.id, ...d.data() }));
        emit();
      }, err => { clearTimeout(timer); st.leadersErr = err.code; emit(); });
      unsubT = st.db.collection('teams').limit(200).onSnapshot(snap => {
        st.teams = snap.docs.filter(d => d.exists).map(d => ({ id: d.id, ...d.data() }));
        emit();
      }, () => { });
    } catch (e) { console.warn(e); }
  }
  let writing = Promise.resolve();
  function pushRecord(store) {
    if (!st.db || !st.uid) return;
    const r = store.record, t = store.team;
    const doc = {
      nick: safe(store.nick, 20), team: safe(t.name, 22), town: safe(t.town, 22), logo: safe(t.logo, 12),
      a: safe(t.colors.a, 7), b: safe(t.colors.b, 7), c: safe(t.colors.c, 7),
      wins: r.w | 0, losses: r.l | 0, ties: r.t | 0, pf: r.pf | 0, pa: r.pa | 0, titles: r.titles | 0,
      onlineW: r.onlineW | 0, onlineL: r.onlineL | 0, best: r.bestStreak | 0, updated: Date.now(),
    };
    const team = { nick: doc.nick, name: doc.team, town: doc.town, logo: doc.logo, a: doc.a, b: doc.b, c: doc.c, roster: (t.roster || []).slice(0, 7), lineup: t.lineup || null, updated: Date.now() };
    writing = writing.then(async () => {
      try { await st.db.doc('leaders/' + st.uid).set(doc); } catch (e) { st.writeErr = e.code; }
      try { if (team.roster.length === 7) await st.db.doc('teams/' + st.uid).set(team); } catch (e) { }
      emit();
    });
    return writing;
  }
  async function saveCloud(store) {
    if (!st.db || !st.uid) return;
    try { await st.db.doc('data/users/' + st.uid + '/save').set({ json: JSON.stringify(store), at: Date.now() }); } catch (e) { }
  }
  async function loadCloud() {
    if (!st.db || !st.uid) return null;
    try { const s = await st.db.doc('data/users/' + st.uid + '/save').get(); if (s.exists) return JSON.parse(s.data().json); } catch (e) { }
    return null;
  }

  // ------------------------------------------------ lobby
  let lobbyUnsub = null, myLobby = {};
  function watchLobby() {
    if (!st.room || lobbyUnsub) return;
    lobbyUnsub = st.room.onPeers(ch => {
      st.peers = ch.peers.filter(p => p.presence && p.presence.app === 'oof');
      emit();
      if (seeking) tryPair();
    }, () => { st.room = null; emit(); });
  }
  function setLobby(patch) {
    myLobby = { ...myLobby, ...patch };
    if (st.room) st.room.presence({ app: 'oof', ...myLobby }).catch(() => { });
  }
  function myPeer() { return st.room ? st.room.peers().find(p => p.sameTab) : null; }

  // ------------------------------------------------ matchmaking
  let seeking = false, onMatched = null, pairTimer = null;
  function seek(profile, cb) {
    seeking = true; onMatched = cb;
    setLobby({ st: 'seek', since: Date.now(), ...profile });
    tryPair();
  }
  function cancelSeek() { seeking = false; onMatched = null; setLobby({ st: 'idle', mate: null, room: null }); }
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
  function tryPair() {
    if (!seeking || !st.room) return;
    const me = myPeer(); if (!me) return;
    const all = st.room.peers().filter(p => p.presence && p.presence.app === 'oof');
    // someone already matched with me? follow them into the room
    const mate = all.find(p => !p.sameTab && p.presence.st === 'matched' && p.presence.mate === me.peer && typeof p.presence.room === 'string');
    let a, b, name;
    if (mate) { a = [me.peer, mate.peer].sort()[0]; name = p_room(mate.presence.room); if (!name) return; }
    else {
      const seekers = all.filter(p => p.presence.st === 'seek' && (p.sameTab || !p.isMe)).map(p => p.peer).sort();
      const i = seekers.indexOf(me.peer); if (i < 0) return;
      const j = i % 2 === 0 ? i + 1 : i - 1;
      if (j >= seekers.length) return;
      a = seekers[Math.min(i, j)]; b = seekers[Math.max(i, j)];
      name = 'm-' + hash(a + '|' + b);
      setLobby({ st: 'matched', mate: me.peer === a ? b : a, room: name });
    }
    const role = me.peer === a ? 'host' : 'guest';
    seeking = false;
    const cb = onMatched; onMatched = null;
    setTimeout(() => setLobby({ st: 'play', mate: null, room: null }), 6000);
    if (cb) cb({ room: name, role });
  }
  function p_room(n) { return /^m-[a-z0-9]{1,20}$/.test(n) ? n : null; }
  function newCode() { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 4; i++) s += A[(Math.random() * A.length) | 0]; return s; }

  // ------------------------------------------------ match session (host-authoritative over presence)
  // host presence:  { role:'host', team, meta, s: snapshot, ev: [recent events] }
  // guest presence: { role:'guest', team, in: {mx,my,a,b,h,t,ti}, call: {n,...}, pat: {n,c} }
  async function joinMatch(roomName, role, myTeam, nick) {
    if (!st.room) throw new Error('offline');
    const R = await st.room.join(roomName);
    const sess = {
      R, role, name: roomName, other: null, otherTeam: null, otherNick: null, alive: true, lastSeen: Date.now(),
      handlers: { peers: null, left: null }, unsub: null,
      set(p) { return R.presence(p).catch(e => { if (e && e.code === 'invalid_argument') console.warn('presence too large'); }); },
      leave() { this.alive = false; try { this.unsub && this.unsub(); } catch (e) { } R.leave().catch(() => { }); setLobby({ st: 'idle' }); },
    };
    sess.set({ app: 'oof', role, team: compactTeam(myTeam), nick: safe(nick, 20) });
    sess.unsub = R.onPeers(ch => {
      const others = ch.peers.filter(p => !p.sameTab && p.presence && p.presence.app === 'oof' && p.presence.role && p.presence.role !== role);
      const o = others[0];
      if (o) {
        sess.other = o; sess.lastSeen = Date.now();
        if (!sess.otherTeam && o.presence.team) { sess.otherTeam = expandTeam(o.presence.team); sess.otherNick = safe(o.presence.nick, 20); }
        sess.handlers.peers && sess.handlers.peers(o.presence, o);
      }
      if (ch.left.some(p => sess.other && p.peer === sess.other.peer)) { sess.handlers.left && sess.handlers.left(); }
    }, () => { sess.handlers.left && sess.handlers.left(); });
    return sess;
  }
  function compactTeam(t) {
    return { n: safe(t.name, 22), w: safe(t.town, 22), l: safe(t.logo, 12), c: [safe(t.colors.a, 7), safe(t.colors.b, 7), safe(t.colors.c, 7)], r: t.roster.slice(0, 7), u: t.lineup ? [OFF_POS.map(k => t.lineup.off[k]), DEF_POS.map(k => t.lineup.def[k])] : null };
  }
  const HEX = /^#[0-9a-fA-F]{6}$/;
  function expandTeam(c) {
    const roster = (Array.isArray(c.r) ? c.r : []).filter(id => PRES_BY_ID[id]).slice(0, 7);
    while (roster.length < 7) { const p = PRESIDENTS.find(x => !roster.includes(x.id)); roster.push(p.id); }
    let lineup = null;
    if (Array.isArray(c.u) && c.u.length === 2) {
      const off = {}, def = {}; OFF_POS.forEach((k, i) => off[k] = c.u[0][i]); DEF_POS.forEach((k, i) => def[k] = c.u[1][i]);
      const ok = Object.values(off).every(id => roster.includes(id)) && Object.values(def).every(id => roster.includes(id)) && new Set(Object.values(off)).size === 7 && new Set(Object.values(def)).size === 7;
      if (ok) lineup = { off, def };
    }
    const col = Array.isArray(c.c) ? c.c : [];
    return {
      name: safe(c.n, 22) || 'Visitors', town: safe(c.w, 22), logo: LOGOS.includes(c.l) ? c.l : 'star',
      colors: { a: HEX.test(col[0]) ? col[0] : '#444444', b: HEX.test(col[1]) ? col[1] : '#999999', c: HEX.test(col[2]) ? col[2] : '#ffffff' },
      roster, lineup,
    };
  }
  function teamFromDoc(d) {
    return expandTeam({ n: d.name, w: d.town, l: d.logo, c: [d.a, d.b, d.c], r: d.roster, u: d.lineup ? [OFF_POS.map(k => d.lineup.off && d.lineup.off[k]), DEF_POS.map(k => d.lineup.def && d.lineup.def[k])] : null });
  }

  return { st, init, onChange, pushRecord, saveCloud, loadCloud, setLobby, seek, cancelSeek, newCode, joinMatch, compactTeam, expandTeam, teamFromDoc, safe, myPeer };
})();
