# Warkop Kita — Website Company Profile, CMS, & Sistem Operasional Kasir (POS)

Platform web terpadu untuk **Warkop Kita** yang menggabungkan halaman profil publik (*Company Profile* + dukungan visual 3D Spline + Google Maps dinamis), **Halaman Khusus Kasir (POS)** yang cepat dengan cetak struk thermal 58mm/80mm otomatis, serta **Dashboard Pemilik & Admin Sistem (CMS)** berbasis **Next.js App Router, TypeScript, Tailwind CSS, Prisma ORM, dan MySQL**.

---

## ✨ Fitur Utama

### 1. Halaman Utama Publik (`/`) — Terkelola Penuh via CMS
- **Desain Editorial Bersih & Responsif:** animasi scroll halus menggunakan **Lenis** dan **GSAP ScrollTrigger**.
- **Visual 3D Spline / Foto Hero Dinamis:** mendukung embed scene 3D interaktif dari **Spline** (`@splinetool/react-spline`) yang aman terhadap scroll (*scroll-safe*), dengan fallback foto editorial bila URL 3D belum diisi.
- **Daftar Menu Live:** otomatis menampilkan menu yang aktif beserta harga, pilihan varian, dan status ketersediaan langsung dari database MySQL.
- **Section Contact Us & Google Maps Dinamis (`/#kontak`):** formulir pesan/reservasi terhubung langsung ke WhatsApp, informasi alamat & jam buka, serta peta Google Maps interaktif yang titik koordinatnya diatur dari Dashboard Admin.
- **Bersih dari Akses Internal:** tidak ada tombol atau tautan login admin/kasir di halaman publik.

### 2. Halaman Khusus Kasir Mandiri (`/kasir`)
- **Terpisah dari Dashboard Admin** agar kasir bisa bekerja cepat dengan fokus penuh pada layar laptop maupun tablet.
- **Cetak Struk Otomatis (*Auto-Print*) 58mm & 80mm:** sakelar *Cetak Otomatis* untuk langsung mengirim struk hitam-pekat ke printer thermal ukuran kecil (**58mm / area cetak 48mm**) maupun besar (**80mm / area cetak 72mm**) menggunakan *isolated print frame* agar tidak pernah terpotong.
- **Bayar Sekarang & Bayar Nanti (*Open Bill* Meja):**
  - Mendukung pembayaran **Tunai** (+ kalkulator kembalian cepat), **QRIS**, dan **Transfer**.
  - Mendukung mode **Bayar Nanti (Meja)** sehingga pelanggan yang duduk lama bisa menambah pesanan ke meja yang sama lalu melunasinya saat pulang.
- **Diskon Sederhana:** pilihan potongan nominal (**Rp**) maupun persentase (**%**) langsung di kasir atau saat melunasi tagihan meja.
- **Catatan Cepat Bahasa Indonesia:** tombol sekali klik (*Kurangi Gula, Sedikit Es, Tanpa Es, Lebih Panas, Susu Oat*).
- **Popup Slide-Over Kasir:** kasir dapat membuka panel samping tanpa berpindah halaman untuk:
  1. Memantau & menyelesaikan **Pesanan Aktif** (1 klik: *Buat Sekarang → Sudah Siap → Selesai Diantar*).
  2. Mengelola **Tagihan Belum Bayar (Open Bill)** (*+ Tambah Menu* atau *Bayar & Struk*).
  3. Mencatat **Pengeluaran Harian** dan melakukan **Tutup Kasir / Rekap Shift + Cetak Laporan 58mm**.
- **Pengurangan Stok Atomik:** setiap transaksi memakai `prisma.$transaction` agar stok menu berkurang akurat dan otomatis kembali jika pesanan dibatalkan.

### 3. Dashboard Pemilik & Admin Sistem (`/admin`) — Sidebar Terkategori & 3 Peran Akun
Sidebar terbagi rapi menjadi 4 kategori dengan pemisahan hak akses ketat (halaman & API diproteksi melalui `src/middleware.ts`):

| Kategori Sidebar | Halaman | Pemilik (`OWNER`) | Admin Sistem (`ADMIN`) | Kasir (`CASHIER`) |
|---|---|:---:|:---:|:---:|
| **Operasional** | Beranda (`/admin`), Daftar Pesanan (`/admin/orders`), Menu & Stok (`/admin/products`), Halaman Kasir (`/kasir`) | ✅ | ✅ | Hanya `/kasir` |
| **Keuangan & Laporan** | Pengeluaran & Tutup Kasir (`/admin/finance`), Laporan & Menu Terlaris (`/admin/reports`) | ✅ | ✅ | Kas & Tutup Shift via `/kasir` |
| **Website & CMS** | Konten Website CMS (`/admin/cms`), Lokasi Maps & Kontak (`/admin/settings`) | ❌ | ✅ | ❌ |
| **Pengaturan Sistem** | Akun & Hak Akses (`/admin/users`) | ❌ | ✅ | ❌ |

- **Notifikasi Pesanan Baru Realtime:** polling otomatis disertai bunyi lonceng (*Web Audio API*) dan notifikasi popup di seluruh halaman Dashboard maupun Kasir.
- **Laporan Visual & Ekspor Excel Asli (`.xlsx`):**
  - 3 grafik interaktif (**Recharts**): Tren Penjualan vs Pengeluaran (per jam/hari, mode Garis/Batang), Donut Komposisi Pembayaran, dan Batang Horizontal Menu Terlaris.
  - Unduh workbook Excel asli `.xlsx` (**ExcelJS**) berisi 4 sheet rapi (`Ringkasan`, `Penjualan`, `Pengeluaran`, `Menu Terlaris`) lengkap dengan format mata uang `Rp #,##0`, AutoFilter, warna status, dan rumus `=SUM(...)`.
- **Deteksi Otomatis Link Google Maps (`/admin/settings`):** tempel link pendek HP (`maps.app.goo.gl/...`), link browser lengkap, atau koordinat mentah — sistem otomatis mendeteksi *Latitude & Longitude* dan langsung memperbarui preview peta.

---

## 🛠️ Tech Stack

- **Framework:** Next.js 16 (App Router, TypeScript, Turbopack)
- **Styling & UI:** Tailwind CSS v3, Lucide Icons, Custom `DarkSelect`
- **3D & Animasi:** `@splinetool/react-spline`, `@splinetool/runtime`, GSAP (`ScrollTrigger`), Lenis
- **Grafik & Laporan:** Recharts, ExcelJS (`.xlsx`)
- **Database & ORM:** MySQL / MariaDB + Prisma ORM v6
- **Autentikasi & Validasi:** JWT (`jose`) di `HttpOnly` cookie, `bcryptjs`, Zod

---

## 📁 Struktur Proyek

```text
├── prisma/
│   ├── schema.prisma          # Skema tabel MySQL (User, Category, Product, Order, OrderItem, Expense, ShiftClosing, StoreSetting)
│   ├── migrations/            # Riwayat migrasi SQL
│   └── seed.ts                # Seed akun default (Admin, Pemilik, Kasir) & contoh menu
├── src/
│   ├── middleware.ts          # Proteksi route & API berdasarkan 3 peran (ADMIN, OWNER, CASHIER)
│   ├── lib/
│   │   ├── prisma.ts          # Prisma Client singleton
│   │   ├── jwt.ts & auth.ts   # Sign/verify JWT & hashing password bcryptjs
│   │   ├── validators.ts      # Validasi input server-side (Zod) & perhitungan diskon
│   │   ├── print.ts           # Mesin cetak thermal 58mm/80mm (Struk & Tutup Kasir) via isolated iframe
│   │   ├── maps.ts            # Ekstraktor koordinat & embed URL Google Maps
│   │   ├── cms.ts             # Default & normalisasi konten CMS
│   │   ├── sound.ts           # Notifikasi lonceng Web Audio API
│   │   └── format.ts          # Format IDR, tanggal, kode pesanan WK-XXXXXX-XXXX
│   ├── components/
│   │   ├── 3d/CoffeeScene.tsx
│   │   ├── auth/LoginForm.tsx
│   │   ├── compro/CompanyProfileClient.tsx
│   │   ├── admin/             # AdminShell, RevenueChart, ReportCharts, ThermalReceiptModal
│   │   ├── kasir/             # KasirDrawer, SettleBillModal
│   │   └── ui/DarkSelect.tsx
│   └── app/
│       ├── page.tsx           # Halaman utama publik (Company Profile + Contact Us + Maps)
│       ├── login/page.tsx     # Halaman login terpadu (redirect otomatis sesuai role)
│       ├── kasir/page.tsx     # Halaman khusus kasir mandiri (POS + Auto-Print + Drawer)
│       ├── admin/             # Beranda, Orders, Products, Finance, Reports, CMS, Settings, Users
│       └── api/               # REST API tervalidasi (auth, orders, products, categories, expenses, closing, reports, cms, settings, users)
├── .env.example               # Template environment variables (lokal & cPanel)
└── package.json
```

---

## 🚀 Cara Menjalankan di Lokal (Development)

### Prasyarat
- **Node.js** v20+ (disarankan LTS terbaru)
- **MySQL 8.0+** atau **MariaDB 10.6+ / 11.x** (XAMPP, Laragon, atau MariaDB portable)

### Langkah Instalasi

1. **Clone repositori & pindah ke branch `dev` (atau `main`)**
   ```bash
   git clone https://github.com/Parchezzi-Tech/Warkop-Kita.git
   cd Warkop-Kita
   git checkout dev
   ```

2. **Instal dependensi**
   ```bash
   npm install
   ```

3. **Salin file environment & sesuaikan koneksi MySQL**
   ```bash
   cp .env.example .env
   ```
   Edit `.env`:
   ```env
   DATABASE_URL="mysql://root:@localhost:3306/coffeeshop_db"
   JWT_SECRET="ganti-dengan-string-acak-minimal-32-karakter"
   NEXT_PUBLIC_SPLINE_SCENE_URL="https://prod.spline.design/your-coffee-scene-id/scene.splinecode"
   ```

4. **Buat database MySQL kosong (`coffeeshop_db`), jalankan migrasi & seed**
   ```bash
   npx prisma migrate dev
   npm run db:seed
   ```

5. **Jalankan server development**
   ```bash
   npm run dev
   ```

6. **Buka aplikasi di browser**
   - **Halaman Depan Publik:** `http://localhost:3000`
   - **Halaman Login Staff/Pemilik/Admin:** `http://localhost:3000/login`

---

## 🔐 Akun Default Hasil Seed

| Peran | Email | Kata Sandi | Arah Login Otomatis |
|---|---|---|---|
| **Admin Sistem & CMS** | `admin@coffeeshop.com` | `Admin123!` | `/admin` (akses penuh + CMS & Pengaturan) |
| **Pemilik Warkop** | `pemilik@warkopkita.com` | `Pemilik123!` | `/admin` (Operasional, Keuangan & Laporan) |
| **Kasir** | `kasir@warkopkita.com` | `Kasir123!` | `/kasir` (Halaman Khusus Kasir) |

> ⚠️ **Penting untuk Production:** segera ubah kata sandi seluruh akun default melalui menu **Pengaturan Sistem → Akun & Hak Akses** (`/admin/users`) dan ganti `JWT_SECRET` di `.env` dengan string acak yang kuat.

---

## 🌐 Panduan Deploy Production (MySQL cPanel / VPS)

1. **Siapkan Database MySQL di cPanel**
   - Buat database baru & user MySQL melalui menu **MySQL Databases** di cPanel, lalu berikan *All Privileges*.
   - Siapkan `DATABASE_URL` pada environment server production:
     ```env
     DATABASE_URL="mysql://cpaneluser_dbuser:PasswordKuat@localhost:3306/cpaneluser_warkopkita"
     JWT_SECRET="string-acak-rahasia-minimal-32-karakter"
     ```
2. **Build & Terapkan Migrasi Production**
   ```bash
   npm ci
   npx prisma generate
   npx prisma migrate deploy
   npm run build
   ```
3. **Jalankan Aplikasi**
   - Melalui **Setup Node.js App** di cPanel atau **PM2** di VPS:
     ```bash
     npm run start
     ```
   - Jalankan `npm run db:seed` **sekali saja** saat deploy pertama untuk membuat akun awal.

---

## 📜 Daftar Script NPM

| Script | Fungsi |
|---|---|
| `npm run dev` | Menjalankan Next.js development server |
| `npm run build` | Memeriksa TypeScript & membangun bundle production |
| `npm run start` | Menjalankan server production hasil build |
| `npm run db:generate` | Regenerasi Prisma Client dari `prisma/schema.prisma` |
| `npm run db:migrate` | Membuat & menerapkan migrasi MySQL lokal |
| `npm run db:push` | Sinkron cepat skema Prisma ke database tanpa file migrasi |
| `npm run db:seed` | Mengisi akun default (Admin, Pemilik, Kasir) & contoh menu |
| `npm run db:studio` | Membuka antarmuka visual Prisma Studio |
