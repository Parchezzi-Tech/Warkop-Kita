import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { customerCreateSchema } from "@/lib/validators";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim();
    const phone = searchParams.get("phone")?.replace(/[^0-9]/g, "");

    if (phone) {
      const customer = await prisma.customer.findFirst({
        where: {
          OR: [{ phone }, { phone: { endsWith: phone } }],
        },
      });
      return NextResponse.json({ customer });
    }

    const customers = await prisma.customer.findMany({
      where: search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { phone: { contains: search, mode: "insensitive" } },
            ],
          }
        : undefined,
      orderBy: [{ totalSpent: "desc" }, { totalVisits: "desc" }],
      take: 200,
    });

    return NextResponse.json({ customers });
  } catch (error) {
    console.error("[GET /api/admin/customers] Error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar pelanggan." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = customerCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data pelanggan tidak valid" },
        { status: 400 }
      );
    }

    const existing = await prisma.customer.findUnique({
      where: { phone: parsed.data.phone },
    });
    if (existing) {
      return NextResponse.json(
        { error: `Nomor HP ${parsed.data.phone} sudah terdaftar atas nama ${existing.name}.` },
        { status: 409 }
      );
    }

    const customer = await prisma.customer.create({
      data: {
        phone: parsed.data.phone,
        name: parsed.data.name,
        stamps: parsed.data.stamps ?? 0,
        notes: parsed.data.notes ?? null,
      },
    });

    const session = await getAdminSession();
    await recordAuditLog({
      action: "CUSTOMER_CHANGED",
      entityType: "Customer",
      entityId: customer.id,
      summary: `Mendaftarkan pelanggan tetap "${customer.name}" (${customer.phone})`,
      session,
    });

    return NextResponse.json({ customer }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/admin/customers] Error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan pelanggan baru." },
      { status: 500 }
    );
  }
}
