import { equipmentScope } from '../../common/auth/resource-scope';
import { buildMaintenanceOrderScopeWhere, buildRequestScopeWhere, buildWorkOrderScopeWhere } from '../../common/utils/data-scope.helper';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AnalyticsService {
  constructor(private prisma: PrismaService) {}

  async getDashboardSummary(actor?: any) {
    const eq = equipmentScope(actor);
    const requests = buildRequestScopeWhere(actor);
    const workOrders = buildWorkOrderScopeWhere(actor);
    const maintenanceOrders = buildMaintenanceOrderScopeWhere(actor);
    const fourHoursAgo = new Date(Date.now() - 4 * 60 * 60 * 1000);

    const [
      totalEquipment,
      operationalEquipment,
      underMaintenanceEquipment,
      incidentEquipment,
      pendingRequests,
      activeWorkOrders,
      completedWorkOrders,
      activeMaintenanceOrders,
      completedMaintenanceOrders,
      totalRepairCostResult,
      totalMaintenanceCostResult,
      lowStockItems,
      recentRequests,
      urgentWorkOrders,
      upcomingMaintenanceOrders,
      overdueIncidents4hCount,
    ] = await Promise.all([
      this.prisma.equipment.count({ where: eq }),
      this.prisma.equipment.count({ where: { AND: [eq], status: 'OPERATIONAL' } }),
      this.prisma.equipment.count({ where: { AND: [eq], status: 'UNDER_MAINTENANCE' } }),
      this.prisma.equipment.count({ where: { AND: [eq], status: 'INCIDENT' } }),
      this.prisma.maintenanceRequest.count({ where: { AND: [requests], status: 'PENDING' } }),
      this.prisma.workOrder.count({
        where: { AND: [workOrders], status: { in: ['PENDING', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD', 'INSPECTION'] } },
      }),
      this.prisma.workOrder.count({ where: { AND: [workOrders], status: { in: ['COMPLETED', 'VERIFIED', 'CLOSED'] } } }),
      this.prisma.maintenanceOrder.count({
        where: { AND: [maintenanceOrders], status: { in: ['PENDING', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD', 'INSPECTION'] } },
      }),
      this.prisma.maintenanceOrder.count({
        where: { AND: [maintenanceOrders], status: { in: ['COMPLETED', 'VERIFIED', 'CLOSED'] } },
      }),
      this.prisma.workOrder.aggregate({
        where: workOrders,
        _sum: { totalCost: true },
      }),
      this.prisma.maintenanceOrder.aggregate({
        where: maintenanceOrders,
        _sum: { totalCost: true },
      }),
      this.prisma.inventoryItem.count({
        where: { quantity: { lte: 5 } },
      }),
      this.prisma.maintenanceRequest.findMany({
        where: requests,
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: { equipment: true },
      }),
      this.prisma.workOrder.findMany({
        where: { AND: [workOrders], priority: { in: ['HIGH', 'URGENT'] }, status: { notIn: ['COMPLETED', 'VERIFIED', 'CLOSED', 'CANCELLED'] } },
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: { equipment: true },
      }),
      this.prisma.maintenanceOrder.findMany({
        where: { AND: [maintenanceOrders], status: { in: ['PENDING', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD'] } },
        take: 5,
        orderBy: [{ scheduledDueDate: 'asc' }, { createdAt: 'desc' }],
        include: { equipment: true, schedule: true },
      }),
      this.prisma.maintenanceRequest.count({
        where: {
          AND: [requests],
          priority: { in: ['HIGH', 'URGENT'] },
          createdAt: { lt: fourHoursAgo },
          status: { notIn: ['REJECTED', 'CANCELLED'] },
          OR: [
            { workOrders: { none: {} } },
            { workOrders: { some: { status: { notIn: ['CLOSED', 'CANCELLED'] } } } },
          ],
        },
      }),
    ]);

    const repairCost = totalRepairCostResult._sum.totalCost || 0;
    const maintenanceCost = totalMaintenanceCostResult._sum.totalCost || 0;

    return {
      kpi: {
        totalEquipment,
        operationalEquipment,
        underMaintenanceEquipment,
        incidentEquipment,
        pendingRequests,
        activeWorkOrders,
        completedWorkOrders,
        activeMaintenanceOrders,
        completedMaintenanceOrders,
        repairCost,
        maintenanceCost,
        totalCost: repairCost + maintenanceCost,
        lowStockItems,
        overdueIncidents4hCount,
      },
      recentRequests,
      urgentWorkOrders,
      upcomingMaintenanceOrders,
    };
  }

  async getOperationLogsReport(limit: number = 50, actor?: any) {
    // Get latest outlier logs (excluding voided erroneous logs)
    const outliers = await this.prisma.operationLog.findMany({
      where: { isOutlier: true, isVoided: false, ...(actor ? { equipment: equipmentScope(actor) } : {}) },
      orderBy: { recordedAt: 'desc' },
      take: limit,
      include: {
        equipment: { select: { id: true, name: true, code: true } },
        parameter: { select: { id: true, name: true, unit: true, minSpec: true, maxSpec: true } },
        recordedBy: { select: { id: true, name: true } },
      },
    });

    // Group by equipment to find those with most issues (excluding voided)
    const grouped = await this.prisma.operationLog.groupBy({
      by: ['equipmentId'],
      where: { isOutlier: true, isVoided: false, ...(actor ? { equipment: equipmentScope(actor) } : {}) },
      _count: { isOutlier: true },
      orderBy: { _count: { isOutlier: 'desc' } },
      take: 10,
    });

    const equipmentIds = grouped.map(g => g.equipmentId);
    const equipments = await this.prisma.equipment.findMany({
      where: { id: { in: equipmentIds } },
      select: { id: true, name: true, code: true }
    });

    const equipmentIssueCounts = grouped.map(g => ({
      equipment: equipments.find(e => e.id === g.equipmentId),
      count: g._count.isOutlier
    }));

    return {
      outliers,
      equipmentIssueCounts
    };
  }
}
