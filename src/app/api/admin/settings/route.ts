import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import {
  DEFAULT_STORE_SETTING,
  extractCoordinatesFromText,
} from "@/lib/maps";

const updateSettingSchema = z.object({
  storeName: z.string().trim().min(2, "Nama tempat minimal 2 karakter").max(100),
  address: z.string().trim().min(4, "Alamat wajib diisi").max(500),
  openingHours: z.string().trim().min(2, "Jam buka wajib diisi").max(120),
  phone: z.string().trim().min(4, "Nomor telepon wajib diisi").max(40),
  whatsappNumber: z
    .string()
    .trim()
    .min(8, "Nomor WhatsApp minimal 8 digit")
    .max(25)
    .transform((v) => v.replace(/[^0-9]/g, "")),
  ownerWhatsApp: z
    .string()
    .trim()
    .max(25)
    .optional()
    .nullable()
    .transform((v) => {
      const cleaned = (v || "").replace(/[^0-9]/g, "");
      return cleaned.length >= 8 ? cleaned : null;
    }),
  email: z.string().trim().email("Format email tidak valid"),
  mapsUrl: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .nullable()
    .transform((v) => (v === "" ? null : v))
    .refine(
      (v) => !v || v.startsWith("https://") || v.startsWith("http://"),
      "Link Google Maps harus diawali https://"
    ),
  latitude: z
    .union([z.coerce.number().min(-90).max(90), z.literal(""), z.null()])
    .optional()
    .transform((v) => (v === "" || v === undefined ? null : v)),
  longitude: z
    .union([z.coerce.number().min(-180).max(180), z.literal(""), z.null()])
    .optional()
    .transform((v) => (v === "" || v === undefined ? null : v)),
});

export async function GET() {
  try {
    let setting = await prisma.storeSetting.findUnique({
      where: { id: "default" },
    });

    if (!setting) {
      setting = await prisma.storeSetting.create({
        data: DEFAULT_STORE_SETTING,
      });
    }

    return NextResponse.json({ setting });
  } catch (error) {
    console.error("[GET /api/admin/settings] Error:", error);
    return NextResponse.json(
      { error: "Gagal memuat pengaturan lokasi & kontak." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const parsed = updateSettingSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data pengaturan tidak valid." },
        { status: 400 }
      );
    }

    let { latitude, longitude } = parsed.data;
    if ((latitude === null || longitude === null) && parsed.data.mapsUrl) {
      const detected = extractCoordinatesFromText(parsed.data.mapsUrl);
      if (detected) {
        latitude = detected.latitude;
        longitude = detected.longitude;
      }
    }

    const setting = await prisma.storeSetting.upsert({
      where: { id: "default" },
      update: {
        storeName: parsed.data.storeName,
        address: parsed.data.address,
        openingHours: parsed.data.openingHours,
        phone: parsed.data.phone,
        whatsappNumber: parsed.data.whatsappNumber,
        ownerWhatsApp: parsed.data.ownerWhatsApp ?? null,
        email: parsed.data.email,
        mapsUrl: parsed.data.mapsUrl ?? null,
        latitude,
        longitude,
      },
      create: {
        id: "default",
        storeName: parsed.data.storeName,
        address: parsed.data.address,
        openingHours: parsed.data.openingHours,
        phone: parsed.data.phone,
        whatsappNumber: parsed.data.whatsappNumber,
        ownerWhatsApp: parsed.data.ownerWhatsApp ?? null,
        email: parsed.data.email,
        mapsUrl: parsed.data.mapsUrl ?? null,
        latitude,
        longitude,
      },
    });

    const session = await getAdminSession();
    await recordAuditLog({
      action: "SETTINGS_UPDATED",
      entityType: "StoreSetting",
      entityId: "default",
      summary: `Memperbarui lokasi Google Maps & info kontak (${setting.address})`,
      session,
    });

    return NextResponse.json({ setting });
  } catch (error) {
    console.error("[PATCH /api/admin/settings] Error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan pengaturan lokasi & kontak." },
      { status: 500 }
    );
  }
}
