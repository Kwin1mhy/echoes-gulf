/* app.js: the story. Modes run intro, listen, site, drill, night, end. */
{
const $ = id => document.getElementById(id), stage = $('stage'), cv = $('view'), X = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const { clamp } = Geo, store = { get(k) { try { return localStorage.getItem('echo-' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('echo-' + k, v); } catch {} } };
let lang = store.get('lang') === 'en' ? 'en' : 'th', T = TEXT[lang];
const WELLS = 3, BUILD = 573, MAXTILT = 1.18; // 573 m bend radius = 3° per 30 m of pipe
let W, H, dpr, seaY, bedY, mpp, u, g, wave, truth, seis, seen, seenX, base, cam = 1, camTo = 1;
let S; // state of one round

function fresh(seed) {
  g = Geo.make(seed);
  S = { mode: 'intro', seed, shots: [], ship: 0, moveTo: null, site: null, wells: [], bit: null, found: new Set(), n: 0, nTo: 0, open: 0, lit: 0, flow: 0, choice: null, d: 0, auto: false, aim: null, keys: 0, sparks: [], flash: 0, note: '', wait: 0, noteT: 0 };
}
const shotsMax = () => W < 760 ? 4 : 5, left = () => -W / 2 * mpp, sx = m => W / 2 + m / mpp, sy = z => bedY + z / mpp, mx = px => (px - W / 2) * mpp;
const make = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

function layout() {
  W = stage.clientWidth; H = stage.clientHeight; dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = W * dpr; cv.height = H * dpr; u = clamp(W / 1250, .62, 1.05);
  seaY = Math.round(W < 760 ? Math.max(222, H * .28) : Math.max(168, H * .25)); bedY = seaY + Math.round(clamp(H * .085, 50, 80)); mpp = Geo.DEPTH / (H - bedY);
  ground();
}
// Paint the three versions of the ground once: unheard, echo image, truth.
function ground() {
  const gh = H - bedY, q = Math.min(dpr, Math.sqrt(1.5e6 / (W * gh))), w = Math.round(W * q), h = Math.round(gh * q);
  truth = make(w, h); truth.getContext('2d').putImageData(Geo.paintTruth(g, left(), mpp / q, w, h), 0, 0);
  seis = make(w, h); seis.getContext('2d').putImageData(Geo.paintSeismic(g, left(), mpp / q, w, h), 0, 0);
  seen = make(w, h); seenX = seen.getContext('2d'); seenX.q = q; S.shots.forEach(s => s.r = 9999);
  base = make(w, h); const b = base.getContext('2d'); b.fillStyle = Art.grad(b, 0, h, '#3a1b52', '#2b1440'); b.fillRect(0, 0, w, h);
  b.fillStyle = '#7a4a90'; const s = 250 / mpp * q; for (let i = w / 2 % s; i < w; i += s) for (let j = s; j < h; j += s) b.fillRect(i - 1, j - 1, 2, 2);
  wave = new Wave(g, left(), W * mpp, (bedY - seaY) * mpp, Math.round(clamp(W / 3, 130, 440)));
}
// Each shot uncovers the echo image around it, as deep as the wave has gone.
function uncover() {
  const q = seenX.q, w = seen.width, h = seen.height, half = w / shotsMax() * .72;
  seenX.globalCompositeOperation = 'source-over'; seenX.clearRect(0, 0, w, h);
  for (const s of S.shots) {
    const cx = sx(s.x) * q, y = Math.min(h + 60, s.r / mpp * q); if (y <= 0) continue;
    const gr = seenX.createLinearGradient(cx - half, 0, cx + half, 0); gr.addColorStop(0, '#0000'); gr.addColorStop(.3, '#000'); gr.addColorStop(.7, '#000'); gr.addColorStop(1, '#0000');
    const deep = y >= h;
    seenX.fillStyle = gr; seenX.beginPath(); seenX.moveTo(cx - half, 0); seenX.lineTo(cx + half, 0); seenX.lineTo(cx + half, deep ? h : y * .8); if (!deep) seenX.quadraticCurveTo(cx, y * 1.2, cx - half, y * .8); else seenX.lineTo(cx - half, h); seenX.fill();
  }
  seenX.globalCompositeOperation = 'source-in'; seenX.drawImage(seis, 0, 0);
}

/* ---------- actions ---------- */
function go(mode) { S.mode = mode; ui(); }
function focusView() { cv.focus({ preventScroll: true }); }
function begin(auto) { Sound.start(); S.auto = auto; camTo = 0; go('listen'); focusView(); if (auto) S.wait = 1.4; }
function fire(m) {
  if (S.shots.length >= shotsMax() || S.shooting) return;
  S.moveTo = clamp(m, left() * .94, -left() * .94); S.shooting = { stage: 0 }; ui();
}
function bang() {
  const x = S.moveTo; wave.fire(x - left()); S.flash = 1; Sound.ping();
  // When does the front reach each boundary straight below? Those moments are the notes.
  const c = Geo.column(g, x), ev = [], tz = []; let t = (bedY - seaY) * mpp / 1500, prev = null, last = -1;
  for (let z = 0; z < Geo.DEPTH; z += 8) {
    const s = Geo.sample(c, z), k = s.kind === 3 ? 0 : s.kind, id = s.layer + '|' + k; t += 8 / Geo.velocity(g, s, z); tz.push(t);
    if (prev !== null && id !== prev) ev.push({ t, z, x, kind: k, layer: s.layer }); prev = id;
  }
  S.notes = ev.filter(e => { if (e.kind === 0 && e.t - last < .09) return false; last = e.t; return true; });
  S.tz = tz; const shot = { x, r: 0 }; S.shots.push(shot); S.shooting = { stage: 1, shot }; ui();
}
function place(m) { S.site = clamp(m, left() * .86, -left() * .86); S.mode = 'drill'; newWell(); }
function newWell() {
  S.bit = { x: S.site + (S.wells.length - 1) * 16, z: 0, a: 0, md: 0, go: false }; S.wells.push({ pts: [[S.bit.x, 0]], hits: [] });
  S.aim = S.target = null; S.keys = 0; S.note = ''; S.last = 0; if (S.auto) S.wait = .7; ui();
}
function spud() { if (S.bit && !S.bit.go) { S.bit.go = true; Sound.start(); Sound.drill(true); ui(); } }
function endWell() {
  const b = S.bit, w = S.wells[S.wells.length - 1]; if (!b) return;
  w.pts.push([b.x, b.z]); Sound.drill(false); S.bit = null;
  if (S.wells.length < WELLS) return newWell();
  S.mode = 'night'; S.note = ''; S.wait = 5.2; S.nTo = 1; S.res = result(); ui();
}
const gasX = q => Geo.planeX(g.faults[q.f], q.base) - g.faults[q.f].s * q.w * .42, gasZ = q => q.base - q.h * .45;
const visibleGas = () => g.gas.filter(q => S.found.has(q.id) || Math.abs(gasX(q)) < W / 2 * mpp);
function result() {
  let m3 = 0; for (const q of g.gas) if (S.found.has(q.id)) m3 += Geo.volume(q);
  const MJ = m3 * 36, kwh = MJ / 3.6 * .55; // 55% efficient plant
  return { bcf: m3 / 28.317e6, homes: kwh / 3000, co2: MJ * .0561 / 1e9, hits: S.found.size, total: visibleGas().length };
}

/* ---------- autoplay ---------- */
function bestSite() {
  let best = 0, bs = -1;
  for (let m = left() * .8; m < -left() * .8; m += 60) {
    let s = 0; for (const q of g.gas) { const d = Math.abs(gasX(q) - m); if (Math.abs(gasX(q)) < -left() && d < gasZ(q) * .75) s += 1 / (1 + d / 700); }
    if (s > bs) { bs = s; best = m; }
  }
  return best;
}
function autoAim() {
  const b = S.bit; if (S.target && (S.found.has(S.target.id) || b.z > gasZ(S.target) - 5)) S.target = null;
  if (!S.target) {
    let cs = 1e9;
    for (const q of g.gas) {
      if (S.found.has(q.id) || Math.abs(gasX(q)) > -left()) continue; const dx = gasX(q) - b.x, dz = gasZ(q) - b.z; if (dz < 120) continue;
      const a = Math.atan2(dx, dz); if (Math.abs(a) > 1 || Math.abs(a - b.a) * BUILD * 1.3 > dz) continue;
      const s = dz + Math.abs(dx) * 1.3; if (s < cs) { cs = s; S.target = q; }
    }
  }
  S.aim = S.target ? [gasX(S.target), gasZ(S.target)] : null;
}

/* ---------- time ---------- */
// Tilt the driller is asking for, from position (x, z) with tilt a.
function wanted(x, z, a) {
  if (S.keys) return S.keys * MAXTILT; if (!S.aim) return a;
  const dx = S.aim[0] - x, dz = S.aim[1] - z; if (dz < 60 && Math.abs(dx) < 160) return a;
  return clamp(Math.atan2(dx, Math.max(40, dz)), -MAXTILT, MAXTILT);
}
function drillStep(dt) {
  const b = S.bit, w = S.wells[S.wells.length - 1]; let ds = 175 * dt * (S.auto ? 1.35 : 1); if (S.auto) autoAim();
  while (ds > 0) {
    const s = Math.min(5, ds); ds -= s;
    b.a += clamp(wanted(b.x, b.z, b.a) - b.a, -s / BUILD, s / BUILD); b.x += Math.sin(b.a) * s; b.z += Math.cos(b.a) * s; b.md += s;
    const r = Geo.at(g, b.x, b.z);
    if (r.kind === 1 && !S.found.has(r.id)) { S.found.add(r.id); w.hits.push([b.x, b.z]); Sound.gas(); note(T.hitGas); burst(b.x, b.z, 26, '#a9ffe2'); }
    if (r.kind === 2 && S.last !== 2) { note(T.hitCoal); Sound.key(-9, .3); burst(b.x, b.z, 9, '#1f0d31'); }
    if (r.layer !== S.layer) { S.layer = r.layer; Sound.key(Math.round(6 - r.layer * 1.5), .1); }
    S.last = r.kind;
    const p = w.pts[w.pts.length - 1]; if ((b.x - p[0]) ** 2 + (b.z - p[1]) ** 2 > 350) w.pts.push([b.x, b.z]);
    if (b.z > Geo.DEPTH - 90 || Math.abs(b.x) > -left() + 20 || b.md > 5200) { endWell(); return; }
  }
  readout();
}
function burst(x, z, n, c) { if (calm) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, v = 20 + Math.random() * 90; S.sparks.push({ x: sx(x), y: sy(z), vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, c }); } }
function note(s) { S.note = s; S.noteT = 2.6; $('say').textContent = s; }

function listenStep(dt) {
  if (S.moveTo != null) { const d = S.moveTo - S.ship, v = Math.max(700, Math.abs(d) * 3.4) * dt; S.ship += clamp(d, -v, v); if (S.shooting?.stage === 0 && Math.abs(d) < 6) bang(); }
  if (S.shooting?.stage !== 1) return;
  wave.run(dt); const now = wave.t - 1.2 / wave.freq, k = S.tz.findIndex(v => v > now); S.shooting.shot.r = k < 0 ? 9999 : k * 8; uncover();
  while (S.notes.length && S.notes[0].t < now) {
    const e = S.notes.shift(); if (e.kind === 1) { Sound.key(11, .4); Sound.key(14, .22, .07); } else if (e.kind === 2) Sound.key(4, .3); else Sound.key(Math.round(8 - e.layer * 1.6), .24);
    S.sparks.push({ ring: 1, x: sx(e.x), y: sy(e.z), l: 1, c: e.kind === 1 ? '#a9ffe2' : '#ffd9b0' });
  }
  trace(); if (!wave.on) { S.shooting = null; ui(); if (S.auto) S.wait = .5; }
}
function tick(dt) {
  cam += (camTo - cam) * (calm ? 1 : 1 - Math.exp(-dt * 3.2)); S.n += clamp(S.nTo - S.n, -dt / 2.6, dt / 2.6); S.flash = Math.max(0, S.flash - dt * 1.6);
  if (S.wait > 0) { S.wait -= dt; if (S.wait <= 0) waited(); }
  if (S.noteT > 0) { S.noteT -= dt; if (S.noteT <= 0) { S.note = ''; ui(); } }
  if (S.mode === 'listen') listenStep(dt);
  if (S.mode === 'drill' && S.bit?.go) drillStep(dt);
  if (S.mode === 'night') { S.open = Math.min(1, S.open + dt / 2.4); S.flow = Math.min(1, S.flow + dt / 4.5); if (S.flow > .55) S.lit = Math.min(1, S.lit + dt / 1.8); }
  if (S.choice) S.d = Math.min(1, S.d + dt / 5);
  S.sparks = S.sparks.filter(p => (p.l -= dt * 1.2) > 0); for (const p of S.sparks) if (!p.ring) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .97; p.vy *= .97; }
}
function waited() {
  if (S.mode === 'night') { S.shown = true; ui(); return; } if (!S.auto) return;
  if (S.mode === 'listen') { const n = shotsMax() - 1, i = S.shots.length; if (i < n) fire(left() * (1 - 2 * (i + .5) / n) * .95); else { go('site'); S.wait = 1.6; } }
  else if (S.mode === 'site') place(bestSite());
  else if (S.mode === 'drill') spud();
}

/* ---------- drawing ---------- */
function draw(t) {
  const at = calm ? 0 : t, off = cam * H * (W < 760 ? .27 : .25), gh = H - bedY;
  const paint = c => X.drawImage(c, 0, bedY - 3, W, gh + 3);
  X.setTransform(dpr, 0, 0, dpr, 0, 0); X.save(); X.translate(0, off);
  Art.sky(X, W, -off, seaY, S.n, at, S.res?.hits ? S.lit * clamp(.12 + S.res.homes / 2.6e6, 0, .95) : 0);
  const reef = S.choice === 'C' ? S.d : 0; Art.sea(X, W, seaY, bedY, S.n, at, reef, reef ? sx(S.site) : 0);
  X.save(); X.beginPath(); X.moveTo(0, H + 2); for (let i = 0; i <= W + 16; i += 16) X.lineTo(i, bedY + Math.sin(i * .021) * 2.2 - 1); X.lineTo(W, H + 2); X.clip();
  if (cam > .02) { paint(truth); if (S.mode !== 'intro') { X.globalAlpha = 1 - cam; paint(base); X.globalAlpha = 1; } } else paint(base);
  if (S.shots.length) paint(seen);
  if (S.open > 0) { X.save(); X.beginPath(); X.arc(sx(S.site), bedY, S.open ** 1.6 * Math.hypot(W, gh) * 1.05, 0, 7); X.clip(); paint(truth); X.restore(); }
  else if (S.wells.length) { // cores: true rock shows along each well
    X.save(); X.beginPath(); for (const w of S.wells) for (const p of w.pts) { X.moveTo(sx(p[0]) + 13, sy(p[1])); X.arc(sx(p[0]), sy(p[1]), 13, 0, 7); } X.clip(); paint(truth); X.restore();
  }
  if (S.n > 0) { X.fillStyle = '#1a0f3a'; X.globalAlpha = S.n * .13; X.fillRect(0, bedY - 4, W, gh + 4); X.globalAlpha = 1; }
  X.restore();
  if (S.mode !== 'intro') scale();
  if (wave.on) X.drawImage(wave.draw(), 0, seaY, W, wave.nz * wave.dx / mpp);
  S.wells.forEach((w, i) => Art.well(X, [[sx(w.pts[0][0]), S.choice && S.d > .3 ? bedY : seaY], ...w.pts.map(p => [sx(p[0]), sy(p[1])]), ...(S.bit && i === S.wells.length - 1 ? [[sx(S.bit.x), sy(S.bit.z)]] : [])], W < 760 ? 3 : 4, w.hits.map(p => [sx(p[0]), sy(p[1])])));
  if (S.open > .5) for (const q of visibleGas()) if (!S.found.has(q.id)) { X.setLineDash([4, 4]); X.strokeStyle = '#fff'; X.lineWidth = 1.6; X.beginPath(); X.ellipse(sx(gasX(q)), sy(gasZ(q)), q.w * .62 / mpp, 15, 0, 0, 7); X.stroke(); X.setLineDash([]); }
  if (S.mode === 'intro') Art.ship(X, W * .42, seaY, u * 1.25, at, 0); else if (S.site == null) Art.ship(X, sx(S.ship), seaY, u, at, S.flash);
  if (S.site != null) platforms(at); else if (S.mode === 'site' && S.hover != null) Art.platform(X, clamp(S.hover, 0, W), seaY, bedY, u, 0, { alpha: .6 });
  if (S.bit) bit(at);
  for (const p of S.sparks) {
    X.globalAlpha = p.l; X.beginPath();
    if (p.ring) { const r = (1 - p.l) * 70 + 4; X.strokeStyle = p.c; X.lineWidth = 2.5; X.ellipse(p.x, p.y, r, r * .28, 0, 0, 7); X.stroke(); } else { X.fillStyle = p.c; X.arc(p.x, p.y, 3 * p.l + .6, 0, 7); X.fill(); }
  }
  X.globalAlpha = 1; X.restore();
}
function platforms(t) {
  const px = sx(S.site), d = S.d, ease = v => Geo.smooth(0, 1, clamp(v, 0, 1)), A = S.choice === 'A', C = S.choice === 'C';
  if (!S.choice) { if (S.mode === 'night' && S.res.hits) pipe(t, px); Art.platform(X, px, seaY, bedY, u, S.n, { t, flare: S.mode === 'night' ? .7 : 0 }); return; }
  const dir = px > W * .5 ? -1 : 1, bx = dir * W * (A ? .34 : 1.2), slide = ease((d - .22) / .5), up = ease(d / .2) * 24 * (A ? 1 - ease((d - .75) / .2) : 1);
  if (A) Art.platform(X, px + bx, seaY, bedY, u, S.n, { deck: 0, alpha: ease(d / .25) });
  if (d < .97) Art.barge(X, px + bx * slide + (A ? dir * W * .9 * ease((d - .8) / .2) : 0), seaY + 6, u);
  Art.platform(X, px, seaY, bedY, u, S.n, { t, deck: 0, jacket: C ? 1 : 1 - ease((d - .45) / .4), cut: C ? ease((d - .2) / .4) : 0, coral: C ? ease((d - .4) / .6) : 0 });
  Art.platform(X, px, seaY, bedY, u, S.n, { t, jacket: 0, dx: bx * slide, lift: up });
}
function bit(t) {
  const b = S.bit; let { x, z, a } = b;
  if (b.go) { X.fillStyle = '#fff'; for (let i = 1; i < 40; i++) { a += clamp(wanted(x, z, a) - a, -22 / BUILD, 22 / BUILD); x += Math.sin(a) * 22; z += Math.cos(a) * 22; if (i % 3 === 0) { X.globalAlpha = .85 * (1 - i / 40); X.beginPath(); X.arc(sx(x), sy(z), 1.8, 0, 7); X.fill(); } } X.globalAlpha = 1; }
  X.save(); X.translate(sx(b.x), sy(b.z)); X.rotate(-b.a); X.fillStyle = '#a9ffe2'; X.globalAlpha = .28; X.beginPath(); X.arc(0, 2, 15 + 2 * Math.sin(t * 12), 0, 7); X.fill(); X.globalAlpha = 1;
  X.fillStyle = '#ff6a55'; X.strokeStyle = '#fff'; X.lineWidth = 2; X.beginPath(); X.moveTo(-6, -7); X.lineTo(6, -7); X.lineTo(7, 2); X.lineTo(0, 10); X.lineTo(-7, 2); X.closePath(); X.fill(); X.stroke(); X.restore();
}
function scale() {
  X.font = '500 13px Anuphan,sans-serif'; X.fillStyle = '#fff1dc'; X.textBaseline = 'middle'; X.shadowColor = '#1f0d31'; X.shadowBlur = 4;
  for (let k = 1; k <= 3; k++) { const y = sy(k * 1000); X.fillRect(0, y - 1, 12, 2); X.fillText(`${k},000 ${T.m}`, 17, y); } X.shadowBlur = 0;
}
// Gas travelling up the wells and along the seabed to shore
function pipe(t, px) {
  const y = bedY - 2, L = W - px, dot = (x, y) => { X.beginPath(); X.arc(x, y, 3, 0, 7); X.fill(); };
  Art.line(X, [[px, y], [W + 10, y]], 5, '#1f0d31'); Art.line(X, [[px, y], [W + 10, y]], 2.6, '#fff1dc'); X.fillStyle = '#a9ffe2';
  for (let i = 0; i < 26; i++) { const f = (i / 26 + t * .16) % 1; if (f < (S.flow - .3) * 1.6) dot(px + f * L, y); }
  for (const w of S.wells) if (w.hits.length) {
    const deepest = w.hits[w.hits.length - 1][1]; let n = w.pts.findIndex(p => p[1] >= deepest); if (n < 0) n = w.pts.length - 1;
    for (let i = 0; i < 16; i++) { const f = 1 - (i / 16 + t * .22) % 1; if (f > 1 - S.flow * 2.5) { const p = w.pts[Math.floor(f * n)]; dot(sx(p[0]), sy(p[1])); } }
  }
}
function trace() {
  const c = $('trace'), w = c.clientWidth, h = c.clientHeight; if (!w) return; if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
  const x = c.getContext('2d'), total = 3.6 / wave.dt, tr = wave.trace; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h); x.strokeStyle = '#a9ffe2'; x.lineWidth = 1.5; x.beginPath();
  tr.forEach((v, i) => { const y = h / 2 - clamp(v * 2.5 * (1 + i / total * 12), -1, 1) * h * .46; i ? x.lineTo(i / total * w, y) : x.moveTo(0, y); }); x.stroke();
}

/* ---------- words and buttons ---------- */
const num = n => Math.round(n).toLocaleString('en-US'), nice = n => num(+n.toPrecision(2));
const btn = (id, label, main) => `<button id="${id}"${main ? ' class="main"' : ''}>${label}</button>`;
const dots = (on, all) => `<span class="count" role="img" aria-label="${on}/${all}">${Array.from({ length: all }, (_, i) => `<i class="${i < on ? '' : 'off'}"></i>`).join('')}</span>`;
function readout() {
  const b = S.bit; if (!b) return; const v = [`${num(b.z)} ${T.m}`, `${Math.round(Math.abs(b.a) * 57.3)}°`, `${Math.round(Geo.temperature(b.z))} °C`, S.found.size];
  $('read').querySelectorAll('dd').forEach((e, i) => e.textContent = v[i]);
}
function ui() {
  const m = S.mode, max = shotsMax(), n = max - S.shots.length, busy = !!S.shooting, r = S.res, c = S.choice; stage.className = m + (S.nTo ? ' dark' : '');
  let h = '', p = '', a = '', q = '';
  if (m === 'listen') { h = T.listenH; p = busy ? T.waitP : S.shots.length ? T.moreP : T.listenP; a = dots(n, max) + (S.shots.length > 1 && !busy && !S.auto ? btn('toSite', T.toSite, 1) : ''); }
  if (m === 'site') { h = T.siteH; p = T.siteP; }
  if (m === 'drill') { h = T.drillH(S.wells.length); p = S.note || (!S.bit?.go && S.wells.length > 1 ? T.readyP : T.drillP); if (!S.auto) a = S.bit?.go ? btn('stopWell', T.stop) : btn('spud', T.drillGo, 1); }
  if (m === 'night') { h = r.hits ? T.nightH : T.dryH; p = r.hits ? T.nightP : T.dryP; }
  if (m === 'end') { h = c ? T['done' + c] : T.endH; p = T.endHud; }
  if (m === 'night' && S.shown) q = r.hits
    ? `<h3>${T.resH}</h3><div class="big">${nice(r.homes)}</div><p>${T.homes}</p><dl><dt>${T.hits}</dt><dd>${r.hits} ${T.of} ${r.total}</dd><dt>${T.gasVol}</dt><dd>${r.bcf.toFixed(1)} ${T.bcf}</dd><dt>${T.co2}</dt><dd>${r.co2.toFixed(2)} ${T.mt}</dd></dl><p>${T.resNote}</p><div class="row">${btn('next', T.next, 1)}${btn('retry', T.retry)}</div>`
    : `<h3>${T.dryH}</h3><p>${T.dryP}</p><div class="row">${btn('retry', T.retry, 1)}${btn('fresh', T.fresh)}</div>`;
  if (m === 'end') q = c
    ? `<h3>${T['done' + c]}</h3><p>${T['done' + c + 'p']}</p><div class="row">${btn('make', T.make, 1)}${btn('fresh', T.fresh)}${btn('retry', T.retry)}</div>`
    : `<h3>${T.endH}</h3><p>${T.endP}</p><div class="pick">${['A', 'B', 'C'].map(k => `<button data-pick="${k}"><b>${T[k]}</b>${T[k + 'p']}</button>`).join('')}</div>`;
  $('step').textContent = h; if ($('say').textContent !== p) $('say').textContent = p; $('acts').innerHTML = a;
  $('scope').hidden = m !== 'listen' || !S.shots.length; $('read').hidden = m !== 'drill';
  if (m === 'drill') { $('read').innerHTML = [T.depth, T.angle, T.temp, T.found].map(k => `<dt>${k}</dt><dd></dd>`).join(''); readout(); }
  if (S.panel !== q) { $('panel').innerHTML = S.panel = q; } $('panel').hidden = !q;
}
function words() {
  T = TEXT[lang]; document.documentElement.lang = lang; stage.setAttribute('aria-label', T.title); document.querySelectorAll('[data-t]').forEach(e => { e.textContent = T[e.dataset.t]; });
  $('lang').textContent = lang === 'th' ? 'EN' : 'ไทย'; $('lang').setAttribute('aria-label', lang === 'th' ? 'Switch to English' : 'เปลี่ยนเป็นภาษาไทย'); if ($('mute').getAttribute('aria-pressed') === 'true') $('mute').textContent = T.soundOff;
  const li = a => a.map(s => `<li>${s}</li>`).join(''); $('reals').innerHTML = li(T.reals); $('simples').innerHTML = li(T.simples);
  $('crew').innerHTML = T.crew.map(c => `<li><span>${c[0]}</span><b>${c[1]}</b><p>${c[2]}</p></li>`).join(''); $('facts').innerHTML = T.facts.map(f => `<div><b>${f[0]}</b><p>${f[1]}</p></div>`).join('');
  $('srcs').innerHTML = T.srcs.map((s, i) => `<li><a href="${LINKS[i]}" target="_blank" rel="noopener">${s}</a></li>`).join(''); ui();
}
function restart(seed) { Sound.drill(false); fresh(seed); ground(); cam = camTo = 0; go('listen'); }
const newSeed = () => 1 + Math.floor(Math.random() * 9998);

/* ---------- poster ---------- */
async function poster() {
  const w = 1240, h = 1754, c = make(w, h), x = c.getContext('2d'), top = 500, bed = 590, gh = 960, m = Geo.DEPTH / gh, r = S.res, x0 = S.site - w / 2 * m, PX = v => (v - x0) / m, PY = z => bed + z / m, reef = S.choice === 'C';
  try { await Promise.all(['64px Chonburi', '600 28px Anuphan', '400 24px Anuphan'].map(f => document.fonts.load(f, 'กA'))); } catch {}
  Art.sky(x, w, 0, top, .15, 3, 0); Art.sea(x, w, top, bed, .1, 3, reef ? 1 : 0, reef ? w / 2 : 0);
  x.putImageData(Geo.paintTruth(g, x0, m, w, gh), 0, bed);
  for (const k of S.wells) Art.well(x, [[PX(k.pts[0][0]), reef ? bed : top], ...k.pts.map(p => [PX(p[0]), PY(p[1])])], 7, k.hits.map(p => [PX(p[0]), PY(p[1])]));
  Art.platform(x, w / 2, top, bed, 1.9, 0, { deck: reef ? 0 : 1, coral: reef ? 1 : 0, cut: reef ? 1 : 0 });
  const y = bed + gh; x.fillStyle = '#2b1440'; x.fillRect(0, y, w, h); x.fillStyle = '#0b4a52'; x.textBaseline = 'alphabetic';
  const fit = (s, size, min) => { do x.font = `${size -= 2}px Chonburi,serif`; while (size > min && x.measureText(s).width > w - 140); };
  fit(T.title, 190, 40); x.fillText(T.title, 64, 212); x.font = '600 30px Anuphan,sans-serif'; x.fillText(`${T.plot} ${S.seed}`, 72, 280);
  const name = $('who').value.trim(); x.fillStyle = '#a9ffe2'; if (name) { const s = `${T.pBy} ${name}`; fit(s, 50, 20); x.fillText(s, 70, y + 74); }
  x.fillStyle = '#fff1dc'; x.font = '600 30px Anuphan,sans-serif'; x.fillText(T.pLine(r.hits, nice(r.homes)), 70, y + (name ? 126 : 92)); x.font = '400 22px Anuphan,sans-serif'; x.fillText(T.pFoot, 70, y + (name ? 170 : 140));
  $('pimg').alt = T.posterP; $('pimg').src = c.toDataURL('image/jpeg', .93); return c;
}
async function save() {
  const c = await poster(), blob = await new Promise(r => c.toBlob(r, 'image/png')), filename = `echoes-map-${S.seed}.png`;
  try {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click();
    $('pmsg').textContent = T.saved;
  } catch { $('pmsg').textContent = T.noSave; }
}

/* ---------- input ---------- */
const pt = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const steer = e => { const [x, y] = pt(e); S.aim = [mx(x), (y - bedY) * mpp]; S.keys = 0; };
let down = false;
cv.addEventListener('pointermove', e => { S.hover = pt(e)[0]; if (S.mode === 'drill' && !S.auto && (down || e.pointerType === 'mouse')) steer(e); });
cv.addEventListener('pointerdown', e => { if (S.mode === 'drill' && !S.auto) { down = true; steer(e); spud(); } });
addEventListener('pointerup', () => down = false); addEventListener('pointercancel', () => down = false);
cv.addEventListener('click', e => { if (S.auto) return; const m = mx(pt(e)[0]); if (S.mode === 'listen') { Sound.start(); fire(m); } else if (S.mode === 'site') place(m); });
cv.addEventListener('keydown', e => {
  if (S.auto) return; const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
  if (d && S.mode === 'drill') { S.keys = d; e.preventDefault(); }
  else if (d && S.mode === 'site') { S.hover = clamp((S.hover ?? W / 2) + d * 12, W * .07, W * .93); e.preventDefault(); }
  else if (d && S.mode === 'listen' && !S.shooting) { S.ship = S.moveTo = clamp(S.ship + d * 120, left() * .9, -left() * .9); e.preventDefault(); }
  else if ((e.key === 'Enter' || e.key === ' ') && S.mode !== 'intro') { e.preventDefault(); if (e.repeat) return; if (S.mode === 'listen') fire(S.ship); else if (S.mode === 'site') place(mx(S.hover ?? W / 2)); else spud(); }
});
cv.addEventListener('keyup', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { S.keys = 0; S.aim = null; } });
const press = {
  go: () => begin(false), demo: () => begin(true), toSite() { S.hover = W / 2; go('site'); focusView(); }, spud() { spud(); focusView(); }, stopWell() { endWell(); focusView(); },
  next() { S.mode = 'end'; S.nTo = S.lit = 0; ui(); }, retry() { restart(S.seed); focusView(); }, fresh() { restart(newSeed()); focusView(); },
  make: () => { $('pmsg').textContent = ''; poster().then(() => $('poster').showModal()); },
  lang() { lang = lang === 'th' ? 'en' : 'th'; store.set('lang', lang); words(); },
  mute(b) { const m = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', m); b.textContent = m ? T.soundOff : T.soundOn; Sound.mute(m); }
};
stage.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.pick) { S.choice = b.dataset.pick; S.d = calm ? 1 : 0; ui(); } else press[b.id]?.(b); });
let redo; $('who').value = store.get('name') || ''; $('who').addEventListener('input', () => { store.set('name', $('who').value); clearTimeout(redo); redo = setTimeout(poster, 350); });
$('save').onclick = save; $('shut').onclick = () => $('poster').close(); $('again').onclick = e => { e.preventDefault(); stage.scrollIntoView(); };

/* ---------- start ---------- */
fresh(2027); layout(); words();
let rs; new ResizeObserver(() => {
  if (stage.clientWidth === W && Math.abs(stage.clientHeight - H) < 2) return; clearTimeout(rs);
  rs = setTimeout(() => { if (S.shooting) { S.shooting = null; if (S.auto) S.wait = .5; } layout(); uncover(); ui(); }, 160);
}).observe(stage);
let vis = true, last = 0, clock = 0; const hum = () => { if (!vis || document.hidden) Sound.drill(false); else if (S.bit?.go) Sound.drill(true); };
new IntersectionObserver(e => { vis = e[0].isIntersecting; hum(); }).observe(stage); document.addEventListener('visibilitychange', hum);
const loop = now => { const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (vis && !loop.hold) { clock += dt; tick(dt); draw(clock); } requestAnimationFrame(loop); };
requestAnimationFrame(loop);
// For testing in the console: Echo.hold(true) then Echo.step(seconds)
window.Echo = { get state() { return S; }, get wave() { return wave; }, get ground() { return g; }, hold(v) { loop.hold = v; }, step(sec) { for (let i = Math.round(sec / .04); i--;) { clock += .04; tick(.04); } draw(clock); }, restart };
}
