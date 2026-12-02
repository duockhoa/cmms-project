import { BadRequestException } from '@nestjs/common';
import { UtilitiesService } from './utilities.service';
import { PrismaService } from '../../prisma/prisma.service';

function createUtilitiesMock(initialPoints: any[], initialReadings: any[]) {
  const points = new Map<string, any>(initialPoints.map((p) => [p.id, { ...p }]));
  const readings = new Map<string, any>(initialReadings.map((r) => [r.id, { ...r }]));

  const matchReadingWhere = (r: any, where: any = {}) => {
    if (where.pointId !== undefined && r.pointId !== where.pointId) return false;
    if (where.isVoided !== undefined && Boolean(r.isVoided) !== where.isVoided) return false;
    if (where.recordedAt) {
      const t = new Date(r.recordedAt).getTime();
      if (where.recordedAt.lt && !(t < new Date(where.recordedAt.lt).getTime())) return false;
      if (where.recordedAt.lte && !(t <= new Date(where.recordedAt.lte).getTime())) return false;
      if (where.recordedAt.gt && !(t > new Date(where.recordedAt.gt).getTime())) return false;
      if (where.recordedAt.gte && !(t >= new Date(where.recordedAt.gte).getTime())) return false;
    }
    return true;
  };

  const sortReadings = (list: any[], orderBy: any) => {
    const orders = Array.isArray(orderBy) ? orderBy : orderBy ? [orderBy] : [];
    return [...list].sort((a, b) => {
      for (const o of orders) {
        const [field, dir] = Object.entries(o)[0] as [string, string];
        const av = a[field] instanceof Date ? a[field].getTime() : a[field];
        const bv = b[field] instanceof Date ? b[field].getTime() : b[field];
        if (av < bv) return dir === 'desc' ? 1 : -1;
        if (av > bv) return dir === 'desc' ? -1 : 1;
      }
      return 0;
    });
  };

  const prisma: any = {
    $executeRawUnsafe: jest.fn(async () => 1),
    $transaction: jest.fn(async (arg: any) => {
      if (typeof arg === 'function') return arg(prisma);
      return Promise.all(arg);
    }),
    utilityPoint: {
      findUnique: jest.fn(async ({ where }: any) => {
        const pt = points.get(where.id);
        return pt ? { ...pt } : null;
      }),
      findMany: jest.fn(async ({ where, include }: any = {}) => {
        let list = [...points.values()].filter((p) => {
          if (where?.isActive !== undefined && p.isActive !== where.isActive) return false;
          if (where?.type !== undefined && p.type !== where.type) return false;
          if (where?.id !== undefined && p.id !== where.id) return false;
          return true;
        });
        if (include?.readings) {
          list = list.map((p) => {
            const matched = sortReadings(
              [...readings.values()].filter((r) => matchReadingWhere(r, { ...include.readings.where, pointId: p.id })),
              include.readings.orderBy,
            );
            return {
              ...p,
              readings: include.readings.take ? matched.slice(0, include.readings.take) : matched,
            };
          });
        }
        return list;
      }),
      update: jest.fn(async ({ where, data }: any) => {
        const next = { ...points.get(where.id), ...data };
        points.set(where.id, next);
        return next;
      }),
    },
    utilityReading: {
      findUnique: jest.fn(async ({ where, include }: any) => {
        const r = readings.get(where.id);
        if (!r) return null;
        return include?.point ? { ...r, point: points.get(r.pointId) } : { ...r };
      }),
      findFirst: jest.fn(async ({ where, orderBy }: any = {}) => {
        const matched = sortReadings(
          [...readings.values()].filter((r) => matchReadingWhere(r, where)),
          orderBy,
        );
        return matched[0] ? { ...matched[0] } : null;
      }),
      findMany: jest.fn(async ({ where, orderBy }: any = {}) => {
        return sortReadings(
          [...readings.values()].filter((r) => matchReadingWhere(r, where)),
          orderBy,
        ).map((r) => ({ ...r }));
      }),
      update: jest.fn(async ({ where, data }: any) => {
        const next = { ...readings.get(where.id), ...data };
        readings.set(where.id, next);
        return next;
      }),
    },
  };

  return { prisma, points, readings };
}

describe('Utility reading voiding audit trail & recalculation', () => {
  const actor = { id: 'user-1', name: 'KTV Kiểm Tra' };

  it('keeps voided latest reading in history, rolls back UtilityPoint.lastReadingValue, and excludes it from cumulative report', async () => {
    const now = new Date();
    const t1 = new Date(now.getFullYear(), now.getMonth(), 1, 8, 0, 0);
    const t2 = new Date(now.getFullYear(), now.getMonth(), 2, 8, 0, 0);
    const t3 = new Date(now.getFullYear(), now.getMonth(), 3, 8, 0, 0);

    const mock = createUtilitiesMock(
      [
        {
          id: 'pt-1',
          code: 'ELEC-01',
          name: 'Đồng hồ điện Xưởng 1',
          type: 'ELECTRICITY',
          location: 'PX1',
          tariffType: 'SINGLE',
          multiplier: 2,
          unit: 'kWh',
          isActive: true,
          isSupplyMeter: false,
          isRecycledWater: false,
          isExcludedFromTotal: false,
          lastReadingValue: 99999,
          lastReadingAt: t3,
        },
      ],
      [
        { id: 'r1', pointId: 'pt-1', readingValue: 100, previousValue: 100, consumption: 0, recordedAt: t1, isVoided: false, isAbnormal: false, notes: 'Chốt đầu kỳ' },
        { id: 'r2', pointId: 'pt-1', readingValue: 150, previousValue: 100, consumption: 100, recordedAt: t2, isVoided: false, isAbnormal: false, notes: null },
        { id: 'r3', pointId: 'pt-1', readingValue: 99999, previousValue: 150, consumption: 199698, recordedAt: t3, isVoided: false, isAbnormal: true, notes: null },
      ],
    );

    const service = new UtilitiesService(mock.prisma as unknown as PrismaService);

    // Void the LATEST erroneous reading (r3 = 99999)
    await service.voidReading('r3', { reason: 'Nhập thừa chữ số' }, actor);

    // 1. Audit trail preserved in DB
    expect(mock.readings.get('r3')).toMatchObject({
      id: 'r3',
      readingValue: 99999,
      isVoided: true,
      voidReason: 'Nhập thừa chữ số',
      voidedById: 'user-1',
      voidedByName: 'KTV Kiểm Tra',
    });

    // 2. UtilityPoint.lastReadingValue rolled back to r2 (150)
    expect(mock.points.get('pt-1')).toMatchObject({
      lastReadingValue: 150,
      lastReadingAt: t2,
    });

    // 3. Cumulative report only counts 100 -> 150 (* 2 = 100 kWh), NOT 99999
    const report = await service.getCumulativeReport({
      type: 'ELECTRICITY',
      month: now.getMonth() + 1,
      year: now.getFullYear(),
    });
    expect(report.summary.totalConsumption).toBe(100);
    expect(report.allMeters[0]).toMatchObject({
      startValue: 100,
      endValue: 150,
      periodConsumption: 100,
      readingsCount: 2,
    });
  });

  it('resets UtilityPoint.lastReadingValue to 0 when the only reading is voided', async () => {
    const t1 = new Date('2026-12-01T08:00:00Z');
    const mock = createUtilitiesMock(
      [
        {
          id: 'pt-water',
          code: 'WATER-01',
          name: 'Đồng hồ nước PX1',
          type: 'WATER',
          location: 'PX1',
          multiplier: 1,
          unit: 'm3',
          isActive: true,
          lastReadingValue: 500,
          lastReadingAt: t1,
        },
      ],
      [
        { id: 'r-only', pointId: 'pt-water', readingValue: 500, previousValue: 0, consumption: 500, recordedAt: t1, isVoided: false, isAbnormal: false, notes: null },
      ],
    );

    const service = new UtilitiesService(mock.prisma as unknown as PrismaService);
    await service.voidReading('r-only', { reason: 'Ghi nhầm đồng hồ' }, actor);

    expect(mock.readings.get('r-only').isVoided).toBe(true);
    expect(mock.points.get('pt-water')).toMatchObject({
      lastReadingValue: 0,
      lastReadingAt: null,
    });
  });

  it('reconnects chain and clears abnormal decrease warning when voiding a middle wrong reading', async () => {
    const t1 = new Date('2026-12-01T08:00:00Z');
    const t2 = new Date('2026-12-02T08:00:00Z');
    const t3 = new Date('2026-12-03T08:00:00Z');

    const mock = createUtilitiesMock(
      [
        {
          id: 'pt-1',
          code: 'ELEC-01',
          name: 'Đồng hồ điện Xưởng 1',
          type: 'ELECTRICITY',
          multiplier: 1,
          isActive: true,
          lastReadingValue: 150,
          lastReadingAt: t3,
        },
      ],
      [
        { id: 'r1', pointId: 'pt-1', readingValue: 100, previousValue: 100, consumption: 0, recordedAt: t1, isVoided: false, isAbnormal: false, notes: 'Chốt đầu kỳ' },
        { id: 'r2', pointId: 'pt-1', readingValue: 9999, previousValue: 100, consumption: 9899, recordedAt: t2, isVoided: false, isAbnormal: true, notes: null },
        {
          id: 'r3',
          pointId: 'pt-1',
          readingValue: 150,
          previousValue: 9999,
          consumption: null,
          recordedAt: t3,
          isVoided: false,
          isAbnormal: true,
          notes: 'Ca sáng | Chỉ số giảm bất thường (từ 9999 xuống 150) - Cần xác minh',
        },
      ],
    );

    const service = new UtilitiesService(mock.prisma as unknown as PrismaService);
    await service.voidReading('r2', { reason: 'Ghi nhầm 9999' }, actor);

    expect(mock.readings.get('r2').isVoided).toBe(true);
    expect(mock.readings.get('r3')).toMatchObject({
      previousValue: 100,
      consumption: 50,
      isAbnormal: false,
      notes: 'Ca sáng',
    });
    expect(mock.points.get('pt-1').lastReadingValue).toBe(150);
  });

  it('rejects editing a voided reading to preserve audit integrity', async () => {
    const t1 = new Date('2026-12-01T08:00:00Z');
    const mock = createUtilitiesMock(
      [{ id: 'pt-1', code: 'ELEC-01', name: 'Meter 1', type: 'ELECTRICITY', multiplier: 1, isActive: true }],
      [{ id: 'r1', pointId: 'pt-1', readingValue: 100, previousValue: 90, consumption: 10, recordedAt: t1, isVoided: true }],
    );

    const service = new UtilitiesService(mock.prisma as unknown as PrismaService);
    await expect(service.updateReading('r1', { readingValue: 120 }, actor)).rejects.toBeInstanceOf(BadRequestException);
  });
});
