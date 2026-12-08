import React from 'react';
import { Save, Search } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';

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
      <div className="space-y-3.5">
        <div className="relative">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Tìm mã máy, tên máy hoặc bộ phận..."
            value={configSearch}
            onChange={(e) => setConfigSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        {speedConfigEquipmentId && (
          <div className="space-y-2 rounded-lg border border-border bg-muted/30 p-3">
            <strong className="text-sm text-foreground">
              Định mức nhóm sản phẩm — {allEquipments.find((eq) => eq.id === speedConfigEquipmentId)?.code}
            </strong>
            {speedConfigRows.map((row, index) => (
              <div key={index} className="flex items-center gap-2">
                <Input
                  aria-label="Tên nhóm sản phẩm"
                  placeholder="Nhóm sản phẩm"
                  value={row.productGroup}
                  onChange={(e) =>
                    setSpeedConfigRows((rows) =>
                      rows.map((r, i) => (i === index ? { ...r, productGroup: e.target.value } : r))
                    )
                  }
                />
                <Input
                  type="number"
                  min="0.01"
                  step="any"
                  aria-label="Tốc độ theo giờ"
                  placeholder="SP/giờ"
                  className="w-36"
                  value={row.speedPerHour}
                  onChange={(e) =>
                    setSpeedConfigRows((rows) =>
                      rows.map((r, i) => (i === index ? { ...r, speedPerHour: e.target.value } : r))
                    )
                  }
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSpeedConfigRows((rows) => rows.filter((_, i) => i !== index))}
                >
                  Xóa
                </Button>
              </div>
            ))}
            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSpeedConfigRows((rows) => [...rows, { productGroup: '', speedPerHour: '' }])}
              >
                Thêm nhóm
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={savingConfigId === speedConfigEquipmentId}
                onClick={saveProductSpeeds}
              >
                Lưu nhóm
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => setSpeedConfigEquipmentId('')}>
                Đóng
              </Button>
            </div>
          </div>
        )}

        <div className="max-h-[60vh] overflow-auto rounded-lg border border-border">
          <Table className="text-xs">
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead className="text-center">Trọng yếu</TableHead>
                <TableHead>Thiết bị</TableHead>
                <TableHead>Bộ phận</TableHead>
                <TableHead>Công suất (/giờ)</TableHead>
                <TableHead>Đơn vị</TableHead>
                <TableHead>Ca chuẩn (Phút)</TableHead>
                <TableHead>Mục tiêu (%)</TableHead>
                <TableHead className="text-right">Lưu</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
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
                    <TableRow key={eq.id} className={cfg.isCritical ? 'bg-amber-500/10' : undefined}>
                      <TableCell className="text-center">
                        <input
                          type="checkbox"
                          aria-label={`Đánh dấu trọng yếu ${eq.code}`}
                          checked={cfg.isCritical}
                          onChange={(e) => updateField('isCritical', e.target.checked)}
                          className="h-4 w-4 cursor-pointer accent-primary"
                        />
                      </TableCell>
                      <TableCell>
                        <div className="font-semibold text-foreground">
                          {eq.code} — {eq.name}
                        </div>
                        <div className="mb-1 text-[11px] text-muted-foreground">{eq.category}</div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={loadingSpeedConfigs}
                          onClick={() => openProductSpeeds(eq.id)}
                          className="h-6 px-2 text-[11px]"
                        >
                          Định mức nhóm SP
                        </Button>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{eq.department || eq.location}</TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          value={cfg.standardSpeedPerHour}
                          onChange={(e) => updateField('standardSpeedPerHour', e.target.value)}
                          className="h-8 w-24 text-xs"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="text"
                          value={cfg.outputUnit}
                          onChange={(e) => updateField('outputUnit', e.target.value)}
                          className="h-8 w-24 text-xs"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          value={cfg.plannedShiftMinutes}
                          onChange={(e) => updateField('plannedShiftMinutes', e.target.value)}
                          className="h-8 w-20 text-xs"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          value={cfg.oeeTarget}
                          onChange={(e) => updateField('oeeTarget', e.target.value)}
                          className="h-8 w-20 text-xs"
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          size="sm"
                          aria-label={`Lưu cấu hình ${eq.code}`}
                          disabled={savingConfigId === eq.id}
                          onClick={() => handleSaveEquipmentConfig(eq.id)}
                          className="h-8 px-2.5"
                        >
                          {savingConfigId === eq.id ? '...' : <Save size={14} />}
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
            </TableBody>
          </Table>
        </div>
      </div>
    </Modal>
  );
};
