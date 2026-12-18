// Change this and both pageVersion constants together on each release.
const VERSION = 'project95-offline-v7';
const FILES = ['./index.html','./landscape.js','./offline.html','./offline-manifest.json','./icon.png',
  './assets/kigali/stride.webp','./assets/kigali/01-kimihurura.webp','./assets/kigali/02-kigali-heights.webp',
  './assets/kigali/03-downtown-rain.webp','./assets/kigali/04-kiyovu.webp'];
const paths = new Set(FILES.map(file => new URL(file, self.location.href).pathname));
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await cache.addAll(FILES.map(file => new Request(file, {cache:'reload'})));
    for (const file of ['./index.html','./offline.html']) {
      const html = await (await cache.match(file)).text();
      if (!html.includes("pageVersion = '" + VERSION + "'")) throw Error('Incomplete release');
    }
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('project95-offline-') && k !== VERSION).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname === new URL('./', self.location.href).pathname) url.pathname += 'index.html';
  if (!paths.has(url.pathname)) return;
  event.respondWith(caches.open(VERSION).then(async cache =>
    (await cache.match(url.href, {ignoreSearch:true})) || fetch(event.request)));
});

self.addEventListener('message', event => {
  if (event.data === 'app-version' && event.ports[0]) event.ports[0].postMessage(VERSION);
});
