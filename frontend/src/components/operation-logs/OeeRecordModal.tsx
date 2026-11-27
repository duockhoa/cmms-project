import React from 'react';
import { Search, X } from 'lucide-react';
import { Modal } from '../common/Modal';
import { OeeShiftInputForm } from './OeeShiftInputForm';

interface OeeRecordModalProps {
  isOpen: boolean;
  onClose: () => void;
  searchContainerRef: React.RefObject<HTMLDivElement>;
  equipmentSearchQuery: string;
  setEquipmentSearchQuery: (q: string) => void;
  isEquipmentDropdownOpen: boolean;
  setIsEquipmentDropdownOpen: (open: boolean) => void;
  selectedEquipmentForOee: any;
  setSelectedEquipmentForOee: (eq: any) => void;
  filteredModalEquipments: any[];
  onSuccess: () => void;
}

export const OeeRecordModal: React.FC<OeeRecordModalProps> = ({
  isOpen,
  onClose,
  searchContainerRef,
  equipmentSearchQuery,
  setEquipmentSearchQuery,
  isEquipmentDropdownOpen,
  setIsEquipmentDropdownOpen,
  selectedEquipmentForOee,
  setSelectedEquipmentForOee,
  filteredModalEquipments,
  onSuccess,
}) => {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Ghi nhận OEE theo ca" maxWidth="860px">
      <div ref={searchContainerRef} style={{ marginBottom: '16px', position: 'relative' }}>
        <label style={{ display: 'block', fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
          Chọn thiết bị ghi nhận OEE *
        </label>

        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <Search
            size={15}
            style={{
              position: 'absolute',
              left: '12px',
              color: 'var(--text-secondary)',
              pointerEvents: 'none',
            }}
          />
          <input
            type="text"
            className="form-input"
            placeholder="Tìm theo mã máy (VD: TBSX 607), tên thiết bị hoặc phân xưởng..."
            value={equipmentSearchQuery}
            onChange={(e) => {
              setEquipmentSearchQuery(e.target.value);
              setIsEquipmentDropdownOpen(true);
            }}
            onFocus={() => setIsEquipmentDropdownOpen(true)}
            style={{
              width: '100%',
              paddingLeft: '34px',
              paddingRight: equipmentSearchQuery ? '32px' : '12px',
              fontWeight: selectedEquipmentForOee ? 600 : 400,
            }}
          />
          {equipmentSearchQuery && (
            <button
              type="button"
              aria-label="Xóa tìm kiếm thiết bị"
              onClick={() => {
                setEquipmentSearchQuery('');
                setSelectedEquipmentForOee(null);
                setIsEquipmentDropdownOpen(true);
              }}
              style={{
                position: 'absolute',
                right: '10px',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: 'var(--text-muted)',
                display: 'flex',
                alignItems: 'center',
                padding: 0,
              }}
              title="Xóa để tìm máy khác"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {isEquipmentDropdownOpen && (
          <div
            style={{
              position: 'absolute',
              top: '100%',
              left: 0,
              right: 0,
              zIndex: 1200,
              marginTop: '4px',
              maxHeight: '260px',
              overflowY: 'auto',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-light)',
              borderRadius: '8px',
              boxShadow: 'var(--shadow-lg)',
            }}
          >
            {filteredModalEquipments.length === 0 ? (
              <div style={{ padding: '12px 14px', fontSize: '12.5px', color: 'var(--text-secondary)', textAlign: 'center' }}>
                Không tìm thấy thiết bị phù hợp với "{equipmentSearchQuery}"
              </div>
            ) : (
              filteredModalEquipments.map((eq) => {
                const isSelected = selectedEquipmentForOee?.id === eq.id;
                return (
                  <div
                    key={eq.id}
                    onClick={() => {
                      setSelectedEquipmentForOee(eq);
                      setEquipmentSearchQuery(`${eq.code} — ${eq.name}`);
                      setIsEquipmentDropdownOpen(false);
                    }}
                    className="action-menu-item"
                    style={{
                      justifyContent: 'space-between',
                      backgroundColor: isSelected ? 'var(--info-bg)' : undefined,
                      borderBottom: '1px solid var(--border-color)',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontWeight: 700, fontSize: '13px', color: 'var(--accent-blue)' }}>
                          {eq.code}
                        </span>
                        {eq.oldCode && (
                          <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                            ({eq.oldCode})
                          </span>
                        )}
                        <span style={{ fontWeight: 600, fontSize: '12.5px', color: 'var(--text-primary)' }}>
                          {eq.name}
                        </span>
                        {eq.isCritical && (
                          <span
                            style={{
                              fontSize: '10px',
                              fontWeight: 700,
                              padding: '1px 6px',
                              borderRadius: '999px',
                              backgroundColor: 'var(--warning-bg)',
                              color: 'var(--warning)',
                            }}
                          >
                            ★ Trọng yếu
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                        {eq.department ? `Bộ phận: ${eq.department}` : ''}
                        {eq.location ? ` • Khu vực: ${eq.location}` : ''}
                      </div>
                    </div>
                    {isSelected && (
                      <span style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--accent-blue)' }}>Đang chọn</span>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {selectedEquipmentForOee ? (
        <OeeShiftInputForm
          equipment={selectedEquipmentForOee}
          recordedVia="WEB_APP"
          onSuccess={onSuccess}
          onCancel={onClose}
        />
      ) : (
        <div
          style={{
            padding: '36px 20px',
            textAlign: 'center',
            backgroundColor: 'var(--bg-primary)',
            borderRadius: '8px',
            border: '1px dashed var(--border-light)',
            color: 'var(--text-secondary)',
            fontSize: '13px',
          }}
        >
          Vui lòng tìm kiếm và chọn thiết bị ở ô trên để nhập dữ liệu OEE.
        </div>
      )}
    </Modal>
  );
};
