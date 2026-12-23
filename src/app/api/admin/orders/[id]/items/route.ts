import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { addOrderItemsSchema, computeDiscountAmount } from "@/lib/validators";
import { formatIDR } from "@/lib/format";

class OrderItemsError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = addOrderItemsSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Menu tambahan tidak valid." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const qtyByProduct = new Map<string, number>();
    for (const item of input.items) {
      if (!item.productId) continue;
      qtyByProduct.set(
        item.productId,
        (qtyByProduct.get(item.productId) ?? 0) + item.quantity
      );
    }

    const productIds = Array.from(qtyByProduct.keys());

    const order = await prisma.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({
        where: { id },
        include: { items: true },
      });

      if (!existing) {
        throw new OrderItemsError("Pesanan tidak ditemukan.", 404);
      }
      if (existing.orderStatus === "CANCELLED") {
        throw new OrderItemsError(
          "Pesanan yang sudah dibatalkan tidak bisa ditambah menu."
        );
      }
      if (existing.paymentStatus === "PAID") {
        throw new OrderItemsError(
          "Pesanan ini sudah lunas. Silakan buat pesanan baru."
        );
      }

      const dbProducts = await tx.product.findMany({
        where: { id: { in: productIds } },
      });
      const productMap = new Map(dbProducts.map((p) => [p.id, p]));

      for (const [productId, requiredQty] of qtyByProduct.entries()) {
        const product = productMap.get(productId);
        if (!product || !product.isAvailable) {
          throw new OrderItemsError(
            `Menu "${product?.name || "terpilih"}" sedang tidak tersedia.`
          );
        }
        if (product.stock < requiredQty) {
          throw new OrderItemsError(
            `Stok "${product.name}" hanya tersisa ${product.stock}.`
          );
        }

        const updated = await tx.product.updateMany({
          where: { id: productId, stock: { gte: requiredQty } },
          data: { stock: { decrement: requiredQty } },
        });
        if (updated.count === 0) {
          throw new OrderItemsError(
            `Stok "${product.name}" baru saja berubah.`
          );
        }
      }

      let addedSubtotal = 0;
      const newItems = input.items
        .filter((i): i is typeof i & { productId: string } => Boolean(i.productId))
        .map((item) => {
          const product = productMap.get(item.productId)!;
          const dbAddons = Array.isArray(product.addons)
            ? (product.addons as Array<{ name: string; price: number }>)
            : [];
          const verifiedAddons: Array<{ name: string; price: number }> = [];
          let addonExtra = 0;
          for (const reqAddon of item.addons || []) {
            const match = dbAddons.find(
              (a) => a.name.toLowerCase() === reqAddon.name.toLowerCase()
            );
            if (match) {
              verifiedAddons.push({ name: match.name, price: match.price });
              addonExtra += match.price;
            }
          }
          const unitPrice = product.price + addonExtra;
          const subtotal = unitPrice * item.quantity;
          addedSubtotal += subtotal;
          return {
            orderId: existing.id,
            productId: product.id,
            productName: product.name,
            variant: item.variant || null,
            addons: verifiedAddons,
            quantity: item.quantity,
            unitPrice,
            unitCost: product.costPrice,
            subtotal,
            notes: item.notes || null,
          };
        });

      await tx.orderItem.createMany({ data: newItems });

      const prevSubtotal =
        existing.subtotalAmount > 0
          ? existing.subtotalAmount
          : existing.items.reduce((s, i) => s + i.subtotal, 0);
      const nextSubtotal = prevSubtotal + addedSubtotal;
      const nextDiscount = computeDiscountAmount(
        nextSubtotal,
        existing.discountType,
        existing.discountValue
      );
      const nextTotal = Math.max(0, nextSubtotal - nextDiscount);

      const mergedNotes = input.notes
        ? existing.notes
          ? `${existing.notes} | Tambahan: ${input.notes}`
          : input.notes
        : existing.notes;

      return tx.order.update({
        where: { id: existing.id },
        data: {
          subtotalAmount: nextSubtotal,
          discountAmount: nextDiscount,
          totalAmount: nextTotal,
          notes: mergedNotes,
          // Munculkan lagi di antrean aktif bila sebelumnya sudah selesai dibuat
          orderStatus:
            existing.orderStatus === "COMPLETED" ||
            existing.orderStatus === "READY"
              ? "PENDING"
              : existing.orderStatus,
        },
        include: {
          cashier: { select: { id: true, name: true } },
          items: { orderBy: { id: "asc" } },
        },
      });
    });

    const session = await getAdminSession();
    const addedCount = input.items.reduce((s, i) => s + i.quantity, 0);
    await recordAuditLog({
      action: "ORDER_ITEMS_ADDED",
      entityType: "Order",
      entityId: order.id,
      summary: `Menambahkan ${addedCount} item ke tagihan ${order.orderCode} (${order.customerName}), total kini ${formatIDR(order.totalAmount)}`,
      session,
    });

    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    if (error instanceof OrderItemsError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    console.error("[POST /api/admin/orders/[id]/items] Error:", error);
    return NextResponse.json(
      { error: "Gagal menambahkan menu ke tagihan meja." },
      { status: 500 }
    );
  }
}
