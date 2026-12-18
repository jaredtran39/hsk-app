// Thống kê: tiến độ theo cấp, tỷ lệ nhớ, dự báo ôn 7 ngày, thời gian học, hoạt động theo kỹ năng, thanh hay nhầm
(function (H) {
  'use strict';
  var u = H.u, DAY = 86400000;
  // Số mục từ công bố theo đề cương 2025 (cấp 7 là nhóm 7–9)
  var PUBLISHED = { 1: 300, 2: 200, 3: 500, 4: 1000, 5: 1600, 6: 1800, 7: 5600 };
  var TONE = ['', 'Thanh 1', 'Thanh 2', 'Thanh 3', 'Thanh 4', 'Thanh nhẹ'];
  var lvName = function (L) { return L === 7 ? 'HSK 7–9' : L ? 'HSK ' + L : 'Ngoài các cấp đã nạp'; };
  var pct = function (a, b) { return b ? Math.round(a * 100 / b) : 0; };
  function startOfDay(t) { var d = new Date(t == null ? Date.now() : t); d.setHours(0, 0, 0, 0); return d.getTime(); }

  // Thời gian học ước tính: cộng khoảng cách giữa hai lượt liên tiếp nếu dưới 5 phút, lượt lẻ tính 30 giây
  function studyMs(rows) {
    var ts = rows.map(function (r) { return r.t; }).sort(function (a, b) { return a - b; }), ms = 0;
    for (var i = 0; i < ts.length; i++) {
      var gap = i ? ts[i] - ts[i - 1] : Infinity;
      ms += gap <= 300000 ? gap : 30000;
    }
    return ms;
  }
  function fmtMin(ms) { var m = Math.round(ms / 60000); return m < 60 ? m + ' phút' : Math.floor(m / 60) + ' giờ ' + (m % 60) + ' phút'; }

  function bar(v, max, cls) {
    return '<span class="sbar"><i class="' + (cls || '') + '" style="width:' + Math.max(0, Math.min(100, max ? v * 100 / max : 0)) + '%"></i></span>';
  }

  function levelTable(cards) {
    var std = H.settings.get('standard'), by = {};
    var words = {}; cards.forEach(function (c) { (words[c.word] = words[c.word] || []).push(c); });
    Object.keys(words).forEach(function (k) {
      var w = H.db.word(k), L = (w && w.level[std]) || 0, g = by[L] = by[L] || { learned: 0, mature: 0 };
      g.learned++;
      if (words[k].every(function (c) { return c.state === 'review' && c.interval >= 21; })) g.mature++;
    });
    var target = H.settings.get('level');
    var levels = Object.keys(PUBLISHED).map(Number).filter(function (L) { return L <= Math.max(target, 1) || by[L]; });
    if (by[0]) levels.push(0);
    return '<div class="card"><h2>Tiến độ theo cấp</h2><table class="stable"><thead><tr><th>Cấp</th><th>Đã học</th><th>Đã thuộc</th><th style="width:40%"></th></tr></thead><tbody>' +
      levels.map(function (L) {
        var g = by[L] || { learned: 0, mature: 0 }, tot = PUBLISHED[L];
        return '<tr><td>' + lvName(L) + '</td><td>' + g.learned + (tot ? ' / ' + tot : '') + '</td><td>' + g.mature + '</td><td>' +
          (tot ? '<span class="sbar two"><i style="width:' + pct(g.learned, tot) + '%"></i><b style="width:' + pct(g.mature, tot) + '%"></b></span>' : '') + '</td></tr>';
      }).join('') + '</tbody></table><p class="small muted">Thanh nhạt: đã học. Thanh đậm: đã thuộc (mọi thẻ của từ có khoảng ôn từ 21 ngày).</p></div>';
  }

  function retention(grades) {
    var since = Date.now() - 30 * DAY, rec = grades.filter(function (g) { return g.t >= since; });
    var byType = {};
    rec.forEach(function (g) { var x = byType[g.type || 'khác'] = byType[g.type || 'khác'] || { n: 0, ok: 0 }; x.n++; if (g.g >= 3) x.ok++; });
    var keys = Object.keys(byType).sort(function (a, b) { return byType[b].n - byType[a].n; });
    var ok = rec.filter(function (g) { return g.g >= 3; }).length;
    return '<div class="card"><h2>Tỷ lệ nhớ 30 ngày</h2>' +
      (rec.length ? '<p><b style="font-size:1.6rem">' + pct(ok, rec.length) + '%</b> <span class="muted small">trên ' + rec.length + ' lượt ôn (Được và Dễ tính là nhớ)</span></p>' +
        '<table class="stable"><tbody>' + keys.map(function (k) {
          var x = byType[k];
          return '<tr><td>' + u.esc(H.deck.TYPE_NAME[k] || k) + '</td><td>' + pct(x.ok, x.n) + '%</td><td class="small muted">' + x.n + ' lượt</td><td style="width:40%">' + bar(x.ok, x.n, pct(x.ok, x.n) < 70 ? 'warn' : '') + '</td></tr>';
        }).join('') + '</tbody></table>'
        : '<p class="empty">Chưa có lượt ôn nào trong 30 ngày qua.</p>') + '</div>';
  }

  function forecast(cards) {
    var start = startOfDay(), fc = [];
    for (var i = 0; i < 7; i++) {
      var a = start + i * DAY, b = a + DAY;
      fc.push(cards.filter(function (c) { return c.state !== 'new' && (i === 0 ? c.due < b : c.due >= a && c.due < b); }).length);
    }
    var max = Math.max.apply(null, fc.concat([1])), days = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
    return '<div class="card"><h2>Thẻ đến hạn 7 ngày tới</h2><div class="sbars" role="img" aria-label="Số thẻ đến hạn mỗi ngày: ' + fc.join(', ') + '">' + fc.map(function (n, i) {
      var d = new Date(start + i * DAY);
      return '<div><div class="small">' + n + '</div><i style="height:' + Math.round(n * 80 / max) + 'px"></i><div class="small muted">' + (i === 0 ? 'Nay' : days[d.getDay()]) + '</div></div>';
    }).join('') + '</div><p class="small muted">Cột "Nay" gồm cả thẻ quá hạn. Tổng 7 ngày: ' + fc.reduce(function (a, b) { return a + b; }, 0) + ' thẻ.</p></div>';
  }

  function activity(rows) {
    // Lưới 5 tuần gần nhất, đậm theo phút học ước tính mỗi ngày
    var byDay = {}; rows.forEach(function (r) { var k = startOfDay(r.t); (byDay[k] = byDay[k] || []).push(r); });
    var today = startOfDay(), first = today - 34 * DAY, cells = [], maxMs = 1, tot7 = 0, tot30 = 0;
    for (var t = first; t <= today; t += DAY) { var ms = byDay[t] ? studyMs(byDay[t]) : 0; cells.push([t, ms]); maxMs = Math.max(maxMs, ms); if (t > today - 7 * DAY) tot7 += ms; if (t > today - 30 * DAY) tot30 += ms; }
    var all = Object.keys(byDay).reduce(function (a, k) { return a + studyMs(byDay[k]); }, 0);
    return '<div class="card"><h2>Thời gian học</h2><div class="grid grid-2">' +
      '<div class="stat"><b>' + fmtMin(tot7) + '</b><span>7 ngày qua</span></div><div class="stat"><b>' + fmtMin(tot30) + '</b><span>30 ngày qua</span></div></div>' +
      '<div class="heat" role="img" aria-label="Lịch học 5 tuần gần nhất">' + cells.map(function (c) {
        var lv = c[1] ? 1 + Math.min(3, Math.floor(c[1] * 4 / (maxMs + 1))) : 0, d = new Date(c[0]);
        return '<i class="h' + lv + '" title="' + d.getDate() + '/' + (d.getMonth() + 1) + ': ' + fmtMin(c[1]) + '"></i>';
      }).join('') + '</div><p class="small muted">Ước tính từ các lượt bạn bấm trong app, tổng cộng ' + fmtMin(all) + '. Khoảng nghỉ trên 5 phút không tính.</p></div>';
  }

  function skills(rows) {
    var since = Date.now() - 30 * DAY, r = rows.filter(function (x) { return x.t >= since; });
    var cnt = function (ev, f) { return r.filter(function (x) { return x.ev === ev && (!f || f(x)); }).length; };
    var lis = cnt('listen'), lisOk = cnt('listen', function (x) { return x.ok; });
    var spk = cnt('speak'), spkOk = cnt('speak', function (x) { return x.ok; });
    var rd = r.filter(function (x) { return x.ev === 'read'; }), rdQ = rd.filter(function (x) { return x.n; });
    var rdOk = rdQ.reduce(function (a, x) { return a + (x.ok || 0); }, 0), rdN = rdQ.reduce(function (a, x) { return a + x.n; }, 0);
    var wr = r.filter(function (x) { return x.ev === 'write'; }), wrClean = wr.filter(function (x) { return !x.misses; }).length;
    var row = function (name, n, unit, okRate, note) {
      return '<tr><td>' + name + '</td><td>' + n + ' ' + unit + '</td><td>' + (okRate == null ? '<span class="muted">–</span>' : okRate + '%') + '</td><td class="small muted">' + note + '</td></tr>';
    };
    return '<div class="card"><h2>Theo kỹ năng, 30 ngày</h2><table class="stable"><thead><tr><th>Kỹ năng</th><th>Số lượt</th><th>Đúng</th><th></th></tr></thead><tbody>' +
      row('Ôn thẻ', cnt('grade'), 'lượt', null, 'xem tỷ lệ nhớ ở trên') +
      row('Nghe', lis, 'câu', lis ? pct(lisOk, lis) : null, 'thanh điệu, chọn từ, gõ pinyin, chính tả, hội thoại') +
      row('Đọc', rd.length, 'lần', rdN ? pct(rdOk, rdN) : null, 'tỷ lệ đúng trong bài tập sau bài đọc') +
      row('Nói', spk, 'câu', spk ? pct(spkOk, spk) : null, 'theo tự đánh giá "Tốt"') +
      row('Viết', wr.length, 'chữ', wr.length ? pct(wrClean, wr.length) : null, 'không sai nét nào') +
      '</tbody></table></div>';
  }

  function tones(rows) {
    var ev = rows.filter(function (x) { return x.ev === 'tone' && x.right && x.pick && x.right.length === x.pick.length; });
    var pairs = {}, per = {}, combo = {};
    ev.forEach(function (x) {
      x.right.forEach(function (t, i) {
        var p = per[t] = per[t] || { n: 0, bad: 0 }; p.n++;
        if (x.pick[i] !== t) { p.bad++; var k = t + '>' + x.pick[i]; pairs[k] = (pairs[k] || 0) + 1; }
      });
      if (x.right.length === 2) { var c = x.right.join('-'), q = combo[c] = combo[c] || { n: 0, bad: 0 }; q.n++; if (x.right.join() !== x.pick.join()) q.bad++; }
    });
    if (!ev.length) return '<div class="card"><h2>Thanh hay nhầm</h2><p class="empty">Chưa có dữ liệu. Làm bài Nghe thanh điệu hoặc thẻ Thanh điệu trong phần Ôn để app ghi lại.</p></div>';
    var top = Object.keys(pairs).sort(function (a, b) { return pairs[b] - pairs[a]; }).slice(0, 6);
    var hard = Object.keys(combo).filter(function (k) { return combo[k].n >= 3; }).sort(function (a, b) { return combo[b].bad / combo[b].n - combo[a].bad / combo[a].n; }).slice(0, 5);
    var tn = function (t) { return TONE[t] || 'Thanh ' + t; };
    return '<div class="card"><h2>Thanh hay nhầm</h2><p class="small muted">Từ ' + ev.length + ' câu trả lời về thanh điệu.</p>' +
      '<table class="stable"><tbody>' + [1, 2, 3, 4, 5].filter(function (t) { return per[t]; }).map(function (t) {
        var p = per[t], ok = pct(p.n - p.bad, p.n);
        return '<tr><td class="t' + t + '">' + tn(t) + '</td><td>' + ok + '% đúng</td><td class="small muted">' + p.n + ' âm tiết</td><td style="width:40%">' + bar(p.n - p.bad, p.n, ok < 70 ? 'warn' : '') + '</td></tr>';
      }).join('') + '</tbody></table>' +
      (top.length ? '<p style="margin:.6rem 0 .2rem"><b>Cặp hay nhầm nhất</b></p><ul class="small">' + top.map(function (k) {
        var a = k.split('>'); return '<li><span class="t' + a[0] + '">' + tn(a[0]) + '</span> bị nghe thành <span class="t' + a[1] + '">' + tn(a[1]) + '</span>: ' + pairs[k] + ' lần</li>';
      }).join('') + '</ul>' : '<p class="small">Chưa nhầm lần nào.</p>') +
      (hard.length ? '<p style="margin:.6rem 0 .2rem"><b>Tổ hợp hai thanh khó nhất</b></p><ul class="small">' + hard.map(function (k) {
        return '<li>' + k.split('-').map(function (t) { return '<span class="t' + t + '">' + (t === '5' ? 'nhẹ' : t) + '</span>'; }).join(' + ') + ': sai ' + combo[k].bad + '/' + combo[k].n + '</li>';
      }).join('') + '</ul><a class="btn small" href="#/listen?k=tone2">Luyện nghe hai thanh</a>' : '') + '</div>';
  }

  H.views.stats = {
    render: function (el) {
      H.app.setTitle('Thống kê');
      return Promise.all([H.deck.stats(), H.deck.streak()]).then(function (r) {
        var s = r[0], k = r[1], rows = k.rows, grades = rows.filter(function (x) { return x.ev === 'grade'; });
        el.innerHTML = '<div class="card"><h2>Tổng quan</h2><div class="grid grid-2">' +
          '<div class="stat"><b>' + s.learned + '</b><span>từ đã học</span></div><div class="stat"><b>' + s.mature + '</b><span>từ đã thuộc</span></div>' +
          '<div class="stat"><b>' + s.due + '</b><span>thẻ đang đến hạn</span></div><div class="stat"><b>' + k.streak + '</b><span>ngày học liên tiếp</span></div>' +
          '<div class="stat"><b>' + Object.keys(k.days).length + '</b><span>ngày đã học</span></div><div class="stat"><b>' + s.reviewsToday + '</b><span>lượt ôn hôm nay</span></div></div></div>' +
          levelTable(s.cards) + retention(grades) + forecast(s.cards) + activity(rows) + skills(rows) + tones(rows) +
          '<p class="small muted">Mọi số liệu tính trên trình duyệt này, không gửi đi đâu.</p>';
      });
    }
  };
})(window.HSK = window.HSK || {});
