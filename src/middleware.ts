import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { ADMIN_SESSION_COOKIE, verifyAdminToken } from "@/lib/jwt";

// Halaman khusus Admin Sistem (CMS Website, Lokasi/Kontak, Log Sistem, Kelola Akun, Backup)
function isSystemAdminOnlyPage(pathname: string): boolean {
  return (
    pathname.startsWith("/admin/cms") ||
    pathname.startsWith("/admin/settings") ||
    pathname.startsWith("/admin/system-logs") ||
    pathname.startsWith("/admin/backup") ||
    pathname.startsWith("/admin/users")
  );
}

// API khusus Admin Sistem (CMS, Pengaturan Lokasi, Akun Karyawan, Backup)
function isSystemAdminOnlyApi(pathname: string): boolean {
  return (
    pathname.startsWith("/api/admin/cms") ||
    pathname.startsWith("/api/admin/settings") ||
    pathname.startsWith("/api/admin/backup") ||
    pathname.startsWith("/api/admin/users")
  );
}

// API yang boleh diakses BARISTA (hanya baca antrean & ubah status seduh, tanpa data keuangan)
function isBaristaAllowedApi(pathname: string, method: string): boolean {
  if (pathname === "/api/admin/orders" && method === "GET") return true;
  if (
    /^\/api\/admin\/orders\/[^/]+$/.test(pathname) &&
    (method === "GET" || method === "PATCH")
  ) {
    return true;
  }
  return false;
}

// API khusus Pemilik & Admin Sistem (tidak boleh diakses Kasir/Barista)
function isManagementApi(pathname: string, method: string): boolean {
  if (pathname.startsWith("/api/admin/overview")) return true;
  if (pathname.startsWith("/api/admin/reports")) return true;
  if (pathname.startsWith("/api/admin/audit")) return true;
  if (pathname.startsWith("/api/admin/messages")) return true;
  if (pathname.startsWith("/api/admin/upload")) return true;

  if (
    (pathname.startsWith("/api/admin/products") ||
      pathname.startsWith("/api/admin/categories") ||
      pathname.startsWith("/api/admin/bundles") ||
      pathname.startsWith("/api/admin/promos")) &&
    method !== "GET"
  ) {
    return true;
  }

  if (pathname.startsWith("/api/admin/customers") && method === "DELETE") {
    return true;
  }

  if (pathname.startsWith("/api/admin/expenses") && method === "DELETE") {
    return true;
  }

  return false;
}

function isManagementRole(role: string): boolean {
  return role === "ADMIN" || role === "OWNER";
}

function defaultHomeForRole(role: string): string {
  if (isManagementRole(role)) return "/admin";
  if (role === "BARISTA") return "/dapur";
  return "/kasir";
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  const session = token ? await verifyAdminToken(token) : null;

  // Already logged in visiting /login or /admin/login -> route by role
  if (pathname === "/login" || pathname === "/admin/login") {
    if (session) {
      return NextResponse.redirect(
        new URL(defaultHomeForRole(session.role), request.url)
      );
    }
    if (pathname === "/admin/login") {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    return NextResponse.next();
  }

  // Protect /api/admin/*
  if (pathname.startsWith("/api/admin")) {
    if (!session) {
      return NextResponse.json(
        { error: "Sesi berakhir. Silakan masuk kembali." },
        { status: 401 }
      );
    }

    if (isSystemAdminOnlyApi(pathname) && session.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Akses ditolak. Fitur ini khusus Admin Sistem." },
        { status: 403 }
      );
    }

    // BARISTA hanya boleh mengakses antrean dapur, bukan keuangan/kasir/pelanggan
    if (
      session.role === "BARISTA" &&
      !isBaristaAllowedApi(pathname, request.method.toUpperCase())
    ) {
      return NextResponse.json(
        { error: "Akses ditolak. Akun Barista hanya dapat mengakses Layar Dapur." },
        { status: 403 }
      );
    }

    if (
      !isManagementRole(session.role) &&
      isManagementApi(pathname, request.method.toUpperCase())
    ) {
      return NextResponse.json(
        { error: "Akses ditolak. Fitur ini khusus Pemilik atau Admin." },
        { status: 403 }
      );
    }

    return NextResponse.next();
  }

  // Protect /dapur (Kitchen Display System - accessible by BARISTA, CASHIER, OWNER, ADMIN)
  if (pathname === "/dapur" || pathname.startsWith("/dapur/")) {
    if (!session) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  // Protect /kasir and /kasir/* (accessible by ADMIN, OWNER, CASHIER; BARISTA redirected to /dapur)
  if (pathname === "/kasir" || pathname.startsWith("/kasir/")) {
    if (!session) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
    if (session.role === "BARISTA") {
      return NextResponse.redirect(new URL("/dapur", request.url));
    }
    return NextResponse.next();
  }

  // Protect /admin and /admin/*
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (!session) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (pathname === "/admin/pos") {
      return NextResponse.redirect(new URL("/kasir", request.url));
    }

    // Kasir & Barista diarahkan ke halaman tugas masing-masing
    if (!isManagementRole(session.role)) {
      return NextResponse.redirect(
        new URL(defaultHomeForRole(session.role), request.url)
      );
    }

    // Pemilik (OWNER) diarahkan kembali ke /admin bila mengakses halaman khusus Admin Sistem
    if (isSystemAdminOnlyPage(pathname) && session.role !== "ADMIN") {
      return NextResponse.redirect(new URL("/admin", request.url));
    }

    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/login",
    "/admin",
    "/admin/:path*",
    "/kasir",
    "/kasir/:path*",
    "/dapur",
    "/dapur/:path*",
    "/api/admin/:path*",
  ],
};
