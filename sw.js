// 앱 파일(index.html, app.js 등)을 고치면 아래 VERSION을 바꿔야 폰에 새 버전이 반영됩니다.
// data 폴더의 JSON만 바꿀 때는 VERSION을 바꾸지 않아도 됩니다.
var VERSION = 'v1-2026-12-12';
var SHELL_CACHE = 'shell-' + VERSION;
var DATA_CACHE = 'data-' + VERSION;
var SHELL = [
  './',
  './index.html',
  './style.css',
  './app.js',
  './d3.min.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(SHELL_CACHE).then(function (cache) { return cache.addAll(SHELL); }));
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== SHELL_CACHE && k !== DATA_CACHE; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 데이터: 네트워크 우선, 실패하면 마지막으로 받은 파일
  if (url.pathname.indexOf('/data/') !== -1) {
    event.respondWith(
      fetch(req, { cache: 'no-cache' }).then(function (res) {
        if (res.ok) {
          var copy = res.clone();
          caches.open(DATA_CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return caches.match(req); })
    );
    return;
  }

  // 앱 파일: 저장본 우선
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      return hit || fetch(req).then(function (res) {
        if (res.ok) {
          var copy = res.clone();
          caches.open(SHELL_CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      });
    })
  );
});
