import { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../services/api';
import { useDebouncedValue } from './useDebouncedValue';
import { useRealtimeSync } from './useRealtimeSync';
import { useToast } from '../components/common/Toast';
import {
  ProcurementCase,
  ProcurementSummary,
} from '../components/procurement/procurement.constants';

export function useProcurementPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();

  const [items, setItems] = useState<ProcurementCase[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(25);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [summary, setSummary] = useState<ProcurementSummary | null>(null);
  const [dkRequestWebUrl, setDkRequestWebUrl] = useState('http://localhost:3002');

  // Filters
  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const debouncedSearch = useDebouncedValue(search, 350);
  const [status, setStatus] = useState('ALL');
  const [purchaseCategory, setPurchaseCategory] = useState('ALL');
  const [department, setDepartment] = useState('ALL');

  // Master data for handover modal
  const [locations, setLocations] = useState<Array<{ id: string; name: string }>>([]);
  const [categories, setCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [inventoryItems, setInventoryItems] = useState<
    Array<{ id: string; itemCode: string; name: string; unit: string }>
  >([]);

  const requestIdRef = useRef(0);

  useEffect(() => {
    const urlSearch = searchParams.get('search');
    if (urlSearch && urlSearch !== search) {
      setSearch(urlSearch);
      setPage(1);
    }
  }, [searchParams]);

  const loadSummary = useCallback(async () => {
    try {
      const res = await api.getProcurementSummary();
      setSummary(res);
      if (res?.dkRequestWebUrl) setDkRequestWebUrl(res.dkRequestWebUrl);
    } catch (err: any) {
      console.error('Lỗi tải tổng quan mua sắm:', err);
    }
  }, []);

  const loadCases = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    try {
      const res = await api.getProcurementCases({
        search: debouncedSearch.trim() || undefined,
        status: status !== 'ALL' ? status : undefined,
        purchaseCategory: purchaseCategory !== 'ALL' ? purchaseCategory : undefined,
        department: department !== 'ALL' ? department : undefined,
        page,
        limit,
      });
      if (reqId !== requestIdRef.current) return;
      const list = Array.isArray(res?.data) ? res.data : [];
      setItems(list);
      setTotal(res?.meta?.total ?? list.length);
      setTotalPages(res?.meta?.totalPages ?? 1);
      if (res?.dkRequestWebUrl) setDkRequestWebUrl(res.dkRequestWebUrl);
    } catch (err: any) {
      if (reqId !== requestIdRef.current) return;
      toast.error('Lỗi tải dữ liệu', err?.message || 'Không thể tải danh sách hồ sơ mua sắm');
    } finally {
      if (reqId === requestIdRef.current) setLoading(false);
    }
  }, [debouncedSearch, status, purchaseCategory, department, page, limit, toast]);

  const refreshAll = useCallback(() => {
    void loadCases();
    void loadSummary();
  }, [loadCases, loadSummary]);

  useEffect(() => {
    void loadCases();
  }, [loadCases]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  // Load master lists for handover modal
  useEffect(() => {
    api.getLocations()
      .then((res: any) => setLocations(Array.isArray(res) ? res : res?.data || []))
      .catch(() => {});
    api.getEquipmentCategories()
      .then((res: any) => setCategories(Array.isArray(res) ? res : res?.data || []))
      .catch(() => {});
    api.catalog
      .getInventory()
      .then((res: any) =>
        setInventoryItems(Array.isArray(res) ? res : Array.isArray(res?.items) ? res.items : []),
      )
      .catch(() => {});
  }, []);

  useRealtimeSync(['PROCUREMENT_CASE'], refreshAll);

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
    setStatus('ALL');
    setPurchaseCategory('ALL');
    setDepartment('ALL');
    setPage(1);
  }, []);

  const handleSyncFromRequest = useCallback(async () => {
    setSyncing(true);
    try {
      const res = await api.syncProcurementFromRequest();
      toast.success(
        'Đồng bộ từ DK Request hoàn tất',
        `Tìm thấy ${res?.fetched ?? 0} PR đã duyệt • Tạo mới: ${res?.created ?? 0} • Cập nhật: ${res?.updated ?? 0}`,
      );
      refreshAll();
    } catch (err: any) {
      toast.error('Đồng bộ thất bại', err?.message || 'Không kết nối được DK Request');
    } finally {
      setSyncing(false);
    }
  }, [toast, refreshAll]);

  return {
    items,
    total,
    page,
    setPage,
    limit,
    totalPages,
    loading,
    syncing,
    summary,
    dkRequestWebUrl,
    search,
    handleSearchChange,
    status,
    setStatus: (v: string) => {
      setStatus(v);
      setPage(1);
    },
    purchaseCategory,
    setPurchaseCategory: (v: string) => {
      setPurchaseCategory(v);
      setPage(1);
    },
    department,
    setDepartment: (v: string) => {
      setDepartment(v);
      setPage(1);
    },
    resetFilters,
    locations,
    categories,
    inventoryItems,
    refreshAll,
    handleSyncFromRequest,
  };
}
