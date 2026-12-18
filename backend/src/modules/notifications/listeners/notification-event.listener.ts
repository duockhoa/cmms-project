import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../../../prisma/prisma.service';
import { NotificationsService } from '../notifications.service';
import { MailService, SendDkPharmaEmailDto } from '../../mail/mail.service';
import { EligibleUserCandidate, MailConfigService } from '../../mail/mail-config.service';
import { MailEventKey } from '../../mail/mail-config.types';
import { getUserDepartments, isUserInDepartment } from '../../../common/utils/rbac.helper';
import { NotificationEvents } from '../events/notification-events.constants';
import {
  RequestCreatedEvent,
  RequestApprovedEvent,
  RequestRejectedEvent,
  RequestReturnedEvent,
} from '../events/request.events';
import { WorkOrderStatusChangedEvent } from '../events/work-order.events';
import { MaintenanceOrderStatusChangedEvent } from '../events/maintenance-order.events';
import { FabricationAssignedEvent, FabricationUpdatedEvent } from '../events/fabrication.events';
import { ScheduleWorkOrderGeneratedEvent } from '../events/schedule.events';
import { InventoryLowStockEvent } from '../events/inventory.events';

const USER_MAIL_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  department: true,
  managedDepartments: true,
  isActive: true,
  accessBlocked: true,
  mergedIntoId: true,
} as const;

@Injectable()
export class NotificationEventListener {
  private readonly logger = new Logger(NotificationEventListener.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly mailService: MailService,
    private readonly mailConfigService: MailConfigService,
  ) {}

  // ═══════════════════════════════════════════════════════════════════════════
  // RECIPIENT RESOLUTION HELPERS
  // ═══════════════════════════════════════════════════════════════════════════

  private async findActiveUsersByIds(ids: string[]) {
    const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
    if (uniqueIds.length === 0) return [];
    return this.prisma.user.findMany({
      where: {
        id: { in: uniqueIds },
        isActive: true,
        accessBlocked: false,
        mergedIntoId: null,
      },
      select: USER_MAIL_SELECT,
    });
  }

  private async findDepartmentManagers(targetDepartment?: string | null, allowPartialMatch = false) {
    const dept = (targetDepartment || '').trim();
    if (!dept) return [];
    const managers = await this.prisma.user.findMany({
      where: {
        role: 'MANAGER',
        isActive: true,
        accessBlocked: false,
        mergedIntoId: null,
      },
      select: USER_MAIL_SELECT,
    });

    const targetLower = dept.toLowerCase();
    return managers.filter((user) => {
      if (isUserInDepartment(user, dept)) return true;
      if (allowPartialMatch) {
        return getUserDepartments(user).some((d) => d.toLowerCase().includes(targetLower));
      }
      return false;
    });
  }

  private async findUsersMatchingKeywords(keywords: string[], roles?: string[]) {
    const users = await this.prisma.user.findMany({
      where: {
        ...(roles && roles.length > 0 ? { role: { in: roles } } : {}),
        isActive: true,
        accessBlocked: false,
        mergedIntoId: null,
      },
      select: USER_MAIL_SELECT,
    });

    const normalizedKeywords = keywords.map((k) => k.trim().toLowerCase()).filter(Boolean);
    return users.filter((u) => {
      const depts = getUserDepartments(u).map((d) => d.toLowerCase());
      return normalizedKeywords.some((kw) => depts.some((d) => d === kw || d.includes(kw)));
    });
  }

  private extractJsonIdList(raw: any): string[] {
    if (!raw) return [];
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (Array.isArray(parsed)) {
        return parsed.map((id: any) => String(id || '').trim()).filter(Boolean);
      }
    } catch {
      // Ignore malformed JSON
    }
    return [];
  }

  private async collectWorkOrderTechUsers(wo: any) {
    const targetUserIds = new Set<string>();
    if (wo?.assignedTechnicianId) targetUserIds.add(String(wo.assignedTechnicianId));
    this.extractJsonIdList(wo?.assignedTechnicianIds).forEach((id) => targetUserIds.add(id));
    this.extractJsonIdList(wo?.supporterIds).forEach((id) => targetUserIds.add(id));

    if (targetUserIds.size === 0 && wo?.technicianName) {
      const names = String(wo.technicianName)
        .split(',')
        .map((n: string) => n.trim())
        .filter(Boolean);
      if (names.length > 0) {
        const matched = await this.prisma.user.findMany({
          where: {
            name: { in: names },
            isActive: true,
            accessBlocked: false,
            mergedIntoId: null,
          },
          select: USER_MAIL_SELECT,
        });
        return matched;
      }
    }

    return this.findActiveUsersByIds(Array.from(targetUserIds));
  }

  private async dispatchEventEmail(
    eventKey: MailEventKey,
    dynamicPrimaryUsers: EligibleUserCandidate[],
    payload: Omit<SendDkPharmaEmailDto, 'to' | 'cc' | 'bcc' | 'subject'> & {
      subjectBody: string;
      isReply?: boolean;
      includeAdminsOverride?: boolean;
    },
  ): Promise<boolean> {
    const resolved = await this.mailConfigService.resolveRecipientsForEvent(eventKey, dynamicPrimaryUsers, {
      includeAdminsOverride: payload.includeAdminsOverride,
    });

    if (!resolved.shouldSend) {
      this.logger.warn(
        `[MAIL SKIPPED] Event=${eventKey} | Reason=${resolved.reason || 'UNKNOWN'} | DynamicCandidates=${dynamicPrimaryUsers.length}`,
      );
      return false;
    }

    const prefix = resolved.subjectPrefix || '[CMMS]';
    const subject = payload.isReply
      ? `Re: ${prefix} ${payload.subjectBody}`
      : `${prefix} ${payload.subjectBody}`;

    const recipientName =
      payload.recipientName ||
      (resolved.primaryNames.length === 1 ? resolved.primaryNames[0] : 'Quý đồng nghiệp');

    return this.mailService.sendDkPharmaEmail({
      to: resolved.to,
      cc: resolved.cc,
      bcc: resolved.bcc,
      recipientName,
      subject,
      title: payload.title,
      badgeText: payload.badgeText,
      badgeColor: payload.badgeColor,
      summaryMessage: payload.summaryMessage,
      metadata: payload.metadata,
      notes: payload.notes,
      actionText: payload.actionText,
      actionPath: payload.actionPath,
      threadKey: payload.threadKey,
      isFirstInThread: payload.isFirstInThread,
      inReplyTo: payload.inReplyTo,
      references: payload.references,
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. MAINTENANCE REQUESTS
  // ═══════════════════════════════════════════════════════════════════════════

  @OnEvent(NotificationEvents.REQUEST_CREATED, { async: true })
  async handleRequestCreated(event: RequestCreatedEvent) {
    try {
      const { request, equipment } = event;
      if (!equipment) return;

      const location = equipment.location
        ? await this.prisma.location.findFirst({ where: { name: equipment.location } })
        : null;

      const targetDepartment =
        location?.name || equipment.location || equipment.department || request.department || null;

      // Realtime Data Change notification for all clients
      this.notifications.notifyDataChange('REQUEST', 'CREATED', {
        id: request.id,
        department: targetDepartment,
      });

      // In-App: Notify managers of this department (or all admins if no department matched)
      if (targetDepartment) {
        await this.notifications.createNotification(
          null,
          'MANAGER',
          targetDepartment,
          `Sự cố mới: ${request.requestCode}`,
          `Thiết bị ${equipment.name} gặp sự cố: ${request.title}. Vui lòng đánh giá phương án xử lý.`,
        );
      } else {
        await this.notifications.createNotification(
          null,
          'ADMIN',
          null,
          `Sự cố mới: ${request.requestCode}`,
          `Thiết bị ${equipment.name} gặp sự cố: ${request.title}. Vui lòng đánh giá phương án xử lý.`,
        );
      }

      // In-App: Notify responsible technician of this location
      if (location?.responsibleTechId) {
        await this.notifications.createNotification(
          location.responsibleTechId,
          null,
          null,
          `Sự cố mới: ${request.requestCode}`,
          `Phân xưởng ${targetDepartment || 'Nhà máy'} báo sự cố thiết bị ${equipment.name}: ${request.title}.`,
        );
      }

      // Email: Responsible Tech & Department Managers (Admins/CC handled by MailConfigService)
      const dynamicUsers: EligibleUserCandidate[] = [];
      if (location?.responsibleTechId) {
        const techs = await this.findActiveUsersByIds([location.responsibleTechId]);
        dynamicUsers.push(...techs);
      }
      const managers = await this.findDepartmentManagers(targetDepartment);
      dynamicUsers.push(...managers);

      await this.dispatchEventEmail('REQUEST_CREATED', dynamicUsers, {
        threadKey: request.requestCode,
        isFirstInThread: true,
        subjectBody: `[${request.requestCode}] Báo sự cố ${equipment.name}${targetDepartment ? ` (${targetDepartment})` : ''}`,
        title: 'Báo cáo sự cố thiết bị mới',
        badgeText: 'CHỜ ĐÁNH GIÁ',
        badgeColor: 'amber',
        summaryMessage: `Hệ thống vừa ghi nhận sự cố mới từ ${targetDepartment || 'phân xưởng'}. Vui lòng kiểm tra và duyệt phương án xử lý.`,
        metadata: [
          { label: 'Mã sự cố', value: request.requestCode },
          { label: 'Thiết bị', value: `${equipment.name} (${equipment.code})` },
          { label: 'Phân xưởng', value: targetDepartment || 'Chưa xác định' },
          { label: 'Mức độ ưu tiên', value: request.priority || 'MEDIUM' },
          { label: 'Người báo cáo', value: request.reporterName || 'Nhân viên vận hành' },
        ],
        notes: request.description || request.title,
        actionText: 'Xem chi tiết sự cố',
        actionPath: `/requests?id=${request.id}`,
      });
    } catch (err: any) {
      this.logger.error('[EVENT] Error in handleRequestCreated:', err);
    }
  }

  @OnEvent(NotificationEvents.REQUEST_APPROVED, { async: true })
  async handleRequestApproved(event: RequestApprovedEvent) {
    try {
      const { requestId, workOrder, isExternalTransfer, targetDepartment } = event;
      const request = await this.prisma.maintenanceRequest.findUnique({
        where: { id: requestId },
        include: { equipment: true, reporter: true },
      });
      if (!request) return;

      const orderCode = workOrder.orderCode;

      // Realtime Data Change notification
      this.notifications.notifyDataChange('REQUEST', 'UPDATED', { id: requestId });
      this.notifications.notifyDataChange('WORK_ORDER', 'CREATED', { id: workOrder.id });

      let primaryMailDispatched = false;

      if (isExternalTransfer) {
        const targetDept = targetDepartment || 'Bộ phận kỹ thuật';
        await this.notifications.createNotification(
          null,
          'MANAGER',
          targetDept,
          `Phiếu bảo trì mới chờ phân công: ${orderCode}`,
          `Yêu cầu sửa chữa ${request.requestCode} (${request.equipment.name}) đã chuyển đến ${targetDept}. Vui lòng phân công kỹ thuật viên thực hiện.`,
        );

        const targetManagers = await this.findDepartmentManagers(targetDept, true);
        primaryMailDispatched = await this.dispatchEventEmail('REQUEST_APPROVED', targetManagers, {
          threadKey: request.requestCode,
          isFirstInThread: false,
          isReply: true,
          subjectBody: `[${request.requestCode}] Báo sự cố ${request.equipment.name} - [Chuyển ${targetDept} - Phiếu ${orderCode}]`,
          title: 'Phiếu bảo trì mới chờ phân công',
          badgeText: 'CHUYỂN KỸ THUẬT',
          badgeColor: 'blue',
          summaryMessage: `Yêu cầu sửa chữa ${request.requestCode} từ ${request.equipment.location} đã được chuyển đến bộ phận ${targetDept}.`,
          metadata: [
            { label: 'Mã phiếu bảo trì', value: orderCode },
            { label: 'Mã sự cố gốc', value: request.requestCode },
            { label: 'Thiết bị', value: `${request.equipment.name} (${request.equipment.code})` },
            { label: 'Bộ phận nhận', value: targetDept },
          ],
          actionText: 'Xem phiếu bảo trì',
          actionPath: `/work-orders?id=${workOrder.id}`,
        });
      } else if (workOrder.assignedTechnicianId || workOrder.technicianName || workOrder.assignedTechnicianIds) {
        const techUsers = await this.collectWorkOrderTechUsers(workOrder);

        for (const techUser of techUsers) {
          await this.notifications.createNotification(
            techUser.id,
            null,
            null,
            `Phiếu bảo trì mới được phân công: ${orderCode}`,
            `Bạn được phân công xử lý phiếu bảo trì ${orderCode} cho thiết bị ${request.equipment.name}.`,
          );
        }

        if (techUsers.length > 0) {
          const techNames = techUsers.map((t) => t.name).join(', ');
          primaryMailDispatched = await this.dispatchEventEmail('REQUEST_APPROVED', techUsers, {
            recipientName: techUsers.length === 1 ? techUsers[0].name : 'Đội ngũ kỹ thuật thực hiện',
            threadKey: request.requestCode,
            isFirstInThread: false,
            isReply: true,
            subjectBody: `[${request.requestCode}] Báo sự cố ${request.equipment.name} - [Phân công KTV - Phiếu ${orderCode}]`,
            title: 'Phân công nhiệm vụ bảo trì',
            badgeText: 'PHÂN CÔNG MỚI',
            badgeColor: 'blue',
            summaryMessage: `Kỹ thuật viên ${techNames} vừa được phân công xử lý phiếu bảo trì ${orderCode} cho thiết bị ${request.equipment.name}.`,
            metadata: [
              { label: 'Mã phiếu bảo trì', value: orderCode },
              { label: 'Mã sự cố gốc', value: request.requestCode },
              { label: 'Thiết bị', value: `${request.equipment.name} (${request.equipment.code})` },
              { label: 'Vị trí/Xưởng', value: request.equipment.location },
              { label: 'Mức độ ưu tiên', value: request.priority },
              {
                label: 'Hạn dự kiến',
                value: workOrder.plannedEndDate
                  ? new Date(workOrder.plannedEndDate).toLocaleDateString('vi-VN')
                  : 'Trong ngày',
              },
            ],
            actionText: 'Xem phiếu bảo trì',
            actionPath: `/work-orders?id=${workOrder.id}`,
          });
        }
      }

      // Email to Reporter confirming approval (do not duplicate Admin copy if already sent in primary mail)
      if (request.reporter) {
        await this.dispatchEventEmail('REQUEST_APPROVED', [request.reporter], {
          recipientName: request.reporter.name,
          threadKey: request.requestCode,
          isFirstInThread: false,
          isReply: true,
          includeAdminsOverride: !primaryMailDispatched,
          subjectBody: `[${request.requestCode}] Báo sự cố ${request.equipment.name} - [Đã phê duyệt tạo phiếu ${orderCode}]`,
          title: 'Yêu cầu sự cố đã được phê duyệt',
          badgeText: 'ĐÃ PHÊ DUYỆT',
          badgeColor: 'green',
          summaryMessage: `Yêu cầu xử lý sự cố ${request.requestCode} đã được phê duyệt và khởi tạo phiếu sửa chữa ${orderCode}.`,
          metadata: [
            { label: 'Mã sự cố', value: request.requestCode },
            { label: 'Mã phiếu bảo trì', value: orderCode },
            { label: 'Thiết bị', value: `${request.equipment.name} (${request.equipment.code})` },
            { label: 'Kỹ thuật viên', value: workOrder.technicianName || 'Đang điều phối' },
          ],
          actionText: 'Theo dõi sự cố',
          actionPath: `/requests?id=${request.id}`,
        });
      }
    } catch (err: any) {
      this.logger.error('[EVENT] Error in handleRequestApproved:', err);
    }
  }

  @OnEvent(NotificationEvents.REQUEST_REJECTED, { async: true })
  async handleRequestRejected(event: RequestRejectedEvent) {
    try {
      const { requestId, reason } = event;
      const fullReq = await this.prisma.maintenanceRequest.findUnique({
        where: { id: requestId },
        include: { equipment: true, reporter: true },
      });
      if (!fullReq) return;

      this.notifications.notifyDataChange('REQUEST', 'UPDATED', { id: requestId });

      if (fullReq.reporterId) {
        await this.notifications.createNotification(
          fullReq.reporterId,
          null,
          null,
          `Yêu cầu bị từ chối: ${fullReq.requestCode}`,
          `Yêu cầu báo sự cố thiết bị ${fullReq.equipment.name} đã bị từ chối. Lý do: ${reason || 'Không đủ điều kiện'}.`,
        );
      }

      await this.dispatchEventEmail('REQUEST_REJECTED', fullReq.reporter ? [fullReq.reporter] : [], {
        recipientName: fullReq.reporter?.name,
        threadKey: fullReq.requestCode,
        isFirstInThread: false,
        isReply: true,
        subjectBody: `[${fullReq.requestCode}] Báo sự cố ${fullReq.equipment.name} - [Từ chối yêu cầu]`,
        title: 'Yêu cầu sự cố đã bị từ chối',
        badgeText: 'TỪ CHỐI',
        badgeColor: 'red',
        summaryMessage: `Yêu cầu xử lý sự cố ${fullReq.requestCode} không được phê duyệt.`,
        metadata: [
          { label: 'Mã sự cố', value: fullReq.requestCode },
          { label: 'Thiết bị', value: `${fullReq.equipment.name} (${fullReq.equipment.code})` },
          { label: 'Lý do từ chối', value: reason || 'Chưa đủ điều kiện xử lý' },
        ],
        notes: 'Vui lòng kiểm tra lại thông tin thiết bị hoặc trao đổi trực tiếp với quản lý phân xưởng.',
        actionText: 'Xem chi tiết sự cố',
        actionPath: `/requests?id=${fullReq.id}`,
      });
    } catch (err: any) {
      this.logger.error('[EVENT] Error in handleRequestRejected:', err);
    }
  }

  @OnEvent(NotificationEvents.REQUEST_RETURNED, { async: true })
  async handleRequestReturned(event: RequestReturnedEvent) {
    try {
      const { requestId, reason } = event;
      const fullReq = await this.prisma.maintenanceRequest.findUnique({
        where: { id: requestId },
        include: { equipment: true, reporter: true },
      });
      if (!fullReq) return;

      this.notifications.notifyDataChange('REQUEST', 'UPDATED', { id: requestId });

      if (fullReq.reporterId) {
        await this.notifications.createNotification(
          fullReq.reporterId,
          null,
          null,
          `Yêu cầu cần bổ sung thông tin: ${fullReq.requestCode}`,
          `Yêu cầu ${fullReq.requestCode} đã được trả lại để bổ sung thông tin. Lý do: ${reason}.`,
        );
      }

      await this.dispatchEventEmail('REQUEST_RETURNED', fullReq.reporter ? [fullReq.reporter] : [], {
        recipientName: fullReq.reporter?.name,
        threadKey: fullReq.requestCode,
        isFirstInThread: false,
        isReply: true,
        subjectBody: `[${fullReq.requestCode}] Báo sự cố ${fullReq.equipment.name} - [Yêu cầu bổ sung thông tin]`,
        title: 'Yêu cầu sự cố được trả lại',
        badgeText: 'CẦN BỔ SUNG',
        badgeColor: 'amber',
        summaryMessage: `Yêu cầu xử lý sự cố ${fullReq.requestCode} được trả lại để quý bộ phận bổ sung hoặc làm rõ thông tin.`,
        metadata: [
          { label: 'Mã sự cố', value: fullReq.requestCode },
          { label: 'Thiết bị', value: `${fullReq.equipment.name} (${fullReq.equipment.code})` },
          { label: 'Lý do trả lại', value: reason },
        ],
        notes: 'Vui lòng kiểm tra lại thông tin thiết bị hoặc làm rõ các chi tiết theo yêu cầu.',
        actionText: 'Bổ sung thông tin',
        actionPath: `/requests?id=${fullReq.id}`,
      });
    } catch (err: any) {
      this.logger.error('[EVENT] Error in handleRequestReturned:', err);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. WORK ORDERS
  // ═══════════════════════════════════════════════════════════════════════════

  @OnEvent(NotificationEvents.WORK_ORDER_STATUS_CHANGED, { async: true })
  async handleWorkOrderStatusChanged(event: WorkOrderStatusChangedEvent) {
    try {
      const { workOrder: wo, actionName, comment, reason } = event;
      if (!wo) return;

      // Realtime Data Change notification
      this.notifications.notifyDataChange('WORK_ORDER', 'STATUS_CHANGED', {
        id: wo.id,
        metadata: { actionName, status: wo.status },
      });
      if (wo.requestId) {
        this.notifications.notifyDataChange('REQUEST', 'UPDATED', { id: wo.requestId });
      }

      const orderCode = wo.orderCode;
      const equipName = wo.equipment ? `${wo.equipment.name} (${wo.equipment.code})` : 'Thiết bị';
      const locationName = wo.equipment?.location || 'Phân xưởng';

      // Resolve threadKey: link back to original Incident (Request) if exists, else WorkOrder code
      let threadKey = wo.orderCode;
      let isFirstInThread = false;

      if (wo.requestId) {
        if (wo.request?.requestCode) {
          threadKey = wo.request.requestCode;
        } else {
          const req = await this.prisma.maintenanceRequest.findUnique({
            where: { id: wo.requestId },
            select: { requestCode: true },
          });
          if (req?.requestCode) threadKey = req.requestCode;
        }
      } else if (actionName === 'ASSIGN') {
        isFirstInThread = true;
      }

      // 1. ASSIGN / REASSIGN
      if (actionName === 'ASSIGN' && (wo.assignedTechnicianId || wo.technicianName || wo.assignedTechnicianIds)) {
        const techUsers = await this.collectWorkOrderTechUsers(wo);

        for (const techUser of techUsers) {
          await this.notifications.createNotification(
            techUser.id,
            null,
            null,
            `Phân công phiếu bảo trì: ${orderCode}`,
            `Bạn được phân công tham gia xử lý phiếu bảo trì ${orderCode} cho thiết bị ${equipName}.`,
          );
        }

        if (techUsers.length > 0) {
          const techNames = techUsers.map((t) => t.name).join(', ');
          await this.dispatchEventEmail('WO_ASSIGNED', techUsers, {
            recipientName: techUsers.length === 1 ? techUsers[0].name : 'Đội ngũ kỹ thuật thực hiện',
            threadKey,
            isFirstInThread,
            isReply: !isFirstInThread,
            subjectBody: isFirstInThread
              ? `[${orderCode}] Phân công phiếu bảo trì ${orderCode} - ${equipName}`
              : `[${threadKey}] ${equipName} - [Phân công KTV - Phiếu ${orderCode}]`,
            title: 'Phân công nhiệm vụ bảo trì',
            badgeText: 'PHÂN CÔNG MỚI',
            badgeColor: 'blue',
            summaryMessage:
              techUsers.length === 1
                ? `Bạn vừa được phân công xử lý phiếu bảo trì ${orderCode} cho thiết bị ${equipName}.`
                : `Các kỹ thuật viên (${techNames}) vừa được phân công xử lý phiếu bảo trì ${orderCode} cho thiết bị ${equipName}.`,
            metadata: [
              { label: 'Mã phiếu', value: orderCode },
              { label: 'Thiết bị', value: equipName },
              { label: 'Vị trí/Xưởng', value: locationName },
              { label: 'Nhân sự thực hiện', value: techNames },
              { label: 'Mức độ ưu tiên', value: wo.priority },
              {
                label: 'Hạn hoàn thành',
                value: wo.plannedEndDate ? new Date(wo.plannedEndDate).toLocaleDateString('vi-VN') : 'Trong ngày',
              },
            ],
            notes: wo.description,
            actionText: 'Xem phiếu bảo trì',
            actionPath: `/work-orders?id=${wo.id}`,
          });
        }
      }

      // 2. COMPLETE / HANDOVER_SUBMIT (KTV hoàn thành -> Nghiệm thu nội bộ)
      else if (actionName === 'COMPLETE' || actionName === 'HANDOVER_SUBMIT') {
        if (wo.items && wo.items.length > 0) {
          for (const item of wo.items) {
            if (item.inventoryItem && item.inventoryItem.quantity <= item.inventoryItem.minQuantity) {
              await this.handleInventoryLowStock(new InventoryLowStockEvent(item.inventoryItem));
            }
          }
        }

        await this.notifications.createNotification(
          null,
          'MANAGER',
          locationName,
          `Đề nghị nghiệm thu bàn giao: ${orderCode}`,
          `Kỹ thuật viên đã hoàn thành xử lý sự cố thiết bị ${equipName}. Kính mời Quản đốc và Người báo sự cố kiểm tra chạy thử & nghiệm thu.`,
        );

        if (wo.request?.reporterId) {
          await this.notifications.createNotification(
            wo.request.reporterId,
            null,
            null,
            `Thiết bị đã được sửa chữa: ${orderCode}`,
            `Thiết bị ${equipName} đã được khắc phục. Mời bạn kiểm tra nghiệm thu.`,
          );
        }

        const dynamicUsers: EligibleUserCandidate[] = await this.findDepartmentManagers(locationName);
        if (wo.request?.reporterId) {
          const reporters = await this.findActiveUsersByIds([wo.request.reporterId]);
          dynamicUsers.push(...reporters);
        }

        await this.dispatchEventEmail('WO_HANDOVER_SUBMIT', dynamicUsers, {
          threadKey,
          isFirstInThread: false,
          isReply: true,
          subjectBody: `[${threadKey}] ${equipName} - [Đề nghị nghiệm thu bàn giao - Phiếu ${orderCode}]`,
          title: 'Yêu cầu nghiệm thu bàn giao thiết bị',
          badgeText: 'CHỜ NGHIỆM THU',
          badgeColor: 'amber',
          summaryMessage: `Kỹ thuật viên đã hoàn tất sửa chữa thiết bị ${equipName} tại phân xưởng ${locationName}. Kính mời phụ trách phân xưởng kiểm tra chạy thử và ký biên bản bàn giao.`,
          metadata: [
            { label: 'Mã phiếu', value: orderCode },
            { label: 'Thiết bị', value: equipName },
            { label: 'Phân xưởng', value: locationName },
            { label: 'Kỹ thuật viên', value: wo.technicianName || 'KTV Cơ điện' },
          ],
          notes: comment || 'Đã sửa chữa xong, thiết bị sẵn sàng chạy thử.',
          actionText: 'Nghiệm thu phiếu bảo trì',
          actionPath: `/work-orders?id=${wo.id}`,
        });
      }

      // 3. HANDOVER_ACCEPT (Nghiệm thu nội bộ đạt -> Chuyển QA thẩm định)
      else if (actionName === 'HANDOVER_ACCEPT') {
        await this.notifications.createNotification(
          null,
          'MANAGER',
          'QA',
          `Hồ sơ bảo trì chờ thẩm định QA: ${orderCode}`,
          `Phân xưởng ${locationName} đã nghiệm thu đạt phiếu ${orderCode} cho ${equipName}. Đề nghị bộ phận QA thẩm định GMP và cấp phép bàn giao sản xuất.`,
        );

        const qaRoleUsers = await this.prisma.user.findMany({
          where: {
            role: 'QA',
            isActive: true,
            accessBlocked: false,
            mergedIntoId: null,
          },
          select: USER_MAIL_SELECT,
        });
        const qaDeptUsers = await this.findUsersMatchingKeywords(['qa', 'đảm bảo chất lượng']);
        const dynamicUsers = [...qaRoleUsers, ...qaDeptUsers];

        await this.dispatchEventEmail('WO_HANDOVER_ACCEPT', dynamicUsers, {
          threadKey,
          isFirstInThread: false,
          isReply: true,
          subjectBody: `[${threadKey}] ${equipName} - [Xưởng đã nghiệm thu / Chờ QA thẩm định - Phiếu ${orderCode}]`,
          title: 'Hồ sơ bảo trì chờ thẩm định chất lượng',
          badgeText: 'CHỜ QA ĐÁNH GIÁ',
          badgeColor: 'purple',
          summaryMessage: `Phiếu bảo trì ${orderCode} (${equipName}) đã vượt qua nghiệm thu chạy thử tại xưởng ${locationName}. Kính mời phòng Đảm bảo chất lượng (QA) đánh giá tác động GMP và xác nhận bàn giao vào sản xuất.`,
          metadata: [
            { label: 'Mã phiếu', value: orderCode },
            { label: 'Thiết bị', value: equipName },
            { label: 'Phân xưởng', value: locationName },
            { label: 'Trạng thái', value: 'Chờ QA thẩm định (INSPECTION)' },
          ],
          notes: comment || 'Xưởng đã nghiệm thu đạt tiêu chuẩn nội bộ.',
          actionText: 'Thẩm định hồ sơ QA',
          actionPath: `/work-orders?id=${wo.id}`,
        });
      }

      // 4. HANDOVER_REJECT (Xưởng từ chối bàn giao -> Yêu cầu sửa lại)
      else if (actionName === 'HANDOVER_REJECT') {
        const techUsers = await this.collectWorkOrderTechUsers(wo);
        for (const tech of techUsers) {
          await this.notifications.createNotification(
            tech.id,
            null,
            null,
            `Nghiệm thu KHÔNG ĐẠT: ${orderCode}`,
            `Phân xưởng ${locationName} từ chối nhận bàn giao phiếu ${orderCode}. Lý do: ${reason || 'Không đạt'}.`,
          );
        }

        await this.dispatchEventEmail('WO_HANDOVER_REJECT', techUsers, {
          recipientName: techUsers.length === 1 ? techUsers[0].name : 'Đội ngũ kỹ thuật thực hiện',
          threadKey,
          isFirstInThread: false,
          isReply: true,
          subjectBody: `[${threadKey}] ${equipName} - [Nghiệm thu không đạt - Yêu cầu làm lại - Phiếu ${orderCode}]`,
          title: 'Nghiệm thu bàn giao không đạt',
          badgeText: 'YÊU CẦU LÀM LẠI',
          badgeColor: 'red',
          summaryMessage: `Quản đốc phân xưởng ${locationName} từ chối bàn giao phiếu ${orderCode} và yêu cầu kỹ thuật viên kiểm tra xử lý lại.`,
          metadata: [
            { label: 'Mã phiếu', value: orderCode },
            { label: 'Thiết bị', value: equipName },
            { label: 'Phân xưởng', value: locationName },
            { label: 'Lý do từ chối', value: reason || 'Chưa đạt yêu cầu kỹ thuật' },
          ],
          notes: 'Vui lòng kiểm tra lại thiết bị và phối hợp với vận hành xưởng để khắc phục triệt để.',
          actionText: 'Xem chi tiết phiếu bảo trì',
          actionPath: `/work-orders?id=${wo.id}`,
        });
      }

      // 5. QA_VERIFY / VERIFY (QA thẩm định đạt -> Hoàn tất nghiệm thu)
      else if (actionName === 'QA_VERIFY' || actionName === 'VERIFY') {
        const techUsers = await this.collectWorkOrderTechUsers(wo);
        for (const tech of techUsers) {
          await this.notifications.createNotification(
            tech.id,
            null,
            null,
            `Nghiệm thu thành công: ${orderCode}`,
            `Phiếu bảo trì ${orderCode} (${equipName}) đã được QA thẩm định và xác nhận đạt chuẩn.`,
          );
        }

        const dynamicUsers: EligibleUserCandidate[] = [...techUsers];
        if (wo.request?.reporterId) {
          const reporters = await this.findActiveUsersByIds([wo.request.reporterId]);
          dynamicUsers.push(...reporters);
        }
        const managers = await this.findDepartmentManagers(locationName);
        dynamicUsers.push(...managers);

        await this.dispatchEventEmail('WO_QA_VERIFY', dynamicUsers, {
          threadKey,
          isFirstInThread: false,
          isReply: true,
          subjectBody: `[${threadKey}] ${equipName} - [Nghiệm thu hoàn tất & Bàn giao sản xuất - Phiếu ${orderCode}]`,
          title: 'Nghiệm thu chất lượng hoàn tất',
          badgeText: 'ĐÃ NGHIỆM THU',
          badgeColor: 'green',
          summaryMessage: `Phiếu bảo trì ${orderCode} cho thiết bị ${equipName} đã được thẩm định đạt và cấp phép bàn giao lại cho sản xuất.`,
          metadata: [
            { label: 'Mã phiếu', value: orderCode },
            { label: 'Thiết bị', value: equipName },
            { label: 'Phân xưởng', value: locationName },
            { label: 'Kết luận QA', value: comment || 'Đạt tiêu chuẩn GMP & an toàn' },
          ],
          actionText: 'Xem hồ sơ bảo trì',
          actionPath: `/work-orders?id=${wo.id}`,
        });
      }

      // 6. QA_REJECT (QA từ chối -> Khắc phục)
      else if (actionName === 'QA_REJECT') {
        const techUsers = await this.collectWorkOrderTechUsers(wo);
        for (const tech of techUsers) {
          await this.notifications.createNotification(
            tech.id,
            null,
            null,
            `QA yêu cầu khắc phục: ${orderCode}`,
            `Bộ phận QA chưa đồng ý nghiệm thu phiếu ${orderCode}. Lý do: ${reason || 'Không đạt chuẩn GMP'}.`,
          );
        }

        await this.dispatchEventEmail('WO_QA_REJECT', techUsers, {
          recipientName: techUsers.length === 1 ? techUsers[0].name : 'Đội ngũ kỹ thuật thực hiện',
          threadKey,
          isFirstInThread: false,
          isReply: true,
          subjectBody: `[${threadKey}] ${equipName} - [QA yêu cầu khắc phục - Phiếu ${orderCode}]`,
          title: 'Hồ sơ QA chưa đạt tiêu chuẩn',
          badgeText: 'QA TỪ CHỐI',
          badgeColor: 'red',
          summaryMessage: `Hồ sơ kiểm tra phiếu ${orderCode} chưa đạt yêu cầu của Bộ phận Đảm bảo chất lượng (QA).`,
          metadata: [
            { label: 'Mã phiếu', value: orderCode },
            { label: 'Thiết bị', value: equipName },
            { label: 'Lý do từ chối', value: reason || 'Chưa đạt tiêu chuẩn GMP/vệ sinh' },
          ],
          notes: 'Vui lòng trao đổi với chuyên viên QA và tiến hành khắc phục theo hướng dẫn.',
          actionText: 'Xem chi tiết phiếu',
          actionPath: `/work-orders?id=${wo.id}`,
        });
      }

      // 7. ESCALATE (Hỗ trợ kỹ thuật)
      else if (actionName === 'ESCALATE') {
        await this.notifications.createNotification(
          null,
          'MANAGER',
          'CO_DIEN',
          `Yêu cầu hỗ trợ kỹ thuật: ${orderCode}`,
          `Phân xưởng ${locationName} yêu cầu hỗ trợ kỹ thuật cho thiết bị ${equipName}. Lý do: ${reason || 'Vượt quá khả năng xử lý tại xưởng'}.`,
        );

        const techManagers = await this.findUsersMatchingKeywords(['cơ điện', 'co_dien', 'kỹ thuật'], ['MANAGER']);

        await this.dispatchEventEmail('WO_ESCALATE', techManagers, {
          threadKey,
          isFirstInThread: false,
          isReply: true,
          subjectBody: `[${threadKey}] ${equipName} - [Chuyển hỗ trợ Cơ điện - Phiếu ${orderCode}]`,
          title: 'Yêu cầu hỗ trợ kỹ thuật từ xưởng sản xuất',
          badgeText: 'CHUYỂN KỸ THUẬT',
          badgeColor: 'amber',
          summaryMessage: `Phân xưởng ${locationName} không thể tự xử lý sự cố thiết bị ${equipName} và đã chuyển yêu cầu hỗ trợ đến Tổ Cơ điện.`,
          metadata: [
            { label: 'Mã phiếu', value: orderCode },
            { label: 'Thiết bị', value: equipName },
            { label: 'Phân xưởng', value: locationName },
            { label: 'Lý do chuyển', value: reason || 'Cần hỗ trợ chuyên sâu' },
          ],
          actionText: 'Phân công kỹ thuật',
          actionPath: `/work-orders?id=${wo.id}`,
        });
      }

      // 8. CLOSE (Đóng phiếu bảo trì)
      else if (actionName === 'CLOSE') {
        const dynamicUsers: EligibleUserCandidate[] = await this.collectWorkOrderTechUsers(wo);
        if (wo.request?.reporterId) {
          const reporters = await this.findActiveUsersByIds([wo.request.reporterId]);
          dynamicUsers.push(...reporters);
        }

        await this.dispatchEventEmail('WO_CLOSED', dynamicUsers, {
          threadKey,
          isFirstInThread: false,
          isReply: true,
          subjectBody: `[${threadKey}] ${equipName} - [Đã đóng hồ sơ bảo trì - Phiếu ${orderCode}]`,
          title: 'Phiếu bảo trì đã đóng hoàn tất',
          badgeText: 'ĐÃ ĐÓNG',
          badgeColor: 'green',
          summaryMessage: `Phiếu bảo trì ${orderCode} (${equipName}) đã hoàn thành toàn bộ chu trình và được đóng hồ sơ lưu trữ.`,
          metadata: [
            { label: 'Mã phiếu', value: orderCode },
            { label: 'Thiết bị', value: equipName },
            { label: 'Phân xưởng', value: locationName },
          ],
          actionText: 'Xem lịch sử bảo trì',
          actionPath: `/work-orders?id=${wo.id}`,
        });
      }
    } catch (err: any) {
      this.logger.error('[EVENT] Error in handleWorkOrderStatusChanged:', err);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. FABRICATION & MODIFICATION ORDERS
  // ═══════════════════════════════════════════════════════════════════════════

  @OnEvent(NotificationEvents.FABRICATION_ASSIGNED, { async: true })
  async handleFabricationAssigned(event: FabricationAssignedEvent) {
    try {
      const { order } = event;
      if (!order) return;

      this.notifications.notifyDataChange('FABRICATION', 'UPDATED', { id: order.id });

      const targetUserIds = new Set<string>();
      if (order.assignedTechnicianId) targetUserIds.add(String(order.assignedTechnicianId));
      this.extractJsonIdList(order.supporterIds).forEach((id) => targetUserIds.add(id));

      if (targetUserIds.size === 0) return;

      const techUsers = await this.findActiveUsersByIds(Array.from(targetUserIds));

      for (const techUser of techUsers) {
        await this.notifications.createNotification(
          techUser.id,
          null,
          null,
          `Phân công gia công/chế tạo: ${order.orderCode}`,
          `Bạn được phân công tham gia thực hiện công việc gia công [${order.orderCode}]: ${order.title}.`,
        );
      }

      if (techUsers.length > 0) {
        const techNames = techUsers.map((t) => t.name).join(', ');
        await this.dispatchEventEmail('FABRICATION_ASSIGNED', techUsers, {
          recipientName: techUsers.length === 1 ? techUsers[0].name : 'Đội ngũ gia công / chế tạo',
          threadKey: order.orderCode,
          isFirstInThread: true,
          subjectBody: `[${order.orderCode}] Phân công gia công/chế tạo: ${order.title}`,
          title: 'Phân công nhiệm vụ gia công / chế tạo',
          badgeText: 'PHÂN CÔNG MỚI',
          badgeColor: 'blue',
          summaryMessage:
            techUsers.length === 1
              ? `Bạn vừa được phân công tham gia công việc gia công/chế tạo mã phiếu ${order.orderCode}.`
              : `Nhóm thực hiện (${techNames}) vừa được phân công công việc gia công/chế tạo mã phiếu ${order.orderCode}.`,
          metadata: [
            { label: 'Mã phiếu', value: order.orderCode },
            { label: 'Tiêu đề', value: order.title },
            { label: 'Nhân sự thực hiện', value: techNames },
            {
              label: 'Hạng mục',
              value:
                order.category === 'FABRICATION'
                  ? 'Chế tạo mới'
                  : order.category === 'MODIFICATION'
                    ? 'Cải tiến / Hoán cải'
                    : 'Gia công phục hồi',
            },
            { label: 'Ưu tiên', value: order.priority },
            { label: 'Xưởng / Vị trí', value: order.location || order.targetDepartment || 'Xưởng cơ điện' },
            {
              label: 'Dự kiến hoàn thành',
              value: order.plannedEndDate ? new Date(order.plannedEndDate).toLocaleDateString('vi-VN') : 'Theo tiến độ',
            },
          ],
          notes: order.description,
          actionText: 'Xem chi tiết công việc',
          actionPath: `/fabrication/${order.id}`,
        });
      }
    } catch (err: any) {
      this.logger.error('[EVENT] Error in handleFabricationAssigned:', err);
    }
  }

  @OnEvent(NotificationEvents.FABRICATION_UPDATED, { async: true })
  async handleFabricationUpdated(event: FabricationUpdatedEvent) {
    try {
      const { updated, existing, dto, auditAction, auditReason } = event;
      if (!updated) return;

      this.notifications.notifyDataChange('FABRICATION', 'UPDATED', { id: updated.id });

      const orderCode = updated.orderCode;
      const title = updated.title;
      const location = updated.location || updated.targetDepartment || 'Xưởng cơ điện';

      // 1. REASSIGN TECHNICIAN
      if (dto.assignedTechnicianId && dto.assignedTechnicianId !== existing.assignedTechnicianId) {
        await this.notifications.createNotification(
          dto.assignedTechnicianId,
          null,
          null,
          `Phân công gia công/chế tạo: ${orderCode}`,
          `Bạn được chuyển giao phụ trách công việc [${orderCode}]: ${title}.`,
        );

        const reassignedTechs = await this.findActiveUsersByIds([dto.assignedTechnicianId]);
        await this.dispatchEventEmail('FABRICATION_ASSIGNED', reassignedTechs, {
          recipientName: reassignedTechs[0]?.name || updated.assignedTechnician?.name,
          threadKey: orderCode,
          isFirstInThread: false,
          isReply: true,
          subjectBody: `[${orderCode}] ${title} - [Điều chuyển KTV phụ trách]`,
          title: 'Phân công nhiệm vụ gia công / chế tạo',
          badgeText: 'PHÂN CÔNG MỚI',
          badgeColor: 'blue',
          summaryMessage: `Bạn vừa được phân công thay thế phụ trách công việc gia công/chế tạo mã phiếu ${orderCode}.`,
          metadata: [
            { label: 'Mã phiếu', value: orderCode },
            { label: 'Tiêu đề', value: title },
            { label: 'Xưởng / Vị trí', value: location },
            { label: 'Ưu tiên', value: updated.priority },
          ],
          notes: updated.description,
          actionText: 'Xem chi tiết công việc',
          actionPath: `/fabrication/${updated.id}`,
        });
      }

      // 2. COMPLETED -> Đề nghị nghiệm thu bàn giao
      if (updated.status === 'COMPLETED' && existing.status !== 'COMPLETED') {
        const creatorId = updated.creatorId || existing.creatorId;
        if (creatorId) {
          await this.notifications.createNotification(
            creatorId,
            null,
            null,
            `Công việc hoàn thành: ${orderCode}`,
            `Kỹ thuật viên đã hoàn thành công việc gia công [${orderCode}]: ${title}. Mời bạn nghiệm thu bàn giao.`,
          );
        }

        await this.notifications.createNotification(
          null,
          'MANAGER',
          location,
          `Đề nghị nghiệm thu gia công: ${orderCode}`,
          `Công việc [${orderCode}]: ${title} đã hoàn tất. Đề nghị phụ trách phân xưởng kiểm tra và nghiệm thu sản phẩm.`,
        );

        const dynamicUsers: EligibleUserCandidate[] = await this.findDepartmentManagers(location);
        if (creatorId) {
          const creators = await this.findActiveUsersByIds([creatorId]);
          dynamicUsers.push(...creators);
        }

        await this.dispatchEventEmail('FABRICATION_COMPLETED', dynamicUsers, {
          threadKey: orderCode,
          isFirstInThread: false,
          isReply: true,
          subjectBody: `[${orderCode}] ${title} - [Đề nghị nghiệm thu bàn giao]`,
          title: 'Sản phẩm gia công hoàn thành, chờ nghiệm thu',
          badgeText: 'CHỜ BÀN GIAO',
          badgeColor: 'amber',
          summaryMessage: `Kỹ thuật viên đã hoàn thành công việc gia công [${orderCode}]: ${title}. Kính mời quý bộ phận tiến hành kiểm tra chất lượng và ký xác nhận nghiệm thu.`,
          metadata: [
            { label: 'Mã phiếu', value: orderCode },
            { label: 'Tiêu đề', value: title },
            { label: 'Kỹ thuật viên', value: updated.assignedTechnician?.name || 'KTV Cơ điện' },
            { label: 'Giờ công thực tế', value: `${updated.actualHours || 0} giờ` },
          ],
          notes: dto.resultNotes || 'Sản phẩm đã gia công xong và sẵn sàng bàn giao lắp ráp/sử dụng.',
          actionText: 'Nghiệm thu bàn giao',
          actionPath: `/fabrication/${updated.id}`,
        });
      }

      // 3. REWORK -> Yêu cầu làm lại
      if (dto.acceptanceRating === 'REWORK' || auditAction === 'REJECT_REWORK') {
        const techId = updated.assignedTechnicianId || existing.assignedTechnicianId;
        if (techId) {
          await this.notifications.createNotification(
            techId,
            null,
            null,
            `Nghiệm thu KHÔNG ĐẠT: ${orderCode}`,
            `Sản phẩm gia công [${orderCode}] chưa đạt tiêu chuẩn. Yêu cầu làm lại. Lý do: ${auditReason || 'Không đạt'}.`,
          );

          const techs = await this.findActiveUsersByIds([techId]);
          await this.dispatchEventEmail('FABRICATION_REWORK', techs, {
            recipientName: techs[0]?.name || updated.assignedTechnician?.name,
            threadKey: orderCode,
            isFirstInThread: false,
            isReply: true,
            subjectBody: `[${orderCode}] ${title} - [Nghiệm thu chưa đạt - Yêu cầu làm lại]`,
            title: 'Nghiệm thu chưa đạt - Yêu cầu làm lại',
            badgeText: 'YÊU CẦU LÀM LẠI',
            badgeColor: 'red',
            summaryMessage: `Quản lý phân xưởng đánh giá sản phẩm gia công [${orderCode}] chưa đạt yêu cầu kỹ thuật và đề nghị khắc phục sửa đổi.`,
            metadata: [
              { label: 'Mã phiếu', value: orderCode },
              { label: 'Tiêu đề', value: title },
              { label: 'Lý do từ chối', value: auditReason || 'Không đạt tiêu chuẩn kỹ thuật' },
            ],
            notes: 'Vui lòng kiểm tra lại kích thước, bản vẽ hoặc trao đổi trực tiếp với đại diện tiếp nhận.',
            actionText: 'Xem chi tiết phiếu',
            actionPath: `/fabrication/${updated.id}`,
          });
        }
      }

      // 4. CLOSED -> Nghiệm thu đạt
      if (updated.status === 'CLOSED' && existing.status !== 'CLOSED') {
        const idsToFetch = [
          updated.assignedTechnicianId || existing.assignedTechnicianId,
          updated.creatorId || existing.creatorId,
        ].filter(Boolean) as string[];
        const dynamicUsers = await this.findActiveUsersByIds(idsToFetch);

        await this.dispatchEventEmail('FABRICATION_CLOSED', dynamicUsers, {
          threadKey: orderCode,
          isFirstInThread: false,
          isReply: true,
          subjectBody: `[${orderCode}] ${title} - [Nghiệm thu đạt chuẩn & Đã bàn giao]`,
          title: 'Nghiệm thu bàn giao sản phẩm thành công',
          badgeText: 'ĐÃ BÀN GIAO',
          badgeColor: 'green',
          summaryMessage: `Công việc gia công/chế tạo [${orderCode}]: ${title} đã được nghiệm thu đạt chuẩn và bàn giao hoàn tất.`,
          metadata: [
            { label: 'Mã phiếu', value: orderCode },
            { label: 'Tiêu đề', value: title },
            { label: 'Người tiếp nhận', value: updated.acceptedByName || 'Đại diện phân xưởng' },
            { label: 'Đánh giá chất lượng', value: updated.acceptanceRating || 'GOOD' },
          ],
          actionText: 'Xem hồ sơ công việc',
          actionPath: `/fabrication/${updated.id}`,
        });
      }
    } catch (err: any) {
      this.logger.error('[EVENT] Error in handleFabricationUpdated:', err);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. PREVENTIVE MAINTENANCE SCHEDULES
  // ═══════════════════════════════════════════════════════════════════════════

  @OnEvent(NotificationEvents.SCHEDULE_WO_GENERATED, { async: true })
  async handleScheduleWoGenerated(event: ScheduleWorkOrderGeneratedEvent) {
    try {
      const { schedule, createdWO } = event;
      if (!createdWO) return;

      this.notifications.notifyDataChange('MAINTENANCE_SCHEDULE', 'UPDATED', { id: schedule?.id });
      this.notifications.notifyDataChange('MAINTENANCE_ORDER', 'CREATED', { id: createdWO.id });

      const dynamicUsers: EligibleUserCandidate[] = [];
      if (schedule?.assignedTechnicianId) {
        await this.notifications.createNotification(
          schedule.assignedTechnicianId,
          null,
          null,
          `Bảo trì định kỳ đến hạn: ${createdWO.orderCode}`,
          `Phiếu bảo trì định kỳ [${createdWO.orderCode}] cho thiết bị ${schedule.equipment?.name} đã được khởi tạo.`,
        );
        const techs = await this.findActiveUsersByIds([schedule.assignedTechnicianId]);
        dynamicUsers.push(...techs);
      }

      await this.dispatchEventEmail('SCHEDULE_WO_GENERATED', dynamicUsers, {
        recipientName: dynamicUsers[0]?.name || schedule?.assignedTechnician?.name,
        threadKey: createdWO.orderCode,
        isFirstInThread: true,
        subjectBody: `[${createdWO.orderCode}] Lịch bảo trì định kỳ: ${schedule?.title || ''} - ${schedule?.equipment?.name || ''}`,
        title: 'Phiếu bảo trì định kỳ đến hạn',
        badgeText: 'BẢO TRÌ ĐỊNH KỲ',
        badgeColor: 'blue',
        summaryMessage: `Hệ thống vừa khởi tạo phiếu bảo trì định kỳ ${createdWO.orderCode} theo kế hoạch ${schedule?.scheduleCode || ''}.`,
        metadata: [
          { label: 'Mã phiếu bảo trì', value: createdWO.orderCode },
          { label: 'Kế hoạch bảo trì', value: `${schedule?.title || ''} (${schedule?.scheduleCode || ''})` },
          {
            label: 'Thiết bị',
            value: `${schedule?.equipment?.name || ''} (${schedule?.equipment?.code || ''})`,
          },
          { label: 'Phân xưởng', value: schedule?.equipment?.location || 'Khu vực sản xuất' },
          { label: 'Mức độ ưu tiên', value: createdWO.priority },
          {
            label: 'Ngày đến hạn',
            value: createdWO.scheduledDueDate
              ? new Date(createdWO.scheduledDueDate).toLocaleDateString('vi-VN')
              : 'Hôm nay',
          },
        ],
        notes:
          schedule?.description ||
          'Vui lòng kiểm tra thiết bị, thực hiện bảo dưỡng và tích chọn checklist theo đúng quy trình GMP.',
        actionText: 'Xem phiếu bảo trì',
        actionPath: `/maintenance-orders?id=${createdWO.id}`,
      });
    } catch (err: any) {
      this.logger.error('[EVENT] Error in handleScheduleWoGenerated:', err);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 4B. MAINTENANCE ORDERS (PHIẾU BẢO TRÌ ĐỘC LẬP)
  // ═══════════════════════════════════════════════════════════════════════════

  @OnEvent(NotificationEvents.MAINTENANCE_ORDER_STATUS_CHANGED, { async: true })
  async handleMaintenanceOrderStatusChanged(event: MaintenanceOrderStatusChangedEvent) {
    try {
      const { maintenanceOrder: mo, actionName, comment, reason } = event;
      if (!mo) return;

      this.notifications.notifyDataChange('MAINTENANCE_ORDER', 'UPDATED', { id: mo.id });

      const eqName = mo.equipment?.name || 'Thiết bị';
      const eqCode = mo.equipment?.code || '';
      const eqDept = mo.equipment?.department || null;
      const actionPath = `/maintenance-orders?id=${mo.id}`;

      const assignedIds: string[] = Array.from(
        new Set([
          ...(mo.assignedTechnicianId ? [mo.assignedTechnicianId] : []),
          ...(Array.isArray(mo.assignedTechnicianIds) ? mo.assignedTechnicianIds : []),
        ].filter((x): x is string => typeof x === 'string' && x.length > 0)),
      );

      if (actionName === 'ASSIGN' && assignedIds.length > 0) {
        for (const techId of assignedIds) {
          await this.notifications.createNotification(
            techId,
            null,
            null,
            `Phân công phiếu bảo trì ${mo.orderCode}`,
            `Bạn được phân công thực hiện phiếu bảo trì [${mo.orderCode}] "${mo.title}" cho thiết bị ${eqName}.`,
          );
        }
        const techUsers = await this.findActiveUsersByIds(assignedIds);
        await this.dispatchEventEmail('WO_ASSIGNED', techUsers, {
          recipientName: techUsers[0]?.name || mo.technicianName || 'Kỹ thuật viên',
          threadKey: mo.orderCode,
          isFirstInThread: true,
          subjectBody: `[${mo.orderCode}] Phân công phiếu bảo trì: ${mo.title} - ${eqName}`,
          title: 'Phân công thực hiện phiếu bảo trì',
          badgeText: 'PHIẾU BẢO TRÌ',
          badgeColor: 'blue',
          summaryMessage: `Bạn được phân công thực hiện phiếu bảo trì ${mo.orderCode} cho thiết bị ${eqName} (${eqCode}).`,
          metadata: [
            { label: 'Mã phiếu bảo trì', value: mo.orderCode },
            { label: 'Tiêu đề', value: mo.title },
            { label: 'Thiết bị', value: `${eqName} (${eqCode})` },
            { label: 'Mức độ ưu tiên', value: mo.priority || 'MEDIUM' },
          ],
          notes: mo.description || '',
          actionText: 'Mở phiếu bảo trì',
          actionPath,
        });
        return;
      }

      if (actionName === 'COMPLETE' || actionName === 'HANDOVER_SUBMIT') {
        await this.notifications.createNotification(
          null,
          'MANAGER',
          eqDept,
          `Chờ nghiệm thu phiếu bảo trì ${mo.orderCode}`,
          `Phiếu bảo trì [${mo.orderCode}] cho thiết bị ${eqName} đã hoàn thành, vui lòng nghiệm thu bàn giao.`,
        );
        return;
      }

      if (actionName === 'HANDOVER_ACCEPT') {
        await this.notifications.createNotification(
          null,
          null,
          'QA',
          `Chờ QA thẩm định GMP: ${mo.orderCode}`,
          `Xưởng đã nghiệm thu bàn giao phiếu bảo trì [${mo.orderCode}] (${eqName}). Mời phòng QA thẩm định hồ sơ GMP.`,
        );
        return;
      }

      if ((actionName === 'HANDOVER_REJECT' || actionName === 'QA_REJECT') && assignedIds.length > 0) {
        for (const techId of assignedIds) {
          await this.notifications.createNotification(
            techId,
            null,
            null,
            `Yêu cầu khắc phục phiếu bảo trì ${mo.orderCode}`,
            `Phiếu bảo trì [${mo.orderCode}] (${eqName}) bị yêu cầu xử lý lại. Lý do: ${reason || comment || 'Kiểm tra chi tiết phiếu'}`,
          );
        }
        return;
      }

      if (actionName === 'QA_VERIFY' || actionName === 'CLOSE') {
        for (const techId of assignedIds) {
          await this.notifications.createNotification(
            techId,
            null,
            null,
            `${actionName === 'CLOSE' ? 'Đã đóng' : 'QA đã duyệt'} phiếu bảo trì ${mo.orderCode}`,
            `Phiếu bảo trì [${mo.orderCode}] (${eqName}) ${actionName === 'CLOSE' ? 'đã được đóng hoàn tất' : 'đã được QA xác nhận đạt yêu cầu GMP'}.`,
          );
        }
      }
    } catch (err: any) {
      this.logger.error('[EVENT] Error in handleMaintenanceOrderStatusChanged:', err);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 5. INVENTORY & SPARE PARTS
  // ═══════════════════════════════════════════════════════════════════════════

  @OnEvent(NotificationEvents.INVENTORY_LOW_STOCK, { async: true })
  async handleInventoryLowStock(event: InventoryLowStockEvent) {
    try {
      const { item } = event;
      if (!item || item.quantity > item.minQuantity) return;

      await this.notifications.createNotification(
        null,
        'MANAGER',
        'KHO',
        `Cảnh báo tồn kho tối thiểu: ${item.itemCode}`,
        `Vật tư ${item.name} (${item.itemCode}) hiện chỉ còn ${item.quantity} ${item.unit} (dưới định mức tối thiểu ${item.minQuantity}). Vui lòng lập phiếu dự trù mua sắm.`,
      );

      // Scoped to Kho / Vật tư / Cơ điện / Mua sắm staff & managers (no longer spamming every factory manager)
      const inventoryStakeholders = await this.findUsersMatchingKeywords([
        'kho',
        'vật tư',
        'cơ điện',
        'co_dien',
        'mua sắm',
        'kế hoạch',
      ]);

      await this.dispatchEventEmail('INVENTORY_LOW_STOCK', inventoryStakeholders, {
        subjectBody: `[Cảnh báo tồn kho] Vật tư ${item.name} (${item.itemCode}) chạm ngưỡng an toàn`,
        title: 'Cảnh báo vật tư dưới ngưỡng tối thiểu',
        badgeText: 'TỒN KHO THẤP',
        badgeColor: 'amber',
        summaryMessage: `Hệ thống ghi nhận vật tư ${item.name} sau khi xuất kho đã chạm hoặc giảm dưới mức tồn kho an toàn.`,
        metadata: [
          { label: 'Mã vật tư', value: item.itemCode },
          { label: 'Tên vật tư', value: item.name },
          { label: 'Số lượng còn lại', value: `${item.quantity} ${item.unit}` },
          { label: 'Định mức an toàn', value: `${item.minQuantity} ${item.unit}` },
          { label: 'Vị trí lưu kho', value: item.location || 'Kho phụ tùng' },
        ],
        notes: 'Đề nghị bộ phận quản lý kho và mua sắm tiến hành lập kế hoạch bổ sung vật tư kịp thời.',
        actionText: 'Quản lý kho vật tư',
        actionPath: `/spare-parts?search=${encodeURIComponent(item.itemCode || item.name)}`,
      });

      this.notifications.notifyDataChange('INVENTORY', 'UPDATED', { id: item.id });
    } catch (err: any) {
      this.logger.error('[EVENT] Error in handleInventoryLowStock:', err);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 6. GENERIC DATA CHANGE EVENT LISTENER
  // ═══════════════════════════════════════════════════════════════════════════

  @OnEvent('data.changed', { async: true })
  handleGenericDataChange(event: {
    entity: string;
    action: string;
    id?: string;
    department?: string | null;
    role?: string | null;
    userId?: string | null;
    metadata?: any;
  }) {
    if (event?.entity && event?.action) {
      this.notifications.notifyDataChange(event.entity, event.action, event);
    }
  }
}
