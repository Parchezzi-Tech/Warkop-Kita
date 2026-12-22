import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { expenseCreateSchema } from "@/lib/validators";
import { formatIDR } from "@/lib/format";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const range = searchParams.get("range") || "7d";

    const now = new Date();
    const startDate = new Date(now);
    startDate.setHours(0, 0, 0, 0);

    if (range === "7d") {
      startDate.setDate(startDate.getDate() - 6);
    } else if (range === "30d") {
      startDate.setDate(startDate.getDate() - 29);
    } else if (range === "month") {
      startDate.setDate(1);
    }

    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    const [expenses, todayExpenses] = await Promise.all([
      prisma.expense.findMany({
        where: { createdAt: { gte: startDate } },
        include: { recordedBy: { select: { id: true, name: true } } },
        orderBy: { createdAt: "desc" },
        take: 150,
      }),
      prisma.expense.findMany({
        where: { createdAt: { gte: startOfToday } },
        select: { amount: true, source: true },
      }),
    ]);

    let todayCashDrawer = 0;
    let todayTransfer = 0;
    for (const e of todayExpenses) {
      if (e.source === "CASH_DRAWER") todayCashDrawer += e.amount;
      else todayTransfer += e.amount;
    }

    const totalRangeAmount = expenses.reduce((sum, e) => sum + e.amount, 0);

    return NextResponse.json({
      expenses,
      summary: {
        todayTotal: todayCashDrawer + todayTransfer,
        todayCashDrawer,
        todayTransfer,
        rangeTotal: totalRangeAmount,
      },
    });
  } catch (error) {
    console.error("[GET /api/admin/expenses] Error:", error);
    return NextResponse.json(
      { error: "Gagal memuat catatan pengeluaran." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await getAdminSession();
    const body = await request.json();
    const parsed = expenseCreateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data pengeluaran tidak valid." },
        { status: 400 }
      );
    }

    const expense = await prisma.expense.create({
      data: {
        title: parsed.data.title,
        amount: parsed.data.amount,
        source: parsed.data.source,
        notes: parsed.data.notes ?? null,
        recordedById: session?.sub ?? null,
      },
      include: { recordedBy: { select: { id: true, name: true } } },
    });

    await recordAuditLog({
      action: "EXPENSE_CREATED",
      entityType: "Expense",
      entityId: expense.id,
      summary: `Catat pengeluaran "${expense.title}" (${formatIDR(expense.amount)}, ${expense.source === "CASH_DRAWER" ? "Laci Tunai" : "Transfer"})`,
      session,
    });

    return NextResponse.json({ expense }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/admin/expenses] Error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan catatan pengeluaran." },
      { status: 500 }
    );
  }
}
