import React from 'react';
import { Loader2, Users, Check, Plus, X, Building2 } from 'lucide-react';
import { Modal } from '../../common/Modal';

export const WorkOrderDispatchModals: React.FC<any> = ({
  actionLoading, assignableUsers, assignedExecutorId, assignedExecutorIds = [],
  availableDepartments = [], selectedDepartment = '', handleDepartmentChange,
  classificationNotes, classificationResult, escalateReason, handleAssignExecutorSubmit,
  handleClassifySubmit, handleEscalateSubmit, isAssignExecutorOpen,
  isClassifyOpen, isEscalateOpen, setAssignedExecutorId, setAssignedExecutorIds,
  setClassificationNotes, setClassificationResult, setEscalateReason,
  setIsAssignExecutorOpen, setIsClassifyOpen, setIsEscalateOpen, targetDeptLabel,
}) => {
  const activeDept = selectedDepartment || targetDeptLabel || '';
  const isDeptChanged = Boolean(
    activeDept &&
    targetDeptLabel &&
    activeDept.trim().toLowerCase() !== targetDeptLabel.trim().toLowerCase()
  );

  const currentSelectedIds: string[] = Array.isArray(assignedExecutorIds) && assignedExecutorIds.length > 0
    ? assignedExecutorIds
    : (assignedExecutorId ? [assignedExecutorId] : []);

  const handleToggleUser = (userId: string) => {
    const nextIds = currentSelectedIds.includes(userId)
      ? currentSelectedIds.filter((id) => id !== userId)
      : [...currentSelectedIds, userId];
    if (setAssignedExecutorIds) setAssignedExecutorIds(nextIds);
    if (setAssignedExecutorId) setAssignedExecutorId(nextIds[0] || '');
  };

  return (
    <>
      {/* 4. Modal Yêu cầu hỗ trợ kỹ thuật */}
      {isEscalateOpen && (
        <Modal isOpen={isEscalateOpen} onClose={() => setIsEscalateOpen(false)} title="Yêu cầu hỗ trợ kỹ thuật" maxWidth="480px">
          <form onSubmit={handleEscalateSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Lý do yêu cầu hỗ trợ *</label>
              <textarea
                className="form-input"
                rows={3}
                required
                placeholder="Nhập tình trạng cần hỗ trợ kỹ thuật..."
                value={escalateReason}
                onChange={(e) => setEscalateReason(e.target.value)}
              />
            </div>

            <div className="modal-footer" style={{ padding: '14px 0 0', marginTop: '4px' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setIsEscalateOpen(false)}>Hủy</button>
              <button type="submit" className="btn btn-danger" disabled={actionLoading}>
                {actionLoading ? <Loader2 className="animate-spin" size={15} /> : 'Xác nhận'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* 5. Modal Phân loại phương án xử lý */}
      {isClassifyOpen && (
        <Modal isOpen={isClassifyOpen} onClose={() => setIsClassifyOpen(false)} title="Phân loại xử lý sự cố" maxWidth="500px">
          <form onSubmit={handleClassifySubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Phương án xử lý *</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', padding: '10px 12px', border: classificationResult === 'WORKSHOP_CONTINUE' ? '2px solid #2563eb' : '1px solid var(--border-color)', borderRadius: '8px', backgroundColor: classificationResult === 'WORKSHOP_CONTINUE' ? 'rgba(37, 99, 235, 0.05)' : 'transparent', fontWeight: 600, fontSize: '13.5px' }}>
                  <input
                    type="radio"
                    name="classificationResult"
                    value="WORKSHOP_CONTINUE"
                    checked={classificationResult === 'WORKSHOP_CONTINUE'}
                    onChange={(e) => setClassificationResult(e.target.value)}
                  />
                  <span>Tự xử lý nội bộ tại xưởng</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', padding: '10px 12px', border: classificationResult === 'MAINTENANCE_REQUIRED' ? '2px solid #2563eb' : '1px solid var(--border-color)', borderRadius: '8px', backgroundColor: classificationResult === 'MAINTENANCE_REQUIRED' ? 'rgba(37, 99, 235, 0.05)' : 'transparent', fontWeight: 600, fontSize: '13.5px' }}>
                  <input
                    type="radio"
                    name="classificationResult"
                    value="MAINTENANCE_REQUIRED"
                    checked={classificationResult === 'MAINTENANCE_REQUIRED'}
                    onChange={(e) => setClassificationResult(e.target.value)}
                  />
                  <span>Chuyển Cơ điện / Kỹ thuật hỗ trợ</span>
                </label>
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Ghi chú kỹ thuật</label>
              <textarea
                className="form-input"
                rows={2}
                placeholder="Nhận định sơ bộ..."
                value={classificationNotes}
                onChange={(e) => setClassificationNotes(e.target.value)}
              />
            </div>

            <div className="modal-footer" style={{ padding: '14px 0 0', marginTop: '4px' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setIsClassifyOpen(false)}>Hủy</button>
              <button type="submit" className="btn btn-primary" disabled={actionLoading || !classificationResult}>
                {actionLoading ? <Loader2 className="animate-spin" size={15} /> : 'Xác nhận'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* 6. Modal Phân công / Đổi bộ phận & nhân sự phụ trách */}
      {isAssignExecutorOpen && (
        <Modal
          isOpen={isAssignExecutorOpen}
          onClose={() => setIsAssignExecutorOpen(false)}
          title="Phân công nhân sự"
          maxWidth="560px"
        >
          <form onSubmit={handleAssignExecutorSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <label className="form-label" style={{ marginBottom: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Building2 size={15} color="#2563eb" /> Bộ phận phụ trách *
                </label>
                {isDeptChanged && targetDeptLabel && (
                  <span style={{ fontSize: '12px', color: '#2563eb', fontWeight: 600 }}>
                    {targetDeptLabel} → {activeDept}
                  </span>
                )}
              </div>

              <select
                className="form-select"
                value={activeDept}
                onChange={(e) => handleDepartmentChange && handleDepartmentChange(e.target.value)}
                style={{ fontWeight: 600 }}
              >
                {availableDepartments.map((dept: string) => (
                  <option key={dept} value={dept}>{dept}</option>
                ))}
                {availableDepartments.length === 0 && activeDept && (
                  <option value={activeDept}>{activeDept}</option>
                )}
              </select>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <label className="form-label" style={{ marginBottom: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Users size={15} color="#2563eb" /> Nhân sự thực hiện {!isDeptChanged && '*'}
                </label>
                {currentSelectedIds.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ padding: '2px 8px', fontSize: '11px' }}
                    onClick={() => {
                      if (setAssignedExecutorIds) setAssignedExecutorIds([]);
                      if (setAssignedExecutorId) setAssignedExecutorId('');
                    }}
                  >
                    Bỏ chọn ({currentSelectedIds.length})
                  </button>
                )}
              </div>

              {currentSelectedIds.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '8px' }}>
                  {currentSelectedIds.map((userId) => {
                    const u = assignableUsers.find((t: any) => t.id === userId);
                    return (
                      <span
                        key={userId}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '3px 8px',
                          borderRadius: '6px',
                          fontSize: '12px',
                          backgroundColor: '#eff6ff',
                          color: '#1d4ed8',
                          border: '1px solid #bfdbfe',
                          fontWeight: 600,
                        }}
                      >
                        {u ? u.name : userId}
                        <button
                          type="button"
                          onClick={() => handleToggleUser(userId)}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex', color: '#1d4ed8' }}
                        >
                          <X size={13} />
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}

              {assignableUsers.length > 0 ? (
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '6px',
                    maxHeight: '180px',
                    overflowY: 'auto',
                    padding: '8px',
                    backgroundColor: '#f8fafc',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                  }}
                >
                  {assignableUsers.map((t: any) => {
                    const isSelected = currentSelectedIds.includes(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handleToggleUser(t.id)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '6px 10px',
                          borderRadius: '6px',
                          fontSize: '12.5px',
                          fontWeight: 600,
                          cursor: 'pointer',
                          border: isSelected ? '1px solid #2563eb' : '1px solid #cbd5e1',
                          backgroundColor: isSelected ? '#eff6ff' : '#ffffff',
                          color: isSelected ? '#1d4ed8' : '#334155',
                        }}
                      >
                        {isSelected ? <Check size={13} color="#2563eb" /> : <Plus size={13} color="#94a3b8" />}
                        <span>{t.name}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div style={{ fontSize: '12.5px', color: '#b45309', padding: '8px 10px', backgroundColor: '#fffbeb', borderRadius: '6px', border: '1px solid #fef3c7' }}>
                  Chưa có nhân sự thuộc "{activeDept}".
                </div>
              )}
            </div>

            <div className="modal-footer" style={{ padding: '14px 0 0', marginTop: '4px' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setIsAssignExecutorOpen(false)}>Hủy</button>
              <button type="submit" className="btn btn-primary" disabled={actionLoading || (currentSelectedIds.length === 0 && !isDeptChanged)}>
                {actionLoading ? <Loader2 className="animate-spin" size={15} /> : 'Xác nhận'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
};
