import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  formatDateTime,
  ORDER_STATUS_META,
  ORDER_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/lib/format";

function csvCell(val: string | number | null | undefined): string {
  const str = String(val ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function resolveStartDate(range: string): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  if (range === "7d") d.setDate(d.getDate() - 6);
  else if (range === "30d") d.setDate(d.getDate() - 29);
  else if (range === "month") d.setDate(1);
  return d;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const range = searchParams.get("range") || "30d";
    const startDate = resolveStartDate(range);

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

    const lines: string[] = [];
    lines.push("LAPORAN PENJUALAN WARKOP KITA");
    lines.push(
      [
        "No. Struk",
        "Tanggal & Waktu",
        "Pembeli",
        "Layanan",
        "Meja / Alamat",
        "Menu Dipesan",
        "Subtotal (Rp)",
        "Diskon (Rp)",
        "Total Bayar (Rp)",
        "Cara Bayar",
        "Status Bayar",
        "Status Pesanan",
        "Kasir",
      ]
        .map(csvCell)
        .join(",")
    );

    let totalOmzet = 0;
    for (const o of orders) {
      if (o.orderStatus !== "CANCELLED") totalOmzet += o.totalAmount;
      const itemsDesc = o.items
        .map((i) => `${i.quantity}x ${i.productName}`)
        .join("; ");
      const sub =
        o.subtotalAmount > 0
          ? o.subtotalAmount
          : o.totalAmount + o.discountAmount;
      lines.push(
        [
          o.orderCode,
          formatDateTime(o.createdAt),
          o.customerName,
          ORDER_TYPE_LABELS[o.orderType] || o.orderType,
          o.tableOrAddress || "-",
          itemsDesc,
          sub,
          o.discountAmount,
          o.totalAmount,
          PAYMENT_METHOD_LABELS[o.paymentMethod] || o.paymentMethod,
          PAYMENT_STATUS_LABELS[o.paymentStatus] || o.paymentStatus,
          ORDER_STATUS_META[o.orderStatus]?.label || o.orderStatus,
          o.cashier?.name || "-",
        ]
          .map(csvCell)
          .join(",")
      );
    }

    lines.push("");
    lines.push("LAPORAN PENGELUARAN WARKOP KITA");
    lines.push(
      ["Tanggal & Waktu", "Keperluan", "Sumber Dana", "Nominal (Rp)", "Dicatat Oleh", "Catatan"]
        .map(csvCell)
        .join(",")
    );

    let totalExpenses = 0;
    for (const e of expenses) {
      totalExpenses += e.amount;
      lines.push(
        [
          formatDateTime(e.createdAt),
          e.title,
          e.source === "CASH_DRAWER" ? "Laci Tunai" : "Transfer",
          e.amount,
          e.recordedBy?.name || "-",
          e.notes || "-",
        ]
          .map(csvCell)
          .join(",")
      );
    }

    lines.push("");
    lines.push(`TOTAL OMZET (NON-BATAL),${totalOmzet}`);
    lines.push(`TOTAL PENGELUARAN,${totalExpenses}`);
    lines.push(`KEUNTUNGAN BERSIH,${totalOmzet - totalExpenses}`);

    // UTF-8 BOM agar Microsoft Excel langsung membaca karakter & pemisah dengan benar
    const csvContent = "\uFEFF" + lines.join("\r\n");
    const todayStr = new Date().toISOString().slice(0, 10);

    return new NextResponse(csvContent, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="laporan-warkop-kita-${range}-${todayStr}.csv"`,
      },
    });
  } catch (error) {
    console.error("[GET /api/admin/reports/export] Error:", error);
    return NextResponse.json(
      { error: "Gagal mengunduh laporan Excel." },
      { status: 500 }
    );
  }
}
