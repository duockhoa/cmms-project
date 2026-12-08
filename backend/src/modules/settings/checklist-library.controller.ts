import { Controller, Get, Post, Put, Delete, Body, Param, Query } from '@nestjs/common';
import { ApiTags, ApiQuery } from '@nestjs/swagger';
import { ChecklistLibraryService } from './checklist-library.service';

@ApiTags('Checklist Library (Thư viện checklist)')
@Controller('checklist-library')
export class ChecklistLibraryController {
  constructor(private readonly checklistLibraryService: ChecklistLibraryService) {}

  @ApiQuery({ name: 'search', required: false, description: 'Tìm theo nội dung, mô tả, hạng mục' })
  @ApiQuery({ name: 'category', required: false })
  @Get()
  findAll(@Query('search') search?: string, @Query('category') category?: string) {
    return this.checklistLibraryService.findAll({ search, category });
  }

  @Post()
  create(@Body() dto: { category: string; itemText: string; description?: string }) {
    return this.checklistLibraryService.create(dto);
  }

  @Put(':id')
  update(
    @Param('id') id: string,
    @Body() dto: { category?: string; itemText?: string; description?: string; isActive?: boolean },
  ) {
    return this.checklistLibraryService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.checklistLibraryService.remove(id);
  }
}
