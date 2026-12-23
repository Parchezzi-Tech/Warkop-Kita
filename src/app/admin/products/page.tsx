"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Coffee,
  Edit3,
  FolderPlus,
  Loader2,
  Minus,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { formatIDR } from "@/lib/format";
import DarkSelect from "@/components/ui/DarkSelect";
import ImageUploadField from "@/components/ui/ImageUploadField";

interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  sortOrder: number;
  _count?: { products: number };
}

interface AddonOption {
  name: string;
  price: number;
}

interface ProductRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  costPrice: number;
  stock: number;
  image: string | null;
  variants: string[] | null;
  addons: AddonOption[] | null;
  isAvailable: boolean;
  categoryId: string;
  category: { id: string; name: string };
}

export default function AdminProductsPage() {
  const [activeTab, setActiveTab] = useState<"PRODUCTS" | "CATEGORIES">(
    "PRODUCTS"
  );
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [filterCat, setFilterCat] = useState("ALL");

  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  // Product Modal
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductRow | null>(null);
  const [pName, setPName] = useState("");
  const [pCategoryId, setPCategoryId] = useState("");
  const [pDescription, setPDescription] = useState("");
  const [pPrice, setPPrice] = useState("25000");
  const [pCostPrice, setPCostPrice] = useState("9000");
  const [pStock, setPStock] = useState("20");
  const [pImage, setPImage] = useState("");
  const [pVariantsText, setPVariantsText] = useState("");
  const [pAddons, setPAddons] = useState<Array<{ name: string; price: string }>>(
    []
  );
  const [pAvailable, setPAvailable] = useState(true);
  const [pSubmitting, setPSubmitting] = useState(false);

  // Category Modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<CategoryRow | null>(null);
  const [cName, setCName] = useState("");
  const [cDescription, setCDescription] = useState("");
  const [cSortOrder, setCSortOrder] = useState("0");
  const [cSubmitting, setCSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [catRes, prodRes] = await Promise.all([
        fetch("/api/admin/categories", { cache: "no-store" }),
        fetch("/api/admin/products", { cache: "no-store" }),
      ]);
      const catJson = await catRes.json();
      const prodJson = await prodRes.json();
      if (!catRes.ok || !prodRes.ok) {
        throw new Error(
          catJson.error || prodJson.error || "Gagal memuat daftar menu."
        );
      }
      const cats: CategoryRow[] = catJson.categories || [];
      const prods: ProductRow[] = (prodJson.products || []).map(
        (p: ProductRow) => ({
          ...p,
          variants: Array.isArray(p.variants) ? p.variants : [],
          addons: Array.isArray(p.addons) ? p.addons : [],
        })
      );
      setCategories(cats);
      setProducts(prods);

      const drafts: Record<string, string> = {};
      for (const p of prods) {
        drafts[p.id] = String(p.stock);
      }
      setStockDrafts(drafts);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat data menu & stok."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat = filterCat === "ALL" || p.categoryId === filterCat;
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.category.name.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [products, search, filterCat]);

  function openCreateProduct() {
    setEditingProduct(null);
    setPName("");
    setPCategoryId(categories[0]?.id || "");
    setPDescription("");
    setPPrice("25000");
    setPCostPrice("9000");
    setPStock("20");
    setPImage("");
    setPVariantsText("Panas, Es");
    setPAddons([]);
    setPAvailable(true);
    setProductModalOpen(true);
  }

  function openEditProduct(product: ProductRow) {
    setEditingProduct(product);
    setPName(product.name);
    setPCategoryId(product.categoryId);
    setPDescription(product.description || "");
    setPPrice(String(product.price));
    setPCostPrice(String(product.costPrice || 0));
    setPStock(String(product.stock));
    setPImage(product.image || "");
    setPVariantsText((product.variants || []).join(", "));
    setPAddons(
      (product.addons || []).map((a) => ({
        name: a.name,
        price: String(a.price),
      }))
    );
    setPAvailable(product.isAvailable);
    setProductModalOpen(true);
  }

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    setPSubmitting(true);
    setError(null);
    try {
      const variants = pVariantsText
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean);

      const addons = pAddons
        .filter((a) => a.name.trim().length > 0)
        .map((a) => ({
          name: a.name.trim(),
          price: Math.max(0, Math.round(Number(a.price) || 0)),
        }));

      const payload = {
        name: pName.trim(),
        categoryId: pCategoryId,
        description: pDescription.trim() || null,
        price: Number(pPrice),
        costPrice: Math.max(0, Number(pCostPrice) || 0),
        stock: Number(pStock),
        image: pImage.trim() || null,
        variants,
        addons,
        isAvailable: pAvailable,
      };

      const url = editingProduct
        ? `/api/admin/products/${editingProduct.id}`
        : "/api/admin/products";
      const method = editingProduct ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan menu.");

      setProductModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan menu.");
    } finally {
      setPSubmitting(false);
    }
  }

  async function handleQuickStockUpdate(productId: string, nextStock: number) {
    const safeStock = Math.max(0, Math.floor(nextStock));
    setSavingId(productId);
    setError(null);
    try {
      const res = await fetch(`/api/admin/products/${productId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stock: safeStock }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memperbarui stok.");
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, stock: safeStock } : p))
      );
      setStockDrafts((prev) => ({ ...prev, [productId]: String(safeStock) }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui stok.");
    } finally {
      setSavingId(null);
    }
  }

  async function handleToggleAvailability(product: ProductRow) {
    setSavingId(product.id);
    setError(null);
    try {
      const nextVal = !product.isAvailable;
      const res = await fetch(`/api/admin/products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isAvailable: nextVal }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal mengubah status.");
      setProducts((prev) =>
        prev.map((p) =>
          p.id === product.id ? { ...p, isAvailable: nextVal } : p
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah status.");
    } finally {
      setSavingId(null);
    }
  }

  async function handleDeleteProduct(product: ProductRow) {
    if (!window.confirm(`Hapus menu "${product.name}" dari daftar?`)) {
      return;
    }
    setSavingId(product.id);
    try {
      const res = await fetch(`/api/admin/products/${product.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menghapus menu.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus menu.");
    } finally {
      setSavingId(null);
    }
  }

  function openCreateCategory() {
    setEditingCat(null);
    setCName("");
    setCDescription("");
    setCSortOrder(String(categories.length + 1));
    setCatModalOpen(true);
  }

  function openEditCategory(cat: CategoryRow) {
    setEditingCat(cat);
    setCName(cat.name);
    setCDescription(cat.description || "");
    setCSortOrder(String(cat.sortOrder));
    setCatModalOpen(true);
  }

  async function handleSaveCategory(e: React.FormEvent) {
    e.preventDefault();
    setCSubmitting(true);
    setError(null);
    try {
      const url = editingCat
        ? `/api/admin/categories/${editingCat.id}`
        : "/api/admin/categories";
      const method = editingCat ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: cName.trim(),
          description: cDescription.trim() || null,
          sortOrder: Number(cSortOrder) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan kategori.");
      setCatModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan kategori.");
    } finally {
      setCSubmitting(false);
    }
  }

  async function handleDeleteCategory(cat: CategoryRow) {
    if (!window.confirm(`Hapus kategori "${cat.name}"?`)) return;
    setError(null);
    try {
      const res = await fetch(`/api/admin/categories/${cat.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menghapus kategori.");
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus kategori.");
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-fg">
            Menu & Stok
          </h1>
          <p className="mt-0.5 text-sm text-fg-secondary">
            Tambah menu baru, ubah harga, atau tambah stok langsung dari tabel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openCreateCategory}
            className="admin-btn-secondary"
          >
            <FolderPlus className="h-4 w-4" />
            <span>Kategori Baru</span>
          </button>
          <button
            type="button"
            onClick={openCreateProduct}
            disabled={categories.length === 0}
            className="admin-btn-primary"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Menu</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 border-b border-line pb-2.5">
        <button
          type="button"
          onClick={() => setActiveTab("PRODUCTS")}
          className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
            activeTab === "PRODUCTS"
              ? "bg-fg text-canvas"
              : "text-fg-secondary hover:bg-surface-elevated hover:text-fg"
          }`}
        >
          Daftar Menu ({products.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("CATEGORIES")}
          className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
            activeTab === "CATEGORIES"
              ? "bg-fg text-canvas"
              : "text-fg-secondary hover:bg-surface-elevated hover:text-fg"
          }`}
        >
          Kategori ({categories.length})
        </button>
      </div>

      {error && (
        <div className="rounded-md border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="admin-panel flex min-h-[300px] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-fg-secondary" />
        </div>
      ) : activeTab === "PRODUCTS" ? (
        <div className="admin-panel overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative max-w-md flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama menu..."
                className="admin-input pl-9"
              />
            </div>
            <div className="w-full sm:w-52">
              <DarkSelect
                value={filterCat}
                onChange={setFilterCat}
                options={[
                  { value: "ALL", label: "Semua Kategori" },
                  ...categories.map((cat) => ({
                    value: cat.id,
                    label: cat.name,
                  })),
                ]}
              />
            </div>
          </div>

          {/* Mobile Product Cards */}
          <div className="divide-y divide-line lg:hidden">
            {filteredProducts.length === 0 ? (
              <div className="px-4 py-10 text-center text-sm text-fg-muted">
                Belum ada menu yang cocok.
              </div>
            ) : (
              filteredProducts.map((product) => {
                const isSaving = savingId === product.id;
                const draft = stockDrafts[product.id] ?? String(product.stock);
                const draftChanged =
                  draft !== "" && Number(draft) !== product.stock;
                const marginPct =
                  product.price > 0
                    ? Math.round(
                        ((product.price - (product.costPrice || 0)) /
                          product.price) *
                          100
                      )
                    : 0;

                return (
                  <div key={product.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-md border border-line bg-canvas">
                          {product.image ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={product.image}
                              alt={product.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center">
                              <Coffee className="h-4 w-4 text-fg-muted" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-fg">
                            {product.name}
                          </p>
                          <p className="text-xs text-fg-muted">
                            {product.category.name}
                          </p>
                          <p className="mt-0.5 font-mono text-xs text-fg">
                            {formatIDR(product.price)}{" "}
                            <span className="text-[11px] text-emerald-400">
                              (Margin {marginPct}%)
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditProduct(product)}
                          className="rounded-md border border-line bg-canvas p-2 text-fg-secondary"
                          title="Ubah menu"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleDeleteProduct(product)}
                          className="rounded-md border border-line bg-canvas p-2 text-fg-muted hover:text-rose-400"
                          title="Hapus menu"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/60 pt-2.5">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isSaving || product.stock <= 0}
                          onClick={() =>
                            handleQuickStockUpdate(
                              product.id,
                              product.stock - 1
                            )
                          }
                          className="flex h-8 w-8 items-center justify-center rounded border border-line bg-canvas text-fg-secondary disabled:opacity-40"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="number"
                          min={0}
                          value={draft}
                          onChange={(e) =>
                            setStockDrafts((prev) => ({
                              ...prev,
                              [product.id]: e.target.value,
                            }))
                          }
                          className={`h-8 w-14 rounded border bg-canvas px-2 text-center font-mono text-xs font-medium ${
                            product.stock < 5
                              ? "border-amber-500/45 text-amber-400"
                              : "border-line text-fg"
                          }`}
                        />
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() =>
                            handleQuickStockUpdate(
                              product.id,
                              product.stock + 1
                            )
                          }
                          className="flex h-8 w-8 items-center justify-center rounded border border-line bg-canvas text-fg-secondary disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() =>
                            handleQuickStockUpdate(
                              product.id,
                              product.stock + 5
                            )
                          }
                          className="h-8 rounded border border-line bg-surface-elevated px-2 font-mono text-xs text-fg-secondary"
                        >
                          +5
                        </button>
                        {draftChanged && (
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() =>
                              handleQuickStockUpdate(product.id, Number(draft))
                            }
                            className="flex h-8 w-8 items-center justify-center rounded bg-emerald-500 text-canvas"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => handleToggleAvailability(product)}
                        className="inline-flex items-center gap-2 rounded-md border border-line bg-canvas px-2.5 py-1.5 text-xs font-medium text-fg-secondary"
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            product.isAvailable
                              ? "bg-emerald-400"
                              : "bg-rose-400"
                          }`}
                        />
                        {product.isAvailable ? "Tersedia" : "Habis"}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Product Table */}
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-canvas/50 text-xs font-medium text-fg-muted">
                  <th className="px-5 py-3">Menu</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3">Harga &amp; Modal (HPP)</th>
                  <th className="px-4 py-3">Atur Stok</th>
                  <th className="px-4 py-3">Ketersediaan</th>
                  <th className="px-5 py-3 text-right">Ubah / Hapus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-6 py-12 text-center text-sm text-fg-muted"
                    >
                      Belum ada menu yang cocok.
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((product) => {
                    const draft =
                      stockDrafts[product.id] ?? String(product.stock);
                    const draftChanged = Number(draft) !== product.stock;
                    const isSaving = savingId === product.id;

                    return (
                      <tr
                        key={product.id}
                        className="transition-colors hover:bg-surface-elevated/40"
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-md border border-line bg-canvas">
                              {product.image ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={product.image}
                                  alt={product.name}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center">
                                  <Coffee className="h-4 w-4 text-fg-muted" />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="max-w-[230px] truncate text-sm font-medium text-fg">
                                {product.name}
                              </p>
                              {product.variants &&
                                product.variants.length > 0 && (
                                  <p className="max-w-[230px] truncate text-xs text-fg-muted">
                                    {product.variants.join(" · ")}
                                  </p>
                                )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-fg-secondary">
                          {product.category.name}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-mono text-xs font-medium tabular-nums text-fg">
                            {formatIDR(product.price)}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] tabular-nums text-fg-muted">
                            Modal {formatIDR(product.costPrice || 0)} · Margin{" "}
                            <span className="text-emerald-400">
                              {product.price > 0
                                ? Math.round(
                                    ((product.price - (product.costPrice || 0)) /
                                      product.price) *
                                      100
                                  )
                                : 0}
                              %
                            </span>
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isSaving || product.stock <= 0}
                              onClick={() =>
                                handleQuickStockUpdate(
                                  product.id,
                                  product.stock - 1
                                )
                              }
                              className="flex h-7 w-7 items-center justify-center rounded border border-line bg-canvas text-fg-secondary hover:border-line-strong hover:text-fg disabled:opacity-40"
                              title="Kurangi 1"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <input
                              type="number"
                              min={0}
                              value={draft}
                              onChange={(e) =>
                                setStockDrafts((prev) => ({
                                  ...prev,
                                  [product.id]: e.target.value,
                                }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  handleQuickStockUpdate(
                                    product.id,
                                    Number(draft)
                                  );
                                }
                              }}
                              className={`w-14 rounded border bg-canvas px-2 py-1 text-center font-mono text-xs font-medium tabular-nums focus:outline-none ${
                                product.stock < 5
                                  ? "border-amber-500/45 text-amber-400"
                                  : "border-line text-fg focus:border-fg-secondary"
                              }`}
                            />
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() =>
                                handleQuickStockUpdate(
                                  product.id,
                                  product.stock + 1
                                )
                              }
                              className="flex h-7 w-7 items-center justify-center rounded border border-line bg-canvas text-fg-secondary hover:border-line-strong hover:text-fg disabled:opacity-40"
                              title="Tambah 1"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() =>
                                handleQuickStockUpdate(
                                  product.id,
                                  product.stock + 5
                                )
                              }
                              className="rounded border border-line bg-surface-elevated px-2 py-1 font-mono text-[11px] text-fg-secondary hover:border-line-strong hover:text-fg disabled:opacity-40"
                              title="Tambah 5"
                            >
                              +5
                            </button>
                            {draftChanged && (
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() =>
                                  handleQuickStockUpdate(
                                    product.id,
                                    Number(draft)
                                  )
                                }
                                className="flex h-7 w-7 items-center justify-center rounded bg-emerald-500 text-canvas hover:bg-emerald-400"
                                title="Simpan angka stok"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => handleToggleAvailability(product)}
                            className="inline-flex items-center gap-2 rounded-md border border-line bg-canvas px-2.5 py-1 text-xs font-medium text-fg-secondary transition-colors hover:border-line-strong hover:text-fg"
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                product.isAvailable
                                  ? "bg-emerald-400"
                                  : "bg-rose-400"
                              }`}
                            />
                            {product.isAvailable ? "Tersedia" : "Habis"}
                          </button>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditProduct(product)}
                              className="rounded-md border border-line bg-canvas p-1.5 text-fg-secondary hover:border-line-strong hover:text-fg"
                              title="Ubah menu"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() => handleDeleteProduct(product)}
                              className="rounded-md border border-line bg-canvas p-1.5 text-fg-muted hover:border-rose-500/40 hover:text-rose-400"
                              title="Hapus menu"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="admin-panel flex flex-col justify-between p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] text-fg-muted">
                      Urutan #{cat.sortOrder}
                    </span>
                    <h3 className="mt-0.5 text-base font-semibold text-fg">
                      {cat.name}
                    </h3>
                  </div>
                  <span className="rounded bg-canvas px-2 py-0.5 text-xs text-fg-secondary">
                    {cat._count?.products ?? 0} menu
                  </span>
                </div>
                {cat.description && (
                  <p className="mt-2 text-xs leading-relaxed text-fg-secondary">
                    {cat.description}
                  </p>
                )}
              </div>

              <div className="mt-5 flex items-center justify-end gap-2 border-t border-line pt-3">
                <button
                  type="button"
                  onClick={() => openEditCategory(cat)}
                  className="admin-btn-secondary px-3 py-1.5 text-xs"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Ubah</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteCategory(cat)}
                  className="admin-btn-danger py-1.5"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Hapus</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Product Modal */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={handleSaveProduct}
            className="max-h-[92vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-lg border border-line-strong bg-surface p-5"
          >
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="text-base font-semibold text-fg">
                {editingProduct ? "Ubah Menu" : "Tambah Menu Baru"}
              </h2>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="rounded-md p-1 text-fg-muted hover:text-fg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-fg-secondary">
                  Nama Menu *
                </label>
                <input
                  type="text"
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  placeholder="Contoh: Kopi Susu Gula Aren"
                  className="admin-input"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-fg-secondary">
                  Kategori *
                </label>
                <DarkSelect
                  value={pCategoryId}
                  onChange={setPCategoryId}
                  placeholder="Pilih kategori"
                  options={categories.map((cat) => ({
                    value: cat.id,
                    label: cat.name,
                  }))}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-fg-secondary">
                  Harga Jual (Rp) *
                </label>
                <input
                  type="number"
                  required
                  min={500}
                  step={500}
                  value={pPrice}
                  onChange={(e) => setPPrice(e.target.value)}
                  className="admin-input font-mono"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-fg-secondary">
                  Harga Modal / HPP (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={pCostPrice}
                  onChange={(e) => setPCostPrice(e.target.value)}
                  className="admin-input font-mono"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-fg-secondary">
                  Jumlah Stok *
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={pStock}
                  onChange={(e) => setPStock(e.target.value)}
                  className="admin-input font-mono"
                />
              </div>

              <div className="flex flex-col justify-center rounded-md border border-line bg-canvas px-3 py-2 text-xs">
                <span className="text-fg-muted">Perkiraan Laba / Porsi</span>
                <span className="mt-0.5 font-mono font-semibold text-emerald-400">
                  {formatIDR(
                    Math.max(0, (Number(pPrice) || 0) - (Number(pCostPrice) || 0))
                  )}{" "}
                  (
                  {(Number(pPrice) || 0) > 0
                    ? Math.round(
                        (((Number(pPrice) || 0) - (Number(pCostPrice) || 0)) /
                          (Number(pPrice) || 1)) *
                          100
                      )
                    : 0}
                  %)
                </span>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-fg-secondary">
                  Pilihan Varian (pisahkan dengan koma)
                </label>
                <input
                  type="text"
                  value={pVariantsText}
                  onChange={(e) => setPVariantsText(e.target.value)}
                  placeholder="Contoh: Panas, Es, Susu Oat"
                  className="admin-input"
                />
              </div>

              {/* Paid Add-ons Editor */}
              <div className="space-y-2 rounded-md border border-line bg-canvas p-3 sm:col-span-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-fg">
                      Tambahan Berbayar (Add-on / Ukuran)
                    </p>
                    <p className="text-[11px] text-fg-muted">
                      Opsional — misal Extra Shot (+8000), Oat Milk (+10000),
                      Ukuran Large (+6000)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setPAddons((prev) => [...prev, { name: "", price: "5000" }])
                    }
                    className="admin-btn-secondary px-2.5 py-1 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Tambah Opsi</span>
                  </button>
                </div>

                {pAddons.length > 0 && (
                  <div className="space-y-1.5">
                    {pAddons.map((addon, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={addon.name}
                          onChange={(e) =>
                            setPAddons((prev) =>
                              prev.map((row, i) =>
                                i === idx ? { ...row, name: e.target.value } : row
                              )
                            )
                          }
                          placeholder="Nama tambahan (cth: Extra Shot)"
                          className="admin-input py-1.5 text-xs"
                        />
                        <input
                          type="number"
                          min={0}
                          step={500}
                          value={addon.price}
                          onChange={(e) =>
                            setPAddons((prev) =>
                              prev.map((row, i) =>
                                i === idx
                                  ? { ...row, price: e.target.value }
                                  : row
                              )
                            )
                          }
                          placeholder="Rp"
                          className="admin-input w-28 py-1.5 font-mono text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setPAddons((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                          className="rounded p-1.5 text-fg-muted hover:text-rose-400"
                          title="Hapus opsi"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="sm:col-span-2">
                <ImageUploadField
                  label="Foto Menu (Upload atau Link)"
                  value={pImage}
                  onChange={setPImage}
                  helperText="Format JPG, PNG, WEBP maksimal 5 MB."
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-fg-secondary">
                  Keterangan Singkat (opsional)
                </label>
                <textarea
                  rows={3}
                  value={pDescription}
                  onChange={(e) => setPDescription(e.target.value)}
                  placeholder="Contoh: Kopi susu lembut dengan gula aren asli."
                  className="admin-input resize-none"
                />
              </div>

              <div className="flex items-center gap-2 pt-1 sm:col-span-2">
                <input
                  id="product-available"
                  type="checkbox"
                  checked={pAvailable}
                  onChange={(e) => setPAvailable(e.target.checked)}
                  className="h-4 w-4 accent-white"
                />
                <label
                  htmlFor="product-available"
                  className="text-xs text-fg-secondary"
                >
                  Menu ini tersedia dan bisa langsung dipesan
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-line pt-4">
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="admin-btn-secondary"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={pSubmitting}
                className="admin-btn-primary"
              >
                {pSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{editingProduct ? "Simpan Perubahan" : "Tambah Menu"}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Category Modal */}
      {catModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={handleSaveCategory}
            className="w-full max-w-md space-y-4 rounded-lg border border-line-strong bg-surface p-5"
          >
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="text-base font-semibold text-fg">
                {editingCat ? "Ubah Kategori" : "Kategori Baru"}
              </h2>
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="rounded-md p-1 text-fg-muted hover:text-fg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs text-fg-secondary">
                  Nama Kategori *
                </label>
                <input
                  type="text"
                  required
                  value={cName}
                  onChange={(e) => setCName(e.target.value)}
                  placeholder="Contoh: Kopi Susu, Non-Kopi, Camilan"
                  className="admin-input"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-fg-secondary">
                  Urutan Tampil
                </label>
                <input
                  type="number"
                  min={0}
                  value={cSortOrder}
                  onChange={(e) => setCSortOrder(e.target.value)}
                  className="admin-input font-mono"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-fg-secondary">
                  Keterangan (opsional)
                </label>
                <textarea
                  rows={3}
                  value={cDescription}
                  onChange={(e) => setCDescription(e.target.value)}
                  className="admin-input resize-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-line pt-4">
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="admin-btn-secondary"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={cSubmitting}
                className="admin-btn-primary"
              >
                {cSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Simpan</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
