// Tiện ích chung: tạo phần tử, thoát HTML, chuẩn hóa chuỗi tìm kiếm, nạp script
(function (H) {
  'use strict';
  var u = H.u = {};
  H.views = H.views || {};
  // Hộp thoại trong trang (thay confirm/prompt, vì một số nơi nhúng chặn hộp thoại gốc).
  // opts: { input: 'chuỗi phải gõ đúng', ok: 'nhãn nút', cancel: 'nhãn nút hủy', danger: true }. Trả về Promise<boolean>.
  u.ask = function (msg, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var bg = document.createElement('div'); bg.className = 'dlg-bg';
      bg.innerHTML = '<div class="dlg" role="dialog" aria-modal="true"><p></p>' +
        (opts.input ? '<input type="text" class="dlg-in" autocomplete="off">' : '') +
        '<div class="row"><button class="btn" data-a="0">' + u.esc(opts.cancel || 'Hủy') + '</button><button class="btn ' + (opts.danger ? 'danger' : 'primary') + '" data-a="1"></button></div></div>';
      bg.querySelector('p').textContent = msg;
      bg.querySelector('[data-a="1"]').textContent = opts.ok || 'Đồng ý';
      var inp = bg.querySelector('.dlg-in');
      if (inp) inp.placeholder = 'Gõ ' + opts.input;
      function done(v) { document.removeEventListener('keydown', key, true); bg.remove(); resolve(v); }
      function key(e) { if (e.key === 'Escape') { e.stopPropagation(); done(false); } }
      bg.onclick = function (e) {
        var a = e.target.getAttribute && e.target.getAttribute('data-a');
        if (e.target === bg || a === '0') return done(false);
        if (a === '1') { if (inp && inp.value.trim() !== opts.input) { inp.focus(); return toastFn('Gõ đúng ' + opts.input + ' để xác nhận'); } done(true); }
      };
      document.addEventListener('keydown', key, true);
      document.body.appendChild(bg);
      (inp || bg.querySelector('[data-a="1"]')).focus();
    });
  };
  function toastFn(m) { if (u.toast) u.toast(m); }
  u.$ = function (sel, root) { return (root || document).querySelector(sel); };
  u.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  u.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  };
  // Bỏ dấu để tìm kiếm (giữ đ -> d)
  u.fold = function (s) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').replace(/ü/g, 'v').toLowerCase();
  };
  u.toast = function (msg, ms) {
    var t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, ms || 2200);
  };
  u.shuffle = function (a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var x = a[i]; a[i] = a[j]; a[j] = x; } return a; };
  u.sample = function (a, n) { return u.shuffle(a).slice(0, n); };
  u.today = function (d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  u.DAY = 86400000;
  // Nạp một file .js bằng thẻ <script> (chạy được trên file://, không dùng fetch)
  var loaded = {};
  u.loadScript = function (src) {
    if (loaded[src]) return loaded[src];
    loaded[src] = new Promise(function (resolve, reject) {
      var s = document.createElement('script'); s.src = src; s.async = false;
      s.onload = function () { resolve(); };
      s.onerror = function () { delete loaded[src]; reject(new Error('Không nạp được ' + src)); };
      document.head.appendChild(s);
    });
    return loaded[src];
  };
  u.download = function (name, text, type) {
    var blob = new Blob([text], { type: type || 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };
  u.readFile = function (file) {
    return new Promise(function (resolve, reject) { var r = new FileReader(); r.onload = function () { resolve(r.result); }; r.onerror = reject; r.readAsText(file, 'utf-8'); });
  };
})(window.HSK = window.HSK || {});
