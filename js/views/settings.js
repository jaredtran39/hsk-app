// Cài đặt, sao lưu và khôi phục, xóa dữ liệu
(function (H) {
  'use strict';
  var u = H.u;
  function sel(id, val, opts) {
    return '<select id="' + id + '">' + opts.map(function (o) { return '<option value="' + u.esc(o[0]) + '"' + (String(val) === String(o[0]) ? ' selected' : '') + (o[2] ? ' disabled' : '') + '>' + u.esc(o[1]) + '</option>'; }).join('') + '</select>';
  }
  // Thẻ "Ứng dụng": cài PWA, tải toàn bộ để dùng offline, dung lượng đã dùng
  function appCard(el) {
    var box = u.$('#appbox', el); if (!box) return;
    var P = H.pwa, why = P.whyNot();
    if (why) {
      box.innerHTML = '<p class="small">' + (why === 'file'
        ? 'Bạn đang mở trực tiếp file index.html. Mọi phần học vẫn chạy offline. Muốn cài thành app trên máy hoặc điện thoại, cần mở app qua địa chỉ http://localhost (lệnh python -m http.server trong thư mục app) hoặc đưa thư mục lên một trang https như GitHub Pages.'
        : why === 'insecure' ? 'Trang đang chạy qua http không bảo mật, trình duyệt không cho cài app. Hãy mở qua https hoặc http://localhost.'
        : 'Trình duyệt này không hỗ trợ cài app dạng PWA.') + '</p>';
      return;
    }
    var st = P.standalone();
    box.innerHTML =
      '<p class="small">' + (st ? 'Bạn đang dùng bản đã cài.' : 'Có thể cài app lên màn hình chính để mở nhanh và học khi mất mạng.') + '</p>' +
      '<div class="row">' + (!st && P.canPrompt() ? '<button class="btn primary" id="inst">Cài lên máy</button>' : '') +
      '<button class="btn" id="offall">Tải toàn bộ dữ liệu để dùng offline</button></div>' +
      (!st && !P.canPrompt() ? '<p class="small muted">' + (P.ios() ? 'Trên iPhone, iPad: mở bằng Safari, bấm nút Chia sẻ rồi chọn "Thêm vào MH chính".' : 'Nếu không thấy nút Cài, mở menu của trình duyệt và chọn "Cài đặt ứng dụng" hoặc "Thêm vào màn hình chính".') + '</p>' : '') +
      '<div id="offprog" class="small" style="min-height:1.4em"></div><p class="small muted" id="usage"></p>';
    var ib = u.$('#inst', box); if (ib) ib.onclick = function () { P.prompt().then(function () { appCard(el); }); };
    u.$('#offall', box).onclick = function () {
      var b = this, pg = u.$('#offprog', box); b.disabled = true; pg.textContent = 'Đang chuẩn bị…';
      P.persist();
      P.cacheAll(function (p) { pg.textContent = p.finished ? ('Xong: ' + (p.total - p.failed) + '/' + p.total + ' file đã có trên máy' + (p.failed ? ', ' + p.failed + ' file lỗi, thử lại sau.' : '.')) : ('Đang tải ' + p.done + '/' + p.total + ' file…'); })
        .then(function () { b.disabled = false; usage(); })
        .catch(function () { b.disabled = false; pg.textContent = 'Chưa tải được. App cần được cài và mở lại một lần trước.'; });
    };
    function usage() {
      P.usage().then(function (e) { var x = u.$('#usage', box); if (x && e && e.usage != null) x.textContent = 'Đang dùng khoảng ' + (e.usage / 1048576).toFixed(1) + ' MB bộ nhớ trình duyệt.'; });
    }
    usage();
  }
  var offSync = null;
  function ago(t) {
    if (!t) return 'chưa';
    var m = Math.round((Date.now() - t) / 60000);
    return m < 1 ? 'vừa xong' : m < 60 ? m + ' phút trước' : new Date(t).toLocaleString('vi-VN');
  }
  // Thẻ "Tài khoản": email, trạng thái đồng bộ, đổi mật khẩu, đăng xuất, gộp tiến độ cũ
  function accountCard(el) {
    var box = u.$('#accbox', el); if (!box) return;
    var sess = H.cloud && H.cloud.session();
    if (!sess) {
      var why = H.config && H.config.firebase && location.protocol === 'file:';
      box.innerHTML = '<p class="small">' + (why ? 'Bạn đang mở trực tiếp file index.html nên app chạy không tài khoản, tiến độ chỉ lưu trên trình duyệt này. Mở app qua trang GitHub Pages để đăng nhập.'
        : 'App đang chạy không tài khoản: tiến độ chỉ lưu trên trình duyệt này. Muốn lưu theo tài khoản và học trên nhiều máy, xem HUONG-DAN-CAI-DAT.md.') + '</p>';
      return;
    }
    var st = H.sync.status();
    var line = { ok: 'Đã đồng bộ', pending: 'Có ' + st.pending + ' thay đổi chờ gửi', syncing: 'Đang đồng bộ…', offline: 'Mất mạng. Tiến độ vẫn lưu trên máy và sẽ gửi khi có mạng' + (st.pending ? ' (' + st.pending + ' thay đổi chờ)' : ''), error: 'Lỗi đồng bộ', paused: 'Tạm dừng đồng bộ', idle: 'Chưa đồng bộ' }[st.state] || '';
    box.innerHTML = '<p>Đang dùng tài khoản <b>' + u.esc(sess.email || '') + '</b></p>' +
      '<p class="small">' + u.esc(line) + '. Lần đồng bộ gần nhất: ' + ago(st.lastSync) + '.</p>' +
      (st.error ? '<p class="small" style="color:var(--bad)">' + u.esc(st.error) + '</p>' : '') +
      '<div class="row"><button class="btn" id="syncnow">Đồng bộ ngay</button><button class="btn" id="pwreset">Đổi mật khẩu</button><button class="btn" id="signout">Đăng xuất</button></div>' +
      '<div id="legacybox"></div>';
    u.$('#syncnow', box).onclick = function () { var b = this; b.disabled = true; H.sync.now().then(function (s) { u.toast(s.state === 'ok' ? 'Đã đồng bộ' : (s.error || 'Chưa đồng bộ xong'), 3000); accountCard(el); }); };
    u.$('#pwreset', box).onclick = function () {
      H.cloud.resetPassword().then(function () { u.toast('Đã gửi thư đổi mật khẩu tới ' + sess.email + '. Xem cả mục thư rác.', 4000); }, function (e) { u.toast(H.cloud.message(e), 4000); });
    };
    u.$('#signout', box).onclick = function () {
      u.ask('Đăng xuất khỏi ' + sess.email + '? Tiến độ đã lưu trên tài khoản, lần sau đăng nhập lại là học tiếp. Dữ liệu của tài khoản trên máy này sẽ được dọn.', { ok: 'Đăng xuất' }).then(function (yes) { if (yes) H.cloud.signOut(); });
    };
    H.store.getMeta('legacyChecked').then(function (v) {
      if (v !== 'later') return;
      return H.sync.legacyInfo().then(function (d) {
        var lb = u.$('#legacybox', box); if (!d || !lb) return;
        lb.innerHTML = '<p class="small" style="margin-top:.6rem">Trên máy này còn tiến độ học từ trước khi dùng tài khoản (' + d.cards.length + ' thẻ).</p><button class="btn small" id="legmerge">Gộp vào tài khoản</button>';
        u.$('#legmerge', lb).onclick = function () {
          this.disabled = true;
          H.sync.mergeLegacy(d).then(function (n) { H.deck.reset(); return H.store.setMeta('legacyChecked', 'merged').then(function () { u.toast('Đã gộp ' + n + ' thẻ', 3000); accountCard(el); }); });
        };
      });
    });
  }
  // Bản sao tự động (tạo trước khi nâng cấp dữ liệu hoặc trước khi xóa theo lệnh từ máy khác)
  function backupsCard(el) {
    var box = u.$('#bkbox', el); if (!box) return;
    H.store.backups().then(function (rows) {
      if (!rows.length) { box.innerHTML = ''; return; }
      box.innerHTML = '<p class="small" style="margin-top:.75rem">Bản sao tự động trên máy này (giữ 5 bản gần nhất):</p><ul class="small">' + rows.map(function (b) {
        return '<li>' + u.esc(new Date(b.t).toLocaleString('vi-VN')) + ' · ' + b.cards + ' thẻ · ' + u.esc(b.reason || '') + ' <button class="btn small" data-bk="' + u.esc(b.id) + '">Tải về</button></li>';
      }).join('') + '</ul><p class="small muted">Muốn quay lại một bản sao: tải về rồi dùng nút Khôi phục từ file.</p>';
      u.$$('[data-bk]', box).forEach(function (b) {
        b.onclick = function () { var r = rows.find(function (x) { return x.id === b.getAttribute('data-bk'); }); u.download('hsk-ban-sao-tu-dong-' + u.today(new Date(r.t)) + '.json', JSON.stringify(r.data)); };
      });
    });
  }
  function render(el) {
    H.app.setTitle('Cài đặt');
    var s = H.settings.get(), built = H.db.builtLevels(s.standard);
    var levels = [1, 2, 3, 4, 5, 6, 7].map(function (L) { return [L, 'HSK ' + (L === 7 ? '7–9' : L) + (built.indexOf(L) < 0 ? ' (chưa có dữ liệu)' : ''), built.indexOf(L) < 0]; });
    var voices = H.tts.zhVoices();
    var cloud = H.cloud && H.cloud.enabled();
    el.innerHTML =
      '<div class="card" id="acccard"><h2>Tài khoản</h2><div id="accbox"></div></div>' +
      '<div class="card"><h2>Học</h2>' +
      '<label class="field"><span>Tài liệu chuẩn</span>' + sel('standard', s.standard, [['2025', 'Đề cương HSK 2025 (新版HSK考试大纲)'], ['2021', 'GF 0025-2021 (chưa có dữ liệu)', true]]) + '</label>' +
      '<label class="field"><span>Cấp mục tiêu</span>' + sel('level', s.level, levels) + '</label>' +
      '<div class="grid grid-2"><label class="field"><span>Từ mới mỗi ngày</span><input type="number" id="newPerDay" min="0" max="100" value="' + s.newPerDay + '"></label>' +
      '<label class="field"><span>Lượt ôn tối đa mỗi ngày</span><input type="number" id="reviewsPerDay" min="10" max="2000" value="' + s.reviewsPerDay + '"></label>' +
      '<label class="field"><span>Thời gian học mặc định (phút, 1–120)</span><input type="number" id="sessionMinutes" min="1" max="120" value="' + s.sessionMinutes + '"></label>' +
      '<label class="field"><span>Ngưỡng vào Sổ tay lỗi (số lần quên)</span><input type="number" id="mistakeThreshold" min="2" max="50" value="' + s.mistakeThreshold + '"></label></div>' +
      '<p class="small muted" style="margin-bottom:.2rem">Loại thẻ</p>' + H.deck.TYPES.map(function (t) {
        return '<label class="check"><input type="checkbox" data-ct="' + t + '"' + (s.cardTypes[t] ? ' checked' : '') + '> ' + H.deck.TYPE_NAME[t] + '</label>';
      }).join('') + '<p class="small muted">Thay đổi loại thẻ áp dụng cho từ học mới từ nay.</p></div>' +

      '<div class="card"><h2>Hiển thị</h2>' +
      '<label class="field"><span>Chữ</span>' + sel('script', s.script, [['simplified', 'Giản thể'], ['traditional', 'Phồn thể']]) + '</label>' +
      '<label class="field"><span>Kiểu pinyin</span>' + sel('pinyinStyle', s.pinyinStyle, [['mark', 'Dấu thanh (nǐ hǎo)'], ['number', 'Số thanh (ni3 hao3)'], ['hidden', 'Ẩn']]) + '</label>' +
      '<label class="check"><input type="checkbox" id="sandhi"' + (s.sandhi ? ' checked' : '') + '> Hiện biến điệu khi đọc (一, 不, 3+3), gạch chân chấm</label>' +
      '<p class="small muted">Màu thanh (để trống là màu mặc định)</p><div class="grid grid-4" style="grid-template-columns:repeat(5,1fr)">' + ['t1', 't2', 't3', 't4', 't5'].map(function (t, i) {
        return '<label class="small" style="text-align:center"><span class="' + t + '">' + (i < 4 ? 'Thanh ' + (i + 1) : 'Nhẹ') + '</span><input type="color" data-tc="' + t + '" value="' + (s.toneColors[t] || getComputedStyle(document.documentElement).getPropertyValue('--' + t).trim() || '#888888') + '" style="width:100%;min-height:44px"></label>';
      }).join('') + '</div><button class="btn small" id="tcreset" style="margin-top:.4rem">Màu thanh mặc định</button>' +
      '<label class="field" style="margin-top:.75rem"><span>Giao diện</span>' + sel('theme', s.theme, [['auto', 'Theo hệ thống'], ['light', 'Sáng'], ['dark', 'Tối']]) + '</label>' +
      '<label class="check"><input type="checkbox" id="writeGuide"' + (s.writeGuide !== false ? ' checked' : '') + '> Hiện hướng dẫn viết (thứ tự nét, tô thử) khi học từ mới</label>' +
      '<label class="check"><input type="checkbox" id="bgMotion"' + (s.bgMotion !== false ? ' checked' : '') + '> Nền chuyển động nhẹ (mây trôi, lá rơi). Tự dừng nếu máy bật chế độ giảm chuyển động.</label>' +
      '<label class="field"><span>Cỡ chữ Hán: <b id="hsv">' + s.hanziSize + '</b> px</span><input type="range" id="hanziSize" min="40" max="120" step="4" value="' + s.hanziSize + '" style="width:100%;min-height:44px"></label>' +
      '<div class="big-hz" id="hsdemo">你好</div></div>' +

      '<div class="card"><h2>Giọng đọc</h2>' +
      (voices.length ? '<label class="field"><span>Giọng tiếng Trung</span>' + sel('voice', s.voice, [['', 'Tự chọn (ưu tiên giọng chạy offline)']].concat(voices.map(function (v) { return [v.voiceURI, v.name + ' · ' + v.lang + (v.localService ? '' : ' · cần mạng')]; }))) + '</label>' :
        '<div class="notice">Chưa thấy giọng tiếng Trung. Cách cài:<br>Windows: Cài đặt > Thời gian và ngôn ngữ > Ngôn ngữ, thêm Tiếng Trung (giản thể), tải gói giọng nói, rồi khởi động lại trình duyệt.<br>Android: Cài đặt > Hệ thống > Ngôn ngữ > Chuyển văn bản thành giọng nói, tải dữ liệu tiếng Trung cho Google.<br>iOS: Cài đặt > Trợ năng > Nội dung được đọc > Giọng nói, tải giọng Tiếng Trung.<br>macOS: Cài đặt hệ thống > Trợ năng > Nội dung được đọc > Giọng hệ thống, thêm giọng Trung.</div>') +
      '<label class="field"><span>Tốc độ: <b id="rv">' + s.rate + '</b>×</span><input type="range" id="rate" min="0.6" max="1.2" step="0.05" value="' + s.rate + '" style="width:100%;min-height:44px"></label>' +
      '<button class="btn small" data-speak="你好，我是学生。">Nghe thử 你好，我是学生。</button></div>' +

      '<div class="card" id="appcard"><h2>Ứng dụng và dùng offline</h2><div id="appbox"></div></div>' +

      '<div class="card"><h2>Sao lưu và khôi phục</h2><p class="small">' + (cloud ? 'Tiến độ lưu theo tài khoản và trên máy này. File sao lưu là bản riêng để bạn tự giữ.' : 'Tiến độ chỉ lưu trên trình duyệt này. Nên xuất file sao lưu định kỳ.') + '</p>' +
      '<div class="row"><button class="btn" id="exp">Xuất file sao lưu (.json)</button><button class="btn" id="expcopy">Chép bản sao lưu</button><label class="btn" style="position:relative">Khôi phục từ file<input type="file" id="imp" accept=".json,application/json" style="position:absolute;inset:0;opacity:0;cursor:pointer"></label></div>' +
      '<p class="small muted" id="storeinfo"></p><div id="bkbox"></div></div>' +

      '<div class="card"><h2>Xóa dữ liệu</h2><p class="small">' + (cloud ? 'Xóa toàn bộ tiến độ, bản sửa, gắn bài và cài đặt của tài khoản này, trên mọi máy đang đăng nhập. Cần có mạng. Không hoàn tác được, trừ khi bạn đã xuất file sao lưu.' : 'Xóa toàn bộ tiến độ, bản sửa, gắn bài và cài đặt trên trình duyệt này. Không hoàn tác được.') + '</p><button class="btn" id="wipe" style="border-color:var(--bad);color:var(--bad)">Xóa toàn bộ dữ liệu</button></div>' +
      '<p class="small muted">Dữ liệu build ngày ' + u.esc((H.data.meta.built || '').slice(0, 10)) + '. Nguồn và giấy phép: xem README.md và thư mục licenses/.</p>';

    var num = function (id) { u.$('#' + id, el).onchange = function () { var v = Number(this.value); if (isNaN(v)) return; if (this.min !== '' && v < Number(this.min)) v = Number(this.min); if (this.max !== '' && v > Number(this.max)) v = Number(this.max); this.value = v; H.settings.set(id, v); }; };
    ['newPerDay', 'reviewsPerDay', 'sessionMinutes', 'mistakeThreshold'].forEach(num);
    ['standard', 'script', 'pinyinStyle', 'theme', 'voice'].forEach(function (id) { var x = u.$('#' + id, el); if (x) x.onchange = function () { H.settings.set(id, this.value); }; });
    u.$('#level', el).onchange = function () { var L = Number(this.value); H.settings.set('level', L); H.db.loadUpTo(L).then(function () { u.toast('Đã chuyển sang HSK ' + L); }); };
    u.$('#sandhi', el).onchange = function () { H.settings.set('sandhi', this.checked); };
    u.$('#writeGuide', el).onchange = function () { H.settings.set('writeGuide', this.checked); };
    u.$('#bgMotion', el).onchange = function () { H.settings.set('bgMotion', this.checked); };
    u.$$('[data-ct]', el).forEach(function (b) { b.onchange = function () { var ct = Object.assign({}, H.settings.get('cardTypes')); ct[b.dataset.ct] = b.checked; H.settings.set('cardTypes', ct); }; });
    u.$$('[data-tc]', el).forEach(function (b) { b.oninput = function () { var tc = Object.assign({}, H.settings.get('toneColors')); tc[b.dataset.tc] = b.value; H.settings.set('toneColors', tc); }; });
    u.$('#tcreset', el).onclick = function () { H.settings.set('toneColors', { t1: '', t2: '', t3: '', t4: '', t5: '' }); render(el); };
    u.$('#hanziSize', el).oninput = function () { u.$('#hsv', el).textContent = this.value; H.settings.set('hanziSize', Number(this.value)); };
    u.$('#rate', el).oninput = function () { u.$('#rv', el).textContent = this.value; H.settings.set('rate', Number(this.value)); };
    u.$('#exp', el).onclick = function () {
      H.store.exportAll().then(function (o) { u.download('hsk-sao-luu-' + u.today() + '.json', JSON.stringify(o)); u.toast('Đã xuất ' + o.cards.length + ' thẻ'); });
    };
    var cp = u.$('#expcopy', el); if (cp) cp.onclick = function () {
      H.store.exportAll().then(function (o) {
        var txt = JSON.stringify(o);
        return navigator.clipboard.writeText(txt).then(function () { u.toast('Đã chép ' + o.cards.length + ' thẻ vào bộ nhớ tạm. Dán vào một file .json để lưu.', 3500); });
      }).catch(function () { u.toast('Trình duyệt không cho chép. Dùng nút Xuất file.', 3500); });
    };
    u.$('#imp', el).onchange = function (ev) {
      var f = ev.target.files[0]; if (!f) return;
      u.readFile(f).then(function (txt) {
        var o; try { o = JSON.parse(txt); } catch (e) { return u.toast('File không đọc được'); }
        u.ask('Khôi phục sẽ thay toàn bộ tiến độ hiện tại' + (cloud ? ' của tài khoản (trên mọi máy)' : '') + ' bằng dữ liệu trong file (' + ((o.cards || []).length) + ' thẻ). Tiếp tục?', { ok: 'Khôi phục' }).then(function (yes) {
          if (!yes) return;
          if (o && o.version > H.schema.CURRENT) return u.toast('File sao lưu được tạo từ bản app mới hơn. Tải lại trang để cập nhật app rồi thử lại.', 4000);
          var pre = cloud ? (navigator.onLine === false ? Promise.reject(new Error('Cần có mạng để khôi phục vào tài khoản.')) : H.store.snapshot('Trước khi khôi phục từ file').then(function () { return H.sync.wipeRemote(); })) : Promise.resolve();
          pre.then(function () { return H.store.importAll(o); }).then(function () { H.deck.reset(); return H.db.reloadOverrides(); })
            .then(function () { return cloud ? H.sync.push() : null; })
            .then(function () { u.toast('Đã khôi phục'); render(el); }).catch(function (e) { u.toast(cloud ? H.cloud.message(e) : e.message, 4000); });
        });
      });
    };
    u.$('#wipe', el).onclick = function () {
      u.ask('Xóa toàn bộ tiến độ và cài đặt? Không hoàn tác được.', { input: 'XOA', ok: 'Xóa hết', danger: true }).then(function (yes) {
        if (!yes) return u.toast('Đã hủy');
        var pre = cloud ? (navigator.onLine === false ? Promise.reject(new Error('Cần có mạng để xóa dữ liệu trên tài khoản.')) : H.store.snapshot('Trước khi xóa toàn bộ dữ liệu').then(function () { return H.sync.wipeRemote(); })) : Promise.resolve();
        pre.then(function () { return H.store.wipe(); }).then(function () { H.deck.reset(); return H.db.reloadOverrides(); })
          .then(function () { return cloud ? H.sync.push() : null; })
          .then(function () { u.toast('Đã xóa dữ liệu'); render(el); }).catch(function (e) { u.toast(cloud ? H.cloud.message(e) : e.message, 4000); });
      });
    };
    appCard(el); H.pwa.onChange(function () { if (document.body.contains(el)) appCard(el); });
    accountCard(el); backupsCard(el);
    if (offSync) offSync();
    var off = offSync = cloud ? H.sync.on(function (st, ch) { if (!ch && document.body.contains(el) && !el.querySelector('#syncnow:disabled')) accountCard(el); }) : null;
    return function () { if (off) off(); offSync = null; };
    H.deck.stats().then(function (st) { var x = u.$('#storeinfo', el); if (x) x.textContent = 'Đang lưu ' + st.cards.length + ' thẻ' + (H.store.isFallback() ? ' (chế độ dự phòng localStorage)' : ' trong IndexedDB') + '.'; });
  }
  H.views.settings = { render: render };
})(window.HSK = window.HSK || {});
