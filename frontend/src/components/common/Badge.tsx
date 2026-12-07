import React from 'react';
import { Badge, type BadgeProps as ShadcnBadgeProps } from '@/components/ui/badge';

interface BadgeProps {
  status: string;
}

export const StatusBadge: React.FC<BadgeProps> = ({ status }) => {
  const getBadgeConfig = (st: string): { variant: ShadcnBadgeProps['variant']; text: string } => {
    switch (st) {
      case 'OPERATIONAL': return { variant: 'success', text: 'Hoạt động tốt' };
      case 'UNDER_MAINTENANCE': return { variant: 'warning', text: 'Đang bảo trì' };
      case 'INCIDENT': return { variant: 'destructive', text: 'Sự cố / Hỏng' };
      case 'DISCOMMISSIONED': return { variant: 'secondary', text: 'Ngừng sử dụng' };

      case 'PENDING': return { variant: 'warning', text: 'Chờ xử lý' };
      case 'APPROVED': return { variant: 'info', text: 'Đã duyệt' };
      case 'REJECTED': return { variant: 'secondary', text: 'Từ chối' };
      case 'RETURNED': return { variant: 'warning', text: 'Trả lại' };

      case 'DRAFT': return { variant: 'secondary', text: 'Bản nháp' };
      case 'ASSIGNED': return { variant: 'info', text: 'Đã phân công' };
      case 'IN_PROGRESS': return { variant: 'info', text: 'Đang thực hiện' };
      case 'ON_HOLD': return { variant: 'warning', text: 'Tạm dừng' };
      case 'COMPLETED': return { variant: 'info', text: 'Chờ xưởng nghiệm thu' };
      case 'INSPECTION': return { variant: 'warning', text: 'Chờ QA nghiệm thu' };
      case 'VERIFIED': return { variant: 'success', text: 'Đã nghiệm thu (QA)' };
      case 'RESOLVED': return { variant: 'success', text: 'Đã xử lý' };
      case 'CLOSED': return { variant: 'secondary', text: 'Đã đóng' };
      case 'CANCELLED': return { variant: 'secondary', text: 'Đã hủy' };

      case 'ACTIVE': return { variant: 'success', text: 'Hoạt động' };
      case 'INACTIVE': return { variant: 'destructive', text: 'Ngừng hoạt động' };

      case 'BUG': return { variant: 'destructive', text: 'Báo lỗi' };
      case 'FEATURE': return { variant: 'info', text: 'Tính năng mới' };
      case 'IMPROVEMENT': return { variant: 'warning', text: 'Cải tiến' };
      case 'OTHER': return { variant: 'secondary', text: 'Khác' };

      case 'URGENT': return { variant: 'destructive', text: 'Khẩn cấp' };
      case 'HIGH': return { variant: 'warning', text: 'Cao' };
      case 'MEDIUM': return { variant: 'info', text: 'Trung bình' };
      case 'LOW': return { variant: 'secondary', text: 'Thấp' };

      default: return { variant: 'secondary', text: st };
    }
  };

  const { variant, text } = getBadgeConfig(status);
  return <Badge variant={variant}>{text}</Badge>;
};

interface PriorityBadgeProps {
  priority: 'URGENT' | 'HIGH' | 'MEDIUM' | 'LOW' | string;
  showIcon?: boolean;
}

export const PriorityBadge: React.FC<PriorityBadgeProps> = ({ priority, showIcon = true }) => {
  const getStyle = (p: string): { variant: ShadcnBadgeProps['variant']; text: string; dotClass: string } => {
    switch (p?.toUpperCase()) {
      case 'URGENT':
        return { variant: 'destructive', text: 'Khẩn cấp', dotClass: 'bg-red-500' };
      case 'HIGH':
        return { variant: 'warning', text: 'Cao', dotClass: 'bg-amber-500' };
      case 'MEDIUM':
        return { variant: 'info', text: 'Trung bình', dotClass: 'bg-sky-500' };
      case 'LOW':
        return { variant: 'secondary', text: 'Thấp', dotClass: 'bg-slate-400' };
      default:
        return { variant: 'secondary', text: p || 'Thường', dotClass: 'bg-slate-400' };
    }
  };

  const { variant, text, dotClass } = getStyle(priority);

  return (
    <Badge variant={variant} className="gap-1.5">
      {showIcon && <span className={`h-1.5 w-1.5 rounded-full inline-block ${dotClass}`} />}
      {text}
    </Badge>
  );
};

interface FrequencyBadgeProps {
  frequency: string | number;
  interval?: number;
}

export const FrequencyBadge: React.FC<FrequencyBadgeProps> = ({ frequency, interval = 1 }) => {
  const formatFreq = (freq: string | number) => {
    if (typeof freq === 'number') return `Mỗi ${freq} ngày`;

    switch (freq?.toUpperCase()) {
      case 'DAILY': return interval === 1 ? 'Hàng ngày' : `Mỗi ${interval} ngày`;
      case 'WEEKLY': return interval === 1 ? 'Hàng tuần' : `Mỗi ${interval} tuần`;
      case 'MONTHLY': return interval === 1 ? 'Hàng tháng' : `Mỗi ${interval} tháng`;
      case 'QUARTERLY': return interval === 1 ? 'Hàng quý' : `Mỗi ${interval} quý`;
      case 'SEMI_ANNUALLY': return interval === 1 ? 'Nửa năm' : `Mỗi ${interval * 6} tháng`;
      case 'YEARLY': return interval === 1 ? 'Hàng năm' : `Mỗi ${interval} năm`;
      case 'OPERATING_HOURS': return `Mỗi ${interval} giờ chạy`;
      default: return freq || 'Định kỳ';
    }
  };

  return <Badge variant="info">{formatFreq(frequency)}</Badge>;
};
