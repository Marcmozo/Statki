// Efekty dźwiękowe gry: składane z szumu, filtrów i pogłosu w Web Audio, bez plików z nagraniami.
// Każdy efekt jest raz renderowany do bufora, potem tylko odtwarzany.
const Sfx = (() => {
  const SR = 44100, rand = (a, b) => a + Math.random() * (b - a);
  let ctx = null, on = true, ready = null;
  const buf = {};

  // --- cegiełki ---
  function noise(c, dur, brown) {
    const b = c.createBuffer(1, Math.ceil(SR * dur), SR), d = b.getChannelData(0);
    let l = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      if (brown) { l = (l + .02 * w) / 1.02; d[i] = l * 3.5; } else d[i] = w;
    }
    const s = c.createBufferSource(); s.buffer = b; return s;
  }
  // punkty [czas, wartość]; przejścia wykładnicze
  function env(p, t0, pts) {
    p.setValueAtTime(Math.max(pts[0][1], 1e-4), t0 + pts[0][0]);
    for (const [t, v] of pts.slice(1)) p.exponentialRampToValueAtTime(Math.max(v, 1e-4), t0 + t);
  }
  function drive(c, k) {
    const s = c.createWaveShaper(), n = 1024, a = new Float32Array(n);
    for (let i = 0; i < n; i++) a[i] = Math.tanh((i / (n - 1) * 2 - 1) * k);
    s.curve = a; return s;
  }
  // warstwa szumu: filtr i głośność zmienne w czasie
  function layer(c, out, { t = 0, dur, brown, type = 'lowpass', q = .7, f, g, k, pan = 0 }) {
    const s = noise(c, dur, brown), fl = c.createBiquadFilter(), v = c.createGain(), p = c.createStereoPanner();
    fl.type = type; fl.Q.value = q; env(fl.frequency, t, f); env(v.gain, t, g); p.pan.value = pan;
    s.connect(fl);
    if (k) { const d = drive(c, k); fl.connect(d); d.connect(v); } else fl.connect(v);
    v.connect(p); p.connect(out); s.start(t);
  }
  function thump(c, out, t, from, to, dur, vol) {
    const o = c.createOscillator(), g = c.createGain(), d = drive(c, 2.5);
    o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur * .7);
    env(g.gain, t, [[0, 1e-4], [.006, vol], [dur, 1e-4]]);
    o.connect(d); d.connect(g); g.connect(out); o.start(t); o.stop(t + dur);
  }
  function blast(c, out, t, size) {
    layer(c, out, { t, dur: .12, type: 'highpass', f: [[0, 1200], [.12, 500]], g: [[0, .9], [.12, 1e-4]] });
    layer(c, out, { t, dur: 1.9 * size, k: 3, f: [[0, 5200], [.12, 1800], [.6, 520], [1.9 * size, 110]], g: [[0, 1e-4], [.008, 1], [.25, .5], [1.9 * size, 1e-4]] });
    layer(c, out, { t, dur: 2.3 * size, brown: true, k: 4, f: [[0, 900], [2.3 * size, 90]], g: [[0, 1e-4], [.03, 1], [.5, .55], [2.3 * size, 1e-4]] });
    thump(c, out, t, 130, 32, .8 * size, .9);
    // odłamki
    for (let i = 0; i < 26 * size; i++) {
      const a = t + .12 + Math.pow(Math.random(), 1.6) * 1.3 * size, d = rand(.015, .07), f = rand(500, 2600);
      layer(c, out, { t: a, dur: d, type: 'bandpass', q: 1.2, pan: rand(-.8, .8), f: [[0, f], [d, f * .6]], g: [[0, rand(.1, .4)], [d, 1e-4]] });
    }
  }
  // pęcherze powietrza pod wodą: krótkie, niskie, gasnące drgania
  function bubbles(c, out, t, dur, count, vol) {
    for (let i = 0; i < count; i++) {
      const a = t + Math.random() * dur, f = rand(110, 480), d = rand(.04, .13), o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner();
      o.frequency.setValueAtTime(f, a); o.frequency.linearRampToValueAtTime(f * rand(1.1, 1.5), a + d);
      env(g.gain, a, [[0, 1e-4], [.006, vol * rand(.3, 1) * (1 - (a - t) / dur * .7)], [d, 1e-4]]);
      p.pan.value = rand(-.6, .6); o.connect(g); g.connect(p); p.connect(out); o.start(a); o.stop(a + d);
    }
  }
  function whoosh(c, out, t, dur, peak, f, vol) {
    layer(c, out, { t, dur, type: 'bandpass', q: .8, f, g: [[0, 1e-4], [dur * peak, vol], [dur, 1e-4]] });
    // drżenie powietrza za pociskiem
    const s = noise(c, dur, true), m = noise(c, dur, true), depth = c.createGain(), v = c.createGain(), e = c.createGain(), k = drive(c, 5);
    depth.gain.value = 2.2; v.gain.value = .5; m.connect(depth); depth.connect(v.gain);
    env(e.gain, t, [[0, 1e-4], [dur * peak, vol * .8], [dur, 1e-4]]);
    s.connect(k); k.connect(v); v.connect(e); e.connect(out); s.start(t); m.start(t);
  }

  // --- efekty ---
  const FX = {
    // obrót działa: zębatki, pomruk napędu i ciężkie zaryglowanie
    aim: [1, .1, (c, o) => {
      layer(c, o, { dur: .56, brown: true, k: 4, f: [[0, 260], [.3, 480], [.56, 240]], g: [[0, 1e-4], [.06, .3], [.48, .26], [.56, 1e-4]] });
      for (let i = 0; i < 9; i++) {
        const a = .02 + .52 * Math.pow(i / 9, .85), f = rand(850, 1150);
        layer(c, o, { t: a, dur: .03, type: 'bandpass', q: 3, f: [[0, f], [.03, f * .7]], g: [[0, .75], [.03, 1e-4]] });
        layer(c, o, { t: a, dur: .04, type: 'bandpass', q: 2, f: [[0, 380], [.04, 260]], g: [[0, .7], [.04, 1e-4]] });
      }
      thump(c, o, .57, 170, 62, .16, .36);   // zaryglowanie ciszej niż w pierwszej wersji
      layer(c, o, { t: .57, dur: .14, type: 'bandpass', q: 2, k: 2, f: [[0, 1500], [.14, 380]], g: [[0, .4], [.14, 1e-4]] });
      layer(c, o, { t: .64, dur: .07, type: 'bandpass', q: 3, f: [[0, 900], [.07, 500]], g: [[0, .22], [.07, 1e-4]] });
    }],
    // wystrzał z działa i pocisk oddalający się w stronę rywala
    launch: [1.7, .22, (c, o) => {
      layer(c, o, { dur: .5, k: 3, f: [[0, 3800], [.1, 1100], [.5, 140]], g: [[0, 1e-4], [.005, 1], [.12, .5], [.5, 1e-4]] });
      thump(c, o, 0, 150, 42, .4, .8);
      whoosh(c, o, .04, 1.15, .22, [[0, 700], [.25, 1500], [1.15, 380]], .75);
    }],
    // daleki wystrzał i pocisk nadlatujący
    incoming: [1.5, .3, (c, o) => {
      layer(c, o, { dur: .5, brown: true, k: 3, f: [[0, 700], [.5, 120]], g: [[0, 1e-4], [.02, .5], [.5, 1e-4]] });
      whoosh(c, o, .08, 1.02, .88, [[0, 320], [.85, 1300], [1.02, 700]], .95);
    }],
    hit: [3.2, .28, (c, o) => blast(c, o, 0, 1)],
    miss: [2.4, .2, (c, o) => {
      thump(c, o, 0, 110, 45, .3, .6);
      layer(c, o, { dur: .35, k: 2, f: [[0, 1600], [.35, 260]], g: [[0, 1e-4], [.01, .8], [.35, 1e-4]] });
      layer(c, o, { t: .03, dur: 1.2, type: 'bandpass', q: .6, f: [[0, 900], [.18, 2100], [1.2, 750]], g: [[0, 1e-4], [.14, .6], [.4, .28], [1.2, 1e-4]] });
      for (let i = 0; i < 40; i++) {
        const a = .3 + Math.random() * 1.1, d = rand(.01, .035), f = rand(700, 2400);
        layer(c, o, { t: a, dur: d, type: 'bandpass', q: 1.5, pan: rand(-.8, .8), f: [[0, f], [d, f * .7]], g: [[0, rand(.05, .2) * (1.6 - a)], [d, 1e-4]] });
      }
      bubbles(c, o, .25, 1.1, 22, .16);
    }],
    // dwa wybuchy, jęk kadłuba, woda wdzierająca się do środka i bulgot
    sink: [6, .32, (c, o) => {
      blast(c, o, 0, 1); blast(c, o, .55, 1.25);
      for (const [f, a] of [[210, .5], [340, .3], [520, .14]]) {
        const s = c.createOscillator(), w = noise(c, 3.4, true), wd = c.createGain(), b = c.createBiquadFilter(), g = c.createGain();
        s.type = 'sawtooth'; s.frequency.setValueAtTime(74, 1.3); s.frequency.linearRampToValueAtTime(88, 2.2); s.frequency.linearRampToValueAtTime(47, 4.4);
        wd.gain.value = 26; w.connect(wd); wd.connect(s.frequency);
        b.type = 'bandpass'; b.Q.value = 7; b.frequency.setValueAtTime(f, 1.3); b.frequency.linearRampToValueAtTime(f * 1.25, 2.4); b.frequency.linearRampToValueAtTime(f * .7, 4.4);
        env(g.gain, 1.3, [[0, 1e-4], [.5, a], [1.6, a * .7], [3.1, 1e-4]]);
        s.connect(b); b.connect(g); g.connect(o); s.start(1.3); w.start(1.3); s.stop(4.5);
      }
      layer(c, o, { t: 1.1, dur: 4, type: 'bandpass', q: .5, f: [[0, 500], [1.2, 1100], [4, 240]], g: [[0, 1e-4], [1, .3], [2.4, .18], [4, 1e-4]] });
      bubbles(c, o, 2, 3.3, 110, .22);
    }],
    // pociski karabinu bijące w kadłub w wersji klasycznej: uderzenie jak w wystrzale i wybuchu, a do tego dźwięczące stalowe płyty
    ...Object.fromEntries([[1, 15, 1.3, .8], [2, 11, 1.1, .9], [3, 8, .92, 1], [4, 6, .76, 1.15]].flatMap(([n, shots, p, w]) => [1, 2].map(V => [`metal${n}${V}`, [2.2, .24, (c, o) => {
      const gap = .9 / (shots - 1);
      for (let k = 0; k < shots; k++) {
        const t = .1 + k * gap, last = k === shots - 1, r = p * rand(.92, 1.09), v = rand(.8, 1) * w, ring = (V === 1 ? .34 : .5) * (last ? 1.6 : 1);
        thump(c, o, t, (V === 1 ? 190 : 240) * r, (V === 1 ? 58 : 84) * r, V === 1 ? .2 : .12, (V === 1 ? .9 : .5) * v);
        layer(c, o, { t, dur: .05, k: 2, type: 'bandpass', q: 1, f: [[0, 2600 * r], [.05, 900 * r]], g: [[0, .9 * v], [.05, 1e-4]] });
        layer(c, o, { t, dur: .16, k: 2, f: [[0, 1500 * r], [.16, 220 * r]], g: [[0, 1e-4], [.004, .7 * v], [.16, 1e-4]] });
        // drgania płyty: niewspółbrzmiące tony, wyższe gasną szybciej
        for (const [m, a] of [[1, 1], [1.59, .7], [2.14, .55], [2.83, .42], [3.91, .3], [5.37, .18]]) {
          const s = c.createOscillator(), g = c.createGain(), f = (V === 1 ? 168 : 330) * r * m * rand(.985, 1.015), d = ring / (1 + .35 * (m - 1));
          s.type = 'triangle'; s.frequency.setValueAtTime(f * 1.02, t); s.frequency.exponentialRampToValueAtTime(f, t + .05); env(g.gain, t, [[0, 1e-4], [.003, a * .42 * v], [d, 1e-4]]);
          s.connect(g); g.connect(o); s.start(t); s.stop(t + d);
        }
      }
    }]]))),
    // karabin i pociski wpadające w wodę w wersji klasycznej: te same cegiełki co wystrzał (launch) i plusk (miss), tylko krótkie i w rytmie serii ze smugi.js
    ...Object.fromEntries([[1, 15, 1.35, .8], [2, 11, 1.15, .9], [3, 8, .95, 1], [4, 6, .78, 1.15]].flatMap(([n, shots, p, w]) => [1, 2].flatMap(V => {
      const gap = .9 / (shots - 1), L = Math.min(.34, gap * 2.1) * (V === 2 ? .8 : 1);
      return [[`seria${n}${V}`, [2, .22, (c, o) => {
        for (let k = 0; k < shots; k++) {
          const t = k * gap, r = p * rand(.95, 1.06), v = rand(.82, 1) * (k ? 1 : 1.1), l = k === shots - 1 ? .5 : L;
          layer(c, o, { t, dur: l, k: 3, f: [[0, 3800 * r], [l * .22, 1100 * r], [l, 150 * r]], g: [[0, 1e-4], [.004, v], [l * .3, .42 * v], [l, 1e-4]] });
          thump(c, o, t, 150 * r, 42 * r, Math.min(.3, l * 1.1), .8 * v * w);
          if (V === 2) { layer(c, o, { t, dur: .035, type: 'highpass', f: [[0, 1500 * r], [.035, 900]], g: [[0, .8 * v], [.035, 1e-4]] }); layer(c, o, { t: t + .012, dur: .05, type: 'bandpass', q: 2.5, f: [[0, 1700 * r], [.05, 700 * r]], g: [[0, .7 * v], [.05, 1e-4]] }); }
        }
        if (V === 1) whoosh(c, o, .04, 1.05, .3, [[0, 700], [.3, 1500], [1.05, 420]], .22);
      }]], [`plusk${n}${V}`, [2.4, .2, (c, o) => {
        for (let k = 0; k < shots; k++) {
          const t = .1 + k * gap, last = k === shots - 1, r = p * rand(.88, 1.14), v = last ? 1.25 : rand(.7, 1), l = last ? .95 : V === 1 ? .3 : .2;
          thump(c, o, t, 110 * r, 45 * r, last ? .28 : .13, (V === 1 ? .5 : .3) * v * w);
          layer(c, o, { t, dur: l * .4, k: 2, f: [[0, 1600 * r], [l * .4, 260 * r]], g: [[0, 1e-4], [.006, .7 * v], [l * .4, 1e-4]] });
          layer(c, o, { t: t + .012, dur: l, type: 'bandpass', q: .6, f: [[0, 900 * r], [l * .2, 2100 * r * (V === 2 ? 1.35 : 1)], [l, 750 * r]], g: [[0, 1e-4], [l * .16, .8 * v], [l * .45, .32 * v], [l, 1e-4]] });
          for (let i = 0; i < (last ? 22 : V === 2 ? 5 : 3); i++) { const a = t + .05 + Math.random() * (last ? .8 : .22), d = rand(.01, .03), f = rand(800, 2600); layer(c, o, { t: a, dur: d, type: 'bandpass', q: 1.5, pan: rand(-.7, .7), f: [[0, f], [d, f * .7]], g: [[0, rand(.08, .24) * v], [d, 1e-4]] }); }
        }
        bubbles(c, o, .2, 1.5, V === 2 ? 34 : 18, V === 2 ? .2 : .14);
      }]]];
    })))
  };
  function impulse(c, dur) { // pogłos otwartego morza
    const b = c.createBuffer(2, SR * dur, SR);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch); let l = 0;
      for (let i = 0; i < d.length; i++) { const x = i / d.length; l += (Math.random() * 2 - 1 - l) * (.5 - .42 * x); d[i] = l * Math.pow(1 - x, 3); }
    }
    return b;
  }
  async function make([dur, wet, build]) {
    const C = window.OfflineAudioContext || window.webkitOfflineAudioContext, c = new C(2, SR * dur, SR);
    const bus = c.createGain(), r = c.createConvolver(), w = c.createGain(), end = c.createGain();
    r.buffer = impulse(c, 1.8); w.gain.value = wet;
    bus.connect(end); bus.connect(r); r.connect(w); w.connect(end); end.connect(c.destination);
    end.gain.setValueAtTime(1, dur - .25); end.gain.linearRampToValueAtTime(0, dur);
    build(c, bus);
    const b = await c.startRendering();
    let top = 0; const ch = [b.getChannelData(0), b.getChannelData(1)];
    for (const d of ch) for (const v of d) top = Math.max(top, Math.abs(v));
    // miękkie nasycenie: głośniej na małym głośniku telefonu, bez trzasków
    for (const d of ch) for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] / top * 2.2) * .92;
    return b;
  }
  const prepare = () => ready || (ready = (async () => { for (const k in FX) buf[k] = await make(FX[k]); })().catch(() => {}));

  // --- odtwarzanie ---
  function unlock() { // przeglądarka pozwala na dźwięk dopiero po dotknięciu ekranu
    if (!on) return;
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
    } catch { }
    prepare();
  }
  for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(e, unlock, { capture: true, passive: true });
  const VOL = { aim: .26, launch: .75, incoming: .6, hit: .95, miss: .7, sink: 1, seria: .44, plusk: .5, metal: .5 };
  function play(name, far) {   // pierwsza wersja miała jeden dźwięk wystrzału z lotem dla każdej strony i nie miała tyfonu
    if (name === 'launch' && far) name = 'incoming';
    if (/^(seria|plusk|metal)/.test(name)) { const v = [1, 2].filter(i => buf[name + i]); if (v.length) name += v[Math.floor(Math.random() * v.length)]; }   // dwie odmiany, losowo
    if (!on || !ctx || ctx.state !== 'running' || !buf[name]) return;
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = buf[name]; const burst = /^(seria|plusk|metal)/.exec(name); s.playbackRate.value = burst ? 1 : rand(.93, 1.06); g.gain.value = VOL[burst ? burst[0] : name];   // seria musi trzymać rytm obrazu
    s.connect(g); g.connect(ctx.destination); s.start();
  }
  function enable(v) { on = v; if (!v && ctx) ctx.suspend().catch(() => {}); else if (v) unlock(); }
  return { play, enable, prepare, buffers: buf, BANG: .55 };   // BANG: kiedy w zatopieniu przychodzi drugi, większy wybuch
})();
