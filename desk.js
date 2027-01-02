// Światło na pulpicie wersji Pro: każda ramka i przycisk ma policzone załamania krawędzi, a karta graficzna
// dokłada odbicia od lecących pocisków i wybuchów. Bez WebGL pulpit po prostu świeci mniej.
const Desk = (() => {
  const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}', FS = `precision highp float;
uniform vec2 res,size;uniform float dpr,sy;uniform sampler2D N;uniform sampler2D T;uniform vec4 G;uniform vec2 V;uniform vec3 C;uniform vec4 L[8];uniform vec3 K[8];
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec4 gun(vec2 w){vec2 d=w-G.xy,u=(vec2(d.x*G.z+d.y*G.w,d.y*G.z-d.x*G.w)/V.x+vec2(39.,53.))/106.;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return vec4(0.);return texture2D(T,u);}
float shade(vec2 q,float z,vec3 l){vec2 d=l.xy-q;float r=length(d),k=(l.z-z)/r,o=0.,j=.8+.4*h(q*3.7);d/=r;for(int i=1;i<14;i++){float s=float(i)*(1.2+float(i)*.16)*j;if(s>r)break;vec4 t=gun(q+d*s);o=max(o,smoothstep(0.,2.5,t.z*t.a*25.5-z-k*s-.8));}return 1.-.88*o;}
void main(){vec2 p=vec2(gl_FragCoord.x/dpr,res.y-gl_FragCoord.y/dpr),q=vec2(p.x,p.y+sy);vec4 t=texture2D(N,q/size);vec2 n=(t.xy-.50196)*3.2;
bool near=G.z*G.z+G.w*G.w>.5&&distance(q,G.xy)<125.;vec4 u=near?gun(q):vec4(0.);float body=u.a,z=0.;if(body>.5){n=(u.xy-.50196)*3.23;n=vec2(n.x*G.z-n.y*G.w,n.x*G.w+n.y*G.z);z=u.z*25.5;t.z=.5;}
else if(t.z>.3&&t.z<.7)n+=(h(q*2.3)-.5)*.03;
vec2 v=q-C.xy;float R=length(v),x=abs(v.x)-C.z;bool lid=body<.5&&R<38.&&x>0.;
if(lid){float s=sign(v.x),m=mod(s>0.?x:38.-x,10.);n=vec2(m>7.6&&m<8.8?.75:m>=8.8&&m<9.9?-.75:(m-3.8)*.03,(h(q*1.7)-.5)*.05);if(x<1.6)n.x=-s*.8;if(R>35.5)n+=v/R*.6;t.z=1.;}   // klapy nad schowaną armatą: deski z blachy, rowki i szpara, jadą razem z klapami
float metal=step(.75,t.z),glass=1.-step(.25,t.z);float row=floor(q.y*1.5);float s=mix(h(vec2(row,floor(q.x/90.+h(vec2(row,3.))*7.))),h(vec2(row,floor(q.x/23.+h(vec2(row,9.))*5.))),.4);
vec3 c=vec3(0.);
if(body>.5){vec3 l=normalize(vec3(-.55,-.7,.62)),b=normalize(vec3(n,1.)),m=normalize(l+vec3(0.,0.,1.));vec2 e=m.xy/m.z-n;c+=K[0]*shade(q,z,vec3(q-vec2(.55,.7)*200.,z+140.))*(.95*max(dot(b,l),0.)+.8*exp(-dot(e,e)/.05));}   // stała lampa rzeźbi wieżę
for(int i=0;i<8;i++){if(L[i].w<=0.)continue;vec3 d=vec3(L[i].xy-q,L[i].z-z);float r=dot(d,d);vec3 l=d*inversesqrt(r);float a=L[i].w/(1.+r/14000.);if(near&&glass<.5)a*=shade(q,z,L[i].xyz);
vec3 b=normalize(vec3(n,1.));float f=max(dot(b,l),0.);vec3 m=normalize(l+vec3(0.,0.,1.));vec2 e=m.xy/m.z-n;e.x+=(s-.5)*.12*metal;
float g=exp(-(e.x*e.x/.02+e.y*e.y/.16)),w=exp(-dot(e,e)/.012);
c+=K[i]*a*mix(mix(body>.5?.34*f+.5*exp(-dot(e,e)/.05)+.12*exp(-dot(e,e)/.3):.13*f+.6*w+.20*exp(-dot(e,e)/.12)+length(n)*.75*f,(.16*f+1.0*g*(.45+.9*s))+length(n)*.9*f,metal),.05*f+.5*w,glass);}
if(near&&(body>.5||!lid&&R<39.))c*=V.y;c=c/(1.+.35*c);gl_FragColor=vec4(c*mix(1.,.8,glass),0.);}`;
  let cv, gl, U = {}, tex, on = false, dirty = true, raf = 0, until = 0, barrel, mount, hatch, hub = null, spot = null, size = [1, 1], lights = [], sig = '', dark = false, lamp = 1;
  function start() {
    cv = document.createElement('canvas'); cv.id = 'light'; cv.setAttribute('aria-hidden', 'true'); document.body.append(cv);
    gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false }); if (!gl) return;
    const P = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(P, o); }
    gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) { gl = null; return; }
    gl.useProgram(P); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(P, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(P, 'a'), 2, gl.FLOAT, false, 0, 0);
    for (const k of ['res', 'size', 'dpr', 'sy', 'L', 'K', 'T', 'G', 'V', 'C']) U[k] = gl.getUniformLocation(P, k); tex = gl.createTexture();
    if (barrel) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); const n = barrel.querySelector('canvas'); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, n.width, n.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, n.relief); clampTex(); gl.uniform1i(U.T, 1); gl.activeTexture(gl.TEXTURE0); }
    cv.addEventListener('webglcontextlost', () => { gl = null; });
  }
  // mapa załamań: ramki ekranów, przyciski, pierścień działa
  const PARTS = [['.scr', 9, 0], ['#banner', 7, 0], ['#left', 5, 0], ['header', 0, 1], ['.low h3', 2, .5], ['button', 5, .5], ['#who span', 3, -1], ['#banner', 3, -1]];   // -1: ciemna tabliczka wpuszczona w metal
  // na jasnej ramce listy błysk by zginął, więc w zielonej zachodzi na ciemne tło tuż za nią, tak jak przy mapce; w czerwonej zostaje na metalu
  function rects() { const y = scrollY, out = []; for (const [q, w, m] of PARTS) document.querySelectorAll('body.pro ' + q).forEach(e => { const r = Lupa.flat(e); if (r.width && !e.closest('#box') && (q !== '#banner' || e.matches('.mini #banner') === (m < 0))) out.push([Math.round(r.left), Math.round(r.top + y), Math.round(r.width), Math.round(r.height), q === '#left' && !dark ? 9 : w, m]); }); return out; }
  const clampTex = () => { for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); };
  function relief() {
    const g = mount && Lupa.flat(mount); hub = g?.width ? [Math.round(g.left) + 42, Math.round(g.top + scrollY) + 42] : null; spot = hub && !mount.classList.contains('down') ? hub : null;
    const R = rects(), W = document.documentElement.clientWidth, H = Math.max(innerHeight, Lupa.k > 1 ? document.body.offsetHeight : document.documentElement.scrollHeight), s = JSON.stringify([R, W, H, spot]); if (s === sig) return; sig = s; size = [W, H];
    const D = new Uint8Array(W * H * 4); for (let i = 0; i < D.length; i += 4) { D[i] = D[i + 1] = 128; D[i + 2] = 255; D[i + 3] = 255; }
    const set = (x, y, nx, ny, m) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 4; D[i] = 128 + nx * 120; D[i + 1] = 128 + ny * 120; D[i + 2] = m; };
    for (const [X, Y, w, h, b, inner] of R) {
      if (!b) { for (let x = X; x < X + w; x++) for (let k = 0; k < 3; k++) { set(x, Y + k, 0, -.6, 255); set(x, Y + h - 1 - k, 0, .75, 255); } continue; }
      const rad = inner ? 7 : 13;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (x > b + rad && x < w - b - rad && y > b + 1 && y < h - b - 1) { if (!inner) { x = w - b - rad; } }   // środek ekranu uzupełnia pętla niżej
        const cx = Math.max(rad - x - .5, x + .5 - (w - rad), 0), cy = Math.max(rad - y - .5, y + .5 - (h - rad), 0), corner = cx > 0 && cy > 0;
        const dx = Math.min(x + .5, w - x - .5), dy = Math.min(y + .5, h - y - .5), d = corner ? rad - Math.hypot(cx, cy) : Math.min(dx, dy); if (d < 0) continue;
        let nx = 0, ny = 0; const sx = x < w / 2 ? -1 : 1, sy = y < h / 2 ? -1 : 1; if (corner) { const l = Math.hypot(cx, cy) || 1; nx = sx * cx / l; ny = sy * cy / l; } else if (dx < dy) nx = sx; else ny = sy;
        let k = 0, m = 255; if (inner < 0) { k = d < b ? -.85 : 0; m = d < b ? 255 : 0; } else if (inner) { k = d < b ? .95 * (1 - d / b) : 0; m = 128; if (h > 30) { set(X + x, Y + y, nx * k + .1 * (2 * x / w - 1), ny * k + .16 * (2 * y / h - 1), m); continue; } } else if (d < 2.5) k = .85; else if (d < b - 3) k = .16 * (1 - 2 * (d - 2.5) / (b - 5.5)); else if (d < b) k = -.8; else { m = 0; }
        set(X + x, Y + y, nx * k, ny * k, m);
      }
      if (!inner) for (let y = b; y < h - b; y++) for (let x = b + 2; x < w - b - 2; x++) { const i = ((Y + y) * W + X + x) * 4; if (i >= 0 && i < D.length) { D[i] = D[i + 1] = 128; D[i + 2] = 0; } }
    }
    if (spot) for (let y = -39; y < 39; y++) for (let x = -39; x < 39; x++) {   // zębaty pierścień pod wieżą
      const r = Math.hypot(x + .5, y + .5); if (r > 38) continue; const a = Math.atan2(y, x) * 180 / Math.PI + 360, t = a % 15, k = r > 35.5 ? .85 : r > 33 ? -.3 : r > 27 ? 0 : -.5, s = r > 27 && r < 36 ? (t < 4 ? .7 : t > 11 ? -.7 : 0) : 0;
      set(spot[0] + x, spot[1] + y, (x * k - y * s) / r, (y * k + x * s) / r, 255);
    }
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, D);
    clampTex();
  }
  // Długa plansza zasłania prawie cały pulpit, więc w czasie strzałów i przewijania wystarcza mniej punktów i co druga klatka; pełna ostrość wraca, gdy nic się nie rusza.
  let drawn = 0, rest = 0, moved = false; const long = () => document.body.classList.contains('long');
  function draw(now, quick) {
    const W = document.documentElement.clientWidth, H = innerHeight, dpr = quick ? 1 : Math.min(1.5, devicePixelRatio || 1), w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
    // stałe światło: lampa nad pulpitem z lewej u góry
    const L = [W * .3, -70, 230, 1.5], K = (dark ? [.022, .014, .012] : [.4, .44, .47]).map(v => v * lamp), y0 = scrollY;
    for (const q of lights) { const s = q.at(now); if (s && L.length < 32) { L.push(s[0], s[1] + y0, s[2], s[3]); K.push(...q.c.map(v => v * (dark ? 2.3 : 1))); } } while (L.length < 32) { L.push(0, 0, 1, 0); K.push(0, 0, 0); }
    const cs = spot && getComputedStyle(barrel), m = cs && new DOMMatrix(cs.transform); gl.uniform2f(U.V, cs && parseFloat(cs.scale) || 1, cs ? +cs.opacity : 1);   // wieża wyjeżdża spod pokładu: światło rośnie i jaśnieje razem z nią
    if (m) gl.uniform4f(U.G, spot[0] + m.e, spot[1] + m.f, m.a, m.b); else gl.uniform4f(U.G, 0, 0, 0, 0);
    const d = hub && hatch && getComputedStyle(hatch, '::before'); gl.uniform3f(U.C, hub ? hub[0] : 0, hub ? hub[1] : 0, d && d.transform !== 'none' ? Math.abs(new DOMMatrix(d.transform).e) : d ? 0 : 99);
    gl.uniform2f(U.res, W, H); gl.uniform2f(U.size, size[0], size[1]); gl.uniform1f(U.dpr, dpr); gl.uniform1f(U.sy, y0); gl.uniform4fv(U.L, L); gl.uniform3fv(U.K, K); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function tick(now) { raf = 0; if (!on || !gl) return; if (dirty) relief(); lights = lights.filter(q => now < q.end); const busy = lights.length || now < until, quick = long() && (busy || moved); if (!quick || now - drawn > 30) { draw(now, quick); drawn = now; } if (quick) { clearTimeout(rest); rest = setTimeout(() => { moved = false; wake(); }, 160); } dirty = false; if (busy) raf = requestAnimationFrame(tick); }
  const wake = () => { if (on && gl && !raf) raf = requestAnimationFrame(tick); };
  function change() { dirty = true; wake(); }
  function enable(v) { on = v; if (v && !cv) start(); if (cv) cv.hidden = !v; change(); }
  function gun(el) { barrel = el; mount = el.closest('#gun'); hatch = mount.querySelector('#hatch'); }   // przed pierwszym enable()
  function spin(ms) { until = performance.now() + ms; wake(); }   // wieża się obraca: światło idzie za nią
  // światło przyczepione do lecącego pocisku
  function follow(el, c, ms, power = 2.4) { const t = performance.now(); lights.push({ c, end: t + ms, at: n => { const r = Lupa.flat(el), p = Math.min(1, (n - t) / ms); return el.isConnected ? [r.left + r.width / 2, r.top + r.height / 2, 26 + 62 * Math.sin(Math.PI * p), power * (.85 + .15 * Math.sin(n * .09))] : null; } }); wake(); }
  function flash(x, y, c, power, ms, delay = 0, z = 45) { const t = performance.now() + delay; lights.push({ c, end: t + ms, at: n => n < t ? null : [x, y, z, power * Math.min(1, (n - t) / 40) * Math.pow(1 - (n - t) / ms, 1.6)] }); wake(); }
  function level(v) { lamp = v; wake(); }
  function night(v) { dark = v; change(); }   // zaciemnienie: gaśnie lampa nad pulpitem, zostaje światło strzałów
  addEventListener('resize', change); addEventListener('scroll', () => { moved = true; wake(); }, { passive: true }); document.fonts?.ready.then(change);
  return { gun, spin, level, enable, night, change, follow, flash };
})();
