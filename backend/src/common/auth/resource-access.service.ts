import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { equipmentIdentifierWhere, equipmentScope, fabricationScope, scheduleScope } from './resource-scope';
import { buildMaintenanceOrderScopeWhere, buildRequestScopeWhere, buildWorkOrderScopeWhere } from '../utils/data-scope.helper';
import { getUserDepartments, hasPermission, resolveExplicitDataScope } from '../utils/rbac.helper';

@Injectable()
export class ResourceAccessService {
  constructor(private prisma: PrismaService) {}

  async assertRequest(controller: string, request: any, handler?: string) {
    const actor = request.user;
    const params = request.params || {};
    const body = request.body || {};
    if (
      controller === 'UsersController' &&
      (body.role !== undefined ||
        body.roleId !== undefined ||
        body.dataScopeOverride !== undefined ||
        body.managedDepartments !== undefined) &&
      !hasPermission(actor, 'settings:roles')
    ) {
      throw new ForbiddenException('Cần quyền quản lý nhóm quyền để thay đổi vai trò hoặc phạm vi dữ liệu.');
    }
    if (controller === 'EquipmentController' && typeof body.department === 'string' && body.department.trim()) {
      const scope = resolveExplicitDataScope(actor);
      if ((scope === 'DEPARTMENT' || scope === 'OWN') && !getUserDepartments(actor).includes(body.department.trim())) {
        throw new ForbiddenException('Bộ phận quản lý thiết bị nằm ngoài phạm vi được phép.');
      }
    }
    const equipmentId = (controller === 'RequestsController' || controller === 'FunctionalUnitsController' ? undefined : (params.equipmentId || (controller === 'EquipmentController' ? params.id : undefined) || body.equipmentId));
    if (equipmentId) {
      const identity = controller === 'EquipmentController' && handler === 'findOne'
        ? equipmentIdentifierWhere(equipmentId) : { id: equipmentId };
      await this.assert('equipment', identity, equipmentScope(actor));
    }
    const sourceId = body.sourceEquipmentId;
    if (sourceId) await this.assert('equipment', { id: sourceId }, equipmentScope(actor));
    if (controller === 'RequestsController' && params.id) await this.assert('maintenanceRequest', { id: params.id }, buildRequestScopeWhere(actor));
    if (controller === 'WorkOrdersController' && (params.id || params.workOrderId)) {
      await this.assert('workOrder', { id: params.id || params.workOrderId }, buildWorkOrderScopeWhere(actor));
    }
    if (controller === 'MaintenanceOrdersController' && (params.id || params.maintenanceOrderId)) {
      await this.assert('maintenanceOrder', { id: params.id || params.maintenanceOrderId }, buildMaintenanceOrderScopeWhere(actor));
    }
    if (controller === 'ChecklistExecutionsController' && params.id) {
      const path = String(request.path || request.originalUrl || '');
      if (path.includes('maintenance-orders')) {
        await this.assert('maintenanceOrder', { id: params.id }, buildMaintenanceOrderScopeWhere(actor));
      } else {
        await this.assert('workOrder', { id: params.id }, buildWorkOrderScopeWhere(actor));
      }
    }
    if (controller === 'SchedulesController' && params.id) await this.assert('maintenanceSchedule', { id: params.id }, scheduleScope(actor));
    if (controller === 'FabricationController' && params.id) await this.assert('fabricationOrder', { id: params.id }, fabricationScope(actor));
    if (controller === 'GlobalOeeRecordsController' && params.recordId) {
      await this.assert('equipmentOeeRecord', { id: params.recordId }, { equipment: equipmentScope(actor) });
    }
    // RequestsController: Nhân viên có quyền requests:create được báo sự cố cho mọi máy móc trong nhà máy mà không bị chặn phạm vi bộ phận
    if (controller === 'FunctionalUnitsController' && params.equipmentId) {
      // Chỉ cho phép tra cứu (GET) cụm chức năng khi tạo báo sự cố / xem thiết bị; mọi thao tác ghi phải kiểm tra phạm vi bộ phận
      const isReadLookup =
        String(request.method || '').toUpperCase() === 'GET' &&
        handler === 'getByEquipment' &&
        (hasPermission(actor, 'requests:create') || hasPermission(actor, 'equipment:view'));
      if (!isReadLookup) {
        await this.assert('equipment', { id: params.equipmentId }, equipmentScope(actor));
      }
    }
  }
  private async assert(model: string, identity: any, scope: any) {
    if (!Object.keys(scope).length) return;
    const result = await (this.prisma as any)[model].findFirst({ where: { AND: [identity, scope] }, select: { id: true } });
    if (!result) throw new ForbiddenException('Tài nguyên không tồn tại trong phạm vi được phép.');
  }
}
