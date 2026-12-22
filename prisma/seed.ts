import { PrismaClient, UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Menyiapkan data awal Warkop Kita...");

  // 1. Default Admin Account
  const adminEmail = "admin@coffeeshop.com";
  const adminPasswordHash = await bcrypt.hash("Admin123!", 12);

  const admin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {
      name: "Admin Sistem",
      passwordHash: adminPasswordHash,
      role: UserRole.ADMIN,
      isActive: true,
    },
    create: {
      name: "Admin Sistem",
      email: adminEmail,
      passwordHash: adminPasswordHash,
      role: UserRole.ADMIN,
      isActive: true,
    },
  });

  // 1b. Default Owner Account (Pemilik Warkop)
  const ownerEmail = "pemilik@warkopkita.com";
  const ownerPasswordHash = await bcrypt.hash("Pemilik123!", 12);

  const owner = await prisma.user.upsert({
    where: { email: ownerEmail },
    update: {
      name: "Pemilik Warkop Kita",
      passwordHash: ownerPasswordHash,
      role: UserRole.OWNER,
      isActive: true,
    },
    create: {
      name: "Pemilik Warkop Kita",
      email: ownerEmail,
      passwordHash: ownerPasswordHash,
      role: UserRole.OWNER,
      isActive: true,
    },
  });

  // 1c. Default Cashier Account
  const cashierEmail = "kasir@warkopkita.com";
  const cashierPasswordHash = await bcrypt.hash("Kasir123!", 12);

  const cashier = await prisma.user.upsert({
    where: { email: cashierEmail },
    update: {
      name: "Kasir Warkop Kita",
      passwordHash: cashierPasswordHash,
      role: UserRole.CASHIER,
      isActive: true,
    },
    create: {
      name: "Kasir Warkop Kita",
      email: cashierEmail,
      passwordHash: cashierPasswordHash,
      role: UserRole.CASHIER,
      isActive: true,
    },
  });

  console.log(`Admin Sistem siap: ${admin.email} (password: Admin123!)`);
  console.log(`Pemilik siap: ${owner.email} (password: Pemilik123!)`);
  console.log(`Kasir siap: ${cashier.email} (password: Kasir123!)`);

  // 2. Luxury Categories
  const categoryData = [
    {
      name: "Signature Espresso",
      slug: "signature-espresso",
      description: "Racikan espresso berbasis single-origin pilihan dengan profil rasa mewah.",
      sortOrder: 1,
    },
    {
      name: "Artisan Pour Over",
      slug: "artisan-pour-over",
      description: "Seduhan manual V60 & Chemex menggunakan micro-lot beans langka.",
      sortOrder: 2,
    },
    {
      name: "Cold Reserve",
      slug: "cold-reserve",
      description: "Cold brew 18 jam dan signature mocktail kopi yang menyegarkan.",
      sortOrder: 3,
    },
    {
      name: "French Viennoiserie",
      slug: "french-viennoiserie",
      description: "Pastry mentega Prancis yang dipanggang segar setiap pagi.",
      sortOrder: 4,
    },
  ];

  const categories: Record<string, string> = {};
  for (const cat of categoryData) {
    const record = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        description: cat.description,
        sortOrder: cat.sortOrder,
      },
      create: cat,
    });
    categories[cat.slug] = record.id;
  }

  // 3. 6 Luxury Coffee & Pastry Menu Items
  const products = [
    {
      name: "Aurelia Gold Velvet Latte",
      slug: "aurelia-gold-velvet-latte",
      description:
        "Double ristretto Ethiopia Yirgacheffe, susu micro-foam lembut, madu bunga liar, dan sentuhan edible 24k gold dust.",
      price: 68000,
      stock: 24,
      image:
        "https://images.unsplash.com/photo-1541167760496-1628856ab772?auto=format&fit=crop&w=800&q=80",
      variants: ["Hot Regular", "Iced Regular", "Oat Milk"],
      isAvailable: true,
      categoryId: categories["signature-espresso"],
    },
    {
      name: "Obsidian Truffle Cortado",
      slug: "obsidian-truffle-cortado",
      description:
        "Espresso dark-roast Gayo Wine berpadu krim cokelat hitam Valrhona 70% dan aroma hazelnut panggang.",
      price: 58000,
      stock: 18,
      image:
        "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=800&q=80",
      variants: ["Hot 120ml", "Double Shot"],
      isAvailable: true,
      categoryId: categories["signature-espresso"],
    },
    {
      name: "Panama Geisha Reserve V60",
      slug: "panama-geisha-reserve-v60",
      description:
        "Micro-lot Panama Boquete Geisha dengan catatan melati putih, bergamot, persik matang, dan aftertaste madu bersih.",
      price: 95000,
      stock: 4, // sengaja di bawah 5 agar muncul di kartu "Produk Hampir Habis"
      image:
        "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=800&q=80",
      variants: ["Hot V60", "Japanese Iced"],
      isAvailable: true,
      categoryId: categories["artisan-pour-over"],
    },
    {
      name: "Smoked Vanilla Cold Brew",
      slug: "smoked-vanilla-cold-brew",
      description:
        "Ekstraksi dingin 18 jam biji Kolombia Huila dengan infusi kacang vanila Madagaskar dan asap kayu oak.",
      price: 62000,
      stock: 15,
      image:
        "https://images.unsplash.com/photo-1517701550927-30cf4ba1dba5?auto=format&fit=crop&w=800&q=80",
      variants: ["On The Rocks", "With Cream Float"],
      isAvailable: true,
      categoryId: categories["cold-reserve"],
    },
    {
      name: "Yuzu Espresso Tonic Noir",
      slug: "yuzu-espresso-tonic-noir",
      description:
        "Single-origin Kenya AA espresso dituang di atas artisanal botanical tonic dan perasan yuzu Jepang segar.",
      price: 64000,
      stock: 3, // sengaja di bawah 5 untuk tes alert stok menipis
      image:
        "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=800&q=80",
      variants: ["Iced Tall", "Less Ice"],
      isAvailable: true,
      categoryId: categories["cold-reserve"],
    },
    {
      name: "Pain au Chocolat Beurre d'Isigny",
      slug: "pain-au-chocolat-beurre-disigny",
      description:
        "Croissant berlapis 27 lipatan menggunakan mentega AOP Isigny-sur-Mer dan dua batang dark chocolate Belgia.",
      price: 48000,
      stock: 12,
      image:
        "https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=800&q=80",
      variants: ["Warm", "Room Temp"],
      isAvailable: true,
      categoryId: categories["french-viennoiserie"],
    },
  ];

  for (const item of products) {
    await prisma.product.upsert({
      where: { slug: item.slug },
      update: {
        name: item.name,
        description: item.description,
        price: item.price,
        stock: item.stock,
        image: item.image,
        variants: item.variants,
        isAvailable: item.isAvailable,
        categoryId: item.categoryId,
      },
      create: item,
    });
  }

  console.log(`Seeded ${products.length} luxury menu items.`);
  console.log("Database seed completed successfully.");
}

main()
  .catch((error) => {
    console.error("Error seeding database:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
