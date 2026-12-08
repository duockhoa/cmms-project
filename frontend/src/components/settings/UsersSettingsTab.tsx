import React, { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../../services/api';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useToast, useConfirmDialog } from '../common/Toast';
import { Modal } from '../common/Modal';
import {
  RefreshCw, Shield, Edit2, Trash2, Plus, Save,
  Search, UserCheck, UserX, Key
} from 'lucide-react';
import { UserCustomPermissionsModal } from './UserCustomPermissionsModal';
import { UserMergeModal, UserMergeHistoryModal } from './UserMergeModal';
import { usePermissions } from '../../hooks/usePermissions';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Badge } from '../ui/badge';
import { Card } from '../ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';

const selectClassName =
  'flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50';

export const UsersSettingsTab: React.FC = () => {
  const { can } = usePermissions();
  const canMerge = can('settings:users') && can('settings:merge_users');
  const [mergeSourceId, setMergeSourceId] = useState<string | null>(null);
  const [mergeHistoryUser, setMergeHistoryUser] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [identityIssues, setIdentityIssues] = useState<any[] | null>(null);
  const [isAuditing, setIsAuditing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebouncedValue(searchTerm, 350);
  const requestIdRef = useRef(0);
  const [roleFilter, setRoleFilter] = useState('');

  // Pending role changes per user: { [userId]: newRoleId }
  const [pendingRoles, setPendingRoles] = useState<Record<string, string>>({});
  const [savingUserId, setSavingUserId] = useState<string | null>(null);

  // Modal states
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any | null>(null);
  const [permissionsModalUser, setPermissionsModalUser] = useState<any | null>(null);
  const [userForm, setUserForm] = useState({
    name: '',
    email: '',
    department: '',
    managedDepartments: '',
    role: 'USER',
    roleId: '',
    dataScopeOverride: '',
    specialty: '',
    isActive: true,
  });

  const toast = useToast();
  const { confirm } = useConfirmDialog();

  const loadData = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    try {
      const [uRes, rRes] = await Promise.all([
        api.getUsers({ includeInactive: true, search: debouncedSearchTerm.trim() || undefined }),
        can('settings:roles') ? api.getRoles() : Promise.resolve([]),
      ]);
      if (reqId !== requestIdRef.current) return;
      setUsers(uRes);
      setRoles(rRes);
      setPendingRoles({});
    } catch (err: any) {
      if (reqId === requestIdRef.current) toast.error('Lỗi tải danh sách', err.message);
    } finally {
      if (reqId === requestIdRef.current) setLoading(false);
    }
  }, [debouncedSearchTerm]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const getCustomPermsCount = (u: any) => {
    try {
      if (Array.isArray(u.customPermissions)) return u.customPermissions.length;
      if (typeof u.customPermissions === 'string') return JSON.parse(u.customPermissions).length;
    } catch (e) {}
    return 0;
  };

  const handleRoleSelectChange = (userId: string, roleId: string) => {
    setPendingRoles(prev => ({
      ...prev,
      [userId]: roleId,
    }));
  };

  const handleSaveSingleRole = async (userId: string) => {
    const roleId = pendingRoles[userId];
    if (roleId === undefined) return;

    setSavingUserId(userId);
    try {
      await api.updateUserRole(userId, roleId || null);
      toast.success('Thành công', 'Đã lưu phân quyền người dùng.');
      setPendingRoles(prev => {
        const next = { ...prev };
        delete next[userId];
        return next;
      });
      loadData();
    } catch (err: any) {
      toast.error('Lỗi', err.message || 'Không thể cập nhật quyền');
    } finally {
      setSavingUserId(null);
    }
  };

  const handleSaveAllPendingRoles = async () => {
    const userIds = Object.keys(pendingRoles);
    if (userIds.length === 0) return;

    setLoading(true);
    try {
      await Promise.all(
        userIds.map(uid => api.updateUserRole(uid, pendingRoles[uid] || null))
      );
      toast.success('Thành công', `Đã lưu cập nhật cho ${userIds.length} người dùng.`);
      setPendingRoles({});
      loadData();
    } catch (err: any) {
      toast.error('Lỗi', err.message || 'Không thể lưu tất cả thay đổi');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenAdd = () => {
    setSelectedUser(null);
    setUserForm({
      name: '',
      email: '',
      department: '',
      managedDepartments: '',
      role: 'USER',
      roleId: '',
      dataScopeOverride: '',
      specialty: '',
      isActive: true,
    });
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (user: any) => {
    setSelectedUser(user);
    const managedList = Array.isArray(user.managedDepartments)
      ? user.managedDepartments.join(', ')
      : (user.department || '');
    setUserForm({
      name: user.name || '',
      email: user.email || '',
      department: user.department || '',
      managedDepartments: managedList,
      role: user.role || 'USER',
      roleId: user.roleId || '',
      dataScopeOverride: user.dataScopeOverride || '',
      specialty: user.specialty || '',
      isActive: user.isActive !== undefined ? user.isActive : true,
    });
    setIsEditModalOpen(true);
  };

  const handleSaveUserForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userForm.name.trim() || !userForm.email.trim()) {
      toast.error('Thiếu thông tin', 'Vui lòng nhập Họ tên và Email.');
      return;
    }

    try {
      if (selectedUser) {
        await api.updateUser(selectedUser.id, userForm);
        toast.success('Thành công', 'Đã cập nhật thông tin người dùng.');
        setIsEditModalOpen(false);
      } else {
        await api.createUser(userForm);
        toast.success('Thành công', 'Đã tạo người dùng mới.');
        setIsAddModalOpen(false);
      }
      loadData();
    } catch (err: any) {
      toast.error('Lỗi', err.message || 'Không thể lưu người dùng');
    }
  };

  const handleDeleteUser = async (user: any) => {
    const ok = await confirm(
      'Xác nhận khóa người dùng',
      `Khóa tài khoản "${user.name}" (${user.email})? Lịch sử thao tác và người thực hiện trên các phiếu được giữ nguyên.`,
      { type: 'danger' }
    );
    if (!ok) return;

    try {
      await api.deleteUser(user.id);
      toast.success('Đã khóa', `Đã khóa tài khoản "${user.name}".`);
      loadData();
    } catch (err: any) {
      toast.error('Lỗi', err.message || 'Không thể khóa người dùng');
    }
  };

  const handleSyncHrm = async () => {
    setIsSyncing(true);
    try {
      const res = await api.syncHrmUsers();
      if (res.reviewRequiredCount) {
        setIdentityIssues(res.conflicts.map((item: any) => ({ ...item, code: item.reason })));
        toast.warning('Cần đối soát tài khoản', `Đã đồng bộ ${res.syncedCount || 0} người dùng. ${res.reviewRequiredCount} trường hợp có liên kết mâu thuẫn được giữ lại để kiểm tra.`);
      } else {
        toast.success('Thành công', `Đã đồng bộ ${res.syncedCount || 0} người dùng từ HRM, vô hiệu hóa ${res.deactivatedCount || 0}.`);
      }
      loadData();
    } catch (err: any) {
      toast.error('Lỗi đồng bộ', err.message || 'Không thể đồng bộ người dùng từ HRM');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleIdentityAudit = async () => {
    setIsAuditing(true);
    try {
      const report = await api.getUserIdentityAudit();
      setIdentityIssues(report.issues);
    } catch (error: any) { toast.error('Không tải được báo cáo đối soát', error.message); }
    finally { setIsAuditing(false); }
  };

  const issueLabels: Record<string, string> = {
    MISSING_HRM_LINK: 'Chưa có liên kết nhân sự được xác nhận',
    LEGACY_ID_COLLISION: 'Mã liên kết trùng với tài khoản khác',
    SAME_NAME_REVIEW_ONLY: 'Trùng họ tên — cần kiểm tra, không tự gộp',
    IDENTITY_RECONCILIATION_REQUIRED: 'Liên kết nhân sự mâu thuẫn',
  };

  const filteredUsers = users.filter(u => {
    const managedStr = Array.isArray(u.managedDepartments) ? u.managedDepartments.join(' ') : '';
    const matchSearch = searchTerm === '' ||
      (u.name && u.name.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (u.email && u.email.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (u.department && u.department.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (managedStr && managedStr.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchRole = roleFilter === '' || u.role === roleFilter;

    return matchSearch && matchRole;
  });

  const pendingCount = Object.keys(pendingRoles).length;

  const getRoleBadgeClass = (role: string) => {
    if (role === 'ADMIN') return 'border-red-300 bg-red-500/10 text-red-700 dark:border-red-800 dark:text-red-400';
    if (role === 'MANAGER') return 'border-amber-300 bg-amber-500/10 text-amber-700 dark:border-amber-800 dark:text-amber-400';
    if (role === 'TECHNICIAN') return 'border-sky-300 bg-sky-500/10 text-sky-700 dark:border-sky-800 dark:text-sky-400';
    return 'border-border bg-muted text-muted-foreground';
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="m-0 text-base font-bold text-foreground">Danh sách người dùng &amp; Phân quyền</h3>
          <p className="mb-0 mt-1 text-xs text-muted-foreground">
            Quản lý tài khoản, gán nhóm quyền RBAC và phân quyền truy cập hệ thống.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canMerge && (
            <Button type="button" variant="outline" size="sm" onClick={() => setMergeSourceId('')}>
              Gộp tài khoản
            </Button>
          )}
          {pendingCount > 0 && (
            <Button
              type="button"
              size="sm"
              onClick={handleSaveAllPendingRoles}
              className="gap-1.5 bg-emerald-600 text-white hover:bg-emerald-700"
            >
              <Save size={14} /> Lưu thay đổi ({pendingCount})
            </Button>
          )}
          <Button type="button" size="sm" onClick={handleOpenAdd} className="gap-1.5">
            <Plus size={14} /> Thêm mới
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={handleSyncHrm} disabled={isSyncing} className="gap-1.5">
            <RefreshCw size={14} className={isSyncing ? 'animate-spin' : ''} /> Đồng bộ HRM
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={handleIdentityAudit} disabled={isAuditing}>
            {isAuditing ? 'Đang kiểm tra...' : 'Đối soát tài khoản'}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={loadData} disabled={loading} className="gap-1.5">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Làm mới
          </Button>
        </div>
      </div>

      {identityIssues !== null && (
        <Card className="space-y-2 p-4 text-sm">
          <strong className="text-foreground">Báo cáo đối soát tài khoản</strong>
          <p className="m-0 text-xs text-muted-foreground">
            Báo cáo chỉ kiểm tra liên kết tài khoản. Không gộp người dùng hoặc thay đổi lịch sử thao tác.
          </p>
          {identityIssues.length === 0 ? (
            <p className="m-0 text-xs text-muted-foreground">Chưa phát hiện vấn đề liên kết trong dữ liệu QLTB.</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>Vấn đề cần kiểm tra</TableHead>
                    <TableHead>Tài khoản liên quan</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {identityIssues.map((issue, index) => (
                    <TableRow key={index}>
                      <TableCell className="text-xs font-medium">
                        {issueLabels[issue.code] || 'Cần đối soát liên kết nhân sự'}
                        {issue.hrmId ? ` (HRM: ${issue.hrmId})` : ''}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {issue.userIds.map((id: string) => {
                          const user = users.find(item => item.id === id);
                          return user ? `${user.name} (${user.email})` : id;
                        }).join('; ')}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </Card>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-72">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Tìm theo tên, email, phòng ban..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="h-9 pl-9 text-xs"
          />
        </div>

        <select
          className={`${selectClassName} w-44 text-xs`}
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
        >
          <option value="">Tất cả vai trò</option>
          <option value="ADMIN">Quản trị viên (ADMIN)</option>
          <option value="MANAGER">Quản lý (MANAGER)</option>
          <option value="TECHNICIAN">Kỹ thuật viên</option>
          <option value="USER">Người dùng (USER)</option>
        </select>

        <div className="ml-auto text-xs text-muted-foreground">
          Tổng: <strong className="text-foreground">{filteredUsers.length}</strong> / {users.length} người dùng
        </div>
      </div>

      {/* Table */}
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
                  <TableHead>Họ tên</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Phòng ban</TableHead>
                  <TableHead>Vai trò</TableHead>
                  <TableHead className="min-w-[230px]">
                    <span className="inline-flex items-center gap-1">
                      <Shield size={14} /> Nhóm quyền (RBAC)
                    </span>
                  </TableHead>
                  <TableHead className="w-[100px] text-center">Trạng thái</TableHead>
                  <TableHead className="text-center">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.map(u => {
                  const currentRoleId = pendingRoles[u.id] !== undefined ? pendingRoles[u.id] : (u.roleId || '');
                  const isModified = pendingRoles[u.id] !== undefined && pendingRoles[u.id] !== (u.roleId || '');
                  const isSaving = savingUserId === u.id;

                  return (
                    <TableRow key={u.id} className={isModified ? 'bg-primary/5' : undefined}>
                      <TableCell>
                        <div className="text-sm font-semibold text-foreground">{u.name}</div>
                        {u.specialty && <div className="text-[11px] text-muted-foreground">{u.specialty}</div>}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{u.email}</TableCell>
                      <TableCell className="text-xs">
                        <div>{u.department || '---'}</div>
                        {Array.isArray(u.managedDepartments) && u.managedDepartments.filter((d: string) => d.toLowerCase() !== (u.department || '').trim().toLowerCase()).length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1">
                            {u.managedDepartments
                              .filter((d: string) => d.toLowerCase() !== (u.department || '').trim().toLowerCase())
                              .map((d: string) => (
                                <Badge
                                  key={d}
                                  variant="outline"
                                  className="border-amber-300 bg-amber-500/10 px-1.5 py-0 text-[10.5px] font-semibold text-amber-700 dark:border-amber-800 dark:text-amber-400"
                                  title="Bộ phận quản lý kiêm nhiệm (đồng bộ từ HRM hoặc gán thêm)"
                                >
                                  +{d}
                                </Badge>
                              ))}
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`text-[11px] ${getRoleBadgeClass(u.role)}`}>
                          {u.role === 'ADMIN' ? 'Quản trị viên' : u.role === 'MANAGER' ? 'Quản lý' : u.role === 'TECHNICIAN' ? 'Kỹ thuật viên' : 'Người dùng'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-1.5">
                            <select
                              className={`flex h-8 flex-1 rounded-md border bg-background px-2 text-xs text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${
                                isModified ? 'border-primary font-semibold' : 'border-input'
                              }`}
                              value={currentRoleId}
                              onChange={e => handleRoleSelectChange(u.id, e.target.value)}
                            >
                              <option value="">-- Chưa gán nhóm quyền --</option>
                              {roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                            </select>

                            {isModified && (
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => handleSaveSingleRole(u.id)}
                                disabled={isSaving}
                                className="h-8 gap-1 bg-emerald-600 px-2.5 text-xs text-white hover:bg-emerald-700"
                                title="Lưu nhóm quyền mới"
                              >
                                {isSaving ? <RefreshCw size={12} className="animate-spin" /> : <Save size={12} />}
                                Lưu
                              </Button>
                            )}
                          </div>

                          {(getCustomPermsCount(u) > 0 || u.dataScopeOverride) && (
                            <div className="flex flex-wrap items-center gap-1">
                              {getCustomPermsCount(u) > 0 && (
                                <Badge
                                  variant="outline"
                                  className="cursor-pointer gap-1 border-sky-300 bg-sky-500/10 px-1.5 py-0 text-[10.5px] text-sky-700 dark:border-sky-800 dark:text-sky-400"
                                  onClick={() => setPermissionsModalUser(u)}
                                  title="Nhấn để xem & chỉnh sửa quyền riêng"
                                >
                                  <Key size={10} /> +{getCustomPermsCount(u)} quyền riêng
                                </Badge>
                              )}
                              {u.dataScopeOverride && (
                                <Badge
                                  variant="outline"
                                  className="border-emerald-300 bg-emerald-500/10 px-1.5 py-0 text-[10.5px] text-emerald-700 dark:border-emerald-800 dark:text-emerald-400"
                                  title="Phạm vi dữ liệu riêng (ghi đè phạm vi từ Nhóm quyền)"
                                >
                                  Phạm vi: {u.dataScopeOverride === 'ALL' ? 'Toàn nhà máy' : u.dataScopeOverride === 'DEPARTMENT' ? 'Phòng ban' : 'Cá nhân'}
                                </Badge>
                              )}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        {u.mergedIntoId ? (
                          <Badge variant="secondary" title={`Đích: ${u.mergedIntoId}`}>Đã gộp</Badge>
                        ) : u.isActive !== false ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                            <UserCheck size={14} /> Hoạt động
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-destructive">
                            <UserX size={14} /> Khóa
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="inline-flex flex-wrap items-center justify-center gap-1.5">
                          {canMerge && (
                            <>
                              {!u.mergedIntoId && (
                                <Button type="button" variant="outline" size="sm" className="h-7 px-2 text-xs" onClick={() => setMergeSourceId(u.id)}>
                                  Gộp
                                </Button>
                              )}
                              <Button type="button" variant="outline" size="sm" className="h-7 px-2 text-xs" onClick={() => setMergeHistoryUser(u)}>
                                Lịch sử gộp
                              </Button>
                            </>
                          )}
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setPermissionsModalUser(u)}
                            className="h-7 gap-1 px-2 text-xs text-primary"
                            title="Cấu hình quyền riêng cho người dùng này"
                          >
                            <Key size={12} /> Quyền riêng
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenEdit(u)}
                            className="h-7 gap-1 px-2 text-xs"
                            title="Chỉnh sửa thông tin"
                          >
                            <Edit2 size={12} /> Sửa
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleDeleteUser(u)}
                            className="h-7 px-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
                            title="Khóa tài khoản, giữ lịch sử"
                          >
                            <Trash2 size={12} />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {filteredUsers.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                      Không tìm thấy người dùng phù hợp
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      {/* Add / Edit User Modal */}
      <Modal
        isOpen={isEditModalOpen || isAddModalOpen}
        onClose={() => { setIsEditModalOpen(false); setIsAddModalOpen(false); }}
        title={selectedUser ? `Chỉnh sửa Người dùng: ${selectedUser.name}` : 'Thêm Người dùng Mới'}
        maxWidth="540px"
      >
        <form onSubmit={handleSaveUserForm} className="flex flex-col gap-3.5">
          <div className="space-y-1">
            <Label className="text-xs font-semibold">Họ và tên *</Label>
            <Input
              type="text"
              required
              value={userForm.name}
              onChange={e => setUserForm({ ...userForm, name: e.target.value })}
              placeholder="VD: Nguyễn Văn A"
            />
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-semibold">Email *</Label>
            <Input
              type="email"
              required
              value={userForm.email}
              onChange={e => setUserForm({ ...userForm, email: e.target.value })}
              placeholder="VD: user@dkpharma.vn"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Phòng ban / Phân xưởng gốc</Label>
              <Input
                type="text"
                value={userForm.department}
                onChange={e => setUserForm({ ...userForm, department: e.target.value })}
                placeholder="VD: PX1"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Chức danh / Chuyên môn</Label>
              <Input
                type="text"
                value={userForm.specialty}
                onChange={e => setUserForm({ ...userForm, specialty: e.target.value })}
                placeholder="VD: QĐ / TP"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-semibold">Tất cả bộ phận quản lý / kiêm nhiệm (phân cách bằng dấu phẩy)</Label>
            <Input
              type="text"
              value={userForm.managedDepartments}
              onChange={e => setUserForm({ ...userForm, managedDepartments: e.target.value })}
              placeholder="VD: PX1, PX3 (tự động đồng bộ từ HRM hoặc nhập thêm)"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Vai trò hệ thống</Label>
              <select
                className={selectClassName}
                value={userForm.role}
                onChange={e => setUserForm({ ...userForm, role: e.target.value })}
              >
                <option value="USER">Người dùng (USER)</option>
                <option value="TECHNICIAN">Kỹ thuật viên (TECHNICIAN)</option>
                <option value="MANAGER">Quản lý (MANAGER)</option>
                <option value="ADMIN">Quản trị viên (ADMIN)</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Nhóm quyền RBAC</Label>
              <select
                className={selectClassName}
                value={userForm.roleId}
                onChange={e => setUserForm({ ...userForm, roleId: e.target.value })}
              >
                <option value="">-- Chưa gán nhóm quyền --</option>
                {roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-semibold">Phạm vi dữ liệu riêng (Data Scope Override)</Label>
            <select
              className={selectClassName}
              value={userForm.dataScopeOverride}
              onChange={e => setUserForm({ ...userForm, dataScopeOverride: e.target.value })}
            >
              <option value="">-- Kế thừa từ Nhóm quyền --</option>
              <option value="ALL">Toàn nhà máy (ALL)</option>
              <option value="DEPARTMENT">Theo phòng ban &amp; kiêm nhiệm (DEPARTMENT)</option>
              <option value="OWN">Chỉ việc cá nhân / được giao (OWN)</option>
            </select>
          </div>

          <label className="mt-1 flex cursor-pointer items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={userForm.isActive}
              onChange={e => setUserForm({ ...userForm, isActive: e.target.checked })}
              className="h-4 w-4 accent-primary"
            />
            <span>Tài khoản đang hoạt động (cho phép đăng nhập)</span>
          </label>

          <div className="mt-2 flex justify-end gap-2 border-t border-border pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => { setIsEditModalOpen(false); setIsAddModalOpen(false); }}
            >
              Hủy
            </Button>
            <Button type="submit" className="gap-1.5">
              <Save size={14} /> Lưu người dùng
            </Button>
          </div>
        </form>
      </Modal>

      {/* Merge & Custom Permissions Modals */}
      {mergeSourceId !== null && (
        <UserMergeModal
          users={users}
          initialSourceId={mergeSourceId}
          onClose={() => setMergeSourceId(null)}
          onMerged={result => {
            setMergeSourceId(null);
            setIdentityIssues(null);
            toast.success('Đã gộp tài khoản', `Đã chuyển ${result.totalRecords} bản ghi. Mã thao tác: ${result.auditId}`);
            void loadData();
          }}
        />
      )}
      {mergeHistoryUser && <UserMergeHistoryModal user={mergeHistoryUser} onClose={() => setMergeHistoryUser(null)} />}
      {permissionsModalUser && (
        <UserCustomPermissionsModal
          isOpen={!!permissionsModalUser}
          onClose={() => setPermissionsModalUser(null)}
          user={permissionsModalUser}
          onUpdated={loadData}
        />
      )}
    </div>
  );
};
