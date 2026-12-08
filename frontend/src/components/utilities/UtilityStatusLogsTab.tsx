import React from 'react';
import type { UtilitiesPageViewModel } from '../../hooks/useUtilitiesPage';
import { Badge } from '../ui/badge';
import { Card } from '../ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';

interface UtilityTabProps {
  model: UtilitiesPageViewModel;
}

const getStatusBadgeClass = (status: string) => {
  if (status === 'RUNNING') return 'border-emerald-300 bg-emerald-500/10 text-emerald-700 dark:border-emerald-800 dark:text-emerald-400';
  if (status === 'OFF') return 'border-border bg-muted text-muted-foreground';
  if (status === 'STANDBY') return 'border-orange-300 bg-orange-500/10 text-orange-700 dark:border-orange-800 dark:text-orange-400';
  return 'border-destructive/40 bg-destructive/10 text-destructive';
};

export const UtilityStatusLogsTab: React.FC<UtilityTabProps> = ({ model }) => {
  const { statusLogs } = model;

  return (
    <div className="util-tab-content">
      {/* Desktop Table View */}
      <Card className="desktop-view-container overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Thời gian</TableHead>
                <TableHead>Hệ thống</TableHead>
                <TableHead>Vị trí</TableHead>
                <TableHead>Trạng thái mới</TableHead>
                <TableHead>Đồng hồ giờ chạy</TableHead>
                <TableHead>Giờ tăng thêm (Δ)</TableHead>
                <TableHead>Lý do / Mô tả</TableHead>
                <TableHead>Kỹ thuật viên</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {statusLogs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                    Chưa có lịch sử chuyển đổi trạng thái nào.
                  </TableCell>
                </TableRow>
              ) : (
                statusLogs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="whitespace-nowrap text-xs">
                      {new Date(log.recordedAt).toLocaleString('vi-VN')}
                    </TableCell>
                    <TableCell>
                      <div className="text-xs font-bold text-foreground">{log.point?.name}</div>
                      <span className="text-[11px] text-muted-foreground">{log.point?.code}</span>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{log.point?.location}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={`text-[11px] font-bold ${getStatusBadgeClass(log.status)}`}>
                        {log.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs font-semibold">
                      {log.runningHours ? `${log.runningHours.toLocaleString()} h` : '---'}
                    </TableCell>
                    <TableCell>
                      {log.runningDelta ? (
                        <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                          +{log.runningDelta.toLocaleString()} h
                        </span>
                      ) : (
                        <span className="text-muted-foreground">---</span>
                      )}
                    </TableCell>
                    <TableCell className="max-w-[240px] text-xs text-muted-foreground">
                      {log.reason || '---'}
                    </TableCell>
                    <TableCell className="text-xs">
                      {log.recordedByName || log.recordedByUser?.name || log.recordedBy?.name || '---'}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* Mobile Feed View */}
      <div className="mobile-cards-feed space-y-3">
        {statusLogs.length === 0 ? (
          <Card className="p-7 text-center text-sm text-muted-foreground">
            Chưa có lịch sử bật/tắt nào.
          </Card>
        ) : (
          statusLogs.map((log) => (
            <Card key={log.id} className="p-3.5">
              <div className="mobile-log-header">
                <span className="mobile-log-point-name">{log.point?.name}</span>
                <Badge variant="outline" className={`text-[10.5px] font-bold ${getStatusBadgeClass(log.status)}`}>
                  {log.status}
                </Badge>
              </div>

              <div className="mobile-log-meta">
                <span>{log.point?.code} • {log.point?.location}</span>
                <span>{new Date(log.recordedAt).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}</span>
              </div>

              <div className="my-2 flex items-center justify-between rounded-md bg-muted/50 px-2.5 py-2 text-xs">
                <span className="text-muted-foreground">
                  Đồng hồ: <strong className="text-foreground">{log.runningHours ? `${log.runningHours.toLocaleString()} h` : '---'}</strong>
                </span>
                {log.runningDelta && (
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    Tăng: +{log.runningDelta} h
                  </span>
                )}
              </div>

              {log.reason && (
                <div className="mt-1 text-xs text-muted-foreground">
                  Lý do: <em>&quot;{log.reason}&quot;</em>
                </div>
              )}

              <div className="mobile-log-footer mt-2">
                <span>KTV: <strong>{log.recordedByName || log.recordedByUser?.name || log.recordedBy?.name || '---'}</strong></span>
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
};
