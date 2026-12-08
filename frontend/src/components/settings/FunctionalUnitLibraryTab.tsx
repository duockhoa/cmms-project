import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { api } from '../../services/api';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { Plus, Edit2, Trash2, Search, RefreshCw, Cpu, Layers, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Modal } from '../common/Modal';
import { useToast } from '../common/Toast';
import { EmptyState } from '../common/EmptyState';
import { KpiCard } from '../common';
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
import { cn } from '@/lib/utils';

interface FunctionalUnitLibraryItem {
  id: string;
  code?: string | null;
  name: string;
  category?: string | null;
  description?: string | null;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
  _count?: {
    functionalUnits: number;
  };
}

const BASE_CATEGORIES = [
  'Tất cả',
  'Cơ khí',
  'Điện - Tự động hóa',
  'Khí nén',
  'Thủy lực',
  'Nhiệt & Hơi',
  'Cảm biến & Đo lường',
  'Khác',
];

export const FunctionalUnitLibraryTab: React.FC = () => {
  const toast = useToast();
  const [items, setItems] = useState<FunctionalUnitLibraryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebouncedValue(searchTerm, 350);
  const requestIdRef = useRef(0);
  const [selectedCategory, setSelectedCategory] = useState('Tất cả');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<FunctionalUnitLibraryItem | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    code: '',
    name: '',
    category: 'Cơ khí',
    description: '',
  });

  const [itemToDelete, setItemToDelete] = useState<FunctionalUnitLibraryItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadLibrary = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    try {
      const data = await api.getFunctionalUnitLibrary(debouncedSearchTerm.trim() || undefined);
      if (reqId !== requestIdRef.current) return;
      setItems(Array.isArray(data) ? data : []);
    } catch (error: any) {
      if (reqId === requestIdRef.current) {
        toast.error('Lỗi tải dữ liệu', error.message || 'Không thể tải danh mục Thư viện cụm chức năng.');
      }
    } finally {
      if (reqId === requestIdRef.current) setLoading(false);
    }
  }, [debouncedSearchTerm]);

  useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  const allCategories = useMemo(() => {
    const custom = items.map((i) => i.category?.trim()).filter(Boolean) as string[];
    return Array.from(new Set([...BASE_CATEGORIES, ...custom]));
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchSearch =
        !searchTerm.trim() ||
        (item.name && item.name.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (item.code && item.code.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (item.description && item.description.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchCategory =
        selectedCategory === 'Tất cả' ||
        (item.category && item.category.toLowerCase() === selectedCategory.toLowerCase());

      return matchSearch && matchCategory;
    });
  }, [items, searchTerm, selectedCategory]);

  const handleOpenAdd = () => {
    setEditingItem(null);
    setFormData({
      code: `FU-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
      name: '',
      category: 'Cơ khí',
      description: '',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: FunctionalUnitLibraryItem) => {
    setEditingItem(item);
    setFormData({
      code: item.code || '',
      name: item.name,
      category: item.category || 'Cơ khí',
      description: item.description || '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error('Thiếu thông tin', 'Vui lòng nhập tên cụm chức năng.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: formData.name.trim(),
        code: formData.code.trim() || undefined,
        category: formData.category,
        description: formData.description.trim() || undefined,
      };
      if (editingItem) {
        await api.updateFunctionalUnitLibraryItem(editingItem.id, payload);
        toast.success('Thành công', `Đã cập nhật cụm "${formData.name}" trong Thư viện.`);
      } else {
        await api.createFunctionalUnitLibraryItem(payload);
        toast.success('Thành công', `Đã thêm cụm "${formData.name}" vào Thư viện dùng chung.`);
      }
      setIsModalOpen(false);
      loadLibrary();
    } catch (err: any) {
      toast.error('Lỗi lưu dữ liệu', err.message || 'Không thể lưu cụm chức năng.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!itemToDelete) return;
    setIsDeleting(true);
    try {
      await api.deleteFunctionalUnitLibraryItem(itemToDelete.id);
      toast.success('Đã xóa', `Đã xóa cụm "${itemToDelete.name}" khỏi Thư viện.`);
      setItemToDelete(null);
      loadLibrary();
    } catch (err: any) {
      toast.error('Xóa thất bại', err.message || 'Không thể xóa cụm chức năng này.');
    } finally {
      setIsDeleting(false);
    }
  };

  const totalCount = items.length;
  const totalEquipmentsUsing = items.reduce((sum, item) => sum + (item._count?.functionalUnits || 0), 0);
  const categoriesCount = new Set(items.map((i) => i.category || 'Khác')).size;

  return (
    <div className="space-y-5">
      {/* KPI Summary */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <KpiCard title="Tổng cụm chuẩn thư viện" value={totalCount} icon={Cpu} variant="primary" />
        <KpiCard title="Phân nhóm kỹ thuật" value={`${categoriesCount} nhóm`} icon={Layers} variant="success" />
        <KpiCard title="Lượt thiết bị đang áp dụng" value={`${totalEquipmentsUsing} lượt`} icon={CheckCircle2} variant="warning" />
      </div>

      {/* Main Table Card */}
      <Card className="p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="m-0 text-base font-bold text-foreground">
              Thư viện Cụm chức năng Dùng chung
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Danh mục cụm chuẩn toàn nhà máy.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={loadLibrary} disabled={loading} className="gap-1.5">
              <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} /> Làm mới
            </Button>
            <Button size="sm" onClick={handleOpenAdd} className="gap-1.5">
              <Plus className="h-4 w-4" /> Thêm cụm chuẩn
            </Button>
          </div>
        </div>

        {/* Filters bar */}
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              className="h-9 pl-9 text-[13px]"
              placeholder="Tìm theo tên, mã quy chuẩn, mô tả cụm..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {allCategories.map((cat) => (
              <Button
                key={cat}
                type="button"
                size="sm"
                variant={selectedCategory === cat ? 'default' : 'outline'}
                className="h-7 shrink-0 rounded-full px-3 text-xs"
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </Button>
            ))}
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div className="py-10 text-center text-sm text-muted-foreground">
            Đang tải dữ liệu thư viện...
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="w-14 text-center">STT</TableHead>
                  <TableHead className="w-[130px]">Mã chuẩn</TableHead>
                  <TableHead className="min-w-[220px]">Tên cụm chức năng</TableHead>
                  <TableHead className="w-[170px]">Phân nhóm</TableHead>
                  <TableHead className="min-w-[250px]">Mô tả nhiệm vụ kỹ thuật</TableHead>
                  <TableHead className="w-[130px] text-center">Đang áp dụng</TableHead>
                  <TableHead className="w-[100px] text-center">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredItems.length === 0 ? (
                  <EmptyState colSpan={7} compact minHeight={150} icon={Layers} title="Không tìm thấy cụm chức năng phù hợp" />
                ) : (
                  filteredItems.map((item, idx) => (
                    <TableRow key={item.id}>
                      <TableCell className="text-center text-xs text-muted-foreground">{idx + 1}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="border-primary/30 bg-primary/10 font-mono text-xs font-bold text-primary">
                          {item.code || 'FU-AUTO'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm font-semibold text-foreground">{item.name}</TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="text-xs">
                          {item.category || 'Cơ khí'}
                        </Badge>
                      </TableCell>
                      <TableCell className={cn('text-[13px]', item.description ? 'text-muted-foreground' : 'italic text-muted-foreground/70')}>
                        {item.description || 'Chưa có mô tả'}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge
                          variant={(item._count?.functionalUnits || 0) > 0 ? 'outline' : 'secondary'}
                          className={cn(
                            'text-xs font-semibold',
                            (item._count?.functionalUnits || 0) > 0 &&
                              'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
                          )}
                        >
                          {item._count?.functionalUnits || 0} máy
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="inline-flex gap-1.5">
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-7 w-7 text-primary"
                            title="Sửa cụm chuẩn"
                            onClick={() => handleOpenEdit(item)}
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-7 w-7 text-destructive hover:bg-destructive/10 hover:text-destructive"
                            title="Xóa khỏi thư viện"
                            onClick={() => setItemToDelete(item)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>

      {/* MODAL THÊM / SỬA */}
      {isModalOpen && (
        <Modal
          isOpen={isModalOpen}
          onClose={() => !submitting && setIsModalOpen(false)}
          title={editingItem ? `Chỉnh sửa cụm: ${editingItem.name}` : 'Thêm cụm chức năng chuẩn vào Thư viện'}
          maxWidth="520px"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label className="font-bold">
                Tên cụm chức năng chuẩn <span className="text-destructive">*</span>
              </Label>
              <Input
                type="text"
                placeholder="VD: Cụm bơm áp lực, Cụm chiết rót, Cụm cấp phôi..."
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
                autoFocus
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Mã quy chuẩn (Tùy chọn)</Label>
                <Input
                  type="text"
                  placeholder="VD: FU-PUMP, FU-CONV..."
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Phân nhóm kỹ thuật</Label>
                <Input
                  type="text"
                  list="lib-tab-categories-datalist"
                  placeholder="Chọn gợi ý hoặc gõ nhóm mới..."
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                />
                <datalist id="lib-tab-categories-datalist">
                  {allCategories.filter((c) => c !== 'Tất cả').map((cat) => (
                    <option key={cat} value={cat} />
                  ))}
                </datalist>
                <p className="text-[11px] text-muted-foreground">
                  💡 Chọn từ danh sách gợi ý hoặc tự gõ nhóm mới
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Mô tả chuẩn / Thông số nhiệm vụ</Label>
              <Textarea
                rows={3}
                placeholder="Mô tả tiêu chuẩn của cụm chức năng này..."
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-border pt-3.5">
              <Button type="button" variant="outline" disabled={submitting} onClick={() => setIsModalOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={submitting || !formData.name.trim()}>
                {submitting ? 'Đang lưu...' : editingItem ? 'Lưu thay đổi' : 'Lưu vào Thư viện'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* MODAL XÁC NHẬN XÓA */}
      {itemToDelete && (
        <Modal
          isOpen={Boolean(itemToDelete)}
          onClose={() => !isDeleting && setItemToDelete(null)}
          title="Xác nhận xóa cụm khỏi Thư viện"
          maxWidth="440px"
        >
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
              <div className="text-[13px] leading-relaxed text-foreground">
                Bạn có chắc chắn muốn xóa cụm <strong className="text-destructive">{itemToDelete.name}</strong> khỏi Thư viện dùng chung?
                {(itemToDelete._count?.functionalUnits || 0) > 0 && (
                  <div className="mt-2 rounded bg-amber-500/15 px-2 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300">
                    ⚠️ Hiện có {itemToDelete._count?.functionalUnits} thiết bị đang sử dụng cụm này. Việc xóa khỏi thư viện sẽ chỉ gỡ liên kết mẫu, dữ liệu trên các máy vẫn được giữ nguyên.
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" disabled={isDeleting} onClick={() => setItemToDelete(null)}>
                Hủy bỏ
              </Button>
              <Button type="button" variant="destructive" disabled={isDeleting} onClick={handleConfirmDelete} className="gap-1.5">
                <Trash2 className="h-3.5 w-3.5" /> {isDeleting ? 'Đang xóa...' : 'Xóa vĩnh viễn'}
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
