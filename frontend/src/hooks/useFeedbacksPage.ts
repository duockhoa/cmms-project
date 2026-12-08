import { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../services/api';
import { useRealtimeSync } from './useRealtimeSync';
import { useDebouncedValue } from './useDebouncedValue';

export function useFeedbacksPage() {
  const [feedbacks, setFeedbacks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebouncedValue(searchTerm, 350);
  const requestIdRef = useRef(0);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedFeedback, setSelectedFeedback] = useState<any | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const fetchFeedbacks = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    try {
      const data = await api.getFeedbacks({
        status: statusFilter || undefined,
        type: typeFilter || undefined,
        search: debouncedSearchTerm.trim() || undefined,
      });
      if (reqId !== requestIdRef.current) return;
      setFeedbacks(Array.isArray(data) ? data : (data?.items || []));
    } catch (err) {
      if (reqId === requestIdRef.current) {
        console.error('Lỗi khi tải danh sách góp ý/báo lỗi:', err);
        setFeedbacks([]);
      }
    } finally {
      if (reqId === requestIdRef.current) setLoading(false);
    }
  }, [statusFilter, typeFilter, debouncedSearchTerm]);

  useEffect(() => {
    fetchFeedbacks();
  }, [fetchFeedbacks]);

  // Real-time synchronization via WebSocket
  useRealtimeSync(['FEEDBACK'], fetchFeedbacks);

  const resetFilters = useCallback(() => {
    setStatusFilter('');
    setTypeFilter('');
    setSearchTerm('');
  }, []);

  // Status stats
  const totalCount = feedbacks.length;
  const pendingCount = feedbacks.filter(f => f.status === 'PENDING').length;
  const inProgressCount = feedbacks.filter(f => f.status === 'IN_PROGRESS').length;
  const resolvedCount = feedbacks.filter(f => f.status === 'RESOLVED' || f.status === 'CLOSED').length;

  return {
    feedbacks,
    loading,
    statusFilter,
    setStatusFilter,
    typeFilter,
    setTypeFilter,
    searchTerm,
    setSearchTerm,
    resetFilters,
    fetchFeedbacks,

    // Modals & Overlays
    isCreateModalOpen,
    setIsCreateModalOpen,
    selectedFeedback,
    setSelectedFeedback,
    previewImage,
    setPreviewImage,

    // Statistics
    stats: {
      totalCount,
      pendingCount,
      inProgressCount,
      resolvedCount,
    },
  };
}
