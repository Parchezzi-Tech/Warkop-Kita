import { NextResponse } from "next/server";
import { OrderSource, OrderStatus, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { computeDiscountAmount, createOrderSchema } from "@/lib/validators";
import { formatIDR, generateOrderCode } from "@/lib/format";

class InsufficientStockError extends Error {
  status = 400;
  constructor(message: string) {
    super(message);
    this.name = "InsufficientStockError";
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get("status");
    const paymentStatusParam = searchParams.get("paymentStatus");
    const sourceParam = searchParams.get("source");
    const activeOnly = searchParams.get("activeOnly") === "true";
    const limitParam = Number(searchParams.get("limit") || "100");
    const take = Number.isFinite(limitParam)
      ? Math.min(Math.max(limitParam, 1), 200)
      : 100;

    const validStatuses: OrderStatus[] = [
      "PENDING",
      "PREPARING",
      "READY",
      "COMPLETED",
      "CANCELLED",
    ];
    const validPaymentStatuses: PaymentStatus[] = ["UNPAID", "PAID", "REFUNDED"];
    const validSources: OrderSource[] = ["POS", "ONLINE"];

    const statusFilter =
      statusParam && validStatuses.includes(statusParam as OrderStatus)
        ? (statusParam as OrderStatus)
        : undefined;

    const paymentFilter =
      paymentStatusParam &&
      validPaymentStatuses.includes(paymentStatusParam as PaymentStatus)
        ? (paymentStatusParam as PaymentStatus)
        : undefined;

    const sourceFilter =
      sourceParam && validSources.includes(sourceParam as OrderSource)
        ? (sourceParam as OrderSource)
        : undefined;

    const [orders, grouped, unpaidCount] = await Promise.all([
      prisma.order.findMany({
        where: {
          ...(activeOnly
            ? { orderStatus: { in: ["PENDING", "PREPARING", "READY"] } }
            : statusFilter
              ? { orderStatus: statusFilter }
              : {}),
          ...(paymentFilter
            ? {
                paymentStatus: paymentFilter,
                orderStatus: { not: "CANCELLED" },
              }
            : {}),
          ...(sourceFilter ? { source: sourceFilter } : {}),
        },
        include: {
          cashier: { select: { id: true, name: true } },
          items: { orderBy: { id: "asc" } },
        },
        orderBy: { createdAt: "desc" },
        take,
      }),
      prisma.order.groupBy({
        by: ["orderStatus"],
        _count: { _all: true },
      }),
      prisma.order.count({
        where: {
          paymentStatus: "UNPAID",
          orderStatus: { not: "CANCELLED" },
        },
      }),
    ]);

    const counts: Record<string, number> = {
      ALL: 0,
      PENDING: 0,
      PREPARING: 0,
      READY: 0,
      COMPLETED: 0,
      CANCELLED: 0,
      ACTIVE: 0,
      UNPAID: unpaidCount,
    };

    for (const row of grouped) {
      counts[row.orderStatus] = row._count._all;
      counts.ALL += row._count._all;
      if (
        row.orderStatus === "PENDING" ||
        row.orderStatus === "PREPARING" ||
        row.orderStatus === "READY"
      ) {
        counts.ACTIVE += row._count._all;
      }
    }

    return NextResponse.json({ orders, counts });
  } catch (error) {
    console.error("[GET /api/admin/orders] Error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar pesanan." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await getAdminSession();
    const body = await request.json();
    const parsed = createOrderSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message || "Data pesanan tidak valid.",
        },
        { status: 400 }
      );
    }

    const input = parsed.data;

    const qtyByProduct = new Map<string, number>();
    for (const item of input.items) {
      qtyByProduct.set(
        item.productId,
        (qtyByProduct.get(item.productId) ?? 0) + item.quantity
      );
    }

    const productIds = Array.from(qtyByProduct.keys());

    const order = await prisma.$transaction(async (tx) => {
      const dbProducts = await tx.product.findMany({
        where: { id: { in: productIds } },
      });

      const productMap = new Map(dbProducts.map((p) => [p.id, p]));

      for (const [productId, requiredQty] of qtyByProduct.entries()) {
        const product = productMap.get(productId);
        if (!product) {
          throw new InsufficientStockError(
            "Salah satu menu di keranjang sudah tidak tersedia."
          );
        }
        if (!product.isAvailable) {
          throw new InsufficientStockError(
            `Menu "${product.name}" sedang habis / nonaktif.`
          );
        }
        if (product.stock < requiredQty) {
          throw new InsufficientStockError(
            `Stok "${product.name}" tidak mencukupi (sisa ${product.stock}, diminta ${requiredQty}).`
          );
        }

        const updated = await tx.product.updateMany({
          where: { id: productId, stock: { gte: requiredQty } },
          data: { stock: { decrement: requiredQty } },
        });

        if (updated.count === 0) {
          throw new InsufficientStockError(
            `Stok "${product.name}" baru saja berubah dan tidak mencukupi.`
          );
        }
      }

      let subtotalAmount = 0;
      const itemsToCreate = input.items.map((item) => {
        const product = productMap.get(item.productId)!;
        const subtotal = product.price * item.quantity;
        subtotalAmount += subtotal;
        return {
          productId: product.id,
          productName: product.name,
          variant: item.variant || null,
          quantity: item.quantity,
          unitPrice: product.price,
          unitCost: product.costPrice,
          subtotal,
          notes: item.notes || null,
        };
      });

      const discountAmount = computeDiscountAmount(
        subtotalAmount,
        input.discountType,
        input.discountValue
      );
      const totalAmount = Math.max(0, subtotalAmount - discountAmount);

      return tx.order.create({
        data: {
          orderCode: generateOrderCode(),
          customerName: input.customerName,
          tableOrAddress: input.tableOrAddress || null,
          orderType: input.orderType,
          source: input.source,
          subtotalAmount,
          discountType: input.discountType,
          discountValue: input.discountType === "NONE" ? 0 : input.discountValue,
          discountAmount,
          totalAmount,
          paymentMethod: input.paymentMethod,
          paymentStatus: input.paymentStatus,
          orderStatus: "PENDING",
          notes: input.notes || null,
          cashierId: session?.sub ?? null,
          items: { create: itemsToCreate },
        },
        include: {
          cashier: { select: { id: true, name: true } },
          items: { orderBy: { id: "asc" } },
        },
      });
    });

    await recordAuditLog({
      action: "ORDER_CREATED",
      entityType: "Order",
      entityId: order.id,
      summary: `Pesanan baru ${order.orderCode} (${order.customerName}, ${formatIDR(order.totalAmount)}, ${order.paymentStatus === "PAID" ? "Lunas" : "Bayar Nanti"})`,
      session,
    });

    if (order.discountAmount > 0) {
      await recordAuditLog({
        action: "ORDER_DISCOUNT",
        entityType: "Order",
        entityId: order.id,
        summary: `Diskon ${formatIDR(order.discountAmount)} pada pesanan ${order.orderCode} (${order.customerName})`,
        metadata: {
          discountType: order.discountType,
          discountValue: order.discountValue,
          discountAmount: order.discountAmount,
        },
        session,
      });
    }

    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    if (error instanceof InsufficientStockError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("[POST /api/admin/orders] Error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan pesanan. Silakan coba lagi." },
      { status: 500 }
    );
  }
}
