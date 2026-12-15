import React, { useState, useMemo } from 'react';
import {
  Plus,
  Upload,
  Download,
  RefreshCw,
  AlertCircle,
  Clock,
  Send,
  Tag,
  Scale,
  Eye,
  Pencil,
  Trash2,
  ClipboardCheck,
  RotateCcw,
  FileText,
  X,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchInput } from '@/components/common/SearchInput';
import { Pagination } from '@/components/common/Pagination';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { usePermissions } from '@/hooks/usePermissions';
import { useCalibrationPage } from '@/hooks/useCalibrationPage';
import {
  CalibrationAssetItem,
  CALIBRATION_TYPE_LABELS,
  MEASUREMENT_GROUP_LABELS,
  MEASUREMENT_GROUP_BADGE_CLASSES,
  ASSET_STATUS_LABELS,
  ASSET_STATUS_BADGE_CLASSES,
  DUE_STATUS_LABELS,
  DUE_STATUS_BADGE_CLASSES,
  formatVnDate,
} from '@/components/calibration/calibration.constants';
import { CalibrationAssetModal } from '@/components/calibration/CalibrationAssetModal';
import { CalibrationRecordModal } from '@/components/calibration/CalibrationRecordModal';
import { CalibrationDetailModal } from '@/components/calibration/CalibrationDetailModal';
import { CalibrationImportModal } from '@/components/calibration/CalibrationImportModal';

export const CalibrationPage: React.FC = () => {
  const { can } = usePermissions();
  const canCreate = can('calibration:create');
  const canEdit = can('calibration:edit');
  const canRecord = can('calibration:record');
  const canDelete = can('calibration:delete');
  const canExport = can('calibration:export');

  const {
    items,
    total,
    page,
    setPage,
    limit,
    totalPages,
    loading,
    summary,
    search,
    handleSearchChange,
    department,
    setDepartment,
    measurementGroup,
    setMeasurementGroup,
    calibrationType,
    setCalibrationType,
    status,
    setStatus,
    dueStatus,
    setDueStatus,
    missingCode,
    setMissingCode,
    resetFilters,
    applyKpiFilter,
    selectedIds,
    toggleSelect,
    toggleSelectAllPage,
    clearSelection,
    equipmentOptions,
    refreshAll,
    handleDeleteAsset,
    handleBatchSend,
    handleExportExcel,
  } = useCalibrationPage();

  // Modal states
  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<CalibrationAssetItem | null>(null);
  const [detailAssetId, setDetailAssetId] = useState<string | null>(null);
  const [recordModalAsset, setRecordModalAsset] = useState<CalibrationAssetItem | null>(null);
  const [batchRecordAssets, setBatchRecordAssets] = useState<CalibrationAssetItem[] | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);

  // Send-to-partner mini dialog
  const [sendDialogIds, setSendDialogIds] = useState<string[] | null>(null);
  const [sendPartnerName, setSendPartnerName] = useState('');
  const [sendNotes, setSendNotes] = useState('');
  const [sending, setSending] = useState(false);

  const selectedAssets = useMemo(
    () => items.filter((i) => selectedIds.includes(i.id)),
    [items, selectedIds],
  );

  const allPageSelected =
    items.length > 0 && items.every((item) => selectedIds.includes(item.id));

  const hasActiveFilters =
    Boolean(search.trim()) ||
    department !== 'ALL' ||
    measurementGroup !== 'ALL' ||
    calibrationType !== 'ALL' ||
    status !== 'ALL' ||
    dueStatus !== 'ALL' ||
    missingCode;

  const openSendDialog = (ids: string[], defaultPartner?: string | null) => {
    setSendDialogIds(ids);
    setSendPartnerName(defaultPartner || '');
    setSendNotes('');
  };

  const confirmSendToPartner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sendDialogIds || sendDialogIds.length === 0) return;
    setSending(true);
    const ok = await handleBatchSend(
      sendDialogIds,
      sendPartnerName.trim() || undefined,
      sendNotes.trim() || undefined,
    );
    setSending(false);
    if (ok) {
      setSendDialogIds(null);
    }
  };

  const kpiCards = [
    {
      key: 'ALL' as const,
      label: 'Tổng thiết bị',
      value: summary?.total ?? 0,
      icon: Scale,
      color: 'text-primary bg-primary/10',
      active: dueStatus === 'ALL' && status === 'ALL' && !missingCode,
    },
    {
      key: 'OVERDUE' as const,
      label: 'Quá hạn',
      value: summary?.overdue ?? 0,
      icon: AlertCircle,
      color: 'text-red-600 bg-red-50',
      active: dueStatus === 'OVERDUE',
    },
    {
      key: 'DUE_SOON' as const,
      label: 'Sắp đến hạn (≤ 30 ngày)',
      value: summary?.dueSoon30 ?? 0,
      icon: Clock,
      color: 'text-amber-600 bg-amber-50',
      active: dueStatus === 'DUE_SOON',
    },
    {
      key: 'SENT_TO_PARTNER' as const,
      label: 'Đang gửi đối tác',
      value: summary?.sentToPartner ?? 0,
      icon: Send,
      color: 'text-indigo-600 bg-indigo-50',
      active: status === 'SENT_TO_PARTNER',
    },
    {
      key: 'MISSING_CODE' as const,
      label: 'Chưa có mã nội bộ',
      value: summary?.missingCode ?? 0,
      icon: Tag,
      color: 'text-slate-600 bg-slate-100',
      active: missingCode,
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Kiểm định & Hiệu chuẩn thiết bị"
        subtitle="Theo dõi lịch kiểm định/hiệu chuẩn định kỳ và lưu trữ phiếu kết quả từ đơn vị đối tác"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={refreshAll} className="gap-1.5">
              <RefreshCw className="h-3.5 w-3.5" /> Làm mới
            </Button>
            {canCreate && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setImportModalOpen(true)}
                className="gap-1.5"
              >
                <Upload className="h-3.5 w-3.5" /> Import Excel
              </Button>
            )}
            {canExport && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportExcel}
                className="gap-1.5"
              >
                <Download className="h-3.5 w-3.5" /> Xuất Excel
              </Button>
            )}
            {canCreate && (
              <Button
                size="sm"
                onClick={() => {
                  setEditingAsset(null);
                  setAssetModalOpen(true);
                }}
                className="gap-1.5"
              >
                <Plus className="h-4 w-4" /> Thêm thiết bị
              </Button>
            )}
          </>
        }
      />

      {/* 5 Clickable KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => applyKpiFilter(card.key)}
              className={`appearance-none text-left rounded-xl border border-solid bg-card p-3.5 transition-all cursor-pointer hover:border-primary/50 ${
                card.active
                  ? 'border-primary ring-1 ring-primary/20 shadow-sm'
                  : 'border-border shadow-none'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">{card.label}</span>
                <span className={`rounded-lg p-1.5 ${card.color}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-2 text-2xl font-bold tracking-tight text-foreground">
                {card.value}
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter Bar */}
      <Card className="p-3.5 space-y-3">
        <div className="flex flex-col lg:flex-row gap-2.5 items-stretch lg:items-center">
          <div className="flex-1 min-w-[220px]">
            <SearchInput
              value={search}
              onChange={handleSearchChange}
              placeholder="Tìm mã KD, mã nội bộ, tên thiết bị, chỉ tiêu, vị trí, đối tác..."
              debounceMs={300}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              id="cal-filter-department"
              name="department"
              aria-label="Lọc theo bộ phận"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-2.5 text-xs text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="ALL">Tất cả bộ phận</option>
              {(summary?.departments || []).map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>

            <select
              id="cal-filter-group"
              name="measurementGroup"
              aria-label="Lọc theo nhóm đo lường"
              value={measurementGroup}
              onChange={(e) => setMeasurementGroup(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-2.5 text-xs text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="ALL">Tất cả nhóm đo</option>
              {Object.entries(MEASUREMENT_GROUP_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>

            <select
              id="cal-filter-type"
              name="calibrationType"
              aria-label="Lọc theo phân loại"
              value={calibrationType}
              onChange={(e) => setCalibrationType(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-2.5 text-xs text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="ALL">HC & KĐ</option>
              {Object.entries(CALIBRATION_TYPE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>

            <select
              id="cal-filter-due"
              name="dueStatus"
              aria-label="Lọc theo tình trạng hạn"
              value={dueStatus}
              onChange={(e) => setDueStatus(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-2.5 text-xs text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="ALL">Tất cả hạn</option>
              <option value="OVERDUE">Quá hạn</option>
              <option value="DUE_SOON">Sắp đến hạn (≤ 30 ngày)</option>
              <option value="DUE_60">Sắp đến hạn (≤ 60 ngày)</option>
              <option value="VALID">Còn hạn</option>
              <option value="UNSCHEDULED">Chưa có lịch</option>
            </select>

            <select
              id="cal-filter-status"
              name="status"
              aria-label="Lọc theo trạng thái"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-2.5 text-xs text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="ALL">Tất cả trạng thái</option>
              {Object.entries(ASSET_STATUS_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={resetFilters}
                className="h-9 gap-1 text-xs text-muted-foreground"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Xóa lọc
              </Button>
            )}
          </div>
        </div>

        {/* Bulk Action Bar */}
        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs">
            <div className="font-medium text-foreground">
              Đã chọn <strong>{selectedIds.length}</strong> thiết bị
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {canEdit && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs gap-1.5"
                  onClick={() => openSendDialog(selectedIds)}
                >
                  <Send className="h-3.5 w-3.5" /> Đánh dấu gửi đối tác
                </Button>
              )}
              {canRecord && (
                <Button
                  type="button"
                  size="sm"
                  className="h-7 text-xs gap-1.5"
                  onClick={() => setBatchRecordAssets(selectedAssets)}
                >
                  <ClipboardCheck className="h-3.5 w-3.5" /> Ghi nhận kết quả đợt
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 px-2 text-xs"
                onClick={clearSelection}
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Main Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-muted/50 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                {(canEdit || canRecord) && (
                  <th className="w-9 px-3 py-2.5 text-center">
                    <input
                      id="cal-select-all-page"
                      name="selectAllPage"
                      type="checkbox"
                      checked={allPageSelected}
                      onChange={toggleSelectAllPage}
                      aria-label="Chọn tất cả trang này"
                      className="h-3.5 w-3.5 rounded border-input accent-primary cursor-pointer"
                    />
                  </th>
                )}
                <th className="px-3 py-2.5 font-semibold">Mã thiết bị</th>
                <th className="px-3 py-2.5 font-semibold">Tên thiết bị & Vị trí</th>
                <th className="px-3 py-2.5 font-semibold">Bộ phận</th>
                <th className="px-3 py-2.5 font-semibold">Nhóm & Chỉ tiêu</th>
                <th className="px-3 py-2.5 font-semibold">HC/KĐ gần nhất</th>
                <th className="px-3 py-2.5 font-semibold">Hạn tiếp theo</th>
                <th className="px-3 py-2.5 font-semibold">Trạng thái</th>
                <th className="px-3 py-2.5 font-semibold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={9} className="px-3 py-3">
                      <div className="h-5 w-full animate-pulse rounded bg-muted" />
                    </td>
                  </tr>
                ))
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-sm text-muted-foreground">
                    Không tìm thấy thiết bị kiểm định / hiệu chuẩn nào phù hợp.
                  </td>
                </tr>
              ) : (
                items.map((item) => {
                  const isSelected = selectedIds.includes(item.id);
                  const latestAttCount = item.latestRecord?.attachments?.length ?? 0;
                  return (
                    <tr
                      key={item.id}
                      className={`hover:bg-muted/30 transition-colors ${
                        isSelected ? 'bg-primary/5' : ''
                      }`}
                    >
                      {(canEdit || canRecord) && (
                        <td className="px-3 py-2.5 text-center">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelect(item.id)}
                            aria-label={`Chọn ${item.code}`}
                            className="h-3.5 w-3.5 rounded border-input accent-primary cursor-pointer"
                          />
                        </td>
                      )}
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setDetailAssetId(item.id)}
                          className="text-left group cursor-pointer bg-transparent border-0 p-0"
                        >
                          <div className="font-mono font-semibold text-primary group-hover:underline">
                            {item.code}
                          </div>
                          {item.internalCode ? (
                            <div className="font-mono text-[11px] text-muted-foreground">
                              {item.internalCode}
                            </div>
                          ) : (
                            <div className="text-[11px] text-amber-700 italic">Chưa có mã</div>
                          )}
                        </button>
                      </td>

                      <td className="px-3 py-2.5 max-w-[260px]">
                        <button
                          type="button"
                          onClick={() => setDetailAssetId(item.id)}
                          className="text-left font-medium text-foreground hover:text-primary cursor-pointer bg-transparent border-0 p-0 block truncate max-w-full"
                          title={item.name}
                        >
                          {item.name}
                        </button>
                        <div className="text-[11px] text-muted-foreground truncate">
                          {item.location || '—'}
                          {item.linkedEquipment ? ` • Máy: ${item.linkedEquipment.code}` : ''}
                        </div>
                      </td>

                      <td className="px-3 py-2.5 whitespace-nowrap font-medium text-foreground">
                        {item.department}
                      </td>

                      <td className="px-3 py-2.5 max-w-[210px]">
                        <div className="flex items-center gap-1 flex-wrap">
                          <Badge
                            variant="outline"
                            className={`text-[10px] px-1.5 py-0 ${
                              MEASUREMENT_GROUP_BADGE_CLASSES[item.measurementGroup]
                            }`}
                          >
                            {MEASUREMENT_GROUP_LABELS[item.measurementGroup]}
                          </Badge>
                          <span className="text-[10px] text-muted-foreground">
                            {CALIBRATION_TYPE_LABELS[item.calibrationType]}
                          </span>
                        </div>
                        <div
                          className="text-[11px] text-muted-foreground truncate mt-0.5"
                          title={item.indicator}
                        >
                          {item.indicator}
                        </div>
                      </td>

                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className="text-foreground">
                          {formatVnDate(item.lastCalibrationDate)}
                        </div>
                        {latestAttCount > 0 && (
                          <div className="text-[11px] text-primary flex items-center gap-0.5 mt-0.5">
                            <FileText className="h-3 w-3" /> {latestAttCount} phiếu KQ
                          </div>
                        )}
                      </td>

                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className="font-semibold text-foreground">
                          {formatVnDate(item.nextDueDate)}
                        </div>
                        <Badge
                          variant="outline"
                          className={`mt-0.5 text-[10px] px-1.5 py-0 ${
                            DUE_STATUS_BADGE_CLASSES[item.dueStatus]
                          }`}
                        >
                          {DUE_STATUS_LABELS[item.dueStatus]}
                          {item.daysRemaining !== null && item.dueStatus !== 'UNSCHEDULED'
                            ? item.daysRemaining < 0
                              ? ` (${Math.abs(item.daysRemaining)}n)`
                              : ` (${item.daysRemaining}n)`
                            : ''}
                        </Badge>
                      </td>

                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <Badge
                          variant="outline"
                          className={`text-[11px] ${ASSET_STATUS_BADGE_CLASSES[item.status]}`}
                        >
                          {ASSET_STATUS_LABELS[item.status]}
                        </Badge>
                      </td>

                      <td className="px-3 py-2.5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0"
                            title="Xem chi tiết & phiếu kết quả"
                            onClick={() => setDetailAssetId(item.id)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          {canRecord && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-7 w-7 p-0 text-primary hover:text-primary"
                              title="Ghi nhận kết quả kiểm định"
                              onClick={() => setRecordModalAsset(item)}
                            >
                              <ClipboardCheck className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {canEdit && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-7 w-7 p-0"
                              title="Chỉnh sửa thiết bị"
                              onClick={() => {
                                setEditingAsset(item);
                                setAssetModalOpen(true);
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {canDelete && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                              title="Xóa thiết bị"
                              onClick={() => handleDeleteAsset(item)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Pagination
        currentPage={page}
        totalPages={totalPages}
        totalItems={total}
        pageSize={limit}
        itemName="thiết bị"
        onPageChange={setPage}
      />

      {/* Modals */}
      <CalibrationAssetModal
        open={assetModalOpen}
        onClose={() => {
          setAssetModalOpen(false);
          setEditingAsset(null);
        }}
        asset={editingAsset}
        departments={summary?.departments || []}
        equipmentOptions={equipmentOptions}
        onSuccess={refreshAll}
      />

      <CalibrationRecordModal
        open={Boolean(recordModalAsset) || Boolean(batchRecordAssets)}
        onClose={() => {
          setRecordModalAsset(null);
          setBatchRecordAssets(null);
        }}
        asset={recordModalAsset}
        batchAssets={batchRecordAssets || undefined}
        onSuccess={() => {
          clearSelection();
          refreshAll();
        }}
      />

      <CalibrationDetailModal
        assetId={detailAssetId}
        onClose={() => setDetailAssetId(null)}
        onEdit={(asset) => {
          setDetailAssetId(null);
          setEditingAsset(asset);
          setAssetModalOpen(true);
        }}
        onAddRecord={(asset) => {
          setDetailAssetId(null);
          setRecordModalAsset(asset);
        }}
        onSendToPartner={(asset) => {
          setDetailAssetId(null);
          openSendDialog([asset.id], asset.defaultPartner);
        }}
        onChanged={refreshAll}
      />

      <CalibrationImportModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        onSuccess={refreshAll}
      />

      {/* Mini Dialog: Send to Partner */}
      <Dialog open={Boolean(sendDialogIds)} onOpenChange={(o) => !o && setSendDialogIds(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              Đánh dấu gửi đối tác ({sendDialogIds?.length || 0} thiết bị)
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={confirmSendToPartner} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="send-partner">Đơn vị đối tác (tùy chọn)</Label>
              <Input
                id="send-partner"
                value={sendPartnerName}
                onChange={(e) => setSendPartnerName(e.target.value)}
                placeholder="VD: Quatest 1, Viện Đo lường Việt Nam..."
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="send-notes">Ghi chú đợt gửi (tùy chọn)</Label>
              <Input
                id="send-notes"
                value={sendNotes}
                onChange={(e) => setSendNotes(e.target.value)}
                placeholder="VD: Gửi đợt tháng 12, dự kiến trả sau 5 ngày..."
              />
            </div>
            <DialogFooter className="pt-2 sm:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSendDialogIds(null)}
                disabled={sending}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={sending}>
                {sending ? 'Đang cập nhật...' : 'Xác nhận gửi đối tác'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};
