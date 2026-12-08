import React from 'react';
import { Eye } from 'lucide-react';
import { StatusBadge } from '../common/Badge';
import { TableSkeleton } from '../common/Skeleton';
import { EmptyState } from '../common';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

interface FeedbackTableProps {
  feedbacks: any[];
  loading: boolean;
  onSelectFeedback: (fb: any) => void;
  onPreviewImage: (url: string) => void;
}

export const FeedbackTable: React.FC<FeedbackTableProps> = ({
  feedbacks,
  loading,
  onSelectFeedback,
  onPreviewImage,
}) => {
  return (
    <Card className="overflow-hidden">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/40 hover:bg-muted/40">
            <TableHead className="w-[95px]">Mã</TableHead>
            <TableHead className="min-w-[160px]">Nội dung</TableHead>
            <TableHead className="min-w-[220px]">Mô tả</TableHead>
            <TableHead>Người gửi</TableHead>
            <TableHead>Bộ phận</TableHead>
            <TableHead>SĐT</TableHead>
            <TableHead>Ngày gửi</TableHead>
            <TableHead className="min-w-[160px]">Phản hồi</TableHead>
            <TableHead className="min-w-[140px]">Nguyên nhân</TableHead>
            <TableHead>Người xử lý</TableHead>
            <TableHead>Dự kiến</TableHead>
            <TableHead>Trạng thái</TableHead>
            <TableHead>Thực tế</TableHead>
            <TableHead>Ảnh</TableHead>
            <TableHead>Ghi chú</TableHead>
            <TableHead className="w-[90px] text-center">Thao tác</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading ? (
            <TableSkeleton columns={16} rows={6} />
          ) : feedbacks.length === 0 ? (
            <EmptyState colSpan={16} compact minHeight={160} title="Chưa có yêu cầu hoặc góp ý" />
          ) : (
            feedbacks.map((fb) => {
              let compImgs: string[] = [];
              try {
                compImgs = fb.completionImages ? JSON.parse(fb.completionImages) : [];
              } catch {
                compImgs = [];
              }

              return (
                <TableRow key={fb.id} className="text-xs">
                  <TableCell className="font-mono font-semibold text-primary">{fb.code}</TableCell>
                  <TableCell>
                    <div className="font-medium text-foreground mb-1">{fb.title}</div>
                    <StatusBadge status={fb.type || 'BUG'} />
                  </TableCell>
                  <TableCell>
                    <div className="line-clamp-3 text-muted-foreground" title={fb.description}>
                      {fb.description}
                    </div>
                  </TableCell>
                  <TableCell className="font-medium text-foreground">{fb.requesterName}</TableCell>
                  <TableCell className="text-muted-foreground">{fb.department || '---'}</TableCell>
                  <TableCell className="text-muted-foreground">{fb.phone || '---'}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {new Date(fb.createdAt).toLocaleDateString('vi-VN')}
                  </TableCell>
                  <TableCell>
                    {fb.response ? (
                      <div className="line-clamp-2 text-foreground" title={fb.response}>
                        {fb.response}
                      </div>
                    ) : (
                      <span className="italic text-muted-foreground">Chưa có phản hồi</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {fb.rootCause ? (
                      <div className="line-clamp-2 text-muted-foreground" title={fb.rootCause}>
                        {fb.rootCause}
                      </div>
                    ) : (
                      <span className="text-muted-foreground">---</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {fb.handlerName ? (
                      <strong className="text-foreground">{fb.handlerName}</strong>
                    ) : (
                      <span className="text-muted-foreground">Chưa gán</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {fb.expectedCompletionDate ? (
                      <span className="font-semibold text-primary">
                        {new Date(fb.expectedCompletionDate).toLocaleDateString('vi-VN')}
                      </span>
                    ) : (
                      '---'
                    )}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={fb.status} />
                  </TableCell>
                  <TableCell>
                    {fb.actualCompletionDate ? (
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        {new Date(fb.actualCompletionDate).toLocaleDateString('vi-VN')}
                      </span>
                    ) : (
                      '---'
                    )}
                  </TableCell>
                  <TableCell>
                    {compImgs.length > 0 ? (
                      <div className="flex items-center gap-1">
                        {compImgs.slice(0, 2).map((img, i) => (
                          <img
                            key={i}
                            src={img}
                            alt="comp"
                            onClick={() => onPreviewImage(img)}
                            className="h-7 w-7 cursor-pointer rounded border border-border object-cover hover:border-primary"
                          />
                        ))}
                        {compImgs.length > 2 && (
                          <span className="text-[10px] text-muted-foreground">+{compImgs.length - 2}</span>
                        )}
                      </div>
                    ) : (
                      <span className="text-muted-foreground">---</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="line-clamp-2 text-muted-foreground" title={fb.notes || ''}>
                      {fb.notes || '---'}
                    </div>
                  </TableCell>
                  <TableCell className="text-center">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 gap-1 px-2 text-xs"
                      onClick={() => onSelectFeedback(fb)}
                    >
                      <Eye className="h-3.5 w-3.5" /> Xử lý
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
    </Card>
  );
};
