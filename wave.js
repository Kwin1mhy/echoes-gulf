/* wave.js: a live 2-D acoustic wave solver.
   d²p/dt² = c² ∇²p, second-order finite differences, one step per dt. */
class Wave {
  constructor(g, x0, width, waterM, nx) {
    this.nx = nx; this.dx = width / nx; this.water = waterM;
    this.nz = Math.ceil((waterM + Geo.DEPTH) / this.dx);
    const n = nx * this.nz; this.p = new Float32Array(n); this.q = new Float32Array(n);
    this.k = new Float32Array(n); this.damp = new Float32Array(n);
    let cmax = 0; const c = new Float32Array(n), edge = 22;
    for (let i = 0; i < nx; i++) {
      const col = Geo.column(g, x0 + (i + .5) * this.dx);
      for (let j = 0; j < this.nz; j++) {
        const z = (j + .5) * this.dx - waterM, v = z < 0 ? 1500 : Geo.velocity(g, Geo.sample(col, z), z);
        c[j * nx + i] = v; if (v > cmax) cmax = v;
        const e = Math.max(0, edge - i, edge - (nx - 1 - i), edge - (this.nz - 1 - j)) / edge;
        this.damp[j * nx + i] = 1 - .11 * e * e; // soft borders swallow the wave
      }
    }
    this.dt = .6 * this.dx / cmax;
    for (let i = 0; i < n; i++) this.k[i] = (c[i] * this.dt / this.dx) ** 2;
    this.c = c; this.freq = 1650 / (8.5 * this.dx); // about 8 cells per wavelength
    this.cv = document.createElement('canvas'); this.cv.width = nx; this.cv.height = this.nz;
    this.cx = this.cv.getContext('2d'); this.img = this.cx.createImageData(nx, this.nz);
    this.on = false; this.t = 0; this.trace = [];
  }
  fire(xm) { // xm: metres from the left edge
    this.p.fill(0); this.q.fill(0); this.t = 0; this.trace = []; this.on = true;
    this.src = Math.min(this.nx - 3, Math.max(2, Math.round(xm / this.dx - .5)));
  }
  step() {
    const { p, q, k, damp, nx, nz } = this;
    for (let j = 1; j < nz - 1; j++) for (let i = j * nx + 1, e = (j + 1) * nx - 1; i < e; i++)
      q[i] = (2 * p[i] - q[i] + k[i] * (p[i - 1] + p[i + 1] + p[i - nx] + p[i + nx] - 4 * p[i])) * damp[i];
    for (let i = 0, n = p.length; i < n; i++) p[i] *= damp[i];
    this.p = q; this.q = p; this.t += this.dt;
    const a = (Math.PI * this.freq * (this.t - 1.2 / this.freq)) ** 2;
    if (this.t < 2.6 / this.freq) this.p[2 * nx + this.src] += (1 - 2 * a) * Math.exp(-a);
    this.trace.push(this.p[3 * nx + Math.min(nx - 2, this.src + 6)]);
  }
  run(sec) { // advance by real seconds: the sound moves at its true speed
    let n = Math.min(26, Math.round(sec / this.dt)); while (n-- > 0) this.step();
    if (this.t > 3.6) this.on = false;
  }
  draw() {
    const d = this.img.data, p = this.p, gain = .9 * (1 + this.t * .8), fade = Math.min(1, (3.6 - this.t) * 1.6);
    for (let i = 0, o = 0; i < p.length; i++, o += 4) {
      const v = p[i] * gain, a = Math.min(1, Math.pow(Math.abs(v), .62)) * fade; // the power lifts faint echoes
      if (v > 0) { d[o] = 255; d[o + 1] = 250; d[o + 2] = 225; } else { d[o] = 90; d[o + 1] = 235; d[o + 2] = 205; }
      d[o + 3] = a > .045 ? a * 240 : 0;
    }
    this.cx.putImageData(this.img, 0, 0); return this.cv;
  }
}
