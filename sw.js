/* sw.js : 서비스 워커 (design 17.6). 인터넷 먼저, 안 되면 저장해 둔 것. 버전 글자는 build.ps1이 넣는다. */
'use strict';

var PREFIX = 'collectodo-';
var CACHE = PREFIX + '647b30a885b2';
var FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];

// 처음 설치할 때 미리 저장해 둔다. 브라우저에 남은 옛 파일이 아니라 새로 받아 온다
self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(FILES.map(function (url) { return new Request(url, { cache: 'reload' }); }));
    }).then(function () { return self.skipWaiting(); })
  );
});

// 이 앱의 옛 캐시만 지운다 (같은 주소의 다른 앱 것은 건드리지 않는다)
self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (names) {
      return Promise.all(names.filter(function (n) {
        return n.indexOf(PREFIX) === 0 && n !== CACHE;
      }).map(function (n) { return caches.delete(n); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  // 같은 출처의 GET만 다룬다. 로그인·연동 요청(다른 출처)은 손대지 않는다
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) { return; }

  event.respondWith(
    fetch(req, { cache: 'no-cache' }).then(function (res) {
      if (res.ok && res.status !== 206) {
        var copy = res.clone();
        event.waitUntil(
          caches.open(CACHE).then(function (cache) { return cache.put(req, copy); })
            .catch(function () { /* 저장 공간이 모자라도 화면은 보여 준다 */ })
        );
      }
      return res;
    }).catch(function () {
      return caches.open(CACHE).then(function (cache) {
        return cache.match(req).then(function (hit) {
          if (hit) { return hit; }
          if (req.mode !== 'navigate') { return Response.error(); }
          return cache.match('./index.html').then(function (page) { return page || Response.error(); });
        });
      });
    })
  );
});
