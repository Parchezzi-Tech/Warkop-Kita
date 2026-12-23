-- AlterTable
ALTER TABLE `order_items` ADD COLUMN `addons` JSON NULL,
    ADD COLUMN `bundleId` VARCHAR(191) NULL;

-- AlterTable
ALTER TABLE `orders` ADD COLUMN `cashAmount` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `cashReceived` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `changeAmount` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `customerId` VARCHAR(191) NULL,
    ADD COLUMN `nonCashAmount` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `nonCashMethod` VARCHAR(191) NULL,
    ADD COLUMN `promoName` VARCHAR(191) NULL,
    ADD COLUMN `stampsEarned` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `stampsRedeemed` INTEGER NOT NULL DEFAULT 0,
    MODIFY `paymentMethod` ENUM('CASH', 'QRIS', 'TRANSFER', 'SPLIT') NOT NULL DEFAULT 'CASH';

-- AlterTable
ALTER TABLE `products` ADD COLUMN `addons` JSON NULL;

-- AlterTable
ALTER TABLE `store_settings` ADD COLUMN `ownerWhatsApp` VARCHAR(191) NULL;

-- CreateTable
CREATE TABLE `customers` (
    `id` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `stamps` INTEGER NOT NULL DEFAULT 0,
    `totalVisits` INTEGER NOT NULL DEFAULT 0,
    `totalSpent` INTEGER NOT NULL DEFAULT 0,
    `freeRedeems` INTEGER NOT NULL DEFAULT 0,
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `customers_phone_key`(`phone`),
    INDEX `customers_name_idx`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bundles` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `price` INTEGER NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bundle_items` (
    `id` VARCHAR(191) NOT NULL,
    `bundleId` VARCHAR(191) NOT NULL,
    `productId` VARCHAR(191) NOT NULL,
    `quantity` INTEGER NOT NULL DEFAULT 1,

    INDEX `bundle_items_bundleId_idx`(`bundleId`),
    INDEX `bundle_items_productId_idx`(`productId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `promos` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `discountType` ENUM('NONE', 'FIXED', 'PERCENT') NOT NULL DEFAULT 'PERCENT',
    `discountValue` INTEGER NOT NULL DEFAULT 10,
    `startTime` VARCHAR(191) NOT NULL DEFAULT '07:00',
    `endTime` VARCHAR(191) NOT NULL DEFAULT '11:00',
    `daysOfWeek` VARCHAR(191) NOT NULL DEFAULT '0,1,2,3,4,5,6',
    `minOrder` INTEGER NOT NULL DEFAULT 0,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `order_items_bundleId_idx` ON `order_items`(`bundleId`);

-- CreateIndex
CREATE INDEX `orders_customerId_idx` ON `orders`(`customerId`);

-- AddForeignKey
ALTER TABLE `orders` ADD CONSTRAINT `orders_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `customers`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `order_items` ADD CONSTRAINT `order_items_bundleId_fkey` FOREIGN KEY (`bundleId`) REFERENCES `bundles`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bundle_items` ADD CONSTRAINT `bundle_items_bundleId_fkey` FOREIGN KEY (`bundleId`) REFERENCES `bundles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bundle_items` ADD CONSTRAINT `bundle_items_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `products`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
