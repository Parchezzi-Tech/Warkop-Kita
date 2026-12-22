import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { DEFAULT_CMS_CONTENT, normalizeHighlights } from "@/lib/cms";
import { DEFAULT_STORE_SETTING } from "@/lib/maps";

const highlightItemSchema = z.object({
  index: z.string().trim().min(1).max(6),
  label: z.string().trim().min(1, "Label poin wajib diisi").max(60),
  title: z.string().trim().min(2, "Judul poin wajib diisi").max(140),
  body: z.string().trim().min(4, "Isi poin wajib diisi").max(500),
});

const cmsUpdateSchema = z.object({
  storeName: z.string().trim().min(2, "Nama brand wajib diisi").max(100),
  tagline: z.string().trim().min(2, "Tagline wajib diisi").max(100),
  heroEyebrow: z.string().trim().min(2).max(120),
  heroTitle: z.string().trim().min(2, "Judul utama wajib diisi").max(160),
  heroHighlight: z.string().trim().max(120).default(""),
  heroDescription: z.string().trim().min(4).max(600),
  heroImageUrl: z
    .string()
    .trim()
    .max(1500)
    .optional()
    .nullable()
    .transform((v) => (v === "" ? null : v)),
  splineSceneUrl: z
    .string()
    .trim()
    .max(1500)
    .optional()
    .nullable()
    .transform((v) => (v === "" ? null : v)),
  aboutTitle: z.string().trim().min(2).max(180),
  aboutSubtitle: z.string().trim().max(500).default(""),
  highlights: z.array(highlightItemSchema).min(1).max(6),
  footerTagline: z.string().trim().max(400).default(""),
});

export async function GET() {
  try {
    let setting = await prisma.storeSetting.findUnique({
      where: { id: "default" },
    });

    if (!setting) {
      setting = await prisma.storeSetting.create({
        data: {
          ...DEFAULT_STORE_SETTING,
          tagline: DEFAULT_CMS_CONTENT.tagline,
          heroEyebrow: DEFAULT_CMS_CONTENT.heroEyebrow,
          heroTitle: DEFAULT_CMS_CONTENT.heroTitle,
          heroHighlight: DEFAULT_CMS_CONTENT.heroHighlight,
          heroDescription: DEFAULT_CMS_CONTENT.heroDescription,
          heroImageUrl: DEFAULT_CMS_CONTENT.heroImageUrl,
          splineSceneUrl: null,
          aboutTitle: DEFAULT_CMS_CONTENT.aboutTitle,
          aboutSubtitle: DEFAULT_CMS_CONTENT.aboutSubtitle,
          highlightsJson: DEFAULT_CMS_CONTENT.highlights as unknown as object,
          footerTagline: DEFAULT_CMS_CONTENT.footerTagline,
        },
      });
    }

    const session = await getAdminSession();
    await recordAuditLog({
      action: "CMS_UPDATED",
      entityType: "StoreSetting",
      entityId: "default",
      summary: `Memperbarui konten website CMS (${setting.storeName})`,
      session,
    });

    return NextResponse.json({
      cms: {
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
      },
    });
  } catch (error) {
    console.error("[GET /api/admin/cms] Error:", error);
    return NextResponse.json(
      { error: "Gagal memuat konten CMS website." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const parsed = cmsUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data CMS tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const setting = await prisma.storeSetting.upsert({
      where: { id: "default" },
      update: {
        storeName: d.storeName,
        tagline: d.tagline,
        heroEyebrow: d.heroEyebrow,
        heroTitle: d.heroTitle,
        heroHighlight: d.heroHighlight,
        heroDescription: d.heroDescription,
        heroImageUrl: d.heroImageUrl ?? null,
        splineSceneUrl: d.splineSceneUrl ?? null,
        aboutTitle: d.aboutTitle,
        aboutSubtitle: d.aboutSubtitle,
        highlightsJson: d.highlights as unknown as object,
        footerTagline: d.footerTagline,
      },
      create: {
        ...DEFAULT_STORE_SETTING,
        storeName: d.storeName,
        tagline: d.tagline,
        heroEyebrow: d.heroEyebrow,
        heroTitle: d.heroTitle,
        heroHighlight: d.heroHighlight,
        heroDescription: d.heroDescription,
        heroImageUrl: d.heroImageUrl ?? null,
        splineSceneUrl: d.splineSceneUrl ?? null,
        aboutTitle: d.aboutTitle,
        aboutSubtitle: d.aboutSubtitle,
        highlightsJson: d.highlights as unknown as object,
        footerTagline: d.footerTagline,
      },
    });

    const session = await getAdminSession();
    await recordAuditLog({
      action: "CMS_UPDATED",
      entityType: "StoreSetting",
      entityId: "default",
      summary: `Memperbarui konten website CMS (${setting.storeName})`,
      session,
    });

    return NextResponse.json({
      cms: {
        storeName: setting.storeName,
        tagline: setting.tagline,
        heroEyebrow: setting.heroEyebrow,
        heroTitle: setting.heroTitle,
        heroHighlight: setting.heroHighlight,
        heroDescription: setting.heroDescription || "",
        heroImageUrl: setting.heroImageUrl || "",
        splineSceneUrl: setting.splineSceneUrl || "",
        aboutTitle: setting.aboutTitle,
        aboutSubtitle: setting.aboutSubtitle || "",
        highlights: normalizeHighlights(setting.highlightsJson),
        footerTagline: setting.footerTagline || "",
      },
    });
  } catch (error) {
    console.error("[PATCH /api/admin/cms] Error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan konten CMS website." },
      { status: 500 }
    );
  }
}
