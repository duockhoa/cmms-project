import React from 'react';
import {
  FileSpreadsheet,
  Search,
  Eye,
  TrendingUp,
  TrendingDown,
  Boxes,
  WalletCards,
} from 'lucide-react';
import { TableSkeleton } from '../common/Skeleton';
import { EmptyState } from '../common/EmptyState';
import { KpiCard } from '../common/KpiCard';
import { useStockReport } from '../../hooks/useStockReport';
import { StockLedgerModal } from './modals/StockLedgerModal';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Card } from '../ui/card';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '../ui/table';

interface StockReportTabProps {
  categories?: any[];
}

export const StockReportTab: React.FC<StockReportTabProps> = ({ categories }) => {
  const {
    summary,
    rows,
    loading,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    search,
    setSearch,
    setQuickPeriod,
    selectedItemForLedger,
    ledgerTransactions,
    ledgerLoading,
    openLedgerModal,
    closeLedgerModal,
    handleExportExcel,
  } = useStockReport(categories);

  return (
    <div className="flex flex-col gap-4">
      {/* Filter and Period Selection */}
      <Card className="flex flex-wrap items-center justify-between gap-3 p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-56">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              className="h-9 pl-9 text-xs"
              placeholder="Lọc theo tên, mã vật tư..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-1.5">
            <Input
              type="date"
              className="h-9 w-[138px] text-xs"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              title="Từ ngày"
            />
            <span className="text-muted-foreground">-</span>
            <Input
              type="date"
              className="h-9 w-[138px] text-xs"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              title="Đến ngày"
            />
          </div>

          <div className="flex items-center gap-1">
            <Button type="button" variant="outline" size="sm" className="h-8 px-2.5 text-xs" onClick={() => setQuickPeriod('this_month')}>
              Tháng này
            </Button>
            <Button type="button" variant="outline" size="sm" className="h-8 px-2.5 text-xs" onClick={() => setQuickPeriod('last_month')}>
              Tháng trước
            </Button>
            <Button type="button" variant="outline" size="sm" className="h-8 px-2.5 text-xs" onClick={() => setQuickPeriod('this_quarter')}>
              Quý này
            </Button>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleExportExcel}
          className="gap-1.5 font-semibold"
          title="Tải bảng báo cáo xuất nhập tồn ra Excel"
        >
          <FileSpreadsheet size={15} className="text-emerald-600 dark:text-emerald-400" /> Xuất Excel
        </Button>
      </Card>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <KpiCard title="Tổng mặt hàng" value={summary.totalItems} icon={Boxes} variant="default" />
        <KpiCard title="Giá trị tồn đầu" value={`${(summary.totalOpeningValue || 0).toLocaleString('vi-VN')} đ`} icon={WalletCards} variant="info" />
        <KpiCard title="Giá trị nhập kỳ" value={`${(summary.totalImportValue || 0).toLocaleString('vi-VN')} đ`} icon={TrendingUp} variant="success" />
        <KpiCard title="Giá trị xuất kỳ" value={`${(summary.totalExportValue || 0).toLocaleString('vi-VN')} đ`} icon={TrendingDown} variant="danger" />
        <KpiCard title="Giá trị tồn cuối" value={`${(summary.totalClosingValue || 0).toLocaleString('vi-VN')} đ`} icon={WalletCards} variant="info" />
      </div>

      {/* Report Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <Table className="text-xs">
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead className="w-[90px]">Mã VT</TableHead>
                <TableHead className="min-w-[180px]">Tên phụ tùng</TableHead>
                <TableHead className="w-[60px] text-center">ĐVT</TableHead>
                <TableHead className="w-[100px] text-right">Đơn giá</TableHead>
                <TableHead className="w-[90px] bg-muted/60 text-center">Tồn đầu</TableHead>
                <TableHead className="w-[90px] bg-emerald-500/10 text-center text-emerald-700 dark:text-emerald-400">Nhập</TableHead>
                <TableHead className="w-[90px] bg-destructive/10 text-center text-destructive">Xuất</TableHead>
                <TableHead className="w-[90px] bg-primary/10 text-center text-primary">Tồn cuối</TableHead>
                <TableHead className="w-[130px] text-right">Thành tiền cuối</TableHead>
                <TableHead className="w-[65px] text-center">Thẻ kho</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableSkeleton rows={8} columns={10} />
              ) : rows.length === 0 ? (
                <EmptyState colSpan={10} title="Không có dữ liệu trong khoảng thời gian này" compact minHeight={180} />
              ) : (
                rows.map((r: any) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-mono font-bold text-primary">{r.itemCode}</TableCell>
                    <TableCell>
                      <div className="font-semibold text-foreground">{r.name}</div>
                      <div className="text-[11px] text-muted-foreground">{r.category}</div>
                    </TableCell>
                    <TableCell className="text-center">{r.unit}</TableCell>
                    <TableCell className="text-right">{(r.unitPrice || 0).toLocaleString('vi-VN')} đ</TableCell>
                    <TableCell className="bg-muted/30 text-center font-semibold">{r.openingQuantity}</TableCell>
                    <TableCell className="bg-emerald-500/5 text-center font-bold text-emerald-600 dark:text-emerald-400">
                      {r.importQuantity > 0 ? `+${r.importQuantity}` : 0}
                    </TableCell>
                    <TableCell className="bg-destructive/5 text-center font-bold text-destructive">
                      {r.exportQuantity > 0 ? `-${r.exportQuantity}` : 0}
                    </TableCell>
                    <TableCell className="bg-primary/5 text-center font-extrabold text-primary">
                      {r.closingQuantity}
                    </TableCell>
                    <TableCell className="text-right font-bold text-emerald-700 dark:text-emerald-400">
                      {(r.closingAmount || 0).toLocaleString('vi-VN')} đ
                    </TableCell>
                    <TableCell className="text-center">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => openLedgerModal(r)}
                        title="Xem Thẻ kho chi tiết"
                      >
                        <Eye size={13} />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
            {!loading && rows.length > 0 && (
              <TableFooter>
                <TableRow className="bg-muted/50 font-extrabold">
                  <TableCell colSpan={4} className="text-right">Tổng cộng toàn kho:</TableCell>
                  <TableCell className="text-center">---</TableCell>
                  <TableCell className="text-center text-emerald-600 dark:text-emerald-400">---</TableCell>
                  <TableCell className="text-center text-destructive">---</TableCell>
                  <TableCell className="text-center">---</TableCell>
                  <TableCell className="text-right text-sm text-emerald-700 dark:text-emerald-400">
                    {(summary.totalClosingValue || 0).toLocaleString('vi-VN')} đ
                  </TableCell>
                  <TableCell />
                </TableRow>
              </TableFooter>
            )}
          </Table>
        </div>
      </Card>

      {/* MODAL: THẺ KHO CHI TIẾT */}
      <StockLedgerModal
        isOpen={Boolean(selectedItemForLedger)}
        onClose={closeLedgerModal}
        item={selectedItemForLedger}
        transactions={ledgerTransactions}
        loading={ledgerLoading}
      />
    </div>
  );
};
