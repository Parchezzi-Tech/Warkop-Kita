"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ClipboardCheck, Loader2, RefreshCw } from "lucide-react";
import { AUDIT_ACTION_META } from "@/lib/audit";
import { formatDateTime } from "@/lib/format";

interface BusinessActivityRow {
  id: string;
  action: string;
  summary: string;
  actorName: string;
  createdAt: string;
}

const BUSINESS_FILTERS = [
  { key: "ALL", label: "Semua Catatan" },
  { key: "ORDERS", label: "Pesanan & Meja" },
  { key: "FINANCE", label: "Pembayaran & Kas" },
  { key: "RISK", label: "Batal, Diskon & Hapus" },
  { key: "INVENTORY", label: "Menu & Stok" },
];

export default function AdminBusinessActivityPage() {
  const [groupFilter, setGroupFilter] = useState("ALL");
  const [logs, setLogs] = useState<BusinessActivityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadLogs = useCallback(
    async (silent = false) => {
      if (!silent) setRefreshing(true);
      try {
        const params = new URLSearchParams({ scope: "business" });
        if (groupFilter !== "ALL") params.set("group", groupFilter);
        const res = await fetch(`/api/admin/audit?${params.toString()}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok)
          throw new Error(data.error || "Gagal memuat catatan aktivitas.");
        setLogs(data.logs || []);
        setError(null);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Gagal memuat catatan aktivitas."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [groupFilter]
  );

  useEffect(() => {
    setLoading(true);
    loadLogs(true);
  }, [loadLogs]);

  // Perbarui otomatis setiap 10 detik agar aktivitas kasir langsung terlihat
  useEffect(() => {
    const timer = setInterval(() => loadLogs(true), 10000);
    return () => clearInterval(timer);
  }, [loadLogs]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-fg">
            Catatan Aktivitas Operasional
          </h1>
          <p className="mt-0.5 text-sm text-fg-secondary">
            Rekaman otomatis aktivitas harian kasir dan warung: pesanan masuk,
            pelunasan, pindah meja, pisah tagihan, potongan harga, pembatalan,
            stok menu, hingga tutup kasir.
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadLogs(false)}
          disabled={refreshing}
          className="admin-btn-secondary self-start sm:self-auto"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
          />
          <span>Perbarui</span>
        </button>
      </div>

      {/* Filter Kategori Usaha */}
      <div className="flex gap-1.5 overflow-x-auto border-b border-line pb-2.5">
        {BUSINESS_FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setGroupFilter(f.key)}
            className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              groupFilter === f.key
                ? "bg-fg text-canvas"
                : "text-fg-secondary hover:bg-surface-elevated hover:text-fg"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-md border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="admin-panel flex min-h-[260px] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-fg-secondary" />
        </div>
      ) : logs.length === 0 ? (
        <div className="admin-panel flex min-h-[240px] flex-col items-center justify-center p-8 text-center">
          <ClipboardCheck className="h-7 w-7 text-fg-muted" />
          <p className="mt-2.5 text-sm font-medium text-fg">
            Belum ada catatan pada kategori ini
          </p>
          <p className="mt-1 text-xs text-fg-muted">
            Setiap pesanan baru, pembayaran, perubahan stok, pengeluaran, atau
            tutup kasir akan otomatis tercatat di halaman ini.
          </p>
        </div>
      ) : (
        <div className="admin-panel overflow-hidden">
          {/* Mobile Timeline Feed */}
          <div className="divide-y divide-line md:hidden">
            {logs.map((log) => {
              const meta = AUDIT_ACTION_META[log.action] || {
                label: "Aktivitas Warung",
                dotClass: "bg-zinc-400",
              };
              return (
                <div key={log.id} className="space-y-1.5 p-4 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-medium text-fg">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`}
                      />
                      {meta.label}
                    </span>
                    <span className="font-mono text-[11px] text-fg-muted">
                      {formatDateTime(log.createdAt)}
                    </span>
                  </div>
                  <p className="text-fg-secondary">{log.summary}</p>
                  <p className="text-[11px] text-fg-muted">
                    Petugas: <span className="text-fg-secondary">{log.actorName}</span>
                  </p>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-canvas/50 text-xs font-medium text-fg-muted">
                  <th className="px-5 py-3">Waktu</th>
                  <th className="px-4 py-3">Aktivitas</th>
                  <th className="px-4 py-3">Kasir / Petugas</th>
                  <th className="px-5 py-3">Rincian</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {logs.map((log) => {
                  const meta = AUDIT_ACTION_META[log.action] || {
                    label: "Aktivitas Warung",
                    dotClass: "bg-zinc-400",
                  };
                  return (
                    <tr
                      key={log.id}
                      className="transition-colors hover:bg-surface-elevated/40"
                    >
                      <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-fg-muted">
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs">
                        <span className="inline-flex items-center gap-1.5 text-fg">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`}
                          />
                          {meta.label}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-fg-secondary">
                        {log.actorName}
                      </td>
                      <td className="px-5 py-3 text-xs text-fg">
                        {log.summary}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
