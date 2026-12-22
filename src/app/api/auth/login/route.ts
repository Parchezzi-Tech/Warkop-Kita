import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createAdminSessionCookie, verifyPassword } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { loginSchema } from "@/lib/validators";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Input login tidak valid",
        },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;
    const normalizedEmail = email.toLowerCase();

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user || !user.isActive) {
      return NextResponse.json(
        { error: "Email atau password salah." },
        { status: 401 }
      );
    }

    const isPasswordValid = await verifyPassword(password, user.passwordHash);
    if (!isPasswordValid) {
      return NextResponse.json(
        { error: "Email atau password salah." },
        { status: 401 }
      );
    }

    await createAdminSessionCookie({
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    await recordAuditLog({
      action: "USER_LOGIN",
      entityType: "User",
      entityId: user.id,
      summary: `Berhasil masuk ke sistem (${user.email} · ${user.role})`,
      actorNameOverride: user.name,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("[POST /api/auth/login] Error:", error);
    return NextResponse.json(
      {
        error:
          "Gagal memproses login. Pastikan koneksi database MySQL aktif.",
      },
      { status: 500 }
    );
  }
}
