import React from 'react';
import { Camera, CheckCircle2, XCircle } from 'lucide-react';
import { Button } from '../../ui/button';
import { Badge } from '../../ui/badge';
import { cn } from '@/lib/utils';

export const OperationLogTable: React.FC<any> = ({
  displayParameters, equipmentId, filteredSessions, navigate,
  setVoidReason, setVoidTargetSession,
}) => (
  <div className="overflow-x-auto rounded-md border border-border bg-card">
    <table className="m-0 w-full border-collapse whitespace-nowrap text-xs">
      <thead>
        <tr className="bg-muted/50">
          <th className="sticky-col-stt px-1.5 py-2 text-center">STT</th>
          <th className="sticky-col-time px-2.5 py-2">Thời gian ghi</th>
          <th className="sticky-col-user px-2.5 py-2">Người ghi</th>

          {/* Dynamic parameter columns (filterable) */}
          {displayParameters.map((p: any) => (
            <th key={p.id} className="min-w-[105px] px-2 py-2 text-center">
              <div className="font-bold text-foreground">{p.name}</div>
              <div className="text-[10.5px] font-medium text-muted-foreground">
                {p.unit ? `(${p.unit})` : ''}{' '}
                {p.minSpec !== null && p.maxSpec !== null
                  ? `[${p.minSpec}~${p.maxSpec}]`
                  : p.minSpec !== null
                  ? `[≥${p.minSpec}]`
                  : p.maxSpec !== null
                  ? `[≤${p.maxSpec}]`
                  : ''}
              </div>
            </th>
          ))}

          <th className="w-[115px] px-2 py-2 text-center">Đánh giá</th>
          <th className="min-w-[140px] px-2.5 py-2">Ghi chú / Lý do hủy</th>
          <th className="w-[120px] px-2 py-2 text-center">Thao tác</th>
        </tr>
      </thead>
      <tbody>
        {filteredSessions.map((session: any, idx: number) => {
          const hasOutlier = session.outlierCount > 0;
          const timeFormatted = new Date(session.recordedAt).toLocaleTimeString('vi-VN', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          });
          const dayFormatted = new Date(session.recordedAt).toLocaleDateString('vi-VN');

          return (
            <tr
              key={session.key}
              className={cn(
                session.isVoided
                  ? 'is-voided bg-muted/40 opacity-80'
                  : hasOutlier
                  ? 'has-outlier bg-destructive/5'
                  : '',
              )}
            >
              <td className="sticky-col-stt px-1 py-1.5 text-center text-[11.5px] text-muted-foreground">
                {idx + 1}
              </td>
              <td className="sticky-col-time px-2.5 py-1.5">
                <div
                  className={cn(
                    'text-xs font-bold',
                    session.isVoided ? 'text-muted-foreground' : 'text-foreground',
                  )}
                >
                  {timeFormatted}
                </div>
                <div className="text-[11px] text-muted-foreground">{dayFormatted}</div>
              </td>
              <td className="sticky-col-user px-2.5 py-1.5">
                <div className="text-xs font-semibold text-foreground">
                  {session.recordedByName}
                </div>
              </td>

              {/* Parameter cells */}
              {displayParameters.map((p: any) => {
                const valObj = session.paramValues[p.id];
                if (!valObj) {
                  return (
                    <td key={p.id} className="px-2 py-1.5 text-center text-muted-foreground">
                      —
                    </td>
                  );
                }

                const isItemVoided = session.isVoided || valObj.isVoided;
                return (
                  <td key={p.id} className="px-2 py-1.5 text-center">
                    {isItemVoided ? (
                      <span
                        className="text-xs text-muted-foreground line-through"
                        title="Giá trị đã đánh dấu hủy"
                      >
                        {valObj.value}
                      </span>
                    ) : valObj.isOutlier ? (
                      <Badge
                        variant="destructive"
                        className="h-auto gap-0.5 rounded px-1.5 py-0.5 text-xs font-bold"
                        title="Giá trị đo vượt ngưỡng tiêu chuẩn!"
                      >
                        ⚠️ {valObj.value}
                      </Badge>
                    ) : (
                      <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                        {valObj.value}
                      </span>
                    )}
                  </td>
                );
              })}

              {/* Evaluation badge */}
              <td className="px-2 py-1.5 text-center">
                {session.isVoided ? (
                  <Badge variant="secondary" className="text-[10.5px] font-bold">
                    🚫 Đã hủy
                  </Badge>
                ) : hasOutlier ? (
                  <Badge variant="destructive" className="text-[10.5px] font-bold">
                    ⚠️ Lệch chuẩn
                  </Badge>
                ) : (
                  <Badge
                    variant="outline"
                    className="gap-1 border-emerald-500/40 bg-emerald-500/10 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-400"
                  >
                    <CheckCircle2 className="h-[11px] w-[11px]" /> Đạt chuẩn
                  </Badge>
                )}
              </td>

              {/* Notes / Explanation & Audit Trail */}
              <td className="px-2.5 py-1.5 text-[11.5px] text-muted-foreground">
                {session.notes && <div>{session.notes}</div>}
                {session.isVoided && (
                  <div className="mt-0.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                    🚫 Hủy bởi {session.voidedByName}: {session.voidReason}
                  </div>
                )}
                {!session.notes && !session.isVoided && '—'}
              </td>

              {/* Actions Column */}
              <td className="px-2 py-1.5 text-center">
                {session.isVoided ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(`/equipment/${equipmentId}/operation-log-form`)}
                    className="h-6 gap-1 border-primary/40 bg-primary/5 px-2 text-[11px] font-semibold text-primary hover:bg-primary/10"
                    title="Quét QR tại máy để ghi nhận lại số liệu đúng"
                  >
                    <Camera className="h-[11px] w-[11px]" /> Nhập lại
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
                    title="Đánh dấu hủy kết quả sai (kết quả vẫn được lưu vết kiểm toán)"
                  >
                    <XCircle className="h-[11px] w-[11px]" /> Báo sai
                  </Button>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);
