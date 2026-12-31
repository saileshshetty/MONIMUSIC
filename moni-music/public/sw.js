const CACHE_NAME = 'moni-music-pwa-v1';
const STATIC_ASSETS = [
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png',
  '/assets/moni-logo-full.png',
  '/assets/moni-logo-mark.png',
  '/assets/moni-logo-wordmark.png',
];

const BYPASS_HOST_PATTERNS = [
  /youtube\.com$/i,
  /youtube-nocookie\.com$/i,
  /youtu\.be$/i,
  /googlevideo\.com$/i,
  /ytimg\.com$/i,
  /googleapis\.com$/i,
  /firebaseio\.com$/i,
  /firebaseapp\.com$/i,
  /gstatic\.com$/i,
  /lrclib\.net$/i,
  /lyrics\.ovh$/i,
];

function shouldBypass(request) {
  if (request.method !== 'GET') return true;
  if (request.headers.has('range')) return true;
  if (request.destination === 'audio' || request.destination === 'video') return true;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return true;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return true;

  // Never interfere with API routes
  if (url.pathname.startsWith('/api/')) return true;

  // Never interfere with YouTube, Google, Firebase, lyrics, or any cross-origin media hosts
  if (url.origin !== self.location.origin) return true;
  if (BYPASS_HOST_PATTERNS.some((re) => re.test(url.hostname))) return true;

  return false;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (shouldBypass(request)) return;

  // Navigation requests: network-first, fall back to cached shell when offline
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/', copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match('/'))
    );
    return;
  }

  // Same-origin static assets: stale-while-revalidate
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === 'basic') {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => cached);

      return cached || networkFetch;
    })
  );
});
