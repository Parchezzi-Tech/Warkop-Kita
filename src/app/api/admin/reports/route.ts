import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

function resolveStartDate(range: string): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  if (range === "7d") {
    d.setDate(d.getDate() - 6);
  } else if (range === "30d") {
    d.setDate(d.getDate() - 29);
  } else if (range === "month") {
    d.setDate(1);
  }
  return d;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const range = searchParams.get("range") || "7d";
    const startDate = resolveStartDate(range);

    const [orders, expenses] = await Promise.all([
      prisma.order.findMany({
        where: {
          createdAt: { gte: startDate },
          orderStatus: { not: "CANCELLED" },
        },
        include: { items: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.expense.findMany({
        where: { createdAt: { gte: startDate } },
        orderBy: { createdAt: "desc" },
      }),
    ]);

    let grossSales = 0;
    let totalDiscount = 0;
    let netSales = 0;
    let cashSales = 0;
    let qrisSales = 0;
    let transferSales = 0;
    let unpaidAmount = 0;

    const itemStats = new Map<
      string,
      { name: string; quantity: number; revenue: number }
    >();

    for (const order of orders) {
      const sub =
        order.subtotalAmount > 0
          ? order.subtotalAmount
          : order.totalAmount + order.discountAmount;
      grossSales += sub;
      totalDiscount += order.discountAmount;
      netSales += order.totalAmount;

      if (order.paymentStatus === "UNPAID") {
        unpaidAmount += order.totalAmount;
      } else if (order.paymentMethod === "CASH") {
        cashSales += order.totalAmount;
      } else if (order.paymentMethod === "QRIS") {
        qrisSales += order.totalAmount;
      } else {
        transferSales += order.totalAmount;
      }

      for (const item of order.items) {
        const key = item.productName;
        const curr = itemStats.get(key) || {
          name: item.productName,
          quantity: 0,
          revenue: 0,
        };
        curr.quantity += item.quantity;
        curr.revenue += item.subtotal;
        itemStats.set(key, curr);
      }
    }

    const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
    const netProfit = netSales - totalExpenses;

    const topProducts = Array.from(itemStats.values())
      .sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue)
      .slice(0, 15);

    return NextResponse.json({
      range,
      startDate,
      summary: {
        ordersCount: orders.length,
        grossSales,
        totalDiscount,
        netSales,
        totalExpenses,
        netProfit,
        cashSales,
        qrisSales,
        transferSales,
        unpaidAmount,
      },
      topProducts,
    });
  } catch (error) {
    console.error("[GET /api/admin/reports] Error:", error);
    return NextResponse.json(
      { error: "Gagal memuat laporan penjualan." },
      { status: 500 }
    );
  }
}
