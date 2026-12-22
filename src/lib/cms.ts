export interface CmsHighlight {
  index: string;
  label: string;
  title: string;
  body: string;
}

export interface SiteCmsContent {
  storeName: string;
  tagline: string;
  heroEyebrow: string;
  heroTitle: string;
  heroHighlight: string;
  heroDescription: string;
  heroImageUrl: string;
  splineSceneUrl: string;
  aboutTitle: string;
  aboutSubtitle: string;
  highlights: CmsHighlight[];
  footerTagline: string;
}

export const DEFAULT_CMS_HIGHLIGHTS: CmsHighlight[] = [
  {
    index: "01",
    label: "RACIKAN PILIHAN",
    title: "Biji kopi segar pilihan setiap hari",
    body: "Kami memilih biji kopi Nusantara dan racikan favorit pelanggan agar setiap cangkir selalu punya rasa yang konsisten dan nikmat.",
  },
  {
    index: "02",
    label: "PENYAJIAN HANGAT",
    title: "Disiapkan segar saat Anda memesan",
    body: "Setiap minuman dan camilan diracik langsung oleh barista kami dengan takaran pas agar selalu tersaji dalam kondisi terbaik.",
  },
  {
    index: "03",
    label: "TEMPAT NYAMAN",
    title: "Cocok untuk kerja, santai, dan berkumpul",
    body: "Ruang yang bersih, suasana tenang, harga bersahabat, dan jam buka panjang dari pagi hingga malam hari.",
  },
];

export const DEFAULT_CMS_CONTENT: SiteCmsContent = {
  storeName: "Warkop Kita",
  tagline: "Kopi & Ruang Kumpul",
  heroEyebrow: "Selamat Datang di Warkop Kita",
  heroTitle: "Kopi hangat, suasana nyaman,",
  heroHighlight: "selalu siap melayani.",
  heroDescription:
    "Nikmati seduhan kopi pilihan dan camilan hangat di tempat yang nyaman untuk bekerja, bersantai, maupun berkumpul bersama teman.",
  heroImageUrl:
    "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1400&q=85",
  splineSceneUrl: "",
  aboutTitle: "Sederhana, hangat, dan selalu konsisten.",
  aboutSubtitle:
    "Kami menjaga kualitas setiap seduhan sambil memastikan pelayanan tetap cepat dan ramah.",
  highlights: DEFAULT_CMS_HIGHLIGHTS,
  footerTagline:
    "Kopi hangat, camilan segar, dan ruang nyaman untuk menemani hari Anda dari pagi hingga malam.",
};

export function normalizeHighlights(raw: unknown): CmsHighlight[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_CMS_HIGHLIGHTS;
  }
  const parsed = raw
    .filter(
      (item): item is Record<string, unknown> =>
        typeof item === "object" && item !== null
    )
    .map((item, idx) => ({
      index:
        typeof item.index === "string" && item.index.trim()
          ? item.index.trim()
          : String(idx + 1).padStart(2, "0"),
      label: typeof item.label === "string" ? item.label : "",
      title: typeof item.title === "string" ? item.title : "",
      body: typeof item.body === "string" ? item.body : "",
    }))
    .filter((h) => h.title.trim() !== "");

  return parsed.length > 0 ? parsed : DEFAULT_CMS_HIGHLIGHTS;
}
