import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

function escapeSqlValue(value: unknown): string {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "NULL";
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  if (value instanceof Date) {
    return `'${value.toISOString()}'`;
  }
  const str = typeof value === "object" ? JSON.stringify(value) : String(value);
  return `'${str.replace(/'/g, "''")}'`;
}

function buildInsertStatements(
  tableName: string,
  rows: Record<string, unknown>[]
): string {
  if (rows.length === 0) return `-- Table "${tableName}": 0 rows\n`;
  const columns = Object.keys(rows[0]);
  const colList = columns.map((c) => `"${c}"`).join(", ");
  const lines = [`-- Table "${tableName}": ${rows.length} rows`];
  for (const row of rows) {
    const vals = columns.map((c) => escapeSqlValue(row[c])).join(", ");
    lines.push(
      `INSERT INTO "${tableName}" (${colList}) VALUES (${vals}) ON CONFLICT DO NOTHING;`
    );
  }
  return lines.join("\n") + "\n\n";
}

export async function GET(request: Request) {
  try {
    const session = await getAdminSession();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Akses ditolak. Backup hanya untuk Admin Sistem." },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const format = (searchParams.get("format") || "summary").toLowerCase();

    if (format === "summary") {
      const [
        users,
        categories,
        products,
        bundles,
        promos,
        customers,
        orders,
        expenses,
        shiftClosings,
        messages,
        auditLogs,
      ] = await Promise.all([
        prisma.user.count(),
        prisma.category.count(),
        prisma.product.count(),
        prisma.bundle.count(),
        prisma.promo.count(),
        prisma.customer.count(),
        prisma.order.count(),
        prisma.expense.count(),
        prisma.shiftClosing.count(),
        prisma.contactMessage.count(),
        prisma.auditLog.count(),
      ]);

      return NextResponse.json({
        status: "healthy",
        timestamp: new Date().toISOString(),
        counts: {
          users,
          categories,
          products,
          bundles,
          promos,
          customers,
          orders,
          expenses,
          shiftClosings,
          messages,
          auditLogs,
        },
      });
    }

    const [
      users,
      categories,
      products,
      bundles,
      bundleItems,
      promos,
      customers,
      orders,
      orderItems,
      expenses,
      shiftClosings,
      storeSettings,
      contactMessages,
      auditLogs,
    ] = await Promise.all([
      prisma.user.findMany({
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      prisma.category.findMany(),
      prisma.product.findMany(),
      prisma.bundle.findMany(),
      prisma.bundleItem.findMany(),
      prisma.promo.findMany(),
      prisma.customer.findMany(),
      prisma.order.findMany(),
      prisma.orderItem.findMany(),
      prisma.expense.findMany(),
      prisma.shiftClosing.findMany(),
      prisma.storeSetting.findMany(),
      prisma.contactMessage.findMany(),
      prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 1000 }),
    ]);

    const dateTag = new Date().toISOString().slice(0, 10);

    await recordAuditLog({
      action: "SYSTEM_BACKUP",
      entityType: "Database",
      entityId: format.toUpperCase(),
      summary: `Unduh backup database format .${format} (${orders.length} pesanan, ${products.length} menu)`,
      metadata: { format, orders: orders.length, products: products.length },
      session,
    });

    if (format === "sql") {
      const header = `-- Warkop Kita PostgreSQL / Supabase Logical Snapshot\n-- Generated: ${new Date().toISOString()}\n-- Note: Password hash tidak disertakan demi keamanan.\n\nBEGIN;\n\n`;
      const body =
        buildInsertStatements("categories", categories as unknown as Record<string, unknown>[]) +
        buildInsertStatements("products", products as unknown as Record<string, unknown>[]) +
        buildInsertStatements("bundles", bundles as unknown as Record<string, unknown>[]) +
        buildInsertStatements("bundle_items", bundleItems as unknown as Record<string, unknown>[]) +
        buildInsertStatements("promos", promos as unknown as Record<string, unknown>[]) +
        buildInsertStatements("customers", customers as unknown as Record<string, unknown>[]) +
        buildInsertStatements("orders", orders as unknown as Record<string, unknown>[]) +
        buildInsertStatements("order_items", orderItems as unknown as Record<string, unknown>[]) +
        buildInsertStatements("expenses", expenses as unknown as Record<string, unknown>[]) +
        buildInsertStatements("shift_closings", shiftClosings as unknown as Record<string, unknown>[]) +
        buildInsertStatements("store_settings", storeSettings as unknown as Record<string, unknown>[]) +
        buildInsertStatements("contact_messages", contactMessages as unknown as Record<string, unknown>[]) +
        "COMMIT;\n";

      return new NextResponse(header + body, {
        status: 200,
        headers: {
          "Content-Type": "application/sql; charset=utf-8",
          "Content-Disposition": `attachment; filename="warkop-kita-backup-${dateTag}.sql"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const payload = {
      app: "Warkop Kita",
      exportedAt: new Date().toISOString(),
      exportedBy: session.email,
      data: {
        users,
        categories,
        products,
        bundles,
        bundleItems,
        promos,
        customers,
        orders,
        orderItems,
        expenses,
        shiftClosings,
        storeSettings,
        contactMessages,
        auditLogs,
      },
    };

    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="warkop-kita-backup-${dateTag}.json"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("[GET /api/admin/backup] Error:", error);
    return NextResponse.json(
      { error: "Gagal membuat backup database." },
      { status: 500 }
    );
  }
}
