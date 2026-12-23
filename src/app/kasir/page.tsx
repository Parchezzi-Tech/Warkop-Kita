"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Award,
  Banknote,
  Bell,
  BellOff,
  Building2,
  ChefHat,
  ClipboardList,
  Coffee,
  Gift,
  Layers,
  Loader2,
  LogOut,
  Minus,
  MoreVertical,
  Package,
  Phone,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Search,
  ShoppingBag,
  Tag,
  Trash2,
  UtensilsCrossed,
  Wallet,
  X,
} from "lucide-react";
import ThermalReceiptModal, {
  ReceiptOrder,
} from "@/components/admin/ThermalReceiptModal";
import KasirDrawer, {
  DrawerTab,
  KasirOrderRecord,
} from "@/components/kasir/KasirDrawer";
import SettleBillModal from "@/components/kasir/SettleBillModal";
import SplitBillModal from "@/components/kasir/SplitBillModal";
import { formatIDR } from "@/lib/format";
import {
  getAutoPrintSetting,
  getSavedPaperSize,
  printKitchenTicket,
  printThermalReceipt,
  saveAutoPrintSetting,
} from "@/lib/print";
import { playNewOrderChime } from "@/lib/sound";
import DarkSelect from "@/components/ui/DarkSelect";

interface CurrentUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface CategoryItem {
  id: string;
  name: string;
}

interface AddonOption {
  name: string;
  price: number;
}

interface ProductItem {
  id: string;
  name: string;
  price: number;
  stock: number;
  image: string | null;
  variants: string[] | null;
  addons: AddonOption[] | null;
  isAvailable: boolean;
  categoryId: string;
  category: { id: string; name: string };
}

interface BundleItem {
  id: string;
  name: string;
  description: string | null;
  price: number;
  isActive: boolean;
  items: Array<{
    productId: string;
    quantity: number;
    product: {
      id: string;
      name: string;
      price: number;
      stock: number;
      isAvailable: boolean;
    };
  }>;
}

interface PromoItem {
  id: string;
  name: string;
  description: string | null;
  discountType: "FIXED" | "PERCENT";
  discountValue: number;
  startTime: string;
  endTime: string;
  minOrder: number;
  isRunningNow: boolean;
}

interface CustomerLookup {
  id: string;
  name: string;
  phone: string;
  stamps: number;
  totalVisits: number;
}

interface CartLine {
  lineId: string;
  productId?: string;
  bundleId?: string;
  name: string;
  basePrice: number;
  quantity: number;
  variant: string;
  availableVariants: string[];
  availableAddons: AddonOption[];
  selectedAddons: AddonOption[];
  notes: string;
}

const QUICK_NOTES = [
  "Kurangi Gula",
  "Sedikit Es",
  "Tanpa Es",
  "Lebih Panas",
];

function getLineUnitPrice(line: CartLine): number {
  const addonSum = line.selectedAddons.reduce((s, a) => s + a.price, 0);
  return line.basePrice + addonSum;
}

export default function DedicatedKasirPage() {
  const router = useRouter();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [bundles, setBundles] = useState<BundleItem[]>([]);
  const [activePromos, setActivePromos] = useState<PromoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [mobilePane, setMobilePane] = useState<"MENU" | "CART">("MENU");
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  // Cart & Order Form
  const [cart, setCart] = useState<CartLine[]>([]);
  const [orderType, setOrderType] = useState<"DINE_IN" | "TAKEAWAY">("DINE_IN");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [matchedCustomer, setMatchedCustomer] = useState<CustomerLookup | null>(
    null
  );
  const [lookingUpCustomer, setLookingUpCustomer] = useState(false);
  const [redeemStamps, setRedeemStamps] = useState(false);
  const [tableOrAddress, setTableOrAddress] = useState("");

  const [payNow, setPayNow] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<
    "CASH" | "QRIS" | "TRANSFER" | "SPLIT"
  >("CASH");
  const [splitCashInput, setSplitCashInput] = useState("");
  const [splitNonCashMethod, setSplitNonCashMethod] = useState<
    "QRIS" | "TRANSFER"
  >("QRIS");

  const [discountType, setDiscountType] = useState<"NONE" | "FIXED" | "PERCENT">(
    "NONE"
  );
  const [discountValue, setDiscountValue] = useState("");
  const [appliedPromoName, setAppliedPromoName] = useState<string | null>(null);
  const [cashTendered, setCashTendered] = useState("");
  const [orderNotes, setOrderNotes] = useState("");

  // Open Bill append mode
  const [appendTargetOrder, setAppendTargetOrder] =
    useState<KasirOrderRecord | null>(null);

  // Settings
  const [autoPrint, setAutoPrint] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);

  // Drawer & Active / Unpaid Orders
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>("ACTIVE");
  const [activeOrders, setActiveOrders] = useState<KasirOrderRecord[]>([]);
  const [unpaidOrders, setUnpaidOrders] = useState<KasirOrderRecord[]>([]);
  const [newOrderToast, setNewOrderToast] = useState<string | null>(null);
  const knownOrderIdsRef = useRef<Set<string> | null>(null);

  // Modals
  const [settleTarget, setSettleTarget] = useState<KasirOrderRecord | null>(
    null
  );
  const [splitTarget, setSplitTarget] = useState<KasirOrderRecord | null>(null);
  const [receiptOrder, setReceiptOrder] = useState<ReceiptOrder | null>(null);
  const [receiptCashReceived, setReceiptCashReceived] = useState<number | null>(
    null
  );
  const [receiptWasAutoPrinted, setReceiptWasAutoPrinted] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoBanner, setInfoBanner] = useState<string | null>(null);

  useEffect(() => {
    setAutoPrint(getAutoPrintSetting());
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) setUser(data.user);
      })
      .catch(() => {});
  }, []);

  const loadCatalog = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const [catRes, prodRes, bundleRes, promoRes] = await Promise.all([
        fetch("/api/admin/categories", { cache: "no-store" }),
        fetch("/api/admin/products", { cache: "no-store" }),
        fetch("/api/admin/bundles?activeOnly=true", { cache: "no-store" }),
        fetch("/api/admin/promos?activeNow=true", { cache: "no-store" }),
      ]);
      const [catJson, prodJson, bundleJson, promoJson] = await Promise.all([
        catRes.json(),
        prodRes.json(),
        bundleRes.json(),
        promoRes.json(),
      ]);
      if (catRes.ok) setCategories(catJson.categories || []);
      if (prodRes.ok) {
        setProducts(
          (prodJson.products || []).map((p: ProductItem) => ({
            ...p,
            variants: Array.isArray(p.variants) ? p.variants : [],
            addons: Array.isArray(p.addons) ? p.addons : [],
          }))
        );
      }
      if (bundleRes.ok) setBundles(bundleJson.bundles || []);
      if (promoRes.ok) setActivePromos(promoJson.promos || []);
    } catch {
      setError("Gagal memuat daftar menu.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const loadOrders = useCallback(async () => {
    try {
      const [activeRes, unpaidRes] = await Promise.all([
        fetch("/api/admin/orders?activeOnly=true&limit=60", {
          cache: "no-store",
        }),
        fetch("/api/admin/orders?paymentStatus=UNPAID&limit=60", {
          cache: "no-store",
        }),
      ]);
      const activeJson = await activeRes.json();
      const unpaidJson = await unpaidRes.json();

      if (activeRes.ok) {
        const list: KasirOrderRecord[] = activeJson.orders || [];
        setActiveOrders(list);

        if (knownOrderIdsRef.current === null) {
          knownOrderIdsRef.current = new Set(list.map((o) => o.id));
        } else {
          const fresh = list.filter((o) => !knownOrderIdsRef.current!.has(o.id));
          if (fresh.length > 0) {
            for (const o of fresh) knownOrderIdsRef.current.add(o.id);
            if (soundEnabled) playNewOrderChime();
            setNewOrderToast(
              `Pesanan baru masuk: ${fresh[0].customerName} (${fresh[0].orderCode})`
            );
            setTimeout(() => setNewOrderToast(null), 6000);
          }
        }
      }

      if (unpaidRes.ok) {
        setUnpaidOrders(unpaidJson.orders || []);
      }
    } catch {
      // ignore transient network errors
    }
  }, [soundEnabled]);

  useEffect(() => {
    loadCatalog();
    loadOrders();
  }, [loadCatalog, loadOrders]);

  useEffect(() => {
    const timer = setInterval(() => {
      loadOrders();
    }, 10000);
    return () => clearInterval(timer);
  }, [loadOrders]);

  // Customer phone lookup
  async function lookupCustomerByPhone(rawPhone: string) {
    const cleaned = rawPhone.replace(/[^0-9]/g, "");
    if (cleaned.length < 8) {
      setMatchedCustomer(null);
      setRedeemStamps(false);
      return;
    }
    setLookingUpCustomer(true);
    try {
      const res = await fetch(
        `/api/admin/customers?phone=${encodeURIComponent(cleaned)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (res.ok && data.customer) {
        setMatchedCustomer(data.customer);
        if (!customerName.trim()) {
          setCustomerName(data.customer.name);
        }
      } else {
        setMatchedCustomer(null);
        setRedeemStamps(false);
      }
    } catch {
      // ignore
    } finally {
      setLookingUpCustomer(false);
    }
  }

  const bundleMap = useMemo(
    () => new Map(bundles.map((b) => [b.id, b])),
    [bundles]
  );

  const productMap = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );

  // Total stock used in cart across single products AND bundles
  const cartQtyByProduct = useMemo(() => {
    const map = new Map<string, number>();
    for (const line of cart) {
      if (line.productId) {
        map.set(line.productId, (map.get(line.productId) || 0) + line.quantity);
      } else if (line.bundleId) {
        const bundle = bundleMap.get(line.bundleId);
        if (bundle) {
          for (const bi of bundle.items) {
            map.set(
              bi.productId,
              (map.get(bi.productId) || 0) + bi.quantity * line.quantity
            );
          }
        }
      }
    }
    return map;
  }, [cart, bundleMap]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat =
        selectedCategory === "ALL" || p.categoryId === selectedCategory;
      const matchQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.category.name.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [products, selectedCategory, searchQuery]);

  const subtotalAmount = useMemo(
    () =>
      cart.reduce(
        (sum, item) => sum + getLineUnitPrice(item) * item.quantity,
        0
      ),
    [cart]
  );

  const cheapestUnitPrice = useMemo(() => {
    if (cart.length === 0) return 0;
    return Math.min(...cart.map((l) => getLineUnitPrice(l)));
  }, [cart]);

  const parsedDiscount = Math.max(0, Number(discountValue) || 0);
  const manualDiscountAmount = useMemo(() => {
    if (appendTargetOrder || discountType === "NONE" || parsedDiscount <= 0) {
      return 0;
    }
    if (discountType === "PERCENT") {
      return Math.min(
        subtotalAmount,
        Math.round((subtotalAmount * Math.min(parsedDiscount, 100)) / 100)
      );
    }
    return Math.min(subtotalAmount, parsedDiscount);
  }, [appendTargetOrder, subtotalAmount, discountType, parsedDiscount]);

  const stampRewardDiscount =
    !appendTargetOrder &&
    redeemStamps &&
    matchedCustomer &&
    matchedCustomer.stamps >= 10
      ? cheapestUnitPrice
      : 0;

  const totalDiscountAmount = Math.min(
    subtotalAmount,
    manualDiscountAmount + stampRewardDiscount
  );

  const finalTotal = Math.max(0, subtotalAmount - totalDiscountAmount);
  const totalItems = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const splitCashAmount = Math.min(
    Math.max(Number(splitCashInput) || 0, 0),
    finalTotal
  );
  const splitNonCashAmount = Math.max(0, finalTotal - splitCashAmount);

  const parsedCash = Number(cashTendered) || 0;
  const cashChange =
    payNow &&
    paymentMethod === "CASH" &&
    parsedCash >= finalTotal &&
    finalTotal > 0
      ? parsedCash - finalTotal
      : 0;

  function addToCart(product: ProductItem) {
    setError(null);
    if (!product.isAvailable || product.stock <= 0) return;

    const already = cartQtyByProduct.get(product.id) || 0;
    if (already >= product.stock) {
      setError(`Stok "${product.name}" hanya tersisa ${product.stock}.`);
      return;
    }

    const defaultVariant =
      product.variants && product.variants.length > 0
        ? product.variants[0]
        : "";

    setCart((prev) => {
      const idx = prev.findIndex(
        (l) =>
          l.productId === product.id &&
          l.variant === defaultVariant &&
          l.selectedAddons.length === 0 &&
          l.notes === ""
      );
      if (idx !== -1) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [
        ...prev,
        {
          lineId: `${product.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          productId: product.id,
          name: product.name,
          basePrice: product.price,
          quantity: 1,
          variant: defaultVariant,
          availableVariants: product.variants || [],
          availableAddons: product.addons || [],
          selectedAddons: [],
          notes: "",
        },
      ];
    });
  }

  function addBundleToCart(bundle: BundleItem) {
    setError(null);
    if (appendTargetOrder) {
      setError("Tambah menu ke meja saat ini hanya mendukung menu satuan.");
      return;
    }
    for (const bi of bundle.items) {
      const used = cartQtyByProduct.get(bi.productId) || 0;
      if (!bi.product.isAvailable || used + bi.quantity > bi.product.stock) {
        setError(
          `Stok "${bi.product.name}" tidak cukup untuk paket "${bundle.name}".`
        );
        return;
      }
    }

    const detail = bundle.items
      .map((bi) => `${bi.quantity}× ${bi.product.name}`)
      .join(" + ");

    setCart((prev) => {
      const idx = prev.findIndex(
        (l) => l.bundleId === bundle.id && l.notes === ""
      );
      if (idx !== -1) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [
        ...prev,
        {
          lineId: `bundle-${bundle.id}-${Date.now()}`,
          bundleId: bundle.id,
          name: `[Paket] ${bundle.name}`,
          basePrice: bundle.price,
          quantity: 1,
          variant: detail,
          availableVariants: [],
          availableAddons: [],
          selectedAddons: [],
          notes: "",
        },
      ];
    });
  }

  function updateLineQty(lineId: string, delta: number) {
    setError(null);
    setCart((prev) => {
      const target = prev.find((l) => l.lineId === lineId);
      if (!target) return prev;
      if (delta > 0) {
        if (target.productId) {
          const prod = productMap.get(target.productId);
          const curTotal = cartQtyByProduct.get(target.productId) || 0;
          if (prod && curTotal + delta > prod.stock) {
            setError(`Stok "${prod.name}" hanya tersisa ${prod.stock}.`);
            return prev;
          }
        } else if (target.bundleId) {
          const bundle = bundleMap.get(target.bundleId);
          if (bundle) {
            for (const bi of bundle.items) {
              const used = cartQtyByProduct.get(bi.productId) || 0;
              if (used + bi.quantity * delta > bi.product.stock) {
                setError(`Stok "${bi.product.name}" tidak mencukupi.`);
                return prev;
              }
            }
          }
        }
      }
      const nextQty = target.quantity + delta;
      if (nextQty <= 0) return prev.filter((l) => l.lineId !== lineId);
      return prev.map((l) =>
        l.lineId === lineId ? { ...l, quantity: nextQty } : l
      );
    });
  }

  function updateLineField(
    lineId: string,
    field: "variant" | "notes",
    value: string
  ) {
    setCart((prev) =>
      prev.map((l) => (l.lineId === lineId ? { ...l, [field]: value } : l))
    );
  }

  function toggleLineAddon(lineId: string, addon: AddonOption) {
    setCart((prev) =>
      prev.map((l) => {
        if (l.lineId !== lineId) return l;
        const exists = l.selectedAddons.some((a) => a.name === addon.name);
        return {
          ...l,
          selectedAddons: exists
            ? l.selectedAddons.filter((a) => a.name !== addon.name)
            : [...l.selectedAddons, addon],
        };
      })
    );
  }

  function appendQuickNote(lineId: string, chip: string) {
    setCart((prev) =>
      prev.map((l) => {
        if (l.lineId !== lineId) return l;
        const cur = l.notes.trim();
        if (cur.toLowerCase().includes(chip.toLowerCase())) return l;
        return { ...l, notes: cur ? `${cur}, ${chip}` : chip };
      })
    );
  }

  function applyRunningPromo(promo: PromoItem) {
    if (promo.minOrder > 0 && subtotalAmount < promo.minOrder) {
      setError(
        `Promo "${promo.name}" butuh minimal belanja ${formatIDR(promo.minOrder)}.`
      );
      return;
    }
    setError(null);
    setDiscountType(promo.discountType);
    setDiscountValue(String(promo.discountValue));
    setAppliedPromoName(promo.name);
  }

  function toggleAutoPrint() {
    setAutoPrint((prev) => {
      const next = !prev;
      saveAutoPrintSetting(next);
      return next;
    });
  }

  function triggerReceiptDisplay(
    order: ReceiptOrder,
    cashReceivedVal: number | null,
    shouldAutoPrint: boolean
  ) {
    if (shouldAutoPrint && autoPrint) {
      printThermalReceipt(order, getSavedPaperSize(), cashReceivedVal);
      setReceiptWasAutoPrinted(true);
    } else {
      setReceiptWasAutoPrinted(false);
    }
    setReceiptCashReceived(cashReceivedVal);
    setReceiptOrder(order);
  }

  async function handleSubmitOrder(e: React.FormEvent) {
    e.preventDefault();
    if (cart.length === 0) {
      setError("Pilih minimal satu menu terlebih dahulu.");
      return;
    }

    setError(null);
    setInfoBanner(null);

    if (!appendTargetOrder && orderType === "DINE_IN" && !tableOrAddress.trim()) {
      setError("Isi nomor meja untuk pesanan makan di tempat.");
      return;
    }

    if (
      !appendTargetOrder &&
      payNow &&
      paymentMethod === "SPLIT" &&
      (splitCashAmount <= 0 || splitNonCashAmount <= 0)
    ) {
      setError(
        "Untuk bayar campuran, isi nominal tunai lebih dari Rp 0 dan lebih kecil dari total tagihan."
      );
      return;
    }

    setSubmitting(true);

    try {
      // MODE A: Menambahkan menu ke tagihan meja yang belum bayar
      if (appendTargetOrder) {
        const res = await fetch(
          `/api/admin/orders/${appendTargetOrder.id}/items`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              items: cart.map((l) => ({
                productId: l.productId,
                quantity: l.quantity,
                variant: l.variant || null,
                addons: l.selectedAddons,
                notes: l.notes.trim() || null,
              })),
              notes: orderNotes.trim() || null,
            }),
          }
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Gagal menambah pesanan.");

        setCart([]);
        setOrderNotes("");
        setAppendTargetOrder(null);
        setInfoBanner(
          `Menu tambahan berhasil dimasukkan ke tagihan ${data.order.customerName} (${data.order.orderCode}).`
        );
        setTimeout(() => setInfoBanner(null), 5000);
        await Promise.all([loadCatalog(true), loadOrders()]);
        return;
      }

      // MODE B: Pesanan Baru
      const res = await fetch("/api/admin/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: customerName.trim() || "Pelanggan",
          customerId: matchedCustomer?.id || null,
          customerPhone: customerPhone.trim() || null,
          redeemStamps,
          tableOrAddress: tableOrAddress.trim() || null,
          orderType,
          source: "POS",
          paymentMethod: payNow ? paymentMethod : "CASH",
          cashReceived:
            payNow && paymentMethod === "CASH"
              ? parsedCash >= finalTotal
                ? parsedCash
                : finalTotal
              : payNow && paymentMethod === "SPLIT"
                ? splitCashAmount
                : 0,
          cashAmount:
            payNow && paymentMethod === "SPLIT"
              ? splitCashAmount
              : payNow && paymentMethod === "CASH"
                ? finalTotal
                : 0,
          nonCashAmount:
            payNow && paymentMethod === "SPLIT"
              ? splitNonCashAmount
              : payNow && paymentMethod !== "CASH"
                ? finalTotal
                : 0,
          nonCashMethod:
            payNow && paymentMethod === "SPLIT"
              ? splitNonCashMethod
              : payNow && (paymentMethod === "QRIS" || paymentMethod === "TRANSFER")
                ? paymentMethod
                : null,
          paymentStatus: payNow ? "PAID" : "UNPAID",
          discountType,
          discountValue: discountType === "NONE" ? 0 : parsedDiscount,
          promoName: appliedPromoName,
          notes: orderNotes.trim() || null,
          items: cart.map((l) => ({
            productId: l.productId || null,
            bundleId: l.bundleId || null,
            quantity: l.quantity,
            variant: l.variant || null,
            addons: l.selectedAddons,
            notes: l.notes.trim() || null,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        await loadCatalog(true);
        throw new Error(data.error || "Gagal menyimpan pesanan.");
      }

      if (knownOrderIdsRef.current && data.order?.id) {
        knownOrderIdsRef.current.add(data.order.id);
      }

      const cashVal =
        payNow && paymentMethod === "CASH" && parsedCash >= finalTotal
          ? parsedCash
          : null;

      // Reset form
      setCart([]);
      setCustomerName("");
      setCustomerPhone("");
      setMatchedCustomer(null);
      setRedeemStamps(false);
      setTableOrAddress("");
      setOrderNotes("");
      setCashTendered("");
      setSplitCashInput("");
      setDiscountType("NONE");
      setDiscountValue("");
      setAppliedPromoName(null);
      setMobilePane("MENU");

      if (payNow) {
        triggerReceiptDisplay(data.order, cashVal, true);
      } else {
        setInfoBanner(
          `Pesanan Bayar Nanti tersimpan untuk ${data.order.customerName} (${data.order.orderCode}). Buka tombol "Belum Bayar" saat ingin menambah menu atau melunasi.`
        );
        setTimeout(() => setInfoBanner(null), 6000);
      }

      await Promise.all([loadCatalog(true), loadOrders()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan pesanan.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleOrderStatusChange(
    orderId: string,
    nextStatus: "PREPARING" | "READY" | "COMPLETED" | "CANCELLED"
  ) {
    const res = await fetch(`/api/admin/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderStatus: nextStatus }),
    });
    if (res.ok) {
      await Promise.all([loadOrders(), loadCatalog(true)]);
    }
  }

  async function handleMoveTable(orderId: string, newTable: string) {
    const res = await fetch(`/api/admin/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tableOrAddress: newTable }),
    });
    if (res.ok) {
      await loadOrders();
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="admin-theme min-h-screen bg-canvas text-fg flex flex-col">
      {/* Dedicated Standalone Kasir Top Bar */}
      <header className="sticky top-0 z-30 border-b border-line bg-surface/95 px-4 py-2.5 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3">
          {/* Brand — Always full & readable on mobile */}
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-fg font-serif text-lg font-medium text-canvas">
              W
            </span>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-semibold text-fg">
                Warkop Kita · Kasir
              </p>
              <p className="truncate text-[11px] text-fg-muted">
                {user?.name || "Kasir Aktif"}
              </p>
            </div>
          </div>

          {/* Mobile Compact Utility Icons (< lg) — Main nav lives in Bottom Navbar */}
          <div className="relative flex items-center gap-1.5 lg:hidden">
            <button
              type="button"
              onClick={() => setSoundEnabled((p) => !p)}
              title="Bunyi notifikasi pesanan baru"
              className="admin-btn-secondary p-2"
            >
              {soundEnabled ? (
                <Bell className="h-4 w-4 text-fg" />
              ) : (
                <BellOff className="h-4 w-4 text-fg-muted" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setMobileMoreOpen((p) => !p)}
              aria-label="Menu lainnya"
              className="admin-btn-secondary p-2"
            >
              {mobileMoreOpen ? (
                <X className="h-4 w-4 text-fg" />
              ) : (
                <MoreVertical className="h-4 w-4 text-fg" />
              )}
            </button>

            {mobileMoreOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setMobileMoreOpen(false)}
                />
                <div className="absolute right-0 top-11 z-50 w-56 rounded-lg border border-line-strong bg-surface p-1.5 shadow-2xl">
                  <button
                    type="button"
                    onClick={() => {
                      toggleAutoPrint();
                      setMobileMoreOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded-md px-3 py-2.5 text-left text-xs font-medium text-fg hover:bg-surface-elevated"
                  >
                    <span className="flex items-center gap-2">
                      <Printer className="h-4 w-4 text-fg-muted" />
                      <span>Cetak Otomatis</span>
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                        autoPrint
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-canvas text-fg-muted"
                      }`}
                    >
                      {autoPrint ? "Aktif" : "Mati"}
                    </span>
                  </button>

                  <Link
                    href="/dapur"
                    onClick={() => setMobileMoreOpen(false)}
                    className="flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-xs font-medium text-fg hover:bg-surface-elevated"
                  >
                    <ChefHat className="h-4 w-4 text-fg-muted" />
                    <span>Buka Layar Dapur</span>
                  </Link>

                  {(user?.role === "ADMIN" || user?.role === "OWNER") && (
                    <Link
                      href="/admin"
                      onClick={() => setMobileMoreOpen(false)}
                      className="flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-xs font-medium text-fg hover:bg-surface-elevated"
                    >
                      <ArrowUpRight className="h-4 w-4 text-fg-muted" />
                      <span>
                        {user.role === "ADMIN"
                          ? "Panel Admin"
                          : "Dashboard Pemilik"}
                      </span>
                    </Link>
                  )}

                  <div className="my-1 border-t border-line" />

                  <button
                    type="button"
                    onClick={() => {
                      setMobileMoreOpen(false);
                      handleLogout();
                    }}
                    className="flex w-full items-center gap-2 rounded-md px-3 py-2.5 text-xs font-medium text-rose-400 hover:bg-rose-500/10"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Keluar Akun</span>
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Desktop Action Controls (lg+) */}
          <div className="hidden items-center gap-2 lg:flex">
            <button
              type="button"
              onClick={() => {
                setDrawerTab("ACTIVE");
                setDrawerOpen(true);
              }}
              className="admin-btn-secondary relative py-1.5 text-xs"
            >
              <ClipboardList className="h-3.5 w-3.5" />
              <span>Pesanan Aktif</span>
              {activeOrders.length > 0 && (
                <span className="rounded bg-fg px-1.5 py-0.5 font-mono text-[10px] font-bold text-canvas">
                  {activeOrders.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setDrawerTab("UNPAID");
                setDrawerOpen(true);
              }}
              className="admin-btn-secondary py-1.5 text-xs"
            >
              <Wallet className="h-3.5 w-3.5" />
              <span>Belum Bayar</span>
              {unpaidOrders.length > 0 && (
                <span className="rounded bg-amber-400 px-1.5 py-0.5 font-mono text-[10px] font-bold text-canvas">
                  {unpaidOrders.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setDrawerTab("CASH");
                setDrawerOpen(true);
              }}
              className="admin-btn-secondary py-1.5 text-xs"
              title="Pengeluaran & Tutup Shift"
            >
              <Banknote className="h-3.5 w-3.5" />
              <span>Kas &amp; Tutup Shift</span>
            </button>

            <Link
              href="/dapur"
              className="admin-btn-secondary py-1.5 text-xs"
              title="Buka layar antrean khusus barista / dapur"
            >
              <ChefHat className="h-3.5 w-3.5" />
              <span>Layar Dapur</span>
            </Link>

            <button
              type="button"
              onClick={toggleAutoPrint}
              title="Cetak struk otomatis saat pesanan lunas disimpan"
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                autoPrint
                  ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                  : "border-line bg-canvas text-fg-muted"
              }`}
            >
              <Printer className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">
                Cetak Otomatis: {autoPrint ? "Aktif" : "Mati"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSoundEnabled((p) => !p)}
              title="Bunyi notifikasi pesanan baru"
              className="admin-btn-secondary p-1.5"
            >
              {soundEnabled ? (
                <Bell className="h-4 w-4 text-fg" />
              ) : (
                <BellOff className="h-4 w-4 text-fg-muted" />
              )}
            </button>

            {(user?.role === "ADMIN" || user?.role === "OWNER") && (
              <Link
                href="/admin"
                className="admin-btn-secondary py-1.5 text-xs"
              >
                <span>
                  {user.role === "ADMIN" ? "Panel Admin" : "Dashboard Pemilik"}
                </span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            )}

            <button
              type="button"
              onClick={handleLogout}
              title="Keluar"
              className="rounded-md border border-line bg-canvas p-1.5 text-fg-muted hover:border-rose-500/40 hover:text-rose-400"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Realtime New Order Floating Notification */}
      {newOrderToast && (
        <div className="fixed left-3 right-3 top-16 z-40 flex items-center justify-between gap-3 rounded-lg border border-emerald-500/40 bg-surface-elevated px-4 py-3 text-xs text-fg shadow-xl sm:left-auto sm:right-5 sm:max-w-md">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400 animate-ping" />
            <span className="truncate">{newOrderToast}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setNewOrderToast(null);
              setDrawerTab("ACTIVE");
              setDrawerOpen(true);
            }}
            className="shrink-0 font-semibold underline"
          >
            Lihat
          </button>
        </div>
      )}

      {/* Main Dedicated Split-Screen POS Body */}
      <main className="mx-auto w-full max-w-[1600px] flex-1 p-3 pb-36 sm:p-5 lg:pb-5">
        {infoBanner && (
          <div className="mb-4 flex items-center justify-between rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
            <span>{infoBanner}</span>
            <button
              type="button"
              onClick={() => setInfoBanner(null)}
              className="ml-3 text-emerald-300 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          {/* LEFT: Menu & Bundle Grid */}
          <div
            className={`space-y-4 lg:col-span-7 xl:col-span-8 ${
              mobilePane === "CART" ? "hidden lg:block" : "block"
            }`}
          >
            <div className="admin-panel space-y-3 p-3.5">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama kopi, minuman, atau camilan..."
                    className="admin-input pl-9 pr-8"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-fg-muted hover:text-fg"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => loadCatalog(true)}
                  disabled={refreshing}
                  className="admin-btn-secondary shrink-0 px-3"
                  title="Perbarui stok menu"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
                  />
                </button>
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => setSelectedCategory("ALL")}
                  className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    selectedCategory === "ALL"
                      ? "bg-fg text-canvas"
                      : "bg-canvas text-fg-secondary hover:bg-surface-elevated hover:text-fg"
                  }`}
                >
                  Semua ({products.length})
                </button>
                {bundles.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategory("BUNDLES")}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      selectedCategory === "BUNDLES"
                        ? "bg-amber-400 text-canvas"
                        : "border border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
                    }`}
                  >
                    <Package className="h-3.5 w-3.5" />
                    <span>Paket Hemat ({bundles.length})</span>
                  </button>
                )}
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      selectedCategory === cat.id
                        ? "bg-fg text-canvas"
                        : "bg-canvas text-fg-secondary hover:bg-surface-elevated hover:text-fg"
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="admin-panel flex min-h-[380px] items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-fg-secondary" />
              </div>
            ) : selectedCategory === "BUNDLES" ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {bundles.map((bundle) => {
                  const normalPrice = bundle.items.reduce(
                    (s, bi) => s + bi.product.price * bi.quantity,
                    0
                  );
                  const savings = Math.max(0, normalPrice - bundle.price);
                  const canOrder = bundle.items.every(
                    (bi) =>
                      bi.product.isAvailable &&
                      bi.product.stock -
                        (cartQtyByProduct.get(bi.productId) || 0) >=
                        bi.quantity
                  );

                  return (
                    <button
                      key={bundle.id}
                      type="button"
                      disabled={!canOrder}
                      onClick={() => addBundleToCart(bundle)}
                      className={`flex flex-col justify-between rounded-lg border p-4 text-left transition-colors ${
                        !canOrder
                          ? "cursor-not-allowed border-line bg-surface/50 opacity-45"
                          : "border-amber-500/30 bg-surface hover:border-amber-400/60 hover:bg-surface-elevated"
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                            <Package className="h-3 w-3" />
                            Paket Hemat
                          </span>
                          {savings > 0 && (
                            <span className="text-[11px] font-medium text-emerald-400">
                              Hemat {formatIDR(savings)}
                            </span>
                          )}
                        </div>
                        <h3 className="mt-2 text-sm font-semibold text-fg">
                          {bundle.name}
                        </h3>
                        <ul className="mt-2 space-y-0.5 text-xs text-fg-secondary">
                          {bundle.items.map((bi) => (
                            <li key={bi.productId}>
                              • {bi.quantity}× {bi.product.name}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="mt-3 flex items-baseline justify-between border-t border-line pt-2.5">
                        <div>
                          <span className="font-mono text-sm font-semibold text-fg">
                            {formatIDR(bundle.price)}
                          </span>
                          {savings > 0 && (
                            <span className="ml-2 font-mono text-[11px] text-fg-muted line-through">
                              {formatIDR(normalPrice)}
                            </span>
                          )}
                        </div>
                        <span className="flex h-6 w-6 items-center justify-center rounded border border-line bg-canvas text-fg-secondary">
                          <Plus className="h-3.5 w-3.5" />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="admin-panel flex min-h-[260px] flex-col items-center justify-center p-8 text-center">
                <Coffee className="h-7 w-7 text-fg-muted" />
                <p className="mt-2.5 text-sm font-medium text-fg">
                  Menu tidak ditemukan
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {filteredProducts.map((product) => {
                  const inCart = cartQtyByProduct.get(product.id) || 0;
                  const rem = Math.max(0, product.stock - inCart);
                  const disabled = !product.isAvailable || rem <= 0;

                  return (
                    <button
                      key={product.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => addToCart(product)}
                      className={`group flex flex-col overflow-hidden rounded-lg border text-left transition-colors ${
                        disabled
                          ? "cursor-not-allowed border-line bg-surface/50 opacity-45"
                          : "border-line bg-surface hover:border-line-strong hover:bg-surface-elevated active:scale-[0.98]"
                      }`}
                    >
                      <div className="relative h-24 w-full overflow-hidden bg-canvas">
                        {product.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={product.image}
                            alt={product.name}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center">
                            <Coffee className="h-6 w-6 text-fg-muted/50" />
                          </div>
                        )}
                        <span className="absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded bg-canvas/90 px-1.5 py-0.5 text-[10px] font-medium text-fg">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              !product.isAvailable || product.stock === 0
                                ? "bg-rose-400"
                                : product.stock < 5
                                  ? "bg-amber-400"
                                  : "bg-emerald-400"
                            }`}
                          />
                          {!product.isAvailable
                            ? "Off"
                            : product.stock === 0
                              ? "Habis"
                              : rem}
                        </span>
                        {inCart > 0 && (
                          <span className="absolute left-1.5 top-1.5 rounded bg-fg px-1.5 py-0.5 font-mono text-[10px] font-bold text-canvas">
                            {inCart}×
                          </span>
                        )}
                      </div>
                      <div className="flex flex-1 flex-col justify-between p-3">
                        <div>
                          <p className="truncate text-[10px] text-fg-muted">
                            {product.category.name}
                          </p>
                          <h3 className="mt-0.5 line-clamp-2 text-xs font-medium leading-snug text-fg sm:text-sm">
                            {product.name}
                          </h3>
                          {product.addons && product.addons.length > 0 && (
                            <p className="mt-1 text-[10px] text-sky-400">
                              + {product.addons.length} opsi tambahan
                            </p>
                          )}
                        </div>
                        <div className="mt-2.5 flex items-center justify-between">
                          <span className="font-mono text-xs font-semibold tabular-nums text-fg sm:text-sm">
                            {formatIDR(product.price)}
                          </span>
                          <span className="flex h-6 w-6 items-center justify-center rounded border border-line bg-canvas text-fg-secondary group-hover:border-fg group-hover:bg-fg group-hover:text-canvas">
                            <Plus className="h-3.5 w-3.5" />
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* RIGHT: Order Ticket */}
          <form
            onSubmit={handleSubmitOrder}
            className={`admin-panel space-y-3.5 p-4 lg:sticky lg:top-16 lg:col-span-5 xl:col-span-4 ${
              mobilePane === "MENU" ? "hidden lg:block" : "block"
            }`}
          >
            {appendTargetOrder ? (
              <div className="flex items-start justify-between gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3">
                <div className="text-xs">
                  <p className="font-semibold text-amber-300">
                    Tambah Menu ke Tagihan Meja
                  </p>
                  <p className="mt-0.5 text-fg">
                    {appendTargetOrder.customerName} (
                    {appendTargetOrder.tableOrAddress ||
                      appendTargetOrder.orderCode}
                    )
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAppendTargetOrder(null)}
                  className="rounded p-1 text-amber-300 hover:bg-amber-500/20"
                  title="Batal tambah ke meja"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between border-b border-line pb-3">
                <div>
                  <h2 className="text-sm font-semibold text-fg">
                    Pesanan Baru
                  </h2>
                  <p className="text-xs text-fg-muted">
                    {totalItems} item dipilih
                  </p>
                </div>
                {cart.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCart([])}
                    className="text-xs text-fg-muted hover:text-rose-400"
                  >
                    Hapus Semua
                  </button>
                )}
              </div>
            )}

            {error && (
              <div className="rounded-md border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {error}
              </div>
            )}

            {/* Active Happy Hour / Morning Promo Banner */}
            {!appendTargetOrder && activePromos.length > 0 && (
              <div className="space-y-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 p-2.5">
                {activePromos.map((promo) => (
                  <div
                    key={promo.id}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-emerald-300">
                        {promo.name}
                      </p>
                      <p className="text-[10px] text-emerald-200/80">
                        Aktif {promo.startTime}–{promo.endTime}
                        {promo.minOrder > 0
                          ? ` · Min ${formatIDR(promo.minOrder)}`
                          : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => applyRunningPromo(promo)}
                      className="shrink-0 rounded bg-emerald-400 px-2.5 py-1 text-[11px] font-semibold text-canvas hover:bg-emerald-300"
                    >
                      {appliedPromoName === promo.name ? "Aktif" : "Pakai"}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Dine-in / Takeaway + Guest + Member Phone Lookup */}
            {!appendTargetOrder && (
              <>
                <div className="grid grid-cols-2 gap-1 rounded-md border border-line bg-canvas p-1">
                  <button
                    type="button"
                    onClick={() => setOrderType("DINE_IN")}
                    className={`flex items-center justify-center gap-1.5 rounded py-1.5 text-xs font-medium transition-colors ${
                      orderType === "DINE_IN"
                        ? "bg-surface-elevated text-fg"
                        : "text-fg-muted hover:text-fg-secondary"
                    }`}
                  >
                    <UtensilsCrossed className="h-3.5 w-3.5" />
                    <span>Makan di Tempat</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrderType("TAKEAWAY")}
                    className={`flex items-center justify-center gap-1.5 rounded py-1.5 text-xs font-medium transition-colors ${
                      orderType === "TAKEAWAY"
                        ? "bg-surface-elevated text-fg"
                        : "text-fg-muted hover:text-fg-secondary"
                    }`}
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    <span>Bawa Pulang</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Nama pembeli"
                    className="admin-input py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={tableOrAddress}
                    onChange={(e) => setTableOrAddress(e.target.value)}
                    placeholder={
                      orderType === "DINE_IN"
                        ? "No. Meja (cth: 04) *"
                        : "Catatan / Alamat"
                    }
                    className="admin-input py-1.5 text-xs"
                  />
                </div>

                {/* Member Phone / Stamp Card Lookup */}
                <div className="space-y-1.5">
                  <div className="flex gap-1.5">
                    <div className="relative flex-1">
                      <Phone className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-fg-muted" />
                      <input
                        type="tel"
                        value={customerPhone}
                        onChange={(e) => {
                          setCustomerPhone(e.target.value);
                          if (e.target.value.replace(/[^0-9]/g, "").length < 8) {
                            setMatchedCustomer(null);
                            setRedeemStamps(false);
                          }
                        }}
                        onBlur={() => lookupCustomerByPhone(customerPhone)}
                        placeholder="No. HP Pelanggan Tetap / Stamp (opsional)"
                        className="admin-input py-1.5 pl-8 text-xs font-mono"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => lookupCustomerByPhone(customerPhone)}
                      disabled={lookingUpCustomer || customerPhone.length < 8}
                      className="admin-btn-secondary shrink-0 px-2.5 py-1.5 text-xs"
                    >
                      {lookingUpCustomer ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        "Cek"
                      )}
                    </button>
                  </div>

                  {matchedCustomer ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-sky-500/30 bg-sky-500/10 px-2.5 py-2 text-[11px]">
                      <div className="flex items-center gap-1.5 text-sky-200">
                        <Award className="h-3.5 w-3.5 text-sky-400" />
                        <span className="font-semibold">
                          {matchedCustomer.name}
                        </span>
                        <span className="font-mono text-sky-300">
                          · {matchedCustomer.stamps}/10 Stamp
                        </span>
                      </div>
                      {matchedCustomer.stamps >= 10 && cart.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setRedeemStamps((p) => !p)}
                          className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                            redeemStamps
                              ? "bg-emerald-400 text-canvas"
                              : "border border-emerald-400/50 bg-emerald-500/15 text-emerald-300"
                          }`}
                        >
                          <Gift className="h-3 w-3" />
                          <span>
                            {redeemStamps
                              ? "Tukar 10 Stamp Aktif"
                              : `Tukar Gratis (-${formatIDR(cheapestUnitPrice)})`}
                          </span>
                        </button>
                      )}
                    </div>
                  ) : (
                    customerPhone.replace(/[^0-9]/g, "").length >= 8 && (
                      <p className="text-[10px] text-fg-muted">
                        Nomor baru — akan otomatis terdaftar jadi pelanggan tetap
                        (+1 stamp saat lunas).
                      </p>
                    )
                  )}
                </div>
              </>
            )}

            {/* Cart Items */}
            <div className="max-h-[250px] space-y-2 overflow-y-auto pr-0.5">
              {cart.length === 0 ? (
                <div className="rounded-md border border-dashed border-line bg-canvas/60 px-4 py-8 text-center text-xs text-fg-muted">
                  Klik menu atau Paket Hemat di kiri untuk menambahkan.
                </div>
              ) : (
                cart.map((line) => {
                  const unitPrice = getLineUnitPrice(line);
                  return (
                    <div
                      key={line.lineId}
                      className="space-y-2 rounded-md border border-line bg-canvas p-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium text-fg">
                            {line.name}
                          </p>
                          <p className="font-mono text-xs tabular-nums text-fg-secondary">
                            {formatIDR(unitPrice * line.quantity)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => updateLineQty(line.lineId, -1)}
                            className="flex h-6 w-6 items-center justify-center rounded border border-line bg-surface text-fg"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-5 text-center font-mono text-xs font-medium text-fg">
                            {line.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateLineQty(line.lineId, 1)}
                            className="flex h-6 w-6 items-center justify-center rounded border border-line bg-surface text-fg"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setCart((p) =>
                                p.filter((x) => x.lineId !== line.lineId)
                              )
                            }
                            className="ml-0.5 rounded p-1 text-fg-muted hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {line.availableVariants.length > 0 && (
                        <DarkSelect
                          size="sm"
                          value={line.variant}
                          onChange={(val) =>
                            updateLineField(line.lineId, "variant", val)
                          }
                          options={line.availableVariants.map((v) => ({
                            value: v,
                            label: `Pilihan: ${v}`,
                          }))}
                        />
                      )}

                      {/* Paid Add-ons Chips */}
                      {line.availableAddons.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {line.availableAddons.map((addon) => {
                            const selected = line.selectedAddons.some(
                              (a) => a.name === addon.name
                            );
                            return (
                              <button
                                key={addon.name}
                                type="button"
                                onClick={() =>
                                  toggleLineAddon(line.lineId, addon)
                                }
                                className={`rounded border px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                                  selected
                                    ? "border-sky-400 bg-sky-500/20 text-sky-200"
                                    : "border-line bg-surface text-fg-muted hover:text-fg"
                                }`}
                              >
                                {selected ? "✓ " : "+ "}
                                {addon.name} ({formatIDR(addon.price)})
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <input
                        type="text"
                        value={line.notes}
                        onChange={(e) =>
                          updateLineField(line.lineId, "notes", e.target.value)
                        }
                        placeholder="Catatan (cth: kurangi gula)"
                        className="w-full rounded border border-line bg-surface px-2 py-1 text-[11px] text-fg placeholder:text-fg-muted focus:outline-none"
                      />
                      <div className="flex flex-wrap gap-1">
                        {QUICK_NOTES.map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => appendQuickNote(line.lineId, chip)}
                            className="rounded border border-line bg-surface px-1.5 py-0.5 text-[10px] text-fg-secondary hover:text-fg"
                          >
                            + {chip}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Discount + Pay Now / Open Bill */}
            {!appendTargetOrder && (
              <div className="space-y-3 border-t border-line pt-3">
                {/* Simple Discount */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-medium text-fg-secondary">
                    <span className="flex items-center gap-1.5">
                      <Tag className="h-3.5 w-3.5" />
                      <span>Diskon</span>
                    </span>
                    {appliedPromoName && (
                      <span className="text-[10px] text-emerald-400">
                        {appliedPromoName}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {[
                      { k: "NONE" as const, l: "Tanpa" },
                      { k: "FIXED" as const, l: "Rp" },
                      { k: "PERCENT" as const, l: "%" },
                    ].map((opt) => (
                      <button
                        key={opt.k}
                        type="button"
                        onClick={() => {
                          setDiscountType(opt.k);
                          if (opt.k === "NONE") {
                            setDiscountValue("");
                            setAppliedPromoName(null);
                          }
                        }}
                        className={`rounded border py-1 text-[11px] font-medium ${
                          discountType === opt.k
                            ? "border-fg bg-surface-elevated text-fg"
                            : "border-line bg-canvas text-fg-muted"
                        }`}
                      >
                        {opt.l}
                      </button>
                    ))}
                  </div>
                  {discountType !== "NONE" && (
                    <input
                      type="number"
                      min={0}
                      max={discountType === "PERCENT" ? 100 : subtotalAmount}
                      value={discountValue}
                      onChange={(e) => {
                        setDiscountValue(e.target.value);
                        setAppliedPromoName(null);
                      }}
                      placeholder={
                        discountType === "PERCENT"
                          ? "Persen diskon (cth: 10)"
                          : "Potongan Rp (cth: 5000)"
                      }
                      className="admin-input py-1.5 font-mono text-xs"
                    />
                  )}
                </div>

                {/* Bayar Sekarang vs Bayar Nanti */}
                <div className="grid grid-cols-2 gap-1 rounded-md border border-line bg-canvas p-1">
                  <button
                    type="button"
                    onClick={() => setPayNow(true)}
                    className={`rounded py-1.5 text-xs font-medium transition-colors ${
                      payNow
                        ? "bg-fg text-canvas"
                        : "text-fg-muted hover:text-fg-secondary"
                    }`}
                  >
                    Bayar Sekarang
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayNow(false)}
                    className={`rounded py-1.5 text-xs font-medium transition-colors ${
                      !payNow
                        ? "bg-amber-400 text-canvas"
                        : "text-fg-muted hover:text-fg-secondary"
                    }`}
                  >
                    Bayar Nanti (Meja)
                  </button>
                </div>

                {payNow && (
                  <>
                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                      {[
                        { value: "CASH" as const, label: "Tunai", icon: Banknote },
                        { value: "QRIS" as const, label: "QRIS", icon: QrCode },
                        {
                          value: "TRANSFER" as const,
                          label: "Transfer",
                          icon: Building2,
                        },
                        {
                          value: "SPLIT" as const,
                          label: "Campuran",
                          icon: Layers,
                        },
                      ].map((opt) => {
                        const Icon = opt.icon;
                        const active = paymentMethod === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setPaymentMethod(opt.value)}
                            className={`flex flex-col items-center gap-1 rounded-md border py-2 text-[11px] font-medium transition-colors ${
                              active
                                ? "border-fg bg-surface-elevated text-fg"
                                : "border-line bg-canvas text-fg-muted"
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {paymentMethod === "CASH" && finalTotal > 0 && (
                      <div className="space-y-1.5 rounded-md border border-line bg-canvas p-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-[11px] text-fg-muted">
                            Uang Diterima
                          </label>
                          <input
                            type="number"
                            min={0}
                            step={1000}
                            value={cashTendered}
                            onChange={(e) => setCashTendered(e.target.value)}
                            placeholder={String(finalTotal)}
                            className="w-28 rounded border border-line bg-surface px-2 py-1 text-right font-mono text-xs text-fg focus:outline-none"
                          />
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {[
                            { label: "Uang Pas", val: finalTotal },
                            { label: "20rb", val: 20000 },
                            { label: "50rb", val: 50000 },
                            { label: "100rb", val: 100000 },
                            { label: "200rb", val: 200000 },
                          ].map((p) => (
                            <button
                              key={p.label}
                              type="button"
                              onClick={() => setCashTendered(String(p.val))}
                              className="rounded border border-line bg-surface px-2 py-0.5 text-[10px] text-fg-secondary hover:text-fg"
                            >
                              {p.label}
                            </button>
                          ))}
                        </div>
                        {parsedCash >= finalTotal && (
                          <div className="flex justify-between text-xs">
                            <span className="text-fg-muted">Kembalian</span>
                            <span className="font-mono font-semibold text-emerald-400">
                              {formatIDR(cashChange)}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {paymentMethod === "SPLIT" && finalTotal > 0 && (
                      <div className="space-y-2 rounded-md border border-line bg-canvas p-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-[11px] text-fg-muted">
                            Bayar Tunai (Rp)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={finalTotal}
                            step={1000}
                            value={splitCashInput}
                            onChange={(e) => setSplitCashInput(e.target.value)}
                            placeholder="cth: 50000"
                            className="w-28 rounded border border-line bg-surface px-2 py-1 text-right font-mono text-xs text-fg focus:outline-none"
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-fg-muted">Sisa Non-Tunai</span>
                          <span className="font-mono font-semibold text-sky-300">
                            {formatIDR(splitNonCashAmount)}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-1">
                          {(["QRIS", "TRANSFER"] as const).map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setSplitNonCashMethod(m)}
                              className={`rounded border py-1 text-[10px] font-medium ${
                                splitNonCashMethod === m
                                  ? "border-fg bg-surface-elevated text-fg"
                                  : "border-line bg-surface text-fg-muted"
                              }`}
                            >
                              Sisa via {m}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            <input
              type="text"
              value={orderNotes}
              onChange={(e) => setOrderNotes(e.target.value)}
              placeholder="Catatan tambahan (opsional)"
              className="admin-input py-1.5 text-xs"
            />

            {/* Totals & Submit */}
            <div className="space-y-2.5 border-t border-line pt-3">
              {totalDiscountAmount > 0 && !appendTargetOrder && (
                <div className="space-y-0.5 text-xs text-fg-muted">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span className="font-mono">
                      {formatIDR(subtotalAmount)}
                    </span>
                  </div>
                  {manualDiscountAmount > 0 && (
                    <div className="flex justify-between text-emerald-400">
                      <span>{appliedPromoName || "Diskon"}</span>
                      <span className="font-mono">
                        -{formatIDR(manualDiscountAmount)}
                      </span>
                    </div>
                  )}
                  {stampRewardDiscount > 0 && (
                    <div className="flex justify-between text-sky-400">
                      <span>Tukar 10 Stamp (Gratis)</span>
                      <span className="font-mono">
                        -{formatIDR(stampRewardDiscount)}
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-baseline justify-between">
                <span className="text-sm font-medium text-fg-secondary">
                  {appendTargetOrder ? "Tambahan" : "Total Bayar"}
                </span>
                <span className="font-mono text-xl font-semibold tabular-nums text-fg">
                  {formatIDR(appendTargetOrder ? subtotalAmount : finalTotal)}
                </span>
              </div>

              <button
                type="submit"
                disabled={submitting || cart.length === 0}
                className="admin-btn-primary w-full py-3"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Menyimpan...</span>
                  </>
                ) : appendTargetOrder ? (
                  <span>Tambahkan ke Tagihan Meja</span>
                ) : payNow ? (
                  <span>
                    {autoPrint
                      ? "Simpan & Cetak Otomatis"
                      : "Simpan & Buka Struk"}
                  </span>
                ) : (
                  <span>Simpan (Bayar Nanti)</span>
                )}
              </button>
            </div>
          </form>
        </div>
      </main>

      {/* Floating Compact Cart Summary Pill (Mobile only, when cart has items in Menu view) */}
      {mobilePane === "MENU" && totalItems > 0 && (
        <div className="fixed inset-x-3 bottom-[70px] z-30 lg:hidden">
          <button
            type="button"
            onClick={() => setMobilePane("CART")}
            className="flex w-full items-center justify-between rounded-xl bg-fg px-4 py-3 text-xs font-semibold text-canvas shadow-2xl"
          >
            <span className="flex items-center gap-2">
              <ShoppingBag className="h-4 w-4" />
              <span>
                {appendTargetOrder
                  ? `Tambah ke Meja (${totalItems} item)`
                  : `${totalItems} item di keranjang`}
              </span>
            </span>
            <span className="font-mono text-sm font-bold">
              {formatIDR(appendTargetOrder ? subtotalAmount : finalTotal)} →
            </span>
          </button>
        </div>
      )}

      {/* Native-Style Mobile Bottom Navigation Bar (< lg) */}
      <nav
        aria-label="Navigasi Kasir Mobile"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line-strong bg-surface/95 backdrop-blur-md lg:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="grid grid-cols-5">
          <button
            type="button"
            onClick={() => {
              setDrawerOpen(false);
              setMobilePane("MENU");
            }}
            className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-medium transition-colors ${
              !drawerOpen && mobilePane === "MENU"
                ? "text-fg"
                : "text-fg-muted hover:text-fg-secondary"
            }`}
          >
            <Coffee className="h-5 w-5" />
            <span>Menu</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setDrawerOpen(false);
              setMobilePane("CART");
            }}
            className={`relative flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-medium transition-colors ${
              !drawerOpen && mobilePane === "CART"
                ? "text-fg"
                : "text-fg-muted hover:text-fg-secondary"
            }`}
          >
            <div className="relative">
              <ShoppingBag className="h-5 w-5" />
              {totalItems > 0 && (
                <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-fg px-1 font-mono text-[9px] font-bold text-canvas">
                  {totalItems}
                </span>
              )}
            </div>
            <span>Keranjang</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setDrawerTab("ACTIVE");
              setDrawerOpen(true);
            }}
            className={`relative flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-medium transition-colors ${
              drawerOpen && drawerTab === "ACTIVE"
                ? "text-fg"
                : "text-fg-muted hover:text-fg-secondary"
            }`}
          >
            <div className="relative">
              <ClipboardList className="h-5 w-5" />
              {activeOrders.length > 0 && (
                <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-400 px-1 font-mono text-[9px] font-bold text-canvas">
                  {activeOrders.length}
                </span>
              )}
            </div>
            <span>Aktif</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setDrawerTab("UNPAID");
              setDrawerOpen(true);
            }}
            className={`relative flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-medium transition-colors ${
              drawerOpen && drawerTab === "UNPAID"
                ? "text-fg"
                : "text-fg-muted hover:text-fg-secondary"
            }`}
          >
            <div className="relative">
              <Wallet className="h-5 w-5" />
              {unpaidOrders.length > 0 && (
                <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-400 px-1 font-mono text-[9px] font-bold text-canvas">
                  {unpaidOrders.length}
                </span>
              )}
            </div>
            <span>Meja</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setDrawerTab("CASH");
              setDrawerOpen(true);
            }}
            className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-medium transition-colors ${
              drawerOpen && drawerTab === "CASH"
                ? "text-fg"
                : "text-fg-muted hover:text-fg-secondary"
            }`}
          >
            <Banknote className="h-5 w-5" />
            <span>Kas</span>
          </button>
        </div>
      </nav>

      {/* Slide-Over Popup: Pesanan Aktif, Belum Bayar & Kas/Tutup Shift */}
      <KasirDrawer
        open={drawerOpen}
        tab={drawerTab}
        onTabChange={setDrawerTab}
        onClose={() => setDrawerOpen(false)}
        activeOrders={activeOrders}
        unpaidOrders={unpaidOrders}
        onStatusChange={handleOrderStatusChange}
        onAddMoreToOrder={(order) => {
          setAppendTargetOrder(order);
          setCart([]);
          setMobilePane("MENU");
        }}
        onSettleOrder={(order) => setSettleTarget(order)}
        onSplitOrder={(order) => setSplitTarget(order)}
        onMoveTable={handleMoveTable}
        onPrintOrder={(order) => triggerReceiptDisplay(order, null, false)}
        onPrintKitchen={(order) =>
          printKitchenTicket(order, getSavedPaperSize())
        }
      />

      <SplitBillModal
        order={splitTarget}
        onClose={() => setSplitTarget(null)}
        onSplitSuccess={(splitOrder, cashVal, paidNow) => {
          setSplitTarget(null);
          loadOrders();
          if (paidNow) {
            triggerReceiptDisplay(splitOrder, cashVal, true);
          } else {
            setInfoBanner(
              `Tagihan berhasil dipisah menjadi ${splitOrder.orderCode} (${splitOrder.customerName}).`
            );
            setTimeout(() => setInfoBanner(null), 5000);
          }
        }}
      />

      <SettleBillModal
        order={settleTarget}
        onClose={() => setSettleTarget(null)}
        onSettled={(settledOrder, cashVal) => {
          setSettleTarget(null);
          loadOrders();
          triggerReceiptDisplay(settledOrder, cashVal, true);
        }}
      />

      <ThermalReceiptModal
        order={receiptOrder}
        cashReceived={receiptCashReceived}
        autoPrinted={receiptWasAutoPrinted}
        onClose={() => {
          setReceiptOrder(null);
          setReceiptCashReceived(null);
          setReceiptWasAutoPrinted(false);
        }}
      />
    </div>
  );
}
