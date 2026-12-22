import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { contactMessageUpdateSchema } from "@/lib/validators";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = contactMessageUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data tidak valid." },
        { status: 400 }
      );
    }

    const updated = await prisma.contactMessage.update({
      where: { id },
      data: {
        ...(parsed.data.status !== undefined
          ? { status: parsed.data.status }
          : {}),
        ...(parsed.data.replyNotes !== undefined
          ? { replyNotes: parsed.data.replyNotes }
          : {}),
      },
    });

    return NextResponse.json({ message: updated });
  } catch (error) {
    console.error("[PATCH /api/admin/messages/[id]] Error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui status pesan." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await prisma.contactMessage.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[DELETE /api/admin/messages/[id]] Error:", error);
    return NextResponse.json(
      { error: "Gagal menghapus pesan." },
      { status: 500 }
    );
  }
}
