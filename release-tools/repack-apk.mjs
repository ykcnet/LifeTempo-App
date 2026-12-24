// Repack a baseline APK as all-stored entries, replacing the manifest and web assets.
// Android 11+ requires resources.arsc to be stored uncompressed and aligned.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const [srcApk, outApk, manifestPath, repoRoot, extraCsv = ''] = process.argv.slice(2);
if (!srcApk || !outApk || !manifestPath || !repoRoot) {
  console.error('usage: node repack-apk.mjs <src.apk> <out.apk> <patched-manifest> <repo-root> [extra-assets-csv]');
  process.exit(1);
}

const crcTable = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = (c >>> 8) ^ crcTable[(c ^ buf[i]) & 0xFF];
  return (c ^ -1) >>> 0;
}

const b = fs.readFileSync(srcApk);
let eocd = -1;
for (let i = b.length - 22; i >= 0; i--) {
  if (b.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
}
if (eocd < 0) throw new Error('找不到 EOCD，這不是有效的 ZIP/APK');
const count = b.readUInt16LE(eocd + 10);
let p = b.readUInt32LE(eocd + 16);
const entries = [];
for (let i = 0; i < count; i++) {
  if (b.readUInt32LE(p) !== 0x02014b50) break;
  entries.push({
    name: b.toString('utf8', p + 46, p + 46 + b.readUInt16LE(p + 28)),
    flags: b.readUInt16LE(p + 8),
    method: b.readUInt16LE(p + 10),
    time: b.readUInt16LE(p + 12),
    date: b.readUInt16LE(p + 14),
    csize: b.readUInt32LE(p + 20),
    usize: b.readUInt32LE(p + 24),
    extAttr: b.readUInt32LE(p + 38),
    lho: b.readUInt32LE(p + 42),
  });
  p += 46 + b.readUInt16LE(p + 28) + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
}
function dataOf(e) {
  const lho = e.lho;
  const nlen = b.readUInt16LE(lho + 26), elen = b.readUInt16LE(lho + 28);
  const start = lho + 30 + nlen + elen;
  const raw = b.subarray(start, start + e.csize);
  return e.method === 0 ? Buffer.from(raw) : zlib.inflateRawSync(raw);
}

const manifest = fs.readFileSync(manifestPath);
const outEntries = [], seen = new Set();
for (const e of entries) {
  if (/^META-INF\/(MANIFEST\.MF|[^/]+\.(SF|RSA|DSA|EC))$/.test(e.name)) continue;
  if (/^assets\/ai-(browser|planner|request|request-core)\.js$/.test(e.name)) continue;
  let data;
  if (e.name === 'AndroidManifest.xml') data = manifest;
  else if (e.name.startsWith('assets/')) {
    const local = path.join(repoRoot, ...e.name.slice('assets/'.length).split('/'));
    data = fs.existsSync(local) ? fs.readFileSync(local) : dataOf(e);
  } else data = dataOf(e);
  outEntries.push({ ...e, data });
  seen.add(e.name);
}
const extra = extraCsv.split(',').map(s => s.trim()).filter(Boolean);
for (const name of extra) {
  const entryName = 'assets/' + name;
  if (seen.has(entryName)) continue;
  const local = path.join(repoRoot, name);
  if (!fs.existsSync(local)) throw new Error('Required asset missing in repo: ' + name);
  const shared = outEntries[0] || {};
  outEntries.push({
    name: entryName, flags: 0, method: 0, time: shared.time || 0, date: shared.date || 0,
    extAttr: 0, data: fs.readFileSync(local),
  });
}

const chunks = [], central = [];
let offset = 0;
for (const e of outEntries) {
  const data = e.data, crc = crc32(data), nameBuf = Buffer.from(e.name, 'utf8');
  const lh = Buffer.alloc(30);
  lh.writeUInt32LE(0x04034b50, 0);
  lh.writeUInt16LE(20, 4);
  lh.writeUInt16LE(e.flags & ~0x0008, 6);
  lh.writeUInt16LE(0, 8);
  lh.writeUInt16LE(e.time, 10);
  lh.writeUInt16LE(e.date, 12);
  lh.writeUInt32LE(crc, 14);
  lh.writeUInt32LE(data.length, 18);
  lh.writeUInt32LE(data.length, 22);
  lh.writeUInt16LE(nameBuf.length, 26);
  lh.writeUInt16LE(0, 28);
  chunks.push(lh, nameBuf, data);
  const cd = Buffer.alloc(46);
  cd.writeUInt32LE(0x02014b50, 0);
  cd.writeUInt16LE(20, 4);
  cd.writeUInt16LE(20, 6);
  cd.writeUInt16LE(e.flags & ~0x0008, 8);
  cd.writeUInt16LE(0, 10);
  cd.writeUInt16LE(e.time, 12);
  cd.writeUInt16LE(e.date, 14);
  cd.writeUInt32LE(crc, 16);
  cd.writeUInt32LE(data.length, 20);
  cd.writeUInt32LE(data.length, 24);
  cd.writeUInt16LE(nameBuf.length, 28);
  cd.writeUInt16LE(0, 30);
  cd.writeUInt16LE(0, 32);
  cd.writeUInt16LE(0, 34);
  cd.writeUInt16LE(0, 36);
  cd.writeUInt32LE(e.extAttr || 0, 38);
  cd.writeUInt32LE(offset, 42);
  central.push(cd, nameBuf);
  offset += 30 + nameBuf.length + data.length;
}
const cdBuf = Buffer.concat(central);
const eocd2 = Buffer.alloc(22);
eocd2.writeUInt32LE(0x06054b50, 0);
eocd2.writeUInt16LE(outEntries.length, 8);
eocd2.writeUInt16LE(outEntries.length, 10);
eocd2.writeUInt32LE(cdBuf.length, 12);
eocd2.writeUInt32LE(offset, 16);
fs.writeFileSync(outApk, Buffer.concat([...chunks, cdBuf, eocd2]));
console.log(`Repacked ${outEntries.length} stored entries -> ${outApk}`);
