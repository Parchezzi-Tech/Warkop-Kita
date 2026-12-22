-- AlterTable
ALTER TABLE `store_settings` ADD COLUMN `aboutSubtitle` TEXT NULL,
    ADD COLUMN `aboutTitle` VARCHAR(191) NOT NULL DEFAULT 'Sederhana, hangat, dan selalu konsisten.',
    ADD COLUMN `footerTagline` TEXT NULL,
    ADD COLUMN `heroDescription` TEXT NULL,
    ADD COLUMN `heroEyebrow` VARCHAR(191) NOT NULL DEFAULT 'Selamat Datang di Warkop Kita',
    ADD COLUMN `heroHighlight` VARCHAR(191) NOT NULL DEFAULT 'selalu siap melayani.',
    ADD COLUMN `heroImageUrl` TEXT NULL,
    ADD COLUMN `heroTitle` VARCHAR(191) NOT NULL DEFAULT 'Kopi hangat, suasana nyaman,',
    ADD COLUMN `highlightsJson` JSON NULL,
    ADD COLUMN `splineSceneUrl` TEXT NULL,
    ADD COLUMN `tagline` VARCHAR(191) NOT NULL DEFAULT 'Kopi & Ruang Kumpul';

-- AlterTable
ALTER TABLE `users` MODIFY `role` ENUM('ADMIN', 'OWNER', 'CASHIER', 'BARISTA') NOT NULL DEFAULT 'ADMIN';
