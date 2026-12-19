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
  const CACHE = 'tongzhuo-shell-1.12.1';
  const files = [
    'art/catalog-mahjong.svg', 'art/catalog-skull.svg', 'art/catalog-custom.svg',
    'art/catalog-brass.svg', 'art/catalog-sgs.svg', 'art/catalog-killer.svg',
    'art/catalog-snake.svg', 'art/catalog-merge.svg', 'art/catalog-drops.svg',
    'mahjong-rates.css?v=1.10.5', 'mahjong-rates.js?v=1.10.5', 'mahjong-tiles.js?v=1.10.5',
    'mahjong-rules.js?v=1.10.5', 'mahjong-settlement.js?v=1.10.5',
    './?v=1.12.1', 'style.css?v=1.10.5', 'setup.css?v=1.10.5', 'game.css?v=1.10.5', 'first.css?v=1.10.5', 'first.js?v=1.10.5', 'app.js?v=1.12.1', 'rooms.js?v=1.12.0', 'rooms.css?v=1.10.5', 'game.js?v=1.10.5', 'setup.js?v=1.10.5', 'brass.js?v=1.10.5', 'club.css?v=1.12.1', 'score-theme.css?v=1.10.5', 'secondary-theme.css?v=1.10.5', 'candy.js?v=1.10.5', 'game-candy.css?v=1.10.5', 'mark.svg',
    'scan.js?v=1.12.0', 'qr-reader.js?v=1.11.2',
    'identity.css?v=1.12.0', 'identity.js?v=1.12.0', 'identity-rules.js?v=1.12.0', 'art/sgs.svg', 'art/sgs-landscape.svg', 'qr.js?v=1.11.0', 'art/killer.webp',
    'snake.css?v=1.10.5', 'snake.js?v=1.10.5', 'snake-rules.js?v=1.10.5', 'art/snake.webp',
    'arcade.css?v=1.10.5', 'arcade.js?v=1.10.5', 'art/sugar.svg',
    'merge.js?v=1.10.5', 'merge-rules.js?v=1.10.5', 'art/merge.webp',
    'drops.js?v=1.10.5', 'drops-rules.js?v=1.10.5', 'art/drops.webp',
    'art/draw-candy.svg', 'art/table-kit.svg', 'art/hero.webp', 'art/mahjong.webp', 'art/skull.webp', 'art/brass.webp', 'art/custom.webp'
  ];
  const assetUrls = new Set(files.map(path => new URL(path, self.registration.scope).href));
  const home = new URL('./?v=1.12.1', self.registration.scope).href;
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
