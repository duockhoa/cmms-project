import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { buildDkPharmaEmailTemplate, BuildEmailOptions } from './templates/email-template';
import { MailConfigService, normalizeEmailAddress } from './mail-config.service';
import { MailDeliveryResult } from './mail-config.types';

export interface SendDkPharmaEmailDto extends Omit<BuildEmailOptions, 'actionUrl'> {
  to: string | string[];
  cc?: string | string[];
  bcc?: string | string[];
  replyTo?: string;
  subject: string;
  actionPath?: string; // e.g. '/work-orders?id=xxx' or '/fabrication/xxx'
  threadKey?: string; // e.g. 'REQ-2026-0001', 'WO-0012', 'GC-2026-0005'
  isFirstInThread?: boolean; // True if this email initializes the conversation thread
  inReplyTo?: string;
  references?: string | string[];
  bypassTestRedirect?: boolean; // Used by explicit test-send endpoint
}

export interface SmtpOverrideInput {
  host?: string;
  port?: number;
  secure?: boolean;
  user?: string;
  pass?: string;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: nodemailer.Transporter | null = null;
  private transporterVersion = -1;
  private transporterSignature = '';

  constructor(private readonly mailConfigService: MailConfigService) {}

  private buildTransporterSignature(host: string, port: number, secure: boolean, user: string, pass: string): string {
    return `${host}|${port}|${secure}|${user}|${pass.length}:${pass.slice(0, 2)}:${pass.slice(-2)}`;
  }

  private async getTransporterState() {
    const effective = await this.mailConfigService.getEffectiveConfig();
    const { send } = effective.config;
    const pass = effective.smtpPassword;
    const hasCredentials = Boolean(send.host && send.user && pass);

    if (!send.enabled) {
      return {
        effective,
        transporter: null,
        mode: 'disabled' as const,
      };
    }

    if (send.simulationMode) {
      return {
        effective,
        transporter: null,
        mode: 'simulation' as const,
      };
    }

    if (!hasCredentials) {
      return {
        effective,
        transporter: null,
        mode: 'unconfigured' as const,
      };
    }

    const signature = this.buildTransporterSignature(send.host, send.port, send.secure, send.user, pass);
    if (!this.transporter || this.transporterVersion !== effective.version || this.transporterSignature !== signature) {
      try {
        if (this.transporter && typeof this.transporter.close === 'function') {
          this.transporter.close();
        }
      } catch {
        // Ignore close errors
      }
      this.transporter = nodemailer.createTransport({
        host: send.host,
        port: send.port,
        secure: send.secure,
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
        auth: {
          user: send.user,
          pass,
        },
      });
      this.transporterVersion = effective.version;
      this.transporterSignature = signature;
      this.logger.log(`[MAIL] SMTP Transporter initialized for ${send.host}:${send.port} (${send.user})`);
    }

    return {
      effective,
      transporter: this.transporter,
      mode: 'live' as const,
    };
  }

  /**
   * Verify SMTP connection status (supports optional unsaved form overrides)
   */
  async verifyConnection(
    override?: SmtpOverrideInput,
  ): Promise<{
    success: boolean;
    mode: 'live' | 'simulation' | 'disabled' | 'unconfigured';
    message: string;
  }> {
    const effective = await this.mailConfigService.getEffectiveConfig();
    const { send } = effective.config;

    const host = (override?.host ?? send.host ?? '').trim();
    const port = Number(override?.port ?? send.port) || 587;
    const secure = typeof override?.secure === 'boolean' ? override.secure : port === 465 ? true : send.secure;
    const user = (override?.user ?? send.user ?? '').trim();
    const pass = override?.pass && override.pass.length > 0 ? override.pass : effective.smtpPassword;

    if (!override) {
      if (!send.enabled) {
        return {
          success: false,
          mode: 'disabled',
          message: 'Hệ thống gửi Email tự động đang bị tắt trong Cài đặt hệ thống.',
        };
      }
      if (send.simulationMode) {
        return {
          success: false,
          mode: 'simulation',
          message: 'Hệ thống đang chạy ở Chế độ Giả lập (Simulation Mode — chỉ ghi log, không gửi SMTP thật).',
        };
      }
    }

    if (!host || !user || !pass) {
      return {
        success: false,
        mode: 'unconfigured',
        message: 'Chưa cấu hình đầy đủ máy chủ SMTP (Host, Tài khoản hoặc Mật khẩu/App Password đang trống).',
      };
    }

    const normalizedHost = host.trim().toLowerCase();
    const allowPrivate = process.env.MAIL_ALLOW_PRIVATE_HOSTS === 'true';
    const isBlockedLocalHost =
      normalizedHost === 'localhost' ||
      normalizedHost === '::1' ||
      /^127\./.test(normalizedHost) ||
      /^169\.254\./.test(normalizedHost) ||
      /^0\./.test(normalizedHost);
    if (!allowPrivate && isBlockedLocalHost) {
      return {
        success: false,
        mode: 'unconfigured',
        message: 'Không cho phép kiểm tra kết nối SMTP tới địa chỉ loopback/link-local.',
      };
    }

    const tempTransporter = override
      ? nodemailer.createTransport({
          host,
          port,
          secure,
          connectionTimeout: 10000,
          greetingTimeout: 10000,
          auth: { user, pass },
        })
      : (await this.getTransporterState()).transporter;

    if (!tempTransporter) {
      return {
        success: false,
        mode: 'unconfigured',
        message: 'Không thể khởi tạo kết nối SMTP với cấu hình hiện tại.',
      };
    }

    try {
      await tempTransporter.verify();
      return {
        success: true,
        mode: 'live',
        message: `Kết nối SMTP thành công tới ${host}:${port} (${user})`,
      };
    } catch (err: any) {
      this.logger.error('[MAIL] SMTP verification failed:', err);
      return {
        success: false,
        mode: 'live',
        message: `Lỗi kết nối SMTP (${host}:${port}): ${err?.message || 'Không xác định'}`,
      };
    } finally {
      if (override && typeof tempTransporter.close === 'function') {
        try {
          tempTransporter.close();
        } catch {}
      }
    }
  }

  private normalizeRecipientArray(input?: string | string[]): string[] {
    if (!input) return [];
    const arr = Array.isArray(input) ? input : [input];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const item of arr) {
      const normalized = normalizeEmailAddress(item);
      if (!normalized) continue;
      const lower = normalized.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        out.push(normalized);
      }
    }
    return out;
  }

  /**
   * Send basic email with RFC Threading headers & detailed delivery status
   */
  async sendMailDetailed(options: {
    to: string | string[];
    cc?: string | string[];
    bcc?: string | string[];
    replyTo?: string;
    subject: string;
    html: string;
    text?: string;
    messageId?: string;
    inReplyTo?: string;
    references?: string | string[];
    headers?: Record<string, string>;
    bypassTestRedirect?: boolean;
  }): Promise<MailDeliveryResult> {
    const state = await this.getTransporterState();
    const { send } = state.effective.config;

    if (state.mode === 'disabled') {
      this.logger.log(`[MAIL DISABLED] Skipped email | Subject: ${options.subject}`);
      return {
        success: false,
        skipped: true,
        message: 'Hệ thống gửi Email đang bị tắt trong Cài đặt hệ thống.',
      };
    }

    let to = this.normalizeRecipientArray(options.to);
    let cc = this.normalizeRecipientArray(options.cc);
    let bcc = this.normalizeRecipientArray(options.bcc);

    if (to.length === 0 && cc.length > 0) {
      to = cc;
      cc = [];
    }

    if (to.length === 0 && bcc.length === 0) {
      this.logger.warn('[MAIL] No valid recipients provided. Skipped.');
      return {
        success: false,
        skipped: true,
        message: 'Không có địa chỉ email người nhận hợp lệ.',
      };
    }

    let finalSubject = options.subject;
    let redirectedTo: string | undefined;

    const redirectAddress = !options.bypassTestRedirect ? normalizeEmailAddress(send.testRedirectEmail) : null;
    if (redirectAddress) {
      const originalList = [...to, ...cc, ...bcc].join(', ');
      finalSubject = `[REDIRECT] ${options.subject}`;
      to = [redirectAddress];
      cc = [];
      bcc = [];
      redirectedTo = redirectAddress;
      this.logger.log(`[MAIL REDIRECT] Redirecting email (${originalList}) -> ${redirectAddress}`);
    }

    if (state.mode === 'simulation' || state.mode === 'unconfigured' || !state.transporter) {
      const modeLabel = state.mode === 'simulation' ? 'Chế độ Giả lập (Simulation Mode)' : 'Chưa cấu hình SMTP';
      this.logger.log(
        `[MAIL SIMULATION] To: ${to.join(', ')}${cc.length ? ` | CC: ${cc.join(', ')}` : ''}${bcc.length ? ` | BCC: ${bcc.join(', ')}` : ''} | Subject: ${finalSubject} | In-Reply-To: ${options.inReplyTo || 'none'}`,
      );
      return {
        success: false,
        simulated: true,
        redirectedTo,
        message: `${modeLabel}: Email chỉ được ghi vào log hệ thống và chưa gửi thật tới ${to.join(', ')}.`,
      };
    }

    const fromEmail = normalizeEmailAddress(send.fromEmail) || normalizeEmailAddress(send.user) || 'cmms.dkpharma@gmail.com';
    const safeFromName = (send.fromName || 'DK Pharma - Quản Lý Thiết Bị').replace(/["\r\n]/g, '').trim();
    const fromAddress = `"${safeFromName}" <${fromEmail}>`;
    const replyTo = normalizeEmailAddress(options.replyTo || send.replyTo) || undefined;

    try {
      const mailOptions: nodemailer.SendMailOptions = {
        from: fromAddress,
        to,
        cc: cc.length > 0 ? cc : undefined,
        bcc: bcc.length > 0 ? bcc : undefined,
        replyTo,
        subject: finalSubject,
        html: options.html,
        text: options.text,
        messageId: options.messageId,
        inReplyTo: options.inReplyTo,
        references: options.references,
        headers: options.headers,
      };

      const info = await state.transporter.sendMail(mailOptions);

      this.logger.log(
        `[MAIL SENT] MessageId: ${info.messageId} | To: ${to.join(', ')}${cc.length ? ` | CC: ${cc.join(', ')}` : ''}${bcc.length ? ` | BCC: ${bcc.length}` : ''} | Thread In-Reply-To: ${options.inReplyTo || 'root'}`,
      );
      return {
        success: true,
        simulated: false,
        redirectedTo,
        messageId: info.messageId,
        message: redirectedTo
          ? `Đã gửi email (chuyển hướng kiểm thử) tới ${redirectedTo}`
          : `Đã gửi email thành công tới ${to.join(', ')}`,
      };
    } catch (err: any) {
      this.logger.error(`[MAIL ERROR] Failed to send email to ${to.join(', ')}:`, err);
      return {
        success: false,
        simulated: false,
        redirectedTo,
        message: `Gửi email thất bại: ${err?.message || 'Lỗi SMTP không xác định'}`,
      };
    }
  }

  /**
   * Backwards-compatible boolean wrapper
   */
  async sendMail(options: {
    to: string | string[];
    cc?: string | string[];
    bcc?: string | string[];
    replyTo?: string;
    subject: string;
    html: string;
    text?: string;
    messageId?: string;
    inReplyTo?: string;
    references?: string | string[];
    headers?: Record<string, string>;
    bypassTestRedirect?: boolean;
  }): Promise<boolean> {
    const result = await this.sendMailDetailed(options);
    return result.success;
  }

  /**
   * Send high-level DK Pharma branded email with automatic conversation threading & detailed delivery status
   */
  async sendDkPharmaEmailDetailed(dto: SendDkPharmaEmailDto): Promise<MailDeliveryResult> {
    const effective = await this.mailConfigService.getEffectiveConfig();
    const { send } = effective.config;
    const frontendUrl = (send.appFrontendUrl || 'http://localhost:5174').replace(/\/$/, '');
    const fromEmail = normalizeEmailAddress(send.fromEmail) || normalizeEmailAddress(send.user) || 'cmms.dkpharma@gmail.com';

    const actionUrl = dto.actionPath
      ? dto.actionPath.startsWith('http')
        ? dto.actionPath
        : `${frontendUrl}${dto.actionPath.startsWith('/') ? '' : '/'}${dto.actionPath}`
      : undefined;

    const html = buildDkPharmaEmailTemplate({
      recipientName: dto.recipientName,
      title: dto.title,
      badgeText: dto.badgeText,
      badgeColor: dto.badgeColor,
      summaryMessage: dto.summaryMessage,
      metadata: dto.metadata,
      notes: dto.notes,
      actionText: dto.actionText,
      actionUrl,
      companyName: dto.companyName,
    });

    const plainText = [
      `Kính gửi: ${dto.recipientName || 'Quý đồng nghiệp'}`,
      '',
      dto.title,
      '='.repeat(40),
      dto.summaryMessage,
      '',
      ...(dto.metadata && dto.metadata.length > 0
        ? [
            'THÔNG TIN CHI TIẾT:',
            ...dto.metadata.map((item) => `- ${item.label}: ${item.value}`),
            '',
          ]
        : []),
      ...(dto.notes ? ['GHI CHÚ / CHỈ DẪN:', dto.notes, ''] : []),
      actionUrl ? `Xem chi tiết trên hệ thống: ${actionUrl}` : undefined,
      '',
      '='.repeat(40),
      'Hệ thống Quản lý Thiết bị - Công ty Cổ phần Dược Khoa',
      'Email này được gửi tự động từ hệ thống DK Pharma CMMS.',
    ]
      .filter((line): line is string => line !== undefined)
      .join('\n');

    // Anti-spam & transactional notification standard RFC headers
    const customHeaders: Record<string, string> = {
      'Auto-Submitted': 'auto-generated',
      'X-Auto-Response-Suppress': 'All',
      'Precedence': 'bulk',
      'X-Mailer': 'DK-Pharma-CMMS',
    };

    // Sender domain resolution (matches fromEmail to avoid SPF/DKIM mismatch spam flags)
    const senderDomain = fromEmail.includes('@') ? fromEmail.split('@')[1].trim().toLowerCase() : 'gmail.com';

    let messageId: string | undefined = undefined;
    let inReplyTo: string | undefined = dto.inReplyTo;
    let references: string[] | undefined = Array.isArray(dto.references)
      ? dto.references
      : dto.references
        ? [dto.references]
        : undefined;

    // Automatic RFC 5322 conversation threading based on threadKey
    if (dto.threadKey) {
      const cleanKey = dto.threadKey.trim().replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase();
      const rootMessageId = `<cmms-thread-${cleanKey}@${senderDomain}>`;

      customHeaders['X-Entity-Ref-ID'] = dto.threadKey;

      if (dto.isFirstInThread) {
        messageId = rootMessageId;
      } else {
        inReplyTo = inReplyTo || rootMessageId;
        references = references || [rootMessageId];
      }
    }

    return this.sendMailDetailed({
      to: dto.to,
      cc: dto.cc,
      bcc: dto.bcc,
      replyTo: dto.replyTo,
      subject: dto.subject,
      html,
      text: plainText,
      messageId,
      inReplyTo,
      references,
      headers: Object.keys(customHeaders).length > 0 ? customHeaders : undefined,
      bypassTestRedirect: dto.bypassTestRedirect,
    });
  }

  /**
   * Backwards-compatible boolean wrapper
   */
  async sendDkPharmaEmail(dto: SendDkPharmaEmailDto): Promise<boolean> {
    const result = await this.sendDkPharmaEmailDetailed(dto);
    return result.success;
  }
}
