import { SignJWT, jwtVerify } from "jose";

export const ADMIN_SESSION_COOKIE = "aurelia_admin_session";

export interface AdminSessionPayload {
  sub: string;
  email: string;
  name: string;
  role: string;
}

function getJwtSecretKey(): Uint8Array {
  // 1. Prioritas utama: JWT_SECRET yang diatur manual di Vercel / .env
  const explicitSecret = process.env.JWT_SECRET?.trim();
  if (explicitSecret && explicitSecret.length >= 12) {
    return new TextEncoder().encode(explicitSecret);
  }

  // 2. Fallback aman di production (Vercel): gunakan secret private dari env server Vercel
  // (DATABASE_URL_POOLED / POSTGRES_URL / PRISMA_DATABASE_URL tidak pernah ada di GitHub)
  const privateRuntimeSeed =
    process.env.DATABASE_URL_POOLED?.trim() ||
    process.env.POSTGRES_URL?.trim() ||
    process.env.PRISMA_DATABASE_URL?.trim() ||
    process.env.DATABASE_URL?.trim();

  if (privateRuntimeSeed) {
    return new TextEncoder().encode(
      `warkop-kita-session-v1::${privateRuntimeSeed}`
    );
  }

  // 3. Fallback development lokal saja
  return new TextEncoder().encode(
    "warkop-kita-local-dev-secret-key-min-32-chars"
  );
}

export async function signAdminToken(
  payload: AdminSessionPayload
): Promise<string> {
  return new SignJWT({
    email: payload.email,
    name: payload.name,
    role: payload.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime("12h")
    .sign(getJwtSecretKey());
}

export async function verifyAdminToken(
  token: string
): Promise<AdminSessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey());
    if (
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.name !== "string" ||
      typeof payload.role !== "string"
    ) {
      return null;
    }

    return {
      sub: payload.sub,
      email: payload.email,
      name: payload.name,
      role: payload.role,
    };
  } catch {
    return null;
  }
}
