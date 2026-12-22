import { NextResponse } from "next/server";
import { ContactMessageStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get("status");

    const validStatuses: ContactMessageStatus[] = [
      "UNREAD",
      "REPLIED",
      "ARCHIVED",
    ];
    const statusFilter =
      statusParam &&
      validStatuses.includes(statusParam as ContactMessageStatus)
        ? (statusParam as ContactMessageStatus)
        : undefined;

    const [messages, grouped] = await Promise.all([
      prisma.contactMessage.findMany({
        where: statusFilter ? { status: statusFilter } : undefined,
        orderBy: { createdAt: "desc" },
        take: 120,
      }),
      prisma.contactMessage.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
    ]);

    const counts: Record<string, number> = {
      ALL: 0,
      UNREAD: 0,
      REPLIED: 0,
      ARCHIVED: 0,
    };
    for (const row of grouped) {
      counts[row.status] = row._count._all;
      counts.ALL += row._count._all;
    }

    return NextResponse.json({ messages, counts });
  } catch (error) {
    console.error("[GET /api/admin/messages] Error:", error);
    return NextResponse.json(
      { error: "Gagal memuat kotak masuk pesan." },
      { status: 500 }
    );
  }
}
