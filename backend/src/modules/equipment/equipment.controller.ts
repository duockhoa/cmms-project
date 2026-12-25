import { Controller, Get, Post, Patch, Delete, Body, Param, Query, HttpCode, HttpStatus, UseGuards, Req } from '@nestjs/common';
import { EquipmentService } from './equipment.service';
import { FunctionalUnitsService } from './functional-units.service';
import { CreateEquipmentDto, UpdateEquipmentDto, BulkImportEquipmentDto } from './dto/equipment.dto';
import { BulkImportFunctionalUnitDto } from './dto/functional-unit.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ApiTags } from '@nestjs/swagger';
import { ApiStandardResponse } from '../../common/decorators/api-standard-response.decorator';

@ApiTags('Equipment')
@Controller('equipment')
@UseGuards(JwtAuthGuard)
export class EquipmentController {
  constructor(
    private readonly equipmentService: EquipmentService,
    private readonly functionalUnitsService: FunctionalUnitsService,
  ) {}

  @ApiStandardResponse({ summary: 'Lấy danh sách thiết bị', method: 'GET', path: '/equipment' })
  @Get()
  findAll(
    @Query('search') search?: string,
    @Query('category') category?: string,
    @Query('department') department?: string,
    @Query('status') status?: string,
    @Query('location') location?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Req() req?: any,
  ) {
    return this.equipmentService.findAll({ search, category, department, status, location, page, limit }, req?.user);
  }

  @ApiStandardResponse({ summary: 'Đồng bộ chuẩn hóa trạng thái toàn bộ thiết bị', method: 'POST', path: '/equipment/sync-statuses' })
  @Post('sync-statuses')
  syncStatuses() {
    return this.equipmentService.syncStatuses();
  }

  @ApiStandardResponse({ summary: 'Lấy danh sách bộ phận đang được thiết bị sử dụng', method: 'GET', path: '/equipment/departments' })
  @Get('departments')
  getDepartments() {
    return this.equipmentService.getDepartments();
  }

  @ApiStandardResponse({ summary: 'Lấy danh sách thiết bị rút gọn cho form báo sự cố / chọn máy', method: 'GET', path: '/equipment/lookup' })
  @Get('lookup')
  lookup(@Query('search') search?: string) {
    return this.equipmentService.lookup(search);
  }

  @ApiStandardResponse({ summary: 'Lấy chi tiết thiết bị theo ID', method: 'GET', path: '/equipment/{id}' })
  @Get(':id')
  findOne(@Param('id') id: string, @Req() req: any) {
    return this.equipmentService.findOne(id, req.user);
  }

  @ApiStandardResponse({ summary: 'Lấy danh mục phụ tùng BOM của thiết bị', method: 'GET', path: '/equipment/{id}/spare-parts' })
  @Get(':id/spare-parts')
  getSpareParts(@Param('id') id: string) {
    return this.equipmentService.getEquipmentSpareParts(id);
  }

  @ApiStandardResponse({ summary: 'Gán phụ tùng vào thiết bị', method: 'POST', path: '/equipment/{id}/spare-parts' })
  @Post(':id/spare-parts')
  addSparePart(
    @Param('id') id: string,
    @Body() data: { sparePartId: string; role?: string; quantityPerEquipment?: number; notes?: string },
  ) {
    return this.equipmentService.addEquipmentSparePart(id, data);
  }

  @ApiStandardResponse({ summary: 'Gỡ phụ tùng khỏi thiết bị', method: 'DELETE', path: '/equipment/{id}/spare-parts/{linkId}' })
  @Delete(':id/spare-parts/:linkId')
  removeSparePart(@Param('id') id: string, @Param('linkId') linkId: string) {
    return this.equipmentService.removeEquipmentSparePart(id, linkId);
  }

  @ApiStandardResponse({ summary: 'Nhập hàng loạt cụm chức năng theo thiết bị từ Excel', method: 'POST', path: '/equipment/functional-units/import' })
  @Post('functional-units/import')
  @HttpCode(HttpStatus.OK)
  importFunctionalUnits(@Body() data: BulkImportFunctionalUnitDto, @Req() req: any) {
    return this.functionalUnitsService.importBulkByEquipment(data.items, req.user);
  }

  @ApiStandardResponse({ summary: 'Nhập hàng loạt thiết bị từ Excel', method: 'POST', path: '/equipment/import' })
  @Post('import')
  @HttpCode(HttpStatus.OK)
  importBulk(@Body() data: BulkImportEquipmentDto, @Req() req: any) {
    return this.equipmentService.importBulk(data.items, req.user);
  }

  @ApiStandardResponse({ summary: 'Tạo thiết bị mới', method: 'POST', path: '/equipment' })
  @Post()
  @HttpCode(HttpStatus.CREATED)
  create(@Body() data: CreateEquipmentDto) {
    return this.equipmentService.create(data);
  }

  @ApiStandardResponse({ summary: 'Cập nhật thiết bị', method: 'PATCH', path: '/equipment/{id}' })
  @Patch(':id')
  update(@Param('id') id: string, @Body() data: UpdateEquipmentDto) {
    return this.equipmentService.update(id, data);
  }

  @ApiStandardResponse({ summary: 'Xóa thiết bị', method: 'DELETE', path: '/equipment/{id}' })
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id') id: string) {
    await this.equipmentService.remove(id);
  }
}
