import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { api } from '../../services/api';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { Plus, Edit2, Trash2, Search, RefreshCw, ListChecks } from 'lucide-react';
import { Modal } from '../common/Modal';
import { useToast, useConfirmDialog } from '../common/Toast';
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

interface ChecklistItem {
  id: string;
  category: string;
  itemText: string;
  description?: string | null;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

const CATEGORIES = [
  'Cơ khí',
  'Điện',
  'Thủy lực',
  'An toàn',
  'Vệ sinh',
  'Chung',
];

const CATEGORY_CLASSES: Record<string, string> = {
  'Cơ khí': 'border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-400',
  'Điện': 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400',
  'Thủy lực': 'border-cyan-500/30 bg-cyan-500/10 text-cyan-700 dark:text-cyan-400',
  'An toàn': 'border-destructive/30 bg-destructive/10 text-destructive',
  'Vệ sinh': 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  'Chung': 'border-border bg-muted text-muted-foreground',
};

const SELECT_CLASS =
  'flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-[13px] text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

export const ChecklistLibraryTab: React.FC = () => {
  const [items, setItems] = useState<ChecklistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebouncedValue(searchTerm, 350);
  const requestIdRef = useRef(0);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ChecklistItem | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    category: 'Cơ khí',
    itemText: '',
    description: '',
  });

  const toast = useToast();
  const { confirm } = useConfirmDialog();

  const loadItems = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    try {
      const data = await api.getChecklistLibrary({
        search: debouncedSearchTerm.trim() || undefined,
        category: selectedCategory !== 'ALL' ? selectedCategory : undefined,
      });
      if (reqId !== requestIdRef.current) return;
      setItems(Array.isArray(data) ? data : []);
    } catch (error: any) {
      if (reqId === requestIdRef.current) {
        toast.error('Lỗi tải dữ liệu', error.message || 'Không thể kết nối đến máy chủ.');
      }
    } finally {
      if (reqId === requestIdRef.current) setLoading(false);
    }
  }, [debouncedSearchTerm, selectedCategory]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchSearch =
        searchTerm.trim() === '' ||
        item.itemText.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (item.description && item.description.toLowerCase().includes(searchTerm.toLowerCase())) ||
        item.category.toLowerCase().includes(searchTerm.toLowerCase());

      const matchCategory =
        selectedCategory === 'ALL' || item.category === selectedCategory;

      return matchSearch && matchCategory;
    });
  }, [items, searchTerm, selectedCategory]);

  const handleOpenAdd = () => {
    setEditingItem(null);
    setFormData({
      category: selectedCategory !== 'ALL' ? selectedCategory : 'Cơ khí',
      itemText: '',
      description: '',
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: ChecklistItem) => {
    setEditingItem(item);
    setFormData({
      category: item.category,
      itemText: item.itemText,
      description: item.description || '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.itemText.trim()) {
      toast.error('Thiếu thông tin', 'Vui lòng nhập nội dung hạng mục.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingItem) {
        await api.updateChecklistLibraryItem(editingItem.id, formData);
        toast.success('Thành công', 'Đã cập nhật hạng mục kiểm tra.');
      } else {
        await api.createChecklistLibraryItem(formData);
        toast.success('Thành công', 'Đã thêm hạng mục mới vào thư viện.');
      }
      setIsModalOpen(false);
      loadItems();
    } catch (err: any) {
      toast.error('Lỗi lưu hạng mục', err.message || 'Không thể lưu vào hệ thống.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (item: ChecklistItem) => {
    const ok = await confirm(
      'Xác nhận xóa hạng mục',
      `Bạn có chắc chắn muốn xóa hạng mục "${item.itemText}" khỏi thư viện không? Thao tác này không thể hoàn tác.`
    );
    if (ok) {
      try {
        await api.deleteChecklistLibraryItem(item.id);
        toast.success('Đã xóa', 'Hạng mục đã được gỡ khỏi thư viện.');
        loadItems();
      } catch (err: any) {
        toast.error('Lỗi xóa hạng mục', err.message);
      }
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="m-0 flex items-center gap-2 text-base font-bold text-foreground">
            <ListChecks className="h-5 w-5 text-primary" />
            Thư viện hạng mục Checklist
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Định nghĩa sẵn các hạng mục kiểm tra mẫu để có thể chọn nhanh khi tạo Checklist mới.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadItems} disabled={loading} className="gap-1.5">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </Button>
          <Button size="sm" onClick={handleOpenAdd} className="gap-1.5">
            <Plus className="h-4 w-4" />
            Thêm hạng mục
          </Button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted/40 px-4 py-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Tìm kiếm nội dung, mô tả, phân loại..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-9 bg-background pl-9 text-[13px]"
          />
        </div>

        <div className="w-full sm:w-[180px]">
          <select
            className={SELECT_CLASS}
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
          >
            <option value="ALL">Tất cả phân loại</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="ml-auto text-xs text-muted-foreground">
          Hiển thị: <strong className="text-foreground">{filteredItems.length}</strong> / {items.length} hạng mục
        </div>
      </div>

      {/* Table Content */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
          <RefreshCw className="mb-3 h-6 w-6 animate-spin text-primary" />
          <div className="text-sm">Đang tải thư viện checklist...</div>
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="w-12 text-center">STT</TableHead>
                  <TableHead className="w-[140px]">Phân loại</TableHead>
                  <TableHead className="min-w-[240px]">Nội dung hạng mục</TableHead>
                  <TableHead className="min-w-[260px]">Mô tả / Hướng dẫn thực hiện</TableHead>
                  <TableHead className="w-[100px] text-center">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredItems.length > 0 ? (
                  filteredItems.map((item, index) => (
                    <TableRow key={item.id}>
                      <TableCell className="text-center text-xs text-muted-foreground">
                        {index + 1}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={cn('whitespace-nowrap text-xs font-semibold', CATEGORY_CLASSES[item.category] || CATEGORY_CLASSES['Chung'])}
                        >
                          {item.category}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-[13.5px] font-semibold text-foreground">
                        {item.itemText}
                      </TableCell>
                      <TableCell>
                        {item.description ? (
                          <div className="text-[13px] leading-snug text-muted-foreground">
                            {item.description}
                          </div>
                        ) : (
                          <span className="text-xs italic text-muted-foreground/70">
                            Không có mô tả
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="flex justify-center gap-1.5">
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-7 w-7 text-primary"
                            onClick={() => handleOpenEdit(item)}
                            title="Sửa hạng mục"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-7 w-7 text-destructive hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => handleDelete(item)}
                            title="Xóa hạng mục"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={5} className="p-0">
                      <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                        <div className="mb-3.5 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-primary">
                          <ListChecks className="h-7 w-7" />
                        </div>
                        {items.length === 0 ? (
                          <>
                            <h4 className="mb-1.5 text-[15px] font-semibold text-foreground">
                              Thư viện chưa có hạng mục nào
                            </h4>
                            <p className="mb-4 max-w-[420px] text-[13px] text-muted-foreground">
                              Tạo sẵn các hạng mục kiểm tra (ví dụ: kiểm tra độ rung, đo dòng điện, vệ sinh bộ lọc...) để tái sử dụng khi tạo checklist.
                            </p>
                            <Button size="sm" onClick={handleOpenAdd} className="gap-1.5">
                              <Plus className="h-4 w-4" /> Thêm hạng mục
                            </Button>
                          </>
                        ) : (
                          <>
                            <h4 className="mb-1.5 text-[15px] font-semibold text-foreground">
                              Không tìm thấy hạng mục phù hợp
                            </h4>
                            <p className="mb-3.5 text-[13px] text-muted-foreground">
                              Không có kết quả nào khớp với từ khóa tìm kiếm hoặc phân loại đã chọn.
                            </p>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setSearchTerm('');
                                setSelectedCategory('ALL');
                              }}
                            >
                              Xóa bộ lọc
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      {/* Modal Add / Edit */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingItem ? 'Sửa hạng mục kiểm tra' : 'Thêm hạng mục kiểm tra mới'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>
              Phân loại / Chuyên môn <span className="text-destructive">*</span>
            </Label>
            <select
              className={SELECT_CLASS}
              required
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label>
              Nội dung hạng mục (Item text) <span className="text-destructive">*</span>
            </Label>
            <Textarea
              required
              rows={3}
              placeholder="VD: Kiểm tra độ mòn của dây đai truyền động và độ căng"
              value={formData.itemText}
              onChange={(e) => setFormData({ ...formData, itemText: e.target.value })}
            />
            <p className="text-[11.5px] text-muted-foreground">
              Mô tả ngắn gọn, rõ ràng tiêu chí mà kỹ thuật viên cần kiểm tra.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label>Mô tả / Hướng dẫn thực hiện (tùy chọn)</Label>
            <Textarea
              rows={3}
              placeholder="Ghi chú thêm về tiêu chuẩn đạt/không đạt hoặc dụng cụ cần dùng..."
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
              {editingItem ? 'Cập nhật' : 'Thêm vào thư viện'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
