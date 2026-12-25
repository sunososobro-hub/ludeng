/* Every sound is made here, no files: engine, stream, rain on the roof, splashes, radio. */
(function (G) {
  G.createSound = function () {
    let a = null, n = {};
    const set = (p, v, t = .08) => p.setTargetAtTime(v, a.currentTime, t);
    return {
      get context() { return a; },
      start() {
        if (a) { a.resume?.(); return; }
        const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { a = new C(); } catch { a = null; return; }
        const out = a.createDynamicsCompressor(); n.master = a.createGain(); n.master.gain.value = .8; n.mask = a.createBiquadFilter(); n.mask.type = 'lowpass'; n.mask.frequency.value = 20000; n.near = a.createGain(); n.near.connect(out); n.master.connect(n.mask); n.mask.connect(out); out.connect(a.destination);
        const len = a.sampleRate * 3, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; n.buf = buf;
        const hiss = (type, f, q) => { const s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(); s.buffer = buf; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b); b.connect(g); g.connect(n.master); s.start(0, Math.random() * 2); return { b, g }; };
        n.rain = hiss('highpass', 2600, .4); n.roof = hiss('bandpass', 750, .8); n.river = hiss('lowpass', 900, .5); n.riffle = hiss('bandpass', 1500, .5);
        n.lp = a.createBiquadFilter(); n.lp.type = 'lowpass'; n.lp.frequency.value = 320; n.eng = a.createGain(); n.eng.gain.value = 0; n.lp.connect(n.eng); n.eng.connect(n.master);
        n.osc = [[1, 'sawtooth', .5], [.5, 'square', .32], [1.51, 'triangle', .3]].map(([k, type, v]) => { const o = a.createOscillator(), g = a.createGain(); o.type = type; g.gain.value = v; o.connect(g); g.connect(n.lp); o.start(); return { o, k }; });
        set(n.rain.g.gain, .035, .5); set(n.roof.g.gain, .05, .5);
      },
      /** speed m/s, gas 0..1, depth of water at the truck, riffle 0..1 nearby, flood 0..1, dead */
      update({ speed, gas, depth, riffle, flood, dead }) {
        if (!a) return; const cough = flood > .12 && !dead ? (Math.random() < flood * .5 ? .25 : 1) : 1, f = dead ? 12 : (31 + speed * 6 + gas * 13) * (cough < 1 ? .7 : 1);
        for (const { o, k } of n.osc) set(o.frequency, f * k, dead ? .5 : .07); set(n.eng.gain, dead ? 0 : (.15 + gas * .10) * cough, dead ? .35 : .03); set(n.lp.frequency, 260 + gas * 330 + speed * 25);
        set(n.river.g.gain, .05 + Math.min(.16, depth * .14)); set(n.riffle.g.gain, .012 + riffle * .07 + Math.min(.12, depth > .03 ? speed * .035 : 0));
      },
      burst(v = .3, f = 700, t = .5) { if (!a) return; const s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(); s.buffer = n.buf; b.type = 'lowpass'; b.frequency.value = f; g.gain.setValueAtTime(v, a.currentTime); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + t); s.connect(b); b.connect(g); g.connect(n.master); s.start(0, Math.random() * 2, t); },
      /** 1 = under water, or too cold to hear: only the heart is left */
      muffle(k) { if (!a || Math.abs(k - (n.k || 0)) < .01) return; n.k = k; set(n.mask.frequency, 20000 * Math.pow(.009, k), .06); set(n.master.gain, .8 - k * .35, .06); },
      heart() { if (!a) return; for (const [w, v] of [[0, .55], [.22, .35]]) { const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + w; o.frequency.setValueAtTime(68, t); o.frequency.exponentialRampToValueAtTime(36, t + .14); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + .22); o.connect(g); g.connect(n.near); o.start(t); o.stop(t + .24); } },
      breath(v, t) { if (!a) return; const s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(), c = a.currentTime; s.buffer = n.buf; b.type = 'bandpass'; b.Q.value = 1.4; b.frequency.setValueAtTime(700, c); b.frequency.linearRampToValueAtTime(1900, c + t * .8); g.gain.setValueAtTime(0, c); g.gain.linearRampToValueAtTime(v * .5, c + t * .4); g.gain.linearRampToValueAtTime(0, c + t); s.connect(b); b.connect(g); g.connect(n.master); s.start(0, Math.random() * 2, t); },
      radio() { if (!a) return; for (const [w, f] of [[0, 1250], [.09, 950]]) { const o = a.createOscillator(), g = a.createGain(); o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(.022, a.currentTime + w); g.gain.exponentialRampToValueAtTime(.0005, a.currentTime + w + .07); o.connect(g); g.connect(n.master); o.start(a.currentTime + w); o.stop(a.currentTime + w + .08); } this.burst(.05, 2600, .22); },
    };
  };
})(globalThis);
