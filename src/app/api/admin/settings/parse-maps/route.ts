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
      // Ikuti redirect secara manual (maks 3 hop) dan validasi host di setiap hop untuk mencegah SSRF
      let currentUrl = input;
      let response: Response | null = null;

      for (let hop = 0; hop < 4; hop++) {
        if (!isAllowedGoogleMapsHost(currentUrl)) {
          return NextResponse.json(
            { error: "Redirect link keluar dari domain Google Maps yang diizinkan." },
            { status: 400 }
          );
        }

        response = await fetch(currentUrl, {
          method: "GET",
          redirect: "manual",
          signal: controller.signal,
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
          },
        });

        const location = response.headers.get("location");
        if (
          response.status >= 300 &&
          response.status < 400 &&
          location
        ) {
          const nextUrl = new URL(location, currentUrl).toString();
          const fromRedirect = extractCoordinatesFromText(nextUrl);
          if (fromRedirect) {
            return NextResponse.json({
              latitude: fromRedirect.latitude,
              longitude: fromRedirect.longitude,
              resolvedUrl: nextUrl,
            });
          }
          currentUrl = nextUrl;
          continue;
        }
        break;
      }

      const finalUrl = currentUrl;
      const fromFinalUrl = extractCoordinatesFromText(finalUrl);
      if (fromFinalUrl) {
        return NextResponse.json({
          latitude: fromFinalUrl.latitude,
          longitude: fromFinalUrl.longitude,
          resolvedUrl: finalUrl,
        });
      }

      // Fallback: periksa potongan awal HTML (maks 60 KB)
      const html = response ? (await response.text()).slice(0, 60000) : "";
      const fromHtml =
        extractCoordinatesFromText(html) ||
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
