// Minimal service worker: cache-first for the app shell, network for everything else.
const SHELL_CACHE = 'souqnazr-shell-v1';
const SHELL_PATHS = ['/manifest.webmanifest'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL_CACHE).then((c) => c.addAll(SHELL_PATHS)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== SHELL_CACHE).map((k) => caches.delete(k))),
      ),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  event.respondWith(
    caches
      .match(req)
      .then((cached) => cached ?? fetch(req).catch(() => cached ?? Response.error())),
  );
});
