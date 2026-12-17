// sw.js — the "service worker"
// A small script the browser runs in the background. It keeps a copy of the
// app's files so the app still opens when you have no internet.
//
// Strategy: "network first". It always tries to get the latest files, and only
// uses the saved copies when you're offline. So updates show up straight away.

const CACHE_NAME = 'life-tracker';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        return response;
      })
      .catch(() => caches.match(request, { ignoreSearch: true })),
  );
});
