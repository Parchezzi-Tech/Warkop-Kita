"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  LogIn,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Phone,
  Send,
  X,
} from "lucide-react";
import CoffeeScene from "@/components/3d/CoffeeScene";
import { SiteCmsContent } from "@/lib/cms";
import { formatIDR } from "@/lib/format";
import { buildGoogleMapsEmbedUrl, buildGoogleMapsOpenUrl } from "@/lib/maps";

gsap.registerPlugin(ScrollTrigger);

export interface ComproProduct {
  id: string;
  name: string;
  description: string | null;
  price: number;
  stock: number;
  image: string | null;
  variants: string[];
  categoryName: string;
}

export interface StoreContactInfo {
  storeName: string;
  address: string;
  openingHours: string;
  phone: string;
  whatsappNumber: string;
  email: string;
  mapsUrl: string | null;
  latitude: number | null;
  longitude: number | null;
}

const CONTACT_TOPICS = [
  "Reservasi Meja / Tempat",
  "Pesanan Acara & Katering Kopi",
  "Saran & Pertanyaan Umum",
];

export default function CompanyProfileClient({
  products,
  storeInfo,
  cms,
}: {
  products: ComproProduct[];
  storeInfo: StoreContactInfo;
  cms: SiteCmsContent;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Contact Us Form State
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactTopic, setContactTopic] = useState(CONTACT_TOPICS[0]);
  const [contactMessage, setContactMessage] = useState("");
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactSubmitted, setContactSubmitted] = useState(false);

  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.0,
      smoothWheel: true,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    });

    lenis.on("scroll", ScrollTrigger.update);

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    const ctx = gsap.context(() => {
      gsap.from(".hero-reveal", {
        y: 18,
        opacity: 0,
        duration: 0.7,
        stagger: 0.08,
        ease: "power2.out",
      });

      gsap.utils.toArray<HTMLElement>(".scroll-reveal").forEach((el) => {
        gsap.from(el, {
          y: 20,
          opacity: 0,
          duration: 0.65,
          ease: "power2.out",
          scrollTrigger: {
            trigger: el,
            start: "top 86%",
            once: true,
          },
        });
      });
    }, rootRef);

    return () => {
      cancelAnimationFrame(rafId);
      ctx.revert();
      lenis.destroy();
    };
  }, []);

  async function handleContactSubmit(e: React.FormEvent) {
    e.preventDefault();
    setContactError(null);
    setContactSubmitting(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: contactName.trim(),
          contact: contactPhone.trim(),
          topic: contactTopic,
          message: contactMessage.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Gagal mengirim pesan.");
      }
      setContactSubmitted(true);
    } catch (err) {
      setContactError(
        err instanceof Error ? err.message : "Gagal mengirim pesan."
      );
    } finally {
      setContactSubmitting(false);
    }
  }

  function buildWhatsAppUrl(): string {
    const text = [
      `Halo ${storeInfo.storeName},`,
      contactName ? `Nama: ${contactName}` : "",
      `Keperluan: ${contactTopic}`,
      contactMessage ? `Pesan: ${contactMessage}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    const waNumber =
      storeInfo.whatsappNumber.replace(/[^0-9]/g, "") || "6281234567890";
    return `https://wa.me/${waNumber}?text=${encodeURIComponent(text)}`;
  }

  const mapsEmbedUrl = buildGoogleMapsEmbedUrl(
    storeInfo.latitude,
    storeInfo.longitude,
    storeInfo.address
  );
  const mapsOpenUrl = buildGoogleMapsOpenUrl(
    storeInfo.mapsUrl,
    storeInfo.latitude,
    storeInfo.longitude,
    storeInfo.address
  );

  return (
    <div ref={rootRef} className="min-h-screen bg-stonebg text-ink">
      {/* Top Public Navigation (Zero Admin / Kasir references) */}
      <header className="sticky top-0 z-40 border-b border-hairline bg-stonebg/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-baseline gap-2.5 text-ink">
            <span className="font-serif text-xl sm:text-2xl tracking-tight">
              {cms.storeName}
            </span>
            <span className="hidden text-xs text-ink-muted sm:inline">
              {cms.tagline}
            </span>
          </Link>

          <nav className="hidden items-center gap-8 text-sm font-medium text-ink-secondary md:flex">
            <a href="#tentang" className="transition-colors hover:text-ink">
              Tentang Kami
            </a>
            <a href="#menu" className="transition-colors hover:text-ink">
              Daftar Menu
            </a>
            <a href="#kontak" className="transition-colors hover:text-ink">
              Contact Us
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="hidden items-center gap-1.5 rounded-md border border-hairline bg-paper px-3.5 py-2 text-xs font-medium text-ink transition-colors hover:border-ink sm:inline-flex"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Login</span>
            </Link>
            <a
              href="#kontak"
              className="inline-flex items-center gap-1.5 rounded-md bg-ink px-3.5 py-2 text-xs font-medium text-stonebg transition-colors hover:bg-ink/85 sm:px-4"
            >
              <span>Hubungi Kami</span>
            </a>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Menu navigasi"
              className="inline-flex items-center justify-center rounded-md border border-hairline bg-paper p-2 text-ink md:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="border-t border-hairline bg-paper px-4 py-3 md:hidden">
            <nav className="flex flex-col space-y-1 text-sm font-medium text-ink">
              <a
                href="#tentang"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-md px-3 py-2.5 hover:bg-stonebg"
              >
                Tentang Kami
              </a>
              <a
                href="#menu"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-md px-3 py-2.5 hover:bg-stonebg"
              >
                Daftar Menu
              </a>
              <a
                href="#kontak"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-md px-3 py-2.5 hover:bg-stonebg"
              >
                Contact Us &amp; Lokasi
              </a>
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="mt-1 inline-flex items-center gap-2 rounded-md border border-hairline bg-stonebg px-3 py-2.5 text-ink hover:border-ink"
              >
                <LogIn className="h-4 w-4" />
                <span>Login</span>
              </Link>
            </nav>
          </div>
        )}
      </header>

      {/* Split Hero */}
      <section className="border-b border-hairline">
        <div className="mx-auto grid max-w-7xl grid-cols-1 lg:grid-cols-12">
          <div className="flex flex-col justify-between px-4 py-10 sm:px-6 sm:py-16 lg:col-span-6 lg:border-r lg:border-hairline lg:py-20 lg:pr-12">
            <div>
              <p className="hero-reveal text-xs font-medium uppercase tracking-[0.18em] text-ink-muted">
                {cms.heroEyebrow}
              </p>

              <h1 className="hero-reveal mt-4 font-serif text-4xl leading-[1.08] tracking-tight text-ink sm:mt-5 sm:text-5xl lg:text-6xl">
                {cms.heroTitle}{" "}
                {cms.heroHighlight && (
                  <span className="italic text-pine">{cms.heroHighlight}</span>
                )}
              </h1>

              <p className="hero-reveal mt-4 max-w-md text-sm leading-relaxed text-ink-secondary sm:mt-5 sm:text-base">
                {cms.heroDescription}
              </p>

              <div className="hero-reveal mt-7 flex flex-col gap-2.5 sm:mt-8 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
                <a
                  href="#menu"
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-ink px-5 py-3 text-sm font-medium text-stonebg transition-colors hover:bg-ink/85"
                >
                  <span>Lihat Daftar Menu</span>
                  <ArrowRight className="h-4 w-4" />
                </a>
                <a
                  href="#kontak"
                  className="inline-flex items-center justify-center gap-2 rounded-md border border-ink/20 bg-paper px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-ink"
                >
                  <span>Reservasi &amp; Kontak</span>
                </a>
              </div>
            </div>

            <div className="hero-reveal mt-10 grid grid-cols-3 gap-3 border-t border-hairline pt-5 sm:mt-12 sm:gap-6 sm:pt-6">
              <div>
                <p className="text-[11px] text-ink-muted sm:text-xs">Jam Buka</p>
                <p className="mt-1 font-mono text-xs font-medium text-ink sm:text-sm">
                  07:00 – 22:00
                </p>
              </div>
              <div>
                <p className="text-[11px] text-ink-muted sm:text-xs">Pilihan Menu</p>
                <p className="mt-1 text-xs font-semibold text-ink sm:text-sm">
                  {products.length} Menu Siap
                </p>
              </div>
              <div>
                <p className="text-[11px] text-ink-muted sm:text-xs">Layanan</p>
                <p className="mt-1 text-xs font-semibold text-ink sm:text-sm">
                  Makan &amp; Bungkus
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-stretch px-4 pb-8 sm:px-6 lg:col-span-6 lg:p-8">
            <div className="w-full overflow-hidden rounded-lg border border-hairline">
              <CoffeeScene
                sceneUrl={cms.splineSceneUrl || undefined}
                fallbackImageUrl={cms.heroImageUrl || undefined}
                className="h-full min-h-[300px] sm:min-h-[420px] lg:min-h-[580px]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section 01: Tentang Kami */}
      <section id="tentang" className="border-b border-hairline">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="scroll-reveal flex flex-col justify-between gap-4 pb-8 sm:pb-12 md:flex-row md:items-end">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-ink-muted">
                Kenapa {cms.storeName}
              </p>
              <h2 className="mt-2 font-serif text-3xl tracking-tight text-ink sm:text-4xl lg:text-5xl">
                {cms.aboutTitle}
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-ink-secondary">
              {cms.aboutSubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 border-t border-hairline md:grid-cols-3 md:divide-x md:divide-hairline">
            {cms.highlights.map((item) => (
              <div
                key={item.index}
                className="scroll-reveal border-b border-hairline py-8 md:border-b-0 md:px-8 first:md:pl-0 last:md:pr-0"
              >
                <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.16em] text-ink-muted">
                  <span>{item.index}</span>
                  <span>{item.label}</span>
                </div>
                <h3 className="mt-5 font-serif text-2xl text-ink">
                  {item.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 02: Daftar Menu Hari Ini */}
      <section id="menu" className="border-b border-hairline bg-paper">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="scroll-reveal flex flex-col justify-between gap-4 border-b border-hairline pb-8 sm:pb-10 md:flex-row md:items-end">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-ink-muted">
                Menu Hari Ini
              </p>
              <h2 className="mt-2 font-serif text-3xl tracking-tight text-ink sm:text-4xl lg:text-5xl">
                Kopi &amp; Camilan Pilihan
              </h2>
            </div>
            <p className="text-sm text-ink-secondary">
              Ketersediaan menu selalu diperbarui setiap hari
            </p>
          </div>

          {products.length === 0 ? (
            <div className="py-16 text-center text-sm text-ink-secondary">
              Daftar menu belum tersedia saat ini.
            </div>
          ) : (
            <div className="grid grid-cols-1 divide-y divide-hairline md:grid-cols-2 md:divide-y-0">
              {products.map((item, idx) => (
                <article
                  key={item.id}
                  className={`scroll-reveal group flex gap-3.5 border-b border-hairline py-5 sm:gap-5 sm:py-7 ${
                    idx % 2 === 0 ? "md:border-r md:pr-10" : "md:pl-10"
                  }`}
                >
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-md bg-stonebg sm:h-28 sm:w-28">
                    {item.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.image}
                        alt={item.name}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs text-ink-muted">
                        Menu
                      </div>
                    )}
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                        <div className="min-w-0">
                          <p className="text-[11px] text-ink-muted sm:text-xs">
                            {item.categoryName}
                          </p>
                          <h3 className="mt-0.5 font-serif text-xl leading-snug text-ink sm:text-2xl">
                            {item.name}
                          </h3>
                        </div>
                        <p className="shrink-0 font-mono text-xs font-semibold tabular-nums text-ink sm:text-sm">
                          {formatIDR(item.price)}
                        </p>
                      </div>

                      {item.description && (
                        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ink-secondary">
                          {item.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1.5">
                        {item.variants.slice(0, 3).map((v) => (
                          <span
                            key={v}
                            className="rounded border border-hairline bg-stonebg px-2 py-0.5 text-[11px] text-ink-secondary"
                          >
                            {v}
                          </span>
                        ))}
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-xs text-ink-secondary">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            item.stock > 4
                              ? "bg-emerald-600"
                              : item.stock > 0
                                ? "bg-amber-500"
                                : "bg-rose-500"
                          }`}
                        />
                        {item.stock > 0
                          ? `Tersedia (${item.stock})`
                          : "Sedang Habis"}
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Section 03: Contact Us */}
      <section id="kontak" className="border-b border-hairline bg-stonebg">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20">
          <div className="scroll-reveal grid grid-cols-1 gap-8 sm:gap-12 lg:grid-cols-12">
            {/* Left Contact Info */}
            <div className="space-y-8 lg:col-span-5">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-ink-muted">
                  Contact Us
                </p>
                <h2 className="mt-2 font-serif text-4xl tracking-tight text-ink sm:text-5xl">
                  Hubungi Warkop Kita.
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-ink-secondary">
                  Ingin reservasi meja untuk rombongan, memesan kopi untuk acara
                  kantor, atau sekadar bertanya soal menu? Kirim pesan melalui
                  formulir atau langsung chat WhatsApp kami.
                </p>
              </div>

              <div className="space-y-4 border-t border-hairline pt-6 text-sm">
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" />
                  <div>
                    <p className="font-medium text-ink">Alamat</p>
                    <p className="text-ink-secondary">{storeInfo.address}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" />
                  <div>
                    <p className="font-medium text-ink">Jam Operasional</p>
                    <p className="text-ink-secondary">
                      {storeInfo.openingHours}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Phone className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" />
                  <div>
                    <p className="font-medium text-ink">Telepon &amp; WhatsApp</p>
                    <p className="font-mono text-xs text-ink-secondary">
                      {storeInfo.phone}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" />
                  <div>
                    <p className="font-medium text-ink">Email</p>
                    <p className="font-mono text-xs text-ink-secondary">
                      {storeInfo.email}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Contact Form */}
            <div className="lg:col-span-7">
              <div className="rounded-lg border border-hairline bg-paper p-6 sm:p-8">
                {contactSubmitted ? (
                  <div className="space-y-4 py-10 text-center">
                    <CheckCircle2 className="mx-auto h-10 w-10 text-pine" />
                    <h3 className="font-serif text-3xl text-ink">
                      Terima kasih, {contactName || "Sahabat Warkop Kita"}!
                    </h3>
                    <p className="mx-auto max-w-md text-sm text-ink-secondary">
                      Pesan Anda telah kami catat. Tim Warkop Kita akan segera
                      menghubungi Anda kembali, atau Anda bisa langsung lanjut
                      chat lewat WhatsApp.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                      <a
                        href={buildWhatsAppUrl()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-md bg-ink px-5 py-2.5 text-sm font-medium text-stonebg transition-colors hover:bg-ink/85"
                      >
                        <MessageCircle className="h-4 w-4" />
                        <span>Lanjut ke WhatsApp</span>
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setContactSubmitted(false);
                          setContactName("");
                          setContactPhone("");
                          setContactMessage("");
                        }}
                        className="rounded-md border border-hairline bg-stonebg px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:border-ink"
                      >
                        Kirim Pesan Lain
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleContactSubmit} className="space-y-4">
                    <div>
                      <h3 className="font-serif text-2xl text-ink">
                        Kirim Pesan atau Reservasi
                      </h3>
                      <p className="mt-1 text-xs text-ink-secondary">
                        Isi formulir singkat di bawah ini, kami akan membalas
                        secepatnya.
                      </p>
                    </div>

                    {contactError && (
                      <div className="rounded-md border border-rose-500/30 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                        {contactError}
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="contact-name"
                          className="mb-1.5 block text-xs font-medium text-ink-secondary"
                        >
                          Nama Lengkap *
                        </label>
                        <input
                          id="contact-name"
                          type="text"
                          required
                          value={contactName}
                          onChange={(e) => setContactName(e.target.value)}
                          placeholder="Nama Anda"
                          className="w-full rounded-md border border-hairline bg-stonebg/50 px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-ink focus:bg-paper focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="contact-phone"
                          className="mb-1.5 block text-xs font-medium text-ink-secondary"
                        >
                          No. WhatsApp / Email *
                        </label>
                        <input
                          id="contact-phone"
                          type="text"
                          required
                          value={contactPhone}
                          onChange={(e) => setContactPhone(e.target.value)}
                          placeholder="0812xxxx atau email@domain.com"
                          className="w-full rounded-md border border-hairline bg-stonebg/50 px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-ink focus:bg-paper focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                        Keperluan
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {CONTACT_TOPICS.map((topic) => (
                          <button
                            key={topic}
                            type="button"
                            onClick={() => setContactTopic(topic)}
                            className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                              contactTopic === topic
                                ? "border-ink bg-ink text-stonebg"
                                : "border-hairline bg-stonebg/60 text-ink-secondary hover:border-ink/40 hover:text-ink"
                            }`}
                          >
                            {topic}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="contact-msg"
                        className="mb-1.5 block text-xs font-medium text-ink-secondary"
                      >
                        Pesan *
                      </label>
                      <textarea
                        id="contact-msg"
                        rows={4}
                        required
                        value={contactMessage}
                        onChange={(e) => setContactMessage(e.target.value)}
                        placeholder="Tulis jumlah orang, tanggal/jam kunjungan, atau pertanyaan Anda..."
                        className="w-full resize-none rounded-md border border-hairline bg-stonebg/50 px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-ink focus:bg-paper focus:outline-none"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <button
                        type="submit"
                        disabled={contactSubmitting}
                        className="inline-flex items-center gap-2 rounded-md bg-ink px-5 py-2.5 text-sm font-medium text-stonebg transition-colors hover:bg-ink/85 disabled:opacity-50"
                      >
                        <Send className="h-4 w-4" />
                        <span>
                          {contactSubmitting ? "Mengirim..." : "Kirim Pesan"}
                        </span>
                      </button>
                      <a
                        href={buildWhatsAppUrl()}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 rounded-md border border-hairline bg-stonebg px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:border-ink"
                      >
                        <MessageCircle className="h-4 w-4" />
                        <span>Chat WhatsApp</span>
                      </a>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>

          {/* Interactive Google Maps Card (Coordinates managed from Admin Dashboard) */}
          <div className="scroll-reveal mt-12 overflow-hidden rounded-lg border border-hairline bg-paper">
            <div className="flex flex-col gap-3 border-b border-hairline px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-pine" />
                <div>
                  <p className="text-sm font-semibold text-ink">
                    Lokasi {storeInfo.storeName}
                  </p>
                  <p className="text-xs text-ink-secondary">
                    {storeInfo.address}
                  </p>
                </div>
              </div>
              <a
                href={mapsOpenUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 self-start rounded-md border border-hairline bg-stonebg px-3.5 py-2 text-xs font-medium text-ink transition-colors hover:border-ink sm:self-auto"
              >
                <span>Buka di Google Maps</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
            <div className="h-[260px] w-full bg-stonebg sm:h-[360px]">
              <iframe
                src={mapsEmbedUrl}
                title={`Peta Lokasi ${storeInfo.storeName}`}
                className="h-full w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      </section>

      {/* Clean Public Footer (Zero Admin / Kasir links) */}
      <footer className="bg-[#111214] text-fg">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-14">
          <div className="grid grid-cols-1 gap-10 border-b border-white/10 pb-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <p className="font-serif text-3xl text-white">{cms.storeName}</p>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-fg-secondary">
                {cms.footerTagline}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-8 lg:col-span-6 lg:pl-12">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-fg-muted">
                  Navigasi
                </p>
                <ul className="mt-3 space-y-2 text-sm text-fg-secondary">
                  <li>
                    <a href="#tentang" className="hover:text-white">
                      Tentang Kami
                    </a>
                  </li>
                  <li>
                    <a href="#menu" className="hover:text-white">
                      Daftar Menu
                    </a>
                  </li>
                  <li>
                    <a href="#kontak" className="hover:text-white">
                      Contact Us
                    </a>
                  </li>
                </ul>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-fg-muted">
                  Jam Buka
                </p>
                <p className="mt-3 text-sm text-fg-secondary">
                  Setiap Hari
                  <br />
                  07:00 – 22:00 WIB
                </p>
              </div>
            </div>
          </div>

          <div className="mt-7 flex flex-col items-start justify-between gap-2 text-xs text-fg-muted sm:flex-row sm:items-center">
            <span>© 2026 Warkop Kita. Semua hak dilindungi.</span>
            <div className="flex items-center gap-4">
              <span>Melayani dengan ramah setiap hari</span>
              <Link
                href="/login"
                className="inline-flex items-center gap-1 text-fg-secondary transition-colors hover:text-white"
              >
                <LogIn className="h-3 w-3" />
                <span>Login</span>
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
