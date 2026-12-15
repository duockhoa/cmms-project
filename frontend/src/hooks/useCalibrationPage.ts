import { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { api } from '../services/api';
import { useDebouncedValue } from './useDebouncedValue';
import { useRealtimeSync } from './useRealtimeSync';
import { useToast, useConfirmDialog } from '../components/common/Toast';
import {
  CalibrationAssetItem,
  CalibrationSummary,
  CALIBRATION_TYPE_LABELS,
  MEASUREMENT_GROUP_LABELS,
  ASSET_STATUS_LABELS,
  DUE_STATUS_LABELS,
  formatVnDate,
} from '../components/calibration/calibration.constants';

export function useCalibrationPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();
  const { confirm } = useConfirmDialog();

  const [items, setItems] = useState<CalibrationAssetItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(25);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summary, setSummary] = useState<CalibrationSummary | null>(null);

  // Filters
  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const debouncedSearch = useDebouncedValue(search, 350);
  const [department, setDepartment] = useState('ALL');
  const [measurementGroup, setMeasurementGroup] = useState('ALL');
  const [calibrationType, setCalibrationType] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [dueStatus, setDueStatus] = useState('ALL');
  const [missingCode, setMissingCode] = useState(false);

  // Selection for batch actions
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Equipment list for optional linking
  const [equipmentOptions, setEquipmentOptions] = useState<
    Array<{ id: string; code: string; oldCode?: string; name: string; department?: string }>
  >([]);

  const requestIdRef = useRef(0);

  // Sync URL ?search= param on navigation (e.g. from notification click)
  useEffect(() => {
    const urlSearch = searchParams.get('search');
    if (urlSearch && urlSearch !== search) {
      setSearch(urlSearch);
      setPage(1);
    }
  }, [searchParams]);

  const loadSummary = useCallback(async () => {
    setSummaryLoading(true);
    try {
      const res = await api.getCalibrationSummary();
      setSummary(res);
    } catch (err: any) {
      console.error('Lỗi tải tổng quan kiểm định:', err);
    } finally {
      setSummaryLoading(false);
    }
  }, []);

  const loadAssets = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    try {
      const res = await api.getCalibrationAssets({
        search: debouncedSearch.trim() || undefined,
        department: department !== 'ALL' ? department : undefined,
        measurementGroup: measurementGroup !== 'ALL' ? measurementGroup : undefined,
        calibrationType: calibrationType !== 'ALL' ? calibrationType : undefined,
        status: status !== 'ALL' ? status : undefined,
        dueStatus: dueStatus !== 'ALL' ? dueStatus : undefined,
        missingCode: missingCode ? 'true' : undefined,
        page,
        limit,
      });
      if (reqId !== requestIdRef.current) return;
      const list = Array.isArray(res?.data) ? res.data : Array.isArray(res?.items) ? res.items : [];
      setItems(list);
      setTotal(res?.meta?.total ?? res?.total ?? list.length);
      setTotalPages(res?.meta?.totalPages ?? res?.totalPages ?? 1);
    } catch (err: any) {
      if (reqId !== requestIdRef.current) return;
      toast.error('Lỗi tải dữ liệu', err?.message || 'Không thể tải danh sách thiết bị kiểm định');
    } finally {
      if (reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [
    debouncedSearch,
    department,
    measurementGroup,
    calibrationType,
    status,
    dueStatus,
    missingCode,
    page,
    limit,
    toast,
  ]);

  const refreshAll = useCallback(() => {
    void loadAssets();
    void loadSummary();
  }, [loadAssets, loadSummary]);

  useEffect(() => {
    void loadAssets();
  }, [loadAssets]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  // Load equipment list once for optional linking in modal
  useEffect(() => {
    api.catalog
      .getEquipment()
      .then((res: any) => {
        const list = Array.isArray(res) ? res : Array.isArray(res?.items) ? res.items : [];
        setEquipmentOptions(list);
      })
      .catch(() => {});
  }, []);

  useRealtimeSync(['CALIBRATION_ASSET'], refreshAll);

  // Reset page when filters change
  const handleSearchChange = useCallback(
    (val: string) => {
      setSearch(val);
      setPage(1);
      if (searchParams.has('search') && !val.trim()) {
        const next = new URLSearchParams(searchParams);
        next.delete('search');
        setSearchParams(next, { replace: true });
      }
    },
    [searchParams, setSearchParams],
  );

  const resetFilters = useCallback(() => {
    setSearch('');
    setDepartment('ALL');
    setMeasurementGroup('ALL');
    setCalibrationType('ALL');
    setStatus('ALL');
    setDueStatus('ALL');
    setMissingCode(false);
    setPage(1);
    setSelectedIds([]);
  }, []);

  const applyKpiFilter = useCallback(
    (kpi: 'ALL' | 'OVERDUE' | 'DUE_SOON' | 'SENT_TO_PARTNER' | 'MISSING_CODE') => {
      setPage(1);
      setSelectedIds([]);
      if (kpi === 'ALL') {
        setStatus('ALL');
        setDueStatus('ALL');
        setMissingCode(false);
      } else if (kpi === 'OVERDUE') {
        setStatus('ALL');
        setDueStatus('OVERDUE');
        setMissingCode(false);
      } else if (kpi === 'DUE_SOON') {
        setStatus('ALL');
        setDueStatus('DUE_SOON');
        setMissingCode(false);
      } else if (kpi === 'SENT_TO_PARTNER') {
        setStatus('SENT_TO_PARTNER');
        setDueStatus('ALL');
        setMissingCode(false);
      } else if (kpi === 'MISSING_CODE') {
        setStatus('ALL');
        setDueStatus('ALL');
        setMissingCode(true);
      }
    },
    [],
  );

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }, []);

  const toggleSelectAllPage = useCallback(() => {
    const pageIds = items.map((i) => i.id);
    const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  }, [items, selectedIds]);

  const clearSelection = useCallback(() => setSelectedIds([]), []);

  const handleDeleteAsset = useCallback(
    async (asset: CalibrationAssetItem) => {
      const ok = await confirm(
        'Xóa thiết bị kiểm định',
        `Bạn có chắc chắn muốn xóa thiết bị "${asset.name}" (${asset.code}) khỏi danh mục theo dõi?`,
        { confirmText: 'Xóa', type: 'danger' },
      );
      if (!ok) return;
      try {
        await api.deleteCalibrationAsset(asset.id);
        toast.success('Đã xóa', `Đã xóa thiết bị ${asset.code}`);
        setSelectedIds((prev) => prev.filter((id) => id !== asset.id));
        refreshAll();
      } catch (err: any) {
        toast.error('Xóa thất bại', err?.message || 'Không thể xóa thiết bị');
      }
    },
    [confirm, toast, refreshAll],
  );

  const handleBatchSend = useCallback(
    async (assetIds: string[], partnerName?: string, notes?: string) => {
      try {
        const res = await api.batchSendCalibration({ assetIds, partnerName, notes });
        toast.success(
          'Đã đánh dấu gửi đối tác',
          `Đã chuyển ${res?.updated ?? assetIds.length} thiết bị sang trạng thái "Đang gửi đối tác".`,
        );
        setSelectedIds([]);
        refreshAll();
        return true;
      } catch (err: any) {
        toast.error('Thao tác thất bại', err?.message || 'Không thể cập nhật trạng thái gửi đối tác');
        return false;
      }
    },
    [toast, refreshAll],
  );

  const handleExportExcel = useCallback(async () => {
    try {
      toast.info('Đang xuất Excel...', 'Vui lòng chờ trong giây lát');
      const res = await api.getCalibrationAssets({
        search: debouncedSearch.trim() || undefined,
        department: department !== 'ALL' ? department : undefined,
        measurementGroup: measurementGroup !== 'ALL' ? measurementGroup : undefined,
        calibrationType: calibrationType !== 'ALL' ? calibrationType : undefined,
        status: status !== 'ALL' ? status : undefined,
        dueStatus: dueStatus !== 'ALL' ? dueStatus : undefined,
        missingCode: missingCode ? 'true' : undefined,
        page: 1,
        limit: 500,
      });
      const rows: CalibrationAssetItem[] = Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res?.items)
          ? res.items
          : [];
      const exportData = rows.map((a, idx) => ({
        STT: idx + 1,
        'Mã hệ thống': a.code,
        'Mã thiết bị (nội bộ)': a.internalCode || 'Chưa có mã',
        'Bộ phận quản lý': a.department,
        'Tên thiết bị': a.name,
        'Phân loại': CALIBRATION_TYPE_LABELS[a.calibrationType] || a.calibrationType,
        'Nhóm đo lường': MEASUREMENT_GROUP_LABELS[a.measurementGroup] || a.measurementGroup,
        'Bộ phận / Chỉ tiêu hiệu chuẩn': a.indicator,
        'Vị trí (Location)': a.location || '',
        'Chu kỳ (tháng)': a.cycleMonths ?? '',
        'Ngày HC/KĐ trước': formatVnDate(a.lastCalibrationDate),
        'Ngày HC/KĐ tới': formatVnDate(a.nextDueDate),
        'Tình trạng hạn': DUE_STATUS_LABELS[a.dueStatus] || a.dueStatus,
        'Trạng thái': ASSET_STATUS_LABELS[a.status] || a.status,
        'Đối tác mặc định': a.defaultPartner || '',
        'Ghi chú': a.notes || '',
      }));
      const ws = XLSX.utils.json_to_sheet(exportData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'KiemDinh_HieuChuan');
      const today = new Date().toISOString().slice(0, 10);
      XLSX.writeFile(wb, `Danh_sach_Kiem_dinh_Hieu_chuan_${today}.xlsx`);
      toast.success('Xuất Excel thành công', `Đã xuất ${rows.length} thiết bị.`);
    } catch (err: any) {
      toast.error('Xuất Excel thất bại', err?.message || 'Lỗi không xác định');
    }
  }, [
    debouncedSearch,
    department,
    measurementGroup,
    calibrationType,
    status,
    dueStatus,
    missingCode,
    toast,
  ]);

  return {
    items,
    total,
    page,
    setPage,
    limit,
    totalPages,
    loading,
    summary,
    summaryLoading,
    search,
    handleSearchChange,
    department,
    setDepartment: (v: string) => {
      setDepartment(v);
      setPage(1);
    },
    measurementGroup,
    setMeasurementGroup: (v: string) => {
      setMeasurementGroup(v);
      setPage(1);
    },
    calibrationType,
    setCalibrationType: (v: string) => {
      setCalibrationType(v);
      setPage(1);
    },
    status,
    setStatus: (v: string) => {
      setStatus(v);
      setPage(1);
    },
    dueStatus,
    setDueStatus: (v: string) => {
      setDueStatus(v);
      setPage(1);
    },
    missingCode,
    setMissingCode: (v: boolean) => {
      setMissingCode(v);
      setPage(1);
    },
    resetFilters,
    applyKpiFilter,
    selectedIds,
    toggleSelect,
    toggleSelectAllPage,
    clearSelection,
    equipmentOptions,
    refreshAll,
    handleDeleteAsset,
    handleBatchSend,
    handleExportExcel,
  };
}
