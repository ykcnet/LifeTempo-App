// Update versionCode/versionName in a binary AndroidManifest.xml in place.
// The versionName length must stay the same so the string pool does not move.
import fs from 'node:fs';

const [, , manifestPath, fromName, fromCodeText, toName, toCodeText] = process.argv;
if (!manifestPath || !fromName || !fromCodeText || !toName || !toCodeText) {
  console.error('usage: node bump-manifest-version.mjs <manifest> <fromName> <fromCode> <toName> <toCode>');
  process.exit(1);
}
const fromCode = Number(fromCodeText), toCode = Number(toCodeText);
if (!Number.isInteger(fromCode) || !Number.isInteger(toCode)) throw new Error('Invalid versionCode');
if (fromName.length !== toName.length) throw new Error('versionName must keep the same length');

const manifest = fs.readFileSync(manifestPath);
let strings = [], resources = [], versionPatched = false, namePatched = false;

for (let offset = manifest.readUInt16LE(2); offset < manifest.length;) {
  const type = manifest.readUInt16LE(offset), header = manifest.readUInt16LE(offset + 2), size = manifest.readUInt32LE(offset + 4);
  if (size < header || offset + size > manifest.length) throw new Error('Invalid binary XML chunk');
  if (type === 1) {
    const count = manifest.readUInt32LE(offset + 8), utf8 = !!(manifest.readUInt32LE(offset + 16) & 256), start = manifest.readUInt32LE(offset + 20);
    for (let i = 0; i < count; i++) {
      let p = offset + start + manifest.readUInt32LE(offset + header + i * 4);
      const length = () => {
        let n = utf8 ? manifest[p++] : manifest.readUInt16LE(p);
        if (!utf8) p += 2;
        const flag = utf8 ? 128 : 32768;
        if (n & flag) {
          const next = utf8 ? manifest[p++] : manifest.readUInt16LE(p);
          if (!utf8) p += 2;
          n = ((n & ~flag) << (utf8 ? 8 : 16)) | next;
        }
        return n;
      };
      let n = length();
      if (utf8) n = length();
      strings.push({ value: manifest.toString(utf8 ? 'utf8' : 'utf16le', p, p + n * (utf8 ? 1 : 2)), p, n, utf8 });
    }
  }
  if (type === 0x180) for (let p = offset + header; p < offset + size; p += 4) resources.push(manifest.readUInt32LE(p));
  if (type === 0x102) {
    const ext = offset + header;
    if (strings[manifest.readUInt32LE(ext + 4)]?.value === 'manifest') {
      const start = manifest.readUInt16LE(ext + 8), stride = manifest.readUInt16LE(ext + 10), count = manifest.readUInt16LE(ext + 12);
      for (let i = 0; i < count; i++) {
        const a = ext + start + i * stride, id = resources[manifest.readUInt32LE(a + 4)];
        if (id === 0x0101021b) {
          const current = manifest.readUInt32LE(a + 16);
          if (current !== fromCode) throw new Error(`Expected baseline versionCode ${fromCode}, got ${current}`);
          manifest.writeUInt32LE(toCode, a + 16);
          versionPatched = true;
        }
        if (id === 0x0101021c) {
          const s = strings[manifest.readUInt32LE(a + 16)];
          if (s.value !== fromName) throw new Error(`Expected baseline versionName ${fromName}, got ${s.value}`);
          const unit = s.utf8 ? 1 : 2;
          if (s.n !== toName.length || Buffer.byteLength(toName, s.utf8 ? 'utf8' : 'utf16le') !== s.n * unit) {
            throw new Error('New versionName does not fit the existing string pool slot');
          }
          manifest.write(toName, s.p, s.n * unit, s.utf8 ? 'utf8' : 'utf16le');
          namePatched = true;
        }
      }
    }
  }
  offset += size;
}
if (!versionPatched || !namePatched) throw new Error('Missing version attributes');
fs.writeFileSync(manifestPath, manifest);
console.log(`Manifest patched: ${fromName} (${fromCode}) -> ${toName} (${toCode})`);
