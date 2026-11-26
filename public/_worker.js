/* =========================================================
   CLAYWEBCARD v2 — Cloudflare Pages (_worker.js) + D1
   Binding wajib: D1 database dengan nama variabel "DB".
   ========================================================= */

const DEFAULT_ADMIN_USER = 'admin';
const DEFAULT_ADMIN_PASS = 'ClayAdmin#2026';
const SEED_DEMO = true;
const PBKDF2_ITER = 30000;
const SESSION_DAYS = 14;
const MAX_PHOTO_BYTES = 1.5 * 1024 * 1024;
const TZ = 'Asia/Jakarta';

/* ---------------- util ---------------- */
const enc = new TextEncoder();
const e = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const now = () => new Date().toISOString();
const b64 = (buf) => { let s = ''; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const randHex = (n = 16) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');
const splitList = (s) => String(s || '').split(/[,\n]+/).map((x) => x.trim()).filter(Boolean);
const cut = (s, n) => String(s ?? '').trim().slice(0, n);
const json = (s, d) => { try { return JSON.parse(s) ?? d; } catch { return d; } };

function randomPassword(len = 10) {
  const c = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  return [...crypto.getRandomValues(new Uint8Array(len))].map((b) => c[b % c.length]).join('');
}

async function hashPassword(pw, salt = crypto.getRandomValues(new Uint8Array(16)), iter = PBKDF2_ITER) {
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, key, 256);
  return `pbkdf2$${iter}$${b64(salt)}$${b64(bits)}`;
}
async function verifyPassword(pw, stored) {
  const [alg, iter, salt, hash] = String(stored || '').split('$');
  if (alg !== 'pbkdf2') return false;
  const test = (await hashPassword(String(pw), unb64(salt), +iter)).split('$')[3];
  if (test.length !== hash.length) return false;
  let d = 0; for (let i = 0; i < test.length; i++) d |= test.charCodeAt(i) ^ hash.charCodeAt(i);
  return d === 0;
}

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
function tanggalId(s, withTime = false) {
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) { const [y, m, d] = s.split('-'); return `${+d} ${BULAN[+m - 1]} ${y}`; }
  const dt = new Date(s); if (isNaN(dt)) return s;
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(dt).map((x) => [x.type, x.value]));
  return `${+p.day} ${BULAN[+p.month - 1]} ${p.year}` + (withTime ? `, ${p.hour}:${p.minute}` : '');
}
const rupiah = (n) => 'Rp' + Math.round(+n || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
function initials(name) { return (String(name).trim().split(/\s+/).slice(0, 2).map((p) => p[0] || '').join('') || 'C').toUpperCase(); }
function normalizeWa(n) { n = String(n || '').replace(/\D+/g, ''); if (n.startsWith('0')) n = '62' + n.slice(1); if (n.startsWith('8')) n = '62' + n; return n; }
const waLink = (n, t = '') => 'https://wa.me/' + normalizeWa(n) + (t ? '?text=' + encodeURIComponent(t) : '');
function prettyWa(n) { n = normalizeWa(n); return n ? '+' + n.slice(0, 2) + ' ' + n.slice(2).replace(/(.{4})/g, '$1 ').trim() : ''; }
const validUsername = (u) => /^[a-z0-9][a-z0-9._]{1,22}[a-z0-9]$/.test(u);
const validEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const safeUrl = (u) => (/^https?:\/\//i.test(u) ? u : u ? 'https://' + u : '');

const NETWORKS = {
  instagram: ['Instagram', 'https://instagram.com/%s'],
  tiktok: ['TikTok', 'https://www.tiktok.com/@%s'],
  linkedin: ['LinkedIn', 'https://www.linkedin.com/in/%s'],
  facebook: ['Facebook', 'https://facebook.com/%s'],
  x: ['X (Twitter)', 'https://x.com/%s'],
  youtube: ['YouTube', 'https://youtube.com/@%s'],
  github: ['GitHub', 'https://github.com/%s'],
  website: ['Website', '%s'],
};
function socialUrl(k, v) {
  v = String(v || '').trim(); if (!v) return '';
  if (/^https?:\/\//i.test(v)) return v;
  if (k === 'website') return 'https://' + v;
  return (NETWORKS[k]?.[1] || '%s').replace('%s', encodeURIComponent(v.replace(/^@/, '')));
}
function socialHandle(k, v) {
  v = String(v || '').trim();
  if (k === 'website') return v.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
  if (/^https?:\/\//i.test(v)) { try { v = new URL(v).pathname.split('/').filter(Boolean).pop() || v; } catch {} }
  return '@' + v.replace(/^@/, '');
}

function icon(name, cls = 'ico') {
  const i = ICONS[name]; if (!i) return '';
  return `<svg class="${cls}" viewBox="${i[0]}" aria-hidden="true" focusable="false"><path fill="currentColor" d="${i[1]}"/></svg>`;
}
let markN = 0;
function brandMark(cls = 'brand-mark') {
  const id = 'gm' + (++markN);
  return `<svg class="${cls}" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F1DFA6"/><stop offset=".55" stop-color="#C9A24D"/><stop offset="1" stop-color="#8E6B2C"/></linearGradient></defs><rect x="2" y="2" width="60" height="60" rx="14" fill="#0B0B0C" stroke="url(#${id})" stroke-width="1.5"/><path d="M41.5 21.2A15 15 0 1 0 41.5 42.8" fill="none" stroke="url(#${id})" stroke-width="4.2" stroke-linecap="round"/><path d="M44 32l3.2-3.2L50.4 32l-3.2 3.2z" fill="url(#${id})"/></svg>`;
}


// Ikon: Font Awesome Free (CC BY 4.0)
const ICONS = {"instagram":["0 0 448 512","M224.3 141a115 115 0 1 0 -.6 230 115 115 0 1 0 .6-230zm-.6 40.4a74.6 74.6 0 1 1 .6 149.2 74.6 74.6 0 1 1 -.6-149.2zm93.4-45.1a26.8 26.8 0 1 1 53.6 0 26.8 26.8 0 1 1 -53.6 0zm129.7 27.2c-1.7-35.9-9.9-67.7-36.2-93.9-26.2-26.2-58-34.4-93.9-36.2-37-2.1-147.9-2.1-184.9 0-35.8 1.7-67.6 9.9-93.9 36.1s-34.4 58-36.2 93.9c-2.1 37-2.1 147.9 0 184.9 1.7 35.9 9.9 67.7 36.2 93.9s58 34.4 93.9 36.2c37 2.1 147.9 2.1 184.9 0 35.9-1.7 67.7-9.9 93.9-36.2 26.2-26.2 34.4-58 36.2-93.9 2.1-37 2.1-147.8 0-184.8zM399 388c-7.8 19.6-22.9 34.7-42.6 42.6-29.5 11.7-99.5 9-132.1 9s-102.7 2.6-132.1-9c-19.6-7.8-34.7-22.9-42.6-42.6-11.7-29.5-9-99.5-9-132.1s-2.6-102.7 9-132.1c7.8-19.6 22.9-34.7 42.6-42.6 29.5-11.7 99.5-9 132.1-9s102.7-2.6 132.1 9c19.6 7.8 34.7 22.9 42.6 42.6 11.7 29.5 9 99.5 9 132.1s2.7 102.7-9 132.1z"],"tiktok":["0 0 448 512","M448.5 209.9c-44 .1-87-13.6-122.8-39.2l0 178.7c0 33.1-10.1 65.4-29 92.6s-45.6 48-76.6 59.6-64.8 13.5-96.9 5.3-60.9-25.9-82.7-50.8-35.3-56-39-88.9 2.9-66.1 18.6-95.2 40-52.7 69.6-67.7 62.9-20.5 95.7-16l0 89.9c-15-4.7-31.1-4.6-46 .4s-27.9 14.6-37 27.3-14 28.1-13.9 43.9 5.2 31 14.5 43.7 22.4 22.1 37.4 26.9 31.1 4.8 46-.1 28-14.4 37.2-27.1 14.2-28.1 14.2-43.8l0-349.4 88 0c-.1 7.4 .6 14.9 1.9 22.2 3.1 16.3 9.4 31.9 18.7 45.7s21.3 25.6 35.2 34.6c19.9 13.1 43.2 20.1 67 20.1l0 87.4z"],"linkedin":["0 0 448 512","M100.3 448l-92.9 0 0-299.1 92.9 0 0 299.1zM53.8 108.1C24.1 108.1 0 83.5 0 53.8 0 39.5 5.7 25.9 15.8 15.8s23.8-15.8 38-15.8 27.9 5.7 38 15.8 15.8 23.8 15.8 38c0 29.7-24.1 54.3-53.8 54.3zM447.9 448l-92.7 0 0-145.6c0-34.7-.7-79.2-48.3-79.2-48.3 0-55.7 37.7-55.7 76.7l0 148.1-92.8 0 0-299.1 89.1 0 0 40.8 1.3 0c12.4-23.5 42.7-48.3 87.9-48.3 94 0 111.3 61.9 111.3 142.3l0 164.3-.1 0z"],"facebook":["0 0 320 512","M80 299.3l0 212.7 116 0 0-212.7 86.5 0 18-97.8-104.5 0 0-34.6c0-51.7 20.3-71.5 72.7-71.5 16.3 0 29.4 .4 37 1.2l0-88.7C291.4 4 256.4 0 236.2 0 129.3 0 80 50.5 80 159.4l0 42.1-66 0 0 97.8 66 0z"],"x":["0 0 448 512","M357.2 48L427.8 48 273.6 224.2 455 464 313 464 201.7 318.6 74.5 464 3.8 464 168.7 275.5-5.2 48 140.4 48 240.9 180.9 357.2 48zM332.4 421.8l39.1 0-252.4-333.8-42 0 255.3 333.8z"],"youtube":["0 0 576 512","M549.7 124.1C543.5 100.4 524.9 81.8 501.4 75.5 458.9 64 288.1 64 288.1 64S117.3 64 74.7 75.5C51.2 81.8 32.7 100.4 26.4 124.1 15 167 15 256.4 15 256.4s0 89.4 11.4 132.3c6.3 23.6 24.8 41.5 48.3 47.8 42.6 11.5 213.4 11.5 213.4 11.5s170.8 0 213.4-11.5c23.5-6.3 42-24.2 48.3-47.8 11.4-42.9 11.4-132.3 11.4-132.3s0-89.4-11.4-132.3zM232.2 337.6l0-162.4 142.7 81.2-142.7 81.2z"],"github":["0 0 512 512","M216.5 362.5c-66-8-112.5-55.5-112.5-117 0-25 9-52 24-70-6.5-16.5-5.5-51.5 2-66 20-2.5 47 8 63 22.5 19-6 39-9 63.5-9s44.5 3 62.5 8.5c15.5-14 43-24.5 63-22 7 13.5 8 48.5 1.5 65.5 16 19 24.5 44.5 24.5 70.5 0 61.5-46.5 108-113.5 116.5 17 11 28.5 35 28.5 62.5l0 52C323 491.5 335.5 500 350.5 494 441 459.5 512 369 512 257 512 115.5 397 0 255.5 0S0 115.5 0 257c0 111 70.5 203 165.5 237.5 13.5 5 26.5-4 26.5-17.5l0-40c-7 3-16 5-24 5-33 0-52.5-18-66.5-51.5-5.5-13.5-11.5-21.5-23-23-6-.5-8-3-8-6 0-6 10-10.5 20-10.5 14.5 0 27 9 40 27.5 10 14.5 20.5 21 33 21s20.5-4.5 32-16c8.5-8.5 15-16 21-21z"],"whatsapp":["0 0 448 512","M380.9 97.1c-41.9-42-97.7-65.1-157-65.1-122.4 0-222 99.6-222 222 0 39.1 10.2 77.3 29.6 111L0 480 117.7 449.1c32.4 17.7 68.9 27 106.1 27l.1 0c122.3 0 224.1-99.6 224.1-222 0-59.3-25.2-115-67.1-157zm-157 341.6c-33.2 0-65.7-8.9-94-25.7l-6.7-4-69.8 18.3 18.6-68.1-4.4-7c-18.5-29.4-28.2-63.3-28.2-98.2 0-101.7 82.8-184.5 184.6-184.5 49.3 0 95.6 19.2 130.4 54.1s56.2 81.2 56.1 130.5c0 101.8-84.9 184.6-186.6 184.6zM325.1 300.5c-5.5-2.8-32.8-16.2-37.9-18-5.1-1.9-8.8-2.8-12.5 2.8s-14.3 18-17.6 21.8c-3.2 3.7-6.5 4.2-12 1.4-32.6-16.3-54-29.1-75.5-66-5.7-9.8 5.7-9.1 16.3-30.3 1.8-3.7 .9-6.9-.5-9.7s-12.5-30.1-17.1-41.2c-4.5-10.8-9.1-9.3-12.5-9.5-3.2-.2-6.9-.2-10.6-.2s-9.7 1.4-14.8 6.9c-5.1 5.6-19.4 19-19.4 46.3s19.9 53.7 22.6 57.4c2.8 3.7 39.1 59.7 94.8 83.8 35.2 15.2 49 16.5 66.6 13.9 10.7-1.6 32.8-13.4 37.4-26.4s4.6-24.1 3.2-26.4c-1.3-2.5-5-3.9-10.5-6.6z"],"website":["0 0 512 512","M351.9 280l-190.9 0c2.9 64.5 17.2 123.9 37.5 167.4 11.4 24.5 23.7 41.8 35.1 52.4 11.2 10.5 18.9 12.2 22.9 12.2s11.7-1.7 22.9-12.2c11.4-10.6 23.7-28 35.1-52.4 20.3-43.5 34.6-102.9 37.5-167.4zM160.9 232l190.9 0C349 167.5 334.7 108.1 314.4 64.6 303 40.2 290.7 22.8 279.3 12.2 268.1 1.7 260.4 0 256.4 0s-11.7 1.7-22.9 12.2c-11.4 10.6-23.7 28-35.1 52.4-20.3 43.5-34.6 102.9-37.5 167.4zm-48 0C116.4 146.4 138.5 66.9 170.8 14.7 78.7 47.3 10.9 131.2 1.5 232l111.4 0zM1.5 280c9.4 100.8 77.2 184.7 169.3 217.3-32.3-52.2-54.4-131.7-57.9-217.3L1.5 280zm398.4 0c-3.5 85.6-25.6 165.1-57.9 217.3 92.1-32.7 159.9-116.5 169.3-217.3l-111.4 0zm111.4-48C501.9 131.2 434.1 47.3 342 14.7 374.3 66.9 396.4 146.4 399.9 232l111.4 0z"],"mail":["0 0 512 512","M48 64c-26.5 0-48 21.5-48 48 0 15.1 7.1 29.3 19.2 38.4l208 156c17.1 12.8 40.5 12.8 57.6 0l208-156c12.1-9.1 19.2-23.3 19.2-38.4 0-26.5-21.5-48-48-48L48 64zM0 196L0 384c0 35.3 28.7 64 64 64l384 0c35.3 0 64-28.7 64-64l0-188-198.4 148.8c-34.1 25.6-81.1 25.6-115.2 0L0 196z"],"location":["0 0 384 512","M0 188.6C0 84.4 86 0 192 0S384 84.4 384 188.6c0 119.3-120.2 262.3-170.4 316.8-11.8 12.8-31.5 12.8-43.3 0-50.2-54.5-170.4-197.5-170.4-316.8zM192 256a64 64 0 1 0 0-128 64 64 0 1 0 0 128z"],"cake":["0 0 448 512","M86.4-10.5L61.8 31.6C58 38.1 56 45.6 56 53.2L56 56c0 22.1 17.9 40 40 40s40-17.9 40-40l0-2.8c0-7.6-2-15-5.8-21.6L105.6-10.5c-2-3.4-5.7-5.5-9.6-5.5s-7.6 2.1-9.6 5.5zm128 0L189.8 31.6c-3.8 6.5-5.8 14-5.8 21.6l0 2.8c0 22.1 17.9 40 40 40s40-17.9 40-40l0-2.8c0-7.6-2-15-5.8-21.6L233.6-10.5c-2-3.4-5.7-5.5-9.6-5.5s-7.6 2.1-9.6 5.5zM317.8 31.6c-3.8 6.5-5.8 14-5.8 21.6l0 2.8c0 22.1 17.9 40 40 40s40-17.9 40-40l0-2.8c0-7.6-2-15-5.8-21.6L361.6-10.5c-2-3.4-5.7-5.5-9.6-5.5s-7.6 2.1-9.6 5.5L317.8 31.6zM128 160c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 53.5C26.7 226.6 0 262.2 0 304l0 20.8c20.9 1.3 41.6 7.3 60.3 18l7.1 4.1c26.3 15 58.9 13.4 83.6-4.2 43.7-31.2 102.3-31.2 146 0 24.6 17.6 57.3 19.3 83.6 4.2l7.1-4.1c18.7-10.7 39.3-16.7 60.3-18l0-20.8c0-41.8-26.7-77.4-64-90.5l0-53.5c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 48-64 0 0-48c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 48-64 0 0-48zM448 373c-12.7 1.2-25.1 5-36.5 11.5l-7.1 4.1c-42.6 24.3-95.4 21.7-135.3-6.8-27-19.3-63.2-19.3-90.2 0-39.9 28.5-92.7 31.2-135.3 6.8l-7.1-4.1C25.1 378 12.7 374.1 0 373l0 75c0 35.3 28.7 64 64 64l320 0c35.3 0 64-28.7 64-64l0-75z"],"briefcase":["0 0 512 512","M200 48l112 0c4.4 0 8 3.6 8 8l0 40-128 0 0-40c0-4.4 3.6-8 8-8zm-56 8l0 40-80 0C28.7 96 0 124.7 0 160l0 96 512 0 0-96c0-35.3-28.7-64-64-64l-80 0 0-40c0-30.9-25.1-56-56-56L200 0c-30.9 0-56 25.1-56 56zM512 304l-192 0 0 16c0 17.7-14.3 32-32 32l-64 0c-17.7 0-32-14.3-32-32l0-16-192 0 0 112c0 35.3 28.7 64 64 64l384 0c35.3 0 64-28.7 64-64l0-112z"],"qrcode":["0 0 448 512","M64 160l64 0 0-64-64 0 0 64zM0 80C0 53.5 21.5 32 48 32l96 0c26.5 0 48 21.5 48 48l0 96c0 26.5-21.5 48-48 48l-96 0c-26.5 0-48-21.5-48-48L0 80zM64 416l64 0 0-64-64 0 0 64zM0 336c0-26.5 21.5-48 48-48l96 0c26.5 0 48 21.5 48 48l0 96c0 26.5-21.5 48-48 48l-96 0c-26.5 0-48-21.5-48-48l0-96zM320 96l0 64 64 0 0-64-64 0zM304 32l96 0c26.5 0 48 21.5 48 48l0 96c0 26.5-21.5 48-48 48l-96 0c-26.5 0-48-21.5-48-48l0-96c0-26.5 21.5-48 48-48zM288 352a32 32 0 1 1 0-64 32 32 0 1 1 0 64zm0 64c17.7 0 32 14.3 32 32s-14.3 32-32 32-32-14.3-32-32 14.3-32 32-32zm96 32c0-17.7 14.3-32 32-32s32 14.3 32 32-14.3 32-32 32-32-14.3-32-32zm32-96a32 32 0 1 1 0-64 32 32 0 1 1 0 64zm-32 32a32 32 0 1 1 -64 0 32 32 0 1 1 64 0z"],"idcard":["0 0 576 512","M64 32C28.7 32 0 60.7 0 96L0 416c0 35.3 28.7 64 64 64l448 0c35.3 0 64-28.7 64-64l0-320c0-35.3-28.7-64-64-64L64 32zm80 256l64 0c44.2 0 80 35.8 80 80 0 8.8-7.2 16-16 16L80 384c-8.8 0-16-7.2-16-16 0-44.2 35.8-80 80-80zm-24-96a56 56 0 1 1 112 0 56 56 0 1 1 -112 0zm240-48l112 0c13.3 0 24 10.7 24 24s-10.7 24-24 24l-112 0c-13.3 0-24-10.7-24-24s10.7-24 24-24zm0 96l112 0c13.3 0 24 10.7 24 24s-10.7 24-24 24l-112 0c-13.3 0-24-10.7-24-24s10.7-24 24-24z"],"user":["0 0 448 512","M224 248a120 120 0 1 0 0-240 120 120 0 1 0 0 240zm-29.7 56C95.8 304 16 383.8 16 482.3 16 498.7 29.3 512 45.7 512l356.6 0c16.4 0 29.7-13.3 29.7-29.7 0-98.5-79.8-178.3-178.3-178.3l-59.4 0z"],"arrow-right":["0 0 512 512","M502.6 278.6c12.5-12.5 12.5-32.8 0-45.3l-160-160c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3L402.7 224 32 224c-17.7 0-32 14.3-32 32s14.3 32 32 32l370.7 0-105.4 105.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l160-160z"],"download":["0 0 448 512","M256 32c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 210.7-41.4-41.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l96 96c12.5 12.5 32.8 12.5 45.3 0l96-96c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L256 242.7 256 32zM64 320c-35.3 0-64 28.7-64 64l0 32c0 35.3 28.7 64 64 64l320 0c35.3 0 64-28.7 64-64l0-32c0-35.3-28.7-64-64-64l-46.9 0-56.6 56.6c-31.2 31.2-81.9 31.2-113.1 0L110.9 320 64 320zm304 56a24 24 0 1 1 0 48 24 24 0 1 1 0-48z"],"share":["0 0 512 512","M384 192c53 0 96-43 96-96s-43-96-96-96-96 43-96 96c0 5.4 .5 10.8 1.3 16L159.6 184.1c-16.9-15-39.2-24.1-63.6-24.1-53 0-96 43-96 96s43 96 96 96c24.4 0 46.6-9.1 63.6-24.1L289.3 400c-.9 5.2-1.3 10.5-1.3 16 0 53 43 96 96 96s96-43 96-96-43-96-96-96c-24.4 0-46.6 9.1-63.6 24.1L190.7 272c.9-5.2 1.3-10.5 1.3-16s-.5-10.8-1.3-16l129.7-72.1c16.9 15 39.2 24.1 63.6 24.1z"],"copy":["0 0 448 512","M192 0c-35.3 0-64 28.7-64 64l0 256c0 35.3 28.7 64 64 64l192 0c35.3 0 64-28.7 64-64l0-200.6c0-17.4-7.1-34.1-19.7-46.2L370.6 17.8C358.7 6.4 342.8 0 326.3 0L192 0zM64 128c-35.3 0-64 28.7-64 64L0 448c0 35.3 28.7 64 64 64l192 0c35.3 0 64-28.7 64-64l0-16-64 0 0 16-192 0 0-256 16 0 0-64-16 0z"],"rotate":["0 0 512 512","M480.1 192l7.9 0c13.3 0 24-10.7 24-24l0-144c0-9.7-5.8-18.5-14.8-22.2S477.9 .2 471 7L419.3 58.8C375 22.1 318 0 256 0 127 0 20.3 95.4 2.6 219.5 .1 237 12.2 253.2 29.7 255.7s33.7-9.7 36.2-27.1C79.2 135.5 159.3 64 256 64 300.4 64 341.2 79 373.7 104.3L327 151c-6.9 6.9-8.9 17.2-5.2 26.2S334.3 192 344 192l136.1 0zm29.4 100.5c2.5-17.5-9.7-33.7-27.1-36.2s-33.7 9.7-36.2 27.1c-13.3 93-93.4 164.5-190.1 164.5-44.4 0-85.2-15-117.7-40.3L185 361c6.9-6.9 8.9-17.2 5.2-26.2S177.7 320 168 320L24 320c-13.3 0-24 10.7-24 24L0 488c0 9.7 5.8 18.5 14.8 22.2S34.1 511.8 41 505l51.8-51.8C137 489.9 194 512 256 512 385 512 491.7 416.6 509.4 292.5z"],"check":["0 0 448 512","M434.8 70.1c14.3 10.4 17.5 30.4 7.1 44.7l-256 352c-5.5 7.6-14 12.3-23.4 13.1s-18.5-2.7-25.1-9.3l-128-128c-12.5-12.5-12.5-32.8 0-45.3s32.8-12.5 45.3 0l101.5 101.5 234-321.7c10.4-14.3 30.4-17.5 44.7-7.1z"],"crown":["0 0 576 512","M313 87.2c9.2-7.3 15-18.6 15-31.2 0-22.1-17.9-40-40-40s-40 17.9-40 40c0 12.6 5.9 23.9 15 31.2L194.6 194.8c-10 15.7-31.3 19.6-46.2 8.4L88.9 158.7c4.5-6.4 7.1-14.3 7.1-22.7 0-22.1-17.9-40-40-40s-40 17.9-40 40c0 21.8 17.5 39.6 39.2 40L87.8 393.5c4.7 31.3 31.6 54.5 63.3 54.5l273.8 0c31.7 0 58.6-23.2 63.3-54.5L520.8 176c21.7-.4 39.2-18.2 39.2-40 0-22.1-17.9-40-40-40s-40 17.9-40 40c0 8.4 2.6 16.3 7.1 22.7l-59.4 44.6c-14.9 11.2-36.2 7.3-46.2-8.4L313 87.2z"],"pen":["0 0 512 512","M352.9 21.2L308 66.1 445.9 204 490.8 159.1C504.4 145.6 512 127.2 512 108s-7.6-37.6-21.2-51.1L455.1 21.2C441.6 7.6 423.2 0 404 0s-37.6 7.6-51.1 21.2zM274.1 100L58.9 315.1c-10.7 10.7-18.5 24.1-22.6 38.7L.9 481.6c-2.3 8.3 0 17.3 6.2 23.4s15.1 8.5 23.4 6.2l127.8-35.5c14.6-4.1 27.9-11.8 38.7-22.6L412 237.9 274.1 100z"],"lock":["0 0 384 512","M128 96l0 64 128 0 0-64c0-35.3-28.7-64-64-64s-64 28.7-64 64zM64 160l0-64C64 25.3 121.3-32 192-32S320 25.3 320 96l0 64c35.3 0 64 28.7 64 64l0 224c0 35.3-28.7 64-64 64L64 512c-35.3 0-64-28.7-64-64L0 224c0-35.3 28.7-64 64-64z"],"external":["0 0 512 512","M320 0c-17.7 0-32 14.3-32 32s14.3 32 32 32l82.7 0-201.4 201.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L448 109.3 448 192c0 17.7 14.3 32 32 32s32-14.3 32-32l0-160c0-17.7-14.3-32-32-32L320 0zM80 96C35.8 96 0 131.8 0 176L0 432c0 44.2 35.8 80 80 80l256 0c44.2 0 80-35.8 80-80l0-80c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 80c0 8.8-7.2 16-16 16L80 448c-8.8 0-16-7.2-16-16l0-256c0-8.8 7.2-16 16-16l80 0c17.7 0 32-14.3 32-32s-14.3-32-32-32L80 96z"],"eye":["0 0 576 512","M288 32c-80.8 0-145.5 36.8-192.6 80.6-46.8 43.5-78.1 95.4-93 131.1-3.3 7.9-3.3 16.7 0 24.6 14.9 35.7 46.2 87.7 93 131.1 47.1 43.7 111.8 80.6 192.6 80.6s145.5-36.8 192.6-80.6c46.8-43.5 78.1-95.4 93-131.1 3.3-7.9 3.3-16.7 0-24.6-14.9-35.7-46.2-87.7-93-131.1-47.1-43.7-111.8-80.6-192.6-80.6zM144 256a144 144 0 1 1 288 0 144 144 0 1 1 -288 0zm144-64c0 35.3-28.7 64-64 64-11.5 0-22.3-3-31.7-8.4-1 10.9-.1 22.1 2.9 33.2 13.7 51.2 66.4 81.6 117.6 67.9s81.6-66.4 67.9-117.6c-12.2-45.7-55.5-74.8-101.1-70.8 5.3 9.3 8.4 20.1 8.4 31.7z"],"trash":["0 0 448 512","M136.7 5.9L128 32 32 32C14.3 32 0 46.3 0 64S14.3 96 32 96l384 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l-96 0-8.7-26.1C306.9-7.2 294.7-16 280.9-16L167.1-16c-13.8 0-26 8.8-30.4 21.9zM416 144L32 144 53.1 467.1C54.7 492.4 75.7 512 101 512L347 512c25.3 0 46.3-19.6 47.9-44.9L416 144z"],"plus":["0 0 448 512","M256 64c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 160-160 0c-17.7 0-32 14.3-32 32s14.3 32 32 32l160 0 0 160c0 17.7 14.3 32 32 32s32-14.3 32-32l0-160 160 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l-160 0 0-160z"],"close":["0 0 384 512","M55.1 73.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3L147.2 256 9.9 393.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L192.5 301.3 329.9 438.6c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3L237.8 256 375.1 118.6c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L192.5 210.7 55.1 73.4z"],"logout":["0 0 512 512","M505 273c9.4-9.4 9.4-24.6 0-33.9L361 95c-6.9-6.9-17.2-8.9-26.2-5.2S320 102.3 320 112l0 80-112 0c-26.5 0-48 21.5-48 48l0 32c0 26.5 21.5 48 48 48l112 0 0 80c0 9.7 5.8 18.5 14.8 22.2s19.3 1.7 26.2-5.2L505 273zM160 96c17.7 0 32-14.3 32-32s-14.3-32-32-32L96 32C43 32 0 75 0 128L0 384c0 53 43 96 96 96l64 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l-64 0c-17.7 0-32-14.3-32-32l0-256c0-17.7 14.3-32 32-32l64 0z"],"gauge":["0 0 512 512","M0 256a256 256 0 1 1 512 0 256 256 0 1 1 -512 0zm320 96c0-26.9-16.5-49.9-40-59.3L280 120c0-13.3-10.7-24-24-24s-24 10.7-24 24l0 172.7c-23.5 9.5-40 32.5-40 59.3 0 35.3 28.7 64 64 64s64-28.7 64-64zM144 176a32 32 0 1 0 0-64 32 32 0 1 0 0 64zm-16 80a32 32 0 1 0 -64 0 32 32 0 1 0 64 0zm288 32a32 32 0 1 0 0-64 32 32 0 1 0 0 64zM400 144a32 32 0 1 0 -64 0 32 32 0 1 0 64 0z"],"users":["0 0 640 512","M320 16a104 104 0 1 1 0 208 104 104 0 1 1 0-208zM96 88a72 72 0 1 1 0 144 72 72 0 1 1 0-144zM0 416c0-70.7 57.3-128 128-128 12.8 0 25.2 1.9 36.9 5.4-32.9 36.8-52.9 85.4-52.9 138.6l0 16c0 11.4 2.4 22.2 6.7 32L32 480c-17.7 0-32-14.3-32-32l0-32zm521.3 64c4.3-9.8 6.7-20.6 6.7-32l0-16c0-53.2-20-101.8-52.9-138.6 11.7-3.5 24.1-5.4 36.9-5.4 70.7 0 128 57.3 128 128l0 32c0 17.7-14.3 32-32 32l-86.7 0zM472 160a72 72 0 1 1 144 0 72 72 0 1 1 -144 0zM160 432c0-88.4 71.6-160 160-160s160 71.6 160 160l0 16c0 17.7-14.3 32-32 32l-256 0c-17.7 0-32-14.3-32-32l0-16z"],"gear":["0 0 512 512","M195.1 9.5C198.1-5.3 211.2-16 226.4-16l59.8 0c15.2 0 28.3 10.7 31.3 25.5L332 79.5c14.1 6 27.3 13.7 39.3 22.8l67.8-22.5c14.4-4.8 30.2 1.2 37.8 14.4l29.9 51.8c7.6 13.2 4.9 29.8-6.5 39.9L447 233.3c.9 7.4 1.3 15 1.3 22.7s-.5 15.3-1.3 22.7l53.4 47.5c11.4 10.1 14 26.8 6.5 39.9l-29.9 51.8c-7.6 13.1-23.4 19.2-37.8 14.4l-67.8-22.5c-12.1 9.1-25.3 16.7-39.3 22.8l-14.4 69.9c-3.1 14.9-16.2 25.5-31.3 25.5l-59.8 0c-15.2 0-28.3-10.7-31.3-25.5l-14.4-69.9c-14.1-6-27.2-13.7-39.3-22.8L73.5 432.3c-14.4 4.8-30.2-1.2-37.8-14.4L5.8 366.1c-7.6-13.2-4.9-29.8 6.5-39.9l53.4-47.5c-.9-7.4-1.3-15-1.3-22.7s.5-15.3 1.3-22.7L12.3 185.8c-11.4-10.1-14-26.8-6.5-39.9L35.7 94.1c7.6-13.2 23.4-19.2 37.8-14.4l67.8 22.5c12.1-9.1 25.3-16.7 39.3-22.8L195.1 9.5zM256.3 336a80 80 0 1 0 -.6-160 80 80 0 1 0 .6 160z"],"receipt":["0 0 384 512","M14 2.2C22.5-1.7 32.5-.3 39.6 5.8L80 40.4 120.4 5.8c9-7.7 22.3-7.7 31.2 0L192 40.4 232.4 5.8c9-7.7 22.2-7.7 31.2 0L304 40.4 344.4 5.8c7.1-6.1 17.1-7.5 25.6-3.6S384 14.6 384 24l0 464c0 9.4-5.5 17.9-14 21.8s-18.5 2.5-25.6-3.6l-40.4-34.6-40.4 34.6c-9 7.7-22.2 7.7-31.2 0l-40.4-34.6-40.4 34.6c-9 7.7-22.3 7.7-31.2 0L80 471.6 39.6 506.2c-7.1 6.1-17.1 7.5-25.6 3.6S0 497.4 0 488L0 24C0 14.6 5.5 6.1 14 2.2zM104 136c-13.3 0-24 10.7-24 24s10.7 24 24 24l176 0c13.3 0 24-10.7 24-24s-10.7-24-24-24l-176 0zM80 352c0 13.3 10.7 24 24 24l176 0c13.3 0 24-10.7 24-24s-10.7-24-24-24l-176 0c-13.3 0-24 10.7-24 24zm24-120c-13.3 0-24 10.7-24 24s10.7 24 24 24l176 0c13.3 0 24-10.7 24-24s-10.7-24-24-24l-176 0z"]};

/* ---------------- paket & template ---------------- */
const PLANS = {
  free: { level: 0, label: 'Gratis' },
  reguler: { level: 1, label: 'Reguler' },
  premium: { level: 2, label: 'Premium' },
  business: { level: 3, label: 'Bisnis' },
};
const PERIOD_MONTHS = 3;
const LIMITS = { exp: 3, proj: 3, soc: 4 }; // batas paket Reguler (dan pratinjau gratis)
const MAX_GALLERY = 6;

const THEMES = [
  ['noir', 'Noir Gold', 1], ['silver', 'Silver Noir', 1], ['ivory', 'Ivory Classic', 1], ['midnight', 'Midnight', 1], ['white', 'Minimal White', 1],
  ['marble', 'Black Marble', 2], ['carbon', 'Carbon', 2], ['rosegold', 'Rose Gold', 2], ['emerald', 'Emerald', 2], ['obsidian', 'Obsidian Glass', 2],
  ['champagne', 'Champagne', 2], ['royalnavy', 'Royal Navy', 2], ['bronze', 'Bronze', 2], ['platinum', 'Platinum', 2], ['artdeco', 'Art Deco', 2],
].map(([id, name, tier]) => ({ id, name, tier }));
const THEME_BY_ID = Object.fromEntries(THEMES.map((t) => [t.id, t]));

function isActive(u) {
  if (!u || u.status !== 'active') return false;
  if (u.role === 'admin') return true;
  if (u.plan === 'free') return false;
  return !u.plan_expires_at || new Date(u.plan_expires_at) > new Date();
}
function effPlan(u) { if (!u) return 'free'; if (u.role === 'admin') return 'business'; return isActive(u) ? u.plan : 'free'; }
const level = (u) => PLANS[effPlan(u)].level;
const featureLevel = (u) => Math.max(1, level(u)); // pratinjau gratis = fitur Reguler
function addMonths(from, m) { const d = new Date(from); const day = d.getDate(); d.setMonth(d.getMonth() + m); if (d.getDate() < day) d.setDate(0); return d.toISOString(); }
function daysLeft(u) { return u.plan_expires_at ? Math.ceil((new Date(u.plan_expires_at) - Date.now()) / 864e5) : null; }
function themeFor(p, lvl) { const t = THEME_BY_ID[p.theme]; return t && t.tier <= Math.max(1, lvl) ? t.id : 'noir'; }
function accentStyle(p, lvl) {
  if (lvl < 3 || !/^#[0-9a-f]{6}$/i.test(p.accent || '')) return '';
  const h = p.accent;
  return `--t-acc:${h};--t-grad:linear-gradient(135deg,color-mix(in srgb,${h} 45%,white),${h} 55%,color-mix(in srgb,${h} 60%,black));`;
}
function prices(ctx) {
  return {
    reguler: { now: +ctx.setting('price_reguler', '99000'), old: +ctx.setting('price_reguler_old', '120000') },
    premium: { now: +ctx.setting('price_premium', '119000'), old: +ctx.setting('price_premium_old', '140000') },
  };
}
const planBadge = (u) => {
  const p = effPlan(u);
  if (p === 'free') return '<span class="badge">' + (u.plan !== 'free' && u.role !== 'admin' ? 'Kedaluwarsa' : 'Gratis') + '</span>';
  return `<span class="badge badge-premium">${icon('crown')} ${PLANS[p].label}</span>`;
};
const ytId = (u) => (String(u || '').match(/(?:youtu\.be\/|v=|embed\/|shorts\/|live\/)([\w-]{11})/) || [])[1] || '';

/* ---------------- database ---------------- */
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT NOT NULL UNIQUE COLLATE NOCASE, email TEXT NOT NULL UNIQUE COLLATE NOCASE, password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'member', plan TEXT NOT NULL DEFAULT 'free', status TEXT NOT NULL DEFAULT 'active', premium_since TEXT, plan_expires_at TEXT, created_at TEXT NOT NULL, last_login TEXT)`,
  `CREATE TABLE IF NOT EXISTS profiles (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, full_name TEXT DEFAULT '', profession TEXT DEFAULT '', tagline TEXT DEFAULT '', birth_place TEXT DEFAULT '', birth_date TEXT DEFAULT '', residence TEXT DEFAULT '', about TEXT DEFAULT '', skills TEXT DEFAULT '', experience TEXT DEFAULT '[]', projects TEXT DEFAULT '[]', socials TEXT DEFAULT '{}', gmail TEXT DEFAULT '', whatsapp TEXT DEFAULT '', photo TEXT DEFAULT '', theme TEXT DEFAULT 'noir', gallery TEXT DEFAULT '[]', video_url TEXT DEFAULT '', accent TEXT DEFAULT '', biz TEXT DEFAULT '{}', updated_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, package TEXT NOT NULL DEFAULT 'PREMIUM', kind TEXT NOT NULL DEFAULT 'baru', amount INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending', note TEXT DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT)`,
  `CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS photos (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, mime TEXT NOT NULL, data TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS login_attempts (k TEXT PRIMARY KEY, n INTEGER NOT NULL, t INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS stats (user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, day TEXT NOT NULL, kind TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, day, kind))`,
  `CREATE TABLE IF NOT EXISTS leads (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL, phone TEXT DEFAULT '', email TEXT DEFAULT '', message TEXT DEFAULT '', created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS pvc_requests (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, name_on_card TEXT NOT NULL, phone TEXT NOT NULL, address TEXT NOT NULL, theme TEXT DEFAULT 'noir', status TEXT NOT NULL DEFAULT 'diminta', tracking TEXT DEFAULT '', note TEXT DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT)`,
];
// Kolom baru untuk database versi 1 (sudah ter-deploy sebelumnya)
const ALTERS_V2 = [
  `ALTER TABLE users ADD COLUMN plan_expires_at TEXT`,
  `ALTER TABLE profiles ADD COLUMN theme TEXT DEFAULT 'noir'`,
  `ALTER TABLE profiles ADD COLUMN gallery TEXT DEFAULT '[]'`,
  `ALTER TABLE profiles ADD COLUMN video_url TEXT DEFAULT ''`,
  `ALTER TABLE profiles ADD COLUMN accent TEXT DEFAULT ''`,
  `ALTER TABLE profiles ADD COLUMN biz TEXT DEFAULT '{}'`,
  `ALTER TABLE orders ADD COLUMN kind TEXT NOT NULL DEFAULT 'baru'`,
];
const DEFAULT_SETTINGS = {
  price_reguler: '99000', price_reguler_old: '120000', price_premium: '119000', price_premium_old: '140000',
  admin_wa: '6281234567890', business_wa: '6281234567890',
  payment_info: 'Transfer ke:\nBCA 1234567890 a.n. CLAYWEBCARD\nDANA / OVO / GoPay 081234567890',
  site_tagline: 'Identitas digital yang berkelas.',
};
let migrated = false;

async function migrate(db, env) {
  if (migrated) return;
  await db.batch(SCHEMA.map((s) => db.prepare(s)));
  const ver = await db.prepare(`SELECT value FROM settings WHERE key='schema_version'`).first();
  if (!ver || +ver.value < 2) {
    for (const a of ALTERS_V2) { try { await db.prepare(a).run(); } catch (_) { /* kolom sudah ada */ } }
    const st = [];
    for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) st.push(db.prepare('INSERT OR IGNORE INTO settings(key,value) VALUES(?,?)').bind(k, v));
    st.push(db.prepare(`INSERT OR REPLACE INTO settings(key,value) VALUES('schema_version','2')`));
    // admin_wa lama dipakai juga untuk WA paket Bisnis
    st.push(db.prepare(`UPDATE settings SET value=(SELECT value FROM settings WHERE key='admin_wa') WHERE key='business_wa' AND value=?`).bind(DEFAULT_SETTINGS.business_wa));
    await db.batch(st);
  }
  const inst = await db.prepare(`SELECT value FROM settings WHERE key='installed'`).first();
  if (!inst) await seed(db, env);
  migrated = true;
}

async function seed(db, env) {
  const t = now();
  const st = [db.prepare(`INSERT OR REPLACE INTO settings(key,value) VALUES('installed',?)`).bind(t)];
  st.push(db.prepare(`INSERT OR IGNORE INTO users(username,email,password_hash,role,plan,premium_since,created_at) VALUES(?,?,?,?,?,?,?)`)
    .bind(DEFAULT_ADMIN_USER, 'admin@claywebcard.com', await hashPassword(env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASS), 'admin', 'business', t, t));
  if (SEED_DEMO) st.push(db.prepare(`INSERT OR IGNORE INTO users(username,email,password_hash,role,plan,premium_since,created_at) VALUES(?,?,?,?,?,?,?)`)
    .bind('demo', 'demo@claywebcard.com', await hashPassword('demo12345'), 'member', 'premium', t, t));
  await db.batch(st);
  const admin = await db.prepare(`SELECT id FROM users WHERE username=?`).bind(DEFAULT_ADMIN_USER).first();
  const ps = [db.prepare(`INSERT OR IGNORE INTO profiles(user_id,full_name,profession,tagline) VALUES(?,?,?,?)`).bind(admin.id, 'Admin CLAYWEBCARD', 'Administrator', 'Pengelola')];
  const demo = SEED_DEMO && await db.prepare(`SELECT id FROM users WHERE username='demo'`).first();
  if (demo) ps.push(db.prepare(`INSERT OR IGNORE INTO profiles(user_id,full_name,profession,tagline,birth_place,birth_date,residence,about,skills,experience,projects,socials,gmail,whatsapp,theme,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(
    demo.id, 'Raka Aditya Pratama', 'Founder & CEO', 'Entrepreneur, Pengusaha, Investor', 'Bandung', '1994-08-17', 'Jakarta Selatan, DKI Jakarta',
    'Saya membangun dan mengembangkan bisnis di bidang kuliner dan retail sejak 2016. Fokus saya adalah menciptakan brand lokal yang rapi secara sistem, kuat secara pemasaran, dan bisa tumbuh berkelanjutan.\n\nSaat ini saya juga aktif sebagai mentor UMKM dan pembicara di berbagai komunitas bisnis.',
    'Kepemimpinan, Strategi Bisnis, Branding, Negosiasi, Digital Marketing, Manajemen Keuangan',
    JSON.stringify([{ title: 'Founder & CEO', company: 'Kopi Senja Group', period: '2019 — Sekarang', desc: 'Membangun jaringan 12 gerai kopi di Jabodetabek.' }, { title: 'Business Development Manager', company: 'PT Niaga Nusantara', period: '2016 — 2019', desc: 'Memimpin ekspansi kemitraan ritel ke 5 kota.' }]),
    JSON.stringify([{ title: 'Kopi Senja', desc: 'Brand kopi lokal dengan sistem waralaba.', link: 'https://example.com' }, { title: 'Kelas Bisnis UMKM', desc: 'Program mentoring 8 minggu untuk pelaku usaha.', link: '' }]),
    JSON.stringify({ instagram: 'rakaaditya', linkedin: 'rakaaditya', tiktok: 'rakaaditya', website: 'https://example.com' }),
    'rakaaditya@gmail.com', '6281234567890', 'noir', t));
  await db.batch(ps);
}

/* ---------------- konteks permintaan ---------------- */
function parseCookies(h) {
  const o = {}; String(h || '').split(/;\s*/).forEach((p) => { const i = p.indexOf('='); if (i > 0) { try { o[p.slice(0, i)] = decodeURIComponent(p.slice(i + 1)); } catch {} } }); return o;
}

class Ctx {
  constructor(req, env, exec) {
    this.req = req; this.env = env; this.exec = exec; this.db = env.DB; this.url = new URL(req.url);
    this.origin = this.url.origin; this.cookies = parseCookies(req.headers.get('Cookie'));
    this.setCookies = []; this.user = null; this.settings = null; this.form = null;
    this.secure = this.url.protocol === 'https:';
    this.csrf = /^[a-f0-9]{32}$/.test(this.cookies.cwc_csrf || '') ? this.cookies.cwc_csrf : null;
    if (!this.csrf) { this.csrf = randHex(16); this.cookie('cwc_csrf', this.csrf, { maxAge: 60 * 60 * 24 * 30 }); }
    this.flashes = [];
    if (this.cookies.cwc_flash) { try { this.flashes = JSON.parse(decodeURIComponent(escape(atob(this.cookies.cwc_flash)))); } catch {} this.cookie('cwc_flash', '', { maxAge: 0 }); }
    this.newFlashes = [];
  }
  cookie(name, val, { maxAge, httpOnly = true } = {}) {
    let c = `${name}=${encodeURIComponent(val)}; Path=/; SameSite=Lax`;
    if (maxAge !== undefined) c += `; Max-Age=${maxAge}`;
    if (httpOnly) c += '; HttpOnly';
    if (this.secure) c += '; Secure';
    this.setCookies.push(c);
  }
  flash(type, msg) { this.newFlashes.push([type, msg]); }
  link(path = '/') { return this.origin + path; }
  cardUrl(username, page = '') { return this.origin + '/u/' + encodeURIComponent(username) + (page ? '/' + page : ''); }
  setting(k, d = '') { return this.settings?.[k] ?? d; }
  later(p) { if (this.exec?.waitUntil) this.exec.waitUntil(p.catch(() => {})); else return p.catch(() => {}); }
  async loadSettings() { const { results } = await this.db.prepare('SELECT key,value FROM settings').all(); this.settings = Object.fromEntries(results.map((r) => [r.key, r.value])); }
  async loadUser() {
    const sid = this.cookies.cwc_sess;
    if (!sid || !/^[a-f0-9]{64}$/.test(sid)) return;
    const u = await this.db.prepare(`SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=? AND s.expires_at>?`).bind(sid, Date.now()).first();
    if (u && u.status === 'active') { this.user = u; this.sid = sid; }
  }
  async getForm() { if (!this.form) this.form = await this.req.formData(); return this.form; }
  async post(k, d = '') { const v = (await this.getForm()).get(k); return typeof v === 'string' ? v.trim() : d; }
  async csrfOk() { const t = (await this.getForm()).get('_csrf'); return typeof t === 'string' && t === this.csrf; }
  csrfField() { return `<input type="hidden" name="_csrf" value="${e(this.csrf)}">`; }
  ip() { return this.req.headers.get('CF-Connecting-IP') || 'local'; }
  finalize(res) {
    if (this.newFlashes.length) this.cookie('cwc_flash', btoa(unescape(encodeURIComponent(JSON.stringify(this.newFlashes)))), { maxAge: 120 });
    const h = new Headers(res.headers);
    for (const c of this.setCookies) h.append('Set-Cookie', c);
    h.set('X-Content-Type-Options', 'nosniff'); h.set('X-Frame-Options', 'SAMEORIGIN'); h.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    return new Response(res.body, { status: res.status, headers: h });
  }
}

const html = (body, status = 200) => new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
const redirect = (to) => new Response(null, { status: 303, headers: { Location: to } });

async function loginUser(ctx, u) {
  const sid = randHex(32);
  await ctx.db.batch([
    ctx.db.prepare('INSERT INTO sessions(id,user_id,expires_at) VALUES(?,?,?)').bind(sid, u.id, Date.now() + SESSION_DAYS * 864e5),
    ctx.db.prepare('UPDATE users SET last_login=? WHERE id=?').bind(now(), u.id),
    ctx.db.prepare('DELETE FROM sessions WHERE expires_at<?').bind(Date.now()),
  ]);
  ctx.cookie('cwc_sess', sid, { maxAge: SESSION_DAYS * 86400 });
}

async function getProfile(ctx, userId) {
  let p = await ctx.db.prepare('SELECT * FROM profiles WHERE user_id=?').bind(userId).first();
  if (!p) { await ctx.db.prepare('INSERT INTO profiles(user_id) VALUES(?)').bind(userId).run(); p = await ctx.db.prepare('SELECT * FROM profiles WHERE user_id=?').bind(userId).first(); }
  p.experience_list = json(p.experience, []); p.projects_list = json(p.projects, []); p.socials_list = json(p.socials, {});
  p.skills_list = splitList(p.skills); p.tags_list = splitList(p.tagline);
  p.gallery_list = json(p.gallery, []); p.biz_obj = json(p.biz, {});
  return p;
}
const findUser = (ctx, username) => ctx.db.prepare('SELECT * FROM users WHERE username=?').bind(username).first();
const userById = (ctx, id) => ctx.db.prepare('SELECT * FROM users WHERE id=?').bind(id).first();
const photoUrl = (id) => (id ? '/photo/' + id : '');

function completeness(p) {
  const f = ['full_name', 'profession', 'tagline', 'birth_date', 'residence', 'about', 'skills', 'gmail', 'whatsapp', 'photo'];
  let n = f.filter((k) => String(p[k] || '').trim()).length;
  if (p.experience_list.length) n++; if (p.projects_list.length) n++; if (Object.values(p.socials_list).some(Boolean)) n++;
  return Math.round((n / (f.length + 3)) * 100);
}

function wibDay(offsetDays = 0) {
  const d = new Date(Date.now() + 7 * 3600e3 - offsetDays * 864e5);
  return d.toISOString().slice(0, 10);
}
const BOT_RE = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|telegram|preview|curl|wget|python|headless/i;
function track(ctx, owner, kind) {
  const v = ctx.user;
  if (v && (v.id === owner.id || v.role === 'admin')) return;
  if (BOT_RE.test(ctx.req.headers.get('User-Agent') || '')) return;
  return ctx.later(ctx.db.prepare(`INSERT INTO stats(user_id,day,kind,n) VALUES(?,?,?,1) ON CONFLICT(user_id,day,kind) DO UPDATE SET n=n+1`).bind(owner.id, wibDay(), kind).run());
}

/* ---------------- layout ---------------- */
function brandLogo() { return `<a class="brand" href="/">${brandMark()}<span class="brand-word">CLAY<span>WEBCARD</span></span></a>`; }

function page(ctx, title, body, opt = {}) {
  const u = ctx.user, desc = opt.desc || 'CLAYWEBCARD — portofolio online & kartu nama digital premium.';
  const og = opt.ogImage || ctx.link('/assets/img/og-image.png');
  const nav = opt.nav === false ? '' : `
<header class="topbar"><div class="wrap topbar-in">${brandLogo()}
  <button class="nav-toggle" aria-label="Menu" aria-expanded="false" data-nav-toggle><span></span><span></span></button>
  <nav class="nav" data-nav>${u ? `
    <a href="/dashboard">Dashboard</a><a href="/edit">Edit Profil</a>${u.role === 'admin' ? '<a href="/admin">Admin</a>' : ''}<a href="/account">Akun</a>
    <form method="post" action="/logout" class="inline">${ctx.csrfField()}<button class="btn btn-ghost btn-sm">Keluar</button></form>` : `
    <a href="/#template">Template</a><a href="/#paket">Paket</a><a href="/login">Masuk</a><a class="btn btn-gold btn-sm" href="/register">Daftar</a>`}
  </nav></div></header>`;
  const fl = ctx.flashes.length ? `<div class="flashes wrap">${ctx.flashes.map(([t, m]) => `<div class="flash flash-${e(t)}" role="status">${e(m)}</div>`).join('')}</div>` : '';
  const scripts = (opt.scripts || []).map((s) => `<script src="/assets/js/${s}?v=3"></script>`).join('');
  return `<!doctype html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${e(title)} · CLAYWEBCARD</title><meta name="description" content="${e(desc)}"><meta name="theme-color" content="#0B0B0C">
<meta property="og:title" content="${e(title)} · CLAYWEBCARD"><meta property="og:description" content="${e(desc)}"><meta property="og:image" content="${e(og)}"><meta property="og:type" content="website">
<link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png"><link rel="manifest" href="/site.webmanifest">
<link rel="stylesheet" href="/assets/css/style.css?v=3"></head>
<body class="${e(opt.body || '')}"${opt.bodyStyle ? ` style="${e(opt.bodyStyle)}"` : ''}>${nav}${opt.top || ''}${fl}<main>${body}</main>
${opt.footer === false ? '' : opt.footer || `<footer class="footer"><div class="wrap footer-in">${brandLogo()}<p class="muted small">&copy; ${new Date().getFullYear()} CLAYWEBCARD. ${e(ctx.setting('site_tagline'))}</p></div></footer>`}
${scripts}<script src="/assets/js/app.js?v=3"></script></body></html>`;
}

function unavailable(ctx, msg = 'Kartu ini belum aktif atau tidak ditemukan.') {
  return html(page(ctx, 'Kartu tidak tersedia', `<section class="wrap narrow center pad-xl"><div class="panel center">${brandMark('brand-mark lg')}<h1 class="h2">Kartu tidak tersedia</h1><p class="muted">${e(msg)}</p><a class="btn btn-gold" href="/">Buat kartu Anda</a></div></section>`), 404);
}

/** WebCard: depan = nama klien, belakang = QR. opt: {theme, style, logo, flip} */
function webcardHtml(p, qrUrl, id = 'wc', opt = {}) {
  const name = p.full_name || 'Nama Anda', tags = p.tags_list || splitList(p.tagline), flip = opt.flip !== false;
  const mark = opt.logo ? `<img class="wc-logo" src="${e(opt.logo)}" alt="">` : brandMark('wc-mark');
  return `<div class="wc theme-${e(opt.theme || 'noir')}" id="${e(id)}"${opt.style ? ` style="${e(opt.style)}"` : ''} ${flip ? 'data-flip tabindex="0" role="button" aria-label="Balik kartu"' : ''}><div class="wc-inner">
  <div class="wc-face wc-front">
    <div class="wc-top"><span class="wc-brand"><b>CLAY WEBCARD</b></span><span class="wc-chip" aria-hidden="true"></span></div>
    <div><p class="wc-name">${e(name)}</p>${p.profession ? `<div class="wc-role">${e(p.profession)}</div>` : ''}</div>
    <div class="wc-bottom"><span class="wc-tag">${e(tags.slice(0, 3).join(' · '))}</span>${mark}</div>
  </div>
  ${opt.front ? '' : `<div class="wc-face wc-back">
    <div class="wc-qr" data-qr="${e(qrUrl)}"></div>
    <div><h3>${e(name)}</h3><p>Pindai kode QR untuk melihat profil, portofolio, dan kontak lengkap.</p>
      <span class="wc-url">${e(qrUrl.replace(/^https?:\/\//, '').replace(/\?.*$/, ''))}</span><span class="wc-brand"><b>CLAY WEBCARD</b></span></div>
  </div>`}</div></div>`;
}

function namecardHtml(p, opt = {}) {
  const soc = Object.entries(p.socials_list).filter(([k, v]) => v && NETWORKS[k]).slice(0, 3);
  const mark = opt.logo ? `<img class="wc-logo" src="${e(opt.logo)}" alt="">` : brandMark();
  return `<div class="nc-wrap theme-${e(opt.theme || 'noir')}"${opt.style ? ` style="${e(opt.style)}"` : ''}><div class="nc"><div>
    <p class="nc-name">${e(p.full_name || 'Nama Anda')}</p><p class="nc-tag">${e(p.tags_list.slice(0, 3).join(' · '))}</p><div class="nc-line"></div>
    <ul class="nc-list">${p.birth_date ? `<li>${icon('cake')}${e((p.birth_place ? p.birth_place + ', ' : '') + tanggalId(p.birth_date))}</li>` : ''}
    ${soc.map(([k, v]) => `<li>${icon(k)}${e(socialHandle(k, v))}</li>`).join('')}</ul>
  </div><div class="nc-side">${mark}<small>CLAYWEBCARD</small></div></div></div>`;
}

function cardSwitcher(username, active) {
  const items = [['', 'user', 'Portofolio'], ['webcard', 'qrcode', 'WebCard'], ['kartu', 'idcard', 'Kartu Nama']];
  return `<div class="btn-row no-print" style="justify-content:center">${items.map(([pg, ic, l]) => `<a class="btn ${pg === active ? 'btn-gold' : 'btn-ghost'} btn-sm" href="/u/${encodeURIComponent(username)}${pg ? '/' + pg : ''}">${icon(ic)} ${l}</a>`).join('')}</div>`;
}

const PVC_NOTE = 'Kartu fisik berbahan PVC, ukuran standar kartu ATM (85,6 × 54 mm), dengan QR tercetak. Bukan kartu NFC — gambar chip pada desain hanya ornamen.';

function priceCards(ctx, opt = {}) {
  const pr = prices(ctx), off = (x) => Math.round((1 - x.now / x.old) * 100);
  const bizMsg = 'Halo admin CLAYWEBCARD, saya tertarik dengan Paket BISNIS. Mohon info detail dan harganya.';
  const list = (items) => `<ul class="ticks">${items.map((i) => `<li>${icon(i[0] ? 'check' : 'close')} <span${i[0] ? '' : ' class="muted"'}>${i[1]}</span></li>`).join('')}</ul>`;
  const card = (key, tier, price, items, cta, hot) => `<div class="price-card${hot ? ' hot' : ''}">${hot ? '<div class="ribbon">Paling laris</div>' : ''}
    <div class="tier">${tier}</div>${price}<small class="muted">${key === 'business' ? 'Harga menyesuaikan kebutuhan tim' : 'per ' + PERIOD_MONTHS + ' bulan'}</small>${list(items)}${cta}</div>`;
  const priceHtml = (x) => `<div class="price-old">${e(rupiah(x.old))} <span class="off">-${off(x)}%</span></div><div class="price">${e(rupiah(x.now))}</div>`;
  const cta = (key) => opt.buy ? opt.buy(key) : `<a class="btn ${key === 'premium' ? 'btn-gold' : 'btn-outline'} btn-block" href="${ctx.user ? '/dashboard' : '/register'}">Pilih ${PLANS[key].label}</a>`;
  return `<div class="price-grid">
  ${card('reguler', 'REGULER', priceHtml(pr.reguler), [[1, 'Portofolio online, WebCard QR &amp; kartu nama'], [1, '<b>5 template</b> kartu'], [1, 'Download QR (PNG) &amp; simpan kontak'], [1, 'Maks. 3 pengalaman, 3 project, 4 sosial media'], [0, 'Statistik &amp; tukar kontak'], [0, 'Kartu fisik PVC']], cta('reguler'))}
  ${card('premium', 'PREMIUM', priceHtml(pr.premium), [[1, 'Semua fitur Reguler, tanpa batas'], [1, '<b>15 template</b> kartu'], [1, 'Galeri foto &amp; video YouTube'], [1, 'Statistik pengunjung &amp; tukar kontak'], [1, 'Badge terverifikasi, tanpa iklan CLAYWEBCARD'], [1, '<b>Gratis kartu fisik PVC</b>']], cta('premium'), true)}
  ${card('business', 'BISNIS', `<div class="price-old">&nbsp;</div><div class="price price-sm">Hubungi Admin</div>`, [[1, 'Semua fitur Premium'], [1, 'Warna brand &amp; logo usaha di kartu'], [1, 'Profil usaha: layanan, jam buka, lokasi'], [1, 'Ekspor kontak ke Excel (CSV)'], [1, 'Untuk tim — beberapa kartu sekaligus'], [1, '<b>Gratis kartu fisik PVC</b>']],
    `<a class="btn btn-outline btn-block" href="${e(waLink(ctx.setting('business_wa') || ctx.setting('admin_wa'), bizMsg))}" target="_blank" rel="noopener">${icon('whatsapp')} Hubungi Admin</a>`)}
  </div><p class="hint center" style="margin-top:22px">${e(PVC_NOTE)}</p>`;
}

/* ---------------- halaman publik ---------------- */
async function homePage(ctx) {
  const demo = await findUser(ctx, 'demo');
  const dp = demo ? await getProfile(ctx, demo.id) : { full_name: 'Raka Aditya Pratama', profession: 'Founder & CEO', tags_list: ['Entrepreneur', 'Pengusaha'], tagline: '' };
  const demoUrl = ctx.cardUrl('demo'), pr = prices(ctx);
  const showcase = [['noir', 'Reguler'], ['ivory', 'Reguler'], ['midnight', 'Reguler'], ['marble', 'Premium'], ['rosegold', 'Premium']];
  return html(page(ctx, 'Portofolio & Kartu Nama Digital Premium', `
<section class="hero"><div class="wrap hero-grid"><div>
  <span class="eyebrow">Portofolio · WebCard · Kartu Nama</span>
  <h1>Identitas digital<br><span class="gold-text">yang berkelas.</span></h1>
  <p class="lead">Satu tautan untuk memperkenalkan diri Anda secara profesional: foto, profil, pengalaman, project, keahlian, media sosial, dan kontak — lengkap dengan WebCard ber-QR dan kartu fisik PVC.</p>
  <div class="btn-row"><a class="btn btn-gold" href="/register">Buat Kartu Saya ${icon('arrow-right')}</a>${demo ? `<a class="btn btn-outline" href="${e(demoUrl)}">Lihat Contoh</a>` : ''}</div>
  <div class="hero-meta"><div><b>${e(rupiah(pr.reguler.now))}</b>Mulai dari</div><div><b>15</b>Template kartu</div><div><b>PVC</b>Kartu fisik</div></div>
</div><div class="hero-card">${webcardHtml(dp, demoUrl, 'wc-hero', { theme: themeFor(dp, 2) })}</div></div></section>

<section class="section" id="template"><div class="wrap">
  <div class="section-head"><span class="eyebrow">Template kartu</span><h2>Pilih gaya yang mewakili Anda</h2><p class="muted">5 template untuk paket Reguler, 15 template untuk Premium dan Bisnis. Ganti kapan saja dari dashboard.</p></div>
  <div class="tpl-show">${showcase.map(([t, tier], i) => `<figure>${webcardHtml(dp, demoUrl, 'tpl-' + i, { theme: t, flip: false, front: true })}<figcaption>${e(THEME_BY_ID[t].name)} · <span class="gold">${tier}</span></figcaption></figure>`).join('')}</div>
  <p class="center muted small" style="margin-top:26px">+ 10 template lainnya: ${THEMES.filter((t) => !showcase.some((s) => s[0] === t.id)).map((t) => e(t.name)).join(', ')}.</p>
</div></section>

<section class="section" id="fitur"><div class="wrap">
  <div class="section-head"><span class="eyebrow">Yang Anda dapatkan</span><h2>Tiga cara tampil profesional</h2><p class="muted">Semua dikelola dari satu dashboard. Ubah data kapan saja, kartu Anda langsung ikut diperbarui.</p></div>
  <div class="grid-3">
    <div class="feature"><div class="fi">${icon('user')}</div><h3>Portofolio Online</h3><p>Foto utama, nama &amp; profesi, tagline, tanggal lahir, tempat tinggal, pengalaman, project, skill, about me, media sosial, Gmail, dan WhatsApp.</p></div>
    <div class="feature"><div class="fi">${icon('qrcode')}</div><h3>WebCard + Kartu PVC</h3><p>Depan menampilkan nama Anda, belakang berisi QR menuju portofolio. Pelanggan Premium &amp; Bisnis mendapat versi fisiknya dalam bentuk kartu PVC.</p></div>
    <div class="feature"><div class="fi">${icon('idcard')}</div><h3>Kartu Nama Landscape</h3><p>Ukuran standar 9 × 5,5 cm: nama, tanggal lahir, media sosial, dan tagline. Siap dicetak dan muat di dompet kartu nama.</p></div>
  </div></div></section>

<section class="section" id="paket"><div class="wrap">
  <div class="section-head"><span class="eyebrow">Paket</span><h2>Pilih paket Anda</h2><p class="muted">Harga promo, aktif ${PERIOD_MONTHS} bulan dan bisa diperpanjang. Upgrade dari Reguler ke Premium cukup bayar selisihnya.</p></div>
  ${priceCards(ctx)}
</div></section>`, { scripts: ['qrcode.js'] }));
}

function authShell(ctx, title, sub, inner, foot) {
  return html(page(ctx, title, `<section class="auth"><div class="narrow" style="margin:auto"><div class="panel">${brandMark('brand-mark lg')}<h1>${e(title)}</h1><p class="sub">${e(sub)}</p>${inner}<p class="auth-foot">${foot}</p></div></div></section>`));
}

async function loginPage(ctx) {
  if (ctx.user) return redirect('/dashboard');
  let next = ctx.url.searchParams.get('next') || '', error = '', login = '';
  if (ctx.req.method === 'POST') {
    if (!(await ctx.csrfOk())) return csrfFail(ctx);
    next = await ctx.post('next'); login = await ctx.post('login'); const pass = (await ctx.getForm()).get('password') || '';
    const ip = ctx.ip();
    const lf = await ctx.db.prepare('SELECT * FROM login_attempts WHERE k=?').bind(ip).first();
    if (lf && lf.n >= 5 && Date.now() - lf.t < 300000) error = 'Terlalu banyak percobaan. Coba lagi dalam 5 menit.';
    else {
      const u = await ctx.db.prepare('SELECT * FROM users WHERE username=? OR email=?').bind(login, login).first();
      if (u && await verifyPassword(pass, u.password_hash)) {
        if (u.status !== 'active') error = 'Akun Anda sedang dinonaktifkan. Hubungi admin.';
        else {
          await ctx.db.prepare('DELETE FROM login_attempts WHERE k=?').bind(ip).run();
          await loginUser(ctx, u);
          ctx.flash('success', `Selamat datang kembali, ${u.username}.`);
          if (/^\/[^/\\]/.test(next)) return redirect(next);
          return redirect(u.role === 'admin' ? '/admin' : '/dashboard');
        }
      } else {
        const n = lf && Date.now() - lf.t < 300000 ? lf.n + 1 : 1;
        await ctx.db.prepare('INSERT OR REPLACE INTO login_attempts(k,n,t) VALUES(?,?,?)').bind(ip, n, Date.now()).run();
        error = 'Username/email atau password salah.';
      }
    }
  }
  if (!/^\/[^/\\]/.test(next)) next = '';
  return authShell(ctx, 'Masuk', 'Kelola portofolio dan WebCard Anda.', `
    ${error ? `<div class="flash flash-error">${e(error)}</div>` : ''}
    <form method="post" action="/login">${ctx.csrfField()}<input type="hidden" name="next" value="${e(next)}">
      <label class="field"><span>Username atau email</span><input type="text" name="login" value="${e(login)}" required autofocus autocomplete="username"></label>
      <label class="field"><span>Password</span><input type="password" name="password" required autocomplete="current-password"></label>
      <button class="btn btn-gold btn-block" type="submit">Masuk</button></form>`,
    `Belum punya akun? <a href="/register">Daftar sekarang</a><br><span class="small">Lupa password? Hubungi admin melalui <a href="${e(waLink(ctx.setting('admin_wa'), 'Halo admin CLAYWEBCARD, saya lupa password akun saya.'))}" target="_blank" rel="noopener">WhatsApp</a>.</span>`);
}

async function registerPage(ctx) {
  if (ctx.user) return redirect('/dashboard');
  const errors = [], v = { username: '', email: '', full_name: '' };
  if (ctx.req.method === 'POST') {
    if (!(await ctx.csrfOk())) return csrfFail(ctx);
    v.username = (await ctx.post('username')).toLowerCase(); v.email = (await ctx.post('email')).toLowerCase(); v.full_name = await ctx.post('full_name');
    const f = await ctx.getForm(), pass = String(f.get('password') || ''), pass2 = String(f.get('password2') || '');
    if (!validUsername(v.username)) errors.push('Username 3–24 karakter: huruf kecil, angka, titik, atau garis bawah.');
    if (['admin', 'administrator', 'root', 'demo', 'support', 'claywebcard'].includes(v.username)) errors.push('Username tersebut tidak tersedia.');
    if (!validEmail(v.email)) errors.push('Alamat email tidak valid.');
    if (!v.full_name || v.full_name.length > 80) errors.push('Nama lengkap wajib diisi (maks. 80 karakter).');
    if (pass.length < 8) errors.push('Password minimal 8 karakter.');
    if (pass !== pass2) errors.push('Konfirmasi password tidak sama.');
    if (!errors.length) {
      const { results } = await ctx.db.prepare('SELECT username,email FROM users WHERE username=? OR email=?').bind(v.username, v.email).all();
      for (const r of results) { if (r.username.toLowerCase() === v.username) errors.push('Username sudah digunakan.'); if (r.email.toLowerCase() === v.email) errors.push('Email sudah terdaftar.'); }
    }
    if (!errors.length) {
      const r = await ctx.db.prepare('INSERT INTO users(username,email,password_hash,created_at) VALUES(?,?,?,?)').bind(v.username, v.email, await hashPassword(pass), now()).run();
      const id = r.meta.last_row_id;
      await ctx.db.prepare('INSERT INTO profiles(user_id,full_name,gmail) VALUES(?,?,?)').bind(id, v.full_name, v.email).run();
      await loginUser(ctx, { id });
      ctx.flash('success', 'Akun berhasil dibuat. Lengkapi profil Anda, lalu pilih paket untuk mengaktifkan kartu.');
      return redirect('/dashboard');
    }
  }
  return authShell(ctx, 'Buat Akun', 'Gratis untuk mencoba — lihat pratinjau sebelum memilih paket.', `
    ${errors.map((x) => `<div class="flash flash-error">${e(x)}</div>`).join('')}
    <form method="post" action="/register">${ctx.csrfField()}
      <label class="field"><span>Nama lengkap</span><input type="text" name="full_name" value="${e(v.full_name)}" required maxlength="80" autocomplete="name"></label>
      <label class="field"><span>Username</span><input type="text" name="username" value="${e(v.username)}" required pattern="[a-z0-9._]{3,24}" maxlength="24" autocomplete="username">
        <small class="hint">Akan menjadi alamat kartu Anda: ${e(ctx.url.host)}/u/<b>username</b></small></label>
      <label class="field"><span>Email</span><input type="email" name="email" value="${e(v.email)}" required autocomplete="email"></label>
      <div class="grid-2"><label class="field"><span>Password</span><input type="password" name="password" required minlength="8" autocomplete="new-password"></label>
      <label class="field"><span>Ulangi password</span><input type="password" name="password2" required minlength="8" autocomplete="new-password"></label></div>
      <button class="btn btn-gold btn-block" type="submit">Daftar</button></form>`,
    `Sudah punya akun? <a href="/login">Masuk</a>`);
}

async function logout(ctx) {
  if (ctx.req.method === 'POST' && await ctx.csrfOk()) {
    if (ctx.sid) await ctx.db.prepare('DELETE FROM sessions WHERE id=?').bind(ctx.sid).run();
    ctx.cookie('cwc_sess', '', { maxAge: 0 }); ctx.flash('info', 'Anda telah keluar.');
  }
  return redirect('/login');
}

function csrfFail(ctx) { return html(page(ctx, 'Sesi kedaluwarsa', `<section class="wrap narrow center pad-xl"><div class="panel">Sesi formulir kedaluwarsa. Silakan muat ulang halaman dan coba lagi.</div></section>`), 419); }
function needLogin(ctx) { ctx.flash('info', 'Silakan masuk terlebih dahulu.'); return redirect('/login?next=' + encodeURIComponent(ctx.url.pathname + ctx.url.search)); }

async function accountPage(ctx) {
  const u = ctx.user; if (!u) return needLogin(ctx);
  if (ctx.req.method === 'POST') {
    if (!(await ctx.csrfOk())) return csrfFail(ctx);
    const f = await ctx.getForm(), cur = String(f.get('current') || ''), nw = String(f.get('new') || ''), nw2 = String(f.get('new2') || ''), email = (await ctx.post('email')).toLowerCase();
    if (!(await verifyPassword(cur, u.password_hash))) ctx.flash('error', 'Password saat ini salah.');
    else if (!validEmail(email)) ctx.flash('error', 'Email tidak valid.');
    else if (nw && nw.length < 8) ctx.flash('error', 'Password baru minimal 8 karakter.');
    else if (nw !== nw2) ctx.flash('error', 'Konfirmasi password baru tidak sama.');
    else if (await ctx.db.prepare('SELECT id FROM users WHERE email=? AND id<>?').bind(email, u.id).first()) ctx.flash('error', 'Email sudah dipakai akun lain.');
    else {
      const st = [ctx.db.prepare('UPDATE users SET email=? WHERE id=?').bind(email, u.id)];
      if (nw) { st.push(ctx.db.prepare('UPDATE users SET password_hash=? WHERE id=?').bind(await hashPassword(nw), u.id)); st.push(ctx.db.prepare('DELETE FROM sessions WHERE user_id=? AND id<>?').bind(u.id, ctx.sid)); }
      await ctx.db.batch(st); ctx.flash('success', 'Pengaturan akun disimpan.');
    }
    return redirect('/account');
  }
  const defaultPw = u.role === 'admin' && await verifyPassword(ctx.env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASS, u.password_hash);
  const dl = daysLeft(u);
  return html(page(ctx, 'Akun', `<section class="page"><div class="narrow" style="margin:auto">
    <div class="page-title"><div><span class="eyebrow">Akun</span><h1>Keamanan Akun</h1></div></div>
    ${defaultPw ? '<div class="flash flash-error">Anda masih memakai password admin bawaan. Segera ganti password di bawah ini.</div>' : ''}
    <div class="panel"><dl class="kv" style="margin-bottom:24px"><dt>Username</dt><dd>${e(u.username)}</dd><dt>Peran</dt><dd>${u.role === 'admin' ? 'Admin' : 'Member'}</dd>
      <dt>Paket</dt><dd>${planBadge(u)}</dd>${u.plan_expires_at && u.role !== 'admin' ? `<dt>Aktif sampai</dt><dd>${e(tanggalId(u.plan_expires_at))}${dl > 0 ? ` (${dl} hari lagi)` : ''}</dd>` : ''}<dt>Terdaftar</dt><dd>${e(tanggalId(u.created_at))}</dd></dl>
      <form method="post" action="/account">${ctx.csrfField()}
        <label class="field"><span>Email</span><input type="email" name="email" value="${e(u.email)}" required></label>
        <div class="grid-2"><label class="field"><span>Password baru</span><input type="password" name="new" minlength="8" autocomplete="new-password"><small class="hint">Kosongkan jika tidak diganti.</small></label>
        <label class="field"><span>Ulangi password baru</span><input type="password" name="new2" minlength="8" autocomplete="new-password"></label></div>
        <label class="field"><span>Password saat ini (wajib)</span><input type="password" name="current" required autocomplete="current-password"></label>
        <button class="btn btn-gold">Simpan</button></form></div></div></section>`));
}

/* ---------------- dashboard ---------------- */
function orderPlan(u, pkg, pr) {
  // Menentukan jenis & nominal pesanan
  const cur = effPlan(u);
  if (cur === pkg) return { kind: 'perpanjang', amount: pr[pkg].now };
  if (cur === 'reguler' && pkg === 'premium') return { kind: 'upgrade', amount: Math.max(0, pr.premium.now - pr.reguler.now) };
  if (cur === 'premium' || cur === 'business') return null; // tidak bisa turun paket saat masih aktif
  return { kind: 'baru', amount: pr[pkg].now };
}
const KIND_LABEL = { baru: 'Baru', perpanjang: 'Perpanjang', upgrade: 'Upgrade' };

async function dashboardPage(ctx) {
  const u = ctx.user; if (!u) return needLogin(ctx);
  const db = ctx.db, p = await getProfile(ctx, u.id), pr = prices(ctx);
  const order = await db.prepare('SELECT * FROM orders WHERE user_id=? ORDER BY id DESC LIMIT 1').bind(u.id).first();
  const pvc = await db.prepare('SELECT * FROM pvc_requests WHERE user_id=? ORDER BY id DESC LIMIT 1').bind(u.id).first();

  if (ctx.req.method === 'POST') {
    if (!(await ctx.csrfOk())) return csrfFail(ctx);
    const act = await ctx.post('action');
    if (act === 'order') {
      const pkg = (await ctx.post('package')) === 'premium' ? 'premium' : 'reguler', op = orderPlan(u, pkg, pr);
      if (order && order.status === 'pending') ctx.flash('info', 'Masih ada permintaan yang menunggu verifikasi admin.');
      else if (!op) ctx.flash('error', 'Paket Anda saat ini lebih tinggi. Pilihan ini bisa dipakai setelah masa aktif berakhir.');
      else {
        await db.prepare('INSERT INTO orders(user_id,package,kind,amount,note,created_at) VALUES(?,?,?,?,?,?)').bind(u.id, pkg.toUpperCase(), op.kind, op.amount, cut(await ctx.post('note'), 300), now()).run();
        ctx.flash('success', `Permintaan ${KIND_LABEL[op.kind].toLowerCase()} paket ${PLANS[pkg].label} (${rupiah(op.amount)}) terkirim. Admin akan memverifikasi pembayaran Anda.`);
      }
    } else if (act === 'pvc') {
      if (level(u) < 2) ctx.flash('error', 'Kartu PVC tersedia untuk paket Premium dan Bisnis.');
      else if (pvc && pvc.status !== 'ditolak') ctx.flash('info', 'Anda sudah mengajukan kartu PVC.');
      else {
        const name = cut(await ctx.post('name_on_card'), 60), phone = normalizeWa(await ctx.post('phone')), addr = cut(await ctx.post('address'), 400);
        if (!name || phone.length < 9 || addr.length < 15) ctx.flash('error', 'Lengkapi nama di kartu, nomor HP, dan alamat pengiriman.');
        else { await db.prepare('INSERT INTO pvc_requests(user_id,name_on_card,phone,address,theme,created_at) VALUES(?,?,?,?,?,?)').bind(u.id, name, phone, addr, themeFor(p, level(u)), now()).run(); ctx.flash('success', 'Permintaan kartu PVC terkirim. Kami akan mengabari saat kartu dikirim.'); }
      }
    }
    return redirect('/dashboard');
  }

  const lvl = level(u), plan = effPlan(u), cardUrl = ctx.cardUrl(u.username), comp = completeness(p), dl = daysLeft(u);
  const waMsg = (pkg, op, id) => `Halo admin CLAYWEBCARD, saya ingin ${KIND_LABEL[op.kind].toLowerCase()} Paket ${PLANS[pkg].label.toUpperCase()} (${rupiah(op.amount)}).\nUsername: ${u.username}\nNama: ${p.full_name}` + (id ? `\nNo. permintaan: #${id}` : '');
  const links = `<a class="tile" href="${e(cardUrl)}" target="_blank">${icon('user')}<b>Portofolio</b><span>Halaman profil lengkap</span></a>
    <a class="tile" href="${e(cardUrl)}/webcard" target="_blank">${icon('qrcode')}<b>WebCard</b><span>Kartu + QR</span></a>
    <a class="tile" href="${e(cardUrl)}/kartu" target="_blank">${icon('idcard')}<b>Kartu Nama</b><span>Landscape 9 × 5,5 cm</span></a>`;

  // --- Panel paket
  let planPanel;
  const pending = order && order.status === 'pending';
  const buyForm = (pkg, label, cls) => {
    const op = orderPlan(u, pkg, pr); if (!op) return '';
    return `<form method="post" action="/dashboard">${ctx.csrfField()}<input type="hidden" name="action" value="order"><input type="hidden" name="package" value="${pkg}"><input type="hidden" name="note" value="">
      <button class="btn ${cls} btn-block" type="submit">${label} — ${e(rupiah(op.amount))}</button></form>`;
  };
  const payBox = `<span class="label" style="margin-top:18px">Cara pembayaran</span><div class="paybox">${e(ctx.setting('payment_info'))}</div><p class="hint">Setelah transfer, klik tombol paket di atas. Admin akan mengaktifkan setelah pembayaran dicek.</p>`;
  if (u.role === 'admin') planPanel = `<div class="panel"><div class="panel-head"><h3>Akun Admin</h3>${planBadge(u)}</div><p class="muted">Akun admin memiliki semua fitur tanpa batas waktu.</p><div class="link-tiles">${links}</div></div>`;
  else if (pending) {
    const pkg = order.package.toLowerCase();
    planPanel = `<div class="panel" style="border-color:var(--line-2)"><div class="panel-head"><h3>Menunggu verifikasi</h3>${planBadge(u)}</div>
      <div class="flash flash-info">Permintaan #${order.id}: ${KIND_LABEL[order.kind] || 'Baru'} paket ${e(PLANS[pkg]?.label || pkg)} — ${e(rupiah(order.amount))}, dikirim ${e(tanggalId(order.created_at, true))}.</div>
      <a class="btn btn-outline" href="${e(waLink(ctx.setting('admin_wa'), waMsg(pkg, { kind: order.kind, amount: order.amount }, order.id)))}" target="_blank" rel="noopener">${icon('whatsapp')} Konfirmasi ke Admin</a>${payBox}</div>`;
  } else if (lvl === 0) {
    planPanel = `<div class="panel" style="border-color:var(--line-2)"><div class="panel-head"><div><span class="eyebrow">${u.plan !== 'free' ? 'Masa aktif berakhir' : 'Aktifkan kartu Anda'}</span><h3>Pilih paket</h3></div>${planBadge(u)}</div>
      <p class="muted">Portofolio, WebCard, dan Kartu Nama bisa diakses publik setelah paket aktif. Semua paket aktif ${PERIOD_MONTHS} bulan.</p>
      ${order && order.status === 'rejected' ? '<div class="flash flash-error">Permintaan sebelumnya ditolak. Silakan hubungi admin atau ajukan ulang.</div>' : ''}
      ${priceCards(ctx, { buy: (k) => buyForm(k, 'Saya sudah bayar', k === 'premium' ? 'btn-gold' : 'btn-outline') })}${payBox}</div>`;
  } else {
    const warn = dl !== null && dl <= 14;
    planPanel = `<div class="panel"${warn ? ' style="border-color:var(--warn)"' : ''}><div class="panel-head"><h3>Kartu Anda</h3>${planBadge(u)}</div>
      <dl class="kv" style="margin-bottom:18px"><dt>Paket</dt><dd>${PLANS[plan].label}</dd><dt>Aktif sampai</dt><dd>${u.plan_expires_at ? `${e(tanggalId(u.plan_expires_at))} <span class="${warn ? 'gold' : 'muted'}">(${dl} hari lagi)</span>` : 'Tanpa batas'}</dd></dl>
      ${warn ? '<div class="flash flash-info">Masa aktif hampir habis. Perpanjang agar kartu Anda tetap online.</div>' : ''}
      <div class="link-tiles">${links}</div><hr class="divider"><span class="label">Tautan untuk dibagikan</span>
      <div class="copy-row"><input type="text" value="${e(cardUrl)}" readonly onclick="this.select()"><button class="btn btn-outline btn-sm" type="button" data-copy="${e(cardUrl)}">${icon('copy')} Salin</button>
      <a class="btn btn-gold btn-sm" href="${e('https://wa.me/?text=' + encodeURIComponent('Kenalan lebih dekat dengan saya: ' + cardUrl))}" target="_blank" rel="noopener">${icon('whatsapp')} Bagikan</a></div>
      ${plan !== 'business' && u.plan_expires_at ? `<hr class="divider"><div class="grid-2" style="gap:12px">${buyForm(plan, 'Perpanjang ' + PERIOD_MONTHS + ' bulan', 'btn-outline')}${plan === 'reguler' ? buyForm('premium', 'Upgrade ke Premium', 'btn-gold') : ''}</div>${payBox}` : ''}
      ${plan === 'business' && u.plan_expires_at ? `<hr class="divider"><a class="btn btn-outline" href="${e(waLink(ctx.setting('business_wa') || ctx.setting('admin_wa'), `Halo admin, saya ingin perpanjang Paket BISNIS. Username: ${u.username}`))}" target="_blank" rel="noopener">${icon('whatsapp')} Perpanjang via Admin</a>` : ''}
    </div>`;
  }

  // --- Statistik
  let statsPanel;
  if (lvl >= 2) {
    const since = wibDay(29);
    const { results } = await db.prepare('SELECT day,kind,SUM(n) n FROM stats WHERE user_id=? AND day>=? GROUP BY day,kind').bind(u.id, since).all();
    const tot = {}; const daily = {};
    for (const r of results) { tot[r.kind] = (tot[r.kind] || 0) + r.n; if (r.kind === 'view') daily[r.day] = r.n; }
    const days = [...Array(14)].map((_, i) => wibDay(13 - i)), mx = Math.max(1, ...days.map((d) => daily[d] || 0));
    statsPanel = `<div class="panel"><div class="panel-head"><h3>Statistik 30 hari</h3><span class="hint" style="margin:0">Tidak termasuk kunjungan Anda sendiri</span></div>
      <div class="stats stats-4">${[['view', 'Dilihat'], ['qr', 'Scan QR'], ['wa', 'Klik WhatsApp'], ['lead', 'Kontak masuk']].map(([k, l]) => `<div class="stat"><small>${l}</small><b>${tot[k] || 0}</b></div>`).join('')}</div>
      <span class="label">Kunjungan 14 hari terakhir</span><div class="bars">${days.map((d) => `<i style="height:${Math.round(((daily[d] || 0) / mx) * 100)}%" title="${e(tanggalId(d))}: ${daily[d] || 0}"></i>`).join('')}</div>
      <p class="hint">Simpan kontak: ${tot.vcf || 0} · WebCard dibuka: ${tot.webcard || 0} · Kartu nama dibuka: ${tot.kartu || 0}</p></div>`;
  } else statsPanel = `<div class="panel locked-panel"><div class="panel-head"><h3>Statistik & Tukar Kontak</h3><span class="badge badge-premium">${icon('crown')} Premium</span></div><p class="muted">Lihat berapa kali profil Anda dilihat, QR dipindai, tombol WhatsApp diklik, dan kumpulkan kontak calon klien. Tersedia di paket Premium dan Bisnis.</p></div>`;

  // --- Kontak masuk
  let leadsPanel = '';
  if (lvl >= 2) {
    const { results: leads } = await db.prepare('SELECT * FROM leads WHERE user_id=? ORDER BY id DESC LIMIT 30').bind(u.id).all();
    leadsPanel = `<div class="panel"><div class="panel-head"><h3>Kontak masuk</h3>${lvl >= 3 ? `<a class="btn btn-ghost btn-sm" href="/dashboard/leads.csv">${icon('download')} Ekspor CSV</a>` : ''}</div>
      ${leads.length ? `<div class="table-wrap"><table><thead><tr><th>Nama</th><th>Kontak</th><th>Pesan</th><th>Tanggal</th></tr></thead><tbody>${leads.map((l) => `<tr><td><b>${e(l.name)}</b></td>
        <td class="small">${l.phone ? `<a href="${e(waLink(l.phone))}" target="_blank" rel="noopener">${e(prettyWa(l.phone))}</a><br>` : ''}${e(l.email)}</td><td class="small">${e(l.message)}</td><td class="small">${e(tanggalId(l.created_at, true))}</td></tr>`).join('')}</tbody></table></div>`
        : '<p class="muted">Belum ada kontak. Pengunjung bisa meninggalkan kontak lewat formulir "Tinggalkan Kontak" di halaman portofolio Anda.</p>'}</div>`;
  }

  // --- Kartu PVC
  let pvcPanel;
  const pvcStatus = { diminta: ['badge-warn', 'Diminta'], diproses: ['badge-premium', 'Sedang dicetak'], dikirim: ['badge-ok', 'Dikirim'], ditolak: ['badge-err', 'Ditolak'] };
  if (lvl >= 2 && u.role !== 'admin') {
    if (pvc && pvc.status !== 'ditolak') {
      const [cls, lab] = pvcStatus[pvc.status] || ['', pvc.status];
      pvcPanel = `<div class="panel"><div class="panel-head"><h3>Kartu fisik PVC</h3><span class="badge ${cls}">${lab}</span></div>
        <dl class="kv"><dt>Nama di kartu</dt><dd>${e(pvc.name_on_card)}</dd><dt>Template</dt><dd>${e(THEME_BY_ID[pvc.theme]?.name || pvc.theme)}</dd><dt>Dikirim ke</dt><dd>${e(pvc.address)}</dd>${pvc.tracking ? `<dt>No. resi</dt><dd><span class="secret">${e(pvc.tracking)}</span></dd>` : ''}${pvc.note ? `<dt>Catatan</dt><dd>${e(pvc.note)}</dd>` : ''}</dl></div>`;
    } else {
      pvcPanel = `<div class="panel" style="border-color:var(--line-2)"><div class="panel-head"><h3>Klaim kartu fisik PVC — gratis</h3>${icon('idcard', 'ico gold')}</div>
        <p class="muted small">${e(PVC_NOTE)} Desain mengikuti template yang Anda pilih saat ini (<b>${e(THEME_BY_ID[themeFor(p, lvl)].name)}</b>). Ongkos cetak &amp; kirim kami tanggung.</p>
        ${pvc ? '<div class="flash flash-error">Permintaan sebelumnya ditolak' + (pvc.note ? ': ' + e(pvc.note) : '') + '. Silakan ajukan ulang.</div>' : ''}
        <form method="post" action="/dashboard">${ctx.csrfField()}<input type="hidden" name="action" value="pvc">
          <div class="grid-2"><label class="field"><span>Nama di kartu</span><input type="text" name="name_on_card" value="${e(p.full_name)}" maxlength="60" required></label>
          <label class="field"><span>No. HP / WhatsApp penerima</span><input type="tel" name="phone" value="${e(p.whatsapp ? '+' + p.whatsapp : '')}" required></label></div>
          <label class="field"><span>Alamat lengkap pengiriman</span><textarea name="address" rows="3" maxlength="400" required placeholder="Jalan, nomor rumah, RT/RW, kelurahan, kecamatan, kota, kode pos"></textarea></label>
          <button class="btn btn-gold" type="submit">${icon('idcard')} Ajukan kartu PVC</button></form></div>`;
    }
  } else if (u.role !== 'admin') pvcPanel = `<div class="panel locked-panel"><div class="panel-head"><h3>Kartu fisik PVC</h3><span class="badge badge-premium">${icon('crown')} Premium</span></div><p class="muted">Gratis kartu PVC dengan desain template pilihan Anda dan QR tercetak untuk paket Premium &amp; Bisnis.</p></div>`;
  else pvcPanel = '';

  return html(page(ctx, 'Dashboard', `<section class="page"><div class="wrap">
    <div class="page-title"><div><span class="eyebrow">Dashboard</span><h1>Halo, ${e(p.full_name || u.username)}</h1></div><div>${planBadge(u)}</div></div>
    <div class="dash"><div class="stack">${planPanel}${statsPanel}${leadsPanel}</div><div class="stack">
      <div class="panel"><div class="panel-head"><h3>Kelengkapan profil</h3><b class="gold">${comp}%</b></div><div class="progress"><i style="width:${comp}%"></i></div>
        <p class="hint">Template aktif: <b>${e(THEME_BY_ID[themeFor(p, featureLevel(u))].name)}</b></p><a class="btn btn-outline btn-block" style="margin-top:14px" href="/edit">${icon('pen')} Edit profil &amp; template</a></div>
      ${lvl >= 1 ? `<div class="panel center"><span class="label">QR Portofolio</span><div class="mini-qr" data-qr="${e(cardUrl + '?src=qr')}"></div>
        <button class="btn btn-ghost btn-sm" style="margin-top:14px" type="button" data-qr-download="${e(cardUrl + '?src=qr')}" data-name="${e(p.full_name || u.username)}">${icon('download')} Download QR (PNG)</button></div>` : ''}
      ${pvcPanel}
    </div></div></div></section>`, { scripts: ['qrcode.js'] }));
}

async function leadsCsv(ctx) {
  const u = ctx.user; if (!u) return needLogin(ctx);
  if (level(u) < 3) return new Response('Fitur ekspor tersedia di paket Bisnis.', { status: 403 });
  const { results } = await ctx.db.prepare('SELECT * FROM leads WHERE user_id=? ORDER BY id DESC').bind(u.id).all();
  const q = (s) => '"' + String(s ?? '').replace(/"/g, '""') + '"';
  const rows = [['Nama', 'Telepon', 'Email', 'Pesan', 'Tanggal'].map(q).join(',')].concat(results.map((l) => [l.name, l.phone ? '+' + l.phone : '', l.email, l.message, tanggalId(l.created_at, true)].map(q).join(',')));
  return new Response('\uFEFF' + rows.join('\r\n'), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="kontak-claywebcard.csv"' } });
}

/* ---------------- edit profil ---------------- */
function sniffImage(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45) return 'image/webp';
  return null;
}
async function readPhoto(ctx, file) {
  if (!file || typeof file !== 'object' || !file.size) return null;
  const buf = new Uint8Array(await file.arrayBuffer()), mime = sniffImage(buf);
  if (!mime) { ctx.flash('error', 'Format gambar harus JPG, PNG, atau WEBP.'); return null; }
  if (buf.length > MAX_PHOTO_BYTES) { ctx.flash('error', 'Ukuran gambar terlalu besar (maks. 1,5 MB).'); return null; }
  return { id: randHex(12), mime, data: b64(buf) };
}

async function editPage(ctx) {
  const me = ctx.user; if (!me) return needLogin(ctx);
  let target = me;
  const qUser = ctx.url.searchParams.get('user');
  if (qUser && me.role === 'admin') target = (await userById(ctx, +qUser)) || me;
  const uid = target.id, self = '/edit' + (uid !== me.id ? '?user=' + uid : '');
  const p = await getProfile(ctx, uid), lvl = featureLevel(target), unl = lvl >= 2;

  if (ctx.req.method === 'POST') {
    if (!(await ctx.csrfOk())) return csrfFail(ctx);
    const f = await ctx.getForm(), g = (k) => String(f.get(k) || '').trim(), all = (k) => f.getAll(k).map((x) => String(x));
    let exp = [], proj = [];
    const et = all('exp_title[]'), ec = all('exp_company[]'), ep = all('exp_period[]'), ed = all('exp_desc[]');
    et.forEach((t, i) => { const r = { title: cut(t, 100), company: cut(ec[i], 100), period: cut(ep[i], 60), desc: cut(ed[i], 600) }; if (r.title || r.company) exp.push(r); });
    const pt = all('pj_title[]'), pd = all('pj_desc[]'), pl = all('pj_link[]');
    pt.forEach((t, i) => { const l = cut(pl[i], 300); const r = { title: cut(t, 100), desc: cut(pd[i], 600), link: l ? safeUrl(l) : '' }; if (r.title) proj.push(r); });
    let soc = {}; for (const k of Object.keys(NETWORKS)) { const v = cut(f.get(`soc[${k}]`), 200); if (v) soc[k] = v; }
    if (!unl) {
      if (exp.length > LIMITS.exp || proj.length > LIMITS.proj || Object.keys(soc).length > LIMITS.soc) ctx.flash('info', `Paket Reguler: maks. ${LIMITS.exp} pengalaman, ${LIMITS.proj} project, ${LIMITS.soc} media sosial. Sisanya tidak disimpan — upgrade ke Premium untuk tanpa batas.`);
      exp = exp.slice(0, LIMITS.exp); proj = proj.slice(0, LIMITS.proj); soc = Object.fromEntries(Object.entries(soc).slice(0, LIMITS.soc));
    }
    let birth = g('birth_date'); if (birth && !/^\d{4}-\d{2}-\d{2}$/.test(birth)) birth = '';
    let gmail = g('gmail'); if (gmail && !validEmail(gmail)) { ctx.flash('error', 'Alamat Gmail/email tidak valid.'); gmail = p.gmail; }
    let theme = g('theme'); const tObj = THEME_BY_ID[theme];
    if (!tObj) theme = p.theme || 'noir';
    else if (tObj.tier > lvl) { ctx.flash('error', `Template ${tObj.name} khusus paket Premium.`); theme = p.theme || 'noir'; }

    const st = [], ins = (ph) => st.push(ctx.db.prepare('INSERT INTO photos(id,user_id,mime,data,created_at) VALUES(?,?,?,?,?)').bind(ph.id, uid, ph.mime, ph.data, now()));
    const del = (id) => id && st.push(ctx.db.prepare('DELETE FROM photos WHERE id=? AND user_id=?').bind(id, uid));
    // Foto utama
    let photo = p.photo; const ph = await readPhoto(ctx, f.get('photo'));
    if (ph) { ins(ph); del(photo); photo = ph.id; } else if (f.get('remove_photo')) { del(photo); photo = ''; }
    // Galeri (Premium+)
    let gallery = p.gallery_list, video = p.video_url;
    if (unl) {
      const rm = new Set(all('gallery_remove[]'));
      gallery = gallery.filter((id) => { if (rm.has(id)) { del(id); return false; } return true; });
      for (const file of f.getAll('gallery')) { if (gallery.length >= MAX_GALLERY) break; const gp = await readPhoto(ctx, file); if (gp) { ins(gp); gallery.push(gp.id); } }
      video = cut(g('video_url'), 200); if (video && !ytId(video)) { ctx.flash('error', 'Tautan video harus dari YouTube.'); video = p.video_url; }
    }
    // Profil usaha (Bisnis)
    let biz = p.biz_obj, accent = p.accent;
    if (lvl >= 3) {
      biz = { ...biz, company: cut(g('biz_company'), 80), services: cut(g('biz_services'), 800), hours: cut(g('biz_hours'), 200), address: cut(g('biz_address'), 200), maps: cut(g('biz_maps'), 300) };
      if (biz.maps) biz.maps = safeUrl(biz.maps);
      const lg = await readPhoto(ctx, f.get('biz_logo'));
      if (lg) { ins(lg); del(biz.logo); biz.logo = lg.id; } else if (f.get('remove_logo')) { del(biz.logo); biz.logo = ''; }
      accent = /^#[0-9a-f]{6}$/i.test(g('accent')) && f.get('use_accent') ? g('accent') : '';
    }
    st.push(ctx.db.prepare(`UPDATE profiles SET full_name=?,profession=?,tagline=?,birth_place=?,birth_date=?,residence=?,about=?,skills=?,experience=?,projects=?,socials=?,gmail=?,whatsapp=?,photo=?,theme=?,gallery=?,video_url=?,accent=?,biz=?,updated_at=? WHERE user_id=?`).bind(
      cut(g('full_name'), 80), cut(g('profession'), 80), cut(g('tagline'), 160), cut(g('birth_place'), 60), birth, cut(g('residence'), 120), cut(g('about'), 3000), cut(g('skills'), 600),
      JSON.stringify(exp), JSON.stringify(proj), JSON.stringify(soc), gmail, normalizeWa(g('whatsapp')), photo, theme, JSON.stringify(gallery), video, accent, JSON.stringify(biz), now(), uid));
    await ctx.db.batch(st);
    ctx.flash('success', 'Profil berhasil disimpan.');
    return redirect(self);
  }

  const ph = photoUrl(p.photo), curTheme = themeFor(p, lvl), lockNote = (txt) => `<span class="badge badge-premium">${icon('crown')} ${txt}</span>`;
  const expItem = (x = {}) => `<div class="repeat-item"><button type="button" class="btn btn-ghost btn-xs rm" data-repeat-remove aria-label="Hapus">${icon('close')}</button>
    <div class="grid-2"><label class="field"><span>Jabatan</span><input type="text" name="exp_title[]" value="${e(x.title)}"></label><label class="field"><span>Perusahaan / organisasi</span><input type="text" name="exp_company[]" value="${e(x.company)}"></label></div>
    <label class="field"><span>Periode</span><input type="text" name="exp_period[]" value="${e(x.period)}" placeholder="2019 — Sekarang"></label>
    <label class="field"><span>Deskripsi</span><textarea name="exp_desc[]" rows="2">${e(x.desc)}</textarea></label></div>`;
  const pjItem = (x = {}) => `<div class="repeat-item"><button type="button" class="btn btn-ghost btn-xs rm" data-repeat-remove aria-label="Hapus">${icon('close')}</button>
    <div class="grid-2"><label class="field"><span>Nama project</span><input type="text" name="pj_title[]" value="${e(x.title)}"></label><label class="field"><span>Tautan (opsional)</span><input type="text" name="pj_link[]" value="${e(x.link)}" placeholder="https://"></label></div>
    <label class="field"><span>Deskripsi</span><textarea name="pj_desc[]" rows="2">${e(x.desc)}</textarea></label></div>`;
  const tplPick = THEMES.map((t) => { const locked = t.tier > lvl; return `<label class="tpl${locked ? ' locked' : ''}"><input type="radio" name="theme" value="${t.id}"${t.id === curTheme ? ' checked' : ''}${locked ? ' disabled' : ''}>
    ${webcardHtml(p, '', 'pick-' + t.id, { theme: t.id, flip: false, front: true })}<span>${e(t.name)}${locked ? '<em class="lock">Premium</em>' : ''}</span></label>`; }).join('');
  const limitHint = (n, what) => (unl ? '' : `<span class="hint" style="margin:0">Reguler: maks. ${n} ${what}</span>`);
  const biz = p.biz_obj;

  return html(page(ctx, 'Edit Profil', `<section class="page"><div class="wrap">
  <div class="page-title"><div><span class="eyebrow">Profil${uid !== me.id ? ' · ' + e(target.username) : ''} · ${PLANS[effPlan(target)].label}</span><h1>Edit Profil</h1></div>
    <div class="btn-row"><a class="btn btn-ghost btn-sm" href="${e(ctx.cardUrl(target.username))}" target="_blank">${icon('eye')} Lihat halaman</a></div></div>
  <form method="post" action="${e(self)}" enctype="multipart/form-data" class="editor">${ctx.csrfField()}
    <nav class="editor-side"><a href="#s-tpl">Template kartu</a><a href="#s-header">Header</a><a href="#s-foto">Foto utama</a><a href="#s-data">Data diri</a><a href="#s-about">About me</a><a href="#s-exp">Pengalaman</a><a href="#s-proj">Project</a><a href="#s-skill">Skill</a><a href="#s-contact">Kontak</a><a href="#s-social">Media sosial</a><a href="#s-gallery">Galeri &amp; video</a><a href="#s-biz">Profil usaha</a></nav>
    <div class="stack">
      <section class="panel" id="s-tpl"><div class="panel-head"><h3>Template kartu</h3><span class="hint" style="margin:0">${unl ? '15 template tersedia' : '5 template Reguler · 10 lainnya khusus Premium'}</span></div>
        <div class="tpl-grid">${tplPick}</div><p class="hint">Template dipakai untuk WebCard, kartu nama, kartu PVC, dan warna aksen halaman portofolio.</p></section>
      <section class="panel" id="s-header"><div class="panel-head"><h3>Header</h3></div>
        <label class="field"><span>Nama lengkap</span><input type="text" name="full_name" value="${e(p.full_name)}" maxlength="80" required></label>
        <div class="grid-2"><label class="field"><span>Profesi</span><input type="text" name="profession" value="${e(p.profession)}" maxlength="80" placeholder="Founder & CEO"></label>
        <label class="field"><span>Tagline</span><input type="text" name="tagline" value="${e(p.tagline)}" maxlength="160" placeholder="Entrepreneur, Pengusaha, Investor"><small class="hint">Pisahkan dengan koma.</small></label></div></section>
      <section class="panel" id="s-foto"><div class="panel-head"><h3>Foto utama</h3></div><div class="photo-pick">
        <div class="photo-prev" id="photoPrev" style="${ph ? `background-image:url(${e(ph)})` : ''}">${ph ? '' : e(initials(p.full_name))}</div>
        <div><input type="file" name="photo" accept="image/jpeg,image/png,image/webp" data-resize="800x1000" data-preview="#photoPrev"><small class="hint">JPG/PNG/WEBP. Otomatis dipotong rasio 4:5 dan dikompres.</small>
        ${ph ? '<label class="check" style="margin-top:12px"><input type="checkbox" name="remove_photo" value="1"> Hapus foto</label>' : ''}</div></div></section>
      <section class="panel" id="s-data"><div class="panel-head"><h3>Data diri</h3></div>
        <div class="grid-2"><label class="field"><span>Tempat lahir</span><input type="text" name="birth_place" value="${e(p.birth_place)}" maxlength="60" placeholder="Bandung"></label>
        <label class="field"><span>Tanggal lahir</span><input type="date" name="birth_date" value="${e(p.birth_date)}"></label></div>
        <label class="field"><span>Tempat tinggal</span><input type="text" name="residence" value="${e(p.residence)}" maxlength="120" placeholder="Jakarta Selatan, DKI Jakarta"></label></section>
      <section class="panel" id="s-about"><div class="panel-head"><h3>About me</h3></div><label class="field"><textarea name="about" rows="6" maxlength="3000" placeholder="Ceritakan singkat tentang diri, bisnis, dan nilai yang Anda bawa.">${e(p.about)}</textarea></label></section>
      <section class="panel" id="s-exp" data-repeat data-template="#tplExp"${unl ? '' : ` data-max="${LIMITS.exp}"`}><div class="panel-head"><h3>Pengalaman</h3>${limitHint(LIMITS.exp, 'item')}<button type="button" class="btn btn-outline btn-sm" data-repeat-add>${icon('plus')} Tambah</button></div><div data-repeat-list>${p.experience_list.map(expItem).join('')}</div></section>
      <section class="panel" id="s-proj" data-repeat data-template="#tplProj"${unl ? '' : ` data-max="${LIMITS.proj}"`}><div class="panel-head"><h3>Project</h3>${limitHint(LIMITS.proj, 'item')}<button type="button" class="btn btn-outline btn-sm" data-repeat-add>${icon('plus')} Tambah</button></div><div data-repeat-list>${p.projects_list.map(pjItem).join('')}</div></section>
      <section class="panel" id="s-skill"><div class="panel-head"><h3>Skill</h3></div><label class="field"><textarea name="skills" rows="3" maxlength="600" placeholder="Kepemimpinan, Negosiasi, Digital Marketing">${e(p.skills)}</textarea><small class="hint">Pisahkan dengan koma.</small></label></section>
      <section class="panel" id="s-contact"><div class="panel-head"><h3>Kontak</h3></div><div class="grid-2">
        <label class="field"><span>Gmail</span><div class="input-ico">${icon('mail')}<input type="email" name="gmail" value="${e(p.gmail)}" placeholder="nama@gmail.com"></div></label>
        <label class="field"><span>WhatsApp</span><div class="input-ico">${icon('whatsapp')}<input type="tel" name="whatsapp" value="${e(p.whatsapp ? '+' + p.whatsapp : '')}" placeholder="0812xxxxxxxx"></div></label></div></section>
      <section class="panel social-grid" id="s-social"><div class="panel-head"><h3>Media sosial</h3><span class="hint" style="margin:0">Isi username atau tautan lengkap.${unl ? '' : ` Reguler: maks. ${LIMITS.soc}.`}</span></div><div class="grid-2">
        ${Object.entries(NETWORKS).map(([k, [l]]) => `<label class="field"><span>${e(l)}</span><div class="input-ico">${icon(k)}<input type="text" name="soc[${k}]" value="${e(p.socials_list[k])}" placeholder="${k === 'website' ? 'domainanda.com' : 'username'}"></div></label>`).join('')}</div></section>
      <section class="panel" id="s-gallery"><div class="panel-head"><h3>Galeri &amp; video</h3>${unl ? `<span class="hint" style="margin:0">Maks. ${MAX_GALLERY} foto</span>` : lockNote('Premium')}</div>
        ${unl ? `${p.gallery_list.length ? `<div class="gallery-edit">${p.gallery_list.map((id) => `<label class="thumb" style="background-image:url(${e(photoUrl(id))})"><input type="checkbox" name="gallery_remove[]" value="${e(id)}"><span>Hapus</span></label>`).join('')}</div>` : ''}
          ${p.gallery_list.length < MAX_GALLERY ? `<label class="field"><span>Tambah foto (${MAX_GALLERY - p.gallery_list.length} lagi)</span><input type="file" name="gallery" multiple accept="image/jpeg,image/png,image/webp" data-resize-max="1400" data-max-files="${MAX_GALLERY - p.gallery_list.length}" data-preview="#galPrev"><div class="gallery-edit" id="galPrev" data-multi></div></label>` : ''}
          <label class="field"><span>Video YouTube (opsional)</span><input type="url" name="video_url" value="${e(p.video_url)}" placeholder="https://youtu.be/..."></label>`
        : '<p class="muted">Tampilkan foto produk, kegiatan, atau hasil kerja Anda, plus satu video YouTube. Tersedia di paket Premium &amp; Bisnis.</p>'}</section>
      <section class="panel" id="s-biz"><div class="panel-head"><h3>Profil usaha &amp; warna brand</h3>${lvl >= 3 ? '' : lockNote('Bisnis')}</div>
        ${lvl >= 3 ? `<div class="grid-2"><label class="field"><span>Nama usaha</span><input type="text" name="biz_company" value="${e(biz.company)}" maxlength="80"></label>
          <label class="field"><span>Jam operasional</span><input type="text" name="biz_hours" value="${e(biz.hours)}" maxlength="200" placeholder="Senin–Sabtu, 09.00–21.00"></label></div>
          <label class="field"><span>Layanan / produk</span><textarea name="biz_services" rows="3" maxlength="800" placeholder="Pisahkan dengan koma atau baris baru">${e(biz.services)}</textarea></label>
          <div class="grid-2"><label class="field"><span>Alamat usaha</span><input type="text" name="biz_address" value="${e(biz.address)}" maxlength="200"></label>
          <label class="field"><span>Link Google Maps</span><input type="text" name="biz_maps" value="${e(biz.maps)}" placeholder="https://maps.app.goo.gl/..."></label></div>
          <div class="photo-pick"><div class="photo-prev square" id="logoPrev" style="${biz.logo ? `background-image:url(${e(photoUrl(biz.logo))})` : ''}">${biz.logo ? '' : 'Logo'}</div>
            <div><span class="label">Logo usaha (tampil di kartu)</span><input type="file" name="biz_logo" accept="image/jpeg,image/png,image/webp" data-resize="400x400" data-preview="#logoPrev">${biz.logo ? '<label class="check" style="margin-top:10px"><input type="checkbox" name="remove_logo" value="1"> Hapus logo</label>' : ''}</div></div>
          <hr class="divider"><div class="photo-pick"><label class="check"><input type="checkbox" name="use_accent" value="1"${p.accent ? ' checked' : ''}> Pakai warna brand sendiri</label><input type="color" name="accent" value="${e(p.accent || '#C9A24D')}" class="color-pick"><span class="hint" style="margin:0">Mengganti warna aksen template.</span></div>`
        : '<p class="muted">Tambahkan logo usaha di kartu, warna brand sendiri, daftar layanan, jam buka, dan lokasi Google Maps. Tersedia di paket Bisnis — hubungi admin.</p>'}</section>
      <div class="savebar"><a class="btn btn-ghost" href="${uid !== me.id ? '/admin?tab=members' : '/dashboard'}">Batal</a><button class="btn btn-gold" type="submit">Simpan Profil</button></div>
    </div></form></div></section>
  <template id="tplExp">${expItem()}</template><template id="tplProj">${pjItem()}</template>`));
}

/* ---------------- halaman publik kartu ---------------- */
async function loadCard(ctx, username) {
  const owner = await findUser(ctx, String(username || '').toLowerCase());
  if (!owner) return { error: unavailable(ctx) };
  const v = ctx.user, isOwner = v && v.id === owner.id, canPreview = v && (isOwner || v.role === 'admin'), live = isActive(owner);
  if (!live && !canPreview) return { error: unavailable(ctx, 'Kartu ini belum aktif. Pemilik kartu perlu mengaktifkan paket.') };
  const p = await getProfile(ctx, owner.id), lvl = featureLevel(owner);
  return { owner, p, lvl, isOwner, preview: !live, cardUrl: ctx.cardUrl(owner.username), theme: themeFor(p, lvl), style: accentStyle(p, lvl), logo: lvl >= 3 && p.biz_obj.logo ? photoUrl(p.biz_obj.logo) : '' };
}
function cardTop(c) {
  if (c.preview) return '<div class="preview-bar">Mode pratinjau — halaman ini tampil publik setelah paket aktif. <a href="/dashboard">Pilih paket</a></div>';
  if (c.isOwner) return '<div class="preview-bar">Ini halaman Anda. <a href="/edit">Edit profil</a> · <a href="/dashboard">Dashboard</a></div>';
  return '';
}
function cardChrome(ctx, c) {
  // Premium & Bisnis tampil bersih tanpa navigasi/iklan CLAYWEBCARD
  if (c.lvl >= 2) return { nav: false, footer: `<footer class="card-foot no-print">${icon('check')} Kartu digital terverifikasi · <a href="/">CLAYWEBCARD</a></footer>` };
  return { footer: `<footer class="footer"><div class="wrap footer-in">${brandLogo()}<p class="muted small">Dibuat dengan CLAYWEBCARD — <a href="/register">buat kartu digital Anda</a></p></div></footer>` };
}

async function cardPage(ctx, username) {
  const c = await loadCard(ctx, username); if (c.error) return c.error;
  const { owner, p, lvl, cardUrl } = c, ph = photoUrl(p.photo), title = p.full_name || owner.username, unl = lvl >= 2;
  if (ctx.url.searchParams.get('src') === 'qr') track(ctx, owner, 'qr'); else track(ctx, owner, 'view');
  const exp = unl ? p.experience_list : p.experience_list.slice(0, LIMITS.exp), proj = unl ? p.projects_list : p.projects_list.slice(0, LIMITS.proj);
  let soc = Object.entries(p.socials_list).filter(([k, v]) => v && NETWORKS[k]); if (!unl) soc = soc.slice(0, LIMITS.soc);
  const bd = [p.birth_place, tanggalId(p.birth_date)].filter(Boolean).join(', '), sec = (t, b, id = '') => `<section class="pf-sec"${id ? ` id="${id}"` : ''}><h2>${t}</h2>${b}</section>`;
  const waGo = `/u/${encodeURIComponent(owner.username)}/wa`, biz = p.biz_obj, vid = unl ? ytId(p.video_url) : '';
  const chrome = cardChrome(ctx, c);
  return html(page(ctx, title, `
<article class="profile"><header class="pf-hero">
  <div class="pf-photo"><div style="${ph ? `background-image:url(${e(ph)})` : ''}">${ph ? '' : e(initials(title))}</div></div>
  <h1 class="pf-name">${e(title)}${unl ? `<span class="verified" title="Terverifikasi">${icon('check')}</span>` : ''}</h1>${p.profession ? `<div class="pf-prof">${e(p.profession)}</div>` : ''}
  ${p.tags_list.length ? `<div class="tags">${p.tags_list.map((t) => `<span class="tag">${e(t)}</span>`).join('')}</div>` : ''}
  <div class="pf-actions">${p.whatsapp ? `<a class="btn btn-gold" href="${waGo}" target="_blank" rel="noopener">${icon('whatsapp')} Hubungi</a>` : ''}
    <a class="btn btn-outline" href="${e(cardUrl)}/vcf">${icon('download')} Simpan Kontak</a>
    <button class="btn btn-ghost" type="button" data-share="${e(cardUrl)}" data-title="${e(title)}">${icon('share')} Bagikan</button></div>
</header><div class="pf-body">
  ${sec('Informasi', `<div class="info-grid">
    ${bd ? `<div class="info"><span class="ib">${icon('cake')}</span><div><small>Tempat, tanggal lahir</small><b>${e(bd)}</b></div></div>` : ''}
    ${p.residence ? `<div class="info"><span class="ib">${icon('location')}</span><div><small>Tempat tinggal</small><b>${e(p.residence)}</b></div></div>` : ''}
    ${p.gmail ? `<a class="info" href="mailto:${e(p.gmail)}"><span class="ib">${icon('mail')}</span><div><small>Gmail</small><b>${e(p.gmail)}</b></div></a>` : ''}
    ${p.whatsapp ? `<a class="info" href="${waGo}" target="_blank" rel="noopener"><span class="ib">${icon('whatsapp')}</span><div><small>WhatsApp</small><b>${e(prettyWa(p.whatsapp))}</b></div></a>` : ''}
  </div>`)}
  ${p.about.trim() ? sec('About Me', `<p class="about">${e(p.about)}</p>`) : ''}
  ${lvl >= 3 && (biz.company || biz.services) ? sec(e(biz.company || 'Usaha'), `<div class="biz">
    ${splitList(biz.services).length ? `<div class="skills" style="margin-bottom:18px">${splitList(biz.services).map((s) => `<span class="skill">${e(s)}</span>`).join('')}</div>` : ''}
    <div class="info-grid">${biz.hours ? `<div class="info"><span class="ib">${icon('briefcase')}</span><div><small>Jam operasional</small><b>${e(biz.hours)}</b></div></div>` : ''}
    ${biz.address || biz.maps ? `<a class="info" ${biz.maps ? `href="${e(biz.maps)}" target="_blank" rel="noopener nofollow"` : ''}><span class="ib">${icon('location')}</span><div><small>Lokasi${biz.maps ? ' · buka Maps' : ''}</small><b>${e(biz.address || 'Lihat di Google Maps')}</b></div></a>` : ''}</div></div>`) : ''}
  ${exp.length ? sec('Pengalaman', `<div class="timeline">${exp.map((x) => `<div class="tl"><h3>${e(x.title)}</h3><div class="meta">${e([x.company, x.period].filter(Boolean).join(' · '))}</div>${x.desc ? `<p>${e(x.desc)}</p>` : ''}</div>`).join('')}</div>`) : ''}
  ${proj.length ? sec('Project', `<div class="projects">${proj.map((x) => `<div class="project"><h3>${e(x.title)}</h3>${x.desc ? `<p>${e(x.desc)}</p>` : ''}${x.link ? `<a href="${e(safeUrl(x.link))}" target="_blank" rel="noopener nofollow">Kunjungi ${icon('external')}</a>` : ''}</div>`).join('')}</div>`) : ''}
  ${unl && (p.gallery_list.length || vid) ? sec('Galeri', `${vid ? `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${e(vid)}" title="Video" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>` : ''}
    ${p.gallery_list.length ? `<div class="gallery">${p.gallery_list.map((id) => `<a href="${e(photoUrl(id))}" target="_blank" style="background-image:url(${e(photoUrl(id))})" aria-label="Foto"></a>`).join('')}</div>` : ''}`) : ''}
  ${p.skills_list.length ? sec('Skill', `<div class="skills">${p.skills_list.map((s) => `<span class="skill">${e(s)}</span>`).join('')}</div>`) : ''}
  ${soc.length ? sec('Media Sosial', `<div class="socials">${soc.map(([k, v]) => `<a class="soc" href="${e(socialUrl(k, v))}" target="_blank" rel="noopener nofollow">${icon(k)} ${e(k === 'website' ? socialHandle(k, v) : NETWORKS[k][0])}</a>`).join('')}</div>`) : ''}
  ${unl ? sec('Tinggalkan Kontak', `<p class="muted">Ingin dihubungi ${e(title.split(' ')[0])}? Tinggalkan nama dan nomor Anda.</p>
    <form method="post" action="/u/${encodeURIComponent(owner.username)}/lead" class="lead-form">${ctx.csrfField()}
      <div class="grid-2"><label class="field"><span>Nama</span><input type="text" name="name" required maxlength="80"></label><label class="field"><span>No. WhatsApp</span><input type="tel" name="phone" required maxlength="20" placeholder="0812xxxx"></label></div>
      <label class="field"><span>Email (opsional)</span><input type="email" name="email" maxlength="120"></label>
      <label class="field"><span>Pesan (opsional)</span><textarea name="message" rows="3" maxlength="500"></textarea></label>
      <input type="text" name="company_site" tabindex="-1" autocomplete="off" class="hp" aria-hidden="true">
      <button class="btn btn-gold" type="submit">${icon('arrow-right')} Kirim kontak</button></form>`, 'kontak') : ''}
  <section class="pf-sec">${cardSwitcher(owner.username, '')}</section>
</div></article>`, { desc: [p.profession, p.about.slice(0, 140)].filter(Boolean).join(' — '), ogImage: ph ? ctx.link(ph) : null, body: `theme theme-page theme-${c.theme}`, bodyStyle: c.style, top: cardTop(c), ...chrome }));
}

async function leadPost(ctx, username) {
  const c = await loadCard(ctx, username); if (c.error) return c.error;
  const back = `/u/${encodeURIComponent(c.owner.username)}#kontak`;
  if (ctx.req.method !== 'POST' || c.lvl < 2 || c.preview) return redirect(back);
  if (!(await ctx.csrfOk())) return csrfFail(ctx);
  if (await ctx.post('company_site')) return redirect(back); // honeypot
  const k = 'lead:' + ctx.ip(), lf = await ctx.db.prepare('SELECT * FROM login_attempts WHERE k=?').bind(k).first(), fresh = lf && Date.now() - lf.t < 3600e3;
  if (fresh && lf.n >= 5) { ctx.flash('error', 'Terlalu banyak pengiriman. Coba lagi nanti.'); return redirect(back); }
  const name = cut(await ctx.post('name'), 80), phone = normalizeWa(await ctx.post('phone')), email = cut(await ctx.post('email'), 120), msg = cut(await ctx.post('message'), 500);
  if (!name || phone.length < 9) { ctx.flash('error', 'Isi nama dan nomor WhatsApp yang valid.'); return redirect(back); }
  await ctx.db.batch([
    ctx.db.prepare('INSERT INTO leads(user_id,name,phone,email,message,created_at) VALUES(?,?,?,?,?,?)').bind(c.owner.id, name, phone, validEmail(email) ? email : '', msg, now()),
    ctx.db.prepare('INSERT OR REPLACE INTO login_attempts(k,n,t) VALUES(?,?,?)').bind(k, fresh ? lf.n + 1 : 1, fresh ? lf.t : Date.now()),
  ]);
  await track(ctx, c.owner, 'lead');
  ctx.flash('success', 'Terima kasih! Kontak Anda sudah terkirim.');
  return redirect(back);
}

async function waGo(ctx, username) {
  const c = await loadCard(ctx, username); if (c.error) return c.error;
  if (!c.p.whatsapp) return redirect('/u/' + encodeURIComponent(c.owner.username));
  await track(ctx, c.owner, 'wa');
  return redirect(waLink(c.p.whatsapp, `Halo ${c.p.full_name || c.owner.username}, saya melihat profil Anda di CLAYWEBCARD.`));
}

async function webcardPage(ctx, username) {
  const c = await loadCard(ctx, username); if (c.error) return c.error;
  const { owner, p, cardUrl } = c, title = p.full_name || owner.username;
  track(ctx, owner, 'webcard');
  return html(page(ctx, 'WebCard ' + title, `<section class="wc-stage wrap">${webcardHtml(p, cardUrl + '?src=qr', 'wc-main', { theme: c.theme, style: c.style, logo: c.logo })}
    <div class="wc-hint">${icon('rotate')} Ketuk kartu untuk membalik</div>
    <div class="wc-tools btn-row" style="justify-content:center"><button class="btn btn-outline btn-sm" type="button" data-flip-btn="#wc-main">${icon('rotate')} Balik</button>
      <button class="btn btn-ghost btn-sm" type="button" data-qr-download="${e(cardUrl + '?src=qr')}" data-name="${e(title)}">${icon('qrcode')} Download QR</button>
      <button class="btn btn-ghost btn-sm" type="button" data-share="${e(cardUrl)}/webcard">${icon('share')} Bagikan</button>
      <button class="btn btn-ghost btn-sm" type="button" onclick="window.print()">${icon('download')} Cetak / PDF</button></div>
    <p class="hint no-print">Ukuran cetak: 85,6 × 54 mm (standar kartu ATM/PVC)</p>
    <div style="margin-top:28px">${cardSwitcher(owner.username, 'webcard')}</div></section>`, { desc: 'WebCard ' + title, scripts: ['qrcode.js'], body: `theme theme-page theme-${c.theme}`, bodyStyle: c.style, top: cardTop(c), ...cardChrome(ctx, c) }));
}

async function namecardPage(ctx, username) {
  const c = await loadCard(ctx, username); if (c.error) return c.error;
  const { owner, p, cardUrl } = c, title = p.full_name || owner.username;
  track(ctx, owner, 'kartu');
  return html(page(ctx, 'Kartu Nama ' + title, `<section class="wc-stage wrap">${namecardHtml(p, { theme: c.theme, style: c.style, logo: c.logo })}
    <div class="wc-tools btn-row" style="justify-content:center"><a class="btn btn-outline btn-sm" href="${e(cardUrl)}">${icon('user')} Profil lengkap</a>
      <button class="btn btn-ghost btn-sm" type="button" data-share="${e(cardUrl)}/kartu">${icon('share')} Bagikan</button>
      <button class="btn btn-ghost btn-sm" type="button" onclick="window.print()">${icon('download')} Cetak / PDF</button></div>
    <p class="hint no-print">Ukuran cetak: 90 × 55 mm (kartu nama standar, landscape)</p>
    <div style="margin-top:28px">${cardSwitcher(owner.username, 'kartu')}</div></section>`, { desc: 'Kartu nama ' + title, body: `theme theme-page theme-${c.theme}`, bodyStyle: c.style, top: cardTop(c), ...cardChrome(ctx, c) }));
}

async function vcardFile(ctx, username) {
  const c = await loadCard(ctx, username); if (c.error) return c.error;
  const { owner, p, cardUrl } = c, esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, (m) => '\\' + m);
  track(ctx, owner, 'vcf');
  const name = p.full_name || owner.username, parts = name.trim().split(/\s+/), last = parts.length > 1 ? parts.pop() : '';
  const L = ['BEGIN:VCARD', 'VERSION:3.0', `N:${esc(last)};${esc(parts.join(' '))};;;`, `FN:${esc(name)}`];
  if (p.profession) L.push('TITLE:' + esc(p.profession)); if (c.lvl >= 3 && p.biz_obj.company) L.push('ORG:' + esc(p.biz_obj.company));
  if (p.whatsapp) L.push('TEL;TYPE=CELL:+' + p.whatsapp); if (p.gmail) L.push('EMAIL;TYPE=INTERNET:' + esc(p.gmail));
  if (p.residence) L.push(`ADR;TYPE=HOME:;;${esc(p.residence)};;;;`); if (p.birth_date) L.push('BDAY:' + p.birth_date);
  L.push('URL:' + cardUrl, 'NOTE:' + esc(p.tags_list.join(', ')), 'END:VCARD');
  return new Response(L.join('\r\n') + '\r\n', { headers: { 'Content-Type': 'text/vcard; charset=utf-8', 'Content-Disposition': `attachment; filename="${owner.username.replace(/[^a-z0-9._-]/gi, '')}.vcf"` } });
}

async function photoFile(ctx, id) {
  const ph = await ctx.db.prepare('SELECT mime,data FROM photos WHERE id=?').bind(id).first();
  if (!ph) return new Response('Not found', { status: 404 });
  return new Response(unb64(ph.data), { headers: { 'Content-Type': ph.mime, 'Cache-Control': 'public, max-age=31536000, immutable' } });
}

/* ---------------- admin ---------------- */
async function applyOrder(db, o) {
  const u = await db.prepare('SELECT * FROM users WHERE id=?').bind(o.user_id).first(); if (!u) return;
  const pkg = String(o.package).toLowerCase() === 'premium' ? 'premium' : 'reguler', t = now();
  const base = u.plan_expires_at && new Date(u.plan_expires_at) > new Date() ? u.plan_expires_at : t;
  let plan = pkg, exp;
  if (o.kind === 'upgrade') exp = u.plan_expires_at && new Date(u.plan_expires_at) > new Date() ? u.plan_expires_at : addMonths(t, PERIOD_MONTHS);
  else if (o.kind === 'perpanjang') { plan = u.plan === 'free' ? pkg : u.plan; exp = addMonths(base, PERIOD_MONTHS); }
  else exp = addMonths(t, PERIOD_MONTHS);
  await db.prepare('UPDATE users SET plan=?, plan_expires_at=?, premium_since=COALESCE(premium_since,?) WHERE id=?').bind(plan, exp, t, u.id).run();
}

async function adminPage(ctx) {
  const admin = ctx.user; if (!admin) return needLogin(ctx);
  if (admin.role !== 'admin') return html(page(ctx, 'Akses ditolak', '<section class="wrap pad-xl center"><h1 class="h2">Akses ditolak</h1></section>'), 403);
  const db = ctx.db, TABS = ['orders', 'pvc', 'members', 'create', 'settings'];
  const tab = TABS.includes(ctx.url.searchParams.get('tab')) ? ctx.url.searchParams.get('tab') : 'orders';
  const back = '/admin?tab=' + tab + (ctx.url.searchParams.get('q') ? '&q=' + encodeURIComponent(ctx.url.searchParams.get('q')) : '');

  if (ctx.req.method === 'POST') {
    if (!(await ctx.csrfOk())) return csrfFail(ctx);
    const act = await ctx.post('action'), id = +(await ctx.post('id'));
    if (act === 'order_paid' || act === 'order_reject') {
      const o = await db.prepare('SELECT * FROM orders WHERE id=?').bind(id).first();
      if (o && o.status === 'pending') {
        const paid = act === 'order_paid';
        await db.prepare('UPDATE orders SET status=?,updated_at=? WHERE id=?').bind(paid ? 'paid' : 'rejected', now(), id).run();
        if (paid) await applyOrder(db, o);
        ctx.flash(paid ? 'success' : 'info', paid ? `Pesanan #${id} lunas. Paket member telah diaktifkan/diperpanjang.` : `Pesanan #${id} ditolak.`);
      }
    } else if (act === 'set_plan') {
      const u = await userById(ctx, id);
      if (u && u.role !== 'admin') {
        const plan = PLANS[await ctx.post('plan')] ? await ctx.post('plan') : 'free', expIn = await ctx.post('expires');
        let exp = /^\d{4}-\d{2}-\d{2}$/.test(expIn) ? new Date(expIn + 'T23:59:59+07:00').toISOString() : null;
        if ((await ctx.post('extend')) === '1' && plan !== 'free') exp = addMonths(u.plan_expires_at && new Date(u.plan_expires_at) > new Date() ? u.plan_expires_at : now(), PERIOD_MONTHS);
        await db.prepare('UPDATE users SET plan=?, plan_expires_at=?, premium_since=COALESCE(premium_since,?) WHERE id=?').bind(plan, plan === 'free' ? null : exp, now(), id).run();
        ctx.flash('success', `Paket ${u.username}: ${PLANS[plan].label}${plan !== 'free' ? (exp ? ', aktif sampai ' + tanggalId(exp) : ', tanpa batas waktu') : ''}.`);
      }
    } else if (act === 'set_status') {
      const u = await userById(ctx, id);
      if (u && u.id !== admin.id) { const s = (await ctx.post('status')) === 'suspended' ? 'suspended' : 'active';
        const st = [db.prepare('UPDATE users SET status=? WHERE id=?').bind(s, id)]; if (s === 'suspended') st.push(db.prepare('DELETE FROM sessions WHERE user_id=?').bind(id));
        await db.batch(st); ctx.flash('success', `Akun ${u.username} ${s === 'active' ? 'diaktifkan.' : 'dinonaktifkan.'}`); }
    } else if (act === 'reset_pw') {
      const u = await userById(ctx, id);
      if (u) { const pw = randomPassword();
        await db.batch([db.prepare('UPDATE users SET password_hash=? WHERE id=?').bind(await hashPassword(pw), id), db.prepare('DELETE FROM sessions WHERE user_id=? AND id<>?').bind(id, ctx.sid)]);
        ctx.flash('cred', JSON.stringify({ username: u.username, password: pw, title: 'Password baru' })); }
    } else if (act === 'delete_user') {
      const u = await userById(ctx, id);
      if (u && u.role !== 'admin') {
        await db.batch(['photos', 'sessions', 'orders', 'stats', 'leads', 'pvc_requests', 'profiles'].map((t) => db.prepare(`DELETE FROM ${t} WHERE user_id=?`).bind(id)).concat([db.prepare('DELETE FROM users WHERE id=?').bind(id)]));
        ctx.flash('success', `Akun ${u.username} dihapus.`); }
    } else if (act === 'pvc_update') {
      const status = ['diminta', 'diproses', 'dikirim', 'ditolak'].includes(await ctx.post('status')) ? await ctx.post('status') : 'diminta';
      await db.prepare('UPDATE pvc_requests SET status=?, tracking=?, note=?, updated_at=? WHERE id=?').bind(status, cut(await ctx.post('tracking'), 80), cut(await ctx.post('note'), 200), now(), id).run();
      ctx.flash('success', `Kartu PVC #${id} diperbarui.`);
    } else if (act === 'pvc_delete') {
      await db.prepare('DELETE FROM pvc_requests WHERE id=?').bind(id).run(); ctx.flash('success', `Permintaan #${id} dihapus — member bisa mengajukan lagi.`);
    } else if (act === 'create_user') {
      const username = (await ctx.post('username')).toLowerCase(), email = (await ctx.post('email')).toLowerCase(), name = cut(await ctx.post('full_name'), 80);
      const pw = (await ctx.post('password')) || randomPassword(), plan = PLANS[await ctx.post('plan')] ? await ctx.post('plan') : 'free', role = (await ctx.post('role')) === 'admin' ? 'admin' : 'member';
      let err = null;
      if (!validUsername(username)) err = 'Username 3–24 karakter: huruf kecil, angka, titik, garis bawah.';
      else if (!validEmail(email)) err = 'Email tidak valid.';
      else if (pw.length < 8) err = 'Password minimal 8 karakter.';
      else if (await db.prepare('SELECT 1 FROM users WHERE username=? OR email=?').bind(username, email).first()) err = 'Username atau email sudah terdaftar.';
      if (err) { ctx.flash('error', err); return redirect('/admin?tab=create'); }
      const t = now(), exp = plan !== 'free' ? addMonths(t, PERIOD_MONTHS) : null;
      const r = await db.prepare('INSERT INTO users(username,email,password_hash,role,plan,plan_expires_at,premium_since,created_at) VALUES(?,?,?,?,?,?,?,?)').bind(username, email, await hashPassword(pw), role, plan, exp, plan !== 'free' ? t : null, t).run();
      const nid = r.meta.last_row_id, st = [db.prepare('INSERT INTO profiles(user_id,full_name,gmail) VALUES(?,?,?)').bind(nid, name, email)];
      const amt = +(await ctx.post('amount')) || (prices(ctx)[plan]?.now ?? 0);
      if (plan !== 'free' && (await ctx.post('record_order'))) st.push(db.prepare(`INSERT INTO orders(user_id,package,kind,amount,status,note,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)`).bind(nid, plan.toUpperCase(), 'baru', amt, 'paid', 'Dibuat oleh admin', t, t));
      await db.batch(st);
      ctx.flash('cred', JSON.stringify({ username, password: pw, title: 'Akun klien dibuat', id: nid }));
      return redirect('/admin?tab=members');
    } else if (act === 'save_settings') {
      const num = async (k) => String(Math.max(0, parseInt((await ctx.post(k)).replace(/\D/g, '') || '0', 10)));
      const kv = { price_reguler: await num('price_reguler'), price_reguler_old: await num('price_reguler_old'), price_premium: await num('price_premium'), price_premium_old: await num('price_premium_old'),
        admin_wa: normalizeWa(await ctx.post('admin_wa')), business_wa: normalizeWa(await ctx.post('business_wa')), payment_info: cut(await ctx.post('payment_info'), 1000), site_tagline: cut(await ctx.post('site_tagline'), 120) };
      await db.batch(Object.entries(kv).map(([k, v]) => db.prepare('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)').bind(k, v)));
      ctx.flash('success', 'Pengaturan disimpan.');
    }
    return redirect(back);
  }

  let cred = null; ctx.flashes = ctx.flashes.filter(([t, m]) => (t === 'cred' ? ((cred = json(m, null)), false) : true));
  const one = async (sql, ...a) => Object.values((await db.prepare(sql).bind(...a).first()) || { v: 0 })[0] || 0;
  const t = now();
  const stats = {
    active: await one(`SELECT COUNT(*) FROM users WHERE role='member' AND plan<>'free' AND (plan_expires_at IS NULL OR plan_expires_at>?)`, t),
    members: await one(`SELECT COUNT(*) FROM users WHERE role='member'`),
    pending: await one(`SELECT COUNT(*) FROM orders WHERE status='pending'`),
    pvc: await one(`SELECT COUNT(*) FROM pvc_requests WHERE status IN ('diminta','diproses')`),
    revenue: await one(`SELECT COALESCE(SUM(amount),0) FROM orders WHERE status='paid'`),
  };
  const defaultPw = await verifyPassword(ctx.env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASS, admin.password_hash);
  const hid = (n, v) => `<input type="hidden" name="${n}" value="${e(v)}">`;
  const form = (inner, confirm = '', cls = '') => `<form method="post" action="${e(back)}"${confirm ? ` data-confirm="${e(confirm)}"` : ''}${cls ? ` class="${cls}"` : ''}>${ctx.csrfField()}${inner}</form>`;
  const dateIn = (iso) => (iso ? new Date(new Date(iso).getTime() + 7 * 3600e3).toISOString().slice(0, 10) : '');

  let body = '';
  if (tab === 'orders') {
    const { results } = await db.prepare(`SELECT o.*, u.username, p.full_name FROM orders o JOIN users u ON u.id=o.user_id LEFT JOIN profiles p ON p.user_id=o.user_id ORDER BY CASE o.status WHEN 'pending' THEN 0 ELSE 1 END, o.id DESC LIMIT 200`).all();
    const badge = { pending: '<span class="badge badge-warn">Menunggu</span>', paid: '<span class="badge badge-ok">Lunas</span>', rejected: '<span class="badge badge-err">Ditolak</span>' };
    body = `<div class="table-wrap"><table><thead><tr><th>#</th><th>Member</th><th>Paket</th><th>Jenis</th><th>Nominal</th><th>Catatan</th><th>Tanggal</th><th>Status</th><th>Aksi</th></tr></thead><tbody>
      ${results.length ? '' : '<tr><td colspan="9" class="empty">Belum ada pesanan.</td></tr>'}
      ${results.map((o) => `<tr><td>${o.id}</td><td><b>${e(o.full_name || o.username)}</b><br><span class="muted small">@${e(o.username)}</span></td><td>${e(o.package)}</td><td>${e(KIND_LABEL[o.kind] || o.kind)}</td><td>${e(rupiah(o.amount))}</td>
        <td class="small">${e(o.note)}</td><td class="small">${e(tanggalId(o.created_at, true))}</td><td>${badge[o.status] || e(o.status)}</td>
        <td>${o.status === 'pending' ? `<div class="actions">${form(hid('action', 'order_paid') + hid('id', o.id) + '<button class="btn btn-gold btn-xs">Lunas &amp; Aktifkan</button>', `Tandai pesanan #${o.id} lunas? Paket akan aktif ${PERIOD_MONTHS} bulan.`)}
          ${form(hid('action', 'order_reject') + hid('id', o.id) + '<button class="btn btn-danger btn-xs">Tolak</button>', 'Tolak pesanan ini?')}</div>` : '<span class="muted small">—</span>'}</td></tr>`).join('')}
      </tbody></table></div>`;
  } else if (tab === 'pvc') {
    const { results } = await db.prepare(`SELECT r.*, u.username FROM pvc_requests r JOIN users u ON u.id=r.user_id ORDER BY CASE r.status WHEN 'diminta' THEN 0 WHEN 'diproses' THEN 1 ELSE 2 END, r.id DESC LIMIT 200`).all();
    const opts = (cur) => ['diminta', 'diproses', 'dikirim', 'ditolak'].map((s) => `<option value="${s}"${s === cur ? ' selected' : ''}>${s[0].toUpperCase() + s.slice(1)}</option>`).join('');
    body = `<p class="muted small">${e(PVC_NOTE)} Buka <b>Cetak WebCard</b> untuk file desain ukuran asli (pilih "Save as PDF").</p><div class="table-wrap"><table><thead><tr><th>#</th><th>Member</th><th>Nama di kartu &amp; alamat</th><th>Template</th><th>Status / resi</th><th>Aksi</th></tr></thead><tbody>
      ${results.length ? '' : '<tr><td colspan="6" class="empty">Belum ada permintaan kartu PVC.</td></tr>'}
      ${results.map((r) => `<tr><td>${r.id}</td><td>@${e(r.username)}<br><a class="small" href="${e(waLink(r.phone))}" target="_blank" rel="noopener">${e(prettyWa(r.phone))}</a></td>
        <td><b>${e(r.name_on_card)}</b><br><span class="small">${e(r.address)}</span><br><span class="muted small">${e(tanggalId(r.created_at, true))}</span></td><td class="small">${e(THEME_BY_ID[r.theme]?.name || r.theme)}</td>
        <td>${form(hid('action', 'pvc_update') + hid('id', r.id) + `<select name="status">${opts(r.status)}</select><input type="text" name="tracking" value="${e(r.tracking)}" placeholder="No. resi"><input type="text" name="note" value="${e(r.note)}" placeholder="Catatan"><button class="btn btn-outline btn-xs">Simpan</button>`, '', 'stack-form')}</td>
        <td><div class="actions"><a class="btn btn-gold btn-xs" href="/u/${encodeURIComponent(r.username)}/webcard" target="_blank">${icon('download')} Cetak WebCard</a>
          ${form(hid('action', 'pvc_delete') + hid('id', r.id) + `<button class="btn btn-danger btn-xs" title="Hapus">${icon('trash')}</button>`, 'Hapus permintaan ini? Member bisa mengajukan ulang.')}</div></td></tr>`).join('')}</tbody></table></div>`;
  } else if (tab === 'members') {
    const q = (ctx.url.searchParams.get('q') || '').trim();
    let sql = 'SELECT u.*, p.full_name, p.photo FROM users u LEFT JOIN profiles p ON p.user_id=u.id', args = [];
    if (q) { sql += ' WHERE u.username LIKE ? OR u.email LIKE ? OR p.full_name LIKE ?'; args = [`%${q}%`, `%${q}%`, `%${q}%`]; }
    const { results } = await db.prepare(sql + ' ORDER BY u.id DESC LIMIT 300').bind(...args).all();
    body = `<form class="searchbar" method="get" action="/admin">${hid('tab', 'members')}<input type="search" name="q" value="${e(q)}" placeholder="Cari nama, username, email"><button class="btn btn-outline btn-sm">Cari</button></form>
    <div class="table-wrap"><table><thead><tr><th>Member</th><th>Paket &amp; masa aktif</th><th>Status</th><th>Aksi</th></tr></thead><tbody>
    ${results.length ? '' : '<tr><td colspan="4" class="empty">Tidak ada member.</td></tr>'}
    ${results.map((m) => { const self = m.id === admin.id, dl = daysLeft(m); return `<tr>
      <td><div class="user-cell"><span class="avatar" style="${m.photo ? `background-image:url(/photo/${e(m.photo)})` : ''}">${m.photo ? '' : e(initials(m.full_name || m.username))}</span>
        <div><b>${e(m.full_name || '—')}</b>${m.role === 'admin' ? ' <span class="badge" style="padding:2px 7px">Admin</span>' : ''}<br><span class="muted small">@${e(m.username)} · ${e(m.email)}</span></div></div></td>
      <td>${m.role === 'admin' ? planBadge(m) : form(hid('action', 'set_plan') + hid('id', m.id) + `<div class="plan-form"><select name="plan">${Object.entries(PLANS).map(([k, v]) => `<option value="${k}"${k === m.plan ? ' selected' : ''}>${v.label}</option>`).join('')}</select>
        <input type="date" name="expires" value="${dateIn(m.plan_expires_at)}" title="Aktif sampai (kosong = tanpa batas)"><button class="btn btn-outline btn-xs" name="extend" value="0">Simpan</button><button class="btn btn-ghost btn-xs" name="extend" value="1" title="Perpanjang ${PERIOD_MONTHS} bulan">+${PERIOD_MONTHS} bln</button></div>
        <span class="small ${dl !== null && dl <= 14 ? 'gold' : 'muted'}">${planBadge(m)} ${m.plan !== 'free' ? (m.plan_expires_at ? (dl > 0 ? `${dl} hari lagi` : 'kedaluwarsa') : 'tanpa batas') : ''}</span>`)}</td>
      <td>${m.status === 'active' ? '<span class="badge badge-ok">Aktif</span>' : '<span class="badge badge-err">Nonaktif</span>'}</td>
      <td><div class="actions"><a class="btn btn-ghost btn-xs" href="${e(ctx.cardUrl(m.username))}" target="_blank" title="Lihat">${icon('eye')}</a><a class="btn btn-ghost btn-xs" href="/edit?user=${m.id}" title="Edit profil">${icon('pen')}</a>
        ${form(hid('action', 'reset_pw') + hid('id', m.id) + `<button class="btn btn-ghost btn-xs" title="Reset password">${icon('lock')}</button>`, `Buat password baru untuk @${m.username}?`)}
        ${self ? '' : form(hid('action', 'set_status') + hid('id', m.id) + hid('status', m.status === 'active' ? 'suspended' : 'active') + `<button class="btn btn-ghost btn-xs">${m.status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}</button>`)}
        ${m.role === 'admin' ? '' : form(hid('action', 'delete_user') + hid('id', m.id) + `<button class="btn btn-danger btn-xs" title="Hapus">${icon('trash')}</button>`, `Hapus akun @${m.username} beserta seluruh datanya? Tindakan ini tidak bisa dibatalkan.`)}
      </div></td></tr>`; }).join('')}</tbody></table></div>`;
  } else if (tab === 'create') {
    const pr = prices(ctx);
    body = `<div class="panel" style="max-width:720px"><div class="panel-head"><div><h3>Buat akun klien</h3><p class="muted small" style="margin:0">Untuk klien yang membayar langsung ke Anda (termasuk paket Bisnis). Paket berbayar aktif ${PERIOD_MONTHS} bulan.</p></div></div>
      ${form(`${hid('action', 'create_user')}<label class="field"><span>Nama lengkap klien</span><input type="text" name="full_name" required maxlength="80"></label>
      <div class="grid-2"><label class="field"><span>Username</span><input type="text" name="username" required pattern="[a-z0-9._]{3,24}" maxlength="24"></label><label class="field"><span>Email</span><input type="email" name="email" required></label></div>
      <div class="grid-2"><label class="field"><span>Password</span><input type="text" name="password" minlength="8" placeholder="Kosongkan = dibuat otomatis"></label><label class="field"><span>Peran</span><select name="role"><option value="member">Member</option><option value="admin">Admin</option></select></label></div>
      <div class="grid-2"><label class="field"><span>Paket</span><select name="plan"><option value="reguler">Reguler — ${e(rupiah(pr.reguler.now))}</option><option value="premium" selected>Premium — ${e(rupiah(pr.premium.now))}</option><option value="business">Bisnis</option><option value="free">Gratis (pratinjau)</option></select></label>
      <label class="field"><span>Nominal dibayar (Rp)</span><input type="text" inputmode="numeric" name="amount" placeholder="Kosong = harga paket"><small class="hint">Isi untuk paket Bisnis.</small></label></div>
      <label class="check" style="margin-bottom:18px"><input type="checkbox" name="record_order" value="1" checked> Catat sebagai pesanan lunas</label>
      <button class="btn btn-gold">Buat akun</button>`)}</div>`;
  } else {
    body = `<div class="panel" style="max-width:760px"><div class="panel-head"><h3>Pengaturan</h3></div>${form(`${hid('action', 'save_settings')}
      <span class="label">Harga per ${PERIOD_MONTHS} bulan (Rp)</span>
      <div class="grid-2"><label class="field"><span>Reguler — harga promo</span><input type="text" inputmode="numeric" name="price_reguler" value="${e(ctx.setting('price_reguler'))}"></label>
      <label class="field"><span>Reguler — harga coret</span><input type="text" inputmode="numeric" name="price_reguler_old" value="${e(ctx.setting('price_reguler_old'))}"></label></div>
      <div class="grid-2"><label class="field"><span>Premium — harga promo</span><input type="text" inputmode="numeric" name="price_premium" value="${e(ctx.setting('price_premium'))}"></label>
      <label class="field"><span>Premium — harga coret</span><input type="text" inputmode="numeric" name="price_premium_old" value="${e(ctx.setting('price_premium_old'))}"></label></div>
      <div class="grid-2"><label class="field"><span>WhatsApp admin (pembayaran)</span><input type="tel" name="admin_wa" value="${e(ctx.setting('admin_wa'))}" placeholder="62812xxxx"></label>
      <label class="field"><span>WhatsApp paket Bisnis</span><input type="tel" name="business_wa" value="${e(ctx.setting('business_wa'))}" placeholder="62812xxxx"><small class="hint">Tujuan tombol "Hubungi Admin".</small></label></div>
      <label class="field"><span>Informasi pembayaran</span><textarea name="payment_info" rows="4">${e(ctx.setting('payment_info'))}</textarea></label>
      <label class="field"><span>Tagline situs</span><input type="text" name="site_tagline" value="${e(ctx.setting('site_tagline'))}"></label>
      <button class="btn btn-gold">Simpan pengaturan</button>`)}</div>`;
  }

  const credBox = cred ? (() => { const msg = `Akun CLAYWEBCARD Anda:\nLogin: ${ctx.link('/login')}\nUsername: ${cred.username}\nPassword: ${cred.password}\n\nSilakan ganti password setelah masuk.`;
    return `<div class="panel" style="border-color:var(--gold);margin-bottom:24px"><h3>${e(cred.title)}</h3><p class="muted small">Catat & kirimkan ke klien. Password ini hanya ditampilkan sekali.</p>
      <dl class="kv"><dt>Login</dt><dd>${e(ctx.link('/login'))}</dd><dt>Username</dt><dd><span class="secret">${e(cred.username)}</span></dd><dt>Password</dt><dd><span class="secret">${e(cred.password)}</span></dd></dl>
      <div class="btn-row" style="margin-top:16px"><button class="btn btn-outline btn-sm" type="button" data-copy="${e(msg)}">${icon('copy')} Salin pesan</button>${cred.id ? `<a class="btn btn-ghost btn-sm" href="/edit?user=${+cred.id}">${icon('pen')} Isi profil klien</a>` : ''}</div></div>`; })() : '';
  const T = (k, ic, l, n = 0) => `<a href="/admin?tab=${k}" class="${tab === k ? 'on' : ''}">${icon(ic)} ${l}${n ? ` <span class="count">${n}</span>` : ''}</a>`;
  return html(page(ctx, 'Panel Admin', `<section class="page"><div class="wrap">
    <div class="page-title"><div><span class="eyebrow">Admin</span><h1>Panel Admin</h1></div><a class="btn btn-gold btn-sm" href="/admin?tab=create">${icon('plus')} Buat akun klien</a></div>
    ${defaultPw ? '<div class="flash flash-error">Keamanan: Anda masih memakai password admin bawaan. <a href="/account">Ganti sekarang</a>.</div>' : ''}${credBox}
    <div class="stats stats-5"><div class="stat"><small>Member aktif</small><b>${stats.active}<span class="muted small"> / ${stats.members}</span></b></div><div class="stat"><small>Menunggu verifikasi</small><b>${stats.pending}</b></div><div class="stat"><small>Kartu PVC diproses</small><b>${stats.pvc}</b></div><div class="stat"><small>Pendapatan</small><b>${e(rupiah(stats.revenue))}</b></div></div>
    <nav class="tabs">${T('orders', 'receipt', 'Pesanan', stats.pending)}${T('pvc', 'idcard', 'Kartu PVC', stats.pvc)}${T('members', 'users', 'Member')}${T('create', 'plus', 'Buat Akun')}${T('settings', 'gear', 'Pengaturan')}</nav>
    ${body}</div></section>`));
}

/* ---------------- router ---------------- */
async function route(ctx) {
  const path = ctx.url.pathname.replace(/\/+$/, '') || '/';
  const m = path.match(/^\/u\/([^/]+)(?:\/(webcard|kartu|vcf|wa|lead))?$/);
  if (m) {
    const u = decodeURIComponent(m[1]);
    return { webcard: webcardPage, kartu: namecardPage, vcf: vcardFile, wa: waGo, lead: leadPost }[m[2]]?.(ctx, u) ?? cardPage(ctx, u);
  }
  const ph = path.match(/^\/photo\/([a-f0-9]{24})$/); if (ph) return photoFile(ctx, ph[1]);
  switch (path) {
    case '/': case '/index.php': return homePage(ctx);
    case '/login': return loginPage(ctx);
    case '/register': return registerPage(ctx);
    case '/logout': return logout(ctx);
    case '/dashboard': return dashboardPage(ctx);
    case '/dashboard/leads.csv': return leadsCsv(ctx);
    case '/edit': return editPage(ctx);
    case '/account': return accountPage(ctx);
    case '/admin': return adminPage(ctx);
  }
  return null;
}

function setupError(msg) {
  return new Response(`<!doctype html><meta charset="utf-8"><body style="background:#0B0B0C;color:#EEE8DA;font:16px/1.6 sans-serif;padding:40px;max-width:720px;margin:auto">
<h2 style="color:#C9A24D">CLAYWEBCARD — perlu pengaturan</h2><p>${msg}</p>
<ol><li>Cloudflare Dashboard → <b>Storage &amp; Databases → D1</b> → <b>Create database</b>.</li>
<li>Project Pages → <b>Settings → Bindings → Add → D1 database</b>. Variable name: <code>DB</code> (huruf besar), pilih database tadi.</li>
<li>Tab <b>Deployments</b> → deployment terakhir → <b>⋯ → Retry deployment</b>.</li></ol></body>`, { status: 500, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

export default {
  async fetch(request, env, exec) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/assets/') || ['/favicon.ico', '/site.webmanifest', '/robots.txt'].includes(url.pathname)) return env.ASSETS.fetch(request);
    if (!env.DB) return setupError('Database D1 belum terhubung (binding <code>DB</code> tidak ditemukan).');
    try {
      await migrate(env.DB, env);
      const ctx = new Ctx(request, env, exec);
      await Promise.all([ctx.loadSettings(), ctx.loadUser()]);
      const res = await route(ctx);
      if (!res) return env.ASSETS.fetch(request);
      return ctx.finalize(res);
    } catch (err) {
      console.error(err);
      return new Response('Terjadi kesalahan server: ' + (err && err.message), { status: 500, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
  },
};
