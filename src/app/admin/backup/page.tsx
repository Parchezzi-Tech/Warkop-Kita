"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Database,
  Download,
  FileJson,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

interface BackupSummary {
  status: string;
  timestamp: string;
  counts: {
    users: number;
    categories: number;
    products: number;
    bundles: number;
    promos: number;
    customers: number;
    orders: number;
    expenses: number;
    shiftClosings: number;
    messages: number;
    auditLogs: number;
  };
}

export default function AdminBackupPage() {
  const [summary, setSummary] = useState<BackupSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSummary = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/backup?format=summary", {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memeriksa database.");
      setSummary(data);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memeriksa database."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-fg">
              Backup Database &amp; Kesiapan Produksi
            </h1>
            <span className="rounded border border-line bg-surface-elevated px-1.5 py-0.5 font-mono text-[10px] uppercase text-fg-muted">
              ADMIN ONLY
            </span>
          </div>
          <p className="mt-0.5 text-sm text-fg-secondary">
            Unduh salinan lengkap data PostgreSQL (Vercel Prisma Postgres) dalam
            1 klik (.JSON atau .SQL) serta pantau keamanan sistem.
          </p>
        </div>
        <button
          type="button"
          onClick={loadSummary}
          className="admin-btn-secondary self-start sm:self-auto"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Cek Status</span>
        </button>
      </div>

      {error && (
        <div className="rounded-md border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="admin-panel flex min-h-[240px] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-fg-secondary" />
        </div>
      ) : (
        <>
          {/* Download Actions */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="admin-panel flex flex-col justify-between p-5 space-y-4">
              <div>
                <div className="flex items-center gap-2 text-fg">
                  <Database className="h-5 w-5 text-sky-400" />
                  <h2 className="text-base font-semibold">
                    Backup SQL (Standar PostgreSQL)
                  </h2>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-fg-secondary">
                  Menghasilkan berkas <code className="font-mono">.sql</code>{" "}
                  berisi pernyataan <code className="font-mono">INSERT</code>{" "}
                  untuk seluruh tabel operasional (menu, paket, promo, member,
                  pesanan, pengeluaran, tutup kasir, CMS &amp; pesan). Password
                  hash tidak disertakan demi keamanan.
                </p>
              </div>
              <a
                href="/api/admin/backup?format=sql"
                className="admin-btn-primary w-full py-2.5"
              >
                <Download className="h-4 w-4" />
                <span>Unduh Backup Database (.sql)</span>
              </a>
            </div>

            <div className="admin-panel flex flex-col justify-between p-5 space-y-4">
              <div>
                <div className="flex items-center gap-2 text-fg">
                  <FileJson className="h-5 w-5 text-emerald-400" />
                  <h2 className="text-base font-semibold">
                    Snapshot Arsip Lengkap (.json)
                  </h2>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-fg-secondary">
                  Salinan terstruktur seluruh data beserta 1.000 catatan log
                  terakhir dalam format JSON. Cocok untuk arsip berkala di
                  Google Drive atau penyimpanan lokal pemilik.
                </p>
              </div>
              <a
                href="/api/admin/backup?format=json"
                className="admin-btn-secondary w-full py-2.5"
              >
                <Download className="h-4 w-4" />
                <span>Unduh Snapshot Arsip (.json)</span>
              </a>
            </div>
          </div>

          {/* Live Row Counts */}
          {summary && (
            <div className="admin-panel p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  <h2 className="text-sm font-semibold text-fg">
                    Status Koneksi Database (PostgreSQL): Sehat
                  </h2>
                </div>
                <span className="font-mono text-[11px] text-fg-muted">
                  Checked: {new Date(summary.timestamp).toLocaleString("id-ID")}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {[
                  { label: "Akun Staf", val: summary.counts.users },
                  { label: "Menu", val: summary.counts.products },
                  { label: "Paket Hemat", val: summary.counts.bundles },
                  { label: "Promo Jam", val: summary.counts.promos },
                  { label: "Pelanggan Tetap", val: summary.counts.customers },
                  { label: "Total Pesanan", val: summary.counts.orders },
                  { label: "Pengeluaran", val: summary.counts.expenses },
                  { label: "Tutup Kasir", val: summary.counts.shiftClosings },
                  { label: "Kotak Masuk", val: summary.counts.messages },
                  { label: "Audit Log", val: summary.counts.auditLogs },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-md border border-line bg-canvas p-3"
                  >
                    <p className="text-[11px] text-fg-muted">{item.label}</p>
                    <p className="mt-1 font-mono text-lg font-semibold text-fg">
                      {item.val}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Security & Go-Live Checklist */}
          <div className="admin-panel p-5 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-400" />
              <h2 className="text-sm font-semibold text-fg">
                Perlindungan Produksi Aktif
              </h2>
            </div>
            <ul className="grid grid-cols-1 gap-2 text-xs text-fg-secondary sm:grid-cols-2">
              {[
                "Rate-limiting aktif pada Login (maks 15×/10 menit) & Contact Us (maks 5×/15 menit)",
                "HTTP Security Headers aktif (X-Frame-Options, nosniff, Referrer-Policy)",
                "Cookie sesi JWT HttpOnly + SameSite=Lax + RBAC 4 peran (ADMIN/OWNER/CASHIER/BARISTA)",
                "Halaman 404 & Error kustom aktif tanpa membocorkan stack trace",
                "Optimasi 3D Spline lazy-load & fallback otomatis pada koneksi lambat",
                "Pastikan mengganti JWT_SECRET & password default sebelum deploy publik",
              ].map((line) => (
                <li
                  key={line}
                  className="flex items-start gap-2 rounded-md border border-line bg-canvas px-3 py-2"
                >
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
