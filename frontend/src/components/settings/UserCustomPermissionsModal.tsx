import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../../services/api';
import { useToast } from '../common/Toast';
import { Modal } from '../common/Modal';
import {
  Shield, Search, Key, CheckSquare, Square,
  Zap, Cpu, AlertTriangle, ClipboardList, BookOpen, Package, Calendar, Settings, MessageSquare, Layers, Hammer
} from 'lucide-react';
import { PERMISSIONS_REGISTRY, ALL_PERMISSION_CODES } from '../../constants/permissions.registry';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Badge } from '../ui/badge';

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

interface UserCustomPermissionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: any;
  onUpdated: () => void;
}

export const UserCustomPermissionsModal: React.FC<UserCustomPermissionsModalProps> = ({
  isOpen,
  onClose,
  user,
  onUpdated,
}) => {
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [permSearch, setPermSearch] = useState('');
  const [customPerms, setCustomPerms] = useState<string[]>([]);
  const [selectedModuleId, setSelectedModuleId] = useState<string>('utilities');

  const rolePermissions: string[] = useMemo(() => {
    if (!user || !user.customRole) return [];
    try {
      const raw = user.customRole.permissions;
      if (Array.isArray(raw)) return raw;
      if (typeof raw === 'string') return JSON.parse(raw);
    } catch (e) {}
    return [];
  }, [user]);

  useEffect(() => {
    if (user) {
      try {
        let initialCustom: string[] = [];
        if (Array.isArray(user.customPermissions)) {
          initialCustom = user.customPermissions;
        } else if (typeof user.customPermissions === 'string') {
          initialCustom = JSON.parse(user.customPermissions);
        }
        setCustomPerms(initialCustom);
      } catch (e) {
        setCustomPerms([]);
      }
      setPermSearch('');
      setSelectedModuleId(PERMISSIONS_REGISTRY[0]?.id || 'utilities');
    }
  }, [user]);

  const toggleCustomPermission = (code: string) => {
    if (rolePermissions.includes(code)) return;

    setCustomPerms(prev => {
      const current = prev.filter(c => c !== 'ALL' && c !== '*');
      if (current.includes(code)) {
        return current.filter(c => c !== code);
      }
      return [...current, code];
    });
  };

  const handleSelectAllModule = (moduleCodes: string[]) => {
    const codesToAdd = moduleCodes.filter(c => !rolePermissions.includes(c));
    setCustomPerms(prev => {
      const current = prev.filter(c => c !== 'ALL' && c !== '*');
      const allSelected = codesToAdd.every(c => current.includes(c));
      if (allSelected) {
        return current.filter(c => !codesToAdd.includes(c));
      }
      return Array.from(new Set([...current, ...codesToAdd]));
    });
  };

  const handleSelectAllAvailable = () => {
    const available = ALL_PERMISSION_CODES.filter(c => !rolePermissions.includes(c));
    setCustomPerms(['ALL', ...available]);
  };

  const handleClearCustomPerms = () => {
    setCustomPerms([]);
  };

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);
    try {
      await api.updateUserCustomPermissions(user.id, customPerms);
      toast.success('Thành công', `Đã cập nhật quyền riêng cho [${user.name}]`);
      onUpdated();
      onClose();
    } catch (err: any) {
      toast.error('Lỗi lưu quyền riêng', err?.message || 'Không thể lưu quyền');
    } finally {
      setSaving(false);
    }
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

  const hasFullAccess =
    rolePermissions.includes('ALL') ||
    rolePermissions.includes('*') ||
    customPerms.includes('ALL') ||
    customPerms.includes('*');

  const totalEffectivePerms = hasFullAccess
    ? ALL_PERMISSION_CODES.length
    : Array.from(new Set([...rolePermissions, ...customPerms])).length;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Cài đặt Quyền riêng: ${user.name}`}
      maxWidth="1080px"
    >
      <div className="space-y-3">
        {/* User Summary Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
              {user.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-foreground">{user.name}</span>
                <span className="text-xs text-muted-foreground">(@{user.username})</span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                <span className="text-xs text-muted-foreground">Vai trò chính:</span>
                <Badge variant="outline" className="border-primary/30 bg-primary/10 px-1.5 py-0 text-[11px] font-semibold text-primary">
                  {user.customRole?.name || 'Chưa gán vai trò'}
                </Badge>
                {user.role && (
                  <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                    {user.role}
                  </Badge>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <div className="text-[11px] text-muted-foreground">Quyền kế thừa từ vai trò</div>
              <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                {rolePermissions.includes('ALL') ? 'Toàn quyền (ALL)' : `${rolePermissions.length} quyền`}
              </div>
            </div>
            <div className="h-7 w-px bg-border" />
            <div className="text-right">
              <div className="text-[11px] text-muted-foreground">Quyền riêng bổ sung</div>
              <div className="text-xs font-bold text-primary">
                +{customPerms.length} quyền riêng
              </div>
            </div>
          </div>
        </div>

        {/* Master-Detail Permissions Panel */}
        <div className="flex h-[520px] overflow-hidden rounded-lg border border-border bg-card">
          {/* Left Sidebar */}
          <div className="flex w-[270px] shrink-0 flex-col border-r border-border bg-muted/30">
            <div className="border-b border-border p-3">
              <div className="relative mb-2">
                <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="text"
                  placeholder="Tìm kiếm quyền cấp..."
                  value={permSearch}
                  onChange={e => setPermSearch(e.target.value)}
                  className="h-8 pl-7 text-xs"
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>
                  Đã có: <strong className="text-primary">{totalEffectivePerms}</strong>/{ALL_PERMISSION_CODES.length}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleSelectAllAvailable}
                    className="cursor-pointer border-0 bg-transparent p-0 text-[11px] font-semibold text-primary hover:underline"
                    title="Cấp toàn bộ các quyền còn lại cho người dùng"
                  >
                    Cấp hết
                  </button>
                  <span>•</span>
                  <button
                    type="button"
                    onClick={handleClearCustomPerms}
                    className="cursor-pointer border-0 bg-transparent p-0 text-[11px] font-semibold text-destructive hover:underline"
                    title="Xóa toàn bộ các quyền riêng bổ sung"
                  >
                    Xóa riêng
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
                  {totalEffectivePerms}/{ALL_PERMISSION_CODES.length}
                </span>
              </button>

              <div className="my-1.5 h-px bg-border" />

              {filteredRegistry.map(m => {
                const Icon = MODULE_ICONS[m.id] || Shield;
                const isSelected = selectedModuleId === m.id;
                const moduleCodes = m.permissions.map(p => p.code);
                const inheritedCount = moduleCodes.filter(c => rolePermissions.includes(c)).length;
                const customCount = moduleCodes.filter(c => customPerms.includes(c)).length;
                const totalInModule = inheritedCount + customCount;
                const isAll = totalInModule === moduleCodes.length && moduleCodes.length > 0;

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
                            : customCount > 0
                              ? 'bg-primary/15 text-primary'
                              : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {totalInModule}/{m.permissions.length}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Detail Pane */}
          <div className="flex flex-1 flex-col overflow-hidden bg-card">
            {selectedModuleId === 'all' ? (
              <div className="flex-1 overflow-y-auto p-3.5">
                <div className="mb-3 border-b border-border pb-2.5">
                  <h4 className="m-0 text-sm font-bold text-foreground">
                    Tất cả quyền trong hệ thống ({ALL_PERMISSION_CODES.length} quyền)
                  </h4>
                  <p className="mb-0 mt-0.5 text-xs text-muted-foreground">
                    Quyền màu xanh lá đã kế thừa từ vai trò. Quyền màu thương hiệu là quyền riêng đã cấp thêm.
                  </p>
                </div>

                <div className="flex flex-col gap-4">
                  {filteredRegistry.map(m => {
                    const Icon = MODULE_ICONS[m.id] || Shield;
                    const moduleCodes = m.permissions.map(p => p.code);
                    const inheritedCount = moduleCodes.filter(c => rolePermissions.includes(c)).length;
                    const customCount = moduleCodes.filter(c => customPerms.includes(c)).length;
                    const availableInModule = moduleCodes.filter(c => !rolePermissions.includes(c));
                    const allAvailableSelected = availableInModule.length > 0 && availableInModule.every(c => customPerms.includes(c));

                    return (
                      <div key={m.id} className="overflow-hidden rounded-md border border-border">
                        <div className="flex items-center justify-between border-b border-border bg-muted/40 px-3 py-2">
                          <div className="flex items-center gap-2">
                            <Icon size={16} className="text-primary" />
                            <strong className="text-xs text-foreground">{m.name}</strong>
                            <Badge variant="secondary" className="text-[10.5px]">
                              {inheritedCount + customCount}/{m.permissions.length} đã có
                            </Badge>
                            {customCount > 0 && (
                              <Badge variant="outline" className="border-primary/30 bg-primary/10 px-1.5 py-0 text-[10.5px] text-primary">
                                +{customCount} quyền riêng
                              </Badge>
                            )}
                          </div>
                          {availableInModule.length > 0 && (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => handleSelectAllModule(moduleCodes)}
                              className="h-7 px-2 text-[11px]"
                            >
                              {allAvailableSelected ? 'Bỏ quyền riêng' : 'Cấp hết phân hệ'}
                            </Button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 gap-2 bg-card p-3 sm:grid-cols-2">
                          {m.permissions.map(p => {
                            const isInherited = rolePermissions.includes(p.code);
                            const isCustom = customPerms.includes(p.code);
                            const isEffective = isInherited || isCustom;

                            return (
                              <label
                                key={p.code}
                                className={`flex items-start gap-2 rounded-md border p-2.5 transition-colors ${
                                  isCustom
                                    ? 'cursor-pointer border-primary/60 bg-primary/5'
                                    : isInherited
                                      ? 'cursor-default border-emerald-400/60 bg-emerald-500/10 opacity-90'
                                      : 'cursor-pointer border-border bg-background hover:bg-muted/40'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={isEffective}
                                  disabled={isInherited}
                                  onChange={() => toggleCustomPermission(p.code)}
                                  className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-xs font-semibold text-foreground">{p.name}</span>
                                    {isInherited && (
                                      <Badge variant="outline" className="border-emerald-300 bg-emerald-500/15 px-1.5 py-0 text-[9.5px] font-bold text-emerald-700 dark:border-emerald-800 dark:text-emerald-400">
                                        Từ vai trò
                                      </Badge>
                                    )}
                                    {isCustom && (
                                      <Badge variant="outline" className="border-primary/40 bg-primary/15 px-1.5 py-0 text-[9.5px] font-bold text-primary">
                                        Quyền riêng
                                      </Badge>
                                    )}
                                  </div>
                                  <div className="mt-0.5 font-mono text-[10px] text-muted-foreground">{p.code}</div>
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
                const inheritedCount = moduleCodes.filter(c => rolePermissions.includes(c)).length;
                const customCount = moduleCodes.filter(c => customPerms.includes(c)).length;
                const totalInModule = inheritedCount + customCount;
                const availableInModule = moduleCodes.filter(c => !rolePermissions.includes(c));
                const allAvailableSelected = availableInModule.length > 0 && availableInModule.every(c => customPerms.includes(c));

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
                              Đã có: {totalInModule}/{currentModule.permissions.length} quyền
                            </Badge>
                            {customCount > 0 && (
                              <Badge variant="outline" className="border-primary/30 bg-primary/10 text-[10.5px] text-primary">
                                +{customCount} quyền riêng
                              </Badge>
                            )}
                          </div>
                          <div className="mt-0.5 text-[11.5px] text-muted-foreground">
                            Bấm tích từng quyền để cấp thêm hoặc gỡ quyền riêng lẻ cho tài khoản này.
                          </div>
                        </div>
                      </div>

                      {availableInModule.length > 0 && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleSelectAllModule(moduleCodes)}
                          className="gap-1.5 text-xs"
                        >
                          {allAvailableSelected ? <CheckSquare size={14} className="text-primary" /> : <Square size={14} />}
                          {allAvailableSelected ? 'Bỏ quyền riêng' : 'Cấp hết phân hệ'}
                        </Button>
                      )}
                    </div>

                    <div className="flex-1 overflow-y-auto p-3.5">
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {filteredPerms.map(p => {
                          const isInherited = rolePermissions.includes(p.code);
                          const isCustom = customPerms.includes(p.code);
                          const isEffective = isInherited || isCustom;

                          return (
                            <label
                              key={p.code}
                              className={`flex items-start gap-2.5 rounded-lg border p-3 transition-all ${
                                isCustom
                                  ? 'cursor-pointer border-primary bg-primary/5 shadow-sm'
                                  : isInherited
                                    ? 'cursor-default border-emerald-400/60 bg-emerald-500/10 opacity-90'
                                    : 'cursor-pointer border-border bg-background hover:bg-muted/40'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isEffective}
                                disabled={isInherited}
                                onChange={() => toggleCustomPermission(p.code)}
                                className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-1.5">
                                  <span className="text-xs font-semibold text-foreground">{p.name}</span>
                                  {isInherited && (
                                    <Badge variant="outline" className="border-emerald-300 bg-emerald-500/15 px-1.5 py-0 text-[10px] font-bold text-emerald-700 dark:border-emerald-800 dark:text-emerald-400">
                                      Từ vai trò
                                    </Badge>
                                  )}
                                  {isCustom && (
                                    <Badge variant="outline" className="border-primary/40 bg-primary/15 px-1.5 py-0 text-[10px] font-bold text-primary">
                                      Quyền riêng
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

        {/* Modal Footer */}
        <div className="flex justify-end gap-2 border-t border-border pt-3">
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            Đóng
          </Button>
          <Button type="button" onClick={handleSave} disabled={saving} className="gap-1.5">
            <Key size={14} />
            {saving ? 'Đang lưu...' : 'Lưu quyền riêng'}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
