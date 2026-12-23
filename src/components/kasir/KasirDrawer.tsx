"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowRightLeft,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  Flame,
  Loader2,
  MessageCircle,
  Plus,
  Printer,
  Scissors,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import {
  formatDateTime,
  formatIDR,
  ORDER_STATUS_META,
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/format";
import {
  buildShiftClosingWhatsAppUrl,
  getSavedPaperSize,
  PrintableClosing,
  PrintableOrder,
  printShiftClosingReport,
} from "@/lib/print";
import DarkSelect from "@/components/ui/DarkSelect";

export type DrawerTab = "ACTIVE" | "UNPAID" | "CASH";

export interface KasirOrderRecord extends PrintableOrder {
  source: string;
  orderStatus: "PENDING" | "PREPARING" | "READY" | "COMPLETED" | "CANCELLED";
}

interface ClosingSummary {
  periodStart: string;
  ordersCount: number;
  unpaidOrdersCount: number;
  cashSales: number;
  qrisSales: number;
  transferSales: number;
  totalSales: number;
  totalDiscount: number;
  cashExpenses: number;
  otherExpenses: number;
}

interface KasirDrawerProps {
  open: boolean;
  tab: DrawerTab;
  onTabChange: (tab: DrawerTab) => void;
  onClose: () => void;
  activeOrders: KasirOrderRecord[];
  unpaidOrders: KasirOrderRecord[];
  onStatusChange: (
    orderId: string,
    nextStatus: "PREPARING" | "READY" | "COMPLETED" | "CANCELLED"
  ) => Promise<void>;
  onAddMoreToOrder: (order: KasirOrderRecord) => void;
  onSettleOrder: (order: KasirOrderRecord) => void;
  onSplitOrder: (order: KasirOrderRecord) => void;
  onMoveTable: (orderId: string, newTable: string) => Promise<void>;
  onPrintOrder: (order: KasirOrderRecord) => void;
  onPrintKitchen: (order: KasirOrderRecord) => void;
}

export default function KasirDrawer({
  open,
  tab,
  onTabChange,
  onClose,
  activeOrders,
  unpaidOrders,
  onStatusChange,
  onAddMoreToOrder,
  onSettleOrder,
  onSplitOrder,
  onMoveTable,
  onPrintOrder,
  onPrintKitchen,
}: KasirDrawerProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [moveTableDraft, setMoveTableDraft] = useState("");

  // Pengeluaran cepat & Tutup Kasir state
  const [expTitle, setExpTitle] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expSource, setExpSource] = useState<"CASH_DRAWER" | "TRANSFER">(
    "CASH_DRAWER"
  );
  const [expSaving, setExpSaving] = useState(false);
  const [expMsg, setExpMsg] = useState<string | null>(null);

  const [closingSummary, setClosingSummary] = useState<ClosingSummary | null>(
    null
  );
  const [ownerWhatsApp, setOwnerWhatsApp] = useState("");
  const [storeName, setStoreName] = useState("Warkop Kita");
  const [lastSavedClosing, setLastSavedClosing] =
    useState<PrintableClosing | null>(null);
  const [openingCash, setOpeningCash] = useState("0");
  const [actualCash, setActualCash] = useState("");
  const [closingNotes, setClosingNotes] = useState("");
  const [closingSaving, setClosingSaving] = useState(false);
  const [closingMsg, setClosingMsg] = useState<string | null>(null);

  const loadClosingSummary = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/closing", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setClosingSummary(data.current || null);
        setOwnerWhatsApp(data.ownerWhatsApp || "");
        setStoreName(data.storeName || "Warkop Kita");
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (open && tab === "CASH") {
      loadClosingSummary();
    }
  }, [open, tab, loadClosingSummary]);

  if (!open) return null;

  async function handleStatus(
    orderId: string,
    nextStatus: "PREPARING" | "READY" | "COMPLETED" | "CANCELLED"
  ) {
    setBusyId(orderId);
    try {
      await onStatusChange(orderId, nextStatus);
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveExpense(e: React.FormEvent) {
    e.preventDefault();
    setExpMsg(null);
    setExpSaving(true);
    try {
      const res = await fetch("/api/admin/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: expTitle.trim(),
          amount: Number(expAmount),
          source: expSource,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mencatat pengeluaran.");
      setExpTitle("");
      setExpAmount("");
      setExpMsg("Pengeluaran berhasil dicatat.");
      await loadClosingSummary();
    } catch (err) {
      setExpMsg(
        err instanceof Error ? err.message : "Gagal mencatat pengeluaran."
      );
    } finally {
      setExpSaving(false);
    }
  }

  const parsedOpening = Math.max(0, Number(openingCash) || 0);
  const parsedActual = Math.max(0, Number(actualCash) || 0);
  const expectedCash = closingSummary
    ? parsedOpening + closingSummary.cashSales - closingSummary.cashExpenses
    : 0;
  const diffCash = actualCash !== "" ? parsedActual - expectedCash : null;

  async function handleCloseShift(e: React.FormEvent) {
    e.preventDefault();
    if (actualCash === "") return;
    setClosingMsg(null);
    setClosingSaving(true);
    try {
      const res = await fetch("/api/admin/closing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          openingCash: parsedOpening,
          actualCash: parsedActual,
          notes: closingNotes.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan tutup kasir.");
      setLastSavedClosing(data.closing);
      setClosingMsg("Laporan tutup kasir tersimpan & siap dicetak.");
      setActualCash("");
      setClosingNotes("");
      printShiftClosingReport(data.closing, getSavedPaperSize());
      await loadClosingSummary();
    } catch (err) {
      setClosingMsg(
        err instanceof Error ? err.message : "Gagal menyimpan tutup kasir."
      );
    } finally {
      setClosingSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <aside className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-line-strong bg-surface shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-fg">
              Pantau Pesanan &amp; Kas
            </h2>
            <p className="text-xs text-fg-muted">
              Kelola antrean, tagihan meja, pengeluaran, dan tutup kasir
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-fg-muted hover:bg-surface-elevated hover:text-fg"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Drawer Tabs */}
        <div className="grid grid-cols-3 gap-1 border-b border-line bg-canvas p-2">
          <button
            type="button"
            onClick={() => onTabChange("ACTIVE")}
            className={`rounded-md py-2 text-xs font-medium transition-colors ${
              tab === "ACTIVE"
                ? "bg-fg text-canvas"
                : "text-fg-secondary hover:bg-surface-elevated hover:text-fg"
            }`}
          >
            Aktif ({activeOrders.length})
          </button>
          <button
            type="button"
            onClick={() => onTabChange("UNPAID")}
            className={`rounded-md py-2 text-xs font-medium transition-colors ${
              tab === "UNPAID"
                ? "bg-fg text-canvas"
                : "text-fg-secondary hover:bg-surface-elevated hover:text-fg"
            }`}
          >
            Belum Bayar ({unpaidOrders.length})
          </button>
          <button
            type="button"
            onClick={() => onTabChange("CASH")}
            className={`rounded-md py-2 text-xs font-medium transition-colors ${
              tab === "CASH"
                ? "bg-fg text-canvas"
                : "text-fg-secondary hover:bg-surface-elevated hover:text-fg"
            }`}
          >
            Kas &amp; Tutup
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {tab === "ACTIVE" && (
            <>
              {activeOrders.length === 0 ? (
                <div className="rounded-lg border border-dashed border-line bg-canvas/50 px-4 py-14 text-center text-xs text-fg-muted">
                  Tidak ada pesanan aktif saat ini.
                </div>
              ) : (
                activeOrders.map((order) => {
                  const meta = ORDER_STATUS_META[order.orderStatus] || {
                    label: order.orderStatus,
                    dotClass: "bg-zinc-400",
                    badgeClass: "",
                  };
                  const busy = busyId === order.id;

                  return (
                    <div
                      key={order.id}
                      className="rounded-lg border border-line bg-canvas p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-fg">
                              {order.orderCode}
                            </span>
                            {order.paymentStatus === "UNPAID" && (
                              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                                Belum Bayar
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-sm font-semibold text-fg">
                            {order.customerName}
                          </p>
                          <p className="text-xs text-fg-muted">
                            {ORDER_TYPE_LABELS[order.orderType] || order.orderType}
                            {order.tableOrAddress
                              ? ` · ${order.tableOrAddress}`
                              : ""}
                          </p>
                        </div>

                        <div className="text-right">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-secondary">
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`}
                            />
                            {meta.label}
                          </span>
                          <p className="mt-0.5 flex items-center justify-end gap-1 text-[10px] text-fg-muted">
                            <Clock className="h-3 w-3" />
                            {formatDateTime(order.createdAt)}
                          </p>
                        </div>
                      </div>

                      <ul className="space-y-1.5 border-y border-line py-2.5 text-xs">
                        {order.items.map((item) => (
                          <li key={item.id}>
                            <div className="flex justify-between gap-2">
                              <span className="text-fg">
                                <strong className="font-mono">
                                  {item.quantity}×
                                </strong>{" "}
                                {item.productName}
                                {item.variant ? ` (${item.variant})` : ""}
                              </span>
                              <span className="font-mono text-fg-muted">
                                {formatIDR(item.subtotal)}
                              </span>
                            </div>
                            {item.notes && (
                              <p className="text-[11px] text-amber-300">
                                Catatan: {item.notes}
                              </p>
                            )}
                          </li>
                        ))}
                      </ul>

                      <div className="flex items-center justify-between text-xs">
                        <span className="text-fg-muted">
                          {PAYMENT_STATUS_LABELS[order.paymentStatus] ||
                            order.paymentStatus}{" "}
                          {order.paymentStatus === "PAID"
                            ? `· ${PAYMENT_METHOD_LABELS[order.paymentMethod] || order.paymentMethod}`
                            : ""}
                        </span>
                        <span className="font-mono text-sm font-semibold text-fg">
                          {formatIDR(order.totalAmount)}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {order.orderStatus === "PENDING" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleStatus(order.id, "PREPARING")}
                            className="admin-btn-primary flex-1 py-2 text-xs"
                          >
                            {busy ? (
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
                            disabled={busy}
                            onClick={() => handleStatus(order.id, "READY")}
                            className="admin-btn-primary flex-1 py-2 text-xs"
                          >
                            {busy ? (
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
                            disabled={busy}
                            onClick={() => handleStatus(order.id, "COMPLETED")}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-emerald-500 px-3 py-2 text-xs font-medium text-canvas hover:bg-emerald-400 disabled:opacity-45"
                          >
                            {busy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            <span>Selesai Diantar</span>
                          </button>
                        )}

                        {order.paymentStatus === "UNPAID" && (
                          <button
                            type="button"
                            onClick={() => onSettleOrder(order)}
                            className="admin-btn-secondary py-2 text-xs"
                          >
                            <Wallet className="h-3.5 w-3.5" />
                            <span>Bayar</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onPrintKitchen(order)}
                          className="admin-btn-secondary p-2"
                          title="Cetak tiket dapur (tanpa harga)"
                        >
                          <ChefHat className="h-3.5 w-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onPrintOrder(order)}
                          className="admin-btn-secondary p-2"
                          title="Cetak struk pembeli"
                        >
                          <Printer className="h-3.5 w-3.5" />
                        </button>

                        {(order.orderStatus === "PENDING" ||
                          order.orderStatus === "PREPARING") && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Batalkan pesanan ${order.orderCode}? Stok akan dikembalikan.`
                                )
                              ) {
                                handleStatus(order.id, "CANCELLED");
                              }
                            }}
                            className="admin-btn-danger p-2"
                            title="Batalkan pesanan"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </>
          )}

          {tab === "UNPAID" && (
            <>
              {unpaidOrders.length === 0 ? (
                <div className="rounded-lg border border-dashed border-line bg-canvas/50 px-4 py-14 text-center text-xs text-fg-muted">
                  Semua tagihan meja sudah lunas.
                </div>
              ) : (
                unpaidOrders.map((order) => (
                  <div
                    key={order.id}
                    className="rounded-lg border border-amber-500/30 bg-canvas p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-xs text-amber-300">
                          {order.orderCode} · Belum Bayar
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-fg">
                          {order.customerName}
                        </p>
                        <p className="text-xs text-fg-muted">
                          {ORDER_TYPE_LABELS[order.orderType] || order.orderType}
                          {order.tableOrAddress
                            ? ` · ${order.tableOrAddress}`
                            : ""}
                        </p>
                      </div>
                      <span className="font-mono text-base font-semibold text-fg">
                        {formatIDR(order.totalAmount)}
                      </span>
                    </div>

                    <div className="space-y-1 border-y border-line py-2 text-xs text-fg-secondary">
                      {order.items.map((item) => (
                        <div key={item.id} className="flex justify-between">
                          <span>
                            {item.quantity}× {item.productName}
                          </span>
                          <span className="font-mono">
                            {formatIDR(item.subtotal)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Inline Pindah Meja editor */}
                    {movingId === order.id ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={moveTableDraft}
                          onChange={(e) => setMoveTableDraft(e.target.value)}
                          placeholder="No. Meja baru (cth: Meja 08)"
                          className="admin-input py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            if (!moveTableDraft.trim()) return;
                            setBusyId(order.id);
                            try {
                              await onMoveTable(
                                order.id,
                                moveTableDraft.trim()
                              );
                              setMovingId(null);
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="admin-btn-primary p-1.5"
                          title="Simpan meja baru"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setMovingId(null)}
                          className="admin-btn-secondary p-1.5"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : null}

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onAddMoreToOrder(order);
                          onClose();
                        }}
                        className="admin-btn-secondary py-2 text-xs"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Tambah Menu</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSettleOrder(order)}
                        className="admin-btn-primary py-2 text-xs"
                      >
                        <Wallet className="h-3.5 w-3.5" />
                        <span>Bayar &amp; Struk</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSplitOrder(order)}
                        className="admin-btn-secondary py-1.5 text-xs"
                      >
                        <Scissors className="h-3.5 w-3.5" />
                        <span>Pisah Tagihan</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMovingId(order.id);
                          setMoveTableDraft(order.tableOrAddress || "");
                        }}
                        className="admin-btn-secondary py-1.5 text-xs"
                      >
                        <ArrowRightLeft className="h-3.5 w-3.5" />
                        <span>Pindah Meja</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </>
          )}

          {tab === "CASH" && (
            <div className="space-y-5">
              {/* Catat Pengeluaran Cepat */}
              <form
                onSubmit={handleSaveExpense}
                className="space-y-3 rounded-lg border border-line bg-canvas p-4"
              >
                <div>
                  <h3 className="text-sm font-semibold text-fg">
                    Catat Pengeluaran Harian
                  </h3>
                  <p className="text-xs text-fg-muted">
                    Catat uang keluar untuk es batu, susu, gula, gas, dll.
                  </p>
                </div>

                {expMsg && (
                  <p className="rounded bg-surface-elevated px-3 py-2 text-xs text-fg">
                    {expMsg}
                  </p>
                )}

                <input
                  type="text"
                  required
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  placeholder="Keperluan (cth: Beli es batu & susu)"
                  className="admin-input py-2 text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    required
                    min={500}
                    step={500}
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value)}
                    placeholder="Nominal (Rp)"
                    className="admin-input py-2 font-mono text-xs"
                  />
                  <DarkSelect
                    size="sm"
                    value={expSource}
                    onChange={(val) =>
                      setExpSource(val as "CASH_DRAWER" | "TRANSFER")
                    }
                    options={[
                      { value: "CASH_DRAWER", label: "Ambil dari Laci Tunai" },
                      { value: "TRANSFER", label: "Transfer / Lainnya" },
                    ]}
                  />
                </div>
                <button
                  type="submit"
                  disabled={expSaving}
                  className="admin-btn-secondary w-full py-2 text-xs"
                >
                  {expSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Simpan Pengeluaran</span>
                </button>
              </form>

              {/* Tutup Kasir / Rekap Shift */}
              <form
                onSubmit={handleCloseShift}
                className="space-y-3 rounded-lg border border-line bg-canvas p-4"
              >
                <div>
                  <h3 className="text-sm font-semibold text-fg">
                    Tutup Kasir &amp; Cetak Rekap Shift
                  </h3>
                  <p className="text-xs text-fg-muted">
                    Hitung uang fisik di laci untuk memastikan tidak ada
                    selisih.
                  </p>
                </div>

                {closingMsg && (
                  <div className="space-y-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-200">
                    <p>{closingMsg}</p>
                    {lastSavedClosing && (
                      <a
                        href={buildShiftClosingWhatsAppUrl(
                          lastSavedClosing,
                          ownerWhatsApp,
                          storeName
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-emerald-400 px-3 py-2 text-xs font-semibold text-canvas hover:bg-emerald-300"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>Kirim Ringkasan Shift ke WA Pemilik</span>
                      </a>
                    )}
                  </div>
                )}

                {closingSummary && (
                  <div className="space-y-1.5 rounded-md border border-line bg-surface p-3 text-xs">
                    <div className="flex justify-between">
                      <span className="text-fg-muted">Penjualan Tunai</span>
                      <span className="font-mono text-fg">
                        {formatIDR(closingSummary.cashSales)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-fg-muted">Penjualan QRIS</span>
                      <span className="font-mono text-fg">
                        {formatIDR(closingSummary.qrisSales)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-fg-muted">Penjualan Transfer</span>
                      <span className="font-mono text-fg">
                        {formatIDR(closingSummary.transferSales)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-fg-muted">
                        Pengeluaran Laci Tunai
                      </span>
                      <span className="font-mono text-rose-400">
                        -{formatIDR(closingSummary.cashExpenses)}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-line pt-1.5 font-semibold">
                      <span className="text-fg">Kas Seharusnya di Laci</span>
                      <span className="font-mono text-fg">
                        {formatIDR(expectedCash)}
                      </span>
                    </div>
                    {closingSummary.unpaidOrdersCount > 0 && (
                      <p className="pt-1 text-[11px] text-amber-300">
                        Perhatian: masih ada {closingSummary.unpaidOrdersCount}{" "}
                        meja belum bayar.
                      </p>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-[11px] text-fg-muted">
                      Modal Awal Laci (Rp)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={openingCash}
                      onChange={(e) => setOpeningCash(e.target.value)}
                      className="admin-input py-2 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-fg-muted">
                      Uang Fisik di Laci (Rp) *
                    </label>
                    <input
                      type="number"
                      required
                      min={0}
                      step={500}
                      value={actualCash}
                      onChange={(e) => setActualCash(e.target.value)}
                      placeholder="Hitung laci"
                      className="admin-input py-2 font-mono text-xs"
                    />
                  </div>
                </div>

                {diffCash !== null && (
                  <div className="flex items-center justify-between rounded-md border border-line bg-surface px-3 py-2 text-xs">
                    <span className="text-fg-muted">Status Selisih</span>
                    <span
                      className={`font-mono font-semibold ${
                        diffCash === 0
                          ? "text-emerald-400"
                          : diffCash > 0
                            ? "text-sky-400"
                            : "text-rose-400"
                      }`}
                    >
                      {diffCash === 0
                        ? "PAS (Rp 0)"
                        : diffCash > 0
                          ? `Lebih +${formatIDR(diffCash)}`
                          : `Kurang ${formatIDR(diffCash)}`}
                    </span>
                  </div>
                )}

                <input
                  type="text"
                  value={closingNotes}
                  onChange={(e) => setClosingNotes(e.target.value)}
                  placeholder="Catatan shift (opsional)"
                  className="admin-input py-2 text-xs"
                />

                <button
                  type="submit"
                  disabled={closingSaving || actualCash === ""}
                  className="admin-btn-primary w-full py-2.5 text-xs"
                >
                  {closingSaving && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <Printer className="h-3.5 w-3.5" />
                  <span>Simpan &amp; Cetak Tutup Kasir</span>
                </button>
              </form>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
