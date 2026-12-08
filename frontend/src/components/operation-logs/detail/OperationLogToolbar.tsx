import React from 'react';
import { Clock, LayoutGrid, List, RefreshCw, Search, X } from 'lucide-react';
import { Button } from '../../ui/button';
import { Input } from '../../ui/input';
import { cn } from '@/lib/utils';

export const OperationLogToolbar: React.FC<any> = ({
  fetchData, filterSearch, filterStatus, groupedSessions, loading, parameters,
  selectedParamFilter, setFilterSearch, setFilterStatus, setSelectedParamFilter,
  setViewMode, viewMode,
}) => {
  const normalCount = groupedSessions.filter((s: any) => !s.isVoided && s.outlierCount === 0).length;
  const outlierCount = groupedSessions.filter((s: any) => !s.isVoided && s.outlierCount > 0).length;
  const voidedCount = groupedSessions.filter((s: any) => s.isVoided).length;

  return (
    <div className="op-toolbar">
      <div className="flex items-center gap-1.5">
        <Clock className="h-[15px] w-[15px] text-primary" />
        <span className="text-[13px] font-bold text-foreground">
          Nhật ký Sổ vận hành ({groupedSessions.length} phiên ghi)
        </span>
      </div>

      <div className="op-toolbar-actions flex flex-wrap items-center gap-2">
        {/* Search */}
        <div className="op-toolbar-search relative w-40">
          <Input
            type="text"
            placeholder="Tìm ngày, KTV..."
            value={filterSearch}
            onChange={(e) => setFilterSearch(e.target.value)}
            className="h-[30px] pl-7 text-[11.5px]"
          />
          <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-muted-foreground" />
        </div>

        {/* Isolate single parameter filter (for multi-parameter devices) */}
        {parameters.length > 1 && (
          <div className="flex items-center gap-1">
            <select
              value={selectedParamFilter}
              onChange={(e) => setSelectedParamFilter(e.target.value)}
              className={cn(
                'h-[30px] max-w-[175px] rounded-md border px-2 text-[11.5px] transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
                selectedParamFilter !== 'ALL'
                  ? 'border-primary/50 bg-primary/10 font-bold text-primary'
                  : 'border-input bg-background text-foreground',
              )}
              title="Lọc xem riêng một thông số hoặc xem tất cả"
            >
              <option value="ALL">📊 Tất cả ({parameters.length} thông số)</option>
              {parameters.map((p: any) => (
                <option key={p.id} value={p.id}>
                  🔍 {p.name} {p.unit ? `(${p.unit})` : ''}
                </option>
              ))}
            </select>
            {selectedParamFilter !== 'ALL' && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setSelectedParamFilter('ALL')}
                title="Bỏ lọc, hiện tất cả thông số"
                className="h-[30px] w-[30px]"
              >
                <X className="h-3 w-3" />
              </Button>
            )}
          </div>
        )}

        {/* Quick Status Filter Tabs */}
        <div className="inline-flex overflow-hidden rounded-md border border-border bg-card">
          <button
            type="button"
            onClick={() => setFilterStatus('ALL')}
            className={cn(
              'px-2 py-1 text-[11px] font-semibold transition-colors',
              filterStatus === 'ALL'
                ? 'bg-primary text-primary-foreground'
                : 'bg-card text-foreground hover:bg-muted',
            )}
          >
            Tất cả ({groupedSessions.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus('NORMAL')}
            className={cn(
              'border-l border-border px-2 py-1 text-[11px] font-semibold transition-colors',
              filterStatus === 'NORMAL'
                ? 'bg-emerald-600 text-white'
                : 'bg-card text-emerald-600 hover:bg-muted dark:text-emerald-400',
            )}
          >
            ✅ Đạt ({normalCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus('OUTLIER')}
            className={cn(
              'border-l border-border px-2 py-1 text-[11px] font-semibold transition-colors',
              filterStatus === 'OUTLIER'
                ? 'bg-destructive text-destructive-foreground'
                : 'bg-card text-destructive hover:bg-muted',
            )}
          >
            ⚠️ Vượt ({outlierCount})
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus('VOIDED')}
            className={cn(
              'border-l border-border px-2 py-1 text-[11px] font-semibold transition-colors',
              filterStatus === 'VOIDED'
                ? 'bg-rose-600 text-white'
                : 'bg-card text-rose-600 hover:bg-muted dark:text-rose-400',
            )}
          >
            🚫 Đã hủy ({voidedCount})
          </button>
        </div>

        {/* View Mode Toggle: Cards vs Table */}
        <div className="op-view-toggle">
          <button
            type="button"
            className={viewMode === 'cards' ? 'active' : ''}
            onClick={() => setViewMode('cards')}
            title="Dạng thẻ (dễ đọc trên di động)"
          >
            <LayoutGrid className="h-[13px] w-[13px]" />
          </button>
          <button
            type="button"
            className={viewMode === 'table' ? 'active' : ''}
            onClick={() => setViewMode('table')}
            title="Dạng bảng ma trận"
          >
            <List className="h-[13px] w-[13px]" />
          </button>
        </div>

        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={fetchData}
          disabled={loading}
          className="h-[30px] w-[30px]"
          title="Làm mới"
        >
          <RefreshCw className={cn('h-3 w-3', loading && 'animate-spin')} />
        </Button>
      </div>
    </div>
  );
};
