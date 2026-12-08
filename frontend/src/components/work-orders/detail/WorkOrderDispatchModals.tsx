import React, { useMemo, useState } from 'react';
import { Loader2, Users, Check, Plus, X, Building2, Search } from 'lucide-react';
import { Modal } from '../../common/Modal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const normalizeVi = (value?: string | null) =>
  (value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();

export const WorkOrderDispatchModals: React.FC<any> = ({
  actionLoading,
  assignableUsers,
  assignedExecutorId,
  assignedExecutorIds = [],
  availableDepartments = [],
  selectedDepartment = '',
  handleDepartmentChange,
  classificationNotes,
  classificationResult,
  escalateReason,
  handleAssignExecutorSubmit,
  handleClassifySubmit,
  handleEscalateSubmit,
  isAssignExecutorOpen,
  isClassifyOpen,
  isEscalateOpen,
  setAssignedExecutorId,
  setAssignedExecutorIds,
  setClassificationNotes,
  setClassificationResult,
  setEscalateReason,
  setIsAssignExecutorOpen,
  setIsClassifyOpen,
  setIsEscalateOpen,
  targetDeptLabel,
}) => {
  const [userSearch, setUserSearch] = useState('');

  const activeDept = selectedDepartment || targetDeptLabel || '';
  const isDeptChanged = Boolean(
    activeDept &&
    targetDeptLabel &&
    activeDept.trim().toLowerCase() !== targetDeptLabel.trim().toLowerCase()
  );

  const filteredAssignableUsers = useMemo(() => {
    const q = normalizeVi(userSearch);
    const list = Array.isArray(assignableUsers) ? assignableUsers : [];
    if (!q) return list;
    return list.filter((t: any) =>
      normalizeVi([t.name, t.department, t.specialty, t.employeeCode, t.email].filter(Boolean).join(' ')).includes(q),
    );
  }, [assignableUsers, userSearch]);

  const currentSelectedIds: string[] =
    Array.isArray(assignedExecutorIds) && assignedExecutorIds.length > 0
      ? assignedExecutorIds
      : assignedExecutorId
        ? [assignedExecutorId]
        : [];

  const handleToggleUser = (userId: string) => {
    const nextIds = currentSelectedIds.includes(userId)
      ? currentSelectedIds.filter((id) => id !== userId)
      : [...currentSelectedIds, userId];
    if (setAssignedExecutorIds) setAssignedExecutorIds(nextIds);
    if (setAssignedExecutorId) setAssignedExecutorId(nextIds[0] || '');
  };

  return (
    <>
      {/* Yêu cầu hỗ trợ kỹ thuật */}
      {isEscalateOpen && (
        <Modal
          isOpen={isEscalateOpen}
          onClose={() => setIsEscalateOpen(false)}
          title="Yêu cầu hỗ trợ kỹ thuật"
          maxWidth="480px"
        >
          <form onSubmit={handleEscalateSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Lý do yêu cầu hỗ trợ <span className="text-destructive">*</span></Label>
              <Textarea
                rows={3}
                required
                placeholder="Nhập tình trạng cần hỗ trợ kỹ thuật..."
                value={escalateReason}
                onChange={(e) => setEscalateReason(e.target.value)}
              />
            </div>

            <div className="modal-footer pt-2">
              <Button type="button" variant="outline" onClick={() => setIsEscalateOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" variant="destructive" disabled={actionLoading}>
                {actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Xác nhận'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Phân loại phương án xử lý */}
      {isClassifyOpen && (
        <Modal
          isOpen={isClassifyOpen}
          onClose={() => setIsClassifyOpen(false)}
          title="Phân loại xử lý sự cố"
          maxWidth="500px"
        >
          <form onSubmit={handleClassifySubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>Phương án xử lý <span className="text-destructive">*</span></Label>
              <div className="space-y-2">
                {[
                  { value: 'WORKSHOP_CONTINUE', label: 'Tự xử lý nội bộ tại xưởng' },
                  { value: 'MAINTENANCE_REQUIRED', label: 'Chuyển Cơ điện / Kỹ thuật hỗ trợ' },
                ].map((opt) => (
                  <label
                    key={opt.value}
                    className={cn(
                      'flex cursor-pointer items-center gap-2.5 rounded-lg border p-3 text-sm font-medium transition-colors',
                      classificationResult === opt.value
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border bg-card text-foreground hover:bg-accent'
                    )}
                  >
                    <input
                      type="radio"
                      name="classificationResult"
                      value={opt.value}
                      checked={classificationResult === opt.value}
                      onChange={(e) => setClassificationResult(e.target.value)}
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Ghi chú kỹ thuật</Label>
              <Textarea
                rows={2}
                placeholder="Nhận định sơ bộ..."
                value={classificationNotes}
                onChange={(e) => setClassificationNotes(e.target.value)}
              />
            </div>

            <div className="modal-footer pt-2">
              <Button type="button" variant="outline" onClick={() => setIsClassifyOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={actionLoading || !classificationResult}>
                {actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Xác nhận'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Phân công / Đổi bộ phận & nhân sự phụ trách */}
      {isAssignExecutorOpen && (
        <Modal
          isOpen={isAssignExecutorOpen}
          onClose={() => setIsAssignExecutorOpen(false)}
          title="Phân công nhân sự"
          maxWidth="560px"
        >
          <form onSubmit={handleAssignExecutorSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="flex items-center gap-1.5">
                  <Building2 className="h-4 w-4 text-primary" /> Bộ phận phụ trách <span className="text-destructive">*</span>
                </Label>
                {isDeptChanged && targetDeptLabel && (
                  <span className="text-xs font-semibold text-primary">
                    {targetDeptLabel} → {activeDept}
                  </span>
                )}
              </div>

              <select
                className="form-select font-medium"
                value={activeDept}
                onChange={(e) => handleDepartmentChange && handleDepartmentChange(e.target.value)}
              >
                {availableDepartments.map((dept: string) => (
                  <option key={dept} value={dept}>{dept}</option>
                ))}
                {availableDepartments.length === 0 && activeDept && (
                  <option value={activeDept}>{activeDept}</option>
                )}
              </select>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-primary" /> Nhân sự thực hiện {!isDeptChanged && <span className="text-destructive">*</span>}
                </Label>
                {currentSelectedIds.length > 0 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 px-2 text-xs"
                    onClick={() => {
                      if (setAssignedExecutorIds) setAssignedExecutorIds([]);
                      if (setAssignedExecutorId) setAssignedExecutorId('');
                    }}
                  >
                    Bỏ chọn ({currentSelectedIds.length})
                  </Button>
                )}
              </div>

              {currentSelectedIds.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {currentSelectedIds.map((userId) => {
                    const u = assignableUsers.find((t: any) => t.id === userId);
                    return (
                      <Badge key={userId} variant="info" className="gap-1 pr-1">
                        {u ? u.name : userId}
                        <button
                          type="button"
                          onClick={() => handleToggleUser(userId)}
                          className="rounded-sm hover:bg-primary/20 p-0.5"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    );
                  })}
                </div>
              )}

              {assignableUsers.length > 0 ? (
                <div className="space-y-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      type="text"
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Tìm theo tên, chuyên môn..."
                      className="h-8 bg-card pl-8 pr-7 text-xs"
                    />
                    {userSearch && (
                      <button
                        type="button"
                        onClick={() => setUserSearch('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
                        title="Xóa từ khóa"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>

                  <div className="flex max-h-44 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-border bg-muted/30 p-2.5">
                    {filteredAssignableUsers.length > 0 ? (
                      filteredAssignableUsers.map((t: any) => {
                        const isSelected = currentSelectedIds.includes(t.id);
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => handleToggleUser(t.id)}
                            className={cn(
                              'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors',
                              isSelected
                                ? 'border-primary bg-primary/10 text-primary'
                                : 'border-border bg-card text-foreground hover:bg-accent'
                            )}
                          >
                            {isSelected ? <Check className="h-3 w-3 text-primary" /> : <Plus className="h-3 w-3 text-muted-foreground" />}
                            <span>{t.name}</span>
                            {t.specialty && <span className="text-[10px] text-muted-foreground">({t.specialty})</span>}
                          </button>
                        );
                      })
                    ) : (
                      <span className="text-xs italic text-muted-foreground">
                        Không tìm thấy nhân sự phù hợp &quot;{userSearch}&quot;.
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-400">
                  Chưa có nhân sự thuộc "{activeDept}".
                </div>
              )}
            </div>

            <div className="modal-footer pt-2">
              <Button type="button" variant="outline" onClick={() => setIsAssignExecutorOpen(false)}>
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={actionLoading || (currentSelectedIds.length === 0 && !isDeptChanged)}
              >
                {actionLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Xác nhận'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
};
