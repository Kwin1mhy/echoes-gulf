/* art.js: everything above the seabed. n = 0 day, .5 dusk, 1 night. */
const Art = (() => {
  const { clamp } = Geo, mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)), css = c => `rgb(${c})`;
  const key3 = (a, b, c, n) => css(n < .5 ? mix(a, b, n * 2) : mix(b, c, n * 2 - 1));
  const grad = (x, y0, y1, ...s) => { const g = x.createLinearGradient(0, y0, 0, y1); s.forEach((c, i) => g.addColorStop(i / (s.length - 1), c)); return g; };
  const poly = (x, pts, fill) => { x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.closePath(); x.fillStyle = fill; x.fill(); };
  const line = (x, pts, w, c) => { x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(...p) : x.moveTo(...p)); x.lineWidth = w; x.strokeStyle = c; x.stroke(); };
  const rnd = Geo.rng(77), stars = Array.from({ length: 90 }, () => [rnd(), rnd() * .9, .5 + rnd() * 1.2]);
  const blocks = Array.from({ length: 34 }, (_, i) => ({ x: i / 34 + rnd() * .012, w: .018 + rnd() * .016, h: .25 + .75 * Math.pow(rnd(), 1.6) * Math.sin((i + 2) / 37 * 3.14) }));
  const sunX = W => W * (W < 760 ? .76 : .72);

  const moonX = W => W * (W < 760 ? .2 : .68);

  function sky(x, W, top, seaY, n, t, lit) {
    const H = seaY - top;
    x.save(); x.beginPath(); x.rect(0, top, W, H + 1); x.clip();
    x.fillStyle = grad(x, top, seaY, key3([169, 226, 219], [116, 92, 150], [20, 24, 62], n), key3([222, 243, 218], [244, 140, 128], [58, 42, 98], n), key3([255, 236, 196], [255, 204, 140], [142, 74, 116], n));
    x.fillRect(0, top, W, H + 2);
    if (n > .5) {
      x.fillStyle = '#fff6e0';
      for (const s of stars) { x.globalAlpha = (n - .5) * 1.7 * (.6 + .4 * Math.sin(t * 1.3 + s[0] * 40)); x.beginPath(); x.arc(s[0] * W, top + s[1] * H * .8, s[2], 0, 7); x.fill(); }
      x.globalAlpha = 1;
    }
    // The sun sinks as night comes; the moon replaces it.
    const R = clamp(W * .075, 44, 104), sx = sunX(W), sy = seaY - R * .72 + n * R * 2.6;
    x.fillStyle = grad(x, sy - R, sy + R, key3([255, 180, 110], [255, 120, 96], [240, 90, 100], n), key3([255, 128, 100], [246, 84, 100], [200, 60, 110], n));
    x.beginPath(); x.arc(sx, sy, R, 0, 7); x.fill();
    if (n > .6) {
      const mo = moonX(W), my = seaY - H * (W < 760 ? .3 : .68) * (n - .6) / .4, r = R * .34;
      x.fillStyle = '#ffeed0'; x.beginPath(); x.arc(mo, my, r, .9, 5.2); x.quadraticCurveTo(mo - r * .5, my - r * .1, mo + r * Math.cos(.9), my + r * Math.sin(.9)); x.fill();
    }
    for (let i = 0; i < 5; i++) {
      const u = clamp(W / 1200, .5, 1.1) * (1 + (i % 3) * .35), cx = ((i * .27 + .12 + t * .0016 * (1 + i % 2)) % 1.3 - .15) * W, cy = seaY - H * (.2 + (i * .37 % .5));
      x.fillStyle = key3([255, 252, 240], [255, 178, 150], [84, 60, 116], n); x.globalAlpha = .82;
      x.beginPath(); x.moveTo(cx - 62 * u, cy); x.bezierCurveTo(cx - 60 * u, cy - 17 * u, cx - 34 * u, cy - 18 * u, cx - 28 * u, cy - 16 * u); x.bezierCurveTo(cx - 20 * u, cy - 38 * u, cx + 16 * u, cy - 36 * u, cx + 20 * u, cy - 18 * u); x.bezierCurveTo(cx + 40 * u, cy - 24 * u, cx + 62 * u, cy - 12 * u, cx + 66 * u, cy); x.closePath(); x.fill(); x.globalAlpha = 1;
    }
    // Coast and city
    const B = Math.min(H, 230);
    x.fillStyle = key3([150, 205, 196], [170, 100, 130], [48, 34, 84], n); x.beginPath(); x.moveTo(W * .42, seaY + 1);
    x.bezierCurveTo(W * .52, seaY - 4, W * .56, seaY - B * .12, W * .64, seaY - B * .1); x.bezierCurveTo(W * .74, seaY - B * .08, W * .78, seaY - B * .24, W * .87, seaY - B * .2); x.bezierCurveTo(W * .93, seaY - B * .18, W * .97, seaY - B * .12, W, seaY - B * .13); x.lineTo(W, seaY + 1); x.fill();
    const bc = key3([110, 180, 176], [128, 70, 116], [30, 22, 62], n), bh = Math.min(B * .3, 74), x0 = W * .66, span = W * .34;
    blocks.forEach((b, i) => {
      const bx = x0 + b.x * span, bw = b.w * span, h = b.h * bh; x.fillStyle = bc; x.fillRect(bx, seaY - h, bw, h + 1);
      if (lit > 0 && n > .4) {
        const sz = Math.max(1.4, bw / 5);
        for (let a = 0; a < 3; a++) for (let c = 0; c < h / (sz * 2.1) - 1; c++) {
          const q = Math.abs(Math.sin(i * 91.7 + a * 37.3 + c * 17.1));
          if (q < lit) { x.fillStyle = q < lit * .3 ? '#a9ffe2' : '#ffd98a'; x.fillRect(bx + sz * .7 + a * sz * 1.4, seaY - h + sz + c * sz * 2.1, sz, sz * 1.2); }
        }
      }
    });
    x.restore();
  }

  function sea(x, W, seaY, bedY, n, t, fish, reef) {
    const d = bedY - seaY;
    x.fillStyle = grad(x, seaY, bedY, key3([38, 160, 158], [96, 90, 140], [30, 52, 98], n), key3([8, 88, 104], [48, 40, 96], [18, 22, 62], n)); x.fillRect(0, seaY, W, d + 14);
    const day = [[52, 178, 172], [20, 136, 142], [10, 106, 120]], dusk = [[132, 98, 144], [98, 70, 130], [70, 52, 112]], night = [[40, 66, 116], [30, 48, 96], [22, 34, 80]];
    for (let k = 0; k < 3; k++) {
      x.beginPath(); x.moveTo(0, bedY + 6); const y = seaY + d * (.02 + k * .24);
      for (let i = 0; i <= W + 12; i += 12) x.lineTo(i, y + Math.sin(i * (.017 - k * .004) + t * (1 - k * .25) + k * 2) * (2.4 + k));
      x.lineTo(W, bedY + 6); x.closePath(); x.fillStyle = key3(day[k], dusk[k], night[k], n); x.globalAlpha = .75; x.fill(); x.globalAlpha = 1;
    }
    x.fillStyle = key3([255, 214, 160], [255, 150, 120], [255, 226, 180], n);
    for (let i = 0; i < 9; i++) { const w = (60 - i * 5) * clamp(W / 1200, .5, 1) * (1 + .3 * Math.sin(t * 1.7 + i * 2)); x.globalAlpha = .5 - i * .05; x.fillRect((n > .7 ? moonX(W) : sunX(W)) - w / 2 + Math.sin(i * 5) * 8, seaY + 3 + i * d * .06, w, 2); }
    x.globalAlpha = 1;
    const count = 7 + (reef ? Math.round(14 * fish) : 0);
    for (let i = 0; i < count; i++) {
      const home = reef && i > 6, s = i % 2 ? 1 : -1, z = 4 + i % 3;
      const px = home ? reef + Math.sin(t * .5 + i * 1.9) * (26 + i * 3) : (((i * .173 + t * .006 * s * (1 + i % 3 * .4)) % 1) + 1) % 1 * W;
      const py = seaY + d * (.42 + .4 * Math.abs(Math.sin(i * 7.3))) + Math.sin(t + i) * 2, dir = home ? Math.sign(Math.cos(t * .5 + i * 1.9)) || 1 : s;
      x.fillStyle = i % 3 ? key3([190, 240, 222], [255, 190, 170], [120, 150, 190], n) : key3([255, 178, 130], [255, 150, 120], [190, 120, 150], n);
      x.beginPath(); x.ellipse(px, py, z, z * .45, 0, 0, 7); x.fill(); poly(x, [[px - dir * z * .7, py], [px - dir * z * 1.7, py - z * .5], [px - dir * z * 1.7, py + z * .5]], x.fillStyle);
    }
  }

  function ship(x, px, y, u, t, fired) {
    x.save(); x.translate(px, y + Math.sin(t * 1.4) * 1.5); x.rotate(Math.sin(t * 1.1) * .012); x.scale(u, u);
    // Streamer: the cable of underwater microphones
    line(x, [[-46, 2], [-60, 7], [-190, 9]], 1.4, '#0c3a45');
    for (let i = 0; i < 6; i++) { x.fillStyle = '#ffb27a'; x.beginPath(); x.arc(-74 - i * 22, 7.6 + i * .3, 2.4, 0, 7); x.fill(); }
    x.beginPath(); x.moveTo(-52, -13); x.lineTo(44, -13); x.quadraticCurveTo(56, -14, 68, -21); x.quadraticCurveTo(60, 2, 46, 8); x.lineTo(-46, 8); x.closePath(); x.fillStyle = '#f0604f'; x.fill();
    x.save(); x.clip(); x.fillStyle = '#8e2350'; x.fillRect(-60, 1, 140, 9); x.fillStyle = '#fff1dc'; x.fillRect(-60, -13, 140, 2.6); x.restore();
    poly(x, [[-9, -13], [-8, -46], [1, -46], [2, -13]], '#0e6f78');
    poly(x, [[-4, -13], [-4, -31], [30, -31], [35, -13]], '#fff6e6'); poly(x, [[-4, -13], [-4, -31], [6, -31], [6, -13]], '#e2cdbb');
    poly(x, [[4, -31], [4, -43], [24, -43], [29, -31]], '#fff6e6'); x.fillStyle = '#0c4a58'; x.fillRect(12, -40, 13, 5); for (let i = 0; i < 3; i++) x.fillRect(11 + i * 7, -26, 4, 4);
    line(x, [[14, -43], [14, -60]], 1.6, '#0c3a45'); line(x, [[9, -54], [19, -54]], 1.4, '#0c3a45');
    line(x, [[-40, -13], [-40, -33], [-54, -22]], 2.4, '#ffb27a');
    if (fired > 0) { x.strokeStyle = '#fff'; for (let i = 0; i < 3; i++) { x.globalAlpha = fired; x.lineWidth = 2; x.beginPath(); x.arc(0, 10, (1 - fired) * 60 + i * 9, .2, 2.94); x.stroke(); } }
    x.restore();
  }

  function platform(x, px, seaY, bedY, u, n, o = {}) {
    const { lift = 0, dx = 0, jacket = 1, coral = 0, cut = 0, flare = 0, t = 0, deck = 1, alpha = 1 } = o;
    x.save(); x.lineCap = 'round';
    if (jacket > 0) {
      const a = seaY - 13 * u, half = y => (22 + 13 * (y - a) / (bedY - a)) * u, L = y => px - half(y), R = y => px + half(y), C = n > .5 ? '#d99a86' : '#ffd08f', rows = 4;
      x.globalAlpha = alpha * jacket; x.save(); if (cut) { x.beginPath(); x.rect(px - 99 * u, a - 9 + (seaY + (bedY - seaY) * .22 - a + 9) * cut, 198 * u, bedY); x.clip(); } // reefed legs are cut below the waves
      for (let i = 0; i < rows; i++) { const y0 = a + (bedY - a) * i / rows, y1 = a + (bedY - a) * (i + 1) / rows; line(x, [[L(y0), y0], [R(y1), y1]], 1.8 * u, C); line(x, [[R(y0), y0], [L(y1), y1]], 1.8 * u, C); line(x, [[L(y1), y1], [R(y1), y1]], 1.8 * u, C); }
      line(x, [[L(a), a], [L(bedY), bedY]], 4.2 * u, C); line(x, [[R(a), a], [R(bedY), bedY]], 4.2 * u, C);
      if (coral > 0) {
        const K = ['#ff7d6b', '#ffc36b', '#ff9ec0', '#a9ffe2', '#e85a9a'];
        for (let i = 0; i < 26; i++) { const y = seaY + (bedY - seaY) * (.3 + .7 * ((i * .37) % 1)), ex = px + (i % 2 ? 1 : -1) * half(y) * (i % 5 ? 1 : .3), r = (2.4 + i % 4 * 1.3) * coral * Math.max(.8, u); x.fillStyle = K[i % 5]; x.beginPath(); for (let k = 0; k < 5; k++) { const X = ex + Math.cos(k * 1.26) * r, Y = y + Math.sin(k * 1.26) * r; x.moveTo(X, Y); x.arc(X, Y, r * .8, 0, 7); } x.fill(); }
      }
      x.restore();
    }
    if (deck > 0) {
      x.translate(px + dx, seaY - 13 * u - lift); x.scale(u, u); x.globalAlpha = alpha * deck;
      const Y = n > .5 ? ['#d08a5e', '#9a5560', '#6a3a62'] : ['#ffc04d', '#ef8f3c', '#c4603e'];
      x.fillStyle = Y[2]; x.fillRect(-40, -7, 80, 7); x.fillStyle = Y[0]; x.fillRect(-40, -9, 80, 3);
      for (let i = -34; i <= 34; i += 17) line(x, [[i, -9], [i, -30]], 2.6, Y[1]); for (let i = -34; i < 34; i += 17) line(x, [[i, -30], [i + 17, -9]], 1.4, Y[1]);
      x.fillStyle = '#fff1dc'; x.fillRect(-30, -26, 15, 17); x.fillStyle = '#0e7c84'; x.fillRect(-10, -22, 18, 13); x.beginPath(); x.arc(17, -17, 7.5, 0, 7); x.fillStyle = '#f0604f'; x.fill();
      x.fillStyle = Y[2]; x.fillRect(-46, -36, 92, 6); x.fillStyle = Y[0]; x.fillRect(-46, -38, 92, 3);
      x.fillStyle = '#fff6e6'; x.fillRect(-42, -56, 26, 18); x.fillStyle = '#e2cdbb'; x.fillRect(-42, -56, 7, 18); x.fillStyle = n > .45 ? '#ffe08a' : '#0c4a58'; for (let i = 0; i < 6; i++) x.fillRect(-32 + i % 3 * 5, -53 + (i > 2) * 7, 3, 3.6);
      poly(x, [[-52, -60], [-14, -60], [-18, -56], [-48, -56]], '#0e7c84'); // helideck
      // Drilling derrick
      line(x, [[-5, -38], [2, -92]], 2, '#f0604f'); line(x, [[13, -38], [6, -92]], 2, '#f0604f');
      for (let i = 0; i < 5; i++) { const a = i / 5, b = (i + 1) / 5; line(x, [[-5 + 7 * a, -38 - 54 * a], [13 - 7 * b, -38 - 54 * b]], 1.2, '#f0604f'); line(x, [[13 - 7 * a, -38 - 54 * a], [-5 + 7 * b, -38 - 54 * b]], 1.2, '#f0604f'); }
      x.fillStyle = '#fff1dc'; x.fillRect(0, -95, 8, 4);
      line(x, [[28, -38], [28, -55], [56, -76]], 2.6, Y[0]); line(x, [[56, -76], [56, -58]], 1, '#0c3a45'); // crane
      line(x, [[44, -34], [78, -58]], 2.2, Y[1]); // flare boom
      if (flare > 0) { const f = flare * (1 + .15 * Math.sin(t * 13)); x.fillStyle = '#ff8a5c'; x.beginPath(); x.moveTo(75, -57); x.quadraticCurveTo(68, -70, 80 + 3 * Math.sin(t * 9), -60 - 24 * f); x.quadraticCurveTo(90, -68, 81, -57); x.fill(); x.fillStyle = '#fff0b0'; x.beginPath(); x.ellipse(78, -62, 2.6, 5 * f, 0, 0, 7); x.fill(); }
      if (n > .45) for (const p of [[-46, -39], [46, -39], [4, -97], [-40, -10], [40, -10], [56, -78]]) { x.fillStyle = '#ffe9a8'; x.globalAlpha = alpha * deck * .3; x.beginPath(); x.arc(p[0], p[1], 5, 0, 7); x.fill(); x.globalAlpha = alpha * deck; x.beginPath(); x.arc(p[0], p[1], 1.7, 0, 7); x.fill(); }
    }
    x.restore();
  }

  function barge(x, px, y, u) {
    x.save(); x.translate(px, y); x.scale(u, u); x.beginPath(); x.moveTo(-74, -8); x.lineTo(74, -8); x.lineTo(64, 9); x.lineTo(-64, 9); x.closePath(); x.fillStyle = '#7a1f52'; x.fill(); x.fillStyle = '#fff1dc'; x.fillRect(-74, -10, 148, 3); x.restore();
  }

  function well(x, pts, w, hits) {
    if (pts.length < 2) return; x.lineJoin = x.lineCap = 'round';
    line(x, pts, w + 3.4, '#1f0d31cc'); line(x, pts, w, '#fff6e6');
    for (const h of hits) { x.strokeStyle = '#fff'; x.fillStyle = '#12a58a'; x.lineWidth = 2; x.beginPath(); x.arc(h[0], h[1], w * 1.7 + 2, 0, 7); x.fill(); x.stroke(); }
  }
  return { sky, sea, ship, platform, barge, well, line, grad };
})();
