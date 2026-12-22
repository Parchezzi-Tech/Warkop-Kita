import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

function getStartOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export async function GET() {
  try {
    const now = new Date();
    const startOfToday = getStartOfDay(now);

    const sevenDaysAgo = new Date(startOfToday);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

    const [
      todaySalesAgg,
      todayOrdersCount,
      todayExpensesAgg,
      activeOrdersCount,
      unpaidOrdersCount,
      lowStockProducts,
      availableProductsCount,
      totalProductsCount,
      ordersLast7Days,
      recentOrders,
    ] = await Promise.all([
      prisma.order.aggregate({
        where: {
          createdAt: { gte: startOfToday },
          orderStatus: { not: "CANCELLED" },
        },
        _sum: { totalAmount: true },
      }),
      prisma.order.count({
        where: {
          createdAt: { gte: startOfToday },
          orderStatus: { not: "CANCELLED" },
        },
      }),
      prisma.expense.aggregate({
        where: { createdAt: { gte: startOfToday } },
        _sum: { amount: true },
      }),
      prisma.order.count({
        where: { orderStatus: { in: ["PENDING", "PREPARING", "READY"] } },
      }),
      prisma.order.count({
        where: {
          paymentStatus: "UNPAID",
          orderStatus: { not: "CANCELLED" },
        },
      }),
      prisma.product.findMany({
        where: { stock: { lt: 5 } },
        select: {
          id: true,
          name: true,
          stock: true,
          isAvailable: true,
          category: { select: { name: true } },
        },
        orderBy: { stock: "asc" },
      }),
      prisma.product.count({
        where: { isAvailable: true, stock: { gt: 0 } },
      }),
      prisma.product.count(),
      prisma.order.findMany({
        where: {
          createdAt: { gte: sevenDaysAgo },
          orderStatus: { not: "CANCELLED" },
        },
        include: {
          items: {
            select: { productName: true, quantity: true, subtotal: true },
          },
        },
      }),
      prisma.order.findMany({
        take: 10,
        orderBy: { createdAt: "desc" },
        include: {
          items: {
            select: {
              id: true,
              productName: true,
              quantity: true,
              unitPrice: true,
              subtotal: true,
            },
          },
        },
      }),
    ]);

    const dayMap = new Map<
      string,
      { label: string; revenue: number; orders: number }
    >();
    const labelFormatter = new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
    });

    for (let i = 0; i < 7; i++) {
      const day = new Date(sevenDaysAgo);
      day.setDate(sevenDaysAgo.getDate() + i);
      dayMap.set(toDateKey(day), {
        label: labelFormatter.format(day),
        revenue: 0,
        orders: 0,
      });
    }

    const bestSellerMap = new Map<
      string,
      { name: string; quantity: number; revenue: number }
    >();

    for (const order of ordersLast7Days) {
      const key = toDateKey(new Date(order.createdAt));
      const entry = dayMap.get(key);
      if (entry) {
        entry.revenue += order.totalAmount;
        entry.orders += 1;
      }
      for (const item of order.items) {
        const cur = bestSellerMap.get(item.productName) || {
          name: item.productName,
          quantity: 0,
          revenue: 0,
        };
        cur.quantity += item.quantity;
        cur.revenue += item.subtotal;
        bestSellerMap.set(item.productName, cur);
      }
    }

    const revenueChart = Array.from(dayMap.entries()).map(([date, val]) => ({
      date,
      label: val.label,
      revenue: val.revenue,
      orders: val.orders,
    }));

    const topProducts = Array.from(bestSellerMap.values())
      .sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue)
      .slice(0, 5);

    const todaySales = todaySalesAgg._sum.totalAmount ?? 0;
    const todayExpenses = todayExpensesAgg._sum.amount ?? 0;

    return NextResponse.json({
      stats: {
        todaySales,
        todayExpenses,
        todayNetProfit: todaySales - todayExpenses,
        todayOrdersCount,
        activeOrdersCount,
        unpaidOrdersCount,
        lowStockCount: lowStockProducts.length,
        availableProductsCount,
        totalProductsCount,
      },
      lowStockProducts,
      topProducts,
      revenueChart,
      recentOrders,
    });
  } catch (error) {
    console.error("[GET /api/admin/overview] Error:", error);
    return NextResponse.json(
      { error: "Gagal memuat ringkasan hari ini." },
      { status: 500 }
    );
  }
}
