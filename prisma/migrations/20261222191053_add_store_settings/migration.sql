-- CreateTable
CREATE TABLE `store_settings` (
    `id` VARCHAR(191) NOT NULL DEFAULT 'default',
    `storeName` VARCHAR(191) NOT NULL DEFAULT 'Warkop Kita',
    `address` TEXT NOT NULL,
    `openingHours` VARCHAR(191) NOT NULL DEFAULT 'Setiap Hari, 07:00 – 22:00 WIB',
    `phone` VARCHAR(191) NOT NULL DEFAULT '+62 812-3456-7890',
    `whatsappNumber` VARCHAR(191) NOT NULL DEFAULT '6281234567890',
    `email` VARCHAR(191) NOT NULL DEFAULT 'halo@warkopkita.com',
    `mapsUrl` TEXT NULL,
    `latitude` DOUBLE NULL,
    `longitude` DOUBLE NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
