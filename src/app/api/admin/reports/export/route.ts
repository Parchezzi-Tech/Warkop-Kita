import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { prisma } from "@/lib/prisma";
import {
  formatDateTime,
  ORDER_STATUS_META,
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/format";

const IDR_FORMAT = '"Rp "#,##0';

const RANGE_LABELS: Record<string, string> = {
  today: "Hari Ini",
  "7d": "7 Hari Terakhir",
  "30d": "30 Hari Terakhir",
  month: "Bulan Ini",
};

function resolveStartDate(range: string): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  if (range === "7d") d.setDate(d.getDate() - 6);
  else if (range === "30d") d.setDate(d.getDate() - 29);
  else if (range === "month") d.setDate(1);
  return d;
}

const THIN_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: "thin", color: { argb: "FFD4D4D8" } },
  left: { style: "thin", color: { argb: "FFD4D4D8" } },
  bottom: { style: "thin", color: { argb: "FFD4D4D8" } },
  right: { style: "thin", color: { argb: "FFD4D4D8" } },
};

function styleHeaderRow(row: ExcelJS.Row) {
  row.height = 24;
  row.eachCell((cell) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF18181B" },
    };
    cell.font = {
      name: "Calibri",
      size: 11,
      bold: true,
      color: { argb: "FFFFFFFF" },
    };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = {
      top: { style: "thin", color: { argb: "FF18181B" } },
      bottom: { style: "medium", color: { argb: "FF18181B" } },
      left: { style: "thin", color: { argb: "FF27272A" } },
      right: { style: "thin", color: { argb: "FF27272A" } },
    };
  });
}

function styleTotalRow(row: ExcelJS.Row) {
  row.height = 24;
  row.eachCell((cell) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFF4F4F5" },
    };
    cell.font = {
      name: "Calibri",
      size: 11,
      bold: true,
      color: { argb: "FF111827" },
    };
    cell.border = {
      top: { style: "medium", color: { argb: "FF18181B" } },
      bottom: { style: "double", color: { argb: "FF18181B" } },
      left: { style: "thin", color: { argb: "FFD4D4D8" } },
      right: { style: "thin", color: { argb: "FFD4D4D8" } },
    };
    cell.alignment = { vertical: "middle" };
  });
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const range = searchParams.get("range") || "7d";
    const startDate = resolveStartDate(range);
    const rangeLabel = RANGE_LABELS[range] || "7 Hari Terakhir";

    const [orders, expenses] = await Promise.all([
      prisma.order.findMany({
        where: { createdAt: { gte: startDate } },
        include: {
          cashier: { select: { name: true } },
          items: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.expense.findMany({
        where: { createdAt: { gte: startDate } },
        include: { recordedBy: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    let validOrdersCount = 0;
    let grossSales = 0;
    let totalDiscount = 0;
    let netSales = 0;
    let totalCogs = 0;
    let cashSales = 0;
    let qrisSales = 0;
    let transferSales = 0;
    let unpaidAmount = 0;

    const menuMap = new Map<
      string,
      { name: string; quantity: number; revenue: number; cost: number; profit: number }
    >();

    for (const o of orders) {
      if (o.orderStatus === "CANCELLED") continue;
      validOrdersCount += 1;
      const sub =
        o.subtotalAmount > 0 ? o.subtotalAmount : o.totalAmount + o.discountAmount;
      grossSales += sub;
      totalDiscount += o.discountAmount;
      netSales += o.totalAmount;

      if (o.paymentStatus === "UNPAID") unpaidAmount += o.totalAmount;
      else if (o.paymentMethod === "CASH") cashSales += o.totalAmount;
      else if (o.paymentMethod === "QRIS") qrisSales += o.totalAmount;
      else if (o.paymentMethod === "SPLIT") {
        cashSales += o.cashAmount;
        if (o.nonCashMethod === "TRANSFER") transferSales += o.nonCashAmount;
        else qrisSales += o.nonCashAmount;
      } else transferSales += o.totalAmount;

      for (const item of o.items) {
        const itemCost = (item.unitCost || 0) * item.quantity;
        totalCogs += itemCost;
        const cur = menuMap.get(item.productName) || {
          name: item.productName,
          quantity: 0,
          revenue: 0,
          cost: 0,
          profit: 0,
        };
        cur.quantity += item.quantity;
        cur.revenue += item.subtotal;
        cur.cost += itemCost;
        cur.profit += item.subtotal - itemCost;
        menuMap.set(item.productName, cur);
      }
    }

    const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
    const topProducts = Array.from(menuMap.values()).sort(
      (a, b) => b.quantity - a.quantity || b.revenue - a.revenue
    );

    const wb = new ExcelJS.Workbook();
    wb.creator = "Warkop Kita";
    wb.created = new Date();

    // =========================================================================
    // SHEET 1: RINGKASAN
    // =========================================================================
    const summarySheet = wb.addWorksheet("Ringkasan", {
      views: [{ showGridLines: true }],
    });

    summarySheet.columns = [
      { width: 32 },
      { width: 24 },
      { width: 6 },
      { width: 30 },
      { width: 16 },
      { width: 22 },
    ];

    summarySheet.mergeCells("A1:F1");
    const titleCell = summarySheet.getCell("A1");
    titleCell.value = "LAPORAN KEUANGAN & PENJUALAN — WARKOP KITA";
    titleCell.font = {
      name: "Calibri",
      size: 16,
      bold: true,
      color: { argb: "FFFFFFFF" },
    };
    titleCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF18181B" },
    };
    titleCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
    summarySheet.getRow(1).height = 34;

    summarySheet.mergeCells("A2:F2");
    const subCell = summarySheet.getCell("A2");
    subCell.value = `Periode: ${rangeLabel}   |   Dicetak pada: ${formatDateTime(new Date())}`;
    subCell.font = { name: "Calibri", size: 10, color: { argb: "FF52525B" } };
    subCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFF4F4F5" },
    };
    subCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
    summarySheet.getRow(2).height = 22;

    // Left table: Ringkasan Keuangan
    const finHeader = summarySheet.getRow(4);
    finHeader.getCell(1).value = "RINGKASAN KEUANGAN";
    finHeader.getCell(2).value = "NILAI";
    for (const col of [1, 2]) {
      const c = finHeader.getCell(col);
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF18181B" } };
      c.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
      c.alignment = { vertical: "middle", horizontal: col === 2 ? "right" : "left" };
    }
    finHeader.height = 24;

    const finRows: Array<{ label: string; value: number | { formula: string }; isCurrency?: boolean; bold?: boolean; highlight?: string }> = [
      { label: "Total Transaksi (Non-Batal)", value: validOrdersCount, isCurrency: false },
      { label: "Omzet Kotor (Sebelum Diskon)", value: grossSales, isCurrency: true },
      { label: "Total Diskon", value: totalDiscount, isCurrency: true },
      { label: "Total Penjualan Bersih", value: { formula: "B6-B7" }, isCurrency: true, bold: true },
      { label: "Total Modal Menu (HPP)", value: totalCogs, isCurrency: true, highlight: "FFD97706" },
      { label: "Laba Kotor (Penjualan - HPP)", value: { formula: "B8-B9" }, isCurrency: true, bold: true },
      { label: "Total Pengeluaran Operasional", value: totalExpenses, isCurrency: true, highlight: "FFDC2626" },
      { label: "KEUNTUNGAN BERSIH", value: { formula: "B10-B11" }, isCurrency: true, bold: true, highlight: "FF059669" },
    ];

    finRows.forEach((item, idx) => {
      const r = summarySheet.getRow(5 + idx);
      r.height = 22;
      const c1 = r.getCell(1);
      const c2 = r.getCell(2);
      c1.value = item.label;
      c2.value = item.value;
      c1.font = { name: "Calibri", size: 11, bold: Boolean(item.bold), color: { argb: "FF18181B" } };
      c2.font = {
        name: "Calibri",
        size: 11,
        bold: Boolean(item.bold),
        color: { argb: item.highlight || "FF18181B" },
      };
      c1.alignment = { vertical: "middle", horizontal: "left" };
      c2.alignment = { vertical: "middle", horizontal: "right" };
      if (item.isCurrency) c2.numFmt = IDR_FORMAT;
      c1.border = THIN_BORDER;
      c2.border = THIN_BORDER;
      if (item.bold) {
        c1.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF4F4F5" } };
        c2.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF4F4F5" } };
      }
    });

    // Left second table: Rincian Pembayaran
    const payHeader = summarySheet.getRow(14);
    payHeader.getCell(1).value = "RINCIAN PEMBAYARAN";
    payHeader.getCell(2).value = "TOTAL";
    for (const col of [1, 2]) {
      const c = payHeader.getCell(col);
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF18181B" } };
      c.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
      c.alignment = { vertical: "middle", horizontal: col === 2 ? "right" : "left" };
    }
    payHeader.height = 24;

    const payRows = [
      { label: "Tunai", value: cashSales },
      { label: "QRIS", value: qrisSales },
      { label: "Transfer Bank", value: transferSales },
      { label: "Belum Bayar (Open Bill)", value: unpaidAmount },
    ];
    payRows.forEach((p, idx) => {
      const r = summarySheet.getRow(15 + idx);
      r.height = 21;
      const c1 = r.getCell(1);
      const c2 = r.getCell(2);
      c1.value = p.label;
      c2.value = p.value;
      c1.font = { name: "Calibri", size: 11 };
      c2.font = { name: "Calibri", size: 11 };
      c2.numFmt = IDR_FORMAT;
      c2.alignment = { vertical: "middle", horizontal: "right" };
      c1.border = THIN_BORDER;
      c2.border = THIN_BORDER;
    });

    // Right table: Top 10 Menu Terlaris
    const topHeader = summarySheet.getRow(4);
    topHeader.getCell(4).value = "TOP 10 MENU TERLARIS";
    topHeader.getCell(5).value = "TERJUAL";
    topHeader.getCell(6).value = "OMZET";
    for (const col of [4, 5, 6]) {
      const c = topHeader.getCell(col);
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF18181B" } };
      c.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
      c.alignment = { vertical: "middle", horizontal: col === 4 ? "left" : "right" };
    }

    topProducts.slice(0, 10).forEach((item, idx) => {
      const r = summarySheet.getRow(5 + idx);
      const c4 = r.getCell(4);
      const c5 = r.getCell(5);
      const c6 = r.getCell(6);
      c4.value = `${idx + 1}. ${item.name}`;
      c5.value = item.quantity;
      c6.value = item.revenue;
      c4.font = { name: "Calibri", size: 11 };
      c5.font = { name: "Calibri", size: 11 };
      c6.font = { name: "Calibri", size: 11 };
      c5.alignment = { vertical: "middle", horizontal: "right" };
      c6.alignment = { vertical: "middle", horizontal: "right" };
      c6.numFmt = IDR_FORMAT;
      c4.border = THIN_BORDER;
      c5.border = THIN_BORDER;
      c6.border = THIN_BORDER;
    });

    // =========================================================================
    // SHEET 2: PENJUALAN
    // =========================================================================
    const salesSheet = wb.addWorksheet("Penjualan", {
      views: [{ state: "frozen", ySplit: 3 }],
    });

    salesSheet.columns = [
      { key: "no", width: 6 },
      { key: "code", width: 18 },
      { key: "date", width: 20 },
      { key: "customer", width: 18 },
      { key: "type", width: 18 },
      { key: "table", width: 15 },
      { key: "items", width: 38 },
      { key: "subtotal", width: 16 },
      { key: "discount", width: 14 },
      { key: "total", width: 17 },
      { key: "method", width: 13 },
      { key: "payStatus", width: 14 },
      { key: "orderStatus", width: 15 },
      { key: "cashier", width: 20 },
    ];

    salesSheet.mergeCells("A1:N1");
    const sTitle = salesSheet.getCell("A1");
    sTitle.value = `RINCIAN TRANSAKSI PENJUALAN WARKOP KITA (${rangeLabel.toUpperCase()})`;
    sTitle.font = { name: "Calibri", size: 13, bold: true, color: { argb: "FF18181B" } };
    sTitle.alignment = { vertical: "middle" };
    salesSheet.getRow(1).height = 26;

    const sHeader = salesSheet.getRow(3);
    sHeader.values = [
      "No",
      "No. Struk",
      "Tanggal & Waktu",
      "Pembeli",
      "Layanan",
      "Meja / Alamat",
      "Menu Dipesan",
      "Subtotal",
      "Diskon",
      "Total Bayar",
      "Cara Bayar",
      "Status Bayar",
      "Status Pesanan",
      "Kasir",
    ];
    styleHeaderRow(sHeader);

    orders.forEach((o, idx) => {
      const sub =
        o.subtotalAmount > 0 ? o.subtotalAmount : o.totalAmount + o.discountAmount;
      const itemsDesc = o.items
        .map((i) => `${i.quantity}x ${i.productName}`)
        .join(", ");

      const row = salesSheet.addRow({
        no: idx + 1,
        code: o.orderCode,
        date: formatDateTime(o.createdAt),
        customer: o.customerName,
        type: ORDER_TYPE_LABELS[o.orderType] || o.orderType,
        table: o.tableOrAddress || "-",
        items: itemsDesc,
        subtotal: sub,
        discount: o.discountAmount,
        total: o.totalAmount,
        method: PAYMENT_METHOD_LABELS[o.paymentMethod] || o.paymentMethod,
        payStatus: PAYMENT_STATUS_LABELS[o.paymentStatus] || o.paymentStatus,
        orderStatus: ORDER_STATUS_META[o.orderStatus]?.label || o.orderStatus,
        cashier: o.cashier?.name || "-",
      });

      row.height = 22;
      const isAlt = idx % 2 === 1;
      row.eachCell((cell, colNum) => {
        cell.font = { name: "Calibri", size: 10.5, color: { argb: "FF18181B" } };
        cell.border = THIN_BORDER;
        cell.alignment = {
          vertical: "middle",
          horizontal:
            colNum === 1
              ? "center"
              : colNum >= 8 && colNum <= 10
                ? "right"
                : "left",
          wrapText: colNum === 7,
        };
        if (isAlt) {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFFAFAFA" },
          };
        }
      });

      row.getCell(8).numFmt = IDR_FORMAT;
      row.getCell(9).numFmt = IDR_FORMAT;
      row.getCell(10).numFmt = IDR_FORMAT;
      row.getCell(10).font = { name: "Calibri", size: 10.5, bold: true };

      // Highlight status bayar & batal
      if (o.paymentStatus === "UNPAID") {
        row.getCell(12).fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFFEF3C7" },
        };
        row.getCell(12).font = {
          name: "Calibri",
          size: 10.5,
          bold: true,
          color: { argb: "FFB45309" },
        };
      } else if (o.paymentStatus === "PAID") {
        row.getCell(12).fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFD1FAE5" },
        };
        row.getCell(12).font = {
          name: "Calibri",
          size: 10.5,
          bold: true,
          color: { argb: "FF047857" },
        };
      }

      if (o.orderStatus === "CANCELLED") {
        row.getCell(13).fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFFEE2E2" },
        };
        row.getCell(13).font = {
          name: "Calibri",
          size: 10.5,
          bold: true,
          color: { argb: "FFB91C1C" },
        };
      }
    });

    if (orders.length > 0) {
      const lastRowNum = 3 + orders.length;
      const totalRow = salesSheet.addRow({
        no: "",
        code: "TOTAL",
        date: `${orders.length} transaksi`,
        customer: "",
        type: "",
        table: "",
        items: "",
        subtotal: { formula: `SUM(H4:H${lastRowNum})` },
        discount: { formula: `SUM(I4:I${lastRowNum})` },
        total: { formula: `SUM(J4:J${lastRowNum})` },
        method: "",
        payStatus: "",
        orderStatus: "",
        cashier: "",
      });
      styleTotalRow(totalRow);
      totalRow.getCell(8).numFmt = IDR_FORMAT;
      totalRow.getCell(9).numFmt = IDR_FORMAT;
      totalRow.getCell(10).numFmt = IDR_FORMAT;
      totalRow.getCell(8).alignment = { vertical: "middle", horizontal: "right" };
      totalRow.getCell(9).alignment = { vertical: "middle", horizontal: "right" };
      totalRow.getCell(10).alignment = { vertical: "middle", horizontal: "right" };

      salesSheet.autoFilter = {
        from: { row: 3, column: 1 },
        to: { row: lastRowNum, column: 14 },
      };
    }

    // =========================================================================
    // SHEET 3: PENGELUARAN
    // =========================================================================
    const expSheet = wb.addWorksheet("Pengeluaran", {
      views: [{ state: "frozen", ySplit: 3 }],
    });

    expSheet.columns = [
      { key: "no", width: 6 },
      { key: "date", width: 20 },
      { key: "title", width: 34 },
      { key: "source", width: 18 },
      { key: "amount", width: 18 },
      { key: "by", width: 22 },
      { key: "notes", width: 32 },
    ];

    expSheet.mergeCells("A1:G1");
    const eTitle = expSheet.getCell("A1");
    eTitle.value = `CATATAN PENGELUARAN WARKOP KITA (${rangeLabel.toUpperCase()})`;
    eTitle.font = { name: "Calibri", size: 13, bold: true, color: { argb: "FF18181B" } };
    eTitle.alignment = { vertical: "middle" };
    expSheet.getRow(1).height = 26;

    const eHeader = expSheet.getRow(3);
    eHeader.values = [
      "No",
      "Tanggal & Waktu",
      "Keperluan",
      "Sumber Dana",
      "Nominal",
      "Dicatat Oleh",
      "Catatan",
    ];
    styleHeaderRow(eHeader);

    expenses.forEach((e, idx) => {
      const row = expSheet.addRow({
        no: idx + 1,
        date: formatDateTime(e.createdAt),
        title: e.title,
        source: e.source === "CASH_DRAWER" ? "Laci Tunai" : "Transfer",
        amount: e.amount,
        by: e.recordedBy?.name || "-",
        notes: e.notes || "-",
      });
      row.height = 22;
      row.eachCell((cell, colNum) => {
        cell.font = { name: "Calibri", size: 10.5, color: { argb: "FF18181B" } };
        cell.border = THIN_BORDER;
        cell.alignment = {
          vertical: "middle",
          horizontal: colNum === 1 ? "center" : colNum === 5 ? "right" : "left",
        };
        if (idx % 2 === 1) {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFFAFAFA" },
          };
        }
      });
      row.getCell(5).numFmt = IDR_FORMAT;
    });

    if (expenses.length > 0) {
      const lastExpRow = 3 + expenses.length;
      const totExp = expSheet.addRow({
        no: "",
        date: "TOTAL PENGELUARAN",
        title: "",
        source: "",
        amount: { formula: `SUM(E4:E${lastExpRow})` },
        by: "",
        notes: "",
      });
      styleTotalRow(totExp);
      totExp.getCell(5).numFmt = IDR_FORMAT;
      totExp.getCell(5).alignment = { vertical: "middle", horizontal: "right" };
    }

    // =========================================================================
    // SHEET 4: MENU TERLARIS
    // =========================================================================
    const topSheet = wb.addWorksheet("Menu Terlaris", {
      views: [{ state: "frozen", ySplit: 3 }],
    });

    topSheet.columns = [
      { key: "rank", width: 10 },
      { key: "name", width: 34 },
      { key: "qty", width: 15 },
      { key: "revenue", width: 20 },
      { key: "cost", width: 20 },
      { key: "profit", width: 20 },
    ];

    topSheet.mergeCells("A1:F1");
    const tTitle = topSheet.getCell("A1");
    tTitle.value = `PERINGKAT MENU TERLARIS & MARGIN WARKOP KITA (${rangeLabel.toUpperCase()})`;
    tTitle.font = { name: "Calibri", size: 13, bold: true, color: { argb: "FF18181B" } };
    tTitle.alignment = { vertical: "middle" };
    topSheet.getRow(1).height = 26;

    const tHeader = topSheet.getRow(3);
    tHeader.values = [
      "Peringkat",
      "Nama Menu",
      "Jumlah Terjual",
      "Total Omzet",
      "Total Modal (HPP)",
      "Laba Kotor",
    ];
    styleHeaderRow(tHeader);

    topProducts.forEach((p, idx) => {
      const row = topSheet.addRow({
        rank: idx + 1,
        name: p.name,
        qty: p.quantity,
        revenue: p.revenue,
        cost: p.cost,
        profit: p.profit,
      });
      row.height = 22;
      row.eachCell((cell, colNum) => {
        cell.font = { name: "Calibri", size: 10.5, color: { argb: "FF18181B" } };
        cell.border = THIN_BORDER;
        cell.alignment = {
          vertical: "middle",
          horizontal: colNum === 1 ? "center" : colNum >= 3 ? "right" : "left",
        };
        if (idx % 2 === 1) {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFFAFAFA" },
          };
        }
      });
      row.getCell(4).numFmt = IDR_FORMAT;
      row.getCell(5).numFmt = IDR_FORMAT;
      row.getCell(6).numFmt = IDR_FORMAT;
      row.getCell(6).font = {
        name: "Calibri",
        size: 10.5,
        bold: true,
        color: { argb: "FF047857" },
      };
    });

    if (topProducts.length > 0) {
      const lastTopRow = 3 + topProducts.length;
      const totTop = topSheet.addRow({
        rank: "",
        name: "TOTAL",
        qty: { formula: `SUM(C4:C${lastTopRow})` },
        revenue: { formula: `SUM(D4:D${lastTopRow})` },
        cost: { formula: `SUM(E4:E${lastTopRow})` },
        profit: { formula: `SUM(F4:F${lastTopRow})` },
      });
      styleTotalRow(totTop);
      totTop.getCell(3).alignment = { vertical: "middle", horizontal: "right" };
      totTop.getCell(4).alignment = { vertical: "middle", horizontal: "right" };
      totTop.getCell(5).alignment = { vertical: "middle", horizontal: "right" };
      totTop.getCell(6).alignment = { vertical: "middle", horizontal: "right" };
      totTop.getCell(4).numFmt = IDR_FORMAT;
      totTop.getCell(5).numFmt = IDR_FORMAT;
      totTop.getCell(6).numFmt = IDR_FORMAT;
    }

    const arrayBuffer = await wb.xlsx.writeBuffer();
    const todayStr = new Date().toISOString().slice(0, 10);

    return new NextResponse(Buffer.from(arrayBuffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="Laporan-Warkop-Kita-${range}-${todayStr}.xlsx"`,
      },
    });
  } catch (error) {
    console.error("[GET /api/admin/reports/export] Error:", error);
    return NextResponse.json(
      { error: "Gagal membuat file Excel (.xlsx)." },
      { status: 500 }
    );
  }
}
