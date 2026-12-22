"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { formatIDR } from "@/lib/format";

type ReportRange = "today" | "7d" | "30d" | "month";

interface ReportData {
  range: string;
  summary: {
    ordersCount: number;
    grossSales: number;
    totalDiscount: number;
    netSales: number;
    totalExpenses: number;
    netProfit: number;
    cashSales: number;
    qrisSales: number;
    transferSales: number;
    unpaidAmount: number;
  };
  topProducts: Array<{
    name: string;
    quantity: number;
    revenue: number;
  }>;
}

const RANGE_OPTIONS: Array<{ key: ReportRange; label: string }> = [
  { key: "today", label: "Hari Ini" },
  { key: "7d", label: "7 Hari Terakhir" },
  { key: "30d", label: "30 Hari Terakhir" },
  { key: "month", label: "Bulan Ini" },
];

export default function AdminReportsPage() {
  const [range, setRange] = useState<ReportRange>("7d");
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/reports?range=${range}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Gagal memuat laporan.");
      setData(json);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat laporan.");
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const maxQty =
    data && data.topProducts.length > 0
      ? Math.max(...data.topProducts.map((p) => p.quantity))
      : 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-fg">
            Laporan Penjualan &amp; Menu Terlaris
          </h1>
          <p className="mt-0.5 text-sm text-fg-secondary">
            Lihat performa menu paling laku dan unduh pembukuan ke format Excel.
          </p>
        </div>

        <a
          href={`/api/admin/reports/export?range=${range}`}
          className="admin-btn-primary self-start sm:self-auto"
        >
          <Download className="h-4 w-4" />
          <span>Unduh Laporan Excel (.csv)</span>
        </a>
      </div>

      {/* Period Filter */}
      <div className="flex flex-wrap gap-1.5 border-b border-line pb-3">
        {RANGE_OPTIONS.map((opt) => (
          <button
            key={opt.key}
            type="button"
            onClick={() => setRange(opt.key)}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
              range === opt.key
                ? "bg-fg text-canvas"
                : "text-fg-secondary hover:bg-surface-elevated hover:text-fg"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-md border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="admin-panel flex min-h-[300px] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-fg-secondary" />
        </div>
      ) : data ? (
        <>
          {/* Summary Strip */}
          <div className="admin-panel grid grid-cols-1 divide-y divide-line sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x">
            <div className="p-5">
              <p className="text-xs text-fg-secondary">Total Penjualan Bersih</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-fg">
                {formatIDR(data.summary.netSales)}
              </p>
              <p className="mt-1 text-xs text-fg-muted">
                {data.summary.ordersCount} transaksi · Diskon{" "}
                {formatIDR(data.summary.totalDiscount)}
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs text-fg-secondary">Total Pengeluaran</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-rose-400">
                {formatIDR(data.summary.totalExpenses)}
              </p>
              <p className="mt-1 text-xs text-fg-muted">
                Belanja operasional &amp; bahan baku
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs text-fg-secondary">Keuntungan Bersih</p>
              <p className="mt-2 font-mono text-2xl font-semibold text-emerald-400">
                {formatIDR(data.summary.netProfit)}
              </p>
              <p className="mt-1 text-xs text-fg-muted">
                Penjualan bersih dikurangi pengeluaran
              </p>
            </div>
            <div className="p-5">
              <p className="text-xs text-fg-secondary">Rincian Pembayaran</p>
              <div className="mt-2 space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-fg-muted">Tunai</span>
                  <span className="font-mono text-fg">
                    {formatIDR(data.summary.cashSales)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-fg-muted">QRIS</span>
                  <span className="font-mono text-fg">
                    {formatIDR(data.summary.qrisSales)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-fg-muted">Transfer</span>
                  <span className="font-mono text-fg">
                    {formatIDR(data.summary.transferSales)}
                  </span>
                </div>
                {data.summary.unpaidAmount > 0 && (
                  <div className="flex justify-between text-amber-300">
                    <span>Belum Bayar</span>
                    <span className="font-mono">
                      {formatIDR(data.summary.unpaidAmount)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Menu Terlaris Table */}
          <div className="admin-panel overflow-hidden">
            <div className="border-b border-line px-5 py-4">
              <h2 className="text-sm font-semibold text-fg">
                Peringkat Menu Terlaris
              </h2>
              <p className="mt-0.5 text-xs text-fg-muted">
                Diurutkan berdasarkan jumlah porsi yang paling banyak dipesan
              </p>
            </div>

            {data.topProducts.length === 0 ? (
              <div className="px-5 py-12 text-center text-sm text-fg-muted">
                Belum ada transaksi penjualan pada rentang waktu ini.
              </div>
            ) : (
              <div className="divide-y divide-line">
                {data.topProducts.map((item, idx) => {
                  const widthPct = Math.max(
                    6,
                    Math.round((item.quantity / maxQty) * 100)
                  );
                  return (
                    <div
                      key={item.name}
                      className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex-1 min-w-0 pr-4">
                        <div className="flex items-center gap-2.5">
                          <span className="w-6 font-mono text-xs text-fg-muted">
                            #{idx + 1}
                          </span>
                          <span className="truncate text-sm font-medium text-fg">
                            {item.name}
                          </span>
                        </div>
                        <div className="mt-1.5 ml-8 h-1.5 w-full max-w-md overflow-hidden rounded-full bg-canvas">
                          <div
                            className="h-full rounded-full bg-fg"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                      <div className="ml-8 flex items-center gap-6 sm:ml-0">
                        <span className="font-mono text-xs text-fg-secondary">
                          {item.quantity} terjual
                        </span>
                        <span className="w-28 text-right font-mono text-sm font-semibold text-fg">
                          {formatIDR(item.revenue)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
