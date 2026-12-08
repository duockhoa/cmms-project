import React from 'react';
import type { UtilitiesPageViewModel } from '../../hooks/useUtilitiesPage';
import { CheckSquare, Edit2, Plus, Printer, QrCode, Settings, Trash2 } from 'lucide-react';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Card } from '../ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';

interface UtilityTabProps {
  model: UtilitiesPageViewModel;
}

export const UtilityPointsTab: React.FC<UtilityTabProps> = ({ model }) => {
  const {
    can, points, setPrintPoint, selectedPointIds, toggleSelectOnePoint,
    isAllPointsSelected, toggleSelectAllPoints, isPrintingPoints, handlePrintBatchPoints, getLiveHourMeter,
    handleOpenAddPoint, handleOpenEditPoint, handleDeletePoint,
  } = model;

  const getTypeBadgeClass = (type: string) => {
    if (type === 'ELECTRICITY') return 'border-amber-300 bg-amber-500/10 text-amber-700 dark:border-amber-800 dark:text-amber-400';
    if (type === 'WATER') return 'border-sky-300 bg-sky-500/10 text-sky-700 dark:border-sky-800 dark:text-sky-400';
    return 'border-violet-300 bg-violet-500/10 text-violet-700 dark:border-violet-800 dark:text-violet-400';
  };

  return (
    <div className="util-tab-content">
      <Card className="p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="m-0 flex items-center gap-2 text-sm font-bold text-foreground">
              <Settings size={18} className="text-primary" />
              <span>DANH MỤC ĐIỂM ĐO ĐIỆN, NƯỚC &amp; HỆ THỐNG PHỤ TRỢ</span>
            </h3>
            <p className="mb-0 mt-1 text-xs text-muted-foreground">
              Quản lý danh sách đồng hồ, hệ số nhân (CT) và in tem QR dán tại hiện trường.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedPointIds.size > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handlePrintBatchPoints(true)}
                disabled={isPrintingPoints}
                className="gap-1.5 border-primary text-primary"
                title="Chỉ in tem cho các điểm đo đang được tick chọn"
              >
                <CheckSquare size={14} />
                <span>In đã chọn ({selectedPointIds.size})</span>
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => handlePrintBatchPoints(false)}
              disabled={isPrintingPoints || points.length === 0}
              className="gap-1.5"
              title="In mã QR cho TOÀN BỘ các điểm đo điện, nước và phụ trợ trên khổ giấy A4"
            >
              <Printer size={14} className="text-primary" />
              <span>
                {isPrintingPoints ? 'Đang chuẩn bị...' : `In QR (${points.length})`}
              </span>
            </Button>

            {can('utilities:manage_points') && (
              <Button type="button" size="sm" onClick={handleOpenAddPoint} className="gap-1.5">
                <Plus size={15} />
                <span>Thêm điểm đo</span>
              </Button>
            )}
          </div>
        </div>

        {/* Desktop Table View */}
        <div className="desktop-view-container">
          <div className="overflow-x-auto rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="w-[40px] text-center">
                    <input
                      type="checkbox"
                      checked={isAllPointsSelected}
                      onChange={toggleSelectAllPoints}
                      className="h-4 w-4 cursor-pointer accent-primary"
                      title="Chọn tất cả điểm đo"
                    />
                  </TableHead>
                  <TableHead className="w-[120px]">Mã điểm đo</TableHead>
                  <TableHead>Tên đồng hồ / Hệ thống</TableHead>
                  <TableHead>Loại</TableHead>
                  <TableHead>Vị trí lắp đặt</TableHead>
                  <TableHead>Hệ số (CT)</TableHead>
                  <TableHead>Chỉ số gần nhất</TableHead>
                  <TableHead>Mã QR</TableHead>
                  <TableHead className="w-[120px] text-center">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {points.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="text-center" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selectedPointIds.has(p.id)}
                        onChange={(e) => toggleSelectOnePoint(p.id, e as any)}
                        className="h-4 w-4 cursor-pointer accent-primary"
                      />
                    </TableCell>
                    <TableCell className="text-xs font-bold">{p.code}</TableCell>
                    <TableCell className="text-xs font-semibold">{p.name}</TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        <Badge variant="outline" className={`px-2 py-0 text-[11px] font-bold ${getTypeBadgeClass(p.type)}`}>
                          {p.type === 'ELECTRICITY' ? 'Điện' : p.type === 'WATER' ? 'Nước' : 'Phụ trợ'}
                        </Badge>
                        {p.isSupplyMeter && (
                          <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                            ĐH Tổng cấp
                          </Badge>
                        )}
                        {p.isRecycledWater && (
                          <Badge variant="outline" className="border-teal-300 bg-teal-500/10 px-1.5 py-0 text-[10px] font-bold text-teal-700 dark:border-teal-800 dark:text-teal-400">
                            🔄 Tái sử dụng
                          </Badge>
                        )}
                        {p.isExcludedFromTotal && (
                          <Badge
                            variant="outline"
                            className="border-amber-300 bg-amber-500/10 px-1.5 py-0 text-[10px] font-bold text-amber-700 dark:border-amber-800 dark:text-amber-400"
                            title="Đồng hồ đo đối chứng / trung gian - Không tính vào Tổng cấp và Không tính vào Tổng dùng"
                          >
                            ⚖️ Đối chứng
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{p.location}</TableCell>
                    <TableCell className="text-xs">x{p.multiplier || 1}</TableCell>
                    <TableCell className="text-xs font-bold">
                      {p.type === 'SYSTEM_AUX'
                        ? `${getLiveHourMeter(p).total.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} Giờ`
                        : `${p.lastReadingValue?.toLocaleString() || 0} ${p.unit}`}
                    </TableCell>
                    <TableCell>
                      <Button type="button" variant="outline" size="sm" onClick={() => setPrintPoint(p)} className="h-7 gap-1 px-2 text-xs">
                        <QrCode size={13} />
                        <span>In QR</span>
                      </Button>
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="inline-flex items-center gap-1.5">
                        {can('utilities:manage_points') && (
                          <Button type="button" variant="outline" size="icon" className="h-7 w-7" onClick={() => handleOpenEditPoint(p)} title="Chỉnh sửa">
                            <Edit2 size={13} />
                          </Button>
                        )}
                        {can('utilities:delete_point') && (
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="h-7 w-7 text-destructive hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => handleDeletePoint(p)}
                            title="Xóa điểm đo"
                          >
                            <Trash2 size={13} />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>

        {/* Mobile Cards List View */}
        <div className="mobile-cards-feed space-y-3">
          {points.map((p) => (
            <Card key={p.id} className="p-3.5">
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="text-sm font-extrabold text-foreground">{p.code}</span>
                <div className="flex flex-wrap items-center gap-1">
                  <Badge variant="outline" className={`px-2 py-0 text-[10.5px] font-bold ${getTypeBadgeClass(p.type)}`}>
                    {p.type === 'ELECTRICITY' ? 'Điện' : p.type === 'WATER' ? 'Nước' : 'Phụ trợ'}
                  </Badge>
                  {p.isSupplyMeter && (
                    <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">ĐH Tổng</Badge>
                  )}
                  {p.isRecycledWater && (
                    <Badge variant="outline" className="border-teal-300 bg-teal-500/10 px-1.5 py-0 text-[10px] text-teal-700 dark:text-teal-400">🔄 Tái SD</Badge>
                  )}
                  {p.isExcludedFromTotal && (
                    <Badge variant="outline" className="border-amber-300 bg-amber-500/10 px-1.5 py-0 text-[10px] text-amber-700 dark:text-amber-400">⚖️ Đối chứng</Badge>
                  )}
                </div>
              </div>

              <div className="mb-0.5 text-sm font-bold text-foreground">{p.name}</div>
              <div className="mb-2 text-xs text-muted-foreground">
                Vị trí: <strong className="text-foreground">{p.location}</strong> {p.multiplier > 1 ? `• CT: x${p.multiplier}` : ''}
              </div>

              <div className="mb-2.5 flex items-center justify-between rounded-md bg-muted/50 px-2.5 py-2">
                <span className="text-xs text-muted-foreground">Chỉ số gần nhất:</span>
                <span className="text-sm font-extrabold text-foreground">
                  {p.type === 'SYSTEM_AUX'
                    ? `${getLiveHourMeter(p).total.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} Giờ`
                    : `${p.lastReadingValue?.toLocaleString() || 0} ${p.unit}`}
                </span>
              </div>

              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setPrintPoint(p)} className="flex-1 gap-1.5">
                  <QrCode size={14} />
                  <span>In Tem QR</span>
                </Button>
                {can('utilities:manage_points') && (
                  <Button type="button" variant="outline" size="icon" className="h-9 w-9" onClick={() => handleOpenEditPoint(p)}>
                    <Edit2 size={15} />
                  </Button>
                )}
                {can('utilities:delete_point') && (
                  <Button type="button" variant="outline" size="icon" className="h-9 w-9 text-destructive hover:bg-destructive/10" onClick={() => handleDeletePoint(p)}>
                    <Trash2 size={15} />
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      </Card>
    </div>
  );
};
