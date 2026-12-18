// Tải dữ liệu nguồn vào tools/raw/. Chỉ chạy lúc build, app không cần mạng.
// Chạy: node tools/fetch-sources.mjs   (sau proxy: NODE_USE_ENV_PROXY=1 node tools/fetch-sources.mjs)
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const RAW = path.join(ROOT, 'raw');
const GH = 'https://raw.githubusercontent.com';

// required: thiếu nguồn này thì không build được dữ liệu từ vựng
const SOURCES = [
  { id: 'syllabus2025', required: true, url: `${GH}/harukicoder/hsk30/main/corpus/syllabus2025/syllabus2025_entries.tsv`, out: 'hsk30/syllabus2025_entries.tsv' },
  { id: 'syllabus2025-chars', required: true, url: `${GH}/harukicoder/hsk30/main/corpus/syllabus2025/syllabus2025_chars.tsv`, out: 'hsk30/syllabus2025_chars.tsv' },
  { id: 'hsk2025-writing', required: true, url: `${GH}/harukicoder/hsk30/main/src/hsk30/data/hsk2025_writing_chars.tsv`, out: 'hsk30/hsk2025_writing_chars.tsv' },
  { id: 'gf2021-words', required: true, url: `${GH}/harukicoder/hsk30/main/src/hsk30/data/hsk30_words.tsv`, out: 'hsk30/hsk30_words.tsv' },
  { id: 'gf2021-chars', required: true, url: `${GH}/harukicoder/hsk30/main/src/hsk30/data/hsk30_chars.tsv`, out: 'hsk30/hsk30_chars.tsv' },
  { id: 'hsk30-license', required: true, url: `${GH}/harukicoder/hsk30/main/LICENSE`, out: 'hsk30/LICENSE' },
  { id: 'hsk30-corpus-license', required: false, url: `${GH}/harukicoder/hsk30/main/corpus/LICENSE`, out: 'hsk30/corpus-LICENSE' },
  { id: 'hsk30-readers', required: false, url: `${GH}/harukicoder/hsk30/main/corpus/hsk30_graded_readers.jsonl`, out: 'hsk30/corpus-hsk30_graded_readers.jsonl' },
  { id: 'hsk30-readers-grades', required: false, url: `${GH}/harukicoder/hsk30/main/corpus/reference_grades.json`, out: 'hsk30/corpus-reference_grades.json' },
  { id: 'ivankra', required: true, url: `${GH}/ivankra/hsk30/master/hsk30-expanded.csv`, out: 'ivankra/hsk30-expanded.csv' },
  { id: 'ivankra-chars', required: true, url: `${GH}/ivankra/hsk30/master/hsk30-chars.csv`, out: 'ivankra/hsk30-chars.csv' },
  { id: 'ivankra-license', required: true, url: `${GH}/ivankra/hsk30/master/LICENSE`, out: 'ivankra/LICENSE' },
  { id: 'drkameleon', required: true, url: `${GH}/drkameleon/complete-hsk-vocabulary/main/complete.json`, out: 'drkameleon/complete.json' },
  { id: 'drkameleon-license', required: true, url: `${GH}/drkameleon/complete-hsk-vocabulary/main/LICENSE`, out: 'drkameleon/LICENSE' },
  { id: 'makemeahanzi', required: true, url: `${GH}/skishore/makemeahanzi/master/dictionary.txt`, out: 'makemeahanzi/dictionary.txt' },
  { id: 'makemeahanzi-copying', required: true, url: `${GH}/skishore/makemeahanzi/master/COPYING`, out: 'makemeahanzi/COPYING' },
  { id: 'hanzi-writer-data', required: true, tgz: true, url: 'https://registry.npmjs.org/hanzi-writer-data/-/hanzi-writer-data-2.0.1.tgz', out: 'hanzi-writer-data' },
  { id: 'hanzi-writer', required: false, tgz: true, url: 'https://registry.npmjs.org/hanzi-writer/-/hanzi-writer-3.7.3.tgz', out: 'hanzi-writer' },
  { id: 'pinyin-pro', required: false, tgz: true, url: 'https://registry.npmjs.org/pinyin-pro/-/pinyin-pro-3.29.5.tgz', out: 'pinyin-pro' },
  // Không bắt buộc ở Giai đoạn 0–1
  { id: 'cc-cedict', required: false, gz: true, url: 'https://www.mdbg.net/chinese/export/cedict/cedict_1_0_ts_utf-8_mdbg.txt.gz', out: 'cedict/cedict_ts.u8' },
  { id: 'tatoeba-cmn', required: false, url: 'https://downloads.tatoeba.org/exports/per_language/cmn/cmn_sentences.tsv.bz2', out: 'tatoeba/cmn_sentences.tsv.bz2' },
];

// Giải nén .tgz (tar ustar đơn giản), không cần thư viện ngoài
function untar(buf, dest) {
  const files = [];
  let off = 0;
  while (off + 512 <= buf.length) {
    const h = buf.subarray(off, off + 512);
    if (h.every(b => b === 0)) break;
    const str = (a, b) => h.subarray(a, b).toString('utf8').replace(/\0.*$/s, '');
    let name = str(0, 100);
    const prefix = str(345, 500);
    if (prefix) name = prefix + '/' + name;
    const size = parseInt(str(124, 136).trim() || '0', 8);
    const type = String.fromCharCode(h[156] || 48);
    off += 512;
    if (type === '0' || type === '\0') {
      const rel = name.replace(/^package\//, '');
      if (!rel.includes('..')) files.push({ rel, data: buf.subarray(off, off + size) });
    }
    off += Math.ceil(size / 512) * 512;
  }
  return files;
}

async function main() {
  const report = [];
  for (const s of SOURCES) {
    try {
      const res = await fetch(s.url);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      let buf = Buffer.from(await res.arrayBuffer());
      if (s.tgz) {
        const files = untar(gunzipSync(buf));
        for (const f of files) {
          const p = path.join(RAW, s.out, f.rel);
          await mkdir(path.dirname(p), { recursive: true });
          await writeFile(p, f.data);
        }
        report.push(`OK   ${s.id} (${files.length} file)`);
        continue;
      }
      if (s.gz) buf = gunzipSync(buf);
      const p = path.join(RAW, s.out);
      await mkdir(path.dirname(p), { recursive: true });
      await writeFile(p, buf);
      report.push(`OK   ${s.id} (${buf.length} byte)`);
    } catch (e) {
      report.push(`${s.required ? 'FAIL' : 'SKIP'} ${s.id}: ${e.cause?.message || e.message}`);
    }
  }
  const text = report.join('\n');
  console.log(text);
  await writeFile(path.join(RAW, 'fetch-report.txt'), new Date().toISOString() + '\n' + text + '\n');
  if (report.some(r => r.startsWith('FAIL'))) process.exitCode = 1;
}
main();
