-- CreateTable
CREATE TABLE `User` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `role` VARCHAR(191) NOT NULL DEFAULT 'TECHNICIAN',
    `specialty` VARCHAR(191) NULL,
    `status` ENUM('AVAILABLE', 'BUSY', 'ON_LEAVE') NOT NULL DEFAULT 'AVAILABLE',
    `department` VARCHAR(191) NULL,
    `managedDepartments` TEXT NULL,
    `avatar` VARCHAR(191) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `accessBlocked` BOOLEAN NOT NULL DEFAULT false,
    `hrmIsActive` BOOLEAN NULL,
    `mergedIntoId` VARCHAR(191) NULL,
    `mergedAt` DATETIME(3) NULL,
    `hrmId` VARCHAR(191) NULL,
    `dataSource` ENUM('LOCAL', 'HRM') NOT NULL DEFAULT 'LOCAL',
    `lastHrmSyncedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `version` INTEGER NOT NULL DEFAULT 1,
    `roleId` VARCHAR(191) NULL,
    `customPermissions` TEXT NULL,
    `dataScopeOverride` VARCHAR(32) NULL,

    UNIQUE INDEX `User_email_key`(`email`),
    UNIQUE INDEX `User_hrmId_key`(`hrmId`),
    INDEX `User_name_idx`(`name`),
    INDEX `User_role_idx`(`role`),
    INDEX `User_dataSource_isActive_idx`(`dataSource`, `isActive`),
    INDEX `User_mergedIntoId_idx`(`mergedIntoId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `UserMergePreview` (
    `id` VARCHAR(191) NOT NULL,
    `sourceUserId` VARCHAR(191) NOT NULL,
    `targetUserId` VARCHAR(191) NOT NULL,
    `actorUserId` VARCHAR(191) NOT NULL,
    `fingerprint` VARCHAR(64) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `consumedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `UserMergePreview_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `UserMergeAudit` (
    `id` VARCHAR(191) NOT NULL,
    `previewId` VARCHAR(191) NOT NULL,
    `sourceUserId` VARCHAR(191) NOT NULL,
    `targetUserId` VARCHAR(191) NOT NULL,
    `actorUserId` VARCHAR(191) NOT NULL,
    `reason` TEXT NOT NULL,
    `evidence` TEXT NOT NULL,
    `sourceSnapshot` JSON NOT NULL,
    `targetSnapshot` JSON NOT NULL,
    `changes` JSON NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `UserMergeAudit_previewId_key`(`previewId`),
    INDEX `UserMergeAudit_sourceUserId_idx`(`sourceUserId`),
    INDEX `UserMergeAudit_targetUserId_createdAt_idx`(`targetUserId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `BrowserSession` (
    `id` VARCHAR(64) NOT NULL,
    `hrmId` VARCHAR(191) NOT NULL,
    `refreshToken` TEXT NOT NULL,
    `accessToken` TEXT NULL,
    `refreshedAt` DATETIME(3) NULL,
    `state` VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    `source` VARCHAR(32) NOT NULL DEFAULT 'UNKNOWN',
    `tokenOwnership` VARCHAR(16) NOT NULL DEFAULT 'UNKNOWN',
    `expiresAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `BrowserSession_expiresAt_idx`(`expiresAt`),
    INDEX `BrowserSession_hrmId_state_idx`(`hrmId`, `state`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `BrowserAuthOperation` (
    `id` VARCHAR(64) NOT NULL,
    `fingerprint` VARCHAR(64) NOT NULL,
    `result` TEXT NULL,
    `sessionId` VARCHAR(64) NULL,
    `state` VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    `expiresAt` DATETIME(3) NOT NULL,

    INDEX `BrowserAuthOperation_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `HrmRevocationTask` (
    `id` VARCHAR(64) NOT NULL,
    `hrmId` VARCHAR(191) NOT NULL,
    `refreshToken` TEXT NOT NULL,
    `attempts` INTEGER NOT NULL DEFAULT 0,
    `availableAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `expiresAt` DATETIME(3) NOT NULL,

    INDEX `HrmRevocationTask_availableAt_idx`(`availableAt`),
    INDEX `HrmRevocationTask_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `UserConnectionLog` (
    `id` VARCHAR(64) NOT NULL,
    `userId` VARCHAR(64) NOT NULL,
    `hrmId` VARCHAR(64) NULL,
    `userName` VARCHAR(191) NOT NULL,
    `department` VARCHAR(191) NULL,
    `role` VARCHAR(64) NOT NULL,
    `socketId` VARCHAR(128) NOT NULL,
    `status` VARCHAR(32) NOT NULL DEFAULT 'CONNECTED',
    `connectedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `lastSeenAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `disconnectedAt` DATETIME(3) NULL,
    `reconnectCount` INTEGER NOT NULL DEFAULT 1,
    `ipAddress` VARCHAR(64) NULL,
    `userAgent` TEXT NULL,

    INDEX `idx_user_conn`(`userId`, `connectedAt`),
    INDEX `idx_conn_status`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Role` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NULL,
    `permissions` TEXT NOT NULL,
    `dataScope` VARCHAR(32) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Role_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Equipment` (
    `id` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `oldCode` VARCHAR(191) NULL,
    `accountingCode` VARCHAR(191) NULL,
    `name` VARCHAR(191) NOT NULL,
    `category` VARCHAR(191) NOT NULL,
    `department` VARCHAR(191) NULL,
    `location` VARCHAR(191) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'OPERATIONAL',
    `purchaseDate` DATETIME(3) NULL,
    `warrantyPeriod` VARCHAR(191) NULL,
    `image` VARCHAR(191) NULL,
    `serialNumber` VARCHAR(191) NULL,
    `specs` VARCHAR(191) NULL,
    `notes` VARCHAR(191) NULL,
    `functionalUnit` VARCHAR(191) NULL,
    `currentOperatingHours` DOUBLE NOT NULL DEFAULT 0,
    `isCritical` BOOLEAN NOT NULL DEFAULT false,
    `standardSpeedPerHour` DOUBLE NULL,
    `outputUnit` VARCHAR(191) NULL,
    `plannedShiftMinutes` INTEGER NOT NULL DEFAULT 480,
    `oeeTarget` DOUBLE NOT NULL DEFAULT 85,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `version` INTEGER NOT NULL DEFAULT 1,

    UNIQUE INDEX `Equipment_code_key`(`code`),
    UNIQUE INDEX `Equipment_accountingCode_key`(`accountingCode`),
    INDEX `Equipment_status_idx`(`status`),
    INDEX `Equipment_category_idx`(`category`),
    INDEX `Equipment_department_idx`(`department`),
    INDEX `Equipment_oldCode_idx`(`oldCode`),
    INDEX `Equipment_isCritical_idx`(`isCritical`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `MaintenanceRequest` (
    `initialRespondedAt` DATETIME(3) NULL,
    `id` VARCHAR(191) NOT NULL,
    `requestCode` VARCHAR(191) NOT NULL,
    `equipmentId` VARCHAR(191) NOT NULL,
    `functionalUnitId` VARCHAR(191) NULL,
    `title` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NOT NULL,
    `priority` VARCHAR(191) NOT NULL DEFAULT 'MEDIUM',
    `status` VARCHAR(191) NOT NULL DEFAULT 'PENDING',
    `reporterId` VARCHAR(191) NULL,
    `reporterName` VARCHAR(191) NOT NULL,
    `department` VARCHAR(191) NULL,
    `images` VARCHAR(191) NULL,
    `rejectedReason` VARCHAR(191) NULL,
    `returnedReason` VARCHAR(191) NULL,
    `cancelledReason` VARCHAR(191) NULL,
    `cancelledAt` DATETIME(3) NULL,
    `cancelledById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `version` INTEGER NOT NULL DEFAULT 1,

    UNIQUE INDEX `MaintenanceRequest_requestCode_key`(`requestCode`),
    INDEX `MaintenanceRequest_equipmentId_idx`(`equipmentId`),
    INDEX `MaintenanceRequest_functionalUnitId_idx`(`functionalUnitId`),
    INDEX `MaintenanceRequest_reporterId_idx`(`reporterId`),
    INDEX `MaintenanceRequest_status_createdAt_idx`(`status`, `createdAt`),
    INDEX `MaintenanceRequest_priority_idx`(`priority`),
    INDEX `MaintenanceRequest_createdAt_idx`(`createdAt`),
    INDEX `MaintenanceRequest_initialRespondedAt_idx`(`initialRespondedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `WorkOrder` (
    `initialRespondedAt` DATETIME(3) NULL,
    `id` VARCHAR(191) NOT NULL,
    `orderCode` VARCHAR(191) NOT NULL,
    `equipmentId` VARCHAR(191) NOT NULL,
    `functionalUnitId` VARCHAR(191) NULL,
    `requestId` VARCHAR(191) NULL,
    `title` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NOT NULL,
    `priority` VARCHAR(191) NOT NULL DEFAULT 'MEDIUM',
    `status` VARCHAR(191) NOT NULL DEFAULT 'PENDING',
    `technicianName` VARCHAR(191) NULL,
    `plannedStartDate` DATETIME(3) NULL,
    `plannedEndDate` DATETIME(3) NULL,
    `actualStartDate` DATETIME(3) NULL,
    `actualEndDate` DATETIME(3) NULL,
    `failureCause` VARCHAR(191) NULL,
    `solution` VARCHAR(191) NULL,
    `totalCost` DOUBLE NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `completedAt` DATETIME(3) NULL,
    `verifiedAt` DATETIME(3) NULL,
    `closedAt` DATETIME(3) NULL,
    `scheduleId` VARCHAR(191) NULL,
    `scheduledDueDate` DATETIME(3) NULL,
    `scheduledDueMeter` DOUBLE NULL,
    `generationKey` VARCHAR(191) NULL,
    `assignedTechnicianId` VARCHAR(191) NULL,
    `assignedTechnicianIds` JSON NULL,
    `supporterIds` JSON NULL,
    `watcherId` VARCHAR(191) NULL,
    `handlingRoute` ENUM('WORKSHOP_SELF_HANDLE', 'TECHNICAL_MAINTENANCE_SUPPORT') NOT NULL DEFAULT 'WORKSHOP_SELF_HANDLE',
    `classificationNotes` TEXT NULL,
    `classificationResult` VARCHAR(191) NULL,
    `classificationReporterId` VARCHAR(191) NULL,
    `actualHours` DOUBLE NOT NULL DEFAULT 0,

    UNIQUE INDEX `WorkOrder_orderCode_key`(`orderCode`),
    UNIQUE INDEX `WorkOrder_requestId_key`(`requestId`),
    UNIQUE INDEX `WorkOrder_generationKey_key`(`generationKey`),
    INDEX `WorkOrder_scheduleId_idx`(`scheduleId`),
    INDEX `WorkOrder_functionalUnitId_idx`(`functionalUnitId`),
    INDEX `WorkOrder_status_createdAt_idx`(`status`, `createdAt`),
    INDEX `WorkOrder_equipmentId_idx`(`equipmentId`),
    INDEX `WorkOrder_assignedTechnicianId_idx`(`assignedTechnicianId`),
    INDEX `WorkOrder_priority_idx`(`priority`),
    INDEX `WorkOrder_createdAt_idx`(`createdAt`),
    UNIQUE INDEX `WorkOrder_scheduleId_scheduledDueDate_key`(`scheduleId`, `scheduledDueDate`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `WorkOrderItem` (
    `id` VARCHAR(191) NOT NULL,
    `workOrderId` VARCHAR(191) NOT NULL,
    `inventoryItemId` VARCHAR(191) NOT NULL,
    `quantity` INTEGER NOT NULL DEFAULT 1,
    `unitPrice` DOUBLE NOT NULL DEFAULT 0,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `MaintenanceSchedule` (
    `id` VARCHAR(191) NOT NULL,
    `scheduleCode` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NULL,
    `equipmentId` VARCHAR(191) NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'DRAFT',
    `frequencyType` VARCHAR(191) NOT NULL,
    `frequencyInterval` INTEGER NOT NULL DEFAULT 1,
    `startDate` DATETIME(3) NOT NULL,
    `nextDueDate` DATETIME(3) NULL,
    `lastGeneratedAt` DATETIME(3) NULL,
    `lastCompletedAt` DATETIME(3) NULL,
    `endDate` DATETIME(3) NULL,
    `estimatedDurationMinutes` INTEGER NULL,
    `defaultPriority` VARCHAR(191) NOT NULL DEFAULT 'MEDIUM',
    `assignedTechnicianId` VARCHAR(191) NULL,
    `createdById` VARCHAR(191) NOT NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `pausedAt` DATETIME(3) NULL,
    `pausedById` VARCHAR(191) NULL,
    `pauseReason` VARCHAR(191) NULL,
    `cancelledAt` DATETIME(3) NULL,
    `cancelledById` VARCHAR(191) NULL,
    `cancelReason` VARCHAR(191) NULL,
    `leadTimeDays` INTEGER NOT NULL DEFAULT 0,
    `autoGenerate` BOOLEAN NOT NULL DEFAULT true,
    `notes` VARCHAR(191) NULL,
    `checklistJson` VARCHAR(191) NULL,
    `anchorDayOfMonth` INTEGER NULL,
    `lastTriggerMeter` DOUBLE NULL,
    `nextDueMeter` DOUBLE NULL,

    UNIQUE INDEX `MaintenanceSchedule_scheduleCode_key`(`scheduleCode`),
    INDEX `MaintenanceSchedule_status_nextDueDate_idx`(`status`, `nextDueDate`),
    INDEX `MaintenanceSchedule_equipmentId_idx`(`equipmentId`),
    INDEX `MaintenanceSchedule_assignedTechnicianId_idx`(`assignedTechnicianId`),
    INDEX `MaintenanceSchedule_frequencyType_idx`(`frequencyType`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ScheduleHistory` (
    `id` VARCHAR(191) NOT NULL,
    `scheduleId` VARCHAR(191) NOT NULL,
    `action` VARCHAR(191) NOT NULL,
    `fromStatus` VARCHAR(191) NULL,
    `toStatus` VARCHAR(191) NULL,
    `reason` VARCHAR(191) NULL,
    `actedById` VARCHAR(191) NULL,
    `versionBefore` INTEGER NULL,
    `versionAfter` INTEGER NULL,
    `workOrderId` VARCHAR(191) NULL,
    `maintenanceOrderId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `ScheduleHistory_scheduleId_createdAt_idx`(`scheduleId`, `createdAt`),
    INDEX `ScheduleHistory_maintenanceOrderId_idx`(`maintenanceOrderId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `InventoryItem` (
    `id` VARCHAR(191) NOT NULL,
    `itemCode` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `category` VARCHAR(191) NOT NULL,
    `quantity` INTEGER NOT NULL DEFAULT 0,
    `unit` VARCHAR(191) NOT NULL,
    `minQuantity` INTEGER NOT NULL DEFAULT 5,
    `unitPrice` DOUBLE NOT NULL DEFAULT 0,
    `location` VARCHAR(191) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `specs` TEXT NULL,
    `imageUrl` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `version` INTEGER NOT NULL DEFAULT 1,

    UNIQUE INDEX `InventoryItem_itemCode_key`(`itemCode`),
    INDEX `InventoryItem_category_idx`(`category`),
    INDEX `InventoryItem_isActive_idx`(`isActive`),
    INDEX `InventoryItem_location_idx`(`location`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `EquipmentSparePart` (
    `id` VARCHAR(191) NOT NULL,
    `equipmentId` VARCHAR(191) NOT NULL,
    `sparePartId` VARCHAR(191) NOT NULL,
    `role` VARCHAR(191) NULL,
    `quantityPerEquipment` INTEGER NOT NULL DEFAULT 1,
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `EquipmentSparePart_equipmentId_idx`(`equipmentId`),
    INDEX `EquipmentSparePart_sparePartId_idx`(`sparePartId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `WorkflowHistory` (
    `id` VARCHAR(191) NOT NULL,
    `entityType` VARCHAR(191) NOT NULL,
    `entityId` VARCHAR(191) NOT NULL,
    `action` VARCHAR(191) NOT NULL,
    `fromStatus` VARCHAR(191) NULL,
    `toStatus` VARCHAR(191) NULL,
    `performedById` VARCHAR(191) NULL,
    `actedById` VARCHAR(191) NULL,
    `comment` TEXT NULL,
    `reason` TEXT NULL,
    `metadata` TEXT NULL,
    `requestVersionBefore` INTEGER NULL,
    `requestVersionAfter` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `InventoryTransaction` (
    `id` VARCHAR(191) NOT NULL,
    `inventoryItemId` VARCHAR(191) NOT NULL,
    `workOrderId` VARCHAR(191) NULL,
    `workOrderItemId` VARCHAR(191) NULL,
    `maintenanceOrderId` VARCHAR(191) NULL,
    `maintenanceOrderItemId` VARCHAR(191) NULL,
    `transactionType` VARCHAR(191) NOT NULL,
    `quantity` INTEGER NOT NULL,
    `unitPrice` DOUBLE NOT NULL,
    `totalAmount` DOUBLE NOT NULL,
    `quantityBefore` INTEGER NOT NULL,
    `quantityAfter` INTEGER NOT NULL,
    `reason` VARCHAR(191) NULL,
    `reference` VARCHAR(191) NULL,
    `referenceCode` VARCHAR(191) NULL,
    `actedById` VARCHAR(191) NULL,
    `inventoryVersionBefore` INTEGER NULL,
    `inventoryVersionAfter` INTEGER NULL,
    `clientTransactionId` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `issueKey` VARCHAR(191) NULL,
    `fabricationOrderId` VARCHAR(191) NULL,
    `receiptId` VARCHAR(191) NULL,

    UNIQUE INDEX `InventoryTransaction_clientTransactionId_key`(`clientTransactionId`),
    UNIQUE INDEX `InventoryTransaction_issueKey_key`(`issueKey`),
    INDEX `InventoryTransaction_inventoryItemId_createdAt_idx`(`inventoryItemId`, `createdAt`),
    INDEX `InventoryTransaction_transactionType_idx`(`transactionType`),
    INDEX `InventoryTransaction_createdAt_idx`(`createdAt`),
    INDEX `InventoryTransaction_referenceCode_idx`(`referenceCode`),
    INDEX `InventoryTransaction_maintenanceOrderId_idx`(`maintenanceOrderId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `InventoryReceipt` (
    `id` VARCHAR(191) NOT NULL,
    `receiptCode` VARCHAR(191) NOT NULL,
    `supplierName` VARCHAR(191) NULL,
    `invoiceNumber` VARCHAR(191) NULL,
    `receivedDate` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `totalAmount` DOUBLE NOT NULL DEFAULT 0,
    `notes` TEXT NULL,
    `createdById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `InventoryReceipt_receiptCode_key`(`receiptCode`),
    INDEX `InventoryReceipt_receiptCode_idx`(`receiptCode`),
    INDEX `InventoryReceipt_receivedDate_idx`(`receivedDate`),
    INDEX `InventoryReceipt_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `InventoryReceiptItem` (
    `id` VARCHAR(191) NOT NULL,
    `receiptId` VARCHAR(191) NOT NULL,
    `inventoryItemId` VARCHAR(191) NOT NULL,
    `quantity` INTEGER NOT NULL DEFAULT 1,
    `unitPrice` DOUBLE NOT NULL DEFAULT 0,
    `totalPrice` DOUBLE NOT NULL DEFAULT 0,
    `notes` VARCHAR(191) NULL,

    INDEX `InventoryReceiptItem_receiptId_idx`(`receiptId`),
    INDEX `InventoryReceiptItem_inventoryItemId_idx`(`inventoryItemId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Attachment` (
    `id` VARCHAR(191) NOT NULL,
    `entityType` VARCHAR(191) NOT NULL,
    `entityId` VARCHAR(191) NOT NULL,
    `fileName` VARCHAR(191) NOT NULL,
    `originalName` VARCHAR(191) NOT NULL,
    `fileType` VARCHAR(191) NOT NULL,
    `fileSize` INTEGER NOT NULL,
    `storagePath` VARCHAR(191) NOT NULL,
    `uploadedById` VARCHAR(191) NULL,
    `description` VARCHAR(191) NULL,
    `checksum` VARCHAR(191) NOT NULL,
    `isDeleted` BOOLEAN NOT NULL DEFAULT false,
    `deletedAt` DATETIME(3) NULL,
    `version` INTEGER NOT NULL DEFAULT 1,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `workOrderId` VARCHAR(191) NULL,
    `executionLogId` VARCHAR(191) NULL,
    `maintenanceOrderId` VARCHAR(191) NULL,
    `maintenanceExecutionLogId` VARCHAR(191) NULL,
    `photoCategory` VARCHAR(191) NULL,

    INDEX `Attachment_entityType_entityId_idx`(`entityType`, `entityId`),
    INDEX `Attachment_maintenanceOrderId_idx`(`maintenanceOrderId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ChecklistLibraryItem` (
    `id` VARCHAR(191) NOT NULL,
    `category` VARCHAR(191) NOT NULL,
    `itemText` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ChecklistTemplate` (
    `id` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NULL,
    `category` VARCHAR(191) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `version` INTEGER NOT NULL DEFAULT 1,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `ChecklistTemplate_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ChecklistTemplateItem` (
    `id` VARCHAR(191) NOT NULL,
    `templateId` VARCHAR(191) NOT NULL,
    `itemIndex` INTEGER NOT NULL,
    `itemText` VARCHAR(191) NOT NULL,
    `isRequired` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `ChecklistTemplateItem_templateId_itemIndex_key`(`templateId`, `itemIndex`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ChecklistExecution` (
    `id` VARCHAR(191) NOT NULL,
    `workOrderId` VARCHAR(191) NULL,
    `maintenanceOrderId` VARCHAR(191) NULL,
    `executedById` VARCHAR(191) NULL,
    `cancelledById` VARCHAR(191) NULL,
    `cancelledAt` DATETIME(3) NULL,
    `cancelReason` VARCHAR(191) NULL,
    `startedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `completedAt` DATETIME(3) NULL,
    `templateVersion` INTEGER NOT NULL DEFAULT 1,
    `status` ENUM('DRAFT', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'DRAFT',
    `result` ENUM('PASSED', 'FAILED') NULL,
    `version` INTEGER NOT NULL DEFAULT 1,

    INDEX `ChecklistExecution_maintenanceOrderId_idx`(`maintenanceOrderId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ChecklistExecutionItem` (
    `id` VARCHAR(191) NOT NULL,
    `executionId` VARCHAR(191) NOT NULL,
    `itemIndex` INTEGER NOT NULL,
    `itemText` VARCHAR(191) NOT NULL,
    `status` ENUM('NOT_CHECKED', 'PASSED', 'FAILED', 'NA') NOT NULL DEFAULT 'NOT_CHECKED',
    `comment` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `ChecklistExecutionItem_executionId_itemIndex_key`(`executionId`, `itemIndex`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `EquipmentCategory` (
    `id` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `EquipmentCategory_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Location` (
    `id` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,
    `responsibleTechId` VARCHAR(191) NULL,

    UNIQUE INDEX `Location_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ProductionLine` (
    `id` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `ProductionLine_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `SystemSetting` (
    `id` VARCHAR(191) NOT NULL,
    `key` VARCHAR(191) NOT NULL,
    `value` LONGTEXT NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `SystemSetting_key_key`(`key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Notification` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NULL,
    `role` VARCHAR(191) NULL,
    `department` VARCHAR(191) NULL,
    `title` VARCHAR(191) NOT NULL,
    `message` VARCHAR(191) NOT NULL,
    `isRead` BOOLEAN NOT NULL DEFAULT false,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `WorkOrderExecutionLog` (
    `id` VARCHAR(191) NOT NULL,
    `workOrderId` VARCHAR(191) NOT NULL,
    `equipmentId` VARCHAR(191) NOT NULL,
    `performedById` VARCHAR(191) NOT NULL,
    `performerUnitType` ENUM('WORKSHOP', 'TECHNICAL', 'MAINTENANCE') NOT NULL,
    `performerDepartmentId` VARCHAR(191) NULL,
    `performerDepartmentCodeSnapshot` VARCHAR(191) NULL,
    `performerDepartmentNameSnapshot` VARCHAR(191) NULL,
    `handlingRoute` ENUM('WORKSHOP_SELF_HANDLE', 'TECHNICAL_MAINTENANCE_SUPPORT') NOT NULL,
    `actionType` ENUM('START', 'LOG', 'PAUSE', 'RESUME', 'COMPLETE', 'ESCALATE', 'CLASSIFY', 'ASSIGN', 'HANDOVER_SUBMIT', 'HANDOVER_ACCEPT', 'HANDOVER_REJECT', 'CORRECTION', 'INITIAL_ASSESSMENT') NOT NULL,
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

    UNIQUE INDEX `WorkOrderExecutionLog_adjustedLogId_key`(`adjustedLogId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `WorkOrderWorkSession` (
    `id` VARCHAR(191) NOT NULL,
    `workOrderId` VARCHAR(191) NOT NULL,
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

    INDEX `WorkOrderWorkSession_workOrderId_startedAt_idx`(`workOrderId`, `startedAt`),
    INDEX `WorkOrderWorkSession_userId_status_idx`(`userId`, `status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `EquipmentParameter` (
    `id` VARCHAR(191) NOT NULL,
    `equipmentId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `unit` VARCHAR(191) NULL,
    `minSpec` DOUBLE NULL,
    `maxSpec` DOUBLE NULL,
    `standardValue` DOUBLE NULL,
    `displayOrder` INTEGER NOT NULL DEFAULT 0,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `EquipmentParameter_equipmentId_displayOrder_idx`(`equipmentId`, `displayOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StandardParameter` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `unit` VARCHAR(191) NULL,
    `minSpec` DOUBLE NULL,
    `maxSpec` DOUBLE NULL,
    `description` VARCHAR(191) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `StandardParameter_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `StandardTechnicalSpec` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `unit` VARCHAR(191) NULL,
    `category` VARCHAR(191) NULL,
    `description` VARCHAR(191) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `StandardTechnicalSpec_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `EquipmentTechnicalSpec` (
    `id` VARCHAR(191) NOT NULL,
    `equipmentId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `value` VARCHAR(191) NOT NULL,
    `unit` VARCHAR(191) NULL,
    `category` VARCHAR(191) NULL,
    `notes` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `FunctionalUnitLibrary` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NULL,
    `category` VARCHAR(191) NULL,
    `description` TEXT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `FunctionalUnitLibrary_name_key`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `EquipmentFunctionalUnit` (
    `id` VARCHAR(191) NOT NULL,
    `equipmentId` VARCHAR(191) NOT NULL,
    `libraryId` VARCHAR(191) NULL,
    `code` VARCHAR(191) NULL,
    `name` VARCHAR(191) NOT NULL,
    `description` TEXT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'OPERATIONAL',
    `orderIndex` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `EquipmentFunctionalUnit_equipmentId_idx`(`equipmentId`),
    INDEX `EquipmentFunctionalUnit_libraryId_idx`(`libraryId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `OperationLog` (
    `id` VARCHAR(191) NOT NULL,
    `equipmentId` VARCHAR(191) NOT NULL,
    `parameterId` VARCHAR(191) NOT NULL,
    `value` DOUBLE NOT NULL,
    `isOutlier` BOOLEAN NOT NULL DEFAULT false,
    `recordedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `recordedById` VARCHAR(191) NOT NULL,
    `notes` TEXT NULL,
    `isVoided` BOOLEAN NOT NULL DEFAULT false,
    `voidReason` TEXT NULL,
    `voidedAt` DATETIME(3) NULL,
    `voidedById` VARCHAR(191) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ProductSpeedConfig` (
    `id` VARCHAR(191) NOT NULL,
    `equipmentId` VARCHAR(191) NOT NULL,
    `productGroup` VARCHAR(191) NOT NULL,
    `speedPerHour` DOUBLE NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `ProductSpeedConfig_equipmentId_productGroup_key`(`equipmentId`, `productGroup`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `EquipmentOeeRecord` (
    `id` VARCHAR(191) NOT NULL,
    `recordCode` VARCHAR(191) NOT NULL,
    `equipmentId` VARCHAR(191) NOT NULL,
    `recordDate` DATETIME(3) NOT NULL,
    `shift` VARCHAR(191) NOT NULL DEFAULT 'CA_1',
    `batchNumber` VARCHAR(191) NULL,
    `productName` VARCHAR(191) NULL,
    `productCode` VARCHAR(191) NULL,
    `productGroup` VARCHAR(191) NULL,
    `batchOeeId` TEXT NULL,
    `pa2PlanTimeMinutes` DOUBLE NULL,
    `shiftDurationMinutes` DOUBLE NOT NULL DEFAULT 480,
    `plannedDowntimeMinutes` DOUBLE NOT NULL DEFAULT 0,
    `plannedProductionMinutes` DOUBLE NOT NULL DEFAULT 480,
    `unplannedDowntimeMinutes` DOUBLE NOT NULL DEFAULT 0,
    `autoWorkOrderDowntimeMinutes` DOUBLE NOT NULL DEFAULT 0,
    `runTimeMinutes` DOUBLE NOT NULL DEFAULT 480,
    `downtimeBreakdown` TEXT NULL,
    `standardSpeedPerHour` DOUBLE NOT NULL,
    `outputUnit` VARCHAR(191) NOT NULL DEFAULT 'Đơn vị',
    `totalOutput` DOUBLE NOT NULL,
    `goodOutput` DOUBLE NOT NULL,
    `defectOutput` DOUBLE NOT NULL DEFAULT 0,
    `defectReasons` TEXT NULL,
    `availability` DOUBLE NOT NULL,
    `performance` DOUBLE NOT NULL,
    `quality` DOUBLE NOT NULL,
    `oee` DOUBLE NOT NULL,
    `recordedVia` VARCHAR(191) NOT NULL DEFAULT 'QR_APP',
    `notes` TEXT NULL,
    `recordedById` VARCHAR(191) NOT NULL,
    `isVoided` BOOLEAN NOT NULL DEFAULT false,
    `voidReason` TEXT NULL,
    `voidedAt` DATETIME(3) NULL,
    `voidedById` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `EquipmentOeeRecord_recordCode_key`(`recordCode`),
    INDEX `EquipmentOeeRecord_equipmentId_recordDate_idx`(`equipmentId`, `recordDate`),
    INDEX `EquipmentOeeRecord_recordDate_idx`(`recordDate`),
    INDEX `EquipmentOeeRecord_shift_idx`(`shift`),
    INDEX `EquipmentOeeRecord_isVoided_idx`(`isVoided`),
    INDEX `EquipmentOeeRecord_batchOeeId_idx`(`batchOeeId`(191)),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `AppFeedback` (
    `id` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `description` TEXT NOT NULL,
    `type` VARCHAR(191) NOT NULL DEFAULT 'BUG',
    `requesterName` VARCHAR(191) NOT NULL,
    `department` VARCHAR(191) NULL,
    `phone` VARCHAR(191) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `response` TEXT NULL,
    `rootCause` TEXT NULL,
    `handlerName` VARCHAR(191) NULL,
    `expectedCompletionDate` DATETIME(3) NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'PENDING',
    `actualCompletionDate` DATETIME(3) NULL,
    `completionImages` TEXT NULL,
    `attachments` TEXT NULL,
    `notes` TEXT NULL,
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `AppFeedback_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `UtilityPoint` (
    `id` VARCHAR(191) NOT NULL,
    `code` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `type` ENUM('ELECTRICITY', 'WATER', 'SYSTEM_AUX', 'STEAM', 'COMPRESSED_AIR') NOT NULL,
    `location` VARCHAR(191) NOT NULL,
    `tariffType` ENUM('SINGLE', 'THREE_PHASE') NOT NULL DEFAULT 'SINGLE',
    `multiplier` DOUBLE NOT NULL DEFAULT 1.0,
    `unit` VARCHAR(191) NOT NULL,
    `currentStatus` ENUM('RUNNING', 'OFF', 'STANDBY', 'FAULT', 'MAINTENANCE') NULL DEFAULT 'RUNNING',
    `lastReadingValue` DOUBLE NULL DEFAULT 0,
    `lastReadingAt` DATETIME(3) NULL,
    `description` VARCHAR(191) NULL,
    `isSupplyMeter` BOOLEAN NOT NULL DEFAULT false,
    `isRecycledWater` BOOLEAN NOT NULL DEFAULT false,
    `isExcludedFromTotal` BOOLEAN NOT NULL DEFAULT false,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `UtilityPoint_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `UtilityReading` (
    `id` VARCHAR(191) NOT NULL,
    `pointId` VARCHAR(191) NOT NULL,
    `shift` VARCHAR(191) NULL,
    `readingValue` DOUBLE NOT NULL,
    `previousValue` DOUBLE NULL,
    `consumption` DOUBLE NULL,
    `cycleTime` DATETIME(3) NULL,
    `meterTimestamp` DATETIME(3) NULL,
    `normalValue` DOUBLE NULL,
    `peakValue` DOUBLE NULL,
    `offPeakValue` DOUBLE NULL,
    `powerKw` DOUBLE NULL,
    `powerFactorCosPhi` DOUBLE NULL,
    `imageUrl` TEXT NULL,
    `notes` TEXT NULL,
    `isAbnormal` BOOLEAN NOT NULL DEFAULT false,
    `recordedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `recordedById` VARCHAR(191) NOT NULL,
    `recordedByName` VARCHAR(191) NULL,
    `isVoided` BOOLEAN NOT NULL DEFAULT false,
    `voidReason` TEXT NULL,
    `voidedAt` DATETIME(3) NULL,
    `voidedById` VARCHAR(191) NULL,
    `voidedByName` VARCHAR(191) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `UtilitySystemStatusLog` (
    `id` VARCHAR(191) NOT NULL,
    `pointId` VARCHAR(191) NOT NULL,
    `status` ENUM('RUNNING', 'OFF', 'STANDBY', 'FAULT', 'MAINTENANCE') NOT NULL,
    `runningHours` DOUBLE NULL,
    `runningDelta` DOUBLE NULL,
    `reason` VARCHAR(191) NULL,
    `parametersJson` TEXT NULL,
    `recordedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `recordedById` VARCHAR(191) NOT NULL,
    `recordedByName` VARCHAR(191) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `FabricationOrder` (
    `id` VARCHAR(191) NOT NULL,
    `orderCode` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `category` ENUM('FABRICATION', 'NEW_MAKING', 'MODIFICATION', 'INSTALLATION', 'INFRASTRUCTURE', 'OTHER') NOT NULL DEFAULT 'FABRICATION',
    `priority` VARCHAR(191) NOT NULL DEFAULT 'MEDIUM',
    `status` ENUM('ASSIGNED', 'IN_PROGRESS', 'ON_HOLD', 'COMPLETED', 'CLOSED', 'CANCELLED') NOT NULL DEFAULT 'ASSIGNED',
    `description` TEXT NOT NULL,
    `specifications` TEXT NULL,
    `location` VARCHAR(191) NULL,
    `targetDepartment` VARCHAR(191) NULL,
    `equipmentId` VARCHAR(191) NULL,
    `assignedTechnicianId` VARCHAR(191) NULL,
    `supporterIds` JSON NULL,
    `creatorId` VARCHAR(191) NULL,
    `plannedStartDate` DATETIME(3) NULL,
    `plannedEndDate` DATETIME(3) NULL,
    `actualStartDate` DATETIME(3) NULL,
    `actualEndDate` DATETIME(3) NULL,
    `estimatedHours` DOUBLE NOT NULL DEFAULT 0,
    `actualHours` DOUBLE NOT NULL DEFAULT 0,
    `drawings` JSON NULL,
    `resultImages` JSON NULL,
    `resultNotes` TEXT NULL,
    `acceptanceRating` VARCHAR(191) NULL,
    `acceptedById` VARCHAR(191) NULL,
    `acceptedByName` VARCHAR(191) NULL,
    `acceptedAt` DATETIME(3) NULL,
    `totalCost` DOUBLE NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `FabricationOrder_orderCode_key`(`orderCode`),
    INDEX `FabricationOrder_status_idx`(`status`),
    INDEX `FabricationOrder_category_idx`(`category`),
    INDEX `FabricationOrder_assignedTechnicianId_idx`(`assignedTechnicianId`),
    INDEX `FabricationOrder_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `FabricationMaterial` (
    `id` VARCHAR(191) NOT NULL,
    `orderId` VARCHAR(191) NOT NULL,
    `materialName` VARCHAR(191) NOT NULL,
    `quantity` DOUBLE NOT NULL DEFAULT 1,
    `unit` VARCHAR(191) NOT NULL,
    `unitPrice` DOUBLE NOT NULL DEFAULT 0,
    `totalPrice` DOUBLE NOT NULL DEFAULT 0,
    `inventoryItemId` VARCHAR(191) NULL,

    INDEX `FabricationMaterial_orderId_idx`(`orderId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `FabricationProgressLog` (
    `id` VARCHAR(191) NOT NULL,
    `orderId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `userName` VARCHAR(191) NOT NULL,
    `userCode` VARCHAR(191) NULL,
    `loggedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `hoursSpent` DOUBLE NOT NULL DEFAULT 0,
    `progressPercent` INTEGER NULL,
    `progressText` VARCHAR(191) NULL,
    `taskContent` TEXT NOT NULL,
    `notes` TEXT NULL,
    `photos` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `FabricationProgressLog_orderId_idx`(`orderId`),
    INDEX `FabricationProgressLog_userId_idx`(`userId`),
    INDEX `FabricationProgressLog_loggedAt_idx`(`loggedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `FabricationWorkSession` (
    `id` VARCHAR(191) NOT NULL,
    `orderId` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NOT NULL,
    `userName` VARCHAR(191) NOT NULL,
    `userEmail` VARCHAR(191) NULL,
    `startedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `endedAt` DATETIME(3) NULL,
    `durationMinutes` DOUBLE NOT NULL DEFAULT 0,
    `durationHours` DOUBLE NOT NULL DEFAULT 0,
    `status` VARCHAR(191) NOT NULL DEFAULT 'ACTIVE',
    `notes` TEXT NULL,
    `taskContent` TEXT NULL,
    `photos` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `FabricationWorkSession_orderId_idx`(`orderId`),
    INDEX `FabricationWorkSession_userId_idx`(`userId`),
    INDEX `FabricationWorkSession_status_idx`(`status`),
    INDEX `FabricationWorkSession_startedAt_idx`(`startedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `IncidentInitialAssessment` (
    `id` VARCHAR(191) NOT NULL,
    `workOrderId` VARCHAR(191) NOT NULL,
    `requestId` VARCHAR(191) NULL,
    `assessedById` VARCHAR(191) NOT NULL,
    `assessorName` VARCHAR(191) NOT NULL,
    `assessorDepartment` VARCHAR(191) NULL,
    `assessedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `responseDurationHours` DOUBLE NULL,
    `isWithinSla4h` BOOLEAN NOT NULL DEFAULT true,
    `actualCondition` TEXT NOT NULL,
    `preliminaryCause` VARCHAR(191) NOT NULL,
    `preliminaryCauseDetail` TEXT NULL,
    `proposedSolution` TEXT NOT NULL,
    `estimatedCompletionMinutes` INTEGER NOT NULL DEFAULT 60,
    `requireSpareParts` BOOLEAN NOT NULL DEFAULT false,
    `sparePartsNeeded` TEXT NULL,
    `images` VARCHAR(191) NULL,
    `notes` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `IncidentInitialAssessment_workOrderId_key`(`workOrderId`),
    UNIQUE INDEX `IncidentInitialAssessment_requestId_key`(`requestId`),
    INDEX `IncidentInitialAssessment_assessedAt_idx`(`assessedAt`),
    INDEX `IncidentInitialAssessment_isWithinSla4h_idx`(`isWithinSla4h`),
    INDEX `IncidentInitialAssessment_assessorDepartment_idx`(`assessorDepartment`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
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

-- CreateTable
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

-- CreateTable
CREATE TABLE `MaintenanceExecutionLog` (
    `id` VARCHAR(191) NOT NULL,
    `maintenanceOrderId` VARCHAR(191) NOT NULL,
    `equipmentId` VARCHAR(191) NOT NULL,
    `performedById` VARCHAR(191) NOT NULL,
    `performerUnitType` ENUM('WORKSHOP', 'TECHNICAL', 'MAINTENANCE') NOT NULL DEFAULT 'MAINTENANCE',
    `performerDepartmentId` VARCHAR(191) NULL,
    `performerDepartmentCodeSnapshot` VARCHAR(191) NULL,
    `performerDepartmentNameSnapshot` VARCHAR(191) NULL,
    `actionType` ENUM('START', 'LOG', 'PAUSE', 'RESUME', 'COMPLETE', 'ESCALATE', 'CLASSIFY', 'ASSIGN', 'HANDOVER_SUBMIT', 'HANDOVER_ACCEPT', 'HANDOVER_REJECT', 'CORRECTION', 'INITIAL_ASSESSMENT') NOT NULL,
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

-- CreateTable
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

-- AddForeignKey
ALTER TABLE `User` ADD CONSTRAINT `User_mergedIntoId_fkey` FOREIGN KEY (`mergedIntoId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `User` ADD CONSTRAINT `User_roleId_fkey` FOREIGN KEY (`roleId`) REFERENCES `Role`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MaintenanceRequest` ADD CONSTRAINT `MaintenanceRequest_equipmentId_fkey` FOREIGN KEY (`equipmentId`) REFERENCES `Equipment`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MaintenanceRequest` ADD CONSTRAINT `MaintenanceRequest_functionalUnitId_fkey` FOREIGN KEY (`functionalUnitId`) REFERENCES `EquipmentFunctionalUnit`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MaintenanceRequest` ADD CONSTRAINT `MaintenanceRequest_reporterId_fkey` FOREIGN KEY (`reporterId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MaintenanceRequest` ADD CONSTRAINT `MaintenanceRequest_cancelledById_fkey` FOREIGN KEY (`cancelledById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WorkOrder` ADD CONSTRAINT `WorkOrder_equipmentId_fkey` FOREIGN KEY (`equipmentId`) REFERENCES `Equipment`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WorkOrder` ADD CONSTRAINT `WorkOrder_functionalUnitId_fkey` FOREIGN KEY (`functionalUnitId`) REFERENCES `EquipmentFunctionalUnit`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WorkOrder` ADD CONSTRAINT `WorkOrder_requestId_fkey` FOREIGN KEY (`requestId`) REFERENCES `MaintenanceRequest`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WorkOrder` ADD CONSTRAINT `WorkOrder_scheduleId_fkey` FOREIGN KEY (`scheduleId`) REFERENCES `MaintenanceSchedule`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WorkOrder` ADD CONSTRAINT `WorkOrder_assignedTechnicianId_fkey` FOREIGN KEY (`assignedTechnicianId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WorkOrder` ADD CONSTRAINT `WorkOrder_watcherId_fkey` FOREIGN KEY (`watcherId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WorkOrder` ADD CONSTRAINT `WorkOrder_classificationReporterId_fkey` FOREIGN KEY (`classificationReporterId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WorkOrderItem` ADD CONSTRAINT `WorkOrderItem_workOrderId_fkey` FOREIGN KEY (`workOrderId`) REFERENCES `WorkOrder`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WorkOrderItem` ADD CONSTRAINT `WorkOrderItem_inventoryItemId_fkey` FOREIGN KEY (`inventoryItemId`) REFERENCES `InventoryItem`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MaintenanceSchedule` ADD CONSTRAINT `MaintenanceSchedule_equipmentId_fkey` FOREIGN KEY (`equipmentId`) REFERENCES `Equipment`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MaintenanceSchedule` ADD CONSTRAINT `MaintenanceSchedule_assignedTechnicianId_fkey` FOREIGN KEY (`assignedTechnicianId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MaintenanceSchedule` ADD CONSTRAINT `MaintenanceSchedule_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MaintenanceSchedule` ADD CONSTRAINT `MaintenanceSchedule_pausedById_fkey` FOREIGN KEY (`pausedById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MaintenanceSchedule` ADD CONSTRAINT `MaintenanceSchedule_cancelledById_fkey` FOREIGN KEY (`cancelledById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ScheduleHistory` ADD CONSTRAINT `ScheduleHistory_scheduleId_fkey` FOREIGN KEY (`scheduleId`) REFERENCES `MaintenanceSchedule`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ScheduleHistory` ADD CONSTRAINT `ScheduleHistory_actedById_fkey` FOREIGN KEY (`actedById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ScheduleHistory` ADD CONSTRAINT `ScheduleHistory_workOrderId_fkey` FOREIGN KEY (`workOrderId`) REFERENCES `WorkOrder`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ScheduleHistory` ADD CONSTRAINT `ScheduleHistory_maintenanceOrderId_fkey` FOREIGN KEY (`maintenanceOrderId`) REFERENCES `MaintenanceOrder`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EquipmentSparePart` ADD CONSTRAINT `EquipmentSparePart_equipmentId_fkey` FOREIGN KEY (`equipmentId`) REFERENCES `Equipment`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EquipmentSparePart` ADD CONSTRAINT `EquipmentSparePart_sparePartId_fkey` FOREIGN KEY (`sparePartId`) REFERENCES `InventoryItem`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WorkflowHistory` ADD CONSTRAINT `WorkflowHistory_actedById_fkey` FOREIGN KEY (`actedById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InventoryTransaction` ADD CONSTRAINT `InventoryTransaction_inventoryItemId_fkey` FOREIGN KEY (`inventoryItemId`) REFERENCES `InventoryItem`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InventoryTransaction` ADD CONSTRAINT `InventoryTransaction_workOrderId_fkey` FOREIGN KEY (`workOrderId`) REFERENCES `WorkOrder`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InventoryTransaction` ADD CONSTRAINT `InventoryTransaction_workOrderItemId_fkey` FOREIGN KEY (`workOrderItemId`) REFERENCES `WorkOrderItem`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InventoryTransaction` ADD CONSTRAINT `InventoryTransaction_maintenanceOrderId_fkey` FOREIGN KEY (`maintenanceOrderId`) REFERENCES `MaintenanceOrder`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InventoryTransaction` ADD CONSTRAINT `InventoryTransaction_maintenanceOrderItemId_fkey` FOREIGN KEY (`maintenanceOrderItemId`) REFERENCES `MaintenanceOrderItem`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InventoryTransaction` ADD CONSTRAINT `InventoryTransaction_actedById_fkey` FOREIGN KEY (`actedById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InventoryTransaction` ADD CONSTRAINT `InventoryTransaction_fabricationOrderId_fkey` FOREIGN KEY (`fabricationOrderId`) REFERENCES `FabricationOrder`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InventoryTransaction` ADD CONSTRAINT `InventoryTransaction_receiptId_fkey` FOREIGN KEY (`receiptId`) REFERENCES `InventoryReceipt`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InventoryReceipt` ADD CONSTRAINT `InventoryReceipt_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InventoryReceiptItem` ADD CONSTRAINT `InventoryReceiptItem_receiptId_fkey` FOREIGN KEY (`receiptId`) REFERENCES `InventoryReceipt`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InventoryReceiptItem` ADD CONSTRAINT `InventoryReceiptItem_inventoryItemId_fkey` FOREIGN KEY (`inventoryItemId`) REFERENCES `InventoryItem`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Attachment` ADD CONSTRAINT `Attachment_uploadedById_fkey` FOREIGN KEY (`uploadedById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Attachment` ADD CONSTRAINT `Attachment_workOrderId_fkey` FOREIGN KEY (`workOrderId`) REFERENCES `WorkOrder`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Attachment` ADD CONSTRAINT `Attachment_executionLogId_fkey` FOREIGN KEY (`executionLogId`) REFERENCES `WorkOrderExecutionLog`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Attachment` ADD CONSTRAINT `Attachment_maintenanceOrderId_fkey` FOREIGN KEY (`maintenanceOrderId`) REFERENCES `MaintenanceOrder`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Attachment` ADD CONSTRAINT `Attachment_maintenanceExecutionLogId_fkey` FOREIGN KEY (`maintenanceExecutionLogId`) REFERENCES `MaintenanceExecutionLog`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ChecklistTemplateItem` ADD CONSTRAINT `ChecklistTemplateItem_templateId_fkey` FOREIGN KEY (`templateId`) REFERENCES `ChecklistTemplate`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ChecklistExecution` ADD CONSTRAINT `ChecklistExecution_workOrderId_fkey` FOREIGN KEY (`workOrderId`) REFERENCES `WorkOrder`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ChecklistExecution` ADD CONSTRAINT `ChecklistExecution_maintenanceOrderId_fkey` FOREIGN KEY (`maintenanceOrderId`) REFERENCES `MaintenanceOrder`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ChecklistExecution` ADD CONSTRAINT `ChecklistExecution_executedById_fkey` FOREIGN KEY (`executedById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ChecklistExecution` ADD CONSTRAINT `ChecklistExecution_cancelledById_fkey` FOREIGN KEY (`cancelledById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ChecklistExecutionItem` ADD CONSTRAINT `ChecklistExecutionItem_executionId_fkey` FOREIGN KEY (`executionId`) REFERENCES `ChecklistExecution`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Location` ADD CONSTRAINT `Location_responsibleTechId_fkey` FOREIGN KEY (`responsibleTechId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WorkOrderExecutionLog` ADD CONSTRAINT `WorkOrderExecutionLog_workOrderId_fkey` FOREIGN KEY (`workOrderId`) REFERENCES `WorkOrder`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WorkOrderExecutionLog` ADD CONSTRAINT `WorkOrderExecutionLog_equipmentId_fkey` FOREIGN KEY (`equipmentId`) REFERENCES `Equipment`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WorkOrderExecutionLog` ADD CONSTRAINT `WorkOrderExecutionLog_performedById_fkey` FOREIGN KEY (`performedById`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WorkOrderExecutionLog` ADD CONSTRAINT `WorkOrderExecutionLog_adjustedLogId_fkey` FOREIGN KEY (`adjustedLogId`) REFERENCES `WorkOrderExecutionLog`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `WorkOrderWorkSession` ADD CONSTRAINT `WorkOrderWorkSession_workOrderId_fkey` FOREIGN KEY (`workOrderId`) REFERENCES `WorkOrder`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `WorkOrderWorkSession` ADD CONSTRAINT `WorkOrderWorkSession_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EquipmentParameter` ADD CONSTRAINT `EquipmentParameter_equipmentId_fkey` FOREIGN KEY (`equipmentId`) REFERENCES `Equipment`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EquipmentTechnicalSpec` ADD CONSTRAINT `EquipmentTechnicalSpec_equipmentId_fkey` FOREIGN KEY (`equipmentId`) REFERENCES `Equipment`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EquipmentFunctionalUnit` ADD CONSTRAINT `EquipmentFunctionalUnit_equipmentId_fkey` FOREIGN KEY (`equipmentId`) REFERENCES `Equipment`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EquipmentFunctionalUnit` ADD CONSTRAINT `EquipmentFunctionalUnit_libraryId_fkey` FOREIGN KEY (`libraryId`) REFERENCES `FunctionalUnitLibrary`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OperationLog` ADD CONSTRAINT `OperationLog_equipmentId_fkey` FOREIGN KEY (`equipmentId`) REFERENCES `Equipment`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OperationLog` ADD CONSTRAINT `OperationLog_parameterId_fkey` FOREIGN KEY (`parameterId`) REFERENCES `EquipmentParameter`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OperationLog` ADD CONSTRAINT `OperationLog_recordedById_fkey` FOREIGN KEY (`recordedById`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `OperationLog` ADD CONSTRAINT `OperationLog_voidedById_fkey` FOREIGN KEY (`voidedById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ProductSpeedConfig` ADD CONSTRAINT `ProductSpeedConfig_equipmentId_fkey` FOREIGN KEY (`equipmentId`) REFERENCES `Equipment`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EquipmentOeeRecord` ADD CONSTRAINT `EquipmentOeeRecord_equipmentId_fkey` FOREIGN KEY (`equipmentId`) REFERENCES `Equipment`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EquipmentOeeRecord` ADD CONSTRAINT `EquipmentOeeRecord_recordedById_fkey` FOREIGN KEY (`recordedById`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `EquipmentOeeRecord` ADD CONSTRAINT `EquipmentOeeRecord_voidedById_fkey` FOREIGN KEY (`voidedById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `UtilityReading` ADD CONSTRAINT `UtilityReading_pointId_fkey` FOREIGN KEY (`pointId`) REFERENCES `UtilityPoint`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `UtilityReading` ADD CONSTRAINT `UtilityReading_recordedById_fkey` FOREIGN KEY (`recordedById`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `UtilitySystemStatusLog` ADD CONSTRAINT `UtilitySystemStatusLog_pointId_fkey` FOREIGN KEY (`pointId`) REFERENCES `UtilityPoint`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `UtilitySystemStatusLog` ADD CONSTRAINT `UtilitySystemStatusLog_recordedById_fkey` FOREIGN KEY (`recordedById`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FabricationOrder` ADD CONSTRAINT `FabricationOrder_equipmentId_fkey` FOREIGN KEY (`equipmentId`) REFERENCES `Equipment`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FabricationOrder` ADD CONSTRAINT `FabricationOrder_assignedTechnicianId_fkey` FOREIGN KEY (`assignedTechnicianId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FabricationOrder` ADD CONSTRAINT `FabricationOrder_creatorId_fkey` FOREIGN KEY (`creatorId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FabricationMaterial` ADD CONSTRAINT `FabricationMaterial_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `FabricationOrder`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FabricationProgressLog` ADD CONSTRAINT `FabricationProgressLog_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `FabricationOrder`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FabricationProgressLog` ADD CONSTRAINT `FabricationProgressLog_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FabricationWorkSession` ADD CONSTRAINT `FabricationWorkSession_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `FabricationOrder`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `FabricationWorkSession` ADD CONSTRAINT `FabricationWorkSession_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `IncidentInitialAssessment` ADD CONSTRAINT `IncidentInitialAssessment_workOrderId_fkey` FOREIGN KEY (`workOrderId`) REFERENCES `WorkOrder`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `IncidentInitialAssessment` ADD CONSTRAINT `IncidentInitialAssessment_requestId_fkey` FOREIGN KEY (`requestId`) REFERENCES `MaintenanceRequest`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `IncidentInitialAssessment` ADD CONSTRAINT `IncidentInitialAssessment_assessedById_fkey` FOREIGN KEY (`assessedById`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MaintenanceOrder` ADD CONSTRAINT `MaintenanceOrder_equipmentId_fkey` FOREIGN KEY (`equipmentId`) REFERENCES `Equipment`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MaintenanceOrder` ADD CONSTRAINT `MaintenanceOrder_functionalUnitId_fkey` FOREIGN KEY (`functionalUnitId`) REFERENCES `EquipmentFunctionalUnit`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MaintenanceOrder` ADD CONSTRAINT `MaintenanceOrder_scheduleId_fkey` FOREIGN KEY (`scheduleId`) REFERENCES `MaintenanceSchedule`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MaintenanceOrder` ADD CONSTRAINT `MaintenanceOrder_assignedTechnicianId_fkey` FOREIGN KEY (`assignedTechnicianId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MaintenanceOrder` ADD CONSTRAINT `MaintenanceOrder_watcherId_fkey` FOREIGN KEY (`watcherId`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MaintenanceOrderItem` ADD CONSTRAINT `MaintenanceOrderItem_maintenanceOrderId_fkey` FOREIGN KEY (`maintenanceOrderId`) REFERENCES `MaintenanceOrder`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MaintenanceOrderItem` ADD CONSTRAINT `MaintenanceOrderItem_inventoryItemId_fkey` FOREIGN KEY (`inventoryItemId`) REFERENCES `InventoryItem`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MaintenanceExecutionLog` ADD CONSTRAINT `MaintenanceExecutionLog_maintenanceOrderId_fkey` FOREIGN KEY (`maintenanceOrderId`) REFERENCES `MaintenanceOrder`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MaintenanceExecutionLog` ADD CONSTRAINT `MaintenanceExecutionLog_equipmentId_fkey` FOREIGN KEY (`equipmentId`) REFERENCES `Equipment`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MaintenanceExecutionLog` ADD CONSTRAINT `MaintenanceExecutionLog_performedById_fkey` FOREIGN KEY (`performedById`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MaintenanceExecutionLog` ADD CONSTRAINT `MaintenanceExecutionLog_adjustedLogId_fkey` FOREIGN KEY (`adjustedLogId`) REFERENCES `MaintenanceExecutionLog`(`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `MaintenanceWorkSession` ADD CONSTRAINT `MaintenanceWorkSession_maintenanceOrderId_fkey` FOREIGN KEY (`maintenanceOrderId`) REFERENCES `MaintenanceOrder`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MaintenanceWorkSession` ADD CONSTRAINT `MaintenanceWorkSession_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
