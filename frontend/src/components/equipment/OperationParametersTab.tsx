import React, { useState, useEffect } from 'react';
import { Plus, Edit, Trash2 } from 'lucide-react';
import { Modal } from '../common/Modal';
import { api } from '../../services/api';
import { useToast, useConfirmDialog } from '../common/Toast';
import { EmptyState } from '../common';
import { usePermissions } from '../../hooks/usePermissions';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Badge } from '../ui/badge';
import { Card } from '../ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';

interface OperationParametersTabProps {
  equipmentId: string;
}

const selectClassName =
  'flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

export const OperationParametersTab: React.FC<OperationParametersTabProps> = ({ equipmentId }) => {
  const toast = useToast();
  const { confirm } = useConfirmDialog();
  const { can } = usePermissions();
  const canReorder = can('equipment:reorder_parameters');
  const [parameters, setParameters] = useState<any[]>([]);
  const [standardParameters, setStandardParameters] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [reordering, setReordering] = useState(false);

  const [isConfigModalVisible, setIsConfigModalVisible] = useState(false);
  const [editingParam, setEditingParam] = useState<any>(null);

  const [formData, setFormData] = useState({
    name: '',
    unit: '',
    minSpec: '',
    maxSpec: '',
    isActive: true,
  });

  const fetchParameters = async () => {
    try {
      setLoading(true);
      const [resParams, resStandard] = await Promise.all([
        api.getEquipmentParameters(equipmentId),
        api.getStandardParameters().catch(() => []),
      ]);
      setParameters(resParams);
      setStandardParameters(resStandard);
    } catch (err) {
      console.error('Lỗi khi tải cấu hình thông số');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchParameters();
  }, [equipmentId]);

  const handleOpenConfigModal = (param: any = null) => {
    setEditingParam(param);
    if (param) {
      setFormData({
        name: param.name || '',
        unit: param.unit || '',
        minSpec: param.minSpec !== null ? String(param.minSpec) : '',
        maxSpec: param.maxSpec !== null ? String(param.maxSpec) : '',
        isActive: param.isActive,
      });
    } else {
      setFormData({ name: '', unit: '', minSpec: '', maxSpec: '', isActive: true });
    }
    setIsConfigModalVisible(true);
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        name: formData.name,
        unit: formData.unit,
        minSpec: formData.minSpec ? Number(formData.minSpec) : null,
        maxSpec: formData.maxSpec ? Number(formData.maxSpec) : null,
        isActive: formData.isActive,
      };

      if (editingParam) {
        await api.updateEquipmentParameter(equipmentId, editingParam.id, payload);
        toast.success('Thành công', 'Cập nhật thông số thành công');
      } else {
        await api.createEquipmentParameter(equipmentId, payload);
        toast.success('Thành công', 'Thêm thông số thành công');
      }
      setIsConfigModalVisible(false);
      fetchParameters();
    } catch (error: any) {
      toast.error('Lỗi', error.message || 'Có lỗi xảy ra khi lưu thông số');
    }
  };

  const handleDeleteConfig = async (id: string) => {
    const ok = await confirm('Xác nhận xóa', 'Bạn có chắc chắn muốn xóa thông số vận hành này?', {
      confirmText: 'Xóa thông số',
      cancelText: 'Hủy',
      type: 'danger',
    });
    if (!ok) return;
    try {
      await api.deleteEquipmentParameter(equipmentId, id);
      toast.success('Đã xóa', 'Đã xóa thông số vận hành');
      fetchParameters();
    } catch (error: any) {
      toast.error('Lỗi', error.message || 'Lỗi khi xóa thông số');
    }
  };

  const handleMoveParam = async (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= parameters.length || reordering) return;
    const reordered = [...parameters];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIndex, 0, moved);
    setParameters(reordered);
    setReordering(true);
    try {
      await api.reorderEquipmentParameters(equipmentId, reordered.map(p => p.id));
      toast.success('Thành công', 'Đã lưu thứ tự thông số');
    } catch (err: any) {
      toast.error('Lỗi', err.message || 'Không thể cập nhật thứ tự');
      fetchParameters();
    } finally {
      setReordering(false);
    }
  };

  return (
    <div className="py-5">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="m-0 text-base font-bold text-foreground">Danh sách thông số</h3>
          <p className="mb-0 mt-1 text-xs text-muted-foreground">
            Cấu hình các thông số vận hành cần theo dõi cho thiết bị này
          </p>
        </div>
        <Button type="button" size="sm" onClick={() => handleOpenConfigModal()} className="gap-1.5">
          <Plus size={15} /> Thêm thông số
        </Button>
      </div>

      {loading ? (
        <div className="py-10 text-center text-sm text-muted-foreground">Đang tải dữ liệu...</div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className={`text-center ${canReorder ? 'w-[85px]' : 'w-[55px]'}`}>Thứ tự</TableHead>
                  <TableHead>Tên thông số</TableHead>
                  <TableHead>Đơn vị</TableHead>
                  <TableHead>Min Spec</TableHead>
                  <TableHead>Max Spec</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="w-[120px] text-center">Hành động</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {parameters.map((param, index) => (
                  <TableRow key={param.id}>
                    <TableCell className="text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <Badge variant="secondary" className="px-1.5 py-0 text-[11px] font-bold">
                          #{index + 1}
                        </Badge>
                        {canReorder && parameters.length > 1 && (
                          <div className="flex flex-col gap-0.5">
                            <button
                              type="button"
                              disabled={index === 0 || reordering}
                              onClick={() => handleMoveParam(index, 'up')}
                              className="cursor-pointer rounded border border-border bg-background px-1 py-0.5 text-[9px] leading-none text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
                              title="Di chuyển lên"
                            >
                              ▲
                            </button>
                            <button
                              type="button"
                              disabled={index === parameters.length - 1 || reordering}
                              onClick={() => handleMoveParam(index, 'down')}
                              className="cursor-pointer rounded border border-border bg-background px-1 py-0.5 text-[9px] leading-none text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
                              title="Di chuyển xuống"
                            >
                              ▼
                            </button>
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="font-semibold text-foreground">{param.name}</TableCell>
                    <TableCell>{param.unit || '---'}</TableCell>
                    <TableCell>{param.minSpec !== null ? param.minSpec : '---'}</TableCell>
                    <TableCell>{param.maxSpec !== null ? param.maxSpec : '---'}</TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={
                          param.isActive
                            ? 'border-emerald-300 bg-emerald-500/10 text-emerald-700 dark:border-emerald-800 dark:text-emerald-400'
                            : 'border-border bg-muted text-muted-foreground'
                        }
                      >
                        {param.isActive ? 'Hoạt động' : 'Tạm dừng'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => handleOpenConfigModal(param)}
                          title="Chỉnh sửa"
                        >
                          <Edit size={13} />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="h-7 w-7 text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => handleDeleteConfig(param.id)}
                          title="Xóa"
                        >
                          <Trash2 size={13} />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {parameters.length === 0 && (
                  <EmptyState
                    colSpan={7}
                    compact
                    minHeight={150}
                    title="Chưa có cấu hình thông số vận hành"
                    description="Thêm thông số để bắt đầu theo dõi giới hạn vận hành của thiết bị."
                    action={{ label: 'Thêm thông số', onClick: () => setIsConfigModalVisible(true), icon: Plus }}
                  />
                )}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      {/* Modal - Cấu hình */}
      <Modal
        isOpen={isConfigModalVisible}
        onClose={() => setIsConfigModalVisible(false)}
        title={editingParam ? 'Sửa thông số vận hành' : 'Thêm thông số vận hành mới'}
      >
        <form onSubmit={handleSaveConfig} className="space-y-4">
          {!editingParam && standardParameters.length > 0 && (
            <div className="space-y-1.5 border-b border-dashed border-border pb-4">
              <Label className="text-xs font-semibold text-primary">🌟 Chọn nhanh từ thư viện chuẩn</Label>
              <select
                className={selectClassName}
                onChange={(e) => {
                  const selectedId = e.target.value;
                  if (!selectedId) return;
                  const std = standardParameters.find(p => p.id === selectedId);
                  if (std) {
                    setFormData({
                      name: std.name,
                      unit: std.unit || '',
                      minSpec: std.minSpec !== null ? String(std.minSpec) : '',
                      maxSpec: std.maxSpec !== null ? String(std.maxSpec) : '',
                      isActive: true,
                    });
                  }
                }}
              >
                <option value="">-- Tự nhập thủ công hoặc chọn từ danh sách --</option>
                {standardParameters.map(sp => (
                  <option key={sp.id} value={sp.id}>{sp.name} {sp.unit ? `(${sp.unit})` : ''}</option>
                ))}
              </select>
              <p className="m-0 text-xs text-muted-foreground">
                Chọn một thông số chuẩn để hệ thống tự động điền các ô bên dưới.
              </p>
            </div>
          )}

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Tên thông số *</Label>
            <Input
              type="text"
              placeholder="VD: Nhiệt độ, Áp suất..."
              value={formData.name}
              onChange={e => setFormData({ ...formData, name: e.target.value })}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Đơn vị</Label>
            <Input
              type="text"
              placeholder="VD: °C, Bar, RPM..."
              value={formData.unit}
              onChange={e => setFormData({ ...formData, unit: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Tiêu chuẩn dưới (Min)</Label>
              <Input
                type="number"
                step="any"
                placeholder="Ngưỡng cảnh báo min"
                value={formData.minSpec}
                onChange={e => setFormData({ ...formData, minSpec: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Tiêu chuẩn trên (Max)</Label>
              <Input
                type="number"
                step="any"
                placeholder="Ngưỡng cảnh báo max"
                value={formData.maxSpec}
                onChange={e => setFormData({ ...formData, maxSpec: e.target.value })}
              />
            </div>
          </div>

          <label htmlFor="isActive" className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              id="isActive"
              checked={formData.isActive}
              onChange={e => setFormData({ ...formData, isActive: e.target.checked })}
              className="h-4 w-4 accent-primary"
            />
            <span>Đang hoạt động</span>
          </label>

          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="outline" onClick={() => setIsConfigModalVisible(false)}>
              Hủy
            </Button>
            <Button type="submit">
              {editingParam ? 'Cập nhật' : 'Thêm mới'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
