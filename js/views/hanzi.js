// Chữ Hán: danh sách theo cấp, trang chữ (phân tích, gia đình chữ, sửa câu gợi nhớ), 214 bộ thủ
(function (H) {
  'use strict';
  var u = H.u;
  function tiles(cs) {
    return '<div class="char-tiles">' + cs.map(function (c) {
      return '<a href="#/hanzi/' + encodeURIComponent(c.char) + '"><span class="hz">' + u.esc(c.char) + '</span><small>' + u.esc(c.hanViet[0] || '') + '</small></a>';
    }).join('') + '</div>';
  }
  function tabs(active) {
    return '<div class="tabs">' + [['hanzi', 'Chữ theo cấp'], ['hanzi/radicals', '214 bộ thủ']].map(function (t) {
      return '<a class="chip' + (active === t[0] ? ' on' : '') + '" href="#/' + t[0] + '" style="display:inline-flex;align-items:center;text-decoration:none">' + t[1] + '</a>';
    }).join('') + '</div>';
  }
  // Các chữ đã nạp có chứa thành phần này trong cấu tạo
  function containing(part) {
    return H.db.chars().concat(H.db.chars().length ? [] : []).filter(function (c) { return c.decomposition && Array.from(c.decomposition).indexOf(part) >= 0 && c.char !== part; });
  }

  function list(el) {
    var L = H.settings.get('level'), cs = H.db.chars(L);
    H.app.setTitle('Chữ Hán');
    el.innerHTML = tabs('hanzi') + '<p class="small muted">HSK ' + L + ': ' + cs.length + ' chữ nhận diện theo đề cương 2025. Chạm vào chữ để xem bộ thủ, cấu tạo, câu gợi nhớ.</p>' + tiles(cs);
  }

  function radicals(el) {
    H.app.setTitle('214 bộ thủ');
    var rs = H.db.radicals();
    el.innerHTML = tabs('hanzi/radicals') + '<p class="small muted">Tên Hán Việt, nghĩa và biến thể do AI soạn <span class="tag ai">AI – cần kiểm</span>. Số in đậm là số chữ HSK đã nạp có bộ này.</p>' +
      '<input type="search" id="rq" placeholder="Tìm bộ: thủy, 氵, nước…" aria-label="Tìm bộ thủ" style="margin-bottom:.6rem"><ul class="list card" id="rl" style="padding:.25rem .75rem"></ul>';
    function draw() {
      var q = u.fold(u.$('#rq', el).value.trim());
      u.$('#rl', el).innerHTML = rs.filter(function (r) {
        return !q || u.fold(r.nameVi).indexOf(q) >= 0 || u.fold(r.meaningVi).indexOf(q) >= 0 || r.char === q || r.variants.indexOf(q) >= 0 || String(r.no) === q;
      }).map(function (r) {
        var n = H.db.charsByRadical(r.no).length;
        return '<li><a class="item" href="#/radical/' + r.no + '"><span class="hz">' + u.esc(r.char) + '</span><span class="meta"><div>' + r.no + '. <b>' + u.esc(r.nameVi) + '</b> · ' + u.esc(r.meaningVi) + '</div><div class="small muted"><span class="hz">' + u.esc(r.variants.join(' ')) + '</span> ' + r.strokes + ' nét · ' + u.esc(r.pinyin) + '</div></span>' + (n ? '<b>' + n + '</b>' : '') + '</a></li>';
      }).join('');
    }
    u.$('#rq', el).addEventListener('input', draw); draw();
  }

  function radicalPage(el, no) {
    var r = H.db.radical(no);
    if (!r) { el.innerHTML = '<p class="empty">Không có bộ này.</p>'; return; }
    H.app.setTitle('Bộ ' + r.nameVi);
    var cs = H.db.charsByRadical(r.no).sort(function (a, b) { return (a.level['2025'] || 9) - (b.level['2025'] || 9); });
    var by = {}; cs.forEach(function (c) { (by[c.level['2025'] || '?'] = by[c.level['2025'] || '?'] || []).push(c); });
    el.innerHTML = '<div class="card"><div class="row"><span class="big-hz" style="font-size:3rem">' + u.esc(r.char) + '</span><div><h1 style="margin:0">Bộ ' + u.esc(r.nameVi) + '</h1>' +
      '<div>' + u.esc(r.meaningVi) + H.ui.aiTag({}, '') + '</div><div class="small muted">Số ' + r.no + ' · ' + r.strokes + ' nét · ' + u.esc(r.pinyin) + (r.variants.length ? ' · biến thể <span class="hz">' + u.esc(r.variants.join(' ')) + '</span>' : '') + '</div></div></div></div>' +
      (cs.length ? Object.keys(by).map(function (L) { return '<h2 style="margin:1rem 0 .5rem">HSK ' + L + '</h2>' + tiles(by[L]); }).join('') : '<p class="empty" style="margin-top:.75rem">Chưa có chữ HSK nào đã nạp thuộc bộ này.</p>');
  }

  function charPage(el, ch, query) {
    var c = H.db.char(ch);
    H.app.setTitle(ch);
    if (!c) {
      // Thành phần không phải chữ HSK đã nạp: hiện thông tin bộ (nếu là bộ) và các chữ chứa nó
      var rad = H.db.radicalByForm(ch), inside = containing(ch);
      el.innerHTML = '<div class="card"><div class="big-hz">' + u.esc(ch) + '</div>' +
        (rad ? '<p style="text-align:center">Dạng của bộ <a href="#/radical/' + rad.no + '">' + u.esc(rad.nameVi) + ' (' + u.esc(rad.char) + ')</a>: ' + u.esc(rad.meaningVi) + '</p>' : '<p class="empty" style="text-align:center">Thành phần này chưa có dữ liệu chi tiết.</p>') + '</div>' +
        (inside.length ? '<h2 style="margin:1rem 0 .5rem">Chữ HSK có thành phần này</h2>' + tiles(inside) : '');
      return;
    }
    var sameRad = c.radical && c.radical.no ? H.db.charsByRadical(c.radical.no).filter(function (x) { return x.char !== c.char; }) : [];
    var ph = c.etymology && c.etymology.phonetic, samePh = ph ? H.db.chars().filter(function (x) { return x.char !== c.char && x.etymology && x.etymology.phonetic === ph; }) : [];
    var inside = containing(c.char), words = H.db.wordsWithChar(c.char);
    el.innerHTML = '<div class="card">' + H.ui.charAnalysis(c, { noEdit: true }) +
      '<div class="row" style="margin-top:.6rem"><a class="btn small" href="#/write/' + encodeURIComponent(c.char) + '">Tập viết</a><button class="btn small" id="ok">' + (c.verified ? 'Bỏ đánh dấu đã kiểm' : 'Đánh dấu đã kiểm') + '</button><button class="btn small" id="edit">Sửa câu gợi nhớ, Hán Việt</button></div><div id="form"></div></div>' +
      '<div class="card"><h2>Gia đình chữ</h2>' +
      '<h3>Từ HSK có chữ này</h3>' + (words.length ? '<ul class="list">' + words.map(function (w) { return H.ui.wordRow(w); }).join('') + '</ul>' : '<p class="empty">chưa có</p>') +
      '<h3 style="margin-top:.75rem">Cùng bộ ' + u.esc(c.radical && c.radical.nameVi || '') + '</h3>' + (sameRad.length ? tiles(sameRad) : '<p class="empty">chưa có</p>') +
      (ph ? '<h3 style="margin-top:.75rem">Cùng phần gợi âm <span class="hz">' + u.esc(ph) + '</span></h3>' + (samePh.length ? tiles(samePh) : '<p class="empty">chưa có trong các chữ đã nạp</p>') : '') +
      (inside.length ? '<h3 style="margin-top:.75rem">Chữ chứa chữ này làm thành phần</h3>' + tiles(inside) : '') + '</div>';
    u.$('#ok', el).onclick = function () { H.db.setOverride(H.db.charKey(c.char), { verified: !c.verified || null }).then(function () { charPage(el, ch, {}); }); };
    var openEdit = function () {
      var o = H.db.override(H.db.charKey(c.char)) || {};
      u.$('#form', el).innerHTML = '<div style="margin-top:.75rem"><label class="field"><span>Câu gợi nhớ của bạn (để trống để dùng bản gốc)</span><textarea id="f-mn">' + u.esc(o.mnemonic || '') + '</textarea></label>' +
        '<p class="small muted">Gợi ý: một hình ảnh cụ thể, nhắc các thành phần và ghi chữ gốc trong ngoặc, ví dụ "Người (亻) tựa gốc cây (木)". Tối đa 25 từ.</p>' +
        '<label class="field"><span>Âm Hán Việt (nhiều âm ngăn bằng /)</span><input type="text" id="f-hv" value="' + u.esc(o.hanViet || '') + '" placeholder="' + u.esc(c.hanViet.join('/')) + '"></label>' +
        '<div class="row"><button class="btn primary" id="save">Lưu</button></div></div>';
      u.$('#save', el).onclick = function () {
        var mn = u.$('#f-mn', el).value.trim();
        var hv = u.$('#f-hv', el).value.trim() || null;
        var go = function () { H.db.setOverride(H.db.charKey(c.char), { mnemonic: mn || null, hanViet: hv }).then(function () { u.toast('Đã lưu bản của bạn'); charPage(el, ch, {}); }); };
        if (mn && mn.split(/\s+/).length > 25) u.ask('Câu gợi nhớ dài hơn 25 từ. Vẫn lưu?', { ok: 'Vẫn lưu' }).then(function (yes) { if (yes) go(); });
        else go();
      };
    };
    u.$('#edit', el).onclick = openEdit;
    if (query && query.edit) openEdit();
  }

  H.views.hanzi = {
    render: function (el, r) {
      if (r.name === 'radical') return radicalPage(el, r.args[0]);
      if (r.name === 'radicals' || r.args[0] === 'radicals') return radicals(el);
      if (r.args[0]) return charPage(el, r.args[0], r.query);
      return list(el);
    }
  };
})(window.HSK = window.HSK || {});
