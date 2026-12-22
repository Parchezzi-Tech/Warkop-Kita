import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession, hashPassword } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { userUpdateSchema } from "@/lib/validators";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAdminSession();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = userUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data tidak valid." },
        { status: 400 }
      );
    }

    if (session?.sub === id && parsed.data.isActive === false) {
      return NextResponse.json(
        { error: "Anda tidak dapat menonaktifkan akun sendiri." },
        { status: 400 }
      );
    }

    if (session?.sub === id && parsed.data.role && parsed.data.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Anda tidak dapat menurunkan peran akun sendiri." },
        { status: 400 }
      );
    }

    const data: Record<string, unknown> = {};
    if (parsed.data.name !== undefined) data.name = parsed.data.name;
    if (parsed.data.role !== undefined) data.role = parsed.data.role;
    if (parsed.data.isActive !== undefined) data.isActive = parsed.data.isActive;
    if (parsed.data.password && parsed.data.password.length >= 6) {
      data.passwordHash = await hashPassword(parsed.data.password);
    }

    const user = await prisma.user.update({
      where: { id },
      data,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    await recordAuditLog({
      action: "USER_CHANGED",
      entityType: "User",
      entityId: user.id,
      summary: `Memperbarui akun "${user.name}" (${user.role}, ${user.isActive ? "Aktif" : "Nonaktif"})`,
      session,
    });

    return NextResponse.json({ user });
  } catch (error) {
    console.error("[PATCH /api/admin/users/[id]] Error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui akun." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getAdminSession();
    const { id } = await context.params;

    if (session?.sub === id) {
      return NextResponse.json(
        { error: "Anda tidak dapat menghapus akun yang sedang dipakai login." },
        { status: 400 }
      );
    }

    await prisma.user.delete({ where: { id } });
    await recordAuditLog({
      action: "USER_CHANGED",
      entityType: "User",
      entityId: id,
      summary: `Menghapus akun karyawan (ID: ${id})`,
      session,
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[DELETE /api/admin/users/[id]] Error:", error);
    return NextResponse.json(
      { error: "Gagal menghapus akun." },
      { status: 500 }
    );
  }
}
