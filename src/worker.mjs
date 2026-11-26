/* =========================================================
   CLAYWEBCARD — Cloudflare Pages (_worker.js) + D1
   Binding wajib: D1 database dengan nama variabel "DB".
   Variabel opsional: ADMIN_PASSWORD (password admin awal).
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

/* ---------------- database ---------------- */
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT NOT NULL UNIQUE COLLATE NOCASE, email TEXT NOT NULL UNIQUE COLLATE NOCASE, password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'member', plan TEXT NOT NULL DEFAULT 'free', status TEXT NOT NULL DEFAULT 'active', premium_since TEXT, created_at TEXT NOT NULL, last_login TEXT)`,
  `CREATE TABLE IF NOT EXISTS profiles (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, full_name TEXT DEFAULT '', profession TEXT DEFAULT '', tagline TEXT DEFAULT '', birth_place TEXT DEFAULT '', birth_date TEXT DEFAULT '', residence TEXT DEFAULT '', about TEXT DEFAULT '', skills TEXT DEFAULT '', experience TEXT DEFAULT '[]', projects TEXT DEFAULT '[]', socials TEXT DEFAULT '{}', gmail TEXT DEFAULT '', whatsapp TEXT DEFAULT '', photo TEXT DEFAULT '', updated_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, package TEXT NOT NULL DEFAULT 'PREMIUM', amount INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending', note TEXT DEFAULT '', created_at TEXT NOT NULL, updated_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT)`,
  `CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS photos (id TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, mime TEXT NOT NULL, data TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS login_attempts (k TEXT PRIMARY KEY, n INTEGER NOT NULL, t INTEGER NOT NULL)`,
];
let migrated = false;

async function migrate(db, env) {
  if (migrated) return;
  await db.batch(SCHEMA.map((s) => db.prepare(s)));
  const inst = await db.prepare(`SELECT value FROM settings WHERE key='installed'`).first();
  if (!inst) {
    const t = now();
    const defaults = {
      installed: t, premium_price: '149000', price_label: 'sekali bayar', admin_wa: '6281234567890',
      payment_info: 'Transfer ke:\nBCA 1234567890 a.n. CLAYWEBCARD\nDANA / OVO / GoPay 081234567890',
      site_tagline: 'Identitas digital yang berkelas.',
    };
    const st = [];
    for (const [k, v] of Object.entries(defaults)) st.push(db.prepare('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)').bind(k, v));
    const adminPw = env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASS;
    st.push(db.prepare(`INSERT OR IGNORE INTO users(username,email,password_hash,role,plan,premium_since,created_at) VALUES(?,?,?,?,?,?,?)`)
      .bind(DEFAULT_ADMIN_USER, 'admin@claywebcard.com', await hashPassword(adminPw), 'admin', 'premium', t, t));
    if (SEED_DEMO) st.push(db.prepare(`INSERT OR IGNORE INTO users(username,email,password_hash,role,plan,premium_since,created_at) VALUES(?,?,?,?,?,?,?)`)
      .bind('demo', 'demo@claywebcard.com', await hashPassword('demo12345'), 'member', 'premium', t, t));
    await db.batch(st);
    const admin = await db.prepare(`SELECT id FROM users WHERE username=?`).bind(DEFAULT_ADMIN_USER).first();
    const ps = [db.prepare(`INSERT OR IGNORE INTO profiles(user_id,full_name,profession,tagline) VALUES(?,?,?,?)`).bind(admin.id, 'Admin CLAYWEBCARD', 'Administrator', 'Pengelola')];
    const demo = SEED_DEMO && await db.prepare(`SELECT id FROM users WHERE username='demo'`).first();
    if (demo) ps.push(db.prepare(`INSERT OR IGNORE INTO profiles(user_id,full_name,profession,tagline,birth_place,birth_date,residence,about,skills,experience,projects,socials,gmail,whatsapp,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(
      demo.id, 'Raka Aditya Pratama', 'Founder & CEO', 'Entrepreneur, Pengusaha, Investor', 'Bandung', '1994-08-17', 'Jakarta Selatan, DKI Jakarta',
      'Saya membangun dan mengembangkan bisnis di bidang kuliner dan retail sejak 2016. Fokus saya adalah menciptakan brand lokal yang rapi secara sistem, kuat secara pemasaran, dan bisa tumbuh berkelanjutan.\n\nSaat ini saya juga aktif sebagai mentor UMKM dan pembicara di berbagai komunitas bisnis.',
      'Kepemimpinan, Strategi Bisnis, Branding, Negosiasi, Digital Marketing, Manajemen Keuangan',
      JSON.stringify([{ title: 'Founder & CEO', company: 'Kopi Senja Group', period: '2019 — Sekarang', desc: 'Membangun jaringan 12 gerai kopi di Jabodetabek.' }, { title: 'Business Development Manager', company: 'PT Niaga Nusantara', period: '2016 — 2019', desc: 'Memimpin ekspansi kemitraan ritel ke 5 kota.' }]),
      JSON.stringify([{ title: 'Kopi Senja', desc: 'Brand kopi lokal dengan sistem waralaba.', link: 'https://example.com' }, { title: 'Kelas Bisnis UMKM', desc: 'Program mentoring 8 minggu untuk pelaku usaha.', link: '' }]),
      JSON.stringify({ instagram: 'rakaaditya', linkedin: 'rakaaditya', tiktok: 'rakaaditya', website: 'https://example.com' }),
      'rakaaditya@gmail.com', '6281234567890', t));
    await db.batch(ps);
  }
  migrated = true;
}

/* ---------------- konteks permintaan ---------------- */
function parseCookies(h) {
  const o = {}; String(h || '').split(/;\s*/).forEach((p) => { const i = p.indexOf('='); if (i > 0) o[p.slice(0, i)] = decodeURIComponent(p.slice(i + 1)); }); return o;
}

class Ctx {
  constructor(req, env) {
    this.req = req; this.env = env; this.db = env.DB; this.url = new URL(req.url);
    this.origin = this.url.origin; this.cookies = parseCookies(req.headers.get('Cookie'));
    this.setCookies = []; this.user = null; this.settings = null; this.form = null;
    this.secure = this.url.protocol === 'https:';
    this.csrf = this.cookies.cwc_csrf && /^[a-f0-9]{32}$/.test(this.cookies.cwc_csrf) ? this.cookies.cwc_csrf : null;
    if (!this.csrf) { this.csrf = randHex(16); this.cookie('cwc_csrf', this.csrf, { maxAge: 60 * 60 * 24 * 30 }); }
    this.flashes = json(this.cookies.cwc_flash ? decodeURIComponent(escape(atob(this.cookies.cwc_flash))) : '[]', []);
    if (this.cookies.cwc_flash) this.cookie('cwc_flash', '', { maxAge: 0 });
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
  async loadSettings() {
    const { results } = await this.db.prepare('SELECT key,value FROM settings').all();
    this.settings = Object.fromEntries(results.map((r) => [r.key, r.value]));
  }
  async loadUser() {
    const sid = this.cookies.cwc_sess;
    if (!sid || !/^[a-f0-9]{64}$/.test(sid)) return;
    const u = await this.db.prepare(`SELECT u.* FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=? AND s.expires_at>?`).bind(sid, Date.now()).first();
    if (u && u.status === 'active') { this.user = u; this.sid = sid; }
  }
  async getForm() {
    if (!this.form) this.form = await this.req.formData();
    return this.form;
  }
  async post(k, d = '') { const v = (await this.getForm()).get(k); return typeof v === 'string' ? v.trim() : d; }
  async csrfOk() { const t = (await this.getForm()).get('_csrf'); return typeof t === 'string' && t === this.csrf; }
  csrfField() { return `<input type="hidden" name="_csrf" value="${e(this.csrf)}">`; }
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
  return p;
}
const findUser = (ctx, username) => ctx.db.prepare('SELECT * FROM users WHERE username=?').bind(username).first();
const userById = (ctx, id) => ctx.db.prepare('SELECT * FROM users WHERE id=?').bind(id).first();
const isPremium = (u) => u.plan === 'premium' && u.status === 'active';
const photoUrl = (p) => (p.photo ? '/photo/' + p.photo : '');

function completeness(p) {
  const f = ['full_name', 'profession', 'tagline', 'birth_date', 'residence', 'about', 'skills', 'gmail', 'whatsapp', 'photo'];
  let n = f.filter((k) => String(p[k] || '').trim()).length;
  if (p.experience_list.length) n++; if (p.projects_list.length) n++; if (Object.values(p.socials_list).some(Boolean)) n++;
  return Math.round((n / (f.length + 3)) * 100);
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
    <a href="/#fitur">Fitur</a><a href="/#paket">Paket</a><a href="/login">Masuk</a><a class="btn btn-gold btn-sm" href="/register">Daftar</a>`}
  </nav></div></header>`;
  const fl = ctx.flashes.length ? `<div class="flashes wrap">${ctx.flashes.map(([t, m]) => `<div class="flash flash-${e(t)}" role="status">${e(m)}</div>`).join('')}</div>` : '';
  const scripts = (opt.scripts || []).map((s) => `<script src="/assets/js/${s}"></script>`).join('');
  return `<!doctype html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${e(title)} · CLAYWEBCARD</title><meta name="description" content="${e(desc)}"><meta name="theme-color" content="#0B0B0C">
<meta property="og:title" content="${e(title)} · CLAYWEBCARD"><meta property="og:description" content="${e(desc)}"><meta property="og:image" content="${e(og)}"><meta property="og:type" content="website">
<link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png"><link rel="manifest" href="/site.webmanifest">
<link rel="stylesheet" href="/assets/css/style.css?v=2"></head>
<body class="${e(opt.body || '')}">${nav}${fl}<main>${body}</main>
${opt.footer === false ? '' : `<footer class="footer"><div class="wrap footer-in">${brandLogo()}<p class="muted small">&copy; ${new Date().getFullYear()} CLAYWEBCARD. ${e(ctx.setting('site_tagline'))}</p></div></footer>`}
${scripts}<script src="/assets/js/app.js?v=2"></script></body></html>`;
}

function unavailable(ctx, msg = 'Kartu ini belum aktif atau tidak ditemukan.') {
  return html(page(ctx, 'Kartu tidak tersedia', `<section class="wrap narrow center pad-xl"><div class="panel center">${brandMark('brand-mark lg')}<h1 class="h2">Kartu tidak tersedia</h1><p class="muted">${e(msg)}</p><a class="btn btn-gold" href="/">Buat kartu Anda</a></div></section>`), 404);
}

function webcardHtml(p, qrUrl, id = 'wc', flip = true) {
  const name = p.full_name || 'Nama Anda', tags = p.tags_list || splitList(p.tagline);
  return `<div class="wc" id="${e(id)}" ${flip ? 'data-flip tabindex="0" role="button" aria-label="Balik kartu"' : ''}><div class="wc-inner">
  <div class="wc-face wc-front">
    <div class="wc-top"><span class="wc-brand"><b>CLAY WEBCARD</b></span><span class="wc-chip" aria-hidden="true"></span></div>
    <div><p class="wc-name">${e(name)}</p>${p.profession ? `<div class="wc-role">${e(p.profession)}</div>` : ''}</div>
    <div class="wc-bottom"><span class="wc-tag">${e(tags.slice(0, 3).join(' · '))}</span>${brandMark('wc-mark')}</div>
  </div>
  <div class="wc-face wc-back">
    <div class="wc-qr" data-qr="${e(qrUrl)}"></div>
    <div><h3>${e(name)}</h3><p>Pindai kode QR untuk melihat profil, portofolio, dan kontak lengkap.</p>
      <span class="wc-url">${e(qrUrl.replace(/^https?:\/\//, ''))}</span><span class="wc-brand"><b>CLAY WEBCARD</b></span></div>
  </div></div></div>`;
}

function namecardHtml(p) {
  const soc = Object.entries(p.socials_list).filter(([k, v]) => v && NETWORKS[k]).slice(0, 3);
  return `<div class="nc-wrap"><div class="nc"><div>
    <p class="nc-name">${e(p.full_name || 'Nama Anda')}</p><p class="nc-tag">${e(p.tags_list.slice(0, 3).join(' · '))}</p><div class="nc-line"></div>
    <ul class="nc-list">${p.birth_date ? `<li>${icon('cake')}${e((p.birth_place ? p.birth_place + ', ' : '') + tanggalId(p.birth_date))}</li>` : ''}
    ${soc.map(([k, v]) => `<li>${icon(k)}${e(socialHandle(k, v))}</li>`).join('')}</ul>
  </div><div class="nc-side">${brandMark()}<small>CLAYWEBCARD</small></div></div></div>`;
}

function cardSwitcher(username, active) {
  const items = [['', 'user', 'Portofolio'], ['webcard', 'qrcode', 'WebCard'], ['kartu', 'idcard', 'Kartu Nama']];
  return `<div class="btn-row no-print" style="justify-content:center">${items.map(([pg, ic, l]) => `<a class="btn ${pg === active ? 'btn-gold' : 'btn-ghost'} btn-sm" href="/u/${encodeURIComponent(username)}${pg ? '/' + pg : ''}">${icon(ic)} ${l}</a>`).join('')}</div>`;
}

/* ---------------- halaman ---------------- */
async function homePage(ctx) {
  const price = ctx.setting('premium_price', '149000');
  const demo = await findUser(ctx, 'demo');
  const dp = demo ? await getProfile(ctx, demo.id) : { full_name: 'Raka Aditya Pratama', profession: 'Founder & CEO', tags_list: ['Entrepreneur', 'Pengusaha'] };
  const demoUrl = ctx.cardUrl('demo');
  return html(page(ctx, 'Portofolio & Kartu Nama Digital Premium', `
<section class="hero"><div class="wrap hero-grid"><div>
  <span class="eyebrow">Portofolio · WebCard · Kartu Nama</span>
  <h1>Identitas digital<br><span class="gold-text">yang berkelas.</span></h1>
  <p class="lead">Satu tautan untuk memperkenalkan diri Anda secara profesional: foto, profil, pengalaman, project, keahlian, media sosial, dan kontak — lengkap dengan WebCard ber-QR yang siap dibagikan.</p>
  <div class="btn-row"><a class="btn btn-gold" href="/register">Buat Kartu Saya ${icon('arrow-right')}</a>${demo ? `<a class="btn btn-outline" href="${e(demoUrl)}">Lihat Contoh</a>` : ''}</div>
  <div class="hero-meta"><div><b>${e(rupiah(price))}</b>Paket Premium</div><div><b>QR</b>Siap dipindai</div><div><b>24/7</b>Online</div></div>
</div><div class="hero-card">${webcardHtml(dp, demoUrl, 'wc-hero')}</div></div></section>

<section class="section" id="fitur"><div class="wrap">
  <div class="section-head"><span class="eyebrow">Yang Anda dapatkan</span><h2>Tiga cara tampil profesional</h2><p class="muted">Semua dikelola dari satu dashboard. Ubah data kapan saja, kartu Anda langsung ikut diperbarui.</p></div>
  <div class="grid-3">
    <div class="feature"><div class="fi">${icon('user')}</div><h3>Portofolio Online</h3><p>Halaman profil dengan foto utama, header nama &amp; profesi, tagline, tanggal lahir, tempat tinggal, pengalaman, project, skill, about me, media sosial, Gmail, dan WhatsApp.</p></div>
    <div class="feature"><div class="fi">${icon('qrcode')}</div><h3>WebCard Premium</h3><p>Kartu hitam berlis emas. Bagian depan menampilkan nama Anda, bagian belakang berisi kode QR menuju portofolio. Bisa dibalik, dibagikan, dan dicetak.</p></div>
    <div class="feature"><div class="fi">${icon('idcard')}</div><h3>Kartu Nama Digital</h3><p>Versi ringkas dan elegan: nama, tanggal lahir, media sosial, dan tagline. Cocok untuk dikirim lewat chat atau dicetak.</p></div>
  </div></div></section>

<section class="section"><div class="wrap"><div class="section-head"><span class="eyebrow">Cara kerja</span><h2>Aktif dalam hitungan menit</h2></div>
  <div class="steps"><div class="step"><h3>Daftar</h3><p>Buat akun dengan username dan password.</p></div><div class="step"><h3>Isi profil</h3><p>Unggah foto dan lengkapi data diri Anda.</p></div>
  <div class="step"><h3>Aktivasi Premium</h3><p>Bayar paket ${e(rupiah(price))}, admin akan mengaktifkan.</p></div><div class="step"><h3>Bagikan</h3><p>Kirim tautan atau tunjukkan QR WebCard Anda.</p></div></div>
</div></section>

<section class="section" id="paket"><div class="wrap"><div class="section-head"><span class="eyebrow">Paket</span><h2>Satu paket, semua fitur</h2></div>
  <div class="price-card"><div class="tier">PREMIUM</div><div class="price">${e(rupiah(price))}</div><small class="muted">${e(ctx.setting('price_label', 'sekali bayar'))}</small>
    <ul class="ticks"><li>${icon('check')} Halaman portofolio online pribadi</li><li>${icon('check')} WebCard hitam-emas dengan kode QR</li><li>${icon('check')} Kartu nama digital</li><li>${icon('check')} Simpan kontak (vCard) sekali klik</li><li>${icon('check')} Ubah data kapan saja</li></ul>
    <a class="btn btn-gold btn-block" href="${ctx.user ? '/dashboard' : '/register'}">Pilih Premium</a></div>
</div></section>`, { scripts: ['qrcode.js'] }));
}

function authShell(ctx, title, sub, inner, foot) {
  return html(page(ctx, title, `<section class="auth"><div class="narrow" style="margin:auto"><div class="panel">${brandMark('brand-mark lg')}<h1>${e(title)}</h1><p class="sub">${e(sub)}</p>${inner}<p class="auth-foot">${foot}</p></div></div></section>`));
}

async function loginPage(ctx) {
  if (ctx.user) return redirect('/dashboard');
  let next = ctx.url.searchParams.get('next') || '';
  let error = '', login = '';
  if (ctx.req.method === 'POST') {
    if (!(await ctx.csrfOk())) return csrfFail(ctx);
    next = await ctx.post('next'); login = await ctx.post('login'); const pass = (await ctx.getForm()).get('password') || '';
    const ip = ctx.req.headers.get('CF-Connecting-IP') || 'local';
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
  const errors = []; const v = { username: '', email: '', full_name: '' };
  if (ctx.req.method === 'POST') {
    if (!(await ctx.csrfOk())) return csrfFail(ctx);
    v.username = (await ctx.post('username')).toLowerCase(); v.email = (await ctx.post('email')).toLowerCase(); v.full_name = await ctx.post('full_name');
    const f = await ctx.getForm(); const pass = String(f.get('password') || ''), pass2 = String(f.get('password2') || '');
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
      ctx.flash('success', 'Akun berhasil dibuat. Lengkapi profil Anda, lalu aktifkan Paket Premium.');
      return redirect('/dashboard');
    }
  }
  return authShell(ctx, 'Buat Akun', 'Mulai bangun identitas digital Anda.', `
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

function csrfFail(ctx) { return html(page(ctx, 'Sesi kedaluwarsa', `<section class="wrap narrow center pad-xl"><div class="panel">Sesi formulir kedaluwarsa. Silakan <a href="javascript:history.back()">kembali</a>, muat ulang halaman, dan coba lagi.</div></section>`), 419); }

function needLogin(ctx) { ctx.flash('info', 'Silakan masuk terlebih dahulu.'); return redirect('/login?next=' + encodeURIComponent(ctx.url.pathname + ctx.url.search)); }

async function accountPage(ctx) {
  const u = ctx.user; if (!u) return needLogin(ctx);
  if (ctx.req.method === 'POST') {
    if (!(await ctx.csrfOk())) return csrfFail(ctx);
    const f = await ctx.getForm(); const cur = String(f.get('current') || ''), nw = String(f.get('new') || ''), nw2 = String(f.get('new2') || ''); const email = (await ctx.post('email')).toLowerCase();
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
  return html(page(ctx, 'Akun', `<section class="page"><div class="narrow" style="margin:auto">
    <div class="page-title"><div><span class="eyebrow">Akun</span><h1>Keamanan Akun</h1></div></div>
    ${defaultPw ? '<div class="flash flash-error">Anda masih memakai password admin bawaan. Segera ganti password di bawah ini.</div>' : ''}
    <div class="panel"><dl class="kv" style="margin-bottom:24px"><dt>Username</dt><dd>${e(u.username)}</dd><dt>Peran</dt><dd>${u.role === 'admin' ? 'Admin' : 'Member'}</dd>
      <dt>Paket</dt><dd>${isPremium(u) ? `<span class="badge badge-premium">${icon('crown')} Premium</span>` : '<span class="badge">Gratis</span>'}</dd><dt>Terdaftar</dt><dd>${e(tanggalId(u.created_at))}</dd></dl>
      <form method="post" action="/account">${ctx.csrfField()}
        <label class="field"><span>Email</span><input type="email" name="email" value="${e(u.email)}" required></label>
        <div class="grid-2"><label class="field"><span>Password baru</span><input type="password" name="new" minlength="8" autocomplete="new-password"><small class="hint">Kosongkan jika tidak diganti.</small></label>
        <label class="field"><span>Ulangi password baru</span><input type="password" name="new2" minlength="8" autocomplete="new-password"></label></div>
        <label class="field"><span>Password saat ini (wajib)</span><input type="password" name="current" required autocomplete="current-password"></label>
        <button class="btn btn-gold">Simpan</button></form></div></div></section>`));
}

async function dashboardPage(ctx) {
  const u = ctx.user; if (!u) return needLogin(ctx);
  const p = await getProfile(ctx, u.id); const price = +ctx.setting('premium_price', '149000');
  const order = await ctx.db.prepare('SELECT * FROM orders WHERE user_id=? ORDER BY id DESC LIMIT 1').bind(u.id).first();
  if (ctx.req.method === 'POST' && (await ctx.post('action')) === 'order') {
    if (!(await ctx.csrfOk())) return csrfFail(ctx);
    if (!isPremium(u) && (!order || order.status !== 'pending')) {
      await ctx.db.prepare('INSERT INTO orders(user_id,package,amount,note,created_at) VALUES(?,?,?,?,?)').bind(u.id, 'PREMIUM', price, cut(await ctx.post('note'), 300), now()).run();
      ctx.flash('success', 'Permintaan aktivasi terkirim. Admin akan memverifikasi pembayaran Anda.');
    }
    return redirect('/dashboard');
  }
  const prem = isPremium(u), comp = completeness(p), cardUrl = ctx.cardUrl(u.username);
  const waMsg = `Halo admin CLAYWEBCARD, saya ingin aktivasi Paket PREMIUM (${rupiah(price)}).\nUsername: ${u.username}\nNama: ${p.full_name}`;
  const links = `<a class="tile" href="${e(cardUrl)}" target="_blank">${icon('user')}<b>Portofolio</b><span>Halaman profil lengkap</span></a>
    <a class="tile" href="${e(cardUrl)}/webcard" target="_blank">${icon('qrcode')}<b>WebCard</b><span>Kartu premium + QR</span></a>
    <a class="tile" href="${e(cardUrl)}/kartu" target="_blank">${icon('idcard')}<b>Kartu Nama</b><span>Versi ringkas</span></a>`;
  let left;
  if (prem) {
    left = `<div class="panel"><div class="panel-head"><h3>Kartu Anda</h3><a class="btn btn-ghost btn-sm" href="/edit">${icon('pen')} Edit profil</a></div>
      <div class="link-tiles">${links}</div><hr class="divider"><span class="label">Tautan untuk dibagikan</span>
      <div class="copy-row"><input type="text" value="${e(cardUrl)}" readonly onclick="this.select()"><button class="btn btn-outline btn-sm" type="button" data-copy="${e(cardUrl)}">${icon('copy')} Salin</button>
      <a class="btn btn-gold btn-sm" href="${e('https://wa.me/?text=' + encodeURIComponent('Kenalan lebih dekat dengan saya: ' + cardUrl))}" target="_blank" rel="noopener">${icon('whatsapp')} Bagikan</a></div></div>`;
  } else {
    let act;
    if (order && order.status === 'pending') {
      act = `<div class="flash flash-info">Permintaan aktivasi #${order.id} sedang diverifikasi admin (dikirim ${e(tanggalId(order.created_at, true))}).</div>
        <a class="btn btn-outline" href="${e(waLink(ctx.setting('admin_wa'), waMsg + '\nNo. permintaan: #' + order.id))}" target="_blank" rel="noopener">${icon('whatsapp')} Konfirmasi ke Admin</a>`;
    } else {
      act = `${order && order.status === 'rejected' ? '<div class="flash flash-error">Permintaan sebelumnya ditolak. Silakan hubungi admin atau ajukan ulang.</div>' : ''}
        <span class="label">Cara pembayaran</span><div class="paybox">${e(ctx.setting('payment_info'))}</div>
        <form method="post" action="/dashboard" style="margin-top:18px">${ctx.csrfField()}<input type="hidden" name="action" value="order">
          <label class="field"><span>Catatan pembayaran (opsional)</span><input type="text" name="note" maxlength="300" placeholder="Contoh: Sudah transfer via BCA a.n. Budi, 26/11"></label>
          <div class="btn-row"><button class="btn btn-gold" type="submit">${icon('crown')} Saya sudah bayar — Ajukan aktivasi</button>
          <a class="btn btn-outline" href="${e(waLink(ctx.setting('admin_wa'), waMsg))}" target="_blank" rel="noopener">${icon('whatsapp')} Tanya Admin</a></div></form>`;
    }
    left = `<div class="panel" style="border-color:var(--line-2)"><div class="panel-head"><div><span class="eyebrow">Paket Premium</span><h3>${e(rupiah(price))} <small class="muted" style="font-family:var(--sans);font-size:.8rem">${e(ctx.setting('price_label'))}</small></h3></div><span class="badge badge-premium">${icon('crown')} Premium</span></div>
      <p class="muted">WebCard, Kartu Nama, dan halaman Portofolio Anda dapat diakses publik setelah Paket Premium aktif. Sementara itu Anda tetap bisa mengisi profil dan melihat pratinjau.</p>${act}</div>
      <div class="panel"><div class="panel-head"><h3>Pratinjau</h3></div><div class="link-tiles">${links}</div><p class="hint">Pratinjau hanya terlihat oleh Anda selama paket belum aktif.</p></div>`;
  }
  return html(page(ctx, 'Dashboard', `<section class="page"><div class="wrap">
    <div class="page-title"><div><span class="eyebrow">Dashboard</span><h1>Halo, ${e(p.full_name || u.username)}</h1></div>
      <div>${prem ? `<span class="badge badge-premium">${icon('crown')} Premium aktif</span>` : '<span class="badge">Paket gratis</span>'}</div></div>
    <div class="dash"><div class="stack">${left}</div><div class="stack">
      <div class="panel"><div class="panel-head"><h3>Kelengkapan profil</h3><b class="gold">${comp}%</b></div><div class="progress"><i style="width:${comp}%"></i></div>
        <p class="hint">Profil yang lengkap terlihat lebih meyakinkan.</p><a class="btn btn-outline btn-block" style="margin-top:14px" href="/edit">${icon('pen')} Lengkapi profil</a></div>
      ${prem ? `<div class="panel center"><span class="label">QR Portofolio</span><div class="mini-qr" data-qr="${e(cardUrl)}"></div><p class="hint">Pindai untuk membuka halaman Anda.</p></div>` : ''}
    </div></div></div></section>`, { scripts: ['qrcode.js'] }));
}

function sniffImage(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'image/png';
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 && bytes[8] === 0x57 && bytes[9] === 0x45) return 'image/webp';
  return null;
}

async function editPage(ctx) {
  const me = ctx.user; if (!me) return needLogin(ctx);
  let target = me;
  const qUser = ctx.url.searchParams.get('user');
  if (qUser && me.role === 'admin') target = (await userById(ctx, +qUser)) || me;
  const uid = target.id, self = '/edit' + (uid !== me.id ? '?user=' + uid : '');
  const p = await getProfile(ctx, uid);

  if (ctx.req.method === 'POST') {
    if (!(await ctx.csrfOk())) return csrfFail(ctx);
    const f = await ctx.getForm(); const g = (k) => String(f.get(k) || '').trim();
    const all = (k) => f.getAll(k).map((x) => String(x));
    const exp = [], et = all('exp_title[]'), ec = all('exp_company[]'), ep = all('exp_period[]'), ed = all('exp_desc[]');
    et.forEach((t, i) => { const r = { title: cut(t, 100), company: cut(ec[i], 100), period: cut(ep[i], 60), desc: cut(ed[i], 600) }; if (r.title || r.company) exp.push(r); });
    const proj = [], pt = all('pj_title[]'), pd = all('pj_desc[]'), pl = all('pj_link[]');
    pt.forEach((t, i) => { const l = cut(pl[i], 300); const r = { title: cut(t, 100), desc: cut(pd[i], 600), link: l ? safeUrl(l) : '' }; if (r.title) proj.push(r); });
    const soc = {}; for (const k of Object.keys(NETWORKS)) { const v = cut(f.get(`soc[${k}]`), 200); if (v) soc[k] = v; }
    let birth = g('birth_date'); if (birth && !/^\d{4}-\d{2}-\d{2}$/.test(birth)) birth = '';
    let gmail = g('gmail'); if (gmail && !validEmail(gmail)) { ctx.flash('error', 'Alamat Gmail/email tidak valid.'); gmail = p.gmail; }

    let photo = p.photo; const st = [];
    const file = f.get('photo');
    if (file && typeof file === 'object' && file.size > 0) {
      const buf = new Uint8Array(await file.arrayBuffer());
      const mime = sniffImage(buf);
      if (!mime) ctx.flash('error', 'Format foto harus JPG, PNG, atau WEBP.');
      else if (buf.length > MAX_PHOTO_BYTES) ctx.flash('error', 'Ukuran foto terlalu besar (maks. 1,5 MB).');
      else {
        const id = randHex(12);
        st.push(ctx.db.prepare('INSERT INTO photos(id,user_id,mime,data,created_at) VALUES(?,?,?,?,?)').bind(id, uid, mime, b64(buf), now()));
        if (photo) st.push(ctx.db.prepare('DELETE FROM photos WHERE id=?').bind(photo));
        photo = id;
      }
    } else if (f.get('remove_photo')) {
      if (photo) st.push(ctx.db.prepare('DELETE FROM photos WHERE id=?').bind(photo));
      photo = '';
    }
    st.push(ctx.db.prepare(`UPDATE profiles SET full_name=?,profession=?,tagline=?,birth_place=?,birth_date=?,residence=?,about=?,skills=?,experience=?,projects=?,socials=?,gmail=?,whatsapp=?,photo=?,updated_at=? WHERE user_id=?`).bind(
      cut(g('full_name'), 80), cut(g('profession'), 80), cut(g('tagline'), 160), cut(g('birth_place'), 60), birth, cut(g('residence'), 120), cut(g('about'), 3000), cut(g('skills'), 600),
      JSON.stringify(exp), JSON.stringify(proj), JSON.stringify(soc), gmail, normalizeWa(g('whatsapp')), photo, now(), uid));
    await ctx.db.batch(st);
    ctx.flash('success', 'Profil berhasil disimpan.');
    return redirect(self);
  }

  const ph = photoUrl(p);
  const expItem = (x = {}) => `<div class="repeat-item"><button type="button" class="btn btn-ghost btn-xs rm" data-repeat-remove aria-label="Hapus">${icon('close')}</button>
    <div class="grid-2"><label class="field"><span>Jabatan</span><input type="text" name="exp_title[]" value="${e(x.title)}"></label><label class="field"><span>Perusahaan / organisasi</span><input type="text" name="exp_company[]" value="${e(x.company)}"></label></div>
    <label class="field"><span>Periode</span><input type="text" name="exp_period[]" value="${e(x.period)}" placeholder="2019 — Sekarang"></label>
    <label class="field"><span>Deskripsi</span><textarea name="exp_desc[]" rows="2">${e(x.desc)}</textarea></label></div>`;
  const pjItem = (x = {}) => `<div class="repeat-item"><button type="button" class="btn btn-ghost btn-xs rm" data-repeat-remove aria-label="Hapus">${icon('close')}</button>
    <div class="grid-2"><label class="field"><span>Nama project</span><input type="text" name="pj_title[]" value="${e(x.title)}"></label><label class="field"><span>Tautan (opsional)</span><input type="text" name="pj_link[]" value="${e(x.link)}" placeholder="https://"></label></div>
    <label class="field"><span>Deskripsi</span><textarea name="pj_desc[]" rows="2">${e(x.desc)}</textarea></label></div>`;

  return html(page(ctx, 'Edit Profil', `<section class="page"><div class="wrap">
  <div class="page-title"><div><span class="eyebrow">Profil${uid !== me.id ? ' · ' + e(target.username) : ''}</span><h1>Edit Profil</h1></div>
    <div class="btn-row"><a class="btn btn-ghost btn-sm" href="${e(ctx.cardUrl(target.username))}" target="_blank">${icon('eye')} Lihat halaman</a></div></div>
  <form method="post" action="${e(self)}" enctype="multipart/form-data" class="editor">${ctx.csrfField()}
    <nav class="editor-side"><a href="#s-header">Header</a><a href="#s-foto">Foto utama</a><a href="#s-data">Data diri</a><a href="#s-about">About me</a><a href="#s-exp">Pengalaman</a><a href="#s-proj">Project</a><a href="#s-skill">Skill</a><a href="#s-contact">Kontak</a><a href="#s-social">Media sosial</a></nav>
    <div class="stack">
      <section class="panel" id="s-header"><div class="panel-head"><h3>Header</h3></div>
        <label class="field"><span>Nama lengkap</span><input type="text" name="full_name" value="${e(p.full_name)}" maxlength="80" required></label>
        <div class="grid-2"><label class="field"><span>Profesi</span><input type="text" name="profession" value="${e(p.profession)}" maxlength="80" placeholder="Founder & CEO"></label>
        <label class="field"><span>Tagline</span><input type="text" name="tagline" value="${e(p.tagline)}" maxlength="160" placeholder="Entrepreneur, Pengusaha, Investor"><small class="hint">Pisahkan dengan koma.</small></label></div></section>
      <section class="panel" id="s-foto"><div class="panel-head"><h3>Foto utama</h3></div><div class="photo-pick">
        <div class="photo-prev" id="photoPrev" style="${ph ? `background-image:url(${e(ph)})` : ''}">${ph ? '' : e(initials(p.full_name))}</div>
        <div><input type="file" name="photo" accept="image/jpeg,image/png,image/webp" data-photo-input="#photoPrev" data-resize="800x1000"><small class="hint">JPG/PNG/WEBP. Otomatis dipotong rasio 4:5 dan dikompres.</small>
        ${ph ? '<label class="check" style="margin-top:12px"><input type="checkbox" name="remove_photo" value="1"> Hapus foto</label>' : ''}</div></div></section>
      <section class="panel" id="s-data"><div class="panel-head"><h3>Data diri</h3></div>
        <div class="grid-2"><label class="field"><span>Tempat lahir</span><input type="text" name="birth_place" value="${e(p.birth_place)}" maxlength="60" placeholder="Bandung"></label>
        <label class="field"><span>Tanggal lahir</span><input type="date" name="birth_date" value="${e(p.birth_date)}"></label></div>
        <label class="field"><span>Tempat tinggal</span><input type="text" name="residence" value="${e(p.residence)}" maxlength="120" placeholder="Jakarta Selatan, DKI Jakarta"></label></section>
      <section class="panel" id="s-about"><div class="panel-head"><h3>About me</h3></div><label class="field"><textarea name="about" rows="6" maxlength="3000" placeholder="Ceritakan singkat tentang diri, bisnis, dan nilai yang Anda bawa.">${e(p.about)}</textarea></label></section>
      <section class="panel" id="s-exp" data-repeat data-template="#tplExp"><div class="panel-head"><h3>Pengalaman</h3><button type="button" class="btn btn-outline btn-sm" data-repeat-add>${icon('plus')} Tambah</button></div><div data-repeat-list>${p.experience_list.map(expItem).join('')}</div></section>
      <section class="panel" id="s-proj" data-repeat data-template="#tplProj"><div class="panel-head"><h3>Project</h3><button type="button" class="btn btn-outline btn-sm" data-repeat-add>${icon('plus')} Tambah</button></div><div data-repeat-list>${p.projects_list.map(pjItem).join('')}</div></section>
      <section class="panel" id="s-skill"><div class="panel-head"><h3>Skill</h3></div><label class="field"><textarea name="skills" rows="3" maxlength="600" placeholder="Kepemimpinan, Negosiasi, Digital Marketing">${e(p.skills)}</textarea><small class="hint">Pisahkan dengan koma.</small></label></section>
      <section class="panel" id="s-contact"><div class="panel-head"><h3>Kontak</h3></div><div class="grid-2">
        <label class="field"><span>Gmail</span><div class="input-ico">${icon('mail')}<input type="email" name="gmail" value="${e(p.gmail)}" placeholder="nama@gmail.com"></div></label>
        <label class="field"><span>WhatsApp</span><div class="input-ico">${icon('whatsapp')}<input type="tel" name="whatsapp" value="${e(p.whatsapp ? '+' + p.whatsapp : '')}" placeholder="0812xxxxxxxx"></div></label></div></section>
      <section class="panel social-grid" id="s-social"><div class="panel-head"><h3>Media sosial</h3><span class="hint" style="margin:0">Isi username atau tautan lengkap.</span></div><div class="grid-2">
        ${Object.entries(NETWORKS).map(([k, [l]]) => `<label class="field"><span>${e(l)}</span><div class="input-ico">${icon(k)}<input type="text" name="soc[${k}]" value="${e(p.socials_list[k])}" placeholder="${k === 'website' ? 'domainanda.com' : 'username'}"></div></label>`).join('')}</div></section>
      <div class="savebar"><a class="btn btn-ghost" href="${uid !== me.id ? '/admin?tab=members' : '/dashboard'}">Batal</a><button class="btn btn-gold" type="submit">Simpan Profil</button></div>
    </div></form></div></section>
  <template id="tplExp">${expItem()}</template><template id="tplProj">${pjItem()}</template>`));
}

/* ---- halaman publik kartu ---- */
async function loadCard(ctx, username) {
  const owner = await findUser(ctx, String(username || '').toLowerCase());
  if (!owner) return { error: unavailable(ctx) };
  const v = ctx.user, canPreview = v && (v.id === owner.id || v.role === 'admin'), live = isPremium(owner);
  if (!live && !canPreview) return { error: unavailable(ctx, 'Kartu ini belum aktif. Pemilik kartu perlu mengaktifkan Paket Premium.') };
  return { owner, p: await getProfile(ctx, owner.id), preview: !live, cardUrl: ctx.cardUrl(owner.username) };
}
const previewBar = (pv) => (pv ? '<div class="preview-bar">Mode pratinjau — halaman ini akan tampil publik setelah Paket Premium aktif.</div>' : '');

async function cardPage(ctx, username) {
  const c = await loadCard(ctx, username); if (c.error) return c.error;
  const { owner, p, preview, cardUrl } = c, ph = photoUrl(p), title = p.full_name || owner.username;
  const soc = Object.entries(p.socials_list).filter(([k, v]) => v && NETWORKS[k]);
  const bd = [p.birth_place, tanggalId(p.birth_date)].filter(Boolean).join(', ');
  const sec = (t, b) => `<section class="pf-sec"><h2>${t}</h2>${b}</section>`;
  return html(page(ctx, title, `${previewBar(preview)}
<article class="profile"><header class="pf-hero">
  <div class="pf-photo"><div style="${ph ? `background-image:url(${e(ph)})` : ''}">${ph ? '' : e(initials(title))}</div></div>
  <h1 class="pf-name">${e(title)}</h1>${p.profession ? `<div class="pf-prof">${e(p.profession)}</div>` : ''}
  ${p.tags_list.length ? `<div class="tags">${p.tags_list.map((t) => `<span class="tag">${e(t)}</span>`).join('')}</div>` : ''}
  <div class="pf-actions">${p.whatsapp ? `<a class="btn btn-gold" href="${e(waLink(p.whatsapp, `Halo ${title}, saya melihat profil Anda di CLAYWEBCARD.`))}" target="_blank" rel="noopener">${icon('whatsapp')} Hubungi</a>` : ''}
    <a class="btn btn-outline" href="${e(cardUrl)}/vcf">${icon('download')} Simpan Kontak</a>
    <button class="btn btn-ghost" type="button" data-share="${e(cardUrl)}" data-title="${e(title)}">${icon('share')} Bagikan</button></div>
</header><div class="pf-body">
  ${sec('Informasi', `<div class="info-grid">
    ${bd ? `<div class="info"><span class="ib">${icon('cake')}</span><div><small>Tempat, tanggal lahir</small><b>${e(bd)}</b></div></div>` : ''}
    ${p.residence ? `<div class="info"><span class="ib">${icon('location')}</span><div><small>Tempat tinggal</small><b>${e(p.residence)}</b></div></div>` : ''}
    ${p.gmail ? `<a class="info" href="mailto:${e(p.gmail)}"><span class="ib">${icon('mail')}</span><div><small>Gmail</small><b>${e(p.gmail)}</b></div></a>` : ''}
    ${p.whatsapp ? `<a class="info" href="${e(waLink(p.whatsapp))}" target="_blank" rel="noopener"><span class="ib">${icon('whatsapp')}</span><div><small>WhatsApp</small><b>${e(prettyWa(p.whatsapp))}</b></div></a>` : ''}
  </div>`)}
  ${p.about.trim() ? sec('About Me', `<p class="about">${e(p.about)}</p>`) : ''}
  ${p.experience_list.length ? sec('Pengalaman', `<div class="timeline">${p.experience_list.map((x) => `<div class="tl"><h3>${e(x.title)}</h3><div class="meta">${e([x.company, x.period].filter(Boolean).join(' · '))}</div>${x.desc ? `<p>${e(x.desc)}</p>` : ''}</div>`).join('')}</div>`) : ''}
  ${p.projects_list.length ? sec('Project', `<div class="projects">${p.projects_list.map((x) => `<div class="project"><h3>${e(x.title)}</h3>${x.desc ? `<p>${e(x.desc)}</p>` : ''}${x.link ? `<a href="${e(safeUrl(x.link))}" target="_blank" rel="noopener nofollow">Kunjungi ${icon('external')}</a>` : ''}</div>`).join('')}</div>`) : ''}
  ${p.skills_list.length ? sec('Skill', `<div class="skills">${p.skills_list.map((s) => `<span class="skill">${e(s)}</span>`).join('')}</div>`) : ''}
  ${soc.length ? sec('Media Sosial', `<div class="socials">${soc.map(([k, v]) => `<a class="soc" href="${e(socialUrl(k, v))}" target="_blank" rel="noopener nofollow">${icon(k)} ${e(k === 'website' ? socialHandle(k, v) : NETWORKS[k][0])}</a>`).join('')}</div>`) : ''}
  <section class="pf-sec">${cardSwitcher(owner.username, '')}</section>
</div></article>`, { desc: [p.profession, p.about.slice(0, 140)].filter(Boolean).join(' — '), ogImage: ph ? ctx.link(ph) : null }));
}

async function webcardPage(ctx, username) {
  const c = await loadCard(ctx, username); if (c.error) return c.error;
  const { owner, p, preview, cardUrl } = c, title = p.full_name || owner.username;
  return html(page(ctx, 'WebCard ' + title, `${previewBar(preview)}<section class="wc-stage wrap">${webcardHtml(p, cardUrl, 'wc-main')}
    <div class="wc-hint">${icon('rotate')} Ketuk kartu untuk membalik</div>
    <div class="wc-tools btn-row" style="justify-content:center"><button class="btn btn-outline btn-sm" type="button" data-flip-btn="#wc-main">${icon('rotate')} Balik</button>
      <button class="btn btn-ghost btn-sm" type="button" data-copy="${e(cardUrl)}">${icon('copy')} Salin tautan</button>
      <button class="btn btn-ghost btn-sm" type="button" data-share="${e(cardUrl)}/webcard">${icon('share')} Bagikan</button>
      <button class="btn btn-ghost btn-sm" type="button" onclick="window.print()">${icon('download')} Cetak / PDF</button></div>
    <div style="margin-top:34px">${cardSwitcher(owner.username, 'webcard')}</div></section>`, { desc: 'WebCard premium ' + title, scripts: ['qrcode.js'] }));
}

async function namecardPage(ctx, username) {
  const c = await loadCard(ctx, username); if (c.error) return c.error;
  const { owner, p, preview, cardUrl } = c, title = p.full_name || owner.username;
  return html(page(ctx, 'Kartu Nama ' + title, `${previewBar(preview)}<section class="wc-stage wrap">${namecardHtml(p)}
    <div class="wc-tools btn-row" style="justify-content:center"><a class="btn btn-outline btn-sm" href="${e(cardUrl)}">${icon('user')} Profil lengkap</a>
      <button class="btn btn-ghost btn-sm" type="button" data-share="${e(cardUrl)}/kartu">${icon('share')} Bagikan</button>
      <button class="btn btn-ghost btn-sm" type="button" onclick="window.print()">${icon('download')} Cetak / PDF</button></div>
    <div style="margin-top:34px">${cardSwitcher(owner.username, 'kartu')}</div></section>`, { desc: 'Kartu nama digital ' + title }));
}

async function vcardFile(ctx, username) {
  const c = await loadCard(ctx, username); if (c.error) return c.error;
  const { owner, p, cardUrl } = c, esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, (m) => '\\' + m);
  const name = p.full_name || owner.username, parts = name.trim().split(/\s+/), last = parts.length > 1 ? parts.pop() : '';
  const L = ['BEGIN:VCARD', 'VERSION:3.0', `N:${esc(last)};${esc(parts.join(' '))};;;`, `FN:${esc(name)}`];
  if (p.profession) L.push('TITLE:' + esc(p.profession)); if (p.whatsapp) L.push('TEL;TYPE=CELL:+' + p.whatsapp); if (p.gmail) L.push('EMAIL;TYPE=INTERNET:' + esc(p.gmail));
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
async function adminPage(ctx) {
  const admin = ctx.user; if (!admin) return needLogin(ctx);
  if (admin.role !== 'admin') return html(page(ctx, 'Akses ditolak', '<section class="wrap pad-xl center"><h1 class="h2">Akses ditolak</h1></section>'), 403);
  const db = ctx.db, tab = ['orders', 'members', 'create', 'settings'].includes(ctx.url.searchParams.get('tab')) ? ctx.url.searchParams.get('tab') : 'orders';
  const back = '/admin?tab=' + tab + (ctx.url.searchParams.get('q') ? '&q=' + encodeURIComponent(ctx.url.searchParams.get('q')) : '');

  if (ctx.req.method === 'POST') {
    if (!(await ctx.csrfOk())) return csrfFail(ctx);
    const act = await ctx.post('action'), id = +(await ctx.post('id'));
    if (act === 'order_paid' || act === 'order_reject') {
      const o = await db.prepare('SELECT * FROM orders WHERE id=?').bind(id).first();
      if (o) {
        const paid = act === 'order_paid';
        const st = [db.prepare('UPDATE orders SET status=?,updated_at=? WHERE id=?').bind(paid ? 'paid' : 'rejected', now(), id)];
        if (paid) st.push(db.prepare(`UPDATE users SET plan='premium', premium_since=COALESCE(premium_since,?) WHERE id=?`).bind(now(), o.user_id));
        await db.batch(st);
        ctx.flash(paid ? 'success' : 'info', paid ? `Pesanan #${id} lunas. Paket Premium member telah diaktifkan.` : `Pesanan #${id} ditolak.`);
      }
    } else if (act === 'set_plan') {
      const u = await userById(ctx, id);
      if (u) { const plan = (await ctx.post('plan')) === 'premium' ? 'premium' : 'free';
        await db.prepare('UPDATE users SET plan=?, premium_since=? WHERE id=?').bind(plan, plan === 'premium' ? (u.premium_since || now()) : null, id).run();
        ctx.flash('success', `Paket ${u.username} diubah menjadi ${plan.toUpperCase()}.`); }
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
        await db.batch(['photos', 'sessions', 'orders', 'profiles'].map((t) => db.prepare(`DELETE FROM ${t} WHERE user_id=?`).bind(id)).concat([db.prepare('DELETE FROM users WHERE id=?').bind(id)]));
        ctx.flash('success', `Akun ${u.username} dihapus.`); }
    } else if (act === 'create_user') {
      const username = (await ctx.post('username')).toLowerCase(), email = (await ctx.post('email')).toLowerCase(), name = cut(await ctx.post('full_name'), 80);
      const pw = (await ctx.post('password')) || randomPassword(), plan = (await ctx.post('plan')) === 'premium' ? 'premium' : 'free', role = (await ctx.post('role')) === 'admin' ? 'admin' : 'member';
      let err = null;
      if (!validUsername(username)) err = 'Username 3–24 karakter: huruf kecil, angka, titik, garis bawah.';
      else if (!validEmail(email)) err = 'Email tidak valid.';
      else if (pw.length < 8) err = 'Password minimal 8 karakter.';
      else if (await db.prepare('SELECT 1 FROM users WHERE username=? OR email=?').bind(username, email).first()) err = 'Username atau email sudah terdaftar.';
      if (err) { ctx.flash('error', err); return redirect('/admin?tab=create'); }
      const t = now();
      const r = await db.prepare('INSERT INTO users(username,email,password_hash,role,plan,premium_since,created_at) VALUES(?,?,?,?,?,?,?)').bind(username, email, await hashPassword(pw), role, plan, plan === 'premium' ? t : null, t).run();
      const nid = r.meta.last_row_id, st = [db.prepare('INSERT INTO profiles(user_id,full_name,gmail) VALUES(?,?,?)').bind(nid, name, email)];
      if (plan === 'premium' && (await ctx.post('record_order'))) st.push(db.prepare(`INSERT INTO orders(user_id,package,amount,status,note,created_at,updated_at) VALUES(?,?,?,?,?,?,?)`).bind(nid, 'PREMIUM', +ctx.setting('premium_price'), 'paid', 'Dibuat oleh admin', t, t));
      await db.batch(st);
      ctx.flash('cred', JSON.stringify({ username, password: pw, title: 'Akun klien dibuat', id: nid }));
      return redirect('/admin?tab=members');
    } else if (act === 'save_settings') {
      const kv = { premium_price: String(Math.max(0, parseInt((await ctx.post('premium_price')).replace(/\D/g, '') || '0', 10))), price_label: cut(await ctx.post('price_label'), 40), admin_wa: normalizeWa(await ctx.post('admin_wa')), payment_info: cut(await ctx.post('payment_info'), 1000), site_tagline: cut(await ctx.post('site_tagline'), 120) };
      await db.batch(Object.entries(kv).map(([k, v]) => db.prepare('INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)').bind(k, v)));
      ctx.flash('success', 'Pengaturan disimpan.');
    }
    return redirect(back);
  }

  // Kredensial baru (dikirim lewat flash 'cred', hanya tampil sekali)
  let cred = null; ctx.flashes = ctx.flashes.filter(([t, m]) => (t === 'cred' ? ((cred = json(m, null)), false) : true));
  const one = async (sql) => Object.values((await db.prepare(sql).first()) || { v: 0 })[0] || 0;
  const stats = { members: await one(`SELECT COUNT(*) FROM users WHERE role='member'`), premium: await one(`SELECT COUNT(*) FROM users WHERE role='member' AND plan='premium'`), pending: await one(`SELECT COUNT(*) FROM orders WHERE status='pending'`), revenue: await one(`SELECT COALESCE(SUM(amount),0) FROM orders WHERE status='paid'`) };
  const defaultPw = await verifyPassword(ctx.env.ADMIN_PASSWORD || DEFAULT_ADMIN_PASS, admin.password_hash);
  const hid = (n, v) => `<input type="hidden" name="${n}" value="${e(v)}">`;
  const form = (inner, confirm = '') => `<form method="post" action="${e(back)}"${confirm ? ` data-confirm="${e(confirm)}"` : ''}>${ctx.csrfField()}${inner}</form>`;

  let body = '';
  if (tab === 'orders') {
    const { results } = await db.prepare(`SELECT o.*, u.username, p.full_name FROM orders o JOIN users u ON u.id=o.user_id LEFT JOIN profiles p ON p.user_id=o.user_id ORDER BY CASE o.status WHEN 'pending' THEN 0 ELSE 1 END, o.id DESC LIMIT 200`).all();
    const badge = { pending: '<span class="badge badge-warn">Menunggu</span>', paid: '<span class="badge badge-ok">Lunas</span>', rejected: '<span class="badge badge-err">Ditolak</span>' };
    body = `<div class="table-wrap"><table><thead><tr><th>#</th><th>Member</th><th>Paket</th><th>Nominal</th><th>Catatan</th><th>Tanggal</th><th>Status</th><th>Aksi</th></tr></thead><tbody>
      ${results.length ? '' : '<tr><td colspan="8" class="empty">Belum ada pesanan.</td></tr>'}
      ${results.map((o) => `<tr><td>${o.id}</td><td><b>${e(o.full_name || o.username)}</b><br><span class="muted small">@${e(o.username)}</span></td><td>${e(o.package)}</td><td>${e(rupiah(o.amount))}</td>
        <td class="small">${e(o.note)}</td><td class="small">${e(tanggalId(o.created_at, true))}</td><td>${badge[o.status] || e(o.status)}</td>
        <td>${o.status === 'pending' ? `<div class="actions">${form(hid('action', 'order_paid') + hid('id', o.id) + '<button class="btn btn-gold btn-xs">Lunas &amp; Aktifkan</button>', `Tandai pesanan #${o.id} lunas dan aktifkan Premium?`)}
          ${form(hid('action', 'order_reject') + hid('id', o.id) + '<button class="btn btn-danger btn-xs">Tolak</button>', 'Tolak pesanan ini?')}</div>` : '<span class="muted small">—</span>'}</td></tr>`).join('')}
      </tbody></table></div>`;
  } else if (tab === 'members') {
    const q = (ctx.url.searchParams.get('q') || '').trim();
    let sql = 'SELECT u.*, p.full_name, p.photo FROM users u LEFT JOIN profiles p ON p.user_id=u.id', args = [];
    if (q) { sql += ' WHERE u.username LIKE ? OR u.email LIKE ? OR p.full_name LIKE ?'; args = [`%${q}%`, `%${q}%`, `%${q}%`]; }
    const { results } = await db.prepare(sql + ' ORDER BY u.id DESC LIMIT 300').bind(...args).all();
    body = `<form class="searchbar" method="get" action="/admin">${hid('tab', 'members')}<input type="search" name="q" value="${e(q)}" placeholder="Cari nama, username, email"><button class="btn btn-outline btn-sm">Cari</button></form>
    <div class="table-wrap"><table><thead><tr><th>Member</th><th>Email</th><th>Paket</th><th>Status</th><th>Daftar</th><th>Aksi</th></tr></thead><tbody>
    ${results.length ? '' : '<tr><td colspan="6" class="empty">Tidak ada member.</td></tr>'}
    ${results.map((m) => { const self = m.id === admin.id; return `<tr>
      <td><div class="user-cell"><span class="avatar" style="${m.photo ? `background-image:url(/photo/${e(m.photo)})` : ''}">${m.photo ? '' : e(initials(m.full_name || m.username))}</span>
        <div><b>${e(m.full_name || '—')}</b>${m.role === 'admin' ? ' <span class="badge" style="padding:2px 7px">Admin</span>' : ''}<br><span class="muted small">@${e(m.username)}</span></div></div></td>
      <td class="small">${e(m.email)}</td><td>${m.plan === 'premium' ? '<span class="badge badge-premium">Premium</span>' : '<span class="badge">Gratis</span>'}</td>
      <td>${m.status === 'active' ? '<span class="badge badge-ok">Aktif</span>' : '<span class="badge badge-err">Nonaktif</span>'}</td><td class="small">${e(tanggalId(m.created_at))}</td>
      <td><div class="actions"><a class="btn btn-ghost btn-xs" href="${e(ctx.cardUrl(m.username))}" target="_blank" title="Lihat">${icon('eye')}</a><a class="btn btn-ghost btn-xs" href="/edit?user=${m.id}" title="Edit profil">${icon('pen')}</a>
        ${form(hid('action', 'set_plan') + hid('id', m.id) + (m.plan === 'premium' ? hid('plan', 'free') + '<button class="btn btn-ghost btn-xs">Cabut Premium</button>' : hid('plan', 'premium') + `<button class="btn btn-outline btn-xs">${icon('crown')} Premium</button>`))}
        ${form(hid('action', 'reset_pw') + hid('id', m.id) + `<button class="btn btn-ghost btn-xs" title="Reset password">${icon('lock')}</button>`, `Buat password baru untuk @${m.username}?`)}
        ${self ? '' : form(hid('action', 'set_status') + hid('id', m.id) + hid('status', m.status === 'active' ? 'suspended' : 'active') + `<button class="btn btn-ghost btn-xs">${m.status === 'active' ? 'Nonaktifkan' : 'Aktifkan'}</button>`)}
        ${m.role === 'admin' ? '' : form(hid('action', 'delete_user') + hid('id', m.id) + `<button class="btn btn-danger btn-xs" title="Hapus">${icon('trash')}</button>`, `Hapus akun @${m.username} beserta seluruh datanya? Tindakan ini tidak bisa dibatalkan.`)}
      </div></td></tr>`; }).join('')}</tbody></table></div>`;
  } else if (tab === 'create') {
    body = `<div class="panel" style="max-width:720px"><div class="panel-head"><div><h3>Buat akun klien</h3><p class="muted small" style="margin:0">Untuk klien yang membayar langsung ke Anda. Username & password akan ditampilkan setelah dibuat.</p></div></div>
      ${form(`${hid('action', 'create_user')}<label class="field"><span>Nama lengkap klien</span><input type="text" name="full_name" required maxlength="80"></label>
      <div class="grid-2"><label class="field"><span>Username</span><input type="text" name="username" required pattern="[a-z0-9._]{3,24}" maxlength="24"></label><label class="field"><span>Email</span><input type="email" name="email" required></label></div>
      <div class="grid-2"><label class="field"><span>Password</span><input type="text" name="password" minlength="8" placeholder="Kosongkan = dibuat otomatis"></label><label class="field"><span>Peran</span><select name="role"><option value="member">Member</option><option value="admin">Admin</option></select></label></div>
      <div class="grid-2"><label class="field"><span>Paket</span><select name="plan"><option value="premium">PREMIUM — ${e(rupiah(ctx.setting('premium_price')))}</option><option value="free">Gratis</option></select></label>
      <label class="field"><span>&nbsp;</span><label class="check"><input type="checkbox" name="record_order" value="1" checked> Catat sebagai pesanan lunas</label></label></div>
      <button class="btn btn-gold">Buat akun</button>`)}</div>`;
  } else {
    body = `<div class="panel" style="max-width:720px"><div class="panel-head"><h3>Pengaturan</h3></div>${form(`${hid('action', 'save_settings')}
      <div class="grid-2"><label class="field"><span>Harga Paket Premium (Rp)</span><input type="text" inputmode="numeric" name="premium_price" value="${e(ctx.setting('premium_price'))}"></label>
      <label class="field"><span>Keterangan harga</span><input type="text" name="price_label" value="${e(ctx.setting('price_label'))}" placeholder="sekali bayar"></label></div>
      <label class="field"><span>Nomor WhatsApp admin</span><input type="tel" name="admin_wa" value="${e(ctx.setting('admin_wa'))}" placeholder="62812xxxx"><small class="hint">Dipakai untuk tombol konfirmasi pembayaran member.</small></label>
      <label class="field"><span>Informasi pembayaran</span><textarea name="payment_info" rows="4">${e(ctx.setting('payment_info'))}</textarea></label>
      <label class="field"><span>Tagline situs</span><input type="text" name="site_tagline" value="${e(ctx.setting('site_tagline'))}"></label>
      <button class="btn btn-gold">Simpan pengaturan</button>`)}</div>`;
  }

  const credBox = cred ? (() => { const msg = `Akun CLAYWEBCARD Anda:\nLogin: ${ctx.link('/login')}\nUsername: ${cred.username}\nPassword: ${cred.password}\n\nSilakan ganti password setelah masuk.`;
    return `<div class="panel" style="border-color:var(--gold);margin-bottom:24px"><h3>${e(cred.title)}</h3><p class="muted small">Catat & kirimkan ke klien. Password ini hanya ditampilkan sekali.</p>
      <dl class="kv"><dt>Login</dt><dd>${e(ctx.link('/login'))}</dd><dt>Username</dt><dd><span class="secret">${e(cred.username)}</span></dd><dt>Password</dt><dd><span class="secret">${e(cred.password)}</span></dd></dl>
      <div class="btn-row" style="margin-top:16px"><button class="btn btn-outline btn-sm" type="button" data-copy="${e(msg)}">${icon('copy')} Salin pesan</button>${cred.id ? `<a class="btn btn-ghost btn-sm" href="/edit?user=${+cred.id}">${icon('pen')} Isi profil klien</a>` : ''}</div></div>`; })() : '';
  const T = (k, ic, l, extra = '') => `<a href="/admin?tab=${k}" class="${tab === k ? 'on' : ''}">${icon(ic)} ${l}${extra}</a>`;
  return html(page(ctx, 'Panel Admin', `<section class="page"><div class="wrap">
    <div class="page-title"><div><span class="eyebrow">Admin</span><h1>Panel Admin</h1></div><a class="btn btn-gold btn-sm" href="/admin?tab=create">${icon('plus')} Buat akun klien</a></div>
    ${defaultPw ? '<div class="flash flash-error">Keamanan: Anda masih memakai password admin bawaan. <a href="/account">Ganti sekarang</a>.</div>' : ''}${credBox}
    <div class="stats"><div class="stat"><small>Member</small><b>${stats.members}</b></div><div class="stat"><small>Premium</small><b>${stats.premium}</b></div><div class="stat"><small>Menunggu verifikasi</small><b>${stats.pending}</b></div><div class="stat"><small>Pendapatan</small><b>${e(rupiah(stats.revenue))}</b></div></div>
    <nav class="tabs">${T('orders', 'receipt', 'Pesanan', stats.pending ? ` <span class="count">${stats.pending}</span>` : '')}${T('members', 'users', 'Member')}${T('create', 'plus', 'Buat Akun')}${T('settings', 'gear', 'Pengaturan')}</nav>
    ${body}</div></section>`));
}

/* ---------------- router ---------------- */
async function route(ctx) {
  const path = ctx.url.pathname.replace(/\/+$/, '') || '/';
  const m = path.match(/^\/u\/([^/]+)(?:\/(webcard|kartu|vcf))?$/);
  if (m) { const u = decodeURIComponent(m[1]); return m[2] === 'webcard' ? webcardPage(ctx, u) : m[2] === 'kartu' ? namecardPage(ctx, u) : m[2] === 'vcf' ? vcardFile(ctx, u) : cardPage(ctx, u); }
  const ph = path.match(/^\/photo\/([a-f0-9]{24})$/); if (ph) return photoFile(ctx, ph[1]);
  switch (path) {
    case '/': case '/index.php': return homePage(ctx);
    case '/login': return loginPage(ctx);
    case '/register': return registerPage(ctx);
    case '/logout': return logout(ctx);
    case '/dashboard': return dashboardPage(ctx);
    case '/edit': return editPage(ctx);
    case '/account': return accountPage(ctx);
    case '/admin': return adminPage(ctx);
  }
  return null;
}

function setupError(msg) {
  return new Response(`<!doctype html><meta charset="utf-8"><body style="background:#0B0B0C;color:#EEE8DA;font:16px/1.6 sans-serif;padding:40px;max-width:720px;margin:auto">
<h2 style="color:#C9A24D">CLAYWEBCARD — perlu pengaturan</h2><p>${msg}</p>
<ol><li>Cloudflare Dashboard → <b>Storage &amp; Databases → D1</b> → <b>Create database</b> (nama bebas, mis. <code>claywebcard</code>).</li>
<li>Buka project Pages Anda → <b>Settings → Bindings → Add → D1 database</b>. Variable name: <code>DB</code>, pilih database tadi.</li>
<li>Buka tab <b>Deployments</b> → pada deployment terakhir klik <b>⋯ → Retry deployment</b>.</li></ol></body>`, { status: 500, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/assets/') || ['/favicon.ico', '/site.webmanifest', '/robots.txt'].includes(url.pathname)) return env.ASSETS.fetch(request);
    if (!env.DB) return setupError('Database D1 belum terhubung (binding <code>DB</code> tidak ditemukan).');
    try {
      await migrate(env.DB, env);
      const ctx = new Ctx(request, env);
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
