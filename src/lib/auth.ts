import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import {
  ADMIN_SESSION_COOKIE,
  AdminSessionPayload,
  signAdminToken,
  verifyAdminToken,
} from "./jwt";

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function getAdminSession(): Promise<AdminSessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  if (!token) return null;
  const payload = await verifyAdminToken(token);
  if (!payload) return null;

  // Pastikan akun masih aktif di database (mencegah sesi lama akun nonaktif)
  try {
    const { prisma } = await import("./prisma");
    const dbUser = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { isActive: true, role: true, name: true },
    });
    if (!dbUser || !dbUser.isActive) return null;
    return {
      ...payload,
      role: dbUser.role,
      name: dbUser.name,
    };
  } catch {
    return payload;
  }
}

export async function createAdminSessionCookie(
  payload: AdminSessionPayload
): Promise<string> {
  const token = await signAdminToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12, // 12 hours
  });
  return token;
}

export async function clearAdminSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}
