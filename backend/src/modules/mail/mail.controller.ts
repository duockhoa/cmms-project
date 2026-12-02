import { Controller, Get, Post, Put, Patch, Body, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { MailService } from './mail.service';
import { MailConfigService } from './mail-config.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  BulkUpdateUserMailPreferencesDto,
  TestSendMailDto,
  UpdateMailConfigDto,
  UpdateUserMailPreferenceDto,
  VerifySmtpDto,
} from './dto/mail-config.dto';

@ApiTags('Mail Notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('mail')
export class MailController {
  constructor(
    private readonly mailService: MailService,
    private readonly mailConfigService: MailConfigService,
  ) {}

  @Get('status')
  @ApiOperation({ summary: 'Kiểm tra trạng thái kết nối SMTP Mail Server hiện tại' })
  async getStatus() {
    return this.mailService.verifyConnection();
  }

  @Post('verify')
  @ApiOperation({ summary: 'Kiểm tra kết nối SMTP với cấu hình tùy chọn (chưa cần lưu)' })
  async verifySmtp(@Body() dto: VerifySmtpDto) {
    const hasOverride = Boolean(dto?.host || dto?.port || dto?.user || dto?.pass || typeof dto?.secure === 'boolean');
    return this.mailService.verifyConnection(hasOverride ? dto : undefined);
  }

  @Get('config')
  @ApiOperation({ summary: 'Lấy cấu hình gửi nhận Email và quy tắc sự kiện' })
  async getConfig() {
    return this.mailConfigService.getPublicConfig();
  }

  @Put('config')
  @ApiOperation({ summary: 'Cập nhật cấu hình gửi nhận Email và quy tắc sự kiện' })
  async updateConfig(@Body() dto: UpdateMailConfigDto) {
    return this.mailConfigService.updateConfig(dto);
  }

  @Get('users')
  @ApiOperation({ summary: 'Lấy danh sách người dùng kèm cấu hình nhận Email' })
  async getUsers() {
    return this.mailConfigService.getUsersWithMailPreferences();
  }

  @Put('users/bulk')
  @ApiOperation({ summary: 'Cập nhật hàng loạt cấu hình nhận Email cho người dùng' })
  async bulkUpdateUserPreferences(@Body() dto: BulkUpdateUserMailPreferencesDto) {
    return this.mailConfigService.bulkUpdateUserMailPreferences(dto.items || []);
  }

  @Patch('users/:userId')
  @ApiOperation({ summary: 'Cập nhật cấu hình nhận Email cho một người dùng cụ thể' })
  async updateUserPreference(@Param('userId') userId: string, @Body() dto: UpdateUserMailPreferenceDto) {
    return this.mailConfigService.updateUserMailPreference(userId, dto);
  }

  @Post('test-send')
  @ApiOperation({ summary: 'Gửi thử nghiệm email thông báo DK Pharma' })
  async testSend(@Body() body: TestSendMailDto) {
    const result = await this.mailService.sendDkPharmaEmailDetailed({
      to: body.email,
      recipientName: body.name || 'Cán bộ kỹ thuật DK Pharma',
      subject: '[TEST] Thử nghiệm hệ thống thông báo Email CMMS Dược Khoa',
      title: 'Kiểm tra cấu hình Hệ thống Email Thông báo',
      badgeText: 'THỬ NGHIỆM',
      badgeColor: 'blue',
      summaryMessage:
        'Đây là email gửi thử nghiệm để kiểm tra khả năng phân phát thông báo tự động từ Hệ thống Quản lý Thiết bị DK Pharma.',
      metadata: [
        { label: 'Hệ thống gửi', value: 'CMMS Backend (NestJS Mailer)' },
        { label: 'Thời gian gửi', value: new Date().toLocaleString('vi-VN') },
        { label: 'Trạng thái', value: 'Hoạt động bình thường', isHighlight: true },
      ],
      notes: 'Nếu bạn nhận được email này, tính năng gửi thông báo qua mail đã được thiết lập thành công.',
      actionText: 'Truy cập Hệ thống CMMS',
      actionPath: '/',
      bypassTestRedirect: true,
    });

    return {
      success: result.success,
      simulated: Boolean(result.simulated),
      skipped: Boolean(result.skipped),
      messageId: result.messageId,
      message: result.message,
    };
  }
}
