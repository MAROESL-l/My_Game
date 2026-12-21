// Retire the cache-first worker installed by earlier releases.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    const legacyCaches = names.filter(name => name.startsWith('tongzhuo-shell-'));
    await Promise.all(legacyCaches.map(name => caches.delete(name)));
    await self.registration.unregister();
  })());
});
