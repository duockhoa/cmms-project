import { Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiQuery } from '@nestjs/swagger';
import { StandardTechnicalSpecsService } from './standard-technical-specs.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@ApiTags('Settings (Cài đặt danh mục)')
@Controller('standard-technical-specs')
@UseGuards(JwtAuthGuard)
export class StandardTechnicalSpecsController {
  constructor(private readonly service: StandardTechnicalSpecsService) {}

  @ApiQuery({ name: 'search', required: false, description: 'Tìm theo tên, đơn vị, danh mục, mô tả thông số kỹ thuật' })
  @ApiQuery({ name: 'category', required: false })
  @Get()
  findAll(@Query('search') search?: string, @Query('category') category?: string) {
    return this.service.findAll({ search, category });
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Post()
  create(@Body() body: { name: string; unit?: string; category?: string; description?: string; isActive?: boolean }) {
    return this.service.create(body);
  }

  @Put(':id')
  update(
    @Param('id') id: string,
    @Body() body: { name?: string; unit?: string; category?: string; description?: string; isActive?: boolean },
  ) {
    return this.service.update(id, body);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
