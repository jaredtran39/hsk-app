// Kiểm thử lớp Firebase (js/cloud/cloud.js) và luật bảo mật trên Firebase Emulator
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const APP = process.env.APP || require('path').resolve(__dirname, '../..');
const firebase = require('firebase/compat/app').default;
require('firebase/compat/auth'); require('firebase/compat/firestore');
const PROJECT = 'demo-hsk';
const cfg = { firebase: { apiKey: 'demo-key', authDomain: 'demo-hsk.firebaseapp.com', projectId: PROJECT }, emulator: { auth: 'http://127.0.0.1:9099', firestoreHost: '127.0.0.1', firestorePort: 8080 } };
const win = { HSK: { u: {}, config: {} } };
new Function('window', fs.readFileSync(APP + '/js/cloud/cloud.js', 'utf8'))(win);
const H = win.HSK;
async function admin(path, fields) {
  const r = await fetch(`http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents/${path}`, { method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' }, body: JSON.stringify({ fields }) });
  if (!r.ok) throw new Error('admin ' + r.status + await r.text());
}
async function expectDenied(p, what) { try { await p; } catch (e) { assert.strictEqual(e.code, 'permission-denied', what + ': ' + e.code); return; } throw new Error('Không bị chặn: ' + what); }
let n = 0; const ok = (m) => console.log('  ok', ++n, m);
(async () => {
  const A = H.cloud.makeApi(firebase, cfg, 'A'), B = H.cloud.makeApi(firebase, cfg, 'B'), C = H.cloud.makeApi(firebase, cfg, 'C');
  await admin('allowed/kha@example.com', { note: { stringValue: 'test' } });
  await admin('allowed/ban@example.com', { note: { stringValue: 'test' } });
  const ua = await A.signUp('Kha@Example.com', 'matkhau1');
  const ub = await B.signUp('la@example.com', 'matkhau2');
  const uc = await C.signUp('ban@example.com', 'matkhau3');
  // Sai mật khẩu
  try { await H.cloud.makeApi(firebase, cfg, 'X').signIn('kha@example.com', 'sai'); throw new Error('đăng nhập sai vẫn qua'); } catch (e) { assert.ok(/wrong-password|invalid-credential|invalid-login/.test(e.code), e.code); ok('sai mật khẩu bị từ chối: ' + H.cloud.message(e)); }
  assert.strictEqual(await A.allowed('Kha@Example.com'), true); ok('email được mời (chữ hoa) qua kiểm tra allowed');
  assert.strictEqual(await B.allowed('la@example.com'), false); ok('email không được mời: allowed = false');
  assert.strictEqual(await B.allowed('kha@example.com'), false); ok('không xem được mục allowed của người khác');
  await A.setUser(ua.uid, { schema: 2, email: ua.email }); ok('ghi users/{uid} của mình');
  await expectDenied(B.setUser(ub.uid, { schema: 2 }), 'người không được mời ghi dữ liệu'); ok('người không được mời không ghi được');
  await expectDenied(B.getUser(ua.uid), 'đọc dữ liệu người khác (không được mời)'); ok('người không được mời không đọc được dữ liệu của Kha');
  await expectDenied(C.getUser(ua.uid), 'người được mời đọc dữ liệu người khác'); ok('người được mời khác cũng không đọc được dữ liệu của Kha');
  await expectDenied(C.pull(ua.uid, 'cards', 0), 'liệt kê thẻ người khác'); ok('không liệt kê được thẻ của người khác');
  await expectDenied(A.db.collection('users').doc(ua.uid).collection('cards').doc('x').set({ k: 'x', d: '{}', _u: 1 }), 'ghi thiếu _t'); ok('ghi thiếu mốc thời gian máy chủ bị chặn');
  await expectDenied(A.db.collection('users').doc(ua.uid).collection('khac').doc('x').set({ k: 'x', _t: firebase.firestore.FieldValue.serverTimestamp() }), 'collection lạ'); ok('collection ngoài danh sách bị chặn');
  // Gửi 950 thẻ (3 lô) + nhật ký
  const ops = [{ user: { schema: 2, email: ua.email } }];
  for (let i = 0; i < 950; i++) ops.push({ coll: 'cards', id: encodeURIComponent('w:你:ni3#' + i + '|recall'), data: { k: 'w:你:ni3#' + i + '|recall', d: JSON.stringify({ id: 'w:你:ni3#' + i + '|recall', reps: i, tags: [[1, 2]] }), _u: 1000 + i, _s: 2 } });
  ops.push({ coll: 'logdays', id: '2026-12-18', add: [JSON.stringify({ id: 'a1', t: 1, ev: 'grade' }), JSON.stringify({ id: 'a2', t: 2, ev: 'new' })], data: { _u: 5, _s: 2 } });
  const batches = []; const t0 = Date.now();
  await A.push(ua.uid, ops, (last) => batches.push(last));
  assert.deepStrictEqual(batches, [399, 799, 951]); ok('gửi 952 lệnh thành 3 lô (luật exists() không vượt giới hạn) trong ' + (Date.now() - t0) + ' ms');
  const all = await A.pull(ua.uid, 'cards', 0, 300);
  assert.strictEqual(all.length, 950); ok('tải về đủ 950 thẻ theo trang 300');
  assert.strictEqual(JSON.parse(all[5].d).tags[0][1], 2); ok('mảng lồng nhau giữ nguyên nhờ lưu dạng chuỗi JSON');
  const cursor = Math.max(...all.map(d => d._t));
  assert.strictEqual((await A.pull(ua.uid, 'cards', cursor)).length, 0); ok('tải theo mốc: không có gì mới');
  await A.push(ua.uid, [{ coll: 'cards', id: encodeURIComponent('w:你:ni3#3|recall'), data: { k: 'w:你:ni3#3|recall', d: '{"id":"w:你:ni3#3|recall","reps":99}', _u: 9999, _s: 2 } }]);
  const inc = await A.pull(ua.uid, 'cards', cursor);
  assert.strictEqual(inc.length, 1); assert.strictEqual(JSON.parse(inc[0].d).reps, 99); ok('tải theo mốc: chỉ lấy 1 thẻ vừa đổi');
  await A.push(ua.uid, [{ coll: 'logdays', id: '2026-12-18', add: [JSON.stringify({ id: 'a2', t: 2, ev: 'new' }), JSON.stringify({ id: 'a3', t: 3, ev: 'grade' })], data: { _u: 6, _s: 2 } }]);
  const ld = await A.pull(ua.uid, 'logdays', 0);
  assert.strictEqual(ld[0].e.length, 3); ok('nhật ký theo ngày nối thêm, không trùng dòng');
  const u1 = await A.getUser(ua.uid); assert.strictEqual(u1.schema, 2); assert.ok(u1._t > 0); ok('đọc users/{uid}, mốc _t đổi ra ms');
  await A.wipe(ua.uid, ['cards', 'overrides', 'kv', 'logdays']);
  assert.strictEqual((await A.pull(ua.uid, 'cards', 0)).length, 0);
  const u2 = await A.getUser(ua.uid); assert.ok(u2.wipedAt > 0 && u2.schema === 2); ok('xóa toàn bộ trên tài khoản, ghi mốc wipedAt, giữ schema');
  // Gỡ quyền: xóa khỏi allowed thì mất quyền ngay
  await fetch(`http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents/allowed/ban@example.com`, { method: 'DELETE', headers: { Authorization: 'Bearer owner' } });
  await expectDenied(C.setUser(uc.uid, { schema: 2 }), 'người đã bị gỡ quyền'); ok('gỡ email khỏi allowed thì không ghi được nữa');
  console.log('EMU ADAPTER: ' + n + ' kiểm tra đạt');
  process.exit(0);
})().catch(e => { console.error('THẤT BẠI', e); process.exit(1); });
