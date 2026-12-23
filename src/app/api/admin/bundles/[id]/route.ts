import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { bundleUpdateSchema } from "@/lib/validators";
import { formatIDR } from "@/lib/format";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = bundleUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data paket tidak valid" },
        { status: 400 }
      );
    }

    const existing = await prisma.bundle.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Menu paket tidak ditemukan." },
        { status: 404 }
      );
    }

    const bundle = await prisma.$transaction(async (tx) => {
      if (parsed.data.items) {
        await tx.bundleItem.deleteMany({ where: { bundleId: id } });
      }
      return tx.bundle.update({
        where: { id },
        data: {
          ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
          ...(parsed.data.description !== undefined
            ? { description: parsed.data.description }
            : {}),
          ...(parsed.data.price !== undefined
            ? { price: parsed.data.price }
            : {}),
          ...(parsed.data.isActive !== undefined
            ? { isActive: parsed.data.isActive }
            : {}),
          ...(parsed.data.items
            ? {
                items: {
                  create: parsed.data.items.map((i) => ({
                    productId: i.productId,
                    quantity: i.quantity,
                  })),
                },
              }
            : {}),
        },
        include: {
          items: {
            include: {
              product: {
                select: { id: true, name: true, price: true, stock: true },
              },
            },
          },
        },
      });
    });

    const session = await getAdminSession();
    await recordAuditLog({
      action: "BUNDLE_CHANGED",
      entityType: "Bundle",
      entityId: bundle.id,
      summary: `Memperbarui menu paket "${bundle.name}" (${formatIDR(bundle.price)}, ${bundle.isActive ? "Aktif" : "Nonaktif"})`,
      session,
    });

    return NextResponse.json({ bundle });
  } catch (error) {
    console.error("[PATCH /api/admin/bundles/[id]] Error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui menu paket." },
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
    const existing = await prisma.bundle.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Menu paket tidak ditemukan." },
        { status: 404 }
      );
    }

    await prisma.bundle.delete({ where: { id } });
    const session = await getAdminSession();
    await recordAuditLog({
      action: "BUNDLE_CHANGED",
      entityType: "Bundle",
      entityId: id,
      summary: `Menghapus menu paket "${existing.name}"`,
      session,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[DELETE /api/admin/bundles/[id]] Error:", error);
    return NextResponse.json(
      { error: "Gagal menghapus menu paket." },
      { status: 500 }
    );
  }
}
