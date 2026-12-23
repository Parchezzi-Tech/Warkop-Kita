"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  ChefHat,
  ClipboardList,
  Clock,
  Flame,
  Loader2,
  Printer,
  RefreshCw,
  XCircle,
} from "lucide-react";
import ThermalReceiptModal, {
  ReceiptOrder,
} from "@/components/admin/ThermalReceiptModal";
import { getSavedPaperSize, printKitchenTicket } from "@/lib/print";
import {
  formatDateTime,
  formatIDR,
  formatTimeOnly,
  ORDER_STATUS_META,
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/format";

type StatusFilter =
  | "ALL"
  | "PENDING"
  | "PREPARING"
  | "READY"
  | "COMPLETED"
  | "CANCELLED";

interface OrderRecord extends ReceiptOrder {
  source: string;
  orderStatus: Exclude<StatusFilter, "ALL">;
}

const FILTER_TABS: Array<{ key: StatusFilter; label: string }> = [
  { key: "ALL", label: "Semua" },
  { key: "PENDING", label: "Baru Masuk" },
  { key: "PREPARING", label: "Sedang Dibuat" },
  { key: "READY", label: "Siap Diantar" },
  { key: "COMPLETED", label: "Selesai" },
  { key: "CANCELLED", label: "Dibatalkan" },
];

const POLL_INTERVAL_MS = 12000;

const LEFT_STRIPE: Record<string, string> = {
  PENDING: "border-l-amber-400",
  PREPARING: "border-l-sky-400",
  READY: "border-l-emerald-400",
  COMPLETED: "border-l-zinc-600",
  CANCELLED: "border-l-rose-500",
};

export default function AdminOrdersPage() {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [autoPoll, setAutoPoll] = useState(true);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [printOrder, setPrintOrder] = useState<ReceiptOrder | null>(null);

  const fetchOrders = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!opts?.silent) setRefreshing(true);
      try {
        const query =
          statusFilter === "ALL"
            ? ""
            : `?status=${encodeURIComponent(statusFilter)}`;
        const res = await fetch(`/api/admin/orders${query}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Gagal memuat pesanan.");
        }
        setOrders(data.orders || []);
        setCounts(data.counts || {});
        setLastSyncedAt(new Date());
        setError(null);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Gagal memuat daftar pesanan."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [statusFilter]
  );

  useEffect(() => {
    setLoading(true);
    fetchOrders({ silent: true });
  }, [fetchOrders]);

  useEffect(() => {
    if (!autoPoll) return;
    const timer = setInterval(() => {
      fetchOrders({ silent: true });
    }, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [autoPoll, fetchOrders]);

  async function updateStatus(
    orderId: string,
    nextStatus: Exclude<StatusFilter, "ALL">
  ) {
    setUpdatingId(orderId);
    setError(null);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderStatus: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal mengubah status pesanan.");
      }
      await fetchOrders({ silent: true });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memperbarui status."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <>
      <div className="no-print space-y-5">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-fg">
              Daftar Pesanan
            </h1>
            <p className="mt-0.5 text-sm text-fg-secondary">
              Lihat antrean pesanan yang masuk dan ubah statusnya dengan satu
              klik.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoPoll((prev) => !prev)}
              className="admin-btn-secondary py-1.5 text-xs"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  autoPoll ? "bg-emerald-400 animate-pulse" : "bg-fg-muted"
                }`}
              />
              <span>
                {autoPoll ? "Perbarui Otomatis Aktif" : "Perbarui Otomatis Dijeda"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => fetchOrders()}
              disabled={refreshing}
              className="admin-btn-secondary py-1.5 text-xs"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              <span>
                {lastSyncedAt
                  ? `Terakhir ${formatTimeOnly(lastSyncedAt)}`
                  : "Perbarui"}
              </span>
            </button>
          </div>
        </div>

        {/* Status Filter Tabs */}
        <div className="flex gap-1.5 overflow-x-auto border-b border-line pb-2.5">
          {FILTER_TABS.map((tab) => {
            const active = statusFilter === tab.key;
            const count = counts[tab.key] ?? 0;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-fg text-canvas"
                    : "text-fg-secondary hover:bg-surface-elevated hover:text-fg"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    active ? "text-canvas/75" : "text-fg-muted"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {error && (
          <div className="rounded-md border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
            {error}
          </div>
        )}

        {/* Order Cards */}
        {loading ? (
          <div className="admin-panel flex min-h-[300px] items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-fg-secondary" />
          </div>
        ) : orders.length === 0 ? (
          <div className="admin-panel flex min-h-[260px] flex-col items-center justify-center p-8 text-center">
            <ClipboardList className="h-7 w-7 text-fg-muted" />
            <p className="mt-2.5 text-sm font-medium text-fg">
              Belum ada pesanan pada bagian ini
            </p>
            <p className="mt-1 text-xs text-fg-muted">
              Pesanan baru akan muncul otomatis tanpa perlu memuat ulang halaman.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {orders.map((order) => {
              const meta = ORDER_STATUS_META[order.orderStatus] || {
                label: order.orderStatus,
                dotClass: "bg-zinc-400",
                badgeClass: "",
              };
              const stripe = LEFT_STRIPE[order.orderStatus] || "border-l-line";
              const isBusy = updatingId === order.id;

              return (
                <article
                  key={order.id}
                  className={`admin-panel flex flex-col justify-between border-l-[3px] p-4 ${stripe}`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 border-b border-line pb-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-fg">
                            {order.orderCode}
                          </span>
                          <span className="rounded bg-canvas px-1.5 py-0.5 text-[10px] text-fg-muted">
                            {order.source === "ONLINE" ? "Online" : "Kasir"}
                          </span>
                        </div>
                        <h3 className="mt-1 text-sm font-semibold text-fg">
                          {order.customerName}
                        </h3>
                        <p className="text-xs text-fg-muted">
                          {ORDER_TYPE_LABELS[order.orderType] || order.orderType}
                          {order.tableOrAddress
                            ? ` · ${order.tableOrAddress}`
                            : ""}
                        </p>
                      </div>

                      <div className="flex flex-col items-end gap-1">
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-secondary">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`}
                          />
                          {meta.label}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] text-fg-muted">
                          <Clock className="h-3 w-3" />
                          {formatDateTime(order.createdAt)}
                        </span>
                      </div>
                    </div>

                    <ul className="my-3.5 space-y-2">
                      {order.items.map((item) => (
                        <li
                          key={item.id}
                          className="rounded-md border border-line bg-canvas px-3 py-2"
                        >
                          <div className="flex items-start justify-between gap-2 text-xs">
                            <p className="font-medium text-fg">
                              <span className="mr-1.5 font-mono font-semibold text-fg">
                                {item.quantity}×
                              </span>
                              {item.productName}
                            </p>
                            <span className="shrink-0 font-mono tabular-nums text-fg-muted">
                              {formatIDR(item.subtotal)}
                            </span>
                          </div>
                          {item.variant && (
                            <p className="mt-0.5 text-[11px] text-fg-muted">
                              {item.variant}
                            </p>
                          )}
                          {item.notes && (
                            <p className="mt-1 rounded bg-surface-elevated px-2 py-1 text-[11px] text-amber-300">
                              Catatan: {item.notes}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>

                    {order.notes && (
                      <p className="mb-3 rounded-md border border-line bg-canvas px-3 py-2 text-xs text-fg-secondary">
                        Catatan: {order.notes}
                      </p>
                    )}
                  </div>

                  {/* Footer & 1-Click Actions */}
                  <div className="space-y-3 border-t border-line pt-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-fg-muted">
                        {PAYMENT_METHOD_LABELS[order.paymentMethod] ||
                          order.paymentMethod}{" "}
                        ·{" "}
                        {PAYMENT_STATUS_LABELS[order.paymentStatus] ||
                          order.paymentStatus}
                      </span>
                      <span className="font-mono text-sm font-semibold tabular-nums text-fg">
                        {formatIDR(order.totalAmount)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {order.orderStatus === "PENDING" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => updateStatus(order.id, "PREPARING")}
                          className="admin-btn-primary flex-1 py-2 text-xs"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Flame className="h-3.5 w-3.5" />
                          )}
                          <span>Buat Sekarang</span>
                        </button>
                      )}

                      {order.orderStatus === "PREPARING" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => updateStatus(order.id, "READY")}
                          className="admin-btn-primary flex-1 py-2 text-xs"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          <span>Sudah Siap</span>
                        </button>
                      )}

                      {order.orderStatus === "READY" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => updateStatus(order.id, "COMPLETED")}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-emerald-500 px-3 py-2 text-xs font-medium text-canvas transition hover:bg-emerald-400 disabled:opacity-45"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          <span>Selesai Diantar</span>
                        </button>
                      )}

                      {(order.orderStatus === "PENDING" ||
                        order.orderStatus === "PREPARING") && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            if (
                              window.confirm(
                                `Batalkan pesanan ${order.orderCode}? Stok menu akan dikembalikan otomatis.`
                              )
                            ) {
                              updateStatus(order.id, "CANCELLED");
                            }
                          }}
                          className="admin-btn-danger py-2"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Batalkan</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          printKitchenTicket(order, getSavedPaperSize())
                        }
                        className="admin-btn-secondary p-2"
                        title="Cetak tiket dapur (tanpa harga)"
                      >
                        <ChefHat className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setPrintOrder(order)}
                        className="admin-btn-secondary p-2"
                        title="Cetak struk pembeli"
                      >
                        <Printer className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <ThermalReceiptModal
        order={printOrder}
        onClose={() => setPrintOrder(null)}
      />
    </>
  );
}
