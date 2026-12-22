-- AlterTable
ALTER TABLE `orders` ADD COLUMN `discountAmount` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `discountType` ENUM('NONE', 'FIXED', 'PERCENT') NOT NULL DEFAULT 'NONE',
    ADD COLUMN `discountValue` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `subtotalAmount` INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE `expenses` (
    `id` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `amount` INTEGER NOT NULL,
    `source` ENUM('CASH_DRAWER', 'TRANSFER') NOT NULL DEFAULT 'CASH_DRAWER',
    `notes` TEXT NULL,
    `recordedById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `expenses_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `shift_closings` (
    `id` VARCHAR(191) NOT NULL,
    `openingCash` INTEGER NOT NULL DEFAULT 0,
    `cashSales` INTEGER NOT NULL DEFAULT 0,
    `qrisSales` INTEGER NOT NULL DEFAULT 0,
    `transferSales` INTEGER NOT NULL DEFAULT 0,
    `totalSales` INTEGER NOT NULL DEFAULT 0,
    `totalDiscount` INTEGER NOT NULL DEFAULT 0,
    `cashExpenses` INTEGER NOT NULL DEFAULT 0,
    `otherExpenses` INTEGER NOT NULL DEFAULT 0,
    `expectedCash` INTEGER NOT NULL DEFAULT 0,
    `actualCash` INTEGER NOT NULL DEFAULT 0,
    `difference` INTEGER NOT NULL DEFAULT 0,
    `ordersCount` INTEGER NOT NULL DEFAULT 0,
    `notes` TEXT NULL,
    `closedById` VARCHAR(191) NULL,
    `periodStart` DATETIME(3) NOT NULL,
    `closedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `shift_closings_closedAt_idx`(`closedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `orders_paymentStatus_idx` ON `orders`(`paymentStatus`);

-- AddForeignKey
ALTER TABLE `expenses` ADD CONSTRAINT `expenses_recordedById_fkey` FOREIGN KEY (`recordedById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `shift_closings` ADD CONSTRAINT `shift_closings_closedById_fkey` FOREIGN KEY (`closedById`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
