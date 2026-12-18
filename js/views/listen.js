// Nghe: nhận diện thanh (âm tiết đơn, từ hai âm tiết), nghe chọn từ, nghe gõ pinyin; chính tả câu và hội thoại ngắn (giai đoạn 2)
(function (H) {
  'use strict';
  var u = H.u;
  var KINDS = { tone1: 'Thanh của âm tiết đơn', tone2: 'Tổ hợp thanh từ hai âm tiết', pick: 'Nghe, chọn từ đúng', type: 'Nghe, gõ pinyin' };
  var MORE = { dict: 'Chính tả câu', dlg: 'Hội thoại ngắn' };

  function pools() {
    var L = H.settings.get('level');
    var ws = H.db.words(L);
    // Âm tiết đơn: chỉ chữ có đúng một cách đọc và thanh 1–4, để giọng đọc máy đọc đúng thanh
    var singles = H.db.chars(L).filter(function (c) { return c.pinyin.length === 1 && H.pinyin.parse(c.pinyin[0]).tone <= 4; });
    var doubles = ws.filter(function (w) { return Array.from(w.hanzi).length === 2 && H.pinyin.sylls(w.pinyinNum).length === 2; });
    return { ws: ws, singles: singles, doubles: doubles };
  }

  function makeItem(kind, P) {
    if (kind === 'tone1') {
      var c = u.sample(P.singles, 1)[0], s = H.pinyin.parse(c.pinyin[0]);
      return { kind: kind, say: c.char, answer: String(s.tone), options: [1, 2, 3, 4].map(function (t) { return { v: String(t), label: 'Thanh ' + t + ': ' + H.pinyin.mark(s.base, t) }; }), reveal: c.char + ' ' + c.pinyin[0] + ' · ' + (c.hanViet[0] || '') };
    }
    if (kind === 'tone2') {
      var w = u.sample(P.doubles, 1)[0], sy = H.pinyin.sylls(w.pinyinNum), right = sy.map(function (x) { return x.tone; }).join('-');
      var set = {}; set[right] = 1; var opts = [right];
      while (opts.length < 4) { var t = [1 + Math.floor(Math.random() * 4), 1 + Math.floor(Math.random() * 5)].join('-'); if (!set[t]) { set[t] = 1; opts.push(t); } }
      return { kind: kind, say: w.hanzi, answer: right, options: u.shuffle(opts).map(function (o) {
        var ts = o.split('-').map(Number); return { v: o, label: o.replace('5', 'nhẹ') + ': ' + sy.map(function (x, i) { return H.pinyin.mark(x.base, ts[i]); }).join(' ') };
      }), reveal: w.hanzi + ' ' + w.pinyin + ' · ' + H.ui.gloss(w, 4), word: w };
    }
    if (kind === 'pick') {
      var x = u.sample(P.ws, 4), a = x[0];
      return { kind: kind, say: a.hanzi, answer: a.key, options: u.shuffle(x).map(function (o) { return { v: o.key, label: o.hanzi + '  ' + H.ui.gloss(o), hz: true }; }), reveal: a.hanzi + ' ' + a.pinyin + ' · ' + H.ui.gloss(a, 4), word: a };
    }
    var y = u.sample(P.ws, 1)[0];
    return { kind: 'type', say: y.hanzi, answer: H.pinyin.toNumString(y), reveal: y.hanzi + ' ' + y.pinyin + ' (' + y.pinyinNum + ') · ' + H.ui.gloss(y, 4), word: y };
  }

  function run(el, kinds, n) {
    var P = pools(), i = 0, right = 0, item;
    H.app.setTitle(kinds.length === 1 ? KINDS[kinds[0]] : 'Bài nghe ngắn');
    if (!H.tts.supported || !H.tts.zhVoices().length) el.insertAdjacentHTML('afterbegin', '');
    function one() {
      if (i >= n) return end();
      item = makeItem(kinds[i % kinds.length], P);
      el.innerHTML = '<div class="progress-top"><i style="width:' + Math.round(i * 100 / n) + '%"></i></div>' +
        '<div class="card flash"><span class="tag">' + KINDS[item.kind] + '</span><button class="btn" id="play" style="font-size:2rem;min-width:96px;min-height:96px;border-radius:50%">' + H.ui.ICON_SPEAK + '</button>' +
        '<div class="row"><button class="btn small" id="slow">Nghe chậm</button></div>' +
        (item.kind === 'type' ? '<input type="text" id="inp" placeholder="ví dụ ni3 hao3 hoặc nǐ hǎo" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done"><button class="btn primary block" id="chk">Kiểm tra <span class="kbd">(Enter)</span></button>' :
          '<div class="options" style="width:100%">' + item.options.map(function (o, k) { return '<button class="btn' + (o.hz ? ' hz' : '') + '" data-v="' + u.esc(o.v) + '">' + (k + 1) + '. ' + u.esc(o.label) + '</button>'; }).join('') + '</div>') +
        '<div id="res"></div></div>';
      var play = function (rate) { H.tts.speak(item.say, rate ? { rate: rate } : null); };
      u.$('#play', el).onclick = function () { play(); }; u.$('#slow', el).onclick = function () { play(0.6); };
      play();
      if (item.kind === 'type') {
        var inp = u.$('#inp', el); if (!(window.matchMedia && matchMedia('(pointer: coarse)').matches)) inp.focus();
        var chk = function () { answer(H.pinyin.normInput(inp.value) === item.answer); };
        u.$('#chk', el).onclick = chk; inp.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); if (u.$('#nextb', el)) u.$('#nextb', el).click(); else chk(); } };
      } else u.$$('[data-v]', el).forEach(function (b) {
        b.onclick = function () {
          if (u.$('#nextb', el)) return;
          u.$$('[data-v]', el).forEach(function (x) { if (x.dataset.v === item.answer) x.classList.add('right'); });
          var ok = b.dataset.v === item.answer; if (!ok) b.classList.add('wrong');
          if (/^tone/.test(item.kind)) H.store.log({ ev: 'tone', right: item.answer.split('-').map(Number), pick: b.dataset.v.split('-').map(Number) });
          answer(ok);
        };
      });
    }
    function answer(ok) {
      if (u.$('#nextb', el)) return;
      if (ok) right++;
      H.store.log({ ev: 'listen', kind: item.kind, ok: ok });
      u.$('#res', el).innerHTML = '<p style="margin-top:.6rem"><b>' + (ok ? 'Đúng' : 'Chưa đúng') + '</b>: <span class="hz">' + u.esc(item.reveal) + '</span></p>' +
        (item.word ? '<a class="small" href="#/word/' + encodeURIComponent(item.word.key) + '" target="_blank" rel="noopener">Xem từ</a>' : '') +
        '<button class="btn primary block" id="nextb">Tiếp <span class="kbd">(Enter)</span></button>';
      u.$('#nextb', el).onclick = function () { i++; one(); }; u.$('#nextb', el).focus();
    }
    function end() {
      el.innerHTML = H.ui.done('Xong bài nghe', '<p>Đúng ' + right + '/' + n + '.</p>', '<a class="btn primary" href="#/listen">Bài khác</a><a class="btn" href="#/home">Trang chủ</a>');
    }
    var key = function (e) {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (/^[1-4]$/.test(e.key)) { var b = u.$$('[data-v]', el)[Number(e.key) - 1]; if (b) b.click(); }
      else if (e.key === 'Enter' && u.$('#nextb', el)) { e.preventDefault(); u.$('#nextb', el).click(); }
      else if (e.code === 'Space') { e.preventDefault(); var p = u.$('#play', el); if (p) p.click(); }
    };
    document.addEventListener('keydown', key);
    one();
    return function () { document.removeEventListener('keydown', key); };
  }

  function home(el) {
    H.app.setTitle('Nghe');
    var voices = H.tts.zhVoices();
    el.innerHTML = (!H.tts.supported ? '<div class="notice">Trình duyệt này không hỗ trợ đọc thành tiếng (speechSynthesis).</div>' :
      !voices.length ? '<div class="notice">Chưa thấy giọng tiếng Trung trên máy. Xem hướng dẫn cài giọng trong <a href="#/settings">Cài đặt</a>. Nếu vừa mở app, đợi vài giây rồi tải lại trang.</div>' : '') +
      '<div class="card"><h2>Bài nghe HSK ' + H.settings.get('level') + '</h2><div class="grid menu-grid">' +
      Object.keys(KINDS).map(function (k) { return '<a class="btn" href="#/listen?k=' + k + '">' + KINDS[k] + '</a>'; }).join('') +
      Object.keys(MORE).map(function (k) { return '<a class="btn" href="#/listen?k=' + k + '">' + MORE[k] + '</a>'; }).join('') +
      '</div><p class="small muted" style="margin-top:.6rem">Bài âm tiết đơn chỉ dùng chữ có một cách đọc, để giọng đọc máy đọc đúng thanh. Bài hai âm tiết cho chọn trong 20 tổ hợp thanh (4 × 4, cộng 4 tổ hợp có thanh nhẹ ở âm tiết sau). Chính tả câu lấy câu ví dụ và câu trong bài đọc không vượt cấp bạn chọn. Hội thoại do AI soạn, cần kiểm.</p></div>';
  }

  // ---------- Chính tả câu ----------
  function sentencePool(L) {
    var all = [], seen = {};
    for (var l = 1; l <= L; l++) H.db.words(l).forEach(function (w) {
      (w.examples || []).forEach(function (x) { var n = H.voice.hanOnly(x.zh).length; if (n >= 4 && n <= 12 && !seen[x.zh] && x.zh.indexOf('儿') < 0) { seen[x.zh] = 1; all.push({ zh: x.zh, w: x.w, vi: x.vi, ai: x.src === 'ai' }); } });
    });
    if (H.data.readings) H.data.readings.texts.filter(function (t) { return t.level <= L; }).forEach(function (t) {
      t.s.forEach(function (s) { var n = H.voice.hanOnly(s.zh).length; if (n >= 4 && n <= 12 && !seen[s.zh] && s.zh.indexOf('儿') < 0) { seen[s.zh] = 1; all.push({ zh: s.zh, w: s.w, vi: s.vi }); } });
    });
    return all;
  }
  function needReadings() { return H.data.readings ? Promise.resolve() : u.loadScript((H.data.meta && H.data.meta.readings) || 'data/readings.js').catch(function () {}); }
  function dictation(el, n) {
    H.app.setTitle('Chính tả câu');
    return needReadings().then(function () {
      var L = H.settings.get('level'), P = u.shuffle(sentencePool(L)).slice(0, n), i = 0, right = 0, tiles = false;
      if (!P.length) { el.innerHTML = H.ui.empty('Chưa có câu cho cấp này.', 'fish'); return; }
      function one() {
        if (i >= P.length) return end();
        var s = P[i], chars = H.voice.hanOnly(s.zh), sy = H.voice.tonesOf(s.w);
        el.innerHTML = '<div class="progress-top"><i style="width:' + Math.round(i * 100 / P.length) + '%"></i></div>' +
          '<div class="card"><span class="tag">Chính tả câu · ' + chars.length + ' chữ</span>' +
          '<div class="row" style="margin:.6rem 0"><button class="btn" id="play">' + H.ui.ICON_SPEAK + ' Nghe <span class="kbd">(Space)</span></button><button class="btn" id="slow">Nghe chậm</button></div>' +
          (tiles ? '<p class="small">Bấm các ô theo đúng thứ tự câu nghe được.</p><div class="answer-line tiles" id="line"></div><div class="tiles" id="bank">' +
            u.shuffle(s.w.filter(function (t) { return /[㐀-鿿]/.test(t[0]); }).map(function (t, k) { return [t[0], k]; })).map(function (x) { return '<button class="btn hz" data-k="' + x[1] + '">' + u.esc(x[0]) + '</button>'; }).join('') + '</div>'
            : '<label class="field"><span>Gõ chữ Hán, hoặc pinyin (dấu hay số đều được, ví dụ wo3 xue2)</span><input type="text" id="inp" lang="zh-CN" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done"></label>') +
          '<div class="row"><button class="btn primary" id="chk">Kiểm tra <span class="kbd">(Enter)</span></button><button class="btn small" id="mode">' + (tiles ? 'Gõ bàn phím' : 'Không gõ được chữ Hán? Xếp ô chữ') + '</button></div><div id="res"></div></div>';
        var play = function (rate) { H.tts.speak(s.zh, rate ? { rate: rate } : null); };
        u.$('#play', el).onclick = function () { play(); }; u.$('#slow', el).onclick = function () { play(0.6); };
        u.$('#mode', el).onclick = function () { tiles = !tiles; one(); };
        play();
        if (tiles) {
          el.onclick = function (e) { var b = e.target.closest('[data-k]'); if (!b || u.$('#nextb', el)) return; (b.parentNode.id === 'bank' ? u.$('#line', el) : u.$('#bank', el)).appendChild(b); };
        } else { el.onclick = null; var inp = u.$('#inp', el); if (!(window.matchMedia && matchMedia("(pointer: coarse)").matches)) inp.focus(); inp.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); if (u.$('#nextb', el)) u.$('#nextb', el).click(); else check(); } }; }
        u.$('#chk', el).onclick = check;
        function check() {
          if (u.$('#nextb', el)) return;
          var marks;
          if (tiles) {
            var got = u.$$('#line [data-k]', el).map(function (b) { return b.textContent; }).join('');
            marks = mark(chars, H.voice.hanOnly(got), function (a, b) { return a === b; });
          } else {
            var v = u.$('#inp', el).value;
            if (/[㐀-鿿]/.test(v)) marks = mark(chars, H.voice.hanOnly(v), function (a, b) { return a === b; });
            else {
              var typed = []; H.pinyin.normInput(v).replace(/([a-zü]+)([1-5])/g, function (m, b, t) { typed.push({ base: b, tone: Number(t) }); return m; });
              marks = mark(sy, typed, function (a, b) { return a.base === b.base && (a.tone === b.tone || a.from === b.tone || (a.tone === 5 && b.tone === 5)); });
              marks.forEach(function (m, k) { m.show = chars[k] + ' ' + H.pinyin.mark(sy[k].base, sy[k].tone); });
            }
          }
          var ok = marks.every(function (m) { return m.ok; }); if (ok) right++;
          H.store.log({ ev: 'listen', kind: 'dict', ok: ok });
          u.$('#res', el).innerHTML = '<p style="margin-top:.6rem"><b>' + (ok ? 'Đúng' : 'Chưa đúng') + '</b> (' + marks.filter(function (m) { return m.ok; }).length + '/' + marks.length + ')</p>' +
            '<div class="row" style="gap:.3rem">' + marks.map(function (m, k) { return '<span class="syl ' + (m.ok ? 'ok' : 'bad') + '"><span class="hz">' + u.esc(chars[k]) + '</span><br><small>' + u.esc(H.pinyin.mark(sy[k] ? sy[k].base : '', sy[k] ? sy[k].tone : 5)) + '</small></span>'; }).join('') + '</div>' +
            '<div class="hz ex-zh" style="margin-top:.5rem">' + H.ui.sentence(s.w) + '</div><p class="small">' + u.esc(s.vi || '') + (s.ai ? ' <span class="tag ai">AI – cần kiểm</span>' : '') + '</p>' +
            '<button class="btn primary block" id="nextb">Tiếp <span class="kbd">(Enter)</span></button>';
          u.$('#nextb', el).onclick = function () { i++; one(); }; u.$('#nextb', el).focus();
        }
      }
      // So theo vị trí: đơn giản và dễ hiểu với câu ngắn
      function mark(want, got, eq) { return want.map(function (w, k) { return { ok: got[k] !== undefined && eq(w, got[k]) }; }); }
      function end() {
        el.onclick = null;
        el.innerHTML = H.ui.done('Xong chính tả', '<p>Đúng trọn câu ' + right + '/' + P.length + '.</p>', '<a class="btn primary" href="#/listen?k=dict">Làm tiếp</a><a class="btn" href="#/listen">Bài nghe khác</a>');
      }
      var key = function (e) {
        if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
        if (e.code === 'Space') { e.preventDefault(); var p = u.$('#play', el); if (p) p.click(); }
        else if (e.key === 'Enter') { var nb = u.$('#nextb', el) || u.$('#chk', el); if (nb) { e.preventDefault(); nb.click(); } }
      };
      document.addEventListener('keydown', key);
      one();
      return function () { document.removeEventListener('keydown', key); el.onclick = null; };
    });
  }

  // ---------- Hội thoại ngắn ----------
  function loadDialogues() {
    if (H.data.dialogues) return Promise.resolve(H.data.dialogues);
    return u.loadScript((H.data.meta && H.data.meta.dialogues) || 'data/dialogues.js').then(function () { return H.data.dialogues || []; }).catch(function () { return []; });
  }
  // Hai giọng khác nhau nếu máy có; nếu chỉ có một giọng thì đổi cao độ
  function voicesAB() {
    var vs = H.tts.zhVoices().filter(function (v) { return /^zh[-_](CN|Hans)|^cmn/i.test(v.lang); });
    var a = H.tts.pick();
    var b = vs.filter(function (v) { return !a || v.voiceURI !== a.voiceURI; })[0];
    return { A: { voice: a && a.voiceURI }, B: b ? { voice: b.voiceURI } : { pitch: 1.35 } };
  }
  function dialogues(el, id) {
    return loadDialogues().then(function (D) {
      var L = H.settings.get('level'), list = D.filter(function (d) { return d.level <= L; });
      if (!id) {
        H.app.setTitle('Hội thoại ngắn');
        if (!list.length) { el.innerHTML = H.ui.empty('Chưa có hội thoại cho cấp này.', 'bird'); return; }
        el.innerHTML = '<div class="card"><h2>Hội thoại ngắn đến HSK ' + L + '</h2><p class="small muted">Nghe hội thoại rồi trả lời câu hỏi. Lời thoại ẩn cho đến khi bạn trả lời xong. Hội thoại do AI soạn, đã kiểm không vượt cấp, chưa có người kiểm nội dung.</p></div>' +
          '<ul class="list card" style="padding:.25rem .75rem">' + list.map(function (d) {
            return '<li><a class="item" href="#/listen?k=dlg&id=' + encodeURIComponent(d.id) + '"><span class="meta"><div>' + u.esc(d.title) + '</div><div class="small muted">' + d.lines.length + ' lượt nói · ' + d.q.length + ' câu hỏi</div></span><span class="tag">HSK ' + d.level + '</span></a></li>';
          }).join('') + '</ul>';
        return;
      }
      var d = D.filter(function (x) { return x.id === id; })[0];
      if (!d) { el.innerHTML = H.ui.empty('Không tìm thấy hội thoại này.', 'fish'); return; }
      H.app.setTitle(d.title);
      var stop = { v: false }, AB = voicesAB(), answered = 0, right = 0;
      function playAll(rate) {
        stop.v = true; if (window.speechSynthesis) speechSynthesis.cancel();
        var me = stop = { v: false }, k = 0;
        (function next() {
          u.$$('.dlg-line', el).forEach(function (x) { x.classList.toggle('playing', Number(x.dataset.i) === k); });
          if (me.v || k >= d.lines.length) { u.$$('.dlg-line', el).forEach(function (x) { x.classList.remove('playing'); }); return; }
          var ln = d.lines[k], o = Object.assign({}, AB[ln.who] || {}); if (rate) o.rate = rate;
          H.tts.speak(ln.zh, o).then(function (ok) { if (!ok) me.v = true; k++; setTimeout(next, 300); });
        })();
      }
      el.innerHTML = '<div class="card"><div class="row"><h2 style="margin:0">' + u.esc(d.title) + '</h2><span class="spacer"></span><span class="tag">HSK ' + d.level + '</span></div>' +
        '<div class="row" style="margin-top:.5rem"><button class="btn primary" id="play">' + H.ui.ICON_SPEAK + ' Nghe hội thoại</button><button class="btn" id="slow">Nghe chậm</button><button class="btn" id="show">Hiện lời thoại</button></div></div>' +
        '<div class="card" id="script" hidden>' + d.lines.map(function (ln, k) {
          return '<div class="dlg-line ' + ln.who + '" data-i="' + k + '"><b>' + ln.who + '</b><span class="bubble"><span class="hz">' + H.ui.sentence(ln.w, { tap: true, level: L }) + '</span> ' + H.ui.speakBtn(ln.zh) + '<br><span class="small">' + u.esc(ln.vi) + '</span></span></div>';
        }).join('') + '<p class="small muted">Hội thoại và bản dịch do AI soạn <span class="tag ai">AI – cần kiểm</span>. Pinyin sinh tự động.</p></div>' +
        '<div class="card"><h3 style="margin-top:0">Câu hỏi</h3>' + d.q.map(function (q, k) {
          return '<div class="q" data-q="' + k + '" style="margin-bottom:.8rem"><p style="margin:.2rem 0">' + (k + 1) + '. ' + u.esc(q.vi) + '</p><div class="options">' +
            q.options.map(function (o, j) { return '<button class="btn" data-o="' + j + '">' + u.esc(o) + '</button>'; }).join('') + '</div></div>';
        }).join('') + '<div id="res"></div></div>';
      u.$('#play', el).onclick = function () { playAll(); };
      u.$('#slow', el).onclick = function () { playAll(0.65); };
      u.$('#show', el).onclick = function () { u.$('#script', el).hidden = false; };
      u.$('#script', el).onclick = function (e) { var b = e.target.closest('[data-tok]'); if (b) H.ui.lookup(b.dataset.tok, b.dataset.py); };
      u.$$('.q', el).forEach(function (qe) {
        var q = d.q[Number(qe.dataset.q)];
        u.$$('[data-o]', qe).forEach(function (b) {
          b.onclick = function () {
            if (qe.dataset.done) return; qe.dataset.done = '1'; answered++;
            var ok = Number(b.dataset.o) === q.answer; if (ok) right++; else b.classList.add('wrong');
            u.$$('[data-o]', qe)[q.answer].classList.add('right');
            H.store.log({ ev: 'listen', kind: 'dlg', ok: ok });
            if (answered === d.q.length) {
              u.$('#script', el).hidden = false;
              var idx = list.indexOf(d), nx = list[idx + 1];
              u.$('#res', el).innerHTML = '<p><b>Đúng ' + right + '/' + d.q.length + '.</b> Lời thoại đã hiện ở trên.</p><div class="row">' +
                (nx ? '<a class="btn primary" href="#/listen?k=dlg&id=' + encodeURIComponent(nx.id) + '">Hội thoại tiếp</a>' : '') +
                '<a class="btn" href="#/listen?k=dlg">Danh sách</a><a class="btn" href="#/speak?m=answer">Luyện nói trả lời</a></div>';
            }
          };
        });
      });
      setTimeout(function () { if (!stop.v) playAll(); }, 300);
      return function () { stop.v = true; };
    });
  }

  H.views.listen = {
    render: function (el, r) {
      if (r.query.quick) return run(el, ['tone1', 'pick', 'tone2', 'type'], 8);
      if (r.query.k === 'dict') return dictation(el, 8);
      if (r.query.k === 'dlg') return dialogues(el, r.query.id);
      if (r.query.k && KINDS[r.query.k]) return run(el, [r.query.k], 10);
      return home(el);
    }
  };
})(window.HSK = window.HSK || {});
