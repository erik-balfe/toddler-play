// Offline-first service worker: precache the whole app, serve from cache, fall back to network.
const VERSION = 'tp-v3';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'js/main.js', 'js/stage.js', 'js/scenes.js', 'js/audio.js', 'js/voices.js', 'js/storage.js',
  'js/lockdown.js', 'js/adult.js', 'js/kiosk.js', 'js/i18n.js', 'js/art/animals.js', 'js/art/animals2.js', 'js/art/kit.js', 'js/art/props.js', 'js/art/props2.js', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png',
  ...["bee", "bird", "cat", "chick", "cow", "cricket", "crocodile", "crow", "deer", "dog", "donkey", "duck", "eagle", "elephant", "flamingo", "fox", "frog", "goat", "goose", "hippo", "horse", "lion", "monkey", "mouse", "owl", "parrot", "penguin", "pig", "rooster", "seal", "sheep", "swan", "tiger", "toucan", "whale", "wolf", "zebra"].map((n) => `assets/sounds/${n}.mp3`)];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(caches.match(r, { ignoreSearch: true }).then((hit) => hit || fetch(r).then((res) => { if (res.ok) { const cp = res.clone(); caches.open(VERSION).then((c) => c.put(r, cp)); } return res; })));
});
