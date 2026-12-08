import React from 'react';
import type { UtilitiesPageViewModel } from '../../hooks/useUtilitiesPage';
import { ArrowRight, Ban, Droplets, Edit2, RefreshCw, Search, X, Zap } from 'lucide-react';
import { ExportButton } from '../common';
import { api } from '../../services/api';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Badge } from '../ui/badge';
import { Card } from '../ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';

interface UtilityTabProps {
  model: UtilitiesPageViewModel;
}

const selectClassName =
  'flex h-9 rounded-md border border-input bg-background px-3 py-1 text-xs font-medium text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

export const UtilityReadingsTab: React.FC<UtilityTabProps> = ({ model }) => {
  const {
    toast, can, points, setReadings, filterCategory,
    setFilterCategory, filterPointId, setFilterPointId, filterSearch, setFilterSearch,
    filterStatus, setFilterStatus, recalculating, setVoidModalReading, setVoidReason,
    handleRecalculateAll, handleExportReadingsCSV, filteredPointsForSelect, handleCategoryChange, filteredReadings,
    handleOpenEditReading,
  } = model;

  return (
    <div className="util-tab-content space-y-4">
      {/* Bộ lọc đa năng */}
      <Card className="flex flex-wrap items-center gap-2.5 p-3.5">
        <div className="relative min-w-[200px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Tìm mã hoặc tên điểm đo..."
            value={filterSearch}
            onChange={(e) => setFilterSearch(e.target.value)}
            className="h-9 pl-9 text-xs"
          />
        </div>

        <select
          value={filterCategory}
          onChange={(e) => handleCategoryChange(e.target.value)}
          className={`${selectClassName} min-w-[175px]`}
          title="Bộ lọc 1: Phân loại tiện ích & nhóm nguồn"
        >
          <option value="ALL">Tất cả loại &amp; nhóm</option>
          <option value="ELECTRICITY">⚡ Điện năng (kWh)</option>
          <option value="WATER">💧 Nước sạch (m³)</option>
          <option value="SUPPLY">🏢 Nguồn Tổng Cấp</option>
          <option value="CONSUMPTION">🏭 Đo Tiêu Thụ Nội Bộ</option>
          {points.some((p: any) => p.isRecycledWater) && (
            <option value="RECYCLED">♻️ Nước Tái Sử Dụng</option>
          )}
          {points.some((p: any) => p.isExcludedFromTotal) && (
            <option value="EXCLUDED">⚖️ Đo Đối Chứng</option>
          )}
        </select>

        <select
          value={filterPointId}
          onChange={(e) => setFilterPointId(e.target.value)}
          className={`${selectClassName} min-w-[210px]`}
          title="Bộ lọc 2: Chi tiết từng điểm đo theo phân loại trên"
        >
          <option value="ALL">
            {filterCategory === 'ALL'
              ? `Tất cả điểm đo (${filteredPointsForSelect.length})`
              : `Tất cả điểm trong nhóm (${filteredPointsForSelect.length})`}
          </option>
          {filteredPointsForSelect.map((p: any) => (
            <option key={p.id} value={p.id}>
              {p.code} - {p.name} {p.isSupplyMeter ? '★ (Tổng cấp)' : ''}
            </option>
          ))}
        </select>

        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value as any)}
          className={`${selectClassName} font-semibold ${
            filterStatus === 'VOIDED'
              ? 'text-destructive'
              : filterStatus === 'ACTIVE'
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-foreground'
          }`}
        >
          <option value="ACTIVE">Chỉ bản ghi hợp lệ</option>
          <option value="ALL">Tất cả (gồm đã hủy)</option>
          <option value="VOIDED">Chỉ bản ghi đã hủy</option>
        </select>

        {(filterCategory !== 'ALL' || filterPointId !== 'ALL' || filterSearch || filterStatus !== 'ACTIVE') && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setFilterCategory('ALL');
              setFilterPointId('ALL');
              setFilterSearch('');
              setFilterStatus('ACTIVE');
            }}
            className="gap-1 text-xs text-muted-foreground"
            title="Đặt lại bộ lọc"
          >
            <X size={13} />
            <span>Đặt lại</span>
          </Button>
        )}

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={async () => {
            try {
              const res = await api.getUtilityReadings({ limit: 500, includeEvn: true });
              const list = Array.isArray(res) ? res : (res?.items || []);
              setReadings(list);
              toast.success('Đã làm mới', 'Đã tải lại danh sách bản ghi mới nhất.');
            } catch (e: any) {
              toast.error('Lỗi', 'Không thể tải lại danh sách bản ghi.');
            }
          }}
          className="gap-1.5 text-xs"
          title="Tải lại danh sách bản ghi mới nhất từ máy chủ"
        >
          <RefreshCw size={13} />
          <span>Làm mới</span>
        </Button>

        {can('utilities:recalculate') && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRecalculateAll}
            disabled={recalculating}
            className="gap-1.5 border-indigo-300 bg-indigo-500/10 text-xs text-indigo-700 hover:bg-indigo-500/20 dark:border-indigo-800 dark:text-indigo-300"
            title="Rà soát toàn bộ lịch sử và tự động tính lại chỉ số trước và sản lượng tiêu thụ chuẩn xác theo hệ số nhân"
          >
            <RefreshCw size={13} className={recalculating ? 'animate-spin' : ''} />
            <span>{recalculating ? 'Đang chuẩn hóa...' : 'Tính lại sản lượng'}</span>
          </Button>
        )}

        {can('utilities:export') && (
          <ExportButton
            onExport={handleExportReadingsCSV}
            label="Xuất Excel"
          />
        )}
      </Card>

      {/* DESKTOP TABLE VIEW */}
      <Card className="desktop-view-container overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Thời gian</TableHead>
                <TableHead>Điểm đo / Đồng hồ</TableHead>
                <TableHead>Vị trí</TableHead>
                <TableHead>Chỉ số trước</TableHead>
                <TableHead>Chỉ số mới</TableHead>
                <TableHead>Tiêu thụ (Δ)</TableHead>
                <TableHead>Người ghi</TableHead>
                <TableHead>Trạng thái &amp; Ghi chú</TableHead>
                <TableHead className="w-[120px] text-center">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredReadings.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="py-10 text-center text-muted-foreground">
                    Chưa có bản ghi số điện/nước nào phù hợp.
                  </TableCell>
                </TableRow>
              ) : (
                filteredReadings.map((r) => {
                  const isVoided = Boolean(r.isVoided);
                  return (
                    <TableRow
                      key={r.id}
                      className={isVoided ? 'bg-destructive/5 opacity-80' : undefined}
                    >
                      <TableCell className={`whitespace-nowrap text-xs ${isVoided ? 'line-through' : ''}`}>
                        {new Date(r.recordedAt).toLocaleString('vi-VN', {
                          hour: '2-digit', minute: '2-digit',
                          day: '2-digit', month: '2-digit', year: 'numeric',
                        })}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                          {r.point?.type === 'ELECTRICITY' ? <Zap size={14} className="text-amber-500" /> : <Droplets size={14} className="text-sky-500" />}
                          <span className={isVoided ? 'line-through' : undefined}>{r.point?.name}</span>
                        </div>
                        <span className="text-[11px] text-muted-foreground">{r.point?.code}</span>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{r.point?.location}</TableCell>
                      <TableCell className={`text-xs text-muted-foreground ${isVoided ? 'line-through' : ''}`}>
                        {r.previousValue?.toLocaleString()} {r.point?.unit}
                      </TableCell>
                      <TableCell className={`text-xs font-bold ${isVoided ? 'text-destructive line-through' : 'text-foreground'}`}>
                        {r.readingValue?.toLocaleString()} {r.point?.unit}
                      </TableCell>
                      <TableCell>
                        {isVoided ? (
                          <Badge variant="outline" className="border-destructive/40 bg-destructive/10 text-[10.5px] font-bold text-destructive">
                            ĐÃ HỦY (KHÔNG TÍNH)
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="border-emerald-300 bg-emerald-500/10 text-xs font-bold text-emerald-700 dark:border-emerald-800 dark:text-emerald-400">
                            +{(r.consumption ?? r.consumptionDelta ?? ((r.readingValue || 0) - (r.previousValue || 0)))?.toLocaleString()} {r.point?.unit}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-xs">{r.recordedByName || r.recordedByUser?.name || r.recordedBy?.name || '---'}</TableCell>
                      <TableCell className="max-w-[220px] text-xs text-muted-foreground">
                        {isVoided ? (
                          <div>
                            <span className="inline-flex items-center gap-1 text-[11.5px] font-bold text-destructive">
                              <Ban size={12} /> Đã hủy kết quả
                            </span>
                            {r.voidReason && (
                              <div className="mt-0.5 text-[11px] text-destructive/90">
                                Lý do: <em>{r.voidReason}</em>
                              </div>
                            )}
                            {r.voidedByName && (
                              <div className="text-[10.5px] text-muted-foreground">
                                Bởi: {r.voidedByName}
                              </div>
                            )}
                          </div>
                        ) : (
                          r.notes || '---'
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {!isVoided ? (
                          <div className="inline-flex items-center gap-1.5">
                            {can('utilities:edit_reading') && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => handleOpenEditReading(r)}
                                className="h-7 gap-1 px-2 text-xs text-primary"
                                title="Chỉnh sửa bản ghi chỉ số"
                              >
                                <Edit2 size={12} /> Sửa
                              </Button>
                            )}
                            {can('utilities:void_reading') && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setVoidModalReading(r);
                                  setVoidReason('');
                                }}
                                className="h-7 gap-1 border-destructive/40 px-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                                title="Đánh dấu hủy kết quả ghi sai này (giữ nguyên nhật ký kiểm toán)"
                              >
                                <Ban size={12} /> Hủy sai
                              </Button>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] italic text-muted-foreground">
                            Đã lưu vết
                          </span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* MOBILE CARD FEED VIEW */}
      <div className="mobile-cards-feed space-y-3">
        {filteredReadings.length === 0 ? (
          <Card className="p-7 text-center text-sm text-muted-foreground">
            Chưa có bản ghi số điện/nước nào.
          </Card>
        ) : (
          filteredReadings.map((r) => {
            const isVoided = Boolean(r.isVoided);
            return (
              <Card
                key={r.id}
                className={`p-3.5 ${isVoided ? 'border-destructive/40 bg-destructive/5 opacity-85' : ''}`}
              >
                <div className="mobile-log-header">
                  <div className="flex min-w-0 flex-1 items-center gap-1.5">
                    {r.point?.type === 'ELECTRICITY' ? <Zap size={16} className="shrink-0 text-amber-500" /> : <Droplets size={16} className="shrink-0 text-sky-500" />}
                    <span className={`mobile-log-point-name ${isVoided ? 'line-through' : ''}`}>{r.point?.name}</span>
                  </div>
                  <span className="log-time-badge">
                    {new Date(r.recordedAt).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}
                  </span>
                </div>

                <div className="mobile-log-meta flex items-center justify-between">
                  <span>{r.point?.code} • {r.point?.location}</span>
                  {isVoided && (
                    <Badge variant="outline" className="border-destructive/40 bg-destructive/10 px-1.5 py-0 text-[10.5px] font-bold text-destructive">
                      ĐÃ HỦY
                    </Badge>
                  )}
                </div>

                <div className="mobile-log-values-row">
                  <div className="mobile-val-box">
                    <span className="val-lbl">Số cũ</span>
                    <span className={`val-txt ${isVoided ? 'line-through' : ''}`}>{r.previousValue?.toLocaleString()}</span>
                  </div>
                  <ArrowRight size={14} className="text-muted-foreground" />
                  <div className="mobile-val-box">
                    <span className="val-lbl">Số mới</span>
                    <span className={`val-txt new ${isVoided ? 'text-destructive line-through' : ''}`}>{r.readingValue?.toLocaleString()}</span>
                  </div>
                  <div className="mobile-val-delta">
                    <span className="val-lbl">Tiêu thụ</span>
                    {isVoided ? (
                      <span className="text-[10.5px] font-bold text-destructive">KHÔNG TÍNH</span>
                    ) : (
                      <span className="val-txt-delta">
                        +{(r.consumption ?? r.consumptionDelta ?? ((r.readingValue || 0) - (r.previousValue || 0)))?.toLocaleString()} {r.point?.unit}
                      </span>
                    )}
                  </div>
                </div>

                {isVoided && r.voidReason && (
                  <div className="mb-2 rounded bg-destructive/10 px-2 py-1.5 text-xs text-destructive">
                    <strong>Lý do hủy:</strong> {r.voidReason} (bởi: {r.voidedByName || 'KTV'})
                  </div>
                )}

                <div className="mobile-log-footer flex items-center justify-between">
                  <div>
                    {(r.recordedByName || r.recordedByUser?.name || r.recordedBy?.name) && (
                      <span>KTV: <strong>{r.recordedByName || r.recordedByUser?.name || r.recordedBy?.name}</strong></span>
                    )}
                    {r.notes && !isVoided && <span className="text-muted-foreground"> • {r.notes}</span>}
                  </div>

                  {!isVoided && (
                    <div className="inline-flex items-center gap-1.5">
                      {can('utilities:edit_reading') && (
                        <Button type="button" variant="outline" size="sm" onClick={() => handleOpenEditReading(r)} className="h-7 gap-1 px-2 text-xs text-primary">
                          <Edit2 size={12} /> Sửa
                        </Button>
                      )}
                      {can('utilities:void_reading') && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setVoidModalReading(r);
                            setVoidReason('');
                          }}
                          className="h-7 gap-1 border-destructive/40 px-2 text-xs text-destructive hover:bg-destructive/10"
                        >
                          <Ban size={12} /> Hủy sai
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
};
