// Gabungkan src/ menjadi satu file public/_worker.js  →  node build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const icons = readFileSync('src/icons.mjs', 'utf8').replace('export const ICONS', 'const ICONS');
const out = [readFileSync('src/util.mjs', 'utf8'), icons, readFileSync('src/app.mjs', 'utf8')].join('\n');
writeFileSync('public/_worker.js', out);
console.log('public/_worker.js dibuat (' + out.length + ' byte)');
