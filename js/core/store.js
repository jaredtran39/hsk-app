// Lưu tiến độ trên máy: IndexedDB (thẻ SRS, nhật ký học, bản sửa, khóa-giá trị, bản ghi âm).
// Có phương án dự phòng bằng localStorage khi trình duyệt chặn IndexedDB.
//
// Từ bản có tài khoản (schema 2):
// - Mỗi tài khoản một kho riêng trên máy ("hsk-app-u-<uid>"); chế độ không tài khoản dùng kho "hsk-app" như trước.
// - Mỗi lần ghi bản ghi cần đồng bộ được đóng dấu thời gian _u và (khi đang đồng bộ) xếp vào hàng chờ gửi (outbox),
//   nên tắt mạng hay đóng trang giữa chừng cũng không mất thay đổi: lần mở sau sẽ gửi tiếp.
// - Khi mở kho, nếu cấu trúc dữ liệu cũ hơn bản app, chạy các bước nâng cấp trong js/core/schema.js,
//   có lưu bản sao tự động trước đó (kho "backups", xem và tải về ở Cài đặt).
(function (H) {
  'use strict';
  var BASE = 'hsk-app', VER = 3; // VER 2: thêm recs; VER 3: thêm outbox, meta, backups
  var STORES = { cards: 'id', log: null, overrides: 'key', kv: 'key', recs: 'id', outbox: 'k', meta: 'key', backups: 'id' };
  var SYNCED = ['cards', 'overrides', 'kv', 'log'];   // được đồng bộ lên tài khoản
  var USER_DATA = SYNCED;                              // được đưa vào file sao lưu
  var MAX_BACKUPS = 5;
  var ns = '', dbp = null, readyP = null, fallback = false, tracking = false, writeSubs = [], revN = 0;

  function dbName() { return ns ? BASE + '-u-' + ns : BASE; }
  function isSynced(n) { return SYNCED.indexOf(n) >= 0; }
  function keyOf(n, v) { return n === 'log' ? v.id : v[STORES[n]]; }
  function rev() { revN = (revN + 1) % 1000; return Date.now() * 1000 + revN; }
  function newLogId(t) { return Number(t).toString(36) + '-' + Math.random().toString(36).slice(2, 9); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function open() {
    if (dbp) return dbp;
    dbp = new Promise(function (resolve) {
      var req;
      try { req = indexedDB.open(dbName(), VER); } catch (e) { fallback = true; return resolve(null); }
      req.onupgradeneeded = function () {
        var db = req.result;
        Object.keys(STORES).forEach(function (n) {
          if (!db.objectStoreNames.contains(n)) {
            if (STORES[n]) db.createObjectStore(n, { keyPath: STORES[n] });
            else { var s = db.createObjectStore(n, { keyPath: 'seq', autoIncrement: true }); s.createIndex('t', 't'); }
          }
        });
        // Không bao giờ xóa kho cũ khi nâng cấp
      };
      req.onsuccess = function () {
        var db = req.result;
        // Bản app khác (tab khác) cần nâng cấp kho: đóng kết nối này để không chặn họ
        db.onversionchange = function () { try { db.close(); } catch (e) {} };
        resolve(db);
      };
      req.onerror = function () { fallback = true; resolve(null); };
      req.onblocked = function () { /* tab cũ đang giữ kho; chờ tab đó đóng */ };
    });
    return dbp;
  }

  // ---------- Dự phòng localStorage ----------
  var mem = null;
  function lsKey() { return 'hsk.fallback.v1' + (ns ? '.u.' + ns : ''); }
  function lsAll() { if (mem) return mem; try { return JSON.parse(localStorage.getItem(lsKey()) || '{}'); } catch (e) { mem = {}; return mem; } }
  function lsSave(o) { if (mem) { mem = o; return; } try { localStorage.setItem(lsKey(), JSON.stringify(o)); } catch (e) { mem = o; } }
  function lsStore(o, name) { if (!o[name]) o[name] = name === 'log' ? [] : {}; return o[name]; }
  function lsRows(name) { var x = lsAll()[name] || (name === 'log' ? [] : {}); return Array.isArray(x) ? x.slice() : Object.keys(x).map(function (k) { return x[k]; }); }
  function lsPut(o, name, v) {
    var s = lsStore(o, name);
    if (name === 'log') { var i = s.findIndex(function (r) { return r.id === v.id; }); if (i >= 0) s[i] = v; else s.push(v); }
    else s[v[STORES[name]]] = v;
  }
  function lsDel(o, name, key) {
    var s = lsStore(o, name);
    if (name === 'log') o.log = s.filter(function (r) { return r.id !== key; }); else delete s[key];
  }

  // ---------- Giao dịch IndexedDB ----------
  // names: một tên kho hoặc mảng tên. fn nhận kho (một) hoặc bảng {tên: kho} (nhiều); fn(null) khi đang dùng dự phòng.
  function tx(names, mode, fn) {
    return open().then(function (db) {
      if (!db) return fn(null);
      return new Promise(function (resolve, reject) {
        var t, res;
        try { t = db.transaction(names, mode); } catch (e) { return reject(e); }
        var st = Array.isArray(names) ? names.reduce(function (o, n) { o[n] = t.objectStore(n); return o; }, {}) : t.objectStore(names);
        try { Promise.resolve(fn(st)).then(function (r) { res = r; }); } catch (e) { try { t.abort(); } catch (x) {} return reject(e); }
        t.oncomplete = function () { resolve(res); };
        t.onerror = function () { reject(t.error); };
        t.onabort = function () { reject(t.error); };
      });
    });
  }
  function reqP(r) { return new Promise(function (res, rej) { r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; }); }
  function putRaw(s, name, v) { if (name === 'log' && v.seq == null) s.add(v); else s.put(v); }
  function obEntry(name, key, op, extra) { var e = { k: name + '|' + key, s: name, key: key, op: op, rev: rev(), u: Date.now() }; if (extra) e.e = extra; return e; }
  function emit(name) { writeSubs.forEach(function (f) { try { f(name); } catch (e) {} }); }

  // Ghi có theo dõi: đóng dấu _u và xếp vào outbox (khi đang đồng bộ)
  function write(name, vals, op) {
    var syn = isSynced(name), track = syn && tracking, now = Date.now();
    if (syn && op === 'put') vals.forEach(function (v) { v._u = now; if (name === 'log' && !v.id) v.id = newLogId(v.t || now); });
    var names = track ? [name, 'outbox'] : name;
    return tx(names, 'readwrite', function (st) {
      if (!st) {
        var o = lsAll();
        vals.forEach(function (v) {
          if (op === 'put') lsPut(o, name, v); else lsDel(o, name, v);
          if (track) lsPut(o, 'outbox', op === 'put' ? obEntry(name, keyOf(name, v), 'put', name === 'log' ? clone(v) : null) : obEntry(name, v, 'del'));
        });
        lsSave(o); return;
      }
      var s = track ? st[name] : st;
      vals.forEach(function (v) {
        if (op === 'put') putRaw(s, name, v); else s.delete(v);
        if (track) st.outbox.put(op === 'put' ? obEntry(name, keyOf(name, v), 'put', name === 'log' ? clone(v) : null) : obEntry(name, v, 'del'));
      });
    }).then(function () { if (syn) emit(name); });
  }

  var S = H.store = {
    SYNCED: SYNCED,
    // Chọn kho theo tài khoản. Gọi trước lần dùng đầu tiên.
    setNamespace: function (id) { if (dbp) throw new Error('Kho đã mở, không đổi tài khoản được'); ns = id || ''; },
    namespace: function () { return ns; },
    setTracking: function (on) { tracking = !!on; },
    onWrite: function (fn) { writeSubs.push(fn); },
    ready: function () {
      if (!readyP) readyP = open().then(function () { return migrate(); }).then(function () { return !fallback; });
      return readyP;
    },
    isFallback: function () { return fallback; },
    get: function (name, key) {
      return tx(name, 'readonly', function (st) {
        if (!st) { var x = lsAll()[name]; if (!x) return undefined; return name === 'log' ? x.find(function (r) { return r.id === key; }) : x[key]; }
        return reqP(st.get(key));
      });
    },
    put: function (name, val) { return write(name, [val], 'put').then(function () { return val; }); },
    putMany: function (name, vals) { return vals.length ? write(name, vals, 'put') : Promise.resolve(); },
    del: function (name, key) { return write(name, [key], 'del'); },
    all: function (name) {
      return tx(name, 'readonly', function (st) {
        if (!st) return lsRows(name);
        return reqP(st.getAll());
      });
    },
    log: function (entry) {
      entry.t = entry.t || Date.now();
      return write('log', [entry], 'put');
    },
    clear: function (name) {
      return tx(name, 'readwrite', function (st) {
        if (!st) { var o = lsAll(); delete o[name]; lsSave(o); return; }
        st.clear();
      });
    },

    // ---------- Thông tin nội bộ (không đồng bộ) ----------
    getMeta: function (k) { return S.get('meta', k).then(function (r) { return r ? r.v : undefined; }); },
    setMeta: function (k, v) {
      return tx('meta', 'readwrite', function (st) {
        if (!st) { var o = lsAll(); lsStore(o, 'meta')[k] = { key: k, v: v }; lsSave(o); return; }
        st.put({ key: k, v: v });
      });
    },

    // ---------- Dùng cho đồng bộ ----------
    outbox: function () { return S.all('outbox'); },
    // Bỏ mục khỏi hàng chờ khi dữ liệu tải về mới hơn thay đổi đang chờ
    outboxDrop: function (ks) {
      if (!ks.length) return Promise.resolve();
      return tx('outbox', 'readwrite', function (st) {
        if (!st) { var o = lsAll(), ob = lsStore(o, 'outbox'); ks.forEach(function (k) { delete ob[k]; }); lsSave(o); return; }
        ks.forEach(function (k) { st.delete(k); });
      });
    },
    // Bỏ các mục đã gửi xong, trừ mục bị ghi lại trong lúc đang gửi (rev khác)
    outboxDone: function (entries) {
      if (!entries.length) return Promise.resolve();
      return tx('outbox', 'readwrite', function (st) {
        if (!st) { var o = lsAll(), ob = lsStore(o, 'outbox'); entries.forEach(function (e) { if (ob[e.k] && ob[e.k].rev === e.rev) delete ob[e.k]; }); lsSave(o); return; }
        entries.forEach(function (e) {
          var r = st.get(e.k);
          r.onsuccess = function () { if (r.result && r.result.rev === e.rev) st.delete(e.k); };
        });
      });
    },
    // Ghi dữ liệu tải về: không đóng dấu lại, không xếp hàng gửi
    applyRemote: function (name, puts, dels) {
      if (!puts.length && !dels.length) return Promise.resolve();
      return tx(name, 'readwrite', function (st) {
        if (!st) { var o = lsAll(); puts.forEach(function (v) { lsPut(o, name, v); }); dels.forEach(function (k) { lsDel(o, name, k); }); lsSave(o); return; }
        puts.forEach(function (v) { putRaw(st, name, v); });
        dels.forEach(function (k) { st.delete(k); });
      });
    },
    // Xếp toàn bộ dữ liệu hiện có vào hàng chờ gửi (sau khi khôi phục file sao lưu hoặc gộp tiến độ cũ)
    markAll: function () {
      return SYNCED.reduce(function (p, n) {
        return p.then(function () { return S.all(n); }).then(function (rows) {
          if (!rows.length) return;
          return tx(['outbox'], 'readwrite', function (st) {
            var es = rows.map(function (r) { return obEntry(n, keyOf(n, r), 'put', n === 'log' ? clone(r) : null); });
            if (!st) { var o = lsAll(); es.forEach(function (e) { lsPut(o, 'outbox', e); }); lsSave(o); return; }
            es.forEach(function (e) { st.outbox.put(e); });
          });
        });
      }, Promise.resolve()).then(function () { emit('all'); });
    },
    clearUserData: function () {
      return USER_DATA.concat(['outbox', 'recs']).reduce(function (p, n) { return p.then(function () { return S.clear(n); }); }, Promise.resolve());
    },

    // ---------- Sao lưu ----------
    exportAll: function () {
      var out = { app: 'hsk-app', version: H.schema.CURRENT, exported: new Date().toISOString(), settings: H.settings.get() };
      return Promise.all(USER_DATA.map(function (n) { return S.all(n).then(function (rows) { out[n] = rows; }); })).then(function () { return out; });
    },
    // Khôi phục: thay toàn bộ dữ liệu hiện có bằng bản sao lưu. Bản sao lưu của bản app cũ được nâng cấp trước khi ghi.
    importAll: function (obj) {
      if (!obj || obj.app !== 'hsk-app' || !Array.isArray(obj.cards)) return Promise.reject(new Error('File không phải bản sao lưu của app này'));
      var from = obj.version || 1;
      if (from > H.schema.CURRENT) return Promise.reject(new Error('File sao lưu được tạo từ bản app mới hơn. Tải lại trang để cập nhật app rồi thử lại.'));
      var data = {};
      USER_DATA.forEach(function (n) {
        data[n] = (obj[n] || []).map(function (r) { return H.schema.upgradeRecord(n, r, from); }).filter(Boolean).map(function (r) { if (n === 'log') { r = Object.assign({}, r); delete r.seq; } return r; });
      });
      return USER_DATA.reduce(function (p, n) { return p.then(function () { return S.clear(n); }); }, Promise.resolve())
        .then(function () { return USER_DATA.reduce(function (p, n) { return p.then(function () { return S.applyRemote(n, data[n], []); }); }, Promise.resolve()); })
        .then(function () { if (obj.settings) H.settings.replace(obj.settings); })
        .then(function () { if (tracking) return S.markAll(); });
    },
    wipe: function () {
      return S.clearUserData().then(function () { try { localStorage.removeItem(lsKey()); } catch (e) {} H.settings.reset(); })
        .then(function () { return S.setMeta('schema', H.schema.CURRENT); });
    },
    // Bản sao tự động (trước khi nâng cấp dữ liệu, trước khi xóa theo yêu cầu từ máy khác...)
    snapshot: function (reason) {
      if (fallback) return Promise.resolve(null); // localStorage nhỏ, không giữ bản sao ở đây
      return S.exportAll().then(function (data) {
        var b = { id: 'b' + Date.now(), t: Date.now(), reason: reason, cards: data.cards.length, data: data };
        return S.put('backups', b).then(function () { return S.all('backups'); }).then(function (rows) {
          rows.sort(function (a, c) { return c.t - a.t; });
          return Promise.all(rows.slice(MAX_BACKUPS).map(function (r) { return S.del('backups', r.id); }));
        }).then(function () { return b; });
      });
    },
    backups: function () {
      return S.all('backups').then(function (rows) { return rows.sort(function (a, b) { return b.t - a.t; }); }).catch(function () { return []; });
    },
    // Đọc dữ liệu của kho khác trên máy (ví dụ kho "hsk-app" của chế độ không tài khoản). Không tạo kho mới nếu chưa có.
    readOtherDb: function (name) {
      return new Promise(function (resolve) {
        var req, created = false;
        try { req = indexedDB.open(name); } catch (e) { return resolve(null); }
        req.onupgradeneeded = function (ev) { if (ev.oldVersion === 0) { created = true; try { req.transaction.abort(); } catch (e) {} } };
        req.onerror = function () { resolve(null); };
        req.onsuccess = function () {
          var db = req.result;
          if (created) { db.close(); return resolve(null); }
          var out = {}, names = ['meta'].concat(USER_DATA).filter(function (n) { return db.objectStoreNames.contains(n); });
          if (!names.length) { db.close(); return resolve(null); }
          var t = db.transaction(names, 'readonly');
          names.forEach(function (n) { var r = t.objectStore(n).getAll(); r.onsuccess = function () { out[n] = r.result; }; });
          t.oncomplete = function () {
            db.close();
            var m = (out.meta || []).find(function (r) { return r.key === 'schema'; });
            out.schema = m ? m.v : 1;
            resolve(out);
          };
          t.onerror = function () { db.close(); resolve(null); };
        };
      });
    }
  };

  // ---------- Nâng cấp cấu trúc dữ liệu khi mở kho ----------
  function hasUserData() {
    return Promise.all(USER_DATA.map(function (n) { return S.all(n).then(function (r) { return r.length; }); }))
      .then(function (c) { return c.some(function (x) { return x > 0; }); });
  }
  function migrate() {
    var CUR = H.schema.CURRENT;
    return S.getMeta('schema').then(function (v) {
      if (v != null) return v;
      return hasUserData().then(function (has) { return has ? 1 : CUR; }); // kho cũ chưa ghi số phiên bản = schema 1
    }).then(function (from) {
      S.dataSchema = from;
      if (from > CUR) { S.newerData = true; return; } // dữ liệu do bản app mới hơn ghi: không đụng tới
      if (from === CUR) return S.setMeta('schema', CUR);
      return S.snapshot('Trước khi nâng cấp dữ liệu từ phiên bản ' + from + ' lên ' + CUR).then(function () {
        return USER_DATA.reduce(function (p, n) {
          return p.then(function () { return S.all(n); }).then(function (rows) {
            var puts = [], dels = [];
            rows.forEach(function (r) {
              var oldKey = n === 'log' ? null : r[STORES[n]];
              var up = H.schema.upgradeRecord(n, r, from);
              if (!up) { if (n === 'log') dels.push(r.seq); else dels.push(oldKey); return; }
              if (n !== 'log' && up[STORES[n]] !== oldKey) dels.push(oldKey);
              if (n === 'log' && up.seq == null) up.seq = r.seq;
              puts.push(up);
            });
            return S.applyRemote(n, puts, dels);
          });
        }, Promise.resolve());
      }).then(function () { S.migratedFrom = from; return S.setMeta('schema', CUR); });
    });
  }
})(window.HSK = window.HSK || {});
