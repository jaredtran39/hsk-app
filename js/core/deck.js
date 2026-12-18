// Bộ thẻ: tạo thẻ cho từ mới, lấy thẻ đến hạn, chấm điểm, sổ tay lỗi, chuỗi ngày học
(function (H) {
  'use strict';
  var cache = null;
  var TYPES = ['recognition', 'recall', 'listening', 'tone', 'writing'];
  var TYPE_NAME = { recognition: 'Nhận diện', recall: 'Nhớ lại', listening: 'Nghe', tone: 'Thanh điệu', writing: 'Viết' };

  function load() {
    if (cache) return Promise.resolve(cache);
    return H.store.all('cards').then(function (rows) { cache = {}; rows.forEach(function (c) { cache[c.id] = c; }); return cache; });
  }
  function reset() { cache = null; }
  // Cập nhật bộ nhớ đệm khi có thẻ tải về từ tài khoản (máy khác vừa học)
  function patch(puts, dels) {
    if (!cache) return;
    (puts || []).forEach(function (c) { cache[c.id] = c; });
    (dels || []).forEach(function (id) { delete cache[id]; });
  }
  function enabledTypes() {
    var t = H.settings.get('cardTypes');
    return TYPES.filter(function (k) { return t[k]; });
  }
  function startOfDay(d) { d = d ? new Date(d) : new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); }

  function todayLog() {
    var from = startOfDay();
    return H.store.all('log').then(function (rows) { return rows.filter(function (r) { return r.t >= from; }); });
  }
  // Có chữ nào trong từ có dữ liệu nét không
  function writable(w) { return Array.from(w.hanzi).every(function (c) { return H.strokes && H.strokes[c]; }); }

  function stats() {
    return Promise.all([load(), todayLog()]).then(function (r) {
      var cards = r[0], logs = r[1], now = Date.now();
      var endToday = startOfDay() + 86400000;
      var all = Object.keys(cards).map(function (k) { return cards[k]; });
      var due = all.filter(function (c) { return c.state !== 'new' && c.due <= now; });
      var dueToday = all.filter(function (c) { return c.state !== 'new' && c.due < endToday; });
      var newToday = {}; logs.forEach(function (l) { if (l.ev === 'new') newToday[l.word] = 1; });
      var reviewsToday = logs.filter(function (l) { return l.ev === 'grade'; }).length;
      var words = {}; all.forEach(function (c) { (words[c.word] = words[c.word] || []).push(c); });
      var learned = 0, mature = 0;
      Object.keys(words).forEach(function (k) {
        learned++;
        if (words[k].every(function (c) { return c.state === 'review' && c.interval >= 21; })) mature++;
      });
      return { due: due.length, dueToday: dueToday.length, newToday: Object.keys(newToday).length, reviewsToday: reviewsToday, learned: learned, mature: mature, cards: all };
    });
  }

  // Từ chưa học ở cấp hiện tại, theo thứ tự đề cương
  function unseenWords(limit) {
    return load().then(function (cards) {
      var seen = {}; Object.keys(cards).forEach(function (k) { seen[cards[k].word] = 1; });
      var L = H.settings.get('level');
      return H.db.words(L).filter(function (w) { return !seen[w.key]; }).slice(0, limit);
    });
  }

  // Tạo thẻ cho một từ mới theo các loại thẻ đang bật
  function introduce(w) {
    var types = enabledTypes().filter(function (t) { return t !== 'writing' || writable(w); });
    if (!types.length) types = ['recognition'];
    var made = types.map(function (t) { return H.srs.newCard(w.key + '|' + t, w.key, t); });
    made.forEach(function (c) { if (cache) cache[c.id] = c; });
    return H.store.putMany('cards', made).then(function () { return H.store.log({ ev: 'new', word: w.key }); }).then(function () { return made; });
  }

  function grade(card, g, ms) {
    var c = H.srs.grade(card, g);
    if (cache) cache[c.id] = c;
    return H.store.put('cards', c).then(function () {
      return H.store.log({ ev: 'grade', card: c.id, word: c.word, type: c.type, g: g, ms: ms || 0 });
    }).then(function () { return c; });
  }

  // Hàng đợi phiên: thẻ đến hạn (tới giới hạn ôn/ngày) + thẻ của từ mới (tới giới hạn từ mới/ngày)
  function buildSession(opts) {
    opts = opts || {};
    return stats().then(function (s) {
      var now = Date.now(), st = H.settings.get();
      var types = enabledTypes();
      var due = s.cards.filter(function (c) { return c.state !== 'new' && c.due <= now && types.indexOf(c.type) >= 0 && H.db.word(c.word); })
        .sort(function (a, b) { return a.due - b.due; });
      if (opts.only === 'mistakes') due = s.cards.filter(function (c) { return c.lapses >= st.mistakeThreshold && H.db.word(c.word); });
      var leftReviews = Math.max(0, st.reviewsPerDay - s.reviewsToday);
      if (opts.only !== 'mistakes') due = due.slice(0, leftReviews);
      var leftNew = opts.only ? 0 : Math.max(0, st.newPerDay - s.newToday);
      if (opts.only === 'new') leftNew = Math.max(0, st.newPerDay - s.newToday);
      if (opts.only === 'due') leftNew = 0;
      return unseenWords(leftNew).then(function (ws) { return { due: due, newWords: ws, stats: s }; });
    });
  }

  function mistakes() {
    var th = H.settings.get('mistakeThreshold');
    return load().then(function (cards) { return Object.keys(cards).map(function (k) { return cards[k]; }).filter(function (c) { return c.lapses >= th; }); });
  }

  // Chuỗi ngày học liên tiếp tính đến hôm nay (hoặc hôm qua nếu hôm nay chưa học)
  function streak() {
    return H.store.all('log').then(function (rows) {
      var days = {}; rows.forEach(function (r) { days[H.u.today(new Date(r.t))] = 1; });
      var d = new Date(), n = 0;
      if (!days[H.u.today(d)]) d.setDate(d.getDate() - 1);
      while (days[H.u.today(d)]) { n++; d.setDate(d.getDate() - 1); }
      return { streak: n, days: days, rows: rows };
    });
  }

  H.deck = { load: load, reset: reset, patch: patch, stats: stats, introduce: introduce, grade: grade, buildSession: buildSession, mistakes: mistakes, streak: streak, enabledTypes: enabledTypes, writable: writable, TYPES: TYPES, TYPE_NAME: TYPE_NAME };
})(window.HSK = window.HSK || {});
