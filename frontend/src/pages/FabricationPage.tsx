import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Hammer,
  Plus,
  RefreshCw,
  Filter,
  Clock,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Trash2,
  User,
} from 'lucide-react';
import { PageHeader, KpiCard, FilterBar, SearchInput, EmptyState } from '../components/common';
import { StatusBadge } from '../components/common/Badge';
import { CardListSkeleton } from '../components/common/Skeleton';
import { useFabricationPage, FabricationJobItem } from '../hooks/useFabricationPage';
import { usePermissions } from '../hooks/usePermissions';
import { FabricationTable } from '../components/fabrication/FabricationTable';
import { FabricationCreateModal } from '../components/fabrication/FabricationCreateModal';
import { FabricationDetailView } from '../components/fabrication/FabricationDetailView';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const STATUS_TABS = [
  { id: '', label: 'Tất cả' },
  { id: 'ASSIGNED', label: 'Chờ làm' },
  { id: 'IN_PROGRESS', label: 'Đang làm' },
  { id: 'ON_HOLD', label: 'Tạm dừng' },
  { id: 'COMPLETED', label: 'Hoàn thành' },
  { id: 'CLOSED', label: 'Đã đóng' },
  { id: 'CANCELLED', label: 'Đã hủy' },
];

export const FabricationPage: React.FC = () => {
  const { id: urlJobId } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { can, isAdmin } = usePermissions();
  const canDelete = isAdmin || can('fabrication:delete');

  const [selectedJobId, setSelectedJobId] = useState<string | null>(urlJobId || null);
  const [masterPage, setMasterPage] = useState<number>(1);
  const masterPageSize = 10;

  const {
    jobs,
    loading,
    statusFilter,
    setStatusFilter,
    categoryFilter,
    setCategoryFilter,
    searchTerm,
    setSearchTerm,
    resetFilters,
    fetchJobs,
    stats,
    technicians,
    equipments,
    departments,
    handleDepartmentChange,
    isCreateModalOpen,
    setIsCreateModalOpen,
    handleCreateSuccess,
    handleDelete,
  } = useFabricationPage();

  useEffect(() => {
    setSelectedJobId(urlJobId || null);
  }, [urlJobId]);

  const handleSelectJob = (job: FabricationJobItem) => {
    setSelectedJobId(job.id);
    navigate(`/fabrication/${job.id}`);
  };

  const handleCloseDetail = () => {
    setSelectedJobId(null);
    navigate('/fabrication');
  };

  const getCategoryLabel = (cat: string) => {
    switch (cat) {
      case 'FABRICATION':
        return 'Gia công cơ khí';
      case 'NEW_MAKING':
        return 'Chế tạo mới';
      case 'MODIFICATION':
        return 'Cải tiến kỹ thuật';
      case 'INSTALLATION':
        return 'Lắp đặt / Di dời';
      case 'INFRASTRUCTURE':
        return 'Hạ tầng xưởng';
      default:
        return 'Khác';
    }
  };

  const totalMasterPages = Math.ceil(jobs.length / masterPageSize) || 1;
  const paginatedMasterJobs = useMemo(() => {
    const start = (masterPage - 1) * masterPageSize;
    return jobs.slice(start, start + masterPageSize);
  }, [jobs, masterPage, masterPageSize]);

  return (
    <div className="h-full">
      {!selectedJobId ? (
        <div className="space-y-4">
          <PageHeader
            title="Gia công & Chế tạo"
            actions={(
              <Button onClick={() => setIsCreateModalOpen(true)} className="gap-1.5">
                <Plus className="h-4 w-4" /> Tạo công việc
              </Button>
            )}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            <KpiCard
              title="Tổng công việc"
              value={stats.total}
              icon={Filter}
              footer="Tất cả phiếu"
              onClick={() => setStatusFilter('')}
            />
            <KpiCard
              title="Chờ thực hiện"
              value={stats.assigned}
              icon={Clock}
              variant="warning"
              footer="Chưa thực hiện"
              onClick={() => setStatusFilter('ASSIGNED')}
            />
            <KpiCard
              title="Đang gia công"
              value={stats.inProgress}
              icon={RefreshCw}
              variant="info"
              footer="Đang làm việc"
              onClick={() => setStatusFilter('IN_PROGRESS')}
            />
            <KpiCard
              title="Đã xong / Nghiệm thu"
              value={stats.completed + stats.closed}
              icon={CheckCircle2}
              variant="success"
              footer="Đã hoàn thành"
              onClick={() => setStatusFilter('COMPLETED')}
            />
          </div>

          <FilterBar
            hasActiveFilters={Boolean(statusFilter || categoryFilter || searchTerm)}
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
                className="form-select h-8 w-full sm:w-[170px] text-xs"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="">Tất cả loại hình</option>
                <option value="FABRICATION">Gia công chi tiết</option>
                <option value="NEW_MAKING">Chế tạo mới</option>
                <option value="MODIFICATION">Cải tiến / Kaizen</option>
                <option value="INSTALLATION">Lắp đặt & Di dời</option>
                <option value="INFRASTRUCTURE">Hạ tầng xưởng</option>
                <option value="OTHER">Công việc khác</option>
              </select>

              <div className="w-full sm:w-[220px]">
                <SearchInput
                  placeholder="Tìm mã phiếu, tên việc, xưởng..."
                  value={searchTerm}
                  onChange={setSearchTerm}
                />
              </div>

              <Button variant="outline" size="icon" className="h-8 w-8" onClick={fetchJobs} title="Làm mới">
                <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
              </Button>
            </div>
          </FilterBar>

          <FabricationTable
            jobs={jobs}
            loading={loading}
            onSelectJob={handleSelectJob}
            onDeleteJob={handleDelete}
          />
        </div>
      ) : (
        <div className="master-detail-container">
          <div className={cn('master-pane', selectedJobId && 'has-selection')}>
            <div className="flex items-center justify-between border-b border-border bg-card px-3.5 py-2.5">
              <h2 className="text-sm font-semibold text-foreground">Danh sách phiếu</h2>
              <Button variant="outline" size="sm" className="h-7 gap-1 px-2.5 text-xs" onClick={handleCloseDetail}>
                <ChevronLeft className="h-3.5 w-3.5" /> Trở về
              </Button>
            </div>

            <div className="flex-1 overflow-y-auto bg-muted/30 p-3 space-y-2">
              {loading ? (
                <CardListSkeleton count={5} />
              ) : jobs.length === 0 ? (
                <EmptyState compact minHeight={140} title="Không có phiếu gia công" />
              ) : (
                paginatedMasterJobs.map((job) => {
                  const isSelected = selectedJobId === job.id;
                  return (
                    <div
                      key={job.id}
                      onClick={() => handleSelectJob(job)}
                      className={cn(
                        'cursor-pointer rounded-lg border p-3 transition-all space-y-1.5',
                        isSelected
                          ? 'border-primary bg-primary/5 shadow-sm'
                          : 'border-border bg-card hover:bg-accent/50'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-primary">
                          {job.orderCode}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <StatusBadge status={job.status} />
                          {canDelete && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 text-destructive hover:text-destructive"
                              title="Xóa phiếu"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDelete(job.id);
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>
                      <div className="text-sm font-medium text-foreground line-clamp-1">{job.title}</div>
                      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1 truncate">
                          <Hammer className="h-3 w-3 shrink-0" /> {getCategoryLabel(job.category)}
                        </span>
                        <span className="inline-flex items-center gap-1 shrink-0">
                          <User className="h-3 w-3" /> {job.assignedTechnician?.name || 'Chưa phân công'}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {jobs.length > 0 && (
              <div className="flex items-center justify-between border-t border-border bg-card px-3 py-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-7 w-7"
                  disabled={masterPage === 1}
                  onClick={() => setMasterPage((prev) => Math.max(1, prev - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <span className="text-xs text-muted-foreground">
                  Trang {masterPage} / {totalMasterPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-7 w-7"
                  disabled={masterPage >= totalMasterPages}
                  onClick={() => setMasterPage((prev) => Math.min(totalMasterPages, prev + 1))}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>

          <div className="detail-pane">
            <FabricationDetailView
              jobId={selectedJobId}
              onClose={handleCloseDetail}
              onUpdated={() => {
                fetchJobs();
              }}
              onDeleted={() => {
                handleCloseDetail();
                fetchJobs();
              }}
            />
          </div>
        </div>
      )}

      <FabricationCreateModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={handleCreateSuccess}
        technicians={technicians}
        equipments={equipments}
        departments={departments}
        onDepartmentChange={handleDepartmentChange}
      />
    </div>
  );
};

export default FabricationPage;
