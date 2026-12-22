"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { CmsHighlight, DEFAULT_CMS_CONTENT } from "@/lib/cms";

export default function AdminCmsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [storeName, setStoreName] = useState(DEFAULT_CMS_CONTENT.storeName);
  const [tagline, setTagline] = useState(DEFAULT_CMS_CONTENT.tagline);
  const [heroEyebrow, setHeroEyebrow] = useState(
    DEFAULT_CMS_CONTENT.heroEyebrow
  );
  const [heroTitle, setHeroTitle] = useState(DEFAULT_CMS_CONTENT.heroTitle);
  const [heroHighlight, setHeroHighlight] = useState(
    DEFAULT_CMS_CONTENT.heroHighlight
  );
  const [heroDescription, setHeroDescription] = useState(
    DEFAULT_CMS_CONTENT.heroDescription
  );
  const [heroImageUrl, setHeroImageUrl] = useState(
    DEFAULT_CMS_CONTENT.heroImageUrl
  );
  const [splineSceneUrl, setSplineSceneUrl] = useState("");
  const [aboutTitle, setAboutTitle] = useState(DEFAULT_CMS_CONTENT.aboutTitle);
  const [aboutSubtitle, setAboutSubtitle] = useState(
    DEFAULT_CMS_CONTENT.aboutSubtitle
  );
  const [highlights, setHighlights] = useState<CmsHighlight[]>(
    DEFAULT_CMS_CONTENT.highlights
  );
  const [footerTagline, setFooterTagline] = useState(
    DEFAULT_CMS_CONTENT.footerTagline
  );

  const loadCms = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/cms", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memuat konten CMS.");
      const c = data.cms;
      if (c) {
        setStoreName(c.storeName || "");
        setTagline(c.tagline || "");
        setHeroEyebrow(c.heroEyebrow || "");
        setHeroTitle(c.heroTitle || "");
        setHeroHighlight(c.heroHighlight || "");
        setHeroDescription(c.heroDescription || "");
        setHeroImageUrl(c.heroImageUrl || "");
        setSplineSceneUrl(c.splineSceneUrl || "");
        setAboutTitle(c.aboutTitle || "");
        setAboutSubtitle(c.aboutSubtitle || "");
        setHighlights(
          Array.isArray(c.highlights) && c.highlights.length > 0
            ? c.highlights
            : DEFAULT_CMS_CONTENT.highlights
        );
        setFooterTagline(c.footerTagline || "");
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat konten CMS.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCms();
  }, [loadCms]);

  function updateHighlight(
    idx: number,
    field: keyof CmsHighlight,
    value: string
  ) {
    setHighlights((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  }

  function addHighlight() {
    if (highlights.length >= 6) return;
    setHighlights((prev) => [
      ...prev,
      {
        index: String(prev.length + 1).padStart(2, "0"),
        label: "KEUNGGULAN BARU",
        title: "Judul keunggulan",
        body: "Deskripsi singkat keunggulan Warkop Kita.",
      },
    ]);
  }

  function removeHighlight(idx: number) {
    if (highlights.length <= 1) return;
    setHighlights((prev) =>
      prev
        .filter((_, i) => i !== idx)
        .map((item, i) => ({
          ...item,
          index: String(i + 1).padStart(2, "0"),
        }))
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await fetch("/api/admin/cms", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeName,
          tagline,
          heroEyebrow,
          heroTitle,
          heroHighlight,
          heroDescription,
          heroImageUrl: heroImageUrl.trim() || null,
          splineSceneUrl: splineSceneUrl.trim() || null,
          aboutTitle,
          aboutSubtitle,
          highlights,
          footerTagline,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan CMS.");

      setSuccess(
        "Perubahan konten website berhasil diterbitkan ke halaman depan."
      );
      setTimeout(() => setSuccess(null), 5000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan CMS.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-fg">
            Konten Website (CMS)
          </h1>
          <p className="mt-0.5 text-sm text-fg-secondary">
            Ubah teks halaman depan, visual 3D Spline atau foto utama, poin
            keunggulan, dan footer tanpa menyentuh kode.
          </p>
        </div>

        <Link
          href="/"
          target="_blank"
          className="admin-btn-secondary self-start sm:self-auto"
        >
          <span>Buka Halaman Depan</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {error && (
        <div className="rounded-md border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {loading ? (
        <div className="admin-panel flex min-h-[300px] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-fg-secondary" />
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-6">
          {/* 1. Bagian Utama (Hero & Visual) */}
          <div className="admin-panel space-y-4 p-5">
            <div className="border-b border-line pb-3">
              <h2 className="text-sm font-semibold text-fg">
                1. Bagian Utama (Hero &amp; Visual)
              </h2>
              <p className="mt-0.5 text-xs text-fg-muted">
                Teks pembuka dan visual yang pertama kali dilihat pengunjung.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-fg-secondary">
                  Nama Brand *
                </label>
                <input
                  type="text"
                  required
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="admin-input"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-fg-secondary">
                  Tagline Singkat *
                </label>
                <input
                  type="text"
                  required
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  className="admin-input"
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1 block text-xs text-fg-secondary">
                  Teks Kecil Atas (Eyebrow) *
                </label>
                <input
                  type="text"
                  required
                  value={heroEyebrow}
                  onChange={(e) => setHeroEyebrow(e.target.value)}
                  className="admin-input"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-fg-secondary">
                  Judul Utama *
                </label>
                <input
                  type="text"
                  required
                  value={heroTitle}
                  onChange={(e) => setHeroTitle(e.target.value)}
                  className="admin-input"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-fg-secondary">
                  Lanjutan Judul (Miring / Sorotan)
                </label>
                <input
                  type="text"
                  value={heroHighlight}
                  onChange={(e) => setHeroHighlight(e.target.value)}
                  className="admin-input"
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1 block text-xs text-fg-secondary">
                  Deskripsi Pembuka *
                </label>
                <textarea
                  rows={3}
                  required
                  value={heroDescription}
                  onChange={(e) => setHeroDescription(e.target.value)}
                  className="admin-input resize-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-fg-secondary">
                  Link Scene 3D Spline (opsional)
                </label>
                <input
                  type="url"
                  value={splineSceneUrl}
                  onChange={(e) => setSplineSceneUrl(e.target.value)}
                  placeholder="https://prod.spline.design/.../scene.splinecode"
                  className="admin-input font-mono text-xs"
                />
                <p className="mt-1 text-[11px] text-fg-muted">
                  Jika diisi, bagian visual hero otomatis menampilkan objek 3D
                  Spline.
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs text-fg-secondary">
                  Link Foto Hero Cadangan
                </label>
                <input
                  type="url"
                  value={heroImageUrl}
                  onChange={(e) => setHeroImageUrl(e.target.value)}
                  placeholder="https://images.unsplash.com/..."
                  className="admin-input font-mono text-xs"
                />
                <p className="mt-1 text-[11px] text-fg-muted">
                  Tampil jika link 3D Spline dikosongkan.
                </p>
              </div>
            </div>
          </div>

          {/* 2. Bagian Tentang Kami & Poin Keunggulan */}
          <div className="admin-panel space-y-4 p-5">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div>
                <h2 className="text-sm font-semibold text-fg">
                  2. Tentang Kami &amp; Poin Keunggulan
                </h2>
                <p className="mt-0.5 text-xs text-fg-muted">
                  Edit pesan utama dan poin keunggulan yang tampil di halaman
                  depan.
                </p>
              </div>
              {highlights.length < 6 && (
                <button
                  type="button"
                  onClick={addHighlight}
                  className="admin-btn-secondary py-1.5 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Tambah Poin</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-fg-secondary">
                  Judul Bagian Tentang Kami *
                </label>
                <input
                  type="text"
                  required
                  value={aboutTitle}
                  onChange={(e) => setAboutTitle(e.target.value)}
                  className="admin-input"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-fg-secondary">
                  Subjudul Singkat
                </label>
                <input
                  type="text"
                  value={aboutSubtitle}
                  onChange={(e) => setAboutSubtitle(e.target.value)}
                  className="admin-input"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {highlights.map((item, idx) => (
                <div
                  key={idx}
                  className="space-y-3 rounded-md border border-line bg-canvas p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-fg-muted">
                      Poin #{item.index}
                    </span>
                    {highlights.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeHighlight(idx)}
                        className="text-fg-muted hover:text-rose-400"
                        title="Hapus poin"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    required
                    value={item.label}
                    onChange={(e) =>
                      updateHighlight(idx, "label", e.target.value)
                    }
                    placeholder="Label kecil (cth: RACIKAN PILIHAN)"
                    className="admin-input py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={item.title}
                    onChange={(e) =>
                      updateHighlight(idx, "title", e.target.value)
                    }
                    placeholder="Judul poin"
                    className="admin-input py-1.5 text-xs font-medium"
                  />
                  <textarea
                    rows={3}
                    required
                    value={item.body}
                    onChange={(e) =>
                      updateHighlight(idx, "body", e.target.value)
                    }
                    placeholder="Penjelasan singkat"
                    className="admin-input resize-none py-1.5 text-xs"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* 3. Footer */}
          <div className="admin-panel space-y-4 p-5">
            <div className="border-b border-line pb-3">
              <h2 className="text-sm font-semibold text-fg">
                3. Teks Kaki Halaman (Footer)
              </h2>
            </div>
            <div>
              <label className="mb-1 block text-xs text-fg-secondary">
                Deskripsi Footer
              </label>
              <textarea
                rows={2}
                value={footerTagline}
                onChange={(e) => setFooterTagline(e.target.value)}
                className="admin-input resize-none"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="admin-btn-primary px-6 py-2.5"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>Simpan &amp; Terbitkan ke Website</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
