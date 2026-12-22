import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { recordAuditLog, AuditActionType } from "@/lib/audit";
import { computeDiscountAmount, updateOrderSchema } from "@/lib/validators";
import {
  formatIDR,
  ORDER_STATUS_META,
  PAYMENT_METHOD_LABELS,
} from "@/lib/format";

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

    const session = await getAdminSession();
    const auditEvents: Array<{ action: AuditActionType; summary: string }> = [];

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
        auditEvents.push({
          action: "ORDER_CANCELLED",
          summary: `Membatalkan pesanan ${existing.orderCode} (${existing.customerName}, ${formatIDR(existing.totalAmount)}) — stok dikembalikan`,
        });
      }

      const data: Record<string, unknown> = {};
      if (parsed.data.orderStatus !== undefined) {
        data.orderStatus = parsed.data.orderStatus;
        if (
          parsed.data.orderStatus !== existing.orderStatus &&
          parsed.data.orderStatus !== "CANCELLED"
        ) {
          const nextLabel =
            ORDER_STATUS_META[parsed.data.orderStatus]?.label ||
            parsed.data.orderStatus;
          auditEvents.push({
            action: "ORDER_STATUS_CHANGED",
            summary: `Status pesanan ${existing.orderCode} (${existing.customerName}) diubah menjadi "${nextLabel}"`,
          });
        }
      }
      if (parsed.data.paymentStatus !== undefined) {
        data.paymentStatus = parsed.data.paymentStatus;
      }
      if (parsed.data.paymentMethod !== undefined) {
        data.paymentMethod = parsed.data.paymentMethod;
      }
      if (parsed.data.orderType !== undefined) {
        data.orderType = parsed.data.orderType;
      }
      if (parsed.data.tableOrAddress !== undefined) {
        data.tableOrAddress = parsed.data.tableOrAddress;
        if (parsed.data.tableOrAddress !== existing.tableOrAddress) {
          auditEvents.push({
            action: "TABLE_MOVED",
            summary: `Pindah meja pesanan ${existing.orderCode}: "${existing.tableOrAddress || "-"}" → "${parsed.data.tableOrAddress || "-"}"`,
          });
        }
      }
      if (parsed.data.notes !== undefined) {
        data.notes = parsed.data.notes;
      }

      let computedTotal = existing.totalAmount;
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
        computedTotal = Math.max(0, subtotal - discountAmount);
        data.subtotalAmount = subtotal;
        data.discountType = nextType;
        data.discountValue = nextVal;
        data.discountAmount = discountAmount;
        data.totalAmount = computedTotal;
        if (discountAmount > 0 && discountAmount !== existing.discountAmount) {
          auditEvents.push({
            action: "ORDER_DISCOUNT",
            summary: `Diskon ${formatIDR(discountAmount)} pada pesanan ${existing.orderCode} (${existing.customerName})`,
          });
        }
      }

      if (
        parsed.data.paymentStatus === "PAID" &&
        existing.paymentStatus !== "PAID"
      ) {
        const method =
          PAYMENT_METHOD_LABELS[
            parsed.data.paymentMethod ?? existing.paymentMethod
          ] || existing.paymentMethod;
        auditEvents.push({
          action: "ORDER_PAID",
          summary: `Pelunasan tagihan ${existing.orderCode} (${existing.customerName}) sebesar ${formatIDR(computedTotal)} via ${method}`,
        });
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

    for (const evt of auditEvents) {
      await recordAuditLog({
        action: evt.action,
        entityType: "Order",
        entityId: updatedOrder.id,
        summary: evt.summary,
        session,
      });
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
