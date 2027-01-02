// Wersja Pro: ekran radaru, mapa morska i okręty liczone z mapy wysokości (światło, cienie), wszystko rysowane na bieżąco.
const Pro = (() => {
  const U = 96, calm = matchMedia('(prefers-reduced-motion:reduce)');
  const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + 7.3) * 43758.5453; return s - Math.floor(s); };
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ease = t => t * t * (3 - 2 * t);
  // Wszystkie barwy ekranów są zapisane na zielono; w trybie czerwonym przelicza je jedna funkcja.
  let red = false; const seen = new Map();
  const tone = (R, G, B) => red ? [G, R * .5, B * .36] : [R, G, B];
  const C = str => { if (!red) return str; let c = seen.get(str); if (!c) { let v = str[0] === '#' ? [1, 3, 5].map(i => parseInt(str.slice(i, i + 2), 16)) : str.match(/[\d.]+/g).map(Number); const [x, y, z] = tone(v[0], v[1], v[2]); c = `rgba(${x | 0},${y | 0},${z | 0},${v[3] ?? 1})`; if (seen.size > 3000) seen.clear(); seen.set(str, c); } return c; };
  const tint = s => C(s);
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };

  /* ---------- okręty: wysokość, kolor farby i obrys, jednostką jest kratka ---------- */
  function model(n) {
    const W = n * U, H = U, h = new Float32Array(W * H), a = new Float32Array(W * H).fill(.5), m = new Float32Array(W * H);
    const each = (x0, y0, x1, y1, f) => { for (let y = Math.max(0, Math.floor(y0 * U) - 1); y < Math.min(H, y1 * U + 1); y++) for (let x = Math.max(0, Math.floor(x0 * U) - 1); x < Math.min(W, x1 * U + 1); x++) f(y * W + x, (x + .5) / U, (y + .5) / U); };
    const up = (i, z, al) => { if (z > h[i]) { h[i] = z; if (al) a[i] = al; } };
    const dist = (P, x, y) => { let d = 9, c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, ay] = P[i], [bx, by] = P[j], dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)); d = Math.min(d, Math.hypot(x - ax - t * dx, y - ay - t * dy)); if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) c = !c; } return c ? d : -d; };
    const M = {
      n, W, H, h, a, m,
      hull(P, z, al) { each(0, 0, n, 1, (i, x, y) => { const d = dist(P, x, y); m[i] = Math.max(m[i], clamp(d * U + .5)); if (d > 0) up(i, z * clamp(.35 + d / .035), d < .018 ? .74 : al); }); },
      poly(P, z, al) { each(Math.min(...P.map(p => p[0])), Math.min(...P.map(p => p[1])), Math.max(...P.map(p => p[0])), Math.max(...P.map(p => p[1])), (i, x, y) => { if (dist(P, x, y) > 0) up(i, z, al); }); },
      box(x, y, w, k, z, al = .64) { each(x, y, x + w, y + k, (i, X, Y) => { const d = Math.min(X - x, x + w - X, Y - y, y + k - Y); if (d > 0) up(i, z * (d < .012 ? .94 : 1), al); }); },
      cyl(x, y, r, z, al = .64) { each(x - r, y - r, x + r, y + r, (i, X, Y) => { if (Math.hypot(X - x, Y - y) < r) up(i, z, al); }); },
      bar(x1, y1, x2, y2, w, z, al = .5) { each(Math.min(x1, x2) - w, Math.min(y1, y2) - w, Math.max(x1, x2) + w, Math.max(y1, y2) + w, (i, X, Y) => { const dx = x2 - x1, dy = y2 - y1, t = clamp(((X - x1) * dx + (Y - y1) * dy) / (dx * dx + dy * dy)), d = Math.hypot(X - x1 - t * dx, Y - y1 - t * dy); if (d < w) up(i, z + (w - d) * .8, al); }); },
      line(x1, y1, x2, y2, w, al, dash) { each(Math.min(x1, x2) - w, Math.min(y1, y2) - w, Math.max(x1, x2) + w, Math.max(y1, y2) + w, (i, X, Y) => { const dx = x2 - x1, dy = y2 - y1, t = clamp(((X - x1) * dx + (Y - y1) * dy) / (dx * dx + dy * dy)); if (Math.hypot(X - x1 - t * dx, Y - y1 - t * dy) < w && (!dash || (t * dash) % 1 < .55)) a[i] = al; }); },
      ring(x, y, r, w, al) { each(x - r - w, y - r - w, x + r + w, y + r + w, (i, X, Y) => { if (Math.abs(Math.hypot(X - x, Y - y) - r) < w) a[i] = al; }); },
      // wyrzutnia rakiet z góry: skrzynia z czterema rurami na obrotowej podstawie
      launcher(x, y, s, z, dir = 1) { const w = s * .78, k = s * .56, e = x + w * dir; M.cyl(x, y, s * .6, z * .75, .42); M.box(x - w, y - k, 2 * w, 2 * k, z, .74); for (const o of [-.5, 0, .5]) M.line(x - w * .85, y + o * k, x + w * .85, y + o * k, .006, .22); M.line(e - .012 * dir, y - k, e - .012 * dir, y + k, .014, .12); M.line(x - w * .45 * dir, y - k, x - w * .45 * dir, y + k, .005, .3); },
      arms(skip) { MOUNTS[n].forEach((q, i) => { if (i !== skip) M[q.kind](q.x, q.y, q.s, q.z, q.dir, q.guns); }); },
      turret(x, y, s, z, dir = 1, guns = 2) { M.cyl(x, y, s * .62, z * .8, .5); M.poly([[x - s * .55 * dir, y - s * .42], [x + s * .3 * dir, y - s * .5], [x + s * .62 * dir, y - s * .26], [x + s * .62 * dir, y + s * .26], [x + s * .3 * dir, y + s * .5], [x - s * .55 * dir, y + s * .42]], z, .7); for (let g = 0; g < guns; g++) { const o = (g - (guns - 1) / 2) * s * .38; M.bar(x + s * .5 * dir, y + o, x + s * 1.75 * dir, y + o, s * .085, z * .86, .46); } }
    };
    return M;
  }
  // obrys kadłuba: rufa z lewej, ostry dziób z prawej
  const outline = (n, b, stern, bow) => { const P = [], k = 14, y = .5, xs = .07, xe = n - .05; for (let i = 0; i <= k; i++) { const t = i / k; P.push([xe - bow * (1 - t), y - b * (1 - t ** 2.3)]); } const top = [[xs, y - b * stern], [xs + .22, y - b * .96], ...P]; return [...top, ...top.slice(0, -1).reverse().map(([X, Y]) => [X, 1 - Y])]; };
  // Uzbrojenie każdego okrętu: działka i wyrzutnie z przodu i z tyłu. Przy strzale obraca się to, które stoi najbliżej celu.
  const MOUNTS = {
    4: [{ kind: 'turret', x: 3.56, y: .56, s: .11, z: .2, dir: 1, guns: 2 }, { kind: 'turret', x: .31, y: .69, s: .11, z: .2, dir: -1, guns: 2 }, { kind: 'launcher', x: 3.14, y: .385, s: .1, z: .22, dir: 1 }, { kind: 'launcher', x: .64, y: .76, s: .1, z: .22, dir: -1 }],
    3: [{ kind: 'turret', x: 2.18, y: .5, s: .17, z: .19, dir: 1, guns: 3 }, { kind: 'turret', x: .5, y: .5, s: .17, z: .19, dir: -1, guns: 3 }, { kind: 'launcher', x: 1.85, y: .5, s: .13, z: .24, dir: 1 }, { kind: 'launcher', x: .92, y: .5, s: .12, z: .28, dir: -1 }],
    2: [{ kind: 'turret', x: 1.48, y: .5, s: .15, z: .18, dir: 1, guns: 1 }, { kind: 'turret', x: .545, y: .5, s: .1, z: .16, dir: -1, guns: 2 }, { kind: 'launcher', x: 1.3, y: .5, s: .105, z: .18, dir: 1 }],
    1: [{ kind: 'turret', x: .68, y: .5, s: .08, z: .12, dir: 1, guns: 1 }, { kind: 'launcher', x: .18, y: .5, s: .08, z: .13, dir: -1 }]
  };
  const SHIPS = {
    4(skip) {   // lotniskowiec
      const M = model(4); M.hull([[.06, .27], [.06, .78], [.5, .86], [2.7, .86], [3.05, .74], [3.62, .7], [3.94, .58], [3.94, .4], [3.1, .3], [2.5, .12], [1, .1], [.7, .2]], .13, .4);
      M.line(.14, .56, 2.72, .2, .009, .95); M.line(.14, .36, 2.2, .13, .009, .9); M.line(.16, .46, 2.55, .165, .008, .85, 13);
      M.line(2.5, .5, 3.84, .44, .008, .85); M.line(2.5, .64, 3.7, .6, .008, .85); for (const x of [.55, .72, .89]) M.line(x, .28, x + .05, .52, .005, .16);
      for (const [x, y, w] of [[1.12, .74, .3], [2.3, .74, .3], [2.72, .72, .24]]) { M.line(x, y, x + w, y, .005, .2); M.line(x, y, x, y + .1, .005, .2); M.line(x + w, y, x + w, y + .1, .005, .2); }
      M.box(1.6, .71, .56, .12, .24, .66); M.box(1.7, .725, .34, .09, .33, .72); M.box(1.78, .735, .14, .07, .4, .6); M.cyl(1.99, .77, .035, .44, .8); M.bar(1.72, .77, 1.6, .77, .012, .3, .5); M.cyl(1.85, .77, .014, .52, .85);
      const jet = (x, y, r) => { const c = Math.cos(r), s = Math.sin(r), q = P => P.map(([X, Y]) => [x + X * c - Y * s, y + X * s + Y * c]); M.poly(q([[.085, 0], [.02, .014], [-.01, .06], [-.035, .06], [-.03, .016], [-.055, .03], [-.07, .03], [-.06, 0], [-.07, -.03], [-.055, -.03], [-.03, -.016], [-.035, -.06], [-.01, -.06], [.02, -.014]]), .165, .82); };
      jet(1.2, .67, -.9); jet(1.36, .68, -.9); jet(1.5, .64, -.9); jet(2.36, .67, -.7); jet(2.55, .57, -.05); jet(2.9, .63, -.04); jet(1.6, .27, -.15);
      M.arms(skip); return M;
    },
    3(skip) {   // krążownik
      const M = model(3); M.hull(outline(3, .27, .72, 1.25), .1, .46);
      M.box(.78, .34, .92, .32, .17, .62); M.box(1.32, .37, .34, .26, .28, .7); M.box(1.42, .4, .2, .2, .37, .74); M.cyl(1.5, .5, .055, .46, .8); M.bar(1.5, .36, 1.5, .64, .012, .42, .7);
      for (const x of [1.18]) { M.cyl(x, .5, .085, .33, .6); M.cyl(x, .5, .055, .331, .12); } M.box(1.04, .41, .06, .18, .26, .56);
      for (const [x, s] of [[1.25, -1], [1.02, -1], [.84, -1], [1.25, 1], [1.02, 1], [.84, 1]]) { M.cyl(x, .5 + s * .2, .036, .17, .72); M.bar(x, .5 + s * .2, x + .05, .5 + s * .265, .008, .16, .45); }
      M.line(2.5, .44, 2.75, .49, .006, .25); M.line(2.5, .56, 2.75, .51, .006, .25); M.cyl(2.5, .5, .022, .14, .6); M.ring(.2, .5, .085, .008, .85); M.arms(skip); return M;
    },
    2(skip) {   // niszczyciel
      const M = model(2); M.hull(outline(2, .235, .78, .95), .09, .46);
      M.box(.62, .35, .62, .3, .16, .62); M.box(.98, .37, .24, .26, .27, .7); M.box(1.03, .4, .13, .2, .34, .74); M.cyl(1.0, .5, .04, .42, .82); M.bar(1.0, .4, 1.0, .6, .01, .38, .7);
      M.box(.72, .42, .14, .16, .28, .58); M.box(.745, .445, .09, .11, .281, .12);
      M.cyl(.9, .33, .03, .2, .7); M.cyl(.9, .67, .03, .2, .7); M.ring(.25, .5, .1, .009, .9); M.line(.225, .46, .225, .54, .007, .9); M.line(.275, .46, .275, .54, .007, .9); M.line(.225, .5, .275, .5, .007, .9); M.arms(skip); return M;
    },
    1(skip) {   // kuter patrolowy
      const M = model(1); M.hull(outline(1, .19, .85, .55), .075, .48); M.box(.26, .38, .3, .24, .15, .68); M.box(.36, .4, .15, .2, .21, .74); M.box(.47, .41, .03, .18, .2, .18); M.cyl(.33, .5, .03, .28, .8); M.bar(.33, .43, .33, .57, .009, .26, .7);
      M.arms(skip); return M;
    }
  };
  // światło z lewej u góry, cienie rzucane na pokład
  function bake(M, vert, ramp) {
    let { W, H, h, a, m } = M;
    if (vert) { const r = s => { const d = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) d[x * H + (H - 1 - y)] = s[y * W + x]; return d; };[h, a, m] = [r(h), r(a), r(m)];[W, H] = [H, W]; }
    const P = 14, c = mk(W + 2 * P, H + 2 * P), g = c.getContext('2d'), t = mk(W, H), tg = t.getContext('2d'), im = tg.createImageData(W, H), L = [-.46, -.58, .67];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (!m[i]) continue; const z = h[i];
      const dx = ((x < W - 1 ? h[i + 1] : z) - (x ? h[i - 1] : z)) * U * .5, dy = ((y < H - 1 ? h[i + W] : z) - (y ? h[i - W] : z)) * U * .5, q = Math.hypot(dx, dy, 1);
      let lit = Math.max(0, (-dx * L[0] - dy * L[1] + L[2]) / q), sh = 1;
      for (let k = 1; k < 26; k++) { const X = Math.round(x - k * .8), Y = Math.round(y - k), I = Y * W + X; if (X < 0 || Y < 0) break; if (h[I] > z + k * .0115 + .006) { sh = .38; break; } }
      const v = clamp(a[i] * (.4 + 1.02 * lit * sh) + (hash(x, y) - .5) * .035 - (hash(Math.floor(x / 3), Math.floor(y / 9)) > .9 ? .025 : 0)), p = ramp(v);
      im.data.set([p[0], p[1], p[2], 255 * m[i]], i * 4);
    }
    tg.putImageData(im, 0, 0); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 9; g.shadowOffsetX = 5; g.shadowOffsetY = 7; g.drawImage(t, P, P); c.pad = P / U; return c;
  }
  const RAMP = {
    day: v => [v * 236 + 6, v * 243 + 8, v * 250 + 10],
    nv: v => { const l = Math.pow(v, .95); return tone(l * 176, 6 + l * 262, 6 + l * 160); },
    own: v => { const l = Math.pow(v, .8); return [l * 96 + 6, l * 178 + 22, l * 190 + 78]; },   // własne statki na zielonym radarze
    map: v => tone(v * 158 + 4, v * 240 + 8, v * 186 + 6)
  };
  const models = {}, sprites = {};
  // skip: numer działka, którego brakuje na rysunku, bo akurat się obraca i rysuje je arm()
  const sprite = (n, v, mode, skip = -1) => sprites[n + (v ? 'v' : 'h') + skip + mode] ??= mode === 'own' && red ? contour(models[n + '/' + skip] ??= SHIPS[n](skip), v) : bake(models[n + '/' + skip] ??= SHIPS[n](skip), v, RAMP[mode]);
  // samo działko albo wyrzutnia, obrócone o a (co 5 stopni); światło pada zawsze z tej samej strony, tak jak na okręt
  function arm(q, a) {
    const k = Math.round(a / 6.2832 * 72 + 72) % 72, t = k / 72 * 6.2832; return sprites['arm' + q.kind + q.s + q.guns + k] ??= (() => {
      const A = models['arm' + q.kind + q.s + q.guns] ??= (() => { const M = model(1); M[q.kind](.5, .5, q.s, q.z, 1, q.guns); return M; })(), B = model(1), c = Math.cos(t), s = Math.sin(t);
      for (let y = 0; y < U; y++) for (let x = 0; x < U; x++) { const X = x + .5 - U / 2, Y = y + .5 - U / 2, u = Math.floor(X * c + Y * s + U / 2), v = Math.floor(Y * c - X * s + U / 2); if (u < 0 || v < 0 || u >= U || v >= U) continue; const i = y * U + x, j = v * U + u; B.h[i] = A.h[j]; B.a[i] = A.a[j]; B.m[i] = A.h[j] > 0 ? 1 : 0; }
      return bake(B, 0, red ? RUBY : RAMP.own);
    })();
  }
  const RUBY = v => { const l = Math.pow(v, .95); return [l * 205, 3 + l * 70, 2 + l * 46]; };   // własny okręt na czerwonym radarze
  // Na czerwonym radarze własny statek jest czerwony jak pozostałe, a delikatnie wyróżnia go ciągła, czerwona obwódka wzdłuż burty.
  function contour(M, vert) {
    const c = bake(M, vert, RUBY), P = Math.round(c.pad * U), w = c.width - 2 * P, h = c.height - 2 * P, t = mk(w, h), im = t.getContext('2d').createImageData(w, h);
    for (let y = 0; y < M.H; y++) for (let x = 0; x < M.W; x++) if (M.m[y * M.W + x]) im.data.set([255, 92, 66, 255 * M.m[y * M.W + x]], ((vert ? x * w + (w - 1 - y) : y * w + x)) * 4);
    t.getContext('2d').putImageData(im, 0, 0); const o = mk(c.width, c.height), g = o.getContext('2d'), ring = r => { for (let k = 0; k < 32; k++) g.drawImage(t, P + Math.cos(k / 5.093) * r, P + Math.sin(k / 5.093) * r); };
    ring(10); g.globalCompositeOperation = 'destination-out'; ring(5.5); g.drawImage(t, P, P); c.getContext('2d').drawImage(o, 0, 0); return c;
  }
  // wyrwany kawałek kadłuba: nie zdradza, który to okręt ani gdzie ma dziób
  function chunk(o, l, r, k) {
    return sprites['c' + o + l + r + k] ??= (() => {
      const M = model(1), one = o === 'o', y0 = one ? .1 : .22; M.hull([[-.2, y0], [1.2, y0], [1.2, 1 - y0], [-.2, 1 - y0]], .1, .46);
      if (k === 0) { M.box(.3, .34, .42, .3, .2, .66); M.box(.42, .4, .2, .18, .33, .74); M.cyl(.52, .49, .045, .42, .8); }
      if (k === 1) { M.cyl(.42, .5, .15, .3, .6); M.cyl(.42, .5, .1, .301, .1); M.box(.62, .36, .16, .26, .22, .68); }
      if (k === 2) { M.turret(.45, .5, .2, .2, 1, 2); M.box(.12, .38, .1, .24, .15, .6); }
      if (k === 3) { M.box(.24, .36, .5, .12, .19, .62); M.box(.3, .54, .36, .12, .26, .7); M.bar(.2, .34, .8, .7, .015, .3, .7); }
      const { W, H, h, a, m } = M, cx = .73, cy = .42 + .2 * hash(k, 3);   // dziura po pocisku i poszarpane krawędzie
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x, X = x / U, Y = y / U, an = Math.atan2(Y - cy, X - cx), d = Math.hypot(X - cx, Y - cy), jag = .035 * Math.sin(an * 5 + k) + .025 * Math.sin(an * 11 + k * 2) + .02 * Math.sin(an * 17);
        if (d < .12 + jag * .8) { h[i] = .02; a[i] = .1; } else if (d < .165 + jag * .8) { h[i] += .07; a[i] = .34; } else if (d < .28 + jag) a[i] *= .7;
        const e = s => .1 + .045 * Math.sin(Y * 21 + s + k) + .03 * Math.sin(Y * 47 + s * 3); let q = 1;
        if (one) q = clamp((.4 + jag * 1.3 - Math.hypot(X - .5, Y - .5)) * U); else { if (!l) q = Math.min(q, clamp((X - e(1)) * U)); if (!r) q = Math.min(q, clamp((1 - e(4) - X) * U)); }
        m[i] *= q;
      }
      return bake(M, o === 'v', RAMP.nv);
    })();
  }

  // Rodzaje zniszczeń. Każda część: [koniec na długości kadłuba, obrót, przesunięcie wzdłuż, przesunięcie w poprzek, zanurzenie]; osobno dziury [gdzie, w poprzek, promień].
  const RUIN = {
    big: [
      { p: [[.5, -.13, -.05, .03], [1, .15, .05, .03]], h: [[.2, .55, .1]] },                                             // złamany w połowie
      { p: [[.3, .42, -.03, -.05, .1], [1, -.05, .06, .04]], h: [[.52, .4, .13], [.76, .55, .08]] },                      // oderwana rufa
      { p: [[.34, .2, -.08, -.08], [.64, -.24, 0, .12, .15], [1, .14, .08, -.05]], h: [[.5, .5, .1]] },                     // trzy części
      { p: [[1, .055, 0, .03]], h: [[.17, .32, .13], [.42, .66, .17], [.63, .3, .11], [.8, .58, .1]] },                      // w całości, ale podziurawiony
      { p: [[.22, -.38, -.08, .09], [.46, .26, -.02, -.12, .12], [.71, -.17, .03, .12], [1, .34, .09, -.06, .1]], h: [] },     // rozerwany na cztery
      { p: [[.56, .03, .02, -.16], [1, .06, -.05, .17, .1]], h: [[.26, .5, .12]] },                                        // połowy rozjechane na boki
      { p: [[.72, -.04, -.04, 0], [.86, .85, .02, .16, .15], [1, -.6, .1, -.12, .1]], h: [[.2, .6, .1], [.45, .38, .14]] }   // urwany dziób
    ],
    small: [
      { p: [[1, .3, 0, 0]], h: [[.38, .4, .13]] },
      { p: [[.5, -.32, -.07, .03], [1, .4, .08, -.03]], h: [] },
      { p: [[.36, .5, -.08, -.09], [.66, -.35, 0, .12, .1], [1, .25, .1, -.05]], h: [] },
      { p: [[.68, -.14, -.04, 0], [1, .95, .07, .12, .1]], h: [[.3, .6, .1]] },
      { p: [[1, -.16, 0, 0]], h: [[.22, .62, .11], [.56, .36, .15]] }
    ]
  };
  function wreckage({ n, x, y, v }, mode) {
    const list = n > 1 ? RUIN.big : RUIN.small, w = Math.floor(hash(x * 3 + n, y * 7 + 2) * list.length), flip = hash(y + 5, x * 2 + n) < .5 ? -1 : 1, key = 'w' + [n, +!!v, w, flip].join() + mode;
    return sprites[key] ??= (() => {
      const { p, h } = list[w], sp = sprite(n, v, mode), pad = Math.round(sp.pad * U), L = n * U, T = (al, ac) => v ? [pad + U - ac, pad + al] : [pad + al, pad + ac];
      // poszarpana krawędź pęknięcia, ta sama dla obu sąsiadów
      const edge = e => Array.from({ length: 12 }, (_, i) => { const t = i / 11, lean = (hash(e * 31, w) - .5) * .5; return [e * L + ((t - .5) * lean + (hash(i, e * 17 + w) - .5) * .15) * U, (t * 1.3 - .15) * U]; });
      const line = (g, P, on) => P.forEach(([al, ac], i) => g[i || on ? 'lineTo' : 'moveTo'](...T(al, ac)));
      const whole = mk(sp.width, sp.height), o = whole.getContext('2d'); o.drawImage(sp, 0, 0);
      for (const [al, ac, r] of h) {   // dziury po pociskach: osmalony brzeg i czarne wnętrze
        const ring = (k, seed) => { o.beginPath(); for (let i = 0; i <= 18; i++) { const a = i / 18 * 6.2832, d = r * U * k * (.75 + .5 * hash(i % 18, seed + al * 9)); o[i ? 'lineTo' : 'moveTo'](...T(al * L + Math.cos(a) * d, (flip > 0 ? ac : 1 - ac) * U + Math.sin(a) * d)); } o.closePath(); };
        o.globalCompositeOperation = 'source-atop'; ring(1.7, 4); o.fillStyle = 'rgba(0,0,0,.45)'; o.fill(); o.globalCompositeOperation = 'destination-out'; ring(1, 1); o.fillStyle = 'rgba(0,0,0,.93)'; o.fill();
      }
      let from = 0; return p.map(([to, r, dx, dy, deep = 0]) => {
        const c = mk(sp.width, sp.height), g = c.getContext('2d'), A = from ? edge(from) : [[-pad, -pad], [-pad, U + pad]], B = to < 1 ? edge(to) : [[L + pad, -pad], [L + pad, U + pad]], mid = (from + to) / 2 * L;
        g.beginPath(); line(g, A); line(g, [...B].reverse(), true); g.closePath(); g.save(); g.clip(); g.drawImage(whole, 0, 0); g.restore();
        g.globalCompositeOperation = 'source-atop'; g.lineJoin = 'round'; for (const [E, on] of [[A, from > 0], [B, to < 1]]) if (on) for (const [lw, al] of [[.2, .35], [.09, .55]]) { g.beginPath(); line(g, E); g.lineWidth = lw * U; g.strokeStyle = `rgba(0,0,0,${al})`; g.stroke(); }
        [c.ax, c.ay] = T(mid, U / 2); from = to; return { c, x: mid / U, y: .5, r: r * flip, dx, dy: dy * flip, deep };
      });
    })();
  }

  /* ---------- dym, żar i tła ---------- */
  const blob = (stops, s = 64) => { const c = mk(s, s), g = c.getContext('2d'), r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); stops.forEach(([o, k]) => r.addColorStop(o, C(k))); g.fillStyle = r; g.fillRect(0, 0, s, s); return c; };
  let puff = null, glow, hot;
  function stuff() {
    if (puff) return; glow = blob([[0, 'rgba(236,255,226,1)'], [.25, 'rgba(176,255,176,.75)'], [.6, 'rgba(70,220,120,.22)'], [1, 'rgba(40,180,90,0)']]);
    hot = blob([[0, 'rgba(255,255,248,1)'], [.45, 'rgba(226,255,214,.9)'], [1, 'rgba(120,255,150,0)']]);
    puff = [0, 1, 2].map(k => { const c = mk(96, 96), g = c.getContext('2d'), b = blob([[0, 'rgba(150,205,165,.5)'], [.5, 'rgba(98,150,114,.3)'], [1, 'rgba(60,110,80,0)']]); for (let i = 0; i < 11; i++) { const s = 30 + 34 * hash(i, k), an = hash(i, k + 9) * 6.28, r = 20 * hash(i, k + 5); g.drawImage(b, 48 + Math.cos(an) * r - s / 2, 48 + Math.sin(an) * r - s / 2, s, s); } return c; });
  }
  function backdrop(w, kind, cols, rows, m = .9, z = .95) {
    const h = Math.round(w * (rows + z) / (cols + z)), c = mk(w, h), g = c.getContext('2d'), u = w / (cols + z), im = g.createImageData(w, h), D = im.data;
    const A = { day: [[13, 44, 58], [40, 92, 104], [126, 178, 180]], map: [[2, 13, 8], [5, 24, 15], [16, 52, 33]] }[kind];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const X = x / u, Y = y / u, i = (y * w + x) * 4, n = hash(x, y) - .5; let p;
      if (A) {   // mapa morska: głębie i warstwice
        const f = .5 + .2 * Math.sin(X * .55 + 1.3 * Math.sin(Y * .42)) + .17 * Math.sin(Y * .73 - X * .31 + 2) + .07 * Math.sin(X * 1.7 + Y * 1.1), b = f * 6, q = Math.abs(b - Math.round(b)), t = Math.floor(b) / 6, e = clamp(1 - q * u / 6 / .9) * .42;
        p = [0, 1, 2].map(k => A[0][k] + (A[1][k] - A[0][k]) * t + (A[2][k] - A[0][k]) * e + n * 9);
      } else { const d = Math.hypot(X - m - cols / 2, Y - m - rows / 2) / (Math.min(cols, 10) * .72), l = 1 - clamp(d) * .6, k = n * 4; p = [1 + 2 * l + k * .4, 5 + 11 * l + k, 3 + 6 * l + k * .6]; }
      if (kind !== 'day') p = tone(...p);
      D[i] = p[0]; D[i + 1] = p[1]; D[i + 2] = p[2]; D[i + 3] = 255;
    }
    g.putImageData(im, 0, 0); g.setTransform(u, 0, 0, u, m * u, m * u);
    if (kind === 'day') { g.fillStyle = 'rgba(170,214,214,.5)'; g.font = '.2px sans-serif'; for (let i = 0; i < 26; i++) g.fillText(4 + Math.floor(hash(i, 1) * 60), hash(i, 2) * (cols - .4) + .1, hash(i, 3) * (rows - .3) + .25); }
    else if (!A && rows > 5) { g.strokeStyle = C('rgba(120,255,170,.19)'); g.lineWidth = .024; g.beginPath(); rings(g, cols, rows); g.stroke(); }
    g.lineWidth = .024; g.strokeStyle = { day: 'rgba(205,232,232,.4)', map: C('rgba(110,220,150,.17)') }[kind] || C('rgba(100,235,150,.19)');
    for (let i = 0; i <= cols; i++) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, rows); g.stroke(); } for (let i = 0; i <= rows; i++) { g.beginPath(); g.moveTo(0, i); g.lineTo(cols, i); g.stroke(); }
    return c;
  }

  // echo pudła: mała, nieregularna plamka, na każdym polu inna, trochę większa od kropek pól wykluczonych
  const echoes = {};
  function echo(i) {
    return echoes[i] ??= (() => {
      const S = 48, c = mk(S, S), g = c.getContext('2d'), im = g.createImageData(S, S), col = tone(150, 255, 184), q = k => hash(i, 20 + k), wide = 1 + .18 * q(1), tilt = q(2) * 3.14;
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const X0 = (x + .5) / S * 2 - 1, Y0 = (y + .5) / S * 2 - 1, X = (X0 * Math.cos(tilt) + Y0 * Math.sin(tilt)) / wide, Y = (Y0 * Math.cos(tilt) - X0 * Math.sin(tilt)) * wide, a = Math.atan2(Y, X);
        const rim = .5 * (1 + .12 * Math.sin(a * 2 + q(3) * 6) + .1 * Math.sin(a * 3 + q(4) * 6) + .06 * Math.sin(a * 5 + q(5) * 6) + .03 * Math.sin(a * 9 + q(6) * 6));
        im.data.set([col[0], col[1], col[2], 255 * clamp((rim - Math.hypot(X, Y)) * 4.5) * (.8 + .2 * hash(x + i, y))], (y * S + x) * 4);
      }
      g.putImageData(im, 0, 0); return c;
    })();
  }

  // rozjaśnianie: ekran nakładany sam na siebie podnosi ciemne partie, a nie przepala jasnych; na końcu wraca właściwa barwa
  let gain = 0, glare = 0;
  // poświata przesterowanego ekranu: same jasne miejsca, rozmyte przez kilka pomniejszeń, dodane do obrazu
  const mips = [];
  function halo(cv) {
    let from = cv; [4, 9, 20].forEach((k, i) => { const w = Math.ceil(cv.width / k), h = Math.ceil(cv.height / k), m = mips[i] ??= mk(1, 1); if (m.width !== w || m.height !== h) { m.width = w; m.height = h; } const g = m.getContext('2d'); g.globalCompositeOperation = 'copy'; g.imageSmoothingQuality = 'high'; g.drawImage(from, 0, 0, w, h); if (!i) { g.globalCompositeOperation = 'multiply'; g.drawImage(m, 0, 0); } from = m; });
    const a = mips[1].getContext('2d'); a.globalCompositeOperation = 'lighter'; a.imageSmoothingQuality = 'high'; a.drawImage(mips[2], 0, 0, mips[1].width, mips[1].height);
    const b = mips[0].getContext('2d'); b.globalCompositeOperation = 'lighter'; b.imageSmoothingQuality = 'high'; b.drawImage(mips[1], 0, 0, mips[0].width, mips[0].height); return mips[0];
  }
  // obraz nałożony na siebie: ciemne miejsca jaśnieją, jasne się nasycają
  function push(cv, g, n) { g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'screen'; for (let k = n; k > .01; k--) { g.globalAlpha = Math.min(1, k); g.drawImage(cv, 0, 0); } g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
  // jasność: najmocniej statki (warstwa top), potem siatka, najmniej tło i poświata wiązki
  function lift(cv, g, top, grid, radar) {
    if (!top) { if (gain) push(cv, g, Math.min(gain, 2.4)); if (!radar || !glare) return; }
    else {
      push(cv, g, gain * .28); grid(Math.min(1, gain * .055)); g.setTransform(1, 0, 0, 1, 0, 0);
      push(top, top.getContext('2d'), gain * (radar ? .62 : .7)); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.drawImage(top, 0, 0);
      g.globalCompositeOperation = 'multiply'; g.globalAlpha = Math.min(1, gain * .5); g.fillStyle = red ? 'rgb(255,150,128)' : 'rgb(178,255,200)'; g.fillRect(0, 0, cv.width, cv.height);
    }
    if (radar && glare) { const b = halo(cv); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'lighter'; for (let k = top ? glare * .55 : glare; k > .01; k--) { g.globalAlpha = Math.min(1, k); g.drawImage(b, 0, 0, cv.width, cv.height); } }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  }
  let still = false; const hold = v => { still = v; if (!v) scopes.forEach(s => s.dirty = true); };   // w czasie gestu dwoma palcami obraz tylko się skaluje, a ostry rysuje się po nim
  function light(v, h) { gain = v; glare = h; scopes.forEach(s => s.dirty = true); }
  /* ---------- ekran ---------- */
  // okręgi radaru co 2,5 pola; na wysokiej planszy dochodzą większe, przycięte do jej boków, żeby wypełniały całą
  function rings(g, C, R) { const wide = C > R, S = Math.min(C, R); for (const r of Math.max(C, R) > 10 ? [2.5, 4.97, 7.5, 9.97] : [2.5, 4.97]) { const a = (r * 2 > S ? Math.acos(S / 2 / r) : 0) + (wide ? Math.PI / 2 : 0), e = (wide ? 2 : 1) * Math.PI - a + (wide ? Math.PI / 2 * 0 : 0); for (const b of [0, Math.PI]) { g.moveTo(C / 2 + r * Math.cos(a + b), R / 2 + r * Math.sin(a + b)); g.arc(C / 2, R / 2, r, a + b, e + b); } } }
  const scopes = [], SWEEP = 9;
  // gęstość pikseli dużych ekranów: gdy telefon nie nadąża z klatkami, schodzi o stopień
  const DENSE = [2, 1.6, 1.3]; let grade = 0, beats = [], prev = 0;
  function pace(now) {
    const d = now - prev; prev = now; if (d > 300 || d <= 0 || grade > 1) { if (d > 300) beats = []; return; }
    beats.push(d); if (beats.length < 60) return; const slow = beats.slice().sort((a, b) => a - b)[36]; beats = []; if (slow > 42) { grade++; scopes.forEach(s => s.dirty = true); }
  }
  // części obrotu od czoła wiązki: miękkie narastanie, pełna jasność statków, zgaśnięcie
  const RISE = .09, HOLD = .41, FADE = 330 / 360, rise = d => ease(Math.min(1, d / RISE));
  const spotOn = (s, q) => s.v ? { x: s.x + 1 - q.y, y: s.y + q.x } : { x: s.x + q.x, y: s.y + q.y };
  class Scope {
    // edge: margines z lewej i z góry na litery i cyfry; span: oba marginesy razem
    constructor(cv, kind, cols = 10, rows = 10, edge = .9, span = .95) { this.m = edge; this.z = span; this.cv = cv; this.g = cv.getContext('2d'); this.kind = kind; this.cols = cols; this.rows = rows; this.d = { ships: [], marks: {}, dead: new Set() }; this.fx = []; this.dirty = true; this.last = 0; scopes.push(this); }
    set(d) { this.d = d; this.dirty = true; }
    // Działko okrętu s obraca się ku polu (x, y) przez ms. Zwraca, skąd wyleci pocisk: wylot, kąt i rozstaw luf, wszystko w kratkach.
    take(s, k, x, y, ms) {
      const q = MOUNTS[s.n][k], p = spotOn(s, q), a = Math.atan2(y - p.y, x - p.x), l = q.s * (q.kind === 'turret' ? 1.75 : .8), rest = (s.v ? 1.5708 : 0) + (q.dir < 0 ? 3.1416 : 0), now = performance.now();
      if (!(this.gun && this.gun.s.x === s.x && this.gun.s.y === s.y && this.gun.k === k && this.gun.a === a && !this.gun.back)) this.gun = { s, k, q, p, a, rest, d: Math.atan2(Math.sin(a - rest), Math.cos(a - rest)), t: now, ms: Math.max(1, ms), end: now + 6000, kicks: [] };
      this.dirty = true; return { x: p.x + Math.cos(a) * l, y: p.y + Math.sin(a) * l, a, gap: q.kind === 'turret' && q.guns > 1 ? q.s * .38 * (q.guns - 1) / 2 : 0, s: q.s };
    }
    kick(n, gap) { const t = performance.now(); if (this.gun) this.gun.kicks = Array.from({ length: n }, (_, i) => t + i * gap); }
    rest() { const q = this.gun; if (q && !q.back) { q.back = q.end = performance.now() + 250; q.end += 450; } }
    turn(now) {   // działko wysuwa się z cienia, gdy się obraca, a po strzale wraca na swoje miejsce
      const q = this.gun; if (!q) return; if (now > q.end) { this.gun = null; this.dirty = true; return; }
      let e = ease(clamp((now - q.t) / q.ms)); if (q.back) e *= 1 - ease(clamp((now - q.back) / 450)); let j = 0; for (const t of q.kicks) if (now >= t && now < t + 90) j = 1 - (now - t) / 90;
      const a = q.rest + q.d * e, im = arm(q.q, a), x = q.p.x - .5 - Math.cos(a) * .035 * j, y = q.p.y - .5 - Math.sin(a) * .035 * j, g = this.g; g.globalCompositeOperation = 'source-over'; this.img(im, x, y, 1, 1, .45 + .55 * e); g.globalCompositeOperation = 'lighter'; this.img(im, x, y, 1, 1, .35 * e); g.globalCompositeOperation = 'source-over';
    }
    get radar() { return this.kind === 'radar'; }
    get look() { return red && this.kind === 'day' ? 'map' : this.kind; }
    live() { if (this.fx.length || this.gun) return true; if (calm.matches) return false; if (this.radar || (this.kind === 'map' && this.d.ships.some(q => q.c !== 'sunk'))) return true; const m = this.d.marks; for (const i in m) if (m[i] === 'x' && !this.d.dead.has(+i)) return true; return this.d.ships.some(q => performance.now() - q.at < 7000); }
    size() { if (still && this.w) return true; const w = Math.round(Math.min(this.rows > 10 ? 1000 : 1500, this.cv.clientWidth * Math.min(Math.max(this.rows, this.cols) > 10 ? DENSE[grade] : 2, devicePixelRatio || 1))); if (!w) return false; if (w !== this.w) { this.w = w; this.cv.width = w; this.cv.height = Math.round(w * (this.rows + this.z) / (this.cols + this.z)); this.bg = backdrop(w, this.look, this.cols, this.rows, this.m, this.z); this.u = w / (this.cols + this.z); this.dirty = true; } return true; }
    // blask po przejściu promienia radaru
    boost(x, y, T) { if (!this.radar || calm.matches) return 0; const a = (Math.atan2(y - this.rows / 2, x - this.cols / 2) / 6.2832 + 1.25) % 1, d = ((T / SWEEP - a) % 1 + 1) % 1; return Scope.wake(d); }
    // wrak pod wiązką: d to część obrotu od przejścia wiązki; jaśnieje razem z miękkim czołem poświaty, trzyma pełną jasność i powoli gaśnie
    static wake(d) { return d < HOLD ? rise(d) : d < FADE ? (1 - (d - HOLD) / (FADE - HOLD)) ** 1.35 : 0; }
    lit(x, y, T) { if (!this.radar || calm.matches) return 0; const a = (Math.atan2(y - this.rows / 2, x - this.cols / 2) / 6.2832 + 1.25) % 1; return Scope.wake(((T / SWEEP - a) % 1 + 1) % 1); }
    put(im, x, y, w, h = w, al = 1) { const g = this.g; g.globalAlpha = clamp(al); g.drawImage(im, x - w / 2, y - h / 2, w, h); }
    img(sp, x, y, w, h, al = 1) { const p = sp.pad, g = this.g; g.globalAlpha = clamp(al); g.drawImage(sp, x - p, y - p, w + 2 * p, h + 2 * p); }
    // Warstwa z nieruchomymi okrętami rysowana raz; potem co klatkę tylko maska wiązki, i to wyłącznie tam, gdzie coś stoi.
    layer(name, key, paint) {
      const q = this[name] ??= { c: mk(1, 1) }, W = this.cv.width, H = this.cv.height; key += '|' + W + red; if (q.key === key) return q; q.key = key; q.c.width = W; q.c.height = H;
      if (paint) { const g = q.c.getContext('2d'), was = this.g; g.setTransform(this.u, 0, 0, this.u, this.m * this.u, this.m * this.u); this.g = g; paint(g); this.g = was; } return q;
    }
    // Pola wokół okrętów w pełnych pikselach. Rysowanie samych prostokątów jest dla telefonu dużo lżejsze niż wycinanie ścieżką; pola się nie nakładają, bo okręty się nie stykają.
    boxes(ships) { const u = this.u, W = this.cv.width, H = this.cv.height, px = (v, m) => Math.max(0, Math.min(m, Math.round((v + this.m) * u))); return ships.map(({ s }) => { const x = px(s.x - .5, W), y = px(s.y - .5, H); return [x, y, px(s.x + (s.v ? 1 : s.n) + .5, W) - x, px(s.y + (s.v ? s.n : 1) + .5, H) - y]; }); }
    // kładzie na g okręty z warstwy base (i te, które dorysuje extra) oświetlone wiązką
    beam(g, name, ships, key, base, T, extra, passes) {
      const l = this.layer(name, key), o = l.c.getContext('2d'), u = this.u, B = this.boxes(ships); o.setTransform(1, 0, 0, 1, 0, 0); o.globalAlpha = 1; o.globalCompositeOperation = 'source-over';
      for (const [x, y, w, h] of B) { o.clearRect(x, y, w, h); o.drawImage(base, x, y, w, h, x, y, w, h); }
      if (extra) { o.save(); o.setTransform(u, 0, 0, u, this.m * u, this.m * u); extra(o); o.restore(); }
      const k = o.createConicGradient(T / SWEEP % 1 * 6.2832 - 1.5708, (this.cols / 2 + this.m) * u, (this.rows / 2 + this.m) * u); for (const d of [1, FADE, .88, .84, .78, .72, .66, .6, .54, .47, HOLD, RISE, .08, .07, .06, .05, .04, .03, .02, .01, 0]) k.addColorStop(1 - d, `rgba(0,0,0,${(1 - Scope.wake(d)).toFixed(3)})`);
      o.globalCompositeOperation = 'destination-out'; o.globalAlpha = 1; o.fillStyle = k; for (const b of B) o.fillRect(...b); o.globalCompositeOperation = 'source-over';
      this.stamp(g, l.c, B, passes);
    }
    stamp(g, c, B, passes) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); for (const [op, al] of passes) { g.globalCompositeOperation = op; g.globalAlpha = al; for (const [x, y, w, h] of B) if (w > 0 && h > 0) g.drawImage(c, x, y, w, h, x, y, w, h); } g.restore(); }
    static calmed(q, now) { return !q.at || now - q.at > 5200; }   // wrak już leży na dnie i się nie rusza
    draw(now) {
      if (!this.size()) return; const main = this.cv.getContext('2d'); let g = this.g = main, top = null; const T = now / 1000, { ships, marks, dead } = this.d, still = calm.matches; stuff(); this.dirty = false; this.last = now;
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.drawImage(this.bg, 0, 0); g.setTransform(this.u, 0, 0, this.u, this.m * this.u, this.m * this.u);
      const C = this.cols, R = this.rows, nv = this.radar ? 'nv' : this.look;
      g.save(); g.beginPath(); g.rect(0, 0, C, R); g.clip();
      if (this.radar && !still) {
        const turn = T / SWEEP, an = turn % 1 * 6.2832 - 1.5708;
        if (g.createConicGradient) {   // bez kreski: miękka poświata, która narasta i gaśnie jak luminofor
          const k = g.createConicGradient(an, C / 2, R / 2); for (let q = 0; q <= 40; q++) { const d = 1 - q / 40; k.addColorStop(q / 40, tint(`rgba(70,235,130,${(.16 / (1 + gain * .6) * rise(d) * Math.max(0, 1 - d / FADE) ** 1.6).toFixed(4)})`)); }
          g.globalAlpha = 1; g.fillStyle = k; g.fillRect(0, 0, C, R);
        }
        g.fillStyle = tint('#7dffac');   // drobne echa od fal, najwięcej przy środku, co obrót inne
        for (let i = 0; i < 46; i++) { const a = i / 46, d = ((turn - a) % 1 + 1) % 1, n = Math.floor(turn - a), rr = .25 + 4.6 * hash(i, n) ** 2.1, th = a * 6.2832 - 1.5708; g.globalAlpha = .6 * rise(d) * Math.exp(-d * 7) * hash(i, n + 5); g.fillRect(C / 2 + Math.cos(th) * rr, R / 2 + Math.sin(th) * rr, .05, .05); }
      }
      if (gain && this.look !== 'day') {   // od tego miejsca rysuję na osobnej warstwie, żeby rozjaśnić ją mocniej niż tło
        top = this.top ??= mk(1, 1); if (top.width !== this.cv.width || top.height !== this.cv.height) { top.width = this.cv.width; top.height = this.cv.height; }
        g.restore(); g = this.g = top.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, top.width, top.height); g.setTransform(this.u, 0, 0, this.u, this.m * this.u, this.m * this.u); g.save(); g.beginPath(); g.rect(0, 0, C, R); g.clip();
      }
      if (this.d.last >= 0) { const x = this.d.last % C, y = Math.floor(this.d.last / C); g.globalAlpha = 1; g.strokeStyle = this.radar ? tint('#e4ffe9') : red ? '#ffd9c8' : '#ffd37a'; g.lineWidth = .05; for (const [a, b, i, j] of [[0, 0, 1, 1], [1, 0, -1, 1], [0, 1, 1, -1], [1, 1, -1, -1]]) { g.beginPath(); g.moveTo(x + a + i * .28 - i * .0, y + b + j * .03); g.lineTo(x + a + i * .03, y + b + j * .03); g.lineTo(x + a + i * .03, y + b + j * .28); g.stroke(); } }
      // pudła i pola, w które nie ma już po co strzelać
      for (const i in marks) if (marks[i] !== 'x') {
        const x = i % C + .5, y = Math.floor(i / C) + .5, b = this.boost(x, y, T), o = marks[i] === 'o', al = this.radar ? (o ? .42 + .58 * b : .2 + .55 * b) : o ? .42 : .25; g.strokeStyle = g.fillStyle = tint('#9dffbe'); g.globalAlpha = al;
        if (!o) { g.beginPath(); g.arc(x, y, .05, 0, 7); g.fill(); continue; }
        g.save(); g.translate(x, y); g.rotate(this.radar ? Math.atan2(x - C / 2, R / 2 - y) : (hash(+i, 9) - .5) * 1.2); g.globalAlpha = Math.min(1, al * 1.15); g.drawImage(echo(+i), -.2, -.2, .4, .4);
        if (b > .3) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, (b - .3) * 1.3); g.drawImage(echo(+i), -.23, -.23, .46, .46); } g.restore();
      }
      const blink = still ? 1 : ease(clamp(.5 + 1.6 * Math.sin(T * 5.2)));   // odkryte po przegranej okręty mrugają
      const fires = new Set(), wrecks = ships.filter(q => q.c === 'sunk'), cellsOf = s => Array.from({ length: s.n }, (_, k) => s.v ? (s.y + k) * C + s.x : s.y * C + s.x + k), ours = new Set(ships.filter(q => q.own).flatMap(q => cellsOf(q.s)));
      for (const q of ships) if (q.c !== 'sunk' && !q.own) { const s = q.s, w = s.v ? 1 : s.n, h = s.v ? s.n : 1;
        if (this.look === 'map') {   // własne, jeszcze pływające: jasna sylwetka z poświatą, żeby od razu było je widać
          const sp = sprite(s.n, s.v, nv), beat = this.kind === 'map' && !still ? .5 - .5 * Math.cos(T * 2.4) : .75; g.save(); g.shadowColor = tint(`rgba(140,255,180,${(.3 + .7 * beat).toFixed(2)})`); g.shadowBlur = this.u * .4; this.img(sp, s.x, s.y, w, h, .72 + .28 * beat); g.restore(); g.save(); g.globalCompositeOperation = 'lighter'; this.img(sp, s.x, s.y, w, h, .1 + .85 * beat); g.restore();
        } else this.img(sprite(s.n, s.v, nv), s.x, s.y, w, h, q.c === 'ghost' ? (.3 + .7 * blink) / (1 + gain * .5) : 1); }
      for (const q of ships) if (q.c === 'bad') {   // stoi za blisko innego: czerwone pole; w czerwonej Pro wszystko jest czerwone, więc dochodzą ukośne pasy i jasna ramka
        const s = q.s, w = s.v ? 1 : s.n, h = s.v ? s.n : 1; g.save(); g.beginPath(); g.rect(s.x, s.y, w, h); g.clip(); g.globalAlpha = red ? .5 : .42; g.fillStyle = '#ff2a1c'; g.fillRect(s.x, s.y, w, h);
        if (red) { g.globalAlpha = .8; g.strokeStyle = '#ffe2da'; g.lineWidth = .07; g.beginPath(); for (let d = -h; d < w; d += .34) { g.moveTo(s.x + d, s.y + h); g.lineTo(s.x + d + h, s.y); } g.stroke(); }
        g.globalAlpha = 1; g.strokeStyle = red ? '#fff1ec' : '#ff5a4c'; g.lineWidth = .18; g.strokeRect(s.x, s.y, w, h); g.restore();
      }
      const id = l => l.map(q => [q.s.n, q.s.x, q.s.y, +!!q.s.v, q.c === 'sunk' ? 1 : 0, Scope.calmed(q, now) ? 1 : 0].join()).join(';');
      const dim = (g, c, ships, al) => this.stamp(g, c, this.boxes(ships), [['source-over', al]]);
      const sweep = this.radar && !still && wrecks.length && g.createConicGradient;
      if (sweep) {   // światło idzie po kadłubie razem z wiązką, piksel po pikselu
        const key = id(wrecks), rest = wrecks.filter(q => Scope.calmed(q, now)), fresh = wrecks.filter(q => !Scope.calmed(q, now)), base = this.layer('wreckBase', key, o => rest.forEach(q => this.halves(o, q, nv, 1, 1, 0))).c;
        dim(g, base, wrecks, .3); rest.forEach(q => this.shine(q, T));
        this.beam(g, 'wreckLit', wrecks, key, base, T, o => fresh.forEach(q => this.wreck(q, now, T, nv, fires, o)), [['source-over', .9], ['lighter', .7]]);
      } else for (const q of wrecks) this.wreck(q, now, T, nv, fires, null);
      // trafione, ale jeszcze na wodzie
      for (const i in marks) if (marks[i] === 'x' && !dead.has(+i) && !ours.has(+i)) {
        fires.add(+i); const x = i % C, y = Math.floor(i / C), X = j => marks[j] === 'x' && !dead.has(j), l = x > 0 && X(+i - 1), r = x < C - 1 && X(+i + 1), up = X(+i - C), dn = X(+i + C);
        if (this.radar) { const o = l || r ? 'h' : up || dn ? 'v' : 'o'; this.img(chunk(o, o === 'v' ? +up : +l, o === 'v' ? +dn : +r, Math.floor(hash(+i, 8) * 4)), x, y, 1, 1, .92); if (l || up) { } }
        else { this.put(blob0(), x + .5, y + .5, .95, .95, .85); }
      }
      for (const i of fires) this.fire(i % C + .5, Math.floor(i / C) + .5, T, i, still);
      // po przegranej: okręty, których nie udało się zatopić, w jasnej obwódce
      const frames = g => { for (const { s, c } of ships) if (c === 'ghost') {
        const w = s.v ? 1 : s.n, h = s.v ? s.n : 1, beat = blink; g.save(); g.beginPath(); g.roundRect(s.x + .02, s.y + .02, w - .04, h - .04, .36);
        g.globalAlpha = .04 + .16 * beat; g.fillStyle = tint('#8dffb4'); g.fill(); g.globalAlpha = .3 + .7 * beat; g.strokeStyle = tint('#a8ffc6'); g.shadowColor = tint('#4dff8c'); g.shadowBlur = this.u * (.25 + .3 * beat); g.lineWidth = .075; g.stroke(); g.stroke(); g.restore();
      } };
      if (!top) frames(g);
      const above = e => ours.has(Math.floor(e.y) * C + Math.floor(e.x)); for (const e of this.fx) if (!above(e)) this.burst(e, now);
      this.fx = this.fx.filter(e => now - e.t < e.life);
      g.restore(); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.strokeStyle = { day: 'rgba(215,238,238,.75)', map: tint('rgba(120,235,160,.4)') }[this.look] || tint('rgba(120,245,160,.45)'); g.lineWidth = .04; g.strokeRect(0, 0, C, R);
      this.g = main;
      if (gain || glare && this.radar) lift(this.cv, main, top, a => {
        main.setTransform(this.u, 0, 0, this.u, this.m * this.u, this.m * this.u); main.globalAlpha = a; main.strokeStyle = tint('#6bff9e'); main.lineWidth = .024; main.beginPath();
        for (let i = 0; i <= C; i++) { main.moveTo(i, 0); main.lineTo(i, R); } for (let i = 0; i <= R; i++) { main.moveTo(0, i); main.lineTo(C, i); } if (this.radar && R > 5) rings(main, C, R); main.stroke();
      }, this.radar);
      if (top) { main.setTransform(this.u, 0, 0, this.u, this.m * this.u, this.m * this.u); frames(main); main.globalAlpha = 1; }   // obwódki po rozjaśnieniu, żeby nie zalały statków
      if (ours.size) {   // własne statki na samym końcu, bo rozjaśnianie barwi wszystko na zielono albo czerwono
        const m = main, mf = new Set(), beat = still ? .7 : .5 - .5 * Math.cos(T * 2.4), power = .8 + Math.min(.6, gain * .2); m.save(); m.globalAlpha = 1; m.globalCompositeOperation = 'source-over'; m.setTransform(this.u, 0, 0, this.u, this.m * this.u, this.m * this.u); m.beginPath(); m.rect(0, 0, C, R); m.clip();
        // tak jak inne okręty: rozbłysk pod wiązką, chwila pełnej jasności i powolne gaśnięcie do bladej sylwetki
        const beam = this.radar && !still && m.createConicGradient, mine = ships.filter(q => q.own);
        const paint = (o, al, bt) => { for (const { s } of mine) { const w = s.v ? 1 : s.n, h = s.v ? s.n : 1, sp = sprite(s.n, s.v, 'own', this.gun && this.gun.s.x === s.x && this.gun.s.y === s.y ? this.gun.k : -1);
          o.save(); o.shadowColor = red ? `rgba(255,70,45,${al * .35})` : `rgba(70,150,255,${al})`; o.shadowBlur = this.u * bt; this.img(sp, s.x, s.y, w, h); this.img(sp, s.x, s.y, w, h, .6); o.restore();
          o.save(); o.globalCompositeOperation = 'lighter'; this.img(sp, s.x, s.y, w, h, .45 * power); o.restore(); } };
        if (beam) {
          const key = id(mine) + gain + (this.gun ? [this.gun.s.x, this.gun.s.y, this.gun.k] : ''), base = this.layer('ownBase', key, o => paint(o, 1, .5)).c;
          dim(m, base, mine, .3); this.beam(m, 'ownLit', mine, key, base, T, null, [['source-over', 1]]);
        } else paint(m, (.65 + .35 * beat).toFixed(2), .3 + .3 * beat);
        this.turn(now);
        for (const q of mine) for (const i of cellsOf(q.s)) if (marks[i] === 'x') { this.put(blob0(), i % C + .5, Math.floor(i / C) + .5, .95, .95, .8); mf.add(i); }
        for (const i of mf) this.fire(i % C + .5, Math.floor(i / C) + .5, T, i, still);
        for (const e of this.fx) if (above(e)) this.burst(e, now); m.restore(); m.globalAlpha = 1; m.globalCompositeOperation = 'source-over';
      }
    }
    fire(x, y, T, i, still) {
      const g = this.g, fl = still ? .8 : .72 + .18 * Math.sin(T * 11 + i) + .1 * Math.sin(T * 23 + i * 2);
      g.globalCompositeOperation = 'lighter'; this.put(glow, x, y, 1.7, 1.7, .26 * fl);
      for (let k = 0; k < 9; k++) { const p = still ? k / 9 : (T * (1.15 + .5 * hash(k, i)) + hash(k, i + 3)) % 1, w = (.3 - .2 * p) * (.75 + .5 * hash(k, i + 5)), X = x + (hash(k, i + 7) - .5) * .52 * (1 - p * .6) + .07 * Math.sin(T * 6 + k * 2) * p; this.put(p < .3 ? hot : glow, X, y + .2 - p * .95, w * (p < .3 ? 1 : 1.5), w * (p < .3 ? 1.7 : 2.6), (1 - p) * (p < .3 ? .55 : .8) * Math.min(1, p * 8)); }
      for (let k = 0; k < 4; k++) { const p = still ? .5 : (T * .7 + hash(k, i + 11)) % 1; this.put(hot, x + (hash(k, i + 12) - .5) * .7 + p * .2, y - p * 1.25, .06, .06, 1 - p); }   // iskry
      g.globalCompositeOperation = 'source-over';
      for (let k = 0; k < 7; k++) { const p = still ? k / 7 : (T * .3 + k / 7 + hash(i, 2)) % 1, w = .45 + .85 * p; this.put(puff[(k + i) % 3], x + .1 + p * .6 + .1 * Math.sin(k * 2 + T), y - .3 - p * 1.25, w, w, .95 * (1 - p) * Math.min(1, p * 6)); }
    }
    // rozbity kadłub idzie na dno i zostaje tam jako blady cień
    wreck(q, now, T, nv, fires, L) {
      const { s } = q, g = this.g, C = this.cols, age = q.at ? (now - q.at) / 1000 : 99, cs = Array.from({ length: s.n }, (_, k) => s.v ? (s.y + k) * C + s.x : s.y * C + s.x + k);
      if (age < .4 && !calm.matches) { cs.forEach(i => fires.add(i)); if (this.radar) { cs.forEach((i, k) => this.img(chunk(s.n === 1 ? 'o' : s.v ? 'v' : 'h', +(k > 0), +(k < s.n - 1), Math.floor(hash(i, 8) * 4)), i % C, Math.floor(i / C), 1, 1)); return; } }
      const k = calm.matches ? 1 : ease(clamp((age - .5) / 4.6)), w = s.v ? 1 : s.n, h = s.v ? s.n : 1, b = L ? 0 : this.boost(s.x + w / 2, s.y + h / 2, T);
      if (age < 3.4 && age >= .4 && !calm.matches) cs.forEach((i, j) => { if (age < 1.6 + j * .5) fires.add(i); });
      const al = this.radar ? (1 - k) + k * (.3 + .5 * b) : (1 - k) + k * .15, wob = .03 * Math.sin(T * .8 + s.x);
      this.halves(g, q, nv, al, k, wob); if (L && k > 0) this.halves(L, q, nv, k, k, wob);
      if (k > 0 && k < 1) { g.strokeStyle = tint('#c9ffd9'); for (let j = 0; j < 14; j++) { const f = (T * .8 + hash(j, 3)) % 1; g.globalAlpha = (1 - f) * .7 * Math.sin(k * 3.14); g.lineWidth = .025; g.beginPath(); g.arc(s.x + hash(j, 5) * w, s.y + hash(j, 6) * h, .04 + .16 * f, 0, 7); g.stroke(); } }
      if (k === 1) this.shine(q, T);
    }
    // części rozbitego kadłuba; każda jest gotowym obrazkiem, więc liczba części prawie nic nie kosztuje
    halves(g, q, nv, A, k, wob) {
      const { s } = q; for (const p of wreckage(s, nv)) {
        const X = p.x + p.dx * k, Y = p.y + (p.dy + .03) * k, z = 1 - .13 * k;
        g.save(); g.globalAlpha = clamp(A * (1 - p.deep * k)); g.translate(s.v ? s.x + 1 - Y : s.x + X, s.v ? s.y + X : s.y + Y); g.rotate(p.r * k + (k < 1 ? k * wob : 0)); g.scale(z, z);
        g.drawImage(p.c, -p.c.ax / U, -p.c.ay / U, p.c.width / U, p.c.height / U); g.restore();
      }
    }
    // poświata wraku pod wiązką
    shine(q, T) {
      if (!this.radar) return; const { s } = q, g = this.g; g.globalCompositeOperation = 'lighter';
      for (let k = 0; k < s.n; k++) { const x = s.x + (s.v ? 0 : k) + .5, y = s.y + (s.v ? k : 0) + .5, v = this.lit(x, y, T); if (v > .01) this.put(glow, x, y, 1.4, 1.4, .26 * v); } g.globalCompositeOperation = 'source-over';
    }
    blast(i, kind, delay = 0) { if (calm.matches) return; const x = i % this.cols + .5, y = Math.floor(i / this.cols) + .5; this.fx.push({ t: performance.now() + delay, x, y, kind, seed: Math.random() * 99, life: { miss: 1700, hit: 1500, small: 1100, big: 3200 }[kind] }); }
    burst(e, now) {
      const p = (now - e.t) / e.life; if (p < 0) return; const g = this.g, { x, y, seed } = e, s = (now - e.t) / 1000;
      if (e.kind === 'miss') {   // słup wody
        const r = Math.min(1, s / .9); g.strokeStyle = tint('#c4ffd8'); for (const k of [0, .16, .32]) { const q = clamp((s - k) / 1.1); if (q > 0 && q < 1) { g.globalAlpha = (1 - q) * .8; g.lineWidth = .06 * (1 - q) + .01; g.beginPath(); g.arc(x, y, .15 + q * 1.15, 0, 7); g.stroke(); } }
        for (let k = 0; k < 34; k++) { const v = 1.2 + 2.4 * hash(k, seed), a = (hash(k, seed + 1) - .5) * 1.1, X = x + Math.sin(a) * v * s * .55, Y = y - (Math.cos(a) * v * s - 2.6 * s * s); if (Y < y + .2) this.put(k % 3 ? puff[k % 3] : glow, X, Y, .16 + .3 * s, .16 + .34 * s, (1 - r) * .95); }
        return;
      }
      const B = { small: 1, hit: 1.5, big: 3.6 }[e.kind], f = Math.exp(-s * (e.kind === 'big' ? 2.6 : 5));
      g.globalCompositeOperation = 'lighter'; this.put(glow, x, y, B * 3.2 * (.5 + Math.min(1, s * 9) * .5), B * 3.2, f); this.put(hot, x, y, B * 1.2 * Math.min(1, .3 + s * 8), B * 1.2 * Math.min(1, .3 + s * 8), f * 1.2);
      for (let k = 0; k < 10; k++) { const a = hash(k, seed) * 6.28, d = B * .55 * (1 - Math.exp(-s * 5)) * hash(k, seed + 2), w = B * (.5 + .5 * hash(k, seed + 3)) * (1 - p); this.put(k % 2 ? hot : glow, x + Math.cos(a) * d, y + Math.sin(a) * d - s * .25, w, w, clamp(1 - s * (e.kind === 'big' ? 1.1 : 2.2)) * .8); }
      const q = clamp(s / (e.kind === 'big' ? .75 : .4)); if (q < 1) { g.globalAlpha = (1 - q) * .8; g.strokeStyle = tint('#dcffe4'); g.lineWidth = .12 * (1 - q) + .01; g.beginPath(); g.arc(x, y, B * 1.35 * (1 - (1 - q) ** 2), 0, 7); g.stroke(); }
      g.globalCompositeOperation = 'source-over'; const N = e.kind === 'big' ? 14 : 7;
      for (let k = 0; k < N; k++) { const a = hash(k, seed + 4) * 6.28, d = B * .5 * (1 - Math.exp(-s * 2.2)) * (.4 + hash(k, seed + 5)), w = B * (.35 + .75 * Math.min(1, s)); this.put(puff[k % 3], x + Math.cos(a) * d, y + Math.sin(a) * d * .8 - s * .38, w, w, (1 - p) * .75 * Math.min(1, s * 5)); }
      const F = { small: 7, hit: 16, big: 46 }[e.kind];   // odłamki po łukach
      for (let k = 0; k < F; k++) {
        const a = hash(k, seed + 6) * 6.28, v = B * (.7 + 1.5 * hash(k, seed + 7)), D = v * (1 - Math.exp(-s * 1.7)) * .75, z = (.9 + hash(k, seed + 8)) * s * 1.4 - 1.5 * s * s, X = x + Math.cos(a) * D, Y = y + Math.sin(a) * D - z * B * .22, o = clamp(1.15 - p * (1.1 + .5 * hash(k, 2)));
        if (o <= 0) continue; const w = (.035 + .085 * hash(k, seed + 9)) * (e.kind === 'big' ? 1.35 : 1); g.save(); g.globalAlpha = o; g.translate(X, Y); g.rotate(a + s * (4 + 9 * hash(k, seed))); g.fillStyle = k % 3 ? tint(`rgb(${(150 + 90 * (1 - p)) | 0},255,${(170 + 50 * (1 - p)) | 0})`) : tint('#17402a'); g.fillRect(-w, -w * .45, w * 2, w * .9); g.restore();
        if (k % 4 === 0 && s < 1.1) { g.globalCompositeOperation = 'lighter'; this.put(glow, X, Y, .34, .34, o * .7); g.globalCompositeOperation = 'source-over'; }
      }
    }
  }
  let scorch; const blob0 = () => scorch ??= blob([[0, 'rgba(4,14,8,.95)'], [.45, 'rgba(6,18,10,.7)'], [1, 'rgba(6,18,10,0)']]);

  let on = false, raf = 0;
  function loop(now) { raf = on ? requestAnimationFrame(loop) : 0; for (const s of scopes) if (s.dirty || (now - s.last > (s.radar ? 30 : 45) && s.live())) { if (s.radar && Math.max(s.rows, s.cols) > 10 && s.cv.clientWidth) pace(now); s.draw(now); } }
  function enable(v) { on = v; if (v) { scopes.forEach(s => s.dirty = true); if (!raf) raf = requestAnimationFrame(loop); } }
  function hue(v) { red = v; for (const k in sprites) if (!k.endsWith('day')) delete sprites[k]; for (const k in echoes) delete echoes[k]; puff = scorch = null; scopes.forEach(q => { q.w = 0; q.dirty = true; }); }
  addEventListener('resize', () => scopes.forEach(s => s.dirty = true));
  // tekstura szczotkowanej, malowanej blachy i wieżyczka działa widziana z góry
  function metal() {   // drobne, długie rysy szczotkowania
    const w = 512, h = 256, c = mk(w, h), g = c.getContext('2d'), im = g.createImageData(w, h);
    for (let y = 0; y < h; y++) { const base = hash(y, 1) - .5; let v = 0; for (let x = 0; x < w; x++) { const e = Math.min(1, Math.min(x, w - 1 - x) / 40); v += ((hash(Math.floor(x / 26) + y * 13.7, 4) - .5) - v) * .12; const l = base * .8 + v * 1.5 * e + (hash(x, y) - .5) * .25, i = (y * w + x) * 4; im.data.set(l > 0 ? [235, 244, 250, l * 46] : [6, 9, 11, -l * 72], i); } }
    g.putImageData(im, 0, 0); return c.toDataURL();
  }
  // Wieża działa: bryła opisana wysokością w pikselach, z niej kolor podstawowy i mapa załamań dla światła na pulpicie.
  function gun() {
    const S = 3, N = 106 * S, X0 = -39, Y0 = -53, h = new Float32Array(N * N), a = new Float32Array(N * N);
    const T = [[-23, -14], [-17, -21], [7, -22], [21, -13], [21, 13], [7, 22], [-17, 21], [-23, 14]], step = (e0, e1, v) => ease(clamp((v - e0) / (e1 - e0)));
    const inside = (x, y) => { let d = 99; for (let i = 0; i < 8; i++) { const [ax, ay] = T[i], [bx, by] = T[(i + 1) % 8], l = Math.hypot(bx - ax, by - ay); d = Math.min(d, ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / l); } return d; };
    const bolts = [[-15, -13], [-15, 13], [-5, -15], [-5, 15], [5, -15], [5, 15], [-17, -5], [-17, 5], [14, 0], [13, -8], [13, 8]];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = X0 + (i + .5) / S, y = Y0 + (j + .5) / S; let z = 0, c = .5; const put = (v, k) => { if (v > z) { z = v; c = k; } };
      const r = Math.hypot(x, y); if (r < 26) put(Math.min(4.5, (26 - r) * 2 + .5), .42);
      for (const s of [-7.5, 7.5]) if (x > 12 && x < 55) {   // lufy: jarzmo, płaszcz, zwężenie, wylot
        const R = x < 25 ? 5.4 : x < 26 ? 4.6 : x < 37 ? 4.1 : x < 38 ? 3.6 : x < 49.5 ? 3.3 - (x - 38) * .04 : x < 50.3 ? 2.5 : 3.7, e = Math.abs(y - s); if (e < R) put(9 + Math.sqrt(R * R - e * e) * 1.15, x > 54.2 ? .12 : x > 49.5 ? .36 : x < 25 ? .4 : .56);
      }
      const d = inside(x, y); if (d > 0) { let t = Math.min(15.5 - Math.max(0, x - 6) * .3, 5 + d * 2.1); t += .9 * step(6.4, 7.2, d); put(t, d > 6.4 && d < 7.2 ? .44 : .6); for (const [bx, by] of bolts) { const q = Math.hypot(x - bx, y - by); if (q < 1.1) put(t + Math.sqrt(1.21 - q * q) * .9, .66); } }
      { const e = Math.abs(x + 11), l = Math.abs(y); if (l < 28.5 && e < 3.1) put(13.8 + Math.sqrt(9.61 - e * e) * 1.1 - (l > 27 ? (l - 27) * 2 : 0), l > 24.5 && l < 25.6 ? .3 : .55); }   // dalmierz w poprzek wieży
      { const q = Math.hypot(x - 1, y - 7); if (q < 6.4) put(q > 5.2 ? 17.4 : 17.2 + Math.sqrt(27.1 - q * q) * .6, q > 4.7 && q < 5.4 ? .32 : .64); }   // właz
      { const X = Math.abs(x - 1), Y = Math.abs(y + 7); if (X < 4.4 && Y < 3.4) put(17.6 + Math.min(1, (4.4 - X), (3.4 - Y)) * 1.1, X < 3 && Y < 2 && Math.floor((x + 40) * .9) % 2 ? .26 : .54); }   // kratka wentylatora
      h[j * N + i] = z; a[j * N + i] = c;
    }
    const cv = mk(N, N), g = cv.getContext('2d'), im = g.createImageData(N, N), n = new Uint8Array(N * N * 4), at = (i, j) => i < 0 || j < 0 || i >= N || j >= N ? 0 : h[j * N + i];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, z = h[k]; if (!z) continue;
      let nx = (at(i - 1, j) - at(i + 1, j)) * S / 2, ny = (at(i, j - 1) - at(i, j + 1)) * S / 2; const q = Math.hypot(nx, ny), f = q > 1.5 ? 1.5 / q : 1;
      n.set([128 + nx * f * 79, 128 + ny * f * 79, z * 10, 255], k * 4);
      let o = 0; for (let w = 0; w < 8; w++) { const t = w * .785; o += Math.max(0, Math.min(6, at(Math.round(i + Math.cos(t) * 8), Math.round(j + Math.sin(t) * 8)) - z)); }   // zakamarki są ciemniejsze
      const v = a[k] * (.38 + .42 / Math.sqrt(1 + q * q)) * (1 - Math.min(.62, o * .022)) + (hash(i, j) - .5) * .02;
      im.data.set([v * 214, v * 226, v * 234, 255], k * 4);
    }
    g.putImageData(im, 0, 0); cv.relief = n; return cv;
  }
  /* ---------- pocisk: stalowa bryła obrotowa, płomień za nią i dym ---------- */
  const soft = (r, stops) => { const c = mk(r * 2, r * 2), g = c.getContext('2d'), q = g.createRadialGradient(r, r, 0, r, r, r); for (const [o, k] of stops) q.addColorStop(o, k); g.fillStyle = q; g.fillRect(0, 0, 2 * r, 2 * r); return c; };
  const vn = (x, y, s) => { const X = Math.floor(x), Y = Math.floor(y), u = ease(x - X), v = ease(y - Y), a = hash(X + s, Y), b = hash(X + 1 + s, Y), c = hash(X + s, Y + 1), d = hash(X + 1 + s, Y + 1); return a + (b - a) * u + (c - a + (a - b - c + d) * u) * v; };
  let art;
  function shotArt() {
    const cloud = (s, col) => { const N = 72, c = mk(N, N), g = c.getContext('2d'), im = g.createImageData(N, N), D = new Float32Array(N * N);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const X = x / N * 2 - 1, Y = y / N * 2 - 1, f = vn(x / 15, y / 15, s) * .55 + vn(x / 7, y / 7, s + 40) * .3 + vn(x / 3.4, y / 3.4, s + 80) * .15; D[y * N + x] = clamp((1 - Math.hypot(X, Y)) * 1.5 + (f - .55) * 1.5) * clamp((1 - Math.hypot(X, Y)) * 5); }
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, l = clamp(.62 + ((D[i] || 0) - (D[Math.max(0, i - 4 * N - 3)] || 0)) * 1.1, .2, 1.1); im.data.set([col[0] * l, col[1] * l, col[2] * l, 255 * D[i] ** 1.3], i * 4); }
      g.putImageData(im, 0, 0); return c; };
    return { grey: [1, 2, 3].map(k => cloud(k * 9, [196, 202, 204])), warm: [1, 2, 3].map(k => cloud(k * 9, [255, 138, 52])),
      hot: soft(48, [[0, 'rgba(255,250,232,1)'], [.16, 'rgba(255,222,140,.95)'], [.4, 'rgba(255,138,40,.5)'], [.7, 'rgba(240,70,14,.14)'], [1, 'rgba(200,40,0,0)']]), dark: soft(32, [[0, 'rgba(0,0,0,.75)'], [.45, 'rgba(0,0,0,.4)'], [1, 'rgba(0,0,0,0)']]), body: mk(132, 48) };
  }
  // przekrój pocisku wzdłuż osi: [promień, barwa], w pikselach strony
  const caliber = u => u < -15 || u > 21 ? 0 : u < -11 ? 4.3 + (u + 15) * .22 : u < 3 ? (u > -9.6 && u < -6.6 ? 5.6 : 5.15) : u < 18.6 ? 5.15 * Math.sqrt(Math.max(0, 1 - ((u - 3) / 17.6) ** 2.1)) + .25 : Math.max(0, 1.75 - (u - 18.6) * .42);
  function steel(cv, th, spin, night, flick) {
    const g = cv.getContext('2d'), W = cv.width, H = cv.height, im = g.createImageData(W, H), S = 3, c = Math.cos(th), s = Math.sin(th), L0 = [-.5, -.62, .6], lx = c * L0[0] + s * L0[1], ly = -s * L0[0] + c * L0[1], lz = L0[2], hl = Math.hypot(lx, ly, lz + 1);
    for (let i = 0; i < W; i++) {
      const u = (i + .5) / S - 22, r = caliber(u); if (r <= 0) continue; const nu = clamp((caliber(u - .4) - caliber(u + .4)) / .8, -1.2, 1.2), q = 1 / Math.hypot(1, nu);
      const band = u > -9.6 && u < -6.6, tip = u > 15.4, back = Math.exp(-(u + 15) / 6);
      for (let j = 0; j < H; j++) {
        const v = (j + .5) / S - 8, al = clamp((r - Math.abs(v)) * S + .5); if (!al) continue; const y = clamp(v / r, -.999, .999), nz = Math.sqrt(1 - y * y) * q, ny = y * q, nx = nu * q, phi = Math.atan2(y, Math.sqrt(1 - y * y)) + spin;
        let K = band ? [214, 128, 74] : tip ? [214, 178, 98] : [150, 160, 168], m = 1;
        if (band) m = .72 + .38 * Math.sin(phi * 14); else if (u > 1.2 && u < 2.6) K = [226, 184, 52]; else if (Math.abs(u - 15.2) < .35 || Math.abs(u + 11) < .35) m = .35; else if (!tip) { m = .93 + .1 * hash(Math.floor(u * 5), 3); const w = ((phi / 6.283 % 1) + 1) % 1; if (u > -4 && u < -.6 && w < .2 && Math.floor(u * 1.7) % 2) m *= .35; }   // bruzdy pierścienia i napisy zdradzają obrót
        const dif = Math.max(0, nx * lx + ny * ly + nz * lz), sp = Math.pow(Math.max(0, (nx * lx + ny * ly + nz * (lz + 1)) / hl), 38), up = -(s * nx + c * ny);   // odbicie: jasne niebo, ciemny horyzont
        const env = up > .12 ? .32 + .35 * up : up > -.18 ? .05 : .2, k = night ? .035 : 1, fire = (Math.max(0, -nx) * 1.6 + .55 * nz * back + .3 * Math.abs(ny) * back) * flick;
        const o = (j * W + i) * 4; for (let e = 0; e < 3; e++) im.data[o + e] = K[e] * m * (.1 + .75 * dif + env) * k + sp * 235 * (night ? .05 : 1) + fire * [255, 132, 44][e] * (.45 + K[e] / 400); im.data[o + 3] = 255 * al;
      }
    }
    g.putImageData(im, 0, 0);
  }
  // o: host, at(t) → punkt toru, ms, size(t), muzzle {x,y,angle} przy własnym strzale; oddaje uchwyt dla światła na pulpicie
  function shot(o) {
    art ??= shotArt(); const cv = document.createElement('canvas'), d = Math.min(1.5, devicePixelRatio || 1), W = innerWidth, H = innerHeight, g = cv.getContext('2d'), t0 = performance.now(), night = red, seed = Math.random() * 99;
    cv.width = W * d; cv.height = H * d; cv.style.cssText = `width:${W}px;height:${H}px`; o.host.append(cv);
    const way = t => clamp(t + .045 * Math.sin(2 * Math.PI * t)), pos = t => o.at(way(t)), head = t => { const a = pos(Math.max(0, t - .015)), b = pos(Math.min(1, t + .015)); return Math.atan2(b.y - a.y, b.x - a.x); };
    const put = (im, x, y, w, h, a, th) => { if (a <= .004) return; g.globalAlpha = Math.min(1, a); g.setTransform(d * Math.cos(th || 0), d * Math.sin(th || 0), -d * Math.sin(th || 0), d * Math.cos(th || 0), x * d, y * d); g.drawImage(im, -w / 2, -h / 2, w, h); };
    steel(art.body, head(.5), .6, night, 1);   // bryła raz na strzał: leci tak szybko, że obrotu i tak nie widać
    const puffs = [], sparks = [];
    for (let k = 0; k < 40; k++) { const t = (k + .5) / 40, p = pos(t), h = head(t), r = i => hash(k + seed, i) - .5, z = o.size(t); puffs.push({ b: t * o.ms + 25, x: p.x - Math.cos(h) * 17 * z + r(1) * 3, y: p.y - Math.sin(h) * 17 * z + r(2) * 3, vx: r(3) * 14, vy: -7 + r(4) * 12, s: (5 + 3 * hash(k, 5)) * z, e: 17 * z, l: 750 + 500 * hash(k, 6), a: .34, k: k % 3, th: r(7) * 6, w: 170 }); }
    for (let k = 0; k < 34; k++) { const t = .04 + .92 * hash(k + seed, 11), p = pos(t), h = head(t), v = -40 - 90 * hash(k, 12), n = (hash(k + seed, 13) - .5) * 70, z = o.size(t); sparks.push({ b: t * o.ms, x: p.x - Math.cos(h) * 16 * z, y: p.y - Math.sin(h) * 16 * z, vx: Math.cos(h) * v - Math.sin(h) * n, vy: Math.sin(h) * v + Math.cos(h) * n, l: 160 + 330 * hash(k, 14) }); }
    const M = o.muzzle, mz = M?.z || 1; if (M) for (let k = 0; k < 26; k++) { const side = k % 2 ? 1 : -1, r = i => hash(k + seed, i), a = M.angle + (r(21) - .5) * .7, v = (25 + 120 * r(22)) * mz; puffs.push({ b: 10 + 60 * r(23), x: M.x - Math.sin(M.angle) * 6.4 * mz * side + Math.cos(M.angle) * 5, y: M.y + Math.cos(M.angle) * 6.4 * mz * side + Math.sin(M.angle) * 5, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 8, s: (8 + 6 * r(24)) * mz, e: (30 + 22 * r(25)) * mz, l: 700 + 800 * r(26), a: .42, k: k % 3, th: r(27) * 6, w: 210, drag: 1 }); }
    function frame() {
      if (!cv.isConnected) return; const n = performance.now() - t0; if (n > o.ms + 1300) { cv.remove(); return; }
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, cv.width, cv.height);
      const live = n < o.ms, t = clamp(n / o.ms), p = pos(t), th = head(t), z = o.size(t), alt = Math.sin(Math.PI * t), flick = .82 + .3 * vn(n / 28, 0, seed);
      if (live && !night) put(art.dark, p.x + 5 + 20 * alt * z, p.y + 7 + 30 * alt * z, 52 * z, 22 * z, .75 - .4 * alt, th);   // cień na pulpicie: im wyżej, tym dalej i bledszy
      for (const q of puffs) { const a = n - q.b; if (a < 0 || a > q.l) continue; const u = a / q.l, T = a / 1000, D = q.drag ? (1 - Math.exp(-4 * T)) / 4 : T, w = q.s + (q.e * 1.5) * Math.sqrt(u) , x = q.x + q.vx * D, y = q.y + q.vy * D, f = Math.exp(-a / q.w), A = q.a * Math.min(1, a / 35) * (1 - u) ** 1.4;
        put(art.grey[q.k], x, y, w, w, A * (night ? .1 : 1) * (1 - .6 * f), q.th + u * .7); put(art.warm[q.k], x, y, w, w, A * f * 1.7, q.th + u * .7); }
      g.globalCompositeOperation = 'lighter';
      if (M && n < 170) { const u = n / 170, f = (1 - u) ** 1.3; for (const side of [-1, 1]) { const mx = M.x - Math.sin(M.angle) * 6.4 * mz * side, my = M.y + Math.cos(M.angle) * 6.4 * mz * side; for (let k = 0; k < 6; k++) { const e = (4 + k * 8) * (.45 + u) * mz, w = mz * (30 - k * 3) * (.7 + .6 * u) * (.8 + .4 * hash(k + seed, side + Math.floor(n / 30))); put(art.hot, mx + Math.cos(M.angle) * e, my + Math.sin(M.angle) * e, w * 1.7, w, f, M.angle); } } put(art.hot, M.x, M.y, 150 * mz, 150 * mz, f * .45); }
      for (const q of sparks) { const a = n - q.b; if (a < 0 || a > q.l) continue; const T = a / 1000, x = q.x + q.vx * T, y = q.y + q.vy * T + 90 * T * T, vy = q.vy + 180 * T, l = 1 - a / q.l; put(art.hot, x, y, 5 + Math.hypot(q.vx, vy) * .035, 2.6, l * 1.2, Math.atan2(vy, q.vx)); }
      if (live) {
        const tail = 15 * z, bx = p.x - Math.cos(th) * tail, by = p.y - Math.sin(th) * tail, on = Math.min(1, n / 60);
        put(art.hot, bx, by, 62 * z, 62 * z, .3 * flick * on);
        for (let k = 15; k >= 0; k--) { const b = n - k * 5.5; if (b < 0) continue; const e = pos(b / o.ms), a = head(b / o.ms), j = (vn(n / 22 - k * .55, k * .3, seed) - .5) * k * .55 * z, w = (12.5 - k * .62) * z * (.8 + .4 * vn(n / 18 + k, 5, seed)); put(art.hot, e.x - Math.cos(a) * tail - Math.sin(a) * j, e.y - Math.sin(a) * tail + Math.cos(a) * j, w * 2, w, (.8 - k * .046) * flick * on, a); }
        g.globalCompositeOperation = 'source-over'; 
        put(art.body, p.x, p.y, 44 * z * (.8 + .2 * alt), 16 * z, 1, th);
        g.globalCompositeOperation = 'lighter'; put(art.hot, bx, by, 15 * z, 11 * z, .85 * flick * on, th);
      }
      g.globalAlpha = 1; requestAnimationFrame(frame);
    }
    frame();
    return { get isConnected() { return cv.isConnected; }, getBoundingClientRect() { const t = clamp((performance.now() - t0) / o.ms), p = pos(t), h = head(t), z = 15 * o.size(t); return { left: p.x - Math.cos(h) * z, top: p.y - Math.sin(h) * z, width: 0, height: 0 }; } };
  }
  const icon = (n, mode) => sprite(n, 0, mode).toDataURL();
  // ten sam wyrwany kawałek, który radar pokaże po trafieniu; wyłania się już podczas ostrzału z karabinu
  const piece = (i, l, r, up, dn) => { const o = l || r ? 'h' : up || dn ? 'v' : 'o'; return chunk(o, o === 'v' ? +up : +l, o === 'v' ? +dn : +r, Math.floor(hash(i, 8) * 4)); };
  // działko (rocket: wyrzutnia) najbliższe polu x, y; omija te, pod którymi kadłub już płonie, jeśli jest inne
  const nearest = (s, rocket, x, y, burnt) => { const L = MOUNTS[s.n].map((q, k) => { const p = spotOn(s, q); return { k, d: Math.hypot(p.x - x, p.y - y) + (burnt(Math.floor(p.x), Math.floor(p.y)) ? 99 : 0), ok: (q.kind === 'launcher') === !!rocket }; }).filter(q => q.ok).sort((a, b) => a.d - b.d); return L[0].k; };
  return { Scope, nearest, enable, hue, hold, light, metal, gun, shot, icon, piece, get on() { return on; }, get calm() { return calm.matches; } };
})();
