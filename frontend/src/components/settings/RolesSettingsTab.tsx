import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../../services/api';
import { useToast, useConfirmDialog } from '../common/Toast';
import { Modal } from '../common/Modal';
import {
  Plus, Edit2, Trash2, RefreshCw, Shield, CheckSquare,
  Square, Search,
  Zap, Cpu, AlertTriangle, ClipboardList, BookOpen, Package, Calendar, Settings, MessageSquare, Layers, Hammer
} from 'lucide-react';
import { PERMISSIONS_REGISTRY, ALL_PERMISSION_CODES } from '../../constants/permissions.registry';
import { EmptyState } from '../common/EmptyState';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Badge } from '../ui/badge';
import { Card } from '../ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';

const MODULE_ICONS: Record<string, React.FC<any>> = {
  utilities: Zap,
  equipment: Cpu,
  requests: AlertTriangle,
  work_orders: ClipboardList,
  fabrication: Hammer,
  checklists: CheckSquare,
  operation_logs: BookOpen,
  spare_parts: Package,
  maintenance_schedules: Calendar,
  feedbacks: MessageSquare,
  settings: Settings,
};

const DATA_SCOPE_META: Record<string, { label: string; className: string }> = {
  ALL: {
    label: 'Toàn nhà máy',
    className: 'border-emerald-300 bg-emerald-500/10 text-emerald-700 dark:border-emerald-800 dark:text-emerald-400',
  },
  DEPARTMENT: {
    label: 'Theo phòng ban',
    className: 'border-sky-300 bg-sky-500/10 text-sky-700 dark:border-sky-800 dark:text-sky-400',
  },
  OWN: {
    label: 'Chỉ cá nhân / được giao',
    className: 'border-amber-300 bg-amber-500/10 text-amber-700 dark:border-amber-800 dark:text-amber-400',
  },
};

const selectClassName =
  'flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

export const RolesSettingsTab: React.FC = () => {
  const [roles, setRoles] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editRole, setEditRole] = useState<any | null>(null);
  const [form, setForm] = useState({ name: '', description: '', dataScope: '' as '' | 'ALL' | 'DEPARTMENT' | 'OWN', permissions: [] as string[] });
  const [permSearch, setPermSearch] = useState('');
  const [selectedModuleId, setSelectedModuleId] = useState<string>('utilities');

  const toast = useToast();
  const { confirm } = useConfirmDialog();

  const loadRoles = async () => {
    setLoading(true);
    try {
      const data = await api.getRoles();
      setRoles(data);
    } catch (err: any) {
      toast.error('Lỗi tải danh sách', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRoles();
  }, []);

  const handleOpenAdd = () => {
    setEditRole(null);
    setForm({ name: '', description: '', dataScope: '', permissions: [] });
    setPermSearch('');
    setSelectedModuleId(PERMISSIONS_REGISTRY[0]?.id || 'utilities');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (role: any) => {
    setEditRole(role);
    let parsedPerms: string[] = [];
    try {
      if (Array.isArray(role.permissions)) {
        parsedPerms = role.permissions;
      } else if (typeof role.permissions === 'string') {
        parsedPerms = JSON.parse(role.permissions);
      }
    } catch (e) {
      parsedPerms = [];
    }
    if (parsedPerms.includes('ALL') || parsedPerms.includes('*')) {
      parsedPerms = ['ALL', ...ALL_PERMISSION_CODES];
    }
    setForm({
      name: role.name,
      description: role.description || '',
      dataScope: (role.dataScope || '') as '' | 'ALL' | 'DEPARTMENT' | 'OWN',
      permissions: parsedPerms,
    });
    setPermSearch('');
    setSelectedModuleId(PERMISSIONS_REGISTRY[0]?.id || 'utilities');
    setIsModalOpen(true);
  };

  const togglePermission = (perm: string) => {
    setForm(prev => {
      const current = prev.permissions;
      if (current.includes(perm)) {
        return { ...prev, permissions: current.filter(p => p !== perm) };
      } else {
        return { ...prev, permissions: [...current, perm] };
      }
    });
  };

  const toggleModulePermissions = (moduleCodes: string[]) => {
    setForm(prev => {
      const allSelected = moduleCodes.every(c => prev.permissions.includes(c));
      let updated: string[];
      if (allSelected) {
        updated = prev.permissions.filter(c => !moduleCodes.includes(c));
      } else {
        const newSet = new Set([...prev.permissions, ...moduleCodes]);
        updated = Array.from(newSet);
      }
      return { ...prev, permissions: updated };
    });
  };

  const handleSelectAll = () => {
    setForm(prev => ({ ...prev, permissions: [...ALL_PERMISSION_CODES] }));
  };

  const handleDeselectAll = () => {
    setForm(prev => ({ ...prev, permissions: [] }));
  };

  const filteredRegistry = useMemo(() => {
    if (!permSearch.trim()) return PERMISSIONS_REGISTRY;
    const q = permSearch.toLowerCase();
    return PERMISSIONS_REGISTRY.map(m => {
      const matchedPerms = m.permissions.filter(
        p => p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)
      );
      return { ...m, permissions: matchedPerms };
    }).filter(m => m.permissions.length > 0);
  }, [permSearch]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error('Lỗi', 'Vui lòng nhập tên nhóm quyền');
      return;
    }

    try {
      const isAllSelected = ALL_PERMISSION_CODES.every(c => form.permissions.includes(c));
      const permsToSave = isAllSelected ? ['ALL', ...form.permissions] : form.permissions.filter(p => p !== 'ALL');
      const payload = {
        ...form,
        dataScope: form.dataScope || null,
        permissions: permsToSave,
      };

      if (editRole) {
        await api.updateRole(editRole.id, payload);
        toast.success('Thành công', 'Cập nhật nhóm quyền thành công');
      } else {
        await api.createRole(payload);
        toast.success('Thành công', 'Tạo nhóm quyền mới thành công');
      }
      setIsModalOpen(false);
      loadRoles();
    } catch (err: any) {
      toast.error('Lỗi', err.message || 'Không thể lưu nhóm quyền');
    }
  };

  const handleDelete = async (role: any) => {
    const ok = await confirm('Xóa nhóm quyền', `Bạn có chắc chắn xóa nhóm quyền "${role.name}"?`, { type: 'danger' });
    if (!ok) return;
    try {
      await api.deleteRole(role.id);
      toast.success('Thành công', 'Đã xóa nhóm quyền');
      loadRoles();
    } catch (err: any) {
      toast.error('Lỗi', err.message || 'Không thể xóa nhóm quyền');
    }
  };

  const getRolePermDisplay = (role: any) => {
    try {
      const perms = Array.isArray(role.permissions)
        ? role.permissions
        : typeof role.permissions === 'string'
        ? JSON.parse(role.permissions)
        : [];
      if (perms.includes('ALL') || perms.includes('*')) {
        return { label: `Toàn quyền (${ALL_PERMISSION_CODES.length}/${ALL_PERMISSION_CODES.length})`, isAll: true };
      }
      return { label: `${perms.length} / ${ALL_PERMISSION_CODES.length} quyền`, isAll: false };
    } catch (e) {}
    return { label: `0 / ${ALL_PERMISSION_CODES.length} quyền`, isAll: false };
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="m-0 flex items-center gap-2 text-base font-bold text-foreground">
            <Shield size={18} className="text-primary" />
            Danh mục Nhóm quyền &amp; Vai trò (Roles)
          </h3>
          <p className="mb-0 mt-1 text-xs text-muted-foreground">
            Tự định nghĩa các nhóm quyền và ma trận phân quyền chi tiết cho tất cả các phân hệ.
          </p>
        </div>
        <Button type="button" size="sm" onClick={handleOpenAdd} className="gap-1.5">
          <Plus size={14} /> Thêm nhóm quyền
        </Button>
      </div>

      {loading ? (
        <div className="py-10 text-center text-muted-foreground">
          <RefreshCw className="mx-auto animate-spin" />
        </div>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Tên nhóm quyền</TableHead>
                  <TableHead>Mô tả</TableHead>
                  <TableHead className="text-center">Phạm vi dữ liệu</TableHead>
                  <TableHead className="text-center">Số quyền được cấp</TableHead>
                  <TableHead className="text-center">Số lượng User</TableHead>
                  <TableHead className="w-[120px] text-center">Hành động</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {roles.map(r => {
                  const permInfo = getRolePermDisplay(r);
                  const scopeMeta = r.dataScope ? DATA_SCOPE_META[r.dataScope] : null;
                  return (
                    <TableRow key={r.id}>
                      <TableCell className="font-semibold text-foreground">{r.name}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{r.description || '---'}</TableCell>
                      <TableCell className="text-center">
                        {scopeMeta ? (
                          <Badge variant="outline" className={`whitespace-nowrap text-[11px] font-semibold ${scopeMeta.className}`}>
                            {scopeMeta.label}
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">Mặc định</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge
                          variant="outline"
                          className={`text-[11px] font-semibold ${
                            permInfo.isAll
                              ? 'border-emerald-300 bg-emerald-500/10 text-emerald-700 dark:border-emerald-800 dark:text-emerald-400'
                              : 'border-primary/30 bg-primary/10 text-primary'
                          }`}
                        >
                          {permInfo.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center font-semibold">{r._count?.users || 0}</TableCell>
                      <TableCell className="text-center">
                        <div className="inline-flex items-center gap-1.5">
                          <Button type="button" variant="outline" size="sm" className="h-7 px-2" onClick={() => handleOpenEdit(r)} title="Chỉnh sửa vai trò">
                            <Edit2 size={13} />
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 px-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => handleDelete(r)}
                            title="Xóa vai trò"
                          >
                            <Trash2 size={13} />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {roles.length === 0 && (
                  <EmptyState colSpan={6} compact minHeight={150} icon={Shield} title="Chưa có nhóm quyền" />
                )}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      {/* Modal Add / Edit Role */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editRole ? `Sửa Nhóm Quyền: ${editRole.name}` : 'Thêm Nhóm Quyền Mới'}
        maxWidth="1080px"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Role Info Form */}
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Tên nhóm quyền *</Label>
              <Input
                required
                placeholder="VD: Kỹ sư Quản lý Tiện ích"
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Mô tả vai trò</Label>
              <Input
                placeholder="VD: Xem và quản lý các thiết bị, sự cố và tiện ích"
                value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Phạm vi dữ liệu (Data Scope)</Label>
              <select
                className={selectClassName}
                value={form.dataScope}
                onChange={e => setForm({ ...form, dataScope: e.target.value as '' | 'ALL' | 'DEPARTMENT' | 'OWN' })}
              >
                <option value="">Mặc định (theo quy chuẩn vai trò)</option>
                <option value="ALL">Toàn nhà máy (ALL)</option>
                <option value="DEPARTMENT">Theo phòng ban &amp; kiêm nhiệm (DEPARTMENT)</option>
                <option value="OWN">Chỉ việc cá nhân / được giao (OWN)</option>
              </select>
            </div>
          </div>

          {/* Master-Detail Permissions Customizer */}
          <div className="flex h-[520px] overflow-hidden rounded-lg border border-border bg-card">
            {/* LEFT SIDEBAR: Phân hệ chức năng */}
            <div className="flex w-[270px] shrink-0 flex-col border-r border-border bg-muted/30">
              <div className="border-b border-border p-3">
                <div className="relative mb-2">
                  <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="text"
                    placeholder="Tìm kiếm quyền..."
                    value={permSearch}
                    onChange={e => setPermSearch(e.target.value)}
                    className="h-8 pl-7 text-xs"
                  />
                </div>
                <div className="flex items-center justify-between text-[11.5px] text-muted-foreground">
                  <span>
                    Tổng chọn: <strong className="text-primary">{form.permissions.length}</strong>/{ALL_PERMISSION_CODES.length}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleSelectAll}
                      className="cursor-pointer border-0 bg-transparent p-0 text-[11px] font-semibold text-primary hover:underline"
                    >
                      Chọn hết
                    </button>
                    <span>•</span>
                    <button
                      type="button"
                      onClick={handleDeselectAll}
                      className="cursor-pointer border-0 bg-transparent p-0 text-[11px] font-semibold text-destructive hover:underline"
                    >
                      Bỏ chọn hết
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-1.5">
                <div className="px-2 pb-1 pt-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Danh sách Phân hệ
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedModuleId('all')}
                  className={`mb-1 flex w-full cursor-pointer items-center justify-between rounded-md border-0 px-2.5 py-2 text-left text-xs transition-colors ${
                    selectedModuleId === 'all'
                      ? 'bg-primary font-bold text-primary-foreground'
                      : 'bg-transparent font-medium text-foreground hover:bg-muted'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Layers size={15} />
                    <span>Tất cả phân hệ</span>
                  </div>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10.5px] font-semibold ${
                      selectedModuleId === 'all'
                        ? 'bg-primary-foreground/20 text-primary-foreground'
                        : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {form.permissions.length}/{ALL_PERMISSION_CODES.length}
                  </span>
                </button>

                <div className="my-1.5 h-px bg-border" />

                {filteredRegistry.map(m => {
                  const Icon = MODULE_ICONS[m.id] || Shield;
                  const isSelected = selectedModuleId === m.id;
                  const moduleCodes = m.permissions.map(p => p.code);
                  const selectedCount = moduleCodes.filter(c => form.permissions.includes(c)).length;
                  const isAll = selectedCount === moduleCodes.length && moduleCodes.length > 0;

                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedModuleId(m.id)}
                      className={`mb-0.5 flex w-full cursor-pointer items-center justify-between rounded-md border-0 px-2.5 py-2 text-left text-xs transition-colors ${
                        isSelected
                          ? 'bg-primary font-bold text-primary-foreground'
                          : 'bg-transparent font-medium text-foreground hover:bg-muted'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2 overflow-hidden">
                        <Icon size={15} className="shrink-0" />
                        <span className="truncate">{m.name}</span>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10.5px] font-semibold ${
                          isSelected
                            ? 'bg-primary-foreground/20 text-primary-foreground'
                            : isAll
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                              : selectedCount > 0
                                ? 'bg-primary/15 text-primary'
                                : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {selectedCount}/{m.permissions.length}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* RIGHT DETAIL PANE */}
            <div className="flex flex-1 flex-col overflow-hidden bg-card">
              {selectedModuleId === 'all' ? (
                <div className="flex-1 overflow-y-auto p-3.5">
                  <div className="mb-3 border-b border-border pb-2.5">
                    <h4 className="m-0 text-sm font-bold text-foreground">
                      Tất cả các quyền trong hệ thống ({ALL_PERMISSION_CODES.length} quyền)
                    </h4>
                    <p className="mb-0 mt-0.5 text-xs text-muted-foreground">
                      Bấm tích chọn riêng từng quyền bên dưới hoặc bấm vào từng phân hệ ở cột bên trái để chọn nhanh.
                    </p>
                  </div>

                  <div className="flex flex-col gap-4">
                    {filteredRegistry.map(m => {
                      const Icon = MODULE_ICONS[m.id] || Shield;
                      const moduleCodes = m.permissions.map(p => p.code);
                      const selectedInModule = moduleCodes.filter(c => form.permissions.includes(c));
                      const allSelected = selectedInModule.length === moduleCodes.length && moduleCodes.length > 0;

                      return (
                        <div key={m.id} className="overflow-hidden rounded-md border border-border">
                          <div className="flex items-center justify-between border-b border-border bg-muted/40 px-3 py-2">
                            <div className="flex items-center gap-2">
                              <Icon size={16} className="text-primary" />
                              <strong className="text-xs text-foreground">{m.name}</strong>
                              <Badge variant="secondary" className="text-[10.5px]">
                                {selectedInModule.length}/{m.permissions.length} đã chọn
                              </Badge>
                            </div>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => toggleModulePermissions(moduleCodes)}
                              className="h-7 px-2 text-[11px]"
                            >
                              {allSelected ? 'Bỏ chọn phân hệ' : 'Chọn hết'}
                            </Button>
                          </div>

                          <div className="grid grid-cols-1 gap-2 bg-card p-3 sm:grid-cols-2">
                            {m.permissions.map(p => {
                              const checked = form.permissions.includes(p.code);
                              return (
                                <label
                                  key={p.code}
                                  className={`flex cursor-pointer items-start gap-2 rounded-md border p-2.5 transition-colors ${
                                    checked
                                      ? 'border-primary bg-primary/5'
                                      : 'border-border bg-background hover:bg-muted/40'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => togglePermission(p.code)}
                                    className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="text-xs font-semibold text-foreground">{p.name}</div>
                                    <div className="mt-0.5 font-mono text-[10.5px] text-muted-foreground">{p.code}</div>
                                    <div className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{p.description}</div>
                                  </div>
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                (() => {
                  const currentModule = PERMISSIONS_REGISTRY.find(m => m.id === selectedModuleId);
                  if (!currentModule) {
                    return (
                      <div className="p-8 text-center text-sm text-muted-foreground">
                        Vui lòng chọn một phân hệ từ danh sách bên trái
                      </div>
                    );
                  }

                  const Icon = MODULE_ICONS[currentModule.id] || Shield;
                  const moduleCodes = currentModule.permissions.map(p => p.code);
                  const selectedCount = moduleCodes.filter(c => form.permissions.includes(c)).length;
                  const isAllSelected = selectedCount === moduleCodes.length && moduleCodes.length > 0;

                  const filteredPerms = permSearch.trim()
                    ? currentModule.permissions.filter(p =>
                        p.name.toLowerCase().includes(permSearch.toLowerCase()) ||
                        p.code.toLowerCase().includes(permSearch.toLowerCase()) ||
                        p.description.toLowerCase().includes(permSearch.toLowerCase())
                      )
                    : currentModule.permissions;

                  return (
                    <div className="flex h-full flex-col">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                            <Icon size={18} />
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="m-0 text-sm font-bold text-foreground">{currentModule.name}</h4>
                              <Badge variant="secondary" className="text-[11px]">
                                Đã chọn: {selectedCount}/{currentModule.permissions.length} quyền
                              </Badge>
                            </div>
                            <div className="mt-0.5 text-[11.5px] text-muted-foreground">
                              Tích chọn từng quyền cụ thể bên dưới để cấu hình riêng lẻ cho vai trò này.
                            </div>
                          </div>
                        </div>

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => toggleModulePermissions(moduleCodes)}
                          className="gap-1.5 text-xs"
                        >
                          {isAllSelected ? <CheckSquare size={14} className="text-primary" /> : <Square size={14} />}
                          {isAllSelected ? 'Bỏ chọn phân hệ' : 'Chọn hết phân hệ'}
                        </Button>
                      </div>

                      <div className="flex-1 overflow-y-auto p-3.5">
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          {filteredPerms.map(p => {
                            const checked = form.permissions.includes(p.code);
                            return (
                              <label
                                key={p.code}
                                className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 transition-all ${
                                  checked
                                    ? 'border-primary bg-primary/5 shadow-sm'
                                    : 'border-border bg-background hover:bg-muted/40'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => togglePermission(p.code)}
                                  className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-1.5">
                                    <span className="text-xs font-semibold text-foreground">{p.name}</span>
                                    {checked && (
                                      <Badge variant="outline" className="border-primary/40 bg-primary/15 px-1.5 py-0 text-[10px] font-bold text-primary">
                                        Đã cấp
                                      </Badge>
                                    )}
                                  </div>
                                  <div className="mt-0.5 font-mono text-[10.5px] text-muted-foreground">{p.code}</div>
                                  <div className="mt-1 text-[11.5px] leading-snug text-muted-foreground">{p.description}</div>
                                </div>
                              </label>
                            );
                          })}
                        </div>

                        {filteredPerms.length === 0 && (
                          <div className="py-8 text-center text-sm text-muted-foreground">
                            Không tìm thấy quyền nào khớp với &quot;{permSearch}&quot; trong phân hệ này
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-3">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
              Hủy
            </Button>
            <Button type="submit">
              Lưu nhóm quyền
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
