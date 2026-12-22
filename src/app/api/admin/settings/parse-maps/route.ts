import { NextResponse } from "next/server";
import { z } from "zod";
import {
  extractCoordinatesFromText,
  isAllowedGoogleMapsHost,
} from "@/lib/maps";

const parseSchema = z.object({
  url: z.string().trim().min(3, "Masukkan link Google Maps atau koordinat."),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = parseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Input tidak valid." },
        { status: 400 }
      );
    }

    const input = parsed.data.url;

    // 1. Coba langsung deteksi dari teks / URL penuh terlebih dahulu
    const direct = extractCoordinatesFromText(input);
    if (direct) {
      return NextResponse.json({
        latitude: direct.latitude,
        longitude: direct.longitude,
        resolvedUrl: input,
      });
    }

    // 2. Jika link pendek Google Maps (maps.app.goo.gl / goo.gl/maps), ikuti redirect secara aman di server
    if (!isAllowedGoogleMapsHost(input)) {
      return NextResponse.json(
        {
          error:
            "Link tidak dikenali. Gunakan link dari Google Maps (maps.app.goo.gl / google.com/maps) atau masukkan koordinat seperti -6.2442, 106.7991.",
        },
        { status: 400 }
      );
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    try {
      const response = await fetch(input, {
        method: "GET",
        redirect: "follow",
        signal: controller.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
        },
      });

      const finalUrl = response.url || input;
      const fromFinalUrl = extractCoordinatesFromText(finalUrl);
      if (fromFinalUrl) {
        return NextResponse.json({
          latitude: fromFinalUrl.latitude,
          longitude: fromFinalUrl.longitude,
          resolvedUrl: finalUrl,
        });
      }

      // Fallback: periksa meta tag / body HTML jika redirect mengembalikan halaman Google Maps
      const html = await response.text();
      const fromHtml =
        extractCoordinatesFromText(html.slice(0, 60000)) ||
        (() => {
          const ogMatch = html.match(
            /center=(-?\d{1,2}\.\d+)%2C(-?\d{1,3}\.\d+)/i
          );
          if (ogMatch) {
            return {
              latitude: Number(ogMatch[1]),
              longitude: Number(ogMatch[2]),
            };
          }
          return null;
        })();

      if (fromHtml) {
        return NextResponse.json({
          latitude: fromHtml.latitude,
          longitude: fromHtml.longitude,
          resolvedUrl: finalUrl,
        });
      }

      return NextResponse.json(
        {
          error:
            "Koordinat belum ditemukan dari link tersebut. Coba klik kanan titik lokasi di Google Maps lalu salin koordinatnya.",
        },
        { status: 422 }
      );
    } finally {
      clearTimeout(timeout);
    }
  } catch (error) {
    console.error("[POST /api/admin/settings/parse-maps] Error:", error);
    return NextResponse.json(
      {
        error:
          "Gagal membaca link Google Maps. Pastikan koneksi internet aktif atau masukkan Latitude & Longitude secara manual.",
      },
      { status: 500 }
    );
  }
}
