// Đọc: bài đọc phân cấp (kho hsk30 graded readers, CC BY 4.0), pinyin trên đầu chữ, dịch, chạm để tra từ, bài tập; phân tích văn bản dán vào
(function (H) {
  'use strict';
  var u = H.u;
  var STOP = { '的': 1, '了': 1, '是': 1, '吗': 1, '呢': 1, '吧': 1, '很': 1, '我': 1, '你': 1, '他': 1, '她': 1, '它': 1, '在': 1, '也': 1, '都': 1, '和': 1, '不': 1, '有': 1, '这': 1, '那': 1, '一': 1 };

  function loadReadings() {
    if (H.data.readings) return Promise.resolve(H.data.readings);
    var src = (H.data.meta && H.data.meta.readings) || 'data/readings.js';
    return u.loadScript(src).then(function () { return H.data.readings || null; }).catch(function () { return null; });
  }
  // Nạp mọi cấp đã build để tra được từ trong bài ở cấp cao hơn cấp đang học
  function loadAll() {
    var std = H.settings.get('standard');
    return H.db.builtLevels(std).reduce(function (p, L) { return p.then(function () { return H.db.loadWords(std, L); }); }, Promise.resolve());
  }
  function doneMap() { return H.store.get('kv', 'readDone').then(function (r) { return (r && r.map) || {}; }); }
  function markDone(id, score) {
    return doneMap().then(function (m) { m[id] = { t: Date.now(), score: score == null ? (m[id] && m[id].score) : score }; return H.store.put('kv', { key: 'readDone', map: m }); });
  }
  function text(t) { return t.s.map(function (s) { return s.zh; }).join(''); }
  function tabs(active) {
    return '<div class="tabs">' + [['list', 'Bài đọc'], ['paste', 'Phân tích văn bản']].map(function (x) {
      return '<a class="chip' + (x[0] === active ? ' on' : '') + '" href="#/read' + (x[0] === 'paste' ? '?tab=paste' : '') + '" style="display:inline-flex;align-items:center;text-decoration:none">' + x[1] + '</a>';
    }).join('') + '</div>';
  }

  // ---------- Danh sách bài ----------
  function list(el, r) {
    H.app.setTitle('Đọc');
    return Promise.all([loadReadings(), doneMap()]).then(function (res) {
      var R = res[0], done = res[1], myL = H.settings.get('level');
      if (!R) { el.innerHTML = tabs('list') + H.ui.empty('Chưa có dữ liệu bài đọc. Chạy lại tools/build-data.mjs để tạo data/readings.js.', 'bird'); return; }
      var levels = []; R.texts.forEach(function (t) { if (levels.indexOf(t.level) < 0) levels.push(t.level); }); levels.sort();
      var f = r.query.l ? Number(r.query.l) : (levels.indexOf(myL) >= 0 ? myL : levels[0]);
      var ts = R.texts.filter(function (t) { return t.level === f; });
      el.innerHTML = tabs('list') +
        '<div class="card"><div class="row"><h2 style="margin:0">Bài đọc phân cấp</h2><span class="spacer"></span>' + H.art.svg('bird', 56) + '</div>' +
        '<div class="chips" style="margin:.5rem 0">' + levels.map(function (L) { return '<a class="chip' + (L === f ? ' on' : '') + '" href="#/read?l=' + L + '" style="display:inline-flex;align-items:center;text-decoration:none">HSK ' + L + '</a>'; }).join('') + '</div>' +
        '<p class="small muted" style="margin:0">' + R.texts.length + ' bài từ "HSK 3.0 Graded Reader Corpus" (Alvaro Serrano, giấy phép CC BY 4.0). Cấp bài theo đánh giá của tác giả kho. Bản dịch tiếng Việt do AI soạn, cần kiểm.' +
        (f > myL ? ' Bài cấp này cao hơn cấp bạn đang học (HSK ' + myL + '), từ trên cấp được gạch chân chấm.' : '') + '</p></div>' +
        '<ul class="list card" style="padding:.25rem .75rem;margin-top:.75rem">' + ts.map(function (t) {
          var d = done[t.id];
          return '<li><a class="item" href="#/read/' + encodeURIComponent(t.id) + '"><span class="hz" style="font-size:1.2rem;min-width:5.5em">' + u.esc(t.title.hz) + '</span>' +
            '<span class="meta"><div>' + u.esc(t.title.vi || t.title.en) + '</div><div class="small muted">' + t.s.length + ' câu · ' + t.chars + ' chữ</div></span>' +
            (d ? '<span class="tag ok">Đã đọc' + (d.score != null ? ' · ' + d.score + '%' : '') + '</span>' : '') + '</a></li>';
        }).join('') + '</ul>';
    });
  }

  // ---------- Đọc một bài ----------
  function reader(el, id) {
    return Promise.all([loadReadings(), loadAll()]).then(function (res) {
      var R = res[0], t = R && R.texts.filter(function (x) { return x.id === id; })[0];
      if (!t) { el.innerHTML = H.ui.empty('Không tìm thấy bài này.', 'fish'); return; }
      H.app.setTitle(t.title.hz);
      var playing = { stop: false };
      function draw() {
        var st = H.settings.get(), py = st.readPinyin !== false, tr = st.readTrans || 'vi', myL = st.level;
        el.innerHTML =
          '<div class="card"><div class="row"><div><div class="hz" style="font-size:1.5rem">' + u.esc(t.title.hz) + '</div><div class="small muted">' + u.esc(t.title.py) + '</div>' +
          '<div>' + u.esc(t.title.vi || '') + ' <span class="muted small">' + u.esc(t.title.en) + '</span></div></div><span class="spacer"></span><span class="tag">HSK ' + t.level + '</span></div>' +
          '<div class="chips" style="margin-top:.6rem">' +
          '<button class="chip' + (py ? ' on' : '') + '" id="tpy" aria-pressed="' + py + '">Pinyin</button>' +
          [['vi', 'Dịch Việt'], ['en', 'Dịch Anh'], ['off', 'Ẩn dịch']].map(function (x) { return '<button class="chip' + (tr === x[0] ? ' on' : '') + '" data-tr="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
          '<button class="chip" id="play">' + H.ui.ICON_SPEAK + ' Nghe cả bài</button></div>' +
          '<p class="small muted" style="margin:.5rem 0 0">Chạm vào một từ để xem nghĩa. Từ trên HSK ' + myL + ' có gạch chân chấm.</p></div>' +
          '<div class="card"><div class="reader' + (py ? '' : ' no-py') + (tr === 'off' ? ' para' : '') + '" lang="zh-CN">' + t.s.map(function (s, i) {
            var trans = tr === 'vi' ? (s.vi ? u.esc(s.vi) : '<span class="empty">chưa có bản dịch</span>') : tr === 'en' ? u.esc(s.en || '') : '';
            return '<span class="sent" data-i="' + i + '">' + H.ui.sentence(s.w, { tap: true, level: myL }) + '</span>' +
              (tr !== 'off' ? '<span class="tr">' + trans + ' <button class="icon-btn" style="min-height:32px;min-width:32px;font-size:.95rem" data-speak="' + u.esc(s.zh) + '" aria-label="Nghe câu ' + (i + 1) + '">' + H.ui.ICON_SPEAK + '</button></span>' : '');
          }).join('') + '</div>' +
          '<p class="small muted" style="margin-top:.75rem">Nguồn: "HSK 3.0 Graded Reader Corpus", Copyright (c) 2026 Alvaro Serrano, CC BY 4.0. Đã thay đổi: tách dấu câu, thêm bản dịch Việt.' +
          (tr === 'vi' ? ' <span class="tag ai">Bản dịch Việt: AI – cần kiểm</span>' : '') + '</p></div>' +
          '<div class="row" style="margin-top:.75rem"><a class="btn primary" href="#/read/' + encodeURIComponent(t.id) + '/quiz">Làm bài tập</a><button class="btn" id="done">Đánh dấu đã đọc</button><a class="btn" href="#/read?l=' + t.level + '">Bài khác</a></div>';
        u.$('#tpy', el).onclick = function () { H.settings.set('readPinyin', !py); draw(); };
        u.$$('[data-tr]', el).forEach(function (b) { b.onclick = function () { H.settings.set('readTrans', b.dataset.tr); draw(); }; });
        u.$('#play', el).onclick = playAll;
        u.$('#done', el).onclick = function () { markDone(t.id).then(function () { H.store.log({ ev: 'read', id: t.id }); u.toast('Đã đánh dấu'); }); };
        u.$('.reader', el).onclick = function (e) { var b = e.target.closest('[data-tok]'); if (b) H.ui.lookup(b.dataset.tok, b.dataset.py); };
      }
      function playAll() {
        var b = u.$('#play', el);
        if (b.dataset.on) { playing.stop = true; if (window.speechSynthesis) speechSynthesis.cancel(); return; }
        playing = { stop: false }; var me = playing; b.dataset.on = '1'; b.classList.add('on');
        var i = 0;
        (function step() {
          u.$$('.sent', el).forEach(function (s) { s.classList.toggle('playing', Number(s.dataset.i) === i); });
          if (me.stop || i >= t.s.length || !document.body.contains(b)) { delete b.dataset.on; b.classList.remove('on'); u.$$('.sent', el).forEach(function (s) { s.classList.remove('playing'); }); return; }
          H.tts.speak(t.s[i].zh).then(function (ok) { if (!ok) me.stop = true; i++; step(); });
        })();
      }
      draw();
      return function () { playing.stop = true; };
    });
  }

  // ---------- Bài tập theo bài đọc ----------
  // Tạo tự động từ chính bài: hiểu nghĩa câu, điền từ, sắp xếp câu. Không thêm nội dung ngoài bài.
  function makeQuiz(t, myL) {
    var std = H.settings.get('standard'), items = [];
    var withVi = t.s.filter(function (s) { return s.vi; });
    // 1. Hiểu nghĩa: chọn bản dịch đúng
    u.sample(withVi, Math.min(2, withVi.length)).forEach(function (s) {
      var others = u.sample(withVi.filter(function (x) { return x !== s && x.vi !== s.vi; }), 3);
      if (others.length < 3) return;
      items.push({ kind: 'mean', s: s, answer: s.vi, options: u.shuffle([s.vi].concat(others.map(function (x) { return x.vi; }))) });
    });
    // 2. Điền từ: bỏ trống một từ có trong đề cương, phương án nhiễu cùng từ loại
    var pool = H.db.words().filter(function (w) { return (w.level[std] || 99) <= Math.max(t.level, myL); });
    var cands = [];
    t.s.forEach(function (s) {
      s.w.forEach(function (tk, k) {
        if (!/[㐀-鿿]/.test(tk[0]) || STOP[tk[0]]) return;
        var w = H.db.wordsByHanzi(tk[0])[0];
        if (w && (w.level[std] || 99) <= t.level && w.pos.length) cands.push({ s: s, k: k, w: w });
      });
    });
    var used = {};
    u.shuffle(cands).forEach(function (c) {
      if (items.filter(function (x) { return x.kind === 'fill'; }).length >= 3 || used[c.s.zh] || used['w' + c.w.hanzi]) return;
      var same = pool.filter(function (x) { return x.hanzi !== c.w.hanzi && x.pos[0] === c.w.pos[0] && c.s.zh.indexOf(x.hanzi) < 0 && Array.from(x.hanzi).length === Array.from(c.w.hanzi).length; });
      if (same.length < 3) same = pool.filter(function (x) { return x.hanzi !== c.w.hanzi && x.pos[0] === c.w.pos[0] && c.s.zh.indexOf(x.hanzi) < 0; });
      var d = u.sample(same, 3); if (d.length < 3) return;
      used[c.s.zh] = used['w' + c.w.hanzi] = 1;
      items.push({ kind: 'fill', s: c.s, k: c.k, answer: c.w.hanzi, options: u.shuffle([c.w.hanzi].concat(d.map(function (x) { return x.hanzi; }))), word: c.w });
    });
    // 3. Sắp xếp: câu có 4–8 từ, dấu câu gộp vào từ đứng trước
    var ord = t.s.map(function (s) {
      var g = []; s.w.forEach(function (tk) { if (!/[㐀-鿿]/.test(tk[0]) && g.length) g[g.length - 1] = [g[g.length - 1][0] + tk[0], g[g.length - 1][1]]; else g.push(tk.slice()); });
      return { s: s, g: g };
    }).filter(function (x) { return x.g.length >= 4 && x.g.length <= 8 && !used[x.s.zh]; });
    u.sample(ord, Math.min(2, ord.length)).forEach(function (x) { items.push({ kind: 'order', s: x.s, g: x.g }); });
    return items;
  }
  var KIND = { mean: 'Câu này nghĩa là gì?', fill: 'Chọn từ điền vào chỗ trống', order: 'Sắp xếp thành câu đúng' };
  function quiz(el, id) {
    return Promise.all([loadReadings(), loadAll()]).then(function (res) {
      var R = res[0], t = R && R.texts.filter(function (x) { return x.id === id; })[0];
      if (!t) { el.innerHTML = H.ui.empty('Không tìm thấy bài này.', 'fish'); return; }
      H.app.setTitle('Bài tập: ' + t.title.hz);
      var items = makeQuiz(t, H.settings.get('level')), i = 0, right = 0;
      if (!items.length) { el.innerHTML = H.ui.empty('Bài này quá ngắn để tạo bài tập.', 'sheep'); return; }
      function one() {
        if (i >= items.length) return end();
        var it = items[i], h = '<div class="progress-top"><i style="width:' + Math.round(i * 100 / items.length) + '%"></i></div><div class="card"><span class="tag">' + KIND[it.kind] + '</span>';
        if (it.kind === 'mean') {
          h += '<div class="hz ex-zh" style="margin:.5rem 0">' + H.ui.sentence(it.s.w) + ' ' + H.ui.speakBtn(it.s.zh) + '</div><div class="options">' +
            it.options.map(function (o, k) { return '<button class="btn" data-v="' + u.esc(o) + '">' + (k + 1) + '. ' + u.esc(o) + '</button>'; }).join('') + '</div>';
        } else if (it.kind === 'fill') {
          var toks = it.s.w.map(function (tk, k) { return k === it.k ? ['＿＿', ''] : tk; });
          h += '<div class="hz ex-zh no-py" style="margin:.5rem 0">' + H.ui.sentence(toks) + '</div>' + (it.s.vi ? '<p class="small muted">' + u.esc(it.s.vi) + '</p>' : '') + '<div class="options">' +
            it.options.map(function (o, k) { return '<button class="btn hz" data-v="' + u.esc(o) + '">' + (k + 1) + '. ' + u.esc(o) + '</button>'; }).join('') + '</div>';
        } else {
          h += (it.s.vi ? '<p style="margin:.5rem 0">' + u.esc(it.s.vi) + '</p>' : '') + '<div class="answer-line tiles" id="line"></div><div class="tiles" id="bank">' +
            u.shuffle(it.g.map(function (g, k) { return [g, k]; })).map(function (x) { return '<button class="btn" data-k="' + x[1] + '">' + u.esc(x[0][0]) + '</button>'; }).join('') +
            '</div><button class="btn primary block" id="chk" style="margin-top:.5rem">Kiểm tra</button>';
        }
        h += '<div id="res"></div></div>';
        el.innerHTML = h;
        if (it.kind === 'order') {
          var line = u.$('#line', el), bank = u.$('#bank', el);
          el.onclick = function (e) {
            var b = e.target.closest('[data-k]'); if (!b || u.$('#nextb', el)) return;
            (b.parentNode === bank ? line : bank).appendChild(b);
          };
          u.$('#chk', el).onclick = function () {
            var got = u.$$('[data-k]', line).map(function (b) { return it.g[Number(b.dataset.k)][0]; }).join('');
            var want = it.g.map(function (g) { return g[0]; }).join('');
            if (u.$$('[data-k]', bank).length) return u.toast('Còn từ chưa xếp');
            answer(got === want, '<div class="hz ex-zh">' + H.ui.sentence(it.s.w) + ' ' + H.ui.speakBtn(it.s.zh) + '</div>');
          };
        } else {
          el.onclick = null;
          u.$$('[data-v]', el).forEach(function (b) {
            b.onclick = function () {
              if (u.$('#nextb', el)) return;
              u.$$('[data-v]', el).forEach(function (x) { if (x.dataset.v === it.answer) x.classList.add('right'); });
              var ok = b.dataset.v === it.answer; if (!ok) b.classList.add('wrong');
              answer(ok, it.kind === 'fill' ? '<div class="hz ex-zh">' + H.ui.sentence(it.s.w) + ' ' + H.ui.speakBtn(it.s.zh) + '</div>' : '');
            };
          });
        }
      }
      function answer(ok, extra) {
        if (ok) right++;
        u.$('#res', el).innerHTML = '<p style="margin-top:.6rem"><b>' + (ok ? 'Đúng' : 'Chưa đúng') + '</b></p>' + (extra || '') + '<button class="btn primary block" id="nextb">Tiếp</button>';
        u.$('#nextb', el).onclick = function () { i++; one(); }; u.$('#nextb', el).focus();
      }
      function end() {
        el.onclick = null;
        var score = Math.round(right * 100 / items.length);
        markDone(t.id, score); H.store.log({ ev: 'read', id: t.id, ok: right, n: items.length });
        el.innerHTML = H.ui.done('Xong bài tập', '<p>Đúng ' + right + '/' + items.length + ' (' + score + '%).</p>',
          '<a class="btn primary" href="#/read?l=' + t.level + '">Bài khác</a><a class="btn" href="#/read/' + encodeURIComponent(t.id) + '">Đọc lại</a>');
      }
      var key = function (e) {
        if (/^[1-4]$/.test(e.key)) { var b = u.$$('[data-v]', el)[Number(e.key) - 1]; if (b) b.click(); }
        else if (e.key === 'Enter' && u.$('#nextb', el)) { e.preventDefault(); u.$('#nextb', el).click(); }
      };
      document.addEventListener('keydown', key);
      one();
      return function () { document.removeEventListener('keydown', key); el.onclick = null; };
    });
  }

  // ---------- Phân tích văn bản dán vào ----------
  function paste(el) {
    H.app.setTitle('Phân tích văn bản');
    el.innerHTML = tabs('paste') + '<div class="card"><label class="field"><span>Dán đoạn tiếng Trung (giản thể)</span><textarea id="txt" lang="zh-CN" placeholder="例如：我每天早上七点起床，然后去学校。"></textarea></label>' +
      '<div class="row"><button class="btn primary" id="go">Phân tích</button><button class="btn" id="say">' + H.ui.ICON_SPEAK + ' Nghe</button></div></div><div id="out"></div>';
    var last = '';
    try { last = sessionStorage.getItem('hsk.paste') || ''; } catch (e) {}
    u.$('#txt', el).value = last;
    u.$('#say', el).onclick = function () { var v = u.$('#txt', el).value.trim(); if (v) H.tts.speak(v); };
    u.$('#go', el).onclick = function () {
      var v = u.$('#txt', el).value.trim(); if (!v) return u.toast('Chưa có văn bản');
      try { sessionStorage.setItem('hsk.paste', v); } catch (e) {}
      u.$('#out', el).innerHTML = '<p class="muted">Đang phân tích…</p>';
      loadAll().then(function () { return H.seg.tokensWithPinyin(v); }).then(function (toks) {
        var std = H.settings.get('standard'), built = H.db.builtLevels(std), count = {}, han = 0, uniq = {};
        toks.forEach(function (tk) { if (!/[㐀-鿿]/.test(tk[0])) return; han++; var L = H.ui.levelOf(tk[0]); tk.L = L; count[L] = (count[L] || 0) + 1; uniq[tk[0]] = L; });
        if (!han) { u.$('#out', el).innerHTML = H.ui.empty('Không thấy chữ Hán trong văn bản.', 'fish'); return; }
        var cum = 0, est = null;
        built.forEach(function (L) { cum += count[L] || 0; if (est == null && cum / han >= 0.9) est = L; });
        var inBuilt = built.reduce(function (a, L) { return a + (count[L] || 0); }, 0);
        var keys = Object.keys(count).map(Number).sort(function (a, b) { return a - b; });
        var above = Object.keys(uniq).filter(function (k) { return uniq[k] > H.settings.get('level'); });
        u.$('#out', el).innerHTML = '<div class="card"><h2>Cấp ước tính: ' + (est != null ? 'HSK ' + est : 'trên HSK ' + built[built.length - 1]) + '</h2>' +
          '<p class="small">' + han + ' lượt từ. ' + Math.round(inBuilt * 100 / han) + '% thuộc HSK ' + built[0] + '–' + built[built.length - 1] + '. Cấp ước tính là cấp thấp nhất mà ít nhất 90% lượt từ nằm trong đó (tách từ tự động theo đề cương, chỉ để tham khảo).</p>' +
          '<div class="lvbar">' + keys.map(function (L) { return '<i class="lv' + L + '" style="width:' + (count[L] * 100 / han) + '%" title="' + (L === 99 ? 'Ngoài đề cương đã nạp' : 'HSK ' + L) + '"></i>'; }).join('') + '</div>' +
          '<p class="small" style="margin-top:.4rem">' + keys.map(function (L) { return '<span class="tag"><i class="lv' + L + '" style="display:inline-block;width:.7em;height:.7em;border-radius:50%"></i> ' + (L === 99 ? 'ngoài đề cương đã nạp' : 'HSK ' + (L === 7 ? '7–9' : L)) + ': ' + count[L] + '</span>'; }).join(' ') + '</p>' +
          (above.length ? '<p class="small">Từ trên cấp bạn đang học: <span class="hz">' + u.esc(above.join('、')) + '</span></p>' : '') + '</div>' +
          '<div class="card"><div class="reader" lang="zh-CN">' + H.ui.sentence(toks, { tap: true, level: H.settings.get('level') }) + '</div>' +
          '<p class="small muted">Pinyin sinh tự động (pinyin-pro), có thể sai ở chữ đa âm. Chạm vào từ để tra.</p></div>';
        u.$('#out .reader', el).onclick = function (e) { var b = e.target.closest('[data-tok]'); if (b) H.ui.lookup(b.dataset.tok, b.dataset.py); };
      });
    };
    if (last) u.$('#go', el).click();
  }

  H.views.read = {
    render: function (el, r) {
      if (r.args[0] && r.args[1] === 'quiz') return quiz(el, r.args[0]);
      if (r.args[0]) return reader(el, r.args[0]);
      if (r.query.tab === 'paste') return paste(el);
      return list(el, r);
    }
  };
})(window.HSK = window.HSK || {});
