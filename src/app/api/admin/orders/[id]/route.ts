import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { computeDiscountAmount, updateOrderSchema } from "@/lib/validators";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        cashier: { select: { id: true, name: true } },
        items: { orderBy: { id: "asc" } },
      },
    });

    if (!order) {
      return NextResponse.json(
        { error: "Pesanan tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({ order });
  } catch (error) {
    console.error("[GET /api/admin/orders/[id]] Error:", error);
    return NextResponse.json(
      { error: "Gagal memuat detail pesanan." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateOrderSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data tidak valid" },
        { status: 400 }
      );
    }

    const updatedOrder = await prisma.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({
        where: { id },
        include: { items: true },
      });

      if (!existing) return null;

      // Kembalikan stok otomatis jika pesanan dibatalkan
      if (
        parsed.data.orderStatus === "CANCELLED" &&
        existing.orderStatus !== "CANCELLED"
      ) {
        for (const item of existing.items) {
          if (item.productId) {
            await tx.product.updateMany({
              where: { id: item.productId },
              data: { stock: { increment: item.quantity } },
            });
          }
        }
      }

      const data: Record<string, unknown> = {};
      if (parsed.data.orderStatus !== undefined) {
        data.orderStatus = parsed.data.orderStatus;
      }
      if (parsed.data.paymentStatus !== undefined) {
        data.paymentStatus = parsed.data.paymentStatus;
      }
      if (parsed.data.paymentMethod !== undefined) {
        data.paymentMethod = parsed.data.paymentMethod;
      }
      if (parsed.data.notes !== undefined) {
        data.notes = parsed.data.notes;
      }

      // Hitung ulang diskon & total jika diskon diperbarui (mis. saat pelunasan Open Bill)
      if (
        parsed.data.discountType !== undefined ||
        parsed.data.discountValue !== undefined
      ) {
        const nextType = parsed.data.discountType ?? existing.discountType;
        const nextVal =
          nextType === "NONE"
            ? 0
            : (parsed.data.discountValue ?? existing.discountValue);
        const subtotal =
          existing.subtotalAmount > 0
            ? existing.subtotalAmount
            : existing.items.reduce((s, i) => s + i.subtotal, 0);
        const discountAmount = computeDiscountAmount(
          subtotal,
          nextType,
          nextVal
        );
        data.subtotalAmount = subtotal;
        data.discountType = nextType;
        data.discountValue = nextVal;
        data.discountAmount = discountAmount;
        data.totalAmount = Math.max(0, subtotal - discountAmount);
      }

      return tx.order.update({
        where: { id },
        data,
        include: {
          cashier: { select: { id: true, name: true } },
          items: { orderBy: { id: "asc" } },
        },
      });
    });

    if (!updatedOrder) {
      return NextResponse.json(
        { error: "Pesanan tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({ order: updatedOrder });
  } catch (error) {
    console.error("[PATCH /api/admin/orders/[id]] Error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui pesanan." },
      { status: 500 }
    );
  }
}
