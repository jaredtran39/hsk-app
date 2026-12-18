// Phiên ôn tập: 5 loại thẻ, chấm 4 mức, phím tắt (Space lật, 1–4 chấm). Kèm Sổ tay lỗi.
(function (H) {
  'use strict';
  var u = H.u, MIN = 60000;

  function wordBack(w, opts) {
    opts = opts || {};
    var art = H.art && H.art.forWord(w), ex = w.examples && w.examples[0];
    return (art ? H.art.svg(art, 72) : '') + '<div class="big-hz" style="font-size:calc(var(--hanzi-size) * .8)">' + u.esc(H.ui.hz(w)) + '</div>' +
      '<div class="py">' + H.pinyin.html(w, { force: true }) + ' ' + H.ui.speakBtn(w.hanzi) + '</div>' +
      '<div><b>' + u.esc(w.hanViet || '') + '</b> ' + H.hanviet.label(w.hvMatch) + '</div>' +
      '<div>' + H.ui.vi(w) + '</div><div class="small muted">' + u.esc((w.en || []).slice(0, 4).join('; ')) + '</div>' +
      (opts.chars === false ? '' : '<div class="small" style="margin-top:.4rem;text-align:left">' + Array.from(w.hanzi).map(function (c) {
        var ch = H.db.char(c); if (!ch) return '';
        return '<div><span class="hz">' + u.esc(c) + '</span> ' + u.esc(ch.hanViet[0] || '') + (ch.radical && ch.radical.nameVi ? ' · bộ ' + u.esc(ch.radical.nameVi) : '') +
          (ch.mnemonic ? '<br><span class="muted">' + H.ui.mnemonic(ch.mnemonic.text) + '</span>' : '') + '</div>';
      }).join('') + '</div>') +
      (ex && opts.example !== false ? '<div class="small" style="margin-top:.4rem;text-align:left;width:100%"><div class="hz" style="font-size:1.1rem;line-height:2">' + H.ui.sentence(ex.w) + ' ' + H.ui.speakBtn(ex.zh, 'Nghe câu') + '</div><div class="muted">' + u.esc(ex.vi || '') + '</div></div>' : '') +
      '<div style="margin-top:.3rem"><a class="small" href="#/word/' + encodeURIComponent(w.key) + '" target="_blank" rel="noopener">Xem chi tiết</a></div>';
  }

  // Các phương án pinyin sai thanh cho thẻ Thanh điệu
  function toneOptions(w) {
    var syl = H.pinyin.sylls(w.pinyinNum), right = syl.map(function (s) { return H.pinyin.mark(s.base, s.tone); }).join(' ');
    var set = {}; set[right] = 1; var opts = [right], guard = 0;
    while (opts.length < 4 && guard++ < 60) {
      var v = syl.map(function (s) { return { base: s.base, tone: s.tone }; });
      var i = Math.floor(Math.random() * v.length); var t = 1 + Math.floor(Math.random() * 4);
      if (v[i].tone === t) continue; v[i].tone = t;
      if (v.length > 1 && Math.random() < .4) { var j = Math.floor(Math.random() * v.length); v[j].tone = 1 + Math.floor(Math.random() * 4); }
      var s = v.map(function (x) { return H.pinyin.mark(x.base, x.tone); }).join(' ');
      if (!set[s]) { set[s] = 1; opts.push(s); }
    }
    return { right: right, options: u.shuffle(opts) };
  }

  function session(el, r) {
    var mode = r.query.mode || 'mix', st = H.settings.get();
    var qm = Math.round(Number(r.query.min));
    var minutes = qm >= 1 && qm <= 120 ? qm : st.sessionMinutes;
    var titles = { mix: 'Học ' + minutes + ' phút', due: 'Ôn thẻ đến hạn', 'new': 'Học từ mới', mistakes: 'Ôn sổ tay lỗi' };
    H.app.setTitle(titles[mode] || 'Ôn tập');
    var queue = [], done = 0, startAt = Date.now(), limitMs = mode === 'mix' ? minutes * MIN : Infinity;
    var cur = null, flipped = false, shownAt = 0, keyHandler = null, writer = null, gradedCount = { 1: 0, 2: 0, 3: 0, 4: 0 };

    el.innerHTML = '<p class="muted">Đang chuẩn bị…</p>';
    return H.deck.buildSession({ only: mode === 'mix' ? null : mode }).then(function (s) {
      s.due.forEach(function (c) { queue.push({ kind: 'card', card: c }); });
      s.newWords.forEach(function (w) { queue.push({ kind: 'intro', word: w }); });
      if (!queue.length) return finish(true);
      next();
      keyHandler = function (ev) {
        if (ev.target && /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName)) return;
        if (ev.code === 'Space' || ev.key === ' ') { ev.preventDefault(); var b = u.$('#flip', el) || u.$('#nextb', el); if (b) b.click(); }
        else if (ev.key === 'Enter') { var n = u.$('#nextb', el) || u.$('#flip', el); if (n) { ev.preventDefault(); n.click(); } }
        else if (/^[1-4]$/.test(ev.key) && flipped) { var g = u.$('[data-g="' + ev.key + '"]', el); if (g) g.click(); }
      };
      document.addEventListener('keydown', keyHandler);
      return function () { document.removeEventListener('keydown', keyHandler); };
    });

    function header() {
      var total = done + queue.length + (cur ? 1 : 0);
      var timeLeft = isFinite(limitMs) ? Math.max(0, Math.ceil((limitMs - (Date.now() - startAt)) / MIN)) + ' phút còn lại · ' : '';
      return '<div class="progress-top"><i style="width:' + (total ? Math.round(done * 100 / total) : 0) + '%"></i></div>' +
        '<div class="row small muted" style="margin-bottom:.5rem"><span>' + timeLeft + 'Còn ' + (queue.length + (cur ? 1 : 0)) + ' thẻ</span><span class="spacer"></span><span class="kbd">Space: lật · 1–4: chấm</span></div>';
    }

    function next() {
      if (writer) { writer = null; }
      flipped = false;
      if (Date.now() - startAt > limitMs) return finish(false);
      // ưu tiên thẻ học lại đã tới giờ
      cur = queue.shift();
      if (!cur) return finish(false);
      if (cur.kind === 'intro') return intro(cur.word);
      var w = H.db.word(cur.card.word);
      if (!w) { cur = null; return next(); }
      shownAt = Date.now();
      showCard(cur.card, w);
    }

    function intro(w) {
      el.innerHTML = header() + '<div class="card flash study split"><div class="study-main"><span class="tag">Từ mới</span>' + wordBack(w) + '</div><div class="study-side" id="wguide" style="width:100%"></div>' +
        '<div class="study-actions"><button class="btn primary block" id="nextb">Bắt đầu học từ này</button></div></div>';
      if (H.settings.get('writeGuide') !== false && H.write && H.write.guide) H.write.guide(u.$('#wguide', el), w);
      H.tts.speak(w.hanzi);
      u.$('#nextb', el).onclick = function () {
        H.deck.introduce(w).then(function (cards) {
          // xếp thẻ của từ mới: nhận diện trước, các loại khác chèn rải phía sau
          cards.forEach(function (c, i) { var item = { kind: 'card', card: c }; if (i === 0) queue.unshift(item); else queue.splice(Math.min(queue.length, 2 + i * 3), 0, item); });
          cur = null; next();
        });
      };
    }

    function showCard(card, w) {
      var t = card.type, front = '', after = '';
      if (t === 'recognition') front = '<div class="big-hz">' + u.esc(H.ui.hz(w)) + '</div>';
      else if (t === 'recall') front = '<div style="font-size:1.25rem">' + H.ui.vi(w) + '</div><div class="small muted">' + u.esc((w.en || []).slice(0, 3).join('; ')) + '</div><p class="small muted">Nhớ lại chữ Hán, nói thầm hoặc viết ra giấy rồi lật.</p>';
      else if (t === 'listening') { front = '<button class="btn" id="play" style="font-size:2rem;min-width:96px;min-height:96px;border-radius:50%">' + H.ui.ICON_SPEAK + '</button><p class="small muted">Nghe rồi nhớ lại chữ và nghĩa.</p>'; }
      else if (t === 'tone') {
        var to = toneOptions(w); card._tone = to;
        front = '<div class="big-hz">' + u.esc(H.ui.hz(w)) + '</div><div>' + H.ui.vi(w) + '</div><p class="small muted">Chọn pinyin có dấu thanh đúng.</p><div class="options" style="width:100%">' +
          to.options.map(function (o, i) { return '<button class="btn" data-opt="' + u.esc(o) + '">' + (i + 1) + '. ' + u.esc(o) + '</button>'; }).join('') + '</div>';
      }
      else if (t === 'writing') {
        front = '<div>' + H.ui.vi(w) + '</div><div>' + H.pinyin.html(w, { force: true }) + ' ' + H.ui.speakBtn(w.hanzi) + '</div><p class="small muted">Viết từng chữ vào ô. Sai 3 lần trên một nét sẽ hiện gợi ý.</p>' +
          '<div class="writer-box" id="wbox"></div><p class="small" id="wmsg"></p>';
      }
      el.innerHTML = header() + '<div class="card flash study" id="fcard"><div class="study-main"><span class="tag">' + H.deck.TYPE_NAME[t] + '</span>' + front + '</div>' +
        '<div class="answer hidden" id="ans">' + wordBack(w) + '</div>' +
        '<div class="study-actions">' + (t === 'tone' || t === 'writing' ? '' : '<button class="btn primary block" id="flip">Lật thẻ <span class="kbd">(Space)</span></button>') +
        '<div id="grades"></div></div></div>';
      if (t === 'listening') { var play = function () { H.tts.speak(w.hanzi); }; u.$('#play', el).onclick = play; play(); }
      if (t === 'recognition') { /* không đọc trước để tự nhớ âm */ }
      var flip = u.$('#flip', el); if (flip) flip.onclick = function () { reveal(card, w); };
      if (t === 'tone') {
        u.$$('[data-opt]', el).forEach(function (b) {
          b.onclick = function () {
            if (flipped) return;
            var ok = b.getAttribute('data-opt') === card._tone.right;
            u.$$('[data-opt]', el).forEach(function (x) { if (x.getAttribute('data-opt') === card._tone.right) x.classList.add('right'); });
            if (!ok) b.classList.add('wrong');
            var tn = function (x) { return x.split(' ').map(function (q) { return H.pinyin.parse(q).tone; }); };
            H.store.log({ ev: 'tone', right: tn(card._tone.right), pick: tn(b.getAttribute('data-opt')) });
            H.tts.speak(w.hanzi);
            reveal(card, w, ok ? 3 : 1, ok ? 'Đúng' : 'Chưa đúng');
          };
        });
        cur.keyOpt = function (k) { var b = u.$$('[data-opt]', el)[k - 1]; if (b) b.click(); };
      }
      if (t === 'writing') startWriting(card, w);
    }

    function startWriting(card, w) {
      var chars = Array.from(w.hanzi), i = 0, misses = 0, box = u.$('#wbox', el);
      function one() {
        box.innerHTML = H.write.gridSvg() + '<div class="hw" id="hw"></div>';
        u.$('#wmsg', el).textContent = chars.length > 1 ? 'Chữ ' + (i + 1) + '/' + chars.length : '';
        writer = H.write.create(u.$('#hw', el), chars[i], {
          onMistake: function () { misses++; },
          onComplete: function (d) { i++; if (i < chars.length) setTimeout(one, 600); else setTimeout(function () { reveal(card, w, misses === 0 ? 3 : misses <= 2 * chars.length ? 2 : 1, 'Số lần sai: ' + misses); H.store.log({ ev: 'write', word: w.key, misses: misses }); }, 500); }
        }, true);
      }
      one();
    }

    function reveal(card, w, suggested, note) {
      if (flipped) return; flipped = true;
      u.$('#ans', el).classList.remove('hidden'); var fc = u.$('#fcard', el); if (fc) fc.classList.add('split');
      var f = u.$('#flip', el); if (f) f.remove();
      if (card.type !== 'listening' && card.type !== 'tone') H.tts.speak(w.hanzi);
      var pv = H.srs.preview(card);
      u.$('#grades', el).innerHTML = (note ? '<p style="margin:.5rem 0 0"><b>' + u.esc(note) + '</b></p>' : '') + '<div class="grades">' + [1, 2, 3, 4].map(function (g) {
        return '<button class="btn g' + g + '" data-g="' + g + '"' + (suggested === g ? ' style="outline:3px solid var(--accent)"' : '') + '>' + g + '. ' + H.srs.GRADES[g] + '<small>' + pv[g] + '</small></button>';
      }).join('') + '</div>';
      u.$$('[data-g]', el).forEach(function (b) { b.onclick = function () { doGrade(card, Number(b.dataset.g)); }; });
    }

    function doGrade(card, g) {
      gradedCount[g]++;
      var c0 = Object.assign({}, card); delete c0._tone;
      H.deck.grade(c0, g, Date.now() - shownAt).then(function (c) {
        done++;
        // thẻ còn trong bước học (đến hạn trong 20 phút) quay lại trong phiên
        if (c.due - Date.now() < 20 * MIN) queue.splice(Math.min(queue.length, c.due - Date.now() <= MIN ? 3 : 8), 0, { kind: 'card', card: c });
        cur = null; next();
      });
    }

    function finish(empty) {
      cur = null;
      var total = gradedCount[1] + gradedCount[2] + gradedCount[3] + gradedCount[4];
      var mins = Math.round((Date.now() - startAt) / MIN);
      el.innerHTML = H.ui.done(empty ? 'Không có thẻ nào cần học lúc này' : 'Xong phiên học',
        (empty ? '<p>Bạn đã ôn hết thẻ đến hạn và đủ số từ mới hôm nay. Có thể tăng số từ mới mỗi ngày trong Cài đặt, hoặc đọc một bài ngắn.</p>' :
          '<p>' + total + ' lượt chấm trong khoảng ' + mins + ' phút. Quên ' + gradedCount[1] + ', Khó ' + gradedCount[2] + ', Được ' + gradedCount[3] + ', Dễ ' + gradedCount[4] + '.</p>') +
        (mode === 'mix' ? '<p>Phần cuối của phiên: chọn một bài ngắn.</p><div class="grid grid-2" style="margin-bottom:.6rem"><a class="btn primary" href="#/listen?quick=1">Bài nghe ngắn</a><a class="btn" href="#/write?quick=1">Tập viết ngắn</a><a class="btn" href="#/read">Đọc một bài</a><a class="btn" href="#/speak?quick=1">Nói ngắn</a></div>' : ''),
        '<a class="btn" href="#/home">Về trang chủ</a>' + (empty ? '<a class="btn" href="#/read">Đọc bài</a>' : ''));
    }
  }

  function mistakesView(el) {
    H.app.setTitle('Sổ tay lỗi');
    var th = H.settings.get('mistakeThreshold');
    return H.deck.mistakes().then(function (cards) {
      var by = {}; cards.forEach(function (c) { (by[c.word] = by[c.word] || []).push(c); });
      var keys = Object.keys(by);
      el.innerHTML = '<div class="card"><h1>Sổ tay lỗi</h1><p class="small">Thẻ quên từ ' + th + ' lần trở lên (đổi ngưỡng trong Cài đặt). Thử viết lại câu gợi nhớ theo cách của bạn cho các chữ khó.</p>' +
        (keys.length ? '<a class="btn primary" href="#/review?mode=mistakes">Ôn các thẻ này</a>' : '') + '</div>' +
        (keys.length ? '<ul class="list card" style="padding:.25rem .75rem">' + keys.map(function (k) {
          var w = H.db.word(k); if (!w) return '';
          var lap = by[k].map(function (c) { return H.deck.TYPE_NAME[c.type] + ' ' + c.lapses; }).join(', ');
          return H.ui.wordRow(w, '<span class="tag trap">' + u.esc(lap) + '</span>') +
            '<li class="small" style="padding:.2rem 0 .6rem">Viết lại câu gợi nhớ: ' + Array.from(w.hanzi).map(function (c) { return '<a class="hz" href="#/hanzi/' + encodeURIComponent(c) + '?edit=1">' + u.esc(c) + '</a>'; }).join(' ') + '</li>';
        }).join('') + '</ul>' : H.ui.empty('Chưa có thẻ nào trong sổ tay lỗi. Tốt lắm!', 'cat'));
    });
  }

  H.views.review = {
    render: function (el, r) {
      if (r.name === 'mistakes') return mistakesView(el);
      return session(el, r);
    }
  };
})(window.HSK = window.HSK || {});
