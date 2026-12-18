// Ghép các nguồn trong tools/raw + nội dung tự soạn trong tools/generated -> data/*.js
// Chạy: node tools/build-data.mjs --levels=1     (mặc định: cấp 1)
import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { splitForHanzi, sylToNum } from './lib/pinyin.mjs';

const TOOLS = path.dirname(fileURLToPath(import.meta.url));
const RAW = path.join(TOOLS, 'raw');
const GEN = path.join(TOOLS, 'generated');
const DATA = path.join(TOOLS, '..', 'data');
const arg = process.argv.find(a => a.startsWith('--levels='));
const LEVELS = (arg ? arg.split('=')[1] : '1').split(',').map(Number);

const readTsv = async (p) => {
  const lines = (await readFile(p, 'utf8')).split('\n').filter(l => l && !l.startsWith('#'));
  const head = lines.shift().split('\t');
  return lines.map(l => Object.fromEntries(l.split('\t').map((v, i) => [head[i], v])));
};
const readCsv = async (p) => {
  // CSV đơn giản có ngoặc kép
  const text = await readFile(p, 'utf8');
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
    else if (c !== '\r') cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  const head = rows.shift();
  return rows.filter(r => r.length > 1).map(r => Object.fromEntries(r.map((v, i) => [head[i], v])));
};
// Đọc file tự soạn: tsv không có dòng tiêu đề, dòng # là chú thích
const readGen = async (prefix) => {
  if (!existsSync(GEN)) return [];
  const files = (await readdir(GEN)).filter(f => f.startsWith(prefix)).sort();
  const out = [];
  for (const f of files) for (const l of (await readFile(path.join(GEN, f), 'utf8')).split('\n'))
    if (l && !l.startsWith('#')) out.push(l.split('\t'));
  return out;
};

const POS = { '名': 'n', '动': 'v', '形': 'adj', '副': 'adv', '代': 'pron', '数': 'num', '量': 'm', '介': 'prep',
  '连': 'conj', '助': 'part', '叹': 'intj', '拟声': 'onom', '前缀': 'prefix', '后缀': 'suffix', '数量': 'num-m' };
const lvNum = (s) => s === '7-9' ? 7 : Number(s);
const normPy = (s) => (s || '').normalize('NFC').toLowerCase().replace(/[\s’'·]/g, '');
const stripTone = (s) => normPy(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ü/g, 'ü');

async function main() {
  const log = [];
  const entries = await readTsv(path.join(RAW, 'hsk30/syllabus2025_entries.tsv'));
  const chars2025 = await readTsv(path.join(RAW, 'hsk30/syllabus2025_chars.tsv'));
  const write2025 = await readTsv(path.join(RAW, 'hsk30/hsk2025_writing_chars.tsv'));
  const words2021 = await readTsv(path.join(RAW, 'hsk30/hsk30_words.tsv'));
  const chars2021 = await readTsv(path.join(RAW, 'hsk30/hsk30_chars.tsv'));
  const ivk = await readCsv(path.join(RAW, 'ivankra/hsk30-expanded.csv'));
  const ivkChars = await readCsv(path.join(RAW, 'ivankra/hsk30-chars.csv'));
  const drk = JSON.parse(await readFile(path.join(RAW, 'drkameleon/complete.json'), 'utf8'));
  const mmah = new Map((await readFile(path.join(RAW, 'makemeahanzi/dictionary.txt'), 'utf8'))
    .split('\n').filter(Boolean).map(l => JSON.parse(l)).map(o => [o.character, o]));

  const w21 = new Map(words2021.map(r => [r.word, lvNum(r.level)]));
  for (const r of ivk) if (!w21.has(r.Simplified)) w21.set(r.Simplified, lvNum(r.Level));
  const ivkByWord = new Map(); for (const r of ivk) if (!ivkByWord.has(r.Simplified)) ivkByWord.set(r.Simplified, r);
  const drkBy = new Map(); for (const e of drk) { if (!drkBy.has(e.simplified)) drkBy.set(e.simplified, []); drkBy.get(e.simplified).push(e); }
  const c25 = new Map(chars2025.map(r => [r.character, lvNum(r.level)]));
  const wc25 = new Map(write2025.map(r => [r.character, lvNum(r.level)]));
  const c21 = new Map(chars2021.map(r => [r.character, lvNum(r.level)]));
  const wc21 = new Map(ivkChars.filter(r => r.WritingLevel).map(r => [r.Hanzi, lvNum(r.WritingLevel)]));
  const tradChar = new Map(ivkChars.map(r => [r.Hanzi, r.Traditional]));

  // Nội dung tự soạn (src: "ai")
  const genWords = new Map((await readGen('words-2025-')).map(([idx, entry, vi, hv, m]) => [idx, { entry, vi, hv, m }]));
  const genHV = new Map((await readGen('chars-hanviet-')).map(([c, h]) => [c, h.split('|')]));
  // Nghĩa Anh tra bổ sung trên web (có nguồn + giấy phép), dùng khi drkameleon không có mục
  const enGaps = new Map((await readGen('en-gaps-')).map(([w, py, m, url, lic]) => [w, { m: m.split(';').map(s => s.trim()).filter(Boolean), url, lic }]));

  // Câu gợi nhớ (AI) và 214 bộ thủ Khang Hy (tên Việt do AI soạn)
  const genMn = new Map((await readGen('mnemonic-')).map(([c, t]) => [c, t]));
  const radicals = (await readGen('radicals-kangxi')).map(([no, char, vars, py, nameVi, meaningVi, st]) =>
    ({ no: Number(no), char, variants: vars ? vars.split('|') : [], pinyin: py, nameVi, meaningVi, strokes: Number(st), src: { nameVi: 'ai', meaningVi: 'ai', variants: 'ai' } }));
  // Câu ví dụ và bài đọc (Giai đoạn 2)
  // Kho bài đọc hsk30 graded readers (CC BY 4.0, Alvaro Serrano): câu gốc, bản Anh, tách từ + pinyin của tác giả.
  const CORPUS = path.join(RAW, 'hsk30/corpus-hsk30_graded_readers.jsonl');
  const corpus = existsSync(CORPUS) ? (await readFile(CORPUS, 'utf8')).split('\n').filter(Boolean).map(l => JSON.parse(l)) : [];
  const refGrades = existsSync(path.join(RAW, 'hsk30/corpus-reference_grades.json')) ? JSON.parse(await readFile(path.join(RAW, 'hsk30/corpus-reference_grades.json'), 'utf8')) : {};
  const sentById = new Map(); for (const t of corpus) t.sentences.forEach((s, i) => sentById.set(`${t.id}.${i}`, s));
  const sentVi = new Map((await readGen('sent-vi-')).map(([id, vi]) => [id, vi]));
  const titleVi = new Map((await readGen('reading-titles-vi')).map(([id, vi]) => [id, vi]));
  const exAi = new Map((await readGen('examples-2025-ai-')).map(([idx, entry, zh, vi]) => [idx, { entry, zh, vi }]));
  const exCorpus = new Map((await readGen('examples-2025-corpus')).map(([idx, id]) => [idx, id]));
  // pinyin-pro (MIT) để ghi pinyin tự động cho câu tự soạn
  const PPRO = path.join(RAW, 'pinyin-pro/dist/index.js');
  const pinyinPro = existsSync(PPRO) ? createRequire(import.meta.url)(PPRO) : null;
  const isHan = (ch) => /\p{Script=Han}/u.test(ch);
  // Tách dấu câu dính ở đầu/cuối token của kho thành token riêng (pinyin rỗng)
  function peel(hz, py) {
    const a = [...hz]; let i = 0, j = a.length;
    while (i < j && !isHan(a[i])) i++;
    while (j > i && !isHan(a[j - 1])) j--;
    const out = [];
    if (i > 0) out.push([a.slice(0, i).join(''), '']);
    if (j > i) out.push([a.slice(i, j).join(''), (py || '').normalize('NFC')]);
    if (j < a.length) out.push([a.slice(j).join(''), '']);
    return out;
  }
  const corpusTokens = (s) => s.words.flatMap(w => peel(w.hz, w.py));
  // Từ điển tách từ dài nhất cho câu tự soạn: mọi từ trong đề cương 2025
  const dictWords = new Set(entries.map(r => r.word)); let maxLen = 1; for (const w of dictWords) maxLen = Math.max(maxLen, [...w].length);
  // Pinyin theo đề cương cho từ chỉ có một cách đọc (trừ 一, 不 vì biến thanh theo chữ sau)
  const sylPy = new Map();
  for (const r of entries) { const k = r.word, v = (r.pinyin || '').normalize('NFC'); if (!sylPy.has(k)) sylPy.set(k, new Set()); sylPy.get(k).add(v); }
  const PYOK = /^[a-zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü']+$/i;
  const uniquePy = (t) => { const s = sylPy.get(t); if (!s || s.size !== 1 || t === '一' || t === '不') return null; const v = [...s][0]; return PYOK.test(v) ? v : null; };
  const pyOf = new Map(); for (const r of entries) if (!pyOf.has(r.word)) pyOf.set(r.word, r.pinyin.split('/')[0]);
  function aiTokens(zh, target, targetPy) {
    const chars = [...zh];
    const all = pinyinPro ? pinyinPro.pinyin(zh, { type: 'all' }) : [];
    const pyAt = (k) => (all[k] && all[k].isZh ? all[k].pinyin : '');
    const out = []; let k = 0;
    while (k < chars.length) {
      if (!isHan(chars[k])) { let e = k; while (e < chars.length && !isHan(chars[e])) e++; out.push([chars.slice(k, e).join(''), '']); k = e; continue; }
      let len = Math.min(maxLen, chars.length - k);
      while (len > 1 && !dictWords.has(chars.slice(k, k + len).join(''))) len--;
      const tok = chars.slice(k, k + len).join('');
      let py = chars.slice(k, k + len).map((_, q) => pyAt(k + q)).join(' ');
      const up = uniquePy(tok); if (up && len > 1) py = up;
      if (tok === target && targetPy) py = targetPy;
      out.push([tok, py.normalize('NFC')]); k += len;
    }
    // Sửa vài chữ đa âm pinyin-pro hay đọc sai trong câu đơn giản
    const PRON = new Set(['我', '你', '他', '她', '它', '我们', '你们', '他们', '她们', '大家', '咱们']);
    for (let q = 0; q < out.length; q++) {
      const [t] = out[q], prev = out[q - 1] && out[q - 1][0], next = out[q + 1] && out[q + 1][0];
      if (t === target) continue;
      if (t === '得' && prev && isHan(prev.slice(-1)) && !PRON.has(prev)) out[q][1] = 'de';
      if (t === '只') out[q][1] = prev && /[一二两三四五六七八九十几这那哪每]$/.test(prev) ? 'zhī' : 'zhǐ';
      if (t === '长' && next === '得') out[q][1] = 'zhǎng';
      if (t === '儿' && prev && isHan(prev.slice(-1))) out[q][1] = 'r';
      if (t === '还' && (next === '给' || next === '书' || next === '钱')) out[q][1] = 'huán';
    }
    return out;
  }
  function exampleFor(r, syl) {
    const a = exAi.get(r.index);
    if (a) {
      if (a.entry !== r.entry) return [];
      return [{ zh: a.zh, w: aiTokens(a.zh, r.word, syl ? syl.join(' ') : null), vi: a.vi, src: 'ai', py: 'auto' }];
    }
    const id = exCorpus.get(r.index), s = id && sentById.get(id);
    if (!s) return [];
    return [{ zh: s.hz, w: corpusTokens(s), vi: sentVi.get(id) || null, en: s.en, src: 'hsk30-corpus', ref: id, ...(sentVi.has(id) ? { viSrc: 'ai' } : {}) }];
  }
  const radByForm = new Map();
  for (const r of radicals) for (const f of [r.char, ...r.variants]) if (!radByForm.has(f)) radByForm.set(f, r);
  // 阝 bên phải là bộ Ấp (163), bên trái là bộ Phụ (170); ⺼ là bộ Nhục (130)
  function radicalOf(rc, decomp) {
    if (!rc) return null;
    let r = radByForm.get(rc);
    if (rc === '阝') r = radicals[(decomp || '').startsWith('⿰阝') ? 169 : 162];
    return r ? { char: rc, no: r.no, nameVi: r.nameVi, meaningVi: r.meaningVi } : { char: rc };
  }

  // Vế gợi âm cho chữ hình thanh, lấy từ dữ liệu (thành phần gợi âm theo Make Me a Hanzi + pinyin của nó)
  function soundHint(c, m) {
    const ph = m.etymology && m.etymology.type === 'pictophonetic' && m.etymology.phonetic;
    if (!ph) return {};
    const pp = charPinyin(ph, mmah.get(ph) || {});
    const cp = charPinyin(c, m);
    if (!pp.length || !cp.length) return {};
    return { sound: { part: ph, pinyin: pp[0], text: `${ph} ${pp[0]} gợi âm ${cp[0]}`, src: 'makemeahanzi' } };
  }

  // Cách đọc của chữ: hợp các mục 1 chữ trong drkameleon (CC-CEDICT) + Make Me a Hanzi
  function charPinyin(c, m) {
    const set = [];
    for (const e of drkBy.get(c) || []) for (const f of e.forms) { const p = (f.transcriptions?.pinyin || '').normalize('NFC'); if (p && !/\s/.test(p) && p === p.toLowerCase() && !set.includes(p)) set.push(p); }
    for (const p of m.pinyin || []) { const q = p.normalize('NFC'); if (!set.includes(q)) set.push(q); }
    return set;
  }
  const level21 = (w) => w21.get(w) ?? w21.get(w + '儿') ?? (w.endsWith('儿') ? w21.get(w.slice(0, -1)) : undefined) ?? null;

  function pickDrk(word, py) {
    const list = drkBy.get(word) || [];
    let best = null, how = null;
    for (const e of list) for (const f of e.forms) {
      const fp = f.transcriptions?.pinyin;
      if (!best && normPy(fp) === normPy(py)) { best = { e, f }; how = 'exact'; }
    }
    if (!best) for (const e of list) for (const f of e.forms)
      if (!best && stripTone(f.transcriptions?.pinyin) === stripTone(py)) { best = { e, f }; how = 'toneless'; }
    if (!best && list.length) { best = { e: list[0], f: list[0].forms[0] }; how = 'loose'; }
    return best ? { ...best, how } : null;
  }

  await mkdir(path.join(DATA, 'strokes'), { recursive: true });
  const report = { built: new Date().toISOString(), levels: {}, warnings: [] };

  const parts = { words: {}, chars: {}, strokes: {} };
  for (const L of LEVELS) {
    const rows = entries.filter(r => lvNum(r.level) === L);
    const out = [];
    rows.forEach((r, i) => {
      const py = r.pinyin.split('/')[0];          // 谁 shéi/shuí -> lấy cách đầu, giữ cách còn lại ở pinyinAlt
      const syl = splitForHanzi(py, r.word);
      if (!syl) report.warnings.push(`L${L} ${r.entry}: không tách được pinyin "${r.pinyin}"`);
      const posAll = r.pos ? r.pos.split('、') : [];
      const pos = [], posMinor = [];
      for (const p of posAll) { const minor = /（|）/.test(p); const k = POS[p.replace(/[（）]/g, '')] || p; (minor ? posMinor : pos).push(k); }
      const d = pickDrk(r.word, py);
      const gap = d ? null : enGaps.get(r.word);
      if (!d && !gap) report.warnings.push(`L${L} ${r.entry}: không có nghĩa tiếng Anh (thiếu trong nguồn CC-CEDICT qua drkameleon)`);
      else if (d && d.how !== 'exact') report.warnings.push(`L${L} ${r.entry}: nghĩa Anh ghép theo ${d.how === 'toneless' ? 'pinyin bỏ dấu' : 'mục đầu tiên'} (${d.f.transcriptions?.pinyin})`);
      const g = genWords.get(r.index);
      if (g && g.entry !== r.entry) report.warnings.push(`L${L} ${r.entry}: file tự soạn lệch mục (${g.entry})`);
      let trad = d?.f?.traditional || ivkByWord.get(r.word)?.Traditional?.split('|')[0] || null, tradSrc = trad ? 'cc-cedict/ivankra' : null;
      // Dự phòng: đổi từng chữ theo bảng phồn thể của ivankra (chỉ khi mỗi chữ có đúng 1 dạng phồn thể)
      if (!trad && [...r.word].every(c => tradChar.get(c) && !tradChar.get(c).includes('/'))) { trad = [...r.word].map(c => tradChar.get(c)).join(''); tradSrc = 'char-map'; }
      out.push({
        id: `2025-${L}-${String(i + 1).padStart(4, '0')}`,
        hanzi: r.word, entry: r.entry, trad,
        pinyin: py, ...(r.pinyin.includes('/') ? { pinyinAlt: r.pinyin.split('/').slice(1) } : {}),
        pinyinNum: syl ? syl.map(sylToNum).join(' ') : null,
        level: { '2025': L, '2021': level21(r.word) },
        ...(r.also ? { alsoLevels: r.also.split(',').map(lvNum) } : {}),
        pos, ...(posMinor.length ? { posMinor } : {}),
        vi: g ? g.vi.split(';').map(s => s.trim()).filter(Boolean) : [],
        en: d ? d.f.meanings : gap ? gap.m : [],
        hanViet: g ? g.hv : null, hvMatch: g && g.m ? g.m : null,
        examples: exampleFor(r, syl), lessons: [],
        src: { list: 'syllabus2025', pinyin: 'syllabus2025', pos: 'syllabus2025', trad: tradSrc, en: d ? 'cc-cedict' : gap ? 'web' : null,
          ...(gap ? { enUrl: gap.url, enLicense: gap.lic } : {}),
          ...(d && d.how !== 'exact' ? { enMatch: d.how } : {}), vi: g ? 'ai' : null, hanViet: g ? 'ai' : null },
        verified: false,
      });
    });
    const body = out.map(o => JSON.stringify(o)).join(',\n');
    parts.words[L] = (
      `// Từ vựng cấp ${L} theo đề cương HSK 2025 (新版HSK考试大纲). Sinh bởi tools/build-data.mjs, không sửa tay.\n` +
      `(function (H) { var w = (H.data = H.data || {}).words = H.data.words || {}; (w["2025"] = w["2025"] || {})[${L}] = [\n${body}\n]; })(window.HSK = window.HSK || {});\n`);

    // Chữ theo cấp nhận diện 2025
    const chars = [...c25].filter(([, lv]) => lv === L).map(([c]) => c);
    // Chữ có mặt trong từ cấp L nhưng thuộc cấp chữ cao hơn: thêm vào cùng file, đánh dấu extra
    const extra = [...new Set(out.flatMap(w => [...w.hanzi]))].filter(c => !chars.includes(c) && !((c25.get(c) || 99) < L));
    chars.push(...extra);
    const strokesOut = {};
    const charsOut = chars.map(c => {
      const m = mmah.get(c) || {};
      const hwPath = path.join(RAW, 'hanzi-writer-data', c + '.json');
      let strokes = null;
      if (existsSync(hwPath)) { const j = JSON.parse(require_(hwPath)); strokesOut[c] = j; strokes = j.strokes.length; }
      const ety = m.etymology ? { type: m.etymology.type, hintEn: m.etymology.hint || null, semantic: m.etymology.semantic || null, phonetic: m.etymology.phonetic || null, hintVi: null } : null;
      return {
        char: c, trad: tradChar.get(c) ? tradChar.get(c).split('/') : [],
        pinyin: charPinyin(c, m), hanViet: genHV.get(c) || [],
        level: { '2025': c25.get(c) ?? null, '2021': c21.get(c) ?? null },
        writeLevel: { '2025': wc25.get(c) ?? null, '2021': wc21.get(c) ?? null },
        ...(extra.includes(c) ? { extra: true } : {}),
        radical: radicalOf(m.radical, m.decomposition),
        decomposition: m.decomposition || null, strokes, etymology: ety,
        defEn: m.definition || null, mnemonic: genMn.has(c) ? { text: genMn.get(c), src: 'ai', ...soundHint(c, m) } : null,
        src: { pinyin: 'cc-cedict+makemeahanzi', decomposition: 'makemeahanzi', strokes: 'hanzi-writer-data', hanViet: genHV.has(c) ? 'ai' : null, radicalName: 'ai' },
        verified: false,
      };
    });
    parts.chars[L] = (
      `// Chữ nhận diện cấp ${L} theo đề cương HSK 2025. Sinh bởi tools/build-data.mjs.\n` +
      `(function (H) { var c = (H.data = H.data || {}).chars = H.data.chars || {}; (c["2025"] = c["2025"] || {})[${L}] = [\n${charsOut.map(o => JSON.stringify(o)).join(',\n')}\n]; })(window.HSK = window.HSK || {});\n`);
    parts.strokes[L] = (
      `// Dữ liệu nét (hanzi-writer-data, Arphic Public License) cho chữ cấp ${L}.\n` +
      `(function (H) { var s = H.strokes = H.strokes || {}; var d = ${JSON.stringify(strokesOut)}; for (var k in d) s[k] = d[k]; })(window.HSK = window.HSK || {});\n`);
    report.levels[L] = { words: out.length, chars: charsOut.length - extra.length, extraChars: extra, strokes: Object.keys(strokesOut).length };
  }

  // Bảng cấp chữ cho chấm cấp văn bản: char -> [cấp 2025, cấp 2021, viết 2025, viết 2021] (0 = không có)
  const all = new Set([...c25.keys(), ...c21.keys()]);
  const lv = {}; for (const c of all) lv[c] = [c25.get(c) || 0, c21.get(c) || 0, wc25.get(c) || 0, wc21.get(c) || 0];
  await writeFile(path.join(DATA, 'levels.js'),
    `// Cấp của từng chữ: [nhận diện 2025, nhận diện 2021, viết 2025, viết 2021]; 7 = nhóm 7–9; 0 = không có.\n` +
    `(function (H) { (H.data = H.data || {}).charLevels = ${JSON.stringify(lv)}; })(window.HSK = window.HSK || {});\n`);

  await writeFile(path.join(DATA, 'radicals.js'),
    `// 214 bộ thủ Khang Hy. Tên Hán Việt, nghĩa và biến thể do AI soạn (src: ai), cần kiểm.\n` +
    `(function (H) { (H.data = H.data || {}).radicals = [\n${radicals.map(r => JSON.stringify(r)).join(',\n')}\n]; })(window.HSK = window.HSK || {});\n`);
  // Gộp file theo nhóm cấp (Kha chọn 14/12/2026): HSK 1–2 một file, HSK 3 một file, từ cấp 4 mỗi cấp một file.
  // Mỗi file chứa cả từ lẫn chữ; dữ liệu nét để file riêng theo cùng nhóm. App nạp theo bảng khai báo files trong meta.js.
  const GROUPS = [[1, 2], [3], [4], [5], [6], [7]];
  const files = { '2025': {} };
  for (const g of GROUPS) {
    const lv = g.filter(L => LEVELS.includes(L));
    if (!lv.length) continue;
    const tag = g.length > 1 ? `l${g[0]}-${g[g.length - 1]}` : `l${g[0]}`;
    const main = `data/hsk-2025-${tag}.js`, st = `data/strokes/${tag}.js`;
    await writeFile(path.join(TOOLS, '..', main), `// Đề cương HSK 2025, nhóm ${g.join('–')} (đã build: cấp ${lv.join(', ')}). Từ vựng + chữ. Sinh bởi tools/build-data.mjs, không sửa tay.\n` +
      lv.map(L => parts.words[L] + parts.chars[L]).join(''));
    await writeFile(path.join(TOOLS, '..', st), lv.map(L => parts.strokes[L]).join(''));
    for (const L of lv) files['2025'][L] = [main, st];
  }
  // Bài đọc phân cấp: các bài có cấp tham chiếu nằm trong các cấp đã build
  const maxL = Math.max(...LEVELS);
  const texts = corpus.filter(t => refGrades[t.id] && refGrades[t.id].level <= maxL).map(t => ({
    id: t.id, level: refGrades[t.id].level, shelf: t.shelf, chars: t.n_chars,
    title: { hz: t.title.hz, py: (t.title.py || '').normalize('NFC'), en: t.title.en, vi: titleVi.get(t.id) || null },
    s: t.sentences.map((s, i) => ({ zh: s.hz, w: corpusTokens(s), en: s.en, vi: sentVi.get(`${t.id}.${i}`) || null })),
  }));
  const missVi = texts.reduce((n, t) => n + t.s.filter(x => !x.vi).length, 0);
  if (missVi) report.warnings.push(`Bài đọc: ${missVi} câu chưa có nghĩa Việt`);
  await writeFile(path.join(DATA, 'readings.js'),
    `// Bài đọc phân cấp từ "HSK 3.0 Graded Reader Corpus", Copyright (c) 2026 Alvaro Serrano, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).\n` +
    `// Đã thay đổi: chọn bài cấp 1–${maxL}, tách dấu câu khỏi từ, thêm bản dịch Việt và tên bài Việt do AI soạn (cần kiểm). Sinh bởi tools/build-data.mjs.\n` +
    `(function (H) { (H.data = H.data || {}).readings = { license: "CC BY 4.0", credit: "HSK 3.0 Graded Reader Corpus, Alvaro Serrano", viSrc: "ai", texts: [\n${texts.map(t => JSON.stringify(t)).join(',\n')}\n] }; })(window.HSK = window.HSK || {});\n`);
  report.readings = { texts: texts.length, sentences: texts.reduce((n, t) => n + t.s.length, 0), byLevel: texts.reduce((m, t) => (m[t.level] = (m[t.level] || 0) + 1, m), {}) };
  // Hội thoại ngắn (AI soạn) cho bài Nghe và Nói
  const dlgRows = await readGen('dialogues-2025-');
  const dlgs = []; const dlgBy = {};
  for (const p of dlgRows) {
    if (p[0] === 'D') { const d = { id: p[1], level: Number(p[2]), title: p[3], lines: [], q: [], src: 'ai' }; if (d.level <= maxL) { dlgs.push(d); } dlgBy[p[1]] = d; }
    else if (p[0] === 'L' && dlgBy[p[1]]) dlgBy[p[1]].lines.push({ who: p[2], zh: p[3], w: aiTokens(p[3]), vi: p[4] });
    else if (p[0] === 'Q' && dlgBy[p[1]]) dlgBy[p[1]].q.push({ vi: p[2], options: p[3].split('|'), answer: Number(p[4]) });
  }
  await writeFile(path.join(DATA, 'dialogues.js'),
    `// Hội thoại ngắn HSK 1–${maxL}, do AI soạn (cần kiểm). Pinyin sinh tự động bằng pinyin-pro. Sinh bởi tools/build-data.mjs từ tools/generated/dialogues-2025-*.\n` +
    `(function (H) { (H.data = H.data || {}).dialogues = [\n${dlgs.map(d => JSON.stringify(d)).join(',\n')}\n]; })(window.HSK = window.HSK || {});\n`);
  report.dialogues = { count: dlgs.length, byLevel: dlgs.reduce((m, d) => (m[d.level] = (m[d.level] || 0) + 1, m), {}) };
  await writeFile(path.join(DATA, 'meta.js'),
    `(function (H) { (H.data = H.data || {}).meta = ${JSON.stringify({ built: report.built, levelsBuilt: LEVELS, defaultStandard: '2025', common: ['data/levels.js', 'data/radicals.js'], readings: 'data/readings.js', dialogues: 'data/dialogues.js', files })}; })(window.HSK = window.HSK || {});\n`);
  await writeFile(path.join(TOOLS, 'build-report.json'), JSON.stringify(report, null, 1));
  console.log(JSON.stringify(report.levels), '\ncảnh báo:', report.warnings.length);
  for (const w of report.warnings) console.log(' -', w);
}
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require_ = (p) => readFileSync(p, 'utf8');
main();
