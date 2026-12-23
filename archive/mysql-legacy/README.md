# Arsip Konfigurasi MySQL (Legacy) — Warkop Kita

Folder ini menyimpan seluruh arsip konfigurasi dan migrasi **MySQL / MariaDB** sebelum proyek dimigrasikan ke **Supabase (PostgreSQL) + Vercel**.

## Isi Arsip
- `schema.mysql.prisma` — Skema Prisma terakhir versi MySQL.
- `migrations/` — Seluruh riwayat migrasi SQL untuk MySQL (`init` hingga `add_pos_v2_features`).
- `.env.mysql.example` — Template environment variable MySQL (lokal & cPanel).
- `.env.mysql.local` *(di root proyek, tidak di-commit ke Git)* — Salinan `.env` lokal MySQL Anda.
- `local-mysql-backup.json` & `local-mysql-backup.sql` *(tidak di-commit ke Git)* — Salinan data lokal terakhir dari MariaDB lokal (`localhost:3306/coffeeshop_db`).

## Cara Mengembalikan ke MySQL (Jika Suatu Saat Dibutuhkan)
1. Salin `archive/mysql-legacy/schema.mysql.prisma` menimpa `prisma/schema.prisma`.
2. Salin folder `archive/mysql-legacy/migrations` ke `prisma/migrations`.
3. Salin `.env.mysql.local` (atau `.env.mysql.example`) ke `.env`.
4. Jalankan `npx prisma generate` lalu `npx prisma migrate deploy`.
