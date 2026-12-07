import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { MaintenanceOrdersService } from './maintenance-orders.service';
import { InventoryService } from '../inventory/inventory.service';
import { MaterialReturnDto } from '../inventory/dto/inventory.dto';
import { ApiStandardResponse } from '../../common/decorators/api-standard-response.decorator';
import { hasPermission } from '../../common/utils/rbac.helper';
import {
  CreateMaintenanceOrderDto,
  UpdateMaintenanceOrderDto,
  AssignMaintenanceOrderDto,
  StartMaintenanceOrderDto,
  PauseMaintenanceOrderDto,
  ResumeMaintenanceOrderDto,
  CompleteMaintenanceOrderDto,
  CreateMaintenanceExecutionLogDto,
  SubmitMaintenanceHandoverDto,
  AcceptMaintenanceHandoverDto,
  RejectMaintenanceHandoverDto,
  QaVerifyMaintenanceOrderDto,
  QaRejectMaintenanceOrderDto,
  VerifyMaintenanceOrderDto,
  CloseMaintenanceOrderDto,
  CancelMaintenanceOrderDto,
  AddMaintenanceOrderItemDto,
  StartMaintenanceSessionDto,
  StopMaintenanceSessionDto,
} from './dto/maintenance-orders.dto';

@ApiTags('Maintenance Orders')
@Controller('maintenance-orders')
@UseGuards(JwtAuthGuard)
export class MaintenanceOrdersController {
  constructor(
    private readonly maintenanceOrdersService: MaintenanceOrdersService,
    private readonly inventoryService: InventoryService,
  ) {}

  @ApiStandardResponse({ summary: 'Lấy phiếu bảo trì theo QR code thiết bị', method: 'GET', path: '/maintenance-orders/by-equipment-qr/{qrToken}' })
  @Get('by-equipment-qr/:qrToken')
  findByEquipmentQr(
    @Param('qrToken') qrToken: string,
    @Query('scanMethod') scanMethod = 'QR_SCAN',
    @Req() req: any,
  ) {
    return this.maintenanceOrdersService.findByEquipmentQr(qrToken, req.user?.id, scanMethod);
  }

  @ApiStandardResponse({ summary: 'Lấy danh sách nhật ký thực hiện phiếu bảo trì', method: 'GET', path: '/maintenance-orders/{id}/execution-logs' })
  @Get(':id/execution-logs')
  getExecutionLogs(@Param('id') id: string, @Req() req: any) {
    return this.maintenanceOrdersService.getExecutionLogs(id, req.user);
  }

  @ApiStandardResponse({ summary: 'Ghi nhật ký thực hiện phiếu bảo trì', method: 'POST', path: '/maintenance-orders/{id}/execution-logs' })
  @Post(':id/execution-logs')
  createExecutionLog(
    @Param('id') id: string,
    @Body() body: CreateMaintenanceExecutionLogDto,
    @Req() req: any,
  ) {
    return this.maintenanceOrdersService.createExecutionLog(id, body, req.user.id, req.user);
  }

  @ApiStandardResponse({ summary: 'Lấy danh sách phiếu bảo trì', method: 'GET', path: '/maintenance-orders' })
  @Get()
  findAll(
    @Query('status') status?: string,
    @Query('priority') priority?: string,
    @Query('search') search?: string,
    @Query('equipmentId') equipmentId?: string,
    @Query('scheduleId') scheduleId?: string,
    @Query('maintenanceType') maintenanceType?: string,
    @Query('technicianId') technicianId?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Req() req?: any,
  ) {
    return this.maintenanceOrdersService.findAll(
      { status, priority, search, equipmentId, scheduleId, maintenanceType, technicianId, page, limit },
      req?.user,
    );
  }

  @ApiStandardResponse({ summary: 'Lấy chi tiết phiếu bảo trì', method: 'GET', path: '/maintenance-orders/{id}' })
  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: any) {
    return this.maintenanceOrdersService.findOne(id, req.user);
  }

  @ApiStandardResponse({ summary: 'Lấy lịch sử giao dịch kho của phiếu bảo trì', method: 'GET', path: '/maintenance-orders/{maintenanceOrderId}/inventory-transactions' })
  @Get(':maintenanceOrderId/inventory-transactions')
  async getTransactions(@Param('maintenanceOrderId') maintenanceOrderId: string, @Req() req: any) {
    await this.maintenanceOrdersService.findOne(maintenanceOrderId, req.user);
    return this.inventoryService.getMaintenanceOrderTransactions(maintenanceOrderId);
  }

  @ApiStandardResponse({ summary: 'Tạo phiếu bảo trì mới', method: 'POST', path: '/maintenance-orders' })
  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() data: CreateMaintenanceOrderDto, @Req() req: any) {
    return this.maintenanceOrdersService.create(data, req.user);
  }

  @ApiStandardResponse({ summary: 'Cập nhật thông tin phiếu bảo trì', method: 'PATCH', path: '/maintenance-orders/{id}' })
  @Patch(':id')
  update(@Param('id') id: string, @Body() body: UpdateMaintenanceOrderDto, @Req() req: any) {
    return this.maintenanceOrdersService.update(id, body, req.user);
  }

  @ApiStandardResponse({ summary: 'Phân công kỹ thuật viên bảo trì', method: 'POST', path: '/maintenance-orders/{id}/assign' })
  @Post(':id/assign')
  assign(@Param('id') id: string, @Body() body: AssignMaintenanceOrderDto, @Req() req: any) {
    return this.maintenanceOrdersService.assign(id, body, req.user);
  }

  @ApiStandardResponse({ summary: 'Bắt đầu thực hiện bảo trì', method: 'POST', path: '/maintenance-orders/{id}/start' })
  @Post(':id/start')
  start(@Param('id') id: string, @Body() body: StartMaintenanceOrderDto, @Req() req: any) {
    return this.maintenanceOrdersService.start(id, body, req.user);
  }

  @ApiStandardResponse({ summary: 'Tạm dừng bảo trì', method: 'POST', path: '/maintenance-orders/{id}/pause' })
  @Post(':id/pause')
  pause(@Param('id') id: string, @Body() body: PauseMaintenanceOrderDto, @Req() req: any) {
    return this.maintenanceOrdersService.pause(id, body, req.user);
  }

  @ApiStandardResponse({ summary: 'Tiếp tục thực hiện bảo trì', method: 'POST', path: '/maintenance-orders/{id}/resume' })
  @Post(':id/resume')
  resume(@Param('id') id: string, @Body() body: ResumeMaintenanceOrderDto, @Req() req: any) {
    return this.maintenanceOrdersService.resume(id, body, req.user);
  }

  @ApiStandardResponse({ summary: 'Hoàn thành bảo trì', method: 'POST', path: '/maintenance-orders/{id}/complete' })
  @Post(':id/complete')
  complete(@Param('id') id: string, @Body() body: CompleteMaintenanceOrderDto, @Req() req: any) {
    return this.maintenanceOrdersService.complete(id, body, req.user);
  }

  @ApiStandardResponse({ summary: 'Nộp báo cáo bàn giao sau bảo trì', method: 'POST', path: '/maintenance-orders/{id}/submit-handover' })
  @Post(':id/submit-handover')
  submitHandover(@Param('id') id: string, @Body() body: SubmitMaintenanceHandoverDto, @Req() req: any) {
    return this.maintenanceOrdersService.submitHandover(id, body, req.user);
  }

  @ApiStandardResponse({ summary: 'Xưởng nghiệm thu bàn giao sau bảo trì', method: 'POST', path: '/maintenance-orders/{id}/accept-handover' })
  @Post(':id/accept-handover')
  acceptHandover(@Param('id') id: string, @Body() body: AcceptMaintenanceHandoverDto, @Req() req: any) {
    return this.maintenanceOrdersService.acceptHandover(id, body, req.user);
  }

  @ApiStandardResponse({ summary: 'Từ chối bàn giao sau bảo trì', method: 'POST', path: '/maintenance-orders/{id}/reject-handover' })
  @Post(':id/reject-handover')
  rejectHandover(@Param('id') id: string, @Body() body: RejectMaintenanceHandoverDto, @Req() req: any) {
    return this.maintenanceOrdersService.rejectHandover(id, body, req.user);
  }

  @ApiStandardResponse({ summary: 'QA thẩm định & nghiệm thu GMP phiếu bảo trì', method: 'POST', path: '/maintenance-orders/{id}/qa-verify' })
  @Post(':id/qa-verify')
  qaVerify(@Param('id') id: string, @Body() body: QaVerifyMaintenanceOrderDto, @Req() req: any) {
    return this.maintenanceOrdersService.qaVerify(id, body, req.user);
  }

  @ApiStandardResponse({ summary: 'QA yêu cầu khắc phục lại phiếu bảo trì', method: 'POST', path: '/maintenance-orders/{id}/qa-reject' })
  @Post(':id/qa-reject')
  qaReject(@Param('id') id: string, @Body() body: QaRejectMaintenanceOrderDto, @Req() req: any) {
    return this.maintenanceOrdersService.qaReject(id, body, req.user);
  }

  @ApiStandardResponse({ summary: 'Xác minh phiếu bảo trì', method: 'POST', path: '/maintenance-orders/{id}/verify' })
  @Post(':id/verify')
  verify(@Param('id') id: string, @Body() body: VerifyMaintenanceOrderDto, @Req() req: any) {
    return this.maintenanceOrdersService.verify(id, body, req.user);
  }

  @ApiStandardResponse({ summary: 'Đóng phiếu bảo trì', method: 'POST', path: '/maintenance-orders/{id}/close' })
  @Post(':id/close')
  close(@Param('id') id: string, @Body() body: CloseMaintenanceOrderDto, @Req() req: any) {
    return this.maintenanceOrdersService.close(id, body, req.user);
  }

  @ApiStandardResponse({ summary: 'Hủy phiếu bảo trì', method: 'POST', path: '/maintenance-orders/{id}/cancel' })
  @Post(':id/cancel')
  cancel(@Param('id') id: string, @Body() body: CancelMaintenanceOrderDto, @Req() req: any) {
    return this.maintenanceOrdersService.cancel(id, body, req.user);
  }

  @ApiStandardResponse({ summary: 'Thêm vật tư vào phiếu bảo trì', method: 'POST', path: '/maintenance-orders/{id}/items' })
  @Post(':id/items')
  addItem(@Param('id') id: string, @Body() itemDto: AddMaintenanceOrderItemDto, @Req() req: any) {
    return this.maintenanceOrdersService.addItem(id, itemDto, req.user);
  }

  @ApiStandardResponse({ summary: 'Hoàn trả vật tư phiếu bảo trì', method: 'POST', path: '/maintenance-orders/{maintenanceOrderId}/material-returns' })
  @Post(':maintenanceOrderId/material-returns')
  @HttpCode(HttpStatus.CREATED)
  async materialReturn(
    @Param('maintenanceOrderId') maintenanceOrderId: string,
    @Body() body: MaterialReturnDto,
    @Req() req: any,
  ) {
    if (!hasPermission(req.user, 'inventory:out') && !hasPermission(req.user, 'maintenance_orders:edit')) {
      throw new ForbiddenException('Bạn không có quyền hoàn trả vật tư của phiếu bảo trì.');
    }
    await this.maintenanceOrdersService.findOne(maintenanceOrderId, req.user);
    return this.inventoryService.maintenanceOrderMaterialReturn(maintenanceOrderId, body, req.user.id);
  }

  @ApiStandardResponse({ summary: 'Xóa phiếu bảo trì', method: 'DELETE', path: '/maintenance-orders/{id}' })
  @Delete(':id')
  remove(@Param('id') id: string, @Req() req: any) {
    return this.maintenanceOrdersService.remove(id, req?.user);
  }

  // ==================== WORK SESSIONS ====================

  @ApiStandardResponse({ summary: 'Lấy phiên làm việc bảo trì đang chạy', method: 'GET', path: '/maintenance-orders/{id}/sessions/active' })
  @Get(':id/sessions/active')
  getActiveSession(@Param('id') id: string, @Req() req: any) {
    return this.maintenanceOrdersService.getActiveSession(id, req.user.id, req.user);
  }

  @ApiStandardResponse({ summary: 'Bắt đầu phiên làm việc bảo trì', method: 'POST', path: '/maintenance-orders/{id}/sessions/start' })
  @Post(':id/sessions/start')
  startSession(@Param('id') id: string, @Body() body: StartMaintenanceSessionDto, @Req() req: any) {
    return this.maintenanceOrdersService.startWorkSession(id, req.user.id, body, req.user);
  }

  @ApiStandardResponse({ summary: 'Kết thúc phiên làm việc bảo trì', method: 'POST', path: '/maintenance-orders/{id}/sessions/stop' })
  @Post(':id/sessions/stop')
  stopSession(@Param('id') id: string, @Body() body: StopMaintenanceSessionDto, @Req() req: any) {
    return this.maintenanceOrdersService.stopWorkSession(id, req.user.id, body, req.user);
  }

  @ApiStandardResponse({ summary: 'Lấy danh sách các phiên làm việc của phiếu bảo trì', method: 'GET', path: '/maintenance-orders/{id}/sessions' })
  @Get(':id/sessions')
  getSessions(@Param('id') id: string, @Req() req: any) {
    return this.maintenanceOrdersService.getWorkSessions(id, req.user);
  }
}
