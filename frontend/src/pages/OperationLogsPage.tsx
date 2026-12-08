import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  MapPin,
  RefreshCw,
  Gauge,
  Sliders,
} from 'lucide-react';
import { EquipmentOperationDetailView } from '../components/common/OperationLogDetailView';
import { PageHeader, SearchInput, Tabs } from '../components/common';
import { Modal } from '../components/common/Modal';
import { useOperationLogsPage } from '../hooks/useOperationLogsPage';
import { OeeManagementSection } from '../components/operation-logs/OeeManagementSection';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import './operationLogs.css';

export const OperationLogsPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeMode, setActiveMode] = useState<'OEE' | 'PARAMS'>(
    searchParams.get('tab') === 'params' ? 'PARAMS' : 'OEE',
  );

  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab === 'oee') setActiveMode('OEE');
    else if (tab === 'params') setActiveMode('PARAMS');
  }, [searchParams]);

  const {
    locations,
    loading,
    filteredEquipment,
    selectedEqId,
    setSelectedEqId,
    isSidebarCollapsed,
    setIsSidebarCollapsed,
    search,
    setSearch,
    selectedLocation,
    setSelectedLocation,
    showScanner,
    setShowScanner,
    fetchData,
  } = useOperationLogsPage();

  return (
    <div className="op-logs-container space-y-4">
      <PageHeader
        title="Sổ Vận Hành & Đo Lường OEE"
        actions={(
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={fetchData} disabled={loading} className="gap-1.5">
              <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} /> Làm mới
            </Button>
            <Button size="sm" onClick={() => setShowScanner(true)} className="gap-1.5">
              <Camera className="h-4 w-4" /> Quét mã QR
            </Button>
          </div>
        )}
      />

      <Tabs
        variant="segmented"
        activeKey={activeMode}
        onChange={(key) => {
          const next = key as 'OEE' | 'PARAMS';
          setActiveMode(next);
          setSearchParams({ tab: next === 'OEE' ? 'oee' : 'params' });
        }}
        items={[
          { key: 'OEE', label: 'Đo lường OEE', icon: Gauge },
          { key: 'PARAMS', label: 'Thông số vận hành', count: filteredEquipment.length, icon: Sliders },
        ]}
      />

      {activeMode === 'OEE' ? (
        <OeeManagementSection />
      ) : (
        <div className="op-logs-workspace">
          {!isSidebarCollapsed && (
            <div className="op-logs-sidebar">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground">
                  Thiết bị ({filteredEquipment.length})
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => setIsSidebarCollapsed(true)}
                  title="Thu gọn danh sách"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
              </div>

              <SearchInput
                placeholder="Tìm mã hoặc tên máy..."
                value={search}
                onChange={setSearch}
              />

              <select
                className="form-select h-8 text-xs"
                value={selectedLocation}
                onChange={(e) => setSelectedLocation(e.target.value)}
              >
                <option value="ALL">Tất cả phân xưởng</option>
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.name}>
                    {loc.name}
                  </option>
                ))}
              </select>

              <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5">
                {filteredEquipment.length === 0 ? (
                  <div className="py-6 text-center text-xs text-muted-foreground">
                    Không tìm thấy thiết bị.
                  </div>
                ) : (
                  filteredEquipment.map((eq) => {
                    const isSelected = selectedEqId === eq.id;
                    return (
                      <div
                        key={eq.id}
                        onClick={() => setSelectedEqId(eq.id)}
                        className={cn(
                          'cursor-pointer rounded-md border p-2.5 transition-colors',
                          isSelected
                            ? 'border-primary bg-primary/5 shadow-sm'
                            : 'border-border bg-card hover:bg-accent/50'
                        )}
                      >
                        <div className="flex items-center justify-between gap-1 mb-0.5">
                          <span
                            className={cn(
                              'font-mono text-[11px] font-semibold',
                              isSelected ? 'text-primary' : 'text-foreground'
                            )}
                          >
                            {eq.code}
                          </span>
                          <span className="text-[10px] text-muted-foreground truncate">{eq.category}</span>
                        </div>
                        <div className="truncate text-xs font-medium text-foreground">{eq.name}</div>
                        <div className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                          <MapPin className="h-2.5 w-2.5 shrink-0" /> {eq.location}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {isSidebarCollapsed && (
            <button
              type="button"
              className="op-logs-sidebar-toggle bg-card text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
              onClick={() => setIsSidebarCollapsed(false)}
              title="Mở rộng danh sách chọn thiết bị"
            >
              <ChevronRight className="h-4 w-4" />
              <span
                className="text-[11px] font-semibold tracking-wider"
                style={{ writingMode: 'vertical-rl', textOrientation: 'mixed' }}
              >
                CHỌN MÁY ({filteredEquipment.length})
              </span>
            </button>
          )}

          <div className="op-logs-detail-pane">
            {selectedEqId ? (
              <EquipmentOperationDetailView
                equipmentId={selectedEqId}
                onClose={() => setSelectedEqId(null)}
                isSidebarCollapsed={isSidebarCollapsed}
                onToggleSidebar={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
              />
            ) : (
              <div className="py-20 text-center text-sm text-muted-foreground">
                Chọn một thiết bị ở danh sách bên trái để xem Sổ vận hành.
              </div>
            )}
          </div>
        </div>
      )}

      <Modal isOpen={showScanner} onClose={() => setShowScanner(false)} title="Quét mã QR thiết bị" maxWidth="420px">
        <div className="space-y-3">
          <div id="reader" className="w-full overflow-hidden rounded-md" />
          <p className="text-center text-xs text-muted-foreground">
            Hướng camera vào tem QR dán trên máy để tự động mở form nhập ca.
          </p>
        </div>
      </Modal>
    </div>
  );
};

export default OperationLogsPage;
