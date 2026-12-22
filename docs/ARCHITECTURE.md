# Arsitektur Sistem & Skema Database — Warkop Kita

Dokumen ini menjelaskan arsitektur keseluruhan aplikasi **Warkop Kita**, pembagian 3 peran pengguna (RBAC), serta relasi seluruh tabel database MySQL (Prisma ORM).

---

## 1. Arsitektur Aplikasi & Pemisahan Hak Akses (3 Peran)

```mermaid
flowchart TD
    Visitor["Pengunjung Publik"] --> Home["Halaman Utama (/)<br/>Company Profile, Menu Live, Contact Us & Maps"]
    Home --> ContactAPI["POST /api/contact"]

    Staff["Pengelola / Staff"] --> Login["Halaman Login (/login)<br/>JWT HttpOnly Cookie + bcryptjs"]
    Login --> MW{"src/middleware.ts<br/>Cek Token & Role"}

    MW -->|"role = CASHIER"| Kasir["Halaman Khusus Kasir (/kasir)<br/>POS, Auto-Print, Split Bill, Pindah Meja, Tutup Shift"]
    MW -->|"role = OWNER"| Owner["Dashboard Pemilik (/admin)<br/>Operasional, Kotak Masuk, Menu/Stok,<br/>Keuangan, Laporan Excel, Log Aktivitas"]
    MW -->|"role = ADMIN"| Admin["Dashboard Admin Sistem (/admin)<br/>Semua Akses Pemilik +<br/>Website CMS, Lokasi Maps & Kelola Akun"]

    Owner --> Kasir
    Admin --> Kasir
```

---

## 2. Entity-Relationship Diagram (MySQL / Prisma)

```mermaid
erDiagram
    users ||--o{ orders : "mencatat (cashierId)"
    users ||--o{ expenses : "mencatat (recordedById)"
    users ||--o{ shift_closings : "menutup (closedById)"
    categories ||--o{ products : "memiliki"
    orders ||--|{ order_items : "berisi"
    products ||--o{ order_items : "referensi opsional"

    users {
        string id PK
        string name
        string email UK
        string passwordHash
        enum role "ADMIN | OWNER | CASHIER | BARISTA"
        boolean isActive
        datetime createdAt
    }

    categories {
        string id PK
        string name
        string slug UK
        int sortOrder
    }

    products {
        string id PK
        string name
        string slug UK
        int price
        int costPrice "HPP / Modal"
        int stock
        string image
        json variants
        boolean isAvailable
        string categoryId FK
    }

    orders {
        string id PK
        string orderCode UK
        string customerName
        string tableOrAddress
        enum orderType "DINE_IN | TAKEAWAY"
        enum source "POS | ONLINE"
        int subtotalAmount
        enum discountType "NONE | FIXED | PERCENT"
        int discountValue
        int discountAmount
        int totalAmount
        enum paymentMethod "CASH | QRIS | TRANSFER"
        enum paymentStatus "UNPAID | PAID | REFUNDED"
        enum orderStatus "PENDING | PREPARING | READY | COMPLETED | CANCELLED"
        string cashierId FK
        datetime createdAt
    }

    order_items {
        string id PK
        string orderId FK
        string productId FK
        string productName
        string variant
        int quantity
        int unitPrice
        int unitCost "Snapshot HPP"
        int subtotal
        string notes
    }

    expenses {
        string id PK
        string title
        int amount
        enum source "CASH_DRAWER | TRANSFER"
        string notes
        string recordedById FK
        datetime createdAt
    }

    shift_closings {
        string id PK
        int openingCash
        int cashSales
        int qrisSales
        int transferSales
        int totalSales
        int cashExpenses
        int expectedCash
        int actualCash
        int difference
        string closedById FK
        datetime closedAt
    }

    store_settings {
        string id PK
        string storeName
        string tagline
        string heroTitle
        string splineSceneUrl
        string heroImageUrl
        json highlightsJson
        string address
        string whatsappNumber
        string mapsUrl
        float latitude
        float longitude
    }

    audit_logs {
        string id PK
        string action
        string entityType
        string entityId
        string summary
        json metadata
        string actorId
        string actorName
        datetime createdAt
    }

    contact_messages {
        string id PK
        string name
        string contact
        string topic
        string message
        enum status "UNREAD | REPLIED | ARCHIVED"
        datetime createdAt
    }
```

---

## 3. Daftar Endpoint API Utama

| Method & Path | Akses | Fungsi |
|---|---|---|
| `POST /api/auth/login`, `/logout`, `GET /me` | Publik / Terautentikasi | Autentikasi JWT cookie & profil aktif |
| `POST /api/contact` | Publik | Menyimpan pesan dari formulir Contact Us ke `contact_messages` |
| `GET/POST /api/admin/orders` | Semua Staff | List pesanan + buat transaksi baru (atomik + HPP + diskon + Open Bill) |
| `GET/PATCH /api/admin/orders/[id]` | Semua Staff | Update status, pelunasan Open Bill, pindah meja, batal (+ restock) |
| `POST /api/admin/orders/[id]/items` | Semua Staff | Tambah menu ke Open Bill yang sudah berjalan |
| `POST /api/admin/orders/[id]/split` | Semua Staff | Pisah tagihan (Split Bill) atomik + catat Audit Log |
| `GET/POST /api/admin/expenses` | Semua Staff | Catat & lihat pengeluaran harian (`DELETE` khusus Pemilik/Admin) |
| `GET/POST /api/admin/closing` | Semua Staff | Rekap & simpan Tutup Kasir harian |
| `GET /api/admin/overview` | Pemilik & Admin | KPI harian, keuntungan bersih, grafik 7 hari, stok menipis |
| `GET /api/admin/reports` & `/export` | Pemilik & Admin | Laporan HPP, laba kotor, grafik, & unduh Excel `.xlsx` 4 sheet |
| `GET /api/admin/audit` | Pemilik & Admin | Riwayat aktivitas & pembatalan anti-curang |
| `GET/PATCH/DELETE /api/admin/messages` | Pemilik & Admin | Kelola kotak masuk pesan Contact Us |
| `POST /api/admin/upload` | Pemilik & Admin | Upload foto menu & hero lokal ke `public/uploads/` |
| `GET/PATCH /api/admin/cms` | Khusus Admin | Kelola konten dinamis halaman utama |
| `GET/PATCH /api/admin/settings` & `/parse-maps` | Khusus Admin | Kelola lokasi Google Maps (deteksi otomatis) & info kontak |
| `GET/POST/PATCH/DELETE /api/admin/users` | Khusus Admin | Kelola akun Admin Sistem, Pemilik, dan Kasir |
