import React, { useState } from 'react';
import { Clock, User as UserIcon, CheckCircle, AlertCircle, X } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface WorkOrderSessionLogsTableProps {
  sessions: any[];
  totalHours?: number;
  userSummary: Array<{ userName: string; sessionCount: number; totalHours: number }>;
}

export const WorkOrderSessionLogsTable: React.FC<WorkOrderSessionLogsTableProps> = ({
  sessions = [],
  userSummary = [],
}) => {
  const [lightboxPhoto, setLightboxPhoto] = useState<string | null>(null);

  const formatDateTime = (dateStr?: string) => {
    if (!dateStr) return '---';
    const d = new Date(dateStr);
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
  };

  const safeSessions = Array.isArray(sessions) ? sessions : [];
  const safeUserSummary = Array.isArray(userSummary) ? userSummary : [];

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm font-semibold">
          <Clock className="h-4 w-4 text-primary" />
          Nhật ký tiến độ & Các phiên làm việc ({safeSessions.length})
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {safeUserSummary.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {safeUserSummary.map((u, i) => (
              <div
                key={i}
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/40 px-2.5 py-1 text-xs"
              >
                <UserIcon className="h-3.5 w-3.5 text-primary" />
                <strong className="text-foreground">{u.userName}:</strong>
                <span className="text-muted-foreground">
                  {u.sessionCount} phiên • <strong className="text-foreground">{u.totalHours}h</strong>
                </span>
              </div>
            ))}
          </div>
        )}

        {safeSessions.length === 0 ? (
          <div className="py-6 text-center text-xs text-muted-foreground">
            Chưa có phiên làm việc nào. Bấm "Bắt đầu" để khởi tạo phiên đầu tiên.
          </div>
        ) : (
          <div className="rounded-md border border-border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40 hover:bg-muted/40">
                  <TableHead className="w-[70px] text-center">Phiên</TableHead>
                  <TableHead>Kỹ thuật viên</TableHead>
                  <TableHead>Thời gian</TableHead>
                  <TableHead className="text-center">Thời lượng</TableHead>
                  <TableHead>Nội dung</TableHead>
                  <TableHead>Kết quả</TableHead>
                  <TableHead className="text-center">Ảnh</TableHead>
                  <TableHead className="text-center">Trạng thái</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {safeSessions.map((s) => {
                  let photosArr: string[] = [];
                  try {
                    if (Array.isArray(s.photos)) {
                      photosArr = s.photos;
                    } else if (typeof s.photos === 'string' && s.photos.trim() && s.photos !== 'null') {
                      const parsed = JSON.parse(s.photos);
                      if (Array.isArray(parsed)) photosArr = parsed;
                    }
                  } catch {
                    photosArr = [];
                  }

                  return (
                    <TableRow key={s.id} className="text-xs">
                      <TableCell className="text-center font-mono font-semibold text-primary">
                        #{s.sessionIndex}
                      </TableCell>
                      <TableCell>
                        <div className="font-medium text-foreground">{s.user?.name || '---'}</div>
                        {s.user?.specialty && (
                          <div className="text-[11px] text-muted-foreground">{s.user.specialty}</div>
                        )}
                      </TableCell>
                      <TableCell>
                        <div>{formatDateTime(s.startedAt)}</div>
                        <div className="text-muted-foreground">
                          → {s.endedAt ? formatDateTime(s.endedAt) : 'Đang chạy...'}
                        </div>
                      </TableCell>
                      <TableCell className="text-center font-medium">
                        {s.status === 'IN_PROGRESS' ? (
                          <span className="text-primary">Đang đếm...</span>
                        ) : (
                          <span>
                            {s.durationMinutes || 0}p{' '}
                            <span className="text-muted-foreground">({s.durationHours || 0}h)</span>
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="max-w-[220px] whitespace-pre-wrap break-words">
                        {s.taskContent || '---'}
                      </TableCell>
                      <TableCell className="max-w-[180px] whitespace-pre-wrap break-words text-muted-foreground">
                        {s.resultNotes || '---'}
                      </TableCell>
                      <TableCell className="text-center">
                        {photosArr.length > 0 ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setLightboxPhoto(photosArr[0])}
                              className="overflow-hidden rounded border border-border hover:border-primary"
                              title="Xem ảnh"
                            >
                              <img src={photosArr[0]} alt="Thumbnail" className="h-8 w-8 object-cover" />
                            </button>
                            {photosArr.length > 1 && (
                              <span className="text-[11px] font-semibold text-muted-foreground">
                                +{photosArr.length - 1}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">---</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {s.status === 'IN_PROGRESS' ? (
                          <Badge variant="info" className="gap-1">
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-current" /> Đang làm
                          </Badge>
                        ) : s.status === 'AUTO_CLOSED' ? (
                          <Badge variant="warning" className="gap-1">
                            <AlertCircle className="h-3 w-3" /> Chốt 17h
                          </Badge>
                        ) : (
                          <Badge variant="success" className="gap-1">
                            <CheckCircle className="h-3 w-3" /> Hoàn tất
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}

        {lightboxPhoto && (
          <div
            onClick={() => setLightboxPhoto(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          >
            <div className="relative max-h-[90vh] max-w-[90vw]" onClick={(e) => e.stopPropagation()}>
              <Button
                variant="secondary"
                size="icon"
                className="absolute -right-3 -top-3 h-8 w-8 rounded-full shadow-md"
                onClick={() => setLightboxPhoto(null)}
              >
                <X className="h-4 w-4" />
              </Button>
              <img
                src={lightboxPhoto}
                alt="Enlarged view"
                className="max-h-[85vh] max-w-full rounded-lg object-contain"
              />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
