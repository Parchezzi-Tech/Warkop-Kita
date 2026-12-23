"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Clock,
  Edit3,
  Loader2,
  Package,
  Plus,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { formatIDR } from "@/lib/format";
import DarkSelect from "@/components/ui/DarkSelect";

interface ProductOption {
  id: string;
  name: string;
  price: number;
  stock: number;
}

interface BundleRow {
  id: string;
  name: string;
  description: string | null;
  price: number;
  isActive: boolean;
  items: Array<{
    productId: string;
    quantity: number;
    product: { id: string; name: string; price: number; stock: number };
  }>;
}

interface PromoRow {
  id: string;
  name: string;
  description: string | null;
  discountType: "FIXED" | "PERCENT";
  discountValue: number;
  startTime: string;
  endTime: string;
  daysOfWeek: string;
  minOrder: number;
  isActive: boolean;
  isRunningNow: boolean;
}

const DAY_CHIPS = [
  { key: "1", label: "Sen" },
  { key: "2", label: "Sel" },
  { key: "3", label: "Rab" },
  { key: "4", label: "Kam" },
  { key: "5", label: "Jum" },
  { key: "6", label: "Sab" },
  { key: "0", label: "Min" },
];

export default function AdminPromosPage() {
  const [tab, setTab] = useState<"BUNDLES" | "PROMOS">("BUNDLES");
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [bundles, setBundles] = useState<BundleRow[]>([]);
  const [promos, setPromos] = useState<PromoRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Bundle modal
  const [bundleModal, setBundleModal] = useState(false);
  const [editingBundle, setEditingBundle] = useState<BundleRow | null>(null);
  const [bName, setBName] = useState("");
  const [bDesc, setBDesc] = useState("");
  const [bPrice, setBPrice] = useState("50000");
  const [bActive, setBActive] = useState(true);
  const [bItems, setBItems] = useState<
    Array<{ productId: string; quantity: string }>
  >([]);
  const [bSaving, setBSaving] = useState(false);

  // Promo modal
  const [promoModal, setPromoModal] = useState(false);
  const [editingPromo, setEditingPromo] = useState<PromoRow | null>(null);
  const [prName, setPrName] = useState("");
  const [prDesc, setPrDesc] = useState("");
  const [prType, setPrType] = useState<"PERCENT" | "FIXED">("PERCENT");
  const [prValue, setPrValue] = useState("15");
  const [prStart, setPrStart] = useState("07:00");
  const [prEnd, setPrEnd] = useState("10:30");
  const [prDays, setPrDays] = useState<string[]>([
    "0",
    "1",
    "2",
    "3",
    "4",
    "5",
    "6",
  ]);
  const [prMinOrder, setPrMinOrder] = useState("0");
  const [prActive, setPrActive] = useState(true);
  const [prSaving, setPrSaving] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [prodRes, bundleRes, promoRes] = await Promise.all([
        fetch("/api/admin/products", { cache: "no-store" }),
        fetch("/api/admin/bundles", { cache: "no-store" }),
        fetch("/api/admin/promos", { cache: "no-store" }),
      ]);
      const [pJson, bJson, prJson] = await Promise.all([
        prodRes.json(),
        bundleRes.json(),
        promoRes.json(),
      ]);
      if (prodRes.ok) setProducts(pJson.products || []);
      if (bundleRes.ok) setBundles(bJson.bundles || []);
      if (promoRes.ok) setPromos(prJson.promos || []);
      setError(null);
    } catch {
      setError("Gagal memuat data paket & promo.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  function openCreateBundle() {
    setEditingBundle(null);
    setBName("");
    setBDesc("");
    setBPrice("85000");
    setBActive(true);
    setBItems(
      products[0] ? [{ productId: products[0].id, quantity: "1" }] : []
    );
    setBundleModal(true);
  }

  function openEditBundle(b: BundleRow) {
    setEditingBundle(b);
    setBName(b.name);
    setBDesc(b.description || "");
    setBPrice(String(b.price));
    setBActive(b.isActive);
    setBItems(
      b.items.map((i) => ({
        productId: i.productId,
        quantity: String(i.quantity),
      }))
    );
    setBundleModal(true);
  }

  async function saveBundle(e: React.FormEvent) {
    e.preventDefault();
    const validItems = bItems
      .filter((i) => i.productId)
      .map((i) => ({
        productId: i.productId,
        quantity: Math.max(1, Number(i.quantity) || 1),
      }));
    if (validItems.length === 0) {
      setError("Pilih minimal 1 menu di dalam paket.");
      return;
    }

    setBSaving(true);
    setError(null);
    try {
      const url = editingBundle
        ? `/api/admin/bundles/${editingBundle.id}`
        : "/api/admin/bundles";
      const res = await fetch(url, {
        method: editingBundle ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: bName.trim(),
          description: bDesc.trim() || null,
          price: Number(bPrice),
          isActive: bActive,
          items: validItems,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan paket.");
      setBundleModal(false);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan paket.");
    } finally {
      setBSaving(false);
    }
  }

  async function deleteBundle(b: BundleRow) {
    if (!window.confirm(`Hapus paket "${b.name}"?`)) return;
    const res = await fetch(`/api/admin/bundles/${b.id}`, { method: "DELETE" });
    if (res.ok) await loadAll();
  }

  function openCreatePromo() {
    setEditingPromo(null);
    setPrName("");
    setPrDesc("");
    setPrType("PERCENT");
    setPrValue("15");
    setPrStart("07:00");
    setPrEnd("10:30");
    setPrDays(["0", "1", "2", "3", "4", "5", "6"]);
    setPrMinOrder("0");
    setPrActive(true);
    setPromoModal(true);
  }

  function openEditPromo(p: PromoRow) {
    setEditingPromo(p);
    setPrName(p.name);
    setPrDesc(p.description || "");
    setPrType(p.discountType);
    setPrValue(String(p.discountValue));
    setPrStart(p.startTime);
    setPrEnd(p.endTime);
    setPrDays(p.daysOfWeek.split(",").filter(Boolean));
    setPrMinOrder(String(p.minOrder || 0));
    setPrActive(p.isActive);
    setPromoModal(true);
  }

  async function savePromo(e: React.FormEvent) {
    e.preventDefault();
    setPrSaving(true);
    setError(null);
    try {
      const url = editingPromo
        ? `/api/admin/promos/${editingPromo.id}`
        : "/api/admin/promos";
      const res = await fetch(url, {
        method: editingPromo ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: prName.trim(),
          description: prDesc.trim() || null,
          discountType: prType,
          discountValue: Number(prValue),
          startTime: prStart,
          endTime: prEnd,
          daysOfWeek: prDays.length > 0 ? prDays.join(",") : "0,1,2,3,4,5,6",
          minOrder: Math.max(0, Number(prMinOrder) || 0),
          isActive: prActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan promo.");
      setPromoModal(false);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan promo.");
    } finally {
      setPrSaving(false);
    }
  }

  async function deletePromo(p: PromoRow) {
    if (!window.confirm(`Hapus promo "${p.name}"?`)) return;
    const res = await fetch(`/api/admin/promos/${p.id}`, { method: "DELETE" });
    if (res.ok) await loadAll();
  }

  function toggleDay(dayKey: string) {
    setPrDays((prev) =>
      prev.includes(dayKey)
        ? prev.filter((d) => d !== dayKey)
        : [...prev, dayKey]
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-fg">
            Menu Paket &amp; Promo Jam Tertentu
          </h1>
          <p className="mt-0.5 text-sm text-fg-secondary">
            Buat paket hemat (bundling) dan promo jam sepi yang otomatis muncul
            di layar kasir.
          </p>
        </div>
        <button
          type="button"
          onClick={tab === "BUNDLES" ? openCreateBundle : openCreatePromo}
          className="admin-btn-primary self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>
            {tab === "BUNDLES" ? "Buat Paket Hemat" : "Buat Promo Jam"}
          </span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-line pb-2.5">
        <button
          type="button"
          onClick={() => setTab("BUNDLES")}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
            tab === "BUNDLES"
              ? "bg-fg text-canvas"
              : "text-fg-secondary hover:bg-surface-elevated"
          }`}
        >
          <Package className="h-3.5 w-3.5" />
          <span>Menu Paket Hemat ({bundles.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("PROMOS")}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${
            tab === "PROMOS"
              ? "bg-fg text-canvas"
              : "text-fg-secondary hover:bg-surface-elevated"
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          <span>Promo Jam Tertentu ({promos.length})</span>
        </button>
      </div>

      {error && (
        <div className="rounded-md border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="admin-panel flex min-h-[260px] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-fg-secondary" />
        </div>
      ) : tab === "BUNDLES" ? (
        bundles.length === 0 ? (
          <div className="admin-panel flex min-h-[220px] flex-col items-center justify-center p-8 text-center">
            <Package className="h-7 w-7 text-fg-muted" />
            <p className="mt-2.5 text-sm font-medium text-fg">
              Belum ada menu paket hemat
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {bundles.map((b) => {
              const normal = b.items.reduce(
                (s, i) => s + i.product.price * i.quantity,
                0
              );
              const save = Math.max(0, normal - b.price);
              return (
                <div
                  key={b.id}
                  className="admin-panel flex flex-col justify-between p-4 space-y-3"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span
                          className={`inline-block rounded px-2 py-0.5 text-[10px] font-semibold ${
                            b.isActive
                              ? "bg-emerald-500/15 text-emerald-300"
                              : "bg-canvas text-fg-muted"
                          }`}
                        >
                          {b.isActive ? "Aktif di Kasir" : "Nonaktif"}
                        </span>
                        <h3 className="mt-1.5 text-base font-semibold text-fg">
                          {b.name}
                        </h3>
                      </div>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => openEditBundle(b)}
                          className="rounded border border-line bg-canvas p-1.5 text-fg-secondary hover:text-fg"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteBundle(b)}
                          className="rounded border border-line bg-canvas p-1.5 text-fg-muted hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    {b.description && (
                      <p className="mt-1 text-xs text-fg-muted">
                        {b.description}
                      </p>
                    )}
                    <ul className="mt-3 space-y-1 rounded-md border border-line bg-canvas p-3 text-xs text-fg-secondary">
                      {b.items.map((item) => (
                        <li
                          key={item.productId}
                          className="flex justify-between"
                        >
                          <span>
                            {item.quantity}× {item.product.name}
                          </span>
                          <span className="font-mono text-fg-muted">
                            {formatIDR(item.product.price * item.quantity)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="flex items-baseline justify-between border-t border-line pt-3">
                    <div>
                      <span className="font-mono text-lg font-semibold text-fg">
                        {formatIDR(b.price)}
                      </span>
                      {save > 0 && (
                        <span className="ml-2 font-mono text-xs text-fg-muted line-through">
                          {formatIDR(normal)}
                        </span>
                      )}
                    </div>
                    {save > 0 && (
                      <span className="text-xs font-medium text-emerald-400">
                        Hemat {formatIDR(save)}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : promos.length === 0 ? (
        <div className="admin-panel flex min-h-[220px] flex-col items-center justify-center p-8 text-center">
          <Tag className="h-7 w-7 text-fg-muted" />
          <p className="mt-2.5 text-sm font-medium text-fg">
            Belum ada promo jam tertentu
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {promos.map((p) => (
            <div
              key={p.id}
              className="admin-panel flex flex-col justify-between p-4 space-y-3"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                        p.isRunningNow
                          ? "bg-emerald-500/20 text-emerald-300"
                          : p.isActive
                            ? "bg-amber-500/15 text-amber-300"
                            : "bg-canvas text-fg-muted"
                      }`}
                    >
                      {p.isRunningNow
                        ? "Sedang Berjalan Sekarang"
                        : p.isActive
                          ? "Terjadwal"
                          : "Nonaktif"}
                    </span>
                  </div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => openEditPromo(p)}
                      className="rounded border border-line bg-canvas p-1.5 text-fg-secondary hover:text-fg"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deletePromo(p)}
                      className="rounded border border-line bg-canvas p-1.5 text-fg-muted hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <h3 className="mt-2 text-base font-semibold text-fg">
                  {p.name}
                </h3>
                {p.description && (
                  <p className="mt-1 text-xs text-fg-muted">{p.description}</p>
                )}
              </div>

              <div className="space-y-1.5 rounded-md border border-line bg-canvas p-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-fg-muted">Potongan</span>
                  <span className="font-mono font-semibold text-emerald-400">
                    {p.discountType === "PERCENT"
                      ? `${p.discountValue}%`
                      : formatIDR(p.discountValue)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-fg-muted">Jam Berlaku</span>
                  <span className="font-mono text-fg">
                    {p.startTime} – {p.endTime} WIB
                  </span>
                </div>
                {p.minOrder > 0 && (
                  <div className="flex justify-between">
                    <span className="text-fg-muted">Minimal Belanja</span>
                    <span className="font-mono text-fg">
                      {formatIDR(p.minOrder)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Bundle Modal */}
      {bundleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={saveBundle}
            className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-lg border border-line-strong bg-surface p-5"
          >
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="text-base font-semibold text-fg">
                {editingBundle ? "Ubah Menu Paket" : "Buat Menu Paket Hemat"}
              </h2>
              <button
                type="button"
                onClick={() => setBundleModal(false)}
                className="rounded p-1 text-fg-muted hover:text-fg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs text-fg-secondary">
                  Nama Paket *
                </label>
                <input
                  type="text"
                  required
                  value={bName}
                  onChange={(e) => setBName(e.target.value)}
                  placeholder="Contoh: Paket Kopi Pagi + Croissant"
                  className="admin-input"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-fg-secondary">
                  Harga Paket (Rp) *
                </label>
                <input
                  type="number"
                  required
                  min={1000}
                  step={500}
                  value={bPrice}
                  onChange={(e) => setBPrice(e.target.value)}
                  className="admin-input font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-fg-secondary">
                  Keterangan Singkat
                </label>
                <input
                  type="text"
                  value={bDesc}
                  onChange={(e) => setBDesc(e.target.value)}
                  className="admin-input"
                />
              </div>

              <div className="space-y-2 rounded-md border border-line bg-canvas p-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-fg">
                    Isi Menu Paket (stok otomatis terpotong)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setBItems((prev) => [
                        ...prev,
                        { productId: products[0]?.id || "", quantity: "1" },
                      ])
                    }
                    className="admin-btn-secondary px-2 py-1 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Tambah Menu</span>
                  </button>
                </div>

                {bItems.map((row, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <div className="flex-1">
                      <DarkSelect
                        size="sm"
                        value={row.productId}
                        onChange={(val) =>
                          setBItems((prev) =>
                            prev.map((r, i) =>
                              i === idx ? { ...r, productId: val } : r
                            )
                          )
                        }
                        options={products.map((p) => ({
                          value: p.id,
                          label: `${p.name} (${formatIDR(p.price)})`,
                        }))}
                      />
                    </div>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={row.quantity}
                      onChange={(e) =>
                        setBItems((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, quantity: e.target.value } : r
                          )
                        )
                      }
                      className="admin-input w-16 py-1.5 text-center font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setBItems((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="rounded p-1.5 text-fg-muted hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <label className="flex items-center gap-2 text-xs text-fg-secondary">
                <input
                  type="checkbox"
                  checked={bActive}
                  onChange={(e) => setBActive(e.target.checked)}
                  className="h-4 w-4 accent-white"
                />
                <span>Tampilkan paket ini di halaman Kasir</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 border-t border-line pt-4">
              <button
                type="button"
                onClick={() => setBundleModal(false)}
                className="admin-btn-secondary"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={bSaving}
                className="admin-btn-primary"
              >
                {bSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Simpan Paket</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Promo Modal */}
      {promoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={savePromo}
            className="w-full max-w-md space-y-4 rounded-lg border border-line-strong bg-surface p-5"
          >
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="text-base font-semibold text-fg">
                {editingPromo ? "Ubah Promo Jam" : "Buat Promo Jam Tertentu"}
              </h2>
              <button
                type="button"
                onClick={() => setPromoModal(false)}
                className="rounded p-1 text-fg-muted hover:text-fg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs text-fg-secondary">
                  Nama Promo *
                </label>
                <input
                  type="text"
                  required
                  value={prName}
                  onChange={(e) => setPrName(e.target.value)}
                  placeholder="Contoh: Promo Kopi Pagi 15%"
                  className="admin-input"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs text-fg-secondary">
                    Jenis Potongan
                  </label>
                  <DarkSelect
                    value={prType}
                    onChange={(v) => setPrType(v as "PERCENT" | "FIXED")}
                    options={[
                      { value: "PERCENT", label: "Persen (%)" },
                      { value: "FIXED", label: "Potongan Rupiah (Rp)" },
                    ]}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-fg-secondary">
                    Nilai Potongan *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={prType === "PERCENT" ? 100 : undefined}
                    value={prValue}
                    onChange={(e) => setPrValue(e.target.value)}
                    className="admin-input font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs text-fg-secondary">
                    Jam Mulai *
                  </label>
                  <input
                    type="time"
                    required
                    value={prStart}
                    onChange={(e) => setPrStart(e.target.value)}
                    className="admin-input font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-fg-secondary">
                    Jam Selesai *
                  </label>
                  <input
                    type="time"
                    required
                    value={prEnd}
                    onChange={(e) => setPrEnd(e.target.value)}
                    className="admin-input font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs text-fg-secondary">
                  Berlaku di Hari
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {DAY_CHIPS.map((d) => {
                    const active = prDays.includes(d.key);
                    return (
                      <button
                        key={d.key}
                        type="button"
                        onClick={() => toggleDay(d.key)}
                        className={`rounded border px-2.5 py-1 text-xs font-medium ${
                          active
                            ? "border-fg bg-fg text-canvas"
                            : "border-line bg-canvas text-fg-muted"
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs text-fg-secondary">
                  Minimal Belanja (Rp, 0 = tanpa minimal)
                </label>
                <input
                  type="number"
                  min={0}
                  step={5000}
                  value={prMinOrder}
                  onChange={(e) => setPrMinOrder(e.target.value)}
                  className="admin-input font-mono"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-fg-secondary">
                  Keterangan (opsional)
                </label>
                <input
                  type="text"
                  value={prDesc}
                  onChange={(e) => setPrDesc(e.target.value)}
                  className="admin-input"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-fg-secondary">
                <input
                  type="checkbox"
                  checked={prActive}
                  onChange={(e) => setPrActive(e.target.checked)}
                  className="h-4 w-4 accent-white"
                />
                <span>Promo aktif</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 border-t border-line pt-4">
              <button
                type="button"
                onClick={() => setPromoModal(false)}
                className="admin-btn-secondary"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={prSaving}
                className="admin-btn-primary"
              >
                {prSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Simpan Promo</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
