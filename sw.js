/* Sen Jurek — офлайн-кэш (работает, когда сайт открыт по http/https) */
const CACHE = 'sen-jurek-v1.8.2';
const FILES = [
  './',
  "assets/fonts/manrope-cyrillic-400-normal.woff2",
  "assets/fonts/manrope-cyrillic-500-normal.woff2",
  "assets/fonts/manrope-cyrillic-600-normal.woff2",
  "assets/fonts/manrope-cyrillic-700-normal.woff2",
  "assets/fonts/manrope-cyrillic-800-normal.woff2",
  "assets/fonts/manrope-cyrillic-ext-400-normal.woff2",
  "assets/fonts/manrope-cyrillic-ext-500-normal.woff2",
  "assets/fonts/manrope-cyrillic-ext-600-normal.woff2",
  "assets/fonts/manrope-cyrillic-ext-700-normal.woff2",
  "assets/fonts/manrope-cyrillic-ext-800-normal.woff2",
  "assets/fonts/manrope-latin-400-normal.woff2",
  "assets/fonts/manrope-latin-500-normal.woff2",
  "assets/fonts/manrope-latin-600-normal.woff2",
  "assets/fonts/manrope-latin-700-normal.woff2",
  "assets/fonts/manrope-latin-800-normal.woff2",
  "assets/icons/icon-192.png",
  "assets/icons/icon-512.png",
  "assets/icons/icon-maskable-512.png",
  "assets/icons/icon.svg",
  "assets/tools/affirmations.svg",
  "assets/tools/articles.svg",
  "assets/tools/breathing.svg",
  "assets/tools/challenges.svg",
  "assets/tools/community.svg",
  "assets/tools/firstaid.svg",
  "assets/tools/journal.svg",
  "assets/tools/meditation.svg",
  "assets/tools/mind.svg",
  "assets/tools/mood-happy.svg",
  "assets/tools/mood-medium.svg",
  "assets/tools/mood-sad.svg",
  "assets/tools/notebook.svg",
  "assets/tools/program.svg",
  "assets/tools/quotes.svg",
  "assets/tools/sounds.svg",
  "assets/tools/tests.svg",
  "css/app.css",
  "css/fonts.css",
  "index.html",
  "js/app.js",
  "js/art.js",
  "js/assistant.js",
  "js/audio.js",
  "js/config.js",
  "js/content.js",
  "js/content2.js",
  "js/core.js",
  "js/icons.js",
  "js/screens-content.js",
  "js/screens-main.js",
  "js/screens-onboarding.js",
  "js/screens-practice.js",
  "js/screens-settings.js",
  "js/screens-tools.js",
  "manifest.webmanifest",
];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).pathname.includes('/api/')) return; // запросы к серверу ассистента не кэшируем
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res; }).catch(() => caches.match('./index.html'))));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then((cs) => (cs.length ? cs[0].focus() : self.clients.openWindow('./index.html#/plan'))));
});
