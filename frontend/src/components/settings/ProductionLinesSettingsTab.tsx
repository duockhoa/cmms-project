import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { api } from '../../services/api';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { Plus, Edit2, Trash2, Search, RefreshCw, Layers, Tag } from 'lucide-react';
import { Modal } from '../common/Modal';
import { useToast, useConfirmDialog } from '../common/Toast';
import { EmptyState } from '../common/EmptyState';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';
import { Badge } from '../ui/badge';
import { Card } from '../ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../ui/table';

interface ProductionLineItem {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export const ProductionLinesSettingsTab: React.FC = () => {
  const [lines, setLines] = useState<ProductionLineItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebouncedValue(searchTerm, 350);
  const requestIdRef = useRef(0);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ProductionLineItem | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    code: '',
    name: '',
    description: '',
  });

  const toast = useToast();
  const { confirm } = useConfirmDialog();

  const loadLines = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    try {
      const data = await api.getProductionLines(debouncedSearchTerm.trim() || undefined);
      if (reqId !== requestIdRef.current) return;
      setLines(Array.isArray(data) ? data : []);
    } catch (error: any) {
      if (reqId === requestIdRef.current) {
        toast.error('Lỗi tải dữ liệu', error.message || 'Không thể tải danh sách dây chuyền.');
      }
    } finally {
      if (reqId === requestIdRef.current) setLoading(false);
    }
  }, [debouncedSearchTerm]);

  useEffect(() => {
    loadLines();
  }, [loadLines]);

  const filteredLines = useMemo(() => lines, [lines]);

  const handleOpenAdd = () => {
    setEditingItem(null);
    setFormData({ code: '', name: '', description: '' });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: ProductionLineItem) => {
    setEditingItem(item);
    setFormData({
      code: item.code,
      name: item.name,
      description: item.description || '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.code.trim() || !formData.name.trim()) {
      toast.error('Thiếu thông tin', 'Vui lòng nhập Mã và Tên khu vực / dây chuyền.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingItem) {
        await api.updateProductionLine(editingItem.id, formData);
        toast.success('Thành công', 'Đã cập nhật khu vực / dây chuyền.');
      } else {
        await api.createProductionLine(formData);
        toast.success('Thành công', 'Đã thêm khu vực / dây chuyền mới.');
      }
      setIsModalOpen(false);
      loadLines();
    } catch (err: any) {
      toast.error('Lỗi lưu dữ liệu', err.message || 'Không thể lưu dây chuyền.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (item: ProductionLineItem) => {
    const ok = await confirm(
      'Xác nhận xóa khu vực / dây chuyền',
      `Bạn có chắc chắn muốn xóa "${item.name}" (${item.code}) không?`
    );
    if (ok) {
      try {
        await api.deleteProductionLine(item.id);
        toast.success('Đã xóa', 'Khu vực / dây chuyền đã được xóa thành công.');
        loadLines();
      } catch (err: any) {
        toast.error('Lỗi xóa', err.message || 'Không thể xóa do ràng buộc dữ liệu.');
      }
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="m-0 flex items-center gap-2 text-base font-bold text-foreground">
            <Layers className="h-5 w-5 text-primary" />
            Khu vực & Dây chuyền sản xuất
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Khai báo các line sản xuất (Dây chuyền chiết rót, Dây chuyền đóng gói, Line pha chế...).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadLines} disabled={loading} className="gap-1.5">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </Button>
          <Button size="sm" onClick={handleOpenAdd} className="gap-1.5">
            <Plus className="h-4 w-4" />
            Thêm dây chuyền
          </Button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted/40 px-4 py-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Tìm theo mã hoặc tên dây chuyền..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-9 bg-background pl-9 text-[13px]"
          />
        </div>

        <div className="ml-auto text-xs text-muted-foreground">
          Tổng số: <strong className="text-foreground">{filteredLines.length}</strong> / {lines.length} dây chuyền
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
          <RefreshCw className="mb-3 h-6 w-6 animate-spin text-primary" />
          <div className="text-sm">Đang tải danh sách dây chuyền...</div>
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="w-12 text-center">STT</TableHead>
                  <TableHead className="w-[150px]">Mã dây chuyền</TableHead>
                  <TableHead className="min-w-[220px]">Tên dây chuyền / Khu vực</TableHead>
                  <TableHead className="min-w-[260px]">Mô tả ghi chú</TableHead>
                  <TableHead className="w-[100px] text-center">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLines.length > 0 ? (
                  filteredLines.map((item, index) => (
                    <TableRow key={item.id}>
                      <TableCell className="text-center text-xs text-muted-foreground">
                        {index + 1}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="gap-1 border-violet-500/30 bg-violet-500/10 font-mono text-xs font-bold text-violet-700 dark:text-violet-400">
                          <Tag className="h-3 w-3" /> {item.code}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-[13.5px] font-semibold text-foreground">
                        {item.name}
                      </TableCell>
                      <TableCell className="text-[13px] text-muted-foreground">
                        {item.description || '—'}
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex justify-center gap-1.5">
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-7 w-7 text-primary"
                            onClick={() => handleOpenEdit(item)}
                            title="Sửa"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-7 w-7 text-destructive hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => handleDelete(item)}
                            title="Xóa"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <EmptyState
                    colSpan={5}
                    icon={Layers}
                    title="Chưa có dây chuyền"
                    action={{ label: 'Thêm dây chuyền', onClick: handleOpenAdd, icon: Plus }}
                  />
                )}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      {/* Modal Add/Edit */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingItem ? 'Chỉnh sửa khu vực / dây chuyền' : 'Thêm khu vực / dây chuyền mới'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>
              Mã dây chuyền <span className="text-destructive">*</span>
            </Label>
            <Input
              type="text"
              required
              placeholder="VD: LINE-CR-01, LINE-DG-02..."
              value={formData.code}
              onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
              disabled={!!editingItem}
            />
            {editingItem && (
              <p className="text-[11.5px] text-muted-foreground">
                Mã dây chuyền không thể thay đổi sau khi tạo.
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>
              Tên dây chuyền / Khu vực <span className="text-destructive">*</span>
            </Label>
            <Input
              type="text"
              required
              placeholder="VD: Dây chuyền chiết rót siro, Line phân liều rắn..."
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Mô tả / Ghi chú</Label>
            <Textarea
              rows={3}
              placeholder="Ghi chú thêm về dây chuyền / line sản xuất..."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)} disabled={submitting}>
              Hủy
            </Button>
            <Button type="submit" disabled={submitting} className="gap-1.5">
              {submitting && <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
              {editingItem ? 'Cập nhật' : 'Tạo mới'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
