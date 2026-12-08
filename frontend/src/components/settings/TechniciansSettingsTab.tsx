import React, { useEffect, useState, useCallback, useRef } from 'react';
import { api } from '../../services/api';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { Mail, CheckCircle, Clock, UserCheck, Edit2, AlertCircle, RefreshCw } from 'lucide-react';
import { Modal } from '../common/Modal';
import { useToast } from '../common/Toast';
import { FilterBar, KpiCard, SearchInput } from '../common';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Badge } from '../ui/badge';
import { Card } from '../ui/card';
import { cn } from '@/lib/utils';

const SELECT_CLASS =
  'h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

export const TechniciansSettingsTab: React.FC = () => {
  const [technicians, setTechnicians] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();

  // Filters
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 350);
  const requestIdRef = useRef(0);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [activeFilter, setActiveFilter] = useState('ALL');

  // Edit Modal State
  const [editingTech, setEditingTech] = useState<any | null>(null);
  const [formData, setFormData] = useState({
    specialty: '',
    isActive: true,
  });

  const loadData = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const data = await api.getUsers({
        role: 'TECHNICIAN',
        includeInactive: true,
        search: debouncedSearch.trim() || undefined,
      });
      if (reqId !== requestIdRef.current) return;
      setTechnicians(data);
    } catch (err: any) {
      if (reqId === requestIdRef.current) {
        console.error(err);
        setError(err.message || 'Không thể tải danh sách kỹ thuật viên');
      }
    } finally {
      if (reqId === requestIdRef.current) setLoading(false);
    }
  }, [debouncedSearch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStatusChange = async (id: string, newStatus: string, expectedVersion: number) => {
    try {
      await api.updateUserAvailability(id, { status: newStatus, expectedVersion });
      loadData();
      toast.success('Cập nhật trạng thái', 'Đã cập nhật trạng thái kỹ thuật viên.');
    } catch (err: any) {
      if (err.message && (err.message.includes('Xung đột') || err.message.includes('Conflict'))) {
        toast.warning('Xung đột đồng thời', 'Thông tin kỹ thuật viên đã được cập nhật bởi người khác. Vui lòng tải lại.');
      } else {
        toast.error('Lỗi', `Lỗi cập nhật trạng thái: ${err.message || 'Yêu cầu không hợp lệ'}`);
      }
    }
  };

  const handleOpenEdit = (tech: any) => {
    setEditingTech(tech);
    setFormData({
      specialty: tech.specialty || '',
      isActive: tech.isActive,
    });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTech) return;

    try {
      await api.updateUserTechnicalProfile(editingTech.id, {
        specialty: formData.specialty,
        isActive: formData.isActive,
        expectedVersion: editingTech.version,
      });
      setEditingTech(null);
      toast.success('Cập nhật hồ sơ', 'Hồ sơ kỹ thuật viên đã được lưu.');
      loadData();
    } catch (err: any) {
      if (err.message && (err.message.includes('Xung đột') || err.message.includes('Conflict'))) {
        toast.warning('Xung đột đồng thời', 'Thông tin kỹ thuật viên đã được cập nhật bởi người khác. Vui lòng tải lại.');
      } else {
        toast.error('Lỗi', `Lỗi cập nhật hồ sơ: ${err.message || 'Yêu cầu không hợp lệ'}`);
      }
    }
  };

  const filteredTechs = technicians.filter((t) => {
    const matchesSearch =
      t.name.toLowerCase().includes(search.toLowerCase()) ||
      (t.specialty && t.specialty.toLowerCase().includes(search.toLowerCase())) ||
      t.email.toLowerCase().includes(search.toLowerCase());

    const matchesStatus = statusFilter === 'ALL' || t.status === statusFilter;

    let matchesActive = true;
    if (activeFilter === 'ACTIVE') matchesActive = t.isActive === true;
    if (activeFilter === 'INACTIVE') matchesActive = t.isActive === false;

    return matchesSearch && matchesStatus && matchesActive;
  });

  const activeCount = technicians.filter((t) => t.isActive).length;
  const availableCount = technicians.filter((t) => t.isActive && t.status === 'AVAILABLE').length;
  const busyCount = technicians.filter((t) => t.isActive && t.status === 'BUSY').length;

  if (loading) {
    return (
      <div className="flex min-h-[300px] flex-col items-center justify-center gap-3 text-muted-foreground">
        <RefreshCw className="h-8 w-8 animate-spin text-primary" />
        <p className="text-sm">Đang tải danh sách kỹ thuật viên...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-[300px] flex-col items-center justify-center gap-4 p-6 text-center">
        <AlertCircle className="h-12 w-12 text-destructive" />
        <div>
          <h3 className="mb-1 text-lg font-semibold text-foreground">Lỗi tải dữ liệu</h3>
          <p className="text-sm text-muted-foreground">{error}</p>
        </div>
        <Button onClick={loadData} className="gap-1.5">
          <RefreshCw className="h-4 w-4" /> Thử lại
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="m-0 text-base font-bold text-foreground">Danh sách Kỹ thuật viên</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Quản lý đội ngũ, chuyên môn và trạng thái công việc.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={loadData} className="gap-1.5">
          <RefreshCw className="h-3.5 w-3.5" /> Làm mới
        </Button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <KpiCard title="Tổng kỹ thuật viên" value={activeCount} icon={UserCheck} variant="primary" />
        <KpiCard title="Sẵn sàng" value={availableCount} icon={CheckCircle} variant="success" />
        <KpiCard title="Đang bận" value={busyCount} icon={Clock} variant="warning" />
      </div>

      {/* Filter bar */}
      <FilterBar
        hasActiveFilters={Boolean(search || statusFilter !== 'ALL' || activeFilter !== 'ALL')}
        onReset={() => {
          setSearch('');
          setStatusFilter('ALL');
          setActiveFilter('ALL');
        }}
      >
        <div className="w-full sm:w-[260px]">
          <SearchInput value={search} onChange={setSearch} placeholder="Tìm theo tên, email, chuyên môn..." />
        </div>

        <select
          className={cn(SELECT_CLASS, 'w-full sm:w-[180px]')}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="ALL">Tất cả trạng thái</option>
          <option value="AVAILABLE">AVAILABLE (Sẵn sàng)</option>
          <option value="BUSY">BUSY (Đang bận)</option>
          <option value="ON_LEAVE">ON_LEAVE (Nghỉ phép)</option>
        </select>

        <select
          className={cn(SELECT_CLASS, 'w-full sm:w-[180px]')}
          value={activeFilter}
          onChange={(e) => setActiveFilter(e.target.value)}
        >
          <option value="ALL">Tất cả hoạt động</option>
          <option value="ACTIVE">Chỉ đang hoạt động</option>
          <option value="INACTIVE">Chỉ ngừng hoạt động</option>
        </select>
      </FilterBar>

      {/* Cards Grid */}
      {filteredTechs.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">
          Không tìm thấy kỹ thuật viên nào khớp với điều kiện lọc.
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredTechs.map((t) => {
            const initials = t.name.split(' ').pop()?.substring(0, 2).toUpperCase() || 'KT';
            return (
              <Card key={t.id} className={cn('p-4', !t.isActive && 'opacity-60')}>
                <div className="mb-3.5 flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={cn(
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold text-primary-foreground',
                        t.isActive ? 'bg-primary' : 'bg-muted-foreground',
                      )}
                    >
                      {initials}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="m-0 text-[15px] font-bold text-foreground">{t.name}</h4>
                        {!t.isActive && (
                          <Badge variant="secondary" className="text-[10px]">
                            Ngừng hoạt động
                          </Badge>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {t.specialty || 'Chưa cập nhật chuyên môn'}
                      </div>
                    </div>
                  </div>

                  <select
                    className={cn(
                      'h-7 w-[118px] rounded-md border bg-background px-2 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50',
                      t.status === 'AVAILABLE'
                        ? 'border-emerald-500/60'
                        : t.status === 'BUSY'
                        ? 'border-amber-500/60'
                        : 'border-input',
                    )}
                    value={t.status}
                    disabled={!t.isActive}
                    onChange={(e) => handleStatusChange(t.id, e.target.value, t.version)}
                  >
                    <option value="AVAILABLE">Sẵn sàng</option>
                    <option value="BUSY">Đang bận</option>
                    <option value="ON_LEAVE">Nghỉ phép</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1.5 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 shrink-0" /> {t.email}
                  </div>
                  <div>Bộ phận: {t.department || '---'}</div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs">
                  <span className="flex items-center gap-1 text-muted-foreground">
                    <Clock className="h-3 w-3" /> {t.activeWorkOrderCount} công việc đang xử lý
                  </span>
                  <Button variant="outline" size="sm" className="h-7 gap-1 px-2.5 text-xs" onClick={() => handleOpenEdit(t)}>
                    <Edit2 className="h-3 w-3" /> Sửa hồ sơ
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Edit Profile Modal */}
      {editingTech && (
        <Modal isOpen={!!editingTech} onClose={() => setEditingTech(null)} title={`Sửa hồ sơ kỹ thuật: ${editingTech.name}`}>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="space-y-1.5">
              <Label>
                Chuyên môn kỹ thuật <span className="text-destructive">*</span>
              </Label>
              <Input
                type="text"
                required
                placeholder="VD: Cơ khí CNC, Khí nén & Động lực..."
                value={formData.specialty}
                onChange={(e) => setFormData({ ...formData, specialty: e.target.value })}
              />
              <p className="text-[11px] text-muted-foreground">
                Gợi ý: Cơ khí, Tự động hóa, Điện công nghiệp, Khí nén, Hàn laser
              </p>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="isActive"
                className="h-4 w-4 rounded border-input accent-primary"
                checked={formData.isActive}
                onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
              />
              <Label htmlFor="isActive" className="cursor-pointer font-normal">
                Kỹ thuật viên đang hoạt động (Active)
              </Label>
            </div>

            <div className="flex justify-end gap-2 border-t border-border pt-4">
              <Button type="button" variant="outline" onClick={() => setEditingTech(null)}>
                Hủy
              </Button>
              <Button type="submit">Lưu thay đổi</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
