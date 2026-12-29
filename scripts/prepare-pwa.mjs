import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const hash = createHash('sha256');
const assets = [
  'index.html', 'manifest.webmanifest',
  'icons/finquiz-180.png', 'icons/finquiz-192.png', 'icons/finquiz-512.png',
  ...(await readdir('dist/_astro')).filter(n=>/\.(js|css|woff2?)$/.test(n)).sort().map(n=>'_astro/'+n)
];
for (const file of assets) hash.update(file).update(await readFile('dist/'+file));
const version = hash.digest('hex').slice(0,16);
// Cache only explicit build artifacts and the app home, never arbitrary external URLs or private data.
const sw = `const VERSION = ${JSON.stringify(version)};
const PREFIX = 'finquiz-pwa-';
const CACHE = PREFIX + VERSION;
const SCOPE = self.registration.scope;
const HOME = new URL('./', SCOPE).href;
const ASSETS = ${JSON.stringify(assets)};
const urls = ASSETS.map(path => new URL(path, SCOPE).href);
const allowed = new Set(urls);
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // Individual fetches bypass the HTTP cache; incomplete installs never activate.
    await cache.addAll(urls.map(url => new Request(url, {cache:'reload'})));
    await cache.put(HOME, await cache.match(new URL('index.html', SCOPE).href));
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const parsed = new URL(request.url);
  if (parsed.origin !== self.location.origin || !parsed.href.startsWith(SCOPE)) return;
  // Keep a complete consistent release together. An update is installed separately and activates
  // only after existing tabs are closed, so an exam in progress is never forcibly reloaded.
  if (request.mode === 'navigate' && (parsed.pathname === new URL(HOME).pathname || parsed.pathname === new URL('index.html', SCOPE).pathname)) {
    event.respondWith((async()=> (await caches.open(CACHE)).match(HOME).then(hit => hit || fetch(request)))());
  } else if (allowed.has(parsed.origin + parsed.pathname)) {
    event.respondWith((async()=> (await caches.open(CACHE)).match(parsed.origin + parsed.pathname).then(hit => hit || fetch(request)))());
  }
});
`;
await writeFile('dist/sw.js', sw);
console.log('FinQuiz offline release '+version+' ('+assets.length+' assets)');
