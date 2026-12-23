import { prisma } from "./prisma";
import { AdminSessionPayload } from "./jwt";

export type AuditActionType =
  | "ORDER_CREATED"
  | "ORDER_ITEMS_ADDED"
  | "ORDER_PAID"
  | "ORDER_STATUS_CHANGED"
  | "ORDER_CANCELLED"
  | "ORDER_DISCOUNT"
  | "ORDER_SPLIT"
  | "TABLE_MOVED"
  | "PRODUCT_CREATED"
  | "PRODUCT_UPDATED"
  | "STOCK_UPDATED"
  | "PRODUCT_DELETED"
  | "EXPENSE_CREATED"
  | "EXPENSE_DELETED"
  | "SHIFT_CLOSED"
  | "CMS_UPDATED"
  | "SETTINGS_UPDATED"
  | "USER_CHANGED"
  | "USER_LOGIN"
  | "SYSTEM_BACKUP"
  | "PROMO_CHANGED"
  | "BUNDLE_CHANGED"
  | "CUSTOMER_CHANGED";

export type AuditScope = "BUSINESS" | "SYSTEM";

export const AUDIT_ACTION_META: Record<
  string,
  {
    label: string;
    techLabel: string;
    dotClass: string;
    group: string;
    techGroup: "AUTH" | "CMS_CONFIG" | "OPERATIONAL";
    scope: AuditScope;
  }
> = {
  ORDER_CREATED: {
    label: "Pesanan Baru",
    techLabel: "Order Created",
    dotClass: "bg-emerald-400",
    group: "ORDERS",
    techGroup: "OPERATIONAL",
    scope: "BUSINESS",
  },
  ORDER_ITEMS_ADDED: {
    label: "Tambah Pesanan Meja",
    techLabel: "Order Items Appended",
    dotClass: "bg-sky-400",
    group: "ORDERS",
    techGroup: "OPERATIONAL",
    scope: "BUSINESS",
  },
  ORDER_PAID: {
    label: "Pelunasan Tagihan",
    techLabel: "Order Payment Settled",
    dotClass: "bg-emerald-400",
    group: "FINANCE",
    techGroup: "OPERATIONAL",
    scope: "BUSINESS",
  },
  ORDER_STATUS_CHANGED: {
    label: "Status Pesanan",
    techLabel: "Order Status Mutated",
    dotClass: "bg-zinc-400",
    group: "ORDERS",
    techGroup: "OPERATIONAL",
    scope: "BUSINESS",
  },
  ORDER_CANCELLED: {
    label: "Pembatalan Pesanan",
    techLabel: "Order Cancelled",
    dotClass: "bg-rose-400",
    group: "RISK",
    techGroup: "OPERATIONAL",
    scope: "BUSINESS",
  },
  ORDER_DISCOUNT: {
    label: "Potongan Harga / Diskon",
    techLabel: "Discount Applied",
    dotClass: "bg-amber-400",
    group: "RISK",
    techGroup: "OPERATIONAL",
    scope: "BUSINESS",
  },
  ORDER_SPLIT: {
    label: "Pisah Tagihan",
    techLabel: "Order Split Transaction",
    dotClass: "bg-sky-400",
    group: "ORDERS",
    techGroup: "OPERATIONAL",
    scope: "BUSINESS",
  },
  TABLE_MOVED: {
    label: "Pindah Meja",
    techLabel: "Table Reassigned",
    dotClass: "bg-sky-400",
    group: "ORDERS",
    techGroup: "OPERATIONAL",
    scope: "BUSINESS",
  },
  PRODUCT_CREATED: {
    label: "Tambah Menu Baru",
    techLabel: "Product Created",
    dotClass: "bg-emerald-400",
    group: "INVENTORY",
    techGroup: "OPERATIONAL",
    scope: "BUSINESS",
  },
  PRODUCT_UPDATED: {
    label: "Ubah Menu & Harga",
    techLabel: "Product Updated",
    dotClass: "bg-zinc-400",
    group: "INVENTORY",
    techGroup: "OPERATIONAL",
    scope: "BUSINESS",
  },
  STOCK_UPDATED: {
    label: "Perubahan Stok",
    techLabel: "Inventory Stock Adjusted",
    dotClass: "bg-amber-400",
    group: "INVENTORY",
    techGroup: "OPERATIONAL",
    scope: "BUSINESS",
  },
  PRODUCT_DELETED: {
    label: "Hapus Menu",
    techLabel: "Product Deleted",
    dotClass: "bg-rose-400",
    group: "RISK",
    techGroup: "OPERATIONAL",
    scope: "BUSINESS",
  },
  EXPENSE_CREATED: {
    label: "Catat Pengeluaran",
    techLabel: "Expense Recorded",
    dotClass: "bg-amber-400",
    group: "FINANCE",
    techGroup: "OPERATIONAL",
    scope: "BUSINESS",
  },
  EXPENSE_DELETED: {
    label: "Hapus Pengeluaran",
    techLabel: "Expense Deleted",
    dotClass: "bg-rose-400",
    group: "RISK",
    techGroup: "OPERATIONAL",
    scope: "BUSINESS",
  },
  SHIFT_CLOSED: {
    label: "Tutup Kasir",
    techLabel: "Shift Closing Committed",
    dotClass: "bg-emerald-400",
    group: "FINANCE",
    techGroup: "OPERATIONAL",
    scope: "BUSINESS",
  },
  CMS_UPDATED: {
    label: "Pembaruan Konten Website",
    techLabel: "CMS Content Mutation",
    dotClass: "bg-sky-400",
    group: "SYSTEM",
    techGroup: "CMS_CONFIG",
    scope: "SYSTEM",
  },
  SETTINGS_UPDATED: {
    label: "Pengaturan Maps & Kontak",
    techLabel: "StoreSetting Config Update",
    dotClass: "bg-sky-400",
    group: "SYSTEM",
    techGroup: "CMS_CONFIG",
    scope: "SYSTEM",
  },
  USER_CHANGED: {
    label: "Perubahan Akun & Hak Akses",
    techLabel: "RBAC User Account Mutation",
    dotClass: "bg-amber-400",
    group: "SYSTEM",
    techGroup: "AUTH",
    scope: "SYSTEM",
  },
  USER_LOGIN: {
    label: "Autentikasi Masuk",
    techLabel: "JWT Auth Sign-In",
    dotClass: "bg-emerald-400",
    group: "SYSTEM",
    techGroup: "AUTH",
    scope: "SYSTEM",
  },
  SYSTEM_BACKUP: {
    label: "Backup Database",
    techLabel: "Database Snapshot Exported",
    dotClass: "bg-sky-400",
    group: "SYSTEM",
    techGroup: "CMS_CONFIG",
    scope: "SYSTEM",
  },
  PROMO_CHANGED: {
    label: "Atur Promo Jam",
    techLabel: "Promo Rule Mutated",
    dotClass: "bg-amber-400",
    group: "INVENTORY",
    techGroup: "OPERATIONAL",
    scope: "BUSINESS",
  },
  BUNDLE_CHANGED: {
    label: "Atur Paket Hemat",
    techLabel: "Bundle Package Mutated",
    dotClass: "bg-sky-400",
    group: "INVENTORY",
    techGroup: "OPERATIONAL",
    scope: "BUSINESS",
  },
  CUSTOMER_CHANGED: {
    label: "Data Pelanggan Tetap",
    techLabel: "Customer Loyalty Updated",
    dotClass: "bg-emerald-400",
    group: "ORDERS",
    techGroup: "OPERATIONAL",
    scope: "BUSINESS",
  },
};

export const BUSINESS_ACTION_TYPES = Object.entries(AUDIT_ACTION_META)
  .filter(([, meta]) => meta.scope === "BUSINESS")
  .map(([key]) => key);

export const SYSTEM_ACTION_TYPES = Object.entries(AUDIT_ACTION_META)
  .filter(([, meta]) => meta.scope === "SYSTEM")
  .map(([key]) => key);

export async function recordAuditLog(params: {
  action: AuditActionType;
  entityType: string;
  entityId?: string | null;
  summary: string;
  metadata?: Record<string, unknown>;
  session?: AdminSessionPayload | null;
  actorNameOverride?: string;
}): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        summary: params.summary,
        metadata: params.metadata ? (params.metadata as object) : undefined,
        actorId: params.session?.sub ?? null,
        actorName:
          params.actorNameOverride || params.session?.name || "Sistem",
      },
    });
  } catch (err) {
    console.error("[recordAuditLog] Error:", err);
  }
}
