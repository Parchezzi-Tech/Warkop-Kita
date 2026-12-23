"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Loader2, MessageCircle, Plus, Printer, Trash2 } from "lucide-react";
import DarkSelect from "@/components/ui/DarkSelect";
import { formatDateTime, formatIDR } from "@/lib/format";
import {
  buildShiftClosingWhatsAppUrl,
  getSavedPaperSize,
  PrintableClosing,
  printShiftClosingReport,
} from "@/lib/print";

interface ExpenseRow {
  id: string;
  title: string;
  amount: number;
  source: "CASH_DRAWER" | "TRANSFER";
  notes: string | null;
  createdAt: string;
  recordedBy?: { name: string } | null;
}

interface ClosingCurrent {
  periodStart: string;
  ordersCount: number;
  unpaidOrdersCount: number;
  cashSales: number;
  qrisSales: number;
  transferSales: number;
  totalSales: number;
  totalDiscount: number;
  cashExpenses: number;
  otherExpenses: number;
}

export default function AdminFinancePage() {
  const [expenses, setExpenses] = useState<ExpenseRow[]>([]);
  const [expSummary, setExpSummary] = useState({
    todayTotal: 0,
    todayCashDrawer: 0,
    todayTransfer: 0,
  });
  const [currentShift, setCurrentShift] = useState<ClosingCurrent | null>(null);
  const [closingHistory, setClosingHistory] = useState<PrintableClosing[]>([]);
  const [ownerWhatsApp, setOwnerWhatsApp] = useState("");
  const [storeName, setStoreName] = useState("Warkop Kita");
  const [latestSavedClosing, setLatestSavedClosing] =
    useState<PrintableClosing | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Form Pengeluaran
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [source, setSource] = useState<"CASH_DRAWER" | "TRANSFER">(
    "CASH_DRAWER"
  );
  const [notes, setNotes] = useState("");
  const [savingExp, setSavingExp] = useState(false);

  // Form Tutup Kasir
  const [openingCash, setOpeningCash] = useState("0");
  const [actualCash, setActualCash] = useState("");
  const [closingNotes, setClosingNotes] = useState("");
  const [savingClose, setSavingClose] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [expRes, closeRes] = await Promise.all([
        fetch("/api/admin/expenses?range=30d", { cache: "no-store" }),
        fetch("/api/admin/closing", { cache: "no-store" }),
      ]);
      const expJson = await expRes.json();
      const closeJson = await closeRes.json();
      if (expRes.ok) {
        setExpenses(expJson.expenses || []);
        setExpSummary(
          expJson.summary || {
            todayTotal: 0,
            todayCashDrawer: 0,
            todayTransfer: 0,
          }
        );
      }
      if (closeRes.ok) {
        setCurrentShift(closeJson.current || null);
        setClosingHistory(closeJson.history || []);
        setOwnerWhatsApp(closeJson.ownerWhatsApp || "");
        setStoreName(closeJson.storeName || "Warkop Kita");
      }
      setError(null);
    } catch {
      setError("Gagal memuat data keuangan.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    setSavingExp(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          amount: Number(amount),
          source,
          notes: notes.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan pengeluaran.");
      setTitle("");
      setAmount("");
      setNotes("");
      await loadAll();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menyimpan pengeluaran."
      );
    } finally {
      setSavingExp(false);
    }
  }

  async function handleDeleteExpense(id: string) {
    if (!window.confirm("Hapus catatan pengeluaran ini?")) return;
    const res = await fetch(`/api/admin/expenses/${id}`, { method: "DELETE" });
    if (res.ok) await loadAll();
  }

  const parsedOpening = Math.max(0, Number(openingCash) || 0);
  const parsedActual = Math.max(0, Number(actualCash) || 0);
  const expectedCash = currentShift
    ? parsedOpening + currentShift.cashSales - currentShift.cashExpenses
    : 0;
  const diffCash = actualCash !== "" ? parsedActual - expectedCash : null;

  async function handleCloseShift(e: React.FormEvent) {
    e.preventDefault();
    if (actualCash === "") return;
    setSavingClose(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/closing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          openingCash: parsedOpening,
          actualCash: parsedActual,
          notes: closingNotes.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal tutup kasir.");
      setActualCash("");
      setClosingNotes("");
      setLatestSavedClosing(data.closing);
      printShiftClosingReport(data.closing, getSavedPaperSize());
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal tutup kasir.");
    } finally {
      setSavingClose(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-fg">
          Pengeluaran &amp; Tutup Kasir
        </h1>
        <p className="mt-0.5 text-sm text-fg-secondary">
          Catat uang belanja harian dan cocokkan isi laci kasir di akhir shift.
        </p>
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
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            {/* LEFT: Tutup Kasir / Rekap Shift */}
            <form
              onSubmit={handleCloseShift}
              className="admin-panel space-y-4 p-5 xl:col-span-6"
            >
              <div>
                <h2 className="text-base font-semibold text-fg">
                  Tutup Kasir / Rekap Shift Saat Ini
                </h2>
                {currentShift && (
                  <p className="mt-0.5 text-xs text-fg-muted">
                    Periode sejak {formatDateTime(currentShift.periodStart)} (
                    {currentShift.ordersCount} transaksi lunas)
                  </p>
                )}
              </div>

              {currentShift && (
                <div className="space-y-2 rounded-md border border-line bg-canvas p-4 text-xs">
                  <div className="flex justify-between">
                    <span className="text-fg-secondary">Penjualan Tunai</span>
                    <span className="font-mono text-fg">
                      {formatIDR(currentShift.cashSales)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-fg-secondary">Penjualan QRIS</span>
                    <span className="font-mono text-fg">
                      {formatIDR(currentShift.qrisSales)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-fg-secondary">
                      Penjualan Transfer
                    </span>
                    <span className="font-mono text-fg">
                      {formatIDR(currentShift.transferSales)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-fg-secondary">Total Diskon</span>
                    <span className="font-mono text-fg-muted">
                      -{formatIDR(currentShift.totalDiscount)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-line pt-2 font-semibold">
                    <span className="text-fg">Total Omzet Shift</span>
                    <span className="font-mono text-fg">
                      {formatIDR(currentShift.totalSales)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1">
                    <span className="text-fg-secondary">
                      Pengeluaran dari Laci Tunai
                    </span>
                    <span className="font-mono text-rose-400">
                      -{formatIDR(currentShift.cashExpenses)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-fg-secondary">
                      Pengeluaran Transfer
                    </span>
                    <span className="font-mono text-fg-muted">
                      -{formatIDR(currentShift.otherExpenses)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-line pt-2 text-sm font-semibold">
                    <span className="text-fg">
                      Uang Seharusnya Ada di Laci
                    </span>
                    <span className="font-mono text-fg">
                      {formatIDR(expectedCash)}
                    </span>
                  </div>
                  {currentShift.unpaidOrdersCount > 0 && (
                    <p className="pt-1 text-amber-300">
                      Catatan: masih ada {currentShift.unpaidOrdersCount} meja
                      belum bayar.
                    </p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-fg-secondary">
                    Modal Awal Laci (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={openingCash}
                    onChange={(e) => setOpeningCash(e.target.value)}
                    className="admin-input font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-fg-secondary">
                    Uang Fisik di Laci Sekarang (Rp) *
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    step={500}
                    value={actualCash}
                    onChange={(e) => setActualCash(e.target.value)}
                    placeholder="Masukkan hasil hitung laci"
                    className="admin-input font-mono"
                  />
                </div>
              </div>

              {diffCash !== null && (
                <div className="flex items-center justify-between rounded-md border border-line bg-canvas px-4 py-2.5 text-sm">
                  <span className="text-fg-secondary">Selisih Laci</span>
                  <span
                    className={`font-mono font-semibold ${
                      diffCash === 0
                        ? "text-emerald-400"
                        : diffCash > 0
                          ? "text-sky-400"
                          : "text-rose-400"
                    }`}
                  >
                    {diffCash === 0
                      ? "PAS (Rp 0)"
                      : diffCash > 0
                        ? `Lebih +${formatIDR(diffCash)}`
                        : `Kurang ${formatIDR(diffCash)}`}
                  </span>
                </div>
              )}

              <input
                type="text"
                value={closingNotes}
                onChange={(e) => setClosingNotes(e.target.value)}
                placeholder="Catatan shift (opsional)"
                className="admin-input"
              />

              <button
                type="submit"
                disabled={savingClose || actualCash === ""}
                className="admin-btn-primary w-full py-2.5"
              >
                {savingClose && <Loader2 className="h-4 w-4 animate-spin" />}
                <Printer className="h-4 w-4" />
                <span>Simpan &amp; Cetak Laporan Tutup Kasir</span>
              </button>

              {latestSavedClosing && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs">
                  <span className="font-medium text-emerald-200">
                    Laporan tutup kasir tersimpan. Kirim ringkasannya ke WA
                    Pemilik?
                  </span>
                  <a
                    href={buildShiftClosingWhatsAppUrl(
                      latestSavedClosing,
                      ownerWhatsApp,
                      storeName
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md bg-emerald-400 px-3 py-1.5 text-xs font-semibold text-canvas hover:bg-emerald-300"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>Kirim ke WA Pemilik</span>
                  </a>
                </div>
              )}
            </form>

            {/* RIGHT: Catat Pengeluaran Harian */}
            <div className="admin-panel space-y-4 p-5 xl:col-span-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-fg">
                    Catat Pengeluaran Harian
                  </h2>
                  <p className="mt-0.5 text-xs text-fg-muted">
                    Pengeluaran hari ini:{" "}
                    <span className="font-mono text-fg">
                      {formatIDR(expSummary.todayTotal)}
                    </span>{" "}
                    (Laci: {formatIDR(expSummary.todayCashDrawer)})
                  </p>
                </div>
              </div>

              <form onSubmit={handleAddExpense} className="space-y-3">
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Keperluan (contoh: Beli es batu, susu, gas 3kg)"
                  className="admin-input"
                />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="number"
                    required
                    min={500}
                    step={500}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="Nominal (Rp)"
                    className="admin-input font-mono"
                  />
                  <DarkSelect
                    value={source}
                    onChange={(val) =>
                      setSource(val as "CASH_DRAWER" | "TRANSFER")
                    }
                    options={[
                      { value: "CASH_DRAWER", label: "Ambil dari Laci Tunai" },
                      { value: "TRANSFER", label: "Transfer / Rekening" },
                    ]}
                  />
                </div>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Catatan tambahan (opsional)"
                  className="admin-input"
                />
                <button
                  type="submit"
                  disabled={savingExp}
                  className="admin-btn-primary w-full py-2.5"
                >
                  {savingExp ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  <span>Simpan Pengeluaran</span>
                </button>
              </form>

              <div className="border-t border-line pt-4">
                <p className="mb-2 text-xs font-medium text-fg-secondary">
                  Riwayat Pengeluaran (30 Hari Terakhir)
                </p>
                <div className="max-h-[260px] divide-y divide-line overflow-y-auto rounded-md border border-line bg-canvas">
                  {expenses.length === 0 ? (
                    <p className="px-4 py-8 text-center text-xs text-fg-muted">
                      Belum ada pengeluaran dicatat.
                    </p>
                  ) : (
                    expenses.map((exp) => (
                      <div
                        key={exp.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-fg">
                            {exp.title}
                          </p>
                          <p className="text-[11px] text-fg-muted">
                            {formatDateTime(exp.createdAt)} ·{" "}
                            {exp.source === "CASH_DRAWER"
                              ? "Laci Tunai"
                              : "Transfer"}
                            {exp.recordedBy?.name
                              ? ` · ${exp.recordedBy.name}`
                              : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-rose-400">
                            -{formatIDR(exp.amount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteExpense(exp.id)}
                            className="rounded p-1 text-fg-muted hover:text-rose-400"
                            title="Hapus"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* History of Shift Closings */}
          <div className="admin-panel overflow-hidden">
            <div className="border-b border-line px-5 py-4">
              <h2 className="text-sm font-semibold text-fg">
                Riwayat Tutup Kasir
              </h2>
            </div>
            {/* Mobile Shift Closing Cards */}
            <div className="divide-y divide-line md:hidden">
              {closingHistory.length === 0 ? (
                <div className="px-4 py-10 text-center text-xs text-fg-muted">
                  Belum ada riwayat tutup kasir.
                </div>
              ) : (
                closingHistory.map((row) => (
                  <div key={row.id} className="space-y-2.5 p-4 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-medium text-fg">
                          {formatDateTime(row.closedAt)}
                        </p>
                        <p className="text-fg-muted">
                          Petugas: {row.closedBy?.name || "-"}
                        </p>
                      </div>
                      <span
                        className={`font-mono font-semibold ${
                          row.difference === 0
                            ? "text-emerald-400"
                            : row.difference > 0
                              ? "text-sky-400"
                              : "text-rose-400"
                        }`}
                      >
                        {row.difference === 0
                          ? "PAS"
                          : row.difference > 0
                            ? `Lebih +${formatIDR(row.difference)}`
                            : `Kurang ${formatIDR(row.difference)}`}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 rounded-md border border-line bg-canvas p-2.5">
                      <div>
                        <p className="text-[10px] text-fg-muted">Omzet</p>
                        <p className="font-mono font-medium text-fg">
                          {formatIDR(row.totalSales)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-fg-muted">Seharusnya</p>
                        <p className="font-mono text-fg-secondary">
                          {formatIDR(row.expectedCash)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-fg-muted">Fisik</p>
                        <p className="font-mono font-medium text-fg">
                          {formatIDR(row.actualCash)}
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <a
                        href={buildShiftClosingWhatsAppUrl(
                          row,
                          ownerWhatsApp,
                          storeName
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="admin-btn-secondary flex-1 py-1.5 text-xs text-emerald-400"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>Kirim WA</span>
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          printShiftClosingReport(row, getSavedPaperSize())
                        }
                        className="admin-btn-secondary flex-1 py-1.5 text-xs"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        <span>Cetak</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-canvas/50 text-xs font-medium text-fg-muted">
                    <th className="px-5 py-3">Waktu Tutup</th>
                    <th className="px-4 py-3">Petugas</th>
                    <th className="px-4 py-3 text-right">Total Omzet</th>
                    <th className="px-4 py-3 text-right">Kas Seharusnya</th>
                    <th className="px-4 py-3 text-right">Uang Fisik</th>
                    <th className="px-4 py-3 text-right">Selisih</th>
                    <th className="px-5 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {closingHistory.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-5 py-10 text-center text-xs text-fg-muted"
                      >
                        Belum ada riwayat tutup kasir.
                      </td>
                    </tr>
                  ) : (
                    closingHistory.map((row) => (
                      <tr
                        key={row.id}
                        className="hover:bg-surface-elevated/40"
                      >
                        <td className="px-5 py-3 text-xs text-fg">
                          {formatDateTime(row.closedAt)}
                        </td>
                        <td className="px-4 py-3 text-xs text-fg-secondary">
                          {row.closedBy?.name || "-"}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-fg">
                          {formatIDR(row.totalSales)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-fg-secondary">
                          {formatIDR(row.expectedCash)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-fg">
                          {formatIDR(row.actualCash)}
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-mono text-xs font-semibold ${
                            row.difference === 0
                              ? "text-emerald-400"
                              : row.difference > 0
                                ? "text-sky-400"
                                : "text-rose-400"
                          }`}
                        >
                          {row.difference === 0
                            ? "PAS"
                            : row.difference > 0
                              ? `+${formatIDR(row.difference)}`
                              : formatIDR(row.difference)}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <a
                              href={buildShiftClosingWhatsAppUrl(
                                row,
                                ownerWhatsApp,
                                storeName
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="admin-btn-secondary p-1.5 text-emerald-400 hover:border-emerald-500/40"
                              title="Kirim ringkasan shift ke WhatsApp Pemilik"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                            </a>
                            <button
                              type="button"
                              onClick={() =>
                                printShiftClosingReport(row, getSavedPaperSize())
                              }
                              className="admin-btn-secondary p-1.5"
                              title="Cetak ulang laporan"
                            >
                              <Printer className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
