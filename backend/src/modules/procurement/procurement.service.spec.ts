import { ProcurementService } from './procurement.service';

describe('ProcurementService', () => {
  let service: ProcurementService;
  let prisma: any;
  let notificationsGateway: any;

  const actor = { id: 'user-1', name: 'Lê Hoàng Cương', hrmId: '0947', role: 'ADMIN' };

  beforeEach(() => {
    prisma = {
      equipmentProcurementCase: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        count: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      equipmentProcurementItem: {
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      equipmentHandoverRecord: {
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn(),
      },
      equipment: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      inventoryItem: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      inventoryReceipt: {
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn(),
      },
      inventoryReceiptItem: {
        create: jest.fn(),
      },
      inventoryTransaction: {
        create: jest.fn(),
      },
      attachment: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      workflowHistory: {
        create: jest.fn().mockResolvedValue({}),
      },
      notification: {
        create: jest.fn().mockResolvedValue({ id: 'n-1' }),
      },
      $transaction: jest.fn((fn: any) => fn(prisma)),
    };

    notificationsGateway = {
      broadcastDataChange: jest.fn(),
    };

    service = new ProcurementService(prisma, notificationsGateway);
    jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ ok: true }),
      json: async () => ({ ok: true }),
    } as any);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('ingests PURCHASE_REQUEST_APPROVED webhook and generates PROC-YYYY-0001', async () => {
    prisma.equipmentProcurementCase.findUnique.mockResolvedValue(null);
    prisma.equipmentProcurementCase.create.mockImplementation(({ data }: any) =>
      Promise.resolve({ id: 'case-1', ...data, items: data.items.create }),
    );

    const res: any = await service.handleRequestWebhook({
      event: 'PURCHASE_REQUEST_APPROVED',
      sourceRequestId: 1042,
      prCode: 'PR-2026-0042',
      purchaseCategory: 'NEW_EQUIPMENT',
      title: 'Đề nghị mua Máy dập viên xoay tròn 16 chày',
      departmentName: 'Phòng Kỹ thuật',
      requesterCode: '0947',
      requesterName: 'Lê Hoàng Cương',
      estimatedTotal: 250000000,
      items: [
        {
          lineNo: 1,
          itemName: 'Máy dập viên xoay tròn ZP-17',
          unit: 'Máy',
          quantity: 1,
          estimatedUnitPrice: 250000000,
          suggestedVendor: 'Công ty Thiết bị Dược ABC',
        },
      ],
    });

    expect(res.ok).toBe(true);
    expect(res.action).toBe('CREATED');
    expect(res.case.code).toMatch(/^PROC-\d{4}-0001$/);
    expect(res.case.vendorName).toBe('Công ty Thiết bị Dược ABC');
    expect(notificationsGateway.broadcastDataChange).toHaveBeenCalledWith(
      expect.objectContaining({ entity: 'PROCUREMENT_CASE', action: 'CREATED' }),
    );
  });

  it('handoverCase for NEW_EQUIPMENT auto-creates Equipment EQ-0001 and updates status to HANDED_OVER', async () => {
    prisma.equipmentProcurementCase.findFirst.mockResolvedValue({
      id: 'case-1',
      code: 'PROC-2026-0001',
      sourceRequestId: 1042,
      prCode: 'PR-2026-0042',
      purchaseCategory: 'NEW_EQUIPMENT',
      title: 'Mua máy dập viên',
      departmentName: 'Phòng Kỹ thuật',
      status: 'DELIVERED',
      estimatedTotal: 250000000,
      actualTotal: null,
      items: [
        {
          id: 'item-1',
          lineNo: 1,
          itemName: 'Máy dập viên ZP-17',
          quantity: 1,
          estimatedUnitPrice: 250000000,
          actualUnitPrice: null,
          specification: '16 chày, inox 316L',
        },
      ],
      handovers: [],
    });

    prisma.equipment.create.mockImplementation(({ data }: any) =>
      Promise.resolve({ id: 'eq-new-1', ...data }),
    );
    prisma.equipmentHandoverRecord.create.mockImplementation(({ data }: any) =>
      Promise.resolve({ id: 'ho-1', ...data }),
    );
    prisma.equipmentProcurementCase.update.mockResolvedValue({
      id: 'case-1',
      status: 'HANDED_OVER',
    });

    const res = await service.handoverCase(
      'case-1',
      {
        locationName: 'Xưởng TPBVSK',
        warrantyMonths: 24,
        receivedByName: 'Nguyễn Văn A',
        items: [{ itemId: 'item-1', serialNumber: 'SN-ZP17-01', actualUnitPrice: 245000000 }],
      },
      actor,
    );

    expect(res.createdEquipmentCodes).toEqual(['EQ-0001']);
    expect(prisma.equipment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          code: 'EQ-0001',
          serialNumber: 'SN-ZP17-01',
          warrantyPeriod: '24 tháng',
        }),
      }),
    );
  });

  it('handoverCase for SPARE_PART auto-creates InventoryReceipt and increments stock', async () => {
    prisma.equipmentProcurementCase.findFirst.mockResolvedValue({
      id: 'case-2',
      code: 'PROC-2026-0002',
      sourceRequestId: 1043,
      prCode: 'PR-2026-0043',
      purchaseCategory: 'SPARE_PART',
      title: 'Mua vòng bi SKF',
      departmentName: 'Cơ điện',
      status: 'DELIVERED',
      estimatedTotal: 2000000,
      actualTotal: null,
      vendorName: 'NCC Vòng bi',
      items: [
        {
          id: 'item-2',
          lineNo: 1,
          itemName: 'Vòng bi SKF 6205',
          unit: 'Cái',
          quantity: 10,
          estimatedUnitPrice: 200000,
        },
      ],
      handovers: [],
    });

    prisma.inventoryItem.create.mockResolvedValue({ id: 'inv-1', itemCode: 'VT-0001', quantity: 0, version: 1 });
    prisma.inventoryItem.findUnique.mockResolvedValue({ quantity: 0, version: 1 });
    prisma.inventoryReceipt.create.mockImplementation(({ data }: any) =>
      Promise.resolve({ id: 'rcpt-1', ...data }),
    );
    prisma.equipmentHandoverRecord.create.mockImplementation(({ data }: any) =>
      Promise.resolve({ id: 'ho-2', ...data }),
    );
    prisma.equipmentProcurementCase.update.mockResolvedValue({
      id: 'case-2',
      status: 'HANDED_OVER',
    });

    const res = await service.handoverCase('case-2', { locationName: 'Kho Cơ điện' }, actor);

    expect(res.inventoryReceiptCode).toMatch(/^PN-\d{8}-001$/);
    expect(prisma.inventoryItem.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'inv-1' },
        data: expect.objectContaining({ quantity: 10 }),
      }),
    );
    expect(prisma.inventoryTransaction.create).toHaveBeenCalledTimes(1);
  });

  it('handles PAYMENT_APPROVED webhook and transitions case to PAID', async () => {
    prisma.equipmentProcurementCase.findFirst.mockResolvedValue({
      id: 'case-1',
      code: 'PROC-2026-0001',
      prCode: 'PR-2026-0042',
      title: 'Mua máy dập viên',
      status: 'PAYMENT_REQUESTED',
      paymentStatus: 'PAYMENT_REQUESTED',
      actualTotal: 245000000,
    });
    prisma.equipmentProcurementCase.update.mockResolvedValue({
      id: 'case-1',
      status: 'PAID',
      paymentStatus: 'PAID',
    });

    const res: any = await service.handleRequestWebhook({
      event: 'PAYMENT_APPROVED',
      parentRequestId: 1042,
      financialRequestId: 1089,
      requestCode: 'TT-2026-0089',
      amount: 245000000,
    });

    expect(res.ok).toBe(true);
    expect(res.matched).toBe(true);
    expect(res.status).toBe('PAID');
  });
});
