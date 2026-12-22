import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Format email tidak valid"),
  password: z.string().min(6, "Kata sandi minimal 6 karakter"),
});

export const categoryCreateSchema = z.object({
  name: z.string().trim().min(2, "Nama kategori minimal 2 karakter").max(80),
  description: z.string().trim().max(500).optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).max(999).optional().default(0),
});

export const categoryUpdateSchema = categoryCreateSchema.partial();

export const productCreateSchema = z.object({
  name: z.string().trim().min(2, "Nama menu minimal 2 karakter").max(120),
  description: z.string().trim().max(1000).optional().nullable(),
  price: z.coerce
    .number()
    .int("Harga harus bilangan bulat")
    .min(500, "Harga minimal Rp 500"),
  costPrice: z.coerce
    .number()
    .int("Harga modal harus bilangan bulat")
    .min(0, "Harga modal tidak boleh negatif")
    .optional()
    .default(0),
  stock: z.coerce.number().int("Stok harus bilangan bulat").min(0, "Stok tidak boleh negatif"),
  image: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((val) => (val === "" ? null : val)),
  variants: z.array(z.string().trim().min(1)).optional().default([]),
  isAvailable: z.boolean().optional().default(true),
  categoryId: z.string().min(1, "Kategori wajib dipilih"),
});

export const productUpdateSchema = productCreateSchema.partial();

export const orderItemInputSchema = z.object({
  productId: z.string().min(1, "Menu wajib dipilih"),
  quantity: z.coerce.number().int().min(1, "Jumlah minimal 1").max(99),
  variant: z.string().trim().max(60).optional().nullable(),
  notes: z.string().trim().max(240).optional().nullable(),
});

export const createOrderSchema = z.object({
  customerName: z.string().trim().min(1, "Nama pembeli wajib diisi").max(100),
  tableOrAddress: z.string().trim().max(200).optional().nullable(),
  orderType: z.enum(["DINE_IN", "TAKEAWAY"]).default("DINE_IN"),
  source: z.enum(["POS", "ONLINE"]).optional().default("POS"),
  paymentMethod: z.enum(["CASH", "QRIS", "TRANSFER"]).default("CASH"),
  paymentStatus: z.enum(["UNPAID", "PAID", "REFUNDED"]).optional().default("PAID"),
  discountType: z.enum(["NONE", "FIXED", "PERCENT"]).optional().default("NONE"),
  discountValue: z.coerce.number().int().min(0).optional().default(0),
  notes: z.string().trim().max(500).optional().nullable(),
  items: z
    .array(orderItemInputSchema)
    .min(1, "Pesanan harus memiliki minimal 1 menu"),
});

export const addOrderItemsSchema = z.object({
  items: z
    .array(orderItemInputSchema)
    .min(1, "Pilih minimal 1 menu tambahan"),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const updateOrderSchema = z.object({
  orderStatus: z
    .enum(["PENDING", "PREPARING", "READY", "COMPLETED", "CANCELLED"])
    .optional(),
  paymentStatus: z.enum(["UNPAID", "PAID", "REFUNDED"]).optional(),
  paymentMethod: z.enum(["CASH", "QRIS", "TRANSFER"]).optional(),
  orderType: z.enum(["DINE_IN", "TAKEAWAY"]).optional(),
  tableOrAddress: z.string().trim().max(200).optional().nullable(),
  discountType: z.enum(["NONE", "FIXED", "PERCENT"]).optional(),
  discountValue: z.coerce.number().int().min(0).optional(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const splitOrderSchema = z.object({
  customerName: z.string().trim().min(1, "Nama pembeli wajib diisi").max(100),
  tableOrAddress: z.string().trim().max(200).optional().nullable(),
  payNow: z.boolean().default(true),
  paymentMethod: z.enum(["CASH", "QRIS", "TRANSFER"]).default("CASH"),
  discountType: z.enum(["NONE", "FIXED", "PERCENT"]).optional().default("NONE"),
  discountValue: z.coerce.number().int().min(0).optional().default(0),
  splitItems: z
    .array(
      z.object({
        orderItemId: z.string().min(1),
        quantity: z.coerce.number().int().min(1),
      })
    )
    .min(1, "Pilih minimal 1 item untuk dipisah"),
});

export const contactMessageCreateSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(100),
  contact: z.string().trim().min(4, "No. WhatsApp atau email wajib diisi").max(120),
  topic: z.string().trim().min(2).max(120),
  message: z.string().trim().min(4, "Pesan minimal 4 karakter").max(1500),
});

export const contactMessageUpdateSchema = z.object({
  status: z.enum(["UNREAD", "REPLIED", "ARCHIVED"]).optional(),
  replyNotes: z.string().trim().max(500).optional().nullable(),
});

export const expenseCreateSchema = z.object({
  title: z.string().trim().min(2, "Keperluan pengeluaran wajib diisi").max(140),
  amount: z.coerce
    .number()
    .int("Nominal harus bilangan bulat")
    .min(500, "Nominal minimal Rp 500"),
  source: z.enum(["CASH_DRAWER", "TRANSFER"]).default("CASH_DRAWER"),
  notes: z.string().trim().max(400).optional().nullable(),
});

export const shiftClosingCreateSchema = z.object({
  openingCash: z.coerce.number().int().min(0).default(0),
  actualCash: z.coerce.number().int().min(0, "Uang fisik tidak boleh negatif"),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const userCreateSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(100),
  email: z.string().trim().email("Format email tidak valid"),
  password: z.string().min(6, "Kata sandi minimal 6 karakter").max(100),
  role: z.enum(["ADMIN", "OWNER", "CASHIER"]).default("CASHIER"),
  isActive: z.boolean().optional().default(true),
});

export const userUpdateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  role: z.enum(["ADMIN", "OWNER", "CASHIER"]).optional(),
  isActive: z.boolean().optional(),
  password: z
    .string()
    .min(6, "Kata sandi baru minimal 6 karakter")
    .max(100)
    .optional()
    .or(z.literal("")),
});

export function computeDiscountAmount(
  subtotal: number,
  discountType: "NONE" | "FIXED" | "PERCENT",
  discountValue: number
): number {
  if (subtotal <= 0 || discountType === "NONE" || discountValue <= 0) {
    return 0;
  }
  if (discountType === "PERCENT") {
    const clampedPct = Math.min(Math.max(discountValue, 0), 100);
    return Math.min(subtotal, Math.round((subtotal * clampedPct) / 100));
  }
  return Math.min(subtotal, Math.max(discountValue, 0));
}
