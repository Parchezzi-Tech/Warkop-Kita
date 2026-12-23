"use client";

import React, { useMemo, useState } from "react";
import { Banknote, Building2, Layers, Loader2, QrCode, X } from "lucide-react";
import { formatIDR, ORDER_TYPE_LABELS } from "@/lib/format";
import { PrintableOrder } from "@/lib/print";

interface SettleBillModalProps {
  order: PrintableOrder | null;
  onClose: () => void;
  onSettled: (settledOrder: PrintableOrder, cashReceived: number | null) => void;
}

export default function SettleBillModal({
  order,
  onClose,
  onSettled,
}: SettleBillModalProps) {
  const [paymentMethod, setPaymentMethod] = useState<
    "CASH" | "QRIS" | "TRANSFER" | "SPLIT"
  >("CASH");
  const [splitCashInput, setSplitCashInput] = useState<string>("");
  const [splitNonCashMethod, setSplitNonCashMethod] = useState<
    "QRIS" | "TRANSFER"
  >("QRIS");
  const [discountType, setDiscountType] = useState<"NONE" | "FIXED" | "PERCENT">(
    (order?.discountType as "NONE" | "FIXED" | "PERCENT") || "NONE"
  );
  const [discountValue, setDiscountValue] = useState<string>(
    order?.discountValue ? String(order.discountValue) : ""
  );
  const [cashTendered, setCashTendered] = useState<string>("");
  const [markCompleted, setMarkCompleted] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const subtotal = useMemo(() => {
    if (!order) return 0;
    return order.subtotalAmount && order.subtotalAmount > 0
      ? order.subtotalAmount
      : order.items.reduce((sum, i) => sum + i.subtotal, 0);
  }, [order]);

  const parsedDiscount = Math.max(0, Number(discountValue) || 0);
  const discountAmount = useMemo(() => {
    if (discountType === "NONE" || parsedDiscount <= 0) return 0;
    if (discountType === "PERCENT") {
      return Math.min(
        subtotal,
        Math.round((subtotal * Math.min(parsedDiscount, 100)) / 100)
      );
    }
    return Math.min(subtotal, parsedDiscount);
  }, [subtotal, discountType, parsedDiscount]);

  const finalTotal = Math.max(0, subtotal - discountAmount);
  const splitCashAmount = Math.min(
    Math.max(Number(splitCashInput) || 0, 0),
    finalTotal
  );
  const splitNonCashAmount = Math.max(0, finalTotal - splitCashAmount);

  const parsedCash = Number(cashTendered) || 0;
  const changeAmount =
    paymentMethod === "CASH" && parsedCash >= finalTotal
      ? parsedCash - finalTotal
      : 0;

  if (!order) return null;

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (!order) return;
    if (paymentMethod === "SPLIT" && (splitCashAmount <= 0 || splitNonCashAmount <= 0)) {
      setError("Masukkan nominal porsi tunai yang lebih besar dari Rp 0 dan lebih kecil dari total tagihan.");
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch(`/api/admin/orders/${order.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentStatus: "PAID",
          paymentMethod,
          cashReceived:
            paymentMethod === "CASH"
              ? parsedCash >= finalTotal
                ? parsedCash
                : finalTotal
              : paymentMethod === "SPLIT"
                ? splitCashAmount
                : 0,
          cashAmount:
            paymentMethod === "SPLIT"
              ? splitCashAmount
              : paymentMethod === "CASH"
                ? finalTotal
                : 0,
          nonCashAmount:
            paymentMethod === "SPLIT"
              ? splitNonCashAmount
              : paymentMethod === "CASH"
                ? 0
                : finalTotal,
          nonCashMethod:
            paymentMethod === "SPLIT"
              ? splitNonCashMethod
              : paymentMethod === "QRIS" || paymentMethod === "TRANSFER"
                ? paymentMethod
                : null,
          discountType,
          discountValue: discountType === "NONE" ? 0 : parsedDiscount,
          ...(markCompleted ? { orderStatus: "COMPLETED" } : {}),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal melunasi tagihan.");
      }

      onSettled(
        data.order,
        paymentMethod === "CASH" && parsedCash >= finalTotal ? parsedCash : null
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal melunasi tagihan.");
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
          <div>
            <h2 className="text-base font-semibold text-fg">
              Lunasi Tagihan Meja
            </h2>
            <p className="mt-0.5 text-xs text-fg-muted">
              {order.orderCode} · {order.customerName} (
              {ORDER_TYPE_LABELS[order.orderType] || order.orderType}
              {order.tableOrAddress ? ` · ${order.tableOrAddress}` : ""})
            </p>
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

        {/* Item summary */}
        <div className="max-h-36 space-y-1 overflow-y-auto rounded-md border border-line bg-canvas p-3 text-xs">
          {order.items.map((item) => (
            <div key={item.id} className="flex justify-between gap-2">
              <span className="truncate text-fg-secondary">
                {item.quantity}× {item.productName}
              </span>
              <span className="shrink-0 font-mono text-fg">
                {formatIDR(item.subtotal)}
              </span>
            </div>
          ))}
        </div>

        {/* Simple Discount */}
        <div className="space-y-2">
          <p className="text-xs font-medium text-fg-secondary">
            Diskon (opsional)
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            {[
              { key: "NONE" as const, label: "Tidak Ada" },
              { key: "FIXED" as const, label: "Potongan Rp" },
              { key: "PERCENT" as const, label: "Persen %" },
            ].map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  setDiscountType(opt.key);
                  if (opt.key === "NONE") setDiscountValue("");
                }}
                className={`rounded-md border py-1.5 text-xs font-medium transition-colors ${
                  discountType === opt.key
                    ? "border-fg bg-surface-elevated text-fg"
                    : "border-line bg-canvas text-fg-muted hover:text-fg-secondary"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {discountType !== "NONE" && (
            <input
              type="number"
              min={0}
              max={discountType === "PERCENT" ? 100 : subtotal}
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              placeholder={
                discountType === "PERCENT"
                  ? "Masukkan persen (cth: 10)"
                  : "Masukkan potongan Rp (cth: 5000)"
              }
              className="admin-input py-1.5 font-mono text-xs"
            />
          )}
        </div>

        {/* Payment Method */}
        <div className="space-y-2">
          <p className="text-xs font-medium text-fg-secondary">
            Cara Pembayaran
          </p>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {[
              { value: "CASH" as const, label: "Tunai", icon: Banknote },
              { value: "QRIS" as const, label: "QRIS", icon: QrCode },
              { value: "TRANSFER" as const, label: "Transfer", icon: Building2 },
              { value: "SPLIT" as const, label: "Campuran", icon: Layers },
            ].map((opt) => {
              const Icon = opt.icon;
              const active = paymentMethod === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setPaymentMethod(opt.value)}
                  className={`flex flex-col items-center gap-1 rounded-md border py-2 text-[11px] font-medium transition-colors ${
                    active
                      ? "border-fg bg-surface-elevated text-fg"
                      : "border-line bg-canvas text-fg-muted hover:text-fg-secondary"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Cash Tendered */}
        {paymentMethod === "CASH" && (
          <div className="space-y-2 rounded-md border border-line bg-canvas p-3">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs text-fg-muted">Uang Diterima</label>
              <input
                type="number"
                min={0}
                step={1000}
                value={cashTendered}
                onChange={(e) => setCashTendered(e.target.value)}
                placeholder={String(finalTotal)}
                className="w-32 rounded border border-line bg-surface px-2.5 py-1 text-right font-mono text-xs text-fg focus:border-fg-secondary focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: "Uang Pas", val: finalTotal },
                { label: "20rb", val: 20000 },
                { label: "50rb", val: 50000 },
                { label: "100rb", val: 100000 },
                { label: "200rb", val: 200000 },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => setCashTendered(String(p.val))}
                  className="rounded border border-line bg-surface px-2 py-0.5 text-[11px] text-fg-secondary hover:text-fg"
                >
                  {p.label}
                </button>
              ))}
            </div>
            {parsedCash >= finalTotal && (
              <div className="flex justify-between text-xs">
                <span className="text-fg-muted">Kembalian</span>
                <span className="font-mono font-semibold text-emerald-400">
                  {formatIDR(changeAmount)}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Split Payment */}
        {paymentMethod === "SPLIT" && (
          <div className="space-y-2.5 rounded-md border border-line bg-canvas p-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <label className="text-fg-muted">Bayar Tunai (Rp)</label>
              <input
                type="number"
                min={0}
                max={finalTotal}
                step={1000}
                value={splitCashInput}
                onChange={(e) => setSplitCashInput(e.target.value)}
                placeholder="cth: 50000"
                className="w-32 rounded border border-line bg-surface px-2.5 py-1 text-right font-mono text-xs text-fg focus:outline-none"
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-fg-muted">Sisa Non-Tunai</span>
              <span className="font-mono font-semibold text-sky-300">
                {formatIDR(splitNonCashAmount)}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(["QRIS", "TRANSFER"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setSplitNonCashMethod(m)}
                  className={`rounded border py-1 text-[11px] font-medium ${
                    splitNonCashMethod === m
                      ? "border-fg bg-surface-elevated text-fg"
                      : "border-line bg-surface text-fg-muted"
                  }`}
                >
                  Sisa via {m}
                </button>
              ))}
            </div>
          </div>
        )}

        <label className="flex items-center gap-2 text-xs text-fg-secondary">
          <input
            type="checkbox"
            checked={markCompleted}
            onChange={(e) => setMarkCompleted(e.target.checked)}
            className="h-4 w-4 accent-white"
          />
          <span>Sekaligus tandai pesanan sebagai Selesai</span>
        </label>

        {/* Totals */}
        <div className="space-y-1 border-t border-line pt-3">
          {discountAmount > 0 && (
            <div className="flex justify-between text-xs text-fg-muted">
              <span>Diskon</span>
              <span className="font-mono">-{formatIDR(discountAmount)}</span>
            </div>
          )}
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-medium text-fg-secondary">
              Total Bayar
            </span>
            <span className="font-mono text-xl font-semibold text-fg">
              {formatIDR(finalTotal)}
            </span>
          </div>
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
            disabled={submitting}
            className="admin-btn-primary flex-1 py-2.5"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Lunasi &amp; Cetak Struk</span>
          </button>
        </div>
      </form>
    </div>
  );
}
