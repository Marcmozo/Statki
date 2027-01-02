// Ogień ciągły z bliskiego okrętu: pociski smugowe z mocnym blaskiem, rykoszety i rozbłyski tam, gdzie trafiają.
// Cała seria mieści się w czasie jednego lotu rakiety: ostatni pocisk dolatuje dokładnie wtedy, gdy u innych graczy spada rakieta.
const Smugi = (() => {
  const TRIP = 100;                                   // ms, lot jednego pocisku smugowego
  // liczba pocisków w serii według rodzaju karabinu, losowanego przy każdym strzale: pierwszy strzela szybko i drobno, czwarty rzadziej i ciężej. Nagrania serii mają te same odstępy.
  const GUNS = { 1: { n: 15, w: .8 }, 2: { n: 11, w: 1 }, 3: { n: 8, w: 1.25 }, 4: { n: 6, w: 1.7 } };
  const mk = s => { const c = document.createElement('canvas'); c.width = c.height = s; return c; };
  const soft = stops => { const c = mk(64), g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); stops.forEach(([o, k]) => q.addColorStop(o, k)); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return c; };
  let art; const clamp = v => Math.max(0, Math.min(1, v)), rnd = (a, b) => a + Math.random() * (b - a);
  // o: host, from, to (punkty), u (bok pola), ms, size (rodzaj karabinu 1-4), hit, paper (jasna kartka: smugi jak czerwoną i pomarańczową kredką, bez ściemniania), box (obrys planszy), flash(x, y, moc), piece(g, x, y, u): rysuje trafiony kawałek okrętu
  function burst(o) {
    art ??= { halo: soft([[0, 'rgba(255,150,40,.95)'], [.25, 'rgba(255,84,16,.5)'], [.6, 'rgba(255,40,6,.13)'], [1, 'rgba(255,30,0,0)']]), core: soft([[0, '#fff'], [.3, 'rgba(255,246,200,1)'], [.55, 'rgba(255,190,70,.65)'], [1, 'rgba(255,120,20,0)']]),
      fire: soft([[0, '#fffbe0'], [.35, '#ffe14a'], [.62, 'rgba(255,120,20,.95)'], [.82, 'rgba(214,30,16,.6)'], [1, 'rgba(214,30,16,0)']]),
      wash: soft([[0, 'rgba(255,150,60,.5)'], [.3, 'rgba(255,120,40,.26)'], [.65, 'rgba(255,90,24,.08)'], [1, 'rgba(255,80,20,0)']]),
      smoke: soft([[0, 'rgba(70,66,64,.55)'], [.6, 'rgba(60,58,58,.22)'], [1, 'rgba(50,50,50,0)']]) };
    const { from, to, u, ms } = o, P = GUNS[o.size], W = innerWidth, H = innerHeight, d = Math.min(2, devicePixelRatio || 1), cv = document.createElement('canvas'), g = cv.getContext('2d'), t0 = performance.now(), gap = (ms - TRIP) / (P.n - 1), w = P.w * Math.max(1, u / 26) * (o.fine ? .36 / P.w ** .5 : 1), F = o.fine ? .55 : 1, LONG = o.fine ? .26 : .85, side = o.fine ? o.gap : u * .13;   // fine: cienkie, krótkie smugi w skali okrętu, z rozstawem jego luf
    cv.width = W * d; cv.height = H * d; cv.style.cssText = `width:${W}px;height:${H}px`; o.host.append(cv);
    const HOT = o.piece ? 85 : 130;   // na widocznym okręcie rozbłyski są mniejsze i krótsze, żeby go nie zasłaniały
    const a0 = Math.atan2(to.y - from.y, to.x - from.x), shots = [], bits = [], puffs = [];
    for (let k = 0; k < P.n; k++) {
      const b = k * gap, end = k === P.n - 1, j = end ? 0 : u * .34, x = to.x + rnd(-j, j), y = to.y + rnd(-j, j), heat = .55 + .45 * k / (P.n - 1), h = b + TRIP;
      shots.push({ b, x, y, h, heat, a: Math.atan2(y - from.y, x - from.x), ox: -Math.sin(a0) * side * (k % 2 ? 1 : -1), oy: Math.cos(a0) * side * (k % 2 ? 1 : -1) });
      if (!o.hit) bits.push({ b: h, x, y, vx: Math.cos(a0) * u * 20 + rnd(-1, 1) * u, vy: Math.sin(a0) * u * 20 + rnd(-1, 1) * u, l: rnd(110, 190), len: .05, w: w * 1.6, c: 1 });   // pudło: smuga mija cel i gaśnie, bez śladu na wodzie
      if (o.hit) for (let i = 0; i < 2; i++) if (!end && Math.random() < .7) { const a = a0 + rnd(-.95, .95), v = rnd(8, 17) * u; bits.push({ b: h, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: rnd(260, 560), len: rnd(.06, .1), w: w * 1.5, c: 1 }); }   // rykoszet: smuga odbija się i gaśnie w locie
      if (o.hit) for (let i = 0; i < 9; i++) { const a = rnd(0, 6.28), v = rnd(2, 7) * u; bits.push({ b: h, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: rnd(110, 300), len: .02, w: w * .7, c: o.hit, g: 9 * u }); }
      if (o.hit && !o.paper) puffs.push({ b: h, x, y, s: u * rnd(.5, .9), l: 650 });
    }
    const line = (x, y, X, Y, width, style, a) => { g.globalAlpha = clamp(a); g.strokeStyle = style; g.lineWidth = width; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); };
    const dot = (im, x, y, s, a) => { if (a <= .01) return; g.globalAlpha = clamp(a); g.drawImage(im, x - s / 2, y - s / 2, s, s); };
    // smuga: szeroka czerwona poświata, pomarańczowy blask i biały, rozżarzony środek; głowa jaśniejsza niż ogon
    const glow = (x, y, X, Y, k, a) => { line(x, y, X, Y, 15 * k, 'rgb(255,50,8)', .13 * a); line(x, y, X, Y, 9 * k, 'rgb(255,84,14)', .3 * a); line(x, y, X, Y, 4.6 * k, 'rgb(255,160,46)', .85 * a); line((x + X) / 2, (y + Y) / 2, X, Y, 2.3 * k, '#fffbe6', a); dot(art.halo, X, Y, 46 * k, a); dot(art.core, X, Y, 13 * k, a); };
    const ink = (x, y, X, Y, k, a) => { line(x, y, X, Y, 17 * k, 'rgb(255,120,20)', .16 * a); line(x, y, X, Y, 10.5 * k, 'rgb(255,110,16)', .3 * a); line(x, y, X, Y, 6.4 * k, 'rgb(206,26,16)', a); line(x, y, X, Y, 3.8 * k, 'rgb(255,122,20)', a); line((x + X) / 2, (y + Y) / 2, X, Y, 2.4 * k, '#ffe96a', a); dot(art.halo, X, Y, 34 * k, .55 * a); dot(art.fire, X, Y, 13 * k, a); };
    const streak = o.paper ? ink : glow;
    function frame() {
      if (!cv.isConnected) return; const n = performance.now() - t0; if (n > ms + 500) { cv.remove(); return; }
      g.setTransform(d, 0, 0, d, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, W, H); g.lineCap = 'round';
      for (const p of puffs) { const t = n - p.b; if (t > 0 && t < p.l) dot(art.smoke, p.x, p.y - t / 1000 * u * .9, p.s * (1 + t / 350), .7 * (1 - t / p.l)); }
      if (o.piece && n > TRIP && n < ms + 60) {   // trafiony kawałek okrętu wynurza się od pierwszych pocisków i odskakuje przy każdym uderzeniu
        const q = clamp((n - TRIP) / 230), e = 1 - (1 - q) ** 3; let j = 0; for (const s of shots) if (n > s.h) { const t = (n - s.h) / 110; if (t < 1) j = Math.max(j, (1 - t) * (.6 + .4 * s.heat)); }
        const X = to.x + (Math.cos(a0) * .085 * j + Math.sin(n / 9) * .02 * j) * u, Y = to.y + (Math.sin(a0) * .085 * j + .2 * (1 - e)) * u, k = (.75 + .4 * e) * (1 - .05 * j);
        g.save(); g.globalAlpha = 1; for (const [d, al] of [[0, .5], [.16, .28]]) { const r = clamp(q * 1.1 - d); if (r > 0 && r < 1) { g.globalAlpha = al * (1 - r); g.strokeStyle = o.paper ? '#1d2f96' : 'rgba(190,255,214,1)'; g.lineWidth = u * .05; g.beginPath(); g.ellipse(to.x, to.y, u * (.35 + .55 * r), u * (.28 + .44 * r), 0, 0, 7); g.stroke(); } }   // kręgi na wodzie
        g.globalAlpha = clamp(e * 1.15); g.translate(X, Y); g.scale(k * u, k * u); o.piece(g); if (!o.paper) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = e * (.1 + .38 * j); o.piece(g); } g.restore();
        for (const s of shots) if (n > s.h && Math.hypot(s.x - to.x, s.y - to.y) < u * .4) { const x = s.x + X - to.x, y = s.y + Y - to.y, r = u * .05 * P.w ** .5; g.globalAlpha = .9; g.fillStyle = o.paper ? '#d6241a' : '#ff7a2a'; g.beginPath(); g.arc(x, y, r * 1.6, 0, 7); g.fill(); g.fillStyle = o.paper ? '#1b1f3a' : '#120804'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }   // przestrzeliny zostają w kadłubie
      }
      g.globalCompositeOperation = o.paper ? 'source-over' : 'lighter';
      if (o.hit && n > TRIP && n < ms + 40) { const k = clamp((n - TRIP) / (ms - TRIP)); dot(art.halo, to.x, to.y, u * (1.3 + 2 * k), (o.piece ? .12 + .3 * k : .25 + .6 * k) * (.8 + .2 * Math.sin(n / 17))); }   // trafiane pole żarzy się coraz mocniej, aż do wybuchu
      if (o.box) {   // poblask: każdy wystrzał lekko oświetla planszę wokół okrętu, a każde trafienie wokół celu
        const fl = (b, l) => n < b || n > b + l ? 0 : (1 - (n - b) / l) ** 1.5; let m = 0, h = 0; for (const s of shots) { m = Math.max(m, fl(s.b, 150)); if (o.hit) h = Math.max(h, s.heat * fl(s.h, 190)); }
        g.save(); g.beginPath(); g.rect(o.box.left, o.box.top, o.box.width, o.box.height); g.clip(); const R = u * 11 * P.w ** .3; dot(art.wash, from.x, from.y, R, .8 * m); dot(art.wash, to.x, to.y, R * 1.1, .9 * h); g.restore();
      }
      for (const s of shots) {
        let t = n - s.b; if (t < 0) continue;
        if (t < 62) { const q = 1 - t / 62; const fx = from.x + (o.fine ? s.ox : 0), fy = from.y + (o.fine ? s.oy : 0); dot(art.halo, fx, fy, 50 * w * (.7 + .3 * q), q); dot(art.core, fx + Math.cos(s.a) * 6 * w, fy + Math.sin(s.a) * 6 * w, 15 * w, o.paper ? 0 : q); if (o.paper) dot(art.fire, from.x + Math.cos(s.a) * 6 * w, from.y + Math.sin(s.a) * 6 * w, 22 * w, 1.4 * q); line(fx, fy, fx + Math.cos(s.a) * 20 * w * q, fy + Math.sin(s.a) * 20 * w * q, 5 * w, o.paper ? '#ff8a1e' : '#ffe9a8', q); }
        if (t < TRIP + 110) { const q = t / TRIP, e = Math.min(1, q), tail = Math.max(0, Math.min(1, q) - LONG), at = v => [from.x + s.ox + (s.x - from.x - s.ox) * v, from.y + s.oy + (s.y - from.y - s.oy) * v]; if (tail < 1) streak(...at(tail), ...at(e), w, q > 1 ? .8 * (1 - (t - TRIP) / 110) : 1); }
        t = n - s.h; if (o.hit && t > 0 && t < HOT) { const q = 1 - t / HOT, k = (1 + s.heat) * (o.piece ? .5 : 1) * F; dot(art.halo, s.x, s.y, u * 1.7 * k * P.w ** .5 * (1.15 - .3 * q), q); dot(o.paper ? art.fire : art.core, s.x, s.y, u * (o.paper ? .95 : .8) * k * P.w ** .5, o.paper ? 1.6 * q : q);
          for (let i = 0; i < 4; i++) { const a = s.a + i * 1.57 + s.heat * 3, l = u * .75 * k * q; line(s.x - Math.cos(a) * l * .2, s.y - Math.sin(a) * l * .2, s.x + Math.cos(a) * l, s.y + Math.sin(a) * l, (o.paper ? 2.2 : 1.6) * w, o.paper ? '#d6241a' : '#ffe3a0', o.paper ? 1.5 * q : q); } }
      }
      for (const b of bits) { const t = (n - b.b) / 1000; if (t < 0 || t * 1000 > b.l) continue; const q = 1 - t * 1000 / b.l, X = b.x + b.vx * t, Y = b.y + b.vy * t + (b.g || 0) * t * t, s = Math.max(0, t - b.len), x = b.x + b.vx * s, y = b.y + b.vy * s + (b.g || 0) * s * s;
        if (b.w > w) streak(x, y, X, Y, b.w * .5, q); else line(x, y, X, Y, 2.4 * b.w, o.paper ? '#e2401a' : '#ffc35a', q); }
      g.globalAlpha = 1; requestAnimationFrame(frame);
    }
    frame();
    if (o.flash) shots.forEach(s => { o.flash(from.x, from.y, 2.2 * P.w * F, s.b); if (o.hit) o.flash(s.x, s.y, 2.6 * s.heat * P.w * F, s.h); });
  }
  return { burst, GUNS, TRIP };
})();
