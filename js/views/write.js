// Tập viết với Hanzi Writer, dữ liệu nét nạp từ file cục bộ (charDataLoader)
(function (H) {
  'use strict';
  var u = H.u;

  // ---------- Tiện ích dùng chung (cả thẻ Viết trong phiên ôn) ----------
  H.write = {
    gridSvg: function () {
      var mi = H.settings.get('writeGrid') === 'mi';
      return '<svg class="grid-bg" viewBox="0 0 100 100" aria-hidden="true" stroke="var(--border)" stroke-width=".6" stroke-dasharray="2 2" fill="none">' +
        '<line x1="0" y1="50" x2="100" y2="50"/><line x1="50" y1="0" x2="50" y2="100"/>' + (mi ? '<line x1="0" y1="0" x2="100" y2="100"/><line x1="100" y1="0" x2="0" y2="100"/>' : '') + '</svg>';
    },
    // Lấy dữ liệu nét; nếu chữ thuộc cấp chưa nạp thì nạp file của cấp đó
    data: function (ch) {
      if (H.strokes && H.strokes[ch]) return Promise.resolve(H.strokes[ch]);
      var lv = H.data.charLevels && H.data.charLevels[ch], L = lv && lv[0];
      if (!L) return Promise.resolve(null);
      return H.db.loadLevel(H.settings.get('standard'), L).then(function () { return (H.strokes || {})[ch] || null; });
    },
    create: function (target, ch, cb, quiz, opts) {
      cb = cb || {}; opts = opts || {};
      if (!window.HanziWriter) { target.innerHTML = '<p class="empty" style="padding:1rem">Thiếu thư viện Hanzi Writer.</p>'; return null; }
      var size = target.clientWidth || 280;
      var css = getComputedStyle(document.documentElement);
      var writer = HanziWriter.create(target, ch, {
        width: size, height: size, padding: 12,
        showOutline: opts.outline !== false, showCharacter: false,
        strokeColor: css.getPropertyValue('--text').trim() || '#333',
        radicalColor: css.getPropertyValue('--accent').trim() || '#b23a2b',
        outlineColor: css.getPropertyValue('--border').trim() || '#ddd',
        drawingColor: css.getPropertyValue('--t4').trim() || '#1565c0',
        highlightColor: css.getPropertyValue('--warn').trim() || '#a8660a',
        showHintAfterMisses: 3, highlightOnComplete: true, strokeAnimationSpeed: 1.2, delayBetweenStrokes: 250,
        charDataLoader: function (c, onLoad, onError) {
          H.write.data(c).then(function (d) { if (d) onLoad(d); else { target.innerHTML = '<p class="empty" style="padding:1rem">Chưa có dữ liệu nét cho chữ ' + u.esc(c) + '.</p>'; onError && onError(); } });
        }
      });
      if (quiz) writer.quiz({ onMistake: cb.onMistake, onCorrectStroke: cb.onCorrectStroke, onComplete: cb.onComplete });
      return writer;
    }
  };

  // ---------- Hướng dẫn viết khi học từ mới ----------
  // Dãy hình từng bước (nét đang viết có màu), ô hoạt hình thứ tự nét, nút xem lại / tô thử / tự viết.
  // Dữ liệu nét: hanzi-writer-data (Arphic PL), hệ tọa độ 1024, trục y lật.
  var RULES = ['Ngang trước, sổ sau', 'Phẩy trước, mác sau', 'Trên trước, dưới sau', 'Trái trước, phải sau', 'Ngoài trước, trong sau', 'Vào nhà trước, đóng cửa sau', 'Giữa trước, hai bên sau'];
  function stepsSvg(d) {
    var n = d.strokes.length;
    return '<div class="stroke-steps" aria-label="Thứ tự ' + n + ' nét">' + d.strokes.map(function (_, i) {
      return '<figure><svg viewBox="0 0 1024 1024" aria-hidden="true"><g transform="translate(0,900) scale(1,-1)">' + d.strokes.map(function (p, j) {
        return '<path d="' + p + '" class="' + (j < i ? 'done' : j === i ? 'cur' : 'todo') + '"/>';
      }).join('') + '</g></svg><figcaption>' + (i + 1) + '</figcaption></figure>';
    }).join('') + '</div>';
  }
  H.write.guide = function (box, w) {
    var chars = Array.from(w.hanzi).filter(function (c) { return /[㐀-鿿豈-﫿]/.test(c); }), at = 0;
    if (!box) return;
    if (!chars.length) { box.innerHTML = ''; return; }
    box.innerHTML = '<div class="write-guide"><h3>Hướng dẫn viết</h3>' +
      (chars.length > 1 ? '<div class="chips" id="wgc">' + chars.map(function (c, i) { return '<button class="chip' + (i ? '' : ' on') + '" data-i="' + i + '"><span class="hz">' + u.esc(c) + '</span></button>'; }).join('') + '</div>' : '') +
      '<div id="wgb"></div></div>';
    function show() {
      var ch = chars[at], body = u.$('#wgb', box), c = H.db.char(ch);
      body.innerHTML = '<p class="muted small">Đang tải nét…</p>';
      H.write.data(ch).then(function (d) {
        if (chars[at] !== ch) return;
        if (!d) { body.innerHTML = '<p class="empty">Chưa có dữ liệu nét cho chữ ' + u.esc(ch) + '.</p>'; return; }
        body.innerHTML = '<div class="wg-top"><div class="writer-box small" id="wgw"></div><div class="wg-info">' +
          '<div><span class="hz" style="font-size:1.6rem">' + u.esc(ch) + '</span> <b>' + d.strokes.length + ' nét</b></div>' +
          (c && c.radical && c.radical.char ? '<div class="small">Bộ <span class="hz">' + u.esc(c.radical.char) + '</span>' + (c.radical.nameVi ? ' (' + u.esc(c.radical.nameVi) + ')' : '') + ', nét của bộ tô màu riêng</div>' : '') +
          '<div class="chips" style="margin-top:.4rem"><button class="chip on" data-wm="animate">Xem lại</button><button class="chip" data-wm="trace">Tô thử</button><button class="chip" data-wm="quiz">Tự viết</button></div>' +
          '<p class="small" id="wgmsg" style="min-height:1.3em"></p></div></div>' +
          '<p class="small muted" style="margin:.5rem 0 .2rem">Từng bước (nét đang viết có màu):</p>' + stepsSvg(d) +
          '<details class="small" style="margin-top:.4rem"><summary>Quy tắc thứ tự nét</summary><ol>' + RULES.map(function (r) { return '<li>' + r + '</li>'; }).join('') + '</ol><p class="muted">Đây là quy tắc chung. Chữ nào có ngoại lệ thì làm theo hình động phía trên.</p></details>';
        function run(mode) {
          u.$$('[data-wm]', body).forEach(function (b) { b.classList.toggle('on', b.dataset.wm === mode); });
          var wb = u.$('#wgw', body), misses = 0, msg = u.$('#wgmsg', body);
          wb.innerHTML = H.write.gridSvg() + '<div class="hw"></div>'; msg.textContent = '';
          var t = u.$('.hw', wb), writer;
          if (mode === 'animate') { writer = H.write.create(t, ch, {}, false, { outline: true }); if (writer) writer.animateCharacter(); return; }
          H.write.create(t, ch, {
            onMistake: function () { misses++; msg.textContent = 'Sai ' + misses + ' lần'; },
            onComplete: function () { msg.textContent = misses ? 'Xong, sai ' + misses + ' lần.' : 'Xong, đúng hết các nét.'; H.store.log({ ev: 'write', char: ch, misses: misses, mode: 'guide-' + mode }); }
          }, true, { outline: mode === 'trace' });
        }
        u.$$('[data-wm]', body).forEach(function (b) { b.onclick = function (ev) { ev.stopPropagation(); run(b.dataset.wm); }; });
        run('animate');
      });
    }
    u.$$('#wgc [data-i]', box).forEach(function (b) {
      b.onclick = function () { at = +b.dataset.i; u.$$('#wgc [data-i]', box).forEach(function (x) { x.classList.toggle('on', x === b); }); show(); };
    });
    show();
  };

  function writeList() {
    var L = H.settings.get('level');
    var cs = H.db.chars(L).filter(function (c) { return H.strokes && H.strokes[c.char]; });
    // Ưu tiên chữ thuộc danh sách 1200 chữ viết tay
    return cs.sort(function (a, b) { return (a.writeLevel['2025'] ? 0 : 1) - (b.writeLevel['2025'] ? 0 : 1); });
  }

  function practice(el, ch, r) {
    var list = r.query.set ? Array.from(r.query.set) : null;
    H.app.setTitle('Viết ' + ch);
    var c = H.db.char(ch), mode = r.query.mode || 'trace', writer = null, misses = 0;
    el.innerHTML = '<div class="card" style="text-align:center">' +
      '<div class="row" style="justify-content:center"><span class="big-hz" style="font-size:2rem">' + u.esc(ch) + '</span><span>' + (c ? u.esc(c.pinyin.join(', ')) + ' · <b>' + u.esc(c.hanViet[0] || '') + '</b>' : '') + '</span>' + H.ui.speakBtn(ch) + '</div>' +
      '<div class="chips" style="justify-content:center;margin:.5rem 0">' + [['animate', 'Xem thứ tự nét'], ['trace', 'Tô theo nét mờ'], ['quiz', 'Tự viết']].map(function (m) {
        return '<button class="chip' + (mode === m[0] ? ' on' : '') + '" data-m="' + m[0] + '">' + m[1] + '</button>';
      }).join('') + '</div><div class="writer-box" id="wbox"></div><p id="msg" class="small" style="min-height:1.5em"></p>' +
      '<div class="row" style="justify-content:center"><button class="btn small" id="again">Làm lại</button><button class="btn small" id="grid">Ô ' + (H.settings.get('writeGrid') === 'mi' ? '米' : '田') + '</button>' +
      (list ? '<button class="btn small primary" id="nx">Chữ tiếp</button>' : '<a class="btn small" href="#/hanzi/' + encodeURIComponent(ch) + '">Phân tích chữ</a>') + '</div>' +
      '<p class="small muted" style="margin-top:.5rem">Nét của bộ thủ tô màu riêng. Ở chế độ tự viết, sai 3 lần trên một nét sẽ hiện gợi ý.</p></div>';
    function run() {
      var box = u.$('#wbox', el); box.innerHTML = H.write.gridSvg() + '<div class="hw" id="hw"></div>';
      misses = 0; u.$('#msg', el).textContent = '';
      var target = u.$('#hw', el);
      if (mode === 'animate') { writer = H.write.create(target, ch, {}, false, { outline: true }); if (writer) writer.loopCharacterAnimation(); }
      else writer = H.write.create(target, ch, {
        onMistake: function () { misses++; u.$('#msg', el).textContent = 'Sai ' + misses + ' lần'; },
        onComplete: function () { u.$('#msg', el).textContent = misses ? 'Xong, sai ' + misses + ' lần.' : 'Xong, không sai nét nào.'; H.store.log({ ev: 'write', char: ch, misses: misses, mode: mode }); }
      }, true, { outline: mode === 'trace' });
    }
    u.$$('[data-m]', el).forEach(function (b) { b.onclick = function () { mode = b.dataset.m; u.$$('[data-m]', el).forEach(function (x) { x.classList.toggle('on', x === b); }); run(); }; });
    u.$('#again', el).onclick = run;
    u.$('#grid', el).onclick = function () { H.settings.set('writeGrid', H.settings.get('writeGrid') === 'mi' ? 'tian' : 'mi'); practice(el, ch, r); };
    var nx = u.$('#nx', el);
    if (nx) nx.onclick = function () { var i = list.indexOf(ch); H.app.go('#/write/' + encodeURIComponent(list[(i + 1) % list.length]) + '?set=' + encodeURIComponent(list.join('')) + '&mode=' + mode); };
    run();
  }

  // Bài: nghĩa -> viết, nghe -> viết; tốc độ: số chữ viết đúng trong 1 phút
  function drill(el, kind, n) {
    var pool = u.sample(writeList(), n || 5), i = 0, score = 0, startAt = Date.now(), timer = null;
    var speed = kind === 'speed';
    if (speed) pool = u.shuffle(writeList());
    H.app.setTitle(kind === 'listen' ? 'Nghe rồi viết' : speed ? 'Viết nhanh 1 phút' : 'Nhìn nghĩa, viết chữ');
    function one() {
      if (!speed && i >= pool.length) return end();
      var c = pool[i % pool.length], miss = 0;
      el.innerHTML = '<div class="card" style="text-align:center"><div class="small muted">' + (speed ? '<b id="clock">60</b> giây · đúng ' + score : 'Chữ ' + (i + 1) + '/' + pool.length) + '</div>' +
        (kind === 'listen' ? '<button class="btn" id="play" style="font-size:1.6rem;margin:.5rem">' + H.ui.ICON_SPEAK + '</button>' : '<p style="font-size:1.1rem;margin:.5rem 0"><b>' + u.esc(c.hanViet[0] || '') + '</b> · ' + u.esc((c.defEn || '').split(';')[0]) + '</p><p class="small muted">' + u.esc(c.pinyin[0] || '') + '</p>') +
        '<div class="writer-box" id="wbox"></div><p id="msg" class="small"></p><button class="btn small" id="skip">Bỏ qua</button></div>';
      var box = u.$('#wbox', el); box.innerHTML = H.write.gridSvg() + '<div class="hw" id="hw"></div>';
      if (kind === 'listen') { var p = function () { H.tts.speak(c.char); }; u.$('#play', el).onclick = p; p(); }
      H.write.create(u.$('#hw', el), c.char, {
        onMistake: function () { miss++; },
        onComplete: function () { if (miss <= 2) score++; u.$('#msg', el).textContent = c.char + ' · sai ' + miss + ' lần'; H.store.log({ ev: 'write', char: c.char, misses: miss, mode: kind }); i++; setTimeout(one, 700); }
      }, true, { outline: false });
      u.$('#skip', el).onclick = function () { i++; one(); };
      if (speed && !timer) timer = setInterval(function () { var left = 60 - Math.floor((Date.now() - startAt) / 1000); var k = u.$('#clock', el); if (k) k.textContent = Math.max(0, left); if (left <= 0) { clearInterval(timer); end(); } }, 250);
    }
    function end() {
      if (timer) clearInterval(timer);
      el.innerHTML = H.ui.done('Xong', '<p>' + (speed ? 'Bạn viết đúng ' + score + ' chữ trong 1 phút (sai tối đa 2 nét mỗi chữ).' : 'Viết đúng ' + score + '/' + pool.length + ' chữ (sai tối đa 2 nét).') + '</p>', '<a class="btn primary" href="#/write">Về trang viết</a><a class="btn" href="#/home">Trang chủ</a>');
    }
    one();
    return function () { if (timer) clearInterval(timer); };
  }

  function home(el) {
    H.app.setTitle('Tập viết');
    var cs = writeList(), L = H.settings.get('level');
    var w1200 = cs.filter(function (c) { return c.writeLevel['2025']; });
    el.innerHTML = '<div class="card"><h2>Bài tập</h2><div class="grid grid-2">' +
      '<a class="btn" href="#/write?drill=meaning">Nhìn nghĩa, viết chữ</a><a class="btn" href="#/write?drill=listen">Nghe rồi viết</a>' +
      '<a class="btn" href="#/write?drill=speed">Viết nhanh 1 phút</a><a class="btn" href="#/write/' + encodeURIComponent((w1200[0] || cs[0] || {}).char || '一') + '?set=' + encodeURIComponent(w1200.map(function (c) { return c.char; }).join('')) + '">Viết lần lượt</a></div></div>' +
      '<div class="card"><h2>HSK ' + L + ': chữ viết tay (' + w1200.length + ')</h2><p class="small muted">Theo danh sách 1200 chữ viết tay của đề cương 2025.</p>' + tileList(w1200) +
      '<h2 style="margin-top:1rem">Chữ nhận diện khác (' + (cs.length - w1200.length) + ')</h2>' + tileList(cs.filter(function (c) { return !c.writeLevel['2025']; })) + '</div>';
  }
  function tileList(cs) {
    return '<div class="char-tiles">' + cs.map(function (c) { return '<a href="#/write/' + encodeURIComponent(c.char) + '"><span class="hz">' + u.esc(c.char) + '</span><small>' + u.esc(c.hanViet[0] || '') + '</small></a>'; }).join('') + '</div>';
  }

  H.views.write = {
    render: function (el, r) {
      if (r.args[0]) return practice(el, r.args[0], r);
      if (r.query.drill) return drill(el, r.query.drill);
      if (r.query.quick) return drill(el, 'meaning', 5);
      return home(el);
    }
  };
})(window.HSK = window.HSK || {});
