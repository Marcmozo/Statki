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
      turret(x, y, s, z, dir = 1, guns = 2) { M.cyl(x, y, s * .62, z * .8, .5); M.poly([[x - s * .55 * dir, y - s * .42], [x + s * .3 * dir, y - s * .5], [x + s * .62 * dir, y - s * .26], [x + s * .62 * dir, y + s * .26], [x + s * .3 * dir, y + s * .5], [x - s * .55 * dir, y + s * .42]], z, .7); for (let g = 0; g < guns; g++) { const o = (g - (guns - 1) / 2) * s * .38; M.bar(x + s * .5 * dir, y + o, x + s * 1.75 * dir, y + o, s * .085, z * .86, .46); } }
    };
    return M;
  }
  // obrys kadłuba: rufa z lewej, ostry dziób z prawej
  const outline = (n, b, stern, bow) => { const P = [], k = 14, y = .5, xs = .07, xe = n - .05; for (let i = 0; i <= k; i++) { const t = i / k; P.push([xe - bow * (1 - t), y - b * (1 - t ** 2.3)]); } const top = [[xs, y - b * stern], [xs + .22, y - b * .96], ...P]; return [...top, ...top.slice(0, -1).reverse().map(([X, Y]) => [X, 1 - Y])]; };
  const SHIPS = {
    4() {   // lotniskowiec
      const M = model(4); M.hull([[.06, .27], [.06, .78], [.5, .86], [2.7, .86], [3.05, .74], [3.62, .7], [3.94, .58], [3.94, .4], [3.1, .3], [2.5, .12], [1, .1], [.7, .2]], .13, .4);
      M.line(.14, .56, 2.72, .2, .009, .95); M.line(.14, .36, 2.2, .13, .009, .9); M.line(.16, .46, 2.55, .165, .008, .85, 13);
      M.line(2.5, .5, 3.84, .44, .008, .85); M.line(2.5, .64, 3.7, .6, .008, .85); for (const x of [.55, .72, .89]) M.line(x, .28, x + .05, .52, .005, .16);
      for (const [x, y, w] of [[1.12, .74, .3], [2.3, .74, .3], [2.72, .72, .24]]) { M.line(x, y, x + w, y, .005, .2); M.line(x, y, x, y + .1, .005, .2); M.line(x + w, y, x + w, y + .1, .005, .2); }
      M.box(1.6, .71, .56, .12, .24, .66); M.box(1.7, .725, .34, .09, .33, .72); M.box(1.78, .735, .14, .07, .4, .6); M.cyl(1.99, .77, .035, .44, .8); M.bar(1.72, .77, 1.6, .77, .012, .3, .5); M.cyl(1.85, .77, .014, .52, .85);
      const jet = (x, y, r) => { const c = Math.cos(r), s = Math.sin(r), q = P => P.map(([X, Y]) => [x + X * c - Y * s, y + X * s + Y * c]); M.poly(q([[.085, 0], [.02, .014], [-.01, .06], [-.035, .06], [-.03, .016], [-.055, .03], [-.07, .03], [-.06, 0], [-.07, -.03], [-.055, -.03], [-.03, -.016], [-.035, -.06], [-.01, -.06], [.02, -.014]]), .165, .82); };
      jet(1.2, .67, -.9); jet(1.36, .68, -.9); jet(1.5, .64, -.9); jet(2.36, .67, -.7); jet(2.55, .57, -.05); jet(2.9, .63, -.04); jet(.3, .7, -.4); jet(.46, .73, -.4); jet(1.6, .27, -.15); jet(3.2, .47, -.04);
      return M;
    },
    3() {   // krążownik
      const M = model(3); M.hull(outline(3, .27, .72, 1.25), .1, .46);
      M.turret(2.18, .5, .17, .19, 1, 3); M.turret(1.86, .5, .17, .25, 1, 3); M.turret(.5, .5, .17, .19, -1, 3);
      M.box(.78, .34, .92, .32, .17, .62); M.box(1.32, .37, .34, .26, .28, .7); M.box(1.42, .4, .2, .2, .37, .74); M.cyl(1.5, .5, .055, .46, .8); M.bar(1.5, .36, 1.5, .64, .012, .42, .7);
      for (const x of [1.18, .95]) { M.cyl(x, .5, .085, .33, .6); M.cyl(x, .5, .055, .331, .12); } M.box(1.04, .41, .06, .18, .26, .56);
      for (const [x, s] of [[1.25, -1], [1.02, -1], [.84, -1], [1.25, 1], [1.02, 1], [.84, 1]]) { M.cyl(x, .5 + s * .2, .036, .17, .72); M.bar(x, .5 + s * .2, x + .05, .5 + s * .265, .008, .16, .45); }
      M.line(2.5, .44, 2.75, .49, .006, .25); M.line(2.5, .56, 2.75, .51, .006, .25); M.cyl(2.5, .5, .022, .14, .6); M.ring(.2, .5, .085, .008, .85); return M;
    },
    2() {   // niszczyciel
      const M = model(2); M.hull(outline(2, .235, .78, .95), .09, .46);
      M.turret(1.47, .5, .15, .18, 1, 1); M.box(.62, .35, .62, .3, .16, .62); M.box(.98, .37, .24, .26, .27, .7); M.box(1.03, .4, .13, .2, .34, .74); M.cyl(1.0, .5, .04, .42, .82); M.bar(1.0, .4, 1.0, .6, .01, .38, .7);
      M.box(.72, .42, .14, .16, .28, .58); M.box(.745, .445, .09, .11, .281, .12); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) M.box(1.25 + i * .035, .45 + j * .055, .027, .043, .125, .3);
      M.cyl(.9, .33, .03, .2, .7); M.cyl(.9, .67, .03, .2, .7); M.ring(.34, .5, .12, .009, .9); M.line(.31, .45, .31, .55, .008, .9); M.line(.37, .45, .37, .55, .008, .9); M.line(.31, .5, .37, .5, .008, .9); return M;
    },
    1() {   // kuter patrolowy
      const M = model(1); M.hull(outline(1, .19, .85, .55), .075, .48); M.box(.26, .38, .3, .24, .15, .68); M.box(.36, .4, .15, .2, .21, .74); M.box(.47, .41, .03, .18, .2, .18); M.cyl(.33, .5, .03, .28, .8); M.bar(.33, .43, .33, .57, .009, .26, .7);
      M.turret(.68, .5, .08, .12, 1, 1); M.box(.12, .42, .08, .16, .1, .36); return M;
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
    map: v => tone(v * 158 + 4, v * 240 + 8, v * 186 + 6)
  };
  const models = {}, sprites = {};
  const sprite = (n, v, mode) => sprites[n + (v ? 'v' : 'h') + mode] ??= bake(models[n] ??= SHIPS[n](), v, RAMP[mode]);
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

  /* ---------- dym, żar i tła ---------- */
  const blob = (stops, s = 64) => { const c = mk(s, s), g = c.getContext('2d'), r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); stops.forEach(([o, k]) => r.addColorStop(o, C(k))); g.fillStyle = r; g.fillRect(0, 0, s, s); return c; };
  let puff = null, glow, hot;
  function stuff() {
    if (puff) return; glow = blob([[0, 'rgba(236,255,226,1)'], [.25, 'rgba(176,255,176,.75)'], [.6, 'rgba(70,220,120,.22)'], [1, 'rgba(40,180,90,0)']]);
    hot = blob([[0, 'rgba(255,255,248,1)'], [.45, 'rgba(226,255,214,.9)'], [1, 'rgba(120,255,150,0)']]);
    puff = [0, 1, 2].map(k => { const c = mk(96, 96), g = c.getContext('2d'), b = blob([[0, 'rgba(150,205,165,.5)'], [.5, 'rgba(98,150,114,.3)'], [1, 'rgba(60,110,80,0)']]); for (let i = 0; i < 11; i++) { const s = 30 + 34 * hash(i, k), an = hash(i, k + 9) * 6.28, r = 20 * hash(i, k + 5); g.drawImage(b, 48 + Math.cos(an) * r - s / 2, 48 + Math.sin(an) * r - s / 2, s, s); } return c; });
  }
  function backdrop(w, kind, cols, rows) {
    const h = Math.round(w * (rows + .95) / (cols + .95)), c = mk(w, h), g = c.getContext('2d'), u = w / (cols + .95), im = g.createImageData(w, h), D = im.data;
    const A = { day: [[13, 44, 58], [40, 92, 104], [126, 178, 180]], map: [[2, 13, 8], [5, 24, 15], [16, 52, 33]] }[kind];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const X = x / u, Y = y / u, i = (y * w + x) * 4, n = hash(x, y) - .5; let p;
      if (A) {   // mapa morska: głębie i warstwice
        const f = .5 + .2 * Math.sin(X * .55 + 1.3 * Math.sin(Y * .42)) + .17 * Math.sin(Y * .73 - X * .31 + 2) + .07 * Math.sin(X * 1.7 + Y * 1.1), b = f * 6, q = Math.abs(b - Math.round(b)), t = Math.floor(b) / 6, e = clamp(1 - q * u / 6 / .9) * .42;
        p = [0, 1, 2].map(k => A[0][k] + (A[1][k] - A[0][k]) * t + (A[2][k] - A[0][k]) * e + n * 9);
      } else { const d = Math.hypot(X - .9 - cols / 2, Y - .9 - rows / 2) / (cols * .72), l = 1 - clamp(d) * .6, k = n * 4; p = [1 + 2 * l + k * .4, 5 + 11 * l + k, 3 + 6 * l + k * .6]; }
      if (kind !== 'day') p = tone(...p);
      D[i] = p[0]; D[i + 1] = p[1]; D[i + 2] = p[2]; D[i + 3] = 255;
    }
    g.putImageData(im, 0, 0); g.setTransform(u, 0, 0, u, .9 * u, .9 * u);
    if (kind === 'day') { g.fillStyle = 'rgba(170,214,214,.5)'; g.font = '.2px sans-serif'; for (let i = 0; i < 26; i++) g.fillText(4 + Math.floor(hash(i, 1) * 60), hash(i, 2) * (cols - .4) + .1, hash(i, 3) * (rows - .3) + .25); }
    else if (!A && rows > 5) { g.strokeStyle = C('rgba(120,255,170,.1)'); g.lineWidth = .022; for (const r of [2.5, 4.97]) { g.beginPath(); g.arc(cols / 2, rows / 2, r, 0, 7); g.stroke(); } }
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

  /* ---------- ekran ---------- */
  const scopes = [], SWEEP = 9;
  class Scope {
    constructor(cv, kind, cols = 10, rows = 10) { this.cv = cv; this.g = cv.getContext('2d'); this.kind = kind; this.cols = cols; this.rows = rows; this.d = { ships: [], marks: {}, dead: new Set() }; this.fx = []; this.dirty = true; this.last = 0; scopes.push(this); }
    set(d) { this.d = d; this.dirty = true; }
    get radar() { return this.kind === 'radar'; }
    get look() { return red && this.kind === 'day' ? 'map' : this.kind; }
    live() { if (this.fx.length) return true; if (calm.matches) return false; if (this.radar || (this.kind === 'map' && this.d.ships.some(q => q.c !== 'sunk'))) return true; const m = this.d.marks; for (const i in m) if (m[i] === 'x' && !this.d.dead.has(+i)) return true; return this.d.ships.some(q => performance.now() - q.at < 7000); }
    size() { const w = Math.round(this.cv.clientWidth * Math.min(2, devicePixelRatio || 1)); if (!w) return false; if (w !== this.w) { this.w = w; this.cv.width = w; this.cv.height = Math.round(w * (this.rows + .95) / (this.cols + .95)); this.bg = backdrop(w, this.look, this.cols, this.rows); this.u = w / (this.cols + .95); this.dirty = true; } return true; }
    // blask po przejściu promienia radaru
    boost(x, y, T) { if (!this.radar || calm.matches) return 0; const a = (Math.atan2(y - this.rows / 2, x - this.cols / 2) / 6.2832 + 1.25) % 1, d = ((T / SWEEP - a) % 1 + 1) % 1; return Math.exp(-d * 3.4); }
    put(im, x, y, w, h = w, al = 1) { const g = this.g; g.globalAlpha = clamp(al); g.drawImage(im, x - w / 2, y - h / 2, w, h); }
    img(sp, x, y, w, h, al = 1) { const p = sp.pad, g = this.g; g.globalAlpha = clamp(al); g.drawImage(sp, x - p, y - p, w + 2 * p, h + 2 * p); }
    draw(now) {
      if (!this.size()) return; const g = this.g, T = now / 1000, { ships, marks, dead } = this.d, still = calm.matches; stuff(); this.dirty = false; this.last = now;
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.drawImage(this.bg, 0, 0); g.setTransform(this.u, 0, 0, this.u, .9 * this.u, .9 * this.u);
      const C = this.cols, R = this.rows, nv = this.radar ? 'nv' : this.look;
      g.save(); g.beginPath(); g.rect(0, 0, C, R); g.clip();
      if (this.radar && !still) {
        const turn = T / SWEEP, an = turn % 1 * 6.2832 - 1.5708;
        if (g.createConicGradient) {   // jasna krawędź i poświata, która gaśnie jak luminofor
          const k = g.createConicGradient(an, C / 2, R / 2); for (let q = 0; q <= 12; q++) { const d = 1 - q / 12; k.addColorStop(q / 12, tint(`rgba(70,235,130,${(.21 * Math.exp(-d * 5.5)).toFixed(3)})`)); }
          g.globalAlpha = 1; g.fillStyle = k; g.fillRect(0, 0, C, R);
        }
        g.strokeStyle = tint('#b6ffcc'); for (const [w, a] of [[.13, .12], [.035, .75]]) { g.globalAlpha = a; g.lineWidth = w; g.beginPath(); g.moveTo(C / 2, R / 2); g.lineTo(C / 2 + Math.cos(an) * 9, R / 2 + Math.sin(an) * 9); g.stroke(); }
        g.fillStyle = tint('#7dffac');   // drobne echa od fal, najwięcej przy środku, co obrót inne
        for (let i = 0; i < 46; i++) { const a = i / 46, d = ((turn - a) % 1 + 1) % 1, n = Math.floor(turn - a), rr = .25 + 4.6 * hash(i, n) ** 2.1, th = a * 6.2832 - 1.5708; g.globalAlpha = .34 * Math.exp(-d * 9) * hash(i, n + 5); g.fillRect(C / 2 + Math.cos(th) * rr, R / 2 + Math.sin(th) * rr, .05, .05); }
      }
      if (this.d.last >= 0) { const x = this.d.last % C, y = Math.floor(this.d.last / C); g.globalAlpha = 1; g.strokeStyle = this.radar ? tint('#e4ffe9') : red ? '#ffd9c8' : '#ffd37a'; g.lineWidth = .05; for (const [a, b, i, j] of [[0, 0, 1, 1], [1, 0, -1, 1], [0, 1, 1, -1], [1, 1, -1, -1]]) { g.beginPath(); g.moveTo(x + a + i * .28 - i * .0, y + b + j * .03); g.lineTo(x + a + i * .03, y + b + j * .03); g.lineTo(x + a + i * .03, y + b + j * .28); g.stroke(); } }
      // pudła i pola, w które nie ma już po co strzelać
      for (const i in marks) if (marks[i] !== 'x') {
        const x = i % C + .5, y = Math.floor(i / C) + .5, b = this.boost(x, y, T), o = marks[i] === 'o', al = this.radar ? (o ? .42 + .4 * b : .2 + .4 * b) : o ? .42 : .25; g.strokeStyle = g.fillStyle = tint('#9dffbe'); g.globalAlpha = al;
        if (!o) { g.beginPath(); g.arc(x, y, .05, 0, 7); g.fill(); continue; }
        g.save(); g.translate(x, y); g.rotate(this.radar ? Math.atan2(x - C / 2, R / 2 - y) : (hash(+i, 9) - .5) * 1.2); g.globalAlpha = Math.min(1, al * 1.15); g.drawImage(echo(+i), -.2, -.2, .4, .4);
        if (b > .3) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = (b - .3) * .4; g.drawImage(echo(+i), -.2, -.2, .4, .4); } g.restore();
      }
      const fires = new Set(), wrecks = ships.filter(q => q.c === 'sunk');
      for (const q of ships) if (q.c !== 'sunk') { const s = q.s, w = s.v ? 1 : s.n, h = s.v ? s.n : 1;
        if (this.look === 'map') {   // własne, jeszcze pływające: jasna sylwetka z poświatą, żeby od razu było je widać
          const sp = sprite(s.n, s.v, nv), beat = this.kind === 'map' && !still ? .5 - .5 * Math.cos(T * 2.4) : .75; g.save(); g.shadowColor = tint(`rgba(140,255,180,${(.3 + .7 * beat).toFixed(2)})`); g.shadowBlur = this.u * .4; this.img(sp, s.x, s.y, w, h, .72 + .28 * beat); g.restore(); g.save(); g.globalCompositeOperation = 'lighter'; this.img(sp, s.x, s.y, w, h, .1 + .85 * beat); g.restore();
        } else this.img(sprite(s.n, s.v, nv), s.x, s.y, w, h, q.c === 'ghost' ? .5 : 1); if (q.c === 'bad') { g.globalAlpha = .3; g.fillStyle = '#ff3b30'; g.fillRect(s.x, s.y, w, h); g.globalAlpha = 1; g.strokeStyle = '#ff6a5e'; g.lineWidth = .07; g.strokeRect(s.x + .04, s.y + .04, w - .08, h - .08); } }
      for (const q of wrecks) this.wreck(q, now, T, nv, fires);
      // trafione, ale jeszcze na wodzie
      for (const i in marks) if (marks[i] === 'x' && !dead.has(+i)) {
        fires.add(+i); const x = i % C, y = Math.floor(i / C), X = j => marks[j] === 'x' && !dead.has(j), l = x > 0 && X(+i - 1), r = x < C - 1 && X(+i + 1), up = X(+i - C), dn = X(+i + C);
        if (this.radar) { const o = l || r ? 'h' : up || dn ? 'v' : 'o'; this.img(chunk(o, o === 'v' ? +up : +l, o === 'v' ? +dn : +r, Math.floor(hash(+i, 8) * 4)), x, y, 1, 1, .92); if (l || up) { } }
        else { this.put(blob0(), x + .5, y + .5, .95, .95, .85); }
      }
      for (const i of fires) this.fire(i % C + .5, Math.floor(i / C) + .5, T, i, still);
      for (const e of this.fx) this.burst(e, now); this.fx = this.fx.filter(e => now - e.t < e.life);
      g.restore(); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.strokeStyle = { day: 'rgba(215,238,238,.75)', map: tint('rgba(120,235,160,.4)') }[this.look] || tint('rgba(120,245,160,.45)'); g.lineWidth = .04; g.strokeRect(0, 0, C, R);
    }
    fire(x, y, T, i, still) {
      const g = this.g, fl = still ? .8 : .72 + .18 * Math.sin(T * 11 + i) + .1 * Math.sin(T * 23 + i * 2);
      g.globalCompositeOperation = 'lighter'; this.put(glow, x, y, 1.7, 1.7, .26 * fl);
      for (let k = 0; k < 9; k++) { const p = still ? k / 9 : (T * (1.15 + .5 * hash(k, i)) + hash(k, i + 3)) % 1, w = (.3 - .2 * p) * (.75 + .5 * hash(k, i + 5)), X = x + (hash(k, i + 7) - .5) * .52 * (1 - p * .6) + .07 * Math.sin(T * 6 + k * 2) * p; this.put(p < .3 ? hot : glow, X, y + .2 - p * .95, w * (p < .3 ? 1 : 1.5), w * (p < .3 ? 1.7 : 2.6), (1 - p) * (p < .3 ? .55 : .8) * Math.min(1, p * 8)); }
      for (let k = 0; k < 4; k++) { const p = still ? .5 : (T * .7 + hash(k, i + 11)) % 1; this.put(hot, x + (hash(k, i + 12) - .5) * .7 + p * .2, y - p * 1.25, .06, .06, 1 - p); }   // iskry
      g.globalCompositeOperation = 'source-over';
      for (let k = 0; k < 7; k++) { const p = still ? k / 7 : (T * .3 + k / 7 + hash(i, 2)) % 1, w = .45 + .85 * p; this.put(puff[(k + i) % 3], x + .1 + p * .6 + .1 * Math.sin(k * 2 + T), y - .3 - p * 1.25, w, w, .95 * (1 - p) * Math.min(1, p * 6)); }
    }
    // przełamany kadłub idzie na dno i zostaje tam jako blady cień
    wreck(q, now, T, nv, fires) {
      const { s } = q, g = this.g, C = this.cols, age = q.at ? (now - q.at) / 1000 : 99, cs = Array.from({ length: s.n }, (_, k) => s.v ? (s.y + k) * C + s.x : s.y * C + s.x + k);
      if (age < .4 && !calm.matches) { cs.forEach(i => fires.add(i)); if (this.radar) { cs.forEach((i, k) => this.img(chunk(s.n === 1 ? 'o' : s.v ? 'v' : 'h', +(k > 0), +(k < s.n - 1), Math.floor(hash(i, 8) * 4)), i % C, Math.floor(i / C), 1, 1)); return; } }
      const k = calm.matches ? 1 : ease(clamp((age - .5) / 4.6)), w = s.v ? 1 : s.n, h = s.v ? s.n : 1, cx = s.x + w / 2, cy = s.y + h / 2, b = this.boost(cx, cy, T), sp = sprite(s.n, s.v, nv), p = sp.pad * U;
      if (age < 3.4 && age >= .4 && !calm.matches) cs.forEach((i, j) => { if (age < 1.6 + j * .5) fires.add(i); });
      const al = this.radar ? (1 - k) + k * (.3 + .5 * b) : (1 - k) + k * .15, wob = .03 * Math.sin(T * .8 + s.x), parts = s.n > 1 ? 2 : 1;
      for (let j = 0; j < parts; j++) {
        const d = parts > 1 ? (j ? 1 : -1) : 1, full = s.v ? sp.height : sp.width, cut = parts > 1 ? full / 2 : full, W = s.v ? sp.width : cut, H = s.v ? cut : sp.height, px = s.v ? cx : cx + (parts > 1 ? d * s.n / 4 : 0), py = s.v ? cy + (parts > 1 ? d * s.n / 4 : 0) : cy;
        g.save(); g.globalAlpha = clamp(al); g.translate(px + (s.v ? 0 : d * k * .05), py + (s.v ? d * k * .05 : 0) + k * .05); g.rotate(d * k * (.13 + .05 * hash(s.x, s.y)) + (k < 1 ? k * wob : 0)); const z = 1 - .16 * k; g.scale(z, z);
        g.drawImage(sp, s.v ? 0 : j * cut, s.v ? j * cut : 0, W, H, -W / U / 2, -H / U / 2, W / U, H / U); g.restore();
      }
      if (k > 0 && k < 1) { g.strokeStyle = tint('#c9ffd9'); for (let j = 0; j < 14; j++) { const f = (T * .8 + hash(j, 3)) % 1; g.globalAlpha = (1 - f) * .7 * Math.sin(k * 3.14); g.lineWidth = .025; g.beginPath(); g.arc(s.x + hash(j, 5) * w, s.y + hash(j, 6) * h, .04 + .16 * f, 0, 7); g.stroke(); } }
      if (b > .05 && k === 1) { g.globalCompositeOperation = 'lighter'; for (const i of cs) this.put(glow, i % C + .5, Math.floor(i / C) + .5, 1.3, 1.3, .2 * b); g.globalCompositeOperation = 'source-over'; }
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
  function loop(now) { raf = on ? requestAnimationFrame(loop) : 0; for (const s of scopes) if (s.dirty || (now - s.last > (s.radar ? 30 : 45) && s.live())) s.draw(now); }
  function enable(v) { on = v; if (v) { scopes.forEach(s => s.dirty = true); if (!raf) raf = requestAnimationFrame(loop); } }
  function hue(v) { red = v; for (const k in sprites) if (!k.endsWith('day')) delete sprites[k]; for (const k in echoes) delete echoes[k]; puff = scorch = null; scopes.forEach(q => { q.w = 0; q.dirty = true; }); }
  addEventListener('resize', () => scopes.forEach(s => s.dirty = true));
  // tekstura szczotkowanej, malowanej blachy i wieżyczka działa widziana z góry
  function metal() {   // drobne, długie rysy szczotkowania
    const w = 512, h = 256, c = mk(w, h), g = c.getContext('2d'), im = g.createImageData(w, h);
    for (let y = 0; y < h; y++) { const base = hash(y, 1) - .5; let v = 0; for (let x = 0; x < w; x++) { const e = Math.min(1, Math.min(x, w - 1 - x) / 40); v += ((hash(Math.floor(x / 26) + y * 13.7, 4) - .5) - v) * .12; const l = base * .8 + v * 1.5 * e + (hash(x, y) - .5) * .25, i = (y * w + x) * 4; im.data.set(l > 0 ? [235, 244, 250, l * 46] : [6, 9, 11, -l * 72], i); } }
    g.putImageData(im, 0, 0); return c.toDataURL();
  }
  function gun() { const M = model(1), G = { ...M }; const m = M.m; M.cyl(.33, .5, .29, .1, .5); M.poly([[.08, .3], [.16, .24], [.44, .22], [.6, .34], [.6, .66], [.44, .78], [.16, .76], [.08, .7]], .3, .56); M.poly([[.14, .36], [.4, .32], [.5, .4], [.5, .6], [.4, .68], [.14, .64]], .36, .62); M.cyl(.24, .5, .06, .42, .68); M.box(.4, .26, .07, .05, .4, .4); M.box(.4, .69, .07, .05, .4, .4); for (const y of [.42, .58]) { M.bar(.56, y, .98, y, .032, .28, .5); M.bar(.56, y, .7, y, .046, .28, .44); M.bar(.94, y, .985, y, .042, .28, .36); } for (let i = 0; i < m.length; i++) if (M.h[i] > 0) m[i] = 1; return bake(G, false, RAMP.day); }
  const icon = (n, mode) => sprite(n, 0, mode).toDataURL();
  return { Scope, enable, hue, metal, gun, icon, get on() { return on; }, get calm() { return calm.matches; } };
})();
