import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { bundleCreateSchema } from "@/lib/validators";
import { formatIDR } from "@/lib/format";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const activeOnly = searchParams.get("activeOnly") === "true";

    const bundles = await prisma.bundle.findMany({
      where: activeOnly ? { isActive: true } : undefined,
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                price: true,
                costPrice: true,
                stock: true,
                isAvailable: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ bundles });
  } catch (error) {
    console.error("[GET /api/admin/bundles] Error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar menu paket." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = bundleCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data paket tidak valid" },
        { status: 400 }
      );
    }

    const bundle = await prisma.bundle.create({
      data: {
        name: parsed.data.name,
        description: parsed.data.description ?? null,
        price: parsed.data.price,
        isActive: parsed.data.isActive,
        items: {
          create: parsed.data.items.map((i) => ({
            productId: i.productId,
            quantity: i.quantity,
          })),
        },
      },
      include: {
        items: {
          include: {
            product: {
              select: { id: true, name: true, price: true, stock: true },
            },
          },
        },
      },
    });

    const session = await getAdminSession();
    await recordAuditLog({
      action: "BUNDLE_CHANGED",
      entityType: "Bundle",
      entityId: bundle.id,
      summary: `Membuat menu paket "${bundle.name}" (${formatIDR(bundle.price)})`,
      session,
    });

    return NextResponse.json({ bundle }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/admin/bundles] Error:", error);
    return NextResponse.json(
      { error: "Gagal membuat menu paket." },
      { status: 500 }
    );
  }
}
