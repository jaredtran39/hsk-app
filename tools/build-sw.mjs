// Sinh sw.js: danh sách file lõi để cache khi cài, cùng mã phiên bản tính từ nội dung mọi file của app.
// Chạy sau build-data: node tools/build-sw.mjs
import { readFile, writeFile, readdir, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKIP = new Set(['tools', 'licenses', '.git', 'node_modules']);
async function walk(dir, out = []) {
  for (const n of await readdir(dir)) {
    if (n.startsWith('.') || SKIP.has(n) || n === 'sw.js') continue;
    const p = path.join(dir, n), s = await stat(p);
    if (s.isDirectory()) await walk(p, out); else out.push(path.relative(ROOT, p).split(path.sep).join('/'));
  }
  return out;
}
const files = (await walk(ROOT)).sort();
const h = createHash('sha256');
for (const f of files) { h.update(f); h.update(await readFile(path.join(ROOT, f))); }
const version = h.digest('hex').slice(0, 12);

// Lõi: đủ để mở app và học HSK 1–2 khi mất mạng. Cấp cao hơn được cache khi dùng lần đầu,
// hoặc tải hết một lần ở Cài đặt > Ứng dụng.
const core = files.filter(f =>
  f === 'index.html' || f === 'manifest.webmanifest' || f === 'README.md' ||
  f.startsWith('css/') || f.startsWith('js/') || f.startsWith('icons/') ||
  f === 'vendor/hanzi-writer/hanzi-writer.min.js' || f.startsWith('vendor/firebase/') && f.endsWith('.js') ||
  ['data/meta.js', 'data/levels.js', 'data/radicals.js', 'data/readings.js', 'data/dialogues.js', 'data/hsk-2025-l1-2.js', 'data/strokes/l1-2.js'].includes(f));
const all = files.filter(f => /\.(js|css|html|png|svg|webmanifest)$/.test(f) && !f.endsWith('LICENSE'));

const src = await readFile(path.join(ROOT, 'tools/sw-template.js'), 'utf8');
await writeFile(path.join(ROOT, 'sw.js'), src
  .replace('__VERSION__', version)
  .replace('__CORE__', JSON.stringify(core.map(f => './' + f), null, 0))
  .replace('__ALL__', JSON.stringify(all.map(f => './' + f), null, 0)));
console.log('sw.js: phiên bản', version, '| lõi', core.length, 'file | tất cả', all.length, 'file');
