// Trang chủ: cấp đang học, thẻ đến hạn, từ mới hôm nay, chuỗi ngày, tiến độ kỹ năng
(function (H) {
  'use strict';
  var u = H.u;
  // Bốn nút bắt đầu phiên học: 5, 10, 20 phút và Tuỳ chọn (1–120 phút). Bấm là học luôn; nút dùng lần trước được tô đậm.
  var PRESETS = [5, 10, 20];
  function timePicker(m) {
    var custom = PRESETS.indexOf(m) < 0;
    return '<div class="timepick" style="margin-top:.9rem"><p class="small" style="margin:0 0 .35rem">Học ngay</p>' +
      '<div class="grid grid-4 tp-btns">' +
      PRESETS.map(function (n) {
        return '<a class="btn' + (n === m ? ' primary' : '') + '" data-min="' + n + '" href="#/review?mode=mix&min=' + n + '" aria-label="Học ' + n + ' phút"><b>' + n + '</b><span class="small">phút</span></a>';
      }).join('') +
      '<button class="btn' + (custom ? ' primary' : '') + '" data-min="custom" aria-expanded="false" aria-controls="tpbox"><b>Tuỳ chọn</b><span class="small">' + (custom ? m + ' phút' : '1–120 phút') + '</span></button></div>' +
      '<div class="row tp-custom" id="tpbox" style="margin-top:.5rem;display:none;align-items:flex-end"><label class="field" style="margin:0;flex:1"><span class="small">Số phút (1–120)</span>' +
      '<input type="number" id="tpmin" min="1" max="120" step="1" inputmode="numeric" value="' + m + '"></label>' +
      '<a class="btn primary" id="tpgo" href="#/review?mode=mix&min=' + m + '">Học ' + m + ' phút</a></div></div>';
  }
  function bindPicker(el) {
    var go = u.$('#tpgo', el), box = u.$('.tp-custom', el), inp = u.$('#tpmin', el), cb = u.$('[data-min="custom"]', el);
    if (!go) return;
    function clamp(v) { return Math.max(1, Math.min(120, Math.round(Number(v) || 0))); }
    function save(m) { H.settings.set('sessionMinutes', m); }
    u.$$('a[data-min]', el).forEach(function (a) { a.addEventListener('click', function () { save(Number(a.dataset.min)); }); });
    cb.onclick = function () {
      var open = box.style.display === 'none';
      box.style.display = open ? '' : 'none';
      cb.setAttribute('aria-expanded', String(open));
      if (open) inp.focus();
    };
    function sync() { var m = clamp(inp.value); go.textContent = 'Học ' + m + ' phút'; go.setAttribute('href', '#/review?mode=mix&min=' + m); return m; }
    inp.oninput = sync;
    inp.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); go.click(); } };
    go.addEventListener('click', function () { save(sync()); });
  }
  H.views.home = {
    render: function (el) {
      var st = H.settings.get(), L = st.level;
      el.innerHTML = '<p class="muted">Đang tính…</p>';
      return Promise.all([H.deck.stats(), H.deck.streak()]).then(function (r) {
        var s = r[0], k = r[1], total = H.db.words(L).length;
        var learnedL = 0; var seen = {}; s.cards.forEach(function (c) { var w = H.db.word(c.word); if (w && w.level[st.standard] === L && !seen[c.word]) { seen[c.word] = 1; learnedL++; } });
        var newLeft = Math.max(0, st.newPerDay - s.newToday);
        var writeDays = 0, listenDays = 0;
        var readDays = 0, speakDays = 0;
        k.rows.forEach(function (x) { if (x.ev === 'write') writeDays++; if (x.ev === 'listen') listenDays++; if (x.ev === 'read') readDays++; if (x.ev === 'speak') speakDays++; });
        var chars = H.db.chars(L).length;
        var pct = function (a, b) { return b ? Math.round(a * 100 / b) : 0; };
        el.innerHTML =
          '<div class="card home-hero"><div class="art-hero">' + (H.art ? H.art.svg('scene') : '') + '</div><div class="home-main"><div class="row"><h1 style="margin:0">HSK ' + L + '</h1><span class="tag">Đề cương ' + (st.standard === '2025' ? '2025' : 'GF 0025-2021') + '</span><span class="spacer"></span>' +
          '<a class="btn small" href="#/settings">Đổi cấp</a></div>' +
          '<div class="grid grid-4" style="margin-top:.75rem">' +
          '<div class="stat"><b>' + s.due + '</b><span>đến hạn</span></div>' +
          '<div class="stat"><b>' + newLeft + '</b><span>từ mới còn</span></div>' +
          '<div class="stat"><b>' + k.streak + '</b><span>ngày liên tiếp</span></div>' +
          '<div class="stat"><b>' + s.reviewsToday + '</b><span>lượt hôm nay</span></div></div>' +
          timePicker(st.sessionMinutes) +
          '<p class="small muted" style="margin:.4rem 0 0">Ôn thẻ đến hạn, học từ mới, rồi một bài nghe hoặc viết ngắn. Hết giờ thì phiên dừng ở thẻ đang học.</p></div></div>' +
          '<div class="home-cols">' +
          '<div class="card"><h2>Tiến độ HSK ' + L + '</h2>' +
          skill('Từ vựng đã học', learnedL, total) +
          skill('Từ đã thuộc (khoảng ôn ≥ 21 ngày)', countMature(s, L, st.standard), total) +
          '<p class="small" style="margin-top:.6rem">Nghe: ' + listenDays + ' lượt · Viết: ' + writeDays + ' lượt · Đọc: ' + readDays + ' lượt · Nói: ' + speakDays + ' lượt</p>' +
          '<p class="small muted">Cấp này có ' + total + ' từ và ' + chars + ' chữ nhận diện theo đề cương.</p></div>' +
          '<div class="card"><h2>Lối tắt</h2><div class="grid grid-2">' +
          '<a class="btn" href="#/review?mode=due">Chỉ ôn thẻ đến hạn</a><a class="btn" href="#/review?mode=new">Chỉ học từ mới</a>' +
          '<a class="btn" href="#/read">Bài đọc HSK ' + L + '</a><a class="btn" href="#/speak">Luyện nói</a>' +
          '<a class="btn" href="#/mistakes">Sổ tay lỗi</a><a class="btn" href="#/hanzi/radicals">214 bộ thủ</a></div></div></div>';
        bindPicker(el);
        function skill(name, a, b) {
          return '<div style="margin-top:.5rem"><div class="row small"><span>' + name + '</span><span class="spacer"></span><b>' + a + '/' + b + '</b></div><div class="bar"><i style="width:' + pct(a, b) + '%"></i></div></div>';
        }
      });
    }
  };
  function countMature(s, L, std) {
    var by = {};
    s.cards.forEach(function (c) { (by[c.word] = by[c.word] || []).push(c); });
    return Object.keys(by).filter(function (k) {
      var w = H.db.word(k); return w && w.level[std] === L && by[k].every(function (c) { return c.state === 'review' && c.interval >= 21; });
    }).length;
  }
})(window.HSK = window.HSK || {});
