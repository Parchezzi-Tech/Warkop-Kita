"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Bell,
  BellOff,
  CheckCircle2,
  ChefHat,
  Clock,
  Flame,
  Loader2,
  LogOut,
  Printer,
  RefreshCw,
} from "lucide-react";
import { ORDER_STATUS_META, ORDER_TYPE_LABELS } from "@/lib/format";
import {
  getSavedPaperSize,
  PrintableOrder,
  printKitchenTicket,
} from "@/lib/print";
import { playNewOrderChime } from "@/lib/sound";

interface CurrentUser {
  id: string;
  name: string;
  role: string;
}

interface KitchenOrder extends PrintableOrder {
  orderStatus: "PENDING" | "PREPARING" | "READY" | "COMPLETED" | "CANCELLED";
}

function getElapsedMinutes(createdAt: string, nowMs: number): number {
  const diff = nowMs - new Date(createdAt).getTime();
  return Math.max(0, Math.floor(diff / 60000));
}

export default function DedicatedKitchenDisplayPage() {
  const router = useRouter();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [orders, setOrders] = useState<KitchenOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "PENDING" | "PREPARING" | "READY"
  >("ALL");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [freshAlert, setFreshAlert] = useState<string | null>(null);
  const knownIdsRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) setUser(data.user);
      })
      .catch(() => {});
  }, []);

  // Tick timer every 15 seconds so wait-time badges update smoothly
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 15000);
    return () => clearInterval(t);
  }, []);

  const loadQueue = useCallback(
    async (manual = false) => {
      if (manual) setRefreshing(true);
      try {
        const res = await fetch("/api/admin/orders?activeOnly=true&limit=80", {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json();
        // Sort oldest first so earliest orders stay at top-left for barista
        const list: KitchenOrder[] = (data.orders || []).sort(
          (a: KitchenOrder, b: KitchenOrder) =>
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
        setOrders(list);

        if (knownIdsRef.current === null) {
          knownIdsRef.current = new Set(list.map((o) => o.id));
        } else {
          const incoming = list.filter((o) => !knownIdsRef.current!.has(o.id));
          if (incoming.length > 0) {
            for (const o of incoming) knownIdsRef.current.add(o.id);
            if (soundEnabled) playNewOrderChime();
            setFreshAlert(
              `Pesanan baru masuk: ${incoming[0].customerName}${incoming[0].tableOrAddress ? ` (${incoming[0].tableOrAddress})` : ""}`
            );
            setTimeout(() => setFreshAlert(null), 6000);
          }
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [soundEnabled]
  );

  useEffect(() => {
    loadQueue();
    const timer = setInterval(() => loadQueue(false), 8000);
    return () => clearInterval(timer);
  }, [loadQueue]);

  async function updateStatus(
    orderId: string,
    nextStatus: "PREPARING" | "READY" | "COMPLETED"
  ) {
    setBusyId(orderId);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderStatus: nextStatus }),
      });
      if (res.ok) {
        await loadQueue(false);
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const counts = useMemo(() => {
    const c = { ALL: orders.length, PENDING: 0, PREPARING: 0, READY: 0 };
    for (const o of orders) {
      if (o.orderStatus === "PENDING") c.PENDING++;
      else if (o.orderStatus === "PREPARING") c.PREPARING++;
      else if (o.orderStatus === "READY") c.READY++;
    }
    return c;
  }, [orders]);

  const visibleOrders = useMemo(() => {
    if (statusFilter === "ALL") return orders;
    return orders.filter((o) => o.orderStatus === statusFilter);
  }, [orders, statusFilter]);

  return (
    <div className="admin-theme min-h-screen bg-canvas text-fg flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 px-3 py-2.5 backdrop-blur-md sm:px-4 sm:py-3">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-fg text-canvas sm:h-9 sm:w-9">
              <ChefHat className="h-4 w-4 sm:h-5 sm:w-5" />
            </span>
            <div className="min-w-0 leading-tight">
              <h1 className="truncate text-sm font-semibold text-fg sm:text-base">
                Layar Dapur &amp; Barista
              </h1>
              <p className="hidden text-xs text-fg-muted sm:block">
                {user?.name || "Barista"} · Diurutkan dari pesanan paling awal ·
                Otomatis perbarui tiap 8 detik
              </p>
              <p className="truncate text-[11px] text-fg-muted sm:hidden">
                {user?.name || "Barista"} · Auto-sync 8 dtk
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => loadQueue(true)}
              disabled={refreshing}
              className="admin-btn-secondary px-2.5 py-1.5 text-xs"
              title="Perbarui antrean"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline">Perbarui</span>
            </button>

            <button
              type="button"
              onClick={() => setSoundEnabled((p) => !p)}
              title="Bunyi lonceng pesanan baru"
              className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1.5 text-xs font-medium sm:px-2.5 ${
                soundEnabled
                  ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                  : "border-line bg-canvas text-fg-muted"
              }`}
            >
              {soundEnabled ? (
                <Bell className="h-3.5 w-3.5" />
              ) : (
                <BellOff className="h-3.5 w-3.5" />
              )}
              <span className="hidden md:inline">
                Lonceng: {soundEnabled ? "Aktif" : "Mati"}
              </span>
            </button>

            {user && user.role !== "BARISTA" && (
              <Link
                href="/kasir"
                className="admin-btn-secondary px-2.5 py-1.5 text-xs"
              >
                <span>Kasir</span>
                <ArrowUpRight className="hidden h-3.5 w-3.5 sm:inline" />
              </Link>
            )}
            {(user?.role === "ADMIN" || user?.role === "OWNER") && (
              <Link
                href="/admin"
                className="admin-btn-secondary hidden px-2.5 py-1.5 text-xs sm:inline-flex"
              >
                <span>Dashboard</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            )}

            <button
              type="button"
              onClick={handleLogout}
              title="Keluar"
              className="rounded-md border border-line bg-canvas p-1.5 text-fg-muted hover:border-rose-500/40 hover:text-rose-400"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* New Order Banner */}
      {freshAlert && (
        <div className="fixed left-3 right-3 top-16 z-40 flex items-center gap-3 rounded-lg border border-emerald-500/40 bg-surface-elevated px-4 py-3 text-sm font-medium text-fg shadow-xl sm:left-auto sm:right-5 sm:top-20 sm:max-w-md">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400 animate-ping" />
          <span className="truncate">{freshAlert}</span>
        </div>
      )}

      {/* Filter Bar (Desktop/Tablet only — Mobile uses Bottom Navbar) */}
      <div className="hidden border-b border-line bg-surface/50 px-4 py-2.5 md:block">
        <div className="mx-auto flex max-w-[1600px] gap-2 overflow-x-auto">
          {[
            { k: "ALL" as const, l: "Semua Antrean", count: counts.ALL },
            { k: "PENDING" as const, l: "Baru Masuk", count: counts.PENDING },
            {
              k: "PREPARING" as const,
              l: "Sedang Dibuat",
              count: counts.PREPARING,
            },
            { k: "READY" as const, l: "Siap Diantar", count: counts.READY },
          ].map((tab) => (
            <button
              key={tab.k}
              type="button"
              onClick={() => setStatusFilter(tab.k)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors ${
                statusFilter === tab.k
                  ? "bg-fg text-canvas"
                  : "bg-canvas text-fg-secondary hover:bg-surface-elevated hover:text-fg"
              }`}
            >
              <span>{tab.l}</span>
              <span
                className={`rounded px-1.5 py-0.5 font-mono text-[11px] ${
                  statusFilter === tab.k
                    ? "bg-canvas/20 text-canvas"
                    : "bg-surface-elevated text-fg"
                }`}
              >
                {tab.count}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Main KDS Grid */}
      <main className="mx-auto w-full max-w-[1600px] flex-1 p-3 pb-24 sm:p-5 md:pb-5">
        {loading ? (
          <div className="flex min-h-[380px] items-center justify-center">
            <Loader2 className="h-7 w-7 animate-spin text-fg-secondary" />
          </div>
        ) : visibleOrders.length === 0 ? (
          <div className="admin-panel flex min-h-[380px] flex-col items-center justify-center p-10 text-center">
            <CheckCircle2 className="h-10 w-10 text-emerald-400" />
            <p className="mt-3 text-lg font-semibold text-fg">
              Antrean Seduh Kosong
            </p>
            <p className="mt-1 text-sm text-fg-muted">
              Pesanan baru dari kasir akan langsung muncul otomatis di layar ini
              beserta bunyi lonceng.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {visibleOrders.map((order) => {
              const elapsed = getElapsedMinutes(order.createdAt, nowMs);
              const isLate = elapsed >= 15;
              const isWarn = elapsed >= 10 && elapsed < 15;
              const statusMeta =
                ORDER_STATUS_META[order.orderStatus] ||
                ORDER_STATUS_META.PENDING;
              const busy = busyId === order.id;

              const borderClass = isLate
                ? "border-rose-500/70"
                : isWarn
                  ? "border-amber-400/60"
                  : order.orderStatus === "PREPARING"
                    ? "border-sky-500/50"
                    : order.orderStatus === "READY"
                      ? "border-emerald-500/50"
                      : "border-line-strong";

              return (
                <div
                  key={order.id}
                  className={`flex flex-col justify-between rounded-xl border-2 bg-surface p-4 shadow-sm ${borderClass}`}
                >
                  <div>
                    {/* Card Header */}
                    <div className="flex items-start justify-between gap-2 border-b border-line pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-fg-muted">
                            {order.orderCode}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold ${statusMeta.badgeClass}`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
                            />
                            {statusMeta.label}
                          </span>
                        </div>
                        <p className="mt-1.5 text-lg font-bold text-fg">
                          {order.tableOrAddress
                            ? order.orderType === "DINE_IN"
                              ? `Meja ${order.tableOrAddress}`
                              : order.tableOrAddress
                            : ORDER_TYPE_LABELS[order.orderType]}
                        </p>
                        <p className="text-xs text-fg-secondary">
                          {order.customerName} ·{" "}
                          {ORDER_TYPE_LABELS[order.orderType]}
                        </p>
                      </div>

                      {/* Wait Timer */}
                      <div
                        className={`flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1.5 font-mono text-sm font-bold ${
                          isLate
                            ? "bg-rose-500/20 text-rose-300 animate-pulse"
                            : isWarn
                              ? "bg-amber-500/20 text-amber-300"
                              : "bg-canvas text-fg-secondary"
                        }`}
                      >
                        <Clock className="h-3.5 w-3.5" />
                        <span>{elapsed} mnt</span>
                      </div>
                    </div>

                    {/* Items — Large readable text, ZERO prices */}
                    <div className="my-3 space-y-2.5">
                      {order.items.map((item) => {
                        const addonList = Array.isArray(item.addons)
                          ? (item.addons as Array<{ name: string }>)
                          : [];
                        return (
                          <div
                            key={item.id}
                            className="rounded-lg border border-line bg-canvas p-3"
                          >
                            <div className="flex items-start gap-2.5">
                              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-fg font-mono text-sm font-bold text-canvas">
                                {item.quantity}×
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="text-base font-semibold leading-snug text-fg">
                                  {item.productName}
                                </p>
                                {item.variant && (
                                  <p className="mt-0.5 text-xs font-medium text-sky-300">
                                    {item.variant}
                                  </p>
                                )}
                                {addonList.length > 0 && (
                                  <p className="mt-0.5 text-xs font-medium text-emerald-300">
                                    + {addonList.map((a) => a.name).join(", ")}
                                  </p>
                                )}
                                {item.notes && (
                                  <p className="mt-1.5 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-xs font-semibold text-amber-200">
                                    Catatan: {item.notes}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {order.notes && (
                      <div className="mb-3 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-200">
                        Catatan Pesanan: {order.notes}
                      </div>
                    )}
                  </div>

                  {/* Big 1-Click Action Footer */}
                  <div className="flex items-center gap-2 border-t border-line pt-3">
                    {order.orderStatus === "PENDING" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => updateStatus(order.id, "PREPARING")}
                        className="admin-btn-primary flex-1 py-3 text-sm"
                      >
                        {busy ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Flame className="h-4 w-4" />
                        )}
                        <span>Mulai Buat</span>
                      </button>
                    )}

                    {order.orderStatus === "PREPARING" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => updateStatus(order.id, "READY")}
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-md bg-emerald-400 px-4 py-3 text-sm font-semibold text-canvas transition-colors hover:bg-emerald-300 disabled:opacity-50"
                      >
                        {busy ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" />
                        )}
                        <span>Siap Diantar</span>
                      </button>
                    )}

                    {order.orderStatus === "READY" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => updateStatus(order.id, "COMPLETED")}
                        className="admin-btn-secondary flex-1 py-3 text-sm"
                      >
                        {busy ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" />
                        )}
                        <span>Sudah Diantar / Selesai</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        printKitchenTicket(order, getSavedPaperSize())
                      }
                      title="Cetak tiket dapur"
                      className="admin-btn-secondary p-3"
                    >
                      <Printer className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Mobile Bottom Navigation Bar (< md) */}
      <nav
        aria-label="Navigasi Layar Dapur Mobile"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line-strong bg-surface/95 backdrop-blur-md md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="grid grid-cols-4">
          {[
            { k: "ALL" as const, l: "Semua", count: counts.ALL, icon: ChefHat, badgeClass: "bg-fg text-canvas" },
            { k: "PENDING" as const, l: "Masuk", count: counts.PENDING, icon: Clock, badgeClass: "bg-amber-400 text-canvas" },
            { k: "PREPARING" as const, l: "Dibuat", count: counts.PREPARING, icon: Flame, badgeClass: "bg-sky-400 text-canvas" },
            { k: "READY" as const, l: "Siap", count: counts.READY, icon: CheckCircle2, badgeClass: "bg-emerald-400 text-canvas" },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = statusFilter === tab.k;
            return (
              <button
                key={tab.k}
                type="button"
                onClick={() => setStatusFilter(tab.k)}
                className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-medium transition-colors ${
                  active ? "text-fg" : "text-fg-muted"
                }`}
              >
                <div className="relative">
                  <Icon className="h-5 w-5" />
                  {tab.count > 0 && (
                    <span
                      className={`absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 font-mono text-[9px] font-bold ${tab.badgeClass}`}
                    >
                      {tab.count}
                    </span>
                  )}
                </div>
                <span>{tab.l}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
