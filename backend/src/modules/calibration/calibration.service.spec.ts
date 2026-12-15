import { CalibrationService } from './calibration.service';

describe('CalibrationService', () => {
  let service: CalibrationService;
  let prisma: any;
  let notificationsGateway: any;

  const actor = { id: 'user-1', name: 'Admin', role: 'ADMIN' };

  beforeEach(() => {
    prisma = {
      calibrationAsset: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        count: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      calibrationRecord: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      equipment: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      attachment: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      workflowHistory: {
        create: jest.fn().mockResolvedValue({}),
        findMany: jest.fn().mockResolvedValue([]),
      },
      notification: {
        create: jest.fn().mockResolvedValue({ id: 'notif-1' }),
      },
      $transaction: jest.fn((fn: any) => fn(prisma)),
    };

    notificationsGateway = {
      broadcastDataChange: jest.fn(),
      emitToAll: jest.fn(),
      emitToDepartment: jest.fn(),
      broadcastNotification: jest.fn(),
    };

    service = new CalibrationService(prisma, notificationsGateway);
  });

  afterEach(() => {
    service.onModuleDestroy();
  });

  it('creates an asset with internalCode = null and auto-generates KD-0001', async () => {
    prisma.calibrationAsset.findMany.mockResolvedValue([]);
    prisma.calibrationAsset.create.mockImplementation(({ data }: any) =>
      Promise.resolve({ id: 'asset-1', ...data }),
    );

    const result = await service.create(
      {
        name: 'Đồng hồ chênh áp phòng nén viên',
        department: 'Xưởng TPBVSK',
        indicator: 'Đồng hồ áp suất',
        internalCode: null,
      },
      actor,
    );

    expect(result.code).toBe('KD-0001');
    expect(result.internalCode).toBeNull();
    expect(result.measurementGroup).toBe('PRESSURE');
    expect(prisma.calibrationAsset.create).toHaveBeenCalledTimes(1);
    expect(notificationsGateway.broadcastDataChange).toHaveBeenCalledWith(
      expect.objectContaining({ entity: 'CALIBRATION_ASSET', action: 'CREATED' }),
    );
  });

  it('createRecord with PASS updates lastCalibrationDate, nextDueDate and transitions SENT_TO_PARTNER -> ACTIVE', async () => {
    const rec = {
      id: 'rec-1',
      assetId: 'asset-1',
      calibrationDate: new Date('2026-12-01'),
      nextDueDate: new Date('2027-12-01'),
      partnerName: 'Quatest 1',
      result: 'PASS',
    };
    prisma.calibrationAsset.findFirst.mockResolvedValue({
      id: 'asset-1',
      code: 'KD-0001',
      name: 'Cân 5kg',
      calibrationType: 'CALIBRATION',
      cycleMonths: 12,
      status: 'SENT_TO_PARTNER',
      defaultPartner: null,
      version: 1,
    });
    prisma.calibrationAsset.findUnique.mockResolvedValue({
      cycleMonths: 12,
      status: 'SENT_TO_PARTNER',
    });
    prisma.calibrationRecord.create.mockResolvedValue(rec);
    prisma.calibrationRecord.findFirst.mockResolvedValue(rec);
    prisma.calibrationAsset.update.mockResolvedValue({
      id: 'asset-1',
      status: 'ACTIVE',
    });

    const created = await service.createRecord(
      'asset-1',
      {
        calibrationDate: '2026-12-01',
        nextDueDate: '2027-12-01',
        partnerName: 'Quatest 1',
        certificateNumber: 'GCN-2026-001',
        result: 'PASS',
      },
      actor,
    );

    expect(created.id).toBe('rec-1');
    expect(prisma.calibrationAsset.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'asset-1' },
        data: expect.objectContaining({
          status: 'ACTIVE',
          lastNotifiedStage: null,
          defaultPartner: 'Quatest 1',
        }),
      }),
    );
  });

  it('deleteRecord recalculates asset dates from remaining latest record', async () => {
    prisma.calibrationRecord.findUnique.mockResolvedValue({
      id: 'rec-2',
      assetId: 'asset-1',
      partnerName: 'Quatest 1',
    });
    prisma.calibrationRecord.delete.mockResolvedValue({ id: 'rec-2' });
    prisma.calibrationRecord.findFirst.mockResolvedValue({
      id: 'rec-1',
      calibrationDate: new Date('2025-12-01'),
      nextDueDate: new Date('2026-12-01'),
      partnerName: 'VMI',
    });
    prisma.calibrationAsset.findUnique.mockResolvedValue({
      cycleMonths: 12,
      status: 'ACTIVE',
    });
    prisma.calibrationAsset.update.mockResolvedValue({});

    const res = await service.deleteRecord('rec-2', actor);

    expect(res.deleted).toBe(true);
    expect(prisma.calibrationAsset.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'asset-1' },
        data: expect.objectContaining({
          lastCalibrationDate: new Date('2025-12-01'),
          nextDueDate: new Date('2026-12-01'),
        }),
      }),
    );
  });

  it('importBulk fills down merged department cells, infers measurementGroup (including typo Đầu giò nhiệt), links equipment by oldCode prefix, and skips duplicates', async () => {
    prisma.equipment.findMany.mockResolvedValue([
      { id: 'eq-1', code: 'EQ-0010', oldCode: 'TBSX010' },
    ]);
    prisma.calibrationAsset.findMany.mockResolvedValue([
      { id: 'existing-1', code: 'KD-0001', internalCode: 'EXISTING-01' },
    ]);

    const createdPayloads: any[] = [];
    prisma.calibrationAsset.create.mockImplementation(({ data }: any) => {
      createdPayloads.push(data);
      return Promise.resolve({ id: `new-${createdPayloads.length}`, ...data });
    });

    const summary = await service.importBulk(
      {
        duplicateMode: 'skip',
        rows: [
          {
            department: 'Xưởng TPBVSK',
            name: 'Cảm biến nhiệt máy ép vỉ',
            internalCode: 'TBSX010.03',
            indicator: 'Đầu giò nhiệt',
            lastCalibrationDate: '12/10/2025',
            nextDueDate: '12/10/2026',
            location: 'Phòng ép vỉ',
          },
          {
            department: '',
            name: 'Đồng hồ áp suất không mã',
            internalCode: '',
            indicator: 'Áp suất',
            notes: 'Bổ sung mã',
          },
          {
            department: 'Cơ điện',
            name: 'Thiết bị trùng mã',
            internalCode: 'EXISTING-01',
            indicator: 'Khối lượng',
          },
        ],
      },
      actor,
    );

    expect(summary.created).toBe(2);
    expect(summary.skipped).toBe(1);
    expect(createdPayloads[0].code).toBe('KD-0002');
    expect(createdPayloads[0].measurementGroup).toBe('TEMP_HUMIDITY');
    expect(createdPayloads[0].indicator).toBe('Đầu dò nhiệt');
    expect(createdPayloads[0].linkedEquipmentId).toBe('eq-1');

    expect(createdPayloads[1].code).toBe('KD-0003');
    expect(createdPayloads[1].department).toBe('Xưởng TPBVSK');
    expect(createdPayloads[1].internalCode).toBeNull();
    expect(createdPayloads[1].measurementGroup).toBe('PRESSURE');
  });

  it('scanAndNotifyDue sends notification once per stage and avoids duplicate spam', async () => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 2);
    const in5Days = new Date();
    in5Days.setDate(in5Days.getDate() + 5);

    prisma.calibrationAsset.findMany.mockResolvedValue([
      {
        id: 'a-overdue',
        code: 'KD-0001',
        name: 'Đồng hồ áp suất A',
        department: 'Cơ điện',
        nextDueDate: yesterday,
        lastNotifiedStage: null,
      },
      {
        id: 'a-already-notified',
        code: 'KD-0002',
        name: 'Cân B',
        department: 'ĐBCL',
        nextDueDate: yesterday,
        lastNotifiedStage: 'OVERDUE',
      },
      {
        id: 'a-due7',
        code: 'KD-0003',
        name: 'Nhiệt kế C',
        department: 'KHKV',
        nextDueDate: in5Days,
        lastNotifiedStage: '30D',
      },
    ]);

    prisma.calibrationAsset.update.mockResolvedValue({});

    const res = await service.scanAndNotifyDue();

    expect(res.notified).toBe(2);
    expect(prisma.notification.create).toHaveBeenCalledTimes(2);
    expect(prisma.calibrationAsset.update).toHaveBeenCalledTimes(2);
  });
});
