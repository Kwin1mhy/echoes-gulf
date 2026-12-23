/* geo.js: the ground. One seed gives one repeatable cross-section, measured in metres.
   x = 0 is the middle of the map; z = depth below the seabed. */
const Geo = (() => {
  const DEPTH = 3500;
  // Unfaulted depth of the top of each layer.
  const TOPS = [0, 240, 520, 860, 1220, 1600, 2010, 2440, 2880, 3260];
  // Shallow and cool to deep and hot.
  const COLORS = [[255, 224, 178], [255, 196, 138], [255, 160, 112], [247, 122, 98], [230, 86, 92],
    [203, 60, 98], [165, 45, 106], [124, 36, 104], [86, 29, 91], [58, 22, 74]];

  function rng(seed) {
    let a = (seed * 2654435761) >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  function make(seed) {
    const r = rng(seed), g = { seed, faults: [], gas: [], coal: [], wet: [] };
    g.waves = TOPS.map((_, i) => ({ a: 8 + i * 7, l: 1500 + r() * 1300, p: r() * 6.3, a2: 4 + i * 2.5, l2: 520 + r() * 300, p2: r() * 6.3 }));
    // Each layer has its own hardness, so each boundary reflects sound differently.
    g.hard = TOPS.map((_, i) => (i % 2 ? 1 : -1) * (.022 + r() * .03));
    for (let i = -7; i < 7; i++) {
      const s = r() < .5 ? 1 : -1;
      g.faults.push({ x: (i + .5) * 1240 + (r() - .5) * 300, s, tan: Math.tan((66 + r() * 7) * Math.PI / 180), throw: 60 + r() * 85, tip: 450 + r() * 450 });
    }
    // Gas is trapped on the raised side of a fault, where rock across the fault seals it in.
    g.faults.forEach((f, i) => {
      const n = 3, slot = (3020 - 1230) / n;
      for (let k = 0; k < n; k++) {
        if (Math.abs(f.x) > 1400 && r() < .22) continue;
        g.gas.push({ id: g.gas.length, f: i, base: 1260 + slot * (k + .25 + r() * .65), w: 330 + r() * 330, h: 34 + r() * 30 });
      }
    });
    for (let x = -8000; x < 8000; x += 620 + r() * 700) g.coal.push({ x0: x, x1: x + 800 + r() * 900, z: 1050 + r() * 1650, h: 13 });
    for (let i = 0; i < 260; i++) g.wet.push({ x: (r() - .5) * 16000, z: 200 + Math.pow(r(), .8) * 2950, w: 50 + r() * 190, h: 10 + r() * 22 });
    return g;
  }

  const planeX = (f, z) => f.x + f.s * (z - 2000) / f.tan;
  const planeZ = (f, x) => 2000 + f.s * (x - f.x) * f.tan;

  // Everything that is constant along one vertical line, so a whole column is cheap to sample.
  function column(g, x) {
    const tops = TOPS.map((d, i) => i ? d + g.waves[i].a * Math.sin(x / g.waves[i].l * 6.283 + g.waves[i].p) + g.waves[i].a2 * Math.sin(x / g.waves[i].l2 * 6.283 + g.waves[i].p2) : 0);
    const faults = [];
    for (const f of g.faults) { const zc = planeZ(f, x); if (zc > f.tip && zc < 8000) faults.push({ zc, tip: f.tip, t: f.throw, cos: 1 / Math.sqrt(1 + f.tan * f.tan) }); }
    const gas = g.gas.filter(q => { const d = g.faults[q.f].s * (planeX(g.faults[q.f], q.base) - x); return d > -30 && d < q.w + 30; });
    const coal = g.coal.filter(c => x > c.x0 && x < c.x1);
    const wet = g.wet.filter(c => Math.abs(x - c.x) < c.w);
    return { g, x, tops, faults, gas, coal, wet };
  }

  // Undo fault movement: depth this rock had before the faults slipped.
  function restore(c, z) {
    let o = z;
    for (const f of c.faults) if (z > f.tip && z < f.zc) o -= f.t * smooth(f.tip, f.tip + 900, z) * Math.exp(-(((f.zc - z) / 1500) ** 2)); // movement fades away from the fault
    return o;
  }

  // kind: 0 shale, 1 gas sand, 2 coal, 3 water sand
  const out = { kind: 0, layer: 0, z0: 0, below: 0, id: -1, t: 0 };
  function sample(c, z) {
    const z0 = restore(c, z); let i = c.tops.length - 1;
    while (i > 0 && c.tops[i] > z0) i--;
    out.layer = i; out.z0 = z0; out.below = z0 - c.tops[i]; out.kind = 0; out.id = -1; out.t = 0;
    for (const q of c.gas) {
      if (z > q.base || z < q.base - q.h) continue;
      const f = c.g.faults[q.f], d = f.s * (planeX(f, z) - c.x);
      if (d <= 0 || d >= q.w) continue;
      const top = q.base - q.h * Math.sqrt(1 - (d / q.w) ** 2);
      if (z >= top) { out.kind = 1; out.id = q.id; out.t = (z - top) / (q.base - top + 1); return out; }
    }
    for (const q of c.coal) {
      const e = Math.min(c.x - q.x0, q.x1 - c.x) / 200, h = q.h * Math.min(1, e);
      if (Math.abs(z0 - q.z - 9 * Math.sin(c.x / 330)) < h / 2) { out.kind = 2; return out; }
    }
    for (const q of c.wet) {
      const u = (c.x - q.x) / q.w, k = z0 - q.z; // channel: flat top, curved base
      if (k > 0 && k < q.h * (1 - u * u)) { out.kind = 3; out.t = k / q.h; return out; }
    }
    return out;
  }
  const at = (g, x, z) => ({ ...sample(column(g, x), z) });

  // Speed of sound, m/s, and acoustic impedance (Gardner's relation for density).
  function velocity(g, s, z) {
    const v = (1750 + .66 * z) * (1 + g.hard[s.layer]);
    return s.kind === 1 ? v * .74 : s.kind === 2 ? v * .66 : s.kind === 3 ? v * 1.05 : v;
  }
  function impedance(g, s, z) {
    const v = velocity(g, s, z), beds = 1 + .011 * Math.sin(s.z0 * .061 + s.layer * 2) + .009 * Math.sin(s.z0 * .117 + 1);
    return v * 310 * Math.pow(v, .25) * (s.kind === 1 ? .9 : s.kind === 2 ? .7 : 1) * beds;
  }

  const temperature = z => 28 + z * .05; // model assumption: 5 °C per 100 m
  const porosity = z => clamp(.30 - (z - 900) / 2100 * .17, .1, .32);

  // Recoverable gas, standard m³: volume × net sand × porosity × gas saturation × expansion × recovery.
  function volume(q) {
    const area = q.w * q.w * 1.4 * .7, P = .4 + q.base * .0101, T = temperature(q.base) + 273;
    const expansion = (P / .101) * (288 / T) / .92;
    return area * q.h * .5 * porosity(q.base) * .6 * expansion * .7;
  }

  const hash = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };

  // Full-colour section: what is really down there.
  function paintTruth(g, x0, mpp, w, h) {
    const img = new ImageData(w, h), d = img.data;
    for (let i = 0; i < w; i++) {
      const c = column(g, x0 + i * mpp);
      for (let j = 0; j < h; j++) {
        const z = j * mpp, s = sample(c, z), p = (j * w + i) * 4, C = COLORS[s.layer];
        let m = 1 + .045 * Math.sin(s.z0 * .075 + s.layer) + .035 * Math.sin(s.z0 * .19 + 2 * Math.sin(c.x / 700));
        m *= 1 - .34 * Math.exp(-s.below / 34) * (s.layer ? 1 : 0); // cut-paper shadow under each boundary
        m += (hash(i, j) - .5) * .07;
        let R = C[0] * m, G = C[1] * m, B = C[2] * m;
        if (s.kind === 3) { const k = .34 - s.t * .2; R += (255 - R) * k; G += (236 - G) * k; B += (205 - B) * k; }
        else if (s.kind === 2) { R = 34 + m * 8; G = 14; B = 40; }
        else if (s.kind === 1) { const k = s.t; R = 214 - 120 * k; G = 255 - 25 * k; B = 226 - 28 * k; }
        if (s.kind !== 1) for (const f of c.faults) if (z > f.tip) {
          const n = Math.abs(z - f.zc) * f.cos / mpp;
          if (n < 1.6) { const k = .62 * (1 - n / 1.6) * smooth(f.tip, f.tip + 300, z); R *= 1 - k; G *= 1 - k; B *= 1 - k; }
        }
        d[p] = R; d[p + 1] = G; d[p + 2] = B; d[p + 3] = 255;
      }
    }
    return img;
  }

  // Seismic image: reflectivity of the same ground, convolved with a Ricker wavelet.
  function paintSeismic(g, x0, mpp, w, h) {
    const img = new ImageData(w, h), d = img.data, dz = mpp, half = Math.ceil(95 / dz), ker = [];
    for (let k = -half; k <= half; k++) { const u = (k * dz / 34) ** 2; ker.push((1 - 2 * u) * Math.exp(-u)); }
    const refl = new Float32Array(h + 2 * half + 2);
    for (let i = 0; i < w; i++) {
      const c = column(g, x0 + i * mpp); let prev = 0; refl.fill(0);
      for (let j = 0; j < h; j++) {
        const Z = impedance(g, sample(c, j * dz), j * dz);
        refl[j + half] = j ? (Z - prev) / (Z + prev) : .06; prev = Z;
      }
      for (let j = 0; j < h; j++) {
        let a = 0; for (let k = 0; k < ker.length; k++) a += refl[j + k] * ker[k];
        a = a * (8.5 - 2.5 * j / h) + (hash(i >> 1, j >> 1) - .5) * .13;
        const p = (j * w + i) * 4, m = Math.min(1, Math.abs(a) ** .85), hot = a > 0;
        const T = hot ? [255, 142, 104] : [120, 240, 206];
        d[p] = 52 + (T[0] - 52) * m; d[p + 1] = 24 + (T[1] - 24) * m; d[p + 2] = 74 + (T[2] - 74) * m; d[p + 3] = 255;
      }
    }
    return img;
  }

  return { DEPTH, COLORS, make, column, sample, at, velocity, planeX, temperature, porosity, volume, paintTruth, paintSeismic, clamp, smooth, rng };
})();
