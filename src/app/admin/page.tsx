"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Loader2, RefreshCw } from "lucide-react";
import RevenueChart, {
  RevenueDayPoint,
} from "@/components/admin/RevenueChart";
import {
  formatDateTime,
  formatIDR,
  ORDER_STATUS_META,
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
} from "@/lib/format";

interface OverviewResponse {
  stats: {
    todaySales: number;
    todayExpenses: number;
    todayNetProfit: number;
    todayOrdersCount: number;
    activeOrdersCount: number;
    unpaidOrdersCount: number;
    lowStockCount: number;
    availableProductsCount: number;
    totalProductsCount: number;
  };
  lowStockProducts: Array<{
    id: string;
    name: string;
    stock: number;
    isAvailable: boolean;
    category: { name: string };
  }>;
  topProducts: Array<{
    name: string;
    quantity: number;
    revenue: number;
  }>;
  revenueChart: RevenueDayPoint[];
  recentOrders: Array<{
    id: string;
    orderCode: string;
    customerName: string;
    tableOrAddress: string | null;
    orderType: string;
    source: string;
    totalAmount: number;
    paymentMethod: string;
    paymentStatus: string;
    orderStatus: string;
    createdAt: string;
    items: Array<{
      id: string;
      productName: string;
      quantity: number;
    }>;
  }>;
}

export default function AdminOverviewPage() {
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Gagal memuat ringkasan hari ini.");
      }
      setData(json);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat data ringkasan."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-fg">
            Ringkasan Warkop Kita
          </h1>
          <p className="mt-0.5 text-sm text-fg-secondary">
            Pantau pemasukan, pengeluaran, menu terlaris, dan pesanan yang
            sedang berjalan.
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadOverview(true)}
          disabled={refreshing}
          className="admin-btn-secondary self-start sm:self-auto"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
          />
          <span>Perbarui Data</span>
        </button>
      </div>

      {error && (
        <div className="rounded-md border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="admin-panel flex min-h-[340px] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-fg-secondary" />
        </div>
      ) : data ? (
        <>
          {/* 4-Column Summary Strip */}
          <div className="admin-panel grid grid-cols-1 divide-y divide-line sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x">
            <div className="p-5">
              <p className="text-xs font-medium text-fg-secondary">
                Pemasukan Hari Ini
              </p>
              <p className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums text-fg">
                {formatIDR(data.stats.todaySales)}
              </p>
              <p className="mt-1.5 text-xs text-fg-muted">
                Dari {data.stats.todayOrdersCount} pesanan hari ini
              </p>
            </div>

            <Link
              href="/admin/finance"
              className="group p-5 transition-colors hover:bg-surface-elevated/60"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-fg-secondary">
                  Keuntungan Bersih Hari Ini
                </p>
                <ArrowUpRight className="h-3.5 w-3.5 text-fg-muted group-hover:text-fg" />
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums text-fg">
                {formatIDR(data.stats.todayNetProfit)}
              </p>
              <p className="mt-1.5 text-xs text-fg-muted">
                Pengeluaran hari ini: {formatIDR(data.stats.todayExpenses)}
              </p>
            </Link>

            <Link
              href="/admin/orders"
              className="group p-5 transition-colors hover:bg-surface-elevated/60"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-fg-secondary">
                  Pesanan Aktif
                </p>
                <ArrowUpRight className="h-3.5 w-3.5 text-fg-muted group-hover:text-fg" />
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums text-fg">
                {data.stats.activeOrdersCount}
              </p>
              <p className="mt-1.5 text-xs text-fg-muted">
                {data.stats.unpaidOrdersCount > 0
                  ? `${data.stats.unpaidOrdersCount} meja belum bayar`
                  : "Semua meja sudah lunas"}
              </p>
            </Link>

            <Link
              href="/admin/products"
              className="group p-5 transition-colors hover:bg-surface-elevated/60"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-fg-secondary">
                  Stok Hampir Habis
                </p>
                {data.stats.lowStockCount > 0 && (
                  <span className="h-2 w-2 rounded-full bg-amber-400" />
                )}
              </div>
              <p className="mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums text-fg">
                {data.stats.lowStockCount}
              </p>
              <p className="mt-1.5 text-xs text-fg-muted">
                {data.stats.availableProductsCount} dari{" "}
                {data.stats.totalProductsCount} menu siap dijual
              </p>
            </Link>
          </div>

          {/* Chart + Side Panels */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <div className="admin-panel p-5 xl:col-span-8">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-fg">
                    Pemasukan 7 Hari Terakhir
                  </h2>
                  <p className="mt-0.5 text-xs text-fg-muted">
                    Total penjualan harian dari kasir dan pesanan online
                  </p>
                </div>
                <Link
                  href="/admin/reports"
                  className="text-xs font-medium text-fg-secondary hover:text-fg"
                >
                  Laporan Lengkap →
                </Link>
              </div>
              <RevenueChart data={data.revenueChart} />
            </div>

            <div className="space-y-6 xl:col-span-4">
              {/* Top 5 Menu Terlaris */}
              <div className="admin-panel flex flex-col">
                <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
                  <div>
                    <h2 className="text-sm font-semibold text-fg">
                      Menu Terlaris (7 Hari)
                    </h2>
                  </div>
                  <Link
                    href="/admin/reports"
                    className="text-xs font-medium text-fg-secondary hover:text-fg"
                  >
                    Semua →
                  </Link>
                </div>
                <div className="divide-y divide-line">
                  {data.topProducts.length === 0 ? (
                    <div className="px-5 py-8 text-center text-xs text-fg-muted">
                      Belum ada penjualan dalam 7 hari terakhir.
                    </div>
                  ) : (
                    data.topProducts.map((p, idx) => (
                      <div
                        key={p.name}
                        className="flex items-center justify-between px-5 py-2.5 text-xs"
                      >
                        <div className="min-w-0 pr-3">
                          <p className="truncate font-medium text-fg">
                            {idx + 1}. {p.name}
                          </p>
                          <p className="font-mono text-[11px] text-fg-muted">
                            {formatIDR(p.revenue)}
                          </p>
                        </div>
                        <span className="shrink-0 rounded bg-canvas px-2 py-0.5 font-mono text-[11px] text-fg-secondary">
                          {p.quantity} terjual
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Perlu Tambah Stok */}
              <div className="admin-panel flex flex-col">
                <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
                  <h2 className="text-sm font-semibold text-fg">
                    Perlu Tambah Stok (&lt; 5)
                  </h2>
                  <Link
                    href="/admin/products"
                    className="text-xs font-medium text-fg-secondary hover:text-fg"
                  >
                    Atur →
                  </Link>
                </div>
                <div className="divide-y divide-line">
                  {data.lowStockProducts.length === 0 ? (
                    <div className="px-5 py-6 text-center text-xs text-fg-muted">
                      Semua stok menu masih aman.
                    </div>
                  ) : (
                    data.lowStockProducts.slice(0, 5).map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between px-5 py-2.5 text-xs"
                      >
                        <span className="truncate pr-2 font-medium text-fg">
                          {item.name}
                        </span>
                        <span
                          className={`shrink-0 font-mono font-medium ${
                            item.stock === 0 ? "text-rose-400" : "text-amber-400"
                          }`}
                        >
                          Sisa {item.stock}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Recent Orders */}
          <div className="admin-panel overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-fg">
                  Pesanan Terbaru
                </h2>
                <p className="mt-0.5 text-xs text-fg-muted">
                  Daftar transaksi terbaru di Warkop Kita
                </p>
              </div>
              <Link
                href="/admin/orders"
                className="text-xs font-medium text-fg-secondary hover:text-fg"
              >
                Lihat Semua →
              </Link>
            </div>

            {/* Mobile Card View */}
            <div className="divide-y divide-line md:hidden">
              {data.recentOrders.length === 0 ? (
                <div className="px-4 py-10 text-center text-sm text-fg-muted">
                  Belum ada pesanan.{" "}
                  <Link
                    href="/kasir"
                    className="font-medium text-fg underline underline-offset-4"
                  >
                    Buka halaman Kasir
                  </Link>
                  .
                </div>
              ) : (
                data.recentOrders.map((order) => {
                  const meta = ORDER_STATUS_META[order.orderStatus] || {
                    label: order.orderStatus,
                    dotClass: "bg-zinc-400",
                    badgeClass: "",
                  };
                  const totalQty = order.items.reduce(
                    (sum, item) => sum + item.quantity,
                    0
                  );
                  return (
                    <div key={order.id} className="space-y-2 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-mono text-xs font-medium text-fg">
                            {order.orderCode}
                          </p>
                          <p className="truncate text-sm font-semibold text-fg">
                            {order.customerName}
                          </p>
                          <p className="text-[11px] text-fg-muted">
                            {ORDER_TYPE_LABELS[order.orderType] || order.orderType}
                            {order.tableOrAddress ? ` · ${order.tableOrAddress}` : ""} ·{" "}
                            {formatDateTime(order.createdAt)}
                          </p>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-fg-secondary">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`}
                          />
                          {meta.label}
                        </span>
                      </div>
                      <p className="truncate text-xs text-fg-muted">
                        {totalQty} item:{" "}
                        {order.items
                          .map((i) => `${i.quantity}× ${i.productName}`)
                          .join(", ")}
                      </p>
                      <div className="flex items-center justify-between border-t border-line/60 pt-2 text-xs">
                        <span className="text-fg-secondary">
                          {order.paymentStatus === "UNPAID" ? (
                            <span className="text-amber-300">Belum Bayar</span>
                          ) : (
                            PAYMENT_METHOD_LABELS[order.paymentMethod] ||
                            order.paymentMethod
                          )}
                        </span>
                        <span className="font-mono text-sm font-semibold text-fg">
                          {formatIDR(order.totalAmount)}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop Table View */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-canvas/50 text-xs font-medium text-fg-muted">
                    <th className="px-5 py-3">No. Pesanan</th>
                    <th className="px-4 py-3">Pembeli</th>
                    <th className="px-4 py-3">Pesanan</th>
                    <th className="px-4 py-3">Pembayaran</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-5 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.recentOrders.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-5 py-12 text-center text-sm text-fg-muted"
                      >
                        Belum ada pesanan.{" "}
                        <Link
                          href="/kasir"
                          className="font-medium text-fg underline underline-offset-4"
                        >
                          Buka halaman Kasir
                        </Link>
                        .
                      </td>
                    </tr>
                  ) : (
                    data.recentOrders.map((order) => {
                      const meta = ORDER_STATUS_META[order.orderStatus] || {
                        label: order.orderStatus,
                        dotClass: "bg-zinc-400",
                        badgeClass: "",
                      };
                      const totalQty = order.items.reduce(
                        (sum, item) => sum + item.quantity,
                        0
                      );
                      return (
                        <tr
                          key={order.id}
                          className="transition-colors hover:bg-surface-elevated/40"
                        >
                          <td className="px-5 py-3.5">
                            <p className="font-mono text-xs font-medium text-fg">
                              {order.orderCode}
                            </p>
                            <p className="mt-0.5 text-[11px] text-fg-muted">
                              {formatDateTime(order.createdAt)}
                            </p>
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="font-medium text-fg">
                              {order.customerName}
                            </p>
                            <p className="text-xs text-fg-muted">
                              {ORDER_TYPE_LABELS[order.orderType] ||
                                order.orderType}
                              {order.tableOrAddress
                                ? ` · ${order.tableOrAddress}`
                                : ""}
                            </p>
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="text-xs text-fg">{totalQty} item</p>
                            <p className="max-w-[220px] truncate text-xs text-fg-muted">
                              {order.items
                                .map((i) => `${i.quantity}x ${i.productName}`)
                                .join(", ")}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 text-xs text-fg-secondary">
                            {order.paymentStatus === "UNPAID" ? (
                              <span className="text-amber-300">Belum Bayar</span>
                            ) : (
                              PAYMENT_METHOD_LABELS[order.paymentMethod] ||
                              order.paymentMethod
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-xs font-medium tabular-nums text-fg">
                            {formatIDR(order.totalAmount)}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <span className="inline-flex items-center gap-1.5 text-xs text-fg-secondary">
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`}
                              />
                              {meta.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
