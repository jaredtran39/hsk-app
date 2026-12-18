// Cài đặt người dùng, lưu ở localStorage.
// Khi đăng nhập, mỗi tài khoản một khóa riêng ('hsk.settings.u.<uid>'), lần đầu chép từ cài đặt cũ trên máy.
// Cài đặt được đồng bộ theo tài khoản, trừ các mục chỉ hợp với từng máy (LOCAL_ONLY).
(function (H) {
  'use strict';
  var LEGACY = 'hsk.settings.v1', KEY = LEGACY;
  var LOCAL_ONLY = ['voice']; // giọng đọc phụ thuộc máy, không đồng bộ
  var DEFAULTS = {
    standard: '2025', level: 1, newPerDay: 10, reviewsPerDay: 200,
    cardTypes: { recognition: true, recall: true, listening: true, tone: true, writing: false },
    script: 'simplified', pinyinStyle: 'mark', sandhi: false,
    toneColors: { t1: '', t2: '', t3: '', t4: '', t5: '' },
    voice: '', rate: 0.9, theme: 'auto', hanziSize: 64, mistakeThreshold: 8,
    writeGrid: 'tian', sessionMinutes: 20, bgMotion: true, readPinyin: true, readTrans: 'vi', writeGuide: true
  };
  var state = load(), subs = [], syncSubs = [];
  function load() {
    var s = {};
    try { s = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { s = {}; }
    var out = JSON.parse(JSON.stringify(DEFAULTS));
    for (var k in s) {
      if (s[k] && typeof s[k] === 'object' && !Array.isArray(s[k]) && out[k] && typeof out[k] === 'object') Object.assign(out[k], s[k]);
      else out[k] = s[k];
    }
    return out;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* bộ nhớ đầy hoặc bị chặn */ } }
  H.settings = {
    DEFAULTS: DEFAULTS,
    get: function (k) { return k ? state[k] : state; },
    LOCAL_ONLY: LOCAL_ONLY,
    set: function (k, v) {
      state[k] = v; save(); apply(); subs.forEach(function (f) { f(k, v); });
      if (LOCAL_ONLY.indexOf(k) < 0) syncSubs.forEach(function (f) { f(k); });
    },
    // Chuyển sang khóa lưu của một tài khoản
    useKey: function (key) {
      KEY = key || LEGACY;
      try { if (KEY !== LEGACY && localStorage.getItem(KEY) == null && localStorage.getItem(LEGACY) != null) localStorage.setItem(KEY, localStorage.getItem(LEGACY)); } catch (e) {}
      state = load(); apply();
    },
    // Phần cài đặt được đồng bộ
    syncable: function () { var o = JSON.parse(JSON.stringify(state)); LOCAL_ONLY.forEach(function (k) { delete o[k]; }); return o; },
    // Nhận cài đặt từ tài khoản: giữ các mục riêng của máy, không báo lại cho bộ đồng bộ
    applyRemote: function (obj) {
      var keep = {}; LOCAL_ONLY.forEach(function (k) { keep[k] = state[k]; });
      var o = Object.assign({}, obj || {}, keep);
      try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {}
      state = load(); apply();
      subs.forEach(function (f) { try { f('*'); } catch (e) {} });
    },
    onSyncChange: function (f) { syncSubs.push(f); },
    replace: function (obj) { try { localStorage.setItem(KEY, JSON.stringify(obj || {})); } catch (e) {} state = load(); apply(); syncSubs.forEach(function (f) { f('*'); }); },
    reset: function () { try { localStorage.removeItem(KEY); } catch (e) {} state = load(); apply(); syncSubs.forEach(function (f) { f('*'); }); },
    on: function (f) { subs.push(f); }
  };
  // Áp cài đặt lên giao diện: chủ đề, cỡ chữ Hán, màu thanh
  function apply() {
    var root = document.documentElement;
    root.setAttribute('data-theme', state.theme || 'auto');
    root.style.setProperty('--hanzi-size', (state.hanziSize || 64) + 'px');
    ['t1', 't2', 't3', 't4', 't5'].forEach(function (t) {
      var c = state.toneColors && state.toneColors[t];
      if (c) root.style.setProperty('--' + t, c); else root.style.removeProperty('--' + t);
    });
  }
  H.settings.apply = apply;
  apply();
})(window.HSK = window.HSK || {});
