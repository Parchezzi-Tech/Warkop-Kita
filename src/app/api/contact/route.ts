import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { contactMessageCreateSchema } from "@/lib/validators";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit({
      key: `contact:${ip}`,
      limit: 5,
      windowMs: 15 * 60 * 1000,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: `Terlalu banyak pengiriman pesan dalam waktu singkat. Coba lagi dalam ${rate.retryAfterSec} detik.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSec) },
        }
      );
    }

    const body = await request.json();
    const parsed = contactMessageCreateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Mohon lengkapi data formulir dengan benar.",
        },
        { status: 400 }
      );
    }

    const saved = await prisma.contactMessage.create({
      data: {
        name: parsed.data.name,
        contact: parsed.data.contact,
        topic: parsed.data.topic,
        message: parsed.data.message,
      },
    });

    return NextResponse.json({ message: saved }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/contact] Error:", error);
    return NextResponse.json(
      { error: "Gagal mengirim pesan saat ini. Silakan coba lagi." },
      { status: 500 }
    );
  }
}
