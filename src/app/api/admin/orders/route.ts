import { NextResponse } from "next/server";
import { OrderSource, OrderStatus, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { computeDiscountAmount, createOrderSchema } from "@/lib/validators";
import { formatIDR, generateOrderCode } from "@/lib/format";

class OrderValidationError extends Error {
  status = 400;
  constructor(message: string) {
    super(message);
    this.name = "OrderValidationError";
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
          customer: { select: { id: true, name: true, phone: true, stamps: true } },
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

    const order = await prisma.$transaction(async (tx) => {
      // 1. Collect all products & bundles referenced
      const bundleIds = Array.from(
        new Set(
          input.items
            .map((i) => i.bundleId)
            .filter((v): v is string => Boolean(v))
        )
      );
      const dbBundles =
        bundleIds.length > 0
          ? await tx.bundle.findMany({
              where: { id: { in: bundleIds } },
              include: { items: true },
            })
          : [];
      const bundleMap = new Map(dbBundles.map((b) => [b.id, b]));

      const qtyByProduct = new Map<string, number>();
      for (const item of input.items) {
        if (item.bundleId) {
          const bundle = bundleMap.get(item.bundleId);
          if (!bundle || !bundle.isActive) {
            throw new OrderValidationError(
              "Salah satu menu paket sudah tidak aktif."
            );
          }
          for (const bi of bundle.items) {
            qtyByProduct.set(
              bi.productId,
              (qtyByProduct.get(bi.productId) ?? 0) + bi.quantity * item.quantity
            );
          }
        } else if (item.productId) {
          qtyByProduct.set(
            item.productId,
            (qtyByProduct.get(item.productId) ?? 0) + item.quantity
          );
        }
      }

      const productIds = Array.from(qtyByProduct.keys());
      const dbProducts = await tx.product.findMany({
        where: { id: { in: productIds } },
      });
      const productMap = new Map(dbProducts.map((p) => [p.id, p]));

      // 2. Atomic stock validation & deduction
      for (const [productId, requiredQty] of qtyByProduct.entries()) {
        const product = productMap.get(productId);
        if (!product) {
          throw new OrderValidationError(
            "Salah satu menu di keranjang sudah tidak tersedia."
          );
        }
        if (!product.isAvailable) {
          throw new OrderValidationError(
            `Menu "${product.name}" sedang habis / nonaktif.`
          );
        }
        if (product.stock < requiredQty) {
          throw new OrderValidationError(
            `Stok "${product.name}" tidak mencukupi (sisa ${product.stock}, diminta ${requiredQty}).`
          );
        }

        const updated = await tx.product.updateMany({
          where: { id: productId, stock: { gte: requiredQty } },
          data: { stock: { decrement: requiredQty } },
        });

        if (updated.count === 0) {
          throw new OrderValidationError(
            `Stok "${product.name}" baru saja berubah dan tidak mencukupi.`
          );
        }
      }

      // 3. Build order items with verified add-on prices & bundle HPP
      let subtotalAmount = 0;
      let cheapestUnitPrice = Infinity;

      const itemsToCreate = input.items.map((item) => {
        if (item.bundleId) {
          const bundle = bundleMap.get(item.bundleId)!;
          const bundleCost = bundle.items.reduce((sum, bi) => {
            const prod = productMap.get(bi.productId);
            return sum + (prod?.costPrice || 0) * bi.quantity;
          }, 0);
          const bundleDetail = bundle.items
            .map((bi) => {
              const prod = productMap.get(bi.productId);
              return `${bi.quantity}x ${prod?.name || "Menu"}`;
            })
            .join(" + ");

          const unitPrice = bundle.price;
          const subtotal = unitPrice * item.quantity;
          subtotalAmount += subtotal;
          if (unitPrice < cheapestUnitPrice) cheapestUnitPrice = unitPrice;

          return {
            productId: null,
            bundleId: bundle.id,
            productName: `[Paket] ${bundle.name}`,
            variant: item.variant || bundleDetail || null,
            addons: [],
            quantity: item.quantity,
            unitPrice,
            unitCost: bundleCost,
            subtotal,
            notes: item.notes || null,
          };
        }

        const product = productMap.get(item.productId!)!;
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
        subtotalAmount += subtotal;
        if (unitPrice < cheapestUnitPrice) cheapestUnitPrice = unitPrice;

        return {
          productId: product.id,
          bundleId: null,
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

      // 4. Customer lookup / auto-register & stamp redemption
      let resolvedCustomer = null;
      if (input.customerId) {
        resolvedCustomer = await tx.customer.findUnique({
          where: { id: input.customerId },
        });
      } else if (input.customerPhone && input.customerPhone.length >= 8) {
        const cleanPhone = input.customerPhone.replace(/[^0-9]/g, "");
        resolvedCustomer = await tx.customer.findUnique({
          where: { phone: cleanPhone },
        });
        if (!resolvedCustomer) {
          resolvedCustomer = await tx.customer.create({
            data: {
              phone: cleanPhone,
              name: input.customerName,
              stamps: 0,
            },
          });
        }
      }

      let stampsRedeemed = 0;
      let rewardDiscount = 0;
      let promoName = input.promoName || null;

      if (input.redeemStamps && resolvedCustomer) {
        if (resolvedCustomer.stamps < 10) {
          throw new OrderValidationError(
            `Stamp ${resolvedCustomer.name} baru ${resolvedCustomer.stamps}/10, belum cukup untuk ditukar.`
          );
        }
        stampsRedeemed = 10;
        rewardDiscount = Number.isFinite(cheapestUnitPrice)
          ? cheapestUnitPrice
          : 0;
        promoName = promoName
          ? `${promoName} + Tukar 10 Stamp`
          : "Tukar 10 Stamp (Gratis 1 Menu)";
      }

      const baseDiscount = computeDiscountAmount(
        subtotalAmount,
        input.discountType,
        input.discountValue
      );
      const discountAmount = Math.min(
        subtotalAmount,
        baseDiscount + rewardDiscount
      );
      const totalAmount = Math.max(0, subtotalAmount - discountAmount);

      // 5. Compute Cash / Change / Split Payment breakdown
      let cashAmount = 0;
      let nonCashAmount = 0;
      let nonCashMethod: string | null = null;
      let cashReceived = 0;
      let changeAmount = 0;

      if (input.paymentStatus === "PAID") {
        if (input.paymentMethod === "CASH") {
          cashAmount = totalAmount;
          cashReceived =
            input.cashReceived && input.cashReceived >= totalAmount
              ? input.cashReceived
              : totalAmount;
          changeAmount = Math.max(0, cashReceived - totalAmount);
        } else if (input.paymentMethod === "SPLIT") {
          const splitCash = Math.min(Math.max(input.cashAmount || 0, 0), totalAmount);
          const splitNonCash =
            input.nonCashAmount > 0
              ? input.nonCashAmount
              : Math.max(0, totalAmount - splitCash);
          if (splitCash + splitNonCash !== totalAmount) {
            throw new OrderValidationError(
              `Total bayar campuran (${formatIDR(splitCash + splitNonCash)}) harus sama dengan tagihan (${formatIDR(totalAmount)}).`
            );
          }
          cashAmount = splitCash;
          nonCashAmount = splitNonCash;
          nonCashMethod = input.nonCashMethod || "QRIS";
          cashReceived =
            input.cashReceived && input.cashReceived >= splitCash
              ? input.cashReceived
              : splitCash;
          changeAmount = Math.max(0, cashReceived - splitCash);
        } else {
          nonCashAmount = totalAmount;
          nonCashMethod = input.paymentMethod;
        }
      }

      // 6. Update customer stamps & visits
      const stampsEarned =
        resolvedCustomer && input.paymentStatus === "PAID" && stampsRedeemed === 0
          ? 1
          : 0;

      if (resolvedCustomer) {
        await tx.customer.update({
          where: { id: resolvedCustomer.id },
          data: {
            stamps: {
              increment: stampsEarned - stampsRedeemed,
            },
            ...(input.paymentStatus === "PAID"
              ? {
                  totalVisits: { increment: 1 },
                  totalSpent: { increment: totalAmount },
                }
              : {}),
            ...(stampsRedeemed > 0 ? { freeRedeems: { increment: 1 } } : {}),
          },
        });
      }

      return tx.order.create({
        data: {
          orderCode: generateOrderCode(),
          customerName: input.customerName,
          customerId: resolvedCustomer?.id ?? null,
          tableOrAddress: input.tableOrAddress || null,
          orderType: input.orderType,
          source: input.source,
          subtotalAmount,
          discountType:
            rewardDiscount > 0 && input.discountType === "NONE"
              ? "FIXED"
              : input.discountType,
          discountValue:
            rewardDiscount > 0 && input.discountType === "NONE"
              ? discountAmount
              : input.discountType === "NONE"
                ? 0
                : input.discountValue,
          discountAmount,
          promoName,
          totalAmount,
          paymentMethod: input.paymentMethod,
          cashReceived,
          changeAmount,
          cashAmount,
          nonCashAmount,
          nonCashMethod,
          stampsEarned,
          stampsRedeemed,
          paymentStatus: input.paymentStatus,
          orderStatus: "PENDING",
          notes: input.notes || null,
          cashierId: session?.sub ?? null,
          items: { create: itemsToCreate },
        },
        include: {
          cashier: { select: { id: true, name: true } },
          customer: { select: { id: true, name: true, phone: true, stamps: true } },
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
        summary: `Potongan ${formatIDR(order.discountAmount)}${order.promoName ? ` (${order.promoName})` : ""} pada pesanan ${order.orderCode}`,
        metadata: {
          discountType: order.discountType,
          discountValue: order.discountValue,
          discountAmount: order.discountAmount,
          promoName: order.promoName,
        },
        session,
      });
    }

    return NextResponse.json({ order }, { status: 201 });
  } catch (error) {
    if (error instanceof OrderValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("[POST /api/admin/orders] Error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan pesanan. Silakan coba lagi." },
      { status: 500 }
    );
  }
}
