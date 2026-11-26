// Gabungkan src/ menjadi satu file public/_worker.js
import { readFileSync, writeFileSync } from 'node:fs';
const icons = readFileSync('src/icons.mjs', 'utf8').replace('export const ICONS', 'const ICONS');
const worker = readFileSync('src/worker.mjs', 'utf8');
writeFileSync('public/_worker.js', worker.replace('/* ---------------- util ---------------- */', icons + '\n/* ---------------- util ---------------- */'));
console.log('public/_worker.js dibuat');
