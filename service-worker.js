/*
 * Clark College Adjunct Pay Estimator: service worker
 * Written and maintained by Bruce Elgort
 *
 * This is what lets the app work offline once it's been installed or visited.
 * It sits between the page and the network:
 *   - Online:  always fetch the latest file from the server (so new rates show
 *              up right away), and save a copy as we go.
 *   - Offline: hand back the saved copy instead.
 *
 * WHEN YOU RELEASE A NEW VERSION, change CACHE_NAME below to match the version
 * in pay.html. That's what tells browsers to throw away the old offline copy.
 * (The full release checklist is at the top of js/script.js.)
 */
const CACHE_NAME = 'clark-pay-estimator-v3.23';

// Saved up front on the first visit, so the app works offline even before
// someone has used every part of it. If you add a new file that the page
// needs (a new script, stylesheet or image), add it here too.
const urlsToCache = [
    './pay.html',
    './css/style.css',
    './js/script.js',
    './favicon.ico',
    './icons/icon16.png',
    './icons/icon32.png',
    './icons/icon48.png',
    './icons/icon128.png',
    './icons/apple-touch-icon.png',
    './fonts/atkinson-hyperlegible-400.woff2',
    './fonts/atkinson-hyperlegible-700.woff2',
    './images/tools/events.webp',
    './images/tools/news.webp',
    './images/tools/success.webp',
    './images/tools/web.webp',
    'https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css'
];

// Install: save the files above. { cache: 'reload' } skips the browser's own
// HTTP cache, so a new version never saves stale copies of the old files.
// skipWaiting() lets the new version take over right away instead of waiting
// for every open tab to close.
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => {
                console.log('Opened cache');
                return cache.addAll(urlsToCache.map(url => new Request(url, { cache: 'reload' })));
            })
            .then(() => self.skipWaiting())
    );
});

// Fetch: network first, cache as the fallback (see the note at the top).
self.addEventListener('fetch', event => {
    const request = event.request;
    const url = new URL(request.url);

    // Leave anything unusual to the browser: only ordinary http(s) GET
    // requests are handled here (not form posts, browser-extension URLs, etc.).
    if (request.method !== 'GET' || !url.protocol.startsWith('http')) {
        return;
    }

    event.respondWith(
        fetch(request)
            .then(response => {
                // Save a copy of good responses. "Opaque" responses come from
                // other sites (such as the Bootstrap CDN); we can't read
                // their status, but they're still worth keeping for offline use.
                if (response.ok || response.type === 'opaque') {
                    const responseClone = response.clone();
                    caches.open(CACHE_NAME).then(cache => cache.put(request, responseClone));
                }
                return response;
            })
            .catch(() =>
                // Offline. Look for an exact match first. For our own files,
                // also ignore the ?version=X.Y part of the address, so the
                // saved js/script.js can stand in for js/script.js?version=3.23.
                caches.match(request).then(cached =>
                    cached || (url.origin === self.location.origin
                        ? caches.match(request, { ignoreSearch: true })
                        : undefined)
                )
            )
    );
});

// Activate: delete every cache except the current version's, then take
// control of any pages that are already open.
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
        }).then(() => self.clients.claim())
    );
});
