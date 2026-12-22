"use client";

import React, { useMemo, useState } from "react";
import {
  Banknote,
  Building2,
  Loader2,
  Minus,
  Plus,
  QrCode,
  Scissors,
  X,
} from "lucide-react";
import { formatIDR } from "@/lib/format";
import { PrintableOrder } from "@/lib/print";

interface SplitBillModalProps {
  order: PrintableOrder | null;
  onClose: () => void;
  onSplitSuccess: (
    splitOrder: PrintableOrder,
    cashReceived: number | null,
    paidNow: boolean
  ) => void;
}

export default function SplitBillModal({
  order,
  onClose,
  onSplitSuccess,
}: SplitBillModalProps) {
  const [selectedQty, setSelectedQty] = useState<Record<string, number>>({});
  const [customerName, setCustomerName] = useState("");
  const [payNow, setPayNow] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<
    "CASH" | "QRIS" | "TRANSFER"
  >("CASH");
  const [cashTendered, setCashTendered] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const splitSubtotal = useMemo(() => {
    if (!order) return 0;
    return order.items.reduce((sum, item) => {
      const q = selectedQty[item.id] || 0;
      return sum + q * item.unitPrice;
    }, 0);
  }, [order, selectedQty]);

  const totalSelectedCount = useMemo(
    () => Object.values(selectedQty).reduce((s, q) => s + q, 0),
    [selectedQty]
  );

  const totalOrderQty = useMemo(
    () => (order ? order.items.reduce((s, i) => s + i.quantity, 0) : 0),
    [order]
  );

  if (!order) return null;

  function adjustQty(itemId: string, maxQty: number, delta: number) {
    setError(null);
    setSelectedQty((prev) => {
      const next = Math.min(maxQty, Math.max(0, (prev[itemId] || 0) + delta));
      return { ...prev, [itemId]: next };
    });
  }

  const parsedCash = Number(cashTendered) || 0;
  const changeAmount =
    payNow && paymentMethod === "CASH" && parsedCash >= splitSubtotal && splitSubtotal > 0
      ? parsedCash - splitSubtotal
      : 0;

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (!order) return;

    const splitItems = Object.entries(selectedQty)
      .filter(([, q]) => q > 0)
      .map(([orderItemId, quantity]) => ({ orderItemId, quantity }));

    if (splitItems.length === 0) {
      setError("Pilih minimal 1 menu yang ingin dipisah.");
      return;
    }

    if (totalSelectedCount >= totalOrderQty) {
      setError(
        "Semua menu dipilih. Gunakan tombol 'Bayar & Struk' untuk melunasi seluruh tagihan sekaligus."
      );
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch(`/api/admin/orders/${order.id}/split`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName:
            customerName.trim() || `${order.customerName} (Pisah)`,
          tableOrAddress: order.tableOrAddress,
          payNow,
          paymentMethod,
          splitItems,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memisah tagihan.");

      onSplitSuccess(
        data.splitOrder,
        payNow && paymentMethod === "CASH" && parsedCash >= splitSubtotal
          ? parsedCash
          : null,
        payNow
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memisah tagihan.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4">
      <form
        onSubmit={handleConfirm}
        className="max-h-[92vh] w-full max-w-md space-y-4 overflow-y-auto rounded-lg border border-line-strong bg-surface p-5"
      >
        <div className="flex items-start justify-between border-b border-line pb-3">
          <div className="flex items-center gap-2">
            <Scissors className="h-4 w-4 text-fg" />
            <div>
              <h2 className="text-base font-semibold text-fg">
                Pisah Tagihan (Split Bill)
              </h2>
              <p className="text-xs text-fg-muted">
                Asal: {order.orderCode} · {order.customerName} (
                {order.tableOrAddress || "Meja"})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-fg-muted hover:text-fg"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="rounded-md border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {error}
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs text-fg-secondary">
            Nama Pembeli Tagihan Pisah (opsional)
          </label>
          <input
            type="text"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder={`${order.customerName} (Pisah)`}
            className="admin-input py-2 text-xs"
          />
        </div>

        {/* Select item quantities to split out */}
        <div className="space-y-2">
          <p className="text-xs font-medium text-fg-secondary">
            Pilih menu &amp; jumlah yang mau dibayar terpisah:
          </p>
          <div className="max-h-48 space-y-2 overflow-y-auto rounded-md border border-line bg-canvas p-3">
            {order.items.map((item) => {
              const chosen = selectedQty[item.id] || 0;
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-fg">
                      {item.productName}
                    </p>
                    <p className="font-mono text-[11px] text-fg-muted">
                      {formatIDR(item.unitPrice)} · tersedia {item.quantity}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={chosen <= 0}
                      onClick={() => adjustQty(item.id, item.quantity, -1)}
                      className="flex h-6 w-6 items-center justify-center rounded border border-line bg-surface text-fg disabled:opacity-35"
                    >
                      <Minus className="h-3 w-3" />
                    </button>
                    <span className="w-6 text-center font-mono font-semibold text-fg">
                      {chosen}
                    </span>
                    <button
                      type="button"
                      disabled={chosen >= item.quantity}
                      onClick={() => adjustQty(item.id, item.quantity, 1)}
                      className="flex h-6 w-6 items-center justify-center rounded border border-line bg-surface text-fg disabled:opacity-35"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Pay now vs keep unpaid */}
        <div className="grid grid-cols-2 gap-1 rounded-md border border-line bg-canvas p-1">
          <button
            type="button"
            onClick={() => setPayNow(true)}
            className={`rounded py-1.5 text-xs font-medium ${
              payNow ? "bg-fg text-canvas" : "text-fg-muted"
            }`}
          >
            Langsung Bayar
          </button>
          <button
            type="button"
            onClick={() => setPayNow(false)}
            className={`rounded py-1.5 text-xs font-medium ${
              !payNow ? "bg-amber-400 text-canvas" : "text-fg-muted"
            }`}
          >
            Pisah Saja (Belum Bayar)
          </button>
        </div>

        {payNow && (
          <>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { value: "CASH" as const, label: "Tunai", icon: Banknote },
                { value: "QRIS" as const, label: "QRIS", icon: QrCode },
                { value: "TRANSFER" as const, label: "Transfer", icon: Building2 },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = paymentMethod === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setPaymentMethod(opt.value)}
                    className={`flex flex-col items-center gap-1 rounded-md border py-2 text-xs font-medium ${
                      active
                        ? "border-fg bg-surface-elevated text-fg"
                        : "border-line bg-canvas text-fg-muted"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>

            {paymentMethod === "CASH" && splitSubtotal > 0 && (
              <div className="space-y-1.5 rounded-md border border-line bg-canvas p-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-fg-muted">Uang Diterima</span>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={cashTendered}
                    onChange={(e) => setCashTendered(e.target.value)}
                    placeholder={String(splitSubtotal)}
                    className="w-28 rounded border border-line bg-surface px-2 py-1 text-right font-mono text-xs text-fg focus:outline-none"
                  />
                </div>
                {parsedCash >= splitSubtotal && (
                  <div className="flex justify-between">
                    <span className="text-fg-muted">Kembalian</span>
                    <span className="font-mono font-semibold text-emerald-400">
                      {formatIDR(changeAmount)}
                    </span>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        <div className="flex items-baseline justify-between border-t border-line pt-3">
          <span className="text-sm font-medium text-fg-secondary">
            Total Tagihan Pisah
          </span>
          <span className="font-mono text-xl font-semibold text-fg">
            {formatIDR(splitSubtotal)}
          </span>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="admin-btn-secondary flex-1 py-2.5"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={submitting || splitSubtotal <= 0}
            className="admin-btn-primary flex-1 py-2.5"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{payNow ? "Bayar & Cetak Struk" : "Simpan Tagihan Pisah"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
