-- Separate MaintenanceOrder domain from WorkOrder (Repair Orders)

-- 1. CreateTable MaintenanceOrder
CREATE TABLE `MaintenanceOrder` (
    `id` VARCHAR(191) NOT NULL,
    `orderCode` VARCHAR(191) NOT NULL,
    `equipmentId` VARCHAR(191) NOT NULL,
    `functionalUnitId` VARCHAR(191) NULL,
    `scheduleId` VARCHAR(191) NULL,
    `scheduledDueDate` DATETIME(3) NULL,
    `scheduledDueMeter` DOUBLE NULL,
    `generationKey` VARCHAR(191) NULL,
    `maintenanceType` VARCHAR(191) NOT NULL DEFAULT 'PREVENTIVE',
    `title` VARCHAR(191) NOT NULL,
    `description` TEXT NOT NULL,
    `priority` VARCHAR(191) NOT NULL DEFAULT 'MEDIUM',
    `status` VARCHAR(191) NOT NULL DEFAULT 'PENDING',
    `technicianName` VARCHAR(191) NULL,
    `assignedTechnicianId` VARCHAR(191) NULL,
    `assignedTechnicianIds` JSON NULL,
    `supporterIds` JSON NULL,
    `watcherId` VARCHAR(191) NULL,
    `plannedStartDate` DATETIME(3) NULL,
    `plannedEndDate` DATETIME(3) NULL,
    `actualStartDate` DATETIME(3) NULL,
    `actualEndDate` DATETIME(3) NULL,
    `completedAt` DATETIME(3) NULL,
    `verifiedAt` DATETIME(3) NULL,
    `closedAt` DATETIME(3) NULL,
    `summary` TEXT NULL,
    `recommendations` TEXT NULL,
    `totalCost` DOUBLE NOT NULL DEFAULT 0,
    `actualHours` DOUBLE NOT NULL DEFAULT 0,
    `version` INTEGER NOT NULL DEFAULT 1,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `MaintenanceOrder_orderCode_key`(`orderCode`),
    UNIQUE INDEX `MaintenanceOrder_generationKey_key`(`generationKey`),
    INDEX `MaintenanceOrder_scheduleId_idx`(`scheduleId`),
    INDEX `MaintenanceOrder_functionalUnitId_idx`(`functionalUnitId`),
    INDEX `MaintenanceOrder_status_createdAt_idx`(`status`, `createdAt`),
    INDEX `MaintenanceOrder_equipmentId_idx`(`equipmentId`),
    INDEX `MaintenanceOrder_assignedTechnicianId_idx`(`assignedTechnicianId`),
    INDEX `MaintenanceOrder_priority_idx`(`priority`),
    INDEX `MaintenanceOrder_createdAt_idx`(`createdAt`),
    UNIQUE INDEX `MaintenanceOrder_scheduleId_scheduledDueDate_key`(`scheduleId`, `scheduledDueDate`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 2. CreateTable MaintenanceOrderItem
CREATE TABLE `MaintenanceOrderItem` (
    `id` VARCHAR(191) NOT NULL,
    `maintenanceOrderId` VARCHAR(191) NOT NULL,
    `inventoryItemId` VARCHAR(191) NOT NULL,
    `quantity` INTEGER NOT NULL DEFAULT 1,
    `unitPrice` DOUBLE NOT NULL DEFAULT 0,

    INDEX `MaintenanceOrderItem_maintenanceOrderId_idx`(`maintenanceOrderId`),
    INDEX `MaintenanceOrderItem_inventoryItemId_idx`(`inventoryItemId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 3. CreateTable MaintenanceExecutionLog
CREATE TABLE `MaintenanceExecutionLog` (
    `id` VARCHAR(191) NOT NULL,
    `maintenanceOrderId` VARCHAR(191) NOT NULL,
    `equipmentId` VARCHAR(191) NOT NULL,
    `performedById` VARCHAR(191) NOT NULL,
    `performerUnitType` ENUM('WORKSHOP', 'TECHNICAL', 'MAINTENANCE') NOT NULL DEFAULT 'MAINTENANCE',
    `performerDepartmentId` VARCHAR(191) NULL,
    `performerDepartmentCodeSnapshot` VARCHAR(191) NULL,
    `performerDepartmentNameSnapshot` VARCHAR(191) NULL,
    `actionType` ENUM('INITIAL_CHECK', 'WORK_LOG', 'PAUSE', 'RESUME', 'ESCALATE', 'COMPLETE', 'HANDOVER_ACCEPT', 'HANDOVER_REJECT', 'QA_VERIFY', 'QA_REJECT', 'ADJUSTMENT') NOT NULL,
    `content` TEXT NOT NULL,
    `result` TEXT NULL,
    `notes` TEXT NULL,
    `recordedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `pauseReason` VARCHAR(191) NULL,
    `workDone` TEXT NULL,
    `equipmentStatusAfter` VARCHAR(191) NULL,
    `testResult` TEXT NULL,
    `conclusion` VARCHAR(191) NULL,
    `recommendations` TEXT NULL,
    `adjustedLogId` VARCHAR(191) NULL,
    `adjustmentReason` VARCHAR(191) NULL,

    UNIQUE INDEX `MaintenanceExecutionLog_adjustedLogId_key`(`adjustedLogId`),
    INDEX `MaintenanceExecutionLog_maintenanceOrderId_recordedAt_idx`(`maintenanceOrderId`, `recordedAt`),
    INDEX `MaintenanceExecutionLog_equipmentId_idx`(`equipmentId`),
    INDEX `MaintenanceExecutionLog_performedById_idx`(`performedById`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 4. CreateTable MaintenanceWorkSession
CREATE TABLE `MaintenanceWorkSession` (
    `id` VARCHAR(191) NOT NULL,
    `maintenanceOrderId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `sessionIndex` INTEGER NOT NULL DEFAULT 1,
    `startedAt` DATETIME(3) NOT NULL,
    `endedAt` DATETIME(3) NULL,
    `durationMinutes` INTEGER NULL,
    `durationHours` DOUBLE NULL,
    `taskContent` TEXT NULL,
    `resultNotes` TEXT NULL,
    `photos` LONGTEXT NULL,
    `materialsUsed` LONGTEXT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'IN_PROGRESS',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `MaintenanceWorkSession_maintenanceOrderId_startedAt_idx`(`maintenanceOrderId`, `startedAt`),
    INDEX `MaintenanceWorkSession_userId_status_idx`(`userId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- 5. Alter shared tables to link MaintenanceOrder
ALTER TABLE `ScheduleHistory` ADD COLUMN `maintenanceOrderId` VARCHAR(191) NULL;
CREATE INDEX `ScheduleHistory_maintenanceOrderId_idx` ON `ScheduleHistory`(`maintenanceOrderId`);

ALTER TABLE `InventoryTransaction`
    ADD COLUMN `maintenanceOrderId` VARCHAR(191) NULL,
    ADD COLUMN `maintenanceOrderItemId` VARCHAR(191) NULL;
CREATE INDEX `InventoryTransaction_maintenanceOrderId_idx` ON `InventoryTransaction`(`maintenanceOrderId`);

ALTER TABLE `Attachment`
    ADD COLUMN `maintenanceOrderId` VARCHAR(191) NULL,
    ADD COLUMN `maintenanceExecutionLogId` VARCHAR(191) NULL;
CREATE INDEX `Attachment_maintenanceOrderId_idx` ON `Attachment`(`maintenanceOrderId`);

ALTER TABLE `ChecklistExecution`
    MODIFY `workOrderId` VARCHAR(191) NULL,
    ADD COLUMN `maintenanceOrderId` VARCHAR(191) NULL;
CREATE INDEX `ChecklistExecution_maintenanceOrderId_idx` ON `ChecklistExecution`(`maintenanceOrderId`);

-- 6. Foreign Keys
ALTER TABLE `MaintenanceOrder`
    ADD CONSTRAINT `MaintenanceOrder_equipmentId_fkey` FOREIGN KEY (`equipmentId`) REFERENCES `Equipment`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT `MaintenanceOrder_functionalUnitId_fkey` FOREIGN KEY (`functionalUnitId`) REFERENCES `EquipmentFunctionalUnit`(`id`) ON DELETE SET NULL ON UPDATE CASCADE,
    ADD CONSTRAINT `MaintenanceOrder_scheduleId_fkey` FOREIGN KEY (`scheduleId`) REFERENCES `MaintenanceSchedule`(`id`) ON DELETE SET NULL ON UPDATE CASCADE,
    ADD CONSTRAINT `MaintenanceOrder_assignedTechnicianId_fkey` FOREIGN KEY (`assignedTechnicianId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT `MaintenanceOrder_watcherId_fkey` FOREIGN KEY (`watcherId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `MaintenanceOrderItem`
    ADD CONSTRAINT `MaintenanceOrderItem_maintenanceOrderId_fkey` FOREIGN KEY (`maintenanceOrderId`) REFERENCES `MaintenanceOrder`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT `MaintenanceOrderItem_inventoryItemId_fkey` FOREIGN KEY (`inventoryItemId`) REFERENCES `InventoryItem`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `MaintenanceExecutionLog`
    ADD CONSTRAINT `MaintenanceExecutionLog_maintenanceOrderId_fkey` FOREIGN KEY (`maintenanceOrderId`) REFERENCES `MaintenanceOrder`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT `MaintenanceExecutionLog_equipmentId_fkey` FOREIGN KEY (`equipmentId`) REFERENCES `Equipment`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT `MaintenanceExecutionLog_performedById_fkey` FOREIGN KEY (`performedById`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT `MaintenanceExecutionLog_adjustedLogId_fkey` FOREIGN KEY (`adjustedLogId`) REFERENCES `MaintenanceExecutionLog`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

ALTER TABLE `MaintenanceWorkSession`
    ADD CONSTRAINT `MaintenanceWorkSession_maintenanceOrderId_fkey` FOREIGN KEY (`maintenanceOrderId`) REFERENCES `MaintenanceOrder`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
    ADD CONSTRAINT `MaintenanceWorkSession_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `ScheduleHistory`
    ADD CONSTRAINT `ScheduleHistory_maintenanceOrderId_fkey` FOREIGN KEY (`maintenanceOrderId`) REFERENCES `MaintenanceOrder`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `InventoryTransaction`
    ADD CONSTRAINT `InventoryTransaction_maintenanceOrderId_fkey` FOREIGN KEY (`maintenanceOrderId`) REFERENCES `MaintenanceOrder`(`id`) ON DELETE SET NULL ON UPDATE CASCADE,
    ADD CONSTRAINT `InventoryTransaction_maintenanceOrderItemId_fkey` FOREIGN KEY (`maintenanceOrderItemId`) REFERENCES `MaintenanceOrderItem`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `Attachment`
    ADD CONSTRAINT `Attachment_maintenanceOrderId_fkey` FOREIGN KEY (`maintenanceOrderId`) REFERENCES `MaintenanceOrder`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
    ADD CONSTRAINT `Attachment_maintenanceExecutionLogId_fkey` FOREIGN KEY (`maintenanceExecutionLogId`) REFERENCES `MaintenanceExecutionLog`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE `ChecklistExecution`
    ADD CONSTRAINT `ChecklistExecution_maintenanceOrderId_fkey` FOREIGN KEY (`maintenanceOrderId`) REFERENCES `MaintenanceOrder`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
