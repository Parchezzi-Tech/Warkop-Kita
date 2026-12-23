"use client";

import {
  formatDateTime,
  formatIDR,
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from "./format";

export type PaperSize = "58mm" | "80mm";

const PAPER_STORAGE_KEY = "warkop_kita_receipt_paper";
const AUTOPRINT_STORAGE_KEY = "warkop_kita_autoprint";

export interface PrintableOrder {
  id: string;
  orderCode: string;
  customerName: string;
  tableOrAddress: string | null;
  orderType: string;
  subtotalAmount?: number;
  discountType?: string;
  discountValue?: number;
  discountAmount?: number;
  promoName?: string | null;
  totalAmount: number;
  paymentMethod: string;
  cashReceived?: number;
  changeAmount?: number;
  cashAmount?: number;
  nonCashAmount?: number;
  nonCashMethod?: string | null;
  stampsEarned?: number;
  stampsRedeemed?: number;
  paymentStatus: string;
  notes: string | null;
  createdAt: string;
  cashier?: { name: string } | null;
  customer?: { name: string; phone: string; stamps: number } | null;
  items: Array<{
    id: string;
    productName: string;
    variant: string | null;
    addons?: Array<{ name: string; price: number }> | unknown;
    quantity: number;
    unitPrice: number;
    subtotal: number;
    notes: string | null;
  }>;
}

export interface PrintableClosing {
  id?: string;
  openingCash: number;
  cashSales: number;
  qrisSales: number;
  transferSales: number;
  totalSales: number;
  totalDiscount: number;
  cashExpenses: number;
  otherExpenses: number;
  expectedCash: number;
  actualCash: number;
  difference: number;
  ordersCount: number;
  notes?: string | null;
  periodStart: string;
  closedAt: string;
  closedBy?: { name: string } | null;
}

export function getSavedPaperSize(): PaperSize {
  if (typeof window === "undefined") return "58mm";
  try {
    const saved = window.localStorage.getItem(PAPER_STORAGE_KEY);
    return saved === "80mm" ? "80mm" : "58mm";
  } catch {
    return "58mm";
  }
}

export function savePaperSize(size: PaperSize): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PAPER_STORAGE_KEY, size);
  } catch {
    // ignore
  }
}

export function getAutoPrintSetting(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const saved = window.localStorage.getItem(AUTOPRINT_STORAGE_KEY);
    return saved === null ? true : saved === "true";
  } catch {
    return true;
  }
}

export function saveAutoPrintSetting(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(AUTOPRINT_STORAGE_KEY, String(enabled));
  } catch {
    // ignore
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function printHtmlInHiddenIframe(html: string): void {
  if (typeof document === "undefined") return;
  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.setAttribute("aria-hidden", "true");
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  const win = iframe.contentWindow;
  const cleanup = () => {
    if (document.body.contains(iframe)) {
      document.body.removeChild(iframe);
    }
  };

  win.onafterprint = cleanup;
  setTimeout(() => {
    win.focus();
    win.print();
    setTimeout(cleanup, 60000);
  }, 150);
}

function baseReceiptStyles(paperSize: PaperSize): string {
  const isSmall = paperSize === "58mm";
  const contentWidth = isSmall ? "48mm" : "72mm";
  const baseFont = isSmall ? "10px" : "11.5px";
  const titleFont = isSmall ? "13px" : "15px";

  return `
    @page { size: ${paperSize} auto; margin: 0; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      background: #ffffff;
      color: #000000;
      font-family: "Courier New", Courier, monospace;
      font-size: ${baseFont};
      line-height: 1.35;
      width: ${contentWidth};
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .receipt { width: ${contentWidth}; padding: 3mm 2mm 10mm 2mm; }
    .center { text-align: center; }
    .bold { font-weight: 700; }
    .title { font-size: ${titleFont}; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; }
    .subtitle { font-size: ${isSmall ? "9px" : "10px"}; margin-top: 2px; }
    .divider { border-top: 1px dashed #000000; margin: 6px 0; }
    .row { display: flex; justify-content: space-between; align-items: flex-start; gap: 6px; margin: 2px 0; }
    .row > span:last-child { text-align: right; white-space: nowrap; }
    .item { margin: 5px 0; }
    .item-name { font-weight: 700; word-break: break-word; }
    .muted { font-size: ${isSmall ? "9px" : "10px"}; }
    .note { font-size: ${isSmall ? "9px" : "10px"}; font-style: italic; }
    .total-row { display: flex; justify-content: space-between; font-size: ${isSmall ? "12px" : "13px"}; font-weight: 700; margin: 4px 0; }
    .footer { margin-top: 6px; text-align: center; font-size: ${isSmall ? "9px" : "10px"}; }
  `;
}

export function printThermalReceipt(
  order: PrintableOrder,
  paperSize: PaperSize = getSavedPaperSize(),
  cashReceived?: number | null
): void {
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

  const serviceLabel = `${ORDER_TYPE_LABELS[order.orderType] || order.orderType}${
    order.tableOrAddress ? ` (${order.tableOrAddress})` : ""
  }`;

  const discountAmount = order.discountAmount ?? 0;
  const subtotalAmount =
    order.subtotalAmount && order.subtotalAmount > 0
      ? order.subtotalAmount
      : order.totalAmount + discountAmount;

  const itemsHtml = order.items
    .map((item) => {
      const addonList = Array.isArray(item.addons)
        ? (item.addons as Array<{ name: string; price: number }>)
        : [];
      const addonsHtml =
        addonList.length > 0
          ? `<div class="muted">+ ${escapeHtml(addonList.map((a) => `${a.name} (${formatIDR(a.price)})`).join(", "))}</div>`
          : "";
      return `
      <div class="item">
        <div class="item-name">${escapeHtml(item.productName)}</div>
        ${item.variant ? `<div class="muted">${escapeHtml(item.variant)}</div>` : ""}
        ${addonsHtml}
        <div class="row">
          <span>${item.quantity} x ${escapeHtml(formatIDR(item.unitPrice))}</span>
          <span class="bold">${escapeHtml(formatIDR(item.subtotal))}</span>
        </div>
        ${item.notes ? `<div class="note">* ${escapeHtml(item.notes)}</div>` : ""}
      </div>
    `;
    })
    .join("");

  const discountHtml =
    discountAmount > 0
      ? `
      <div class="row"><span>Subtotal</span><span>${escapeHtml(formatIDR(subtotalAmount))}</span></div>
      <div class="row"><span>${escapeHtml(order.promoName || `Diskon${order.discountType === "PERCENT" ? ` (${order.discountValue}%)` : ""}`)}</span><span>-${escapeHtml(formatIDR(discountAmount))}</span></div>
    `
      : "";

  const splitHtml =
    order.paymentStatus === "PAID" && order.paymentMethod === "SPLIT"
      ? `
      <div class="row"><span>Bayar Tunai</span><span>${escapeHtml(formatIDR(order.cashAmount || 0))}</span></div>
      <div class="row"><span>Bayar ${escapeHtml(order.nonCashMethod || "QRIS")}</span><span>${escapeHtml(formatIDR(order.nonCashAmount || 0))}</span></div>
    `
      : "";

  const cashHtml =
    changeAmount !== null && resolvedCashReceived !== null
      ? `
      <div class="row"><span>Uang Diterima</span><span>${escapeHtml(formatIDR(resolvedCashReceived))}</span></div>
      <div class="row bold"><span>Kembalian</span><span>${escapeHtml(formatIDR(changeAmount))}</span></div>
    `
      : "";

  const customerStampHtml = order.customer
    ? `<div class="divider"></div><div class="row muted"><span>Member (${escapeHtml(order.customer.phone)})</span><span class="bold">Stamp: ${order.customer.stamps}/10</span></div>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Struk ${escapeHtml(order.orderCode)}</title>
  <style>${baseReceiptStyles(paperSize)}</style>
</head>
<body>
  <div class="receipt">
    <div class="center">
      <div class="title">WARKOP KITA</div>
      <div class="subtitle">Kopi Hangat &amp; Ruang Kumpul</div>
    </div>
    <div class="divider"></div>
    <div class="row"><span>No. Struk</span><span class="bold">${escapeHtml(order.orderCode)}</span></div>
    <div class="row"><span>Waktu</span><span>${escapeHtml(formatDateTime(order.createdAt))}</span></div>
    ${order.cashier?.name ? `<div class="row"><span>Kasir</span><span>${escapeHtml(order.cashier.name)}</span></div>` : ""}
    <div class="row"><span>Pembeli</span><span class="bold">${escapeHtml(order.customerName)}</span></div>
    <div class="row"><span>Layanan</span><span>${escapeHtml(serviceLabel)}</span></div>
    <div class="divider"></div>
    ${itemsHtml}
    <div class="divider"></div>
    ${discountHtml}
    <div class="total-row">
      <span>TOTAL</span>
      <span>${escapeHtml(formatIDR(order.totalAmount))}</span>
    </div>
    <div class="row">
      <span>Status</span>
      <span class="bold">${escapeHtml(PAYMENT_STATUS_LABELS[order.paymentStatus] || order.paymentStatus)}</span>
    </div>
    ${
      order.paymentStatus === "PAID"
        ? `<div class="row"><span>Pembayaran</span><span class="bold">${escapeHtml(PAYMENT_METHOD_LABELS[order.paymentMethod] || order.paymentMethod)}</span></div>`
        : ""
    }
    ${splitHtml}
    ${cashHtml}
    ${customerStampHtml}
    ${order.notes ? `<div class="note" style="margin-top:4px;">Catatan: ${escapeHtml(order.notes)}</div>` : ""}
    <div class="divider"></div>
    <div class="footer">
      <div class="bold">Terima kasih sudah mampir</div>
      <div>Warkop Kita</div>
    </div>
  </div>
</body>
</html>`;

  printHtmlInHiddenIframe(html);
}

export function printShiftClosingReport(
  closing: PrintableClosing,
  paperSize: PaperSize = getSavedPaperSize()
): void {
  const diffLabel =
    closing.difference === 0
      ? "PAS"
      : closing.difference > 0
        ? `LEBIH +${formatIDR(closing.difference)}`
        : `KURANG ${formatIDR(closing.difference)}`;

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Laporan Tutup Kasir</title>
  <style>${baseReceiptStyles(paperSize)}</style>
</head>
<body>
  <div class="receipt">
    <div class="center">
      <div class="title">WARKOP KITA</div>
      <div class="subtitle bold">LAPORAN TUTUP KASIR</div>
    </div>
    <div class="divider"></div>
    <div class="row"><span>Mulai</span><span>${escapeHtml(formatDateTime(closing.periodStart))}</span></div>
    <div class="row"><span>Tutup</span><span>${escapeHtml(formatDateTime(closing.closedAt))}</span></div>
    ${closing.closedBy?.name ? `<div class="row"><span>Petugas</span><span>${escapeHtml(closing.closedBy.name)}</span></div>` : ""}
    <div class="row"><span>Jumlah Pesanan</span><span class="bold">${closing.ordersCount}</span></div>
    <div class="divider"></div>
    <div class="row"><span>Penjualan Tunai</span><span>${escapeHtml(formatIDR(closing.cashSales))}</span></div>
    <div class="row"><span>Penjualan QRIS</span><span>${escapeHtml(formatIDR(closing.qrisSales))}</span></div>
    <div class="row"><span>Penjualan Transfer</span><span>${escapeHtml(formatIDR(closing.transferSales))}</span></div>
    <div class="row"><span>Total Diskon</span><span>-${escapeHtml(formatIDR(closing.totalDiscount))}</span></div>
    <div class="total-row"><span>TOTAL OMZET</span><span>${escapeHtml(formatIDR(closing.totalSales))}</span></div>
    <div class="divider"></div>
    <div class="row"><span>Modal Awal Laci</span><span>${escapeHtml(formatIDR(closing.openingCash))}</span></div>
    <div class="row"><span>Pengeluaran Laci</span><span>-${escapeHtml(formatIDR(closing.cashExpenses))}</span></div>
    <div class="row"><span>Pengeluaran Transfer</span><span>-${escapeHtml(formatIDR(closing.otherExpenses))}</span></div>
    <div class="divider"></div>
    <div class="row bold"><span>Kas Seharusnya</span><span>${escapeHtml(formatIDR(closing.expectedCash))}</span></div>
    <div class="row bold"><span>Uang Fisik Laci</span><span>${escapeHtml(formatIDR(closing.actualCash))}</span></div>
    <div class="total-row"><span>SELISIH</span><span>${escapeHtml(diffLabel)}</span></div>
    ${closing.notes ? `<div class="divider"></div><div class="note">Catatan: ${escapeHtml(closing.notes)}</div>` : ""}
    <div class="divider"></div>
    <div class="footer">
      <div>Simpan sebagai arsip harian</div>
      <div class="bold">Warkop Kita</div>
    </div>
  </div>
</body>
</html>`;

  printHtmlInHiddenIframe(html);
}

/**
 * Mencetak Tiket Dapur / Barista (58mm/80mm) TANPA harga — font besar agar cepat dibaca saat ramai.
 */
export function printKitchenTicket(
  order: PrintableOrder,
  paperSize: PaperSize = getSavedPaperSize()
): void {
  const isSmall = paperSize === "58mm";
  const contentWidth = isSmall ? "48mm" : "72mm";

  const serviceLabel = `${ORDER_TYPE_LABELS[order.orderType] || order.orderType}${
    order.tableOrAddress ? ` — ${order.tableOrAddress}` : ""
  }`;

  const itemsHtml = order.items
    .map((item) => {
      const addonList = Array.isArray(item.addons)
        ? (item.addons as Array<{ name: string; price: number }>)
        : [];
      return `
      <div class="k-item">
        <div class="k-title">${item.quantity}x ${escapeHtml(item.productName)}</div>
        ${item.variant ? `<div class="k-variant">Pilihan: ${escapeHtml(item.variant)}</div>` : ""}
        ${addonList.length > 0 ? `<div class="k-variant">Tambahan: ${escapeHtml(addonList.map((a) => a.name).join(", "))}</div>` : ""}
        ${item.notes ? `<div class="k-note">CATATAN: ${escapeHtml(item.notes)}</div>` : ""}
      </div>
    `;
    })
    .join("");

  const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Tiket Dapur ${escapeHtml(order.orderCode)}</title>
  <style>
    @page { size: ${paperSize} auto; margin: 0; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      background: #ffffff;
      color: #000000;
      font-family: "Courier New", Courier, monospace;
      width: ${contentWidth};
      line-height: 1.3;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .ticket { width: ${contentWidth}; padding: 3mm 2mm 10mm 2mm; }
    .banner {
      text-align: center;
      font-size: ${isSmall ? "13px" : "15px"};
      font-weight: 700;
      border-top: 2px solid #000;
      border-bottom: 2px solid #000;
      padding: 4px 0;
      letter-spacing: 1px;
    }
    .meta {
      margin: 6px 0;
      font-size: ${isSmall ? "11px" : "12px"};
    }
    .meta-strong {
      font-size: ${isSmall ? "13px" : "14px"};
      font-weight: 700;
      margin-top: 2px;
    }
    .divider { border-top: 1px dashed #000; margin: 6px 0; }
    .k-item { margin: 7px 0; padding-bottom: 5px; border-bottom: 1px dotted #000; }
    .k-title { font-size: ${isSmall ? "13px" : "15px"}; font-weight: 700; }
    .k-variant { font-size: ${isSmall ? "11px" : "12px"}; margin-top: 2px; }
    .k-note {
      font-size: ${isSmall ? "11px" : "12px"};
      font-weight: 700;
      margin-top: 3px;
      padding: 2px 4px;
      border: 1px solid #000;
    }
    .order-note {
      margin-top: 6px;
      font-size: ${isSmall ? "11px" : "12px"};
      font-weight: 700;
    }
  </style>
</head>
<body>
  <div class="ticket">
    <div class="banner">TIKET DAPUR / BARISTA</div>
    <div class="meta">
      <div>${escapeHtml(order.orderCode)} · ${escapeHtml(formatDateTime(order.createdAt))}</div>
      <div class="meta-strong">${escapeHtml(serviceLabel)}</div>
      <div>Pembeli: <strong>${escapeHtml(order.customerName)}</strong></div>
    </div>
    <div class="divider"></div>
    ${itemsHtml}
    ${order.notes ? `<div class="order-note">NOTE PESANAN: ${escapeHtml(order.notes)}</div>` : ""}
  </div>
</body>
</html>`;

  printHtmlInHiddenIframe(html);
}

/**
 * Membuat tautan WhatsApp 1-klik berisi ringkasan laporan Tutup Kasir untuk Pemilik.
 */
export function buildShiftClosingWhatsAppUrl(
  closing: PrintableClosing,
  ownerPhone: string,
  storeName = "Warkop Kita"
): string {
  const cleanPhone = (ownerPhone || "").replace(/[^0-9]/g, "");
  const normalizedPhone = cleanPhone.startsWith("0")
    ? `62${cleanPhone.slice(1)}`
    : cleanPhone;

  const statusEmoji =
    closing.difference === 0
      ? "✅ PAS (Sesuai)"
      : closing.difference > 0
        ? `ℹ️ LEBIH +${formatIDR(closing.difference)}`
        : `⚠️ KURANG ${formatIDR(closing.difference)}`;

  const lines = [
    `*LAPORAN TUTUP KASIR — ${storeName.toUpperCase()}*`,
    `Periode: ${formatDateTime(closing.periodStart)} s/d ${formatDateTime(closing.closedAt)}`,
    `Petugas: ${closing.closedBy?.name || "Kasir"}`,
    `Jumlah Transaksi Lunas: ${closing.ordersCount}`,
    ``,
    `*RINCIAN PENJUALAN*`,
    `• Tunai: ${formatIDR(closing.cashSales)}`,
    `• QRIS: ${formatIDR(closing.qrisSales)}`,
    `• Transfer: ${formatIDR(closing.transferSales)}`,
    ...(closing.totalDiscount > 0
      ? [`• Total Diskon: -${formatIDR(closing.totalDiscount)}`]
      : []),
    `*Total Omzet Shift: ${formatIDR(closing.totalSales)}*`,
    ``,
    `*REKAP LACI & PENGELUARAN*`,
    `• Modal Awal Laci: ${formatIDR(closing.openingCash)}`,
    `• Pengeluaran Laci Tunai: -${formatIDR(closing.cashExpenses)}`,
    ...(closing.otherExpenses > 0
      ? [`• Pengeluaran Transfer: -${formatIDR(closing.otherExpenses)}`]
      : []),
    `• Kas Seharusnya: ${formatIDR(closing.expectedCash)}`,
    `• Uang Fisik di Laci: ${formatIDR(closing.actualCash)}`,
    `*Selisih Laci: ${statusEmoji}*`,
    ...(closing.notes ? [``, `Catatan: ${closing.notes}`] : []),
  ];

  const text = encodeURIComponent(lines.join("\n"));
  return normalizedPhone
    ? `https://wa.me/${normalizedPhone}?text=${text}`
    : `https://wa.me/?text=${text}`;
}
