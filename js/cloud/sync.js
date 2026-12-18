// Đồng bộ tiến độ giữa máy và tài khoản (Firestore).
// - Máy luôn là nơi ghi trước (học offline được). Thay đổi nằm trong hàng chờ (outbox) tới khi gửi xong.
// - Tải về theo mốc thời gian máy chủ (_t) nên không phụ thuộc giờ trên máy.
// - Gộp: bản ghi nào sửa sau (theo _u) thắng. Nhật ký học gộp theo mã từng dòng, không mất dòng nào.
// - Bản ghi do bản app cũ hơn ghi được nâng cấp bằng js/core/schema.js khi tải về.
// - Tài khoản có dữ liệu từ bản app mới hơn: tạm dừng đồng bộ, nhắc tải lại trang để cập nhật app.
(function (H) {
  'use strict';
  var COLLS = ['cards', 'overrides', 'kv'];        // mỗi bản ghi một tài liệu
  var WIPE_COLLS = COLLS.concat(['logdays']);
  var PUSH_DELAY = 4000, PULL_EVERY = 120000, PULL_MIN_GAP = 30000;
  var api = null, uid = null, email = '', S = H.store;
  var st = { state: 'idle', pending: 0, lastSync: 0, error: '', paused: false, online: true };
  var subs = [], pushTimer = null, pushing = null, pulling = null, lastPull = 0, started = false;

  function emit() { subs.forEach(function (f) { try { f(st); } catch (e) {} }); }
  function set(p) { Object.assign(st, p); emit(); }
  function enc(k) { return encodeURIComponent(k); }
  function dayOf(t) { return new Date(t).toISOString().slice(0, 10); } // ngày theo giờ UTC, chỉ để chia tài liệu
  function nav() { return typeof navigator === 'undefined' || navigator.onLine !== false; }
  function fail(e) {
    var msg = H.cloud.message(e);
    var off = e && (e.code === 'unavailable' || e.code === 'deadline-exceeded' || e.code === 'auth/network-request-failed');
    set({ state: off || !nav() ? 'offline' : 'error', error: msg });
    return null;
  }
  function refreshPending() { return S.outbox().then(function (o) { set({ pending: o.length }); return o.length; }); }

  // ---------- Tải về ----------
  function mergeReadDone(local, remote) {
    var m = Object.assign({}, (remote && remote.map) || {}), extra = false;
    Object.keys((local && local.map) || {}).forEach(function (k) {
      var a = local.map[k], b = m[k];
      if (!b || (a.t || 0) > (b.t || 0)) { m[k] = a; extra = true; }
    });
    return { rec: Object.assign({}, remote, { map: m }), extra: extra };
  }
  function pullColl(coll, cursors, outbox, changes) {
    return api.pull(uid, coll, cursors[coll] || 0).then(function (docs) {
      if (!docs.length) return;
      return S.all(coll).then(function (rows) {
        var kp = H.schema.KEYPATH[coll], local = {}, puts = [], dels = [], drop = [], repush = [];
        rows.forEach(function (r) { local[r[kp]] = r; });
        docs.forEach(function (d) {
          var key = d.k, ru = d._u || 0, l = local[key], ob = outbox[coll + '|' + key];
          if (d._t > (cursors[coll] || 0)) cursors[coll] = d._t;
          if (key == null) return;
          if (l && (l._u || 0) >= ru) return;            // bản trên máy mới hơn hoặc bằng
          if (ob && ob.u >= ru) return;                  // đang chờ gửi một thay đổi mới hơn
          if (ob) drop.push(ob.k);
          if (d._del) { if (l) dels.push(key); return; }
          var rec; try { rec = JSON.parse(d.d); } catch (e) { return; }
          rec = H.schema.upgradeRecord(coll, rec, d._s || 1);
          if (!rec) return;
          rec._u = ru;
          if (coll === 'kv' && key === 'readDone' && l) { var m = mergeReadDone(l, rec); rec = m.rec; if (m.extra) repush.push(rec); }
          puts.push(rec);
        });
        return S.applyRemote(coll, puts, dels).then(function () { return S.outboxDrop(drop); }).then(function () {
          // Gộp xong mà máy này có phần bên kia chưa có: gửi lại bản gộp
          return Promise.all(repush.map(function (r) { return S.put(coll, Object.assign({}, r)); }));
        }).then(function () { if (puts.length || dels.length) changes[coll] = { puts: puts, dels: dels }; });
      });
    });
  }
  function pullLog(cursors, changes) {
    return api.pull(uid, 'logdays', cursors.logdays || 0).then(function (docs) {
      if (!docs.length) return;
      return S.all('log').then(function (rows) {
        var have = {}, puts = [];
        rows.forEach(function (r) { if (r.id) have[r.id] = 1; });
        docs.forEach(function (d) {
          if (d._t > (cursors.logdays || 0)) cursors.logdays = d._t;
          (d.e || []).forEach(function (s) {
            var r; try { r = JSON.parse(s); } catch (e) { return; }
            r = H.schema.upgradeRecord('log', r, d._s || 1);
            if (!r || !r.id || have[r.id]) return;
            have[r.id] = 1; delete r.seq; puts.push(r);
          });
        });
        return S.applyRemote('log', puts, []).then(function () { if (puts.length) changes.log = { puts: puts, dels: [] }; });
      });
    });
  }
  function wipeBefore(t) {
    return ['cards', 'overrides', 'kv', 'log'].reduce(function (p, n) {
      return p.then(function () { return S.all(n); }).then(function (rows) {
        var kp = n === 'log' ? 'seq' : H.schema.KEYPATH[n];
        return S.applyRemote(n, [], rows.filter(function (r) { return (r._u || 0) <= t; }).map(function (r) { return r[kp]; }));
      });
    }, Promise.resolve()).then(function () { return S.outbox(); }).then(function (ob) {
      return S.outboxDrop(ob.filter(function (e) { return e.u <= t; }).map(function (e) { return e.k; }));
    });
  }
  function doPull() {
    var changes = {}, cursors;
    return marking.then(function () { return api.getUser(uid); }).then(function (user) {
      if (user && user.schema > H.schema.CURRENT) { set({ paused: true, state: 'paused', error: 'Tài khoản có dữ liệu từ bản app mới hơn. Tải lại trang để cập nhật app, rồi đồng bộ tiếp.' }); return 'paused'; }
      return S.getMeta('wipedAt').then(function (lw) {
        if (!(user && user.wipedAt && user.wipedAt > (lw || 0))) return;
        // Tiến độ trên tài khoản vừa bị xóa (từ máy khác): sao lưu bản trên máy rồi xóa theo.
        // Chỉ xóa những gì ghi trước mốc xóa; thứ học sau mốc đó (ví dụ lúc mất mạng) được giữ và gửi lên.
        return S.all('cards').then(function (c) {
          var p = c.length ? S.snapshot('Trước khi xóa theo lệnh xóa dữ liệu từ máy khác') : Promise.resolve();
          return p.then(function () { return wipeBefore(user.wipedAt); }).then(function () {
            changes.wiped = true;
            return Promise.all([S.setMeta('cursors', {}), S.setMeta('wipedAt', user.wipedAt)]);
          });
        });
      }).then(function () {
        return Promise.all([S.getMeta('cursors'), S.outbox(), S.getMeta('settingsU')]);
      }).then(function (r) {
        cursors = Object.assign({}, r[0] || {});
        var outbox = {}; r[1].forEach(function (e) { outbox[e.k] = e; });
        if (user && user.settings && (user.settingsU || 0) > (r[2] || 0)) {
          var rs = user.settings; if (typeof rs === 'string') { try { rs = JSON.parse(rs); } catch (e) { rs = null; } }
          if (rs) H.settings.applyRemote(rs);
          changes.settings = true;
          return S.setMeta('settingsU', user.settingsU).then(function () { return S.setMeta('settingsDirty', false); }).then(function () { return outbox; });
        }
        return outbox;
      }).then(function (outbox) {
        return COLLS.reduce(function (p, c) { return p.then(function () { return pullColl(c, cursors, outbox, changes); }); }, Promise.resolve())
          .then(function () { return pullLog(cursors, changes); })
          .then(function () { return S.setMeta('cursors', cursors); });
      }).then(function () { return changes; });
    });
  }
  function afterPull(changes) {
    if (!changes || changes === 'paused') return Promise.resolve(changes);
    var p = Promise.resolve();
    if (changes.wiped) H.deck.reset();
    else if (changes.cards) H.deck.patch(changes.cards.puts, changes.cards.dels.map(function (k) { return k; }));
    if ((changes.overrides || changes.kv || changes.wiped) && H.db && H.db.reloadOverrides) p = H.db.reloadOverrides();
    var any = Object.keys(changes).length > 0;
    return p.then(function () {
      if (any) subs.forEach(function (f) { try { f(st, changes); } catch (e) {} });
      return changes;
    });
  }
  function pull() {
    if (!api || st.paused) return Promise.resolve(null);
    if (pulling) return pulling;
    set({ state: 'syncing' });
    lastPull = Date.now();
    pulling = doPull().then(afterPull).then(function (ch) {
      pulling = null;
      if (ch === 'paused') return ch;
      return refreshPending().then(function (n) { set({ state: n ? 'pending' : 'ok', error: '', lastSync: Date.now() }); return ch; });
    }, function (e) { pulling = null; return fail(e); });
    return pulling;
  }

  // ---------- Gửi lên ----------
  function buildOps(entries) {
    var ops = [], owners = [], days = {};
    return Promise.all(entries.map(function (e) { return e.s === 'log' ? null : S.get(e.s, e.key); })).then(function (recs) {
      entries.forEach(function (e, i) {
        if (e.s === 'log') {
          if (!e.e) { owners.push(null); return; }
          var day = dayOf(e.e.t || e.u), r = Object.assign({}, e.e); delete r.seq;
          if (!days[day]) { days[day] = { coll: 'logdays', id: day, add: [], data: { _u: e.u, _s: H.schema.CURRENT }, ents: [] }; ops.push(days[day]); owners.push(days[day].ents); }
          days[day].add.push(JSON.stringify(r)); days[day].ents.push(e);
          return;
        }
        var rec = recs[i], data;
        if (e.op === 'del' || !rec) data = { k: e.key, _del: true, _u: e.u, _s: H.schema.CURRENT };
        else data = { k: e.key, d: JSON.stringify(rec), _u: rec._u || e.u, _s: H.schema.CURRENT };
        ops.push({ coll: e.s, id: enc(e.key), data: data, ent: e });
      });
      return ops;
    });
  }
  var marking = Promise.resolve(); // ghi dấu "cài đặt đã đổi" đang chạy
  function doPush() {
    return marking.then(function () { return Promise.all([S.outbox(), S.getMeta('settingsDirty'), S.getMeta('settingsU'), S.getMeta('userDocV')]).then(function (r) {
      var entries = r[0], sDirty = r[1], sU = r[2] || 0, needUser = r[3] !== H.schema.CURRENT;
      entries.sort(function (a, b) { return a.rev - b.rev; });
      if (!entries.length && !sDirty && !needUser) return 0;
      return buildOps(entries).then(function (ops) {
        var user = { schema: H.schema.CURRENT, email: email };
        if (sDirty) { user.settings = JSON.stringify(H.settings.syncable()); user.settingsU = sU || Date.now(); }
        ops.unshift({ user: user });
        var doneUpTo = -1;
        return api.push(uid, ops, function (last) {
          var done = [];
          for (var i = doneUpTo + 1; i <= last; i++) { var o = ops[i]; if (o.ent) done.push(o.ent); else if (o.ents) done = done.concat(o.ents); }
          doneUpTo = last;
          return S.outboxDone(done);
        }).then(function () {
          var p = [S.setMeta('userDocV', H.schema.CURRENT)];
          if (sDirty) p.push(S.getMeta('settingsU').then(function (now) { if ((now || 0) === sU) return S.setMeta('settingsDirty', false); }));
          return Promise.all(p);
        }).then(function () { return ops.length - 1; });
      });
    }); });
  }
  // Firestore giữ lệnh ghi trong bộ nhớ khi mất mạng và chỉ báo xong khi gửi được. Sau PUSH_WAIT ms chưa xong thì
  // báo "mất mạng" và trả về -1; lệnh ghi vẫn chờ, có mạng lại sẽ tự hoàn tất. Hàng chờ trên máy chỉ xóa khi gửi xong thật.
  var PUSH_WAIT = 15000, again = false;
  function waitOr(p) {
    return new Promise(function (resolve) {
      var t = setTimeout(function () { set({ state: 'offline', error: 'Chưa gửi được lên tài khoản. Tiến độ vẫn lưu trên máy và sẽ gửi khi có mạng.' }); resolve(-1); }, PUSH_WAIT);
      p.then(function (v) { clearTimeout(t); resolve(v); });
    });
  }
  function push() {
    if (!api || st.paused) return Promise.resolve(0);
    clearTimeout(pushTimer); pushTimer = null;
    if (pushing) { again = true; return waitOr(pushing); }
    if (!nav()) { set({ state: 'offline' }); return refreshPending().then(function () { return -1; }); }
    set({ state: 'syncing' });
    pushing = doPush().then(function (n) {
      pushing = null;
      return refreshPending().then(function (left) { set({ state: left ? 'pending' : 'ok', error: '', lastSync: Date.now() }); return n; });
    }, function (e) { pushing = null; fail(e); return refreshPending().then(function () { return -1; }); })
      .then(function (n) { if (again) { again = false; schedule(); } return n; });
    return waitOr(pushing);
  }
  function schedule() {
    if (!api || st.paused) return;
    refreshPending().then(function (n) { if (n && st.state !== 'syncing') set({ state: nav() ? 'pending' : 'offline' }); });
    clearTimeout(pushTimer);
    pushTimer = setTimeout(push, PUSH_DELAY);
  }

  // ---------- Gộp tiến độ cũ trên máy (chế độ không tài khoản) vào tài khoản ----------
  function legacyInfo() {
    return S.readOtherDb('hsk-app').then(function (d) { return d && d.cards && d.cards.length ? d : null; });
  }
  function mergeLegacy(d) {
    var from = d.schema || 1;
    function up(n) { return (d[n] || []).map(function (r) { return H.schema.upgradeRecord(n, r, from); }).filter(Boolean); }
    return Promise.all(['cards', 'overrides', 'kv', 'log'].map(function (n) { return S.all(n); })).then(function (cur) {
      var take = { cards: [], overrides: [], kv: [], log: [] };
      var cards = {}; cur[0].forEach(function (c) { cards[c.id] = c; });
      up('cards').forEach(function (c) { var a = cards[c.id]; if (!a || (c.last || 0) > (a.last || 0)) take.cards.push(c); });
      var ov = {}; cur[1].forEach(function (r) { ov[r.key] = r; });
      up('overrides').forEach(function (r) { if (!ov[r.key]) take.overrides.push(r); });
      var kv = {}; cur[2].forEach(function (r) { kv[r.key] = r; });
      up('kv').forEach(function (r) {
        if (!kv[r.key]) take.kv.push(r);
        else if (r.key === 'readDone') { var m = mergeReadDone(r, kv[r.key]); if (m.extra) take.kv.push(m.rec); }
      });
      var ids = {}; cur[3].forEach(function (r) { if (r.id) ids[r.id] = 1; });
      up('log').forEach(function (r) { if (r.id && !ids[r.id]) { r = Object.assign({}, r); delete r.seq; take.log.push(r); } });
      return ['cards', 'overrides', 'kv', 'log'].reduce(function (p, n) {
        return p.then(function () { return S.putMany(n, take[n].map(function (r) { r = Object.assign({}, r); delete r._u; return r; })); });
      }, Promise.resolve()).then(function () { return take.cards.length; });
    });
  }

  // ---------- Khởi động ----------
  function start(a, session) {
    api = a; uid = session.uid; email = session.email || '';
    st.online = nav();
    S.setTracking(true);
    if (started) return;
    started = true;
    S.onWrite(function () { schedule(); });
    H.settings.onSyncChange(function () {
      var t = Date.now();
      marking = marking.then(function () { return S.setMeta('settingsU', t); }).then(function () { return S.setMeta('settingsDirty', true); }).catch(function () {});
      marking.then(schedule);
    });
    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('online', function () { set({ online: true }); pull().then(push); });
      window.addEventListener('offline', function () { set({ online: false, state: 'offline' }); });
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'hidden') push();
        else if (Date.now() - lastPull > PULL_MIN_GAP) pull().then(push);
      });
      setInterval(function () { if (document.visibilityState !== 'hidden' && nav()) pull().then(function () { return st.pending ? push() : 0; }); }, PULL_EVERY);
    }
  }

  H.sync = {
    start: start,
    pull: pull,
    push: push,
    // Gửi hết hàng chờ (dùng trước khi đăng xuất)
    flush: function () { return push().then(function () { return S.outbox(); }).then(function (o) { return o.length ? push() : 0; }); },
    now: function () { return pull().then(function () { return push(); }).then(function () { return st; }); },
    status: function () { return st; },
    on: function (f) { subs.push(f); return function () { subs = subs.filter(function (x) { return x !== f; }); }; },
    // Xóa tiến độ trên tài khoản. Cần có mạng.
    wipeRemote: function () {
      if (!api) return Promise.resolve();
      return api.wipe(uid, WIPE_COLLS).then(function () { return api.getUser(uid); }).then(function (user) {
        return Promise.all([S.setMeta('wipedAt', (user && user.wipedAt) || Date.now()), S.setMeta('cursors', {}), S.clear('outbox')]);
      }).then(function () { return refreshPending(); });
    },
    legacyInfo: legacyInfo,
    mergeLegacy: mergeLegacy,
    _reset: function () { api = null; uid = null; started = false; subs = []; st = { state: 'idle', pending: 0, lastSync: 0, error: '', paused: false, online: true }; }
  };
})(window.HSK = window.HSK || {});
