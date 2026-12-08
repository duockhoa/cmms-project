import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { api } from '../services/api';
import { useToast } from '../components/common/Toast';
import { useDebouncedValue } from './useDebouncedValue';

export function useInventoryIssues(onRefreshParent?: () => void) {
  const toast = useToast();

  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [filterType, setFilterType] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 350);
  const requestIdRef = useRef(0);

  // Modal Direct Issue State
  const [isIssueModalOpen, setIsIssueModalOpen] = useState(false);
  const [inventoryList, setInventoryList] = useState<any[]>([]);
  const [submitting, setSubmitting] = useState(false);

  // Load all export transactions (Server-side search & type filter)
  const loadTransactions = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    try {
      setLoading(true);
      const res = await api.getAllInventoryTransactions({
        limit: 500,
        type: filterType !== 'ALL' ? filterType : undefined,
        search: debouncedSearch.trim() || undefined,
      });
      if (reqId !== requestIdRef.current) return;
      const allTx = Array.isArray(res) ? res : res?.data || [];

      // Lọc các giao dịch thuộc nhóm xuất
      const issueTypes = new Set(['ISSUE', 'ISSUE_WORK_ORDER', 'ISSUE_FABRICATION', 'ISSUE_INTERNAL', 'ADJUST_OUT']);
      const issues = allTx.filter((t: any) => issueTypes.has(t.transactionType));
      setTransactions(issues);
    } catch (err: any) {
      if (reqId === requestIdRef.current) {
        console.error('Lỗi tải lịch sử xuất kho:', err);
        toast.error('Lỗi nạp dữ liệu', err.message || 'Không thể tải lịch sử xuất kho');
      }
    } finally {
      if (reqId === requestIdRef.current) setLoading(false);
    }
  }, [filterType, debouncedSearch, toast]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  // Open Direct Issue Modal & load items
  const openIssueModal = async () => {
    setIsIssueModalOpen(true);
    if (inventoryList.length === 0) {
      try {
        const items = await api.getInventory();
        const list = Array.isArray(items) ? items : (items as any)?.data || [];
        setInventoryList(list);
      } catch (err) {
        console.error('Lỗi tải danh mục vật tư:', err);
      }
    }
  };

  const closeIssueModal = () => {
    setIsIssueModalOpen(false);
  };

  // Submit direct issue
  const submitDirectIssue = async (data: {
    inventoryItemId: string;
    quantity: number;
    reason: string;
    referenceCode?: string;
  }) => {
    try {
      setSubmitting(true);
      await api.directIssueInventory(data);
      toast.success('Thành công', 'Xuất kho thành công!');
      closeIssueModal();
      loadTransactions();
      if (onRefreshParent) onRefreshParent();
      return true;
    } catch (err: any) {
      toast.error('Lỗi xuất kho', err.message || 'Có lỗi xảy ra khi xuất kho');
      return false;
    } finally {
      setSubmitting(false);
    }
  };

  // Transactions are filtered on server
  const filteredTransactions = useMemo(() => transactions, [transactions]);

  return {
    transactions: filteredTransactions,
    rawCount: transactions.length,
    loading,
    loadTransactions,

    // Filters
    search,
    setSearch,
    filterType,
    setFilterType,

    // Issue Modal
    isIssueModalOpen,
    openIssueModal,
    closeIssueModal,
    inventoryList,
    submitting,
    submitDirectIssue,
  };
}
