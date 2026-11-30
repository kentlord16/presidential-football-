// ============================================================
//  OVAL OFFICE FOOTBALL — procedural art: presidents, logos, power icons
// ============================================================
'use strict';

const Art = (() => {
  const headCache = new Map();
  const shade = (hex, amt) => {
    let c = hex.replace('#', ''); if (c.length === 3) c = c.split('').map(x => x + x).join('');
    let r = parseInt(c.slice(0, 2), 16), g = parseInt(c.slice(2, 4), 16), b = parseInt(c.slice(4, 6), 16);
    const f = amt < 0 ? 0 : 255, p = Math.abs(amt);
    r = Math.round((f - r) * p + r); g = Math.round((f - g) * p + g); b = Math.round((f - b) * p + b);
    return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
  };
  function ell(c, x, y, rx, ry, fill, rot = 0) { c.beginPath(); c.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot, 0, 6.2832); c.fillStyle = fill; c.fill(); }
  function circ(c, x, y, r, fill) { ell(c, x, y, r, r, fill); }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

  // ---------------------------------------------------------- HEADS
  // Drawn centered at (0,0), radius R, facing d (+1 right, -1 left)
  function drawHeadRaw(c, P, d, R) {
    const L = P.look, skin = L.skin, hc = L.hairC || '#333';
    const ink = 'rgba(40,25,20,0.9)';
    c.lineWidth = R * 0.09; c.lineCap = 'round'; c.lineJoin = 'round';
    // back hair / wig tail
    if (L.hair === 'wig') {
      ell(c, -d * R * 0.95, R * 0.35, R * 0.28, R * 0.55, hc);
      c.fillStyle = '#222'; c.fillRect(-d * R * 1.05 - R * 0.12, R * 0.55, R * 0.24, R * 0.18);
    }
    // ears
    const earR = L.ears ? R * 0.3 : R * 0.2;
    circ(c, -d * R * 0.82, R * 0.12, earR, shade(skin, -0.08));
    // neck shadow + face
    ell(c, 0, 0, R, R * 1.02, skin);
    c.strokeStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(0, 0, R, R * 1.02, 0, 0, 6.2832); c.stroke();
    if (L.jowls) { ell(c, d * R * 0.35, R * 0.62, R * 0.38, R * 0.3, shade(skin, -0.06)); ell(c, -d * R * 0.4, R * 0.6, R * 0.32, R * 0.28, shade(skin, -0.06)); }
    // cheeks
    circ(c, d * R * 0.5, R * 0.32, R * 0.16, 'rgba(230,110,100,0.28)');
    // hair (top)
    c.fillStyle = hc;
    const cap = (top, back = 0.6) => { c.beginPath(); c.ellipse(-d * R * 0.05, -R * 0.25, R * 1.04, R * top, 0, Math.PI * 1.0, Math.PI * 2.0); c.fill(); ell(c, -d * R * 0.55, -R * 0.05, R * 0.5, R * back, hc); };
    switch (L.hair) {
      case 'wig': cap(0.85, 0.65); ell(c, -d * R * 0.85, R * 0.05, R * 0.3, R * 0.25, shade(hc, -0.05)); ell(c, d * R * 0.82, -R * 0.02, R * 0.22, R * 0.22, shade(hc, -0.05)); break;
      case 'short': cap(0.72); break;
      case 'part': cap(0.75); c.strokeStyle = shade(hc, -0.3); c.beginPath(); c.moveTo(-d * R * 0.1, -R * 0.95); c.lineTo(d * R * 0.05, -R * 0.55); c.stroke(); ell(c, d * R * 0.45, -R * 0.62, R * 0.45, R * 0.22, hc, d * 0.2); break;
      case 'slick': cap(0.7); c.strokeStyle = shade(hc, 0.35); c.beginPath(); c.arc(-d * R * 0.1, -R * 0.2, R * 0.7, -2.6, -1.2); c.stroke(); break;
      case 'bald': ell(c, -d * R * 0.75, -R * 0.05, R * 0.3, R * 0.42, hc); ell(c, d * R * 0.86, -R * 0.12, R * 0.12, R * 0.3, hc); c.fillStyle = 'rgba(255,255,255,0.35)'; ell(c, d * R * 0.15, -R * 0.65, R * 0.35, R * 0.15, 'rgba(255,255,255,0.3)'); break;
      case 'coif': cap(0.9, 0.62); ell(c, d * R * 0.35, -R * 0.82, R * 0.6, R * 0.32, hc, d * -0.25); break;
      case 'pomp': cap(0.8, 0.6); ell(c, d * R * 0.3, -R * 0.95, R * 0.62, R * 0.36, hc, d * -0.3); c.strokeStyle = shade(hc, 0.3); c.beginPath(); c.arc(d * R * 0.3, -R * 0.95, R * 0.4, -2.5, -1.0); c.stroke(); break;
      case 'buzz': cap(0.62, 0.5); break;
      case 'swoop': cap(0.85, 0.6); ell(c, -d * R * 0.1, -R * 1.0, R * 0.72, R * 0.52, hc, d * 0.3); break;
      case 'swoosh':
        cap(0.88, 0.62);
        c.beginPath(); c.moveTo(-d * R * 0.9, -R * 0.55); c.quadraticCurveTo(d * R * 0.2, -R * 1.45, d * R * 1.15, -R * 0.45); c.quadraticCurveTo(d * R * 0.4, -R * 0.65, -d * R * 0.2, -R * 0.35); c.closePath(); c.fill();
        c.strokeStyle = shade(hc, 0.4); c.beginPath(); c.moveTo(-d * R * 0.5, -R * 0.8); c.quadraticCurveTo(d * R * 0.2, -R * 1.2, d * R * 0.9, -R * 0.55); c.stroke();
        break;
    }
    // beard / mustache
    const bc = L.beardC || hc;
    if (L.beard === 'chin') { c.fillStyle = bc; c.beginPath(); c.moveTo(-d * R * 0.85, R * 0.1); c.quadraticCurveTo(-d * R * 0.75, R * 1.15, d * R * 0.2, R * 1.12); c.quadraticCurveTo(d * R * 0.85, R * 1.0, d * R * 0.88, R * 0.25); c.quadraticCurveTo(d * R * 0.6, R * 0.82, d * R * 0.1, R * 0.82); c.quadraticCurveTo(-d * R * 0.5, R * 0.8, -d * R * 0.85, R * 0.1); c.fill(); }
    if (L.beard === 'full') { c.fillStyle = bc; c.beginPath(); c.moveTo(-d * R * 0.9, R * 0.0); c.quadraticCurveTo(-d * R * 0.8, R * 1.2, d * R * 0.2, R * 1.15); c.quadraticCurveTo(d * R * 0.95, R * 1.0, d * R * 0.92, R * 0.2); c.lineTo(d * R * 0.6, R * 0.3); c.quadraticCurveTo(d * R * 0.2, R * 0.42, -d * R * 0.2, R * 0.3); c.closePath(); c.fill(); }
    // eyes
    const ex = d * R * 0.32, ey = -R * 0.05;
    const eye = (x) => { ell(c, x, ey, R * 0.13, R * 0.17, '#fff'); circ(c, x + d * R * 0.04, ey + R * 0.02, R * 0.08, '#2a1c14'); circ(c, x + d * R * 0.06, ey - R * 0.02, R * 0.03, '#fff'); };
    eye(ex + d * R * 0.12); eye(ex - d * R * 0.3);
    // brows
    c.strokeStyle = L.hair === 'wig' ? '#8a7a6a' : shade(hc === '#f4f1ea' || hc === '#ece9e2' || hc === '#e8e6e0' ? '#777777' : hc, -0.15);
    c.lineWidth = R * 0.1;
    c.beginPath(); c.moveTo(ex + d * R * 0.0, ey - R * 0.27); c.lineTo(ex + d * R * 0.26, ey - R * 0.3); c.stroke();
    c.beginPath(); c.moveTo(ex - d * R * 0.42, ey - R * 0.27); c.lineTo(ex - d * R * 0.18, ey - R * 0.3); c.stroke();
    // nose
    if (L.nose) circ(c, d * R * 0.62, R * 0.2, R * 0.2, shade(skin, -0.12));
    else { c.strokeStyle = shade(skin, -0.25); c.lineWidth = R * 0.08; c.beginPath(); c.moveTo(d * R * 0.55, ey + R * 0.05); c.lineTo(d * R * 0.72, R * 0.3); c.lineTo(d * R * 0.52, R * 0.33); c.stroke(); }
    // mouth
    c.lineWidth = R * 0.08; c.strokeStyle = ink;
    if (L.grin) { c.fillStyle = '#7a2626'; c.beginPath(); c.moveTo(d * R * 0.0, R * 0.5); c.quadraticCurveTo(d * R * 0.35, R * 0.85, d * R * 0.65, R * 0.48); c.closePath(); c.fill(); c.fillStyle = '#fff'; c.fillRect(Math.min(0, d * R * 0.6), R * 0.49, R * 0.6, R * 0.1); }
    else { c.beginPath(); c.moveTo(d * R * 0.08, R * 0.56); c.quadraticCurveTo(d * R * 0.35, R * 0.68, d * R * 0.6, R * 0.52); c.stroke(); }
    if (L.stache === 'walrus') { ell(c, d * R * 0.38, R * 0.45, R * 0.42, R * 0.17, hc); }
    if (L.stache === 'handlebar') { c.strokeStyle = hc; c.lineWidth = R * 0.16; c.beginPath(); c.moveTo(d * R * 0.0, R * 0.4); c.quadraticCurveTo(d * R * 0.35, R * 0.32, d * R * 0.75, R * 0.42); c.quadraticCurveTo(d * R * 0.95, R * 0.45, d * R * 0.88, R * 0.25); c.stroke(); }
    if (L.beard === 'full') ell(c, d * R * 0.38, R * 0.45, R * 0.36, R * 0.13, shade(bc, -0.1));
    // glasses
    if (L.glasses) {
      c.strokeStyle = L.glasses === 'aviator' ? '#c9a227' : '#222'; c.lineWidth = R * 0.07;
      const g1 = ex + d * R * 0.12, g2 = ex - d * R * 0.3;
      if (L.glasses === 'aviator') {
        [g1, g2].forEach(x => { c.fillStyle = 'rgba(20,30,45,0.92)'; c.beginPath(); c.moveTo(x - R * 0.2, ey - R * 0.16); c.lineTo(x + R * 0.2, ey - R * 0.16); c.quadraticCurveTo(x + R * 0.22, ey + R * 0.25, x, ey + R * 0.24); c.quadraticCurveTo(x - R * 0.22, ey + R * 0.25, x - R * 0.2, ey - R * 0.16); c.fill(); c.stroke(); c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(x - R * 0.12, ey - R * 0.1, R * 0.08, R * 0.05); });
      } else if (L.glasses === 'square') {
        [g1, g2].forEach(x => { c.strokeRect(x - R * 0.18, ey - R * 0.15, R * 0.36, R * 0.3); });
      } else {
        const rad = L.glasses === 'pince' ? R * 0.15 : R * 0.2;
        [g1, g2].forEach(x => { c.beginPath(); c.arc(x, ey, rad, 0, 6.2832); c.stroke(); });
      }
      c.beginPath(); c.moveTo(g1 - d * R * 0.18, ey); c.lineTo(g2 + d * R * 0.18, ey); c.stroke();
      if (L.glasses !== 'pince') { c.beginPath(); c.moveTo(g2 - d * R * 0.2, ey); c.lineTo(-d * R * 0.75, ey - R * 0.02); c.stroke(); }
    }
    // hats
    if (L.hat === 'tophat') {
      c.fillStyle = '#16120f'; ell(c, 0, -R * 0.78, R * 1.1, R * 0.22, '#16120f');
      c.fillRect(-R * 0.68, -R * 2.3, R * 1.36, R * 1.55); ell(c, 0, -R * 2.3, R * 0.68, R * 0.14, '#2a2420');
      c.fillStyle = '#4b3b2f'; c.fillRect(-R * 0.68, -R * 1.05, R * 1.36, R * 0.22);
    }
    if (L.hat === 'tricorn') {
      c.fillStyle = '#1a1a1f'; c.beginPath(); c.moveTo(-R * 1.25, -R * 0.55); c.quadraticCurveTo(0, -R * 1.9, R * 1.25, -R * 0.55); c.quadraticCurveTo(0, -R * 0.95, -R * 1.25, -R * 0.55); c.fill();
      c.strokeStyle = '#d4af37'; c.lineWidth = R * 0.08; c.beginPath(); c.moveTo(-R * 1.15, -R * 0.6); c.quadraticCurveTo(0, -R * 1.75, R * 1.15, -R * 0.6); c.stroke();
    }
    if (L.hat === 'stetson') {
      ell(c, 0, -R * 0.68, R * 1.45, R * 0.28, '#d8c39a');
      c.fillStyle = '#d8c39a'; c.beginPath(); c.moveTo(-R * 0.75, -R * 0.7); c.quadraticCurveTo(-R * 0.8, -R * 1.65, 0, -R * 1.45); c.quadraticCurveTo(R * 0.8, -R * 1.65, R * 0.75, -R * 0.7); c.fill();
      c.fillStyle = '#5b4632'; c.fillRect(-R * 0.76, -R * 0.95, R * 1.52, R * 0.16);
    }
  }
  function head(P, d, R) {
    const key = P.id + '|' + d + '|' + Math.round(R);
    let cv = headCache.get(key);
    if (!cv) {
      const S = 2, pad = R * 2.6;
      cv = document.createElement('canvas'); cv.width = cv.height = Math.ceil(pad * 2 * S);
      const c = cv.getContext('2d'); c.scale(S, S); c.translate(pad, pad * 1.18); drawHeadRaw(c, P, d, R);
      cv._pad = pad; cv._S = S; headCache.set(key, cv);
    }
    return cv;
  }
  function drawHead(c, P, x, y, R, d = 1) {
    const cv = head(P, d, 24);
    const k = R / 24, pad = cv._pad;
    c.drawImage(cv, x - pad * k, y - pad * 1.18 * k, pad * 2 * k, pad * 2 * k);
  }

  // ---------------------------------------------------------- FULL SPRITE
  // origin: feet.  o: {team colors, face, anim, moving, fallen, carrier, celebrate, dive, scale, num, alpha}
  function drawPlayer(c, P, x, y, o) {
    const s = (o.scale || 1) * 1.0, d = o.face >= 0 ? 1 : -1, body = P.look.body || 1;
    const col = o.colors || { a: '#1f3a93', b: '#d7263d', c: '#fff' };
    c.save(); c.translate(x, y);
    // shadow
    c.globalAlpha = (o.alpha ?? 1) * 0.28; ell(c, 0, 0, 12 * s * body, 4 * s, '#000'); c.globalAlpha = o.alpha ?? 1;
    if (o.fallen) { c.rotate(d * -1.45); c.translate(-6 * s, 2 * s); }
    else if (o.dive) { c.rotate(d * 1.2); c.translate(0, -6 * s); }
    let bob = 0;
    const sw = o.moving ? Math.sin(o.anim * 2.2) : 0;
    if (o.moving) bob = Math.abs(Math.cos(o.anim * 2.2)) * 2 * s;
    if (o.celebrate) bob = Math.abs(Math.sin(o.anim * 1.5)) * 9 * s;
    c.translate(0, -bob);
    const hipY = -10 * s, shY = -22 * s, w = 12 * s * body;
    // legs
    c.lineCap = 'round';
    const leg = (ph) => {
      const a = sw * 0.8 * ph; const fx = Math.sin(a) * 9 * s, fy = hipY + Math.cos(a) * 10 * s;
      c.strokeStyle = shade(P.look.skin, -0.05); c.lineWidth = 4.2 * s * Math.min(1.3, body);
      c.beginPath(); c.moveTo(ph * 2.5 * s, hipY); c.lineTo(fx + ph * 2 * s, fy - 2 * s); c.stroke();
      c.strokeStyle = '#f4f4f4'; c.lineWidth = 4.6 * s * Math.min(1.3, body); c.beginPath(); c.moveTo(fx * 0.8 + ph * 2 * s, fy - 5 * s); c.lineTo(fx + ph * 2 * s, fy - 1.5 * s); c.stroke();
      ell(c, fx + ph * 2 * s + d * 2 * s, fy, 4 * s, 2.2 * s, '#222');
    };
    leg(-1); leg(1);
    // shorts
    c.fillStyle = col.b; rr(c, -w / 2, hipY - 4 * s, w, 6.5 * s, 2 * s); c.fill();
    // back arm
    const arm = (side, front) => {
      const a = o.celebrate ? -2.6 + Math.sin(o.anim * 3 + side) * 0.3 : (o.carrier && front ? 0.9 : -sw * 0.9 * side);
      const sx = side * w * 0.42, ax = sx + Math.sin(a) * 9 * s * d * (o.celebrate ? 0 : 1) + (o.celebrate ? side * 4 * s : 0), ay = shY + 2 * s + Math.cos(a) * 9 * s * (o.celebrate ? 1 : 1);
      c.strokeStyle = col.a; c.lineWidth = 4.6 * s; c.beginPath(); c.moveTo(sx, shY + 2 * s); c.lineTo((sx + ax) / 2, (shY + ay) / 2 + 1 * s); c.stroke();
      c.strokeStyle = P.look.skin; c.lineWidth = 3.8 * s; c.beginPath(); c.moveTo((sx + ax) / 2, (shY + ay) / 2 + 1 * s); c.lineTo(ax, ay); c.stroke();
      return { x: ax, y: ay };
    };
    arm(-d, false);
    // torso / jersey
    c.fillStyle = col.a; rr(c, -w / 2, shY - 1 * s, w, 14 * s, 4 * s); c.fill();
    c.fillStyle = col.b; c.fillRect(-w / 2, shY + 9.5 * s, w, 1.6 * s);
    c.fillStyle = shade(col.a, -0.25); c.fillRect(-w / 2, shY - 1 * s, w, 2 * s);
    if (P.look.tie) { c.fillStyle = P.look.tie; c.beginPath(); c.moveTo(d * 1 * s - 1.4 * s, shY); c.lineTo(d * 1 * s + 1.4 * s, shY); c.lineTo(d * 1 * s + 2.2 * s, shY + 13 * s); c.lineTo(d * 1 * s, shY + 15 * s); c.lineTo(d * 1 * s - 2.2 * s, shY + 13 * s); c.fill(); }
    else if (o.num != null) { c.fillStyle = col.c; c.font = `bold ${7.5 * s}px 'Arial Black', Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(o.num), d * 1 * s, shY + 5.5 * s); }
    // front arm
    const hand = arm(d, true);
    if (o.carrier) drawBall(c, hand.x + d * 1 * s, hand.y - 1 * s, 0.75 * s, d * 0.6);
    if (o.stick) { c.strokeStyle = '#7a4a1f'; c.lineWidth = 2.8 * s; c.beginPath(); c.moveTo(hand.x, hand.y); c.lineTo(hand.x + d * 12 * s, hand.y - 14 * s); c.stroke(); }
    // head
    drawHead(c, P, d * 1 * s, shY - 9 * s, 9.5 * s * Math.min(1.15, Math.sqrt(body)), d);
    if (o.headphones) { c.strokeStyle = '#222'; c.lineWidth = 2 * s; c.beginPath(); c.arc(d * s, shY - 10 * s, 10 * s, Math.PI * 1.05, Math.PI * 1.95); c.stroke(); circ(c, d * s - 9.5 * s, shY - 8 * s, 3 * s, '#333'); circ(c, d * s + 9.5 * s, shY - 8 * s, 3 * s, '#333'); }
    c.restore();
  }
  function drawBall(c, x, y, s, rot = 0) {
    c.save(); c.translate(x, y); c.rotate(rot);
    ell(c, 0, 0, 6 * s, 3.8 * s, '#8b4513'); ell(c, -1 * s, -1 * s, 4 * s, 2 * s, '#a0582a');
    c.strokeStyle = '#fff'; c.lineWidth = 0.9 * s; c.beginPath(); c.moveTo(-2.5 * s, 0); c.lineTo(2.5 * s, 0); c.stroke();
    for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * 1.1 * s, -1 * s); c.lineTo(i * 1.1 * s, 1 * s); c.stroke(); }
    c.restore();
  }

  // ---------------------------------------------------------- LOGOS
  function drawLogo(c, logo, x, y, R, col) {
    c.save(); c.translate(x, y);
    // shield-ish badge
    circ(c, 0, 0, R, col.b); circ(c, 0, 0, R * 0.86, col.a);
    c.strokeStyle = col.c; c.lineWidth = R * 0.05; c.beginPath(); c.arc(0, 0, R * 0.78, 0, 6.2832); c.stroke();
    const F = col.c, B = col.b; const r = R * 0.6;
    c.fillStyle = F; c.strokeStyle = F; c.lineWidth = r * 0.12; c.lineJoin = 'round'; c.lineCap = 'round';
    const star = (cx, cy, rad, fill) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? rad * 0.42 : rad; c.lineTo(cx + Math.cos(a) * rr2, cy + Math.sin(a) * rr2); } c.closePath(); c.fillStyle = fill; c.fill(); };
    switch (logo) {
      case 'star': star(0, r * 0.05, r, F); star(0, r * 0.05, r * 0.45, B); break;
      case 'eagle':
        c.beginPath(); c.moveTo(-r * 0.9, r * 0.6); c.quadraticCurveTo(-r * 0.8, -r * 0.6, r * 0.1, -r * 0.7); c.quadraticCurveTo(r * 0.7, -r * 0.75, r * 0.95, -r * 0.2); c.lineTo(r * 0.55, -r * 0.05); c.quadraticCurveTo(r * 0.1, r * 0.1, r * 0.1, r * 0.6); c.closePath(); c.fill();
        c.fillStyle = '#f2b705'; c.beginPath(); c.moveTo(r * 0.55, -r * 0.42); c.lineTo(r * 1.05, -r * 0.2); c.lineTo(r * 0.55, -r * 0.05); c.fill();
        circ(c, r * 0.32, -r * 0.38, r * 0.09, col.a); break;
      case 'bell':
        c.beginPath(); c.moveTo(-r * 0.25, -r * 0.8); c.lineTo(r * 0.25, -r * 0.8); c.quadraticCurveTo(r * 0.55, -r * 0.6, r * 0.55, r * 0.1); c.quadraticCurveTo(r * 0.6, r * 0.5, r * 0.85, r * 0.65); c.lineTo(-r * 0.85, r * 0.65); c.quadraticCurveTo(-r * 0.6, r * 0.5, -r * 0.55, r * 0.1); c.quadraticCurveTo(-r * 0.55, -r * 0.6, -r * 0.25, -r * 0.8); c.fill();
        c.strokeStyle = col.a; c.lineWidth = r * 0.08; c.beginPath(); c.moveTo(r * 0.05, -r * 0.4); c.lineTo(-r * 0.1, -r * 0.1); c.lineTo(r * 0.08, r * 0.15); c.lineTo(-r * 0.05, r * 0.5); c.stroke();
        circ(c, 0, r * 0.82, r * 0.14, F); break;
      case 'dome':
        c.beginPath(); c.arc(0, -r * 0.05, r * 0.55, Math.PI, 0); c.fill(); c.fillRect(-r * 0.05, -r * 0.95, r * 0.1, r * 0.35); circ(c, 0, -r * 0.95, r * 0.09, F);
        for (let i = -3; i <= 3; i++) c.fillRect(i * r * 0.22 - r * 0.05, 0, r * 0.1, r * 0.5);
        c.fillRect(-r * 0.85, r * 0.5, r * 1.7, r * 0.18); c.fillRect(-r * 0.7, -r * 0.08, r * 1.4, r * 0.1); break;
      case 'rocket':
        c.save(); c.rotate(0.6);
        c.beginPath(); c.moveTo(0, -r); c.quadraticCurveTo(r * 0.45, -r * 0.4, r * 0.32, r * 0.55); c.lineTo(-r * 0.32, r * 0.55); c.quadraticCurveTo(-r * 0.45, -r * 0.4, 0, -r); c.fill();
        c.fillStyle = B; c.beginPath(); c.moveTo(-r * 0.32, r * 0.2); c.lineTo(-r * 0.6, r * 0.75); c.lineTo(-r * 0.3, r * 0.55); c.fill(); c.beginPath(); c.moveTo(r * 0.32, r * 0.2); c.lineTo(r * 0.6, r * 0.75); c.lineTo(r * 0.3, r * 0.55); c.fill();
        circ(c, 0, -r * 0.3, r * 0.16, col.a); c.fillStyle = '#ffb703'; c.beginPath(); c.moveTo(-r * 0.2, r * 0.6); c.lineTo(0, r * 1.05); c.lineTo(r * 0.2, r * 0.6); c.fill();
        c.restore(); break;
      case 'tophat':
        ell(c, 0, r * 0.55, r * 0.95, r * 0.2, F); c.fillRect(-r * 0.55, -r * 0.8, r * 1.1, r * 1.35); c.fillStyle = B; c.fillRect(-r * 0.55, r * 0.2, r * 1.1, r * 0.22); break;
      case 'tricorn':
        c.beginPath(); c.moveTo(-r, r * 0.35); c.quadraticCurveTo(0, -r * 1.3, r, r * 0.35); c.quadraticCurveTo(0, -r * 0.05, -r, r * 0.35); c.fill();
        c.strokeStyle = B; c.lineWidth = r * 0.1; c.beginPath(); c.moveTo(-r * 0.88, r * 0.28); c.quadraticCurveTo(0, -r * 1.12, r * 0.88, r * 0.28); c.stroke(); break;
      case 'quill':
        c.save(); c.rotate(-0.6);
        c.beginPath(); c.moveTo(0, -r * 1.05); c.quadraticCurveTo(r * 0.5, -r * 0.3, r * 0.08, r * 0.6); c.lineTo(-r * 0.08, r * 0.6); c.quadraticCurveTo(-r * 0.5, -r * 0.3, 0, -r * 1.05); c.fill();
        c.strokeStyle = col.a; c.lineWidth = r * 0.06; c.beginPath(); c.moveTo(0, -r * 0.9); c.lineTo(0, r * 0.95); c.stroke();
        c.restore(); break;
      case 'gavel':
        c.save(); c.rotate(-0.6); c.fillRect(-r * 0.6, -r * 0.55, r * 1.2, r * 0.5); c.fillStyle = B; c.fillRect(-r * 0.68, -r * 0.6, r * 0.14, r * 0.6); c.fillRect(r * 0.54, -r * 0.6, r * 0.14, r * 0.6);
        c.fillStyle = F; c.fillRect(-r * 0.08, -r * 0.1, r * 0.16, r * 1.1); c.restore(); c.fillRect(-r * 0.7, r * 0.65, r * 0.9, r * 0.2); break;
      case 'rushmore':
        c.beginPath(); c.moveTo(-r, r * 0.7); c.lineTo(-r * 0.6, -r * 0.3); c.lineTo(-r * 0.2, -r * 0.6); c.lineTo(r * 0.3, -r * 0.5); c.lineTo(r * 0.75, -r * 0.1); c.lineTo(r, r * 0.7); c.fill();
        [-0.55, -0.15, 0.22, 0.55].forEach((px, i) => { circ(c, px * r, -r * 0.1 + i * r * 0.04, r * 0.17, col.a); circ(c, px * r, -r * 0.1 + i * r * 0.04, r * 0.11, shade(F, -0.12)); }); break;
      case 'moose':
        ell(c, 0, r * 0.25, r * 0.38, r * 0.55, F);
        c.beginPath(); c.moveTo(-r * 0.25, -r * 0.2); c.quadraticCurveTo(-r * 1.0, -r * 0.4, -r * 0.95, -r * 0.95); c.lineTo(-r * 0.75, -r * 0.6); c.lineTo(-r * 0.62, -r * 0.95); c.lineTo(-r * 0.5, -r * 0.55); c.lineTo(-r * 0.35, -r * 0.85); c.lineTo(-r * 0.2, -r * 0.35); c.fill();
        c.save(); c.scale(-1, 1); c.beginPath(); c.moveTo(-r * 0.25, -r * 0.2); c.quadraticCurveTo(-r * 1.0, -r * 0.4, -r * 0.95, -r * 0.95); c.lineTo(-r * 0.75, -r * 0.6); c.lineTo(-r * 0.62, -r * 0.95); c.lineTo(-r * 0.5, -r * 0.55); c.lineTo(-r * 0.35, -r * 0.85); c.lineTo(-r * 0.2, -r * 0.35); c.fill(); c.restore();
        circ(c, -r * 0.15, r * 0.05, r * 0.06, col.a); circ(c, r * 0.15, r * 0.05, r * 0.06, col.a); break;
      case 'peanut':
        c.save(); c.rotate(0.5); ell(c, 0, -r * 0.4, r * 0.42, r * 0.45, F); ell(c, 0, r * 0.4, r * 0.45, r * 0.5, F); ell(c, 0, 0, r * 0.3, r * 0.3, F);
        c.fillStyle = shade(F, -0.18); for (let i = 0; i < 6; i++) circ(c, (i % 2 ? 0.15 : -0.15) * r, (-0.6 + i * 0.25) * r, r * 0.05, shade(F, -0.2)); c.restore(); break;
    }
    c.restore();
  }

  // ---------------------------------------------------------- POWER ICONS (for cards)
  function drawPowerIcon(c, icon, x, y, r, color = '#fff') {
    c.save(); c.translate(x, y); c.fillStyle = color; c.strokeStyle = color; c.lineWidth = r * 0.14; c.lineCap = 'round'; c.lineJoin = 'round';
    const P = () => c.beginPath();
    switch (icon) {
      case 'boat': P(); c.moveTo(-r, -r * 0.1); c.lineTo(r, -r * 0.1); c.lineTo(r * 0.6, r * 0.5); c.lineTo(-r * 0.6, r * 0.5); c.closePath(); c.fill(); c.fillRect(-r * 0.05, -r * 0.9, r * 0.1, r * 0.8); P(); c.moveTo(r * 0.05, -r * 0.85); c.lineTo(r * 0.6, -r * 0.3); c.lineTo(r * 0.05, -r * 0.3); c.fill(); break;
      case 'map': c.fillRect(-r * 0.8, -r * 0.6, r * 1.6, r * 1.2); c.fillStyle = '#2d6a4f'; P(); c.moveTo(-r * 0.6, -r * 0.4); c.lineTo(r * 0.1, -r * 0.45); c.lineTo(r * 0.5, r * 0.1); c.lineTo(-r * 0.1, r * 0.4); c.lineTo(-r * 0.5, r * 0.1); c.fill(); break;
      case 'shrink': P(); c.moveTo(-r, -r); c.lineTo(-r * 0.3, -r * 0.3); c.moveTo(r, r); c.lineTo(r * 0.3, r * 0.3); c.moveTo(r, -r); c.lineTo(r * 0.3, -r * 0.3); c.moveTo(-r, r); c.lineTo(-r * 0.3, r * 0.3); c.stroke(); circ(c, 0, 0, r * 0.22, color); break;
      case 'club': case 'stick': c.save(); c.rotate(0.7); c.fillRect(-r * 0.1, -r, r * 0.2, r * 2); if (icon === 'club') ell(c, 0, -r * 0.75, r * 0.28, r * 0.4, color); c.restore(); break;
      case 'tophat': ell(c, 0, r * 0.55, r, r * 0.2, color); c.fillRect(-r * 0.55, -r * 0.8, r * 1.1, r * 1.35); break;
      case 'horse': P(); c.moveTo(-r * 0.4, r); c.lineTo(-r * 0.3, -r * 0.2); c.quadraticCurveTo(-r * 0.2, -r, r * 0.4, -r * 0.8); c.lineTo(r * 0.9, -r * 0.2); c.lineTo(r * 0.6, 0); c.lineTo(r * 0.2, -r * 0.3); c.lineTo(r * 0.4, r); c.closePath(); c.fill(); break;
      case 'tub': P(); c.moveTo(-r, -r * 0.2); c.lineTo(r, -r * 0.2); c.quadraticCurveTo(r, r * 0.6, 0, r * 0.6); c.quadraticCurveTo(-r, r * 0.6, -r, -r * 0.2); c.fill(); c.fillRect(-r * 0.7, r * 0.5, r * 0.15, r * 0.35); c.fillRect(r * 0.55, r * 0.5, r * 0.15, r * 0.35); circ(c, -r * 0.3, -r * 0.5, r * 0.18, color); circ(c, r * 0.1, -r * 0.65, r * 0.12, color); break;
      case 'shh': c.fillRect(-r * 0.1, -r * 0.8, r * 0.2, r * 1.6); ell(c, 0, r * 0.1, r * 0.55, r * 0.25, color); break;
      case 'radio': c.fillRect(-r * 0.8, -r * 0.3, r * 1.6, r * 1.0); P(); c.arc(0, -r * 0.3, r * 0.7, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); circ(c, -r * 0.35, r * 0.2, r * 0.25, '#333'); break;
      case 'sign': c.fillRect(-r * 0.9, -r * 0.7, r * 1.8, r * 0.9); c.fillRect(-r * 0.08, r * 0.2, r * 0.16, r * 0.8); break;
      case 'road': P(); c.moveTo(-r * 0.3, -r); c.lineTo(r * 0.3, -r); c.lineTo(r * 0.9, r); c.lineTo(-r * 0.9, r); c.fill(); c.fillStyle = '#222'; for (let i = 0; i < 3; i++) c.fillRect(-r * 0.06, -r * 0.8 + i * r * 0.6, r * 0.12, r * 0.35); break;
      case 'rocket': c.save(); c.rotate(0.6); P(); c.moveTo(0, -r); c.quadraticCurveTo(r * 0.5, -r * 0.3, r * 0.3, r * 0.6); c.lineTo(-r * 0.3, r * 0.6); c.quadraticCurveTo(-r * 0.5, -r * 0.3, 0, -r); c.fill(); c.restore(); break;
      case 'loom': circ(c, 0, -r * 0.3, r * 0.5, color); c.fillRect(-r * 0.8, r * 0.2, r * 1.6, r * 0.8); break;
      case 'tape': circ(c, -r * 0.45, 0, r * 0.4, color); circ(c, r * 0.45, 0, r * 0.4, color); c.fillRect(-r * 0.45, r * 0.3, r * 0.9, r * 0.12); break;
      case 'shield': P(); c.moveTo(0, -r); c.lineTo(r * 0.85, -r * 0.6); c.quadraticCurveTo(r * 0.8, r * 0.5, 0, r); c.quadraticCurveTo(-r * 0.8, r * 0.5, -r * 0.85, -r * 0.6); c.closePath(); c.fill(); break;
      case 'peanut': ell(c, 0, -r * 0.4, r * 0.4, r * 0.45, color); ell(c, 0, r * 0.4, r * 0.42, r * 0.5, color); break;
      case 'hammer': c.save(); c.rotate(-0.6); c.fillRect(-r * 0.6, -r * 0.8, r * 1.2, r * 0.45); c.fillRect(-r * 0.1, -r * 0.4, r * 0.2, r * 1.3); c.restore(); break;
      case 'sparkle': for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 4); c.fillRect(-r * 0.08, -r, r * 0.16, r * 2); c.restore(); } circ(c, 0, 0, r * 0.3, color); break;
      case 'sax': c.lineWidth = r * 0.28; P(); c.moveTo(r * 0.3, -r); c.lineTo(r * 0.3, r * 0.3); c.quadraticCurveTo(r * 0.3, r * 0.9, -r * 0.3, r * 0.7); c.stroke(); ell(c, -r * 0.45, r * 0.5, r * 0.35, r * 0.3, color); break;
      case 'brain': ell(c, 0, 0, r * 0.9, r * 0.7, color); c.strokeStyle = '#555'; c.lineWidth = r * 0.08; P(); c.moveTo(0, -r * 0.6); c.lineTo(0, r * 0.6); c.stroke(); break;
      case 'star': P(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.42 : r; c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); } c.fill(); break;
      case 'teflon': circ(c, -r * 0.15, 0, r * 0.7, color); c.fillRect(r * 0.4, -r * 0.1, r * 0.7, r * 0.2); circ(c, -r * 0.35, -r * 0.2, r * 0.15, 'rgba(0,0,0,0.25)'); break;
      case 'cone': P(); c.moveTo(-r * 0.4, -r * 0.1); c.lineTo(r * 0.4, -r * 0.1); c.lineTo(0, r); c.fill(); circ(c, 0, -r * 0.35, r * 0.42, '#ffb3c7'); break;
      default: circ(c, 0, 0, r * 0.6, color);
    }
    c.restore();
  }

  return { drawPlayer, drawHead, drawBall, drawLogo, drawPowerIcon, shade, ell, circ, rr };
})();
