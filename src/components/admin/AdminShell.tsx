"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Award,
  BarChart3,
  Bell,
  BellOff,
  ChefHat,
  ClipboardCheck,
  ClipboardList,
  Coffee,
  Database,
  FileEdit,
  Home,
  LogOut,
  Mail,
  MapPin,
  Menu,
  Package,
  Receipt,
  Shield,
  Terminal,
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

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  exact?: boolean;
  externalFeel?: boolean;
}

interface NavCategory {
  id: string;
  title: string;
  adminOnly?: boolean;
  items: NavItem[];
}

const NAV_CATEGORIES: NavCategory[] = [
  {
    id: "operasional",
    title: "Operasional",
    items: [
      { href: "/admin", label: "Beranda", icon: Home, exact: true },
      { href: "/admin/orders", label: "Daftar Pesanan", icon: ClipboardList },
      { href: "/admin/messages", label: "Kotak Masuk", icon: Mail },
      { href: "/admin/products", label: "Menu & Stok", icon: Coffee },
      { href: "/admin/promos", label: "Paket & Promo", icon: Package },
      { href: "/admin/customers", label: "Pelanggan Tetap", icon: Award },
      {
        href: "/kasir",
        label: "Halaman Khusus Kasir",
        icon: Receipt,
        externalFeel: true,
      },
      {
        href: "/dapur",
        label: "Layar Dapur / Barista",
        icon: ChefHat,
        externalFeel: true,
      },
    ],
  },
  {
    id: "keuangan",
    title: "Keuangan & Laporan",
    items: [
      {
        href: "/admin/finance",
        label: "Pengeluaran & Tutup Kasir",
        icon: Wallet,
      },
      {
        href: "/admin/reports",
        label: "Laporan & Menu Terlaris",
        icon: BarChart3,
      },
      {
        href: "/admin/audit",
        label: "Catatan Aktivitas",
        icon: ClipboardCheck,
      },
    ],
  },
  {
    id: "cms",
    title: "Website & CMS",
    adminOnly: true,
    items: [
      { href: "/admin/cms", label: "Konten Website (CMS)", icon: FileEdit },
      { href: "/admin/settings", label: "Lokasi Maps & Kontak", icon: MapPin },
      { href: "/admin/system-logs", label: "Log Sistem", icon: Terminal },
    ],
  },
  {
    id: "sistem",
    title: "Pengaturan Sistem",
    adminOnly: true,
    items: [
      { href: "/admin/users", label: "Akun & Hak Akses", icon: Users },
      { href: "/admin/backup", label: "Backup & Sistem", icon: Database },
    ],
  },
];

function getPageBreadcrumb(pathname: string): { category: string; title: string } {
  if (pathname === "/admin")
    return { category: "Operasional", title: "Beranda" };
  if (pathname.startsWith("/admin/orders"))
    return { category: "Operasional", title: "Daftar Pesanan" };
  if (pathname.startsWith("/admin/messages"))
    return { category: "Operasional", title: "Kotak Masuk" };
  if (pathname.startsWith("/admin/products"))
    return { category: "Operasional", title: "Menu & Stok" };
  if (pathname.startsWith("/admin/promos"))
    return { category: "Operasional", title: "Paket & Promo" };
  if (pathname.startsWith("/admin/customers"))
    return { category: "Operasional", title: "Pelanggan Tetap" };
  if (pathname.startsWith("/admin/finance"))
    return { category: "Keuangan & Laporan", title: "Pengeluaran & Tutup Kasir" };
  if (pathname.startsWith("/admin/reports"))
    return { category: "Keuangan & Laporan", title: "Laporan & Menu Terlaris" };
  if (pathname.startsWith("/admin/audit"))
    return { category: "Keuangan & Laporan", title: "Catatan Aktivitas" };
  if (pathname.startsWith("/admin/cms"))
    return { category: "Website & CMS", title: "Konten Website (CMS)" };
  if (pathname.startsWith("/admin/settings"))
    return { category: "Website & CMS", title: "Lokasi Maps & Kontak" };
  if (pathname.startsWith("/admin/system-logs"))
    return { category: "Website & CMS", title: "Log Sistem" };
  if (pathname.startsWith("/admin/users"))
    return { category: "Pengaturan Sistem", title: "Akun & Hak Akses" };
  if (pathname.startsWith("/admin/backup"))
    return { category: "Pengaturan Sistem", title: "Backup & Sistem" };
  return { category: "Panel", title: "Pengelola" };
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

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [activeOrderCount, setActiveOrderCount] = useState(0);
  const [unreadMsgCount, setUnreadMsgCount] = useState(0);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const knownIdsRef = useRef<Set<string> | null>(null);

  const isLoginPage = pathname === "/admin/login";

  useEffect(() => {
    if (isLoginPage) return;
    let active = true;
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.user) setUser(data.user);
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
        const [res, msgRes] = await Promise.all([
          fetch("/api/admin/orders?activeOnly=true&limit=40", {
            cache: "no-store",
          }),
          fetch("/api/admin/messages?status=UNREAD", { cache: "no-store" }),
        ]);
        if (msgRes.ok && !cancelled) {
          const msgData = await msgRes.json();
          setUnreadMsgCount(msgData.counts?.UNREAD ?? 0);
        }
        if (!res.ok || cancelled) return;
        const data = await res.json();
        const list: Array<{
          id: string;
          customerName: string;
          orderCode: string;
        }> = data.orders || [];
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

  const isSystemAdmin = user?.role === "ADMIN";
  const visibleCategories = NAV_CATEGORIES.filter(
    (cat) => !cat.adminOnly || isSystemAdmin
  );

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  function isActive(item: NavItem) {
    if (item.externalFeel) return false;
    return item.exact ? pathname === item.href : pathname.startsWith(item.href);
  }

  const breadcrumb = getPageBreadcrumb(pathname);

  function renderNavGroups() {
    return (
      <div className="space-y-5">
        {visibleCategories.map((cat, idx) => (
          <div
            key={cat.id}
            className={idx > 0 ? "border-t border-line pt-4" : ""}
          >
            <div className="mb-2 flex items-center justify-between px-2.5">
              <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-fg-muted">
                {cat.title}
              </p>
              {cat.adminOnly && (
                <span className="inline-flex items-center gap-1 rounded bg-surface-elevated px-1.5 py-0.5 font-mono text-[9px] uppercase text-fg-muted">
                  <Shield className="h-2.5 w-2.5" />
                  Admin
                </span>
              )}
            </div>
            <nav className="space-y-0.5">
              {cat.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center justify-between rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors ${
                      active
                        ? "bg-surface-elevated text-fg"
                        : "text-fg-secondary hover:bg-surface-elevated/60 hover:text-fg"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? "text-fg" : "text-fg-muted"
                        }`}
                        strokeWidth={1.75}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.href === "/admin/orders" && activeOrderCount > 0 && (
                      <span className="rounded bg-fg px-1.5 py-0.5 font-mono text-[10px] font-bold text-canvas">
                        {activeOrderCount}
                      </span>
                    )}
                    {item.href === "/admin/messages" && unreadMsgCount > 0 && (
                      <span className="rounded bg-amber-400 px-1.5 py-0.5 font-mono text-[10px] font-bold text-canvas">
                        {unreadMsgCount}
                      </span>
                    )}
                    {item.externalFeel && (
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-fg-muted" />
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>
        ))}

        <div className="border-t border-line pt-4">
          <Link
            href="/"
            className="flex items-center justify-between rounded-md px-2.5 py-2 text-[13px] text-fg-secondary transition-colors hover:bg-surface-elevated/60 hover:text-fg"
          >
            <span>Lihat Website Utama</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-fg-muted" />
          </Link>
        </div>
      </div>
    );
  }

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
                {isSystemAdmin ? "Panel Admin & CMS" : "Panel Pemilik"}
              </span>
            </div>
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4">
          {renderNavGroups()}
        </div>

        {/* Account Footer */}
        <div className="border-t border-line p-3">
          <div className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5">
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-fg">
                {user?.name || "Pengelola"}
              </p>
              <p className="truncate text-[11px] text-fg-muted">
                {user?.role === "ADMIN"
                  ? "Admin Sistem"
                  : user?.role === "OWNER"
                    ? "Pemilik Warkop"
                    : user?.email || ""}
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
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-line bg-surface p-4">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <div>
                <span className="block text-sm font-semibold text-fg">
                  Warkop Kita
                </span>
                <span className="text-[11px] text-fg-muted">
                  {isSystemAdmin ? "Panel Admin & CMS" : "Panel Pemilik"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-md p-1 text-fg-muted hover:text-fg"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 flex-1 overflow-y-auto">
              {renderNavGroups()}
            </div>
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
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-line bg-canvas/95 px-4 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <Link
              href="/admin"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-fg font-serif text-base font-medium text-canvas lg:hidden"
            >
              W
            </Link>
            <div className="flex min-w-0 items-center gap-2 text-xs">
              <span className="hidden shrink-0 text-fg-muted sm:inline">
                {breadcrumb.category}
              </span>
              <span className="hidden shrink-0 text-fg-muted sm:inline">/</span>
              <span className="truncate text-sm font-semibold text-fg lg:font-medium">
                {breadcrumb.title}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setSoundEnabled((p) => !p)}
              title="Bunyi notifikasi pesanan baru"
              className="admin-btn-secondary p-2 sm:p-1.5"
            >
              {soundEnabled ? (
                <Bell className="h-4 w-4 text-fg" />
              ) : (
                <BellOff className="h-4 w-4 text-fg-muted" />
              )}
            </button>
            <Link
              href="/kasir"
              className="admin-btn-primary hidden py-1.5 text-xs lg:inline-flex"
            >
              <Receipt className="h-3.5 w-3.5" />
              <span>Buka Kasir</span>
            </Link>
          </div>
        </header>

        {/* Realtime New Order Toast */}
        {toastMsg && (
          <div className="fixed left-3 right-3 top-16 z-50 flex items-center justify-between gap-3 rounded-lg border border-emerald-500/40 bg-surface-elevated px-4 py-3 text-xs text-fg shadow-xl sm:left-auto sm:right-5 sm:max-w-md">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400 animate-ping" />
              <span className="truncate">{toastMsg}</span>
            </div>
            <div className="flex shrink-0 items-center gap-2.5">
              <Link
                href="/admin/orders"
                onClick={() => setToastMsg(null)}
                className="font-semibold underline"
              >
                Tindak
              </Link>
              <button
                type="button"
                onClick={() => setToastMsg(null)}
                className="text-fg-muted hover:text-fg"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 overflow-x-hidden">
          <div className="mx-auto w-full max-w-[1520px] px-3 py-5 pb-24 sm:px-6 sm:py-6 lg:pb-6">
            {children}
          </div>
        </main>

        {/* Native-Style Mobile Bottom Navigation Bar (< lg) */}
        <nav
          aria-label="Navigasi Dashboard Mobile"
          className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line-strong bg-surface/95 backdrop-blur-md lg:hidden"
          style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        >
          <div className="grid grid-cols-5">
            <Link
              href="/admin"
              className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-medium transition-colors ${
                pathname === "/admin"
                  ? "text-fg"
                  : "text-fg-muted hover:text-fg-secondary"
              }`}
            >
              <Home className="h-5 w-5" />
              <span>Beranda</span>
            </Link>

            <Link
              href="/admin/orders"
              className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-medium transition-colors ${
                pathname.startsWith("/admin/orders")
                  ? "text-fg"
                  : "text-fg-muted hover:text-fg-secondary"
              }`}
            >
              <div className="relative">
                <ClipboardList className="h-5 w-5" />
                {activeOrderCount > 0 && (
                  <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-fg px-1 font-mono text-[9px] font-bold text-canvas">
                    {activeOrderCount}
                  </span>
                )}
              </div>
              <span>Pesanan</span>
            </Link>

            <Link
              href="/kasir"
              className="flex flex-col items-center justify-center gap-1 py-2 text-[10px] font-semibold text-fg"
            >
              <span className="flex h-7 w-10 items-center justify-center rounded-lg bg-fg text-canvas">
                <Receipt className="h-4 w-4" />
              </span>
              <span>Kasir</span>
            </Link>

            <Link
              href="/admin/reports"
              className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-medium transition-colors ${
                pathname.startsWith("/admin/reports")
                  ? "text-fg"
                  : "text-fg-muted hover:text-fg-secondary"
              }`}
            >
              <BarChart3 className="h-5 w-5" />
              <span>Laporan</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-medium transition-colors ${
                mobileOpen ? "text-fg" : "text-fg-muted hover:text-fg-secondary"
              }`}
            >
              <div className="relative">
                <Menu className="h-5 w-5" />
                {unreadMsgCount > 0 && (
                  <span className="absolute -right-1.5 -top-1 h-2.5 w-2.5 rounded-full bg-amber-400" />
                )}
              </div>
              <span>Menu</span>
            </button>
          </div>
        </nav>
      </div>
    </div>
  );
}
