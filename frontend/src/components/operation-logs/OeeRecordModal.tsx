import React from 'react';
import { Search, X } from 'lucide-react';
import { Modal } from '../common/Modal';
import { OeeShiftInputForm } from './OeeShiftInputForm';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Badge } from '../ui/badge';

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
      <div ref={searchContainerRef} className="relative mb-4 space-y-1.5">
        <Label className="text-xs font-semibold">Chọn thiết bị ghi nhận OEE *</Label>

        <div className="relative flex items-center">
          <Search size={15} className="pointer-events-none absolute left-3 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Tìm theo mã máy (VD: TBSX 607), tên thiết bị hoặc phân xưởng..."
            value={equipmentSearchQuery}
            onChange={(e) => {
              setEquipmentSearchQuery(e.target.value);
              setIsEquipmentDropdownOpen(true);
            }}
            onFocus={() => setIsEquipmentDropdownOpen(true)}
            className={`pl-9 ${equipmentSearchQuery ? 'pr-8' : ''} ${selectedEquipmentForOee ? 'font-semibold' : ''}`}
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
              className="absolute right-2.5 flex cursor-pointer items-center border-0 bg-transparent p-0 text-muted-foreground hover:text-foreground"
              title="Xóa để tìm máy khác"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {isEquipmentDropdownOpen && (
          <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-[260px] overflow-y-auto rounded-lg border border-border bg-card shadow-lg">
            {filteredModalEquipments.length === 0 ? (
              <div className="p-3.5 text-center text-xs text-muted-foreground">
                Không tìm thấy thiết bị phù hợp với &quot;{equipmentSearchQuery}&quot;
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
                    className={`flex cursor-pointer items-center justify-between border-b border-border px-3 py-2.5 text-xs transition-colors last:border-b-0 hover:bg-muted/50 ${
                      isSelected ? 'bg-primary/10' : ''
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-primary">{eq.code}</span>
                        {eq.oldCode && (
                          <span className="text-[11.5px] text-muted-foreground">({eq.oldCode})</span>
                        )}
                        <span className="font-semibold text-foreground">{eq.name}</span>
                        {eq.isCritical && (
                          <Badge variant="outline" className="border-amber-300 bg-amber-500/10 px-1.5 py-0 text-[10px] font-bold text-amber-700 dark:border-amber-800 dark:text-amber-400">
                            ★ Trọng yếu
                          </Badge>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] text-muted-foreground">
                        {eq.department ? `Bộ phận: ${eq.department}` : ''}
                        {eq.location ? ` • Khu vực: ${eq.location}` : ''}
                      </div>
                    </div>
                    {isSelected && (
                      <span className="text-[11.5px] font-bold text-primary">Đang chọn</span>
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
        <div className="rounded-lg border border-dashed border-border bg-muted/30 px-5 py-9 text-center text-xs text-muted-foreground">
          Vui lòng tìm kiếm và chọn thiết bị ở ô trên để nhập dữ liệu OEE.
        </div>
      )}
    </Modal>
  );
};
