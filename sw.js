// Kopia całej gry w telefonie: po jednym otwarciu z internetem gra z komputerem działa też bez niego.
// Strona zawsze najpierw pyta serwer, więc kopia nie zatrzymuje nowej wersji. Każda wersja ma własną kopię, a starsza znika po zapisaniu nowej.
const V = '82', NAME = 'statki-' + V, FILES = ["desk.js?v=82", "dzwieki.bin?v=27", "font-latin-ext.woff2", "font-latin.woff2", "icon.svg", "ikona-192.png", "ikona-512.png", "ikona-apple-180.png", "manifest.webmanifest?v=82", "mqtt.min.js?v=82", "net.js?v=82", "pro-sound.js?v=82", "pro.js?v=82", "qrcode.js?v=82", "rules.js?v=82", "saira-500-latin-ext.woff2", "saira-500-latin.woff2", "saira-600-latin-ext.woff2", "saira-600-latin.woff2", "saira-waska-500-latin-ext.woff2", "saira-waska-500-latin.woff2", "saira-waska-600-latin-ext.woff2", "saira-waska-600-latin.woff2", "smugi.js?v=82", "sound.js?v=82", "waska-latin-ext.woff2", "waska-latin.woff2"];
const HOME = new URL('./', self.registration.scope).href;

self.addEventListener('install', e => e.waitUntil((async () => {
  // tuż po wgraniu paczki serwer może oddawać jeszcze starą stronę: wtedy nie zapisuję nic i przeglądarka spróbuje później
  const page = await fetch(HOME, { cache: 'reload' }), text = page.ok ? await page.clone().text() : '';
  if (!text.includes('+v <= ' + V + ')')) throw new Error('na serwerze jest jeszcze inna wersja');
  const box = await caches.open(NAME);
  await box.put(HOME, page);
  await box.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })));
  await self.skipWaiting();
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('statki-') && k !== NAME) await caches.delete(k);
  await self.clients.claim();
})()));

// no-cache: przeglądarka pamięta stronę z GitHuba 10 minut, a tu za każdym razem pyta, czy jest nowsza
async function page(e) {
  if (e.request.mode !== 'navigate') return fetch(e.request);   // gra pobiera nową wersję: bez limitu czterech sekund i bez kopii   // serwer, a gdy milczy cztery sekundy albo nie ma internetu, zapisana kopia
  const saved = async () => (await caches.open(NAME)).match(HOME);
  const net = fetch(e.request, { cache: 'no-cache' }).then(r => r.ok ? r : Promise.reject(r)); net.catch(() => { });
  let timer; const late = new Promise((_, no) => timer = setTimeout(no, 4000));
  try { return await Promise.race([net, late]); } catch (r) { return await saved() || (r instanceof Response ? r : net.catch(x => x instanceof Response ? x : Response.error())); } finally { clearTimeout(timer); }
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || !u.href.startsWith(HOME) || u.pathname.endsWith('/wersja.txt')) return;   // numer wersji zawsze z serwera
  const path = u.origin + u.pathname;
  if (path === HOME || path === HOME + 'index.html') return e.respondWith(page(e));
  e.respondWith((async () => await (await caches.open(NAME)).match(e.request) || fetch(e.request))());
});
