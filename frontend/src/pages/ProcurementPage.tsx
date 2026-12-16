import React, { useState } from 'react';
import {
  RefreshCw,
  ExternalLink,
  RotateCcw,
  Eye,
  CheckCircle2,
  ShoppingCart,
  Truck,
  PackageCheck,
  Clock,
  BadgeCheck,
  Inbox,
} from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchInput } from '@/components/common/SearchInput';
import { Pagination } from '@/components/common/Pagination';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { usePermissions } from '@/hooks/usePermissions';
import { useProcurementPage } from '@/hooks/useProcurementPage';
import {
  ProcurementCase,
  ProcurementCaseStatus,
  PROCUREMENT_CATEGORY_LABELS,
  PROCUREMENT_CATEGORY_BADGE,
  PROCUREMENT_STATUS_LABELS,
  PROCUREMENT_STATUS_BADGE,
  PAYMENT_STATUS_LABELS,
  formatVnd,
  formatVnDateShort,
  buildDkRequestNewPrUrl,
} from '@/components/procurement/procurement.constants';
import { ProcurementDetailModal } from '@/components/procurement/ProcurementDetailModal';
import { ProcurementHandoverModal } from '@/components/procurement/ProcurementHandoverModal';

export const ProcurementPage: React.FC = () => {
  const { can } = usePermissions();
  const canManage = can('procurement:manage');
  const canHandover = can('procurement:handover');

  const {
    items,
    total,
    page,
    setPage,
    limit,
    totalPages,
    loading,
    syncing,
    summary,
    dkRequestWebUrl,
    search,
    handleSearchChange,
    status,
    setStatus,
    purchaseCategory,
    setPurchaseCategory,
    department,
    setDepartment,
    resetFilters,
    locations,
    categories,
    inventoryItems,
    refreshAll,
    handleSyncFromRequest,
  } = useProcurementPage();

  const [detailCaseId, setDetailCaseId] = useState<string | null>(null);
  const [handoverCase, setHandoverCase] = useState<ProcurementCase | null>(null);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    status !== 'ALL' ||
    purchaseCategory !== 'ALL' ||
    department !== 'ALL';

  const statusKpis: Array<{
    key: 'ALL' | ProcurementCaseStatus;
    label: string;
    value: number;
    icon: any;
    color: string;
  }> = [
    {
      key: 'RECEIVED',
      label: 'PR mới nhận',
      value: summary?.byStatus?.RECEIVED ?? 0,
      icon: Inbox,
      color: 'text-blue-600 bg-blue-50',
    },
    {
      key: 'ORDERING',
      label: 'Đang đặt hàng',
      value: summary?.byStatus?.ORDERING ?? 0,
      icon: ShoppingCart,
      color: 'text-indigo-600 bg-indigo-50',
    },
    {
      key: 'DELIVERED',
      label: 'Đã giao hàng',
      value: summary?.byStatus?.DELIVERED ?? 0,
      icon: Truck,
      color: 'text-amber-600 bg-amber-50',
    },
    {
      key: 'HANDED_OVER',
      label: 'Đã bàn giao',
      value: summary?.byStatus?.HANDED_OVER ?? 0,
      icon: PackageCheck,
      color: 'text-teal-600 bg-teal-50',
    },
    {
      key: 'PAYMENT_REQUESTED',
      label: 'Chờ thanh toán',
      value: summary?.byStatus?.PAYMENT_REQUESTED ?? 0,
      icon: Clock,
      color: 'text-purple-600 bg-purple-50',
    },
    {
      key: 'PAID',
      label: 'Đã thanh toán',
      value: summary?.byStatus?.PAID ?? 0,
      icon: BadgeCheck,
      color: 'text-emerald-600 bg-emerald-50',
    },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Mua sắm & Bàn giao Thiết bị"
        subtitle="Đồng bộ Đề nghị mua (PR) từ DK Request → Theo dõi PO → Nghiệm thu sinh mã Thiết bị / Nhập kho → Đẩy Thanh toán"
        actions={
          <>
            <Button variant="outline" size="sm" onClick={refreshAll} className="gap-1.5">
              <RefreshCw className="h-3.5 w-3.5" /> Làm mới
            </Button>
            {canManage && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleSyncFromRequest}
                disabled={syncing}
                className="gap-1.5"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                {syncing ? 'Đang đồng bộ...' : 'Đồng bộ PR từ DK Request'}
              </Button>
            )}
            <Button size="sm" asChild className="gap-1.5">
              <a
                href={buildDkRequestNewPrUrl(dkRequestWebUrl, {
                  purchaseCategory: 'NEW_EQUIPMENT',
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="no-underline"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Tạo Đề nghị mua trên DK Request
              </a>
            </Button>
          </>
        }
      />

      {/* 6 Status Pipeline KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {statusKpis.map((card) => {
          const Icon = card.icon;
          const isActive = status === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => setStatus(isActive ? 'ALL' : card.key)}
              className={`appearance-none text-left rounded-xl border border-solid bg-card p-3 transition-all cursor-pointer hover:border-primary/50 ${
                isActive
                  ? 'border-primary ring-1 ring-primary/20 shadow-sm'
                  : 'border-border shadow-none'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[11px] font-medium text-muted-foreground truncate">
                  {card.label}
                </span>
                <span className={`rounded-md p-1 ${card.color}`}>
                  <Icon className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="mt-1.5 text-xl font-bold tracking-tight text-foreground">
                {card.value}
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter Bar */}
      <Card className="p-3.5">
        <div className="flex flex-col lg:flex-row gap-2.5 items-stretch lg:items-center">
          <div className="flex-1 min-w-[220px]">
            <SearchInput
              value={search}
              onChange={handleSearchChange}
              placeholder="Tìm mã hồ sơ (PROC), mã PR, tiêu đề, nhà cung cấp, số PO..."
              debounceMs={300}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              id="proc-filter-status"
              name="status"
              aria-label="Lọc theo trạng thái"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-2.5 text-xs text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="ALL">Tất cả trạng thái</option>
              {Object.entries(PROCUREMENT_STATUS_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>

            <select
              id="proc-filter-category"
              name="purchaseCategory"
              aria-label="Lọc theo loại mua sắm"
              value={purchaseCategory}
              onChange={(e) => setPurchaseCategory(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-2.5 text-xs text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              <option value="ALL">Tất cả phân loại</option>
              {Object.entries(PROCUREMENT_CATEGORY_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>

            <select
              id="proc-filter-dept"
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
      </Card>

      {/* Main Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-muted/50 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                <th className="px-3 py-2.5 font-semibold">Mã hồ sơ / PR</th>
                <th className="px-3 py-2.5 font-semibold">Nội dung mua sắm</th>
                <th className="px-3 py-2.5 font-semibold">Phân loại</th>
                <th className="px-3 py-2.5 font-semibold">Nhà cung cấp / PO</th>
                <th className="px-3 py-2.5 font-semibold text-right">Giá trị</th>
                <th className="px-3 py-2.5 font-semibold">Trạng thái</th>
                <th className="px-3 py-2.5 font-semibold">Tài chính</th>
                <th className="px-3 py-2.5 font-semibold text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={8} className="px-3 py-3">
                      <div className="h-5 w-full animate-pulse rounded bg-muted" />
                    </td>
                  </tr>
                ))
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-sm text-muted-foreground">
                    Chưa có hồ sơ mua sắm nào. Bấm{' '}
                    <strong>"Đồng bộ PR từ DK Request"</strong> để kéo các Đề nghị mua đã duyệt.
                  </td>
                </tr>
              ) : (
                items.map((item) => {
                  const canDoHandover =
                    canHandover && ['RECEIVED', 'ORDERING', 'DELIVERED'].includes(item.status);
                  return (
                    <tr key={item.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setDetailCaseId(item.id)}
                          className="text-left bg-transparent border-0 p-0 cursor-pointer group"
                        >
                          <div className="font-mono font-semibold text-primary group-hover:underline">
                            {item.code}
                          </div>
                          <div className="font-mono text-[11px] text-muted-foreground">
                            {item.prCode}
                          </div>
                        </button>
                      </td>

                      <td className="px-3 py-2.5 max-w-[280px]">
                        <button
                          type="button"
                          onClick={() => setDetailCaseId(item.id)}
                          className="text-left font-medium text-foreground hover:text-primary bg-transparent border-0 p-0 cursor-pointer block truncate max-w-full"
                          title={item.title}
                        >
                          {item.title}
                        </button>
                        <div className="text-[11px] text-muted-foreground truncate">
                          {item.departmentName || '—'}
                          {item.requesterName ? ` • ${item.requesterName}` : ''}
                          {' • '}
                          {item.items?.length || 0} hạng mục
                        </div>
                      </td>

                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <Badge
                          variant="outline"
                          className={`text-[11px] ${PROCUREMENT_CATEGORY_BADGE[item.purchaseCategory]}`}
                        >
                          {PROCUREMENT_CATEGORY_LABELS[item.purchaseCategory]}
                        </Badge>
                      </td>

                      <td className="px-3 py-2.5 max-w-[180px]">
                        <div className="truncate font-medium text-foreground">
                          {item.vendorName || '—'}
                        </div>
                        <div className="text-[11px] text-muted-foreground truncate">
                          {item.poNumber ? `PO: ${item.poNumber}` : formatVnDateShort(item.approvedAt)}
                        </div>
                      </td>

                      <td className="px-3 py-2.5 whitespace-nowrap text-right font-semibold text-foreground">
                        {formatVnd(item.actualTotal ?? item.estimatedTotal)}
                      </td>

                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <Badge
                          variant="outline"
                          className={`text-[11px] ${PROCUREMENT_STATUS_BADGE[item.status]}`}
                        >
                          {PROCUREMENT_STATUS_LABELS[item.status]}
                        </Badge>
                      </td>

                      <td className="px-3 py-2.5 whitespace-nowrap text-[11px] text-muted-foreground">
                        {PAYMENT_STATUS_LABELS[item.paymentStatus]}
                      </td>

                      <td className="px-3 py-2.5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-7 w-7 p-0"
                            title="Xem chi tiết hồ sơ"
                            onClick={() => setDetailCaseId(item.id)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          {canDoHandover && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-xs text-primary hover:text-primary gap-1"
                              title="Nghiệm thu & Bàn giao 1-Click"
                              onClick={() => setHandoverCase(item)}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Bàn giao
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
        itemName="hồ sơ mua sắm"
        onPageChange={setPage}
      />

      <ProcurementDetailModal
        caseId={detailCaseId}
        onClose={() => setDetailCaseId(null)}
        onOpenHandover={(c) => {
          setDetailCaseId(null);
          setHandoverCase(c);
        }}
        onChanged={refreshAll}
      />

      <ProcurementHandoverModal
        open={Boolean(handoverCase)}
        onClose={() => setHandoverCase(null)}
        procurementCase={handoverCase}
        locations={locations}
        categories={categories}
        inventoryItems={inventoryItems}
        onSuccess={refreshAll}
      />
    </div>
  );
};
