// Service worker của HSK 汉语. Sinh bởi tools/build-sw.mjs từ tools/sw-template.js, không sửa tay.
// Chỉ được đăng ký khi app chạy trên https hoặc localhost. Mở trực tiếp index.html (file://) thì không dùng tới.
'use strict';
var VERSION = '__VERSION__';
var CACHE = 'hsk-' + VERSION;
var CORE = __CORE__;
var ALL = __ALL__;

self.addEventListener('install', function (ev) {
  ev.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(CORE); }));
});

self.addEventListener('activate', function (ev) {
  ev.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('hsk-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

// Lấy từ cache trước; chưa có thì tải mạng rồi lưu lại. Mở trang khi mất mạng thì trả index.html.
self.addEventListener('fetch', function (ev) {
  var req = ev.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // js/config.js (cấu hình Firebase) lấy từ mạng trước, để sửa cấu hình là có hiệu lực ngay
  if (/\/js\/config\.js$/.test(url.pathname)) {
    ev.respondWith(caches.open(CACHE).then(function (c) {
      return fetch(req, { cache: 'no-cache' }).then(function (res) {
        if (res && res.ok) c.put(req, res.clone());
        return res;
      }).catch(function () { return c.match(req, { ignoreSearch: true }).then(function (hit) { return hit || Response.error(); }); });
    }));
    return;
  }
  ev.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok && res.type === 'basic') c.put(req, res.clone());
        return res;
      }).catch(function () {
        if (req.mode === 'navigate') return c.match('./index.html');
        return Response.error();
      });
    });
  }));
});

self.addEventListener('message', function (ev) {
  var d = ev.data || {};
  if (d.type === 'skipWaiting') self.skipWaiting();
  if (d.type === 'version' && ev.ports[0]) ev.ports[0].postMessage({ version: VERSION });
  // Tải mọi file về cache để dùng offline hoàn toàn, báo tiến độ qua cổng tin nhắn
  if (d.type === 'cacheAll' && ev.ports[0]) {
    var port = ev.ports[0], done = 0, failed = 0;
    ev.waitUntil(caches.open(CACHE).then(function (c) {
      var i = 0;
      function next() {
        if (i >= ALL.length) { port.postMessage({ done: done, failed: failed, total: ALL.length, finished: true }); return; }
        var f = ALL[i++];
        return c.match(f).then(function (hit) {
          if (hit) return;
          return fetch(f).then(function (res) { if (res.ok) return c.put(f, res); failed++; });
        }).catch(function () { failed++; }).then(function () {
          done++; if (done % 5 === 0 || done === ALL.length) port.postMessage({ done: done, failed: failed, total: ALL.length });
          return next();
        });
      }
      return next();
    }));
  }
});
