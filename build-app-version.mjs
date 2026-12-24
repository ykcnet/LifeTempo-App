import fs from 'node:fs';
const version = JSON.parse(fs.readFileSync(new URL('version.json', import.meta.url), 'utf8'));
const name = String(version.name || ''), code = Number(version.code);
if (!/^\d+\.\d+\.\d+$/.test(name) || !Number.isInteger(code) || code <= 0) {
  throw new Error('version.json must contain name x.y.z and positive integer code');
}
const output = `// Generated from version.json by build-app-version.mjs.\nglobalThis.LifeTempoVersion = Object.freeze({ name: '${name}', code: ${code}, label: '${name}（${code}）' });\n`;
fs.writeFileSync(new URL('app-version.js', import.meta.url), output);
console.log(`app-version.js updated: ${name} (${code})`);
