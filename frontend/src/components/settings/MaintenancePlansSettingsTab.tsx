import React from 'react';
import { Modal } from '../common/Modal';
import { MaintenanceScheduleTab } from '../maintenance/MaintenanceScheduleTab';
import { CreateScheduleModal } from '../maintenance/CreateScheduleModal';
import { ScheduleLogModal } from '../maintenance/ScheduleLogModal';
import { useMaintenancePage } from '../../hooks/useMaintenancePage';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';

export const MaintenancePlansSettingsTab: React.FC = () => {
  const {
    schedules, loadingSchedules, processingDue,
    search, setSearch, statusFilter, setStatusFilter, freqFilter, setFreqFilter,
    overdueFilter, setOverdueFilter, activeCount, overdueCount, pausedCount,
    draftCount, handleProcessDue, openCreateModal, openEditModal, handleActivate,
    handleGenerateWO, setPauseTarget, setActionReason, openHistory,
    isAddOpen, editTarget, formData, setFormData, equipmentList,
    checklistTemplates, technicians, closeScheduleModal, handleCreate, handleUpdate,
    pauseTarget, actionReason, handlePauseSubmit, historyTarget, historyTimeline,
    historyLoading, setHistoryTarget,
  } = useMaintenancePage();

  return (
    <div className="space-y-4">
      <div>
        <h3 className="m-0 text-lg font-extrabold text-foreground">
          Thiết lập Kế hoạch Bảo trì Định kỳ
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Quản lý chu kỳ bảo dưỡng phòng ngừa (PM), thiết lập tần suất (ngày, tuần, tháng, giờ chạy), checklist mẫu và cấu hình quét sinh phiếu tự động hoặc thủ công.
        </p>
      </div>

      <MaintenanceScheduleTab
        schedules={schedules}
        loading={loadingSchedules}
        processingDue={processingDue}
        search={search}
        statusFilter={statusFilter}
        frequencyFilter={freqFilter}
        overdueOnly={overdueFilter}
        counts={{ active: activeCount, overdue: overdueCount, paused: pausedCount, draft: draftCount }}
        onSearchChange={setSearch}
        onStatusChange={setStatusFilter}
        onFrequencyChange={setFreqFilter}
        onOverdueChange={setOverdueFilter}
        onResetFilters={() => {
          setSearch('');
          setStatusFilter('');
          setFreqFilter('');
          setOverdueFilter(false);
        }}
        onProcessDue={handleProcessDue}
        onCreate={openCreateModal}
        onEdit={openEditModal}
        onActivate={handleActivate}
        onGenerateWorkOrder={handleGenerateWO}
        onPause={(schedule) => {
          setPauseTarget(schedule);
          setActionReason('');
        }}
        onViewHistory={openHistory}
      />

      <CreateScheduleModal
        isOpen={isAddOpen || Boolean(editTarget)}
        editTarget={editTarget}
        formData={formData}
        equipmentList={equipmentList}
        checklistTemplates={checklistTemplates}
        technicians={technicians}
        onChange={setFormData}
        onClose={closeScheduleModal}
        onCreate={handleCreate}
        onUpdate={handleUpdate}
      />

      {/* Modal Pause Schedule */}
      {pauseTarget && (
        <Modal
          isOpen={!!pauseTarget}
          onClose={() => setPauseTarget(null)}
          title={`Tạm dừng kế hoạch: ${pauseTarget.scheduleCode}`}
        >
          <form onSubmit={handlePauseSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>
                Lý do tạm dừng kế hoạch <span className="text-destructive">*</span>
              </Label>
              <Input
                type="text"
                required
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder="Ví dụ: Thiết bị ngừng sản xuất, đang chờ linh kiện thay thế..."
              />
            </div>
            <div className="flex justify-end gap-2 border-t border-border pt-4">
              <Button type="button" variant="outline" onClick={() => setPauseTarget(null)}>
                Hủy
              </Button>
              <Button type="submit" className="bg-amber-600 text-white hover:bg-amber-700">
                Xác nhận tạm dừng
              </Button>
            </div>
          </form>
        </Modal>
      )}

      <ScheduleLogModal
        schedule={historyTarget}
        timeline={historyTimeline}
        loading={historyLoading}
        onClose={() => setHistoryTarget(null)}
      />
    </div>
  );
};
