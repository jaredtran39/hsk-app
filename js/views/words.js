// Từ vựng: duyệt theo cấp, theo bài (CSV), theo bộ thủ; tìm kiếm; trang chi tiết từ
(function (H) {
  'use strict';
  var u = H.u;
  var POS = { n: 'danh từ', v: 'động từ', adj: 'tính từ', adv: 'phó từ', pron: 'đại từ', num: 'số từ', m: 'lượng từ', prep: 'giới từ',
    conj: 'liên từ', part: 'trợ từ', intj: 'thán từ', onom: 'tượng thanh', prefix: 'tiền tố', suffix: 'hậu tố', 'num-m': 'số lượng từ' };
  var PAGE = 150;

  function list(el, r) {
    var st = H.settings.get(), tab = r.query.tab || 'level', q = r.query.q || '';
    H.app.setTitle('Từ vựng');
    el.innerHTML =
      '<input type="search" id="q" placeholder="Tìm: 你好, ni hao, ni3hao3, xin chào, Hán Việt…" value="' + u.esc(q) + '" aria-label="Tìm từ">' +
      '<div class="tabs" style="margin-top:.6rem">' + [['level', 'Theo cấp'], ['lesson', 'Theo bài'], ['radical', 'Theo bộ thủ']].map(function (t) {
        return '<a class="chip' + (tab === t[0] ? ' on' : '') + '" href="#/words?tab=' + t[0] + '" style="display:inline-flex;align-items:center;text-decoration:none">' + t[1] + '</a>';
      }).join('') + '</div><div id="out"></div>';
    var out = u.$('#out', el), input = u.$('#q', el), timer;
    input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(draw, 150); });
    draw();
    function draw() {
      var q = input.value.trim();
      if (q) return renderList(out, H.db.search(q), 'Kết quả cho "' + q + '"');
      if (tab === 'lesson') return lessons(out);
      if (tab === 'radical') return byRadical(out);
      renderList(out, H.db.words(st.level), 'HSK ' + st.level + ' · ' + H.db.words(st.level).length + ' từ');
    }
  }
  function renderList(out, ws, head, shown) {
    shown = shown || PAGE;
    out.innerHTML = '<p class="small muted">' + u.esc(head) + '</p>' + (ws.length ? '<ul class="list card" style="padding:.25rem .75rem">' + ws.slice(0, shown).map(function (w) { return H.ui.wordRow(w); }).join('') + '</ul>' : H.ui.empty('Không tìm thấy từ nào. Thử gõ pinyin không dấu, âm Hán Việt hoặc nghĩa tiếng Việt.', 'dog')) +
      (ws.length > shown ? '<button class="btn block" id="more" style="margin-top:.5rem">Hiện thêm (' + (ws.length - shown) + ')</button>' : '');
    var more = u.$('#more', out); if (more) more.onclick = function () { renderList(out, ws, head, shown + PAGE); };
  }
  function lessons(out) {
    var names = H.db.lessonList(), map = H.db.lessons();
    out.innerHTML = '<div class="card"><h2>Gắn từ theo bài của sách</h2><p class="small">Chọn file CSV có hai cột <code>hanzi,lesson</code>, ví dụ <code>你好,Bài 1</code>. File chỉ đọc trên máy này.</p>' +
      '<input type="file" id="csv" accept=".csv,text/csv"><p class="small muted" id="csvmsg"></p></div>' +
      (names.length ? '<div class="chips" style="margin:.75rem 0">' + names.map(function (n) { return '<button class="chip" data-l="' + u.esc(n) + '">' + u.esc(n) + '</button>'; }).join('') + '</div><div id="lw"></div>' +
        '<button class="btn small" id="clr">Xóa toàn bộ gắn bài</button>' : '<p class="empty" style="margin-top:.75rem">Chưa có bài nào.</p>');
    u.$('#csv', out).onchange = function (ev) {
      var f = ev.target.files[0]; if (!f) return;
      u.readFile(f).then(function (txt) {
        var m = Object.assign({}, H.db.lessons()), ok = 0, miss = [];
        txt.replace(/^﻿/, '').split(/\r?\n/).forEach(function (line, i) {
          var p = line.split(/[,\t;]/).map(function (s) { return s.trim().replace(/^"|"$/g, ''); });
          if (!p[0] || (i === 0 && /hanzi/i.test(p[0]))) return;
          if (!H.db.wordsByHanzi(p[0]).length) { miss.push(p[0]); }
          var lesson = p[1] || 'Không tên';
          m[p[0]] = m[p[0]] || []; if (m[p[0]].indexOf(lesson) < 0) m[p[0]].push(lesson); ok++;
        });
        H.db.setLessons(m).then(function () {
          u.toast('Đã gắn ' + ok + ' dòng');
          lessons(out);
          if (miss.length) u.$('#csvmsg', out).textContent = miss.length + ' từ không có trong dữ liệu đã nạp: ' + miss.slice(0, 15).join(' ') + (miss.length > 15 ? '…' : '');
        });
      });
    };
    u.$$('[data-l]', out).forEach(function (b) {
      b.onclick = function () {
        u.$$('[data-l]', out).forEach(function (x) { x.classList.toggle('on', x === b); });
        var n = b.getAttribute('data-l'), ws = [];
        Object.keys(map).forEach(function (h) { if (map[h].indexOf(n) >= 0) ws = ws.concat(H.db.wordsByHanzi(h)); });
        renderList(u.$('#lw', out), ws, n + ' · ' + ws.length + ' từ có dữ liệu');
      };
    });
    var clr = u.$('#clr', out); if (clr) clr.onclick = function () { u.ask('Xóa toàn bộ gắn bài?', { ok: 'Xóa', danger: true }).then(function (yes) { if (yes) H.db.setLessons({}).then(function () { lessons(out); }); }); };
  }
  function byRadical(out) {
    var L = H.settings.get('level'), groups = {};
    H.db.words(L).forEach(function (w) {
      var c = H.db.char(Array.from(w.hanzi)[0]); var r = c && c.radical && c.radical.no;
      if (r) (groups[r] = groups[r] || []).push(w);
    });
    var keys = Object.keys(groups).map(Number).sort(function (a, b) { return a - b; });
    out.innerHTML = '<p class="small muted">Nhóm theo bộ thủ của chữ đầu tiên trong từ.</p><div class="chips">' + keys.map(function (k) {
      var r = H.db.radical(k); return '<button class="chip" data-r="' + k + '"><span class="hz">' + u.esc(r.char) + '</span> ' + u.esc(r.nameVi) + ' (' + groups[k].length + ')</button>';
    }).join('') + '</div><div id="rw" style="margin-top:.75rem"></div>';
    u.$$('[data-r]', out).forEach(function (b) {
      b.onclick = function () { u.$$('[data-r]', out).forEach(function (x) { x.classList.toggle('on', x === b); }); var r = H.db.radical(b.dataset.r); renderList(u.$('#rw', out), groups[b.dataset.r], 'Bộ ' + r.nameVi + ' (' + r.char + ')'); };
    });
  }

  // ---------- Chi tiết từ ----------
  function detail(el, key) {
    var w = H.db.word(key);
    if (!w) { el.innerHTML = '<p class="empty">Không tìm thấy từ.</p>'; return; }
    H.app.setTitle(w.hanzi);
    var chars = Array.from(w.hanzi);
    var lessonNames = H.db.lessons()[w.hanzi] || [];
    el.innerHTML =
      '<div class="card" style="text-align:center">' + (H.art && H.art.forWord(w) ? H.art.svg(H.art.forWord(w), 96) : '') + '<div class="big-hz">' + u.esc(H.ui.hz(w)) + '</div>' +
      (w.trad && w.trad !== w.hanzi ? '<div class="muted small">Phồn thể: <span class="hz">' + u.esc(H.settings.get('script') === 'traditional' ? w.hanzi : w.trad) + '</span></div>' : '') +
      '<div style="font-size:1.3rem">' + H.pinyin.html(w, { force: true }) + (w.pinyinAlt ? ' <span class="muted small">(cũng đọc ' + u.esc(w.pinyinAlt.join(', ')) + ')</span>' : '') + ' ' + H.ui.speakBtn(w.hanzi) + '</div>' +
      '<div style="margin-top:.4rem"><b>' + u.esc(w.hanViet || '') + '</b> ' + H.hanviet.label(w.hvMatch) + (w.hanViet ? H.ui.aiTag(w, 'hanViet') : '<span class="empty">chưa có âm Hán Việt</span>') + '</div></div>' +
      '<div class="card"><dl class="kv">' +
      '<dt>Nghĩa</dt><dd>' + H.ui.vi(w) + H.ui.aiTag(w, 'vi') + '</dd>' +
      '<dt>Tiếng Anh</dt><dd class="small">' + (w.en.length ? u.esc(w.en.join('; ')) : '<span class="empty">chưa có dữ liệu</span>') + ' <span class="muted">(' + (w.src.en === 'web' ? 'nguồn web, CC BY-SA' : 'CC-CEDICT') + ')</span></dd>' +
      '<dt>Từ loại</dt><dd>' + (w.pos.length ? w.pos.map(function (p) { return POS[p] || p; }).join(', ') : '<span class="empty">đề cương không ghi</span>') + (w.posMinor ? ' <span class="muted small">(phụ: ' + w.posMinor.map(function (p) { return POS[p] || p; }).join(', ') + ')</span>' : '') + '</dd>' +
      '<dt>Cấp</dt><dd>HSK ' + w.level['2025'] + ' (2025)' + (w.level['2021'] ? ' · cấp ' + w.level['2021'] + ' (2021)' : '') + '</dd>' +
      (lessonNames.length ? '<dt>Bài</dt><dd>' + u.esc(lessonNames.join(', ')) + '</dd>' : '') +
      '</dl><div id="wguide"></div><h3 style="margin-top:.75rem">Câu ví dụ</h3>' + (w.examples && w.examples.length ? w.examples.map(H.ui.example).join('') : '<p class="empty">chưa có dữ liệu</p>') +
      '<div class="row" style="margin-top:.75rem"><button class="btn small" id="learn">Thêm vào ôn tập</button><button class="btn small" id="ok">' + (w.verified ? 'Bỏ đánh dấu đã kiểm' : 'Đánh dấu đã kiểm') + '</button><button class="btn small" id="edit">Sửa</button>' +
      (H.deck.writable(w) ? '<a class="btn small" href="#/write/' + encodeURIComponent(w.hanzi) + '">Tập viết</a>' : '') + '</div><div id="form"></div></div>' +
      '<h2 style="margin:1rem 0 .5rem">Phân tích từng chữ</h2>' + chars.map(function (c) { return '<div class="card">' + H.ui.charAnalysis(H.db.char(c)) + '</div>'; }).join('');
    if (H.write && H.write.guide) H.write.guide(u.$('#wguide', el), w);
    u.$('#ok', el).onclick = function () { H.db.setOverride(w.key, { verified: !w.verified || null }).then(function () { detail(el, key); }); };
    u.$('#learn', el).onclick = function () {
      H.deck.load().then(function (cards) {
        var has = Object.keys(cards).some(function (k) { return cards[k].word === w.key; });
        if (has) return u.toast('Từ này đã có trong ôn tập');
        H.deck.introduce(w).then(function () { u.toast('Đã thêm, thẻ sẽ hiện ở phiên ôn tiếp theo'); });
      });
    };
    u.$('#edit', el).onclick = function () {
      var o = H.db.override(w.key) || {};
      u.$('#form', el).innerHTML = '<div style="margin-top:.75rem">' +
        '<label class="field"><span>Nghĩa tiếng Việt (ngăn bằng ;)</span><input type="text" id="f-vi" value="' + u.esc((o.vi || w.vi).join('; ')) + '"></label>' +
        '<label class="field"><span>Âm Hán Việt</span><input type="text" id="f-hv" value="' + u.esc(o.hanViet || w.hanViet || '') + '"></label>' +
        '<label class="field"><span>Nhãn khớp nghĩa</span><select id="f-m"><option value="">(để trống)</option>' + ['same', 'partial', 'trap'].map(function (m) { return '<option value="' + m + '"' + ((o.hvMatch || w.hvMatch) === m ? ' selected' : '') + '>' + H.hanviet.LABELS[m][0] + '</option>'; }).join('') + '</select></label>' +
        '<div class="row"><button class="btn primary" id="save">Lưu</button><button class="btn" id="undo">Về bản gốc</button></div></div>';
      u.$('#save', el).onclick = function () {
        var vi = u.$('#f-vi', el).value.split(';').map(function (s) { return s.trim(); }).filter(Boolean);
        H.db.setOverride(w.key, { vi: vi.length ? vi : null, hanViet: u.$('#f-hv', el).value.trim() || null, hvMatch: u.$('#f-m', el).value || null }).then(function () { u.toast('Đã lưu bản sửa của bạn'); detail(el, key); });
      };
      u.$('#undo', el).onclick = function () { H.db.setOverride(w.key, { vi: null, hanViet: null, hvMatch: null }).then(function () { detail(el, key); }); };
    };
  }

  H.views.words = {
    render: function (el, r) {
      if (r.name === 'word') return detail(el, r.args.join('/'));
      return list(el, r);
    }
  };
})(window.HSK = window.HSK || {});
