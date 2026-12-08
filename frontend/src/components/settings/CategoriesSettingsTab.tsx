import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { api } from '../../services/api';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { Plus, Edit2, Trash2, Search, RefreshCw, Cpu, Tag } from 'lucide-react';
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

interface CategoryItem {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export const CategoriesSettingsTab: React.FC = () => {
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebouncedValue(searchTerm, 350);
  const requestIdRef = useRef(0);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CategoryItem | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    code: '',
    name: '',
    description: '',
  });

  const toast = useToast();
  const { confirm } = useConfirmDialog();

  const loadCategories = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    try {
      const data = await api.getEquipmentCategories(debouncedSearchTerm.trim() || undefined);
      if (reqId !== requestIdRef.current) return;
      setCategories(Array.isArray(data) ? data : []);
    } catch (error: any) {
      if (reqId === requestIdRef.current) {
        toast.error('Lỗi tải dữ liệu', error.message || 'Không thể tải danh sách loại thiết bị.');
      }
    } finally {
      if (reqId === requestIdRef.current) setLoading(false);
    }
  }, [debouncedSearchTerm]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const filteredCategories = useMemo(() => categories, [categories]);

  const handleOpenAdd = () => {
    setEditingItem(null);
    setFormData({ code: '', name: '', description: '' });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: CategoryItem) => {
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
      toast.error('Thiếu thông tin', 'Vui lòng nhập Mã và Tên loại thiết bị.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingItem) {
        await api.updateEquipmentCategory(editingItem.id, formData);
        toast.success('Thành công', 'Đã cập nhật loại thiết bị.');
      } else {
        await api.createEquipmentCategory(formData);
        toast.success('Thành công', 'Đã thêm loại thiết bị mới.');
      }
      setIsModalOpen(false);
      loadCategories();
    } catch (err: any) {
      toast.error('Lỗi lưu dữ liệu', err.message || 'Không thể lưu loại thiết bị.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (item: CategoryItem) => {
    const ok = await confirm(
      'Xác nhận xóa loại thiết bị',
      `Bạn có chắc chắn muốn xóa "${item.name}" (${item.code}) không?`
    );
    if (ok) {
      try {
        await api.deleteEquipmentCategory(item.id);
        toast.success('Đã xóa', 'Loại thiết bị đã được xóa thành công.');
        loadCategories();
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
            <Cpu className="h-5 w-5 text-primary" />
            Phân loại thiết bị & máy móc
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Quản lý danh mục các nhóm loại thiết bị chuẩn trong toàn nhà máy.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadCategories} disabled={loading} className="gap-1.5">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </Button>
          <Button size="sm" onClick={handleOpenAdd} className="gap-1.5">
            <Plus className="h-4 w-4" />
            Thêm phân loại
          </Button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted/40 px-4 py-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Tìm theo mã hoặc tên loại thiết bị..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-9 bg-background pl-9 text-[13px]"
          />
        </div>

        <div className="ml-auto text-xs text-muted-foreground">
          Tổng số: <strong className="text-foreground">{filteredCategories.length}</strong> / {categories.length} loại
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
          <RefreshCw className="mb-3 h-6 w-6 animate-spin text-primary" />
          <div className="text-sm">Đang tải danh sách phân loại...</div>
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="w-12 text-center">STT</TableHead>
                  <TableHead className="w-[150px]">Mã loại</TableHead>
                  <TableHead className="min-w-[220px]">Tên loại thiết bị</TableHead>
                  <TableHead className="min-w-[260px]">Mô tả ghi chú</TableHead>
                  <TableHead className="w-[100px] text-center">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredCategories.length > 0 ? (
                  filteredCategories.map((item, index) => (
                    <TableRow key={item.id}>
                      <TableCell className="text-center text-xs text-muted-foreground">
                        {index + 1}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="gap-1 border-primary/30 bg-primary/10 font-mono text-xs font-bold text-primary">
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
                    icon={Cpu}
                    title="Chưa có loại thiết bị"
                    action={{ label: 'Thêm phân loại', onClick: handleOpenAdd, icon: Plus }}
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
        title={editingItem ? 'Chỉnh sửa loại thiết bị' : 'Thêm loại thiết bị mới'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>
              Mã phân loại <span className="text-destructive">*</span>
            </Label>
            <Input
              type="text"
              required
              placeholder="VD: CAT-TB, CAT-HT, MCR..."
              value={formData.code}
              onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
              disabled={!!editingItem}
            />
            {editingItem && (
              <p className="text-[11.5px] text-muted-foreground">
                Mã phân loại không thể thay đổi sau khi tạo.
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>
              Tên loại thiết bị <span className="text-destructive">*</span>
            </Label>
            <Input
              type="text"
              required
              placeholder="VD: Thiết bị sản xuất, Hệ thống phụ trợ..."
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Mô tả / Ghi chú</Label>
            <Textarea
              rows={3}
              placeholder="Ghi chú thêm về phân loại này..."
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
