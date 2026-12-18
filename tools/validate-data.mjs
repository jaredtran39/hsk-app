// Kiểm dữ liệu đã build trong data/ và in báo cáo độ phủ (Markdown) ra màn hình + tools/coverage-report.md
// Chạy: node tools/validate-data.mjs
import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { checkSyl, splitForHanzi } from './lib/pinyin.mjs';

const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(TOOLS, '..', 'data');
// Số mục mỗi cấp theo công bố (mục 2 đặc tả). 2025: số mục (entry), gồm cả từ đồng hình.
const PUBLISHED = { '2025': { 1: 300, 2: 200, 3: 500, 4: 1000, 5: 1600, 6: 1800, 7: 5600 },
  '2021': { 1: 500, 2: 772, 3: 973, 4: 1000, 5: 1071, 6: 1140, 7: 5636 } };
const PUB_CHARS_2025 = { 1: 246, 2: 125, 3: 284, 4: 441, 5: 431, 6: 413, 7: 1148 };

// Nạp các file data/*.js trong sandbox như trình duyệt
const ctx = { window: {} }; vm.createContext(ctx);
for (const f of (await readdir(DATA)).filter(f => f.endsWith('.js')).sort())
  vm.runInContext(await readFile(path.join(DATA, f), 'utf8'), ctx, { filename: f });
const H = ctx.window.HSK;
const strokesFiles = (await readdir(path.join(DATA, 'strokes'))).filter(f => f.endsWith('.js'));
for (const f of strokesFiles) vm.runInContext(await readFile(path.join(DATA, 'strokes', f), 'utf8'), ctx);

const lines = []; const p = (s = '') => lines.push(s);
const pct = (a, b) => b ? `${a}/${b} (${Math.round(100 * a / b)}%)` : '–';
p(`# Báo cáo độ phủ dữ liệu`); p(); p(`Sinh lúc ${new Date().toISOString()} bởi tools/validate-data.mjs. Dữ liệu build lúc ${H.data.meta?.built}.`); p();

let errors = 0;
for (const std of Object.keys(H.data.words || {})) for (const L of Object.keys(H.data.words[std]).map(Number)) {
  const ws = H.data.words[std][L];
  const pub = PUBLISHED[std]?.[L];
  p(`## Từ vựng ${std}, cấp ${L === 7 ? '7–9' : L}`); p();
  p(`- Số mục: **${ws.length}**, công bố: ${pub ?? '?'} ${ws.length === pub ? '(khớp)' : '(LỆCH)'}`);
  if (ws.length !== pub) errors++;
  const ids = new Set(); const dupId = ws.filter(w => ids.has(w.id) || !ids.add(w.id));
  if (dupId.length) { p(`- Trùng id: ${dupId.map(w => w.id).join(', ')}`); errors++; }
  const hanziCount = new Map(); ws.forEach(w => hanziCount.set(w.hanzi, (hanziCount.get(w.hanzi) || 0) + 1));
  const homo = [...hanziCount].filter(([, n]) => n > 1);
  if (homo.length) p(`- Từ đồng hình trong cấp: ${homo.map(([h]) => h).join(', ')}`);

  const fields = [
    ['pinyin', w => !!w.pinyin], ['pinyinNum', w => !!w.pinyinNum], ['từ loại', w => w.pos.length > 0],
    ['phồn thể', w => !!w.trad], ['cấp 2021', w => w.level['2021'] != null],
    ['nghĩa Anh (CC-CEDICT/web)', w => w.en.length > 0], ['nghĩa Việt (AI)', w => w.vi.length > 0],
    ['Hán Việt (AI)', w => !!w.hanViet], ['nhãn khớp nghĩa HV (trống = không nhãn nào hợp)', w => !!w.hvMatch],
    ['câu ví dụ', w => w.examples.length > 0], ['đã kiểm (verified)', w => w.verified],
  ];
  p(); p(`| Trường | Độ phủ | Thiếu |`); p(`|---|---|---|`);
  for (const [name, f] of fields) {
    const miss = ws.filter(w => !f(w));
    p(`| ${name} | ${pct(ws.length - miss.length, ws.length)} | ${miss.length && miss.length <= 12 ? miss.map(w => w.entry).join(' ') : miss.length ? `${miss.length} mục` : ''} |`);
  }
  // Pinyin hợp lệ
  const bad = [];
  for (const w of ws) {
    const syl = splitForHanzi(w.pinyin, w.hanzi);
    if (!syl) { bad.push(`${w.entry} "${w.pinyin}": không tách được theo số chữ`); continue; }
    for (const s of syl) { const e = checkSyl(s); if (e) bad.push(`${w.entry}: ${e}`); }
  }
  p(); p(`- Pinyin lỗi: ${bad.length ? bad.join('; ') : 'không có'}`); errors += bad.length;
  // Hán Việt của từ khớp âm Hán Việt của từng chữ
  const allChars = {}; for (const s in H.data.chars || {}) for (const l in H.data.chars[s]) for (const c of H.data.chars[s][l]) allChars[c.char] = c;
  const hvMis = [];
  for (const w of ws) if (w.hanViet) {
    const sy = w.hanViet.toLowerCase().split(/\s+/); const cs = [...w.hanzi];
    cs.forEach((c, i) => { const ch = allChars[c]; if (ch && ch.hanViet.length && !ch.hanViet.includes(sy[i])) hvMis.push(`${w.entry}: ${c}=${sy[i]} (chữ: ${ch.hanViet.join('/')})`); });
  }
  p(`- Hán Việt của từ không khớp âm của chữ: ${hvMis.length ? hvMis.join('; ') : 'không có'}`);
  const byMatch = {}; ws.forEach(w => byMatch[w.hvMatch || 'để trống'] = (byMatch[w.hvMatch || 'để trống'] || 0) + 1);
  p(`- Phân bố nhãn khớp nghĩa Hán Việt: ${Object.entries(byMatch).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  const enLoose = ws.filter(w => w.src.enMatch === 'loose');
  if (enLoose.length) p(`- Nghĩa Anh ghép lỏng (cần kiểm): ${enLoose.map(w => w.entry).join(' ')}`);
  p();
}

for (const std of Object.keys(H.data.chars || {})) for (const L of Object.keys(H.data.chars[std]).map(Number)) {
  const csAll = H.data.chars[std][L]; const cs = csAll.filter(c => !c.extra);
  p(`## Chữ nhận diện ${std}, cấp ${L === 7 ? '7–9' : L}`); p();
  p(`- Số chữ: **${cs.length}**, công bố: ${PUB_CHARS_2025[L]} ${cs.length === PUB_CHARS_2025[L] ? '(khớp)' : '(LỆCH)'}`);
  const fields = [
    ['pinyin', c => c.pinyin.length > 0], ['Hán Việt (AI)', c => c.hanViet.length > 0], ['bộ thủ', c => !!c.radical],
    ['tên bộ thủ tiếng Việt', c => !!c.radical?.nameVi], ['cấu tạo IDS', c => !!c.decomposition && !c.decomposition.includes('？')],
    ['loại chữ / từ nguyên', c => !!c.etymology], ['dữ liệu nét', c => !!ctx.window.HSK.strokes?.[c.char]],
    ['thuộc 1200 chữ viết (2025)', c => c.writeLevel['2025'] != null], ['câu gợi nhớ', c => !!c.mnemonic], ['đã kiểm', c => c.verified],
  ];
  p(); p(`| Trường | Độ phủ | Thiếu |`); p(`|---|---|---|`);
  for (const [name, f] of fields) {
    const miss = cs.filter(c => !f(c));
    p(`| ${name} | ${pct(cs.length - miss.length, cs.length)} | ${miss.length && miss.length <= 20 ? miss.map(c => c.char).join(' ') : miss.length ? `${miss.length} chữ` : ''} |`);
  }
  const types = {}; cs.forEach(c => { const t = c.etymology?.type || 'không có'; types[t] = (types[t] || 0) + 1; });
  p(); p(`- Loại chữ theo Make Me a Hanzi: ${Object.entries(types).map(([k, v]) => `${k} ${v}`).join(', ')}`); p();
}

// Chữ xuất hiện trong từ của một cấp nhưng thuộc cấp chữ cao hơn
for (const std of Object.keys(H.data.words || {})) for (const L of Object.keys(H.data.words[std]).map(Number)) {
  const lv = H.data.charLevels; const out = [];
  for (const w of H.data.words[std][L]) for (const c of w.hanzi) { const x = lv[c]?.[0]; if (x && x > L && !out.includes(`${c} (cấp chữ ${x}, trong ${w.hanzi})`)) out.push(`${c} (cấp chữ ${x}, trong ${w.hanzi})`); }
  if (out.length) { p(`## Ghi chú: chữ trong từ cấp ${L} nhưng nằm ở cấp chữ cao hơn`); p(); p(out.join('; ')); p(); }
}
// Câu ví dụ: phải chứa từ đích, không có từ nào vượt cấp của từ đích (mục 6.2 đặc tả)
{
  const wl = new Map();
  for (const std of ['2025']) for (const L of Object.keys(H.data.words[std] || {}).map(Number)) for (const w of H.data.words[std][L]) if (!wl.has(w.hanzi) || wl.get(w.hanzi) > L) wl.set(w.hanzi, L);
  const tokLv = (t) => wl.has(t) ? wl.get(t) : Math.max(0, ...[...t].map(c => H.data.charLevels[c]?.[0] || 99));
  const bad = [], noTarget = [], noVi = []; let n = 0, ai = 0;
  for (const L of Object.keys(H.data.words['2025'] || {}).map(Number)) for (const w of H.data.words['2025'][L]) for (const x of w.examples) {
    n++; if (x.src === 'ai') ai++;
    if (!x.zh.includes(w.hanzi)) noTarget.push(`${w.entry}: ${x.zh}`);
    if (!x.vi) noVi.push(w.entry);
    const over = x.w.filter(([t]) => /\p{Script=Han}/u.test(t) && tokLv(t) > L).map(([t]) => t);
    if (over.length) bad.push(`${w.entry} (cấp ${L}): ${x.zh} [${over.join(', ')}]`);
  }
  p(`## Câu ví dụ (chuẩn 2025)`); p();
  p(`- Tổng: ${n} câu, tự soạn (AI): ${ai}, lấy từ kho bài đọc hsk30: ${n - ai}`);
  p(`- Không chứa từ đích: ${noTarget.length ? noTarget.join('; ') : 'không có'}`);
  p(`- Chưa có nghĩa Việt: ${noVi.length ? noVi.join(', ') : 'không có'}`);
  p(`- Có từ vượt cấp (theo tách từ trong dữ liệu): ${bad.length ? '' : 'không có'}`); bad.slice(0, 40).forEach(b => p(`  - ${b}`));
  errors += noTarget.length + bad.length;
  p();
  const R = H.data.readings;
  if (R) {
    const byL = {}; let sn = 0, miss = 0, mismatch = 0;
    for (const t of R.texts) { byL[t.level] = (byL[t.level] || 0) + 1; for (const s of t.s) { sn++; if (!s.vi) miss++; if (s.w.map(x => x[0]).join('') !== s.zh) mismatch++; } }
    p(`## Bài đọc`); p();
    p(`- ${R.texts.length} bài, ${sn} câu. Theo cấp: ${Object.entries(byL).map(([k, v]) => `cấp ${k}: ${v}`).join(', ')}`);
    p(`- Câu chưa có nghĩa Việt: ${miss}. Câu có tách từ không khớp văn bản: ${mismatch}`);
    errors += mismatch; p();
  }
  const D = H.data.dialogues;
  if (D) {
    const over = [], noQ = []; let ln = 0;
    for (const d of D) {
      if (!d.q.length) noQ.push(d.id);
      for (const l of d.lines) { ln++; const o = l.w.filter(([t]) => /\p{Script=Han}/u.test(t) && tokLv(t) > d.level).map(([t]) => t); if (o.length) over.push(`${d.id} (cấp ${d.level}): ${l.zh} [${o.join(', ')}]`); }
    }
    p(`## Hội thoại (AI soạn)`); p();
    p(`- ${D.length} hội thoại, ${ln} câu, ${D.reduce((n, d) => n + d.q.length, 0)} câu hỏi. Không có câu hỏi: ${noQ.join(', ') || 'không có'}`);
    p(`- Có từ vượt cấp: ${over.length ? '' : 'không có'}`); over.forEach(b => p(`  - ${b}`));
    errors += over.length; p();
  }
}
p(`Tổng lỗi chặn: ${errors}`);
const md = lines.join('\n');
await writeFile(path.join(TOOLS, 'coverage-report.md'), md + '\n');
console.log(md);
process.exitCode = errors ? 1 : 0;
