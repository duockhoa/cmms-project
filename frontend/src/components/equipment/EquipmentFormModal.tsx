import React, { useState, useEffect } from 'react';
import { Modal } from '../common/Modal';
import { api, fetchWithAuth, API_HOST as API_BASE } from '../../services/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';

interface EquipmentFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    name: string;
    category: string;
    department?: string;
    status: string;
    location: string;
    serialNumber: string;
    specs: string;
    code?: string;
    oldCode?: string;
    accountingCode?: string;
  }) => void;
  initialData?: any;
}

export const EquipmentFormModal: React.FC<EquipmentFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  initialData,
}) => {
  const [categoriesList, setCategoriesList] = useState<any[]>([]);
  const [locationsList, setLocationsList] = useState<any[]>([]);
  const [departmentsList, setDepartmentsList] = useState<string[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    category: '',
    department: '',
    status: 'OPERATIONAL',
    location: '',
    serialNumber: '',
    specs: '',
    code: '',
    oldCode: '',
    accountingCode: '',
  });

  const loadOptions = async () => {
    try {
      setLoadingOptions(true);
      const [categories, locations, depts] = await Promise.all([
        fetchWithAuth(`${API_BASE}/api/v1/equipment-categories`).then((r) => (r.ok ? r.json() : [])).catch(() => []),
        fetchWithAuth(`${API_BASE}/api/v1/locations`).then((r) => (r.ok ? r.json() : [])).catch(() => []),
        api.getDepartments().catch(() => []),
      ]);

      setCategoriesList(categories || []);
      setLocationsList(locations || []);
      const departmentOptions = [...(depts || [])];
      if (initialData?.department && !departmentOptions.includes(initialData.department)) {
        departmentOptions.push(initialData.department);
      }
      setDepartmentsList(departmentOptions);

      if (!initialData) {
        setFormData((prev) => ({
          ...prev,
          category: prev.category || categories?.[0]?.name || '',
          location: prev.location || locations?.[0]?.name || '',
        }));
      }
    } catch {
      // ignore
    } finally {
      setLoadingOptions(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadOptions().then(() => {
        if (initialData) {
          setFormData({
            name: initialData.name || '',
            category: initialData.category || '',
            department: initialData.department || '',
            status: initialData.status || 'OPERATIONAL',
            location: initialData.location || '',
            serialNumber: initialData.serialNumber || '',
            specs: initialData.specs || '',
            code: initialData.code || '',
            oldCode: initialData.oldCode || '',
            accountingCode: initialData.accountingCode || '',
          });
        } else {
          setFormData({
            name: '',
            category: '',
            department: '',
            status: 'OPERATIONAL',
            location: '',
            serialNumber: '',
            specs: '',
            code: '',
            oldCode: '',
            accountingCode: '',
          });
        }
      });
    }
  }, [initialData, isOpen]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      name: formData.name.trim(),
      category: formData.category,
      department: formData.department.trim() || undefined,
      status: formData.status,
      location: formData.location,
      serialNumber: formData.serialNumber.trim(),
      specs: formData.specs.trim(),
      code: formData.code.trim() || undefined,
      oldCode: formData.oldCode.trim() || undefined,
      accountingCode: formData.accountingCode.trim() || undefined,
    });
  };

  const isEdit = !!initialData;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={isEdit ? 'Chỉnh sửa thiết bị' : 'Thêm thiết bị mới'} maxWidth="620px">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Mã hệ thống</Label>
            <Input
              disabled
              readOnly
              className="bg-muted font-mono text-muted-foreground"
              value={isEdit ? formData.code : 'Tự động cấp (EQ-xxxx)'}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Mã cũ / Mã nội bộ</Label>
            <Input
              placeholder="VD: TBSX001, TS-GD2-049"
              value={formData.oldCode || ''}
              onChange={(e) => setFormData({ ...formData, oldCode: e.target.value })}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Tên thiết bị <span className="text-destructive">*</span></Label>
            <Input
              required
              placeholder="Nhập tên thiết bị"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            />
          </div>

          <div className="space-y-1.5">
            <Label>Mã phụ (Kế toán)</Label>
            <Input
              placeholder="Mã kế toán (tùy chọn)"
              value={formData.accountingCode || ''}
              onChange={(e) => setFormData({ ...formData, accountingCode: e.target.value })}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Loại thiết bị</Label>
            <select
              className="form-select"
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
            >
              <option value="">-- Chọn loại thiết bị --</option>
              {categoriesList.map((cat: any) => (
                <option key={cat.id} value={cat.name}>{cat.name}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Trạng thái hoạt động</Label>
            <select
              className="form-select"
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value })}
            >
              <option value="OPERATIONAL">Hoạt động tốt</option>
              <option value="INCIDENT">Sự cố hỏng hóc</option>
              <option value="UNDER_MAINTENANCE">Đang bảo trì / Sửa chữa</option>
              <option value="DISCOMMISSIONED">Ngừng sử dụng / Thanh lý</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <Label>Vị trí lắp đặt</Label>
            <select
              className="form-select"
              value={formData.location}
              onChange={(e) => setFormData({ ...formData, location: e.target.value })}
            >
              <option value="">-- Chọn vị trí lắp đặt --</option>
              {locationsList.map((loc: any) => (
                <option key={loc.id} value={loc.name}>{loc.name}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Bộ phận quản lý (HRM)</Label>
            <select
              className="form-select"
              value={formData.department}
              onChange={(e) => setFormData({ ...formData, department: e.target.value })}
            >
              <option value="">-- Chọn bộ phận --</option>
              {departmentsList.map((dept: string) => (
                <option key={dept} value={dept}>{dept}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Số serial</Label>
          <Input
            placeholder="Nhập số serial thiết bị"
            value={formData.serialNumber}
            onChange={(e) => setFormData({ ...formData, serialNumber: e.target.value })}
          />
        </div>

        <div className="space-y-1.5">
          <Label>Mô tả / Thông số kỹ thuật</Label>
          <Textarea
            rows={3}
            placeholder="Nhập ghi chú hoặc thông số thiết bị"
            value={formData.specs}
            onChange={(e) => setFormData({ ...formData, specs: e.target.value })}
          />
        </div>

        <div className="modal-footer pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" disabled={loadingOptions}>
            {isEdit ? 'Lưu thay đổi' : 'Thêm mới'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
