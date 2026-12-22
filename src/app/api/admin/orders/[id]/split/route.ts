import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { computeDiscountAmount, splitOrderSchema } from "@/lib/validators";
import { formatIDR, generateOrderCode } from "@/lib/format";

class SplitError extends Error {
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
    const session = await getAdminSession();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = splitOrderSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data pisah tagihan tidak valid." },
        { status: 400 }
      );
    }

    const input = parsed.data;

    const result = await prisma.$transaction(async (tx) => {
      const source = await tx.order.findUnique({
        where: { id },
        include: { items: true },
      });

      if (!source) {
        throw new SplitError("Tagihan asal tidak ditemukan.", 404);
      }
      if (source.paymentStatus === "PAID") {
        throw new SplitError("Tagihan ini sudah lunas dan tidak bisa dipisah.");
      }
      if (source.orderStatus === "CANCELLED") {
        throw new SplitError("Tagihan yang dibatalkan tidak bisa dipisah.");
      }

      const itemMap = new Map(source.items.map((item) => [item.id, item]));
      const splitCreates: Array<{
        productId: string | null;
        productName: string;
        variant: string | null;
        quantity: number;
        unitPrice: number;
        unitCost: number;
        subtotal: number;
        notes: string | null;
      }> = [];

      let splitSubtotal = 0;
      let totalSourceRemainingQty = 0;

      // Track quantities being moved per item
      const moveMap = new Map<string, number>();
      for (const reqItem of input.splitItems) {
        const dbItem = itemMap.get(reqItem.orderItemId);
        if (!dbItem) {
          throw new SplitError("Item yang dipilih tidak ada di tagihan asal.");
        }
        const already = moveMap.get(reqItem.orderItemId) || 0;
        const totalMove = already + reqItem.quantity;
        if (totalMove > dbItem.quantity) {
          throw new SplitError(
            `Jumlah pisah untuk "${dbItem.productName}" melebihi jumlah di tagihan (${dbItem.quantity}).`
          );
        }
        moveMap.set(reqItem.orderItemId, totalMove);
      }

      for (const dbItem of source.items) {
        const moveQty = moveMap.get(dbItem.id) || 0;
        const remainQty = dbItem.quantity - moveQty;
        totalSourceRemainingQty += remainQty;

        if (moveQty > 0) {
          const movedSub = dbItem.unitPrice * moveQty;
          splitSubtotal += movedSub;
          splitCreates.push({
            productId: dbItem.productId,
            productName: dbItem.productName,
            variant: dbItem.variant,
            quantity: moveQty,
            unitPrice: dbItem.unitPrice,
            unitCost: dbItem.unitCost,
            subtotal: movedSub,
            notes: dbItem.notes,
          });
        }
      }

      if (splitCreates.length === 0) {
        throw new SplitError("Pilih minimal satu item untuk dipisah.");
      }
      if (totalSourceRemainingQty === 0) {
        throw new SplitError(
          "Semua item dipilih. Gunakan tombol 'Bayar & Struk' untuk melunasi seluruh tagihan sekaligus."
        );
      }

      // 1. Update / delete items on source order
      let nextSourceSubtotal = 0;
      for (const dbItem of source.items) {
        const moveQty = moveMap.get(dbItem.id) || 0;
        const remainQty = dbItem.quantity - moveQty;
        if (moveQty > 0) {
          if (remainQty === 0) {
            await tx.orderItem.delete({ where: { id: dbItem.id } });
          } else {
            const nextSub = dbItem.unitPrice * remainQty;
            nextSourceSubtotal += nextSub;
            await tx.orderItem.update({
              where: { id: dbItem.id },
              data: { quantity: remainQty, subtotal: nextSub },
            });
          }
        } else {
          nextSourceSubtotal += dbItem.subtotal;
        }
      }

      const nextSourceDiscount = computeDiscountAmount(
        nextSourceSubtotal,
        source.discountType,
        source.discountValue
      );
      const updatedSource = await tx.order.update({
        where: { id: source.id },
        data: {
          subtotalAmount: nextSourceSubtotal,
          discountAmount: nextSourceDiscount,
          totalAmount: Math.max(0, nextSourceSubtotal - nextSourceDiscount),
        },
        include: {
          cashier: { select: { id: true, name: true } },
          items: { orderBy: { id: "asc" } },
        },
      });

      // 2. Create child split order
      const splitDiscount = computeDiscountAmount(
        splitSubtotal,
        input.discountType,
        input.discountValue
      );
      const splitTotal = Math.max(0, splitSubtotal - splitDiscount);

      const splitOrder = await tx.order.create({
        data: {
          orderCode: generateOrderCode(),
          customerName: input.customerName,
          tableOrAddress: input.tableOrAddress || source.tableOrAddress,
          orderType: source.orderType,
          source: source.source,
          subtotalAmount: splitSubtotal,
          discountType: input.discountType,
          discountValue:
            input.discountType === "NONE" ? 0 : input.discountValue,
          discountAmount: splitDiscount,
          totalAmount: splitTotal,
          paymentMethod: input.payNow ? input.paymentMethod : "CASH",
          paymentStatus: input.payNow ? "PAID" : "UNPAID",
          orderStatus: input.payNow ? "COMPLETED" : source.orderStatus,
          notes: `Pisah tagihan dari ${source.orderCode}`,
          cashierId: session?.sub ?? source.cashierId,
          items: { create: splitCreates },
        },
        include: {
          cashier: { select: { id: true, name: true } },
          items: { orderBy: { id: "asc" } },
        },
      });

      return { splitOrder, sourceOrder: updatedSource };
    });

    await recordAuditLog({
      action: "ORDER_SPLIT",
      entityType: "Order",
      entityId: result.splitOrder.id,
      summary: `Pisah tagihan dari ${result.sourceOrder.orderCode} menjadi ${result.splitOrder.orderCode} (${result.splitOrder.customerName}, ${formatIDR(result.splitOrder.totalAmount)})`,
      metadata: {
        sourceOrderCode: result.sourceOrder.orderCode,
        splitOrderCode: result.splitOrder.orderCode,
        splitTotal: result.splitOrder.totalAmount,
      },
      session,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof SplitError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    console.error("[POST /api/admin/orders/[id]/split] Error:", error);
    return NextResponse.json(
      { error: "Gagal memisah tagihan." },
      { status: 500 }
    );
  }
}
