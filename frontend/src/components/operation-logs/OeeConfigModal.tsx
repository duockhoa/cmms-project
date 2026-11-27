import React from 'react';
import { Save, Search } from 'lucide-react';
import { Modal } from '../common/Modal';

interface OeeConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  configSearch: string;
  setConfigSearch: (val: string) => void;
  speedConfigEquipmentId: string;
  setSpeedConfigEquipmentId: (id: string) => void;
  speedConfigRows: Array<{ productGroup: string; speedPerHour: string }>;
  setSpeedConfigRows: React.Dispatch<React.SetStateAction<Array<{ productGroup: string; speedPerHour: string }>>>;
  savingConfigId: string | null;
  saveProductSpeeds: () => void;
  allEquipments: any[];
  editingConfigs: Record<string, any>;
  setEditingConfigs: React.Dispatch<React.SetStateAction<Record<string, any>>>;
  loadingSpeedConfigs: boolean;
  openProductSpeeds: (equipmentId: string) => void;
  handleSaveEquipmentConfig: (equipmentId: string) => void;
}

export const OeeConfigModal: React.FC<OeeConfigModalProps> = ({
  isOpen,
  onClose,
  configSearch,
  setConfigSearch,
  speedConfigEquipmentId,
  setSpeedConfigEquipmentId,
  speedConfigRows,
  setSpeedConfigRows,
  savingConfigId,
  saveProductSpeeds,
  allEquipments,
  editingConfigs,
  setEditingConfigs,
  loadingSpeedConfigs,
  openProductSpeeds,
  handleSaveEquipmentConfig,
}) => {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Thiết lập định mức OEE thiết bị" maxWidth="920px">
      <div style={{ marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '10px' }}>
        <Search size={16} color="var(--text-secondary)" />
        <input
          type="text"
          className="form-input"
          placeholder="Tìm mã máy, tên máy hoặc bộ phận..."
          value={configSearch}
          onChange={(e) => setConfigSearch(e.target.value)}
          style={{ width: '100%' }}
        />
      </div>

      {speedConfigEquipmentId && (
        <div style={{ padding: '12px', marginBottom: '12px', background: 'var(--bg-primary)', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
          <strong>Định mức nhóm sản phẩm — {allEquipments.find((eq) => eq.id === speedConfigEquipmentId)?.code}</strong>
          {speedConfigRows.map((row, index) => (
            <div key={index} style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
              <input
                className="form-input"
                aria-label="Tên nhóm sản phẩm"
                placeholder="Nhóm sản phẩm"
                value={row.productGroup}
                onChange={(e) =>
                  setSpeedConfigRows((rows) =>
                    rows.map((r, i) => (i === index ? { ...r, productGroup: e.target.value } : r))
                  )
                }
              />
              <input
                className="form-input"
                type="number"
                min="0.01"
                step="any"
                aria-label="Tốc độ theo giờ"
                placeholder="SP/giờ"
                value={row.speedPerHour}
                onChange={(e) =>
                  setSpeedConfigRows((rows) =>
                    rows.map((r, i) => (i === index ? { ...r, speedPerHour: e.target.value } : r))
                  )
                }
              />
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSpeedConfigRows((rows) => rows.filter((_, i) => i !== index))}
              >
                Xóa
              </button>
            </div>
          ))}
          <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setSpeedConfigRows((rows) => [...rows, { productGroup: '', speedPerHour: '' }])}
            >
              Thêm nhóm
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={savingConfigId === speedConfigEquipmentId}
              onClick={saveProductSpeeds}
            >
              Lưu nhóm
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setSpeedConfigEquipmentId('')}>
              Đóng
            </button>
          </div>
        </div>
      )}

      <div style={{ overflowX: 'auto', maxHeight: '60vh' }}>
        <table className="table" style={{ width: '100%', fontSize: '12.5px' }}>
          <thead>
            <tr>
              <th>Trọng yếu</th>
              <th>Thiết bị</th>
              <th>Bộ phận</th>
              <th>Công suất (/giờ)</th>
              <th>Đơn vị</th>
              <th>Ca chuẩn (Phút)</th>
              <th>Mục tiêu (%)</th>
              <th style={{ textAlign: 'right' }}>Lưu</th>
            </tr>
          </thead>
          <tbody>
            {allEquipments
              .filter((eq) => {
                if (!configSearch.trim()) return true;
                const q = configSearch.toLowerCase();
                return (
                  eq.code?.toLowerCase().includes(q) ||
                  eq.oldCode?.toLowerCase().includes(q) ||
                  eq.name?.toLowerCase().includes(q) ||
                  eq.department?.toLowerCase().includes(q)
                );
              })
              .slice(0, 50)
              .map((eq) => {
                const cfg = editingConfigs[eq.id] || {
                  isCritical: Boolean(eq.isCritical),
                  standardSpeedPerHour: String(eq.standardSpeedPerHour || 2400),
                  outputUnit: eq.outputUnit || 'Đơn vị',
                  plannedShiftMinutes: String(eq.plannedShiftMinutes || 480),
                  oeeTarget: String(eq.oeeTarget || 85),
                };

                const updateField = (field: string, value: any) => {
                  setEditingConfigs((prev) => ({
                    ...prev,
                    [eq.id]: {
                      ...cfg,
                      [field]: value,
                    },
                  }));
                };

                return (
                  <tr key={eq.id} style={{ backgroundColor: cfg.isCritical ? 'var(--warning-bg)' : undefined }}>
                    <td style={{ textAlign: 'center' }}>
                      <input
                        type="checkbox"
                        aria-label={`Đánh dấu trọng yếu ${eq.code}`}
                        checked={cfg.isCritical}
                        onChange={(e) => updateField('isCritical', e.target.checked)}
                        style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                      />
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                        {eq.code} — {eq.name}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{eq.category}</div>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={loadingSpeedConfigs}
                        onClick={() => openProductSpeeds(eq.id)}
                        style={{ padding: '3px 6px', fontSize: '11px' }}
                      >
                        Định mức nhóm SP
                      </button>
                    </td>
                    <td>{eq.department || eq.location}</td>
                    <td>
                      <input
                        type="number"
                        className="form-input"
                        value={cfg.standardSpeedPerHour}
                        onChange={(e) => updateField('standardSpeedPerHour', e.target.value)}
                        style={{ width: '110px', padding: '4px 8px' }}
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        className="form-input"
                        value={cfg.outputUnit}
                        onChange={(e) => updateField('outputUnit', e.target.value)}
                        style={{ width: '90px', padding: '4px 8px' }}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        className="form-input"
                        value={cfg.plannedShiftMinutes}
                        onChange={(e) => updateField('plannedShiftMinutes', e.target.value)}
                        style={{ width: '80px', padding: '4px 8px' }}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        className="form-input"
                        value={cfg.oeeTarget}
                        onChange={(e) => updateField('oeeTarget', e.target.value)}
                        style={{ width: '75px', padding: '4px 8px' }}
                      />
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className="btn btn-primary"
                        aria-label={`Lưu cấu hình ${eq.code}`}
                        disabled={savingConfigId === eq.id}
                        onClick={() => handleSaveEquipmentConfig(eq.id)}
                        style={{ padding: '5px 10px', fontSize: '11.5px' }}
                      >
                        {savingConfigId === eq.id ? '...' : <Save size={14} />}
                      </button>
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
    </Modal>
  );
};
