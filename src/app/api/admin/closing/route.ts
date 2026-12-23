import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { shiftClosingCreateSchema } from "@/lib/validators";
import { formatIDR } from "@/lib/format";

async function computeCurrentShiftSummary() {
  const lastClosing = await prisma.shiftClosing.findFirst({
    orderBy: { closedAt: "desc" },
  });

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  // Periode dimulai sejak tutup kasir terakhir (jika hari ini), atau awal hari ini
  const periodStart =
    lastClosing && lastClosing.closedAt > startOfToday
      ? lastClosing.closedAt
      : startOfToday;

  const [paidOrders, unpaidCount, expenses] = await Promise.all([
    prisma.order.findMany({
      where: {
        createdAt: { gte: periodStart },
        paymentStatus: "PAID",
        orderStatus: { not: "CANCELLED" },
      },
      select: {
        totalAmount: true,
        discountAmount: true,
        paymentMethod: true,
        cashAmount: true,
        nonCashAmount: true,
        nonCashMethod: true,
      },
    }),
    prisma.order.count({
      where: {
        paymentStatus: "UNPAID",
        orderStatus: { not: "CANCELLED" },
      },
    }),
    prisma.expense.findMany({
      where: { createdAt: { gte: periodStart } },
      select: { amount: true, source: true },
    }),
  ]);

  let cashSales = 0;
  let qrisSales = 0;
  let transferSales = 0;
  let totalDiscount = 0;

  for (const o of paidOrders) {
    if (o.paymentMethod === "CASH") {
      cashSales += o.totalAmount;
    } else if (o.paymentMethod === "QRIS") {
      qrisSales += o.totalAmount;
    } else if (o.paymentMethod === "SPLIT") {
      cashSales += o.cashAmount;
      if (o.nonCashMethod === "TRANSFER") transferSales += o.nonCashAmount;
      else qrisSales += o.nonCashAmount;
    } else {
      transferSales += o.totalAmount;
    }
    totalDiscount += o.discountAmount;
  }

  let cashExpenses = 0;
  let otherExpenses = 0;
  for (const e of expenses) {
    if (e.source === "CASH_DRAWER") cashExpenses += e.amount;
    else otherExpenses += e.amount;
  }

  const totalSales = cashSales + qrisSales + transferSales;

  return {
    periodStart,
    ordersCount: paidOrders.length,
    unpaidOrdersCount: unpaidCount,
    cashSales,
    qrisSales,
    transferSales,
    totalSales,
    totalDiscount,
    cashExpenses,
    otherExpenses,
  };
}

export async function GET() {
  try {
    const [current, history, storeSetting] = await Promise.all([
      computeCurrentShiftSummary(),
      prisma.shiftClosing.findMany({
        include: { closedBy: { select: { id: true, name: true } } },
        orderBy: { closedAt: "desc" },
        take: 25,
      }),
      prisma.storeSetting.findUnique({
        where: { id: "default" },
        select: { storeName: true, ownerWhatsApp: true, whatsappNumber: true },
      }),
    ]);

    return NextResponse.json({
      current,
      history,
      ownerWhatsApp:
        storeSetting?.ownerWhatsApp || storeSetting?.whatsappNumber || "",
      storeName: storeSetting?.storeName || "Warkop Kita",
    });
  } catch (error) {
    console.error("[GET /api/admin/closing] Error:", error);
    return NextResponse.json(
      { error: "Gagal memuat rekap tutup kasir." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await getAdminSession();
    const body = await request.json();
    const parsed = shiftClosingCreateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data tutup kasir tidak valid." },
        { status: 400 }
      );
    }

    const summary = await computeCurrentShiftSummary();
    const expectedCash =
      parsed.data.openingCash + summary.cashSales - summary.cashExpenses;
    const difference = parsed.data.actualCash - expectedCash;

    const closing = await prisma.shiftClosing.create({
      data: {
        openingCash: parsed.data.openingCash,
        cashSales: summary.cashSales,
        qrisSales: summary.qrisSales,
        transferSales: summary.transferSales,
        totalSales: summary.totalSales,
        totalDiscount: summary.totalDiscount,
        cashExpenses: summary.cashExpenses,
        otherExpenses: summary.otherExpenses,
        expectedCash,
        actualCash: parsed.data.actualCash,
        difference,
        ordersCount: summary.ordersCount,
        notes: parsed.data.notes ?? null,
        closedById: session?.sub ?? null,
        periodStart: summary.periodStart,
      },
      include: { closedBy: { select: { id: true, name: true } } },
    });

    await recordAuditLog({
      action: "SHIFT_CLOSED",
      entityType: "ShiftClosing",
      entityId: closing.id,
      summary: `Tutup kasir (Omzet ${formatIDR(closing.totalSales)}, Uang Fisik ${formatIDR(closing.actualCash)}, Selisih ${closing.difference === 0 ? "PAS" : formatIDR(closing.difference)})`,
      session,
    });

    return NextResponse.json({ closing }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/admin/closing] Error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan laporan tutup kasir." },
      { status: 500 }
    );
  }
}
