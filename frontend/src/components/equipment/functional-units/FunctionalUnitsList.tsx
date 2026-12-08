import React from 'react';
import {
  AlertCircle, AlertTriangle, BookOpen, CheckCircle2, Copy,
  Cpu, Edit, FileSpreadsheet, Plus, RefreshCw, Trash2,
} from 'lucide-react';
import { KpiCard } from '../../common';
import { Button } from '../../ui/button';
import { Card } from '../../ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../ui/table';

export const FunctionalUnitsList: React.FC<any> = ({
  handleOpenAddModal, handleOpenCloneModal, handleOpenEditModal, handleOpenImportModal, incidentCount,
  loadData, loading, operationalCount, renderStatusBadge, setUnitToDelete,
  totalCount, units, warningCount,
}) => (
  <div className="space-y-4">
    {/* Thẻ KPI tổng kết nhanh */}
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <KpiCard title="Tổng cụm chức năng" value={totalCount} icon={Cpu} variant="primary" />
      <KpiCard title="Hoạt động tốt" value={operationalCount} icon={CheckCircle2} variant="success" />
      <KpiCard title="Cần theo dõi" value={warningCount} icon={AlertTriangle} variant="warning" />
      <KpiCard title="Sự cố / Hỏng" value={incidentCount} icon={AlertCircle} variant="danger" />
    </div>

    {/* Main Table Card */}
    <Card className="p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="m-0 text-base font-bold text-foreground">
            Danh sách cụm chức năng chính
          </h3>
          <p className="mb-0 mt-1 text-xs text-muted-foreground">
            Quản lý các bộ phận, cụm cơ cấu chính cấu thành máy và liên kết với thư viện chuẩn
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={loadData}
            title="Làm mới dữ liệu"
            disabled={loading}
            className="gap-1.5"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Làm mới
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleOpenCloneModal}
            className="gap-1.5 border-primary/50 text-primary"
            title="Sao chép các cụm chức năng từ thiết bị tương tự"
          >
            <Copy size={14} /> Sao chép
          </Button>
          {handleOpenImportModal && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleOpenImportModal}
              className="gap-1.5"
              title="Import danh sách cụm chức năng từ file Excel"
            >
              <FileSpreadsheet size={14} className="text-emerald-600 dark:text-emerald-400" /> Import Excel
            </Button>
          )}
          <Button type="button" size="sm" onClick={handleOpenAddModal} className="gap-1.5">
            <Plus size={15} /> Thêm cụm
          </Button>
        </div>
      </div>

      {/* Bảng dữ liệu */}
      {loading ? (
        <div className="py-10 text-center text-sm text-muted-foreground">
          Đang tải danh sách cụm chức năng...
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <Table className="text-xs">
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead className="w-[60px] text-center">STT</TableHead>
                <TableHead className="w-[150px]">Mã cụm</TableHead>
                <TableHead className="min-w-[220px]">Tên cụm chức năng</TableHead>
                <TableHead className="w-[170px]">Trạng thái</TableHead>
                <TableHead className="min-w-[240px]">Mô tả / Thông số phụ trách</TableHead>
                <TableHead className="w-[100px] text-center">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {units.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="px-4 py-9 text-center text-muted-foreground">
                    <Cpu size={36} className="mx-auto mb-2.5 opacity-35" />
                    <div className="mb-1 text-sm font-semibold text-foreground">
                      Chưa có cụm chức năng chính nào
                    </div>
                    <div className="mb-4 text-xs text-muted-foreground">
                      Bạn có thể chọn từ Thư viện mẫu có sẵn hoặc sao chép nhanh từ máy tương tự khác.
                    </div>
                    <div className="flex justify-center gap-2.5">
                      <Button type="button" variant="outline" size="sm" onClick={handleOpenCloneModal} className="gap-1.5">
                        <Copy size={13} /> Sao chép
                      </Button>
                      <Button type="button" size="sm" onClick={handleOpenAddModal} className="gap-1.5">
                        <Plus size={13} /> Từ thư viện
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ) : units.map((u: any, idx: number) => (
                <TableRow key={u.id}>
                  <TableCell className="text-center font-medium text-muted-foreground">{idx + 1}</TableCell>
                  <TableCell>
                    <span className="rounded border border-border bg-muted/50 px-1.5 py-0.5 font-mono text-xs font-bold text-foreground">
                      {u.code || '---'}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm font-semibold text-foreground">{u.name}</div>
                    {u.libraryItem && (
                      <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-primary">
                        <BookOpen size={11} /> Thư viện chuẩn: {u.libraryItem.category ? `[${u.libraryItem.category}]` : ''}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>{renderStatusBadge(u.status)}</TableCell>
                  <TableCell className={u.description ? 'text-muted-foreground' : 'text-muted-foreground/60'}>
                    {u.description || 'Chưa có mô tả'}
                  </TableCell>
                  <TableCell className="text-center">
                    <div className="inline-flex items-center justify-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        title="Chỉnh sửa cụm chức năng"
                        onClick={() => handleOpenEditModal(u)}
                      >
                        <Edit size={13} />
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-7 w-7 text-destructive hover:bg-destructive/10 hover:text-destructive"
                        title="Xóa cụm chức năng"
                        onClick={() => setUnitToDelete(u)}
                      >
                        <Trash2 size={13} />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </Card>
  </div>
);
