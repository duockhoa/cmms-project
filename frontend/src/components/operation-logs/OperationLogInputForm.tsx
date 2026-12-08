import React from 'react';
import {
  ClipboardCheck, CheckCircle2, AlertTriangle,
  MapPin, Clock, RefreshCw, Sliders, ShieldAlert,
  ShieldCheck, ArrowUpDown, Save
} from 'lucide-react';
import { PageHeader } from '../common';
import { EquipmentParam, checkSpecStatus } from '../../hooks/useOperationLogForm';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';
import { Badge } from '../ui/badge';
import { Card } from '../ui/card';

interface OperationLogInputFormProps {
  equipment: any;
  parameters: EquipmentParam[];
  verifiedTime: string;
  formData: Record<string, string>;
  notes: string;
  setNotes: (notes: string) => void;
  outlierCount: number;
  submitting: boolean;
  handleInputChange: (paramId: string, value: string) => void;
  onFinish: (e: React.FormEvent) => void;
  onCancel: () => void;
  canReorder?: boolean;
  isReorderMode?: boolean;
  setIsReorderMode?: (val: boolean) => void;
  savingOrder?: boolean;
  moveParamUp?: (index: number) => void;
  moveParamDown?: (index: number) => void;
  saveParamOrder?: () => Promise<void>;
  cancelReorder?: () => void;
}

export const OperationLogInputForm: React.FC<OperationLogInputFormProps> = ({
  equipment,
  parameters,
  verifiedTime,
  formData,
  notes,
  setNotes,
  outlierCount,
  submitting,
  handleInputChange,
  onFinish,
  onCancel,
  canReorder = false,
  isReorderMode = false,
  setIsReorderMode,
  savingOrder = false,
  moveParamUp,
  moveParamDown,
  saveParamOrder,
  cancelReorder,
}) => {
  return (
    <Card className="p-6 sm:p-7">
      {/* Banner đã xác thực vị trí QR thành công */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-300/60 bg-emerald-500/10 px-3.5 py-2.5 text-emerald-700 dark:border-emerald-800 dark:text-emerald-400">
        <div className="flex items-center gap-2 text-xs font-bold">
          <ShieldCheck size={18} />
          <span>Đã xác thực vị trí có mặt tại thiết bị qua mã QR</span>
        </div>
        <div className="flex items-center gap-1 text-[11.5px]">
          <Clock size={12} /> {verifiedTime ? `${new Date(verifiedTime).toLocaleTimeString('vi-VN')} ${new Date(verifiedTime).toLocaleDateString('vi-VN')}` : 'Vừa xong'}
        </div>
      </div>

      {/* Title Header */}
      <PageHeader
        title="Ghi nhận Thông số Vận hành"
        subtitle={`Thời điểm ghi nhận: ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - ${new Date().toLocaleDateString('vi-VN')}`}
        badge={(
          <div className="flex items-center gap-2">
            <ClipboardCheck size={22} className="text-primary" />
            {parameters.length > 0 && (
              <Badge variant="outline" className="gap-1 border-primary/30 bg-primary/10 text-primary">
                <Sliders size={12} /> {parameters.length} thông số
              </Badge>
            )}
          </div>
        )}
      />

      {/* Equipment Badge Summary */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-2.5 rounded-lg border border-border bg-muted/40 px-4 py-3">
        <div>
          <div className="flex items-center gap-2">
            <Badge className="px-2 py-0.5 text-[11px] font-bold">{equipment.code}</Badge>
            <span className="text-sm font-bold text-foreground">{equipment.name}</span>
          </div>
          <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
            <MapPin size={12} /> {equipment.location || 'Chưa định vị'} • Loại: {equipment.category || 'N/A'}
          </div>
        </div>

        <div className="text-right">
          <span className="text-[11.5px] text-muted-foreground">Quy trình ca:</span>
          <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">Đang hoạt động</div>
        </div>
      </div>

      {/* Real-time Outlier Alert Banner */}
      {outlierCount > 0 && (
        <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive">
          <ShieldAlert size={18} className="mt-0.5 shrink-0" />
          <div>
            <strong>Cảnh báo thông số vượt ngưỡng:</strong> Đang có <strong>{outlierCount}</strong> chỉ số nằm ngoài khoảng tiêu chuẩn an toàn. Vui lòng kiểm tra lại thiết bị hoặc nhập giải trình vào phần ghi chú.
          </div>
        </div>
      )}

      {/* Form Inputs Grid */}
      {parameters.length === 0 ? (
        <div className="py-8 text-center text-xs text-muted-foreground">
          Thiết bị này chưa được cấu hình thông số vận hành nào. Vui lòng vào <strong>Cài đặt &rarr; Thiết lập thông số máy</strong> để chỉ định các chỉ tiêu cần theo dõi.
        </div>
      ) : (
        <form onSubmit={onFinish} className="space-y-5">
          {/* Parameter Reorder Toolbar (RBAC) */}
          {canReorder && parameters.length > 1 && (
            <div
              className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 ${
                isReorderMode
                  ? 'border-dashed border-primary bg-primary/10'
                  : 'border-border bg-muted/40'
              }`}
            >
              <div className={`text-xs ${isReorderMode ? 'font-semibold text-primary' : 'text-muted-foreground'}`}>
                {isReorderMode ? (
                  <span className="inline-flex items-center gap-1.5">
                    <ArrowUpDown size={15} /> Chế độ sắp xếp: Bấm nút ▲ / ▼ trên mỗi ô để đổi thứ tự
                  </span>
                ) : (
                  <span>Thứ tự các ô đo theo luồng kiểm tra thực tế trên thân máy</span>
                )}
              </div>

              {!isReorderMode ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setIsReorderMode?.(true)}
                  className="h-7 gap-1.5 text-xs"
                  title="Sắp xếp lại thứ tự các trường nhập liệu"
                >
                  <ArrowUpDown size={13} /> Sắp xếp
                </Button>
              ) : (
                <div className="flex gap-2">
                  <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={cancelReorder} disabled={savingOrder}>
                    Hủy bỏ
                  </Button>
                  <Button type="button" size="sm" className="h-7 gap-1.5 text-xs" onClick={saveParamOrder} disabled={savingOrder}>
                    {savingOrder ? <RefreshCw size={13} className="animate-spin" /> : <Save size={13} />}
                    Lưu thứ tự
                  </Button>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {parameters.map((param, index) => {
              const val = formData[param.id] || '';
              const status = checkSpecStatus(param, val);
              const isOutlier = status === 'OUT_OF_SPEC_LOW' || status === 'OUT_OF_SPEC_HIGH';

              return (
                <div
                  key={param.id}
                  className={`rounded-lg border p-3.5 transition-all ${
                    isReorderMode
                      ? 'border-primary/60 bg-muted/40'
                      : isOutlier
                        ? 'border-destructive bg-destructive/5'
                        : val
                          ? 'border-emerald-500/70 bg-emerald-500/[0.03]'
                          : 'border-border bg-card'
                  }`}
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Badge
                        variant={isReorderMode ? 'default' : 'secondary'}
                        className="px-1.5 py-0 text-[11px] font-bold"
                      >
                        #{index + 1}
                      </Badge>
                      <Label className="m-0 text-xs font-semibold text-foreground">
                        {param.name}
                      </Label>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {param.unit && (
                        <Badge variant="secondary" className="px-1.5 py-0 text-[10.5px]">
                          {param.unit}
                        </Badge>
                      )}

                      {isReorderMode && (
                        <div className="flex gap-1">
                          <button
                            type="button"
                            disabled={index === 0 || savingOrder}
                            onClick={() => moveParamUp?.(index)}
                            className="cursor-pointer rounded border border-border bg-background px-1.5 py-0.5 text-[11px] font-bold text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
                            title="Di chuyển lên trước"
                          >
                            ▲
                          </button>
                          <button
                            type="button"
                            disabled={index === parameters.length - 1 || savingOrder}
                            onClick={() => moveParamDown?.(index)}
                            className="cursor-pointer rounded border border-border bg-background px-1.5 py-0.5 text-[11px] font-bold text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:opacity-40"
                            title="Di chuyển xuống sau"
                          >
                            ▼
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mb-2 flex items-center gap-1 text-[11.5px] text-muted-foreground">
                    <span>Tiêu chuẩn:</span>
                    <strong className="text-foreground">
                      {param.minSpec !== null && param.minSpec !== undefined && param.maxSpec !== null && param.maxSpec !== undefined
                        ? `${param.minSpec} ~ ${param.maxSpec} ${param.unit || ''}`
                        : param.minSpec !== null && param.minSpec !== undefined
                        ? `≥ ${param.minSpec} ${param.unit || ''}`
                        : param.maxSpec !== null && param.maxSpec !== undefined
                        ? `≤ ${param.maxSpec} ${param.unit || ''}`
                        : 'Không giới hạn'}
                    </strong>
                  </div>

                  <div className="relative">
                    <Input
                      type="number"
                      step="any"
                      placeholder={param.standardValue !== null && param.standardValue !== undefined ? `Chuẩn: ${param.standardValue}` : 'Nhập giá trị đo...'}
                      value={val}
                      onChange={(e) => handleInputChange(param.id, e.target.value)}
                      className={`text-sm font-semibold ${isOutlier || val ? 'pr-8' : ''} ${isOutlier ? 'border-destructive' : ''}`}
                    />

                    {isOutlier && (
                      <AlertTriangle size={16} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-destructive" />
                    )}

                    {val && !isOutlier && (
                      <CheckCircle2 size={16} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-emerald-500" />
                    )}
                  </div>

                  {isOutlier && (
                    <div className="mt-1 text-[11px] font-medium text-destructive">
                      Vượt tiêu chuẩn an toàn
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Ghi chú ca */}
          <div className="space-y-1.5">
            <Label className="text-xs font-semibold">Ghi chú tình trạng ca làm việc</Label>
            <Textarea
              rows={3}
              placeholder="Ghi chú thêm về tiếng ồn khác thường, rò rỉ, rung động, sự cố phát sinh (nếu có)..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          {/* Action Buttons */}
          <div className="flex justify-end gap-2.5 border-t border-border pt-4">
            <Button type="button" variant="outline" onClick={onCancel} disabled={submitting}>
              Hủy bỏ
            </Button>
            <Button
              type="submit"
              disabled={submitting || isReorderMode}
              title={isReorderMode ? 'Vui lòng lưu hoặc hủy sắp xếp thứ tự trước khi ghi nhận sổ' : undefined}
              className="min-w-[140px] gap-1.5"
            >
              {submitting ? (
                <>
                  <RefreshCw size={14} className="animate-spin" /> Đang lưu...
                </>
              ) : (
                <>
                  <CheckCircle2 size={16} /> Lưu sổ
                </>
              )}
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
};
