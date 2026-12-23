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

function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const range = searchParams.get("range") || "7d";
    const startDate = resolveStartDate(range);
    const now = new Date();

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
    let totalCogs = 0;
    let cashSales = 0;
    let qrisSales = 0;
    let transferSales = 0;
    let unpaidAmount = 0;

    const itemStats = new Map<
      string,
      { name: string; quantity: number; revenue: number; cost: number; profit: number }
    >();

    // Build timeline buckets: hourly for "today", daily for multi-day ranges
    const bucketMap = new Map<
      string,
      { label: string; sales: number; expenses: number; orders: number }
    >();

    if (range === "today") {
      for (let h = 0; h < 24; h++) {
        const key = String(h).padStart(2, "0");
        bucketMap.set(key, {
          label: `${key}:00`,
          sales: 0,
          expenses: 0,
          orders: 0,
        });
      }
    } else {
      const labelFmt = new Intl.DateTimeFormat("id-ID", {
        day: "2-digit",
        month: "short",
      });
      const cursor = new Date(startDate);
      const endDay = new Date(now);
      endDay.setHours(0, 0, 0, 0);

      while (cursor <= endDay) {
        const key = toDateKey(cursor);
        bucketMap.set(key, {
          label: labelFmt.format(cursor),
          sales: 0,
          expenses: 0,
          orders: 0,
        });
        cursor.setDate(cursor.getDate() + 1);
      }
    }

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
      } else if (order.paymentMethod === "SPLIT") {
        cashSales += order.cashAmount;
        if (order.nonCashMethod === "TRANSFER") {
          transferSales += order.nonCashAmount;
        } else {
          qrisSales += order.nonCashAmount;
        }
      } else {
        transferSales += order.totalAmount;
      }

      const dt = new Date(order.createdAt);
      const bKey =
        range === "today"
          ? String(dt.getHours()).padStart(2, "0")
          : toDateKey(dt);
      const bucket = bucketMap.get(bKey);
      if (bucket) {
        bucket.sales += order.totalAmount;
        bucket.orders += 1;
      }

      for (const item of order.items) {
        const key = item.productName;
        const itemCost = (item.unitCost || 0) * item.quantity;
        totalCogs += itemCost;
        const curr = itemStats.get(key) || {
          name: item.productName,
          quantity: 0,
          revenue: 0,
          cost: 0,
          profit: 0,
        };
        curr.quantity += item.quantity;
        curr.revenue += item.subtotal;
        curr.cost += itemCost;
        curr.profit += item.subtotal - itemCost;
        itemStats.set(key, curr);
      }
    }

    let totalExpenses = 0;
    for (const exp of expenses) {
      totalExpenses += exp.amount;
      const dt = new Date(exp.createdAt);
      const bKey =
        range === "today"
          ? String(dt.getHours()).padStart(2, "0")
          : toDateKey(dt);
      const bucket = bucketMap.get(bKey);
      if (bucket) {
        bucket.expenses += exp.amount;
      }
    }

    const grossProfit = netSales - totalCogs;
    const grossMarginPct =
      netSales > 0 ? Math.round((grossProfit / netSales) * 100) : 0;
    const netProfit = grossProfit - totalExpenses;

    const topProducts = Array.from(itemStats.values())
      .sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue)
      .slice(0, 15);

    const timeline = Array.from(bucketMap.entries()).map(([key, val]) => ({
      key,
      label: val.label,
      sales: val.sales,
      expenses: val.expenses,
      profit: val.sales - val.expenses,
      orders: val.orders,
    }));

    const paymentBreakdown = [
      { name: "Tunai", value: cashSales, color: "#E5E7EB" },
      { name: "QRIS", value: qrisSales, color: "#38BDF8" },
      { name: "Transfer", value: transferSales, color: "#34D399" },
      { name: "Belum Bayar", value: unpaidAmount, color: "#FBBF24" },
    ];

    return NextResponse.json({
      range,
      startDate,
      summary: {
        ordersCount: orders.length,
        grossSales,
        totalDiscount,
        netSales,
        totalCogs,
        grossProfit,
        grossMarginPct,
        totalExpenses,
        netProfit,
        cashSales,
        qrisSales,
        transferSales,
        unpaidAmount,
      },
      timeline,
      paymentBreakdown,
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
