import React from 'react';
import { Eye } from 'lucide-react';
import { API_HOST } from '../../../services/api';
import { EmptyState } from '../../common/EmptyState';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export const WorkOrderTimeline: React.FC<any> = ({
  canModify,
  logs,
  setIsLogFormOpen,
  setLogAdjustReason,
  setLogAdjustTargetId,
  setLogContent,
}) => (
  <Card>
    <CardHeader className="pb-3">
      <CardTitle className="text-sm font-semibold">Nhật ký quá trình xử lý</CardTitle>
    </CardHeader>
    <CardContent>
      {logs.length === 0 ? (
        <EmptyState compact minHeight={120} title="Chưa có quá trình xử lý nào được ghi nhận" />
      ) : (
        <div className="relative ml-2 border-l border-border pl-5 space-y-3">
          {logs.map((log: any) => {
            const isQaAccept = log.actionType === 'HANDOVER_ACCEPT' && log.content?.includes('[QA');
            return (
              <div key={log.id} className="relative">
                <span className="absolute -left-[25px] top-2 h-2.5 w-2.5 rounded-full border-2 border-card bg-primary" />
                <div className="rounded-lg border border-border bg-muted/30 p-3.5 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="secondary" className="text-[10px]">
                        {log.actionType}
                      </Badge>
                      <span className="font-semibold text-foreground">
                        {log.performedBy?.name || 'Hệ thống'}
                      </span>
                      {log.performerUnitType && (
                        <span className="text-muted-foreground">({log.performerUnitType})</span>
                      )}
                    </div>
                    <span className="text-muted-foreground">
                      {new Date(log.recordedAt).toLocaleString('vi-VN')}
                    </span>
                  </div>

                  <div className="text-sm font-medium text-foreground">{log.content}</div>

                  {log.pauseReason && (
                    <div className="rounded-md bg-destructive/10 px-2.5 py-1.5 font-medium text-destructive">
                      Lý do tạm dừng: {log.pauseReason}
                    </div>
                  )}

                  {(log.actionType === 'COMPLETE' || log.actionType === 'HANDOVER_SUBMIT') && (
                    <div className="rounded-md border border-dashed border-emerald-500/30 bg-emerald-500/5 p-2.5 space-y-1 text-foreground">
                      <div><span className="text-muted-foreground">Công việc đã làm:</span> {log.workDone || '---'}</div>
                      <div><span className="text-muted-foreground">Tình trạng thiết bị:</span> {log.equipmentStatusAfter || '---'}</div>
                      <div><span className="text-muted-foreground">Kết quả chạy thử:</span> {log.testResult || '---'}</div>
                      <div>
                        <span className="text-muted-foreground">Kết luận:</span>{' '}
                        <strong className="text-emerald-600 dark:text-emerald-400">{log.conclusion || '---'}</strong>
                      </div>
                      {log.recommendations && (
                        <div><span className="text-muted-foreground">Khuyến nghị:</span> {log.recommendations}</div>
                      )}
                    </div>
                  )}

                  {log.actionType === 'HANDOVER_ACCEPT' && (log.testResult || log.recommendations || log.conclusion) && (
                    <div className="rounded-md border border-dashed border-primary/30 bg-primary/5 p-2.5 space-y-1 text-foreground">
                      {log.conclusion && (
                        <div>
                          <span className="text-muted-foreground">Kết luận:</span>{' '}
                          <strong className="text-primary">{log.conclusion}</strong>
                        </div>
                      )}
                      {log.testResult && (
                        <div>
                          <span className="text-muted-foreground">
                            {isQaAccept ? 'Tác động GMP:' : 'Chạy thử:'}
                          </span>{' '}
                          {log.testResult}
                        </div>
                      )}
                      {log.recommendations && (
                        <div>
                          <span className="text-muted-foreground">
                            {isQaAccept ? 'Giải phóng chuyền:' : 'Vệ sinh 5S:'}
                          </span>{' '}
                          {log.recommendations}
                        </div>
                      )}
                    </div>
                  )}

                  {log.adjustedLogId && (
                    <div className="italic text-muted-foreground">
                      * Điều chỉnh cho nhật ký {log.adjustedLogId.substring(0, 8)} (Lý do: {log.adjustmentReason})
                    </div>
                  )}

                  {log.actionType === 'LOG' && (log.result || log.notes) && (
                    <div className="border-l-2 border-border pl-2.5 space-y-0.5 text-muted-foreground">
                      {log.result && <div><strong>Kết quả:</strong> {log.result}</div>}
                      {log.notes && <div><strong>Ghi chú:</strong> {log.notes}</div>}
                    </div>
                  )}

                  {log.attachments && log.attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {log.attachments.map((file: any) => (
                        <div
                          key={file.id}
                          className="relative flex flex-col items-center rounded-md border border-border bg-card p-1"
                        >
                          <img
                            src={`${API_HOST}/${file.storagePath}`}
                            alt="Repair step"
                            className="h-20 w-28 rounded object-cover"
                          />
                          <span className="mt-1 text-[10px] font-semibold uppercase text-muted-foreground">
                            {file.photoCategory || 'OTHER'}
                          </span>
                          <a
                            href={`${API_HOST}/${file.storagePath}`}
                            target="_blank"
                            rel="noreferrer"
                            className="absolute right-1.5 top-1.5 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
                          >
                            <Eye className="h-3 w-3" />
                          </a>
                        </div>
                      ))}
                    </div>
                  )}

                  {canModify && log.actionType === 'LOG' && !log.adjustedLogId && (
                    <div className="flex justify-end pt-1">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2.5 text-xs"
                        onClick={() => {
                          setLogAdjustTargetId(log.id);
                          setLogAdjustReason('');
                          setLogContent(`[ĐIỀU CHỈNH] ${log.content}`);
                          setIsLogFormOpen(true);
                        }}
                      >
                        Điều chỉnh ghi nhận
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </CardContent>
  </Card>
);
