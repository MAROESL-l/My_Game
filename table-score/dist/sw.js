const localPreview = ['localhost', '127.0.0.1', '[::1]'].includes(self.location.hostname);
if (localPreview) {
  self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
  self.addEventListener('activate', event => {
    event.waitUntil((async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter(key => key.startsWith('tongzhuo-shell-')).map(key => caches.delete(key)));
      await self.clients.claim();
    })());
  });
} else {
  const CACHE = 'tongzhuo-shell-1.10.2';
  const files = [
    './?v=1.10.2', 'style.css?v=1.10.2', 'setup.css?v=1.10.2', 'game.css?v=1.10.2', 'first.css?v=1.10.2', 'first.js?v=1.10.2', 'app.js?v=1.10.2', 'rooms.js?v=1.10.2', 'rooms.css?v=1.10.2', 'game.js?v=1.10.2', 'setup.js?v=1.10.2', 'brass.js?v=1.10.2', 'club.css?v=1.10.2', 'score-theme.css?v=1.10.2', 'secondary-theme.css?v=1.10.2', 'candy.js?v=1.10.2', 'game-candy.css?v=1.10.2', 'mark.svg',
    'snake.css?v=1.10.2', 'snake.js?v=1.10.2', 'snake-rules.js?v=1.10.2', 'art/snake.webp',
    'arcade.css?v=1.10.2', 'arcade.js?v=1.10.2', 'art/sugar.svg',
    'merge.js?v=1.10.2', 'merge-rules.js?v=1.10.2', 'art/merge.webp',
    'drops.js?v=1.10.2', 'drops-rules.js?v=1.10.2', 'art/drops.webp',
    'art/draw-candy.svg', 'art/table-kit.svg', 'art/hero.webp', 'art/mahjong.webp', 'art/skull.webp', 'art/brass.webp', 'art/custom.webp'
  ];
  const assetUrls = new Set(files.map(path => new URL(path, self.registration.scope).href));
  const home = new URL('./?v=1.10.2', self.registration.scope).href;
  self.addEventListener('install', event => {
    event.waitUntil((async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll([...assetUrls].map(url => new Request(url, {cache:'reload'})));
      await self.skipWaiting();
    })());
  });
  self.addEventListener('activate', event => {
    event.waitUntil((async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter(key => key.startsWith('tongzhuo-shell-') && key !== CACHE).map(key => caches.delete(key)));
      await self.clients.claim();
    })());
  });
  self.addEventListener('fetch', event => {
    if (event.request.method !== 'GET') return;
    const navigation = event.request.mode === 'navigate';
    // SVG <use> requests may include a symbol fragment such as #swirl.
    const url = navigation ? home : event.request.url.split('#')[0];
    if (!assetUrls.has(url)) return;
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const response = await cache.match(url);
      return response || fetch(event.request);
    })());
  });
}
