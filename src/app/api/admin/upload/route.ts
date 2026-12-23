import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/avif": ".avif",
};

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_INLINE_BYTES = 1.5 * 1024 * 1024; // 1.5 MB fallback when no Storage bucket on Vercel

function detectImageSignature(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return "image/png";
  }
  // WEBP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "image/webp";
  }
  // AVIF: ....ftypavif / ....ftypavis
  if (
    buf.subarray(4, 8).toString("ascii") === "ftyp" &&
    (buf.subarray(8, 12).toString("ascii") === "avif" ||
      buf.subarray(8, 12).toString("ascii") === "avis")
  ) {
    return "image/avif";
  }
  return null;
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: "File gambar tidak ditemukan." },
        { status: 400 }
      );
    }

    const ext = ALLOWED_TYPES[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Format gambar harus JPG, PNG, WEBP, atau AVIF." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Ukuran gambar maksimal 5 MB." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Validasi magic bytes asli file untuk mencegah spoofing MIME (misal HTML/SVG/EXE)
    const detectedType = detectImageSignature(buffer);
    if (!detectedType || !ALLOWED_TYPES[detectedType]) {
      return NextResponse.json(
        {
          error:
            "Isi file tidak cocok dengan format gambar yang valid (JPG, PNG, WEBP, atau AVIF).",
        },
        { status: 400 }
      );
    }

    const safeBase = file.name
      .replace(/\.[^.]+$/, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 36);

    const fileName = `${Date.now()}-${safeBase || "upload"}-${Math.random()
      .toString(36)
      .slice(2, 6)}${ext}`;

    // 1. Supabase Storage (Recommended for Production on Vercel)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const bucket = process.env.SUPABASE_STORAGE_BUCKET || "warkop-uploads";

    if (supabaseUrl && supabaseServiceKey) {
      const uploadRes = await fetch(
        `${supabaseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${encodeURIComponent(fileName)}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${supabaseServiceKey}`,
            apikey: supabaseServiceKey,
            "Content-Type": file.type,
            "x-upsert": "true",
          },
          body: buffer,
        }
      );

      if (!uploadRes.ok) {
        const errText = await uploadRes.text();
        console.error("[Supabase Storage Upload] Error:", errText);
        return NextResponse.json(
          {
            error: `Gagal upload ke Supabase Storage (pastikan bucket "${bucket}" sudah dibuat & bersifat Public).`,
          },
          { status: 500 }
        );
      }

      const publicUrl = `${supabaseUrl}/storage/v1/object/public/${encodeURIComponent(bucket)}/${encodeURIComponent(fileName)}`;
      return NextResponse.json(
        { url: publicUrl, fileName, storage: "supabase" },
        { status: 201 }
      );
    }

    // 2. Vercel Serverless Fallback (filesystem is read-only on Vercel)
    if (process.env.VERCEL === "1") {
      if (file.size > MAX_INLINE_BYTES) {
        return NextResponse.json(
          {
            error:
              "Tanpa Supabase Storage bucket, ukuran gambar di Vercel dibatasi 1,5 MB. Aktifkan SUPABASE_SERVICE_ROLE_KEY untuk upload hingga 5 MB.",
          },
          { status: 400 }
        );
      }
      const dataUrl = `data:${file.type};base64,${buffer.toString("base64")}`;
      return NextResponse.json(
        { url: dataUrl, fileName, storage: "inline" },
        { status: 201 }
      );
    }

    // 3. Local Development Filesystem
    const uploadDir = path.join(process.cwd(), "public", "uploads");
    await mkdir(uploadDir, { recursive: true });
    await writeFile(path.join(uploadDir, fileName), buffer);

    return NextResponse.json(
      { url: `/uploads/${fileName}`, fileName, storage: "local" },
      { status: 201 }
    );
  } catch (error) {
    console.error("[POST /api/admin/upload] Error:", error);
    return NextResponse.json(
      { error: "Gagal mengunggah gambar." },
      { status: 500 }
    );
  }
}
