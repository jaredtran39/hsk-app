// Tài khoản: đăng nhập Firebase (Email/Password), kiểm tra quyền dùng app, nạp thư viện Firebase khi cần.
// Không có cấu hình Firebase (js/config.js) hoặc mở bằng file:// thì app chạy như cũ, tiến độ chỉ lưu trên máy.
(function (H) {
  'use strict';
  var u = H.u;
  var SDK = ['vendor/firebase/firebase-app-compat.js', 'vendor/firebase/firebase-auth-compat.js', 'vendor/firebase/firebase-firestore-compat.js'];
  var LS_LAST = 'hsk.cloud.last', LS_OK = 'hsk.cloud.ok.', LS_PURGE = 'hsk.cloud.purge';
  // Số lệnh ghi mỗi lần gửi. Firestore cho tối đa 500 lệnh, nhưng luật bảo mật chỉ cho 20 lần tra exists() mỗi lô
  // (tài liệu Firebase nói lần tra cùng một tài liệu "có thể" được nhớ đệm). Thử lô lớn trước, bị từ chối thì chuyển về lô 20.
  var BATCH = 400, SAFE_BATCH = 20;

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }

  // Đổi mã lỗi Firebase sang câu tiếng Việt
  var MSG = {
    'auth/invalid-email': 'Email không hợp lệ.',
    'auth/missing-email': 'Hãy nhập email.',
    'auth/missing-password': 'Hãy nhập mật khẩu.',
    'auth/user-disabled': 'Tài khoản này đã bị khóa.',
    'auth/user-not-found': 'Sai email hoặc mật khẩu.',
    'auth/wrong-password': 'Sai email hoặc mật khẩu.',
    'auth/invalid-credential': 'Sai email hoặc mật khẩu.',
    'auth/invalid-login-credentials': 'Sai email hoặc mật khẩu.',
    'auth/too-many-requests': 'Thử sai quá nhiều lần. Đợi vài phút rồi thử lại, hoặc bấm Quên mật khẩu.',
    'auth/network-request-failed': 'Không kết nối được. Kiểm tra mạng rồi thử lại.',
    'auth/email-already-in-use': 'Email này đã có tài khoản. Hãy đăng nhập.',
    'auth/weak-password': 'Mật khẩu cần ít nhất 6 ký tự.',
    'auth/operation-not-allowed': 'Dự án Firebase chưa bật đăng nhập Email/Password (xem HUONG-DAN-CAI-DAT.md, bước 2).',
    'auth/invalid-api-key': 'Cấu hình Firebase trong js/config.js chưa đúng (apiKey).',
    'auth/api-key-not-valid.-please-pass-a-valid-api-key.': 'Cấu hình Firebase trong js/config.js chưa đúng (apiKey).',
    'auth/admin-restricted-operation': 'App đang để chế độ chỉ người được mời. Nhờ người quản lý tạo tài khoản cho bạn.',
    'permission-denied': 'Tài khoản chưa được cấp quyền dùng app.',
    'unavailable': 'Không kết nối được máy chủ. Tiến độ vẫn lưu trên máy và sẽ gửi khi có mạng.',
    'deadline-exceeded': 'Máy chủ phản hồi chậm. Sẽ thử lại sau.',
    'resource-exhausted': 'Đã dùng hết hạn mức miễn phí của Firebase trong ngày. Tiến độ vẫn lưu trên máy, ngày mai sẽ gửi tiếp.',
    'failed-precondition': 'Cơ sở dữ liệu Firestore chưa được tạo (xem HUONG-DAN-CAI-DAT.md, bước 3).',
    'not-found': 'Không tìm thấy cơ sở dữ liệu Firestore của dự án (xem HUONG-DAN-CAI-DAT.md, bước 3).'
  };
  function message(e) {
    if (!e) return 'Lỗi không rõ.';
    var c = e.code || '';
    return MSG[c] || MSG[c.replace(/^firestore\//, '')] || (e.message ? 'Lỗi: ' + e.message : String(e));
  }

  // ---------- Lớp làm việc với Firebase (dùng được cả trong trình duyệt và trong bộ kiểm thử Node) ----------
  function makeApi(firebase, cfg, appName) {
    var app = firebase.initializeApp(cfg.firebase, appName || '[DEFAULT]');
    var auth = app.auth(), db = app.firestore();
    var FV = firebase.firestore.FieldValue, TS = firebase.firestore.Timestamp;
    if (cfg.emulator) {
      auth.useEmulator(cfg.emulator.auth, { disableWarnings: true });
      db.useEmulator(cfg.emulator.firestoreHost, cfg.emulator.firestorePort);
    }
    try { db.settings({ ignoreUndefinedProperties: true, merge: true }); } catch (e) {}
    auth.languageCode = 'vi';
    function uref(uid) { return db.collection('users').doc(uid); }
    function ms(t) { return t && t.toMillis ? t.toMillis() : (t || 0); }
    function plain(snap) {
      var d = snap.data(), o = {};
      Object.keys(d).forEach(function (k) { o[k] = d[k] && d[k].toMillis ? d[k].toMillis() : d[k]; });
      return o;
    }
    var api = {
      firebase: firebase, auth: auth, db: db,
      onAuth: function (cb) { return auth.onAuthStateChanged(cb); },
      user: function () { return auth.currentUser; },
      signIn: function (email, pw) { return auth.signInWithEmailAndPassword(email.trim(), pw).then(function (c) { return c.user; }); },
      signUp: function (email, pw) { return auth.createUserWithEmailAndPassword(email.trim(), pw).then(function (c) { return c.user; }); },
      signOut: function () { return auth.signOut(); },
      resetPassword: function (email) { return auth.sendPasswordResetEmail(email.trim()); },
      // Email có trong danh sách được mời (collection "allowed") không
      allowed: function (email) {
        return db.collection('allowed').doc(String(email || '').toLowerCase()).get()
          .then(function (s) { return s.exists; })
          .catch(function (e) { if (e.code === 'permission-denied') return false; throw e; });
      },
      getUser: function (uid) { return uref(uid).get({ source: 'server' }).then(function (s) { return s.exists ? plain(s) : null; }); },
      setUser: function (uid, data) { return uref(uid).set(Object.assign({}, data, { _t: FV.serverTimestamp() }), { merge: true }); },
      // Lấy các tài liệu đổi sau mốc since (ms, theo giờ máy chủ). Trả về [{id, _t, ...}] theo thứ tự _t.
      pull: function (uid, coll, since, pageSize) {
        var out = [], n = pageSize || 1000;
        function page(after) {
          var q = uref(uid).collection(coll);
          if (since) q = q.where('_t', '>', TS.fromMillis(since));
          q = q.orderBy('_t').limit(n);
          if (after) q = q.startAfter(after);
          return q.get({ source: 'server' }).then(function (snap) {
            snap.docs.forEach(function (d) { var o = plain(d); o.id = d.id; out.push(o); });
            if (snap.docs.length === n) return page(snap.docs[snap.docs.length - 1]);
            return out;
          });
        }
        return page(null);
      },
      // ops: [{coll, id, data}] ghi đè tài liệu; [{coll:'logdays', id, add:[chuỗi], data}] nối nhật ký; [{user: data}] cập nhật tài liệu người dùng.
      // Gửi theo từng lô, gọi onBatch(chỉ số op cuối của lô) sau mỗi lô ghi xong.
      push: function (uid, ops, onBatch) {
        var i = 0;
        function next() {
          if (i >= ops.length) return Promise.resolve();
          var size = api.batchSize, b = db.batch(), end = Math.min(ops.length, i + size);
          for (var j = i; j < end; j++) {
            var op = ops[j], ts = FV.serverTimestamp();
            if (op.user) b.set(uref(uid), Object.assign({}, op.user, { _t: ts }), { merge: true });
            else if (op.add) b.set(uref(uid).collection(op.coll).doc(op.id), Object.assign({}, op.data || {}, { e: FV.arrayUnion.apply(null, op.add), _t: ts }), { merge: true });
            else b.set(uref(uid).collection(op.coll).doc(op.id), Object.assign({}, op.data, { _t: ts }));
          }
          return b.commit().then(function () { var last = end - 1; i = end; return onBatch ? onBatch(last) : null; }, function (e) {
            if (e && e.code === 'permission-denied' && end - i > SAFE_BATCH) { api.batchSize = SAFE_BATCH; return null; }
            throw e;
          }).then(next);
        }
        return next();
      },
      // Xóa toàn bộ tiến độ trên tài khoản và ghi mốc wipedAt để các máy khác biết mà xóa theo
      wipe: function (uid, colls) {
        return colls.reduce(function (p, c) {
          return p.then(function () {
            return uref(uid).collection(c).get({ source: 'server' }).then(function (snap) {
              var docs = snap.docs, k = 0;
              function del() {
                if (k >= docs.length) return Promise.resolve();
                var size = api.batchSize, b = db.batch(), part = docs.slice(k, k + size);
                part.forEach(function (d) { b.delete(d.ref); });
                return b.commit().then(function () { k += part.length; }, function (e) {
                  if (e && e.code === 'permission-denied' && part.length > SAFE_BATCH) { api.batchSize = SAFE_BATCH; return; }
                  throw e;
                }).then(del);
              }
              return del();
            });
          });
        }, Promise.resolve()).then(function () {
          return uref(uid).set({ wipedAt: FV.serverTimestamp(), _t: FV.serverTimestamp() }, { merge: true });
        });
      },
      ms: ms,
      batchSize: cfg.batchSize || BATCH
    };
    return api;
  }

  // ---------- Khởi động trong trình duyệt ----------
  var cfg = H.config || {}, api = null, session = null;

  function withTimeout(p, ms, onTimeout) {
    return new Promise(function (resolve, reject) {
      var done = false, t = setTimeout(function () { if (done) return; done = true; resolve(onTimeout()); }, ms);
      p.then(function (v) { if (!done) { done = true; clearTimeout(t); resolve(v); } }, function (e) { if (!done) { done = true; clearTimeout(t); reject(e); } });
    });
  }
  function loadSdk() {
    if (window.firebase && window.firebase.firestore) return Promise.resolve(window.firebase);
    return SDK.reduce(function (p, src) { return p.then(function () { return u.loadScript(src); }); }, Promise.resolve()).then(function () { return window.firebase; });
  }
  function waitAuth() {
    return new Promise(function (resolve) {
      var off = api.onAuth(function (user) { off(); resolve(user); });
    });
  }
  // Dọn kho trên máy của tài khoản vừa đăng xuất (làm trước khi mở bất kỳ kho nào)
  function purge() {
    var id = lsGet(LS_PURGE); if (!id) return Promise.resolve();
    lsSet(LS_PURGE, null);
    try { localStorage.removeItem('hsk.settings.u.' + id); localStorage.removeItem('hsk.fallback.v1.u.' + id); } catch (e) {}
    return new Promise(function (resolve) {
      try { var r = indexedDB.deleteDatabase('hsk-app-u-' + id); r.onsuccess = r.onerror = r.onblocked = function () { resolve(); }; } catch (e) { resolve(); }
    });
  }
  function screen(html) {
    document.body.classList.add('no-nav');
    u.$('#main').innerHTML = '<div class="card login-card">' + html + '</div>';
  }
  // Kiểm tra email có trong danh sách được mời. Mất mạng thì dùng kết quả lần trước.
  function checkAccess(user) {
    if (cfg.allowSignup) return Promise.resolve(true);
    return withTimeout(api.allowed(user.email), 8000, function () { return null; })
      .catch(function () { return null; })
      .then(function (ok) {
        if (ok === true) { lsSet(LS_OK + user.uid, '1'); return true; }
        if (ok === null && lsGet(LS_OK + user.uid)) return true;
        lsSet(LS_OK + user.uid, null);
        return new Promise(function () {
          screen('<h2>Chưa vào được</h2><p>' + (ok === false
            ? 'Tài khoản <b>' + u.esc(user.email) + '</b> đã đăng nhập nhưng chưa có trong danh sách được dùng app. Nhờ người quản lý app thêm email này (xem HUONG-DAN-CAI-DAT.md, bước 6).'
            : 'Cần có mạng để kiểm tra quyền dùng app lần đầu trên máy này.') + '</p>' +
            '<div class="row"><button class="btn primary" id="cl-retry">Thử lại</button><button class="btn" id="cl-out">Đăng xuất</button></div>');
          u.$('#cl-retry').onclick = function () { location.reload(); };
          u.$('#cl-out').onclick = function () { api.signOut().then(function () { location.reload(); }); };
        });
      });
  }

  // Trả về { mode: 'local' } hoặc { mode: 'cloud', uid, email, offline }
  function boot() {
    if (!cfg.firebase) return Promise.resolve({ mode: 'local' });
    if (location.protocol === 'file:') return Promise.resolve({ mode: 'local', reason: 'file' });
    return purge().then(loadSdk).then(function (firebase) {
      api = makeApi(firebase, cfg);
      return withTimeout(waitAuth(), 8000, function () { return undefined; });
    }, function () { return 'nosdk'; }).then(function (user) {
      var last = null; try { last = JSON.parse(lsGet(LS_LAST) || 'null'); } catch (e) {}
      if (user === 'nosdk' || user === undefined) {
        // Không nạp được thư viện hoặc Firebase chưa trả lời: dùng tài khoản lần trước, tạm không đồng bộ
        if (last && last.uid) return { uid: last.uid, email: last.email, offline: true };
        if (user === 'nosdk') return new Promise(function () { screen('<h2>Cần có mạng</h2><p>Lần đầu dùng app trên máy này cần có mạng để đăng nhập.</p><button class="btn primary" onclick="location.reload()">Thử lại</button>'); });
        return H.views.login.show(api, cfg);
      }
      if (user) return user;
      return H.views.login.show(api, cfg);
    }).then(function (user) {
      if (user.offline) return user;
      return checkAccess(user).then(function () { return user; });
    }).then(function (user) {
      document.body.classList.remove('no-nav');
      session = { mode: 'cloud', uid: user.uid, email: user.email, offline: !!user.offline };
      lsSet(LS_LAST, JSON.stringify({ uid: user.uid, email: user.email }));
      return session;
    });
  }

  // Đăng xuất: gửi nốt thay đổi, xóa dữ liệu tài khoản trên máy này rồi tải lại trang
  function signOut() {
    var flush = H.sync ? H.sync.flush() : Promise.resolve();
    return withTimeout(flush, 15000, function () { return null; }).catch(function () {}).then(function () {
      return H.store.outbox().then(function (ob) { return ob.length; }).catch(function () { return 0; });
    }).then(function (left) {
      if (!left) return true;
      return u.ask('Còn ' + left + ' thay đổi chưa gửi lên tài khoản (máy đang mất mạng?). Đăng xuất bây giờ sẽ mất các thay đổi này.', { ok: 'Vẫn đăng xuất', cancel: 'Ở lại', danger: true });
    }).then(function (go) {
      if (!go) return false;
      if (session) { lsSet(LS_PURGE, session.uid); lsSet(LS_OK + session.uid, null); }
      lsSet(LS_LAST, null);
      return (api ? api.signOut() : Promise.resolve()).catch(function () {}).then(function () { location.reload(); return true; });
    });
  }

  H.cloud = {
    makeApi: makeApi,
    message: message,
    boot: boot,
    signOut: signOut,
    api: function () { return api; },
    session: function () { return session; },
    enabled: function () { return !!(session && session.mode === 'cloud'); },
    resetPassword: function () { return session && api ? api.resetPassword(session.email) : Promise.reject(new Error('Chưa đăng nhập')); },
    BATCH: BATCH
  };
})(window.HSK = window.HSK || {});
