import React from 'react';
import { FeedbackModal } from '../components/feedback/FeedbackModal';
import { FeedbackDetailModal } from '../components/feedback/FeedbackDetailModal';
import { FeedbackTable } from '../components/feedback/FeedbackTable';
import {
  MessageSquarePlus,
  RefreshCw,
  Filter,
  CheckCircle2,
  Clock,
  X,
} from 'lucide-react';
import { FilterBar, KpiCard, PageHeader, SearchInput } from '../components/common';
import { useFeedbacksPage } from '../hooks/useFeedbacksPage';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const STATUS_TABS = [
  { id: '', label: 'Tất cả' },
  { id: 'PENDING', label: 'Chờ xử lý' },
  { id: 'IN_PROGRESS', label: 'Đang xử lý' },
  { id: 'RESOLVED', label: 'Đã hoàn thành' },
  { id: 'REJECTED', label: 'Từ chối' },
  { id: 'CLOSED', label: 'Đã đóng' },
];

export const FeedbacksPage: React.FC = () => {
  const {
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
    isCreateModalOpen,
    setIsCreateModalOpen,
    selectedFeedback,
    setSelectedFeedback,
    previewImage,
    setPreviewImage,
    stats: { totalCount, pendingCount, inProgressCount, resolvedCount },
  } = useFeedbacksPage();

  return (
    <div className="space-y-4">
      <PageHeader
        title="Góp ý & Báo lỗi ứng dụng"
        actions={(
          <Button onClick={() => setIsCreateModalOpen(true)} className="gap-1.5">
            <MessageSquarePlus className="h-4 w-4" /> Gửi góp ý / Báo lỗi
          </Button>
        )}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <KpiCard title="Tổng yêu cầu" value={totalCount} icon={Filter} footer="Tất cả các loại" onClick={() => setStatusFilter('')} />
        <KpiCard title="Chờ xử lý" value={pendingCount} icon={Clock} variant="warning" footer="Mới tiếp nhận" onClick={() => setStatusFilter('PENDING')} />
        <KpiCard title="Đang xử lý" value={inProgressCount} icon={RefreshCw} variant="info" footer="Đang khắc phục" onClick={() => setStatusFilter('IN_PROGRESS')} />
        <KpiCard title="Đã hoàn thành" value={resolvedCount} icon={CheckCircle2} variant="success" footer="Đã phát hành" onClick={() => setStatusFilter('RESOLVED')} />
      </div>

      <FilterBar
        hasActiveFilters={Boolean(statusFilter || typeFilter || searchTerm)}
        onReset={resetFilters}
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {STATUS_TABS.map((tab) => (
            <Button
              key={tab.id}
              type="button"
              size="sm"
              variant={statusFilter === tab.id ? 'default' : 'outline'}
              className="h-8 px-2.5 text-xs"
              onClick={() => setStatusFilter(tab.id)}
            >
              {tab.label}
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 ml-auto">
          <select
            className="form-select h-8 w-full sm:w-[145px] text-xs"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="">Tất cả loại</option>
            <option value="BUG">Báo lỗi (BUG)</option>
            <option value="FEATURE">Tính năng mới</option>
            <option value="IMPROVEMENT">Cải tiến</option>
            <option value="OTHER">Khác</option>
          </select>

          <div className="w-full sm:w-[220px]">
            <SearchInput
              placeholder="Tìm mã, nội dung, người gửi..."
              value={searchTerm}
              onChange={setSearchTerm}
            />
          </div>

          <Button variant="outline" size="icon" className="h-8 w-8" onClick={fetchFeedbacks} title="Làm mới">
            <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
          </Button>
        </div>
      </FilterBar>

      <FeedbackTable
        feedbacks={feedbacks}
        loading={loading}
        onSelectFeedback={setSelectedFeedback}
        onPreviewImage={setPreviewImage}
      />

      <FeedbackModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={fetchFeedbacks}
      />

      <FeedbackDetailModal
        feedback={selectedFeedback}
        isOpen={!!selectedFeedback}
        onClose={() => setSelectedFeedback(null)}
        onUpdated={fetchFeedbacks}
      />

      {previewImage && (
        <div
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="relative max-h-[90vh] max-w-[90vw]" onClick={(e) => e.stopPropagation()}>
            <Button
              variant="secondary"
              size="icon"
              className="absolute -right-3 -top-3 h-8 w-8 rounded-full shadow-md"
              onClick={() => setPreviewImage(null)}
            >
              <X className="h-4 w-4" />
            </Button>
            <img
              src={previewImage}
              alt="Preview"
              className="max-h-[85vh] max-w-full rounded-lg object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
};
