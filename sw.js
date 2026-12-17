// Quillshire service worker: makes the game installable. It caches nothing on purpose,
// so every launch loads the latest build straight from the network.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
