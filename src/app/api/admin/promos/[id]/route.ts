import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { promoUpdateSchema } from "@/lib/validators";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = promoUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data promo tidak valid" },
        { status: 400 }
      );
    }

    const existing = await prisma.promo.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Promo tidak ditemukan." },
        { status: 404 }
      );
    }

    const promo = await prisma.promo.update({
      where: { id },
      data: parsed.data,
    });

    const session = await getAdminSession();
    await recordAuditLog({
      action: "PROMO_CHANGED",
      entityType: "Promo",
      entityId: promo.id,
      summary: `Memperbarui promo "${promo.name}" (${promo.isActive ? "Aktif" : "Nonaktif"})`,
      session,
    });

    return NextResponse.json({ promo });
  } catch (error) {
    console.error("[PATCH /api/admin/promos/[id]] Error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui promo." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const existing = await prisma.promo.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Promo tidak ditemukan." },
        { status: 404 }
      );
    }

    await prisma.promo.delete({ where: { id } });
    const session = await getAdminSession();
    await recordAuditLog({
      action: "PROMO_CHANGED",
      entityType: "Promo",
      entityId: id,
      summary: `Menghapus promo "${existing.name}"`,
      session,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[DELETE /api/admin/promos/[id]] Error:", error);
    return NextResponse.json(
      { error: "Gagal menghapus promo." },
      { status: 500 }
    );
  }
}
