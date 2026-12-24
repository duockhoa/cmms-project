import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiQuery, ApiTags } from '@nestjs/swagger';
import { ApiStandardResponse } from '../../common/decorators/api-standard-response.decorator';
import { UtilitiesService } from './utilities.service';
import { UtilityScheduleReminderService } from './utility-schedule-reminder.service';
import {
  SaveUtilityScheduleMappingsDto,
  TestSendUtilityScheduleDto,
  UpdateUtilityScheduleConfigDto,
} from './dto/utility-schedule-reminder.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@ApiTags('Utilities (Hệ thống phụ trợ / Năng lượng)')
@Controller('utilities')
@UseGuards(JwtAuthGuard)
export class UtilitiesController {
  constructor(
    private readonly utilitiesService: UtilitiesService,
    private readonly scheduleReminderService: UtilityScheduleReminderService,
  ) {}

  // ==========================================
  // 1. ĐIỂM ĐO & HỆ THỐNG
  // ==========================================
  @Get('points')
  async getPoints(
    @Query('type') type?: string,
    @Query('location') location?: string,
    @Query('search') search?: string,
    @Query('isActive') isActive?: string,
  ) {
    return this.utilitiesService.getPoints({
      type,
      location,
      search,
      isActive: isActive !== undefined ? isActive === 'true' : undefined,
    });
  }

  @Get('points/:idOrCode')
  async getPointByIdOrCode(@Param('idOrCode') idOrCode: string) {
    return this.utilitiesService.getPointByIdOrCode(idOrCode);
  }

  @Post('points')
  async createPoint(@Body() body: any) {
    return this.utilitiesService.createPoint(body);
  }

  @Put('points/:id')
  async updatePoint(@Param('id') id: string, @Body() body: any) {
    return this.utilitiesService.updatePoint(id, body);
  }

  @Put('points/batch-baselines')
  async batchSetBaselines(
    @Body() body: { items: Array<{ id: string; baselineValue: number; notes?: string }> },
    @Req() req: any,
  ) {
    return this.utilitiesService.batchSetBaselines(body.items, req.user);
  }

  @Put('points/:id/baseline')
  async setBaselineReading(
    @Param('id') id: string,
    @Body() body: { baselineValue: number; notes?: string },
    @Req() req: any,
  ) {
    return this.utilitiesService.setBaselineReading(id, body, req.user);
  }

  @Get('period-baselines')
  async getPeriodBaselines(
    @Query('month') month?: string,
    @Query('year') year?: string,
  ) {
    return this.utilitiesService.getPeriodBaselines({
      month: month ? parseInt(month, 10) : undefined,
      year: year ? parseInt(year, 10) : undefined,
    });
  }

  @Put('period-baselines')
  async batchSetPeriodBaselines(
    @Body() body: {
      month: number;
      year: number;
      items: Array<{ pointId: string; baselineValue: number; currentValue?: number; notes?: string }>;
    },
    @Req() req: any,
  ) {
    return this.utilitiesService.batchSetPeriodBaselines(body, req.user);
  }

  @Delete('points/:id')
  async deletePoint(@Param('id') id: string) {
    return this.utilitiesService.deletePoint(id);
  }

  // ==========================================
  // 2. GHI NHẬN CHỈ SỐ ĐIỆN & NƯỚC
  // ==========================================
  @Post('readings')
  async recordReading(@Body() body: any, @Req() req: any) {
    return this.utilitiesService.recordReading(body, req.user);
  }

  @Post('readings/sync-evn')
  async syncEvnReadings(@Body() body: any, @Req() req: any) {
    return this.utilitiesService.syncEvnReadings(body, req.user);
  }

  @Get('readings')
  async getReadings(
    @Query('pointId') pointId?: string,
    @Query('type') type?: string,
    @Query('shift') shift?: string,
    @Query('status') status?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('includeEvn') includeEvn?: string,
  ) {
    return this.utilitiesService.getReadings({
      pointId,
      type,
      shift,
      status,
      startDate,
      endDate,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 500,
      includeEvn: includeEvn === 'true',
    } as any);
  }

  @Put('readings/:id')
  async updateReading(
    @Param('id') id: string,
    @Body() body: any,
    @Req() req: any,
  ) {
    return this.utilitiesService.updateReading(id, body, req.user);
  }

  @Post('readings/:id/void')
  async voidReading(
    @Param('id') id: string,
    @Body() body: { reason: string },
    @Req() req: any,
  ) {
    return this.utilitiesService.voidReading(id, body, req.user);
  }

  @Post('readings/recalculate')
  async recalculateReadings(@Body() body: { pointId?: string }) {
    return this.utilitiesService.recalculateReadings(body);
  }

  // ==========================================
  // 3. THEO DÕI BẬT / TẮT HỆ THỐNG
  // ==========================================
  @Post('system-status')
  async recordSystemStatus(@Body() body: any, @Req() req: any) {
    const statusLog = await this.utilitiesService.recordSystemStatus(body, req.user);
    if (statusLog?.pointId && (body?.status === 'RUNNING' || body?.status === 'OFF')) {
      void this.scheduleReminderService.evaluateAndRecordActionAnomaly(
        statusLog.pointId,
        body.status,
        req.user,
        body?.reason,
      );
    }
    return statusLog;
  }

  @Get('system-status/history')
  async getStatusLogs(
    @Query('pointId') pointId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.utilitiesService.getStatusLogs({
      pointId,
      startDate,
      endDate,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 50,
    });
  }

  // ==========================================
  // 4. BÁO CÁO & PHÂN TÍCH TIÊU THỤ
  // ==========================================
  @Get('analytics')
  async getAnalytics(@Query('days') days?: string) {
    return this.utilitiesService.getAnalytics({
      days: days ? parseInt(days, 10) : 7,
    });
  }

  // ==========================================
  // 5. BÁO CÁO TÍCH LŨY THEO KỲ (ĐIỆN & NƯỚC)
  // ==========================================
  @Get('reports/cumulative')
  async getCumulativeReport(
    @Query('type') type?: 'ELECTRICITY' | 'WATER',
    @Query('month') month?: string,
    @Query('year') year?: string,
  ) {
    return this.utilitiesService.getCumulativeReport({
      type,
      month: month ? parseInt(month, 10) : undefined,
      year: year ? parseInt(year, 10) : undefined,
    });
  }

  // ==========================================
  // 6. BÁO CÁO MA TRẬN XU HƯỚNG THEO THỜI GIAN (NGÀY / THÁNG / NĂM)
  // ==========================================
  @Get('reports/trend-matrix')
  async getTrendMatrixReport(
    @Query('type') type?: 'ELECTRICITY' | 'WATER',
    @Query('viewMode') viewMode?: 'HOURLY' | 'DAILY' | 'MONTHLY' | 'YEARLY',
    @Query('day') day?: string,
    @Query('month') month?: string,
    @Query('year') year?: string,
    @Query('startYear') startYear?: string,
    @Query('endYear') endYear?: string,
  ) {
    return this.utilitiesService.getTrendMatrixReport({
      type,
      viewMode,
      day: day ? parseInt(day, 10) : undefined,
      month: month ? parseInt(month, 10) : undefined,
      year: year ? parseInt(year, 10) : undefined,
      startYear: startYear ? parseInt(startYear, 10) : undefined,
      endYear: endYear ? parseInt(endYear, 10) : undefined,
    });
  }

  // ==========================================
  // 7. LỊCH BẬT/TẮT THIẾT BỊ (GOOGLE SHEET) & NHẮC EMAIL TỰ ĐỘNG
  // ==========================================
  @ApiStandardResponse({
    summary: 'Lấy cấu hình đồng bộ Google Sheet & danh sách email nhắc bật/tắt',
    method: 'GET',
    path: '/utilities/operation-schedule/config',
  })
  @Get('operation-schedule/config')
  async getOperationScheduleConfig() {
    return this.scheduleReminderService.getConfig();
  }

  @ApiStandardResponse({
    summary: 'Cập nhật cấu hình Google Sheet, mốc phút nhắc và danh sách email nhận riêng',
    method: 'PUT',
    path: '/utilities/operation-schedule/config',
  })
  @Put('operation-schedule/config')
  async updateOperationScheduleConfig(@Body() dto: UpdateUtilityScheduleConfigDto) {
    return this.scheduleReminderService.updateConfig(dto);
  }

  @ApiStandardResponse({
    summary: 'Đồng bộ ngay lịch bật/tắt thiết bị từ Google Sheet',
    method: 'POST',
    path: '/utilities/operation-schedule/sync',
  })
  @Post('operation-schedule/sync')
  async syncOperationSchedule() {
    return this.scheduleReminderService.syncFromGoogleSheet();
  }

  @ApiStandardResponse({
    summary: 'Xem lịch bật/tắt hệ thống theo ngày và trạng thái các mốc nhắc',
    method: 'GET',
    path: '/utilities/operation-schedule',
  })
  @ApiQuery({ name: 'date', required: false, description: 'Ngày cần xem (YYYY-MM-DD, mặc định hôm nay)' })
  @Get('operation-schedule')
  async getOperationSchedule(@Query('date') date?: string) {
    return this.scheduleReminderService.getScheduleByDate(date);
  }

  @ApiStandardResponse({
    summary: 'Xem lịch sử các email nhắc bật/tắt đã gửi',
    method: 'GET',
    path: '/utilities/operation-schedule/logs',
  })
  @ApiQuery({ name: 'date', required: false, description: 'Lọc theo ngày (YYYY-MM-DD)' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @Get('operation-schedule/logs')
  async getOperationScheduleLogs(
    @Query('date') date?: string,
    @Query('limit') limit?: string,
  ) {
    return this.scheduleReminderService.getReminderLogs({
      date,
      limit: limit ? parseInt(limit, 10) : 50,
    });
  }

  @ApiStandardResponse({
    summary: 'Xem trước danh sách nhân sự trực ca (từ hệ thống Chấm công) sẽ nhận email tại mốc giờ',
    method: 'GET',
    path: '/utilities/operation-schedule/on-duty-preview',
  })
  @ApiQuery({ name: 'date', required: false, description: 'Ngày (YYYY-MM-DD)' })
  @ApiQuery({ name: 'time', required: false, description: 'Giờ (HH:mm)' })
  @Get('operation-schedule/on-duty-preview')
  async previewOperationScheduleOnDuty(
    @Query('date') date?: string,
    @Query('time') time?: string,
  ) {
    return this.scheduleReminderService.previewOnDutyForSlot(date, time);
  }

  @ApiStandardResponse({
    summary: 'Gửi email kiểm thử nhắc bật/tắt cho một khung giờ cụ thể',
    method: 'POST',
    path: '/utilities/operation-schedule/test-send',
  })
  @Post('operation-schedule/test-send')
  async testSendOperationSchedule(@Body() dto: TestSendUtilityScheduleDto) {
    return this.scheduleReminderService.testSendReminder(dto);
  }

  @ApiStandardResponse({
    summary: 'Lấy bảng ánh xạ tên hệ thống trên Google Sheet <-> Điểm phụ trợ CMMS',
    method: 'GET',
    path: '/utilities/operation-schedule/mappings',
  })
  @Get('operation-schedule/mappings')
  async getOperationScheduleMappings() {
    return this.scheduleReminderService.getMappings();
  }

  @ApiStandardResponse({
    summary: 'Lưu bảng ánh xạ tên hệ thống Google Sheet <-> Điểm phụ trợ CMMS',
    method: 'PUT',
    path: '/utilities/operation-schedule/mappings',
  })
  @Put('operation-schedule/mappings')
  async saveOperationScheduleMappings(@Body() dto: SaveUtilityScheduleMappingsDto) {
    return this.scheduleReminderService.saveMappings(dto);
  }

  @ApiStandardResponse({
    summary: 'Kiểm tra thao tác Bật/Tắt có lệch lịch Google Sheet hôm nay không (Tầng 1 - Pre-check)',
    method: 'GET',
    path: '/utilities/operation-schedule/check-action',
  })
  @ApiQuery({ name: 'pointId', required: true })
  @ApiQuery({ name: 'targetStatus', required: true, description: 'RUNNING | OFF' })
  @Get('operation-schedule/check-action')
  async checkOperationScheduleAction(
    @Query('pointId') pointId: string,
    @Query('targetStatus') targetStatus: string,
  ) {
    return this.scheduleReminderService.checkActionAgainstSchedule(pointId, targetStatus);
  }

  @ApiStandardResponse({
    summary: 'Xem nhật ký cảnh báo ngược (bật nhầm, bật sai giờ, tắt sớm, quên bật/tắt)',
    method: 'GET',
    path: '/utilities/operation-schedule/anomalies',
  })
  @ApiQuery({ name: 'date', required: false, description: 'YYYY-MM-DD' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @Get('operation-schedule/anomalies')
  async getOperationScheduleAnomalies(
    @Query('date') date?: string,
    @Query('limit') limit?: string,
  ) {
    return this.scheduleReminderService.getAnomalyLogs({
      date,
      limit: limit ? parseInt(limit, 10) : 50,
    });
  }
}
