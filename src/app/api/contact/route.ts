import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { contactMessageCreateSchema } from "@/lib/validators";

export async function POST(request: Request) {
  try {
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
