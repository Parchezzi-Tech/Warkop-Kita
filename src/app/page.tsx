import React from "react";
import { prisma } from "@/lib/prisma";
import { DEFAULT_CMS_CONTENT, normalizeHighlights, SiteCmsContent } from "@/lib/cms";
import { DEFAULT_STORE_SETTING } from "@/lib/maps";
import CompanyProfileClient, {
  ComproProduct,
  StoreContactInfo,
} from "@/components/compro/CompanyProfileClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let products: ComproProduct[] = [];
  let storeInfo: StoreContactInfo = {
    storeName: DEFAULT_STORE_SETTING.storeName,
    address: DEFAULT_STORE_SETTING.address,
    openingHours: DEFAULT_STORE_SETTING.openingHours,
    phone: DEFAULT_STORE_SETTING.phone,
    whatsappNumber: DEFAULT_STORE_SETTING.whatsappNumber,
    email: DEFAULT_STORE_SETTING.email,
    mapsUrl: DEFAULT_STORE_SETTING.mapsUrl,
    latitude: DEFAULT_STORE_SETTING.latitude,
    longitude: DEFAULT_STORE_SETTING.longitude,
  };
  let cms: SiteCmsContent = DEFAULT_CMS_CONTENT;

  try {
    const [rows, setting] = await Promise.all([
      prisma.product.findMany({
        where: { isAvailable: true },
        include: {
          category: { select: { name: true, sortOrder: true } },
        },
        orderBy: [{ category: { sortOrder: "asc" } }, { name: "asc" }],
        take: 12,
      }),
      prisma.storeSetting.findUnique({ where: { id: "default" } }),
    ]);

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

    if (setting) {
      storeInfo = {
        storeName: setting.storeName,
        address: setting.address,
        openingHours: setting.openingHours,
        phone: setting.phone,
        whatsappNumber: setting.whatsappNumber,
        email: setting.email,
        mapsUrl: setting.mapsUrl,
        latitude: setting.latitude,
        longitude: setting.longitude,
      };
      cms = {
        storeName: setting.storeName || DEFAULT_CMS_CONTENT.storeName,
        tagline: setting.tagline || DEFAULT_CMS_CONTENT.tagline,
        heroEyebrow: setting.heroEyebrow || DEFAULT_CMS_CONTENT.heroEyebrow,
        heroTitle: setting.heroTitle || DEFAULT_CMS_CONTENT.heroTitle,
        heroHighlight:
          setting.heroHighlight ?? DEFAULT_CMS_CONTENT.heroHighlight,
        heroDescription:
          setting.heroDescription || DEFAULT_CMS_CONTENT.heroDescription,
        heroImageUrl: setting.heroImageUrl || DEFAULT_CMS_CONTENT.heroImageUrl,
        splineSceneUrl: setting.splineSceneUrl || "",
        aboutTitle: setting.aboutTitle || DEFAULT_CMS_CONTENT.aboutTitle,
        aboutSubtitle:
          setting.aboutSubtitle ?? DEFAULT_CMS_CONTENT.aboutSubtitle,
        highlights: normalizeHighlights(setting.highlightsJson),
        footerTagline:
          setting.footerTagline || DEFAULT_CMS_CONTENT.footerTagline,
      };
    }
  } catch {
    // Graceful fallback if DB is temporarily offline
  }

  return (
    <CompanyProfileClient products={products} storeInfo={storeInfo} cms={cms} />
  );
}
