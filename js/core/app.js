// Khung app: điều hướng theo hash, thanh trên, thanh dưới, các khối giao diện dùng chung
(function (H) {
  'use strict';
  var u = H.u;
  H.views = H.views || {};
  var NAV = [
    ['home', '学', 'Học'], ['words', '词', 'Từ'], ['review', '复', 'Ôn'], ['hanzi', '字', 'Chữ'],
    ['read', '读', 'Đọc'], ['listen', '听', 'Nghe'], ['speak', '说', 'Nói'], ['write', '写', 'Viết']
  ];
  var cleanup = null;

  // ---------- Khối giao diện dùng chung ----------
  var ui = H.ui = {};
  ui.ICON_SPEAK = '<svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/></svg>';
  ui.ICON_GEAR = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
  ui.ICON_CHART = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>';
  ui.aiTag = function (obj, field) {
    if (obj && obj._mine && obj._mine[field]) return ' <span class="tag mine">Của tôi</span>';
    if (obj && obj.verified) return ' <span class="tag ok">Đã kiểm</span>';
    return ' <span class="tag ai" title="Nội dung do AI soạn, chưa có người kiểm">AI – cần kiểm</span>';
  };
  ui.hz = function (w) { return H.settings.get('script') === 'traditional' && w.trad ? w.trad : w.hanzi; };
  ui.speakBtn = function (text, label) {
    return '<button class="icon-btn" data-speak="' + u.esc(text) + '" aria-label="' + u.esc(label || ('Phát âm ' + text)) + '">' + ui.ICON_SPEAK + '</button>';
  };
  // Nghĩa ngắn dạng chữ thường (cho nút lựa chọn, dòng đáp án): Việt nếu có, không thì tiếng Anh có nhãn
  ui.gloss = function (w, n) {
    n = n || 1;
    if (w.vi && w.vi.length) return w.vi.slice(0, n).join('; ');
    if (w.en && w.en.length) return 'EN: ' + w.en.slice(0, n).join('; ');
    return 'chưa có dữ liệu';
  };
  ui.vi = function (w) { return w.vi && w.vi.length ? u.esc(w.vi.join('; ')) : '<span class="empty">chưa có dữ liệu</span>'; };
  ui.wordRow = function (w, extra) {
    return '<li><a class="item" href="#/word/' + encodeURIComponent(w.key) + '"><span class="hz">' + u.esc(ui.hz(w)) + '</span>' +
      '<span class="meta"><div>' + H.pinyin.html(w) + ' <span class="muted small">' + u.esc(w.hanViet || '') + '</span></div>' +
      '<div class="small">' + ui.vi(w) + '</div></span>' + (extra || '') + '</a></li>';
  };
  // Tô màu các thành phần "(X)" trong câu gợi nhớ
  ui.mnemonic = function (text) {
    return u.esc(text).replace(/\(([^()\s]{1,4})\)/g, '(<span class="mn-part hz">$1</span>)');
  };
  var IDC = '⿰⿱⿲⿳⿴⿵⿶⿷⿸⿹⿺⿻';
  var IDC_NAME = { '⿰': 'trái phải', '⿱': 'trên dưới', '⿲': 'trái giữa phải', '⿳': 'trên giữa dưới', '⿴': 'bao quanh', '⿵': 'bao trên', '⿶': 'bao dưới', '⿷': 'bao trái', '⿸': 'bao trên trái', '⿹': 'bao trên phải', '⿺': 'bao dưới trái', '⿻': 'chồng lên nhau' };
  // Cấu tạo IDS: mỗi thành phần là một liên kết để đi sâu
  ui.ids = function (dec) {
    if (!dec) return '<span class="empty">chưa có dữ liệu</span>';
    var first = dec[0], parts = Array.from(dec).filter(function (ch) { return IDC.indexOf(ch) < 0; });
    var out = parts.map(function (p) {
      if (p === '？') return '<span class="part muted" title="Thành phần chưa có trong dữ liệu">？</span>';
      return '<a href="#/hanzi/' + encodeURIComponent(p) + '">' + u.esc(p) + '</a>';
    }).join('');
    return '<span class="ids">' + out + '</span> <span class="muted small">' + (IDC_NAME[first] ? 'Kiểu ghép: ' + IDC_NAME[first] : '') + '</span>';
  };
  var TYPE = { pictographic: 'Tượng hình', ideographic: 'Hội ý', pictophonetic: 'Hình thanh' };
  ui.charSummary = function (c) {
    return '<a class="item" href="#/hanzi/' + encodeURIComponent(c.char) + '"><span class="hz">' + u.esc(c.char) + '</span><span class="meta"><div>' +
      u.esc(c.pinyin.join(', ')) + ' · <b>' + u.esc(c.hanViet.join(', ') || '?') + '</b></div><div class="small muted">' +
      (c.radical && c.radical.nameVi ? 'Bộ ' + u.esc(c.radical.nameVi) + ' (' + u.esc(c.radical.char) + ')' : '') + '</div></span></a>';
  };
  // Phân tích một chữ: bộ thủ, cấu tạo, loại chữ, Hán Việt, số nét, câu gợi nhớ
  ui.charAnalysis = function (c, opts) {
    opts = opts || {};
    if (!c) return '<p class="empty">Chữ này chưa có dữ liệu.</p>';
    var e = c.etymology || {}, r = c.radical || {};
    var h = '<div class="row"><span class="big-hz" style="font-size:3rem">' + u.esc(c.char) + '</span><div>' +
      '<div><b>' + u.esc(c.hanViet.join(', ') || '?') + '</b>' + ui.aiTag(c, 'hanViet') + '</div>' +
      '<div>' + u.esc(c.pinyin.join(', ')) + ' ' + ui.speakBtn(c.char) + '</div></div></div>';
    h += '<dl class="kv">';
    h += '<dt>Bộ thủ</dt><dd>' + (r.char ? '<a class="hz" href="#/radical/' + (r.no || '') + '">' + u.esc(r.char) + '</a> ' +
      (r.nameVi ? 'bộ ' + u.esc(r.nameVi) + ' "' + u.esc(r.meaningVi) + '"' + (r.no ? ' (số ' + r.no + ')' : '') : '') : '<span class="empty">chưa có dữ liệu</span>') + '</dd>';
    h += '<dt>Số nét</dt><dd>' + (c.strokes || '<span class="empty">chưa có dữ liệu</span>') + '</dd>';
    h += '<dt>Nghĩa gốc</dt><dd class="small">' + (c.defEn ? u.esc(c.defEn) : '<span class="empty">chưa có dữ liệu</span>') + ' <span class="muted">(tiếng Anh)</span></dd>';
    h += '<dt>Cấp</dt><dd class="small">Nhận diện HSK ' + (c.level['2025'] || '?') + (c.writeLevel && c.writeLevel['2025'] ? ', chữ viết tay cấp ' + c.writeLevel['2025'] : ', ngoài danh sách 1200 chữ viết') + '</dd>';
    h += '</dl>';
    h += '<h3 style="margin-top:.75rem">Cấu tạo (theo dữ liệu)</h3><div>' + ui.ids(c.decomposition) + '</div>';
    if (e.type) {
      h += '<p class="small" style="margin-top:.4rem">Loại chữ: <b>' + (TYPE[e.type] || e.type) + '</b>';
      if (e.type === 'pictophonetic') h += (e.semantic ? ' · biểu nghĩa <span class="hz">' + u.esc(e.semantic) + '</span>' : '') + (e.phonetic ? ' · gợi âm <span class="hz">' + u.esc(e.phonetic) + '</span>' : '');
      h += (e.hintEn ? '<br><span class="muted">' + u.esc(e.hintEn) + ' (tiếng Anh, Make Me a Hanzi)</span>' : '') + '</p>';
    }
    h += '<h3 style="margin-top:.75rem">Câu gợi nhớ <span class="muted small">(mẹo nhớ, không phải từ nguyên)</span></h3>';
    if (c.mnemonic && c.mnemonic.text) {
      h += '<p>' + ui.mnemonic(c.mnemonic.text) + ui.aiTag(c, 'mnemonic') + '</p>';
      if (c.mnemonic.sound) h += '<p class="small muted">Gợi âm: <span class="hz">' + u.esc(c.mnemonic.sound.part) + '</span> ' + u.esc(c.mnemonic.sound.pinyin) + ' gần âm ' + u.esc(c.pinyin[0]) + ' (theo dữ liệu cấu tạo)</p>';
    } else h += '<p class="empty">chưa có dữ liệu</p>';
    if (!opts.noEdit) h += '<div class="row"><a class="btn small" href="#/hanzi/' + encodeURIComponent(c.char) + '">Chi tiết chữ</a><a class="btn small" href="#/write/' + encodeURIComponent(c.char) + '">Tập viết</a></div>';
    return h;
  };

  // ---------- Hình minh hoạ: cuối buổi học, trạng thái trống ----------
  ui.done = function (title, body, actions) {
    return '<div class="card done-card">' + (H.art ? H.art.svg(H.art.random(), 120) : '') + '<h1>' + u.esc(title) + '</h1>' + (body || '') +
      '<div class="row" style="justify-content:center">' + (actions || '<a class="btn" href="#/home">Trang chủ</a>') + '</div></div>';
  };
  ui.empty = function (text, art) {
    return '<div class="empty-state">' + (H.art ? H.art.svg(art || H.art.ofDay(), 84) : '') + '<p>' + text + '</p></div>';
  };

  // ---------- Câu có pinyin trên đầu chữ (ruby) ----------
  // tokens: [[chữ, pinyin], ...]. opts: { py: hiện pinyin, tap: bấm từ để tra, level: gạch dưới từ trên cấp này }
  ui.levelOf = function (tok) {
    var std = H.settings.get('standard'), ws = H.db.wordsByHanzi(tok);
    if (ws.length) return Math.min.apply(null, ws.map(function (w) { return w.level[std] || 99; }));
    var lv = (H.data && H.data.charLevels) || {}, m = 0;
    Array.from(tok).forEach(function (c) { var x = lv[c] ? (lv[c][std === '2025' ? 0 : 1] || 99) : 99; if (x > m) m = x; });
    return m || 99;
  };
  ui.sentence = function (tokens, opts) {
    opts = opts || {};
    return tokens.map(function (t) {
      var han = /[㐀-鿿]/.test(t[0]);
      if (!han) return '<span class="tok-p">' + u.esc(t[0]) + '</span>';
      var over = opts.level && ui.levelOf(t[0]) > opts.level;
      var inner = opts.py === false ? u.esc(t[0]) : '<ruby>' + u.esc(t[0]) + '<rt>' + u.esc(t[1] || '') + '</rt></ruby>';
      return opts.tap ? '<button type="button" class="tok' + (over ? ' over' : '') + '" data-tok="' + u.esc(t[0]) + '" data-py="' + u.esc(t[1] || '') + '">' + inner + '</button>'
        : '<span class="tok' + (over ? ' over' : '') + '">' + inner + '</span>';
    }).join('');
  };
  ui.srcTag = function (x) {
    if (x.src === 'ai') return ' <span class="tag ai" title="Câu do AI soạn, chưa có người kiểm">AI – cần kiểm</span>';
    return ' <span class="tag" title="HSK 3.0 Graded Reader Corpus, Alvaro Serrano, CC BY 4.0">Kho bài đọc hsk30</span>';
  };
  // Câu ví dụ của một từ
  ui.example = function (x) {
    return '<div class="ex"><div class="ex-zh hz">' + ui.sentence(x.w, { py: true }) + ' ' + ui.speakBtn(x.zh, 'Nghe câu') + '</div>' +
      '<div class="small">' + (x.vi ? u.esc(x.vi) : '<span class="empty">chưa có nghĩa Việt</span>') +
      (x.src !== 'ai' || x.viSrc === 'ai' ? '' : '') + '</div>' +
      (x.en ? '<div class="small muted">' + u.esc(x.en) + '</div>' : '') +
      '<div class="small muted">' + ui.srcTag(x) + (x.src !== 'ai' && x.viSrc === 'ai' ? ' <span class="tag ai">Bản dịch Việt: AI – cần kiểm</span>' : '') +
      (x.py === 'auto' ? ' <span class="tag" title="Pinyin sinh tự động bằng pinyin-pro, có thể sai ở chữ đa âm">pinyin tự động</span>' : '') + '</div></div>';
  };

  // ---------- Tra từ khi chạm (bảng nổi dưới màn hình) ----------
  ui.lookup = function (tok, py) {
    var old = document.getElementById('lookup'); if (old) old.remove();
    var ws = H.db.wordsByHanzi(tok), box = document.createElement('div');
    box.id = 'lookup'; box.className = 'sheet'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Tra từ ' + tok);
    var h = '<div class="row"><span class="hz" style="font-size:2rem">' + u.esc(tok) + '</span>' + ui.speakBtn(tok) + '<span class="spacer"></span><button class="icon-btn" data-close aria-label="Đóng">✕</button></div>';
    if (ws.length) {
      ws.forEach(function (w) {
        var art = H.art && H.art.forWord(w);
        h += (art ? H.art.svg(art, 64, 'art-side') : '') + '<div>' + H.pinyin.html(w, { force: true }) + ' · <b>' + u.esc(w.hanViet || '') + '</b> <span class="tag">HSK ' + (w.level[H.settings.get('standard')] || '?') + '</span></div>' +
          '<div>' + ui.vi(w) + ui.aiTag(w, 'vi') + '</div>' +
          '<div class="row" style="margin-top:.5rem"><button class="btn small" data-add="' + u.esc(w.key) + '">Thêm vào ôn tập</button><a class="btn small" href="#/word/' + encodeURIComponent(w.key) + '">Chi tiết</a></div>';
      });
    } else {
      h += '<div>' + u.esc(py || '') + '</div><p class="small muted">Từ này không có trong đề cương đã nạp. Nghĩa từng chữ:</p>';
      Array.from(tok).forEach(function (c) {
        var ch = H.db.char(c), cw = H.db.wordsByHanzi(c)[0];
        h += '<div><span class="hz">' + u.esc(c) + '</span> ' + (ch ? u.esc(ch.pinyin.join(', ')) + ' · <b>' + u.esc(ch.hanViet.join(', ')) + '</b>' : '') +
          (cw ? ' · ' + u.esc((cw.vi || []).slice(0, 2).join('; ')) : (!ch ? ' <span class="empty">chưa có dữ liệu</span>' : '')) + '</div>';
      });
    }
    box.innerHTML = h;
    document.body.appendChild(box);
    box.onclick = function (e) {
      if (e.target.closest('[data-close]')) return box.remove();
      var a = e.target.closest('[data-add]');
      if (a) {
        var w = H.db.word(a.getAttribute('data-add'));
        H.deck.load().then(function (cards) {
          if (Object.keys(cards).some(function (k) { return cards[k].word === w.key; })) return u.toast('Từ này đã có trong ôn tập');
          return H.deck.introduce(w).then(function () { u.toast('Đã thêm vào ôn tập'); a.disabled = true; });
        });
      }
      if (e.target.closest('a')) box.remove();
    };
    var b = box.querySelector('[data-close]'); if (b) b.focus();
  };
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { var l = document.getElementById('lookup'); if (l) l.remove(); } });

  // ---------- Điều hướng ----------
  function parseHash() {
    var h = location.hash.replace(/^#\/?/, ''), q = {}, qi = h.indexOf('?');
    if (qi >= 0) { h.slice(qi + 1).split('&').forEach(function (kv) { var p = kv.split('='); if (p[0]) q[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || ''); }); h = h.slice(0, qi); }
    var parts = h.split('/').map(decodeURIComponent);
    return { name: parts[0] || 'home', args: parts.slice(1), query: q };
  }
  var ALIAS = { word: 'words', radical: 'hanzi', radicals: 'hanzi', mistakes: 'review' };
  function route() {
    var r = parseHash(), viewName = H.views[r.name] ? r.name : (ALIAS[r.name] || 'home');
    if (cleanup) { try { cleanup(); } catch (e) {} cleanup = null; }
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    var lk = document.getElementById('lookup'); if (lk) lk.remove();
    var main = u.$('#main'); main.innerHTML = '';
    u.$$('.nav a').forEach(function (a) { a.classList.toggle('active', a.dataset.view === viewName); });
    document.body.setAttribute('data-view', viewName);
    document.body.classList.toggle('top-level', !r.args.length && NAV.some(function (n) { return n[0] === viewName; }));
    setTitle('');
    try {
      var ret = H.views[viewName].render(main, r);
      if (ret && typeof ret.then === 'function') ret.then(function (c) { if (typeof c === 'function') cleanup = c; }).catch(showError);
      else if (typeof ret === 'function') cleanup = ret;
    } catch (e) { showError(e); }
    main.focus({ preventScroll: true });
    try { window.scrollTo(0, 0); } catch (e) {}
  }
  function showError(e) {
    console.error(e);
    u.$('#main').innerHTML = '<div class="card"><h2>Có lỗi</h2><p>' + u.esc(e && e.message || e) + '</p></div>';
  }
  function setTitle(t) { u.$('#title').textContent = t || 'HSK 汉语'; }
  H.app = { route: route, setTitle: setTitle, go: function (h) { if (location.hash === h) route(); else location.hash = h; } };

  function shell() {
    document.body.innerHTML =
      '<div class="app"><header class="topbar"><button class="icon-btn" id="back" aria-label="Quay lại">‹</button>' +
      '<div class="title" id="title">HSK 汉语</div>' +
      '<a class="sync-dot" id="syncdot" href="#/settings" hidden><i></i></a>' +
      '<a class="icon-btn" href="#/stats" aria-label="Thống kê" style="display:inline-flex;align-items:center;justify-content:center;text-decoration:none">' + ui.ICON_CHART + '</a>' +
      '<a class="icon-btn" href="#/settings" aria-label="Cài đặt" style="display:inline-flex;align-items:center;justify-content:center;text-decoration:none">' + ui.ICON_GEAR + '</a></header>' +
      '<nav class="nav" aria-label="Điều hướng chính">' + NAV.map(function (n) {
        return '<a href="#/' + n[0] + '" data-view="' + n[0] + '"><span class="ic">' + n[1] + '</span>' + n[2] + '</a>';
      }).join('') + '</nav><main id="main" tabindex="-1"></main></div>';
    u.$('#back').addEventListener('click', function () { if (history.length > 1) history.back(); else H.app.go('#/home'); });
    // Bàn phím ảo trên máy cảm ứng: ẩn thanh dưới khi đang gõ, giữ ô nhập trong tầm nhìn
    var coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    var TYPING = /^(text|search|email|password|number|tel|url)$/;
    document.addEventListener('focusin', function (ev) {
      var t = ev.target;
      if (!coarse || !t || !(t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && TYPING.test(t.type || 'text')))) return;
      document.body.classList.add('kb-open');
      setTimeout(function () { try { t.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {} }, 300);
    });
    document.addEventListener('focusout', function () { setTimeout(function () {
      var a = document.activeElement; if (!a || !(a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) document.body.classList.remove('kb-open');
    }, 100); });
    // Nút phát âm dùng chung
    document.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-speak]');
      if (b) { ev.preventDefault(); ev.stopPropagation(); H.tts.speak(b.getAttribute('data-speak')); }
    });
  }

  // Biểu tượng đồng bộ trên thanh trên
  var SYNC_TXT = { ok: 'Đã đồng bộ', pending: 'Có thay đổi chờ gửi', syncing: 'Đang đồng bộ', offline: 'Mất mạng, tiến độ lưu trên máy và sẽ gửi sau', error: 'Lỗi đồng bộ', paused: 'Tạm dừng đồng bộ', idle: 'Đồng bộ' };
  function syncDot(st) {
    var d = u.$('#syncdot'); if (!d) return;
    d.hidden = false; d.setAttribute('data-s', st.state);
    var t = SYNC_TXT[st.state] || ''; if (st.pending) t += ' (' + st.pending + ')'; if (st.error) t += '. ' + st.error;
    d.title = t; d.setAttribute('aria-label', t);
    var b = u.$('#syncbanner');
    if (st.paused && !b) {
      b = document.createElement('div'); b.id = 'syncbanner'; b.className = 'banner small';
      b.innerHTML = 'Tài khoản đã có dữ liệu từ bản app mới hơn. Tiến độ vẫn lưu trên máy này. <button class="btn small" onclick="location.reload()">Tải lại để cập nhật</button>';
      var m = u.$('#main'); m.parentNode.insertBefore(b, m);
    }
  }
  function timeout(p, ms) { return Promise.race([p, new Promise(function (r) { setTimeout(r, ms); })]); }
  // Hỏi gộp tiến độ cũ (học trước khi có tài khoản) trên máy này vào tài khoản, một lần
  function offerLegacy() {
    return H.store.getMeta('legacyChecked').then(function (done) {
      if (done) return;
      return H.sync.legacyInfo().then(function (d) {
        if (!d) return H.store.setMeta('legacyChecked', 'none');
        return u.ask('Trên máy này có tiến độ học từ trước khi dùng tài khoản (' + d.cards.length + ' thẻ). Gộp vào tài khoản ' + (H.cloud.session().email || '') + '? Thẻ nào học gần đây hơn sẽ được giữ. Có thể làm sau trong Cài đặt.', { ok: 'Gộp vào tài khoản', cancel: 'Để sau' }).then(function (yes) {
          if (!yes) return H.store.setMeta('legacyChecked', 'later');
          return H.sync.mergeLegacy(d).then(function (n) {
            H.deck.reset(); u.toast('Đã gộp ' + n + ' thẻ vào tài khoản', 3000);
            var v = (location.hash.replace(/^#\/?/, '').split(/[/?]/)[0]) || 'home';
            if ((v === 'home' || v === 'stats') && H.db.word) route();
            return H.store.setMeta('legacyChecked', 'merged');
          });
        });
      });
    }).catch(function (e) { console.warn('Không đọc được tiến độ cũ', e); });
  }

  function start() {
    shell();
    if (H.art) { H.art.background(); H.settings.on(function (k) { if (k === 'bgMotion' || k === '*') H.art.background(); }); }
    u.$('#main').innerHTML = '<p class="muted">Đang nạp dữ liệu…</p>';
    var sess = { mode: 'local' }, after = null;
    (H.cloud ? H.cloud.boot() : Promise.resolve(sess)).then(function (s) {
      sess = s;
      if (s.mode === 'cloud') {
        H.store.setNamespace(s.uid);
        H.settings.useKey('hsk.settings.u.' + s.uid);
      }
      u.$('#main').innerHTML = '<p class="muted">Đang nạp dữ liệu…</p>';
      return H.store.ready();
    }).then(function (ok) {
      if (!ok) u.toast('Trình duyệt chặn IndexedDB, tiến độ lưu tạm trong localStorage', 4000);
      if (H.store.migratedFrom) console.info('Đã nâng cấp dữ liệu từ phiên bản ' + H.store.migratedFrom + ', có bản sao tự động trong Cài đặt');
      if (sess.mode !== 'cloud') return;
      if (H.store.newerData) { syncDot({ state: 'paused', paused: true, pending: 0, error: '' }); return; }
      H.sync.on(syncDot);
      H.sync.on(function (st, changes) {
        if (!changes) return;
        var v = (location.hash.replace(/^#\/?/, '').split(/[/?]/)[0]) || 'home';
        if (changes.wiped || ((changes.settings || changes.cards || changes.log) && ['home', 'stats', 'settings'].indexOf(v) >= 0)) route();
      });
      if (sess.offline) { H.store.setTracking(true); syncDot({ state: 'offline', pending: 0, error: 'Chưa kết nối được tài khoản. Thay đổi sẽ gửi ở lần mở app có mạng.' }); return; }
      H.sync.start(H.cloud.api(), sess);
      // Lấy tiến độ mới nhất trước khi hiện trang, chờ tối đa 10 giây (mất mạng thì học tiếp bằng dữ liệu trên máy).
      // Hỏi gộp tiến độ cũ chỉ sau khi lần tải đầu xong hẳn.
      var first = H.sync.pull();
      after = first.then(function () { return offerLegacy(); }).then(function () { return H.sync.push(); });
      return timeout(first, 10000);
    }).then(function () {
      return H.db.init();
    }).then(function () {
      window.addEventListener('hashchange', route);
      route();
      return after;
    }).catch(function (e) { showError(e); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(window.HSK = window.HSK || {});
