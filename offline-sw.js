// Increment VERSION for every release. Match the two unchanged HTML pages
// and the independent walking script against their own build markers.
const PAGE_BUILD = 'project95-offline-v9';
const WALK_BUILD = 'walk-3';
const VERSION = 'project95-offline-v10';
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
      if (!html.includes("pageVersion = '" + PAGE_BUILD + "'")) throw Error('Incomplete release');
    }
    const walk = await (await cache.match('./landscape.js')).text();
    if (!walk.includes("WALK_BUILD = '" + WALK_BUILD + "'")) throw Error('Incomplete walking update');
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

// Existing pages know how to compare their HTML version. Ask whether the
// walking module also matches. Older modules do not answer this question.
self.addEventListener('message', event => {
  if (event.data !== 'app-version' || !event.ports[0] || !event.source) return;
  const reply = event.ports[0];
  if (new URL(event.source.url).pathname.endsWith('/offline.html')) {
    reply.postMessage(PAGE_BUILD);
    return;
  }
  event.waitUntil(new Promise(resolve => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => finish(false), 1800);
    function finish(current) {
      clearTimeout(timer);
      channel.port1.close();
      reply.postMessage(current ? PAGE_BUILD : VERSION);
      resolve();
    }
    channel.port1.onmessage = e => finish(e.data === WALK_BUILD);
    event.source.postMessage('walk-version', [channel.port2]);
  }));
});
