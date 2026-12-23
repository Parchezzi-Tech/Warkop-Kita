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

export const productAddonSchema = z.object({
  name: z.string().trim().min(1, "Nama tambahan wajib diisi").max(80),
  price: z.coerce.number().int("Harga tambahan harus bulat").min(0),
});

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
  stock: z.coerce
    .number()
    .int("Stok harus bilangan bulat")
    .min(0, "Stok tidak boleh negatif"),
  image: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((val) => (val === "" ? null : val))
    .refine(
      (val) =>
        !val ||
        val.startsWith("https://") ||
        val.startsWith("/uploads/") ||
        /^data:image\/(jpeg|png|webp|avif);base64,/.test(val),
      "URL foto menu harus menggunakan https://, /uploads/, atau format gambar yang valid."
    ),
  variants: z.array(z.string().trim().min(1)).optional().default([]),
  addons: z.array(productAddonSchema).optional().default([]),
  isAvailable: z.boolean().optional().default(true),
  categoryId: z.string().min(1, "Kategori wajib dipilih"),
});

export const productUpdateSchema = productCreateSchema.partial();

export const orderItemInputSchema = z
  .object({
    productId: z.string().min(1).optional().nullable(),
    bundleId: z.string().min(1).optional().nullable(),
    quantity: z.coerce.number().int().min(1, "Jumlah minimal 1").max(99),
    variant: z.string().trim().max(80).optional().nullable(),
    addons: z.array(productAddonSchema).optional().default([]),
    notes: z.string().trim().max(240).optional().nullable(),
  })
  .refine((d) => Boolean(d.productId || d.bundleId), {
    message: "Menu atau paket wajib dipilih",
  });

export const createOrderSchema = z.object({
  customerName: z.string().trim().min(1, "Nama pembeli wajib diisi").max(100),
  customerId: z.string().optional().nullable(),
  customerPhone: z
    .string()
    .trim()
    .max(30)
    .optional()
    .nullable()
    .transform((v) => (v ? v.replace(/[^0-9+]/g, "") : null)),
  redeemStamps: z.boolean().optional().default(false),
  tableOrAddress: z.string().trim().max(200).optional().nullable(),
  orderType: z.enum(["DINE_IN", "TAKEAWAY"]).default("DINE_IN"),
  source: z.enum(["POS", "ONLINE"]).optional().default("POS"),
  paymentMethod: z.enum(["CASH", "QRIS", "TRANSFER", "SPLIT"]).default("CASH"),
  cashReceived: z.coerce.number().int().min(0).optional().default(0),
  cashAmount: z.coerce.number().int().min(0).optional().default(0),
  nonCashAmount: z.coerce.number().int().min(0).optional().default(0),
  nonCashMethod: z.enum(["QRIS", "TRANSFER"]).optional().nullable(),
  paymentStatus: z
    .enum(["UNPAID", "PAID", "REFUNDED"])
    .optional()
    .default("PAID"),
  discountType: z.enum(["NONE", "FIXED", "PERCENT"]).optional().default("NONE"),
  discountValue: z.coerce.number().int().min(0).optional().default(0),
  promoName: z.string().trim().max(120).optional().nullable(),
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
  paymentMethod: z.enum(["CASH", "QRIS", "TRANSFER", "SPLIT"]).optional(),
  cashReceived: z.coerce.number().int().min(0).optional(),
  cashAmount: z.coerce.number().int().min(0).optional(),
  nonCashAmount: z.coerce.number().int().min(0).optional(),
  nonCashMethod: z.enum(["QRIS", "TRANSFER"]).optional().nullable(),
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
  paymentMethod: z.enum(["CASH", "QRIS", "TRANSFER", "SPLIT"]).default("CASH"),
  cashReceived: z.coerce.number().int().min(0).optional().default(0),
  cashAmount: z.coerce.number().int().min(0).optional().default(0),
  nonCashAmount: z.coerce.number().int().min(0).optional().default(0),
  nonCashMethod: z.enum(["QRIS", "TRANSFER"]).optional().nullable(),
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

export const customerCreateSchema = z.object({
  phone: z
    .string()
    .trim()
    .min(8, "Nomor HP minimal 8 digit")
    .max(25)
    .transform((v) => v.replace(/[^0-9]/g, "")),
  name: z.string().trim().min(2, "Nama pelanggan minimal 2 karakter").max(100),
  stamps: z.coerce.number().int().min(0).max(500).optional().default(0),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const customerUpdateSchema = customerCreateSchema.partial();

export const bundleCreateSchema = z.object({
  name: z.string().trim().min(2, "Nama paket minimal 2 karakter").max(120),
  description: z.string().trim().max(500).optional().nullable(),
  price: z.coerce.number().int().min(1000, "Harga paket minimal Rp 1.000"),
  isActive: z.boolean().optional().default(true),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.coerce.number().int().min(1).max(20),
      })
    )
    .min(1, "Paket harus berisi minimal 1 menu"),
});

export const bundleUpdateSchema = bundleCreateSchema.partial();

export const promoCreateSchema = z.object({
  name: z.string().trim().min(2, "Nama promo minimal 2 karakter").max(120),
  description: z.string().trim().max(400).optional().nullable(),
  discountType: z.enum(["FIXED", "PERCENT"]).default("PERCENT"),
  discountValue: z.coerce.number().int().min(1, "Nilai potongan wajib diisi"),
  startTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/, "Format jam mulai harus HH:MM (misal 07:00)"),
  endTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/, "Format jam selesai harus HH:MM (misal 11:00)"),
  daysOfWeek: z.string().trim().min(1).default("0,1,2,3,4,5,6"),
  minOrder: z.coerce.number().int().min(0).optional().default(0),
  isActive: z.boolean().optional().default(true),
});

export const promoUpdateSchema = promoCreateSchema.partial();

export const contactMessageCreateSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(100),
  contact: z
    .string()
    .trim()
    .min(4, "No. WhatsApp atau email wajib diisi")
    .max(120),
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
  role: z.enum(["ADMIN", "OWNER", "CASHIER", "BARISTA"]).default("CASHIER"),
  isActive: z.boolean().optional().default(true),
});

export const userUpdateSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  role: z.enum(["ADMIN", "OWNER", "CASHIER", "BARISTA"]).optional(),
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

export function isPromoActiveNow(promo: {
  isActive: boolean;
  startTime: string;
  endTime: string;
  daysOfWeek: string;
}): boolean {
  if (!promo.isActive) return false;
  const now = new Date();
  const day = String(now.getDay());
  const allowedDays = promo.daysOfWeek
    .split(",")
    .map((d) => d.trim())
    .filter(Boolean);
  if (allowedDays.length > 0 && !allowedDays.includes(day)) return false;

  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const currentHHMM = `${hh}:${mm}`;

  if (promo.startTime <= promo.endTime) {
    return currentHHMM >= promo.startTime && currentHHMM <= promo.endTime;
  }
  // Overnight window (e.g. 21:00 -> 02:00)
  return currentHHMM >= promo.startTime || currentHHMM <= promo.endTime;
}
