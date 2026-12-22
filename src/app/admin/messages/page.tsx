"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Archive,
  CheckCircle2,
  Loader2,
  Mail,
  MessageCircle,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { formatDateTime } from "@/lib/format";

type MsgStatus = "ALL" | "UNREAD" | "REPLIED" | "ARCHIVED";

interface ContactMessageRow {
  id: string;
  name: string;
  contact: string;
  topic: string;
  message: string;
  status: "UNREAD" | "REPLIED" | "ARCHIVED";
  replyNotes: string | null;
  createdAt: string;
}

const TABS: Array<{ key: MsgStatus; label: string }> = [
  { key: "ALL", label: "Semua" },
  { key: "UNREAD", label: "Belum Dibalas" },
  { key: "REPLIED", label: "Sudah Dibalas" },
  { key: "ARCHIVED", label: "Arsip" },
];

function buildWhatsAppReplyLink(msg: ContactMessageRow): string | null {
  const digits = msg.contact.replace(/[^0-9]/g, "");
  if (digits.length < 9) return null;
  const normalized = digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
  const text = `Halo ${msg.name}, terima kasih sudah menghubungi Warkop Kita mengenai "${msg.topic}". `;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export default function AdminMessagesPage() {
  const [filter, setFilter] = useState<MsgStatus>("ALL");
  const [messages, setMessages] = useState<ContactMessageRow[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadMessages = useCallback(async () => {
    try {
      const q = filter === "ALL" ? "" : `?status=${filter}`;
      const res = await fetch(`/api/admin/messages${q}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memuat kotak masuk.");
      setMessages(data.messages || []);
      setCounts(data.counts || {});
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat pesan.");
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    setLoading(true);
    loadMessages();
  }, [loadMessages]);

  async function updateStatus(
    id: string,
    status: "UNREAD" | "REPLIED" | "ARCHIVED"
  ) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/messages/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) await loadMessages();
    } finally {
      setBusyId(null);
    }
  }

  async function deleteMessage(id: string) {
    if (!window.confirm("Hapus pesan ini secara permanen?")) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/messages/${id}`, {
        method: "DELETE",
      });
      if (res.ok) await loadMessages();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-fg">
            Kotak Masuk (Contact Us)
          </h1>
          <p className="mt-0.5 text-sm text-fg-secondary">
            Pesan reservasi meja, pesanan acara, dan pertanyaan dari formulir
            halaman depan.
          </p>
        </div>
        <button
          type="button"
          onClick={loadMessages}
          className="admin-btn-secondary self-start sm:self-auto"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Perbarui</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1.5 overflow-x-auto border-b border-line pb-2.5">
        {TABS.map((t) => {
          const active = filter === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setFilter(t.key)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? "bg-fg text-canvas"
                  : "text-fg-secondary hover:bg-surface-elevated hover:text-fg"
              }`}
            >
              <span>{t.label}</span>
              <span
                className={`font-mono text-[11px] ${
                  active ? "text-canvas/75" : "text-fg-muted"
                }`}
              >
                {counts[t.key] ?? 0}
              </span>
            </button>
          );
        })}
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
      ) : messages.length === 0 ? (
        <div className="admin-panel flex min-h-[240px] flex-col items-center justify-center p-8 text-center">
          <Mail className="h-7 w-7 text-fg-muted" />
          <p className="mt-2.5 text-sm font-medium text-fg">
            Belum ada pesan masuk
          </p>
          <p className="mt-1 text-xs text-fg-muted">
            Pesan yang dikirim pengunjung lewat section Contact Us otomatis
            tampil di sini.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {messages.map((msg) => {
            const waUrl = buildWhatsAppReplyLink(msg);
            const busy = busyId === msg.id;

            return (
              <article
                key={msg.id}
                className={`admin-panel border-l-[3px] p-4 ${
                  msg.status === "UNREAD"
                    ? "border-l-amber-400"
                    : msg.status === "REPLIED"
                      ? "border-l-emerald-400"
                      : "border-l-zinc-600"
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-fg">
                        {msg.name}
                      </span>
                      <span className="rounded border border-line bg-canvas px-2 py-0.5 text-[11px] text-fg-secondary">
                        {msg.topic}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-xs text-fg-muted">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            msg.status === "UNREAD"
                              ? "bg-amber-400"
                              : msg.status === "REPLIED"
                                ? "bg-emerald-400"
                                : "bg-zinc-500"
                          }`}
                        />
                        {msg.status === "UNREAD"
                          ? "Belum Dibalas"
                          : msg.status === "REPLIED"
                            ? "Sudah Dibalas"
                            : "Arsip"}
                      </span>
                    </div>
                    <p className="font-mono text-xs text-fg-secondary">
                      Kontak: {msg.contact} · {formatDateTime(msg.createdAt)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          if (msg.status === "UNREAD") {
                            updateStatus(msg.id, "REPLIED");
                          }
                        }}
                        className="admin-btn-primary py-1.5 text-xs"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>Balas via WA</span>
                      </a>
                    )}
                    {msg.status !== "REPLIED" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => updateStatus(msg.id, "REPLIED")}
                        className="admin-btn-secondary py-1.5 text-xs"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Tandai Dibalas</span>
                      </button>
                    )}
                    {msg.status !== "ARCHIVED" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => updateStatus(msg.id, "ARCHIVED")}
                        className="admin-btn-secondary p-1.5"
                        title="Arsipkan"
                      >
                        <Archive className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => deleteMessage(msg.id)}
                      className="admin-btn-danger p-1.5"
                      title="Hapus"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <p className="mt-3 whitespace-pre-line rounded-md border border-line bg-canvas p-3 text-sm leading-relaxed text-fg-secondary">
                  {msg.message}
                </p>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
