# CLAYWEBCARD — versi Cloudflare Pages + D1

Portofolio online, WebCard premium (depan: nama klien, belakang: QR), dan kartu nama digital dengan tema hitam-emas.
Versi ini berjalan di **Cloudflare Pages** (gratis) dengan database **Cloudflare D1**. Tidak butuh server PHP.

## Akun bawaan
| Peran | Username | Password |
|---|---|---|
| Admin | `admin` | `ClayAdmin#2026` |
| Demo (Premium) | `demo` | `demo12345` |

Tabel database dan akun di atas dibuat otomatis saat situs pertama kali dibuka. **Segera ganti password admin** di menu **Akun**.
(Opsional) Supaya password admin awal tidak memakai yang bawaan: sebelum situs pertama kali dibuka, tambahkan variabel `ADMIN_PASSWORD` di **Settings → Variables and Secrets**.

---

## Cara deploy (tanpa coding, lewat GitHub)

> Upload drag-and-drop langsung di dashboard Cloudflare **tidak menjalankan kode server**, jadi login/admin tidak akan berfungsi. Pakai cara GitHub di bawah ini.

1. **Buat repository GitHub**
   - Masuk ke github.com → **New repository** → nama: `claywebcard` → **Create repository**.
   - Klik **uploading an existing file**, lalu seret **semua isi** folder ini (`public/`, `src/`, `README.md`, dan lainnya) → **Commit changes**.
   - Pastikan di repo terlihat folder `public` yang berisi `_worker.js`.

2. **Buat database D1**
   - dash.cloudflare.com → **Storage & Databases → D1 SQL Database → Create database**.
   - Nama: `claywebcard` → **Create**.

3. **Buat project Pages**
   - **Workers & Pages → Create → Pages → Connect to Git** → pilih repo `claywebcard`.
   - Framework preset: **None**
   - Build command: *(kosongkan)*
   - Build output directory: **`public`**
   - Klik **Save and Deploy**.

4. **Hubungkan database**
   - Buka project Pages → **Settings → Bindings → Add → D1 database**.
   - Variable name: **`DB`** (huruf besar) → pilih database `claywebcard` → **Save**.
   - Buka tab **Deployments** → pada deployment terbaru klik **⋯ → Retry deployment**.

5. Buka `https://claywebcard.pages.dev` (atau nama project Anda), login sebagai `admin`, lalu isi **Admin → Pengaturan** (nomor WA dan info rekening).

Setiap kali file di GitHub diubah, Cloudflare otomatis deploy ulang.

### Alternatif: Wrangler CLI (untuk yang terbiasa terminal)
```bash
npx wrangler login
npx wrangler d1 create claywebcard      # salin database_id ke wrangler.toml
npx wrangler pages deploy public --project-name claywebcard
```

---

## Paket (versi 2)
| | Reguler | Premium | Bisnis |
|---|---|---|---|
| Harga per 3 bulan | Rp99.000 (coret Rp120.000) | Rp119.000 (coret Rp140.000) | Hubungi admin (WA) |
| Template kartu | 5 | 15 | 15 + warna brand & logo |
| Pengalaman / project / sosmed | maks. 3 / 3 / 4 | tanpa batas | tanpa batas |
| Galeri foto & video YouTube | – | ✓ | ✓ |
| Statistik & tukar kontak | – | ✓ | ✓ + ekspor CSV |
| Badge terverifikasi, tanpa iklan | – | ✓ | ✓ |
| Kartu fisik PVC gratis | – | ✓ | ✓ |

- Harga, harga coret, nomor WA admin & WA paket Bisnis diatur di **Admin → Pengaturan**.
- Masa aktif 3 bulan. Saat habis, kartu otomatis tidak tampil publik sampai diperpanjang.
- Upgrade Reguler → Premium cukup bayar selisih; tanggal habis tetap sama.
- Paket Bisnis diaktifkan admin di **Admin → Member** (pilih paket, tanggal aktif, atau tombol +3 bln).
- Permintaan kartu PVC masuk ke **Admin → Kartu PVC** (status, no. resi, tombol cetak desain ukuran asli).
- Kartu fisik berbahan PVC 85,6 × 54 mm dengan QR tercetak — **bukan NFC**. Kartu nama landscape 90 × 55 mm.

### Update dari versi 1
Upload ulang semua file ke GitHub (timpa file lama). Database otomatis ditambah kolom/tabel baru saat situs dibuka — data lama tetap aman.
Member Premium lama tetap aktif **tanpa batas waktu**; atur tanggal habisnya di Admin → Member bila perlu.

## Alamat halaman
| Halaman | URL |
|---|---|
| Portofolio | `/u/username` |
| WebCard (QR) | `/u/username/webcard` |
| Kartu nama | `/u/username/kartu` |
| Simpan kontak (vCard) | `/u/username/vcf` |
| Ekspor kontak (Bisnis) | `/dashboard/leads.csv` |
| Daftar / Masuk | `/register`, `/login` |
| Dashboard / Edit profil | `/dashboard`, `/edit` |
| Panel admin | `/admin` |

## Alur bisnis
1. Klien daftar → isi profil → bayar paket Reguler/Premium → klik **"Saya sudah bayar"**.
2. Admin buka **Admin → Pesanan** → **Lunas & Aktifkan**.
3. Portofolio, WebCard, dan Kartu Nama klien langsung bisa diakses publik.

Kalau klien bayar langsung ke Anda, pakai **Admin → Buat Akun**. Username dan password akan muncul untuk dikirim ke klien.

## Struktur
```
public/            ← folder yang di-deploy (Build output directory)
  _worker.js       kode server (dibuat dari src/ lewat: node build.mjs)
  _routes.json     aset statis dilayani langsung tanpa worker
  assets/          CSS, JS, font, logo & favicon
src/util.mjs, src/app.mjs  kode sumber server (edit di sini, lalu jalankan node build.mjs)
src/icons.mjs      ikon
wrangler.toml      konfigurasi untuk Wrangler CLI (opsional)
```

## Catatan teknis
- Password di-hash dengan PBKDF2-SHA256. Sesi disimpan di D1 dengan cookie HttpOnly. Ada proteksi CSRF dan batas percobaan login.
- Foto dipotong 4:5 dan dikompres di browser (±100–200 KB), lalu disimpan di D1.
- Batas gratis Cloudflare (100.000 request/hari, D1 5 GB) lebih dari cukup untuk tahap awal.

## Lisensi pihak ketiga
Font Cardo & Montserrat (SIL OFL) · Ikon Font Awesome Free (CC BY 4.0) · Generator QR oleh Kazuhiko Arase (MIT); "QR Code" adalah merek dagang DENSO WAVE INCORPORATED.
