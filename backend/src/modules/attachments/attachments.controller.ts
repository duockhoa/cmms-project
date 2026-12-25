import {
  Controller,
  Post,
  Get,
  Delete,
  Param,
  Query,
  Body,
  UploadedFile,
  UseInterceptors,
  UseGuards,
  Res,
  HttpCode,
  HttpStatus,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiConsumes } from '@nestjs/swagger';
import { ApiStandardResponse } from '../../common/decorators/api-standard-response.decorator';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { AttachmentsService } from './attachments.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { FileValidationPipe } from '../../common/pipes/file-validation.pipe';

@ApiTags('Attachments (Tệp đính kèm)')
@Controller('attachments')
@UseGuards(JwtAuthGuard)
export class AttachmentsController {
  constructor(private readonly attachmentsService: AttachmentsService) {}

  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      limits: {
        fileSize: (Number(process.env.MAX_ATTACHMENT_SIZE_MB) || 10) * 1024 * 1024,
        files: 1,
      },
    }),
  )
  async uploadFile(
    @UploadedFile(FileValidationPipe) file: any,
    @Body('entityType') entityType: string,
    @Body('entityId') entityId: string,
    @Body('uploadedById') uploadedById?: string,
    @Body('description') description?: string,
    @Body('workOrderId') workOrderId?: string,
    @Body('executionLogId') executionLogId?: string,
    @Body('photoCategory') photoCategory?: string,
    @Req() req?: any,
  ) {
    return this.attachmentsService.uploadFile(
      file,
      entityType,
      entityId,
      uploadedById,
      description,
      workOrderId,
      executionLogId,
      photoCategory,
      req?.user,
    );
  }

  @Get()
  async getAttachments(
    @Query('entityType') entityType: string,
    @Query('entityId') entityId: string,
    @Req() req: any,
  ) {
    return this.attachmentsService.getAttachmentsForEntity(entityType, entityId, req.user);
  }

  @Get(':id/download')
  async downloadFile(@Param('id') id: string, @Req() req: any, @Res() res: Response) {
    const fileInfo = await this.attachmentsService.downloadFile(id, req.user);
    res.setHeader('Content-Type', fileInfo.fileType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(fileInfo.originalName)}"`
    );
    return res.sendFile(fileInfo.fullPath);
  }

  @Get(':id/view')
  async viewFile(@Param('id') id: string, @Req() req: any, @Res() res: Response) {
    const fileInfo = await this.attachmentsService.downloadFile(id, req.user);
    res.setHeader('Content-Type', fileInfo.fileType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${encodeURIComponent(fileInfo.originalName)}"`
    );
    return res.sendFile(fileInfo.fullPath);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteFile(
    @Param('id') id: string,
    @Query('expectedVersion') expectedVersionStr: string,
    @Req() req: any,
  ) {
    const expectedVersion = parseInt(expectedVersionStr, 10);
    await this.attachmentsService.deleteFile(id, isNaN(expectedVersion) ? 1 : expectedVersion, req.user);
  }
}
