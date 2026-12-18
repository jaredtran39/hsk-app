// Pinyin: đổi dấu thanh <-> số, tô màu theo thanh, biến điệu 一, 不, 3+3
(function (H) {
  'use strict';
  var MARKS = { a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', 'ü': 'ǖǘǚǜ' };
  var REV = {};
  Object.keys(MARKS).forEach(function (v) { MARKS[v].split('').forEach(function (m, i) { REV[m] = [v, i + 1]; }); });
  // Âm tiết chỉ có phụ âm (嗯 ńg, ňg, ǹg; 呣 ḿ)
  var NM = { n: [null, 'ń', 'ň', 'ǹ'], m: [null, 'ḿ', null, null] };
  REV['ń'] = ['n', 2]; REV['ň'] = ['n', 3]; REV['ǹ'] = ['n', 4]; REV['ḿ'] = ['m', 2];

  // "hǎo" -> {base:"hao", tone:3}
  function parse(syl) {
    var tone = 5, base = '';
    for (var i = 0; i < syl.length; i++) {
      var ch = syl[i], r = REV[ch];
      if (r) { tone = r[1]; base += r[0]; } else base += ch;
    }
    var m = base.match(/^(.*?)([1-5])$/);
    if (m) { base = m[1]; tone = Number(m[2]); }
    return { base: base.replace(/v/g, 'ü'), tone: tone };
  }
  // Đặt dấu thanh theo quy tắc: a/e trước, "ou" dấu trên o, còn lại nguyên âm cuối
  function mark(base, tone) {
    base = base.replace(/v/g, 'ü');
    if (tone < 1 || tone > 4) return base;
    var idx = base.search(/[ae]/);
    if (idx < 0) idx = base.indexOf('ou');
    if (idx < 0) { for (var i = base.length - 1; i >= 0; i--) if ('aeiouü'.indexOf(base[i]) >= 0) { idx = i; break; } }
    if (idx < 0) { var c0 = base[0], q = NM[c0] && NM[c0][tone - 1]; return q ? q + base.slice(1) : base; }
    var v = base[idx];
    return base.slice(0, idx) + MARKS[v][tone - 1] + base.slice(idx + 1);
  }
  // Chuỗi số "ni3 hao3" -> mảng âm tiết
  function sylls(num) { return String(num || '').trim().split(/\s+/).filter(Boolean).map(parse); }

  // Biến điệu khi đọc: 不 trước thanh 4 -> 2; 一 trước 4 -> 2, trước 1/2/3 -> 4; 3+3 -> 2+3
  function sandhi(hanzi, list) {
    var out = list.map(function (s) { return { base: s.base, tone: s.tone, from: null }; });
    var chars = Array.from(hanzi || '');
    for (var i = 0; i < out.length - 1; i++) {
      var next = out[i + 1].tone, c = chars[i];
      if (c === '不' && out[i].tone === 4 && next === 4) { out[i].from = 4; out[i].tone = 2; }
      else if (c === '一' && out[i].tone === 1 && next >= 1 && next <= 4) { out[i].from = 1; out[i].tone = next === 4 ? 2 : 4; }
      else if (out[i].tone === 3 && next === 3) { out[i].from = 3; out[i].tone = 2; }
    }
    return out;
  }

  // HTML pinyin tô màu theo kiểu đang chọn trong cài đặt
  function html(word, opts) {
    opts = opts || {};
    var st = H.settings.get(), style = opts.style || st.pinyinStyle;
    if (!word || !word.pinyinNum) return '<span class="py">' + H.u.esc(word && word.pinyin || '') + '</span>';
    if (style === 'hidden' && !opts.force) return '<span class="py muted">· · ·</span>';
    var list = sylls(word.pinyinNum);
    if (st.sandhi && !opts.noSandhi) list = sandhi(word.hanzi, list); else list = list.map(function (s) { return { base: s.base, tone: s.tone, from: null }; });
    return '<span class="py">' + list.map(function (s) {
      var txt = style === 'number' ? s.base.replace(/ü/g, 'ü') + s.tone : mark(s.base, s.tone);
      var title = s.from ? ' title="Đọc biến điệu, thanh gốc ' + s.from + '" style="text-decoration:underline dotted"' : '';
      return '<span class="t' + s.tone + '"' + title + '>' + H.u.esc(txt) + '</span>';
    }).join(style === 'number' ? ' ' : '') + '</span>';
  }

  // Chuẩn hóa pinyin người dùng gõ để so sánh: "ni3 hao3" hoặc "nǐ hǎo" -> "ni3hao3"
  function normInput(s) {
    s = String(s || '').toLowerCase().normalize('NFC').replace(/u:/g, 'ü').replace(/v/g, 'ü');
    var out = '', parts = s.split(/[\s'’]+/).filter(Boolean);
    parts.forEach(function (p) {
      // tách cụm như "ni3hao3"
      p.replace(/[a-zü\u0100-\u01dc]+[1-5]?/g, function (m) { var x = parse(m); out += x.base + x.tone; return m; });
    });
    return out;
  }
  function toNumString(word) { return sylls(word.pinyinNum).map(function (s) { return s.base + s.tone; }).join(''); }
  // Chuỗi không dấu để tìm kiếm
  function plain(word) { return sylls(word.pinyinNum).map(function (s) { return s.base.replace(/ü/g, 'v'); }).join(''); }

  H.pinyin = { parse: parse, mark: mark, sylls: sylls, sandhi: sandhi, html: html, normInput: normInput, toNumString: toNumString, plain: plain };
})(window.HSK = window.HSK || {});
