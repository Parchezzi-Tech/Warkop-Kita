"use client";

import React, { useEffect, useState } from "react";
import { Check, ChefHat, Printer, X } from "lucide-react";
import {
  formatDateTime,
  formatIDR,
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/format";
import {
  getSavedPaperSize,
  PaperSize,
  PrintableOrder,
  printKitchenTicket,
  printThermalReceipt,
  savePaperSize,
} from "@/lib/print";

export type ReceiptOrder = PrintableOrder;

interface ThermalReceiptModalProps {
  order: ReceiptOrder | null;
  cashReceived?: number | null;
  autoPrinted?: boolean;
  onClose: () => void;
}

export default function ThermalReceiptModal({
  order,
  cashReceived,
  autoPrinted = false,
  onClose,
}: ThermalReceiptModalProps) {
  const [paperSize, setPaperSize] = useState<PaperSize>("58mm");

  useEffect(() => {
    setPaperSize(getSavedPaperSize());
  }, []);

  function handlePaperChange(size: PaperSize) {
    setPaperSize(size);
    savePaperSize(size);
  }

  if (!order) return null;

  const discountAmount = order.discountAmount ?? 0;
  const subtotalAmount =
    order.subtotalAmount && order.subtotalAmount > 0
      ? order.subtotalAmount
      : order.totalAmount + discountAmount;

  const resolvedCashReceived =
    typeof cashReceived === "number" && cashReceived > 0
      ? cashReceived
      : order.cashReceived && order.cashReceived > 0
        ? order.cashReceived
        : null;

  const cashTarget =
    order.paymentMethod === "SPLIT"
      ? order.cashAmount || 0
      : order.totalAmount;

  const changeAmount =
    (order.paymentMethod === "CASH" || order.paymentMethod === "SPLIT") &&
    order.paymentStatus === "PAID" &&
    resolvedCashReceived !== null &&
    resolvedCashReceived >= cashTarget &&
    cashTarget > 0
      ? resolvedCashReceived - cashTarget
      : typeof order.changeAmount === "number" && order.changeAmount > 0
        ? order.changeAmount
        : null;

  const isSmall = paperSize === "58mm";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-lg border border-line-strong bg-surface p-5">
        {/* Header */}
        <div className="mb-4 flex items-center justify-between border-b border-line pb-3.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
              <Check className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-fg">
                {autoPrinted ? "Struk Dikirim ke Printer" : "Siap Cetak Struk"}
              </h2>
              <p className="text-xs text-fg-muted">
                {autoPrinted
                  ? "Cetak otomatis aktif — klik Cetak Ulang bila perlu."
                  : "Pilih ukuran kertas sesuai printer struk Anda."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-fg-muted hover:bg-surface-elevated hover:text-fg"
            aria-label="Tutup"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Paper Size Selector */}
        <div className="mb-4 grid grid-cols-2 gap-1 rounded-md border border-line bg-canvas p-1">
          <button
            type="button"
            onClick={() => handlePaperChange("58mm")}
            className={`rounded py-1.5 text-xs font-medium transition-colors ${
              isSmall
                ? "bg-surface-elevated text-fg"
                : "text-fg-muted hover:text-fg-secondary"
            }`}
          >
            Kertas Kecil (58mm)
          </button>
          <button
            type="button"
            onClick={() => handlePaperChange("80mm")}
            className={`rounded py-1.5 text-xs font-medium transition-colors ${
              !isSmall
                ? "bg-surface-elevated text-fg"
                : "text-fg-muted hover:text-fg-secondary"
            }`}
          >
            Kertas Besar (80mm)
          </button>
        </div>

        {/* High-Contrast Paper Preview */}
        <div
          style={{ backgroundColor: "#ffffff", color: "#111111" }}
          className={`mx-auto w-full rounded-md font-mono leading-snug shadow-md ${
            isSmall
              ? "max-w-[245px] p-4 text-[11px]"
              : "max-w-[310px] p-5 text-[12px]"
          }`}
        >
          <div
            style={{ borderBottom: "1px dashed #222222" }}
            className="pb-2.5 text-center"
          >
            <p
              style={{ color: "#000000" }}
              className="text-sm font-bold tracking-[0.14em] uppercase"
            >
              WARKOP KITA
            </p>
            <p style={{ color: "#444444" }} className="text-[10px]">
              Kopi Hangat &amp; Ruang Kumpul
            </p>
          </div>

          <div
            style={{ borderBottom: "1px dashed #222222", color: "#111111" }}
            className="my-2.5 space-y-0.5 pb-2.5 text-[10px]"
          >
            <div className="flex justify-between gap-2">
              <span>No.</span>
              <span className="text-right font-bold">{order.orderCode}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Waktu</span>
              <span className="text-right">
                {formatDateTime(order.createdAt)}
              </span>
            </div>
            {order.cashier?.name && (
              <div className="flex justify-between gap-2">
                <span>Kasir</span>
                <span className="text-right">{order.cashier.name}</span>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <span>Pembeli</span>
              <span className="text-right font-semibold">
                {order.customerName}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Layanan</span>
              <span className="text-right">
                {ORDER_TYPE_LABELS[order.orderType] || order.orderType}
                {order.tableOrAddress ? ` (${order.tableOrAddress})` : ""}
              </span>
            </div>
          </div>

          {/* Items */}
          <div
            style={{ borderBottom: "1px dashed #222222", color: "#111111" }}
            className="space-y-2 pb-2.5"
          >
            {order.items.map((item) => {
              const addonList = Array.isArray(item.addons)
                ? (item.addons as Array<{ name: string; price: number }>)
                : [];
              return (
                <div key={item.id}>
                  <p
                    style={{ color: "#000000" }}
                    className="font-bold leading-tight"
                  >
                    {item.productName}
                  </p>
                  {item.variant && (
                    <p style={{ color: "#444444" }} className="text-[10px]">
                      {item.variant}
                    </p>
                  )}
                  {addonList.length > 0 && (
                    <p style={{ color: "#444444" }} className="text-[10px]">
                      + {addonList.map((a) => `${a.name} (${formatIDR(a.price)})`).join(", ")}
                    </p>
                  )}
                  <div className="flex justify-between gap-2 text-[10px]">
                    <span>
                      {item.quantity} x {formatIDR(item.unitPrice)}
                    </span>
                    <span className="shrink-0 font-semibold">
                      {formatIDR(item.subtotal)}
                    </span>
                  </div>
                  {item.notes && (
                    <p style={{ color: "#333333" }} className="text-[10px] italic">
                      * {item.notes}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {/* Totals */}
          <div
            style={{ borderBottom: "1px dashed #222222", color: "#111111" }}
            className="mt-2.5 space-y-1 pb-2.5"
          >
            {discountAmount > 0 && (
              <>
                <div className="flex justify-between text-[10px]">
                  <span>Subtotal</span>
                  <span>{formatIDR(subtotalAmount)}</span>
                </div>
                <div className="flex justify-between text-[10px]">
                  <span>
                    {order.promoName ||
                      `Diskon${order.discountType === "PERCENT" ? ` (${order.discountValue}%)` : ""}`}
                  </span>
                  <span>-{formatIDR(discountAmount)}</span>
                </div>
              </>
            )}
            <div
              style={{ color: "#000000" }}
              className="flex justify-between text-xs font-bold"
            >
              <span>TOTAL</span>
              <span>{formatIDR(order.totalAmount)}</span>
            </div>
            <div className="flex justify-between text-[10px]">
              <span>Status</span>
              <span className="font-semibold">
                {PAYMENT_STATUS_LABELS[order.paymentStatus] ||
                  order.paymentStatus}
              </span>
            </div>
            {order.paymentStatus === "PAID" && (
              <div className="flex justify-between text-[10px]">
                <span>Bayar</span>
                <span className="font-semibold">
                  {PAYMENT_METHOD_LABELS[order.paymentMethod] ||
                    order.paymentMethod}
                </span>
              </div>
            )}
            {order.paymentStatus === "PAID" &&
              order.paymentMethod === "SPLIT" && (
                <>
                  <div className="flex justify-between text-[10px]">
                    <span>• Tunai</span>
                    <span>{formatIDR(order.cashAmount || 0)}</span>
                  </div>
                  <div className="flex justify-between text-[10px]">
                    <span>• {order.nonCashMethod || "QRIS"}</span>
                    <span>{formatIDR(order.nonCashAmount || 0)}</span>
                  </div>
                </>
              )}
            {changeAmount !== null && resolvedCashReceived !== null && (
              <>
                <div className="flex justify-between text-[10px]">
                  <span>Diterima</span>
                  <span>{formatIDR(resolvedCashReceived)}</span>
                </div>
                <div className="flex justify-between text-[10px] font-bold">
                  <span>Kembali</span>
                  <span>{formatIDR(changeAmount)}</span>
                </div>
              </>
            )}
            {order.customer && (
              <div className="flex justify-between pt-1 text-[10px]">
                <span>Member ({order.customer.phone})</span>
                <span className="font-semibold">
                  Stamp {order.customer.stamps}/10
                </span>
              </div>
            )}
            {order.notes && (
              <p style={{ color: "#333333" }} className="pt-1 text-[10px] italic">
                Catatan: {order.notes}
              </p>
            )}
          </div>

          <div
            style={{ color: "#222222" }}
            className="mt-2.5 text-center text-[10px]"
          >
            <p style={{ color: "#000000" }} className="font-bold">
              Terima kasih sudah mampir
            </p>
            <p>Warkop Kita</p>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => printThermalReceipt(order, paperSize, cashReceived)}
            className="admin-btn-primary flex-1 py-2.5"
          >
            <Printer className="h-4 w-4" />
            <span>{autoPrinted ? `Cetak Ulang (${paperSize})` : `Cetak (${paperSize})`}</span>
          </button>
          <button
            type="button"
            onClick={() => printKitchenTicket(order, paperSize)}
            className="admin-btn-secondary py-2.5"
            title="Cetak tiket dapur tanpa harga"
          >
            <ChefHat className="h-4 w-4" />
            <span>Tiket Dapur</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="admin-btn-secondary py-2.5"
          >
            <span>Tutup</span>
          </button>
        </div>
      </div>
    </div>
  );
}
