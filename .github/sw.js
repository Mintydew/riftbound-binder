const CACHE = 'rb-img-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  const url = e.request.url;
  if (/tcgplayer-cdn\.tcgplayer\.com|cmsassets\.rgpub\.io/.test(url)) {
    e.respondWith(
      caches.open(CACHE).then(cache =>
        cache.match(e.request).then(cached => {
          if (cached) return cached;
          return fetch(e.request).then(res => {
            if (res.ok || res.type === 'opaque') cache.put(e.request, res.clone());
            return res;
          });
        })
      )
    );
  }
});
