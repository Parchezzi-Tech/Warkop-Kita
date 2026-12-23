"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Edit3, Loader2, Plus, Trash2, X } from "lucide-react";
import { formatDateTime } from "@/lib/format";
import DarkSelect from "@/components/ui/DarkSelect";

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "OWNER" | "CASHIER" | "BARISTA";
  isActive: boolean;
  createdAt: string;
}

const ROLE_LABELS: Record<string, string> = {
  ADMIN: "Admin Sistem & CMS",
  OWNER: "Pemilik Warkop",
  CASHIER: "Kasir",
  BARISTA: "Barista",
};

export default function AdminUsersPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<UserRow | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"ADMIN" | "OWNER" | "CASHIER" | "BARISTA">(
    "CASHIER"
  );
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadUsers = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/users", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memuat akun.");
      setUsers(data.users || []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat akun.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  function openCreate() {
    setEditing(null);
    setName("");
    setEmail("");
    setPassword("");
    setRole("CASHIER");
    setIsActive(true);
    setModalOpen(true);
  }

  function openEdit(u: UserRow) {
    setEditing(u);
    setName(u.name);
    setEmail(u.email);
    setPassword("");
    setRole(u.role);
    setIsActive(u.isActive);
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const url = editing ? `/api/admin/users/${editing.id}` : "/api/admin/users";
      const method = editing ? "PATCH" : "POST";
      const payload = editing
        ? { name: name.trim(), role, isActive, password: password || "" }
        : { name: name.trim(), email: email.trim(), password, role, isActive };

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan akun.");
      setModalOpen(false);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan akun.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(u: UserRow) {
    if (!window.confirm(`Hapus akun "${u.name}" (${u.email})?`)) return;
    setError(null);
    const res = await fetch(`/api/admin/users/${u.id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Gagal menghapus akun.");
      return;
    }
    await loadUsers();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-fg">
            Akun &amp; Hak Akses
          </h1>
          <p className="mt-0.5 text-sm text-fg-secondary">
            Pisahkan akses secara jelas antara Admin Sistem (CMS &amp;
            pengaturan), Pemilik (operasional &amp; laporan), dan Kasir.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="admin-btn-primary self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>Tambah Akun</span>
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
      ) : (
        <div className="admin-panel overflow-hidden">
          {/* Mobile Account Cards */}
          <div className="divide-y divide-line md:hidden">
            {users.map((u) => (
              <div key={u.id} className="space-y-2.5 p-4 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-fg">
                      {u.name}
                    </p>
                    <p className="truncate font-mono text-fg-secondary">
                      {u.email}
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-fg-secondary">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        u.isActive ? "bg-emerald-400" : "bg-rose-400"
                      }`}
                    />
                    {u.isActive ? "Aktif" : "Nonaktif"}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-line/60 pt-2">
                  <span className="rounded border border-line bg-canvas px-2 py-0.5 text-fg">
                    {ROLE_LABELS[u.role] || u.role}
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(u)}
                      className="rounded-md border border-line bg-canvas p-1.5 text-fg-secondary"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(u)}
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
                  <th className="px-5 py-3">Nama</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Peran</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Dibuat</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-surface-elevated/40">
                    <td className="px-5 py-3.5 font-medium text-fg">
                      {u.name}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-fg-secondary">
                      {u.email}
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <span className="rounded border border-line bg-canvas px-2 py-0.5 text-fg">
                        {ROLE_LABELS[u.role] || u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <span className="inline-flex items-center gap-1.5 text-fg-secondary">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            u.isActive ? "bg-emerald-400" : "bg-rose-400"
                          }`}
                        />
                        {u.isActive ? "Aktif" : "Nonaktif"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-fg-muted">
                      {formatDateTime(u.createdAt)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          className="rounded-md border border-line bg-canvas p-1.5 text-fg-secondary hover:text-fg"
                          title="Ubah akun"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(u)}
                          className="rounded-md border border-line bg-canvas p-1.5 text-fg-muted hover:text-rose-400"
                          title="Hapus akun"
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
                {editing ? "Ubah Akun" : "Tambah Akun Karyawan"}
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
                  Nama Lengkap *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Budi (Kasir Shift Pagi)"
                  className="admin-input"
                />
              </div>

              {!editing && (
                <div>
                  <label className="mb-1 block text-xs text-fg-secondary">
                    Email Login *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="budi@warkopkita.com"
                    className="admin-input"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs text-fg-secondary">
                  {editing ? "Kata Sandi Baru (kosongkan jika tetap)" : "Kata Sandi *"}
                </label>
                <input
                  type="password"
                  required={!editing}
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="admin-input"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-fg-secondary">
                  Hak Akses *
                </label>
                <DarkSelect
                  value={role}
                  onChange={(val) =>
                    setRole(val as "ADMIN" | "OWNER" | "CASHIER" | "BARISTA")
                  }
                  options={[
                    {
                      value: "CASHIER",
                      label: "Kasir",
                      description:
                        "Khusus halaman Kasir, pesanan aktif & tutup shift",
                    },
                    {
                      value: "BARISTA",
                      label: "Barista / Dapur",
                      description:
                        "Khusus Layar Dapur (/dapur) tanpa akses omzet & keuangan",
                    },
                    {
                      value: "OWNER",
                      label: "Pemilik Warkop",
                      description:
                        "Operasional, menu/stok, pengeluaran, & laporan Excel",
                    },
                    {
                      value: "ADMIN",
                      label: "Admin Sistem & CMS",
                      description:
                        "Akses penuh termasuk CMS website, lokasi Maps & kelola akun",
                    },
                  ]}
                />
              </div>

              <label className="flex items-center gap-2 pt-1 text-xs text-fg-secondary">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 accent-white"
                />
                <span>Akun aktif (dapat digunakan untuk masuk)</span>
              </label>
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
