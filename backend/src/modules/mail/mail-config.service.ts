import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import {
  AdminDeliveryMode,
  MAIL_CATEGORIES,
  MAIL_EVENT_CATALOG,
  MAIL_EVENT_CATEGORY_MAP,
  MailConfigData,
  MailEventCategory,
  MailEventKey,
  MailEventRule,
  MailReceiveConfig,
  MailSendConfig,
  UserMailPreference,
} from './mail-config.types';

export const MAIL_CONFIG_SETTING_KEY = 'MAIL_CONFIG_JSON';
export const MAIL_SMTP_PASS_SETTING_KEY = 'MAIL_SMTP_PASS_ENC';
export const MAIL_USER_PREFS_SETTING_KEY = 'MAIL_USER_PREFERENCES_JSON';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_CATEGORIES = new Set<MailEventCategory>(MAIL_CATEGORIES.map((c) => c.key));
const VALID_EVENT_KEYS = new Set<MailEventKey>(MAIL_EVENT_CATALOG.map((e) => e.key));

export interface EligibleUserCandidate {
  id?: string | null;
  name?: string | null;
  email?: string | null;
  isActive?: boolean;
  accessBlocked?: boolean;
  mergedIntoId?: string | null;
}

export interface ResolvedEventRecipients {
  shouldSend: boolean;
  to: string[];
  cc: string[];
  bcc: string[];
  primaryNames: string[];
  subjectPrefix: string;
  reason?: string;
}

export function normalizeEmailAddress(value?: string | null): string | null {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || !EMAIL_REGEX.test(trimmed)) return null;
  return trimmed;
}

export function parseEmailList(raw?: string | string[] | null): string[] {
  if (!raw) return [];
  const items = Array.isArray(raw) ? raw : String(raw).split(/[\n,;]+/);
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    const normalized = normalizeEmailAddress(item);
    if (!normalized) continue;
    const key = normalized.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(normalized);
    }
  }
  return result;
}

function createDefaultEventRules(): Record<MailEventKey, MailEventRule> {
  const rules = {} as Record<MailEventKey, MailEventRule>;
  for (const item of MAIL_EVENT_CATALOG) {
    rules[item.key] = {
      enabled: true,
      useDynamicRecipients: true,
      includeAdmins: true,
      extraUserIds: [],
      extraEmails: [],
    };
  }
  return rules;
}

@Injectable()
export class MailConfigService {
  private readonly logger = new Logger(MailConfigService.name);
  private cachedConfig: {
    version: number;
    config: MailConfigData;
    smtpPassword: string;
    passwordSource: 'database' | 'env' | 'none';
    loadedAt: number;
  } | null = null;
  private cachedUserPrefs: {
    data: Record<string, UserMailPreference>;
    loadedAt: number;
  } | null = null;
  private configVersion = 1;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  private getEncryptionKey(): Buffer {
    const sessionSecret = (this.configService.get<string>('SESSION_ENCRYPTION_KEY') || '').trim();
    if (/^[a-f0-9]{64}$/i.test(sessionSecret)) {
      return createHmac('sha256', Buffer.from(sessionSecret, 'hex'))
        .update('mail-config-v1')
        .digest();
    }
    const secretMaterial =
      (this.configService.get<string>('MAIL_ENCRYPTION_KEY') || '').trim() ||
      (this.configService.get<string>('HRM_JWT_SECRET') || '').trim() ||
      (this.configService.get<string>('JWT_SECRET') || '').trim();
    if (!secretMaterial) {
      throw new Error(
        'Mail encryption key is not configured (set MAIL_ENCRYPTION_KEY, SESSION_ENCRYPTION_KEY, or HRM_JWT_SECRET).',
      );
    }
    return createHmac('sha256', secretMaterial).update('mail-config-v1').digest();
  }

  private getLegacyEncryptionKeys(): Buffer[] {
    const keys: Buffer[] = [];
    const sessionSecret = (this.configService.get<string>('SESSION_ENCRYPTION_KEY') || '').trim();
    if (/^[a-f0-9]{64}$/i.test(sessionSecret)) {
      keys.push(Buffer.from(sessionSecret, 'hex'));
    }
    const fallbackMaterial =
      (this.configService.get<string>('HRM_JWT_SECRET') || '').trim() ||
      (this.configService.get<string>('JWT_SECRET') || '').trim();
    if (fallbackMaterial) {
      keys.push(createHash('sha256').update(`mail-config:${fallbackMaterial}`).digest());
    }
    return keys;
  }

  private encryptSecret(plaintext: string): string {
    const nonce = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.getEncryptionKey(), nonce);
    cipher.setAAD(Buffer.from('mail-smtp-pass'));
    const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    return [nonce, cipher.getAuthTag(), ciphertext].map((part) => part.toString('base64url')).join('.');
  }

  private decryptSecret(encoded: string): string {
    const parts = encoded.split('.');
    if (parts.length !== 3) return '';
    const [nonce, tag, ciphertext] = parts.map((part) => Buffer.from(part, 'base64url'));
    const candidateKeys: Buffer[] = [];
    try {
      candidateKeys.push(this.getEncryptionKey());
    } catch {
      // Fail closed if no key is configured
    }
    candidateKeys.push(...this.getLegacyEncryptionKeys());

    for (const key of candidateKeys) {
      try {
        const decipher = createDecipheriv('aes-256-gcm', key, nonce);
        decipher.setAAD(Buffer.from('mail-smtp-pass'));
        decipher.setAuthTag(tag);
        return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
      } catch {
        // Try next candidate key
      }
    }
    this.logger.warn('[MAIL] Unable to decrypt stored SMTP password; falling back to env if configured.');
    return '';
  }

  private getEnvDefaults(): { config: MailConfigData; envPassword: string } {
    const port = parseInt(this.configService.get<string>('SMTP_PORT') || '587', 10) || 587;
    const secureEnv = this.configService.get<string>('SMTP_SECURE');
    const secure = secureEnv === 'true' || port === 465;
    const user = (this.configService.get<string>('SMTP_USER') || '').trim();
    const envPassword = this.configService.get<string>('SMTP_PASS') || '';
    const isLocalReview =
      this.configService.get<string>('NODE_ENV') === 'development' &&
      this.configService.get<string>('LOCAL_REVIEW_MODE') === 'true';

    const send: MailSendConfig = {
      enabled: true,
      simulationMode: isLocalReview,
      host: (this.configService.get<string>('SMTP_HOST') || 'smtp.gmail.com').trim(),
      port,
      secure,
      user,
      fromName: (this.configService.get<string>('SMTP_FROM_NAME') || 'DK Pharma - Quản Lý Thiết Bị').trim(),
      fromEmail: (this.configService.get<string>('SMTP_FROM_EMAIL') || user || 'cmms.dkpharma@gmail.com').trim(),
      replyTo: (this.configService.get<string>('SMTP_REPLY_TO') || '').trim(),
      subjectPrefix: '[CMMS]',
      appFrontendUrl: (this.configService.get<string>('APP_FRONTEND_URL') || 'http://localhost:5174')
        .trim()
        .replace(/\/$/, ''),
      testRedirectEmail: '',
    };

    const receive: MailReceiveConfig = {
      includeAdmins: true,
      adminDeliveryMode: 'cc',
      globalCcEmails: [],
      globalBccEmails: [],
      events: createDefaultEventRules(),
    };

    return { config: { send, receive }, envPassword };
  }

  private mergeConfig(raw: any, defaults: MailConfigData): MailConfigData {
    const rawSend = raw?.send && typeof raw.send === 'object' ? raw.send : {};
    const rawReceive = raw?.receive && typeof raw.receive === 'object' ? raw.receive : {};

    const parsedPort = Number(rawSend.port);
    const port = Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort <= 65535 ? parsedPort : defaults.send.port;
    const secure = typeof rawSend.secure === 'boolean' ? rawSend.secure : port === 465 ? true : defaults.send.secure;

    const send: MailSendConfig = {
      enabled: typeof rawSend.enabled === 'boolean' ? rawSend.enabled : defaults.send.enabled,
      simulationMode: typeof rawSend.simulationMode === 'boolean' ? rawSend.simulationMode : defaults.send.simulationMode,
      host: typeof rawSend.host === 'string' && rawSend.host.trim() ? rawSend.host.trim() : defaults.send.host,
      port,
      secure,
      user: typeof rawSend.user === 'string' && rawSend.user.trim() ? rawSend.user.trim() : defaults.send.user,
      fromName:
        typeof rawSend.fromName === 'string' && rawSend.fromName.trim()
          ? rawSend.fromName.trim()
          : defaults.send.fromName,
      fromEmail:
        typeof rawSend.fromEmail === 'string' && rawSend.fromEmail.trim()
          ? rawSend.fromEmail.trim()
          : typeof rawSend.user === 'string' && rawSend.user.trim()
            ? rawSend.user.trim()
            : defaults.send.fromEmail,
      replyTo: typeof rawSend.replyTo === 'string' ? rawSend.replyTo.trim() : defaults.send.replyTo,
      subjectPrefix:
        typeof rawSend.subjectPrefix === 'string' && rawSend.subjectPrefix.trim()
          ? rawSend.subjectPrefix.trim()
          : defaults.send.subjectPrefix,
      appFrontendUrl:
        typeof rawSend.appFrontendUrl === 'string' && rawSend.appFrontendUrl.trim()
          ? rawSend.appFrontendUrl.trim().replace(/\/$/, '')
          : defaults.send.appFrontendUrl,
      testRedirectEmail: typeof rawSend.testRedirectEmail === 'string' ? rawSend.testRedirectEmail.trim() : '',
    };

    const mode: AdminDeliveryMode =
      rawReceive.adminDeliveryMode === 'to' ||
      rawReceive.adminDeliveryMode === 'bcc' ||
      rawReceive.adminDeliveryMode === 'cc'
        ? rawReceive.adminDeliveryMode
        : defaults.receive.adminDeliveryMode;

    const mergedEvents = createDefaultEventRules();
    const rawEvents = rawReceive.events && typeof rawReceive.events === 'object' ? rawReceive.events : {};
    for (const key of VALID_EVENT_KEYS) {
      const r = rawEvents[key];
      if (!r || typeof r !== 'object') continue;
      mergedEvents[key] = {
        enabled: typeof r.enabled === 'boolean' ? r.enabled : true,
        useDynamicRecipients: typeof r.useDynamicRecipients === 'boolean' ? r.useDynamicRecipients : true,
        includeAdmins: typeof r.includeAdmins === 'boolean' ? r.includeAdmins : true,
        extraUserIds: Array.isArray(r.extraUserIds)
          ? Array.from(new Set(r.extraUserIds.map((id: any) => String(id || '').trim()).filter(Boolean)))
          : [],
        extraEmails: parseEmailList(r.extraEmails),
      };
    }

    const receive: MailReceiveConfig = {
      includeAdmins: typeof rawReceive.includeAdmins === 'boolean' ? rawReceive.includeAdmins : defaults.receive.includeAdmins,
      adminDeliveryMode: mode,
      globalCcEmails: parseEmailList(rawReceive.globalCcEmails),
      globalBccEmails: parseEmailList(rawReceive.globalBccEmails),
      events: mergedEvents,
    };

    return { send, receive };
  }

  invalidateCache() {
    this.cachedConfig = null;
    this.cachedUserPrefs = null;
    this.configVersion += 1;
  }

  async getEffectiveConfig(): Promise<{
    version: number;
    config: MailConfigData;
    smtpPassword: string;
    passwordSource: 'database' | 'env' | 'none';
    hasPassword: boolean;
  }> {
    if (this.cachedConfig && Date.now() - this.cachedConfig.loadedAt < 30000) {
      return {
        ...this.cachedConfig,
        hasPassword: Boolean(this.cachedConfig.smtpPassword),
      };
    }

    const { config: envDefaults, envPassword } = this.getEnvDefaults();

    let storedConfig: any = null;
    let encryptedDbPass = '';
    try {
      const rows = await this.prisma.systemSetting.findMany({
        where: {
          key: { in: [MAIL_CONFIG_SETTING_KEY, MAIL_SMTP_PASS_SETTING_KEY] },
        },
      });
      for (const row of rows) {
        if (row.key === MAIL_CONFIG_SETTING_KEY && row.value) {
          try {
            storedConfig = JSON.parse(row.value);
          } catch {
            this.logger.warn('[MAIL] Stored MAIL_CONFIG_JSON is malformed; falling back to defaults.');
          }
        } else if (row.key === MAIL_SMTP_PASS_SETTING_KEY && row.value) {
          encryptedDbPass = row.value;
        }
      }
    } catch (err) {
      this.logger.warn('[MAIL] Unable to load mail settings from DB; using env defaults.');
    }

    const config = this.mergeConfig(storedConfig, envDefaults);
    const decryptedDbPass = encryptedDbPass ? this.decryptSecret(encryptedDbPass) : '';

    let smtpPassword = '';
    let passwordSource: 'database' | 'env' | 'none' = 'none';
    if (decryptedDbPass) {
      smtpPassword = decryptedDbPass;
      passwordSource = 'database';
    } else if (envPassword) {
      smtpPassword = envPassword;
      passwordSource = 'env';
    }

    this.cachedConfig = {
      version: this.configVersion,
      config,
      smtpPassword,
      passwordSource,
      loadedAt: Date.now(),
    };

    return {
      ...this.cachedConfig,
      hasPassword: Boolean(smtpPassword),
    };
  }

  async getPublicConfig() {
    const effective = await this.getEffectiveConfig();
    return {
      send: effective.config.send,
      receive: effective.config.receive,
      hasPassword: effective.hasPassword,
      passwordSource: effective.passwordSource,
      categories: MAIL_CATEGORIES,
      eventCatalog: MAIL_EVENT_CATALOG,
    };
  }

  async updateConfig(payload: {
    send?: Partial<MailSendConfig> & { pass?: string; clearPassword?: boolean };
    receive?: Partial<MailReceiveConfig>;
  }) {
    const current = await this.getEffectiveConfig();
    const { config: envDefaults } = this.getEnvDefaults();

    const nextRaw = {
      send: {
        ...current.config.send,
        ...(payload.send || {}),
      },
      receive: {
        ...current.config.receive,
        ...(payload.receive || {}),
        events: {
          ...current.config.receive.events,
          ...(payload.receive?.events || {}),
        },
      },
    };
    delete (nextRaw.send as any).pass;
    delete (nextRaw.send as any).clearPassword;

    const merged = this.mergeConfig(nextRaw, envDefaults);

    await this.prisma.systemSetting.upsert({
      where: { key: MAIL_CONFIG_SETTING_KEY },
      update: { value: JSON.stringify(merged) },
      create: { key: MAIL_CONFIG_SETTING_KEY, value: JSON.stringify(merged) },
    });

    if (payload.send?.clearPassword) {
      await this.prisma.systemSetting.deleteMany({
        where: { key: MAIL_SMTP_PASS_SETTING_KEY },
      });
    } else if (typeof payload.send?.pass === 'string' && payload.send.pass.length > 0) {
      const encrypted = this.encryptSecret(payload.send.pass);
      await this.prisma.systemSetting.upsert({
        where: { key: MAIL_SMTP_PASS_SETTING_KEY },
        update: { value: encrypted },
        create: { key: MAIL_SMTP_PASS_SETTING_KEY, value: encrypted },
      });
    }

    this.invalidateCache();
    return this.getPublicConfig();
  }

  async getUserPreferencesMap(): Promise<Record<string, UserMailPreference>> {
    if (this.cachedUserPrefs && Date.now() - this.cachedUserPrefs.loadedAt < 30000) {
      return this.cachedUserPrefs.data;
    }

    let parsed: Record<string, UserMailPreference> = {};
    try {
      const row = await this.prisma.systemSetting.findUnique({
        where: { key: MAIL_USER_PREFS_SETTING_KEY },
      });
      if (row?.value) {
        const raw = JSON.parse(row.value);
        if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
          for (const [userId, pref] of Object.entries(raw)) {
            if (!pref || typeof pref !== 'object') continue;
            const p = pref as any;
            parsed[userId] = {
              enabled: typeof p.enabled === 'boolean' ? p.enabled : true,
              overrideEmail: normalizeEmailAddress(p.overrideEmail),
              disabledCategories: Array.isArray(p.disabledCategories)
                ? Array.from(
                    new Set(
                      p.disabledCategories.filter((cat: any): cat is MailEventCategory =>
                        VALID_CATEGORIES.has(cat),
                      ),
                    ),
                  )
                : [],
            };
          }
        }
      }
    } catch (err) {
      this.logger.warn('[MAIL] Unable to parse user mail preferences from DB; using defaults.');
    }

    this.cachedUserPrefs = { data: parsed, loadedAt: Date.now() };
    return parsed;
  }

  private async saveUserPreferencesMap(map: Record<string, UserMailPreference>) {
    await this.prisma.systemSetting.upsert({
      where: { key: MAIL_USER_PREFS_SETTING_KEY },
      update: { value: JSON.stringify(map) },
      create: { key: MAIL_USER_PREFS_SETTING_KEY, value: JSON.stringify(map) },
    });
    this.cachedUserPrefs = { data: map, loadedAt: Date.now() };
  }

  async getUsersWithMailPreferences() {
    const [users, prefsMap] = await Promise.all([
      this.prisma.user.findMany({
        where: { mergedIntoId: null },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          department: true,
          managedDepartments: true,
          specialty: true,
          isActive: true,
          accessBlocked: true,
        },
        orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      }),
      this.getUserPreferencesMap(),
    ]);

    return users.map((user) => {
      const pref = prefsMap[user.id];
      const overrideEmail = pref?.overrideEmail || null;
      const effectiveEmail = normalizeEmailAddress(overrideEmail || user.email);
      return {
        ...user,
        mailPreference: {
          enabled: pref ? pref.enabled : true,
          overrideEmail,
          disabledCategories: pref?.disabledCategories || [],
        },
        effectiveEmail,
      };
    });
  }

  async updateUserMailPreference(
    userId: string,
    input: {
      enabled?: boolean;
      overrideEmail?: string | null;
      disabledCategories?: MailEventCategory[];
    },
  ) {
    const currentMap = { ...(await this.getUserPreferencesMap()) };
    const prev = currentMap[userId] || { enabled: true, overrideEmail: null, disabledCategories: [] };

    const nextOverride =
      input.overrideEmail === undefined
        ? prev.overrideEmail || null
        : input.overrideEmail && input.overrideEmail.trim()
          ? normalizeEmailAddress(input.overrideEmail)
          : null;

    const nextDisabled =
      input.disabledCategories === undefined
        ? prev.disabledCategories || []
        : Array.from(
            new Set(
              input.disabledCategories.filter((cat): cat is MailEventCategory => VALID_CATEGORIES.has(cat)),
            ),
          );

    const nextPref: UserMailPreference = {
      enabled: typeof input.enabled === 'boolean' ? input.enabled : prev.enabled,
      overrideEmail: nextOverride,
      disabledCategories: nextDisabled,
    };

    if (nextPref.enabled && !nextPref.overrideEmail && (!nextPref.disabledCategories || nextPref.disabledCategories.length === 0)) {
      delete currentMap[userId];
    } else {
      currentMap[userId] = nextPref;
    }

    await this.saveUserPreferencesMap(currentMap);
    return { userId, mailPreference: nextPref };
  }

  async bulkUpdateUserMailPreferences(
    items: Array<{
      userId: string;
      enabled?: boolean;
      overrideEmail?: string | null;
      disabledCategories?: MailEventCategory[];
    }>,
  ) {
    const currentMap = { ...(await this.getUserPreferencesMap()) };
    for (const item of items) {
      if (!item.userId) continue;
      const prev = currentMap[item.userId] || { enabled: true, overrideEmail: null, disabledCategories: [] };
      const nextOverride =
        item.overrideEmail === undefined
          ? prev.overrideEmail || null
          : item.overrideEmail && item.overrideEmail.trim()
            ? normalizeEmailAddress(item.overrideEmail)
            : null;
      const nextDisabled =
        item.disabledCategories === undefined
          ? prev.disabledCategories || []
          : Array.from(
              new Set(
                item.disabledCategories.filter((cat): cat is MailEventCategory => VALID_CATEGORIES.has(cat)),
              ),
            );
      const nextPref: UserMailPreference = {
        enabled: typeof item.enabled === 'boolean' ? item.enabled : prev.enabled,
        overrideEmail: nextOverride,
        disabledCategories: nextDisabled,
      };
      if (nextPref.enabled && !nextPref.overrideEmail && (!nextPref.disabledCategories || nextPref.disabledCategories.length === 0)) {
        delete currentMap[item.userId];
      } else {
        currentMap[item.userId] = nextPref;
      }
    }

    await this.saveUserPreferencesMap(currentMap);
    return { updatedCount: items.length };
  }

  resolveUserDeliveryEmail(
    user: EligibleUserCandidate | null | undefined,
    category: MailEventCategory,
    prefsMap: Record<string, UserMailPreference>,
  ): string | null {
    if (!user) return null;
    if (user.isActive === false || user.accessBlocked || user.mergedIntoId) return null;

    const pref = user.id ? prefsMap[user.id] : undefined;
    if (pref) {
      if (pref.enabled === false) return null;
      if (pref.disabledCategories?.includes(category)) return null;
    }

    return normalizeEmailAddress(pref?.overrideEmail || user.email);
  }

  async resolveRecipientsForEvent(
    eventKey: MailEventKey,
    dynamicPrimaryUsers: EligibleUserCandidate[],
    options?: { includeAdminsOverride?: boolean },
  ): Promise<ResolvedEventRecipients> {
    const { config } = await this.getEffectiveConfig();
    const subjectPrefix = config.send.subjectPrefix || '[CMMS]';

    if (!config.send.enabled) {
      return { shouldSend: false, to: [], cc: [], bcc: [], primaryNames: [], subjectPrefix, reason: 'MAIL_DISABLED' };
    }

    const rule = config.receive.events[eventKey];
    if (!rule || !rule.enabled) {
      return { shouldSend: false, to: [], cc: [], bcc: [], primaryNames: [], subjectPrefix, reason: 'EVENT_DISABLED' };
    }

    const category = MAIL_EVENT_CATEGORY_MAP[eventKey];
    const prefsMap = await this.getUserPreferencesMap();

    const toList: string[] = [];
    const ccList: string[] = [];
    const bccList: string[] = [];
    const primaryNames: string[] = [];

    // 1. Dynamic business recipients (primary)
    if (rule.useDynamicRecipients && dynamicPrimaryUsers.length > 0) {
      const seenUserIds = new Set<string>();
      for (const user of dynamicPrimaryUsers) {
        if (user?.id) {
          if (seenUserIds.has(user.id)) continue;
          seenUserIds.add(user.id);
        }
        const email = this.resolveUserDeliveryEmail(user, category, prefsMap);
        if (email) {
          toList.push(email);
          if (user?.name) primaryNames.push(user.name);
        }
      }
    }

    // 2. Event-specific extra users configured by admin
    if (rule.extraUserIds.length > 0) {
      const extraUsers = await this.prisma.user.findMany({
        where: {
          id: { in: rule.extraUserIds },
          isActive: true,
          accessBlocked: false,
          mergedIntoId: null,
        },
        select: {
          id: true,
          name: true,
          email: true,
          isActive: true,
          accessBlocked: true,
          mergedIntoId: true,
        },
      });
      for (const u of extraUsers) {
        const email = this.resolveUserDeliveryEmail(u, category, prefsMap);
        if (email) {
          if (toList.length === 0) {
            toList.push(email);
          } else {
            ccList.push(email);
          }
        }
      }
    }

    // 3. Event-specific extra external emails
    for (const email of rule.extraEmails) {
      if (toList.length === 0) {
        toList.push(email);
      } else {
        ccList.push(email);
      }
    }

    // 4. Admins copy (respects both global & per-event toggle, plus each Admin's own user mail preference!)
    const shouldIncludeAdmins =
      config.receive.includeAdmins &&
      rule.includeAdmins &&
      options?.includeAdminsOverride !== false;

    if (shouldIncludeAdmins) {
      const admins = await this.prisma.user.findMany({
        where: {
          role: { in: ['ADMIN', 'SUPER_ADMIN'] },
          isActive: true,
          accessBlocked: false,
          mergedIntoId: null,
        },
        select: {
          id: true,
          name: true,
          email: true,
          isActive: true,
          accessBlocked: true,
          mergedIntoId: true,
        },
      });
      for (const admin of admins) {
        const email = this.resolveUserDeliveryEmail(admin, category, prefsMap);
        if (!email) continue;
        if (config.receive.adminDeliveryMode === 'to') {
          toList.push(email);
        } else if (config.receive.adminDeliveryMode === 'bcc') {
          bccList.push(email);
        } else {
          ccList.push(email);
        }
      }
    }

    // 5. Global CC & BCC
    ccList.push(...config.receive.globalCcEmails);
    bccList.push(...config.receive.globalBccEmails);

    // 6. Case-insensitive deduplication with priority: TO > CC > BCC
    const seen = new Set<string>();
    const dedupe = (list: string[]) => {
      const out: string[] = [];
      for (const raw of list) {
        const normalized = normalizeEmailAddress(raw);
        if (!normalized) continue;
        const lower = normalized.toLowerCase();
        if (!seen.has(lower)) {
          seen.add(lower);
          out.push(normalized);
        }
      }
      return out;
    };

    let to = dedupe(toList);
    let cc = dedupe(ccList);
    const bcc = dedupe(bccList);

    // Promote CC -> TO if TO is empty (SMTP requires a visible or valid TO recipient)
    if (to.length === 0 && cc.length > 0) {
      to = cc;
      cc = [];
    }

    if (to.length === 0 && bcc.length === 0) {
      return { shouldSend: false, to: [], cc: [], bcc: [], primaryNames: [], subjectPrefix, reason: 'NO_RECIPIENTS' };
    }

    return {
      shouldSend: true,
      to,
      cc,
      bcc,
      primaryNames: Array.from(new Set(primaryNames)),
      subjectPrefix,
    };
  }
}
