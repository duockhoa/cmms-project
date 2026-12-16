import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { timingSafeEqual } from 'crypto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ApiStandardResponse } from '../../common/decorators/api-standard-response.decorator';
import { ProcurementService } from './procurement.service';
import {
  CreateFinancialRequestDto,
  HandoverProcurementCaseDto,
  UpdateProcurementCaseDto,
} from './dto/procurement.dto';

@ApiTags('Procurement (Mua sắm & Bàn giao Thiết bị)')
@Controller('integrations')
export class ProcurementIntegrationController {
  constructor(private readonly procurementService: ProcurementService) {}

  private assertIntegrationKey(headerKey?: string) {
    const expected = this.procurementService.getIntegrationConfig().secret;
    if (
      typeof headerKey !== 'string' ||
      !expected ||
      Buffer.byteLength(headerKey) !== Buffer.byteLength(expected) ||
      !timingSafeEqual(Buffer.from(headerKey), Buffer.from(expected))
    ) {
      throw new UnauthorizedException('Invalid integration key (x-integration-key).');
    }
  }

  @ApiStandardResponse({
    summary: 'Webhook nhận sự kiện PR/Tạm ứng/Thanh toán đã duyệt từ DK Request (IDE 1)',
    method: 'POST',
    path: '/integrations/request-webhook',
  })
  @ApiHeader({
    name: 'x-integration-key',
    required: true,
    description: 'Khóa bảo mật đồng bộ giữa DK Request và CMMS',
  })
  @Post('request-webhook')
  @HttpCode(HttpStatus.OK)
  handleRequestWebhook(
    @Headers('x-integration-key') integrationKey: string | undefined,
    @Body() payload: any,
  ) {
    this.assertIntegrationKey(integrationKey);
    return this.procurementService.handleRequestWebhook(payload);
  }
}

@ApiTags('Procurement (Mua sắm & Bàn giao Thiết bị)')
@ApiBearerAuth()
@Controller('procurement')
@UseGuards(JwtAuthGuard)
export class ProcurementController {
  constructor(private readonly procurementService: ProcurementService) {}

  @ApiStandardResponse({
    summary: 'Lấy cấu hình URL DK Request để mở form Đề nghị mua từ CMMS',
    method: 'GET',
    path: '/procurement/config',
  })
  @Get('config')
  getConfig() {
    const { dkRequestWebUrl } = this.procurementService.getIntegrationConfig();
    return { dkRequestWebUrl };
  }

  @ApiStandardResponse({
    summary: 'Thống kê KPI hồ sơ mua sắm & bàn giao thiết bị',
    method: 'GET',
    path: '/procurement/summary',
  })
  @Get('summary')
  getSummary() {
    return this.procurementService.getSummary();
  }

  @ApiStandardResponse({
    summary: 'Đồng bộ thủ công các Đề nghị mua (PR) đã duyệt từ DK Request',
    method: 'POST',
    path: '/procurement/sync-from-request',
  })
  @Post('sync-from-request')
  @HttpCode(HttpStatus.OK)
  syncFromRequest(@Req() req: any) {
    return this.procurementService.syncFromRequest(req.user);
  }

  @ApiStandardResponse({
    summary: 'Danh sách hồ sơ mua sắm thiết bị / phụ tùng (Server-side Search)',
    method: 'GET',
    path: '/procurement/cases',
  })
  @ApiQuery({ name: 'search', required: false, description: 'Tìm theo mã hồ sơ, mã PR, tiêu đề, NCC, số PO' })
  @ApiQuery({ name: 'status', required: false, description: 'RECEIVED | ORDERING | DELIVERED | HANDED_OVER | PAYMENT_REQUESTED | PAID' })
  @ApiQuery({ name: 'purchaseCategory', required: false, description: 'NEW_EQUIPMENT | SPARE_PART | TOOL_CONSUMABLE' })
  @ApiQuery({ name: 'department', required: false, description: 'Lọc theo bộ phận đề xuất' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @Get('cases')
  findAll(
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('purchaseCategory') purchaseCategory?: string,
    @Query('department') department?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.procurementService.findAll({
      search,
      status,
      purchaseCategory,
      department,
      page,
      limit,
    });
  }

  @ApiStandardResponse({
    summary: 'Chi tiết hồ sơ mua sắm, danh sách hạng mục, biên bản bàn giao & lịch sử',
    method: 'GET',
    path: '/procurement/cases/{id}',
  })
  @ApiParam({ name: 'id', description: 'ID hoặc mã hồ sơ (PROC-YYYY-xxxx)' })
  @Get('cases/:id')
  findOne(@Param('id') id: string) {
    return this.procurementService.findOne(id);
  }

  @ApiStandardResponse({
    summary: 'Cập nhật trạng thái đặt hàng (PO), nhà cung cấp, ngày giao & chi tiết hàng',
    method: 'PATCH',
    path: '/procurement/cases/{id}',
  })
  @ApiParam({ name: 'id', description: 'ID hồ sơ mua sắm' })
  @Patch('cases/:id')
  updateCase(
    @Param('id') id: string,
    @Body() dto: UpdateProcurementCaseDto,
    @Req() req: any,
  ) {
    return this.procurementService.updateCase(id, dto, req.user);
  }

  @ApiStandardResponse({
    summary: 'Nghiệm thu & Bàn giao 1-Click (tự sinh Equipment mới hoặc InventoryReceipt nhập kho)',
    method: 'POST',
    path: '/procurement/cases/{id}/handover',
  })
  @ApiParam({ name: 'id', description: 'ID hồ sơ mua sắm' })
  @Post('cases/:id/handover')
  @HttpCode(HttpStatus.CREATED)
  handoverCase(
    @Param('id') id: string,
    @Body() dto: HandoverProcurementCaseDto,
    @Req() req: any,
  ) {
    return this.procurementService.handoverCase(id, dto, req.user);
  }

  @ApiStandardResponse({
    summary: 'Tạo Phiếu Tạm ứng đẩy ngược sang DK Request',
    method: 'POST',
    path: '/procurement/cases/{id}/request-advance',
  })
  @ApiParam({ name: 'id', description: 'ID hồ sơ mua sắm' })
  @Post('cases/:id/request-advance')
  @HttpCode(HttpStatus.CREATED)
  requestAdvance(
    @Param('id') id: string,
    @Body() dto: CreateFinancialRequestDto,
    @Req() req: any,
  ) {
    return this.procurementService.createFinancialRequest(id, 'ADVANCE', dto, req.user);
  }

  @ApiStandardResponse({
    summary: 'Tạo Phiếu Thanh toán (kèm biên bản bàn giao & mã TS) đẩy ngược sang DK Request',
    method: 'POST',
    path: '/procurement/cases/{id}/request-payment',
  })
  @ApiParam({ name: 'id', description: 'ID hồ sơ mua sắm' })
  @Post('cases/:id/request-payment')
  @HttpCode(HttpStatus.CREATED)
  requestPayment(
    @Param('id') id: string,
    @Body() dto: CreateFinancialRequestDto,
    @Req() req: any,
  ) {
    return this.procurementService.createFinancialRequest(id, 'PAYMENT', dto, req.user);
  }
}
