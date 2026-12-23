import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { productCreateSchema } from "@/lib/validators";
import { formatIDR, slugify } from "@/lib/format";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const categoryId = searchParams.get("categoryId");
    const search = searchParams.get("search")?.trim();
    const availableOnly = searchParams.get("availableOnly") === "true";

    const products = await prisma.product.findMany({
      where: {
        ...(categoryId && categoryId !== "ALL" ? { categoryId } : {}),
        ...(availableOnly ? { isAvailable: true } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: "insensitive" } },
                { description: { contains: search, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      include: {
        category: {
          select: { id: true, name: true, slug: true },
        },
      },
      orderBy: [{ category: { sortOrder: "asc" } }, { name: "asc" }],
    });

    return NextResponse.json({ products });
  } catch (error) {
    console.error("[GET /api/admin/products] Error:", error);
    return NextResponse.json(
      { error: "Gagal memuat daftar produk." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = productCreateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data produk tidak valid" },
        { status: 400 }
      );
    }

    const category = await prisma.category.findUnique({
      where: { id: parsed.data.categoryId },
    });
    if (!category) {
      return NextResponse.json(
        { error: "Kategori yang dipilih tidak ditemukan." },
        { status: 400 }
      );
    }

    const baseSlug = slugify(parsed.data.name) || `product-${Date.now()}`;
    const existing = await prisma.product.findUnique({
      where: { slug: baseSlug },
    });
    const slug = existing
      ? `${baseSlug}-${Date.now().toString().slice(-4)}`
      : baseSlug;

    const product = await prisma.product.create({
      data: {
        name: parsed.data.name,
        slug,
        description: parsed.data.description ?? null,
        price: parsed.data.price,
        costPrice: parsed.data.costPrice ?? 0,
        stock: parsed.data.stock,
        image: parsed.data.image ?? null,
        variants: parsed.data.variants,
        addons: parsed.data.addons,
        isAvailable: parsed.data.isAvailable,
        categoryId: parsed.data.categoryId,
      },
      include: {
        category: { select: { id: true, name: true, slug: true } },
      },
    });

    const session = await getAdminSession();
    await recordAuditLog({
      action: "PRODUCT_CREATED",
      entityType: "Product",
      entityId: product.id,
      summary: `Menambahkan menu baru "${product.name}" (${formatIDR(product.price)}, stok ${product.stock})`,
      session,
    });

    return NextResponse.json({ product }, { status: 201 });
  } catch (error) {
    console.error("[POST /api/admin/products] Error:", error);
    return NextResponse.json(
      { error: "Gagal menambahkan produk baru." },
      { status: 500 }
    );
  }
}
