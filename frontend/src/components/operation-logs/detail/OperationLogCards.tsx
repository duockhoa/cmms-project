import React from 'react';
import { Camera, CheckCircle2, FileText, User, XCircle } from 'lucide-react';
import { Button } from '../../ui/button';
import { Badge } from '../../ui/badge';
import { cn } from '@/lib/utils';

export const OperationLogCards: React.FC<any> = ({
  displayParameters, equipmentId, expandedSessions, filteredSessions, navigate,
  setVoidReason, setVoidTargetSession, toggleSessionExpand,
}) => (
  <div className="op-mobile-feed">
    {filteredSessions.map((session: any, idx: number) => {
      const hasOutlier = session.outlierCount > 0;
      const dateObj = new Date(session.recordedAt);
      const timeFormatted = dateObj.toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      const dayFormatted = dateObj.toLocaleDateString('vi-VN');

      // Prioritize outliers first, then normal params
      const availableParams = displayParameters.filter((p: any) => session.paramValues[p.id]);
      const outlierList = availableParams.filter((p: any) => session.paramValues[p.id]?.isOutlier);
      const normalList = availableParams.filter((p: any) => !session.paramValues[p.id]?.isOutlier);
      const sortedParams = [...outlierList, ...normalList];

      const isExpanded = expandedSessions[session.key];
      const displayList = (isExpanded || sortedParams.length <= 6)
        ? sortedParams
        : sortedParams.slice(0, 6);

      return (
        <div
          key={session.key}
          className={cn(
            'op-session-card',
            session.isVoided ? 'is-voided' : hasOutlier ? 'has-outlier' : '',
          )}
        >
          <div className="op-session-card-header">
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold text-muted-foreground">#{idx + 1}</span>
                <span
                  className={cn(
                    'text-[13px] font-extrabold',
                    session.isVoided ? 'text-muted-foreground' : 'text-foreground',
                  )}
                >
                  {timeFormatted}
                </span>
                <span className="text-[11.5px] text-muted-foreground">{dayFormatted}</span>
              </div>
              <div className="mt-0.5 flex items-center gap-1 text-[11.5px] text-muted-foreground">
                <User className="h-[11px] w-[11px]" /> {session.recordedByName}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {session.isVoided ? (
                <Badge variant="secondary" className="text-[11px] font-bold">
                  🚫 Đã hủy (Sai số liệu)
                </Badge>
              ) : hasOutlier ? (
                <Badge variant="destructive" className="text-[11px] font-bold">
                  ⚠️ {session.outlierCount} lệch chuẩn
                </Badge>
              ) : (
                <Badge
                  variant="outline"
                  className="gap-1 border-emerald-500/40 bg-emerald-500/10 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400"
                >
                  <CheckCircle2 className="h-[11px] w-[11px]" /> Đạt chuẩn
                </Badge>
              )}

              {session.isVoided ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => navigate(`/equipment/${equipmentId}/operation-log-form`)}
                  className="h-6 gap-1 border-primary/40 bg-primary/5 px-2 text-[11px] font-semibold text-primary hover:bg-primary/10"
                  title="Quét QR tại máy để ghi nhận lại số liệu chuẩn xác thay thế"
                >
                  <Camera className="h-3 w-3" /> + Nhập lại đúng
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setVoidTargetSession(session);
                    setVoidReason('');
                  }}
                  className="h-6 gap-1 border-rose-500/40 bg-rose-500/5 px-2 text-[11px] font-semibold text-rose-600 hover:bg-rose-500/10 hover:text-rose-600 dark:text-rose-400"
                  title="Đánh dấu hủy kết quả sai (dữ liệu được giữ nguyên và lưu vết lý do trong nhật ký kiểm toán)"
                >
                  <XCircle className="h-3 w-3" /> Báo sai / Hủy
                </Button>
              )}
            </div>
          </div>

          {/* Parameter Values Grid */}
          <div className="op-session-param-grid">
            {displayList.map((p: any) => {
              const valObj = session.paramValues[p.id];
              if (!valObj) return null;
              const isItemVoided = session.isVoided || valObj.isVoided;
              return (
                <div
                  key={p.id}
                  className={cn(
                    'op-param-box',
                    isItemVoided ? 'voided' : valObj.isOutlier ? 'outlier' : '',
                  )}
                >
                  <div className="truncate text-[11px] font-semibold text-muted-foreground">
                    {p.name}
                  </div>
                  <div className="mt-0.5 flex items-baseline gap-1">
                    <span
                      className={cn(
                        'text-[15px] font-extrabold',
                        isItemVoided
                          ? 'text-muted-foreground line-through'
                          : valObj.isOutlier
                          ? 'text-destructive'
                          : 'text-foreground',
                      )}
                    >
                      {valObj.value}
                    </span>
                    <span className="text-[11px] text-muted-foreground">{p.unit || ''}</span>
                  </div>
                  <div
                    className={cn(
                      'mt-0.5 text-[10px]',
                      isItemVoided
                        ? 'text-muted-foreground'
                        : valObj.isOutlier
                        ? 'text-destructive'
                        : 'text-muted-foreground',
                    )}
                  >
                    {p.minSpec !== null && p.maxSpec !== null
                      ? `[${p.minSpec}~${p.maxSpec}]`
                      : p.minSpec !== null
                      ? `[≥${p.minSpec}]`
                      : p.maxSpec !== null
                      ? `[≤${p.maxSpec}]`
                      : 'Chuẩn'}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Audit Trail Banner for Voided Session */}
          {session.isVoided && (
            <div className="flex flex-col gap-0.5 rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-2 text-[11.5px] text-rose-700 dark:text-rose-300">
              <div className="flex items-center gap-1.5 font-bold">
                <XCircle className="h-[13px] w-[13px]" />
                <span>Kết quả đã đánh dấu hủy:</span>
              </div>
              <div className="mt-0.5">
                <strong>Lý do ghi sai:</strong> {session.voidReason || 'Kỹ thuật viên báo sai số liệu'}
              </div>
              <div className="text-[11px] opacity-90">
                Hủy bởi: <strong>{session.voidedByName || 'Kỹ thuật viên'}</strong> • Lúc:{' '}
                {session.voidedAt ? new Date(session.voidedAt).toLocaleString('vi-VN') : 'Mới đây'}
              </div>
            </div>
          )}

          {/* Expand/Collapse Button for sessions with > 6 parameters */}
          {sortedParams.length > 6 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => toggleSessionExpand(session.key)}
              className="mt-0.5 h-7 w-full border-dashed border-primary/40 bg-primary/5 text-[11px] font-semibold text-primary hover:bg-primary/10"
            >
              {isExpanded
                ? '▲ Thu gọn thông số'
                : `▼ Xem thêm ${sortedParams.length - 6} thông số khác (tổng ${sortedParams.length})`}
            </Button>
          )}

          {/* Notes if any */}
          {session.notes && (
            <div className="flex items-start gap-1.5 rounded bg-muted/50 px-2 py-1.5 text-[11.5px] text-muted-foreground">
              <FileText className="mt-0.5 h-3 w-3 shrink-0" />
              <span>{session.notes}</span>
            </div>
          )}
        </div>
      );
    })}
  </div>
);
