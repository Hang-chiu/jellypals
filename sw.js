// 《果凍萌寵 Jelly Pals》Service Worker (network-first)
const CACHE = 'jellypals-v11';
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
  './src/social.js',
  './src/social_ui.js',
  './src/daily.js',
  './src/share.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-180.png',
  './icons/favicon-32.png',
  './audio/bgm_lobby.mp3',
  './audio/bgm_game.mp3',
  './audio/sfx_tier_1.mp3',
  './audio/sfx_tier_2.mp3',
  './audio/sfx_tier_3.mp3',
  './audio/sfx_tier_4.mp3',
  './audio/sfx_tier_5.mp3',
  './audio/sfx_tier_6.mp3',
  './audio/sfx_sugar_crush.mp3',
  './audio/sfx_tap.mp3',
  './audio/sfx_invalid.mp3',
  './audio/sfx_pop.mp3',
  './audio/sfx_candy_land.mp3',
  './audio/sfx_special_create.mp3',
  './audio/sfx_striped.mp3',
  './audio/sfx_wrapped.mp3',
  './audio/sfx_bomb.mp3',
  './audio/sfx_zap.mp3',
  './audio/sfx_fish_swim.mp3',
  './audio/sfx_jelly.mp3',
  './audio/sfx_frost.mp3',
  './audio/sfx_choco.mp3',
  './audio/sfx_star_earn.mp3',
  './audio/sfx_firework.mp3',
  './audio/sfx_win.mp3',
  './audio/sfx_lose.mp3',
  './audio/sfx_pal_ready.mp3',
  './audio/sfx_last_moves.mp3',
  './audio/sfx_queue.mp3',
  './audio/sfx_daily_claim.mp3',
  './audio/sfx_share.mp3',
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
