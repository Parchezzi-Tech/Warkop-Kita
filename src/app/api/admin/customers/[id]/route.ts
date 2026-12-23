import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { customerUpdateSchema } from "@/lib/validators";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = customerUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data pelanggan tidak valid" },
        { status: 400 }
      );
    }

    const existing = await prisma.customer.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Pelanggan tidak ditemukan." },
        { status: 404 }
      );
    }

    const customer = await prisma.customer.update({
      where: { id },
      data: {
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(parsed.data.phone !== undefined ? { phone: parsed.data.phone } : {}),
        ...(parsed.data.stamps !== undefined ? { stamps: parsed.data.stamps } : {}),
        ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
      },
    });

    const session = await getAdminSession();
    await recordAuditLog({
      action: "CUSTOMER_CHANGED",
      entityType: "Customer",
      entityId: customer.id,
      summary: `Memperbarui data pelanggan "${customer.name}" (Stamp: ${existing.stamps} → ${customer.stamps})`,
      session,
    });

    return NextResponse.json({ customer });
  } catch (error) {
    console.error("[PATCH /api/admin/customers/[id]] Error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui data pelanggan." },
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
    const existing = await prisma.customer.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Pelanggan tidak ditemukan." },
        { status: 404 }
      );
    }

    await prisma.customer.delete({ where: { id } });
    const session = await getAdminSession();
    await recordAuditLog({
      action: "CUSTOMER_CHANGED",
      entityType: "Customer",
      entityId: id,
      summary: `Menghapus data pelanggan "${existing.name}" (${existing.phone})`,
      session,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[DELETE /api/admin/customers/[id]] Error:", error);
    return NextResponse.json(
      { error: "Gagal menghapus data pelanggan." },
      { status: 500 }
    );
  }
}
