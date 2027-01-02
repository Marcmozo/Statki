// Dźwięki wersji Pro: prawdziwe nagrania (CC0) z pliku dzwieki.bin, wczytywane po trochu i losowane bez powtórek.
const SfxPro = (() => {
  const BANG = .38, FLY = 1;                         // sekundy: wielki wybuch po łupnięciu, długość lotu pocisku
  const SET = {                                      // plik, liczba wariantów, głośność, ile trzymać w zapasie
    lock: ['sygnal', 1, .15], aim: ['zamek', 6, .7], launch: ['strzal', 26, .6, 2], far: ['daleki', 14, 0.8], fly: ['lot', 6, .8, 2],
    hit: ['traf', 10, .72], miss: ['woda', 20, .62, 2], sink: ['zatop', 10, 1.3], horn: ['tyfon', 3, .72], siren: ['syrena', 1, 0.35],
    seria1: ['seria-a', 3, .8], seria2: ['seria-b', 3, .8], seria3: ['seria-c', 3, .85], seria4: ['seria-d', 3, .9],   // ogień ciągły
    plusk1: ['plusk1-', 4, .85], plusk2: ['plusk2-', 4, .85], plusk3: ['plusk3-', 4, .85], plusk4: ['plusk4-', 4, .85],   // jego pociski wpadające w wodę, w tym samym rytmie
    metal1: ['metal1-', 4, .9], metal2: ['metal2-', 4, .9], metal3: ['metal3-', 4, .9], metal4: ['metal4-', 4, .9]   // i uderzające w kadłub
  };
  // Te nagrania wystrzału mają drugi huk, który wypadał w czasie lotu i udawał wybuch. [od której sekundy grać, kiedy przyciszyć echo]
  const TAME = { launch: { 11: [0, .36], 12: [0, .3], 17: [0, .36], 19: [.2, .3] }, far: { 1: [0, .26], 5: [.5, .4], 8: [.25, .34] } };
  const ORDER = ['siren', 'lock', 'aim', 'launch', 'fly', 'seria1', 'seria2', 'seria3', 'seria4', 'plusk1', 'plusk2', 'plusk3', 'plusk4', 'metal1', 'metal2', 'metal3', 'metal4', 'miss', 'hit', 'far', 'sink', 'horn'];
  let ctx = null, master = null, on = false, busy = false, just = false;   // just: wersja klasyczna bierze stąd tylko tyfon
  const bags = {}, stock = {};
  let due = 0, call = '';                            // syrena i tyfon czekają, aż nagranie się wczyta albo telefon odblokuje dźwięk
  const rand = (a, b) => a + Math.random() * (b - a);
  function next(k) {
    let b = bags[k];
    if (!b || !b.length) {
      const last = b && b.last; b = bags[k] = Array.from({ length: SET[k][1] }, (_, i) => i + 1);
      for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[b[i], b[j]] = [b[j], b[i]]; }
      if (b.length > 1 && b[b.length - 1] === last) b.reverse();
    }
    const n = b.pop(); b.last = n; return n;
  }
  let pack;   // dzwieki.bin: długość spisu (4 bajty), spis {nazwa: [początek, długość]}, a za nim nagrania MP3
  const sample = async name => {
    pack ||= fetch('dzwieki.bin?v=27').then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).catch(e => { pack = null; throw e; });
    const b = await pack, n = new DataView(b).getUint32(0, true), [at, len] = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)))[name];
    return b.slice(4 + n + at, 4 + n + at + len);
  };
  const load = async k => { const i = next(k), a = await sample(SET[k][0] + i); const b = await new Promise((y, n) => ctx.decodeAudioData(a, y, n)); b.tame = TAME[k]?.[i]; return b; };
  async function refill() {
    if (busy || !ctx || !on) return; busy = true;
    try {
      for (let round = 1; round < 3; round++) for (const k of just ? ['horn'] : ORDER) {
        const s = stock[k] || (stock[k] = []);
        if (round <= (SET[k][3] || 1) && s.length < round) { s.push(await load(k)); if (k === call) late(); }
      }
    } catch { setTimeout(refill, 4000); } finally { busy = false; }
  }
  function unlock() {
    if (!on) return;
    try {
      if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createDynamicsCompressor(); master.threshold.value = -6; master.ratio.value = 6; master.attack.value = .002; limit(); }
      if (ctx.state !== 'running') ctx.resume().then(late).catch(() => {});
    } catch { }
    refill();
  }
  for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(e, unlock, { capture: true, passive: true });
  // Zatopienie nakłada się na następny strzał, serię i tyfon, a suma wychodziła ponad skalę i trzeszczała. Ogranicznik ścisza na chwilę same szczyty, zwykłe dźwięki grają tak głośno jak dotąd.
  function limit() {
    const a = ctx.createGain(), l = ctx.createDynamicsCompressor(), b = ctx.createGain(), w = ctx.createWaveShaper(), N = 4097, c = new Float32Array(N), T = .9;
    a.gain.value = .9; l.threshold.value = -5; l.knee.value = 0; l.ratio.value = 20; l.attack.value = .001; l.release.value = .12; b.gain.value = .97 / 2;
    for (let i = 0; i < N; i++) { const x = (i / (N - 1) * 2 - 1) * 2, y = Math.abs(x); c[i] = Math.sign(x) * (y < T ? y : T + .08 * Math.tanh((y - T) / .08)); } w.curve = c;   // ostatni bezpiecznik: nigdy ponad .98
    master.connect(a).connect(l).connect(b).connect(w).connect(ctx.destination); limit.out = w;
  }
  function late() { if (due > performance.now() && (stock[call] || []).length && ctx.state === 'running') play(call); }
  function play(name, far) {
    if (name === 'horn' || name === 'siren') { call = name; due = performance.now() + 6000; }
    if (!on || !ctx || ctx.state !== 'running' || (just && name !== 'horn')) return;
    const k = name === 'launch' && far ? 'far' : name === 'in' || name === 'out' ? 'fly' : name;
    const b = k === 'lock' || k === 'siren' ? (stock[k] || [])[0] : (stock[k] || []).shift(); setTimeout(refill, 60); if (!b) return; if (k === call) due = 0;
    const s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime, v = SET[k][2]; s.buffer = b;
    if (k === 'fly') {                               // lot: lekki Doppler i koniec dokładnie razem z lotem
      const l = ctx.createBiquadFilter(), r = s.playbackRate, a = g.gain, f = l.frequency; s.connect(l); l.connect(g);
      if (name === 'in') {                           // nadlatuje: coraz głośniej i jaśniej, ton opada przy samym przelocie
        r.setValueAtTime(1.13, t); r.linearRampToValueAtTime(1.08, t + .62); r.linearRampToValueAtTime(.86, t + FLY);
        a.setValueAtTime(0, t); a.setValueAtTime(.05, t + .08); a.exponentialRampToValueAtTime(v * 2.42, t + .88); f.setValueAtTime(700, t); f.exponentialRampToValueAtTime(9000, t + .85);
      } else {                                       // odlatuje: ton wyraźnie opada, dźwięk cichnie i ciemnieje
        r.setValueAtTime(1.12, t); r.linearRampToValueAtTime(1.04, t + .22); r.linearRampToValueAtTime(.74, t + FLY);
        a.setValueAtTime(.05, t); a.linearRampToValueAtTime(v * .8, t + .12); a.exponentialRampToValueAtTime(v * .12, t + FLY - .06); f.setValueAtTime(7000, t); f.exponentialRampToValueAtTime(900, t + FLY);
      }
      a.linearRampToValueAtTime(0, t + FLY); s.start(t); s.stop(t + FLY + .01);
    } else { s.playbackRate.value = k === 'horn' || k === 'siren' || k === 'sink' || k === 'lock' || /^(seria|plusk|metal)/.test(k) ? 1 : rand(.95, 1.05); g.gain.value = v; s.connect(g); const [from, quiet] = b.tame || [0, k === 'far' ? 0.65 : 0]; s.start(t, from);   // daleki huk cichnie, żeby było słychać, jak narasta świst, tak samo jak w wersji klasycznej
      if (k === 'far') { g.gain.setValueAtTime(v, t + quiet - .1); g.gain.linearRampToValueAtTime(v * (b.tame ? .4 : 0.75), t + quiet + .15); g.gain.linearRampToValueAtTime(v * 0.3, t + FLY); }
      else if (quiet) { g.gain.setValueAtTime(v, t + quiet - .06); g.gain.linearRampToValueAtTime(v * .3, t + quiet + .04); g.gain.setValueAtTime(v * .3, t + FLY); g.gain.linearRampToValueAtTime(v * .6, t + FLY + .5); } }
    g.connect(master);
  }
  function enable(v, only) { on = v; just = !!only; if (!v && ctx) ctx.suspend().catch(() => {}); else if (v && ctx) unlock(); }
  return { play, enable, BANG, SET };
})();
