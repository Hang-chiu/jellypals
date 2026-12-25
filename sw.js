// 《果凍萌寵 Jelly Pals》Service Worker (network-first)
const CACHE = 'jellypals-v5';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './src/main.js',
  './src/engine.js',
  './src/levels.js',
  './src/levels_tuned.js',
  './src/art.js',
  './src/audio.js',
  './src/vfx.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-180.png',
  './icons/favicon-32.png',
  './audio/bgm_lobby.mp3',
  './audio/bgm_game.mp3',
  './audio/vo_1.mp3',
  './audio/vo_2.mp3',
  './audio/vo_3.mp3',
  './audio/vo_4.mp3',
  './audio/vo_5.mp3',
  './audio/vo_6.mp3',
  './audio/vo_sugar_crush.mp3',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {}); return res; })
      .catch(() => caches.match(e.request).then((hit) => hit || caches.match('./index.html')))
  );
});
