"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, Loader2 } from "lucide-react";

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next");

  const [email, setEmail] = useState("admin@coffeeshop.com");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Email atau kata sandi salah.");
        return;
      }

      const role = data.user?.role;
      let target = role === "ADMIN" ? "/admin" : "/kasir";
      if (nextPath && role === "ADMIN" && (nextPath.startsWith("/admin") || nextPath.startsWith("/kasir"))) {
        target = nextPath;
      } else if (nextPath && role !== "ADMIN" && nextPath.startsWith("/kasir")) {
        target = nextPath;
      }

      router.push(target);
      router.refresh();
    } catch {
      setError("Tidak bisa terhubung saat ini. Coba lagi sebentar.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="admin-theme min-h-screen bg-canvas text-fg flex flex-col justify-between px-4 py-8">
      <div className="mx-auto w-full max-w-5xl">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs text-fg-secondary transition-colors hover:text-fg"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Kembali ke Halaman Depan</span>
        </Link>
      </div>

      <div className="mx-auto w-full max-w-sm">
        <div className="mb-7">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-fg font-serif text-xl font-medium text-canvas">
            W
          </div>
          <h1 className="mt-5 text-2xl font-semibold tracking-tight text-fg">
            Masuk — Warkop Kita
          </h1>
          <p className="mt-1.5 text-sm text-fg-secondary">
            Pemilik masuk ke Dashboard, sedangkan Kasir otomatis diarahkan ke
            halaman Kasir.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-md border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="admin-email"
              className="mb-1.5 block text-xs font-medium text-fg-secondary"
            >
              Email
            </label>
            <input
              id="admin-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@coffeeshop.com"
              className="admin-input py-2.5"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="mb-1.5 block text-xs font-medium text-fg-secondary"
            >
              Kata Sandi
            </label>
            <div className="relative">
              <input
                id="admin-password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi"
                className="admin-input py-2.5 pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-fg-muted hover:text-fg"
                aria-label="Lihat kata sandi"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="admin-btn-primary w-full py-2.5"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Memeriksa...</span>
              </>
            ) : (
              <span>Masuk</span>
            )}
          </button>
        </form>

        <div className="mt-6 space-y-1.5 rounded-md border border-line bg-surface p-3.5 text-xs text-fg-muted">
          <p className="font-medium text-fg-secondary">Akun percobaan:</p>
          <p className="font-mono text-[11px]">
            Pemilik: admin@coffeeshop.com / Admin123!
          </p>
          <p className="font-mono text-[11px]">
            Kasir: kasir@warkopkita.com / Kasir123!
          </p>
        </div>
      </div>

      <div className="mx-auto w-full max-w-5xl text-center text-xs text-fg-muted">
        Warkop Kita · Operasional Kasir &amp; Pemilik
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="admin-theme min-h-screen bg-canvas flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-fg-secondary" />
        </div>
      }
    >
      <AdminLoginForm />
    </Suspense>
  );
}
