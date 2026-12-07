/**
 * =========================================================================
 *  SCRIPT: Chuyển đổi dữ liệu Phiếu Bảo Trì sang bảng độc lập MaintenanceOrder
 *          và đồng bộ phân quyền RBAC maintenance_orders:* (Idempotent)
 * =========================================================================
 *  Chạy SAU KHI đã đồng bộ schema (npx prisma db push hoặc migrate deploy):
 *    cd backend
 *    npm run db:migrate:maintenance-orders
 *
 *  An toàn khi chạy lặp lại nhiều lần:
 *    - Bảo toàn nguyên ID & orderCode cũ để không gãy QR/link/audit lịch sử
 *    - Di chuyển đầy đủ items, executionLogs, workSessions, checklists,
 *      attachments, inventoryTransactions, scheduleHistories, workflowHistory
 *    - Tự động cấp quyền maintenance_orders:* tương ứng cho các Role/User
 *      đang có work_orders:* (chỉ bổ sung nếu chưa có quyền maintenance_orders:*)
 * =========================================================================
 */

import { Prisma, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const WORK_ORDER_TO_MAINTENANCE_PERM: Record<string, string> = {
  'work_orders:view': 'maintenance_orders:view',
  'work_orders:create': 'maintenance_orders:create',
  'work_orders:edit': 'maintenance_orders:edit',
  'work_orders:assign': 'maintenance_orders:assign',
  'work_orders:execute': 'maintenance_orders:execute',
  'work_orders:close': 'maintenance_orders:close',
  'work_orders:qa_verify': 'maintenance_orders:qa_verify',
  'work_orders:cancel': 'maintenance_orders:cancel',
  'work_orders:delete': 'maintenance_orders:delete',
};

function parseJsonArray(raw: string | null | undefined): string[] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : null;
  } catch {
    return null;
  }
}

async function migrateLegacyMaintenanceWorkOrders() {
  const candidates = await prisma.workOrder.findMany({
    where: {
      requestId: null,
      initialAssessment: null,
      OR: [
        { scheduleId: { not: null } },
        { orderCode: { startsWith: 'WO-MS-' } },
        { title: { startsWith: '[Định kỳ]' } },
      ],
    },
    include: {
      items: true,
      executionLogs: { orderBy: { recordedAt: 'asc' } },
      workSessions: { orderBy: { startedAt: 'asc' } },
    },
    orderBy: { createdAt: 'asc' },
  });

  console.log(`🔍 Tìm thấy ${candidates.length} phiếu bảo trì cũ trong bảng WorkOrder cần chuyển đổi.`);

  let migratedCount = 0;
  let skippedCount = 0;

  for (const wo of candidates) {
    const exists = await prisma.maintenanceOrder.findUnique({
      where: { id: wo.id },
      select: { id: true },
    });

    if (exists) {
      skippedCount++;
      console.log(`⏭️  Bỏ qua ${wo.orderCode} (${wo.id}) — đã tồn tại trong MaintenanceOrder.`);
      continue;
    }

    await prisma.$transaction(async (tx) => {
      // 1. Tạo MaintenanceOrder giữ nguyên id & orderCode
      await tx.maintenanceOrder.create({
        data: {
          id: wo.id,
          orderCode: wo.orderCode,
          equipmentId: wo.equipmentId,
          functionalUnitId: wo.functionalUnitId,
          scheduleId: wo.scheduleId,
          scheduledDueDate: wo.scheduledDueDate,
          scheduledDueMeter: wo.scheduledDueMeter,
          generationKey: wo.generationKey,
          maintenanceType: wo.scheduleId ? 'PREVENTIVE' : 'ADHOC',
          title: wo.title,
          description: wo.description,
          priority: wo.priority,
          status: wo.status,
          technicianName: wo.technicianName,
          assignedTechnicianId: wo.assignedTechnicianId,
          assignedTechnicianIds:
            wo.assignedTechnicianIds === null ? Prisma.JsonNull : (wo.assignedTechnicianIds as Prisma.InputJsonValue),
          supporterIds:
            wo.supporterIds === null ? Prisma.JsonNull : (wo.supporterIds as Prisma.InputJsonValue),
          watcherId: wo.watcherId,
          plannedStartDate: wo.plannedStartDate,
          plannedEndDate: wo.plannedEndDate,
          actualStartDate: wo.actualStartDate,
          actualEndDate: wo.actualEndDate,
          completedAt: wo.completedAt,
          verifiedAt: wo.verifiedAt,
          closedAt: wo.closedAt,
          summary: wo.solution,
          recommendations: wo.classificationNotes,
          totalCost: wo.totalCost,
          actualHours: wo.actualHours,
          version: wo.version,
          createdAt: wo.createdAt,
          updatedAt: wo.updatedAt,
        },
      });

      // 2. Copy WorkOrderItem -> MaintenanceOrderItem & chuyển InventoryTransaction
      for (const item of wo.items) {
        await tx.maintenanceOrderItem.create({
          data: {
            id: item.id,
            maintenanceOrderId: wo.id,
            inventoryItemId: item.inventoryItemId,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
          },
        });

        await tx.inventoryTransaction.updateMany({
          where: { workOrderItemId: item.id },
          data: {
            maintenanceOrderId: wo.id,
            maintenanceOrderItemId: item.id,
            workOrderId: null,
            workOrderItemId: null,
          },
        });
      }

      // Chuyển các InventoryTransaction gắn trực tiếp workOrderId (không gắn item)
      await tx.inventoryTransaction.updateMany({
        where: { workOrderId: wo.id },
        data: {
          maintenanceOrderId: wo.id,
          workOrderId: null,
        },
      });

      // 3. Copy WorkOrderExecutionLog -> MaintenanceExecutionLog (2 pass để bảo toàn adjustedLogId)
      for (const log of wo.executionLogs) {
        await tx.maintenanceExecutionLog.create({
          data: {
            id: log.id,
            maintenanceOrderId: wo.id,
            equipmentId: log.equipmentId,
            performedById: log.performedById,
            performerUnitType: log.performerUnitType,
            performerDepartmentId: log.performerDepartmentId,
            performerDepartmentCodeSnapshot: log.performerDepartmentCodeSnapshot,
            performerDepartmentNameSnapshot: log.performerDepartmentNameSnapshot,
            actionType: log.actionType,
            content: log.content,
            result: log.result,
            notes: log.notes,
            recordedAt: log.recordedAt,
            pauseReason: log.pauseReason,
            workDone: log.workDone,
            equipmentStatusAfter: log.equipmentStatusAfter,
            testResult: log.testResult,
            conclusion: log.conclusion,
            recommendations: log.recommendations,
            adjustmentReason: log.adjustmentReason,
          },
        });
      }
      for (const log of wo.executionLogs) {
        if (log.adjustedLogId) {
          await tx.maintenanceExecutionLog.update({
            where: { id: log.id },
            data: { adjustedLogId: log.adjustedLogId },
          });
        }
      }

      // 4. Copy WorkOrderWorkSession -> MaintenanceWorkSession
      for (const s of wo.workSessions) {
        await tx.maintenanceWorkSession.create({
          data: {
            id: s.id,
            maintenanceOrderId: wo.id,
            userId: s.userId,
            sessionIndex: s.sessionIndex,
            startedAt: s.startedAt,
            endedAt: s.endedAt,
            durationMinutes: s.durationMinutes,
            durationHours: s.durationHours,
            taskContent: s.taskContent,
            resultNotes: s.resultNotes,
            photos: s.photos,
            materialsUsed: s.materialsUsed,
            status: s.status,
            createdAt: s.createdAt,
            updatedAt: s.updatedAt,
          },
        });
      }

      // 5. Chuyển ChecklistExecution
      await tx.checklistExecution.updateMany({
        where: { workOrderId: wo.id },
        data: {
          maintenanceOrderId: wo.id,
          workOrderId: null,
        },
      });

      // 6. Chuyển Attachment (cả gắn trực tiếp WorkOrder lẫn gắn ExecutionLog)
      const logIds = wo.executionLogs.map((l) => l.id);
      if (logIds.length > 0) {
        const logAttachments = await tx.attachment.findMany({
          where: { executionLogId: { in: logIds } },
          select: { id: true, executionLogId: true },
        });
        for (const att of logAttachments) {
          await tx.attachment.update({
            where: { id: att.id },
            data: {
              maintenanceExecutionLogId: att.executionLogId,
              executionLogId: null,
              maintenanceOrderId: wo.id,
              workOrderId: null,
              entityType: 'MaintenanceExecutionLog',
            },
          });
        }
      }

      await tx.attachment.updateMany({
        where: { workOrderId: wo.id },
        data: {
          maintenanceOrderId: wo.id,
          workOrderId: null,
          entityType: 'MaintenanceOrder',
        },
      });

      await tx.attachment.updateMany({
        where: { entityType: 'WorkOrder', entityId: wo.id },
        data: {
          entityType: 'MaintenanceOrder',
          maintenanceOrderId: wo.id,
          workOrderId: null,
        },
      });

      // 7. Chuyển ScheduleHistory
      await tx.scheduleHistory.updateMany({
        where: { workOrderId: wo.id },
        data: {
          maintenanceOrderId: wo.id,
          workOrderId: null,
        },
      });

      // 8. Chuyển WorkflowHistory entityType
      await tx.workflowHistory.updateMany({
        where: { entityType: 'WorkOrder', entityId: wo.id },
        data: { entityType: 'MaintenanceOrder' },
      });

      // 9. Xóa bản ghi cũ ở WorkOrderExecutionLog, WorkOrderWorkSession, WorkOrderItem, WorkOrder
      if (logIds.length > 0) {
        await tx.workOrderExecutionLog.updateMany({
          where: { id: { in: logIds } },
          data: { adjustedLogId: null },
        });
        await tx.workOrderExecutionLog.deleteMany({
          where: { workOrderId: wo.id },
        });
      }
      await tx.workOrderWorkSession.deleteMany({ where: { workOrderId: wo.id } });
      await tx.workOrderItem.deleteMany({ where: { workOrderId: wo.id } });
      await tx.workOrder.delete({ where: { id: wo.id } });
    });

    migratedCount++;
    console.log(
      `✅ Đã chuyển ${wo.orderCode} (${wo.title}) -> MaintenanceOrder [logs=${wo.executionLogs.length}, sessions=${wo.workSessions.length}, items=${wo.items.length}]`,
    );
  }

  console.log(`\n📦 Kết quả chuyển đổi dữ liệu: ${migratedCount} đã chuyển, ${skippedCount} bỏ qua.`);
}

async function migrateRbacPermissions() {
  console.log('\n🔐 Đang đồng bộ quyền maintenance_orders:* cho các Nhóm quyền & Người dùng hiện có...');

  const roles = await prisma.role.findMany();
  let updatedRoles = 0;

  for (const role of roles) {
    const perms = parseJsonArray(role.permissions);
    if (!perms) continue;
    const hasAnyMaintenancePerm = perms.some((p) => p.startsWith('maintenance_orders:'));
    if (hasAnyMaintenancePerm) continue;

    const additions = perms
      .map((p) => WORK_ORDER_TO_MAINTENANCE_PERM[p])
      .filter((p): p is string => Boolean(p));

    if (additions.length === 0) continue;

    const nextPerms = Array.from(new Set([...perms, ...additions]));
    await prisma.role.update({
      where: { id: role.id },
      data: { permissions: JSON.stringify(nextPerms) },
    });
    updatedRoles++;
    console.log(`   ✅ Nhóm quyền [${role.name}]: +${additions.length} quyền maintenance_orders:*`);
  }

  const usersWithCustomPerms = await prisma.user.findMany({
    where: { customPermissions: { not: null } },
    select: { id: true, name: true, customPermissions: true },
  });
  let updatedUsers = 0;

  for (const user of usersWithCustomPerms) {
    const perms = parseJsonArray(user.customPermissions);
    if (!perms) continue;
    const hasAnyMaintenancePerm = perms.some((p) => p.startsWith('maintenance_orders:'));
    if (hasAnyMaintenancePerm) continue;

    const additions = perms
      .map((p) => WORK_ORDER_TO_MAINTENANCE_PERM[p])
      .filter((p): p is string => Boolean(p));

    if (additions.length === 0) continue;

    const nextPerms = Array.from(new Set([...perms, ...additions]));
    await prisma.user.update({
      where: { id: user.id },
      data: { customPermissions: JSON.stringify(nextPerms) },
    });
    updatedUsers++;
    console.log(`   ✅ Người dùng [${user.name}]: +${additions.length} quyền maintenance_orders:*`);
  }

  console.log(`🔐 Hoàn tất đồng bộ RBAC: ${updatedRoles} nhóm quyền, ${updatedUsers} tài khoản override.`);
}

async function main() {
  console.log('🚀 Bắt đầu migration tách Phiếu Bảo Trì -> bảng MaintenanceOrder...\n');
  await migrateLegacyMaintenanceWorkOrders();
  await migrateRbacPermissions();
  console.log('\n🎉 Hoàn tất migration tách Phiếu Bảo Trì!');
}

main()
  .catch((error) => {
    console.error('❌ Lỗi khi chạy migration tách Phiếu Bảo Trì:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
