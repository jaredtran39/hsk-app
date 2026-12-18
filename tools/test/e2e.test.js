// Kiểm thử đầu-cuối: chạy cả app (index.html) trong jsdom, IndexedDB giả (fake-indexeddb),
// Firebase SDK thật nối vào Firebase Emulator. Mô phỏng hai máy cùng một tài khoản.
const fs = require('fs'), path = require('path'), http = require('http'), assert = require('assert');
const { JSDOM, VirtualConsole } = require('jsdom');
const { IDBFactory, IDBKeyRange } = require('fake-indexeddb');
const firebase = require('firebase/compat/app').default;
require('firebase/compat/auth'); require('firebase/compat/firestore');
const APP = process.env.APP || path.resolve(__dirname, '../..'), PROJECT = 'demo-hsk';

// ---- Chuyển đối tượng từ "vùng" jsdom sang vùng Node để Firestore nhận là object thường (chỉ cần trong kiểm thử) ----
function toMain(v) {
  if (Array.isArray(v)) return v.map(toMain);
  if (v && typeof v === 'object' && Object.getPrototypeOf(v) && Object.getPrototypeOf(v) !== Object.prototype && Object.getPrototypeOf(v).constructor && Object.getPrototypeOf(v).constructor.name === 'Object') {
    const o = {}; for (const k of Object.keys(v)) o[k] = toMain(v[k]); return o;
  }
  if (v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) { const o = {}; for (const k of Object.keys(v)) o[k] = toMain(v[k]); return o; }
  return v;
}
const F = firebase.firestore;
for (const [C, ms] of [[F.DocumentReference, ['set', 'update', 'get']], [F.WriteBatch, ['set', 'update']], [F.Query, ['get', 'where', 'startAfter']], [F.CollectionReference, ['get', 'where', 'orderBy']]]) {
  for (const m of ms) { const orig = C.prototype[m]; if (!orig) continue; C.prototype[m] = function (...a) { return orig.apply(this, a.map(toMain)); }; }
}

// ---- Máy chủ tĩnh: /<tên cấu hình>/... -> thư mục app, js/config.js thay bằng cấu hình kiểm thử ----
const CFG = {
  cloud: { firebase: { apiKey: 'demo-key', authDomain: 'demo-hsk.firebaseapp.com', projectId: PROJECT }, allowSignup: false, emulator: { auth: 'http://127.0.0.1:9099', firestoreHost: '127.0.0.1', firestorePort: 8080 } },
  local: { firebase: null }
};
const server = http.createServer((req, res) => {
  const parts = decodeURIComponent(req.url.split('?')[0]).split('/').filter(Boolean);
  const cfg = parts.shift(), rel = parts.join('/');
  if (rel === 'js/config.js') { res.setHeader('Content-Type', 'text/javascript'); return res.end('window.HSK=window.HSK||{};HSK.config=' + JSON.stringify(CFG[cfg]) + ';'); }
  const p = path.join(APP, rel || 'index.html');
  if (!p.startsWith(APP) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.statusCode = 404; return res.end(); }
  res.setHeader('Content-Type', p.endsWith('.js') ? 'text/javascript' : p.endsWith('.css') ? 'text/css' : 'text/html');
  fs.createReadStream(p).pipe(res);
});
let PORT;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function until(fn, what, ms = 20000) {
  const t0 = Date.now();
  for (;;) { let v; try { v = await fn(); } catch (e) { v = null; } if (v) return v; if (Date.now() - t0 > ms) throw new Error('Hết giờ chờ: ' + what); await sleep(50); }
}
let appN = 0;
// Một "máy": idb và localStorage giữ qua các lần mở trang (mô phỏng tải lại trang)
function machine(name) { return { name, idb: new IDBFactory(), ls: {} }; }
async function open(m, cfg) {
  const errors = [];
  const vc = new VirtualConsole(); vc.on('jsdomError', e => errors.push(String(e && (e.stack || e.message) || e))); vc.on('error', e => errors.push(String(e)));
  const fb = Object.create(firebase); fb.initializeApp = (c) => firebase.initializeApp(c, m.name + '-' + (++appN));
  const html = fs.readFileSync(path.join(APP, 'index.html'), 'utf8');
  const dom = new JSDOM(html, {
    url: `http://127.0.0.1:${PORT}/${cfg}/index.html`, runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) {
      w.indexedDB = m.idb; w.IDBKeyRange = IDBKeyRange; w.firebase = fb;
      for (const k of Object.keys(m.ls)) w.localStorage.setItem(k, m.ls[k]);
      w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {} });
      w.scrollTo = () => {}; w.HTMLElement.prototype.scrollIntoView = () => {};
    }
  });
  const w = dom.window;
  const save = () => { m.ls = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); m.ls[k] = w.localStorage.getItem(k); } };
  await until(() => w.HSK && w.HSK.app && w.document.querySelector('#main'), 'nạp app');
  return { w, H: w.HSK, $: (s) => w.document.querySelector(s), errors, save, close: () => { save(); w.close(); } };
}
async function login(d, email, pw) {
  await until(() => d.$('#lg-email'), 'màn hình đăng nhập');
  d.$('#lg-email').value = email; d.$('#lg-pw').value = pw;
  d.$('#lg').dispatchEvent(new d.w.Event('submit', { cancelable: true }));
}
async function ready(d) { await until(() => d.$('.nav a.active') && !d.$('#main').textContent.includes('Đang nạp'), 'trang chủ hiện ra', 40000); }
async function visitAll(d) {
  for (const r of ['home', 'words', 'review', 'hanzi', 'read', 'listen', 'speak', 'write', 'stats', 'settings']) {
    d.w.location.hash = '#/' + r; await sleep(400);
    assert.ok(!/Có lỗi/.test(d.$('#main').textContent), 'trang ' + r + ' lỗi: ' + d.$('#main').textContent.slice(0, 200));
  }
}
async function answer(d, yes) { const b = await until(() => d.$('.dlg [data-a="' + (yes ? 1 : 0) + '"]'), 'hộp thoại'); b.click(); }
async function admin(method, p, fields) {
  const r = await fetch(`http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents/${p}`, { method, headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: fields ? JSON.stringify({ fields }) : undefined });
  if (!r.ok) throw new Error('admin ' + r.status + await r.text());
  return r.json();
}
async function signUpUser(email, pw) {
  const r = await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: pw, returnSecureToken: true }) });
  return (await r.json()).localId;
}
// Tạo kho "hsk-app" kiểu bản 16/12 (schema 1, IndexedDB phiên bản 2, nhật ký chưa có id)
function seedLegacy(idb, cards, logs) {
  return new Promise((res, rej) => {
    const req = idb.open('hsk-app', 2);
    req.onupgradeneeded = () => {
      const db = req.result;
      db.createObjectStore('cards', { keyPath: 'id' });
      const l = db.createObjectStore('log', { keyPath: 'seq', autoIncrement: true }); l.createIndex('t', 't');
      db.createObjectStore('overrides', { keyPath: 'key' }); db.createObjectStore('kv', { keyPath: 'key' }); db.createObjectStore('recs', { keyPath: 'id' });
    };
    req.onsuccess = () => {
      const db = req.result, t = db.transaction(['cards', 'log', 'kv'], 'readwrite');
      cards.forEach(c => t.objectStore('cards').put(c)); logs.forEach(x => t.objectStore('log').add(x));
      t.objectStore('kv').put({ key: 'readDone', map: { r1: { t: 100, score: 3 } } });
      t.oncomplete = () => { db.close(); res(); }; t.onerror = () => rej(t.error);
    };
    req.onerror = () => rej(req.error);
  });
}
function card(id, reps, last) { return { id, word: id.split('|')[0], type: id.split('|')[1], state: 'review', ef: 2.5, reps, interval: 3, due: Date.now() + 86400000, lapses: 0, step: 0, created: 1, last }; }

let n = 0; const ok = (m) => console.log('  ok', ++n, m);
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r)); PORT = server.address().port;
  await admin('PATCH', 'allowed/kha@example.com', { by: { stringValue: 'test' } });
  await signUpUser('kha@example.com', 'matkhau1');
  await signUpUser('khach@example.com', 'matkhau2');

  // 1) Chế độ trên máy: nâng cấp dữ liệu bản cũ (schema 1) khi mở bản mới
  const L = machine('L');
  const legacyCards = [card('w:你:ni3|recognition', 4, 1000), card('w:好:hao3|recognition', 2, 2000), card('w:我:wo3|recall', 1, 3000)];
  await seedLegacy(L.idb, legacyCards, [{ ev: 'new', word: 'w:你:ni3', t: 500 }, { ev: 'grade', card: 'w:你:ni3|recognition', g: 3, t: 600 }]);
  let d = await open(L, 'local'); await ready(d);
  assert.strictEqual(d.H.store.migratedFrom, 1); ok('mở bản mới trên dữ liệu cũ: nâng cấp từ schema 1');
  const logs = await d.H.store.all('log');
  assert.ok(logs.length === 2 && logs.every(x => x.id && x.seq != null)); ok('nhật ký cũ được gắn id, giữ seq');
  assert.strictEqual((await d.H.store.all('cards')).length, 3); ok('không mất thẻ nào');
  const bks = await d.H.store.backups(); assert.strictEqual(bks.length, 1); assert.strictEqual(bks[0].data.cards.length, 3); ok('có bản sao tự động trước khi nâng cấp');
  assert.strictEqual(await d.H.store.getMeta('schema'), 2);
  assert.strictEqual((await d.H.store.outbox()).length, 0); ok('chế độ trên máy không xếp hàng gửi');
  const st0 = await d.H.deck.stats(); assert.strictEqual(st0.learned, 3); ok('trang chủ đọc được tiến độ sau nâng cấp (3 từ đã học)');
  assert.ok(!d.$('#syncdot') || d.$('#syncdot').hidden); ok('chế độ trên máy không hiện biểu tượng đồng bộ');
  await visitAll(d); assert.ok(/không tài khoản/.test(d.$('#accbox').textContent)); ok('chế độ trên máy: mở được mọi trang, Cài đặt báo đang chạy không tài khoản');
  assert.strictEqual(d.errors.filter(e => !/Not implemented|navigation/.test(e)).length, 0, d.errors.join('\n'));
  d.close();
  // Mở lại lần 2: không nâng cấp lại, không thêm bản sao
  d = await open(L, 'local'); await ready(d);
  assert.strictEqual(d.H.store.migratedFrom, undefined); assert.strictEqual((await d.H.store.backups()).length, 1); ok('mở lại: không chạy nâng cấp lần hai');
  d.close();

  // 2) Máy A: đăng nhập lần đầu, gộp tiến độ cũ vào tài khoản
  const A = machine('A');
  await seedLegacy(A.idb, legacyCards, [{ ev: 'new', word: 'w:你:ni3', t: 500 }, { ev: 'grade', card: 'w:你:ni3|recognition', g: 3, t: 600 }]);
  let a = await open(A, 'cloud');
  await login(a, 'kha@example.com', 'sai-mat-khau');
  await until(() => a.$('#lg-msg').textContent, 'thông báo sai mật khẩu');
  assert.ok(/Sai email hoặc mật khẩu/.test(a.$('#lg-msg').textContent)); ok('đăng nhập sai báo lỗi tiếng Việt');
  await login(a, 'Kha@example.com', 'matkhau1');
  await answer(a, true); // hỏi gộp tiến độ cũ
  await ready(a);
  const uid = a.H.cloud.session().uid;
  assert.ok(a.H.store.namespace() === uid); ok('đăng nhập xong: dùng kho riêng của tài khoản');
  await until(async () => (await a.H.store.getMeta('legacyChecked')) === 'merged', 'gộp xong');
  assert.strictEqual((await a.H.store.all('cards')).length, 3); ok('gộp 3 thẻ cũ vào tài khoản');
  await until(async () => (await a.H.store.outbox()).length === 0 && a.H.sync.status().state === 'ok', 'gửi xong lên tài khoản');
  const remoteCards = await admin('GET', `users/${uid}/cards`);
  assert.strictEqual(remoteCards.documents.length, 3); ok('3 thẻ đã lên Firestore');
  const remoteLog = await admin('GET', `users/${uid}/logdays`);
  assert.strictEqual(remoteLog.documents.reduce((s, x) => s + x.fields.e.arrayValue.values.length, 0), 2); ok('2 dòng nhật ký đã lên Firestore');
  assert.strictEqual(a.$('#syncdot').getAttribute('data-s'), 'ok'); ok('biểu tượng đồng bộ báo đã đồng bộ');

  // 3) Máy B: máy mới, đăng nhập cùng tài khoản, tải tiến độ về
  const B = machine('B');
  let b = await open(B, 'cloud');
  await login(b, 'kha@example.com', 'matkhau1'); await ready(b);
  assert.strictEqual((await b.H.store.all('cards')).length, 3); ok('máy B tải về đủ 3 thẻ');
  assert.strictEqual((await b.H.store.all('log')).length, 2); ok('máy B tải về đủ nhật ký');
  assert.ok(!b.$('.dlg')); ok('máy B không có tiến độ cũ nên không hỏi gộp');
  const kvB = await b.H.store.get('kv', 'readDone'); assert.strictEqual(kvB.map.r1.score, 3); ok('dữ liệu phụ (bài đã đọc) cũng đồng bộ');

  // 4) Học trên B, A nhận được
  const c0 = (await b.H.store.get('cards', 'w:你:ni3|recognition'));
  await b.H.deck.load(); await b.H.deck.grade(c0, 3, 1500);
  await b.H.sync.flush();
  assert.strictEqual((await b.H.store.outbox()).length, 0); ok('máy B chấm thẻ và gửi lên');
  await a.H.sync.pull();
  const cA = await a.H.store.get('cards', 'w:你:ni3|recognition');
  assert.strictEqual(cA.reps, 5); ok('máy A nhận thẻ vừa ôn trên B (reps 4 -> 5)');
  const cacheA = await a.H.deck.load(); assert.strictEqual(cacheA['w:你:ni3|recognition'].reps, 5); ok('bộ nhớ đệm bộ thẻ trên A được cập nhật');
  assert.strictEqual((await a.H.store.all('log')).length, 3); ok('nhật ký trên A có thêm dòng từ B, không trùng');

  // 5) Mất mạng trên B: học tiếp, thay đổi nằm trong hàng chờ, có mạng thì gửi
  await b.H.cloud.api().db.disableNetwork();
  const c1 = await b.H.store.get('cards', 'w:好:hao3|recognition');
  await b.H.deck.grade(c1, 4, 900);
  const w = (await b.H.db.words(1))[0]; await b.H.deck.introduce(w);
  const pend = (await b.H.store.outbox()).length; assert.ok(pend >= 4, 'hàng chờ ' + pend);
  const r = await b.H.sync.push(); // chờ tối đa 15 giây rồi báo mất mạng
  assert.strictEqual(r, -1); assert.ok((await b.H.store.outbox()).length === pend); ok('mất mạng: gửi thất bại, ' + pend + ' thay đổi vẫn nằm trong hàng chờ');
  assert.ok(['offline', 'error'].includes(b.H.sync.status().state)); ok('trạng thái báo: ' + b.H.sync.status().state + ' – ' + b.H.sync.status().error);
  await b.H.cloud.api().db.enableNetwork();
  await b.H.sync.flush();
  assert.strictEqual((await b.H.store.outbox()).length, 0); ok('có mạng lại: gửi hết hàng chờ');
  await a.H.sync.pull();
  assert.strictEqual((await a.H.store.get('cards', 'w:好:hao3|recognition')).reps, 3);
  assert.ok((await a.H.store.all('cards')).length > 3); ok('A nhận thẻ ôn và từ mới học lúc B mất mạng');

  // 6) Hai máy sửa cùng một thẻ: bản sửa sau thắng
  const cc = await a.H.store.get('cards', 'w:我:wo3|recall');
  await a.H.store.put('cards', Object.assign({}, cc, { reps: 10 }));
  await sleep(5);
  await b.H.store.put('cards', Object.assign({}, cc, { reps: 20 }));
  await a.H.sync.flush(); await b.H.sync.flush();
  await a.H.sync.pull(); await b.H.sync.pull();
  assert.strictEqual((await a.H.store.get('cards', 'w:我:wo3|recall')).reps, 20);
  assert.strictEqual((await b.H.store.get('cards', 'w:我:wo3|recall')).reps, 20); ok('xung đột cùng thẻ: hai máy thống nhất theo bản sửa sau');
  // A sửa sau nhưng gửi trước khi kéo: không bị bản cũ của B đè
  await b.H.store.put('cards', Object.assign({}, cc, { reps: 30 })); await b.H.sync.flush();
  await sleep(5); await a.H.store.put('cards', Object.assign({}, cc, { reps: 40 }));
  await a.H.sync.pull();
  assert.strictEqual((await a.H.store.get('cards', 'w:我:wo3|recall')).reps, 40); ok('thay đổi đang chờ gửi trên A không bị bản cũ hơn từ B ghi đè');
  await a.H.sync.flush(); await b.H.sync.pull();
  assert.strictEqual((await b.H.store.get('cards', 'w:我:wo3|recall')).reps, 40); ok('B nhận bản của A');

  // 7) Cài đặt đồng bộ, trừ giọng đọc
  a.H.settings.set('newPerDay', 25); a.H.settings.set('voice', 'Giong-A');
  b.H.settings.set('voice', 'Giong-B');
  await a.H.sync.flush(); await b.H.sync.pull();
  assert.strictEqual(b.H.settings.get('newPerDay'), 25); assert.strictEqual(b.H.settings.get('voice'), 'Giong-B'); ok('cài đặt đồng bộ sang B, giọng đọc giữ riêng từng máy');

  // 8) Tải lại trang trên A (mất phiên đăng nhập trong kiểm thử): dữ liệu vẫn còn, không hỏi gộp lại
  a.close(); a = await open(A, 'cloud'); await login(a, 'kha@example.com', 'matkhau1'); await ready(a);
  assert.ok(!a.$('.dlg')); assert.strictEqual(a.H.settings.get('voice'), 'Giong-A'); ok('mở lại máy A: không hỏi gộp lần hai, cài đặt còn nguyên');

  // 9) Xóa toàn bộ trên A: B xóa theo, có bản sao trên B
  const nB = (await b.H.store.all('cards')).length;
  await a.H.store.snapshot('Trước khi xóa toàn bộ dữ liệu'); await a.H.sync.wipeRemote(); await a.H.store.wipe(); await a.H.sync.flush();
  assert.strictEqual((await a.H.store.all('cards')).length, 0);
  await b.H.sync.pull();
  assert.strictEqual((await b.H.store.all('cards')).length, 0); ok('xóa trên A: B cũng xóa theo');
  const bkB = await b.H.store.backups(); assert.ok(bkB.length >= 1 && bkB[0].data.cards.length === nB); ok('B có bản sao ' + nB + ' thẻ trước khi xóa theo');
  assert.strictEqual(b.H.settings.get('newPerDay'), 10); ok('cài đặt về mặc định trên cả hai máy');
  // Học lại sau khi xóa vẫn đồng bộ bình thường
  await a.H.deck.introduce((await a.H.db.words(1))[1]); await a.H.sync.flush(); await b.H.sync.pull();
  assert.ok((await b.H.store.all('cards')).length > 0); ok('sau khi xóa, học tiếp vẫn đồng bộ');

  // 10) Sao lưu ra file và khôi phục vào tài khoản
  const exp = await a.H.store.exportAll(); assert.strictEqual(exp.version, 2);
  const old = JSON.parse(JSON.stringify({ app: 'hsk-app', version: 1, settings: {}, cards: legacyCards, log: [{ seq: 1, ev: 'new', word: 'w:你:ni3', t: 500 }], overrides: [], kv: [] }));
  await a.H.sync.wipeRemote(); await a.H.store.importAll(old); await a.H.sync.flush();
  await b.H.sync.pull();
  assert.strictEqual((await b.H.store.all('cards')).length, 3); assert.ok((await b.H.store.all('log'))[0].id); ok('khôi phục file sao lưu của bản cũ vào tài khoản, B nhận đủ');
  try { await a.H.store.importAll({ app: 'hsk-app', version: 99, cards: [] }); assert.fail('nhận file mới hơn'); } catch (e) { assert.ok(/mới hơn/.test(e.message)); } ok('từ chối file sao lưu của bản app mới hơn');

  // 11) Tài khoản có dữ liệu từ bản app mới hơn: tạm dừng, không ghi đè
  await admin('PATCH', `users/${uid}?updateMask.fieldPaths=schema`, { schema: { integerValue: '3' } });
  await b.H.sync.pull();
  assert.strictEqual(b.H.sync.status().state, 'paused'); assert.ok(b.$('#syncbanner')); ok('gặp dữ liệu từ bản mới hơn: tạm dừng đồng bộ, hiện nhắc tải lại');
  await admin('PATCH', `users/${uid}?updateMask.fieldPaths=schema`, { schema: { integerValue: '2' } });

  // 12) Người chưa được mời
  const X = machine('X'); const x = await open(X, 'cloud');
  await login(x, 'khach@example.com', 'matkhau2');
  await until(() => x.$('#cl-retry'), 'màn hình chưa được cấp quyền');
  assert.ok(/chưa có trong danh sách/.test(x.$('#main').textContent)); ok('tài khoản chưa được mời: báo chưa được dùng app, không vào được');
  x.close();

  // 13) Đăng xuất: gửi nốt, dọn kho trên máy (mở lại B trước, vì B đang tạm dừng ở bước 11)
  b.close(); b = await open(B, 'cloud'); await login(b, 'kha@example.com', 'matkhau1'); await ready(b);
  assert.strictEqual(b.H.sync.status().paused, false); ok('tải lại trang sau khi cập nhật: đồng bộ chạy lại');
  b.H.settings.set('newPerDay', 12);
  const out = await b.H.cloud.signOut();
  assert.ok(out === true && !b.H.cloud.api().user(), 'đăng xuất ' + out); assert.strictEqual(b.w.localStorage.getItem('hsk.cloud.purge'), uid); ok('đăng xuất: gửi nốt thay đổi, đánh dấu dọn kho trên máy');
  b.close();
  b = await open(B, 'cloud'); await until(() => b.$('#lg-email'), 'màn hình đăng nhập sau đăng xuất');
  const dbs = await B.idb.databases(); assert.ok(!dbs.some(x => x.name === 'hsk-app-u-' + uid)); ok('mở lại sau đăng xuất: kho của tài khoản trên máy B đã được dọn');
  await login(b, 'kha@example.com', 'matkhau1'); await ready(b);
  assert.strictEqual(b.H.settings.get('newPerDay'), 12); assert.strictEqual((await b.H.store.all('cards')).length, 3); ok('đăng nhập lại trên B: tải lại đủ tiến độ và cài đặt');
  await visitAll(b); assert.ok(/kha@example.com/.test(b.$('#accbox').textContent) && b.$('#signout')); ok('có tài khoản: mở được mọi trang, Cài đặt hiện email, nút đồng bộ, đăng xuất');

  const errs = [a, b].flatMap(x => x.errors).filter(e => !/Not implemented|navigation/.test(e));
  if (errs.length) console.log('Lỗi trong trang:', errs.slice(0, 5));
  assert.strictEqual(errs.length, 0); ok('không có lỗi JavaScript trong trang');
  console.log('E2E: ' + n + ' kiểm tra đạt');
  process.exit(0);
})().catch(e => { console.error('THẤT BẠI', e); process.exit(1); });
