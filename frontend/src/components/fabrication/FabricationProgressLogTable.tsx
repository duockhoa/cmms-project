import React from 'react';
import { Clock, User, Trash2, RefreshCw, FileText } from 'lucide-react';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Card } from '../ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';

const formatDateTimeDisplay = (isoStr?: string | null) => {
  if (!isoStr) return '---';
  try {
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return '---';
    return d.toLocaleString('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch (e) {
    return '---';
  }
};

interface FabricationProgressLogTableProps {
  logs: any[];
  loading?: boolean;
  canEdit?: boolean;
  currentUserId?: string;
  isAdmin?: boolean;
  onOpenCreateModal?: () => void;
  onRefresh: () => void;
  onDeleteLog: (logId: string) => void;
  onPreviewImage: (url: string) => void;
}

export const FabricationProgressLogTable: React.FC<FabricationProgressLogTableProps> = ({
  logs = [],
  loading = false,
  canEdit = true,
  currentUserId,
  isAdmin = false,
  onRefresh,
  onDeleteLog,
  onPreviewImage,
}) => {
  const totalHours = logs.reduce((sum, item) => sum + (Number(item.hoursSpent) || 0), 0);

  const userHoursMap = logs.reduce((acc: Record<string, { name: string; hours: number; count: number }>, item) => {
    const key = item.userId || item.userName || 'unknown';
    if (!acc[key]) {
      acc[key] = {
        name: item.userName || 'Kỹ thuật viên',
        hours: 0,
        count: 0,
      };
    }
    acc[key].hours += Number(item.hoursSpent) || 0;
    acc[key].count += 1;
    return acc;
  }, {});

  const contributorList: { name: string; hours: number; count: number }[] = Object.values(userHoursMap);

  return (
    <Card className="no-print fabrication-section-card p-5 sm:p-6">
      {/* Header */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <FileText size={18} />
          </div>
          <h3 className="m-0 text-base font-bold text-foreground">
            Nhật ký tiến độ &amp; Báo cáo công việc ({logs.length})
          </h3>
        </div>

        <Button type="button" variant="outline" size="icon" className="h-8 w-8" onClick={onRefresh} disabled={loading} title="Làm mới bảng tiến độ">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
        </Button>
      </div>

      {/* Summary KPI Strip */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 px-4 py-3">
        <div className="flex flex-wrap items-center gap-4">
          <div className="text-xs text-muted-foreground">
            Tổng giờ công ghi nhận: <strong className="text-sm text-primary">{totalHours.toFixed(1)} giờ</strong>
          </div>
          <div className="h-4 w-px bg-border" />
          <div className="text-xs text-muted-foreground">
            Số lượt báo cáo: <strong className="text-sm text-foreground">{logs.length} lượt</strong>
          </div>
        </div>

        {contributorList.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11.5px] text-muted-foreground">Đóng góp:</span>
            {contributorList.map((c, idx) => (
              <Badge key={idx} variant="outline" className="gap-1 bg-card px-2 py-0.5 text-[11.5px] font-semibold">
                <User size={11} className="text-muted-foreground" /> {c.name}: <span className="text-primary">{c.hours.toFixed(1)}h</span>
              </Badge>
            ))}
          </div>
        )}
      </div>

      {/* Main Content */}
      {loading ? (
        <div className="py-8 text-center text-muted-foreground">
          <RefreshCw size={22} className="mx-auto mb-2 animate-spin text-primary" />
          <div className="text-xs">Đang tải nhật ký công việc...</div>
        </div>
      ) : logs.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-muted/30 px-4 py-8 text-center text-muted-foreground">
          <Clock size={28} className="mx-auto mb-2 opacity-50" />
          <div className="text-xs font-semibold">Chưa có lượt ghi nhận tiến độ nào</div>
        </div>
      ) : (
        <>
          {/* Desktop Table View */}
          <div className="hide-mobile overflow-x-auto rounded-lg border border-border">
            <Table className="text-xs">
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="w-[45px] text-center">STT</TableHead>
                  <TableHead className="w-[130px]">Thời gian</TableHead>
                  <TableHead className="w-[160px]">Người thực hiện</TableHead>
                  <TableHead>Nội dung công việc đã làm</TableHead>
                  <TableHead className="w-[90px] text-center">Giờ công</TableHead>
                  <TableHead className="w-[100px] text-center">Tiến độ</TableHead>
                  <TableHead className="w-[110px] text-center">Minh chứng</TableHead>
                  {canEdit && <TableHead className="w-[50px] text-center" />}
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((item, idx) => {
                  const photos = Array.isArray(item.photos)
                    ? item.photos
                    : typeof item.photos === 'string'
                    ? (() => { try { return JSON.parse(item.photos); } catch (e) { return []; } })()
                    : [];

                  const isOwner = item.userId === currentUserId;
                  const canDelete = isOwner || isAdmin;

                  return (
                    <TableRow key={item.id || idx}>
                      <TableCell className="text-center text-muted-foreground">{idx + 1}</TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {formatDateTimeDisplay(item.loggedAt || item.createdAt)}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[11px] font-bold text-primary">
                            {(item.userName || 'NV').charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-semibold text-foreground">{item.userName}</div>
                            {item.userCode && (
                              <div className="text-[11px] text-muted-foreground">Mã: {item.userCode}</div>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="whitespace-pre-wrap leading-relaxed text-foreground">
                          {item.taskContent}
                        </div>
                        {item.notes && (
                          <div className="mt-1 text-xs italic text-muted-foreground">
                            Lưu ý: {item.notes}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {item.hoursSpent > 0 ? (
                          <Badge variant="outline" className="border-emerald-300 bg-emerald-500/10 font-bold text-emerald-700 dark:border-emerald-800 dark:text-emerald-400">
                            {item.hoursSpent}h
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">---</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {item.progressText || (item.progressPercent !== null && item.progressPercent !== undefined) ? (
                          <Badge
                            variant="outline"
                            className="max-w-[160px] truncate border-primary/30 bg-primary/10 font-semibold text-primary"
                            title={item.progressText || `${item.progressPercent}%`}
                          >
                            {item.progressText || `${item.progressPercent}%`}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">---</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        {photos && photos.length > 0 ? (
                          <div className="flex flex-wrap justify-center gap-1">
                            {photos.slice(0, 3).map((p: any, pIdx: number) => {
                              const pUrl = typeof p === 'string' ? p : p.url;
                              return (
                                <img
                                  key={pIdx}
                                  src={pUrl}
                                  alt="minh chứng"
                                  onClick={() => onPreviewImage(pUrl)}
                                  className="h-7 w-7 cursor-pointer rounded border border-border object-cover"
                                  title="Bấm để xem phóng to"
                                />
                              );
                            })}
                            {photos.length > 3 && (
                              <span className="self-center text-[11px] text-muted-foreground">
                                +{photos.length - 3}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">Không có</span>
                        )}
                      </TableCell>
                      {canEdit && (
                        <TableCell className="text-center">
                          {canDelete && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-destructive hover:bg-destructive/10 hover:text-destructive"
                              onClick={() => onDeleteLog(item.id)}
                              title="Xóa lượt ghi nhận này"
                            >
                              <Trash2 size={14} />
                            </Button>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* Mobile Card List View */}
          <div className="show-mobile-only hidden flex-col gap-2.5">
            {logs.map((item, idx) => {
              const photos = Array.isArray(item.photos)
                ? item.photos
                : typeof item.photos === 'string'
                ? (() => { try { return JSON.parse(item.photos); } catch (e) { return []; } })()
                : [];

              const isOwner = item.userId === currentUserId;
              const canDelete = isOwner || isAdmin;

              return (
                <Card key={item.id || idx} className="flex flex-col gap-2 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[11px] font-bold text-primary">
                        {(item.userName || 'NV').charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="text-xs font-bold text-foreground">{item.userName}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {formatDateTimeDisplay(item.loggedAt || item.createdAt)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {item.hoursSpent > 0 && (
                        <Badge variant="outline" className="border-emerald-300 bg-emerald-500/10 px-1.5 py-0 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                          +{item.hoursSpent}h
                        </Badge>
                      )}
                      {(item.progressText || (item.progressPercent !== null && item.progressPercent !== undefined)) && (
                        <Badge
                          variant="outline"
                          className="max-w-[140px] truncate border-primary/30 bg-primary/10 px-1.5 py-0 text-[11px] font-semibold text-primary"
                          title={item.progressText || `${item.progressPercent}%`}
                        >
                          {item.progressText || `${item.progressPercent}%`}
                        </Badge>
                      )}
                      {canDelete && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-destructive hover:bg-destructive/10"
                          onClick={() => onDeleteLog(item.id)}
                          title="Xóa"
                        >
                          <Trash2 size={13} />
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="text-xs leading-relaxed text-foreground">{item.taskContent}</div>

                  {item.notes && (
                    <div className="text-xs italic text-muted-foreground">Lưu ý: {item.notes}</div>
                  )}

                  {photos && photos.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {photos.map((p: any, pIdx: number) => {
                        const pUrl = typeof p === 'string' ? p : p.url;
                        return (
                          <img
                            key={pIdx}
                            src={pUrl}
                            alt="minh chứng"
                            onClick={() => onPreviewImage(pUrl)}
                            className="h-11 w-11 cursor-pointer rounded-md border border-border object-cover"
                          />
                        );
                      })}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        </>
      )}
    </Card>
  );
};
