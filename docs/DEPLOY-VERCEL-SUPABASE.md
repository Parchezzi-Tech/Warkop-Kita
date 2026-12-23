# Panduan Deploy Warkop Kita ke Vercel + Prisma Postgres

Proyek **Warkop Kita** sudah dikonfigurasi *zero-config* untuk **Vercel Storage — Prisma Postgres**.

---

## 1. Environment Variables di Vercel

Saat Anda menghubungkan database **Prisma Postgres** (`prisma-postgres-teal-cable`) ke project **`warkop-kita`** di Vercel, Vercel otomatis menyuntikkan variabel berikut:

- `DATABASE_URL_POOLED` *(digunakan sebagai `url` di `prisma/schema.prisma`)*
- `POSTGRES_URL` *(digunakan sebagai `directUrl` di `prisma/schema.prisma`)*
- `PRISMA_DATABASE_URL`

Anda hanya perlu menambahkan **1 variabel wajib** secara manual di **Vercel → Project Settings → Environment Variables**:

| Key | Nilai | Wajib |
|---|---|---|
| `JWT_SECRET` | String acak minimal 32 karakter (untuk keamanan sesi login) | **Ya** |
| `NEXT_PUBLIC_SPLINE_SCENE_URL` | Link `.splinecode` Spline Anda | Opsional |

---

## 2. Database & Seed

Tabel seluruh modul Warkop Kita dan data awal sudah disinkronkan ke `db.prisma.io:5432` menggunakan:

```bash
npx prisma db push
npx prisma db seed
```

Akun awal yang aktif:
- **Admin Sistem:** `admin@coffeeshop.com` / `Admin123!`
- **Pemilik:** `pemilik@warkopkita.com` / `Pemilik123!`
- **Kasir:** `kasir@warkopkita.com` / `Kasir123!`
- **Barista (`/dapur`):** `barista@warkopkita.com` / `Barista123!`

> **Keamanan:** Segera ganti password default di menu **Pengaturan Sistem → Akun & Hak Akses** setelah live.

---

## 3. Upload Gambar di Vercel

- Tanpa konfigurasi bucket eksternal, fitur upload foto menu & CMS di Vercel otomatis berjalan dalam mode inline aman (maks 1,5 MB) agar tidak terkena batasan *read-only filesystem* Vercel.
- Jika suatu saat ingin menyimpan file gambar hingga 5 MB di object storage, cukup isi `NEXT_PUBLIC_SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY`.

---

## 4. Arsip MySQL Lokal

Seluruh berkas MySQL lama tetap aman di:
- `archive/mysql-legacy/schema.mysql.prisma`
- `archive/mysql-legacy/migrations/`
- `archive/mysql-legacy/.env.mysql.example`
- `.env.mysql.local` *(lokal, gitignored)*
- `archive/mysql-legacy/local-mysql-backup.json` & `.sql` *(lokal, gitignored)*
