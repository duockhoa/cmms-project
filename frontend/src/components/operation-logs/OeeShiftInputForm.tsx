import React, { useState, useEffect, useMemo } from 'react';
import {
  Wrench,
  Save,
  RefreshCw,
  Plus,
  Trash2,
  FileText,
} from 'lucide-react';
import { api } from '../../services/api';
import { useToast } from '../common/Toast';
import { usePermissions } from '../../hooks/usePermissions';
import { buildBatchOeeId, businessDateKey, calculateOee, calculateOeeTimeMetrics, calcIntervalMinutes, calcRowMinutes, validateTimeRows } from '../../utils/oee-calculations';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Badge } from '../ui/badge';
import { cn } from '@/lib/utils';

interface OeeShiftInputFormProps {
  equipment: any;
  verifiedTime?: string;
  recordedVia?: 'QR_APP' | 'WEB_APP';
  onSuccess?: (record: any) => void;
  onCancel?: () => void;
}

interface TimeEntryRow {
  key: string;
  label: string;
  categoryType: 'PLANNED' | 'UNPLANNED' | 'RUN';
  start1: string;
  end1: string;
  start2: string;
  end2: string;
  manualMinutes: string;
  note: string;
}

interface DefectLogRow {
  id: string;
  time: string;
  quantity: string;
  reason: string;
}


const INITIAL_ROWS: TimeEntryRow[] = [
  {
    key: 'cleaning',
    label: 'Vệ sinh',
    categoryType: 'PLANNED',
    start1: '',
    end1: '',
    start2: '',
    end2: '',
    manualMinutes: '',
    note: '',
  },
  {
    key: 'adjustment',
    label: 'Chỉnh máy',
    categoryType: 'UNPLANNED',
    start1: '',
    end1: '',
    start2: '',
    end2: '',
    manualMinutes: '',
    note: '',
  },
  {
    key: 'running',
    label: 'Chạy máy',
    categoryType: 'RUN',
    start1: '',
    end1: '',
    start2: '',
    end2: '',
    manualMinutes: '',
    note: '',
  },
  {
    key: 'breakShift',
    label: 'Nghỉ ca',
    categoryType: 'PLANNED',
    start1: '',
    end1: '',
    start2: '',
    end2: '',
    manualMinutes: '',
    note: '',
  },
  {
    key: 'breakdown',
    label: 'Hỏng máy',
    categoryType: 'UNPLANNED',
    start1: '',
    end1: '',
    start2: '',
    end2: '',
    manualMinutes: '',
    note: '',
  },
  {
    key: 'noOperator',
    label: 'Thiếu người',
    categoryType: 'UNPLANNED',
    start1: '',
    end1: '',
    start2: '',
    end2: '',
    manualMinutes: '',
    note: '',
  },
  {
    key: 'qualityProcess',
    label: 'Chất lượng / quá trình',
    categoryType: 'UNPLANNED',
    start1: '',
    end1: '',
    start2: '',
    end2: '',
    manualMinutes: '',
    note: '',
  },
  {
    key: 'otherWaiting',
    label: 'Chờ khác',
    categoryType: 'UNPLANNED',
    start1: '',
    end1: '',
    start2: '',
    end2: '',
    manualMinutes: '',
    note: '',
  },
];

export const OeeShiftInputForm: React.FC<OeeShiftInputFormProps> = ({
  equipment,
  recordedVia = 'QR_APP',
  onSuccess,
  onCancel,
}) => {
  const { showToast } = useToast();
  const { user } = usePermissions();
  const todayIso = businessDateKey(new Date());

  const [recordDate, setRecordDate] = useState<string>(todayIso);
  const [shift, setShift] = useState<string>('HANH_CHINH');
  const [workshop, setWorkshop] = useState<string>(equipment?.department || equipment?.location || 'HT');
  const [machineSpeedPerMin, setMachineSpeedPerMin] = useState<string>(
    equipment?.standardSpeedPerHour ? String(Number((equipment.standardSpeedPerHour / 60).toFixed(6))) : '50',
  );
  const [outputUnit] = useState<string>(equipment?.outputUnit || 'SP');
  const [productCode, setProductCode] = useState<string>('');
  const [productGroup, setProductGroup] = useState('');
  const [productSpeedConfigs, setProductSpeedConfigs] = useState<Array<{ productGroup: string; speedPerHour: number }>>([]);
  const [contextSpeed, setContextSpeed] = useState<number>(equipment?.standardSpeedPerHour || 3000);
  const [contextReady, setContextReady] = useState(false);
  const [batchNumber, setBatchNumber] = useState<string>('');
  const [startOutputCount, setStartOutputCount] = useState<string>('0');

  const [timeRows, setTimeRows] = useState<TimeEntryRow[]>(() =>
    INITIAL_ROWS.map((r) => ({ ...r })),
  );

  const [defectRows, setDefectRows] = useState<DefectLogRow[]>([
    { id: '1', time: '', quantity: '', reason: '' },
    { id: '2', time: '', quantity: '', reason: '' },
  ]);

  const [endCounterNt, setEndCounterNt] = useState<string>('');
  const [goodOutputEnd, setGoodOutputEnd] = useState<string>('');
  const [operatorSignName, setOperatorSignName] = useState<string>('');

  // Tự động điền Người ghi nhận theo tài khoản đăng nhập nếu chưa nhập
  useEffect(() => {
    if (user && !operatorSignName) {
      const displayName = user.name || user.fullName || user.username || '';
      if (displayName) {
        setOperatorSignName(displayName);
      }
    }
  }, [user]);

  const [autoWorkOrderDowntime, setAutoWorkOrderDowntime] = useState<number>(0);
  const [matchedIncidents, setMatchedIncidents] = useState<any[]>([]);
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    if (!equipment?.id) return;
    let isMounted = true;
    setContextReady(false);
    api
      .getOeeShiftContext(equipment.id, { recordDate, shift })
      .then((ctx: any) => {
        if (!isMounted || !ctx) return;
        const autoMin = Number(ctx.autoWorkOrderDowntimeMinutes) || 0;
        setAutoWorkOrderDowntime(autoMin);
        setMatchedIncidents(Array.isArray(ctx.matchedIncidents) ? ctx.matchedIncidents : []);
        setProductSpeedConfigs(Array.isArray(ctx.productSpeedConfigs) ? ctx.productSpeedConfigs : []);
        setContextSpeed(ctx.equipment?.standardSpeedPerHour || 2400);
        setContextReady(true);
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [equipment?.id, recordDate, shift]);

  const handleTimeRowChange = (index: number, field: keyof TimeEntryRow, value: string) => {
    setTimeRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const handleDefectRowChange = (index: number, field: keyof DefectLogRow, value: string) => {
    setDefectRows((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      return next;
    });
  };

  const addDefectRow = () => {
    setDefectRows((prev) => [
      ...prev,
      { id: String(prev.length + 1), time: '', quantity: '', reason: '' },
    ]);
  };

  const removeDefectRow = (index: number) => {
    if (defectRows.length <= 1) return;
    setDefectRows((prev) => prev.filter((_, idx) => idx !== index));
  };

  const processedMetrics = useMemo(() => {
    const times = calculateOeeTimeMetrics(timeRows, shift, equipment?.plannedShiftMinutes || 480);
    const { minutesByKey, plannedDowntimeMinutes, unplannedDowntimeMinutes,
      runTimeMinutes, shiftDurationMinutes, plannedProductionMinutes, pa2PlanTimeMinutes } = times;

    const cleaningMin = minutesByKey.cleaning || 0;
    const adjustmentMin = minutesByKey.adjustment || 0;
    const runningMinFromRow = minutesByKey.running || 0;
    const breakShiftMin = minutesByKey.breakShift || 0;
    const breakdownMin = minutesByKey.breakdown || 0;
    const noOperatorMin = minutesByKey.noOperator || 0;
    const qualityProcessMin = minutesByKey.qualityProcess || 0;
    const otherWaitingMin = minutesByKey.otherWaiting || 0;

    const startQty = Math.max(0, Number(startOutputCount) || 0);
    const ntEndQty = Math.max(0, Number(endCounterNt) || 0);
    const goodEndQty = Math.max(0, Number(goodOutputEnd) || 0);

    const sumTable3Defects = defectRows.reduce(
      (acc, r) => acc + (Math.max(0, Number(r.quantity) || 0)),
      0,
    );

    const shiftProducedOutput = ntEndQty > startQty ? ntEndQty - startQty : ntEndQty;

    let defectOutput = sumTable3Defects;
    if (ntEndQty > 0 && goodEndQty > 0 && ntEndQty >= goodEndQty) {
      const counterDiffDefect = ntEndQty - goodEndQty;
      if (counterDiffDefect <= shiftProducedOutput) {
        defectOutput = Math.max(sumTable3Defects, counterDiffDefect);
      }
    }

    const totalOutput = Math.max(0, shiftProducedOutput);
    const goodOutput = Math.max(0, totalOutput - defectOutput);

    const configuredSpeed = productSpeedConfigs.find((config) => config.productGroup.localeCompare(productGroup.trim(), 'vi', { sensitivity: 'base' }) === 0)?.speedPerHour;
    const standardSpeedPerHour = productGroup ? (configuredSpeed || contextSpeed)
      : Math.round(Math.max(0.01, Number(machineSpeedPerMin) || 50) * 60 * 100) / 100;
    const speedPerMin = standardSpeedPerHour / 60;
    const theoreticalOutput = runTimeMinutes / 60 * standardSpeedPerHour;

    const { availability, performance, quality, oee } = calculateOee({ runTimeMinutes,
      planTimeMinutes: plannedProductionMinutes, theoreticalOutput, totalOutput, goodOutput, count: 1 });

    return {
      cleaningMin,
      adjustmentMin,
      runningMinFromRow,
      breakShiftMin,
      breakdownMin,
      noOperatorMin,
      qualityProcessMin,
      otherWaitingMin,
      plannedDowntimeMinutes,
      unplannedDowntimeMinutes,
      shiftDurationMinutes,
      plannedProductionMinutes,
      runTimeMinutes,
      pa2PlanTimeMinutes,
      breakOverlapMinutes: times.breakOverlapMinutes,
      startQty,
      ntEndQty,
      goodEndQty,
      totalOutput,
      defectOutput,
      goodOutput,
      speedPerMin,
      standardSpeedPerHour,
      theoreticalOutput,
      availability,
      performance,
      quality,
      oee,
    };
  }, [
    timeRows,
    startOutputCount,
    endCounterNt,
    goodOutputEnd,
    defectRows,
    machineSpeedPerMin,
    shift, equipment?.plannedShiftMinutes, productGroup, productSpeedConfigs, contextSpeed,
  ]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (productGroup.trim() && !contextReady) {
      showToast('error', 'Chưa tải được định mức nhóm sản phẩm. Vui lòng thử lại.');
      return;
    }
    if (!timeRows.some((row) => row.start1 || row.end1 || row.start2 || row.end2 || row.manualMinutes !== '')) {
      showToast('error', 'Vui lòng nhập thời gian vận hành hoặc dừng máy.');
      return;
    }
    if (endCounterNt === '') {
      showToast('error', 'Vui lòng nhập chỉ số bộ đếm cuối ca; nhập 0 nếu không có sản lượng.');
      return;
    }
    const timeError = validateTimeRows(timeRows);
    if (timeError) {
      showToast('error', timeError);
      return;
    }
    if (processedMetrics.defectOutput > processedMetrics.totalOutput) {
      showToast('error', 'Sản lượng lỗi không thể lớn hơn tổng sản lượng.');
      return;
    }

    setSubmitting(true);
    try {
      const activeDefects = defectRows.filter((d) => d.quantity || d.reason);
      const defectReasonSummary = activeDefects
        .map((d) => `${d.time ? `[${d.time}] ` : ''}${d.quantity || 0} SP: ${d.reason || 'Lỗi'}`)
        .join('; ');

      const isMultiDayBatch = processedMetrics.startQty > 0;

      const payload = {
        recordDate,
        shift,
        workshop,
        batchNumber: batchNumber.trim() || undefined,
        productName: productCode.trim() || undefined,
        productCode: productCode.trim() || undefined,
        productGroup: productGroup.trim() || undefined,
        machineSpeed: processedMetrics.speedPerMin,
        isMultiDayBatch,
        startOutputCount: processedMetrics.startQty,
        endCounterNt: processedMetrics.ntEndQty,
        operatorSignName: operatorSignName.trim() || undefined,
        shiftDurationMinutes: processedMetrics.shiftDurationMinutes,
        plannedDowntimeMinutes: processedMetrics.plannedDowntimeMinutes,
        unplannedDowntimeMinutes: processedMetrics.unplannedDowntimeMinutes,
        runTimeMinutesOverride: processedMetrics.runTimeMinutes,
        autoWorkOrderDowntimeMinutes: autoWorkOrderDowntime,
        downtimeBreakdown: {
          cleaningMinutes: processedMetrics.cleaningMin,
          adjustmentMinutes: processedMetrics.adjustmentMin,
          runMinutes: processedMetrics.runTimeMinutes,
          breakMinutes: processedMetrics.breakShiftMin,
          breakdownMinutes: processedMetrics.breakdownMin,
          noOperatorMinutes: processedMetrics.noOperatorMin,
          qualityProcessMinutes: processedMetrics.qualityProcessMin,
          otherWaitingMinutes: processedMetrics.otherWaitingMin,
          fieldSheetVer2: {
            version: 'VER2',
            workshop,
            machineSpeedPerMin: processedMetrics.speedPerMin,
            productCode: productCode.trim(),
            batchNumber: batchNumber.trim(),
            isMultiDayBatch,
            startOutputCount: processedMetrics.startQty,
            isBatchFinished: true,
            endCounterNt: processedMetrics.ntEndQty,
            goodOutputEnd: processedMetrics.goodEndQty,
            operatorSignName: operatorSignName.trim(),
            timeRows,
            defectRows: activeDefects,
          },
        },
        standardSpeedPerHour: processedMetrics.standardSpeedPerHour,
        outputUnit: outputUnit.trim() || 'SP',
        totalOutput: processedMetrics.totalOutput,
        defectOutput: processedMetrics.defectOutput,
        defectReasons: defectReasonSummary || undefined,
        recordedVia,
        notes: operatorSignName
          ? `Người ghi: ${operatorSignName.trim()} | Xưởng: ${workshop} | NT cuối kỳ: ${processedMetrics.ntEndQty}`
          : undefined,
        saveBaselineToEquipment: true,
      };

      const res = await api.submitEquipmentOeeRecord(equipment.id, payload);
      showToast('success', res.message || `Đã lưu phiếu OEE (OEE = ${processedMetrics.oee}%)`);
      if (onSuccess) {
        onSuccess(res.record);
      }
    } catch (err: any) {
      showToast('error', err?.message || 'Lỗi khi lưu phiếu OEE');
    } finally {
      setSubmitting(false);
    }
  };

  const targetOee = equipment?.oeeTarget || 85;
  const oeeColorClass =
    processedMetrics.oee >= targetOee
      ? 'text-emerald-600 dark:text-emerald-400'
      : processedMetrics.oee >= targetOee - 15
      ? 'text-amber-600 dark:text-amber-400'
      : 'text-destructive';

  const selectClass =
    'flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

  return (
    <div className="rounded-xl border border-border bg-card p-5 sm:p-6 shadow-sm">
      {/* Header gọn gàng */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <FileText className="h-[18px] w-[18px] text-primary" />
          <h3 className="m-0 text-[15px] font-extrabold text-foreground">
            Phiếu ghi nhận OEE theo ca
          </h3>
        </div>
        <div className="text-xs sm:text-[12.5px] text-muted-foreground">
          Thiết bị: <strong className="text-primary">{equipment.oldCode || equipment.code}</strong> — {equipment.name}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* MỤC 1. THÔNG TIN CA SẢN XUẤT */}
        <div>
          <div className="mb-2 text-[13px] font-bold text-foreground">
            1. Thông tin ca sản xuất
          </div>

          <div className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-muted/40 p-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <Label className="text-xs font-semibold text-foreground/85">Ngày sản xuất</Label>
              <Input
                type="date"
                value={recordDate}
                onChange={(e) => setRecordDate(e.target.value)}
                required
                className="h-9 bg-background"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold text-foreground/85">Ca làm việc</Label>
              <select
                className={selectClass}
                value={shift}
                onChange={(e) => setShift(e.target.value)}
              >
                <option value="CA_1">Ca 1</option>
                <option value="CA_2">Ca 2</option>
                <option value="CA_3">Ca 3 (22:00–06:00)</option>
                <option value="HANH_CHINH">Ca hành chính</option>
              </select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold text-foreground/85">Xưởng / Bộ phận</Label>
              <Input
                type="text"
                placeholder="VD: HT"
                value={workshop}
                onChange={(e) => setWorkshop(e.target.value)}
                className="h-9 bg-background"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold text-foreground/85">Tốc độ máy (SP/phút)</Label>
              <Input
                type="number"
                min={0.1}
                step="any"
                className="no-spinner h-9 bg-background font-bold"
                placeholder="VD: 50"
                value={productGroup ? Number((processedMetrics.standardSpeedPerHour / 60).toFixed(6)) : machineSpeedPerMin}
                readOnly={Boolean(productGroup)}
                onChange={(e) => setMachineSpeedPerMin(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold text-foreground/85">Nhóm sản phẩm</Label>
              <Input
                list={`oee-product-groups-${equipment.id}`}
                value={productGroup}
                onChange={(e) => setProductGroup(e.target.value)}
                placeholder="Chọn hoặc nhập nhóm"
                className="h-9 bg-background"
              />
              <datalist id={`oee-product-groups-${equipment.id}`}>
                {productSpeedConfigs.map((config) => (
                  <option key={config.productGroup} value={config.productGroup} />
                ))}
              </datalist>
              {productGroup && (
                <p className="text-[11px] text-muted-foreground">
                  Tốc độ theo nhóm; dùng định mức thiết bị nếu chưa cấu hình.
                </p>
              )}
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold text-foreground/85">Mã sản phẩm</Label>
              <Input
                type="text"
                placeholder="VD: TP00201"
                value={productCode}
                onChange={(e) => setProductCode(e.target.value)}
                className="h-9 bg-background"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold text-foreground/85">Số lô</Label>
              <Input
                type="text"
                placeholder="VD: 1091026"
                value={batchNumber}
                onChange={(e) => setBatchNumber(e.target.value)}
                className="h-9 bg-background"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold text-foreground/85">Số lượng đầu ca</Label>
              <Input
                type="number"
                min={0}
                className="no-spinner h-9 bg-background"
                placeholder="0"
                value={startOutputCount}
                onChange={(e) => setStartOutputCount(e.target.value)}
              />
            </div>
          </div>

          {buildBatchOeeId(equipment.code, productCode, batchNumber) && (
            <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
              <span>Mã lô OEE:</span>
              <Badge variant="secondary" className="font-mono text-xs">
                {buildBatchOeeId(equipment.code, productCode, batchNumber)}
              </Badge>
            </div>
          )}
        </div>

        {/* MỤC 2. THỜI GIAN VẬN HÀNH & DỪNG MÁY */}
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="text-[13px] font-bold text-foreground">
              2. Thời gian vận hành & dừng máy
            </div>
            <div className="text-xs text-muted-foreground">
              Chạy máy: <strong className="text-emerald-600 dark:text-emerald-400">{processedMetrics.runTimeMinutes}p</strong> • PA2: {processedMetrics.pa2PlanTimeMinutes}p • Dừng KH:{' '}
              <strong className="text-foreground">{processedMetrics.plannedDowntimeMinutes}p</strong> • Dừng sự cố:{' '}
              <strong className="text-destructive">{processedMetrics.unplannedDowntimeMinutes}p</strong>
            </div>
          </div>

          {matchedIncidents.length > 0 && (
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300/70 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200">
              <span className="inline-flex items-center gap-1.5">
                <Wrench className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Có <strong>{matchedIncidents.length} phiếu sự cố</strong> trong ca ({autoWorkOrderDowntime} phút).
                </span>
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2.5 text-[11.5px] font-semibold"
                onClick={() => {
                  const idx = timeRows.findIndex((r) => r.key === 'breakdown');
                  if (idx >= 0) handleTimeRowChange(idx, 'manualMinutes', String(autoWorkOrderDowntime));
                }}
              >
                Điền {autoWorkOrderDowntime} phút
              </Button>
            </div>
          )}

          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/60 text-foreground">
                  <th className="min-w-[150px] px-3 py-2 text-left font-semibold">Hạng mục</th>
                  <th className="w-[100px] px-2 py-2 text-center font-semibold">Bắt đầu 1</th>
                  <th className="w-[100px] px-2 py-2 text-center font-semibold">Kết thúc 1</th>
                  <th className="w-[100px] px-2 py-2 text-center font-semibold">Bắt đầu 2</th>
                  <th className="w-[100px] px-2 py-2 text-center font-semibold">Kết thúc 2</th>
                  <th className="w-[88px] px-2 py-2 text-center font-semibold">Số phút</th>
                  <th className="min-w-[150px] px-3 py-2 text-left font-semibold">Ghi chú</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {timeRows.map((row, idx) => {
                  const mins = calcRowMinutes(row, shift);
                  const isRunRow = row.categoryType === 'RUN';
                  const isUnplannedActive = mins > 0 && row.categoryType === 'UNPLANNED';
                  return (
                    <tr
                      key={row.key}
                      className={cn(
                        'transition-colors',
                        isRunRow
                          ? 'bg-emerald-50/70 dark:bg-emerald-950/25'
                          : isUnplannedActive
                          ? 'bg-destructive/5'
                          : 'bg-card',
                      )}
                    >
                      <td
                        className={cn(
                          'px-3 py-1.5 font-semibold',
                          isRunRow ? 'text-emerald-700 dark:text-emerald-400' : 'text-foreground',
                        )}
                      >
                        {row.label}
                      </td>
                      <td className="px-1.5 py-1.5">
                        <Input
                          type="text"
                          placeholder="08:00"
                          value={row.start1}
                          onChange={(e) => handleTimeRowChange(idx, 'start1', e.target.value)}
                          className="h-8 bg-background px-1.5 text-center text-xs"
                        />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <Input
                          type="text"
                          placeholder="08:15"
                          value={row.end1}
                          onChange={(e) => handleTimeRowChange(idx, 'end1', e.target.value)}
                          className="h-8 bg-background px-1.5 text-center text-xs"
                        />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <Input
                          type="text"
                          placeholder="11:00"
                          value={row.start2}
                          onChange={(e) => handleTimeRowChange(idx, 'start2', e.target.value)}
                          className="h-8 bg-background px-1.5 text-center text-xs"
                        />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <Input
                          type="text"
                          placeholder="11:15"
                          value={row.end2}
                          onChange={(e) => handleTimeRowChange(idx, 'end2', e.target.value)}
                          className="h-8 bg-background px-1.5 text-center text-xs"
                        />
                      </td>
                      <td className="px-1.5 py-1.5 text-center">
                        <Input
                          type="number"
                          min={0}
                          placeholder="0"
                          value={
                            calcIntervalMinutes(row.start1, row.end1) +
                              calcIntervalMinutes(row.start2, row.end2) >
                            0
                              ? String(mins)
                              : row.manualMinutes
                          }
                          onChange={(e) => handleTimeRowChange(idx, 'manualMinutes', e.target.value)}
                          className={cn(
                            'no-spinner mx-auto h-8 w-[72px] px-1.5 text-center text-xs font-bold',
                            mins > 0 ? 'bg-primary/10' : 'bg-background',
                            isRunRow
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : mins > 0
                              ? 'text-primary'
                              : 'text-muted-foreground',
                          )}
                        />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <Input
                          type="text"
                          placeholder="..."
                          value={row.note}
                          onChange={(e) => handleTimeRowChange(idx, 'note', e.target.value)}
                          className="h-8 bg-background px-2 text-xs"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* MỤC 3. SẢN PHẨM LỖI PHÁT SINH */}
        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="text-[13px] font-bold text-foreground">
              3. Sản phẩm lỗi phát sinh
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 gap-1 px-2.5 text-xs"
              onClick={addDefectRow}
            >
              <Plus className="h-3.5 w-3.5" /> Thêm dòng
            </Button>
          </div>

          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/60 text-foreground">
                  <th className="w-[50px] px-2 py-2 text-center font-semibold">STT</th>
                  <th className="w-[140px] px-2 py-2 text-left font-semibold">Thời điểm</th>
                  <th className="w-[160px] px-2 py-2 text-left font-semibold">Số lượng lỗi</th>
                  <th className="px-2 py-2 text-left font-semibold">Nguyên nhân lỗi</th>
                  <th className="w-[44px] px-2 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-card">
                {defectRows.map((dRow, idx) => (
                  <tr key={dRow.id}>
                    <td className="px-2 py-1.5 text-center font-semibold text-muted-foreground">
                      {idx + 1}
                    </td>
                    <td className="px-1.5 py-1.5">
                      <Input
                        type="text"
                        placeholder="10:15"
                        value={dRow.time}
                        onChange={(e) => handleDefectRowChange(idx, 'time', e.target.value)}
                        className="h-8 bg-background px-2 text-xs"
                      />
                    </td>
                    <td className="px-1.5 py-1.5">
                      <Input
                        type="number"
                        min={0}
                        placeholder="0"
                        value={dRow.quantity}
                        onChange={(e) => handleDefectRowChange(idx, 'quantity', e.target.value)}
                        className="no-spinner h-8 bg-background px-2 text-xs font-semibold"
                      />
                    </td>
                    <td className="px-1.5 py-1.5">
                      <Input
                        type="text"
                        placeholder="Nguyên nhân..."
                        value={dRow.reason}
                        onChange={(e) => handleDefectRowChange(idx, 'reason', e.target.value)}
                        className="h-8 bg-background px-2 text-xs"
                      />
                    </td>
                    <td className="px-1.5 py-1.5 text-center">
                      {defectRows.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          onClick={() => removeDefectRow(idx)}
                          aria-label="Xóa dòng lỗi"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* MỤC 4. CHỐT SỐ LIỆU CUỐI CA */}
        <div>
          <div className="mb-2 text-[13px] font-bold text-foreground">
            4. Chốt số liệu cuối ca
          </div>

          <div className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-muted/40 p-3.5 sm:grid-cols-3">
            <div className="space-y-1">
              <Label className="text-xs font-semibold text-foreground">
                Chỉ số bộ đếm cuối ca (NT) *
              </Label>
              <Input
                type="number"
                min={0}
                className="no-spinner h-9 bg-background font-bold text-primary"
                placeholder="Nhập chỉ số NT"
                value={endCounterNt}
                onChange={(e) => setEndCounterNt(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Sản lượng đạt (hoàn thiện)
              </Label>
              <Input
                type="number"
                min={0}
                className="no-spinner h-9 bg-background font-bold text-emerald-700 dark:text-emerald-400"
                placeholder="Nhập sản lượng đạt"
                value={goodOutputEnd}
                onChange={(e) => setGoodOutputEnd(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold text-foreground/85">Người ghi nhận</Label>
              <Input
                type="text"
                placeholder="Họ và tên"
                value={operatorSignName}
                onChange={(e) => setOperatorSignName(e.target.value)}
                className="h-9 bg-background"
              />
            </div>
          </div>
        </div>

        {/* TÓM TẮT KẾT QUẢ OEE */}
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-muted/40 p-3.5 sm:grid-cols-5">
          <div>
            <div className="text-[11.5px] text-muted-foreground">OEE</div>
            <div className={cn('text-xl font-extrabold', oeeColorClass)}>
              {processedMetrics.oee}%
            </div>
          </div>
          <div>
            <div className="text-[11.5px] text-muted-foreground">A - Thời gian</div>
            <div className="text-[17px] font-bold text-sky-600 dark:text-sky-400">
              {processedMetrics.availability}%
            </div>
          </div>
          <div>
            <div className="text-[11.5px] text-muted-foreground">P - Tốc độ</div>
            <div className="text-[17px] font-bold text-emerald-600 dark:text-emerald-400">
              {processedMetrics.performance}%
            </div>
          </div>
          <div>
            <div className="text-[11.5px] text-muted-foreground">Q - Chất lượng</div>
            <div className="text-[17px] font-bold text-amber-600 dark:text-amber-400">
              {processedMetrics.quality}%
            </div>
          </div>
          <div>
            <div className="text-[11.5px] text-muted-foreground">Sản lượng ca</div>
            <div className="text-[17px] font-bold text-foreground">
              {processedMetrics.totalOutput.toLocaleString('vi-VN')} {outputUnit}
            </div>
          </div>
        </div>

        {/* NÚT LƯU */}
        <div className="flex flex-wrap justify-end gap-2.5">
          {onCancel && (
            <Button type="button" variant="outline" onClick={onCancel} disabled={submitting}>
              Hủy
            </Button>
          )}
          <Button type="submit" disabled={submitting} className="gap-1.5 font-bold">
            {submitting ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            <span>{submitting ? 'Đang lưu...' : 'Lưu phiếu OEE'}</span>
          </Button>
        </div>
      </form>
    </div>
  );
};
export default OeeShiftInputForm;
