import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { api } from '../../services/api';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { Plus, Edit2, Trash2, Search, RefreshCw, Gauge, CheckCircle2, XCircle } from 'lucide-react';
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

interface StandardParamItem {
  id: string;
  name: string;
  unit?: string | null;
  minSpec?: number | null;
  maxSpec?: number | null;
  description?: string | null;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export const StandardParametersTab: React.FC = () => {
  const [params, setParams] = useState<StandardParamItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebouncedValue(searchTerm, 350);
  const requestIdRef = useRef(0);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<StandardParamItem | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    unit: '',
    minSpec: '',
    maxSpec: '',
    description: '',
    isActive: true,
  });

  const toast = useToast();
  const { confirm } = useConfirmDialog();

  const loadParams = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    try {
      const data = await api.getStandardParameters(debouncedSearchTerm.trim() || undefined);
      if (reqId !== requestIdRef.current) return;
      setParams(Array.isArray(data) ? data : []);
    } catch (error: any) {
      if (reqId === requestIdRef.current) {
        toast.error('Lỗi tải dữ liệu', error.message || 'Không thể tải danh sách thông số chuẩn.');
      }
    } finally {
      if (reqId === requestIdRef.current) setLoading(false);
    }
  }, [debouncedSearchTerm]);

  useEffect(() => {
    loadParams();
  }, [loadParams]);

  const filteredParams = useMemo(() => params, [params]);

  const handleOpenAdd = () => {
    setEditingItem(null);
    setFormData({
      name: '',
      unit: '',
      minSpec: '',
      maxSpec: '',
      description: '',
      isActive: true,
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: StandardParamItem) => {
    setEditingItem(item);
    setFormData({
      name: item.name,
      unit: item.unit || '',
      minSpec: item.minSpec !== null && item.minSpec !== undefined ? String(item.minSpec) : '',
      maxSpec: item.maxSpec !== null && item.maxSpec !== undefined ? String(item.maxSpec) : '',
      description: item.description || '',
      isActive: item.isActive,
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      toast.error('Thiếu thông tin', 'Vui lòng nhập Tên thông số.');
      return;
    }

    setSubmitting(true);
    const payload = {
      name: formData.name.trim(),
      unit: formData.unit.trim() || null,
      minSpec: formData.minSpec !== '' ? parseFloat(formData.minSpec) : null,
      maxSpec: formData.maxSpec !== '' ? parseFloat(formData.maxSpec) : null,
      description: formData.description.trim() || null,
      isActive: formData.isActive,
    };

    try {
      if (editingItem) {
        await api.updateStandardParameter(editingItem.id, payload);
        toast.success('Thành công', 'Đã cập nhật thông số chuẩn.');
      } else {
        await api.createStandardParameter(payload);
        toast.success('Thành công', 'Đã thêm thông số chuẩn mới.');
      }
      setIsModalOpen(false);
      loadParams();
    } catch (err: any) {
      toast.error('Lỗi lưu dữ liệu', err.message || 'Không thể lưu thông số chuẩn.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (item: StandardParamItem) => {
    const ok = await confirm(
      'Xác nhận xóa thông số',
      `Bạn có chắc chắn muốn xóa thông số chuẩn "${item.name}" không?`
    );
    if (ok) {
      try {
        await api.deleteStandardParameter(item.id);
        toast.success('Đã xóa', 'Thông số chuẩn đã được xóa.');
        loadParams();
      } catch (err: any) {
        toast.error('Lỗi xóa', err.message || 'Không thể xóa thông số chuẩn.');
      }
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="m-0 flex items-center gap-2 text-base font-bold text-foreground">
            <Gauge className="h-5 w-5 text-primary" />
            Thư viện Tham số Vận hành chuẩn (Sổ vận hành & Giám sát theo ca)
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Quản lý các chỉ tiêu đo động khi thiết bị đang vận hành (Nhiệt độ, Áp suất, Độ rung, Dòng điện, pH...) kèm ngưỡng Min/Max.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadParams} disabled={loading} className="gap-1.5">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </Button>
          <Button size="sm" onClick={handleOpenAdd} className="gap-1.5">
            <Plus className="h-4 w-4" />
            Thêm thông số
          </Button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted/40 px-4 py-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Tìm theo tên thông số, đơn vị, mô tả..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-9 bg-background pl-9 text-[13px]"
          />
        </div>

        <div className="ml-auto text-xs text-muted-foreground">
          Tổng số: <strong className="text-foreground">{filteredParams.length}</strong> / {params.length} thông số
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
          <RefreshCw className="mb-3 h-6 w-6 animate-spin text-primary" />
          <div className="text-sm">Đang tải thông số chuẩn...</div>
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="w-12 text-center">STT</TableHead>
                  <TableHead className="min-w-[180px]">Tên thông số</TableHead>
                  <TableHead className="w-[100px] text-center">Đơn vị</TableHead>
                  <TableHead className="w-[150px] text-center">Ngưỡng tiêu chuẩn</TableHead>
                  <TableHead className="min-w-[220px]">Mô tả / Hướng dẫn</TableHead>
                  <TableHead className="w-[115px] text-center">Trạng thái</TableHead>
                  <TableHead className="w-[100px] text-center">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredParams.length > 0 ? (
                  filteredParams.map((item, index) => (
                    <TableRow key={item.id}>
                      <TableCell className="text-center text-xs text-muted-foreground">
                        {index + 1}
                      </TableCell>
                      <TableCell className="text-[13.5px] font-semibold text-foreground">
                        {item.name}
                      </TableCell>
                      <TableCell className="text-center">
                        {item.unit ? (
                          <Badge variant="secondary" className="text-xs font-semibold">
                            {item.unit}
                          </Badge>
                        ) : '—'}
                      </TableCell>
                      <TableCell className="text-center text-[13px] font-semibold text-foreground">
                        {item.minSpec !== null && item.maxSpec !== null
                          ? `${item.minSpec} ~ ${item.maxSpec}`
                          : item.minSpec !== null
                          ? `≥ ${item.minSpec}`
                          : item.maxSpec !== null
                          ? `≤ ${item.maxSpec}`
                          : '—'}
                      </TableCell>
                      <TableCell className="text-[13px] text-muted-foreground">
                        {item.description || '—'}
                      </TableCell>
                      <TableCell className="text-center">
                        {item.isActive ? (
                          <Badge variant="outline" className="gap-1 border-emerald-500/40 bg-emerald-500/10 text-[11.5px] text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="h-3 w-3" /> Hoạt động
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="gap-1 text-[11.5px] text-muted-foreground">
                            <XCircle className="h-3 w-3" /> Tạm dừng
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
                  <EmptyState
                    colSpan={7}
                    icon={Gauge}
                    title="Chưa có thông số chuẩn"
                    action={{ label: 'Thêm thông số', onClick: handleOpenAdd, icon: Plus }}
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
        title={editingItem ? 'Chỉnh sửa thông số chuẩn' : 'Thêm thông số chuẩn mới'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>
              Tên thông số <span className="text-destructive">*</span>
            </Label>
            <Input
              type="text"
              required
              placeholder="VD: Nhiệt độ tiệt trùng, Áp suất buồng, Độ rung..."
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Đơn vị đo (Unit)</Label>
            <Input
              type="text"
              placeholder="VD: °C, Bar, RPM, mm/s, V, A..."
              value={formData.unit}
              onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Ngưỡng dưới (Min Spec)</Label>
              <Input
                type="number"
                step="any"
                placeholder="VD: 120"
                value={formData.minSpec}
                onChange={(e) => setFormData({ ...formData, minSpec: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Ngưỡng trên (Max Spec)</Label>
              <Input
                type="number"
                step="any"
                placeholder="VD: 125"
                value={formData.maxSpec}
                onChange={(e) => setFormData({ ...formData, maxSpec: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Mô tả / Hướng dẫn đo</Label>
            <Textarea
              rows={3}
              placeholder="Ghi chú về vị trí gắn cảm biến, cách thức đo hoặc thiết bị đo chuẩn..."
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="paramActive"
              checked={formData.isActive}
              onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
              className="h-4 w-4 cursor-pointer accent-primary"
            />
            <Label htmlFor="paramActive" className="cursor-pointer font-medium">
              Kích hoạt sử dụng thông số này
            </Label>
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
