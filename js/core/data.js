// Nạp dữ liệu theo bảng khai báo trong data/meta.js, dựng chỉ mục tra cứu, ghép lớp sửa của người dùng (override)
(function (H) {
  'use strict';
  var idx = { words: [], byKey: {}, byHanzi: {}, chars: {}, charList: [], byRadical: {}, wordsWithChar: {} };
  var ov = {};                 // key -> {vi, hanViet, mnemonic, verified, ...}
  var lessons = {};            // hanzi -> [tên bài]
  var loadedLevels = {};

  function wordKey(w) { return 'w:' + w.hanzi + ':' + w.pinyinNum; }
  function charKey(c) { return 'c:' + c; }

  function meta() { return (H.data && H.data.meta) || { levelsBuilt: [], files: {} }; }
  function builtLevels(std) { var f = meta().files[std || '2025'] || {}; return Object.keys(f).map(Number).sort(function (a, b) { return a - b; }); }

  // Nạp file từ + chữ của một cấp (chưa nạp dữ liệu nét), rồi thêm vào chỉ mục. Dùng cho tra từ ở cấp cao.
  var loadedWords = {};
  function loadWords(std, L) {
    var k = std + ':' + L;
    if (loadedWords[k]) return loadedWords[k];
    var files = (meta().files[std] || {})[L];
    if (!files) return Promise.resolve(false);
    loadedWords[k] = H.u.loadScript(files[0]).then(function () { addToIndex(std, L); return true; });
    return loadedWords[k];
  }
  // Nạp đủ một cấp: từ, chữ và dữ liệu nét
  function loadLevel(std, L) {
    var k = std + ':' + L;
    if (loadedLevels[k]) return loadedLevels[k];
    var files = (meta().files[std] || {})[L];
    if (!files) return Promise.resolve(false);
    loadedLevels[k] = files.slice(1).reduce(function (p, f) { return p.then(function () { return H.u.loadScript(f); }); }, loadWords(std, L))
      .then(function () { return true; });
    return loadedLevels[k];
  }
  var indexed = {};
  function addToIndex(std, L) {
    if (indexed[std + ':' + L]) return; indexed[std + ':' + L] = true;
    var ws = ((H.data.words || {})[std] || {})[L] || [];
    ws.forEach(function (w, i) {
      // Đề cương có từ đồng hình (cùng chữ, cùng pinyin, khác nghĩa, có khi ở cấp khác): mục sau nhận khóa có hậu tố #2, #3 để không bị ẩn; mục đầu giữ khóa cũ nên tiến độ đã lưu không đổi
      var base = wordKey(w), k = base, n = 2; while (idx.byKey[k] && idx.byKey[k] !== w) k = base + '#' + (n++);
      w.key = k; w.order = L * 10000 + i;
      w._fold = [w.hanzi, H.pinyin.plain(w), H.pinyin.toNumString(w), H.u.fold(w.pinyin), H.u.fold(w.hanViet || '')].join('|');
      w._vi = (w.vi || []).join('; ') + '|' + (w.en || []).join('; ');
      if (!idx.byKey[w.key]) { idx.words.push(w); idx.byKey[w.key] = w; }
      (idx.byHanzi[w.hanzi] = idx.byHanzi[w.hanzi] || []).push(w);
      Array.from(w.hanzi).forEach(function (c) { var a = idx.wordsWithChar[c] = idx.wordsWithChar[c] || []; if (a.indexOf(w) < 0) a.push(w); });
    });
    var cs = ((H.data.chars || {})[std] || {})[L] || [];
    cs.forEach(function (c) {
      if (idx.chars[c.char]) return;
      idx.chars[c.char] = c; idx.charList.push(c);
      if (c.radical && c.radical.no) (idx.byRadical[c.radical.no] = idx.byRadical[c.radical.no] || []).push(c);
    });
  }
  // Nạp phần chung + mọi cấp đã build tới cấp mục tiêu
  function init() {
    var m = meta();
    return (m.common || []).reduce(function (p, f) { return p.then(function () { return H.u.loadScript(f); }); }, Promise.resolve())
      .then(function () { return H.store.all('overrides'); })
      .then(function (rows) { (rows || []).forEach(function (r) { ov[r.key] = r; }); return H.store.get('kv', 'lessons'); })
      .then(function (l) { lessons = (l && l.map) || {}; return loadUpTo(H.settings.get('level')); });
  }
  function loadUpTo(level) {
    var std = H.settings.get('standard'), levels = builtLevels(std).filter(function (L) { return L <= level; });
    if (!levels.length) levels = builtLevels(std).slice(0, 1);
    return levels.reduce(function (p, L) { return p.then(function () { return loadLevel(std, L); }); }, Promise.resolve());
  }

  // Ghép override vào bản ghi gốc (bản gốc không bị sửa)
  function mergeWord(w) {
    if (!w) return null;
    var o = ov[w.key];
    if (!o) return w;
    var x = Object.assign({}, w, { _mine: {} });
    ['vi', 'hanViet', 'hvMatch', 'mnemonic'].forEach(function (f) { if (o[f] != null && o[f] !== '') { x[f] = o[f]; x._mine[f] = true; } });
    if (o.verified) x.verified = true;
    return x;
  }
  function mergeChar(c) {
    if (!c) return null;
    var o = ov[charKey(c.char)];
    if (!o) return c;
    var x = Object.assign({}, c, { _mine: {} });
    if (o.mnemonic) { x.mnemonic = Object.assign({}, c.mnemonic || {}, { text: o.mnemonic, src: 'mine' }); x._mine.mnemonic = true; }
    if (o.hanViet) { x.hanViet = o.hanViet.split(/[\/,;]\s*/); x._mine.hanViet = true; }
    if (o.verified) x.verified = true;
    return x;
  }

  var db = H.db = {
    init: init, loadLevel: loadLevel, loadWords: loadWords, loadUpTo: loadUpTo, builtLevels: builtLevels, wordKey: wordKey, charKey: charKey,
    words: function (L) {
      return idx.words.filter(function (w) { return L == null || w.level[H.settings.get('standard')] === L; }).map(mergeWord);
    },
    word: function (key) { return mergeWord(idx.byKey[key]); },
    wordsByHanzi: function (h) { return (idx.byHanzi[h] || []).map(mergeWord); },
    char: function (c) { return mergeChar(idx.chars[c]); },
    chars: function (L) {
      return idx.charList.filter(function (c) { return !c.extra && (L == null || c.level[H.settings.get('standard')] === L); }).map(mergeChar);
    },
    charsByRadical: function (no) { return (idx.byRadical[no] || []).map(mergeChar); },
    wordsWithChar: function (c) { return (idx.wordsWithChar[c] || []).map(mergeWord); },
    radicals: function () { return (H.data && H.data.radicals) || []; },
    radical: function (no) { return db.radicals().filter(function (r) { return r.no === Number(no); })[0] || null; },
    radicalByForm: function (f) { return db.radicals().filter(function (r) { return r.char === f || r.variants.indexOf(f) >= 0; })[0] || null; },
    // Tìm theo chữ Hán, pinyin (không dấu hoặc có số), nghĩa Việt/Anh, âm Hán Việt
    search: function (q) {
      q = String(q || '').trim(); if (!q) return [];
      var hasHan = /[㐀-鿿]/.test(q), fq = H.u.fold(q).replace(/\s+/g, ''), raw = q.toLowerCase();
      var num = /\d/.test(q) ? H.pinyin.normInput(q) : null;
      var hits = [];
      idx.words.forEach(function (w0) {
        var w = mergeWord(w0), score = 0;
        if (hasHan) { if (w.hanzi === q) score = 100; else if (w.hanzi.indexOf(q) >= 0) score = 60; }
        else {
          var pyPlain = H.pinyin.plain(w);
          if (num && H.pinyin.toNumString(w) === num) score = 95;
          else if (pyPlain === fq) score = 90;
          else if (pyPlain.indexOf(fq) === 0) score = 70;
          var hv = H.u.fold(w.hanViet || '');
          if (hv && (hv === H.u.fold(q) || hv.replace(/\s/g, '') === fq)) score = Math.max(score, 85);
          var vi = (w.vi || []).join('; ').toLowerCase(), en = (w.en || []).join('; ').toLowerCase();
          if (vi.indexOf(raw) >= 0) score = Math.max(score, vi.split(/;\s*/).indexOf(raw) >= 0 ? 80 : 50);
          else if (H.u.fold(vi).indexOf(H.u.fold(q)) >= 0) score = Math.max(score, 40);
          if (en.indexOf(raw) >= 0) score = Math.max(score, 30);
        }
        if (score) hits.push([score, w]);
      });
      hits.sort(function (a, b) { return b[0] - a[0] || a[1].order - b[1].order; });
      return hits.map(function (h) { return h[1]; });
    },
    override: function (key) { return ov[key] || null; },
    setOverride: function (key, patch) {
      var o = Object.assign({ key: key }, ov[key] || {}, patch);
      Object.keys(o).forEach(function (k) { if (o[k] === '' || o[k] == null) delete o[k]; });
      ov[key] = o;
      if (Object.keys(o).length <= 1) { delete ov[key]; return H.store.del('overrides', key); }
      return H.store.put('overrides', o);
    },
    reloadOverrides: function () { ov = {}; return H.store.all('overrides').then(function (rows) { rows.forEach(function (r) { ov[r.key] = r; }); return H.store.get('kv', 'lessons'); }).then(function (l) { lessons = (l && l.map) || {}; }); },
    lessons: function () { return lessons; },
    lessonList: function () { var s = {}; Object.keys(lessons).forEach(function (h) { lessons[h].forEach(function (l) { s[l] = 1; }); }); return Object.keys(s).sort(function (a, b) { return a.localeCompare(b, 'vi', { numeric: true }); }); },
    setLessons: function (map) { lessons = map; return H.store.put('kv', { key: 'lessons', map: map }); }
  };
})(window.HSK = window.HSK || {});
