"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import CoffeeScene from "@/components/3d/CoffeeScene";
import { formatIDR } from "@/lib/format";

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

const HIGHLIGHTS = [
  {
    index: "01",
    label: "RACIKAN PILIHAN",
    title: "Biji kopi segar pilihan setiap hari",
    body: "Kami memilih biji kopi Nusantara dan racikan favorit pelanggan agar setiap cangkir selalu punya rasa yang konsisten dan nikmat.",
  },
  {
    index: "02",
    label: "LAYANAN CEPAT",
    title: "Pemesanan rapi dan tanpa antre panjang",
    body: "Pesanan langsung tercatat rapi dari kasir ke dapur sehingga minuman dan camilan Anda segera dibuat tanpa ada catatan yang terlewat.",
  },
  {
    index: "03",
    label: "TEMPAT NYAMAN",
    title: "Cocok untuk kerja, santai, dan berkumpul",
    body: "Ruang yang bersih, suasana tenang, harga bersahabat, dan jam buka panjang dari pagi hingga malam hari.",
  },
];

export default function CompanyProfileClient({
  products,
}: {
  products: ComproProduct[];
}) {
  const rootRef = useRef<HTMLDivElement>(null);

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

  return (
    <div ref={rootRef} className="min-h-screen bg-stonebg text-ink">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-hairline bg-stonebg/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <Link href="/" className="flex items-baseline gap-2.5 text-ink">
            <span className="font-serif text-2xl tracking-tight">
              Warkop Kita
            </span>
            <span className="hidden text-xs text-ink-muted sm:inline">
              Kopi & Ruang Kumpul
            </span>
          </Link>

          <nav className="hidden items-center gap-8 text-sm font-medium text-ink-secondary md:flex">
            <a href="#tentang" className="transition-colors hover:text-ink">
              Tentang Kami
            </a>
            <a href="#menu" className="transition-colors hover:text-ink">
              Daftar Menu
            </a>
            <a href="#lokasi" className="transition-colors hover:text-ink">
              Lokasi & Jam Buka
            </a>
          </nav>

          <Link
            href="/admin/login"
            className="inline-flex items-center gap-1.5 rounded-md bg-ink px-4 py-2 text-xs font-medium text-stonebg transition-colors hover:bg-ink/85"
          >
            <span>Masuk Pengelola</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </header>

      {/* Split Hero */}
      <section className="border-b border-hairline">
        <div className="mx-auto grid max-w-7xl grid-cols-1 lg:grid-cols-12">
          <div className="flex flex-col justify-between px-6 py-14 sm:py-20 lg:col-span-6 lg:border-r lg:border-hairline lg:pr-12">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-ink-muted hero-reveal">
                Selamat Datang di Warkop Kita
              </p>

              <h1 className="hero-reveal mt-5 font-serif text-5xl leading-[1.06] tracking-tight text-ink sm:text-6xl">
                Kopi hangat, suasana nyaman,{" "}
                <span className="italic text-pine">selalu siap melayani.</span>
              </h1>

              <p className="hero-reveal mt-5 max-w-md text-sm leading-relaxed text-ink-secondary sm:text-base">
                Nikmati seduhan kopi pilihan dan camilan hangat di tempat yang
                nyaman untuk bekerja, bersantai, maupun berkumpul bersama teman.
              </p>

              <div className="hero-reveal mt-8 flex flex-wrap items-center gap-3">
                <a
                  href="#menu"
                  className="inline-flex items-center gap-2 rounded-md bg-ink px-5 py-3 text-sm font-medium text-stonebg transition-colors hover:bg-ink/85"
                >
                  <span>Lihat Daftar Menu</span>
                  <ArrowRight className="h-4 w-4" />
                </a>
                <Link
                  href="/kasir"
                  className="inline-flex items-center gap-2 rounded-md border border-ink/20 bg-paper px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-ink"
                >
                  <span>Buka Kasir</span>
                </Link>
              </div>
            </div>

            <div className="hero-reveal mt-12 grid grid-cols-3 gap-6 border-t border-hairline pt-6">
              <div>
                <p className="text-xs text-ink-muted">Jam Buka</p>
                <p className="mt-1 font-mono text-sm font-medium text-ink">
                  07:00 – 22:00
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Pilihan Menu</p>
                <p className="mt-1 text-sm font-semibold text-ink">
                  {products.length} Menu Siap
                </p>
              </div>
              <div>
                <p className="text-xs text-ink-muted">Layanan</p>
                <p className="mt-1 text-sm font-semibold text-ink">
                  Makan & Bungkus
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-stretch p-6 lg:col-span-6 lg:p-8">
            <div className="w-full overflow-hidden rounded-lg border border-hairline">
              <CoffeeScene className="h-full min-h-[420px] lg:min-h-[580px]" />
            </div>
          </div>
        </div>
      </section>

      {/* Section 01: Tentang Kami */}
      <section id="tentang" className="border-b border-hairline">
        <div className="mx-auto max-w-7xl px-6 py-20">
          <div className="scroll-reveal flex flex-col justify-between gap-4 pb-12 md:flex-row md:items-end">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-ink-muted">
                Kenapa Warkop Kita
              </p>
              <h2 className="mt-2 font-serif text-4xl tracking-tight text-ink sm:text-5xl">
                Sederhana, hangat, dan selalu konsisten.
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-ink-secondary">
              Kami menjaga kualitas setiap seduhan sambil memastikan pelayanan
              tetap cepat dan ramah.
            </p>
          </div>

          <div className="grid grid-cols-1 border-t border-hairline md:grid-cols-3 md:divide-x md:divide-hairline">
            {HIGHLIGHTS.map((item) => (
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
        <div className="mx-auto max-w-7xl px-6 py-20">
          <div className="scroll-reveal flex flex-col justify-between gap-4 border-b border-hairline pb-10 md:flex-row md:items-end">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-ink-muted">
                Menu Hari Ini
              </p>
              <h2 className="mt-2 font-serif text-4xl tracking-tight text-ink sm:text-5xl">
                Kopi & Camilan Pilihan
              </h2>
            </div>
            <p className="text-sm text-ink-secondary">
              Ketersediaan menu diperbarui otomatis setiap ada pesanan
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
                  className={`scroll-reveal group flex gap-5 border-b border-hairline py-7 ${
                    idx % 2 === 0 ? "md:border-r md:pr-10" : "md:pl-10"
                  }`}
                >
                  <div className="h-24 w-24 shrink-0 overflow-hidden rounded-md bg-stonebg sm:h-28 sm:w-28">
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
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-xs text-ink-muted">
                            {item.categoryName}
                          </p>
                          <h3 className="mt-0.5 font-serif text-2xl leading-snug text-ink">
                            {item.name}
                          </h3>
                        </div>
                        <p className="shrink-0 font-mono text-sm font-semibold tabular-nums text-ink">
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

      {/* Footer: Lokasi & Akses Pengelola */}
      <footer id="lokasi" className="bg-[#111214] text-fg">
        <div className="mx-auto max-w-7xl px-6 py-16">
          <div className="scroll-reveal grid grid-cols-1 gap-10 border-b border-white/10 pb-12 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-fg-muted">
                Kunjungi Kami
              </p>
              <h2 className="mt-3 font-serif text-4xl leading-tight text-white">
                Mampir ke Warkop Kita kapan saja Anda butuh kopi yang pas.
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:col-span-6 lg:pl-12">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-fg-muted">
                  Jam Buka
                </p>
                <p className="mt-2 text-sm leading-relaxed text-fg-secondary">
                  Setiap Hari: 07:00 – 22:00 WIB
                </p>
                <p className="mt-3 text-xs text-fg-muted">
                  Tersedia area duduk nyaman & layanan bungkus.
                </p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-fg-muted">
                  Untuk Staff & Pengelola
                </p>
                <div className="mt-3 flex flex-wrap gap-2.5">
                  <Link
                    href="/admin/login"
                    className="inline-flex items-center gap-1.5 rounded-md bg-white px-4 py-2 text-xs font-medium text-[#111214] transition hover:bg-white/90"
                  >
                    <span>Masuk Admin</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                  <Link
                    href="/kasir"
                    className="inline-flex items-center gap-1.5 rounded-md border border-white/20 px-4 py-2 text-xs font-medium text-white transition hover:border-white/50"
                  >
                    <span>Buka Kasir</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-start justify-between gap-3 text-xs text-fg-muted sm:flex-row sm:items-center">
            <span>© 2026 Warkop Kita. Semua hak dilindungi.</span>
            <span>Melayani dengan ramah setiap hari</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
