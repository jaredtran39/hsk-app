// Tách từ theo kiểu khớp dài nhất, dựa trên các từ đề cương đã nạp. Dùng cho văn bản dán vào và chính tả.
(function (H) {
  'use strict';
  var dict = null, maxLen = 1, size = 0;
  function build() {
    var ws = H.db.words(); if (dict && size === ws.length) return;
    dict = {}; maxLen = 1; size = ws.length;
    ws.forEach(function (w) { dict[w.hanzi] = 1; var n = Array.from(w.hanzi).length; if (n > maxLen) maxLen = n; });
  }
  var HAN = /[㐀-鿿豈-﫿]/;
  // Trả về [[đoạn, true nếu là chữ Hán], ...]
  function split(text) {
    build();
    var a = Array.from(String(text || '')), out = [], i = 0;
    while (i < a.length) {
      if (!HAN.test(a[i])) { var j = i; while (j < a.length && !HAN.test(a[j])) j++; out.push([a.slice(i, j).join(''), false]); i = j; continue; }
      var len = Math.min(maxLen, a.length - i);
      while (len > 1 && !dict[a.slice(i, i + len).join('')]) len--;
      out.push([a.slice(i, i + len).join(''), true]); i += len;
    }
    return out;
  }
  // Pinyin cho văn bản tự do: dùng pinyin-pro (nạp khi cần), không có thì để trống
  function ensurePinyinPro() {
    if (window.pinyinPro) return Promise.resolve(window.pinyinPro);
    return H.u.loadScript('vendor/pinyin-pro/pinyin-pro.js').then(function () { return window.pinyinPro || null; }).catch(function () { return null; });
  }
  function tokensWithPinyin(text) {
    var segs = split(text);
    return ensurePinyinPro().then(function (pp) {
      return segs.map(function (s) {
        if (!s[1]) return [s[0], ''];
        var ws = H.db.wordsByHanzi(s[0]);
        if (ws.length === 1) return [s[0], ws[0].pinyin];
        return [s[0], pp ? pp.pinyin(s[0]) : ''];
      });
    });
  }
  H.seg = { split: split, tokensWithPinyin: tokensWithPinyin, ensurePinyinPro: ensurePinyinPro, isHan: function (c) { return HAN.test(c); } };
})(window.HSK = window.HSK || {});
