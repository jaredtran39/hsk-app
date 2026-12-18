// Cài app dạng PWA: chỉ bật khi chạy trên https hoặc localhost. Mở trực tiếp index.html (file://) thì bỏ qua.
(function (H) {
  'use strict';
  var deferred = null, reg = null, listeners = [];
  var local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  var secure = location.protocol === 'https:' || (location.protocol === 'http:' && local);
  var pwa = H.pwa = {
    supported: function () { return secure && 'serviceWorker' in navigator; },
    // Lý do không cài được, để hiện cho người dùng
    whyNot: function () {
      if (location.protocol === 'file:') return 'file';
      if (!secure) return 'insecure';
      if (!('serviceWorker' in navigator)) return 'nosw';
      return null;
    },
    standalone: function () {
      return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
    },
    ios: function () { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); },
    canPrompt: function () { return !!deferred; },
    prompt: function () {
      if (!deferred) return Promise.resolve(false);
      var d = deferred; deferred = null; d.prompt();
      return d.userChoice.then(function (c) { emit(); return c && c.outcome === 'accepted'; });
    },
    registered: function () { return !!reg; },
    onChange: function (fn) { listeners.push(fn); },
    // Tải mọi file của app về máy để dùng offline hoàn toàn
    cacheAll: function (onProgress) {
      return navigator.serviceWorker.ready.then(function (r) {
        return new Promise(function (resolve) {
          var ch = new MessageChannel();
          ch.port1.onmessage = function (ev) { onProgress && onProgress(ev.data); if (ev.data.finished) resolve(ev.data); };
          r.active.postMessage({ type: 'cacheAll' }, [ch.port2]);
        });
      });
    },
    usage: function () {
      if (!navigator.storage || !navigator.storage.estimate) return Promise.resolve(null);
      return navigator.storage.estimate().catch(function () { return null; });
    },
    persist: function () {
      if (!navigator.storage || !navigator.storage.persist) return Promise.resolve(false);
      return navigator.storage.persist().catch(function () { return false; });
    }
  };
  function emit() { listeners.forEach(function (f) { try { f(); } catch (e) {} }); }

  // Thanh báo có bản mới, bấm để nạp lại
  function offerUpdate(worker) {
    if (document.getElementById('upd')) return;
    var t = document.createElement('div'); t.className = 'toast'; t.id = 'upd'; t.setAttribute('role', 'status');
    t.innerHTML = 'Có bản mới của app. <button class="btn small primary" type="button">Tải lại</button>';
    t.querySelector('button').addEventListener('click', function () { worker.postMessage({ type: 'skipWaiting' }); });
    document.body.appendChild(t);
  }

  function addHead(tag, attrs) { var e = document.createElement(tag); for (var k in attrs) e.setAttribute(k, attrs[k]); document.head.appendChild(e); }

  if (pwa.supported()) {
    // Chỉ gắn manifest khi chạy qua http(s): trên file:// trình duyệt báo lỗi CORS khi đọc manifest
    addHead('link', { rel: 'manifest', href: 'manifest.webmanifest' });
    addHead('link', { rel: 'apple-touch-icon', href: 'icons/apple-touch-icon.png' });
    addHead('meta', { name: 'theme-color', content: '#c0392b' });
    window.addEventListener('beforeinstallprompt', function (ev) { ev.preventDefault(); deferred = ev; emit(); });
    window.addEventListener('appinstalled', function () { deferred = null; H.u && H.u.toast('Đã cài app'); emit(); });
    var reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () { if (reloading) return; reloading = true; location.reload(); });
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').then(function (r) {
        reg = r; emit();
        if (r.waiting && navigator.serviceWorker.controller) offerUpdate(r.waiting);
        r.addEventListener('updatefound', function () {
          var w = r.installing; if (!w) return;
          w.addEventListener('statechange', function () { if (w.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(w); });
        });
      }).catch(function () { /* khung nhúng hoặc trình duyệt chặn: app vẫn chạy bình thường */ });
    });
  }
})(window.HSK = window.HSK || {});
