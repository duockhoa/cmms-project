import React from 'react';
import { Zap, Clock } from 'lucide-react';
import { DetailViewSkeleton } from './Skeleton';
import { WorkOrderExecutionModals } from '../work-orders/detail/WorkOrderExecutionModals';
import { InitialAssessmentModal } from '../work-orders/detail/InitialAssessmentModal';
import { WorkOrderDispatchModals } from '../work-orders/detail/WorkOrderDispatchModals';
import { WorkOrderAcceptanceModals } from '../work-orders/detail/WorkOrderAcceptanceModals';
import { WorkOrderTimeline } from '../work-orders/detail/WorkOrderTimeline';
import { WorkOrderMetadata } from '../work-orders/detail/WorkOrderMetadata';
import { WorkOrderDetailHeader } from '../work-orders/detail/WorkOrderDetailHeader';
import { StopWorkOrderSessionModal } from '../work-orders/detail/StopWorkOrderSessionModal';
import { WorkOrderSessionLogsTable } from '../work-orders/detail/WorkOrderSessionLogsTable';
import { getWorkOrderStatusColor, getWorkOrderStatusLabel } from '../work-orders/detail/workOrderDetail.utils';
import { useWorkOrderDetail } from '../../hooks/useWorkOrderDetail';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface WorkOrderDetailViewProps {
  workOrderId: string;
  onStatusChangeSuccess?: () => void;
  currentUser: any;
  onClose?: () => void;
}

export const WorkOrderDetailView: React.FC<WorkOrderDetailViewProps> = ({
  workOrderId,
  onStatusChangeSuccess,
  currentUser,
  onClose,
}) => {
  const detail = useWorkOrderDetail({ workOrderId, currentUser, onClose, onStatusChangeSuccess });
  const {
    actionLoading, allUsers, assignableUsers, assignedExecutorId, canModify,
    availableDepartments, selectedDepartment, handleDepartmentChange,
    classificationNotes, classificationResult, cleanlinessResult, completeConclusion,
    completeEquipmentStatus, completePhotos, completeRecommendation, completeTestResult,
    completeWorkDone, customPauseReason, escalateReason, gmpImpactAssessment,
    handleAssignExecutorSubmit, handleClassifySubmit, handleCompleteSubmit,
    handleEscalateSubmit, handleLogSubmit, handlePauseSubmit, handleQaRejectSubmit,
    handleQaVerifySubmit, handleRejectHandoverSubmit, handleResume, handleStart,
    handleWorkshopAcceptSubmit, isAssignExecutorOpen, isClassifyOpen, isCompleteFormOpen,
    isEscalateOpen, isLogFormOpen, isAssessmentModalOpen, setIsAssessmentModalOpen, isPauseFormOpen,
    isQaAcceptOpen, isQaRejectOpen, isRejectHandoverOpen, isWorkshopAcceptOpen,
    lineClearanceResult, loading, logAdjustReason, logAdjustTargetId, logContent,
    logNotes, logPhotoCategory, logPhotos, logResult, logs, pauseReason, qaComment,
    qaRejectReason, rejectHandoverReason, setAssignedExecutorId, assignedExecutorIds, setAssignedExecutorIds, setClassificationNotes,
    setClassificationResult, setCleanlinessResult, setCompleteConclusion,
    setCompleteEquipmentStatus, setCompletePhotos, setCompleteRecommendation,
    setCompleteTestResult, setCompleteWorkDone, setCustomPauseReason, setEscalateReason,
    setGmpImpactAssessment, setIsAssignExecutorOpen, setIsClassifyOpen,
    setIsCompleteFormOpen, setIsEscalateOpen, setIsLogFormOpen, setIsPauseFormOpen,
    setIsQaAcceptOpen, setIsQaRejectOpen, setIsRejectHandoverOpen,
    setIsWorkshopAcceptOpen, setLineClearanceResult, setLogAdjustReason,
    setLogAdjustTargetId, setLogContent, setLogNotes, setLogPhotoCategory,
    setLogPhotos, setLogResult, setPauseReason, setQaComment, setQaRejectReason,
    setRejectHandoverReason, setTestRunResult, setWorkshopComment, targetDeptLabel,
    testRunResult, wo, workshopComment,
    mySession, sessionList, isStopSessionOpen, sessionLoading,
    handleStartSession, handleOpenStopSession, handleCloseStopSession, handleStopSessionSubmit,
    sessionTotalHours, sessionUserSummary, loadData,
  } = detail;

  if (loading || !wo) {
    return (
      <div className="p-4 sm:p-5">
        <DetailViewSkeleton />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden bg-background">
      <WorkOrderDetailHeader
        actionLoading={actionLoading}
        canModify={canModify}
        handleResume={handleResume}
        handleStart={handleStart}
        onClose={onClose}
        onReload={loadData}
        onStatusChangeSuccess={onStatusChangeSuccess}
        setIsAssignExecutorOpen={setIsAssignExecutorOpen}
        setIsClassifyOpen={setIsClassifyOpen}
        setIsCompleteFormOpen={setIsCompleteFormOpen}
        setIsEscalateOpen={setIsEscalateOpen}
        setIsLogFormOpen={setIsLogFormOpen}
        setIsPauseFormOpen={setIsPauseFormOpen}
        setIsQaAcceptOpen={setIsQaAcceptOpen}
        setIsQaRejectOpen={setIsQaRejectOpen}
        setIsRejectHandoverOpen={setIsRejectHandoverOpen}
        setIsWorkshopAcceptOpen={setIsWorkshopAcceptOpen}
        setQaComment={setQaComment}
        setQaRejectReason={setQaRejectReason}
        setWorkshopComment={setWorkshopComment}
        wo={wo}
        mySession={mySession}
        sessionList={sessionList}
        logs={logs}
        sessionLoading={sessionLoading}
        handleStartSession={handleStartSession}
        handleOpenStopSession={handleOpenStopSession}
        setIsAssessmentModalOpen={setIsAssessmentModalOpen}
      />

      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
        {/* SLA 4h Assessment Banner */}
        {Boolean(wo?.requestId || wo?.request) && !wo?.initialAssessment && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-700 dark:text-amber-400">
              <Clock className="h-4 w-4 shrink-0" />
              <span>Chưa đánh giá sơ bộ sự cố (SLA ≤ 4h)</span>
            </div>
            <Button
              size="sm"
              className="bg-amber-600 text-white hover:bg-amber-700 gap-1.5"
              onClick={() => setIsAssessmentModalOpen(true)}
            >
              <Zap className="h-4 w-4" /> Đánh giá ngay
            </Button>
          </div>
        )}

        {wo?.initialAssessment && (
          <div
            className={cn(
              'rounded-lg border p-4 space-y-2.5',
              wo.initialAssessment.isWithinSla4h
                ? 'border-emerald-500/30 bg-emerald-500/5'
                : 'border-destructive/30 bg-destructive/5'
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Zap
                  className={cn(
                    'h-4 w-4',
                    wo.initialAssessment.isWithinSla4h ? 'text-emerald-600' : 'text-destructive'
                  )}
                />
                <Badge variant={wo.initialAssessment.isWithinSla4h ? 'success' : 'destructive'}>
                  {wo.initialAssessment.isWithinSla4h ? 'Đạt SLA 4h' : 'Trễ SLA 4h'}
                </Badge>
                <span className="text-xs text-muted-foreground">
                  KTV: <strong className="text-foreground">{wo.initialAssessment.assessorName}</strong> •{' '}
                  {new Date(wo.initialAssessment.assessedAt).toLocaleString('vi-VN')}
                </span>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="h-7 px-2.5 text-xs"
                onClick={() => setIsAssessmentModalOpen(true)}
              >
                Cập nhật
              </Button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-foreground">
              <div><span className="text-muted-foreground">Hiện trạng:</span> {wo.initialAssessment.actualCondition}</div>
              <div><span className="text-muted-foreground">Nguyên nhân:</span> {wo.initialAssessment.preliminaryCause}</div>
              <div className="sm:col-span-2">
                <span className="text-muted-foreground">Phương án:</span> {wo.initialAssessment.proposedSolution} ({wo.initialAssessment.estimatedCompletionMinutes} phút)
              </div>
              {wo.initialAssessment.requireSpareParts && (
                <div className="sm:col-span-2 font-medium text-amber-700 dark:text-amber-400">
                  Linh kiện cần: {wo.initialAssessment.sparePartsNeeded || 'Cần phụ tùng'}
                </div>
              )}
            </div>
          </div>
        )}

        <WorkOrderMetadata
          allUsers={allUsers}
          getStatusColor={getWorkOrderStatusColor}
          getStatusLabel={getWorkOrderStatusLabel}
          targetDeptLabel={targetDeptLabel}
          wo={wo}
        />

        <WorkOrderSessionLogsTable
          sessions={sessionList}
          totalHours={sessionTotalHours}
          userSummary={sessionUserSummary}
        />

        <WorkOrderTimeline
          canModify={canModify}
          logs={logs}
          setIsLogFormOpen={setIsLogFormOpen}
          setLogAdjustReason={setLogAdjustReason}
          setLogAdjustTargetId={setLogAdjustTargetId}
          setLogContent={setLogContent}
        />
      </div>

      <StopWorkOrderSessionModal
        isOpen={isStopSessionOpen}
        onClose={handleCloseStopSession}
        onSubmit={handleStopSessionSubmit}
        activeSession={mySession}
        loading={sessionLoading}
      />

      <InitialAssessmentModal
        isOpen={isAssessmentModalOpen}
        onClose={() => setIsAssessmentModalOpen(false)}
        workOrder={wo}
        onSuccess={() => {
          loadData();
          if (onStatusChangeSuccess) onStatusChangeSuccess();
        }}
      />

      <WorkOrderExecutionModals
        wo={wo}
        actionLoading={actionLoading}
        completeConclusion={completeConclusion}
        completeEquipmentStatus={completeEquipmentStatus}
        completePhotos={completePhotos}
        completeRecommendation={completeRecommendation}
        completeTestResult={completeTestResult}
        completeWorkDone={completeWorkDone}
        customPauseReason={customPauseReason}
        handleCompleteSubmit={handleCompleteSubmit}
        handleLogSubmit={handleLogSubmit}
        handlePauseSubmit={handlePauseSubmit}
        isCompleteFormOpen={isCompleteFormOpen}
        isLogFormOpen={isLogFormOpen}
        isPauseFormOpen={isPauseFormOpen}
        logAdjustReason={logAdjustReason}
        logAdjustTargetId={logAdjustTargetId}
        logContent={logContent}
        logNotes={logNotes}
        logPhotoCategory={logPhotoCategory}
        logPhotos={logPhotos}
        logResult={logResult}
        pauseReason={pauseReason}
        setCompleteConclusion={setCompleteConclusion}
        setCompleteEquipmentStatus={setCompleteEquipmentStatus}
        setCompletePhotos={setCompletePhotos}
        setCompleteRecommendation={setCompleteRecommendation}
        setCompleteTestResult={setCompleteTestResult}
        setCompleteWorkDone={setCompleteWorkDone}
        setCustomPauseReason={setCustomPauseReason}
        setIsCompleteFormOpen={setIsCompleteFormOpen}
        setIsLogFormOpen={setIsLogFormOpen}
        setIsPauseFormOpen={setIsPauseFormOpen}
        setLogAdjustReason={setLogAdjustReason}
        setLogAdjustTargetId={setLogAdjustTargetId}
        setLogContent={setLogContent}
        setLogNotes={setLogNotes}
        setLogPhotoCategory={setLogPhotoCategory}
        setLogPhotos={setLogPhotos}
        setLogResult={setLogResult}
        setPauseReason={setPauseReason}
      />
      <WorkOrderDispatchModals
        actionLoading={actionLoading}
        assignableUsers={assignableUsers}
        assignedExecutorId={assignedExecutorId}
        assignedExecutorIds={assignedExecutorIds}
        setAssignedExecutorIds={setAssignedExecutorIds}
        availableDepartments={availableDepartments}
        selectedDepartment={selectedDepartment}
        handleDepartmentChange={handleDepartmentChange}
        classificationNotes={classificationNotes}
        classificationResult={classificationResult}
        escalateReason={escalateReason}
        handleAssignExecutorSubmit={handleAssignExecutorSubmit}
        handleClassifySubmit={handleClassifySubmit}
        handleEscalateSubmit={handleEscalateSubmit}
        isAssignExecutorOpen={isAssignExecutorOpen}
        isClassifyOpen={isClassifyOpen}
        isEscalateOpen={isEscalateOpen}
        setAssignedExecutorId={setAssignedExecutorId}
        setClassificationNotes={setClassificationNotes}
        setClassificationResult={setClassificationResult}
        setEscalateReason={setEscalateReason}
        setIsAssignExecutorOpen={setIsAssignExecutorOpen}
        setIsClassifyOpen={setIsClassifyOpen}
        setIsEscalateOpen={setIsEscalateOpen}
        targetDeptLabel={targetDeptLabel}
      />
      <WorkOrderAcceptanceModals
        actionLoading={actionLoading}
        cleanlinessResult={cleanlinessResult}
        gmpImpactAssessment={gmpImpactAssessment}
        handleQaRejectSubmit={handleQaRejectSubmit}
        handleQaVerifySubmit={handleQaVerifySubmit}
        handleRejectHandoverSubmit={handleRejectHandoverSubmit}
        handleWorkshopAcceptSubmit={handleWorkshopAcceptSubmit}
        isQaAcceptOpen={isQaAcceptOpen}
        isQaRejectOpen={isQaRejectOpen}
        isRejectHandoverOpen={isRejectHandoverOpen}
        isWorkshopAcceptOpen={isWorkshopAcceptOpen}
        lineClearanceResult={lineClearanceResult}
        qaComment={qaComment}
        qaRejectReason={qaRejectReason}
        rejectHandoverReason={rejectHandoverReason}
        setCleanlinessResult={setCleanlinessResult}
        setGmpImpactAssessment={setGmpImpactAssessment}
        setIsQaAcceptOpen={setIsQaAcceptOpen}
        setIsQaRejectOpen={setIsQaRejectOpen}
        setIsRejectHandoverOpen={setIsRejectHandoverOpen}
        setIsWorkshopAcceptOpen={setIsWorkshopAcceptOpen}
        lineClearanceResultLabel={lineClearanceResult}
        setLineClearanceResult={setLineClearanceResult}
        setQaComment={setQaComment}
        setQaRejectReason={setQaRejectReason}
        setRejectHandoverReason={setRejectHandoverReason}
        setTestRunResult={setTestRunResult}
        setWorkshopComment={setWorkshopComment}
        testRunResult={testRunResult}
        workshopComment={workshopComment}
      />
    </div>
  );
};
