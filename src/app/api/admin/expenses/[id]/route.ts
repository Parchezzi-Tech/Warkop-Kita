import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { formatIDR } from "@/lib/format";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const existing = await prisma.expense.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Catatan pengeluaran tidak ditemukan." },
        { status: 404 }
      );
    }
    const session = await getAdminSession();
    await prisma.expense.delete({ where: { id } });
    await recordAuditLog({
      action: "EXPENSE_DELETED",
      entityType: "Expense",
      entityId: id,
      summary: `Menghapus pengeluaran "${existing.title}" (${formatIDR(existing.amount)})`,
      session,
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[DELETE /api/admin/expenses/[id]] Error:", error);
    return NextResponse.json(
      { error: "Gagal menghapus pengeluaran." },
      { status: 500 }
    );
  }
}
