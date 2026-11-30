// ============================================================
//  OVAL OFFICE FOOTBALL — audio: synth SFX, chiptune music, crowd, announcer voice
// ============================================================
'use strict';

const Sound = (() => {
  let ctx = null, master, musicG, sfxG, crowdG, noiseBuf;
  const st = { music: true, sfx: true, voice: true, musicVol: 0.55, sfxVol: 0.8 };
  let seq = null, crowdNode = null, crowdLevel = 0.12;

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(master);
    musicG = ctx.createGain(); musicG.connect(comp);
    sfxG = ctx.createGain(); sfxG.connect(comp);
    crowdG = ctx.createGain(); crowdG.gain.value = 0; crowdG.connect(sfxG);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    apply();
  }
  function apply() {
    if (!ctx) return;
    musicG.gain.setTargetAtTime(st.music ? st.musicVol * 0.5 : 0, ctx.currentTime, 0.1);
    sfxG.gain.setTargetAtTime(st.sfx ? st.sfxVol : 0, ctx.currentTime, 0.05);
  }
  function set(k, v) { st[k] = v; apply(); if (k === 'voice' && !v && typeof window !== 'undefined' && window.speechSynthesis) hush(); }

  // ---------- primitives
  const now = () => ctx.currentTime;
  function tone(f, t0, dur, { type = 'square', vol = 0.2, f2 = null, att = 0.005, rel = 0.08, dest = sfxG, vib = 0, detune = 0 } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0); o.detune.value = detune;
    if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t0 + dur);
    if (vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.5; lg.gain.value = vib; l.connect(lg); lg.connect(o.frequency); l.start(t0); l.stop(t0 + dur + rel); }
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + att);
    g.gain.setValueAtTime(vol, t0 + Math.max(att, dur - rel)); g.gain.linearRampToValueAtTime(0.0001, t0 + dur + rel);
    o.connect(g); g.connect(dest); o.start(t0); o.stop(t0 + dur + rel + 0.02);
  }
  function noise(t0, dur, { type = 'bandpass', f = 1000, f2 = null, q = 1, vol = 0.3, att = 0.003, dest = sfxG } = {}) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t0); fl.Q.value = q;
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + att); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    s.connect(fl); fl.connect(g); g.connect(dest); s.start(t0, Math.random()); s.stop(t0 + dur + 0.05);
  }
  const N = n => 440 * Math.pow(2, (n - 69) / 12);

  // ---------- sound effects
  const SFX = {
    whistle() { const t = now(); tone(2900, t, 0.32, { type: 'sine', vol: 0.18, vib: 90 }); tone(2950, t + 0.36, 0.18, { type: 'sine', vol: 0.15, vib: 90 }); },
    hike() { const t = now(); noise(t, 0.09, { f: 900, q: 2, vol: 0.35 }); tone(170, t, 0.1, { type: 'square', vol: 0.1, f2: 120 }); crowd(0.22, 0.6); },
    kick() { const t = now(); tone(160, t, 0.12, { type: 'sine', vol: 0.6, f2: 50 }); noise(t, 0.08, { f: 400, vol: 0.4 }); crowd(0.35, 1.2); },
    throw() { const t = now(); noise(t, 0.22, { type: 'highpass', f: 1500, f2: 4000, vol: 0.12 }); },
    catch() { const t = now(); tone(520, t, 0.05, { type: 'square', vol: 0.12 }); noise(t, 0.05, { f: 1800, vol: 0.2 }); },
    handoff() { const t = now(); noise(t, 0.05, { f: 700, vol: 0.18 }); },
    tackle() { const t = now(); noise(t, 0.25, { type: 'lowpass', f: 600, f2: 120, vol: 0.7 }); tone(110, t, 0.16, { type: 'sine', vol: 0.5, f2: 45 }); crowd(0.4, 1.0); },
    hit() { const t = now(); noise(t, 0.12, { type: 'lowpass', f: 900, vol: 0.45 }); tone(160, t, 0.08, { type: 'triangle', vol: 0.3, f2: 80 }); crowdOoh(); },
    block() { const t = now(); noise(t, 0.06, { type: 'lowpass', f: 500, vol: 0.18 }); },
    pancake() { const t = now(); noise(t, 0.3, { type: 'lowpass', f: 400, vol: 0.5 }); tone(90, t, 0.2, { type: 'sine', vol: 0.4, f2: 40 }); crowdOoh(); },
    juke() { const t = now(); noise(t, 0.2, { type: 'bandpass', f: 600, f2: 3000, q: 3, vol: 0.25 }); },
    dive() { const t = now(); noise(t, 0.3, { type: 'bandpass', f: 2500, f2: 500, q: 2, vol: 0.2 }); },
    swat() { const t = now(); noise(t, 0.08, { f: 2500, vol: 0.35 }); tone(300, t, 0.06, { vol: 0.1 }); crowdOoh(); },
    drop() { const t = now(); tone(400, t, 0.15, { type: 'triangle', vol: 0.15, f2: 200 }); crowdOoh(); },
    pick() { const t = now(); [0, 4, 7, 12].forEach((n, i) => tone(N(72 + n), t + i * 0.06, 0.12, { vol: 0.12 })); crowd(0.8, 2.0); },
    fumble() { const t = now(); [0, 1, 2].forEach(i => tone(N(76 - i * 3), t + i * 0.08, 0.1, { type: 'square', vol: 0.12 })); crowd(0.7, 1.8); },
    chain() { const t = now(); [0, 0.07, 0.14].forEach(d => tone(2200 + Math.random() * 600, t + d, 0.05, { type: 'triangle', vol: 0.08 })); },
    cash() { const t = now(); tone(1318, t, 0.12, { type: 'square', vol: 0.12 }); tone(1760, t + 0.1, 0.4, { type: 'square', vol: 0.12 }); noise(t, 0.15, { f: 4000, vol: 0.15 }); },
    magic() { const t = now(); for (let i = 0; i < 10; i++) tone(N(76 + [0, 4, 7, 11, 12, 16, 19, 23, 24, 28][i]), t + i * 0.045, 0.12, { type: 'triangle', vol: 0.09 }); },
    teflon() { const t = now(); tone(1800, t, 0.18, { type: 'sine', vol: 0.15, f2: 2600 }); tone(2400, t + 0.05, 0.2, { type: 'sine', vol: 0.08, f2: 3200 }); },
    splash() { const t = now(); noise(t, 0.4, { type: 'lowpass', f: 2500, f2: 300, vol: 0.5 }); },
    good() { const t = now(); [[60, 64, 67], [65, 69, 72], [67, 71, 74], [72, 76, 79]].forEach((c, i) => c.forEach(n => tone(N(n), t + i * 0.14, i === 3 ? 0.5 : 0.12, { type: 'sawtooth', vol: 0.06 }))); crowd(0.9, 2.5); },
    miss() { const t = now(); [62, 61, 60, 59].forEach((n, i) => tone(N(n - 12), t + i * 0.32, i === 3 ? 0.9 : 0.28, { type: 'sawtooth', vol: 0.12, vib: i === 3 ? 6 : 0 })); },
    td() {
      const t = now(); crowd(1.0, 4);
      const mel = [[67, 0, 0.12], [72, 0.15, 0.12], [76, 0.3, 0.12], [79, 0.45, 0.35], [76, 0.85, 0.12], [79, 1.0, 0.7]];
      mel.forEach(([n, d, l]) => { tone(N(n), t + d, l, { type: 'sawtooth', vol: 0.08, vib: 3 }); tone(N(n - 12), t + d, l, { type: 'square', vol: 0.05 }); });
      [0, 0.45, 1.0].forEach(d => { tone(N(48), t + d, 0.3, { type: 'triangle', vol: 0.25 }); noise(t + d, 0.12, { f: 200, vol: 0.4, type: 'lowpass' }); });
    },
    earned() { const t = now(); [0, 7, 12, 16, 19, 24].forEach((n, i) => tone(N(72 + n), t + i * 0.07, 0.18, { type: 'square', vol: 0.09 })); tone(N(96), t + 0.45, 0.6, { type: 'triangle', vol: 0.08, vib: 8 }); },
    power() { const t = now(); tone(N(48), t, 0.6, { type: 'sawtooth', vol: 0.14, f2: N(72) }); [0, 4, 7, 12].forEach((n, i) => tone(N(72 + n), t + 0.3 + i * 0.07, 0.2, { type: 'square', vol: 0.1 })); },
    sax() { const t = now(); [62, 65, 67, 70, 67, 65, 62].forEach((n, i) => tone(N(n), t + i * 0.13, 0.14, { type: 'sawtooth', vol: 0.1, vib: 10 })); },
    horse() { const t = now(); for (let i = 0; i < 8; i++) noise(t + i * 0.12 + (i % 2) * 0.04, 0.04, { f: 1200 + (i % 2) * 400, q: 6, vol: 0.3 }); },
    truck() { const t = now(); const m = [72, 72, 76, 79, 77, 76, 74, 72]; m.forEach((n, i) => tone(N(n), t + i * 0.18, 0.15, { type: 'triangle', vol: 0.1 })); },
    radio() { const t = now(); noise(t, 0.6, { f: 1800, q: 8, vol: 0.15 }); tone(N(67), t + 0.3, 0.5, { type: 'sine', vol: 0.08, vib: 4 }); },
    boom() { const t = now(); tone(80, t, 0.5, { type: 'sine', vol: 0.6, f2: 30 }); noise(t, 0.6, { type: 'lowpass', f: 800, f2: 80, vol: 0.6 }); },
    click() { const t = now(); tone(900, t, 0.03, { type: 'square', vol: 0.06 }); },
    select() { const t = now(); tone(660, t, 0.05, { type: 'square', vol: 0.07 }); tone(990, t + 0.05, 0.08, { type: 'square', vol: 0.07 }); },
    back() { const t = now(); tone(500, t, 0.05, { type: 'square', vol: 0.06 }); tone(350, t + 0.05, 0.08, { type: 'square', vol: 0.06 }); },
    draft() { const t = now(); tone(N(67), t, 0.08, { type: 'square', vol: 0.08 }); tone(N(74), t + 0.08, 0.08, { type: 'square', vol: 0.08 }); tone(N(79), t + 0.16, 0.2, { type: 'square', vol: 0.08 }); },
    coin() { const t = now(); for (let i = 0; i < 6; i++) tone(2000 + i * 120, t + i * 0.07, 0.05, { type: 'triangle', vol: 0.06 }); },
    hat() { const t = now(); noise(t, 1.0, { type: 'bandpass', f: 600, f2: 2400, q: 4, vol: 0.12 }); SFX.magic(); },
  };
  function play(name) { if (!ctx || !st.sfx) return; const f = SFX[name]; if (f) try { f(); } catch (e) { } }

  // ---------- crowd ambience
  function startCrowd() {
    if (!ctx || crowdNode) return;
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 0.6;
    const f2 = ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = 2200;
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.13; lg.gain.value = 250; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
    s.connect(f); f.connect(f2); f2.connect(crowdG); s.start();
    crowdNode = { s, lfo };
    crowdG.gain.setTargetAtTime(crowdLevel, now(), 0.5);
  }
  function stopCrowd() { if (!crowdNode) return; crowdG.gain.setTargetAtTime(0, now(), 0.3); const n = crowdNode; crowdNode = null; setTimeout(() => { try { n.s.stop(); n.lfo.stop(); } catch (e) { } }, 1200); }
  function crowd(level, dur) {
    if (!ctx || !crowdNode) return;
    const t = now(); crowdG.gain.cancelScheduledValues(t); crowdG.gain.setTargetAtTime(crowdLevel + level * 0.5, t, 0.05); crowdG.gain.setTargetAtTime(crowdLevel, t + dur * 0.4, dur * 0.35);
    if (level > 0.6) { for (let i = 0; i < 5; i++) noise(t + i * 0.05, 0.6, { type: 'bandpass', f: 2200 + Math.random() * 1500, q: 8, vol: 0.03 }); }
  }
  function crowdOoh() { if (!ctx || !crowdNode) return; const t = now(); noise(t, 0.7, { type: 'bandpass', f: 400, f2: 650, q: 5, vol: 0.12 }); }

  // ---------- music sequencer
  const NOTE = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
  function parseNote(s) { const m = /^([A-G][#b]?)(\d)$/.exec(s); return m ? 12 * (+m[2] + 1) + NOTE[m[1]] : null; }
  function parseLine(str) { return str.trim().split(/\s+/).map(t => t === '.' ? null : t === '-' ? '-' : parseNote(t)); }
  const CH = { C: [0, 4, 7], Cm: [0, 3, 7], D: [2, 6, 9], Dm: [2, 5, 9], E: [4, 8, 11], Em: [4, 7, 11], F: [5, 9, 12], G: [7, 11, 14], G7: [7, 11, 14, 17], A: [9, 13, 16], Am: [9, 12, 16], Bb: [10, 14, 17], Bdim: [11, 14, 17] };
  const TRACKS = {
    rally: { name: 'Rally Round the Chief', bpm: 132, drums: 'march',
      lead: ['G4 . C5 . C5 . D5 . E5 . C5 . E5 . G5 .', 'F5 . E5 . D5 . C5 . D5 . . . G4 . . .', 'A4 . D5 . D5 . E5 . F5 . D5 . F5 . A5 .', 'G5 . F5 . E5 . D5 . C5 . . . . . . .'],
      chords: [['C', 'C'], ['F', 'G'], ['Dm', 'Dm'], ['G7', 'C']] },
    yankee: { name: 'Yankee Doodle (Backyard Mix)', bpm: 140, drums: 'march',
      lead: ['C5 . C5 . D5 . E5 . C5 . E5 . D5 . G4 .', 'C5 . C5 . D5 . E5 . C5 . . . B4 . . .', 'C5 . C5 . D5 . E5 . F5 . E5 . D5 . C5 .', 'B4 . G4 . A4 . B4 . C5 . . . C5 . . .'],
      chords: [['C', 'G'], ['C', 'G'], ['C', 'F'], ['G', 'C']] },
    funk: { name: 'Filibuster Funk', bpm: 104, drums: 'funk', swing: 0.12,
      lead: ['A4 . . C5 . . A4 . D5 . C5 . A4 . . .', 'G4 . . A4 . . C5 . . . A4 . G4 . E4 .', 'A4 . . C5 . . A4 . D5 . E5 . G5 . E5 .', 'D5 . C5 . A4 . . . G4 . A4 . . . . .'],
      chords: [['Am', 'Am'], ['G', 'G'], ['Dm', 'Dm'], ['E', 'E']] },
    victory: { name: 'Victory Lap', bpm: 150, drums: 'rock',
      lead: ['F4 . A4 . C5 . F5 . . . E5 . F5 . G5 .', 'A5 . . . G5 . F5 . E5 . C5 . . . . .', 'D5 . F5 . A5 . . . G5 . F5 . E5 . D5 .', 'C5 . . . E5 . G5 . F5 . . . . . . .'],
      chords: [['F', 'F'], ['C', 'C'], ['Dm', 'Bb'], ['C', 'F']] },
    stroll: { name: 'Rose Garden Stroll', bpm: 96, drums: 'soft',
      lead: ['B4 . . . D5 . G5 . . . F#5 . E5 . D5 .', 'E5 . . . C5 . . . A4 . . . B4 . C5 .', 'D5 . . . B4 . G4 . . . A4 . B4 . C5 .', 'D5 . C5 . B4 . A4 . G4 . . . . . . .'],
      chords: [['G', 'G'], ['C', 'Am'], ['G', 'Em'], ['D', 'G']] },
    hustle: { name: 'Two-Minute Hustle', bpm: 164, drums: 'rock',
      lead: ['E5 . E5 . G5 . E5 . D5 . C5 . D5 . E5 .', 'C5 . . . A4 . C5 . D5 . . . . . . .', 'E5 . E5 . G5 . A5 . G5 . E5 . D5 . C5 .', 'D5 . E5 . D5 . B4 . C5 . . . . . . .'],
      chords: [['C', 'C'], ['Am', 'G'], ['F', 'C'], ['G', 'C']] },
  };
  const DRUMS = {
    march: { k: [0, 8], s: [4, 12], h: [0, 2, 4, 6, 8, 10, 12, 14] },
    funk: { k: [0, 3, 10], s: [4, 12, 15], h: [0, 2, 4, 6, 8, 10, 12, 14] },
    rock: { k: [0, 6, 8], s: [4, 12], h: [0, 2, 4, 6, 8, 10, 12, 14] },
    soft: { k: [0, 10], s: [8], h: [0, 4, 8, 12] },
  };
  const LEADS = ['square', 'triangle', 'sawtooth'];
  function drum(kind, t, dest) {
    if (kind === 'k') { tone(130, t, 0.12, { type: 'sine', vol: 0.5, f2: 40, dest }); }
    else if (kind === 's') { noise(t, 0.14, { f: 1800, q: 0.8, vol: 0.22, dest }); tone(200, t, 0.05, { type: 'triangle', vol: 0.12, dest }); }
    else noise(t, 0.035, { type: 'highpass', f: 7000, vol: 0.07, dest });
  }
  function startMusic(id) {
    if (!ctx) return;
    if (seq && seq.id === id) return;
    stopMusic();
    const ids = Object.keys(TRACKS);
    if (!id || !TRACKS[id]) id = ids[(Math.random() * ids.length) | 0];
    const tr = TRACKS[id];
    const lead = tr.lead.map(parseLine);
    const s = { id, tr, lead, step: 0, loop: 0, next: now() + 0.1, timer: null, var: newVar(0), gain: ctx.createGain() };
    s.gain.gain.value = 0; s.gain.gain.setTargetAtTime(1, now(), 0.3); s.gain.connect(musicG);
    seq = s;
    s.timer = setInterval(() => schedule(s), 25);
    return tr.name;
  }
  function newVar(loop) {
    return { transpose: loop % 4 === 2 ? 2 : loop % 4 === 3 ? -3 : 0, inst: LEADS[(Math.random() * 3) | 0], arp: loop > 0 && Math.random() < 0.6, oct: Math.random() < 0.25 ? 12 : 0, fill: Math.random() < 0.5, bassStyle: (Math.random() * 3) | 0 };
  }
  function schedule(s) {
    if (seq !== s) return;
    const spb = 60 / s.tr.bpm / 4; // seconds per 16th
    while (s.next < now() + 0.12) {
      const bar = (s.step >> 4) % 4, st16 = s.step & 15, v = s.var;
      const sw = (st16 % 2 === 1 && s.tr.swing) ? s.tr.swing * spb : 0;
      const t = s.next + sw, dest = s.gain;
      const n = s.lead[bar][st16];
      if (n != null && n !== '-') {
        let len = 1; while (st16 + len < 16 && s.lead[bar][st16 + len] === null && len < 4) len++;
        tone(N(n + v.transpose + v.oct), t, spb * len * 0.9, { type: v.inst, vol: v.inst === 'triangle' ? 0.16 : 0.08, dest, vib: len > 2 ? 4 : 0 });
      }
      const ch = CH[s.tr.chords[bar][st16 < 8 ? 0 : 1]] || CH.C;
      const root = 36 + ch[0] + v.transpose;
      // bass
      if (v.bassStyle === 0 && st16 % 4 === 0) tone(N(root + (st16 % 8 === 4 ? 7 : 0)), t, spb * 3, { type: 'triangle', vol: 0.3, dest });
      if (v.bassStyle === 1 && st16 % 2 === 0) tone(N(root + (st16 % 4 === 2 ? 12 : 0)), t, spb * 1.6, { type: 'triangle', vol: 0.26, dest });
      if (v.bassStyle === 2 && [0, 3, 6, 8, 11, 14].includes(st16)) tone(N(root + ([3, 11].includes(st16) ? 7 : 0)), t, spb * 1.5, { type: 'triangle', vol: 0.28, dest });
      // arps / chords
      if (v.arp && st16 % 2 === 0) tone(N(60 + ch[(st16 / 2) % ch.length] + v.transpose), t, spb * 0.8, { type: 'square', vol: 0.03, dest });
      else if (!v.arp && (st16 === 0 || st16 === 8)) ch.slice(0, 3).forEach(c => tone(N(60 + c + v.transpose), t, spb * 6, { type: 'triangle', vol: 0.035, dest }));
      // drums
      const dp = DRUMS[s.tr.drums];
      if (dp.k.includes(st16)) drum('k', t, dest);
      if (dp.s.includes(st16)) drum('s', t, dest);
      if (dp.h.includes(st16)) drum('h', t, dest);
      if (v.fill && bar === 3 && st16 >= 12) drum('s', t, dest);
      s.next += spb; s.step++;
      if (s.step % 64 === 0) { s.loop++; s.var = newVar(s.loop); }
    }
  }
  function stopMusic() {
    if (!seq) return; const s = seq; seq = null; clearInterval(s.timer);
    try { s.gain.gain.setTargetAtTime(0, now(), 0.2); setTimeout(() => s.gain.disconnect(), 800); } catch (e) { }
  }
  function sting(kind) { // short musical stingers for game moments
    if (!ctx || !st.music) return; const t = now();
    const dest = musicG;
    if (kind === 'call') [67, 72].forEach((n, i) => tone(N(n), t + i * 0.08, 0.1, { type: 'square', vol: 0.05, dest }));
    if (kind === 'half') ['C', 'F', 'G', 'C'].forEach((c, i) => CH[c].forEach(n => tone(N(60 + n), t + i * 0.3, 0.28, { type: 'sawtooth', vol: 0.04, dest })));
  }

  // ---------- announcer voice (Web Speech API, if present)
  let voices = [];
  function loadVoices() { try { voices = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)); } catch (e) { } }
  if (typeof window !== 'undefined' && window.speechSynthesis) { loadVoices(); try { speechSynthesis.onvoiceschanged = loadVoices; } catch (e) { } }
  const speechQ = [];
  let speaking = false;
  function pump() {
    if (speaking || !speechQ.length) return;
    const { text, who } = speechQ.shift();
    try {
      const u = new SpeechSynthesisUtterance(text.replace(/[\u2014\u2026]/g, ', ').replace(/\(.*?\)/g, ''));
      if (who === 'pres') { u.rate = 1.05; u.pitch = 0.75 + Math.random() * 0.5; }
      else { u.rate = who === 'chuck' ? 1.0 : 1.15; u.pitch = who === 'chuck' ? 0.7 : 1.25; }
      u.volume = 0.9;
      if (voices.length) { const pref = voices.filter(v => who === 'sunny' ? /female|samantha|zira|karen|google us english/i.test(v.name) : /male|david|daniel|fred|alex|google uk english male/i.test(v.name)); u.voice = pref[0] || voices[who === 'sunny' ? 0 : Math.min(1, voices.length - 1)]; }
      u.onend = u.onerror = () => { speaking = false; setTimeout(pump, 120); };
      speaking = true; speechSynthesis.speak(u);
      setTimeout(() => { if (speaking) { speaking = false; pump(); } }, 6000);
    } catch (e) { speaking = false; }
  }
  function speak(text, who) {
    if (!st.voice || typeof window === 'undefined' || !window.speechSynthesis || !text || /^[.\s…()]*$/.test(text)) return;
    if (speechQ.length >= 2) speechQ.shift();
    speechQ.push({ text, who });
    pump();
  }
  function hush() { speechQ.length = 0; speaking = false; try { speechSynthesis.cancel(); } catch (e) { } }

  return { init, set, st, play, startMusic, stopMusic, startCrowd, stopCrowd, crowd, sting, speak, hush, TRACKS, get ready() { return !!ctx; } };
})();
