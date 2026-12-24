import React, { lazy, Suspense } from 'react';
import { AlertTriangle, BarChart3, Calendar, Cpu, FileText, QrCode, RefreshCw, Settings, Zap } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { PageHeader, Tabs } from '../components/common';
import { UtilityOverviewTab } from '../components/utilities/UtilityOverviewTab';
import { UtilityPointsTab } from '../components/utilities/UtilityPointsTab';
import { RecordReadingModal } from '../components/utilities/RecordReadingModal';
import { UtilityReadingsTab } from '../components/utilities/UtilityReadingsTab';
import { UtilityPointModal } from '../components/utilities/UtilityPointModal';
import { UtilityQrPrintModal } from '../components/utilities/UtilityQrPrintModal';
import { UtilityStatusLogsTab } from '../components/utilities/UtilityStatusLogsTab';
import { VoidReadingModal } from '../components/utilities/VoidReadingModal';
import { useUtilitiesPage } from '../hooks/useUtilitiesPage';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import './utilities.css';

const UtilityCumulativeTab = lazy(() =>
  import('../components/utilities/UtilityCumulativeTab').then((module) => ({
    default: module.UtilityCumulativeTab,
  }))
);

export const UtilitiesPage: React.FC = () => {
  const {
    navigate,
    activeTab,
    setActiveTab,
    loadData,
    loading,
    filteredReadings,
    statusLogs,
    points,
    utilityViewModel,
    showPointModal,
    printPoint,
    voidModalReading,
    editModalReading,
    mismatchWarning,
    setMismatchWarning,
    mismatchReason,
    setMismatchReason,
    submittingMismatch,
    handleConfirmMismatchToggle,
  } = useUtilitiesPage();

  return (
    <div className="util-page-root space-y-4">
      <PageHeader
        title="Tiện ích & Năng lượng"
        badge={<Zap className="h-5 w-5 text-amber-500" />}
        actions={(
          <div className="flex items-center gap-2">
            <Button onClick={() => navigate('/utilities/scan')} className="gap-1.5">
              <QrCode className="h-4 w-4" /> Quét QR
            </Button>
            <Button variant="outline" size="icon" onClick={loadData} title="Làm mới dữ liệu" disabled={loading}>
              <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
            </Button>
          </div>
        )}
      />

      <Tabs
        activeKey={activeTab}
        onChange={(key) => setActiveTab(key as typeof activeTab)}
        items={[
          { key: 'overview', label: 'Tổng quan & Giám sát', shortLabel: 'Tổng quan', icon: BarChart3 },
          { key: 'readings', label: 'Sổ ghi Điện & Nước', shortLabel: 'Sổ ghi', icon: FileText, count: filteredReadings.length },
          { key: 'statusLogs', label: 'Lịch sử Bật / Tắt', shortLabel: 'Bật / Tắt', icon: Cpu, count: statusLogs.length },
          { key: 'points', label: 'Danh mục điểm đo & Tem', shortLabel: 'Điểm đo', icon: Settings, count: points.length },
          { key: 'cumulative', label: 'Báo cáo tích lũy', shortLabel: 'Báo cáo kỳ', icon: Calendar },
        ]}
      />

      {activeTab === 'overview' && <UtilityOverviewTab model={utilityViewModel} />}
      {activeTab === 'readings' && <UtilityReadingsTab model={utilityViewModel} />}
      {activeTab === 'statusLogs' && <UtilityStatusLogsTab model={utilityViewModel} />}
      {activeTab === 'points' && <UtilityPointsTab model={utilityViewModel} />}
      {activeTab === 'cumulative' && (
        <Suspense fallback={<div className="py-12 text-center text-sm text-muted-foreground">Đang tải báo cáo tích lũy...</div>}>
          <UtilityCumulativeTab model={utilityViewModel} />
        </Suspense>
      )}

      {showPointModal && <UtilityPointModal model={utilityViewModel} />}
      {printPoint && <UtilityQrPrintModal model={utilityViewModel} />}
      {voidModalReading && <VoidReadingModal model={utilityViewModel} />}
      {editModalReading && <RecordReadingModal model={utilityViewModel} />}

      {/* Dialog Cảnh báo Tầng 1: Bật/Tắt lệch lịch Google Sheet */}
      <Dialog
        open={Boolean(mismatchWarning)}
        onOpenChange={(open) => {
          if (!open && !submittingMismatch) setMismatchWarning(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-700">
              <AlertTriangle className="h-5 w-5 shrink-0 text-red-600" />
              Cảnh báo lệch lịch Google Sheet
            </DialogTitle>
          </DialogHeader>

          {mismatchWarning && (
            <div className="space-y-3 text-xs">
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-red-800 space-y-1">
                <div className="font-semibold">
                  {mismatchWarning.point?.name} ({mismatchWarning.point?.code})
                </div>
                <div>{mismatchWarning.message}</div>
                <div className="text-[11px] text-red-700/90">
                  Lịch đăng ký trên Sheet: <strong>{mismatchWarning.expectedWindow}</strong>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="mismatch-reason" className="text-xs font-medium">
                  Nếu đây là chạy bổ sung / bảo trì đột xuất, vui lòng nhập lý do <span className="text-destructive">*</span>
                </Label>
                <Textarea
                  id="mismatch-reason"
                  rows={2}
                  value={mismatchReason}
                  onChange={(e) => setMismatchReason(e.target.value)}
                  placeholder="VD: Xưởng báo chạy gấp bổ sung, chạy kiểm tra bảo trì..."
                />
                <p className="text-[11px] text-muted-foreground m-0">
                  Lưu ý: Xác nhận ngoại lệ sẽ ghi vào nhật ký và gửi email cảnh báo ngược tới quản lý.
                </p>
              </div>
            </div>
          )}

          <DialogFooter className="pt-2 sm:justify-end">
            <Button
              type="button"
              variant="default"
              onClick={() => setMismatchWarning(null)}
              disabled={submittingMismatch}
            >
              Quay lại / Hủy thao tác
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleConfirmMismatchToggle}
              disabled={submittingMismatch || !mismatchReason.trim()}
            >
              {submittingMismatch ? 'Đang xử lý...' : 'Vẫn thực hiện (Ngoại lệ)'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
