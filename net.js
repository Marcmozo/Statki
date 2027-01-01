// Połączenie dwóch albo trzech telefonów przez publiczne serwery MQTT (zwykłe szyfrowane WebSockety, działa też na danych komórkowych).
// Każdy gracz zapisuje na serwerze tylko swoją planszę i strzały. Serwer pamięta ostatni zapis,
// więc telefony nie muszą być włączone jednocześnie, a po przerwie gra sama się wyrównuje.
// Gra używa wszystkich serwerów z listy naraz: wystarczy, że działa jeden wspólny.
const StatkiNet = (() => {
  const SERVERS = [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt',
    'wss://broker.connectmq.com:8084/mqtt',
    'wss://test.mosquitto.org:8081/'
  ];
  const SEATS = ['a', 'b', 'c'], DAY = 86400, BEAT = 5000, AWAY = 16000;

  const mem = {
    get(k) { try { return JSON.parse(localStorage.getItem('statki.' + k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem('statki.' + k, JSON.stringify(v)); } catch { } }
  };
  const hex = u => Array.from(u, b => b.toString(16).padStart(2, '0')).join('');
  let game = null;          // {code, seat, docs:{a:{v,data}, b:{v,data}, c:{v,data}}}
  let room = null;          // {topic, key} wyliczone z kodu gry
  let links = [];           // połączenia z serwerami
  let listener = null, statusCb = null, tryCb = null, waiting = null, timer = null, heard = {}, last = '', run = 0, beatAt = 0;

  // --- szyfrowanie: na publicznym serwerze nie widać wprost imion ani plansz ---
  const enc = new TextEncoder(), dec = new TextDecoder();
  const sha = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
  async function openRoom(code) {
    const t = await sha('statki-pl/pokoj/' + code), k = await sha('statki-pl/klucz/' + code);
    return { topic: 'statki-pl/' + hex(t.slice(0, 10)), key: await crypto.subtle.importKey('raw', k, 'AES-GCM', false, ['encrypt', 'decrypt']) };
  }
  async function seal(key, obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj))));
    const out = new Uint8Array(12 + c.length); out.set(iv); out.set(c, 12); return out;
  }
  const unseal = async (key, u) => JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, key, u.slice(12))));

  // --- stan ---
  const snap = (name, d) => ({ id: name, exists: !!d, data: () => d, metadata: { fromCache: false } });
  const all = () => ({ docs: Object.keys(game.docs).map(s => snap(s, game.docs[s].data)), metadata: { fromCache: false } });
  const save = () => { if (game.seat && game.docs.a) mem.set('net', game); };
  const online = () => links.some(l => l.ready);
  function status() {
    const servers = links.map(l => ({ name: l.url.split('/')[2].split(':')[0].split('.').slice(-2)[0], ok: l.ready && (!game?.seat || !!l.got[game.seat]) }));
    const s = { online: online(), away: SEATS.filter(x => game?.docs[x] && x !== game.seat && !(Date.now() - heard[x] < AWAY)), servers }, k = JSON.stringify(s);
    if (k !== last && statusCb) { last = k; statusCb(s); }
  }

  // --- serwery ---
  async function put(l, s) {   // wyślij planszę gracza s na serwer l, jeśli serwer ma starszą
    const d = game && game.docs[s], r = room;
    if (!d || !r || !l.ready || (l.seen[s] || 0) >= d.v) return;
    l.seen[s] = d.v; l.sent[s] = Date.now();
    const body = await seal(r.key, { v: d.v, data: d.data });
    if (l.ready && room === r) await new Promise(ok => l.client.publish(r.topic + '/' + s, body, { qos: 1, retain: true, properties: { messageExpiryInterval: DAY } }, ok));
  }
  // Serwer odsyła każdy zapis także nadawcy. Gdy własny zapis nie wrócił, wysyłam go jeszcze raz.
  function confirm(l) {
    const s = game.seat, d = game.docs[s]; if (!l.synced || !s || !d || (l.got[s] || 0) >= d.v) { l.miss = 0; return; }
    if (Date.now() - (l.sent[s] || 0) > 3000 * Math.min(5, l.miss + 1)) { l.miss++; l.seen[s] = 0; put(l, s); }
  }
  // Nowy telefon pyta o grę: odpowiadają ci, którzy już w niej są, bo serwer mógł jej nie zapamiętać.
  function answer(l) {
    if (!game.seat || !l.synced || Date.now() - l.told < 900) return; l.told = Date.now();
    SEATS.forEach(s => { if (game.docs[s]) { l.seen[s] = 0; put(l, s); } });
  }
  const sending = new Set();   // zapisy w drodze: przed wyjściem z gry trzeba na nie chwilę poczekać
  const send = (l, s) => { const p = put(l, s); sending.add(p); p.catch(() => { }).finally(() => sending.delete(p)); };
  // „Jestem”: zwykle 1, a gdy gracz nic nie robi w swojej kolejce, stempel partii i milisekundy do jej utraty, żeby inni widzieli to samo odliczanie.
  let quiet = null, quietAt = 0, idle = {};
  const hello = l => { if (l.ready && game.seat && !document.hidden) l.client.publish(room.topic + '/x' + game.seat, quiet ? quiet.stamp + '/' + Math.round(quiet.left) : '1', { qos: 0 }); };
  function tellIdle(q) {
    const same = q?.stamp === quiet?.stamp; quiet = q; if (!game?.seat || same && !(q && Date.now() - quietAt > 2000)) return;
    quietAt = Date.now(); links.forEach(hello);
  }
  function hearIdle(s, text) {
    const m = /^(\d+)\/(\d+)$/.exec(text); if (!m || +m[2] > 60000) { delete idle[s]; return; }
    const end = Date.now() + +m[2], was = idle[s]; if (!was || was.stamp !== +m[1] || Math.abs(was.end - end) > 700) idle[s] = { stamp: +m[1], end };   // drobne opóźnienia sieci nie szarpią sekundami
  }
  function connect(url) {
    const me = run, l = { url, ready: false, synced: false, seen: {}, got: {}, sent: {}, miss: 0, told: 0, at: Date.now() };
    const c = l.client = mqtt.connect(url, { protocolVersion: 5, clean: true, clientId: 'statki' + hex(crypto.getRandomValues(new Uint8Array(8))), keepalive: 25, connectTimeout: 9000, reconnectPeriod: 2500, resubscribe: false, queueQoSZero: false });
    const live = () => run === me && links.includes(l);
    c.on('connect', () => {
      if (!live()) return;
      l.at = Date.now();
      c.subscribe(room.topic + '/#', { qos: 1 }, e => {
        if (e || !live()) return;
        l.seen = {}; l.got = {}; l.ready = true; l.at = Date.now(); hello(l); status();
        if (waiting) waiting.ready(l);
        setTimeout(() => { if (live() && l.ready) { l.synced = true; SEATS.forEach(x => put(l, x)); } }, 1200);   // najpierw przyjdzie to, co serwer pamięta
      });
    });
    c.on('close', () => { l.ready = l.synced = false; if (live()) status(); });
    c.on('error', () => { });
    c.on('message', async (topic, body) => {
      if (!live()) return;
      l.at = Date.now();
      const s = topic.split('/').pop();
      if (/^x[abc]$/.test(s)) { if (game.seat && s !== 'x' + game.seat) { heard[s[1]] = Date.now(); hearIdle(s[1], dec.decode(body)); status(); } return; }
      if (s === 'q') return answer(l);
      if (!SEATS.includes(s)) return;
      let m; try { m = await unseal(room.key, new Uint8Array(body)); } catch { return; }
      if (!live() || !m || !Number.isInteger(m.v) || !m.data || typeof m.data !== 'object') return;
      l.got[s] = Math.max(l.got[s] || 0, m.v);
      // dwa telefony mogły naraz zająć to samo miejsce z tym samym numerem zapisu: wszyscy wybierają wtedy ten sam
      const mine = game.docs[s]?.v || 0, A = JSON.stringify(m.data), B = JSON.stringify(game.docs[s]?.data), clash = m.v === mine && A !== B;
      if (m.v > mine || clash && A > B) {
        l.seen[s] = Math.max(l.seen[s] || 0, m.v);
        game.docs[s] = { v: m.v, data: m.data }; save();
        if (listener) listener(all());
        links.forEach(o => { if (o !== l && o.synced) put(o, s); });
      } else if (clash) { l.seen[s] = mine - 1; if (l.synced) put(l, s); }
      else if (m.v === mine) l.seen[s] = Math.max(l.seen[s] || 0, m.v);
      if (waiting) waiting.doc();
    });
    return l;
  }
  function renew(l) { const i = links.indexOf(l); if (i < 0) return; try { l.client.end(true); } catch { } links[i] = connect(l.url); }
  function tick() {
    if (!game || !links.length) return;
    const now = Date.now();
    if (game.seat) links.forEach(confirm);
    if (!document.hidden && game.seat) {
      if (now - beatAt > BEAT) { beatAt = now; links.forEach(hello); }
      // własne „jestem” wraca z serwera; cisza oznacza martwe połączenie
      links.forEach(l => { if (l.ready && now - l.at > BEAT * 2 + 3000) renew(l); });
    }
    status();
  }
  function wake() {   // powrót z innej aplikacji: telefon mógł po cichu zerwać połączenia
    if (document.hidden || !links.length) return;
    links.forEach(l => { if (!l.ready || Date.now() - l.at > BEAT + 2000) renew(l); });
    beatAt = 0; tick();
  }
  document.addEventListener('visibilitychange', wake);
  addEventListener('online', wake);
  addEventListener('pageshow', e => { if (e.persisted) wake(); });
  async function start() {
    stop(); const me = run; room = null;
    const r = await openRoom(game.code); if (run !== me) return;
    room = r; links = SERVERS.map(connect); timer = setInterval(tick, 1000);
  }
  function stop() { run++; clearInterval(timer); const old = links; links = []; old.forEach(l => { try { l.client.end(true); } catch { } }); heard = {}; idle = {}; quiet = null; last = ''; }
  function stopAll() { waiting?.cancel(); stop(); game = null; }

  const load = code => { const g = mem.get('net'); if (g && g.code === code && g.docs && g.docs.a) { game = g; return true; } return false; };
  const known = code => !!(game && game.code === code) || load(code);

  // Zapytaj serwery, co wiedzą o grze o tym kodzie. Szukanie ma trzy próby i dopiero po nich gra mówi, że się nie udało:
  // 1. to, co serwer pamięta, i pytanie do telefonów, które już są w grze, 2. ponowne zapytanie serwera, 3. nowe połączenie.
  // Gdy telefon przez ten czas nie połączy się z żadnym serwerem, próby trwają dłużej (SLOW): przy słabym zasięgu połączenie wstaje z opóźnieniem.
  const TRIES = 3, TRY = 5500, SLOW = 32000;
  function fetchGame(code, creating) {
    waiting?.cancel(); game = { code, seat: '', docs: {} };
    return new Promise((ok, no) => {
      let soon = null, next = null, round = 0, up = 0; const from = Date.now();
      const end = f => { if (!waiting) return; waiting = null; clearTimeout(soon); clearTimeout(next); clearInterval(asking); f(); };
      const found = () => end(() => ok(all()));
      const nothing = () => end(() => { const r = all(); if (!creating) stopAll(); ok(r); });
      const offline = () => end(() => { stopAll(); no({ code: 'offline' }); });
      const ask = l => { if (!creating && l.ready) l.client.publish(room.topic + '/q', '1', { qos: 0 }); };
      const again = () => {
        if (game.docs.a) return;
        if (++round > TRIES) { if (online() ? Date.now() - up >= TRY - 500 : Date.now() - from >= SLOW) return online() ? nothing() : offline(); }
        if (!creating || round > 1) tryCb?.(round, code, online());
        if (!creating) {
          links.forEach(l => { if (l.ready && round === 2) l.client.subscribe(room.topic + '/#', { qos: 1 }); if (l.ready && round === 3) renew(l); });
        }
        next = setTimeout(again, TRY);
      };
      const asking = setInterval(() => { if (!game?.docs.a) links.forEach(ask); }, 1500);
      waiting = {
        doc() { if (game.docs.a) { clearTimeout(soon); soon = setTimeout(found, 600); } },
        cancel() { end(() => no({ code: 'cancelled' })); },
        ready(l) { up ||= Date.now(); if (creating) { clearTimeout(soon); soon = setTimeout(nothing, 1500); } else ask(l); }
      };
      start().then(again, offline);
    });
  }

  const split = path => { const [, code, , seat] = path.split('/'); return { code, seat }; };
  return {
    knows: known,
    tellIdle, idleOf: s => idle[s] || null,
    leave: stopAll,
    sit(code, seat) { if (game?.code === code) { game.seat = seat; beatAt = 0; save(); } },   // powrót na swoje miejsce: bez tego pozostali widzieliby gracza jako nieobecnego
    flush: () => Promise.race([Promise.allSettled([...sending]), new Promise(ok => setTimeout(ok, 1500))]),
    onStatus(f) { statusCb = f; },
    onTry(f) { tryCb = f; },
    doc(path) {
      const { code, seat } = split(path), cur = () => game && game.code === code && game.docs[seat];
      const write = data => {
        if (!game || game.code !== code) throw { code: 'offline' };
        game.seat = seat; game.docs[seat] = { v: (game.docs[seat]?.v || 0) + 1, data }; save();
        links.forEach(l => { if (l.synced) send(l, seat); });
        beatAt = 0; if (listener) listener(all());
      };
      return {
        get: async () => { if (!known(code)) await fetchGame(code, true); const d = cur(); return snap(seat, d ? d.data : undefined); },
        set: async data => write(data),
        update: async data => { if (!cur()) throw { code: 'invalid_argument' }; write({ ...cur().data, ...data }); },
        acquire: async () => ({ acquired: true })
      };
    },
    collection(path) {
      const { code } = split(path);
      return {
        get: async () => known(code) && game.docs.a ? all() : fetchGame(code),
        onSnapshot(f) {
          listener = f; if (!links.length) start();
          setTimeout(() => { if (listener === f && game) f(all()); });
          return () => { if (listener === f) { listener = null; stopAll(); } };
        }
      };
    }
  };
})();
