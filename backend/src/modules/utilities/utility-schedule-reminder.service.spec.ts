import * as fs from 'fs';
import {
  UtilityScheduleReminderService,
  UTILITY_SCHEDULE_CONFIG_KEY,
  extractCanonicalEquipmentKey,
} from './utility-schedule-reminder.service';

describe('UtilityScheduleReminderService', () => {
  let service: UtilityScheduleReminderService;
  let prisma: any;
  let mailService: any;
  let settingsMap: Map<string, string>;
  let sentLogs: Map<string, any>;

  beforeEach(() => {
    settingsMap = new Map<string, string>();
    sentLogs = new Map<string, any>();

    prisma = {
      systemSetting: {
        findUnique: jest.fn(({ where }: any) => {
          const val = settingsMap.get(where.key);
          return Promise.resolve(val !== undefined ? { key: where.key, value: val } : null);
        }),
        upsert: jest.fn(({ where, update, create }: any) => {
          const val = settingsMap.has(where.key) ? update.value : create.value;
          settingsMap.set(where.key, val);
          return Promise.resolve({ key: where.key, value: val });
        }),
      },
      utilityOperationScheduleEntry: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        createMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      utilityPoint: {
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn().mockResolvedValue(null),
      },
      utilitySchedulePointMapping: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      utilityScheduleAnomalyLog: {
        findUnique: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn(({ data }: any) => Promise.resolve({ id: 'anom-1', ...data })),
      },
      notification: {
        create: jest.fn().mockResolvedValue({ id: 'notif-1' }),
      },
      utilityScheduleReminderLog: {
        findUnique: jest.fn(({ where }: any) =>
          Promise.resolve(sentLogs.get(where.dedupeKey) || null),
        ),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn(({ data }: any) => {
          sentLogs.set(data.dedupeKey, data);
          return Promise.resolve({ id: `log-${sentLogs.size}`, ...data });
        }),
      },
      $transaction: jest.fn((fn: any) => fn(prisma)),
    };

    mailService = {
      sendDkPharmaEmailDetailed: jest.fn().mockResolvedValue({
        success: true,
        simulated: false,
        message: 'Sent',
      }),
    };

    service = new UtilityScheduleReminderService(prisma, mailService);
  });

  afterEach(() => {
    service.onModuleDestroy();
  });

  it('parses Google Sheet CSV accurately (month/year, quoted cells, and day 22 entries)', () => {
    const sampleCsv = [
      ',,,,,,',
      'tháng 12 năm 2026,,KẾ HOẠCH SỬ DỤNG ĐIỀU HÒA,,,,',
      ',,"PHÂN XƯỞNG 2,4",,,,',
      'STT,Tên hệ thống phụ trợ và thiết bị,1,,2,,',
      ',,Bật,Tắt,Bật,Tắt,',
      ',Hệ thống phụ trợ,,,,,',
      '1,HVAC 6 (siro dược liệu),06:00,21:00,08:00,17:00,',
      '2,"HVAC 7, pha chế rắn",08:00,17:00,,,',
    ].join('\n');

    const parsed = service.parseScheduleCsv(sampleCsv);
    expect(parsed.sheetMonth).toBe(12);
    expect(parsed.sheetYear).toBe(2026);
    expect(parsed.entries).toHaveLength(3);
    expect(parsed.entries[0]).toEqual({
      scheduleDate: '2026-12-01',
      groupName: 'Hệ thống phụ trợ',
      equipmentName: 'HVAC 6 (siro dược liệu)',
      turnOnTime: '06:00',
      turnOffTime: '21:00',
    });
    expect(parsed.entries[2].equipmentName).toBe('HVAC 7, pha chế rắn');
  });

  it('sends ON reminder at -10m only for systems due at that exact slot and to dedicated recipients', async () => {
    settingsMap.set(
      UTILITY_SCHEDULE_CONFIG_KEY,
      JSON.stringify({
        enabled: true,
        recipientEmails: ['vinhvit1991@gmail.com', 'dutingkai83@gmail.com'],
        onOffsets: [-10, -5],
        offOffsets: [-5, 5],
      }),
    );

    prisma.utilityOperationScheduleEntry.findMany.mockResolvedValue([
      {
        id: 'e1',
        scheduleDate: '2026-12-22',
        groupName: 'Hệ thống phụ trợ',
        equipmentName: 'HVAC 6 (siro dược liệu)',
        turnOnTime: '06:00',
        turnOffTime: '21:00',
      },
      {
        id: 'e2',
        scheduleDate: '2026-12-22',
        groupName: 'Hệ thống phụ trợ',
        equipmentName: 'HVAC 7 (pha chế rắn)',
        turnOnTime: '08:00',
        turnOffTime: '17:00',
      },
    ]);

    // 05:50 VN = 2026-12-21T22:50:00Z -> exactly -10m before 06:00
    const at0550Vn = new Date('2026-12-21T22:50:00.000Z');
    const first = await service.processDueReminders(at0550Vn);
    expect(first.sentCount).toBe(1);
    expect(mailService.sendDkPharmaEmailDetailed).toHaveBeenCalledTimes(1);
    const callArg = mailService.sendDkPharmaEmailDetailed.mock.calls[0][0];
    expect(callArg.to).toEqual(['vinhvit1991@gmail.com', 'dutingkai83@gmail.com']);
    expect(callArg.subject).toContain('BẬT 06:00 - Còn 10p');
    expect(callArg.subject).toContain('HVAC 6 (siro dược liệu)');
    expect(callArg.subject).not.toContain('HVAC 7');

    // Re-running same minute must NOT send duplicate
    const duplicate = await service.processDueReminders(at0550Vn);
    expect(duplicate.sentCount).toBe(0);
    expect(mailService.sendDkPharmaEmailDetailed).toHaveBeenCalledTimes(1);
  });

  it('sends OFF reminder at -5m ("sau 5 phút hãy tắt") and +5m ("đã quá giờ tắt, bạn đã tắt chưa")', async () => {
    settingsMap.set(
      UTILITY_SCHEDULE_CONFIG_KEY,
      JSON.stringify({
        enabled: true,
        recipientEmails: ['operator@dkpharma.vn'],
        onOffsets: [-10, -5],
        offOffsets: [-5, 5],
      }),
    );

    prisma.utilityOperationScheduleEntry.findMany.mockResolvedValue([
      {
        id: 'e2',
        scheduleDate: '2026-12-22',
        groupName: 'Hệ thống phụ trợ',
        equipmentName: 'HVAC 7 (pha chế rắn)',
        turnOnTime: '08:00',
        turnOffTime: '17:00',
      },
    ]);

    // 16:55 VN = 2026-12-22T09:55:00Z (-5m before 17:00)
    const beforeOff = await service.processDueReminders(new Date('2026-12-22T09:55:00.000Z'));
    expect(beforeOff.sentCount).toBe(1);
    expect(mailService.sendDkPharmaEmailDetailed.mock.calls[0][0].subject).toContain(
      'TẮT 17:00 - Sau 5p hãy tắt',
    );

    // 17:05 VN = 2026-12-22T10:05:00Z (+5m after 17:00)
    const afterOff = await service.processDueReminders(new Date('2026-12-22T10:05:00.000Z'));
    expect(afterOff.sentCount).toBe(1);
    expect(mailService.sendDkPharmaEmailDetailed.mock.calls[1][0].subject).toContain(
      'QUÁ GIỜ TẮT 17:00 +5p',
    );
  });

  it('skips sending when dedicated recipientEmails list is empty', async () => {
    settingsMap.set(
      UTILITY_SCHEDULE_CONFIG_KEY,
      JSON.stringify({ enabled: true, recipientEmails: [] }),
    );
    const res = await service.processDueReminders(new Date('2026-12-21T22:50:00.000Z'));
    expect(res.sentCount).toBe(0);
    expect(res.skippedReason).toBe('NO_RECIPIENTS');
    expect(mailService.sendDkPharmaEmailDetailed).not.toHaveBeenCalled();
  });

  it('parses the real downloaded Google Sheet CSV if present in scratch', () => {
    const scratchPath =
      'C:\\Users\\Admin\\.gemini\\antigravity\\brain\\d65237d1-c057-4fee-a651-bdeb0fcc966b\\scratch\\startup_schedule.csv';
    if (!fs.existsSync(scratchPath)) return;
    const csv = fs.readFileSync(scratchPath, 'utf8');
    const parsed = service.parseScheduleCsv(csv);
    const dec22 = parsed.entries.filter((e) => e.scheduleDate === '2026-12-22');
    expect(parsed.sheetMonth).toBe(12);
    expect(parsed.sheetYear).toBe(2026);
    expect(dec22).toHaveLength(7);
  });

  it('resolves on-duty shift staff from Attendance API in ATTENDANCE_SHIFT mode and sends only to them', async () => {
    settingsMap.set(
      UTILITY_SCHEDULE_CONFIG_KEY,
      JSON.stringify({
        enabled: true,
        recipientMode: 'ATTENDANCE_SHIFT',
        attendanceDepartment: 'Cơ Điện',
        recipientEmails: ['fallback@dkpharma.vn'],
        fallbackToCustomWhenNoShift: true,
        onOffsets: [-10, -5],
        offOffsets: [-5, 5],
      }),
    );

    prisma.utilityOperationScheduleEntry.findMany.mockResolvedValue([
      {
        id: 'e1',
        scheduleDate: '2026-12-23',
        groupName: 'Hệ thống phụ trợ',
        equipmentName: 'HVAC 6 (siro dược liệu)',
        turnOnTime: '06:00',
        turnOffTime: '21:00',
      },
    ]);

    const fetchSpy = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        date: '2026-12-23',
        time: '06:00',
        department: 'Cơ Điện',
        total: 1,
        staff: [
          {
            employeeCode: '1174',
            fullName: 'Hoàng Lê Vinh',
            email: 'vinhvit1991@gmail.com',
            shiftName: 'Ca 1 (06:00 - 14:00)',
          },
        ],
      }),
    } as any);

    // 05:50 VN = 2026-12-22T22:50:00Z
    const res = await service.processDueReminders(new Date('2026-12-22T22:50:00.000Z'));
    expect(res.sentCount).toBe(1);
    const callArg = mailService.sendDkPharmaEmailDetailed.mock.calls[0][0];
    expect(callArg.to).toEqual(['vinhvit1991@gmail.com']);
    expect(callArg.recipientName).toContain('Hoàng Lê Vinh');
    expect(callArg.notes).toContain('Ca 1 (06:00 - 14:00)');

    fetchSpy.mockRestore();
  });

  it('normalizes canonical equipment keys and merges Table 2 (Đăng ký thêm giờ) into turnOffTime', () => {
    expect(extractCanonicalEquipmentKey('HVAC 04- Siro Thuốc')).toBe('hvac 4');
    expect(extractCanonicalEquipmentKey('HVAC 4')).toBe('hvac 4');
    expect(extractCanonicalEquipmentKey('HVAC 6 - siro dược liệu')).toBe('hvac 6');

    const twoTableCsv = [
      'tháng 12 năm 2026,,KẾ HOẠCH SỬ DỤNG ĐIỀU HÒA,,',
      'STT,Tên hệ thống phụ trợ và thiết bị,1,,',
      ',,Bật,Tắt,',
      ',Hệ thống phụ trợ,,,',
      '1,HVAC 6 - siro dược liệu,08:00,17:00,',
      'Đăng ký thêm giờ,,,,',
      'STT,Tên hệ thống phụ trợ và thiết bị,1,,',
      ',,Bật,Tắt,',
      '1,HVAC 6 - siro dược liệu,,2,',
    ].join('\n');

    const parsed = service.parseScheduleCsv(twoTableCsv);
    expect(parsed.entries).toHaveLength(1);
    expect(parsed.entries[0].turnOnTime).toBe('08:00');
    expect(parsed.entries[0].turnOffTime).toBe('19:00');
  });

  it('detects UNSCHEDULED_ON, WRONG_TIME_ON, EARLY_OFF and records reverse alert email', async () => {
    settingsMap.set(
      UTILITY_SCHEDULE_CONFIG_KEY,
      JSON.stringify({
        enabled: true,
        enableMismatchAlert: true,
        earlyOnGraceMinutes: 20,
        earlyOffGraceMinutes: 15,
        anomalyAlertEmails: ['manager@dkpharma.vn'],
        recipientMode: 'CUSTOM_ONLY',
        recipientEmails: ['operator@dkpharma.vn'],
      }),
    );

    prisma.utilityPoint.findUnique.mockResolvedValue({
      id: 'pt-6',
      code: 'PT-06',
      name: 'HVAC 6',
      type: 'SYSTEM_AUX',
    });

    // Case 1: Scheduled 14:00-21:00, operator turns ON at 06:05 VN -> WRONG_TIME_ON
    prisma.utilityOperationScheduleEntry.findMany.mockResolvedValue([
      {
        id: 'e1',
        scheduleDate: '2026-12-24',
        equipmentName: 'HVAC 6 - siro dược liệu',
        turnOnTime: '14:00',
        turnOffTime: '21:00',
      },
    ]);
    const wrongTimeCheck = await service.checkActionAgainstSchedule(
      'pt-6',
      'RUNNING',
      new Date('2026-12-23T23:05:00.000Z'), // 06:05 VN
    );
    expect(wrongTimeCheck.isMismatch).toBe(true);
    expect(wrongTimeCheck.anomalyType).toBe('WRONG_TIME_ON');

    // Case 2: Turning OFF at 17:00 VN when schedule ends 21:00 -> EARLY_OFF
    const earlyOffCheck = await service.checkActionAgainstSchedule(
      'pt-6',
      'OFF',
      new Date('2026-12-24T10:00:00.000Z'), // 17:00 VN
    );
    expect(earlyOffCheck.isMismatch).toBe(true);
    expect(earlyOffCheck.anomalyType).toBe('EARLY_OFF');

    // Case 3: Reverse alert records log & emails both manager + operator
    const recorded = await service.evaluateAndRecordActionAnomaly(
      'pt-6',
      'RUNNING',
      { id: 'u1', name: 'Hoàng Lê Vinh' },
      'Chạy thử bảo trì',
      new Date('2026-12-23T23:05:00.000Z'),
    );
    expect(recorded).toBeTruthy();
    expect(prisma.utilityScheduleAnomalyLog.create).toHaveBeenCalledTimes(1);
    expect(mailService.sendDkPharmaEmailDetailed).toHaveBeenCalledWith(
      expect.objectContaining({
        to: ['manager@dkpharma.vn', 'operator@dkpharma.vn'],
        badgeText: 'CẢNH BÁO LỆCH LỊCH',
      }),
    );
  });
});
