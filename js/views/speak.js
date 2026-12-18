// Nói: nhại theo (shadowing) có ghi âm và đường cao độ, đọc to có nhận dạng giọng nói, trả lời ngắn, nói từ từ khoá (từ HSK 3)
(function (H) {
  'use strict';
  var u = H.u, V = function () { return H.voice; };
  var MODES = {
    shadowW: { name: 'Nhại theo: từ', desc: 'Nghe mẫu, ghi âm giọng bạn, nghe xen kẽ và xem đường cao độ.' },
    shadowS: { name: 'Nhại theo: câu', desc: 'Như trên, với câu ví dụ và câu trong bài đọc.' },
    read: { name: 'Đọc to', desc: 'Đọc câu, máy nhận dạng và so từng âm tiết.' },
    answer: { name: 'Trả lời ngắn', desc: 'Nghe câu hỏi trong hội thoại, tự trả lời, so với câu trả lời mẫu.' },
    keys: { name: 'Nói từ từ khoá', desc: 'Từ HSK 3: đặt câu chứa đủ các từ khoá cho sẵn.', min: 3 }
  };
  var STOP = { '的': 1, '了': 1, '是': 1, '吗': 1, '呢': 1, '吧': 1, '我': 1, '你': 1, '他': 1, '她': 1, '在': 1, '也': 1, '都': 1, '很': 1, '不': 1, '这': 1, '那': 1, '一': 1, '个': 1, '们': 1, '有': 1, '和': 1 };

  function loadDialogues() {
    if (H.data.dialogues) return Promise.resolve(H.data.dialogues);
    var src = (H.data.meta && H.data.meta.dialogues) || 'data/dialogues.js';
    return u.loadScript(src).then(function () { return H.data.dialogues || []; }).catch(function () { return []; });
  }

  function micNotice() {
    var why = V().whyNot();
    if (!why) return '';
    return '<div class="notice"><b>Chưa dùng được micro.</b> ' + u.esc(V().REASON[why]) +
      ' Cách dùng: mở app qua một máy chủ nhỏ trên máy (ví dụ chạy <code>python -m http.server</code> trong thư mục app rồi mở <code>http://localhost:8000</code>), hoặc dùng bản đăng trên web có https (sẽ có ở giai đoạn 3). Các phần khác của app vẫn dùng bình thường.</div>';
  }
  function asrNotice(st) {
    if (!V().asr.supported) return '<p class="small muted">Trình duyệt này không có nhận dạng giọng nói, nên phần chấm tự động bị ẩn. Bạn vẫn ghi âm, nghe lại và xem đường cao độ được. Chrome và Edge có nhận dạng.</p>';
    if (st === 'available') return '<p class="small muted">Nhận dạng giọng nói chạy trên máy (không gửi âm thanh đi).</p>';
    if (st === 'downloadable' || st === 'downloading') return '<p class="small muted">Trình duyệt có gói nhận dạng tiếng Trung chạy trên máy nhưng chưa tải. <button class="btn small" id="inst">Tải gói nhận dạng</button> Chưa tải thì nhận dạng do dịch vụ của trình duyệt xử lý qua mạng.</p>';
    return '<p class="small muted">Nhận dạng giọng nói của trình duyệt này chạy qua dịch vụ trực tuyến của nhà cung cấp trình duyệt: âm thanh bạn nói khi bấm nút nhận dạng được gửi lên máy chủ của họ. Ghi âm và đường cao độ thì chỉ xử lý trên máy.</p>';
  }

  // ---------- Nguồn bài ----------
  function pool(mode, L, D) {
    var std = H.settings.get('standard'), ws = H.db.words(L), all = [];
    if (mode === 'shadowW') {
      return u.shuffle(ws.filter(function (w) { return w.pinyinNum; })).map(function (w) {
        return { id: 'w:' + w.key, zh: w.hanzi, tokens: [[w.hanzi, w.pinyin]], vi: H.ui.gloss(w, 2), word: w };
      });
    }
    if (mode === 'shadowS' || mode === 'read') {
      for (var l = 1; l <= L; l++) H.db.words(l).forEach(function (w) {
        (w.examples || []).forEach(function (x) { if (Array.from(x.zh).length <= 14) all.push({ id: 'x:' + x.zh, zh: x.zh, tokens: x.w, vi: x.vi, src: x }); });
      });
      if (H.data.readings) H.data.readings.texts.filter(function (t) { return t.level <= L; }).forEach(function (t) {
        t.s.forEach(function (s) { var n = Array.from(s.zh).length; if (n >= 4 && n <= 12) all.push({ id: 'r:' + s.zh, zh: s.zh, tokens: s.w, vi: s.vi, src: { src: 'hsk30-corpus', viSrc: 'ai' } }); });
      });
      var seen = {}; return u.shuffle(all.filter(function (x) { if (seen[x.zh]) return false; seen[x.zh] = 1; return true; }));
    }
    if (mode === 'answer') {
      (D || []).filter(function (d) { return d.level <= L; }).forEach(function (d) {
        d.lines.forEach(function (ln, i) {
          var nx = d.lines[i + 1];
          if (nx && /[？?]$/.test(ln.zh) && nx.who !== ln.who) all.push({ id: 'a:' + d.id + ':' + i, zh: ln.zh, tokens: ln.w, vi: ln.vi, answer: nx, dlg: d });
        });
      });
      return u.shuffle(all);
    }
    // keys: câu ví dụ của từ cấp 3 trở lên, lấy 2–3 từ khoá
    for (l = 3; l <= L; l++) H.db.words(l).forEach(function (w) {
      (w.examples || []).forEach(function (x) {
        var keys = [w.hanzi];
        x.w.forEach(function (t) { if (/[㐀-鿿]/.test(t[0]) && !STOP[t[0]] && keys.indexOf(t[0]) < 0 && Array.from(t[0]).length >= 1 && H.db.wordsByHanzi(t[0]).length) keys.push(t[0]); });
        if (keys.length >= 3) all.push({ id: 'k:' + x.zh, zh: x.zh, tokens: x.w, vi: x.vi, keys: u.shuffle(keys.slice(0, 3)), src: x });
      });
    });
    return u.shuffle(all);
  }

  // ---------- Một mục luyện ----------
  function card(el, item, mode, onDone) {
    var rec = null, blobUrl = null, an = null, tones = V().tonesOf(item.tokens), alive = true, meter = null;
    var showText = mode !== 'answer' && mode !== 'keys';
    var h = '<div class="card"><span class="tag">' + MODES[mode].name + '</span>';
    if (mode === 'keys') {
      h += '<p style="margin:.6rem 0 .2rem">Đặt một câu có đủ các từ:</p><div class="row" style="gap:.4rem">' + item.keys.map(function (k) {
        var w = H.db.wordsByHanzi(k)[0];
        return '<span class="chip hz" style="font-size:1.2rem">' + u.esc(k) + (w ? ' <span class="small muted">' + u.esc(w.pinyin) + '</span>' : '') + '</span>';
      }).join('') + '</div>' + (item.vi ? '<p class="small muted">Gợi ý ý nghĩa: ' + u.esc(item.vi) + '</p>' : '');
    } else if (mode === 'answer') {
      h += '<p style="margin:.6rem 0 .2rem">Nghe câu hỏi rồi trả lời bằng tiếng Trung.</p><div class="dlg-line"><span class="bubble hz ex-zh" id="q">' + H.ui.sentence(item.tokens, { py: false }) + '</span></div>' +
        '<div class="row"><button class="btn small" id="showq">Hiện pinyin và nghĩa</button></div><div id="qx" hidden><div class="hz">' + H.ui.sentence(item.tokens) + '</div><p class="small">' + u.esc(item.vi || '') + '</p></div>';
    } else {
      h += '<div class="hz ex-zh" style="margin:.6rem 0;font-size:' + (mode === 'shadowW' ? '2.2rem' : '1.5rem') + '">' + (item.word ? '<span class="hz">' + u.esc(item.zh) + '</span><div style="font-size:1.1rem">' + H.pinyin.html(item.word, { force: true }) + '</div>' : H.ui.sentence(item.tokens)) + '</div>' +
        (item.vi ? '<p class="small">' + u.esc(item.vi) + (item.src && item.src.src === 'ai' ? ' <span class="tag ai">AI – cần kiểm</span>' : '') + '</p>' : '');
    }
    h += '<div class="row" style="margin-top:.4rem">' +
      '<button class="btn" id="model">' + H.ui.ICON_SPEAK + ' Nghe mẫu</button>' +
      '<button class="btn" id="slow">Mẫu chậm</button>' +
      '<button class="btn rec-btn" id="rec" aria-pressed="false">Ghi âm</button>' +
      '<button class="btn" id="mine" disabled>Nghe bản của bạn</button>' +
      '<button class="btn" id="alt" disabled>Xen kẽ mẫu và bạn</button>' +
      (V().asr.supported ? '<button class="btn" id="asr">Nhận dạng và chấm</button>' : '') + '</div>' +
      '<div id="meter" class="small muted" style="min-height:1.2em"></div>' +
      '<div id="pitchbox" hidden><canvas class="pitch" id="pitch" style="width:100%;height:170px"></canvas>' +
      '<p class="small muted" style="margin:.2rem 0 0">Dải mờ là mẫu thanh theo thang Chao (1 thấp, 5 cao), đã tính biến điệu. Đường đậm là cao độ giọng bạn, quy về quanh mức giữa giọng của bạn. Chỉ là gần đúng: ranh giới âm tiết chia đều, không căn theo thời gian thật.</p></div>' +
      '<div id="asrout"></div><div id="msg"></div>' +
      '<div class="row" style="margin-top:.6rem"><button class="btn" data-rate="again">Chưa ổn, luyện lại sau</button><button class="btn primary" data-rate="good">Ổn, tiếp</button></div></div>';
    el.innerHTML = h;
    var $ = function (s) { return u.$(s, el); };
    var say = function (rate) { return H.tts.speak(item.zh, rate ? { rate: rate } : null); };
    $('#model').onclick = function () { say(); };
    $('#slow').onclick = function () { say(0.6); };
    if ($('#showq')) $('#showq').onclick = function () { $('#qx').hidden = false; };
    if (mode === 'answer' || mode === 'shadowW' || mode === 'shadowS') setTimeout(function () { if (alive) say(); }, 250);

    function msg(t, cls) { $('#msg').innerHTML = t ? '<div class="notice' + (cls ? ' ' + cls : '') + '">' + t + '</div>' : ''; }
    function playMine() { return new Promise(function (res) { if (!blobUrl) return res(); var a = new Audio(blobUrl); a.onended = res; a.onerror = res; a.play().catch(res); }); }
    function showPitch() {
      $('#pitchbox').hidden = false;
      V().draw($('#pitch'), tones, an);
      if (an && !an.st.length) msg('Không bắt được cao độ: bản ghi quá nhỏ hoặc quá ồn. Thử nói gần micro hơn.');
    }
    function gotBlob(r) {
      if (!alive) return;
      blobUrl && URL.revokeObjectURL(blobUrl); blobUrl = r.url;
      $('#mine').disabled = $('#alt').disabled = false;
      V().save(item.id, r.blob);
      $('#meter').textContent = 'Đã ghi ' + (r.ms / 1000).toFixed(1) + ' giây. Đang phân tích cao độ…';
      V().analyse(r.blob).then(function (x) { an = x; if (alive) { $('#meter').textContent = ''; showPitch(); } })
        .catch(function () { if (alive) { $('#meter').textContent = ''; msg('Trình duyệt không giải mã được bản ghi để vẽ cao độ. Bạn vẫn nghe lại được.'); } });
    }
    // Bản ghi lần trước (nếu có)
    V().load(item.id).then(function (b) {
      if (!b || !alive || blobUrl) return;
      blobUrl = URL.createObjectURL(b); $('#mine').disabled = $('#alt').disabled = false;
      $('#meter').textContent = 'Có bản ghi lần trước của bạn.';
      V().analyse(b).then(function (x) { an = x; if (alive) showPitch(); }).catch(function () {});
    });
    $('#rec').onclick = function () {
      var b = $('#rec');
      if (rec) { rec.stop(); return; }
      msg('');
      if (window.speechSynthesis) speechSynthesis.cancel();
      V().start().then(function (r) {
        rec = r; b.classList.add('on'); b.setAttribute('aria-pressed', 'true'); b.textContent = 'Dừng ghi';
        var t0 = Date.now();
        meter = setInterval(function () { var lv = r.level(); $('#meter').textContent = 'Đang ghi ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s ' + '▮'.repeat(Math.round(lv * 12)); }, 120);
        r.finished.then(function (res) {
          clearInterval(meter); rec = null;
          if (!alive) return;
          b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); b.textContent = 'Ghi lại';
          gotBlob(res);
        });
      }).catch(function (e) { msg(u.esc(e.message)); });
    };
    $('#mine').onclick = playMine;
    $('#alt').onclick = function () {
      var steps = [say, playMine, say, playMine], k = 0;
      (function next() { if (!alive || k >= steps.length) return; Promise.resolve(steps[k++]()).then(function () { setTimeout(next, 350); }); })();
    };
    if ($('#asr')) $('#asr').onclick = function () {
      var b = $('#asr'); if (b.dataset.on) { V().asr.stop(); return; }
      if (window.speechSynthesis) speechSynthesis.cancel();
      b.dataset.on = '1'; b.textContent = 'Đang nghe… (bấm để dừng)'; msg('');
      V().asr.recognize().then(function (r) {
        if (!alive) return;
        return result(r);
      }).catch(function (e) { if (alive) msg(u.esc(e.message)); }).then(function () {
        if (!alive) return; delete b.dataset.on; b.textContent = 'Nhận dạng và chấm';
      });
    };
    function result(r) {
      var out = $('#asrout'), cloud = r.local ? '' : '<p class="small muted">Kết quả do dịch vụ nhận dạng của trình duyệt xử lý.</p>';
      if (mode === 'keys') {
        var heard = V().hanOnly(r.text).join(''), miss = item.keys.filter(function (k) { return heard.indexOf(k) < 0; });
        out.innerHTML = '<div class="card" style="margin:.6rem 0 0"><p>Máy nghe được: <span class="hz">' + u.esc(r.text) + '</span></p>' +
          '<p><b>' + (miss.length ? 'Còn thiếu: ' + u.esc(miss.join('、')) : 'Đủ các từ khoá') + '</b></p>' +
          '<p class="small">Câu tham khảo: <span class="hz">' + H.ui.sentence(item.tokens) + '</span> ' + H.ui.speakBtn(item.zh) + '<br>' + u.esc(item.vi || '') + '</p>' +
          '<p class="small muted">Máy chỉ kiểm có đủ từ khoá, không chấm ngữ pháp. Tự so với câu tham khảo.</p>' + cloud + '</div>';
        return;
      }
      if (mode === 'answer') {
        out.innerHTML = '<div class="card" style="margin:.6rem 0 0"><p>Máy nghe được: <span class="hz">' + u.esc(r.text) + '</span></p>' +
          '<p class="small">Câu trả lời mẫu trong hội thoại: <span class="hz">' + H.ui.sentence(item.answer.w) + '</span> ' + H.ui.speakBtn(item.answer.zh) + '<br>' + u.esc(item.answer.vi) + ' <span class="tag ai">AI – cần kiểm</span></p>' +
          '<p class="small muted">Câu trả lời đúng có thể khác mẫu. Tự đánh giá rồi bấm nút bên dưới.</p>' + cloud + '</div>';
        return;
      }
      return V().compare(item.zh, tones, r.text).then(function (cmp) {
        var ok = cmp.filter(function (x) { return x.r === 'ok'; }).length, total = cmp.filter(function (x) { return x.r !== 'extra'; }).length;
        out.innerHTML = '<div class="card" style="margin:.6rem 0 0"><p>Máy nghe được: <span class="hz">' + u.esc(r.text) + '</span></p>' +
          '<div class="row" style="gap:.3rem">' + cmp.map(function (x) {
            var t = x.r === 'ok' ? 'đúng' : x.r === 'tone' ? 'khác thanh: máy nghe ' + x.gotPy : x.r === 'bad' ? 'máy nghe ' + x.got + ' ' + x.gotPy : x.r === 'miss' ? 'không nghe thấy' : 'thừa';
            return '<span class="syl ' + (x.r === 'ok' ? 'ok' : x.r === 'tone' ? 'tone' : 'bad') + '" title="' + u.esc(t) + '"><span class="hz">' + u.esc(x.want || x.got) + '</span><br><small>' + u.esc(x.wantPy || x.gotPy) + '</small></span>';
          }).join('') + '</div>' +
          '<p><b>' + ok + '/' + total + ' âm tiết khớp</b></p>' +
          '<p class="small muted">Màu xanh: khớp. Vàng: cùng âm, khác thanh. Đỏ: khác âm hoặc thiếu. Máy nhận dạng đoán chữ theo ngữ cảnh, nên thanh ở đây chỉ là gợi ý; đường cao độ cho biết thanh rõ hơn.</p>' + cloud + '</div>';
      });
    }
    el.onclick = function (e) {
      var b = e.target.closest('[data-rate]'); if (!b) return;
      H.store.log({ ev: 'speak', mode: mode, id: item.id, ok: b.dataset.rate === 'good' });
      onDone(b.dataset.rate === 'good');
    };
    return function () { alive = false; clearInterval(meter); if (rec) rec.stop(); V().asr.stop(); el.onclick = null; };
  }

  function run(el, modes, n) {
    var L = H.settings.get('level'), i = 0, good = 0, stopCard = null, pools = {};
    return loadDialogues().then(function (D) {
      return (H.data.readings ? Promise.resolve() : u.loadScript((H.data.meta && H.data.meta.readings) || 'data/readings.js').catch(function () {})).then(function () {
        modes = modes.filter(function (m) { return !MODES[m].min || L >= MODES[m].min; });
        modes.forEach(function (m) { pools[m] = pool(m, L, D); });
        modes = modes.filter(function (m) { return pools[m].length; });
        H.app.setTitle(modes.length === 1 ? MODES[modes[0]].name : 'Luyện nói nhanh');
        if (!modes.length) { el.innerHTML = H.ui.empty('Chưa có dữ liệu cho dạng bài này ở cấp ' + L + '.', 'sheep'); return; }
        var box = document.createElement('div'), top = document.createElement('div');
        el.innerHTML = micNotice(); el.appendChild(top); el.appendChild(box);
        function next() {
          if (stopCard) stopCard();
          if (i >= n) return end();
          top.innerHTML = '<div class="progress-top"><i style="width:' + Math.round(i * 100 / n) + '%"></i></div>';
          var m = modes[i % modes.length], item = pools[m][Math.floor(i / modes.length) % pools[m].length];
          stopCard = card(box, item, m, function (ok) { if (ok) good++; i++; next(); });
        }
        function end() {
          stopCard = null; top.innerHTML = '';
          el.innerHTML = H.ui.done('Xong buổi luyện nói', '<p>Bạn tự chấm ổn ' + good + '/' + n + ' mục.</p>',
            '<a class="btn primary" href="#/speak">Dạng khác</a><a class="btn" href="#/home">Trang chủ</a>');
        }
        next();
        return function () { if (stopCard) stopCard(); };
      });
    });
  }

  function home(el) {
    H.app.setTitle('Nói');
    var L = H.settings.get('level');
    el.innerHTML = micNotice() +
      '<div class="card"><div class="row"><h2 style="margin:0">Luyện nói HSK ' + L + '</h2><span class="spacer"></span>' + H.art.svg('bird', 56) + '</div>' +
      '<div class="grid menu-grid" style="margin-top:.6rem">' + Object.keys(MODES).map(function (k) {
        var m = MODES[k], off = m.min && L < m.min;
        return off ? '<span class="btn" aria-disabled="true" style="opacity:.55" title="Có từ HSK ' + m.min + '">' + m.name + ' (từ HSK ' + m.min + ')</span>'
          : '<a class="btn" href="#/speak?m=' + k + '" title="' + u.esc(m.desc) + '">' + m.name + '</a>';
      }).join('') + '</div>' +
      '<ul class="small" style="margin:.6rem 0 0;padding-left:1.1rem">' + Object.keys(MODES).map(function (k) { return '<li><b>' + MODES[k].name + ':</b> ' + MODES[k].desc + '</li>'; }).join('') + '</ul>' +
      '<div id="asrn"></div>' +
      '<p class="small muted">Mỗi mục giữ bản ghi gần nhất của bạn trên máy này, tối đa 50 bản; bản cũ nhất tự xoá. Bản ghi không nằm trong file sao lưu.</p></div>';
    var put = function (st) {
      var n = u.$('#asrn', el); if (!n) return;
      n.innerHTML = asrNotice(st);
      var b = u.$('#inst', n);
      if (b) b.onclick = function () { b.disabled = true; b.textContent = 'Đang tải…'; V().asr.installLocal().then(function () { put(V().asr.localStatus); }); };
    };
    put(null);
    if (V().asr.supported) V().asr.checkLocal().then(put);
  }

  H.views.speak = {
    render: function (el, r) {
      if (r.query.quick) return run(el, ['shadowW', 'read', 'shadowS'], 5);
      if (r.query.m && MODES[r.query.m]) return run(el, [r.query.m], 8);
      return home(el);
    }
  };
})(window.HSK = window.HSK || {});
