"use client";

import React, { useEffect } from "react";
import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[Warkop Kita Error Boundary]", error);
  }, [error]);

  return (
    <div className="min-h-screen bg-[#F5F4F0] text-[#121211] flex flex-col items-center justify-center px-6 text-center">
      <p className="font-mono text-xs uppercase tracking-[0.22em] text-[#7A7872]">
        Terjadi Gangguan Sementara
      </p>
      <h1 className="mt-3 font-serif text-3xl sm:text-4xl tracking-tight text-[#121211]">
        Maaf, halaman tidak dapat dimuat saat ini.
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-[#575550]">
        Silakan muat ulang halaman atau kembali ke halaman utama. Data transaksi
        Anda tetap aman tersimpan.
      </p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="inline-flex items-center justify-center rounded-md bg-[#121211] px-5 py-2.5 text-sm font-medium text-[#F5F4F0] transition-colors hover:bg-[#1C362E]"
        >
          Coba Muat Ulang
        </button>
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-md border border-[#D4D1C8] bg-white px-5 py-2.5 text-sm font-medium text-[#121211] transition-colors hover:bg-[#ECEAE3]"
        >
          Kembali ke Beranda
        </Link>
      </div>
    </div>
  );
}
