/* sound.js: every rock boundary is a xylophone key.
   Tuned to seven equal steps per octave, the usual description of Thai classical tuning. */
const Sound = (() => {
  let ac, out, wet, on = true, hum;
  function start() {
    if (ac) { ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); out = ac.createGain(); out.gain.value = on ? .8 : 0;
    const comp = ac.createDynamicsCompressor(); out.connect(comp); comp.connect(ac.destination);
    const len = ac.sampleRate * 2.2, b = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    const rev = ac.createConvolver(); rev.buffer = b; wet = ac.createGain(); wet.gain.value = .32; wet.connect(rev); rev.connect(out);
  }
  function tone(f, v, dur, type = 'sine', when = 0) {
    if (!ac) return; const t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .004);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g); g.connect(out); g.connect(wet); o.start(t); o.stop(t + dur + .05);
  }
  const pitch = n => 196 * Math.pow(2, n / 7);
  function key(n, v = .3, when = 0) { const f = pitch(n); tone(f, v, .9, 'sine', when); tone(f * 3.93, v * .28, .16, 'sine', when); tone(f * 9.2, v * .1, .05, 'sine', when); }
  function ping() {
    if (!ac) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(34, t + .35);
    g.gain.setValueAtTime(.9, t); g.gain.exponentialRampToValueAtTime(.001, t + .7); o.connect(g); g.connect(out); g.connect(wet); o.start(t); o.stop(t + .8);
  }
  function gas() { [7, 9, 11, 14].forEach((n, i) => key(n, .34, i * .075)); }
  function drill(go) {
    if (!ac) return;
    if (go && !hum) { const o = ac.createOscillator(), l = ac.createOscillator(), m = ac.createGain(), g = ac.createGain(), f = ac.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.value = 48; l.frequency.value = 7; m.gain.value = 5; l.connect(m); m.connect(o.frequency);
      f.type = 'lowpass'; f.frequency.value = 190; g.gain.value = .13; o.connect(f); f.connect(g); g.connect(out); o.start(); l.start(); hum = { o, l, g }; }
    if (!go && hum) { hum.g.gain.setTargetAtTime(0, ac.currentTime, .1); hum.o.stop(ac.currentTime + .6); hum.l.stop(ac.currentTime + .6); hum = null; }
  }
  function mute(m) { on = !m; if (out) out.gain.setTargetAtTime(on ? .8 : 0, ac.currentTime, .03); }
  return { start, key, ping, gas, drill, mute };
})();
