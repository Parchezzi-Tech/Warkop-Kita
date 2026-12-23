export function formatIDR(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDateTime(dateInput: string | Date): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  return new Intl.DateTimeFormat("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatTimeOnly(dateInput: string | Date): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  return new Intl.DateTimeFormat("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export function generateOrderCode(): string {
  const now = new Date();
  const y = now.getFullYear().toString().slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `WK-${y}${m}${d}-${rand}`;
}

export const ORDER_STATUS_META: Record<
  string,
  { label: string; dotClass: string; badgeClass: string }
> = {
  PENDING: {
    label: "Baru Masuk",
    dotClass: "bg-amber-400",
    badgeClass: "border-line bg-surface-elevated text-amber-300",
  },
  PREPARING: {
    label: "Sedang Dibuat",
    dotClass: "bg-sky-400",
    badgeClass: "border-line bg-surface-elevated text-sky-300",
  },
  READY: {
    label: "Siap Diantar",
    dotClass: "bg-emerald-400",
    badgeClass: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  },
  COMPLETED: {
    label: "Selesai",
    dotClass: "bg-zinc-400",
    badgeClass: "border-line bg-canvas text-fg-secondary",
  },
  CANCELLED: {
    label: "Dibatalkan",
    dotClass: "bg-rose-400",
    badgeClass: "border-rose-500/25 bg-rose-500/10 text-rose-300",
  },
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH: "Tunai",
  QRIS: "QRIS",
  TRANSFER: "Transfer",
  SPLIT: "Campuran",
};

export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  PAID: "Lunas",
  UNPAID: "Belum Bayar",
  REFUNDED: "Dikembalikan",
};

export const ORDER_TYPE_LABELS: Record<string, string> = {
  DINE_IN: "Makan di Tempat",
  TAKEAWAY: "Bawa Pulang",
};
