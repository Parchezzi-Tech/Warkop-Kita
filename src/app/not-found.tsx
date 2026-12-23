import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#F5F4F0] text-[#121211] flex flex-col items-center justify-center px-6 text-center">
      <p className="font-mono text-xs uppercase tracking-[0.22em] text-[#7A7872]">
        404 · Halaman Tidak Ditemukan
      </p>
      <h1 className="mt-3 font-serif text-4xl sm:text-5xl tracking-tight text-[#121211]">
        Halaman yang Anda cari belum tersedia.
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-[#575550]">
        Tautan mungkin sudah berpindah atau alamat yang diketik kurang tepat.
        Silakan kembali ke halaman utama Warkop Kita.
      </p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-md bg-[#121211] px-5 py-2.5 text-sm font-medium text-[#F5F4F0] transition-colors hover:bg-[#1C362E]"
        >
          Kembali ke Beranda
        </Link>
      </div>
    </div>
  );
}
