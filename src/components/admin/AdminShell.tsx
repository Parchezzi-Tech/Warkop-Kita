"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowUpRight,
  BarChart3,
  Bell,
  BellOff,
  ClipboardList,
  Coffee,
  Home,
  LogOut,
  Menu,
  Receipt,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { playNewOrderChime } from "@/lib/sound";

interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

const NAV_ITEMS = [
  { href: "/admin", label: "Beranda", icon: Home, exact: true },
  {
    href: "/admin/orders",
    label: "Daftar Pesanan",
    icon: ClipboardList,
    exact: false,
  },
  {
    href: "/admin/products",
    label: "Menu & Stok",
    icon: Coffee,
    exact: false,
  },
  {
    href: "/admin/finance",
    label: "Pengeluaran & Tutup Kasir",
    icon: Wallet,
    exact: false,
  },
  {
    href: "/admin/reports",
    label: "Laporan & Menu Terlaris",
    icon: BarChart3,
    exact: false,
  },
  {
    href: "/admin/users",
    label: "Akun Karyawan",
    icon: Users,
    exact: false,
  },
];

function getPageTitle(pathname: string): string {
  if (pathname === "/admin") return "Beranda";
  if (pathname.startsWith("/admin/orders")) return "Daftar Pesanan";
  if (pathname.startsWith("/admin/products")) return "Menu & Stok";
  if (pathname.startsWith("/admin/finance")) return "Pengeluaran & Tutup Kasir";
  if (pathname.startsWith("/admin/reports")) return "Laporan & Menu Terlaris";
  if (pathname.startsWith("/admin/users")) return "Akun Karyawan";
  return "Pengelola";
}

export default function AdminShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [user, setUser] = useState<AdminUser | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  // Realtime new-order notification across entire Owner Dashboard
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [activeOrderCount, setActiveOrderCount] = useState(0);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const knownIdsRef = useRef<Set<string> | null>(null);

  const isLoginPage = pathname === "/admin/login";

  useEffect(() => {
    if (isLoginPage) return;
    let active = true;
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.user) {
          setUser(data.user);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isLoginPage]);

  useEffect(() => {
    if (isLoginPage) return;

    let cancelled = false;
    const pollActive = async () => {
      try {
        const res = await fetch("/api/admin/orders?activeOnly=true&limit=40", {
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        const list: Array<{ id: string; customerName: string; orderCode: string }> =
          data.orders || [];
        setActiveOrderCount(list.length);

        if (knownIdsRef.current === null) {
          knownIdsRef.current = new Set(list.map((o) => o.id));
        } else {
          const fresh = list.filter((o) => !knownIdsRef.current!.has(o.id));
          if (fresh.length > 0) {
            for (const o of fresh) knownIdsRef.current.add(o.id);
            if (soundEnabled) playNewOrderChime();
            setToastMsg(
              `Pesanan baru masuk: ${fresh[0].customerName} (${fresh[0].orderCode})`
            );
            setTimeout(() => setToastMsg(null), 7000);
          }
        }
      } catch {
        // ignore transient network errors
      }
    };

    pollActive();
    const timer = setInterval(pollActive, 10000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [isLoginPage, soundEnabled]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  if (isLoginPage) {
    return <>{children}</>;
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/admin/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  function isActive(href: string, exact: boolean) {
    return exact ? pathname === href : pathname.startsWith(href);
  }

  const pageTitle = getPageTitle(pathname);

  return (
    <div className="admin-theme min-h-screen bg-canvas text-fg flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-line bg-surface z-40">
        <div className="flex h-14 items-center border-b border-line px-4">
          <Link href="/admin" className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-fg font-serif text-base font-medium text-canvas">
              W
            </span>
            <div className="leading-tight">
              <span className="block text-sm font-semibold tracking-tight text-fg">
                Warkop Kita
              </span>
              <span className="block text-[11px] text-fg-muted">
                Dashboard Pemilik
              </span>
            </div>
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4">
          <p className="px-2.5 pb-2 text-[11px] font-medium text-fg-muted">
            Pengelolaan
          </p>
          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href, item.exact);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "bg-surface-elevated text-fg"
                      : "text-fg-secondary hover:bg-surface-elevated/60 hover:text-fg"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 ${
                        active ? "text-fg" : "text-fg-muted"
                      }`}
                      strokeWidth={1.75}
                    />
                    <span>{item.label}</span>
                  </span>
                  {item.href === "/admin/orders" && activeOrderCount > 0 && (
                    <span className="rounded bg-fg px-1.5 py-0.5 font-mono text-[10px] font-bold text-canvas">
                      {activeOrderCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="mt-6 space-y-1 border-t border-line pt-4">
            <p className="px-2.5 pb-1 text-[11px] font-medium text-fg-muted">
              Akses Cepat
            </p>
            <Link
              href="/kasir"
              className="flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium text-fg-secondary transition-colors hover:bg-surface-elevated/60 hover:text-fg"
            >
              <span className="flex items-center gap-2.5">
                <Receipt className="h-4 w-4 text-fg-muted" />
                <span>Halaman Khusus Kasir</span>
              </span>
              <ArrowUpRight className="h-3.5 w-3.5 text-fg-muted" />
            </Link>
            <Link
              href="/"
              className="flex items-center justify-between rounded-md px-3 py-2 text-sm text-fg-secondary transition-colors hover:bg-surface-elevated/60 hover:text-fg"
            >
              <span>Halaman Depan</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-fg-muted" />
            </Link>
          </div>
        </div>

        {/* Account Footer */}
        <div className="border-t border-line p-3">
          <div className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5">
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-fg">
                {user?.name || "Pemilik Warkop Kita"}
              </p>
              <p className="truncate text-[11px] text-fg-muted">
                {user?.email || "admin@coffeeshop.com"}
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              title="Keluar"
              className="shrink-0 rounded-md p-1.5 text-fg-muted transition-colors hover:bg-surface-elevated hover:text-rose-400 disabled:opacity-40"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 flex w-64 max-w-[82vw] flex-col border-r border-line bg-surface p-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <span className="text-sm font-semibold text-fg">Warkop Kita</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-md p-1 text-fg-muted hover:text-fg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="mt-3 flex-1 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href, item.exact);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium ${
                      active
                        ? "bg-surface-elevated text-fg"
                        : "text-fg-secondary hover:bg-surface-elevated/60 hover:text-fg"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
              <Link
                href="/kasir"
                className="flex items-center justify-between rounded-md px-3 py-2 text-sm text-fg-secondary hover:text-fg"
              >
                <span>Buka Halaman Kasir</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </nav>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="admin-btn-danger mt-4 w-full py-2"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-canvas/95 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-md border border-line bg-surface p-1.5 text-fg-secondary lg:hidden"
              aria-label="Buka menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="text-sm font-medium text-fg">{pageTitle}</span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSoundEnabled((p) => !p)}
              title="Bunyi notifikasi pesanan baru"
              className="admin-btn-secondary p-1.5"
            >
              {soundEnabled ? (
                <Bell className="h-4 w-4 text-fg" />
              ) : (
                <BellOff className="h-4 w-4 text-fg-muted" />
              )}
            </button>
            <Link
              href="/kasir"
              className="admin-btn-primary py-1.5 text-xs"
            >
              <Receipt className="h-3.5 w-3.5" />
              <span>Buka Kasir</span>
            </Link>
          </div>
        </header>

        {/* Realtime New Order Toast */}
        {toastMsg && (
          <div className="fixed right-5 top-16 z-50 flex items-center gap-3 rounded-lg border border-emerald-500/40 bg-surface-elevated px-4 py-3 text-xs text-fg shadow-xl">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
            <span>{toastMsg}</span>
            <Link
              href="/admin/orders"
              onClick={() => setToastMsg(null)}
              className="font-semibold underline"
            >
              Tindak Sekarang
            </Link>
            <button
              type="button"
              onClick={() => setToastMsg(null)}
              className="text-fg-muted hover:text-fg"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <main className="flex-1">
          <div className="mx-auto w-full max-w-[1520px] px-4 py-6 sm:px-6">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
