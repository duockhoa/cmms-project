import React, { lazy, Suspense } from 'react';
import { BarChart3, Calendar, Clock, Cpu, FileText, QrCode, RefreshCw, Settings, Zap } from 'lucide-react';
import { PageHeader, Tabs } from '../components/common';
import { UtilityOverviewTab } from '../components/utilities/UtilityOverviewTab';
import { UtilityPointsTab } from '../components/utilities/UtilityPointsTab';
import { RecordReadingModal } from '../components/utilities/RecordReadingModal';
import { UtilityReadingsTab } from '../components/utilities/UtilityReadingsTab';
import { UtilityPointModal } from '../components/utilities/UtilityPointModal';
import { UtilityQrPrintModal } from '../components/utilities/UtilityQrPrintModal';
import { UtilityStatusLogsTab } from '../components/utilities/UtilityStatusLogsTab';
import { UtilityOperationScheduleTab } from '../components/utilities/UtilityOperationScheduleTab';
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
          { key: 'operationSchedule', label: 'Lịch Bật/Tắt & Nhắc Mail', shortLabel: 'Lịch Bật/Tắt', icon: Clock },
          { key: 'points', label: 'Danh mục điểm đo & Tem', shortLabel: 'Điểm đo', icon: Settings, count: points.length },
          { key: 'cumulative', label: 'Báo cáo tích lũy', shortLabel: 'Báo cáo kỳ', icon: Calendar },
        ]}
      />

      {activeTab === 'overview' && <UtilityOverviewTab model={utilityViewModel} />}
      {activeTab === 'readings' && <UtilityReadingsTab model={utilityViewModel} />}
      {activeTab === 'statusLogs' && <UtilityStatusLogsTab model={utilityViewModel} />}
      {activeTab === 'operationSchedule' && <UtilityOperationScheduleTab />}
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
    </div>
  );
};
