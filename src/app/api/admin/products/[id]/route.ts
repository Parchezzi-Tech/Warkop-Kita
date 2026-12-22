import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { productUpdateSchema } from "@/lib/validators";
import { slugify } from "@/lib/format";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        category: { select: { id: true, name: true, slug: true } },
      },
    });

    if (!product) {
      return NextResponse.json(
        { error: "Produk tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({ product });
  } catch (error) {
    console.error("[GET /api/admin/products/[id]] Error:", error);
    return NextResponse.json(
      { error: "Gagal mengambil detail produk." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = productUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data produk tidak valid" },
        { status: 400 }
      );
    }

    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Produk tidak ditemukan." },
        { status: 404 }
      );
    }

    const data: Record<string, unknown> = {};
    if (parsed.data.name !== undefined) {
      data.name = parsed.data.name;
      const newSlug = slugify(parsed.data.name);
      if (newSlug && newSlug !== existing.slug) {
        const conflict = await prisma.product.findUnique({
          where: { slug: newSlug },
        });
        data.slug = conflict
          ? `${newSlug}-${Date.now().toString().slice(-4)}`
          : newSlug;
      }
    }
    if (parsed.data.description !== undefined) {
      data.description = parsed.data.description;
    }
    if (parsed.data.price !== undefined) data.price = parsed.data.price;
    if (parsed.data.stock !== undefined) data.stock = parsed.data.stock;
    if (parsed.data.image !== undefined) data.image = parsed.data.image;
    if (parsed.data.variants !== undefined) data.variants = parsed.data.variants;
    if (parsed.data.isAvailable !== undefined) {
      data.isAvailable = parsed.data.isAvailable;
    }
    if (parsed.data.categoryId !== undefined) {
      data.categoryId = parsed.data.categoryId;
    }

    const product = await prisma.product.update({
      where: { id },
      data,
      include: {
        category: { select: { id: true, name: true, slug: true } },
      },
    });

    return NextResponse.json({ product });
  } catch (error) {
    console.error("[PATCH /api/admin/products/[id]] Error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui produk." },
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
    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: "Produk tidak ditemukan." },
        { status: 404 }
      );
    }

    await prisma.product.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[DELETE /api/admin/products/[id]] Error:", error);
    return NextResponse.json(
      { error: "Gagal menghapus produk." },
      { status: 500 }
    );
  }
}
