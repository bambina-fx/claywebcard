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

