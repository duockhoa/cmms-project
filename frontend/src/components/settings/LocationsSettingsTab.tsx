import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { api } from '../../services/api';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { Plus, Edit2, Trash2, Search, RefreshCw, MapPin, UserCheck } from 'lucide-react';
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

interface LocationItem {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  responsibleTechId?: string | null;
  responsibleTech?: { id: string; name: string; email?: string } | null;
  createdAt?: string;
  updatedAt?: string;
}

const SELECT_CLASS =
  'flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

export const LocationsSettingsTab: React.FC = () => {
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [technicians, setTechnicians] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebouncedValue(searchTerm, 350);
  const requestIdRef = useRef(0);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<LocationItem | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    code: '',
    name: '',
    description: '',
    responsibleTechId: '',
  });

  const toast = useToast();
  const { confirm } = useConfirmDialog();

  const loadData = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    try {
      const [locData, techData] = await Promise.all([
        api.getLocations(debouncedSearchTerm.trim() || undefined),
        api.getUsers({ role: 'TECHNICIAN' }).catch(() => []),
      ]);
      if (reqId !== requestIdRef.current) return;
      setLocations(Array.isArray(locData) ? locData : []);
      setTechnicians(Array.isArray(techData) ? techData : []);
    } catch (error: any) {
      if (reqId === requestIdRef.current) {
        toast.error('Lỗi tải dữ liệu', error.message || 'Không thể tải danh sách vị trí.');
      }
    } finally {
      if (reqId === requestIdRef.current) setLoading(false);
    }
  }, [debouncedSearchTerm]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredLocations = useMemo(() => locations, [locations]);

  const handleOpenAdd = () => {
    setEditingItem(null);
    setFormData({ code: '', name: '', description: '', responsibleTechId: '' });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: LocationItem) => {
    setEditingItem(item);
    setFormData({
      code: item.code,
      name: item.name,
      description: item.description || '',
      responsibleTechId: item.responsibleTechId || '',
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.code.trim() || !formData.name.trim()) {
      toast.error('Thiếu thông tin', 'Vui lòng nhập Mã và Tên vị trí/nhà xưởng.');
      return;
    }

    setSubmitting(true);
    const payload = {
      code: formData.code,
      name: formData.name,
      description: formData.description || null,
      responsibleTechId: formData.responsibleTechId || null,
    };

    try {
      if (editingItem) {
        await api.updateLocation(editingItem.id, payload);
        toast.success('Thành công', 'Đã cập nhật vị trí / nhà xưởng.');
      } else {
        await api.createLocation(payload);
        toast.success('Thành công', 'Đã thêm vị trí / nhà xưởng mới.');
      }
      setIsModalOpen(false);
      loadData();
    } catch (err: any) {
      toast.error('Lỗi lưu dữ liệu', err.message || 'Không thể lưu vị trí.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (item: LocationItem) => {
    const ok = await confirm(
      'Xác nhận xóa vị trí',
      `Bạn có chắc chắn muốn xóa "${item.name}" (${item.code}) không?`
    );
    if (ok) {
      try {
        await api.deleteLocation(item.id);
        toast.success('Đã xóa', 'Vị trí đã được xóa thành công.');
        loadData();
      } catch (err: any) {
        toast.error('Lỗi xóa', err.message || 'Không thể xóa vị trí do có ràng buộc dữ liệu thiết bị.');
      }
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="m-0 flex items-center gap-2 text-base font-bold text-foreground">
            <MapPin className="h-5 w-5 text-primary" />
            Vị trí & Phân xưởng sản xuất
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Quản lý danh sách các nhà xưởng, khu vực phòng sạch và phân công kỹ thuật viên phụ trách.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={loadData} disabled={loading} className="gap-1.5">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </Button>
          <Button size="sm" onClick={handleOpenAdd} className="gap-1.5">
            <Plus className="h-4 w-4" />
            Thêm vị trí
          </Button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-muted/40 px-4 py-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Tìm theo mã xưởng, tên xưởng, kỹ thuật viên..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-9 bg-background pl-9 text-[13px]"
          />
        </div>

        <div className="ml-auto text-xs text-muted-foreground">
          Tổng số: <strong className="text-foreground">{filteredLocations.length}</strong> / {locations.length} vị trí
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
          <RefreshCw className="mb-3 h-6 w-6 animate-spin text-primary" />
          <div className="text-sm">Đang tải danh sách vị trí...</div>
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="w-12 text-center">STT</TableHead>
                  <TableHead className="w-[140px]">Mã vị trí</TableHead>
                  <TableHead className="min-w-[200px]">Tên vị trí / Xưởng</TableHead>
                  <TableHead className="min-w-[180px]">KTV phụ trách</TableHead>
                  <TableHead className="min-w-[220px]">Mô tả ghi chú</TableHead>
                  <TableHead className="w-[100px] text-center">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredLocations.length > 0 ? (
                  filteredLocations.map((item, index) => (
                    <TableRow key={item.id}>
                      <TableCell className="text-center text-xs text-muted-foreground">
                        {index + 1}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="gap-1 border-emerald-500/30 bg-emerald-500/10 font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
                          <MapPin className="h-3 w-3" /> {item.code}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-[13.5px] font-semibold text-foreground">
                        {item.name}
                      </TableCell>
                      <TableCell>
                        {item.responsibleTech ? (
                          <Badge variant="outline" className="gap-1 border-primary/30 bg-primary/10 text-xs font-semibold text-primary">
                            <UserCheck className="h-3 w-3" /> {item.responsibleTech.name}
                          </Badge>
                        ) : (
                          <span className="text-xs italic text-muted-foreground">
                            Chưa phân công
                          </span>
                        )}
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
                    colSpan={6}
                    icon={MapPin}
                    title="Chưa có vị trí"
                    action={{ label: 'Thêm vị trí', onClick: handleOpenAdd, icon: Plus }}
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
        title={editingItem ? 'Chỉnh sửa vị trí / nhà xưởng' : 'Thêm vị trí / nhà xưởng mới'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label>
              Mã vị trí <span className="text-destructive">*</span>
            </Label>
            <Input
              type="text"
              required
              placeholder="VD: LOC-CD, LOC-MM, LOC-KKD..."
              value={formData.code}
              onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
              disabled={!!editingItem}
            />
            {editingItem && (
              <p className="text-[11.5px] text-muted-foreground">
                Mã vị trí không thể thay đổi sau khi tạo.
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>
              Tên vị trí / Nhà xưởng <span className="text-destructive">*</span>
            </Label>
            <Input
              type="text"
              required
              placeholder="VD: Xưởng Cơ điện, Xưởng Thuốc KKD..."
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Kỹ thuật viên phụ trách chính</Label>
            <select
              className={SELECT_CLASS}
              value={formData.responsibleTechId}
              onChange={(e) => setFormData({ ...formData, responsibleTechId: e.target.value })}
            >
              <option value="">-- Chưa phân công --</option>
              {technicians.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.email})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label>Mô tả / Ghi chú</Label>
            <Textarea
              rows={3}
              placeholder="Ghi chú thêm về phân xưởng / vị trí..."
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
