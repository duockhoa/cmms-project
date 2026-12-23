import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { parseEmailList } from '../mail/mail-config.service';
import {
  TestSendUtilityScheduleDto,
  UpdateUtilityScheduleConfigDto,
} from './dto/utility-schedule-reminder.dto';

export const UTILITY_SCHEDULE_CONFIG_KEY = 'UTILITY_SCHEDULE_REMINDER_CONFIG';

const DEFAULT_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/1LPoiHcwaxJB1t1f63sYkL58UEwDxFU1sF9qXV47G_l8/edit?gid=873368356#gid=873368356';

export type ScheduleRecipientMode =
  | 'CUSTOM_ONLY'
  | 'ATTENDANCE_SHIFT'
  | 'ATTENDANCE_SHIFT_PLUS_CUSTOM';

export interface OnDutyStaffMember {
  employeeCode: string;
  fullName: string;
  email: string | null;
  departmentName?: string;
  shiftCode?: string;
  shiftName?: string;
  startTime?: string;
  endTime?: string;
  source?: string;
}

export interface UtilityScheduleReminderConfig {
  enabled: boolean;
  sheetUrl: string;
  recipientEmails: string[];
  recipientMode: ScheduleRecipientMode;
  attendanceDepartment: string;
  fallbackToCustomWhenNoShift: boolean;
  onOffsets: number[]; // e.g. [-10, -5]
  offOffsets: number[]; // e.g. [-5, 5]
  syncIntervalMinutes: number;
  lastSyncedAt?: string | null;
  lastSyncSummary?: {
    sheetTitle?: string;
    sheetMonth?: number | null;
    sheetYear?: number | null;
    entriesCount?: number;
    monthMismatch?: boolean;
    error?: string | null;
  } | null;
}

export interface ParsedSheetEntry {
  scheduleDate: string; // YYYY-MM-DD
  groupName: string;
  equipmentName: string;
  turnOnTime: string | null;
  turnOffTime: string | null;
}

export interface ParsedSheetResult {
  sheetTitle: string;
  sheetMonth: number;
  sheetYear: number;
  entries: ParsedSheetEntry[];
}

/** RFC 4180 compliant CSV parser (handles quoted commas & escaped quotes). */
export function parseCsvMatrix(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  const text = csvText.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** Normalize time cell like "6:00", "08:00", "8h00", "21:00:00" -> "HH:mm" or null */
export function normalizeScheduleTime(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/^(\d{1,2})\s*[:hH]\s*(\d{1,2})(?::\d{1,2})?$/);
  if (!match) return null;
  const hh = parseInt(match[1], 10);
  const mm = parseInt(match[2], 10);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function buildGoogleSheetCsvExportUrl(sheetUrl: string): {
  exportUrl: string;
  spreadsheetId: string;
  gid: string;
} {
  const trimmed = (sheetUrl || '').trim();
  const idMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!idMatch) {
    throw new BadRequestException(
      'Link Google Sheet không hợp lệ. Vui lòng dán link dạng https://docs.google.com/spreadsheets/d/.../edit?gid=...',
    );
  }
  const spreadsheetId = idMatch[1];
  const gidMatch = trimmed.match(/[?&#]gid=(\d+)/);
  const gid = gidMatch ? gidMatch[1] : '0';
  return {
    spreadsheetId,
    gid,
    exportUrl: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv&gid=${gid}`,
  };
}

/** Convert current UTC Date to Asia/Ho_Chi_Minh wall-clock parts (UTC+7). */
export function getVietnamDateParts(now = new Date()): {
  dateStr: string;
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  totalMinutes: number;
} {
  const vnMs = now.getTime() + 7 * 60 * 60 * 1000;
  const vn = new Date(vnMs);
  const year = vn.getUTCFullYear();
  const month = vn.getUTCMonth() + 1;
  const day = vn.getUTCDate();
  const hour = vn.getUTCHours();
  const minute = vn.getUTCMinutes();
  return {
    dateStr: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    year,
    month,
    day,
    hour,
    minute,
    totalMinutes: hour * 60 + minute,
  };
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((n) => parseInt(n, 10));
  return h * 60 + m;
}

export function minutesToTime(totalMinutes: number): string {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const hh = Math.floor(normalized / 60);
  const mm = normalized % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

@Injectable()
export class UtilityScheduleReminderService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(UtilityScheduleReminderService.name);
  private bootTimer?: ReturnType<typeof setTimeout>;
  private minuteTimer?: ReturnType<typeof setInterval>;
  private lastAutoSyncAt = 0;
  private isTickRunning = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
  ) {}

  onModuleInit() {
    if (process.env.NODE_ENV === 'test' || process.env.LOCAL_REVIEW_MODE === 'true') return;

    this.bootTimer = setTimeout(() => {
      this.tickScheduler().catch((err) =>
        this.logger.warn(`[UTILITY-SCHED] Initial tick error: ${err?.message}`),
      );
    }, 20_000);

    // Quét mỗi 60 giây để bắt chính xác mốc -10p, -5p, +5p
    this.minuteTimer = setInterval(() => {
      this.tickScheduler().catch((err) =>
        this.logger.warn(`[UTILITY-SCHED] Tick error: ${err?.message}`),
      );
    }, 60_000);
  }

  onModuleDestroy() {
    if (this.bootTimer) clearTimeout(this.bootTimer);
    if (this.minuteTimer) clearInterval(this.minuteTimer);
  }

  // ─── CONFIG ─────────────────────────────────────────────────────────────────

  private getDefaultConfig(): UtilityScheduleReminderConfig {
    return {
      enabled: true,
      sheetUrl: DEFAULT_SHEET_URL,
      recipientEmails: [],
      recipientMode: 'CUSTOM_ONLY',
      attendanceDepartment: 'Cơ Điện',
      fallbackToCustomWhenNoShift: true,
      onOffsets: [-10, -5],
      offOffsets: [-5, 5],
      syncIntervalMinutes: 10,
      lastSyncedAt: null,
      lastSyncSummary: null,
    };
  }

  async getConfig(): Promise<UtilityScheduleReminderConfig> {
    const defaults = this.getDefaultConfig();
    const row = await this.prisma.systemSetting.findUnique({
      where: { key: UTILITY_SCHEDULE_CONFIG_KEY },
    });
    if (!row?.value) return defaults;

    try {
      const parsed = JSON.parse(row.value);
      const mode: ScheduleRecipientMode =
        parsed.recipientMode === 'ATTENDANCE_SHIFT' ||
        parsed.recipientMode === 'ATTENDANCE_SHIFT_PLUS_CUSTOM'
          ? parsed.recipientMode
          : 'CUSTOM_ONLY';
      return {
        enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : defaults.enabled,
        sheetUrl:
          typeof parsed.sheetUrl === 'string' && parsed.sheetUrl.trim()
            ? parsed.sheetUrl.trim()
            : defaults.sheetUrl,
        recipientEmails: parseEmailList(parsed.recipientEmails),
        recipientMode: mode,
        attendanceDepartment:
          typeof parsed.attendanceDepartment === 'string' && parsed.attendanceDepartment.trim()
            ? parsed.attendanceDepartment.trim()
            : defaults.attendanceDepartment,
        fallbackToCustomWhenNoShift:
          typeof parsed.fallbackToCustomWhenNoShift === 'boolean'
            ? parsed.fallbackToCustomWhenNoShift
            : defaults.fallbackToCustomWhenNoShift,
        onOffsets:
          Array.isArray(parsed.onOffsets) && parsed.onOffsets.length > 0
            ? Array.from(
                new Set<number>(
                  parsed.onOffsets.map((n: any) => Number(n)).filter((n: number) => Number.isFinite(n)),
                ),
              ).sort((a, b) => a - b)
            : defaults.onOffsets,
        offOffsets:
          Array.isArray(parsed.offOffsets) && parsed.offOffsets.length > 0
            ? Array.from(
                new Set<number>(
                  parsed.offOffsets.map((n: any) => Number(n)).filter((n: number) => Number.isFinite(n)),
                ),
              ).sort((a, b) => a - b)
            : defaults.offOffsets,
        syncIntervalMinutes:
          Number.isInteger(parsed.syncIntervalMinutes) && parsed.syncIntervalMinutes >= 2
            ? parsed.syncIntervalMinutes
            : defaults.syncIntervalMinutes,
        lastSyncedAt: parsed.lastSyncedAt || null,
        lastSyncSummary: parsed.lastSyncSummary || null,
      };
    } catch {
      return defaults;
    }
  }

  private async saveConfig(config: UtilityScheduleReminderConfig) {
    await this.prisma.systemSetting.upsert({
      where: { key: UTILITY_SCHEDULE_CONFIG_KEY },
      update: { value: JSON.stringify(config) },
      create: { key: UTILITY_SCHEDULE_CONFIG_KEY, value: JSON.stringify(config) },
    });
  }

  async updateConfig(dto: UpdateUtilityScheduleConfigDto): Promise<UtilityScheduleReminderConfig> {
    const current = await this.getConfig();
    if (dto.sheetUrl !== undefined && dto.sheetUrl.trim()) {
      buildGoogleSheetCsvExportUrl(dto.sheetUrl); // validate format
    }

    const next: UtilityScheduleReminderConfig = {
      ...current,
      ...(typeof dto.enabled === 'boolean' ? { enabled: dto.enabled } : {}),
      ...(typeof dto.sheetUrl === 'string' && dto.sheetUrl.trim()
        ? { sheetUrl: dto.sheetUrl.trim() }
        : {}),
      ...(dto.recipientEmails !== undefined
        ? { recipientEmails: parseEmailList(dto.recipientEmails) }
        : {}),
      ...(dto.recipientMode !== undefined ? { recipientMode: dto.recipientMode } : {}),
      ...(typeof dto.attendanceDepartment === 'string' && dto.attendanceDepartment.trim()
        ? { attendanceDepartment: dto.attendanceDepartment.trim() }
        : {}),
      ...(typeof dto.fallbackToCustomWhenNoShift === 'boolean'
        ? { fallbackToCustomWhenNoShift: dto.fallbackToCustomWhenNoShift }
        : {}),
      ...(dto.onOffsets !== undefined
        ? {
            onOffsets: Array.from(
              new Set(dto.onOffsets.map(Number).filter(Number.isFinite)),
            ).sort((a, b) => a - b),
          }
        : {}),
      ...(dto.offOffsets !== undefined
        ? {
            offOffsets: Array.from(
              new Set(dto.offOffsets.map(Number).filter(Number.isFinite)),
            ).sort((a, b) => a - b),
          }
        : {}),
      ...(dto.syncIntervalMinutes !== undefined
        ? { syncIntervalMinutes: dto.syncIntervalMinutes }
        : {}),
    };

    await this.saveConfig(next);
    return next;
  }

  // ─── GOOGLE SHEET PARSER & SYNC ────────────────────────────────────────────

  public parseScheduleCsv(csvText: string, fallbackNow = new Date()): ParsedSheetResult {
    const matrix = parseCsvMatrix(csvText);
    const vnNow = getVietnamDateParts(fallbackNow);

    let sheetMonth = vnNow.month;
    let sheetYear = vnNow.year;
    const titleParts: string[] = [];

    // Scan top 6 rows for "tháng MM năm YYYY" and title
    for (let r = 0; r < Math.min(matrix.length, 6); r++) {
      for (const cell of matrix[r]) {
        const clean = (cell || '').trim();
        if (!clean) continue;
        const m = clean.match(/th[aá]ng\s*(\d{1,2})\s*n[aă]m\s*(\d{4})/i);
        if (m) {
          const parsedMonth = parseInt(m[1], 10);
          const parsedYear = parseInt(m[2], 10);
          if (parsedMonth >= 1 && parsedMonth <= 12 && parsedYear >= 2020) {
            sheetMonth = parsedMonth;
            sheetYear = parsedYear;
          }
        } else if (
          /kế hoạch|phân xưởng|điều hòa|thiết bị/i.test(clean) &&
          !titleParts.includes(clean)
        ) {
          titleParts.push(clean);
        }
      }
    }

    // Locate day-header row (contains "Tên hệ thống" or numbers 1, 2, 3...)
    let dayHeaderRowIdx = -1;
    for (let r = 0; r < Math.min(matrix.length, 12); r++) {
      const joined = matrix[r].join(' ').toLowerCase();
      if (joined.includes('stt') && (joined.includes('tên hệ thống') || joined.includes('thiết bị'))) {
        dayHeaderRowIdx = r;
        break;
      }
    }
    if (dayHeaderRowIdx === -1) {
      throw new BadRequestException(
        'Không tìm thấy dòng tiêu đề (STT / Tên hệ thống / ngày 1..31) trong Google Sheet.',
      );
    }

    const dayHeaderRow = matrix[dayHeaderRowIdx];
    const subHeaderRow = matrix[dayHeaderRowIdx + 1] || [];

    // Map each day (1..31) to { onCol, offCol }
    const dayColMap = new Map<number, { onCol: number; offCol: number }>();
    for (let c = 2; c < dayHeaderRow.length; c++) {
      const val = (dayHeaderRow[c] || '').trim();
      if (/^\d{1,2}$/.test(val)) {
        const dayNum = parseInt(val, 10);
        if (dayNum >= 1 && dayNum <= 31 && !dayColMap.has(dayNum)) {
          dayColMap.set(dayNum, { onCol: c, offCol: c + 1 });
        }
      }
    }

    const hasSubHeader = subHeaderRow.some((cell) => /bật|tắt/i.test(cell || ''));
    const dataStartRow = dayHeaderRowIdx + (hasSubHeader ? 2 : 1);

    let currentGroup = 'Hệ thống phụ trợ';
    const entries: ParsedSheetEntry[] = [];
    const maxDaysInMonth = new Date(sheetYear, sheetMonth, 0).getDate();

    for (let r = dataStartRow; r < matrix.length; r++) {
      const row = matrix[r];
      const stt = (row[0] || '').trim();
      const name = (row[1] || '').trim();
      if (!name) continue;

      // Section header row (no STT, has title text, and no time cells)
      const hasAnyTimeCell = Array.from(dayColMap.values()).some(
        ({ onCol, offCol }) =>
          normalizeScheduleTime(row[onCol]) || normalizeScheduleTime(row[offCol]),
      );
      if (!stt && !hasAnyTimeCell) {
        currentGroup = name;
        continue;
      }

      for (const [dayNum, { onCol, offCol }] of dayColMap.entries()) {
        if (dayNum > maxDaysInMonth) continue;
        const turnOnTime = normalizeScheduleTime(row[onCol]);
        const turnOffTime = normalizeScheduleTime(row[offCol]);
        if (!turnOnTime && !turnOffTime) continue;

        const scheduleDate = `${sheetYear}-${String(sheetMonth).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
        entries.push({
          scheduleDate,
          groupName: currentGroup,
          equipmentName: name,
          turnOnTime,
          turnOffTime,
        });
      }
    }

    return {
      sheetTitle: titleParts.join(' — ') || `Lịch vận hành tháng ${sheetMonth}/${sheetYear}`,
      sheetMonth,
      sheetYear,
      entries,
    };
  }

  async syncFromGoogleSheet() {
    const config = await this.getConfig();
    const { exportUrl, gid } = buildGoogleSheetCsvExportUrl(config.sheetUrl);

    let csvText = '';
    try {
      const res = await fetch(exportUrl, {
        method: 'GET',
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) {
        throw new Error(`Google Sheets trả về HTTP ${res.status}`);
      }
      csvText = await res.text();
    } catch (err: any) {
      const errorMsg = `Không tải được Google Sheet: ${err?.message || 'Lỗi mạng'}`;
      await this.saveConfig({
        ...config,
        lastSyncedAt: new Date().toISOString(),
        lastSyncSummary: {
          ...(config.lastSyncSummary || {}),
          error: errorMsg,
        },
      });
      throw new BadRequestException(errorMsg);
    }

    const parsed = this.parseScheduleCsv(csvText);
    const vnNow = getVietnamDateParts();
    const monthMismatch = parsed.sheetMonth !== vnNow.month || parsed.sheetYear !== vnNow.year;
    const syncedAt = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.utilityOperationScheduleEntry.deleteMany({
        where: { sheetMonth: parsed.sheetMonth, sheetYear: parsed.sheetYear },
      });

      if (parsed.entries.length > 0) {
        await tx.utilityOperationScheduleEntry.createMany({
          data: parsed.entries.map((e) => ({
            scheduleDate: e.scheduleDate,
            groupName: e.groupName,
            equipmentName: e.equipmentName,
            turnOnTime: e.turnOnTime,
            turnOffTime: e.turnOffTime,
            sheetTitle: parsed.sheetTitle,
            sheetMonth: parsed.sheetMonth,
            sheetYear: parsed.sheetYear,
            sourceGid: gid,
            syncedAt,
          })),
        });
      }
    });

    this.lastAutoSyncAt = Date.now();
    const summary = {
      sheetTitle: parsed.sheetTitle,
      sheetMonth: parsed.sheetMonth,
      sheetYear: parsed.sheetYear,
      entriesCount: parsed.entries.length,
      monthMismatch,
      error: null,
    };

    await this.saveConfig({
      ...config,
      lastSyncedAt: syncedAt.toISOString(),
      lastSyncSummary: summary,
    });

    return {
      ok: true,
      syncedAt: syncedAt.toISOString(),
      ...summary,
    };
  }

  // ─── QUERIES FOR UI ─────────────────────────────────────────────────────────

  async getScheduleByDate(dateParam?: string) {
    const vnNow = getVietnamDateParts();
    const targetDate =
      dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam.trim())
        ? dateParam.trim()
        : vnNow.dateStr;

    const [config, entries, logs] = await Promise.all([
      this.getConfig(),
      this.prisma.utilityOperationScheduleEntry.findMany({
        where: { scheduleDate: targetDate },
        orderBy: [{ turnOnTime: 'asc' }, { equipmentName: 'asc' }],
      }),
      this.prisma.utilityScheduleReminderLog.findMany({
        where: { scheduleDate: targetDate },
        orderBy: { sentAt: 'desc' },
      }),
    ]);

    const logByKey = new Map(logs.map((l) => [l.dedupeKey, l]));

    // Build slot timeline (grouped by actionType + scheduledTime)
    const slotMap = new Map<
      string,
      {
        actionType: 'ON' | 'OFF';
        scheduledTime: string;
        items: Array<{ id: string; equipmentName: string; groupName: string | null; turnOnTime: string | null; turnOffTime: string | null }>;
        reminders: Array<{
          offsetMinutes: number;
          triggerTime: string;
          dedupeKey: string;
          status: 'SENT' | 'SIMULATED' | 'FAILED' | 'PENDING' | 'MISSED';
          sentAt: string | null;
        }>;
      }
    >();

    for (const e of entries) {
      if (e.turnOnTime) {
        const k = `ON|${e.turnOnTime}`;
        if (!slotMap.has(k)) {
          slotMap.set(k, { actionType: 'ON', scheduledTime: e.turnOnTime, items: [], reminders: [] });
        }
        slotMap.get(k)!.items.push({
          id: e.id,
          equipmentName: e.equipmentName,
          groupName: e.groupName,
          turnOnTime: e.turnOnTime,
          turnOffTime: e.turnOffTime,
        });
      }
      if (e.turnOffTime) {
        const k = `OFF|${e.turnOffTime}`;
        if (!slotMap.has(k)) {
          slotMap.set(k, { actionType: 'OFF', scheduledTime: e.turnOffTime, items: [], reminders: [] });
        }
        slotMap.get(k)!.items.push({
          id: e.id,
          equipmentName: e.equipmentName,
          groupName: e.groupName,
          turnOnTime: e.turnOnTime,
          turnOffTime: e.turnOffTime,
        });
      }
    }

    const isToday = targetDate === vnNow.dateStr;
    const isPastDate = targetDate < vnNow.dateStr;

    const slots = Array.from(slotMap.values())
      .map((slot) => {
        const offsets = slot.actionType === 'ON' ? config.onOffsets : config.offOffsets;
        const baseMin = timeToMinutes(slot.scheduledTime);
        slot.reminders = offsets.map((offset) => {
          const triggerMin = baseMin + offset;
          const triggerTime = minutesToTime(triggerMin);
          const dedupeKey = `${targetDate}|${slot.actionType}|${slot.scheduledTime}|${offset}`;
          const existingLog = logByKey.get(dedupeKey);
          let status: 'SENT' | 'SIMULATED' | 'FAILED' | 'PENDING' | 'MISSED' = 'PENDING';
          if (existingLog) {
            status = existingLog.status as any;
          } else if (isPastDate || (isToday && triggerMin < vnNow.totalMinutes - 2)) {
            status = 'MISSED';
          }
          return {
            offsetMinutes: offset,
            triggerTime,
            dedupeKey,
            status,
            sentAt: existingLog?.sentAt ? existingLog.sentAt.toISOString() : null,
          };
        });
        return slot;
      })
      .sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));

    return {
      date: targetDate,
      vietnamNow: `${vnNow.dateStr} ${minutesToTime(vnNow.totalMinutes)}`,
      entries,
      slots,
      config,
    };
  }

  async getReminderLogs(params?: { date?: string; limit?: number }) {
    const limit = Math.min(200, Math.max(1, Number(params?.limit) || 50));
    const logs = await this.prisma.utilityScheduleReminderLog.findMany({
      where: params?.date ? { scheduleDate: params.date } : undefined,
      orderBy: { sentAt: 'desc' },
      take: limit,
    });

    return logs.map((l) => ({
      ...l,
      equipmentNames: (() => {
        try {
          return JSON.parse(l.equipmentNamesJson);
        } catch {
          return [];
        }
      })(),
      recipients: (() => {
        try {
          return JSON.parse(l.recipientsJson);
        } catch {
          return [];
        }
      })(),
    }));
  }

  // ─── REAL-TIME REMINDER ENGINE ──────────────────────────────────────────────

  async tickScheduler(now = new Date()) {
    if (this.isTickRunning) return { skipped: true, reason: 'BUSY' };
    this.isTickRunning = true;
    try {
      const config = await this.getConfig();
      if (!config.enabled) return { skipped: true, reason: 'DISABLED' };

      // Auto-sync Google Sheet every syncIntervalMinutes
      const intervalMs = Math.max(2, config.syncIntervalMinutes) * 60_000;
      if (Date.now() - this.lastAutoSyncAt >= intervalMs) {
        try {
          await this.syncFromGoogleSheet();
        } catch (err: any) {
          this.logger.warn(`[UTILITY-SCHED] Auto-sync failed: ${err?.message}`);
        }
      }

      return await this.processDueReminders(now);
    } finally {
      this.isTickRunning = false;
    }
  }

  public buildReminderEmailContent(params: {
    scheduleDate: string;
    actionType: 'ON' | 'OFF';
    scheduledTime: string;
    offsetMinutes: number;
    items: Array<{
      equipmentName: string;
      groupName?: string | null;
      turnOnTime?: string | null;
      turnOffTime?: string | null;
    }>;
  }) {
    const { scheduleDate, actionType, scheduledTime, offsetMinutes, items } = params;
    const [yyyy, mm, dd] = scheduleDate.split('-');
    const vnDate = `${dd}/${mm}/${yyyy}`;
    const absMin = Math.abs(offsetMinutes);

    const shortNames = items.map((i) => i.equipmentName.trim());
    const namePreview =
      shortNames.length <= 2
        ? shortNames.join(', ')
        : `${shortNames.slice(0, 2).join(', ')} (+${shortNames.length - 2} hệ thống)`;

    let subject = '';
    let title = '';
    let badgeText = '';
    let badgeColor: 'green' | 'amber' | 'red' | 'blue' = 'blue';
    let summaryMessage = '';
    let actionHint = '';

    if (actionType === 'ON') {
      subject = `[CMMS] [BẬT ${scheduledTime} - Còn ${absMin}p] ${namePreview}`;
      title = `Nhắc BẬT hệ thống lúc ${scheduledTime} (còn ${absMin} phút)`;
      badgeText = `BẬT MÁY — CÒN ${absMin} PHÚT`;
      badgeColor = 'green';
      summaryMessage = `Còn ${absMin} phút nữa đến giờ BẬT (${scheduledTime}, ngày ${vnDate}) cho ${items.length} hệ thống sau đây. Vui lòng chuẩn bị và bật đúng giờ theo đăng ký của phân xưởng.`;
      actionHint = `Kiểm tra nguồn điện, trạng thái an toàn và BẬT hệ thống đúng ${scheduledTime}.`;
    } else if (offsetMinutes < 0) {
      subject = `[CMMS] [TẮT ${scheduledTime} - Sau ${absMin}p hãy tắt] ${namePreview}`;
      title = `Nhắc TẮT hệ thống lúc ${scheduledTime} (sau ${absMin} phút hãy tắt)`;
      badgeText = `SẮP TẮT MÁY — SAU ${absMin} PHÚT`;
      badgeColor = 'amber';
      summaryMessage = `Sau ${absMin} phút nữa (lúc ${scheduledTime}, ngày ${vnDate}) đến giờ TẮT ${items.length} hệ thống dưới đây. Vui lòng chuẩn bị tắt hệ thống đúng lịch.`;
      actionHint = `Sau ${absMin} phút nữa hãy TẮT các hệ thống trong danh sách bên dưới.`;
    } else {
      subject = `[CMMS] [QUÁ GIỜ TẮT ${scheduledTime} +${absMin}p] Bạn đã tắt ${namePreview} chưa?`;
      title = `Nhắc lại: Đã quá giờ TẮT ${scheduledTime} (+${absMin} phút) — Bạn đã tắt chưa?`;
      badgeText = `QUÁ GIỜ TẮT ${absMin} PHÚT`;
      badgeColor = 'red';
      summaryMessage = `Đã quá giờ TẮT ${absMin} phút (lịch tắt lúc ${scheduledTime}, ngày ${vnDate}) đối với ${items.length} hệ thống bên dưới. Bạn đã tắt hệ thống chưa? Vui lòng kiểm tra lại ngay để tránh lãng phí điện năng.`;
      actionHint = `Xác nhận đã TẮT hoàn toàn các hệ thống bên dưới và cập nhật trạng thái trên phần mềm.`;
    }

    const metadata = items.map((it, idx) => ({
      label: `Hệ thống ${idx + 1}`,
      value: `${it.equipmentName}${it.groupName ? ` [${it.groupName}]` : ''} — Lịch: Bật ${it.turnOnTime || '—'} | Tắt ${it.turnOffTime || '—'}`,
    }));

    return {
      subject,
      title,
      badgeText,
      badgeColor,
      summaryMessage,
      metadata,
      notes: actionHint,
      actionText: 'Xem lịch Bật/Tắt trên CMMS',
      actionPath: '/utilities',
    };
  }

  // ─── ATTENDANCE SHIFT INTEGRATION (CHẤM CÔNG :3000) ─────────────────────────

  private getAttendanceIntegrationConfig() {
    return {
      apiBaseUrl: (
        process.env.DK_REQUEST_API_BASE_URL || 'http://localhost:3000/api/v1'
      ).replace(/\/+$/, ''),
      secret:
        process.env.EQUIPMENT_INTEGRATION_SECRET || 'dkpharma_req_cmms_sync_2026',
    };
  }

  async fetchOnDutyStaffFromAttendance(params: {
    date: string;
    time: string;
    department?: string;
  }): Promise<{
    available: boolean;
    staff: OnDutyStaffMember[];
    error?: string;
  }> {
    const { apiBaseUrl, secret } = this.getAttendanceIntegrationConfig();
    const dept = (params.department || 'Cơ Điện').trim();
    const url = `${apiBaseUrl}/integrations/equipment/on-duty-staff?date=${encodeURIComponent(
      params.date,
    )}&time=${encodeURIComponent(params.time)}&department=${encodeURIComponent(dept)}`;

    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          'x-integration-key': secret,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => res.statusText);
        return { available: false, staff: [], error: `HTTP ${res.status}: ${text}` };
      }
      const data: any = await res.json();
      const rawStaff: OnDutyStaffMember[] = Array.isArray(data?.staff) ? data.staff : [];

      // Enrich missing emails from CMMS User table by hrmId === employeeCode
      const missingCodes = rawStaff
        .filter((s) => !s.email || String(s.email).endsWith('@local.hrm'))
        .map((s) => String(s.employeeCode || '').trim())
        .filter(Boolean);

      if (missingCodes.length > 0 && this.prisma.user?.findMany) {
        const cmmsUsers = await this.prisma.user.findMany({
          where: {
            hrmId: { in: missingCodes },
            isActive: true,
            accessBlocked: false,
            mergedIntoId: null,
          },
          select: { hrmId: true, email: true },
        });
        const emailByHrmId = new Map(
          cmmsUsers
            .filter((u) => u.hrmId && u.email && !u.email.endsWith('@local.hrm'))
            .map((u) => [String(u.hrmId), String(u.email)]),
        );
        for (const member of rawStaff) {
          if (!member.email || member.email.endsWith('@local.hrm')) {
            const fallbackEmail = emailByHrmId.get(String(member.employeeCode || '').trim());
            if (fallbackEmail) member.email = fallbackEmail;
          }
        }
      }

      return { available: true, staff: rawStaff };
    } catch (err: any) {
      this.logger.warn(`[UTILITY-SCHED] Attendance on-duty lookup failed: ${err?.message}`);
      return { available: false, staff: [], error: err?.message || 'Lỗi kết nối Chấm công' };
    }
  }

  async resolveRecipientsForSlot(
    scheduleDate: string,
    scheduledTime: string,
    config: UtilityScheduleReminderConfig,
  ): Promise<{
    emails: string[];
    onDutyStaff: OnDutyStaffMember[];
    source: 'CUSTOM_ONLY' | 'ATTENDANCE_SHIFT' | 'ATTENDANCE_SHIFT_PLUS_CUSTOM' | 'FALLBACK_CUSTOM';
    shiftNote?: string;
  }> {
    if (config.recipientMode === 'CUSTOM_ONLY') {
      return {
        emails: parseEmailList(config.recipientEmails),
        onDutyStaff: [],
        source: 'CUSTOM_ONLY',
      };
    }

    const attRes = await this.fetchOnDutyStaffFromAttendance({
      date: scheduleDate,
      time: scheduledTime,
      department: config.attendanceDepartment,
    });

    const shiftEmails = parseEmailList(
      attRes.staff.map((s) => s.email).filter((e): e is string => Boolean(e)),
    );
    const shiftSummary =
      attRes.staff.length > 0
        ? `Ca trực Chấm công (${config.attendanceDepartment}): ${attRes.staff
            .map((s) => `${s.fullName}${s.shiftName ? ` [${s.shiftName}]` : ''}`)
            .join(', ')}`
        : undefined;

    if (config.recipientMode === 'ATTENDANCE_SHIFT_PLUS_CUSTOM') {
      const merged = parseEmailList([...shiftEmails, ...config.recipientEmails]);
      return {
        emails: merged,
        onDutyStaff: attRes.staff,
        source: shiftEmails.length > 0 ? 'ATTENDANCE_SHIFT_PLUS_CUSTOM' : 'FALLBACK_CUSTOM',
        shiftNote: shiftSummary,
      };
    }

    // ATTENDANCE_SHIFT
    if (shiftEmails.length > 0) {
      return {
        emails: shiftEmails,
        onDutyStaff: attRes.staff,
        source: 'ATTENDANCE_SHIFT',
        shiftNote: shiftSummary,
      };
    }

    if (config.fallbackToCustomWhenNoShift && config.recipientEmails.length > 0) {
      return {
        emails: parseEmailList(config.recipientEmails),
        onDutyStaff: [],
        source: 'FALLBACK_CUSTOM',
        shiftNote: `Không tìm thấy nhân sự trực ca lúc ${scheduledTime} trên Chấm công — gửi dự phòng về danh sách email cố định.`,
      };
    }

    return {
      emails: [],
      onDutyStaff: [],
      source: 'ATTENDANCE_SHIFT',
    };
  }

  async previewOnDutyForSlot(date?: string, time?: string) {
    const config = await this.getConfig();
    const vn = getVietnamDateParts();
    const targetDate =
      date && /^\d{4}-\d{2}-\d{2}$/.test(date.trim()) ? date.trim() : vn.dateStr;
    const targetTime =
      time && /^\d{1,2}:\d{2}$/.test(time.trim()) ? time.trim() : minutesToTime(vn.totalMinutes);

    const resolved = await this.resolveRecipientsForSlot(targetDate, targetTime, config);
    return {
      date: targetDate,
      time: targetTime,
      department: config.attendanceDepartment,
      recipientMode: config.recipientMode,
      ...resolved,
    };
  }

  async processDueReminders(now = new Date()): Promise<{
    checkedDate: string;
    currentTime: string;
    sentCount: number;
    skippedReason?: string;
  }> {
    const vn = getVietnamDateParts(now);
    const config = await this.getConfig();

    if (!config.enabled) {
      return {
        checkedDate: vn.dateStr,
        currentTime: minutesToTime(vn.totalMinutes),
        sentCount: 0,
        skippedReason: 'DISABLED',
      };
    }

    if (
      config.recipientMode === 'CUSTOM_ONLY' &&
      (!config.recipientEmails || config.recipientEmails.length === 0)
    ) {
      return {
        checkedDate: vn.dateStr,
        currentTime: minutesToTime(vn.totalMinutes),
        sentCount: 0,
        skippedReason: 'NO_RECIPIENTS',
      };
    }

    const entries = await this.prisma.utilityOperationScheduleEntry.findMany({
      where: { scheduleDate: vn.dateStr },
    });

    if (entries.length === 0) {
      return {
        checkedDate: vn.dateStr,
        currentTime: minutesToTime(vn.totalMinutes),
        sentCount: 0,
        skippedReason: 'NO_ENTRIES_TODAY',
      };
    }

    // Group entries by actionType + scheduledTime
    const grouped = new Map<
      string,
      {
        actionType: 'ON' | 'OFF';
        scheduledTime: string;
        items: typeof entries;
      }
    >();

    for (const e of entries) {
      if (e.turnOnTime) {
        const k = `ON|${e.turnOnTime}`;
        if (!grouped.has(k)) grouped.set(k, { actionType: 'ON', scheduledTime: e.turnOnTime, items: [] });
        grouped.get(k)!.items.push(e);
      }
      if (e.turnOffTime) {
        const k = `OFF|${e.turnOffTime}`;
        if (!grouped.has(k)) grouped.set(k, { actionType: 'OFF', scheduledTime: e.turnOffTime, items: [] });
        grouped.get(k)!.items.push(e);
      }
    }

    let sentCount = 0;

    for (const slot of grouped.values()) {
      const baseMin = timeToMinutes(slot.scheduledTime);
      const offsets = slot.actionType === 'ON' ? config.onOffsets : config.offOffsets;

      for (const offset of offsets) {
        const triggerMin = baseMin + offset;
        // Fire within a tight 2-minute window [triggerMin, triggerMin + 1] so a 60s interval never misses
        if (vn.totalMinutes < triggerMin || vn.totalMinutes > triggerMin + 1) {
          continue;
        }

        const dedupeKey = `${vn.dateStr}|${slot.actionType}|${slot.scheduledTime}|${offset}`;
        const alreadySent = await this.prisma.utilityScheduleReminderLog.findUnique({
          where: { dedupeKey },
          select: { id: true },
        });
        if (alreadySent) continue;

        const resolvedRecipients = await this.resolveRecipientsForSlot(
          vn.dateStr,
          slot.scheduledTime,
          config,
        );
        if (resolvedRecipients.emails.length === 0) {
          this.logger.warn(
            `[UTILITY-SCHED] No recipients resolved for ${vn.dateStr} ${slot.actionType} ${slot.scheduledTime} (mode=${config.recipientMode})`,
          );
          continue;
        }

        const emailPayload = this.buildReminderEmailContent({
          scheduleDate: vn.dateStr,
          actionType: slot.actionType,
          scheduledTime: slot.scheduledTime,
          offsetMinutes: offset,
          items: slot.items,
        });

        const recipientName =
          resolvedRecipients.onDutyStaff.length > 0
            ? resolvedRecipients.onDutyStaff.map((s) => s.fullName).join(', ')
            : 'Nhân viên vận hành Cơ Điện';

        const notesWithShift = resolvedRecipients.shiftNote
          ? `${emailPayload.notes}\n${resolvedRecipients.shiftNote}`
          : emailPayload.notes;

        const delivery = await this.mailService.sendDkPharmaEmailDetailed({
          to: resolvedRecipients.emails,
          recipientName,
          subject: emailPayload.subject,
          title: emailPayload.title,
          badgeText: emailPayload.badgeText,
          badgeColor: emailPayload.badgeColor,
          summaryMessage: emailPayload.summaryMessage,
          metadata: emailPayload.metadata,
          notes: notesWithShift,
          actionText: emailPayload.actionText,
          actionPath: emailPayload.actionPath,
        });

        const logStatus = delivery.success
          ? 'SENT'
          : delivery.simulated
            ? 'SIMULATED'
            : 'FAILED';

        await this.prisma.utilityScheduleReminderLog.create({
          data: {
            dedupeKey,
            scheduleDate: vn.dateStr,
            actionType: slot.actionType,
            scheduledTime: slot.scheduledTime,
            offsetMinutes: offset,
            equipmentCount: slot.items.length,
            equipmentNamesJson: JSON.stringify(slot.items.map((i) => i.equipmentName)),
            recipientsJson: JSON.stringify(resolvedRecipients.emails),
            status: logStatus,
            errorMessage: delivery.success ? null : delivery.message,
          },
        });

        sentCount++;
      }
    }

    return {
      checkedDate: vn.dateStr,
      currentTime: minutesToTime(vn.totalMinutes),
      sentCount,
    };
  }

  async testSendReminder(dto: TestSendUtilityScheduleDto) {
    const config = await this.getConfig();
    const vn = getVietnamDateParts();
    const targetDate =
      dto.date && /^\d{4}-\d{2}-\d{2}$/.test(dto.date.trim())
        ? dto.date.trim()
        : vn.dateStr;
    const actionType: 'ON' | 'OFF' = dto.actionType || 'ON';
    const offsetMinutes =
      dto.offsetMinutes !== undefined ? dto.offsetMinutes : actionType === 'ON' ? -10 : -5;

    const entries = await this.prisma.utilityOperationScheduleEntry.findMany({
      where: { scheduleDate: targetDate },
      orderBy: [{ turnOnTime: 'asc' }, { equipmentName: 'asc' }],
    });

    const filteredByAction = entries.filter((e) =>
      actionType === 'ON' ? Boolean(e.turnOnTime) : Boolean(e.turnOffTime),
    );

    const chosenTime =
      dto.scheduledTime ||
      (actionType === 'ON'
        ? filteredByAction[0]?.turnOnTime
        : filteredByAction[0]?.turnOffTime) ||
      (actionType === 'ON' ? '08:00' : '17:00');

    let recipients: string[] = [];
    if (dto.overrideEmail?.trim()) {
      recipients = parseEmailList(dto.overrideEmail);
    } else {
      const resolved = await this.resolveRecipientsForSlot(targetDate, chosenTime, config);
      recipients = resolved.emails;
    }

    if (recipients.length === 0) {
      throw new BadRequestException(
        'Chưa có email người nhận (không tìm thấy nhân sự trực ca trên Chấm công và chưa có email cố định). Vui lòng kiểm tra Cài đặt hoặc điền email gửi thử.',
      );
    }

    const slotItems = filteredByAction.filter((e) =>
      actionType === 'ON' ? e.turnOnTime === chosenTime : e.turnOffTime === chosenTime,
    );

    const itemsToSend =
      slotItems.length > 0
        ? slotItems
        : [
            {
              equipmentName: 'HVAC 6 (Mẫu kiểm thử — ngày chọn chưa có lịch)',
              groupName: 'Hệ thống phụ trợ',
              turnOnTime: actionType === 'ON' ? chosenTime : '08:00',
              turnOffTime: actionType === 'OFF' ? chosenTime : '17:00',
            },
          ];

    const emailPayload = this.buildReminderEmailContent({
      scheduleDate: targetDate,
      actionType,
      scheduledTime: chosenTime,
      offsetMinutes,
      items: itemsToSend,
    });

    const delivery = await this.mailService.sendDkPharmaEmailDetailed({
      to: recipients,
      recipientName: 'Nhân viên vận hành Cơ Điện (Email kiểm thử)',
      subject: `[TEST] ${emailPayload.subject}`,
      title: emailPayload.title,
      badgeText: emailPayload.badgeText,
      badgeColor: emailPayload.badgeColor,
      summaryMessage: emailPayload.summaryMessage,
      metadata: emailPayload.metadata,
      notes: emailPayload.notes,
      actionText: emailPayload.actionText,
      actionPath: emailPayload.actionPath,
      bypassTestRedirect: Boolean(dto.overrideEmail?.trim()),
    });

    return {
      ...delivery,
      recipients,
      scheduledTime: chosenTime,
      equipmentCount: itemsToSend.length,
    };
  }
}
