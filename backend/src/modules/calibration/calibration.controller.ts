import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ApiStandardResponse } from '../../common/decorators/api-standard-response.decorator';
import { CalibrationService } from './calibration.service';
import {
  BatchRecordCalibrationDto,
  BatchSendCalibrationDto,
  CreateCalibrationAssetDto,
  CreateCalibrationRecordDto,
  ImportCalibrationBulkDto,
  UpdateCalibrationAssetDto,
  UpdateCalibrationRecordDto,
} from './dto/calibration.dto';

@ApiTags('Calibration (Kiểm định & Hiệu chuẩn)')
@ApiBearerAuth()
@Controller('calibration-assets')
@UseGuards(JwtAuthGuard)
export class CalibrationController {
  constructor(private readonly calibrationService: CalibrationService) {}

  @ApiStandardResponse({
    summary: 'Thống kê KPI & bộ lọc danh mục kiểm định/hiệu chuẩn',
    method: 'GET',
    path: '/calibration-assets/summary',
  })
  @Get('summary')
  getSummary() {
    return this.calibrationService.getSummary();
  }

  @ApiStandardResponse({
    summary: 'Lấy danh sách thiết bị kiểm định & hiệu chuẩn (Server-side Search)',
    method: 'GET',
    path: '/calibration-assets',
  })
  @ApiQuery({ name: 'search', required: false })
  @ApiQuery({ name: 'department', required: false })
  @ApiQuery({ name: 'measurementGroup', required: false })
  @ApiQuery({ name: 'calibrationType', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'dueStatus', required: false, description: 'OVERDUE | DUE_SOON | DUE_60 | VALID | UNSCHEDULED' })
  @ApiQuery({ name: 'missingCode', required: false, type: Boolean })
  @ApiQuery({ name: 'dueFrom', required: false })
  @ApiQuery({ name: 'dueTo', required: false })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'limit', required: false })
  @Get()
  findAll(
    @Query('search') search?: string,
    @Query('department') department?: string,
    @Query('measurementGroup') measurementGroup?: string,
    @Query('calibrationType') calibrationType?: string,
    @Query('status') status?: string,
    @Query('dueStatus') dueStatus?: string,
    @Query('missingCode') missingCode?: string,
    @Query('dueFrom') dueFrom?: string,
    @Query('dueTo') dueTo?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.calibrationService.findAll({
      search,
      department,
      measurementGroup,
      calibrationType,
      status,
      dueStatus,
      missingCode,
      dueFrom,
      dueTo,
      page,
      limit,
    });
  }

  @ApiStandardResponse({
    summary: 'Import hàng loạt thiết bị kiểm định/hiệu chuẩn từ Excel/CSV',
    method: 'POST',
    path: '/calibration-assets/import',
  })
  @Post('import')
  @HttpCode(HttpStatus.OK)
  importBulk(@Body() dto: ImportCalibrationBulkDto, @Req() req: any) {
    return this.calibrationService.importBulk(dto, req.user);
  }

  @ApiStandardResponse({
    summary: 'Đánh dấu hàng loạt thiết bị đang gửi đối tác kiểm định/hiệu chuẩn',
    method: 'POST',
    path: '/calibration-assets/batch-send',
  })
  @Post('batch-send')
  @HttpCode(HttpStatus.OK)
  batchSend(@Body() dto: BatchSendCalibrationDto, @Req() req: any) {
    return this.calibrationService.batchSendToPartner(dto, req.user);
  }

  @ApiStandardResponse({
    summary: 'Ghi nhận kết quả kiểm định/hiệu chuẩn hàng loạt theo đợt',
    method: 'POST',
    path: '/calibration-assets/batch-record',
  })
  @Post('batch-record')
  @HttpCode(HttpStatus.CREATED)
  batchRecord(@Body() dto: BatchRecordCalibrationDto, @Req() req: any) {
    return this.calibrationService.batchRecordResult(dto, req.user);
  }

  @ApiStandardResponse({
    summary: 'Quét thủ công và gửi thông báo thiết bị sắp đến hạn / quá hạn',
    method: 'POST',
    path: '/calibration-assets/scan-due',
  })
  @Post('scan-due')
  @HttpCode(HttpStatus.OK)
  scanDue() {
    return this.calibrationService.scanAndNotifyDue();
  }

  @ApiStandardResponse({
    summary: 'Cập nhật phiếu kết quả kiểm định/hiệu chuẩn',
    method: 'PATCH',
    path: '/calibration-assets/records/{recordId}',
  })
  @Patch('records/:recordId')
  updateRecord(
    @Param('recordId') recordId: string,
    @Body() dto: UpdateCalibrationRecordDto,
    @Req() req: any,
  ) {
    return this.calibrationService.updateRecord(recordId, dto, req.user);
  }

  @ApiStandardResponse({
    summary: 'Xóa phiếu kết quả kiểm định/hiệu chuẩn',
    method: 'DELETE',
    path: '/calibration-assets/records/{recordId}',
  })
  @Delete('records/:recordId')
  deleteRecord(@Param('recordId') recordId: string, @Req() req: any) {
    return this.calibrationService.deleteRecord(recordId, req.user);
  }

  @ApiStandardResponse({
    summary: 'Xem chi tiết thiết bị & toàn bộ lịch sử kiểm định/hiệu chuẩn',
    method: 'GET',
    path: '/calibration-assets/{id}',
  })
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.calibrationService.findOne(id);
  }

  @ApiStandardResponse({
    summary: 'Thêm mới thiết bị kiểm định/hiệu chuẩn',
    method: 'POST',
    path: '/calibration-assets',
  })
  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() dto: CreateCalibrationAssetDto, @Req() req: any) {
    return this.calibrationService.create(dto, req.user);
  }

  @ApiStandardResponse({
    summary: 'Cập nhật thông tin thiết bị kiểm định/hiệu chuẩn',
    method: 'PATCH',
    path: '/calibration-assets/{id}',
  })
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateCalibrationAssetDto, @Req() req: any) {
    return this.calibrationService.update(id, dto, req.user);
  }

  @ApiStandardResponse({
    summary: 'Xóa thiết bị kiểm định/hiệu chuẩn',
    method: 'DELETE',
    path: '/calibration-assets/{id}',
  })
  @Delete(':id')
  remove(@Param('id') id: string, @Req() req: any) {
    return this.calibrationService.remove(id, req.user);
  }

  @ApiStandardResponse({
    summary: 'Ghi nhận kết quả 1 đợt kiểm định/hiệu chuẩn từ đối tác',
    method: 'POST',
    path: '/calibration-assets/{id}/records',
  })
  @Post(':id/records')
  @HttpCode(HttpStatus.CREATED)
  createRecord(
    @Param('id') id: string,
    @Body() dto: CreateCalibrationRecordDto,
    @Req() req: any,
  ) {
    return this.calibrationService.createRecord(id, dto, req.user);
  }
}
