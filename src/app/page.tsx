import React from "react";
import { prisma } from "@/lib/prisma";
import CompanyProfileClient, {
  ComproProduct,
} from "@/components/compro/CompanyProfileClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let products: ComproProduct[] = [];

  try {
    const rows = await prisma.product.findMany({
      where: { isAvailable: true },
      include: {
        category: { select: { name: true, sortOrder: true } },
      },
      orderBy: [{ category: { sortOrder: "asc" } }, { name: "asc" }],
      take: 12,
    });

    products = rows.map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      price: row.price,
      stock: row.stock,
      image: row.image,
      variants: Array.isArray(row.variants)
        ? row.variants.filter((v): v is string => typeof v === "string")
        : [],
      categoryName: row.category.name,
    }));
  } catch {
    // Graceful empty fallback if DB is temporarily offline
    products = [];
  }

  return <CompanyProfileClient products={products} />;
}
