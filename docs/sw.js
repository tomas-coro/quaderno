'use strict';
const prefix = 'quaderno-' + self.registration.scope + '-';
const cacheName = prefix + '22';
const files = ['./','./index.html','./config.js?v=2.0','./icons.js?v=2.0','./model.js?v=2.0','./store.js?v=2.0','./gestures.js?v=2.0','./app.js?v=2.4','./styles.css?v=2.0','./theme.css?v=2.4','./theme.js?v=2.4','./fonts.css?v=2.0','./manifest.webmanifest','./assets/font-1.woff','./assets/font-2.woff','./assets/font-3.woff','./assets/font-4.woff','./assets/icon-180.png','./assets/icon-192.png','./assets/icon-512.png','./assets/icon-maskable.png'];
const urls = new Set(files.map(path => new URL(path,self.registration.scope).href));
self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(caches.open(cacheName).then(cache => Promise.all(files.map(async path => {
    const response = await fetch(new Request(path, {cache:'reload'}));
    if (!response.ok) throw new Error('File non scaricabile: ' + path);
    await cache.put(path, response);
  }))));
});
self.addEventListener('activate', event => event.waitUntil((async () => {
  const names = await caches.keys();
  await Promise.all(names.filter(name => name.startsWith(prefix) && name !== cacheName).map(name => caches.delete(name)));
  await self.clients.claim();
})()));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !urls.has(event.request.url)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    try {
      const response = await fetch(event.request.url, {cache:'no-cache'});
      if (response.ok) await cache.put(event.request.url, response.clone());
      return response;
    } catch {
      return (await cache.match(event.request.url)) ?? (event.request.mode === 'navigate' ? await cache.match('./index.html') : undefined) ?? Response.error();
    }
  })());
});
