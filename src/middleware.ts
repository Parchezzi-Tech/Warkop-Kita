import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { ADMIN_SESSION_COOKIE, verifyAdminToken } from "@/lib/jwt";

function isOwnerOnlyApi(pathname: string, method: string): boolean {
  if (pathname.startsWith("/api/admin/overview")) return true;
  if (pathname.startsWith("/api/admin/reports")) return true;
  if (pathname.startsWith("/api/admin/users")) return true;

  if (
    (pathname.startsWith("/api/admin/products") ||
      pathname.startsWith("/api/admin/categories")) &&
    method !== "GET"
  ) {
    return true;
  }

  if (pathname.startsWith("/api/admin/expenses") && method === "DELETE") {
    return true;
  }

  return false;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  const session = token ? await verifyAdminToken(token) : null;

  // Already logged in visiting /admin/login -> route by role
  if (pathname === "/admin/login") {
    if (session) {
      const dest = session.role === "ADMIN" ? "/admin" : "/kasir";
      return NextResponse.redirect(new URL(dest, request.url));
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
    if (
      session.role !== "ADMIN" &&
      isOwnerOnlyApi(pathname, request.method.toUpperCase())
    ) {
      return NextResponse.json(
        { error: "Akses ditolak. Fitur ini khusus untuk Pemilik." },
        { status: 403 }
      );
    }
    return NextResponse.next();
  }

  // Protect /kasir and /kasir/* (accessible by both Pemilik & Kasir)
  if (pathname === "/kasir" || pathname.startsWith("/kasir/")) {
    if (!session) {
      const loginUrl = new URL("/admin/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  // Protect /admin and /admin/* (Pemilik only; Kasir redirected to /kasir)
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (!session) {
      const loginUrl = new URL("/admin/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (pathname === "/admin/pos") {
      return NextResponse.redirect(new URL("/kasir", request.url));
    }

    if (session.role !== "ADMIN") {
      return NextResponse.redirect(new URL("/kasir", request.url));
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin",
    "/admin/:path*",
    "/kasir",
    "/kasir/:path*",
    "/api/admin/:path*",
  ],
};
