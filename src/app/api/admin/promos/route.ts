import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { isPromoActiveNow, promoCreateSchema } from "@/lib/validators";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const activeNowOnly = searchParams.get("activeNow") === "true";

    const promos = await prisma.promo.findMany({
      orderBy: { createdAt: "desc" },
    });

    const enriched = promos.map((p) => ({
      ...p,
      isRunningNow: isPromoActiveNow(p),
    }));

    return NextResponse.json({
      promos: activeNowOnly ? enriched.filter((p) => p.isRunningNow) : enriched,
    });
  } catch (error) {
    console.error("[GET /api/admin/promos] Error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar promo." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = promoCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data promo tidak valid" },
        { status: 400 }
      );
    }

    const promo = await prisma.promo.create({
      data: {
        name: parsed.data.name,
        description: parsed.data.description ?? null,
        discountType: parsed.data.discountType,
        discountValue: parsed.data.discountValue,
        startTime: parsed.data.startTime,
        endTime: parsed.data.endTime,
        daysOfWeek: parsed.data.daysOfWeek,
        minOrder: parsed.data.minOrder ?? 0,
        isActive: parsed.data.isActive,
      },
    });

    const session = await getAdminSession();
    await recordAuditLog({
      action: "PROMO_CHANGED",
      entityType: "Promo",
      entityId: promo.id,
      summary: `Membuat promo jam "${promo.name}" (${promo.startTime}–${promo.endTime})`,
      session,
    });

    return NextResponse.json({ promo }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/admin/promos] Error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan promo baru." },
      { status: 500 }
    );
  }
}
