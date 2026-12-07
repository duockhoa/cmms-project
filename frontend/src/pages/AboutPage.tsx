import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FeedbackModal } from '../components/feedback/FeedbackModal';
import { MessageSquarePlus, ListFilter, Home } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';

export const AboutPage: React.FC = () => {
  const navigate = useNavigate();
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);

  return (
    <div className="mx-auto max-w-3xl py-4">
      <Card>
        <CardContent className="p-6 sm:p-10 space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <img
                src="/dkpharmalogo.png"
                alt="DKPharma Logo"
                className="h-12 sm:h-14 object-contain"
              />
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
                  DK.QLTB
                </h1>
                <span className="text-xs font-medium text-muted-foreground">Phiên bản 1.0</span>
              </div>
            </div>
            <Badge variant="outline" className="text-xs font-bold px-2.5 py-1">
              16+
            </Badge>
          </div>

          <Separator />

          <div className="space-y-3 text-sm leading-relaxed text-foreground">
            <p>
              Ứng dụng được phát triển bởi <strong>Tổ Chuyển đổi số Công ty Cổ phần Dược Khoa</strong>.
              Hỗ trợ kỹ thuật: <strong>Lê Hoàng Cương - 0898729669</strong>.
            </p>
            <p className="text-muted-foreground">
              Bản quyền ứng dụng thuộc <strong>Công ty Cổ phần Dược Khoa</strong>. Mọi hành vi sao chép,
              khai thác hoặc sử dụng lại khi chưa được cho phép đều được xem là vi phạm quyền sở hữu trí tuệ.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button variant="outline" onClick={() => setIsFeedbackOpen(true)} className="gap-1.5 border-primary/40 text-primary">
              <MessageSquarePlus className="h-4 w-4" /> Góp ý & Báo lỗi
            </Button>
            <Button variant="outline" onClick={() => navigate('/feedbacks')} className="gap-1.5">
              <ListFilter className="h-4 w-4" /> Danh sách yêu cầu
            </Button>
            <Button onClick={() => navigate('/')} className="gap-1.5">
              <Home className="h-4 w-4" /> Trang chủ
            </Button>
          </div>
        </CardContent>
      </Card>

      <FeedbackModal
        isOpen={isFeedbackOpen}
        onClose={() => setIsFeedbackOpen(false)}
        onSuccess={() => navigate('/feedbacks')}
      />
    </div>
  );
};
