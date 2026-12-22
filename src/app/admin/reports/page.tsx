"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import {
  PaymentDonutChart,
  PaymentSlice,
  SalesTrendChart,
  TimelinePoint,
  TopProductsBarChart,
} from "@/components/admin/ReportCharts";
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
  timeline: TimelinePoint[];
  paymentBreakdown: PaymentSlice[];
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
  const [chartMode, setChartMode] = useState<"area" | "bar">("area");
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
            Pantau grafik penjualan, komposisi pembayaran, menu terlaris, dan
            unduh pembukuan Excel.
          </p>
        </div>

        <a
          href={`/api/admin/reports/export?range=${range}`}
          className="admin-btn-primary self-start sm:self-auto"
        >
          <Download className="h-4 w-4" />
          <span>Unduh Laporan Excel (.xlsx)</span>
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

          {/* Row 1: Sales vs Expenses Trend Chart + Payment Donut Chart */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <div className="admin-panel p-5 xl:col-span-8">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-fg">
                    Grafik Penjualan &amp; Pengeluaran{" "}
                    {range === "today" ? "(Per Jam)" : "(Per Hari)"}
                  </h2>
                  <div className="mt-1 flex items-center gap-4 text-[11px] text-fg-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[#E5E7EB]" />
                      Penjualan
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-rose-400" />
                      Pengeluaran
                    </span>
                  </div>
                </div>

                <div className="inline-flex rounded-md border border-line bg-canvas p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setChartMode("area")}
                    className={`rounded px-2.5 py-1 font-medium transition-colors ${
                      chartMode === "area"
                        ? "bg-surface-elevated text-fg"
                        : "text-fg-muted hover:text-fg-secondary"
                    }`}
                  >
                    Garis
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartMode("bar")}
                    className={`rounded px-2.5 py-1 font-medium transition-colors ${
                      chartMode === "bar"
                        ? "bg-surface-elevated text-fg"
                        : "text-fg-muted hover:text-fg-secondary"
                    }`}
                  >
                    Batang
                  </button>
                </div>
              </div>

              <SalesTrendChart data={data.timeline} mode={chartMode} />
            </div>

            <div className="admin-panel p-5 xl:col-span-4">
              <div className="mb-3">
                <h2 className="text-sm font-semibold text-fg">
                  Komposisi Pembayaran
                </h2>
                <p className="mt-0.5 text-xs text-fg-muted">
                  Persentase metode bayar pelanggan
                </p>
              </div>
              <PaymentDonutChart data={data.paymentBreakdown} />
            </div>
          </div>

          {/* Row 2: Top Products Horizontal Bar Chart + Full Ranking List */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <div className="admin-panel p-5 xl:col-span-5">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-fg">
                  Grafik Menu Terlaris (Top 6)
                </h2>
                <p className="mt-0.5 text-xs text-fg-muted">
                  Berdasarkan jumlah porsi terjual
                </p>
              </div>
              <TopProductsBarChart data={data.topProducts} />
            </div>

            <div className="admin-panel overflow-hidden xl:col-span-7">
              <div className="border-b border-line px-5 py-4">
                <h2 className="text-sm font-semibold text-fg">
                  Rincian Peringkat Menu Terlaris
                </h2>
                <p className="mt-0.5 text-xs text-fg-muted">
                  Jumlah terjual dan total pemasukan per menu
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
                        <div className="min-w-0 flex-1 pr-4">
                          <div className="flex items-center gap-2.5">
                            <span className="w-6 font-mono text-xs text-fg-muted">
                              #{idx + 1}
                            </span>
                            <span className="truncate text-sm font-medium text-fg">
                              {item.name}
                            </span>
                          </div>
                          <div className="ml-8 mt-1.5 h-1.5 w-full max-w-md overflow-hidden rounded-full bg-canvas">
                            <div
                              className="h-full rounded-full bg-fg"
                              style={{ width: `${widthPct}%` }}
                            />
                          </div>
                        </div>
                        <div className="ml-8 flex items-center gap-5 sm:ml-0">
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
          </div>
        </>
      ) : null}
    </div>
  );
}
