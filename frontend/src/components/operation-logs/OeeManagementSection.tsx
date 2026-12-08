import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Gauge,
  Clock,
  CheckCircle2,
  Award,
  Plus,
  Settings,
  Download,
  RefreshCw,
  QrCode,
  Ban,
  X,
  Save,
  Search,
} from 'lucide-react';
import { api } from '../../services/api';
import { useToast } from '../common/Toast';
import { OeeRecordModal } from './OeeRecordModal';
import { OeeConfigModal } from './OeeConfigModal';
import { businessDateKey } from '../../utils/oee-calculations';
import { Modal } from '../common/Modal';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';
import { Badge } from '../ui/badge';
import { Card } from '../ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';

const selectClassName =
  'flex h-9 rounded-md border border-input bg-background px-3 py-1 text-xs font-medium text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

interface OeeManagementSectionProps {
  defaultOpenRecordModal?: boolean;
}

export const OeeManagementSection: React.FC<OeeManagementSectionProps> = ({
  defaultOpenRecordModal = false,
}) => {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [analytics, setAnalytics] = useState<any>(null);
  const [allEquipments, setAllEquipments] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const fetchSequence = useRef(0);

  const [selectedDepartment, setSelectedDepartment] = useState<string>('');
  const [calculationMethod, setCalculationMethod] = useState<'PA1' | 'PA2' | 'PA3'>('PA1');
  const [activityEquipmentId, setActivityEquipmentId] = useState('');
  const [activityStatus, setActivityStatus] = useState('');
  const [activityPage, setActivityPage] = useState(0);
  const [batchOeeFilter, setBatchOeeFilter] = useState('');
  const [startDate, setStartDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return businessDateKey(d);
  });
  const [endDate, setEndDate] = useState<string>(() => businessDateKey(new Date()));

  const [showRecordModal, setShowRecordModal] = useState<boolean>(defaultOpenRecordModal);
  const [selectedEquipmentForOee, setSelectedEquipmentForOee] = useState<any>(null);
  const [equipmentSearchQuery, setEquipmentSearchQuery] = useState<string>('');
  const [isEquipmentDropdownOpen, setIsEquipmentDropdownOpen] = useState<boolean>(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setIsEquipmentDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const [showConfigModal, setShowConfigModal] = useState<boolean>(false);
  const [configSearch, setConfigSearch] = useState<string>('');
  const [savingConfigId, setSavingConfigId] = useState<string | null>(null);
  const [speedConfigEquipmentId, setSpeedConfigEquipmentId] = useState('');
  const [speedConfigRows, setSpeedConfigRows] = useState<Array<{ productGroup: string; speedPerHour: string }>>([]);
  const [loadingSpeedConfigs, setLoadingSpeedConfigs] = useState(false);
  const [editingConfigs, setEditingConfigs] = useState<
    Record<
      string,
      {
        isCritical: boolean;
        standardSpeedPerHour: string;
        outputUnit: string;
        plannedShiftMinutes: string;
        oeeTarget: string;
      }
    >
  >({});

  const fetchData = async () => {
    const sequence = ++fetchSequence.current;
    setLoading(true);
    try {
      const [analyticsRes, eqRes] = await Promise.all([
        api.getOeeAnalytics({
          startDate,
          endDate,
          department: selectedDepartment || undefined,
          criticalOnly: 'true',
          calculationMethod,
          batchOeeId: batchOeeFilter || undefined,
        }),
        api.getEquipment(),
      ]);

      if (sequence !== fetchSequence.current) return;
      setAnalytics(analyticsRes);
      const eqList = Array.isArray(eqRes) ? eqRes : eqRes?.data || [];
      setAllEquipments(eqList);

      const cfgMap: any = {};
      for (const eq of eqList) {
        cfgMap[eq.id] = {
          isCritical: Boolean(eq.isCritical),
          standardSpeedPerHour: String(eq.standardSpeedPerHour || 2400),
          outputUnit: eq.outputUnit || 'Đơn vị',
          plannedShiftMinutes: String(eq.plannedShiftMinutes || 480),
          oeeTarget: String(eq.oeeTarget || 85),
        };
      }
      setEditingConfigs(cfgMap);
    } catch (err: any) {
      if (sequence === fetchSequence.current) showToast('error', err?.message || 'Không thể tải dữ liệu OEE');
    } finally {
      if (sequence === fetchSequence.current) setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [startDate, endDate, selectedDepartment, calculationMethod, batchOeeFilter]);

  const departments = Array.from(
    new Set(allEquipments.map((e) => e.department).filter(Boolean)),
  ).sort();

  const criticalEquipments = allEquipments.filter((e) => e.isCritical);

  const handleOpenRecordModal = (eq?: any) => {
    const target = eq || criticalEquipments[0] || allEquipments[0] || null;
    setSelectedEquipmentForOee(target);
    setEquipmentSearchQuery(target ? `${target.code} — ${target.name}` : '');
    setIsEquipmentDropdownOpen(false);
    setShowRecordModal(true);
  };

  const filteredModalEquipments = useMemo(() => {
    if (!equipmentSearchQuery.trim()) {
      return allEquipments.slice(0, 30);
    }
    const q = equipmentSearchQuery.toLowerCase().trim();
    return allEquipments
      .filter(
        (eq) =>
          eq.code?.toLowerCase().includes(q) ||
          eq.oldCode?.toLowerCase().includes(q) ||
          eq.name?.toLowerCase().includes(q) ||
          eq.department?.toLowerCase().includes(q) ||
          eq.location?.toLowerCase().includes(q),
      )
      .slice(0, 30);
  }, [allEquipments, equipmentSearchQuery]);

  const handleSaveEquipmentConfig = async (eqId: string) => {
    const cfg = editingConfigs[eqId];
    if (!cfg) return;
    setSavingConfigId(eqId);
    try {
      await api.updateEquipmentOeeConfig(eqId, {
        isCritical: cfg.isCritical,
        standardSpeedPerHour: Math.max(1, Number(cfg.standardSpeedPerHour) || 2400),
        outputUnit: cfg.outputUnit.trim() || 'Đơn vị',
        plannedShiftMinutes: Math.max(60, Number(cfg.plannedShiftMinutes) || 480),
        oeeTarget: Math.min(100, Math.max(10, Number(cfg.oeeTarget) || 85)),
      });
      showToast('success', 'Đã cập nhật định mức OEE');
      await fetchData();
    } catch (err: any) {
      showToast('error', err?.message || 'Lỗi khi lưu định mức OEE');
    } finally {
      setSavingConfigId(null);
    }
  };

  const [voidTargetRecord, setVoidTargetRecord] = useState<any | null>(null);
  const [voidReason, setVoidReason] = useState<string>('Nhập sai số liệu sản lượng ca');
  const [voidSubmitting, setVoidSubmitting] = useState<boolean>(false);

  const handleVoidRecord = (record: any) => {
    setVoidTargetRecord(record);
    setVoidReason('Nhập sai số liệu sản lượng ca');
  };

  const handleConfirmVoidRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidTargetRecord || !voidReason.trim()) return;
    setVoidSubmitting(true);
    try {
      await api.voidOeeRecord(voidTargetRecord.id, voidReason.trim());
      showToast('success', `Đã hủy phiếu OEE ${voidTargetRecord.recordCode}`);
      setVoidTargetRecord(null);
      fetchData();
    } catch (err: any) {
      showToast('error', err?.message || 'Không thể hủy bản ghi OEE');
    } finally {
      setVoidSubmitting(false);
    }
  };

  const openProductSpeeds = async (equipmentId: string) => {
    setLoadingSpeedConfigs(true);
    setSpeedConfigEquipmentId('');
    try {
      const context = await api.getOeeShiftContext(equipmentId);
      setSpeedConfigRows((context.productSpeedConfigs || []).map((config: any) => ({
        productGroup: config.productGroup, speedPerHour: String(config.speedPerHour),
      })));
      setSpeedConfigEquipmentId(equipmentId);
    } catch (err: any) {
      showToast('error', err?.message || 'Không thể tải định mức nhóm sản phẩm');
    } finally { setLoadingSpeedConfigs(false); }
  };

  const saveProductSpeeds = async () => {
    const equipment = allEquipments.find((eq) => eq.id === speedConfigEquipmentId);
    if (!equipment) return;
    if (speedConfigRows.some((row) => !row.productGroup.trim() || !Number.isFinite(Number(row.speedPerHour)) || Number(row.speedPerHour) <= 0)) {
      showToast('error', 'Nhập tên nhóm và tốc độ lớn hơn 0 cho từng dòng.');
      return;
    }
    setSavingConfigId(equipment.id);
    try {
      await api.updateEquipmentOeeConfig(equipment.id, {
        isCritical: Boolean(equipment.isCritical),
        productSpeedConfigs: speedConfigRows.map((row) => ({ productGroup: row.productGroup.trim(), speedPerHour: Number(row.speedPerHour) })),
      });
      showToast('success', 'Đã lưu định mức theo nhóm sản phẩm');
      setSpeedConfigEquipmentId('');
    } catch (err: any) { showToast('error', err?.message || 'Không thể lưu định mức'); }
    finally { setSavingConfigId(null); }
  };

  const handleExportExcelCsv = () => {
    if (!analytics) return;
    const rows: string[][] = [
      ['BÁO CÁO ĐO LƯỜNG OEE THIẾT BỊ'],
      [`Kỳ báo cáo: ${startDate} đến ${endDate}`, `Phương án: ${calculationMethod}`, `Ngày xuất: ${new Date().toLocaleString('vi-VN')}`],
      [`Ngày thực tính: ${analytics.startDate} đến ${analytics.endDate}`, 'Múi giờ: Asia/Bangkok',
        `Phiếu ước tính giờ: ${analytics.dataQuality?.estimatedTimeRecords || 0}`, `Phiếu ước tính sản lượng: ${analytics.dataQuality?.estimatedOutputRecords || 0}`],
      [],
      ['I. TỔNG HỢP CHỈ SỐ OEE'],
      ['OEE tổng hợp (%)', 'Availability (%)', 'Performance (%)', 'Quality (%)', 'Mục tiêu (%)', 'Số ca ghi nhận'],
      [
        String(analytics.summary?.avgOee || 0),
        String(analytics.summary?.avgAvailability || 0),
        String(analytics.summary?.avgPerformance || 0),
        String(analytics.summary?.avgQuality || 0),
        String(analytics.summary?.benchmarkTarget || 85),
        String(analytics.summary?.totalShiftsRecorded || 0),
      ],
      [],
      ['II. THEO DÕI OEE THEO THIẾT BỊ'],
      [
        'Mã hệ thống',
        'Mã nội bộ',
        'Tên thiết bị',
        'Bộ phận',
        'Công suất định mức (/giờ)',
        'Đơn vị',
        'Số ca',
        'A (%)',
        'P (%)',
        'Q (%)',
        'OEE (%)',
        'Mục tiêu (%)',
        'Đánh giá',
      ],
      ...(analytics.equipmentLeaderboard || []).map((eq: any) => [
        eq.code || '',
        eq.oldCode || '',
        eq.name || '',
        eq.department || '',
        String(eq.standardSpeedPerHour || ''),
        eq.outputUnit || '',
        String(eq.shiftsCount || 0),
        String(eq.availability || 0),
        String(eq.performance || 0),
        String(eq.quality || 0),
        String(eq.oee || 0),
        String(eq.oeeTarget || 85),
        eq.mainBottleneck || '',
      ]),
      [],
      ['III. NHẬT KÝ GHI NHẬN OEE THEO CA'],
      [
        'Mã phiếu',
        'Ngày SX',
        'Ca',
        'Mã máy',
        'Tên thiết bị',
        'Số lô',
        'Mã lô OEE', 'Mã sản phẩm', 'Nhóm sản phẩm',
        'TG Kế hoạch (Phút)',
        'TG Chạy (Phút)',
        'TG Dừng KH (Phút)',
        'TG Dừng Sự cố (Phút)',
        'Tổng sản lượng',
        'Sản lượng đạt',
        'Phế phẩm',
        'A (%)',
        'P (%)',
        'Q (%)',
        'OEE (%)',
        'Người ghi',
        'Chạy ghi gốc (phút)', 'Sản lượng ghi gốc', 'Có số liệu ước tính',
      ],
      ...(analytics.recentRecords || []).map((r: any) => [
        r.recordCode || '',
        new Date(r.recordDate).toLocaleDateString('vi-VN'),
        r.shift || '',
        r.equipment?.code || '',
        r.equipment?.name || '',
        r.batchNumber || '',
        r.batchOeeId || '', r.productCode || '', r.productGroup || '',
        String(r.planTimeMinutes ?? r.plannedProductionMinutes ?? 0),
        String(r.runTimeMinutes || 0),
        String(r.plannedDowntimeMinutes || 0),
        String(r.unplannedDowntimeMinutes || 0),
        String(r.totalOutput || 0),
        String(r.goodOutput || 0),
        String(r.defectOutput || 0),
        String(r.availability || 0),
        String(r.performance || 0),
        String(r.quality || 0),
        String(r.oee || 0),
        r.recordedBy?.name || '',
        String(r.recordedRunTimeMinutes ?? r.runTimeMinutes ?? 0), String(r.recordedTotalOutput ?? r.totalOutput ?? 0), r.allocationEstimated ? 'Có' : 'Không',
      ]),
      [],
      ['IV. TỔNG HỢP THEO LÔ OEE'],
      ['Mã lô OEE', 'Mã SP', 'Số lô', 'Số ca', 'Chạy (phút)', 'Kế hoạch (phút)', 'A (%)', 'P (%)', 'Q (%)', 'OEE (%)'],
      ...(analytics.batchSummary || []).map((batch: any) => [batch.batchOeeId, batch.productCode, batch.batchNumber,
        String(batch.shiftsCount), String(batch.runTimeMinutes), String(batch.planTimeMinutes),
        String(batch.availability), String(batch.performance), String(batch.quality), String(batch.oee)]),
      [],
      ['V. LỊCH THIẾT BỊ (KHÔNG PHỤ THUỘC LỌC LÔ)'],
      ['Ngày', 'Mã máy', 'Trạng thái', 'Số phiếu', 'Chạy cả ngày (phút)', 'Chạy 06:00–22:00 (phút)', 'Kế hoạch PA3 (phút)'],
      ...(analytics.equipmentDays || []).map((day: any) => [day.date,
        (analytics.equipmentLeaderboard || []).find((eq: any) => eq.id === day.equipmentId)?.code || day.equipmentId,
        activityLabels[day.status], String(day.recordsCount), String(day.runTimeMinutes), String(day.frameRunTimeMinutes), String(day.pa3PlanTimeMinutes)]),
    ];

    const csvContent =
      '\uFEFF' +
      rows
        .map((row) =>
          row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','),
        )
        .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Bao_Cao_OEE_${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('success', 'Đã xuất báo cáo OEE');
  };

  const summary = analytics?.summary || {
    criticalEquipmentCount: 0,
    measuredEquipmentCount: 0,
    totalShiftsRecorded: 0,
    avgAvailability: 0,
    avgPerformance: 0,
    avgQuality: 0,
    avgOee: 0,
    benchmarkTarget: 85,
    totalRunTimeHours: 0,
    totalPlannedDowntimeHours: 0,
    totalUnplannedDowntimeHours: 0,
    totalGoodQty: 0,
    totalDefectQty: 0,
  };

  const leaderboard: any[] = analytics?.equipmentLeaderboard || [];
  const downtimePareto: any[] = analytics?.downtimePareto || [];
  const recentRecords: any[] = analytics?.recentRecords || [];
  const activityRows: any[] = (analytics?.equipmentDays || []).filter((day: any) =>
    (!activityEquipmentId || day.equipmentId === activityEquipmentId) && (!activityStatus || day.status === activityStatus))
    .sort((left: any, right: any) => right.date.localeCompare(left.date) || left.equipmentId.localeCompare(right.equipmentId));
  useEffect(() => { setActivityPage(0); }, [activityEquipmentId, activityStatus, startDate, endDate, selectedDepartment]);
  const activityLabels: Record<string, string> = { RUNNING: 'Có chạy máy', RECORDED_STOP: 'Có phiếu, không chạy', NO_RECORD: 'Không có phiếu' };
  const minutes = (value: number) => Number((Number(value) || 0).toFixed(2)).toLocaleString('vi-VN');

  return (
    <div className="flex flex-col gap-4">
      {/* THANH CÔNG CỤ & BỘ LỌC */}
      <Card className="flex flex-wrap items-center justify-between gap-3 p-3.5 sm:px-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Phương án OEE"
            className={selectClassName}
            value={calculationMethod}
            onChange={(e) => setCalculationMethod(e.target.value as 'PA1' | 'PA2' | 'PA3')}
          >
            <option value="PA1">PA1 — Thời gian ghi nhận</option>
            <option value="PA2">PA2 — Toàn ca mở rộng</option>
            <option value="PA3">PA3 — 06:00–22:00 mỗi ngày</option>
          </select>
          <select
            aria-label="Lọc mã lô OEE"
            className={selectClassName}
            value={batchOeeFilter}
            onChange={(e) => setBatchOeeFilter(e.target.value)}
          >
            <option value="">Tất cả lô OEE</option>
            {batchOeeFilter && !(analytics?.batchOptions || []).includes(batchOeeFilter) && (
              <option value={batchOeeFilter}>{batchOeeFilter}</option>
            )}
            {(analytics?.batchOptions || []).map((batch: string) => (
              <option key={batch} value={batch}>{batch}</option>
            ))}
          </select>
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-muted-foreground">Từ ngày:</span>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-9 w-[138px] text-xs"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-muted-foreground">Đến ngày:</span>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-9 w-[138px] text-xs"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-muted-foreground">Bộ phận:</span>
            <select
              className={`${selectClassName} min-w-[150px]`}
              value={selectedDepartment}
              onChange={(e) => setSelectedDepartment(e.target.value)}
            >
              <option value="">Tất cả bộ phận</option>
              {departments.map((d: any) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={fetchData} className="gap-1.5 text-xs">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Làm mới
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => setShowConfigModal(true)} className="gap-1.5 text-xs">
            <Settings size={14} /> Định mức ({summary.criticalEquipmentCount})
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={handleExportExcelCsv} className="gap-1.5 text-xs">
            <Download size={14} /> Xuất Excel
          </Button>
          <Button type="button" size="sm" onClick={() => handleOpenRecordModal()} className="gap-1.5 text-xs font-bold">
            <Plus size={15} /> Ghi nhận OEE
          </Button>
        </div>
      </Card>

      <Card className="px-4 py-3 text-xs text-muted-foreground">
        Thời gian ca/ngày được phân bổ giữa các lô trước khi lọc; các khoảng trùng chỉ tính một lần.
        {calculationMethod === 'PA3' && (
          <> PA3 tính 960 phút/ngày từ ngày đầu có dữ liệu đến ngày báo cáo, gồm cả ngày không có phiếu.
            Sản lượng ngoài khung 06:00–22:00 được loại theo tỷ lệ thời gian chạy. Phần thời gian ngày không có phiếu không gán cho lô cụ thể.</>
        )}
        {Boolean(analytics?.dataQuality?.estimatedTimeRecords) && (
          <div className="mt-1.5 text-amber-700 dark:text-amber-400">
            {analytics.dataQuality.estimatedTimeRecords} phiếu thiếu khung giờ đầy đủ; vị trí thời gian đang được ước tính theo ca.
          </div>
        )}
        {Boolean(analytics?.dataQuality?.estimatedOutputRecords) && (
          <div className="mt-1.5 text-amber-700 dark:text-amber-400">
            {analytics.dataQuality.estimatedOutputRecords} phiếu có sản lượng trong PA3 được quy đổi theo thời gian chạy.
          </div>
        )}
        {Boolean(analytics?.dataQuality?.reconciledRuntimeRecords) && (
          <div className="mt-1.5 text-amber-700 dark:text-amber-400">
            {analytics.dataQuality.reconciledRuntimeRecords} phiếu cũ có runtime lưu khác bảng giờ; báo cáo dùng hợp khoảng chạy đã ghi.
          </div>
        )}
        {analytics?.dataQuality?.overlappingRunMinutes > 0 && (
          <div className="mt-1.5 text-amber-700 dark:text-amber-400">
            Dữ liệu có {minutes(analytics.dataQuality.overlappingRunMinutes)} phút chạy chồng nhau; đã chia thời gian trùng, giữ sản lượng khai báo. Cần đối chiếu các phiếu cũ.
          </div>
        )}
        {analytics?.dataQuality?.estimatedRuntimeReductionMinutes > 0 && (
          <div className="mt-1.5 text-amber-700 dark:text-amber-400">
            Các phiếu thiếu giờ ghi tổng thời gian chạy vượt sức chứa khung ca {minutes(analytics.dataQuality.estimatedRuntimeReductionMinutes)} phút; đã giới hạn và phân bổ theo tỷ lệ. Cần đối chiếu giờ thực tế.
          </div>
        )}
      </Card>

      {/* 4 THẺ CHỈ SỐ OEE */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-l-4 border-l-primary p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted-foreground">OEE TỔNG HỢP ({calculationMethod})</span>
            <Award size={18} className="text-primary" />
          </div>
          <div className="my-1.5 text-2xl font-extrabold text-foreground">{summary.avgOee}%</div>
          <div className="text-xs text-muted-foreground">
            Mục tiêu: <strong className="text-foreground">{summary.benchmarkTarget}%</strong> • <strong className="text-foreground">{summary.totalShiftsRecorded}</strong> ca
          </div>
        </Card>

        <Card className="border-l-4 border-l-sky-600 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted-foreground">AVAILABILITY (A)</span>
            <Clock size={18} className="text-sky-600 dark:text-sky-400" />
          </div>
          <div className="my-1.5 text-2xl font-extrabold text-sky-600 dark:text-sky-400">{summary.avgAvailability}%</div>
          <div className="text-xs text-muted-foreground">
            Chạy: <strong className="text-foreground">{summary.totalRunTimeHours}h</strong> • Dừng sự cố: <strong className="text-destructive">{summary.totalUnplannedDowntimeHours}h</strong>
          </div>
        </Card>

        <Card className="border-l-4 border-l-emerald-600 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted-foreground">PERFORMANCE (P)</span>
            <Gauge size={18} className="text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="my-1.5 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">{summary.avgPerformance}%</div>
          <div className="text-xs text-muted-foreground">
            Thiết bị đo lường: <strong className="text-foreground">{summary.measuredEquipmentCount}/{summary.criticalEquipmentCount}</strong>
          </div>
        </Card>

        <Card className="border-l-4 border-l-amber-600 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-muted-foreground">QUALITY (Q)</span>
            <CheckCircle2 size={18} className="text-amber-600 dark:text-amber-400" />
          </div>
          <div className="my-1.5 text-2xl font-extrabold text-amber-600 dark:text-amber-400">{summary.avgQuality}%</div>
          <div className="text-xs text-muted-foreground">
            Đạt: <strong className="text-foreground">{(summary.totalGoodQty || 0).toLocaleString('vi-VN')}</strong> • Lỗi: <strong className="text-destructive">{(summary.totalDefectQty || 0).toLocaleString('vi-VN')}</strong>
          </div>
        </Card>
      </div>

      {/* BẢNG THEO DÕI OEE THEO THIẾT BỊ */}
      <Card className="p-4 sm:p-5">
        <h4 className="mb-3 mt-0 text-sm font-bold text-foreground">Theo dõi OEE theo thiết bị</h4>

        <div className="overflow-x-auto rounded-lg border border-border">
          <Table className="text-xs">
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Mã máy</TableHead>
                <TableHead>Tên thiết bị</TableHead>
                <TableHead>Bộ phận</TableHead>
                <TableHead>Định mức</TableHead>
                <TableHead className="text-center">Số ca</TableHead>
                <TableHead className="text-center">A (%)</TableHead>
                <TableHead className="text-center">P (%)</TableHead>
                <TableHead className="text-center">Q (%)</TableHead>
                <TableHead className="text-center">OEE (%)</TableHead>
                <TableHead>Đánh giá</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {leaderboard.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={11} className="py-6 text-center text-muted-foreground">
                    Chưa có thiết bị trọng yếu nào.
                  </TableCell>
                </TableRow>
              ) : (
                leaderboard.map((eq: any) => {
                  const hasData = eq.shiftsCount > 0 || (calculationMethod === 'PA3' && eq.trackedDays > 0);
                  const badgeClass = !hasData
                    ? 'border-border bg-muted text-muted-foreground'
                    : eq.oee >= (eq.oeeTarget || 85)
                      ? 'border-emerald-300 bg-emerald-500/10 text-emerald-700 dark:border-emerald-800 dark:text-emerald-400'
                      : eq.oee >= 70
                        ? 'border-amber-300 bg-amber-500/10 text-amber-700 dark:border-amber-800 dark:text-amber-400'
                        : 'border-destructive/40 bg-destructive/10 text-destructive';

                  return (
                    <TableRow key={eq.id}>
                      <TableCell>
                        <div className="font-bold text-primary">{eq.code}</div>
                        {eq.oldCode && <div className="text-[11px] text-muted-foreground">{eq.oldCode}</div>}
                      </TableCell>
                      <TableCell>
                        <div className="font-semibold text-foreground">{eq.name}</div>
                        <div className="text-[11px] text-muted-foreground">{eq.location}</div>
                      </TableCell>
                      <TableCell>{eq.department || '—'}</TableCell>
                      <TableCell>
                        <strong>{(eq.standardSpeedPerHour || 2400).toLocaleString('vi-VN')}</strong>{' '}
                        <span className="text-muted-foreground">{eq.outputUnit || 'SP'}/h</span>
                      </TableCell>
                      <TableCell className="text-center font-semibold">{eq.shiftsCount}</TableCell>
                      <TableCell className="text-center">{hasData ? `${eq.availability}%` : '—'}</TableCell>
                      <TableCell className="text-center">{hasData ? `${eq.performance}%` : '—'}</TableCell>
                      <TableCell className="text-center">{hasData ? `${eq.quality}%` : '—'}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant="outline" className={`font-bold ${badgeClass}`}>
                          {hasData ? `${eq.oee}%` : 'Chưa nhập'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span className={eq.shiftsCount > 0 ? 'text-foreground' : 'text-muted-foreground'}>
                          {eq.mainBottleneck}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Button type="button" size="sm" onClick={() => handleOpenRecordModal(eq)} className="h-7 px-2.5 text-xs font-semibold">
                            + Nhập ca
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => navigate(`/equipment/${eq.id}/operation-log-form?mode=oee`)}
                            title="Mở trang nhập OEE"
                          >
                            <QrCode size={14} />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* PHÂN TÍCH THỜI GIAN DỪNG MÁY */}
      <Card className="p-4 sm:p-5">
        <h4 className="mb-3 mt-0 text-sm font-bold text-foreground">Phân tích thời gian dừng máy</h4>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {downtimePareto.map((item: any) => (
            <div key={item.code} className="rounded-lg border border-border bg-muted/30 p-3">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">{item.label}</span>
                <Badge
                  variant="outline"
                  className={
                    item.type === 'UNPLANNED'
                      ? 'border-destructive/40 bg-destructive/10 text-[11px] font-semibold text-destructive'
                      : 'border-primary/30 bg-primary/10 text-[11px] font-semibold text-primary'
                  }
                >
                  {item.minutes}p ({item.percentage}%)
                </Badge>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full rounded-full ${item.type === 'UNPLANNED' ? 'bg-destructive' : 'bg-primary'}`}
                  style={{ width: `${Math.min(100, item.percentage)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* LỊCH THIẾT BỊ */}
      <Card className="p-4 sm:p-5">
        <h4 className="mb-2 mt-0 text-sm font-bold text-foreground">Lịch thiết bị từ ngày đầu có dữ liệu</h4>
        <div className="mb-3 text-xs text-muted-foreground">
          {summary.trackedEquipmentDays || 0} ngày thiết bị • {summary.noRecordDays || 0} ngày không có phiếu • {summary.recordedStopDays || 0} ngày có phiếu nhưng không chạy.
          Lịch này không phụ thuộc bộ lọc lô. Ngày chưa có phiếu cần đối chiếu thực tế; chưa đủ căn cứ kết luận máy không hoạt động.
        </div>
        <div className="mb-3 flex flex-wrap gap-2">
          <select className={selectClassName} aria-label="Thiết bị trong lịch" value={activityEquipmentId} onChange={(e) => setActivityEquipmentId(e.target.value)}>
            <option value="">Tất cả thiết bị</option>
            {leaderboard.map((eq: any) => <option key={eq.id} value={eq.id}>{eq.code} — {eq.name}</option>)}
          </select>
          <select className={selectClassName} aria-label="Trạng thái ngày thiết bị" value={activityStatus} onChange={(e) => setActivityStatus(e.target.value)}>
            <option value="">Tất cả trạng thái</option>
            {Object.entries(activityLabels).map(([status, label]) => <option key={status} value={status}>{label}</option>)}
          </select>
        </div>
        <div className="overflow-x-auto rounded-lg border border-border">
          <Table className="text-xs">
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Ngày</TableHead>
                <TableHead>Thiết bị</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead>Số phiếu</TableHead>
                <TableHead>Chạy cả ngày (phút)</TableHead>
                <TableHead>Chạy 06:00–22:00 (phút)</TableHead>
                <TableHead>Kế hoạch PA3 (phút)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {activityRows.slice(activityPage * 30, (activityPage + 1) * 30).map((day: any) => (
                <TableRow key={`${day.equipmentId}-${day.date}`}>
                  <TableCell>{day.date}</TableCell>
                  <TableCell className="font-semibold">{leaderboard.find((eq: any) => eq.id === day.equipmentId)?.code || day.equipmentId}</TableCell>
                  <TableCell className={day.status === 'RUNNING' ? 'font-semibold text-emerald-600 dark:text-emerald-400' : day.status === 'NO_RECORD' ? 'text-amber-700 dark:text-amber-400' : 'text-destructive'}>
                    {activityLabels[day.status]}
                  </TableCell>
                  <TableCell>{day.recordsCount}</TableCell>
                  <TableCell>{minutes(day.runTimeMinutes)}</TableCell>
                  <TableCell>{minutes(day.frameRunTimeMinutes)}</TableCell>
                  <TableCell>{day.pa3PlanTimeMinutes}</TableCell>
                </TableRow>
              ))}
              {activityRows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="py-5 text-center text-muted-foreground">
                    Chưa có ngày theo dõi trong bộ lọc này.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
        {activityRows.length > 30 && (
          <div className="mt-3 flex items-center gap-2.5">
            <Button type="button" variant="outline" size="sm" disabled={activityPage === 0} onClick={() => setActivityPage((page) => page - 1)}>Trước</Button>
            <span className="text-xs text-muted-foreground">Trang {activityPage + 1} / {Math.ceil(activityRows.length / 30)}</span>
            <Button type="button" variant="outline" size="sm" disabled={(activityPage + 1) * 30 >= activityRows.length} onClick={() => setActivityPage((page) => page + 1)}>Sau</Button>
          </div>
        )}
      </Card>

      {(analytics?.batchSummary || []).length > 0 && (
        <Card className="p-4 sm:p-5">
          <h4 className="mb-3 mt-0 text-sm font-bold text-foreground">OEE theo lô ({calculationMethod})</h4>
          <div className="overflow-x-auto rounded-lg border border-border">
            <Table className="text-xs">
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Mã lô OEE</TableHead>
                  <TableHead>Mã SP</TableHead>
                  <TableHead>Số lô</TableHead>
                  <TableHead>Số ca</TableHead>
                  <TableHead>Chạy / KH (phút)</TableHead>
                  <TableHead>A (%)</TableHead>
                  <TableHead>P (%)</TableHead>
                  <TableHead>Q (%)</TableHead>
                  <TableHead>OEE (%)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {analytics.batchSummary.map((batch: any) => (
                  <TableRow key={batch.batchOeeId}>
                    <TableCell className="font-semibold text-primary">{batch.batchOeeId}</TableCell>
                    <TableCell>{batch.productCode}</TableCell>
                    <TableCell>{batch.batchNumber}</TableCell>
                    <TableCell>{batch.shiftsCount}</TableCell>
                    <TableCell>{minutes(batch.runTimeMinutes)} / {minutes(batch.planTimeMinutes)}</TableCell>
                    <TableCell>{batch.availability}</TableCell>
                    <TableCell>{batch.performance}</TableCell>
                    <TableCell>{batch.quality}</TableCell>
                    <TableCell className="font-bold">{batch.oee}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      {/* NHẬT KÝ GHI NHẬN OEE */}
      <Card className="p-4 sm:p-5">
        <h4 className="mb-3 mt-0 text-sm font-bold text-foreground">
          Nhật ký ghi nhận OEE ({recentRecords.length})
        </h4>

        <div className="overflow-x-auto rounded-lg border border-border">
          <Table className="text-xs">
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Mã phiếu</TableHead>
                <TableHead>Ngày / Ca</TableHead>
                <TableHead>Thiết bị</TableHead>
                <TableHead>Số lô / SP</TableHead>
                <TableHead className="text-center">Chạy / KH</TableHead>
                <TableHead className="text-center">Dừng KH / Sự cố</TableHead>
                <TableHead className="text-right">Đạt / Tổng</TableHead>
                <TableHead className="text-center">A × P × Q</TableHead>
                <TableHead className="text-center">OEE (%)</TableHead>
                <TableHead>Người ghi</TableHead>
                <TableHead className="text-right">Hủy</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recentRecords.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={11} className="py-7 text-center text-muted-foreground">
                    Chưa có bản ghi OEE nào trong kỳ này.
                  </TableCell>
                </TableRow>
              ) : (
                recentRecords.map((r: any) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-semibold text-primary">{r.recordCode}</TableCell>
                    <TableCell>
                      <div className="font-semibold">{new Date(r.recordDate).toLocaleDateString('vi-VN')}</div>
                      <div className="text-[11px] text-muted-foreground">{r.shift}</div>
                    </TableCell>
                    <TableCell>
                      <div className="font-semibold">{r.equipment?.name}</div>
                      <div className="text-[11px] text-muted-foreground">{r.equipment?.code}</div>
                    </TableCell>
                    <TableCell>
                      <div className="font-semibold">{r.batchNumber || '—'}</div>
                      {r.productName && <div className="text-[11px] text-muted-foreground">{r.productName}</div>}
                      {r.batchOeeId && <div className="text-[11px] text-muted-foreground">{r.batchOeeId}</div>}
                    </TableCell>
                    <TableCell className="text-center">
                      <strong>{minutes(r.runTimeMinutes)}p</strong> / {minutes(r.planTimeMinutes ?? r.plannedProductionMinutes)}p
                      {r.allocationEstimated && <div className="text-[10px] text-amber-700 dark:text-amber-400">Có số liệu ước tính</div>}
                    </TableCell>
                    <TableCell className="text-center">
                      <span className="text-primary">{r.plannedDowntimeMinutes}p</span> /{' '}
                      <strong className={r.unplannedDowntimeMinutes > 0 ? 'text-destructive' : 'text-muted-foreground'}>
                        {r.unplannedDowntimeMinutes}p
                      </strong>
                    </TableCell>
                    <TableCell className="text-right">
                      <strong>{Number(r.goodOutput).toLocaleString('vi-VN')}</strong> /{' '}
                      {Number(r.totalOutput).toLocaleString('vi-VN')} {r.outputUnit}
                    </TableCell>
                    <TableCell className="text-center text-[11.5px] text-muted-foreground">
                      {r.availability}% × {r.performance}% × {r.quality}%
                    </TableCell>
                    <TableCell className="text-center">
                      <Badge
                        variant="outline"
                        className={`font-bold ${
                          r.oee >= 85
                            ? 'border-emerald-300 bg-emerald-500/10 text-emerald-700 dark:border-emerald-800 dark:text-emerald-400'
                            : r.oee >= 70
                              ? 'border-amber-300 bg-amber-500/10 text-amber-700 dark:border-amber-800 dark:text-amber-400'
                              : 'border-destructive/40 bg-destructive/10 text-destructive'
                        }`}
                      >
                        {r.oee}%
                      </Badge>
                    </TableCell>
                    <TableCell>{r.recordedBy?.name || '—'}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => handleVoidRecord(r)}
                        title="Hủy bản ghi"
                      >
                        <Ban size={14} />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* MODAL GHI NHẬN OEE */}
      <OeeRecordModal
        isOpen={showRecordModal}
        onClose={() => setShowRecordModal(false)}
        searchContainerRef={searchContainerRef}
        equipmentSearchQuery={equipmentSearchQuery}
        setEquipmentSearchQuery={setEquipmentSearchQuery}
        isEquipmentDropdownOpen={isEquipmentDropdownOpen}
        setIsEquipmentDropdownOpen={setIsEquipmentDropdownOpen}
        selectedEquipmentForOee={selectedEquipmentForOee}
        setSelectedEquipmentForOee={setSelectedEquipmentForOee}
        filteredModalEquipments={filteredModalEquipments}
        onSuccess={() => {
          setShowRecordModal(false);
          fetchData();
        }}
      />

      {/* MODAL ĐỊNH MỨC THIẾT BỊ */}
      <OeeConfigModal
        isOpen={showConfigModal}
        onClose={() => setShowConfigModal(false)}
        configSearch={configSearch}
        setConfigSearch={setConfigSearch}
        speedConfigEquipmentId={speedConfigEquipmentId}
        setSpeedConfigEquipmentId={setSpeedConfigEquipmentId}
        speedConfigRows={speedConfigRows}
        setSpeedConfigRows={setSpeedConfigRows}
        savingConfigId={savingConfigId}
        saveProductSpeeds={saveProductSpeeds}
        allEquipments={allEquipments}
        editingConfigs={editingConfigs}
        setEditingConfigs={setEditingConfigs}
        loadingSpeedConfigs={loadingSpeedConfigs}
        openProductSpeeds={openProductSpeeds}
        handleSaveEquipmentConfig={handleSaveEquipmentConfig}
      />
      {/* MODAL HỦY BẢN GHI OEE */}
      <Modal
        isOpen={Boolean(voidTargetRecord)}
        onClose={() => !voidSubmitting && setVoidTargetRecord(null)}
        title={voidTargetRecord ? `Hủy bản ghi OEE ${voidTargetRecord.recordCode}` : 'Hủy bản ghi OEE'}
        maxWidth="460px"
      >
        {voidTargetRecord && (
          <form onSubmit={handleConfirmVoidRecord} className="flex flex-col gap-4">
            <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
              Thiết bị: <strong className="text-foreground">{voidTargetRecord.equipment?.name || '---'}</strong> • Mã phiếu:{' '}
              <strong className="text-primary">{voidTargetRecord.recordCode}</strong>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">
                Lý do hủy bản ghi OEE <span className="text-destructive">*</span>
              </Label>
              <Textarea
                rows={3}
                required
                placeholder="Nhập lý do hủy bản ghi OEE..."
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={voidSubmitting}
                onClick={() => setVoidTargetRecord(null)}
              >
                Đóng
              </Button>
              <Button
                type="submit"
                variant="destructive"
                size="sm"
                disabled={voidSubmitting || !voidReason.trim()}
                className="gap-1.5"
              >
                <Ban className="h-3.5 w-3.5" />
                {voidSubmitting ? 'Đang hủy...' : 'Xác nhận hủy'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
export default OeeManagementSection;
