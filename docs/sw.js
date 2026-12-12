'use strict';
const prefix = 'quaderno-' + self.registration.scope + '-';
const cacheName = prefix + '13';
const files = ['./','./index.html','./config.js?v=2.0','./icons.js?v=2.0','./model.js?v=2.0','./store.js?v=2.0','./gestures.js?v=2.0','./app.js?v=2.0','./styles.css?v=2.0','./fonts.css?v=2.0','./manifest.webmanifest','./assets/font-1.woff','./assets/font-2.woff','./assets/font-3.woff','./assets/font-4.woff','./assets/icon-180.png','./assets/icon-192.png','./assets/icon-512.png','./assets/icon-maskable.png'];
const urls = new Set(files.map(path => new URL(path,self.registration.scope).href));
self.addEventListener('install', event => event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files))));
self.addEventListener('activate', event => event.waitUntil((async () => {
  const names = await caches.keys();
  await Promise.all(names.filter(name => name.startsWith(prefix) && name !== cacheName).map(name => caches.delete(name)));
})()));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !urls.has(event.request.url)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    if (event.request.mode === 'navigate') {
      try { return await fetch(event.request); }
      catch { return (await cache.match('./index.html')) ?? Response.error(); }
    }
    return (await cache.match(event.request)) ?? fetch(event.request);
  })());
});
