import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { api } from '../../services/api';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { Plus, Edit2, Trash2, Search, RefreshCw, BookOpen } from 'lucide-react';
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

export const StandardTechnicalSpecsTab: React.FC = () => {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 350);
  const requestIdRef = useRef(0);
  const [selectedCategory, setSelectedCategory] = useState('ALL');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    unit: '',
    category: '',
    description: '',
    isActive: true,
  });

  const toast = useToast();
  const { confirm } = useConfirmDialog();

  const loadData = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    try {
      const res = await api.getStandardTechnicalSpecs({
        search: debouncedSearch.trim() || undefined,
        category: selectedCategory !== 'ALL' ? selectedCategory : undefined,
      });
      if (reqId !== requestIdRef.current) return;
      setItems(Array.isArray(res) ? res : []);
    } catch (err: any) {
      if (reqId === requestIdRef.current) {
        toast.error('Lỗi tải dữ liệu', err.message || 'Không thể tải thư viện thông số kỹ thuật.');
      }
    } finally {
      if (reqId === requestIdRef.current) setLoading(false);
    }
  }, [debouncedSearch, selectedCategory]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    items.forEach((item) => {
      if (item.category) set.add(item.category);
    });
    return Array.from(set);
  }, [items]);

  const filteredItems = useMemo(() => items, [items]);

  const handleOpenAdd = () => {
    setEditingItem(null);
    setFormData({
      name: '',
      unit: '',
      category: 'Cơ khí',
      description: '',
      isActive: true,
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: any) => {
    setEditingItem(item);
    setFormData({
      name: item.name || '',
      unit: item.unit || '',
      category: item.category || '',
      description: item.description || '',
      isActive: item.isActive !== undefined ? item.isActive : true,
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error('Thiếu thông tin', 'Vui lòng nhập tên thông số kỹ thuật.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: formData.name.trim(),
        unit: formData.unit.trim() || null,
        category: formData.category.trim() || null,
        description: formData.description.trim() || null,
        isActive: formData.isActive,
      };

      if (editingItem) {
        await api.updateStandardTechnicalSpec(editingItem.id, payload);
        toast.success('Thành công', 'Đã cập nhật thông số kỹ thuật chuẩn.');
      } else {
        await api.createStandardTechnicalSpec(payload);
        toast.success('Thành công', 'Đã thêm thông số kỹ thuật mới vào thư viện.');
      }
      setIsModalOpen(false);
      loadData();
    } catch (err: any) {
      toast.error('Lỗi lưu thông số', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: any) => {
    const ok = await confirm(
      'Xóa thông số kỹ thuật',
      `Bạn có chắc muốn xóa "${item.name}" khỏi thư viện chuẩn?`
    );
    if (ok) {
      try {
        await api.deleteStandardTechnicalSpec(item.id);
        toast.success('Đã xóa', 'Đã xóa thông số khỏi thư viện.');
        loadData();
      } catch (err: any) {
        toast.error('Lỗi xóa', err.message);
      }
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="m-0 flex items-center gap-2 text-base font-bold text-foreground">
            <BookOpen className="h-5 w-5 text-primary" />
            Thư viện Thông số Kỹ thuật chuẩn từ Nhà sản xuất
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Quản lý danh mục các chỉ tiêu kỹ thuật danh định của máy (Công suất, Điện áp, Dung tích, Trọng lượng, Kích thước...).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadData} disabled={loading} className="gap-1.5">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Tải lại
          </Button>
          <Button size="sm" onClick={handleOpenAdd} className="gap-1.5">
            <Plus className="h-4 w-4" />
            Thêm thông số
          </Button>
        </div>
      </div>

      {/* Toolbar Search & Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-[270px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Tìm thông số KT, đơn vị..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 bg-background pl-9 text-[13px]"
            />
          </div>

          <select
            className="h-9 min-w-[160px] rounded-md border border-input bg-background px-3 text-[13px] text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
          >
            <option value="ALL">Tất cả phân nhóm</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="text-xs text-muted-foreground">
          Hiển thị <strong className="text-foreground">{filteredItems.length}</strong> / {items.length} thông số
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
          <RefreshCw className="mb-3 h-6 w-6 animate-spin text-primary" />
          <div className="text-sm">Đang tải thư viện thông số kỹ thuật...</div>
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="w-12 text-center">STT</TableHead>
                  <TableHead className="min-w-[200px]">Tên thông số kỹ thuật</TableHead>
                  <TableHead className="w-[110px] text-center">Đơn vị đo</TableHead>
                  <TableHead className="w-[130px] text-center">Phân nhóm</TableHead>
                  <TableHead>Mô tả / Ý nghĩa</TableHead>
                  <TableHead className="w-[100px] text-center">Trạng thái</TableHead>
                  <TableHead className="w-[95px] text-center">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredItems.length > 0 ? (
                  filteredItems.map((item, idx) => (
                    <TableRow key={item.id}>
                      <TableCell className="text-center text-xs text-muted-foreground">
                        {idx + 1}
                      </TableCell>
                      <TableCell className="text-[13px] font-bold text-foreground">
                        {item.name}
                      </TableCell>
                      <TableCell className="text-center">
                        {item.unit ? (
                          <Badge variant="secondary" className="text-xs font-semibold">
                            {item.unit}
                          </Badge>
                        ) : '—'}
                      </TableCell>
                      <TableCell className="text-center">
                        {item.category ? (
                          <Badge variant="outline" className="border-primary/30 bg-primary/10 text-[11.5px] font-semibold text-primary">
                            {item.category}
                          </Badge>
                        ) : '—'}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {item.description || '—'}
                      </TableCell>
                      <TableCell className="text-center">
                        {item.isActive !== false ? (
                          <Badge variant="outline" className="border-emerald-500/40 bg-emerald-500/10 text-[11px] text-emerald-700 dark:text-emerald-400">
                            Áp dụng
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[11px] text-muted-foreground">
                            Khóa
                          </Badge>
                        )}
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
                  <TableRow>
                    <TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                      Không có thông số nào phù hợp với bộ lọc.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      {/* Modal: Add / Edit */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingItem ? 'Sửa thông số kỹ thuật chuẩn' : 'Thêm thông số kỹ thuật chuẩn mới'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>
              Tên thông số kỹ thuật <span className="text-destructive">*</span>
            </Label>
            <Input
              type="text"
              required
              placeholder="VD: Công suất động cơ, Điện áp nguồn, Dung tích..."
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Đơn vị đo (Unit)</Label>
              <Input
                type="text"
                placeholder="VD: kW, V, Lít, mm, kg, HP..."
                value={formData.unit}
                onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label>Phân nhóm</Label>
              <Input
                type="text"
                placeholder="VD: Điện, Cơ khí, Dung tích, Kích thước..."
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Mô tả / Ý nghĩa</Label>
            <Textarea
              rows={3}
              placeholder="Mô tả mục đích và cách lấy thông tin theo catalogue..."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="specActive"
              checked={formData.isActive}
              onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
              className="h-4 w-4 cursor-pointer accent-primary"
            />
            <Label htmlFor="specActive" className="cursor-pointer font-medium">
              Đang áp dụng trong thư viện chuẩn
            </Label>
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)} disabled={saving}>
              Hủy
            </Button>
            <Button type="submit" disabled={saving} className="gap-1.5">
              {saving && <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
              {editingItem ? 'Cập nhật' : 'Thêm mới'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
