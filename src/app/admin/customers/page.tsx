"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Award,
  Edit3,
  Loader2,
  MessageCircle,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { formatIDR } from "@/lib/format";

interface CustomerRow {
  id: string;
  phone: string;
  name: string;
  stamps: number;
  totalVisits: number;
  totalSpent: number;
  freeRedeems: number;
  notes: string | null;
  createdAt: string;
}

function buildWaLink(phone: string, name: string): string {
  const clean = phone.replace(/[^0-9]/g, "");
  const normalized = clean.startsWith("0") ? `62${clean.slice(1)}` : clean;
  const text = encodeURIComponent(
    `Halo Kak ${name}, terima kasih sudah menjadi pelanggan setia Warkop Kita! `
  );
  return `https://wa.me/${normalized}?text=${text}`;
}

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CustomerRow | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [stamps, setStamps] = useState("0");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const loadCustomers = useCallback(async () => {
    try {
      const q = search.trim()
        ? `?search=${encodeURIComponent(search.trim())}`
        : "";
      const res = await fetch(`/api/admin/customers${q}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memuat data pelanggan.");
      setCustomers(data.customers || []);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat data pelanggan."
      );
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  function openCreate() {
    setEditing(null);
    setName("");
    setPhone("");
    setStamps("0");
    setNotes("");
    setModalOpen(true);
  }

  function openEdit(c: CustomerRow) {
    setEditing(c);
    setName(c.name);
    setPhone(c.phone);
    setStamps(String(c.stamps));
    setNotes(c.notes || "");
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const url = editing
        ? `/api/admin/customers/${editing.id}`
        : "/api/admin/customers";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          stamps: Math.max(0, Number(stamps) || 0),
          notes: notes.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan pelanggan.");
      setModalOpen(false);
      await loadCustomers();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menyimpan pelanggan."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(c: CustomerRow) {
    if (!window.confirm(`Hapus pelanggan "${c.name}" (${c.phone})?`)) return;
    const res = await fetch(`/api/admin/customers/${c.id}`, {
      method: "DELETE",
    });
    if (res.ok) await loadCustomers();
  }

  const readyToRedeemCount = customers.filter((c) => c.stamps >= 10).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-fg">
            Pelanggan Tetap &amp; Kartu Stamp
          </h1>
          <p className="mt-0.5 text-sm text-fg-secondary">
            Setiap transaksi lunas menggunakan nomor HP otomatis menambah +1
            stamp. Kumpulkan 10 stamp untuk gratis 1 menu di kasir.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="admin-btn-primary self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>Tambah Pelanggan</span>
        </button>
      </div>

      {/* Quick Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="admin-panel p-4">
          <p className="text-xs text-fg-muted">Total Pelanggan Terdaftar</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-fg">
            {customers.length}
          </p>
        </div>
        <div className="admin-panel p-4">
          <p className="text-xs text-fg-muted">Siap Tukar Gratis (≥10 Stamp)</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-emerald-400">
            {readyToRedeemCount}
          </p>
        </div>
        <div className="admin-panel p-4">
          <p className="text-xs text-fg-muted">Total Belanja Member</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-fg">
            {formatIDR(customers.reduce((s, c) => s + c.totalSpent, 0))}
          </p>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama atau nomor HP..."
          className="admin-input pl-9"
        />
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
      ) : customers.length === 0 ? (
        <div className="admin-panel flex min-h-[220px] flex-col items-center justify-center p-8 text-center">
          <Award className="h-7 w-7 text-fg-muted" />
          <p className="mt-2.5 text-sm font-medium text-fg">
            Belum ada pelanggan tetap
          </p>
          <p className="mt-1 text-xs text-fg-muted">
            Kasir cukup masukkan nomor HP pembeli saat mencatat pesanan agar
            otomatis terdaftar.
          </p>
        </div>
      ) : (
        <div className="admin-panel overflow-hidden">
          {/* Mobile Customer Cards */}
          <div className="divide-y divide-line md:hidden">
            {customers.map((c) => (
              <div key={c.id} className="space-y-2.5 p-4 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-fg">
                      {c.name}
                    </p>
                    <p className="font-mono text-fg-secondary">{c.phone}</p>
                    {c.notes && (
                      <p className="mt-0.5 text-fg-muted">{c.notes}</p>
                    )}
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded px-2 py-0.5 font-mono text-xs font-semibold ${
                      c.stamps >= 10
                        ? "bg-emerald-500/15 text-emerald-300"
                        : "bg-canvas text-fg"
                    }`}
                  >
                    <Award className="h-3.5 w-3.5" />
                    {c.stamps}/10
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-line/60 pt-2">
                  <div className="text-fg-secondary">
                    {c.totalVisits}× kunjung ·{" "}
                    <span className="font-mono font-semibold text-fg">
                      {formatIDR(c.totalSpent)}
                    </span>
                  </div>
                  <div className="flex gap-1.5">
                    <a
                      href={buildWaLink(c.phone, c.name)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-md border border-line bg-canvas p-1.5 text-emerald-400"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => openEdit(c)}
                      className="rounded-md border border-line bg-canvas p-1.5 text-fg-secondary"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(c)}
                      className="rounded-md border border-line bg-canvas p-1.5 text-fg-muted hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-canvas/50 text-xs font-medium text-fg-muted">
                  <th className="px-5 py-3">Pelanggan</th>
                  <th className="px-4 py-3">No. HP</th>
                  <th className="px-4 py-3">Kartu Stamp</th>
                  <th className="px-4 py-3 text-right">Kunjungan</th>
                  <th className="px-4 py-3 text-right">Total Belanja</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {customers.map((c) => (
                  <tr key={c.id} className="hover:bg-surface-elevated/40">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-fg">{c.name}</p>
                      {c.notes && (
                        <p className="text-xs text-fg-muted">{c.notes}</p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-fg-secondary">
                      {c.phone}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded px-2 py-0.5 font-mono text-xs font-semibold ${
                          c.stamps >= 10
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-canvas text-fg"
                        }`}
                      >
                        <Award className="h-3.5 w-3.5" />
                        {c.stamps} / 10
                      </span>
                      {c.freeRedeems > 0 && (
                        <span className="ml-2 text-[11px] text-fg-muted">
                          ({c.freeRedeems}× tukar)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs text-fg-secondary">
                      {c.totalVisits}×
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono text-xs font-semibold text-fg">
                      {formatIDR(c.totalSpent)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex gap-1.5">
                        <a
                          href={buildWaLink(c.phone, c.name)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-md border border-line bg-canvas p-1.5 text-emerald-400 hover:border-emerald-500/40"
                          title="Sapa via WhatsApp"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          className="rounded-md border border-line bg-canvas p-1.5 text-fg-secondary hover:text-fg"
                          title="Ubah pelanggan"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(c)}
                          className="rounded-md border border-line bg-canvas p-1.5 text-fg-muted hover:text-rose-400"
                          title="Hapus"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md space-y-4 rounded-lg border border-line-strong bg-surface p-5"
          >
            <div className="flex items-center justify-between border-b border-line pb-3">
              <h2 className="text-base font-semibold text-fg">
                {editing ? "Ubah Pelanggan" : "Tambah Pelanggan Tetap"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-md p-1 text-fg-muted hover:text-fg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs text-fg-secondary">
                  Nama Pelanggan *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="admin-input"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-fg-secondary">
                  Nomor HP / WhatsApp *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="081234567890"
                  className="admin-input font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-fg-secondary">
                  Jumlah Stamp Saat Ini
                </label>
                <input
                  type="number"
                  min={0}
                  value={stamps}
                  onChange={(e) => setStamps(e.target.value)}
                  className="admin-input font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-fg-secondary">
                  Catatan Kebiasaan (opsional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Misal: Suka less sugar, es sedikit"
                  className="admin-input"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-line pt-4">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="admin-btn-secondary"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="admin-btn-primary"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Simpan</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
