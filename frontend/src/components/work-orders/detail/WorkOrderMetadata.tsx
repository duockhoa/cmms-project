import React from 'react';
import { PriorityBadge, StatusBadge } from '../../common/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export const WorkOrderMetadata: React.FC<any> = ({
  allUsers,
  targetDeptLabel,
  wo,
}) => {
  const isSchedule = Boolean(wo.scheduleId || (wo.title && wo.title.startsWith('[Định kỳ]')));

  const assigneeLabel = (() => {
    const ids: string[] = Array.isArray(wo.assignedTechnicianIds) ? wo.assignedTechnicianIds : [];
    if (ids.length > 0 && allUsers.length > 0) {
      return ids
        .map((tid: string) => {
          const u = allUsers.find((user: any) => user.id === tid);
          return u ? u.name : tid;
        })
        .join(', ');
    }
    return wo.technicianName || 'Chưa phân công';
  })();

  const incidentImages = (() => {
    try {
      if (!wo.request?.images) return [];
      const parsed = JSON.parse(wo.request.images);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  })();

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-semibold">Thông tin phiếu sửa chữa</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="divide-y divide-border text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 py-2.5">
              <span className="text-muted-foreground">Mã lệnh</span>
              <span className="sm:col-span-2 font-mono font-semibold text-foreground">{wo.orderCode}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 py-2.5">
              <span className="text-muted-foreground">Thiết bị</span>
              <span className="sm:col-span-2 font-medium text-foreground">
                {wo.equipment?.code} - {wo.equipment?.name}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 py-2.5">
              <span className="text-muted-foreground">Trạng thái & Ưu tiên</span>
              <div className="sm:col-span-2 flex flex-wrap items-center gap-2">
                <StatusBadge status={wo.status} />
                <PriorityBadge priority={wo.priority} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 py-2.5">
              <span className="text-muted-foreground">Tuyến xử lý</span>
              <div className="sm:col-span-2 flex flex-wrap items-center gap-2">
                <span className="font-medium text-foreground">
                  {wo?.handlingRoute === 'WORKSHOP_SELF_HANDLE' ? 'Xưởng tự xử lý' : 'Cơ điện / Bộ phận hỗ trợ'}
                </span>
                {targetDeptLabel && (
                  <Badge variant="info" className="text-xs">
                    {targetDeptLabel}
                  </Badge>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 py-2.5">
              <span className="text-muted-foreground">Người yêu cầu</span>
              <span className="sm:col-span-2">
                {wo.request?.reporterName || 'Hệ thống'} ({wo.request?.department || 'Cơ điện'})
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 py-2.5">
              <span className="text-muted-foreground">Người phụ trách</span>
              <span className="sm:col-span-2 font-medium text-foreground">{assigneeLabel}</span>
            </div>

            {Array.isArray(wo.supporterIds) && wo.supporterIds.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 py-2.5">
                <span className="text-muted-foreground">Người hỗ trợ</span>
                <span className="sm:col-span-2">
                  {wo.supporterIds
                    .map((sid: string) => {
                      const u = allUsers.find((user: any) => user.id === sid);
                      return u ? u.name : sid;
                    })
                    .join(', ')}
                </span>
              </div>
            )}

            {wo.watcherId && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 py-2.5">
                <span className="text-muted-foreground">Người theo dõi</span>
                <span className="sm:col-span-2">
                  {(() => {
                    const u = allUsers.find((user: any) => user.id === wo.watcherId);
                    return u ? u.name : wo.watcherId;
                  })()}
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 py-2.5">
              <span className="text-muted-foreground">Ngày tạo</span>
              <span className="sm:col-span-2 text-muted-foreground">
                {new Date(wo.createdAt).toLocaleString('vi-VN')}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 py-2.5">
              <span className="text-muted-foreground">{isSchedule ? 'Mô tả công việc' : 'Mô tả sự cố'}</span>
              <p className="sm:col-span-2 whitespace-pre-wrap text-foreground">{wo.description || '---'}</p>
            </div>

            {!isSchedule && wo.classificationResult && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-1 py-2.5">
                <span className="text-muted-foreground">Kết quả phân loại</span>
                <div className="sm:col-span-2 space-y-1">
                  <Badge variant="info">
                    {wo.classificationResult === 'WORKSHOP_CONTINUE' ? 'Tự xử lý' : 'Yêu cầu hỗ trợ'}
                  </Badge>
                  {wo.classificationNotes && (
                    <div className="text-xs text-muted-foreground">Ghi chú: {wo.classificationNotes}</div>
                  )}
                </div>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {incidentImages.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">Hình ảnh sự cố ban đầu</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2.5">
            {incidentImages.map((imgUrl: string, idx: number) => (
              <a
                key={idx}
                href={imgUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block rounded-lg border border-border bg-muted/30 p-1 hover:border-primary transition-colors"
              >
                <img
                  src={imgUrl}
                  alt="Initial incident"
                  className="max-h-28 max-w-[180px] rounded object-contain"
                />
              </a>
            ))}
          </CardContent>
        </Card>
      )}
    </>
  );
};
