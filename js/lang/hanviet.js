// Âm Hán Việt và nhãn khớp nghĩa của từ
(function (H) {
  'use strict';
  var LABELS = {
    same: ['Khớp nghĩa', 'Nghĩa Hán Việt trùng nghĩa từ, nhớ theo âm Hán Việt được'],
    partial: ['Gần nghĩa', 'Âm Hán Việt gợi một phần nghĩa'],
    trap: ['Bẫy nghĩa', 'Âm Hán Việt dễ dẫn tới hiểu sai nghĩa tiếng Trung']
  };
  function label(m) {
    if (!m || !LABELS[m]) return '';
    return '<span class="tag ' + m + '" title="' + LABELS[m][1] + '">' + LABELS[m][0] + '</span>';
  }
  // Ghép âm Hán Việt của từ từ âm từng chữ (dùng khi từ chưa có âm soạn sẵn)
  function compose(hanzi) {
    return Array.from(hanzi).map(function (c) { var ch = H.db.char(c); return ch && ch.hanViet[0] ? ch.hanViet[0] : '?'; }).join(' ');
  }
  H.hanviet = { label: label, compose: compose, LABELS: LABELS };
})(window.HSK = window.HSK || {});
