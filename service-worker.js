// Service Worker for Clark College Adjunct Pay Estimator PWA
const CACHE_NAME = 'clark-pay-estimator-v2.7';
const urlsToCache = [
    './pay.html',
    './css/style.css',
    './js/script.js',
    './icons/icon16.png',
    './icons/icon48.png',
    './icons/icon128.png',
    'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css',
    'https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400;1,700&display=swap'
];

// Install event - cache resources (bypassing the browser's HTTP cache so a new
// version never precaches stale files)
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => {
                console.log('Opened cache');
                return cache.addAll(urlsToCache.map(url => new Request(url, { cache: 'reload' })));
            })
            .then(() => self.skipWaiting()) // Activate immediately
    );
});

// Fetch event - network first for everything, so rate changes show up as soon
// as the user is online; fall back to the cache when offline.
self.addEventListener('fetch', event => {
    const request = event.request;
    const url = new URL(request.url);

    // Only handle ordinary web GET requests (skip POSTs, browser-extension URLs, etc.)
    if (request.method !== 'GET' || !url.protocol.startsWith('http')) {
        return;
    }

    event.respondWith(
        fetch(request)
            .then(response => {
                // Cache successful responses (and opaque cross-origin ones like Google Fonts)
                if (response.ok || response.type === 'opaque') {
                    const responseClone = response.clone();
                    caches.open(CACHE_NAME).then(cache => cache.put(request, responseClone));
                }
                return response;
            })
            .catch(() =>
                // Offline: exact match first, then ignore ?version=... so the
                // precached js/script.js serves js/script.js?version=2.7
                caches.match(request).then(cached =>
                    cached || (url.origin === self.location.origin
                        ? caches.match(request, { ignoreSearch: true })
                        : undefined)
                )
            )
    );
});

// Activate event - clean up old caches and take control immediately
self.addEventListener('activate', event => {
    const cacheWhitelist = [CACHE_NAME];

    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.map(cacheName => {
                    if (cacheWhitelist.indexOf(cacheName) === -1) {
                        console.log('Deleting old cache:', cacheName);
                        return caches.delete(cacheName);
                    }
                })
            );
        }).then(() => self.clients.claim()) // Take control of all pages immediately
    );
});
