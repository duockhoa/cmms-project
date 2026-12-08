import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  X, Plus, Trash2, Calendar, Clock, User,
  MapPin, Cpu, Building2, FileText, Wrench, Package, Flag, Search, Check,
} from 'lucide-react';
import { api } from '../../services/api';
import { useToast } from '../common/Toast';
import { Modal } from '../common/Modal';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';
import { Badge } from '../ui/badge';
import { cn } from '@/lib/utils';

interface FabricationCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  technicians: any[];
  equipments: any[];
  departments?: string[];
  onDepartmentChange?: (department: string) => void;
}

const SELECT_CLASS =
  'flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

export const FabricationCreateModal: React.FC<FabricationCreateModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  technicians,
  equipments,
  departments = [],
  onDepartmentChange,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('FABRICATION');
  const [priority, setPriority] = useState('MEDIUM');
  const [description, setDescription] = useState('');
  const [specifications, setSpecifications] = useState('');
  const [location, setLocation] = useState('');
  const [targetDepartment, setTargetDepartment] = useState('');
  const [selectedDept, setSelectedDept] = useState('');

  // Thiết bị liên quan - tìm kiếm & lọc theo dữ liệu nhập
  const [selectedEquipmentId, setSelectedEquipmentId] = useState('');
  const [equipmentSearchQuery, setEquipmentSearchQuery] = useState('');
  const [isEquipmentDropdownOpen, setIsEquipmentDropdownOpen] = useState(false);
  const equipmentDropdownRef = useRef<HTMLDivElement>(null);

  // Kỹ thuật viên - Chọn nhiều người theo bộ phận HRM
  const [selectedTechIds, setSelectedTechIds] = useState<string[]>([]);
  const [techSearch, setTechSearch] = useState('');

  const [plannedStartDate, setPlannedStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [plannedEndDate, setPlannedEndDate] = useState('');
  const [estimatedHours, setEstimatedHours] = useState<number | string>(4);
  const [submitting, setSubmitting] = useState(false);

  const [materials, setMaterials] = useState<Array<{ materialName: string; quantity: number | string; unit: string; unitPrice: number | string }>>([
    { materialName: '', quantity: 1, unit: 'cái', unitPrice: '' },
  ]);

  const toast = useToast();

  const filteredEquipments = useMemo(() => {
    if (!equipmentSearchQuery.trim()) return equipments.slice(0, 30);
    const q = equipmentSearchQuery.toLowerCase().trim();
    return equipments.filter((eq) => {
      const code = (eq.code || '').toLowerCase();
      const name = (eq.name || '').toLowerCase();
      const loc = (eq.location || '').toLowerCase();
      return code.includes(q) || name.includes(q) || loc.includes(q);
    });
  }, [equipments, equipmentSearchQuery]);

  const selectedEquipment = useMemo(() => {
    return equipments.find((eq) => eq.id === selectedEquipmentId);
  }, [equipments, selectedEquipmentId]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (equipmentDropdownRef.current && !equipmentDropdownRef.current.contains(e.target as Node)) {
        setIsEquipmentDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const defaultDepartment = departments[0] || '';
    setSelectedDept(defaultDepartment);
    setSelectedTechIds([]);
    onDepartmentChange?.(defaultDepartment);
  }, [isOpen, departments, onDepartmentChange]);

  const filteredTechnicians = useMemo(() => {
    const q = techSearch
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .trim();
    if (!q) return technicians;
    return technicians.filter((tech) => {
      const hay = [tech.name, tech.specialty, tech.department, tech.employeeCode]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd');
      return hay.includes(q);
    });
  }, [technicians, techSearch]);

  const handleToggleTech = (techId: string) => {
    if (selectedTechIds.includes(techId)) {
      setSelectedTechIds(selectedTechIds.filter((id) => id !== techId));
    } else {
      setSelectedTechIds([...selectedTechIds, techId]);
    }
  };

  const handleAddMaterial = () => {
    setMaterials([...materials, { materialName: '', quantity: 1, unit: 'cái', unitPrice: '' }]);
  };

  const handleRemoveMaterial = (index: number) => {
    setMaterials(materials.filter((_, i) => i !== index));
  };

  const handleMaterialChange = (index: number, field: string, value: any) => {
    const updated = [...materials];
    (updated[index] as any)[field] = value;
    setMaterials(updated);
  };

  const estimatedMaterialTotal = materials.reduce((sum, item) => {
    const qty = Number(item.quantity) || 0;
    const price = Number(item.unitPrice) || 0;
    return sum + (qty * price);
  }, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.warning('Thiếu thông tin', 'Vui lòng nhập tên công việc');
      return;
    }
    if (!description.trim()) {
      toast.warning('Thiếu thông tin', 'Vui lòng nhập mô tả công việc');
      return;
    }

    setSubmitting(true);
    try {
      const validMaterials = materials
        .filter((m) => m.materialName.trim() !== '')
        .map((m) => ({
          materialName: m.materialName.trim(),
          quantity: Number(m.quantity) || 1,
          unit: m.unit.trim() || 'cái',
          unitPrice: Number(m.unitPrice) || 0,
        }));

      await api.createFabricationOrder({
        title: title.trim(),
        category,
        priority,
        description: description.trim(),
        specifications: specifications.trim() || undefined,
        location: location.trim() || undefined,
        targetDepartment: targetDepartment.trim() || undefined,
        equipmentId: selectedEquipmentId || undefined,
        assignedTechnicianId: selectedTechIds[0] || undefined,
        supporterIds: selectedTechIds.length > 1 ? selectedTechIds.slice(1) : undefined,
        plannedStartDate: plannedStartDate || undefined,
        plannedEndDate: plannedEndDate || undefined,
        estimatedHours: Number(estimatedHours) || 0,
        materials: validMaterials,
      });

      onSuccess();
    } catch (err: any) {
      console.error(err);
      toast.error('Lỗi', err.message || 'Không thể tạo công việc');
    } finally {
      setSubmitting(false);
    }
  };

  const priorityMeta = (() => {
    switch (priority) {
      case 'URGENT':
        return { label: 'Khẩn cấp', cls: 'border-destructive/40 bg-destructive/10 text-destructive' };
      case 'HIGH':
        return { label: 'Cao', cls: 'border-orange-500/40 bg-orange-500/10 text-orange-700 dark:text-orange-400' };
      case 'MEDIUM':
        return { label: 'Bình thường', cls: 'border-primary/40 bg-primary/10 text-primary' };
      default:
        return { label: 'Thấp', cls: 'border-border bg-muted text-muted-foreground' };
    }
  })();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Tạo công việc gia công & chế tạo"
      maxWidth="860px"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        {/* KHỐI 1: THÔNG TIN CHUNG */}
        <div className="flex flex-col gap-3 rounded-lg border border-border bg-muted/40 p-3.5 sm:p-4">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-primary">
              <FileText className="h-3.5 w-3.5" /> 1. Thông tin chung
            </div>
            <Badge variant="outline" className={cn('text-[11px] font-semibold', priorityMeta.cls)}>
              {priorityMeta.label}
            </Badge>
          </div>

          <div className="space-y-1">
            <Label className="text-[13px] font-semibold">
              Tên công việc <span className="text-destructive">*</span>
            </Label>
            <Input
              type="text"
              placeholder="VD: Gia công bàn inox, xe đẩy khay, tiện chốt..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              className="bg-background"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-xs font-semibold text-muted-foreground">Phân loại</Label>
              <select
                className={SELECT_CLASS}
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="FABRICATION">Gia công cơ khí</option>
                <option value="NEW_MAKING">Chế tạo mới</option>
                <option value="MODIFICATION">Cải tiến kỹ thuật</option>
                <option value="INSTALLATION">Lắp đặt / Di dời</option>
                <option value="INFRASTRUCTURE">Cơ sở hạ tầng</option>
                <option value="OTHER">Khác</option>
              </select>
            </div>

            <div className="space-y-1">
              <Label className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                <Flag className="h-3 w-3" /> Độ ưu tiên
              </Label>
              <select
                className={SELECT_CLASS}
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
              >
                <option value="LOW">Thấp</option>
                <option value="MEDIUM">Bình thường</option>
                <option value="HIGH">Cao</option>
                <option value="URGENT">Khẩn cấp</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                <Building2 className="h-3 w-3" /> Bộ phận yêu cầu
              </Label>
              <Input
                type="text"
                placeholder="VD: Đóng gói, QC, Kho..."
                value={targetDepartment}
                onChange={(e) => setTargetDepartment(e.target.value)}
                className="bg-background"
              />
            </div>

            <div className="space-y-1">
              <Label className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                <MapPin className="h-3 w-3" /> Vị trí
              </Label>
              <Input
                type="text"
                placeholder="VD: Phòng sạch A1, Xưởng B..."
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="bg-background"
              />
            </div>

            {/* Ô tìm kiếm thiết bị liên quan */}
            <div ref={equipmentDropdownRef} className="relative space-y-1">
              <Label className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                <Cpu className="h-3 w-3" /> Thiết bị liên quan
              </Label>

              {selectedEquipment ? (
                <div className="flex h-9 items-center justify-between gap-2 rounded-md border border-primary/40 bg-primary/10 px-2.5 text-xs">
                  <span className="truncate font-semibold text-primary">
                    [{selectedEquipment.code}] {selectedEquipment.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedEquipmentId('');
                      setEquipmentSearchQuery('');
                    }}
                    className="shrink-0 rounded p-0.5 text-muted-foreground hover:bg-primary/10 hover:text-foreground"
                    title="Bỏ chọn"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="text"
                    placeholder="Nhập mã hoặc tên thiết bị..."
                    value={equipmentSearchQuery}
                    onChange={(e) => {
                      setEquipmentSearchQuery(e.target.value);
                      setIsEquipmentDropdownOpen(true);
                    }}
                    onFocus={() => setIsEquipmentDropdownOpen(true)}
                    className="bg-background pl-8"
                  />
                </div>
              )}

              {isEquipmentDropdownOpen && !selectedEquipmentId && (
                <div className="absolute left-0 right-0 top-full z-[1100] mt-1 max-h-[190px] overflow-y-auto rounded-lg border border-border bg-popover text-popover-foreground shadow-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedEquipmentId('');
                      setEquipmentSearchQuery('');
                      setIsEquipmentDropdownOpen(false);
                    }}
                    className="w-full border-b border-border px-2.5 py-2 text-left text-xs italic text-muted-foreground hover:bg-accent"
                  >
                    -- Không gắn thiết bị --
                  </button>
                  {filteredEquipments.length > 0 ? (
                    filteredEquipments.map((eq) => (
                      <button
                        key={eq.id}
                        type="button"
                        onClick={() => {
                          setSelectedEquipmentId(eq.id);
                          setEquipmentSearchQuery('');
                          setIsEquipmentDropdownOpen(false);
                        }}
                        className="flex w-full flex-col gap-0.5 border-b border-border/50 px-2.5 py-2 text-left text-xs hover:bg-accent last:border-b-0"
                      >
                        <span className="font-semibold text-foreground">
                          [{eq.code}] {eq.name}
                        </span>
                        {eq.location && (
                          <span className="text-[11px] text-muted-foreground">
                            Vị trí: {eq.location}
                          </span>
                        )}
                      </button>
                    ))
                  ) : (
                    <div className="px-2.5 py-2 text-center text-xs text-muted-foreground">
                      Không có thiết bị phù hợp
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* KHỐI 2: PHÂN CÔNG & TIẾN ĐỘ */}
        <div className="flex flex-col gap-3 rounded-lg border border-border bg-muted/40 p-3.5 sm:p-4">
          <div className="flex items-center gap-1.5 border-b border-border pb-2 text-xs font-bold uppercase text-primary">
            <User className="h-3.5 w-3.5" /> 2. Phân công & Tiến độ
          </div>

          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Label className="m-0 flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                  <User className="h-3 w-3" /> Nhân viên phụ trách (Bộ phận):
                </Label>
                {departments && departments.length > 0 ? (
                  <select
                    value={selectedDept}
                    onChange={(e) => {
                      setSelectedDept(e.target.value);
                      setSelectedTechIds([]);
                      onDepartmentChange?.(e.target.value);
                    }}
                    className="h-7 rounded-md border border-primary/40 bg-primary/10 px-2 text-xs font-semibold text-primary focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    {departments.map((department) => (
                      <option key={department} value={department}>
                        {department}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="text-xs italic text-muted-foreground">
                    Không có bộ phận HRM đang hoạt động
                  </span>
                )}
              </div>
              {selectedTechIds.length > 0 && (
                <span className="text-[11.5px] font-semibold text-primary">
                  Đã chọn {selectedTechIds.length} người
                </span>
              )}
            </div>

            <div className="relative mb-2">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="text"
                value={techSearch}
                onChange={(e) => setTechSearch(e.target.value)}
                placeholder="Tìm nhân viên theo tên, chuyên môn..."
                className="h-8 bg-background pl-8 pr-7 text-xs"
              />
              {techSearch && (
                <button
                  type="button"
                  onClick={() => setTechSearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
                  title="Xóa từ khóa"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            <div className="flex max-h-36 min-h-[42px] flex-wrap items-center gap-1.5 overflow-y-auto rounded-lg border border-border bg-background p-2">
              {filteredTechnicians.map((tech) => {
                const isSelected = selectedTechIds.includes(tech.id);
                return (
                  <button
                    key={tech.id}
                    type="button"
                    onClick={() => handleToggleTech(tech.id)}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors',
                      isSelected
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border bg-muted/50 text-foreground hover:bg-muted',
                    )}
                  >
                    {isSelected ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3 text-muted-foreground" />}
                    <span>{tech.name}</span>
                    {tech.specialty && (
                      <span className="text-[10.5px] opacity-75">({tech.specialty})</span>
                    )}
                  </button>
                );
              })}
              {technicians.length === 0 ? (
                <span className="text-xs italic text-muted-foreground">
                  {selectedDept
                    ? 'Chưa có nhân viên thuộc bộ phận ' + selectedDept
                    : 'Chưa có bộ phận để phân công nhân viên'}
                </span>
              ) : filteredTechnicians.length === 0 ? (
                <span className="text-xs italic text-muted-foreground">
                  Không tìm thấy nhân viên phù hợp &quot;{techSearch}&quot;.
                </span>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                <Calendar className="h-3 w-3" /> Ngày bắt đầu
              </Label>
              <Input
                type="date"
                value={plannedStartDate}
                onChange={(e) => setPlannedStartDate(e.target.value)}
                className="bg-background"
              />
            </div>

            <div className="space-y-1">
              <Label className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                <Calendar className="h-3 w-3" /> Hạn hoàn thành
              </Label>
              <Input
                type="date"
                value={plannedEndDate}
                onChange={(e) => setPlannedEndDate(e.target.value)}
                className="bg-background"
              />
            </div>

            <div className="space-y-1">
              <Label className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                <Clock className="h-3 w-3" /> Giờ công (h)
              </Label>
              <Input
                type="number"
                min="0.5"
                step="0.5"
                value={estimatedHours}
                onChange={(e) => setEstimatedHours(e.target.value)}
                className="bg-background text-center"
              />
            </div>
          </div>
        </div>

        {/* KHỐI 3: NỘI DUNG & QUY CÁCH */}
        <div className="flex flex-col gap-3 rounded-lg border border-border bg-muted/40 p-3.5 sm:p-4">
          <div className="flex items-center gap-1.5 border-b border-border pb-2 text-xs font-bold uppercase text-primary">
            <Wrench className="h-3.5 w-3.5" /> 3. Nội dung & Quy cách
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">
                Mô tả công việc <span className="text-destructive">*</span>
              </Label>
              <Textarea
                rows={3}
                placeholder="Nội dung, mục tiêu công việc..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
                className="bg-background"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold">Quy cách / Kích thước / Vật liệu</Label>
              <Textarea
                rows={3}
                placeholder="VD: Inox 304 tấm 1.5mm, hộp 40x40, Kích thước D1200xR800xC850mm..."
                value={specifications}
                onChange={(e) => setSpecifications(e.target.value)}
                className="bg-background"
              />
            </div>
          </div>
        </div>

        {/* KHỐI 4: VẬT TƯ DỰ KIẾN */}
        <div className="flex flex-col gap-2.5 rounded-lg border border-border bg-muted/40 p-3.5 sm:p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-primary">
              <Package className="h-3.5 w-3.5" /> 4. Vật tư dự kiến
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddMaterial}
              className="h-7 gap-1 px-2.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" /> Thêm vật tư
            </Button>
          </div>

          <div className="overflow-x-auto rounded-lg border border-border bg-card">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/60 text-muted-foreground">
                  <th className="px-3 py-2 text-left font-semibold">Tên vật tư</th>
                  <th className="w-20 px-2 py-2 text-center font-semibold">SL</th>
                  <th className="w-20 px-2 py-2 text-center font-semibold">ĐVT</th>
                  <th className="w-[125px] px-2.5 py-2 text-right font-semibold">Đơn giá (đ)</th>
                  <th className="w-[125px] px-2.5 py-2 text-right font-semibold">Thành tiền</th>
                  <th className="w-9 px-1.5 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {materials.map((m, idx) => {
                  const rowTotal = (Number(m.quantity) || 0) * (Number(m.unitPrice) || 0);
                  return (
                    <tr key={idx}>
                      <td className="px-2 py-1.5">
                        <Input
                          type="text"
                          placeholder="VD: Inox hộp 40x40"
                          value={m.materialName}
                          onChange={(e) => handleMaterialChange(idx, 'materialName', e.target.value)}
                          className="h-8 bg-background px-2 text-xs"
                        />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <Input
                          type="number"
                          min="0.1"
                          step="any"
                          value={m.quantity}
                          onChange={(e) => handleMaterialChange(idx, 'quantity', e.target.value)}
                          className="h-8 bg-background px-2 text-center text-xs"
                        />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <Input
                          type="text"
                          placeholder="cái"
                          value={m.unit}
                          onChange={(e) => handleMaterialChange(idx, 'unit', e.target.value)}
                          className="h-8 bg-background px-2 text-center text-xs"
                        />
                      </td>
                      <td className="px-1.5 py-1.5">
                        <Input
                          type="number"
                          min="0"
                          step="1000"
                          placeholder="0"
                          value={m.unitPrice}
                          onChange={(e) => handleMaterialChange(idx, 'unitPrice', e.target.value)}
                          className="h-8 bg-background px-2 text-right text-xs"
                        />
                      </td>
                      <td className="px-2.5 py-1.5 text-right font-semibold text-foreground">
                        {rowTotal > 0 ? `${rowTotal.toLocaleString('vi-VN')} đ` : '-'}
                      </td>
                      <td className="px-1.5 py-1.5 text-center">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoveMaterial(idx)}
                          className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          title="Xóa"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {estimatedMaterialTotal > 0 && (
              <div className="flex items-center justify-end gap-2.5 border-t border-border bg-muted/40 px-4 py-2 text-xs">
                <span className="text-muted-foreground">Tổng vật tư:</span>
                <span className="text-sm font-extrabold text-primary">
                  {estimatedMaterialTotal.toLocaleString('vi-VN')} đ
                </span>
              </div>
            )}
          </div>
        </div>

        {/* FOOTER ACTIONS */}
        <div className="mt-1 flex items-center justify-end gap-2.5 border-t border-border pt-3.5">
          <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
            Hủy
          </Button>
          <Button type="submit" disabled={submitting} className="min-w-[140px] font-semibold">
            {submitting ? 'Đang tạo...' : 'Tạo công việc'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
