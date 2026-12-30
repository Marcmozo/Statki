// Połączenie dwóch telefonów bez własnego serwera (WebRTC przez bibliotekę PeerJS).
// Serwer PeerJS tylko poznaje telefony ze sobą, ruchy idą potem bezpośrednio między nimi.
// Każdy telefon trzyma kopię całej partii, więc po zerwaniu połączenia gra wraca sama.
const StatkiNet = (() => {
  // Własny serwer PeerJS albo TURN: wpisz tutaj opcje z https://peerjs.com/docs/#peer-options
  const SERVER = {};
  const PREFIX = 'statki-pl-2f81-', BEAT = 4000, SILENCE = 10000, WAIT = 15000;

  const mem = {
    get(k) { try { return JSON.parse(localStorage.getItem('statki.' + k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem('statki.' + k, JSON.stringify(v)); } catch { } }
  };
  // stały żeton pozwala temu samemu telefonowi odzyskać swoje miejsce po odświeżeniu strony
  const token = mem.get('token') || Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
  mem.set('token', token);

  let game = null;            // {code, seat, docs:{a:{v,data}, b:{v,data}}}
  let peer = null, conn = null, dialed = 0, heard = 0, beat = null, retryAt = 0, helloed = false;
  let listener = null, statusCb = null, waiting = null, last = '';
  const id = (code, seat) => PREFIX + code + '-' + seat;
  const linked = () => !!(conn && conn.open);

  function status() {
    const s = { online: !!(peer && peer.open), linked: linked() }, k = s.online + '' + s.linked;
    if (k !== last && statusCb) { last = k; statusCb(s); }
  }
  const save = () => { if (game.seat && game.docs.a) mem.set('net', game); };
  const snap = (name, d) => ({ id: name, exists: !!d, data: () => d, metadata: { fromCache: false } });
  const all = () => ({ docs: Object.keys(game.docs).map(s => snap(s, game.docs[s].data)), metadata: { fromCache: false } });
  const notify = () => { if (listener) listener(all()); };
  function send(m) { if (linked()) try { conn.send(m); } catch { } }

  function receive(m) {
    heard = Date.now();
    if (!m || typeof m !== 'object' || !m.docs || !game) return;
    let news = false;
    for (const s of ['a', 'b']) {
      const d = m.docs[s];
      if (d && Number.isInteger(d.v) && d.data && typeof d.data === 'object' && d.v > (game.docs[s]?.v || 0)) { game.docs[s] = { v: d.v, data: d.data }; news = true; }
    }
    if (news) save();
    helloed = true;
    if (waiting) waiting.done();
    if (news) notify();
  }
  function wire(c) {
    if (conn && conn !== c) { const old = conn; conn = null; old.close(); }
    conn = c; dialed = Date.now();
    c.on('open', () => { if (conn !== c) return; heard = Date.now(); send({ docs: game.docs }); status(); });
    c.on('data', m => { if (conn === c) receive(m); });
    const gone = () => { if (conn === c) { conn = null; status(); } };
    c.on('close', gone); c.on('error', gone);
  }
  function start(seat) {
    stop();
    game.net = seat;
    const p = peer = new Peer(id(game.code, seat), { ...SERVER, token });
    p.on('open', () => { if (peer === p) { status(); tick(); } });
    p.on('connection', c => { if (peer === p && seat === 'a' && c.peer === id(game.code, 'b')) wire(c); else c.close(); });
    p.on('disconnected', () => { if (peer === p) status(); });
    p.on('error', e => {
      if (peer !== p) return;
      if (e.type === 'peer-unavailable') { conn = null; if (waiting) waiting.none(); }
      else if (e.type === 'unavailable-id' && waiting) waiting.full();
      else if (e.type === 'browser-incompatible' && waiting) waiting.fail();
      status();
    });
    beat = setInterval(tick, 2000);
  }
  let lastBeat = 0;
  function tick() {
    if (!peer || !game) return;
    const now = Date.now();
    if (conn && conn.open && now - heard > SILENCE) { const c = conn; conn = null; c.close(); }
    if (linked()) { if (now - lastBeat > BEAT) { lastBeat = now; send({ beat: 1 }); } }
    if (peer.destroyed) { if (now > retryAt) { retryAt = now + 4000; start(game.net); } }
    else if (peer.disconnected && !peer.open) { if (now > retryAt) { retryAt = now + 4000; try { peer.reconnect(); } catch { } } }
    else if (game.net === 'b' && peer.open && !linked() && (!conn || now - dialed > 9000)) wire(peer.connect(id(game.code, 'a'), { reliable: true, serialization: 'json' }));
    status();
  }
  function stop() {
    clearInterval(beat); beat = null;
    const p = peer, c = conn; peer = conn = null; helloed = false;
    if (c) c.close(); if (p) p.destroy();
    last = '';
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { retryAt = 0; tick(); } });
  addEventListener('pagehide', () => { if (conn) conn.close(); });   // drugi telefon od razu wie, że strona zniknęła
  addEventListener('online', () => { retryAt = 0; tick(); });

  const load = code => { const g = mem.get('net'); if (g && g.code === code && g.docs && g.docs.a) { game = g; return true; } return false; };
  const known = code => (game && game.code === code && !!game.docs.a) || load(code);

  // Drugi telefon: połącz się z zakładającym i pobierz stan gry.
  function fetchGame(code) {
    game = { code, seat: '', docs: {} };
    return new Promise((ok, no) => {
      const end = (f, v) => { if (!waiting) return; clearTimeout(t); waiting = null; f(v); };
      const t = setTimeout(() => { stopAll(); end(no, { code: 'timeout' }); }, WAIT);
      waiting = {
        done: () => end(ok, all()),
        none: () => { const r = all(); stopAll(); end(ok, r); },
        full: () => { stopAll(); end(ok, { docs: [snap('a', { dev: '?' }), snap('b', { dev: '?' })] }); },
        fail: () => { stopAll(); end(no, { code: 'timeout' }); }
      };
      start('b');
    });
  }
  function stopAll() { stop(); game = null; }

  const split = path => { const [, code, , seat] = path.split('/'); return { code, seat }; };
  const db = {
    knows: known,
    leave: stopAll,
    onStatus(f) { statusCb = f; },
    doc(path) {
      const { code, seat } = split(path), cur = () => game && game.code === code && game.docs[seat];
      const write = data => {
        if (!game || game.code !== code) game = { code, seat, docs: {} };
        game.seat = seat;
        game.docs[seat] = { v: (game.docs[seat]?.v || 0) + 1, data }; save();
        send({ docs: { [seat]: game.docs[seat] } }); notify();
      };
      return {
        get: async () => { const d = cur(); return snap(seat, d ? d.data : undefined); },
        set: async data => write(data),
        update: async data => { if (!cur()) throw { code: 'invalid_argument' }; write({ ...cur().data, ...data }); },
        acquire: async () => ({ acquired: true })
      };
    },
    collection(path) {
      const { code } = split(path);
      return {
        get: async () => known(code) ? all() : fetchGame(code),
        onSnapshot(f) {
          listener = f; if (!peer) start(game.seat);
          setTimeout(() => { if (listener === f) f(all()); });
          return () => { if (listener === f) { listener = null; stop(); } };
        }
      };
    }
  };
  return db;
})();
