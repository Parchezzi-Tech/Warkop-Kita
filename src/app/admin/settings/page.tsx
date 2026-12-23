"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  MapPin,
  Save,
  Wand2,
} from "lucide-react";
import {
  buildGoogleMapsEmbedUrl,
  buildGoogleMapsOpenUrl,
  extractCoordinatesFromText,
} from "@/lib/maps";

export default function AdminSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [detectMsg, setDetectMsg] = useState<string | null>(null);

  const [storeName, setStoreName] = useState("Warkop Kita");
  const [address, setAddress] = useState("");
  const [openingHours, setOpeningHours] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [ownerWhatsApp, setOwnerWhatsApp] = useState("");
  const [email, setEmail] = useState("");
  const [mapsUrl, setMapsUrl] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");

  const loadSetting = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/settings", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal memuat pengaturan.");
      const s = data.setting;
      if (s) {
        setStoreName(s.storeName || "Warkop Kita");
        setAddress(s.address || "");
        setOpeningHours(s.openingHours || "");
        setPhone(s.phone || "");
        setWhatsappNumber(s.whatsappNumber || "");
        setOwnerWhatsApp(s.ownerWhatsApp || "");
        setEmail(s.email || "");
        setMapsUrl(s.mapsUrl || "");
        setLatitude(
          typeof s.latitude === "number" ? String(s.latitude) : ""
        );
        setLongitude(
          typeof s.longitude === "number" ? String(s.longitude) : ""
        );
      }
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat pengaturan."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSetting();
  }, [loadSetting]);

  async function detectCoordinates(rawInput: string) {
    const trimmed = rawInput.trim();
    if (!trimmed) return;

    setDetectMsg(null);
    setError(null);

    // 1. Deteksi instan di sisi browser jika link sudah memuat koordinat
    const localHit = extractCoordinatesFromText(trimmed);
    if (localHit) {
      setLatitude(String(localHit.latitude));
      setLongitude(String(localHit.longitude));
      setDetectMsg(
        `Koordinat terdeteksi otomatis: ${localHit.latitude}, ${localHit.longitude}`
      );
      return;
    }

    // 2. Link pendek (maps.app.goo.gl / goo.gl/maps) -> resolve lewat server
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
      setDetecting(true);
      try {
        const res = await fetch("/api/admin/settings/parse-maps", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: trimmed }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Koordinat belum bisa dideteksi dari link.");
          return;
        }
        setLatitude(String(data.latitude));
        setLongitude(String(data.longitude));
        setDetectMsg(
          `Link berhasil dibaca — koordinat: ${data.latitude}, ${data.longitude}`
        );
      } catch {
        setError("Gagal membaca link Google Maps.");
      } finally {
        setDetecting(false);
      }
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeName,
          address,
          openingHours,
          phone,
          whatsappNumber,
          ownerWhatsApp: ownerWhatsApp.trim() || null,
          email,
          mapsUrl: mapsUrl.trim() || null,
          latitude: latitude.trim() === "" ? null : Number(latitude),
          longitude: longitude.trim() === "" ? null : Number(longitude),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal menyimpan pengaturan.");

      setSuccessMsg(
        "Pengaturan lokasi & kontak berhasil disimpan dan langsung tampil di halaman depan."
      );
      setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menyimpan pengaturan."
      );
    } finally {
      setSaving(false);
    }
  }

  const parsedLat = latitude.trim() !== "" ? Number(latitude) : null;
  const parsedLng = longitude.trim() !== "" ? Number(longitude) : null;
  const embedUrl = buildGoogleMapsEmbedUrl(parsedLat, parsedLng, address);
  const openUrl = buildGoogleMapsOpenUrl(mapsUrl, parsedLat, parsedLng, address);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-fg">
          Lokasi Google Maps &amp; Kontak
        </h1>
        <p className="mt-0.5 text-sm text-fg-secondary">
          Atur titik peta Google Maps, alamat, jam buka, dan nomor WhatsApp yang
          tampil di bagian Contact Us halaman depan.
        </p>
      </div>

      {error && (
        <div className="rounded-md border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
          {error}
        </div>
      )}

      {successMsg && (
        <div className="flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {loading ? (
        <div className="admin-panel flex min-h-[300px] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-fg-secondary" />
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
          {/* LEFT: Form Pengaturan */}
          <form
            onSubmit={handleSave}
            className="admin-panel space-y-5 p-5 xl:col-span-7"
          >
            {/* Google Maps Smart Input */}
            <div className="space-y-3 rounded-md border border-line bg-canvas p-4">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-fg" />
                <h2 className="text-sm font-semibold text-fg">
                  Titik Lokasi Google Maps
                </h2>
              </div>
              <p className="text-xs text-fg-muted">
                Tempel link Google Maps (bisa link pendek dari HP seperti{" "}
                <span className="font-mono text-fg-secondary">
                  maps.app.goo.gl/...
                </span>{" "}
                atau link lengkap dari browser) — koordinat akan langsung
                terdeteksi otomatis.
              </p>

              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={mapsUrl}
                  onChange={(e) => setMapsUrl(e.target.value)}
                  onPaste={(e) => {
                    const pasted = e.clipboardData.getData("text");
                    if (pasted) {
                      setTimeout(() => detectCoordinates(pasted), 50);
                    }
                  }}
                  placeholder="Tempel link Google Maps di sini..."
                  className="admin-input flex-1"
                />
                <button
                  type="button"
                  disabled={detecting || !mapsUrl.trim()}
                  onClick={() => detectCoordinates(mapsUrl)}
                  className="admin-btn-secondary shrink-0"
                >
                  {detecting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Wand2 className="h-4 w-4" />
                  )}
                  <span>Deteksi Otomatis</span>
                </button>
              </div>

              {detectMsg && (
                <p className="text-xs text-emerald-400">{detectMsg}</p>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-fg-secondary">
                    Latitude (Garis Lintang)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    placeholder="-6.2442"
                    className="admin-input font-mono"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-fg-secondary">
                    Longitude (Garis Bujur)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    placeholder="106.7991"
                    className="admin-input font-mono"
                  />
                </div>
              </div>
            </div>

            {/* Detail Kontak & Alamat */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-fg-secondary">
                  Nama Warkop *
                </label>
                <input
                  type="text"
                  required
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="admin-input"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-fg-secondary">
                  Alamat Lengkap *
                </label>
                <textarea
                  rows={2}
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="admin-input resize-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-fg-secondary">
                  Jam Operasional *
                </label>
                <input
                  type="text"
                  required
                  value={openingHours}
                  onChange={(e) => setOpeningHours(e.target.value)}
                  placeholder="Setiap Hari, 07:00 – 22:00 WIB"
                  className="admin-input"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-fg-secondary">
                  Nomor Telepon Tampil *
                </label>
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+62 812-3456-7890"
                  className="admin-input font-mono"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-fg-secondary">
                  Nomor WhatsApp Publik (awalan 62) *
                </label>
                <input
                  type="text"
                  required
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="6281234567890"
                  className="admin-input font-mono"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-fg-secondary">
                  WhatsApp Pemilik (Laporan Tutup Kasir)
                </label>
                <input
                  type="text"
                  value={ownerWhatsApp}
                  onChange={(e) => setOwnerWhatsApp(e.target.value)}
                  placeholder="Kosongkan jika sama dengan WA Publik"
                  className="admin-input font-mono"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-fg-secondary">
                  Email Kontak *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="halo@warkopkita.com"
                  className="admin-input"
                />
              </div>
            </div>

            <div className="border-t border-line pt-4">
              <button
                type="submit"
                disabled={saving}
                className="admin-btn-primary w-full py-2.5 sm:w-auto sm:px-6"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                <span>Simpan Pengaturan</span>
              </button>
            </div>
          </form>

          {/* RIGHT: Live Google Maps Preview */}
          <div className="admin-panel overflow-hidden xl:col-span-5">
            <div className="flex items-center justify-between border-b border-line px-4 py-3.5">
              <div>
                <h2 className="text-sm font-semibold text-fg">
                  Preview Peta Halaman Depan
                </h2>
                <p className="font-mono text-[11px] text-fg-muted">
                  {parsedLat !== null && parsedLng !== null
                    ? `${parsedLat}, ${parsedLng}`
                    : "Menggunakan alamat teks"}
                </p>
              </div>
              <a
                href={openUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="admin-btn-secondary py-1.5 text-xs"
              >
                <span>Buka Maps</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>

            <div className="h-[260px] w-full bg-canvas sm:h-[380px]">
              <iframe
                key={embedUrl}
                src={embedUrl}
                title="Preview Lokasi Warkop Kita"
                className="h-full w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </div>

            <div className="border-t border-line px-4 py-3 text-xs text-fg-muted">
              Peta ini otomatis tampil di bagian{" "}
              <span className="text-fg-secondary">Contact Us</span> halaman
              utama begitu Anda klik <span className="text-fg">Simpan Pengaturan</span>.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
