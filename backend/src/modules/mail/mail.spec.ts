import { ConfigService } from '@nestjs/config';
import {
  MAIL_CONFIG_SETTING_KEY,
  MAIL_SMTP_PASS_SETTING_KEY,
  MAIL_USER_PREFS_SETTING_KEY,
  MailConfigService,
} from './mail-config.service';
import { MailService } from './mail.service';
import { buildDkPharmaEmailTemplate } from './templates/email-template';

function createInMemoryPrisma(initialUsers: any[] = []) {
  const settings = new Map<string, string>();
  const users = [...initialUsers];

  return {
    settings,
    systemSetting: {
      findMany: jest.fn(async ({ where }: any = {}) => {
        const keys: string[] | undefined = where?.key?.in;
        const rows: any[] = [];
        for (const [key, value] of settings.entries()) {
          if (!keys || keys.includes(key)) {
            rows.push({ key, value });
          }
        }
        return rows;
      }),
      findUnique: jest.fn(async ({ where }: any) => {
        if (!settings.has(where.key)) return null;
        return { key: where.key, value: settings.get(where.key)! };
      }),
      upsert: jest.fn(async ({ where, update, create }: any) => {
        const val = settings.has(where.key) ? update.value : create.value;
        settings.set(where.key, val);
        return { key: where.key, value: val };
      }),
      deleteMany: jest.fn(async ({ where }: any) => {
        settings.delete(where.key);
        return { count: 1 };
      }),
    },
    user: {
      findMany: jest.fn(async ({ where }: any = {}) => {
        return users.filter((u) => {
          if (where?.mergedIntoId === null && u.mergedIntoId) return false;
          if (where?.isActive === true && u.isActive === false) return false;
          if (where?.accessBlocked === false && u.accessBlocked === true) return false;
          if (where?.role?.in && !where.role.in.includes(u.role)) return false;
          if (where?.id?.in && !where.id.in.includes(u.id)) return false;
          return true;
        });
      }),
    },
  };
}

describe('MailConfigService & MailService', () => {
  const envMap: Record<string, string> = {
    SMTP_HOST: 'smtp.example.com',
    SMTP_PORT: '587',
    SMTP_USER: 'env-sender@dkpharma.vn',
    SMTP_PASS: 'env-secret-pass',
    SMTP_FROM_NAME: 'DK Pharma CMMS',
    SMTP_FROM_EMAIL: 'env-sender@dkpharma.vn',
    APP_FRONTEND_URL: 'https://qltb.dkpharma.io.vn',
    HRM_JWT_SECRET: 'test-encryption-secret',
  };
  const configService = {
    get: jest.fn((key: string) => envMap[key]),
  } as unknown as ConfigService;

  it('encrypts SMTP password in DB and never leaks plaintext via getPublicConfig', async () => {
    const prisma = createInMemoryPrisma();
    const service = new MailConfigService(prisma as any, configService);

    const updated = await service.updateConfig({
      send: {
        host: 'smtp.gmail.com',
        port: 465,
        secure: true,
        user: 'db-sender@dkpharma.vn',
        pass: 'super-secret-app-password',
      },
    });

    expect((updated as any).pass).toBeUndefined();
    expect((updated.send as any).pass).toBeUndefined();
    expect(updated.hasPassword).toBe(true);
    expect(updated.passwordSource).toBe('database');

    const storedEncrypted = prisma.settings.get(MAIL_SMTP_PASS_SETTING_KEY);
    expect(storedEncrypted).toBeTruthy();
    expect(storedEncrypted).not.toContain('super-secret-app-password');

    const effective = await service.getEffectiveConfig();
    expect(effective.smtpPassword).toBe('super-secret-app-password');
    expect(effective.config.send.host).toBe('smtp.gmail.com');
  });

  it('resolves recipients respecting user opt-outs, category mutes, overrideEmail, admin CC mode and deduplication', async () => {
    const prisma = createInMemoryPrisma([
      { id: 'u-tech', name: 'KTV An', email: 'an@dkpharma.vn', role: 'TECHNICIAN', isActive: true, accessBlocked: false, mergedIntoId: null },
      { id: 'u-muted', name: 'KTV Binh', email: 'binh@dkpharma.vn', role: 'TECHNICIAN', isActive: true, accessBlocked: false, mergedIntoId: null },
      { id: 'u-blocked', name: 'KTV Khoa', email: 'khoa@dkpharma.vn', role: 'TECHNICIAN', isActive: true, accessBlocked: true, mergedIntoId: null },
      { id: 'u-extra', name: 'QL Extra', email: 'extra@dkpharma.vn', role: 'MANAGER', isActive: true, accessBlocked: false, mergedIntoId: null },
      { id: 'u-admin1', name: 'Admin 1', email: 'admin1@dkpharma.vn', role: 'ADMIN', isActive: true, accessBlocked: false, mergedIntoId: null },
      { id: 'u-admin2', name: 'Admin 2', email: 'admin2@dkpharma.vn', role: 'ADMIN', isActive: true, accessBlocked: false, mergedIntoId: null },
    ]);

    const service = new MailConfigService(prisma as any, configService);
    await service.updateConfig({
      receive: {
        includeAdmins: true,
        adminDeliveryMode: 'cc',
        globalCcEmails: ['global-cc@dkpharma.vn', 'AN-ALT@dkpharma.vn'],
        globalBccEmails: ['audit@dkpharma.vn'],
        events: {
          WO_ASSIGNED: {
            enabled: true,
            useDynamicRecipients: true,
            includeAdmins: true,
            extraUserIds: ['u-extra'],
            extraEmails: ['team-maint@dkpharma.vn'],
          },
        } as any,
      },
    });

    await service.bulkUpdateUserMailPreferences([
      { userId: 'u-tech', enabled: true, overrideEmail: 'an-alt@dkpharma.vn', disabledCategories: [] },
      { userId: 'u-muted', enabled: true, disabledCategories: ['WORK_ORDER'] },
      { userId: 'u-admin2', enabled: false },
    ]);

    const resolved = await service.resolveRecipientsForEvent('WO_ASSIGNED', [
      { id: 'u-tech', name: 'KTV An', email: 'an@dkpharma.vn', isActive: true, accessBlocked: false, mergedIntoId: null },
      { id: 'u-muted', name: 'KTV Binh', email: 'binh@dkpharma.vn', isActive: true, accessBlocked: false, mergedIntoId: null },
      { id: 'u-blocked', name: 'KTV Khoa', email: 'khoa@dkpharma.vn', isActive: true, accessBlocked: true, mergedIntoId: null },
    ]);

    expect(resolved.shouldSend).toBe(true);
    expect(resolved.to).toEqual(['an-alt@dkpharma.vn']);
    // admin2 opted out, u-muted opted out of WORK_ORDER, u-blocked is blocked, AN-ALT already in TO (deduped)
    expect(resolved.cc).toEqual(['extra@dkpharma.vn', 'team-maint@dkpharma.vn', 'admin1@dkpharma.vn', 'global-cc@dkpharma.vn']);
    expect(resolved.bcc).toEqual(['audit@dkpharma.vn']);
    expect(prisma.settings.has(MAIL_CONFIG_SETTING_KEY)).toBe(true);
    expect(prisma.settings.has(MAIL_USER_PREFS_SETTING_KEY)).toBe(true);
  });

  it('sets root Message-ID on first email in thread and returns simulated: true in simulation mode', async () => {
    const prisma = createInMemoryPrisma();
    const mailConfig = new MailConfigService(prisma as any, configService);
    await mailConfig.updateConfig({ send: { simulationMode: true } });

    const mailService = new MailService(mailConfig);
    const sendSpy = jest.spyOn(mailService, 'sendMailDetailed');

    const firstResult = await mailService.sendDkPharmaEmailDetailed({
      to: 'tech@dkpharma.vn',
      subject: '[CMMS] [REQ-001] Test',
      title: 'Test Thread Root',
      summaryMessage: 'Initial message',
      threadKey: 'REQ-001',
      isFirstInThread: true,
    });

    expect(firstResult.success).toBe(false);
    expect(firstResult.simulated).toBe(true);
    expect(sendSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        messageId: '<cmms-thread-req-001@dkpharma.vn>',
        inReplyTo: undefined,
      }),
    );

    await mailService.sendDkPharmaEmailDetailed({
      to: 'tech@dkpharma.vn',
      subject: 'Re: [CMMS] [REQ-001] Test',
      title: 'Test Thread Reply',
      summaryMessage: 'Reply message',
      threadKey: 'REQ-001',
      isFirstInThread: false,
    });

    expect(sendSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({
        messageId: undefined,
        inReplyTo: '<cmms-thread-req-001@dkpharma.vn>',
        references: ['<cmms-thread-req-001@dkpharma.vn>'],
      }),
    );
  });

  it('escapes HTML injection and omits fallback URL block when actionUrl is absent', () => {
    const html = buildDkPharmaEmailTemplate({
      recipientName: '<script>alert(1)</script>',
      title: 'Title <b>bold</b>',
      summaryMessage: 'Line1\nLine2',
      notes: '<img src=x onerror=alert(1)>',
    });

    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).not.toContain('Nếu nút bấm trên không mở được');
  });

  it('falls back to env SMTP_USER when stored DB config has an empty send.user', async () => {
    const prisma = createInMemoryPrisma();
    prisma.settings.set(
      MAIL_CONFIG_SETTING_KEY,
      JSON.stringify({
        send: { enabled: true, simulationMode: false, user: '' },
      }),
    );

    const envConfig = {
      get: (key: string) =>
        ({
          SMTP_HOST: 'smtp.gmail.com',
          SMTP_PORT: '587',
          SMTP_USER: 'cmms.dkpharma@gmail.com',
          SMTP_PASS: 'app-pass-1234',
        }[key]),
    } as any;

    const mailConfig = new MailConfigService(prisma as any, envConfig);
    const effective = await mailConfig.getEffectiveConfig();
    expect(effective.config.send.user).toBe('cmms.dkpharma@gmail.com');
    expect(effective.hasPassword).toBe(true);
  });
});
