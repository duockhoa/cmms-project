import React, { useState, useEffect } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { api } from '../../services/api';
import { useToast } from '../common/Toast';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Badge } from '../ui/badge';
import { Card } from '../ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';

const selectClassName =
  'flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-xs font-medium text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

export const IncidentResponseKpiSection: React.FC = () => {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<any>(null);

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [supportDept, setSupportDept] = useState('');

  const loadKpiData = async () => {
    setLoading(true);
    try {
      const res = await api.getIncidentResponseKpiReport({
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        supportDepartment: supportDept || undefined,
      });
      setData(res);
    } catch (err: any) {
      showToast('error', err.message || 'Lỗi khi tải báo cáo KPI phản hồi sự cố');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadKpiData();
  }, [startDate, endDate, supportDept]);

  const overall = data?.overall || {
    totalIncidents: 0,
    respondedWithin4hCount: 0,
    overdueResponseCount: 0,
    responseRateWithin4h: 100,
    averageResponseHours: 0,
    targetRate: 95,
    status: 'EXCELLENT',
  };

  const getStatusBadge = (rate: number, target: number = 95) => {
    if (rate >= 98) {
      return (
        <Badge variant="outline" className="border-emerald-300 bg-emerald-500/10 text-[11px] font-bold text-emerald-700 dark:border-emerald-800 dark:text-emerald-400">
          Xuất sắc (≥98%)
        </Badge>
      );
    }
    if (rate >= target) {
      return (
        <Badge variant="outline" className="border-primary/30 bg-primary/10 text-[11px] font-bold text-primary">
          Đạt chỉ tiêu (≥95%)
        </Badge>
      );
    }
    if (rate >= 90) {
      return (
        <Badge variant="outline" className="border-amber-300 bg-amber-500/10 text-[11px] font-bold text-amber-700 dark:border-amber-800 dark:text-amber-400">
          Cảnh báo (90-95%)
        </Badge>
      );
    }
    return (
      <Badge variant="outline" className="border-destructive/40 bg-destructive/10 text-[11px] font-bold text-destructive">
        Không đạt (&lt;90%)
      </Badge>
    );
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Header & Bộ lọc */}
      <Card className="p-5">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="m-0 text-base font-extrabold text-foreground">
              🎯 KPI Phản hồi sự cố thiết bị trong 4 giờ làm việc
            </h3>
            <p className="mb-0 mt-1 text-xs text-muted-foreground">
              Đo lường thời gian từ lúc giao việc cho KTV đến khi có mặt điền Form đánh giá sơ bộ trong khung giờ làm việc 8h00 - 17h00 (Mục tiêu: ≥ 95%)
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={loadKpiData} disabled={loading} className="gap-1.5 font-semibold">
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Làm mới
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-muted-foreground">Từ ngày</Label>
            <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="h-9 text-xs" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-muted-foreground">Đến ngày</Label>
            <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="h-9 text-xs" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs font-semibold text-muted-foreground">Bộ phận hỗ trợ</Label>
            <select className={selectClassName} value={supportDept} onChange={(e) => setSupportDept(e.target.value)}>
              <option value="">Tất cả bộ phận hỗ trợ</option>
              <option value="Cơ điện">Xưởng Cơ điện</option>
              <option value="Bảo trì">Tổ Bảo trì</option>
              <option value="Kỹ thuật">Phòng Kỹ thuật</option>
              <option value="Tiện ích">Bộ phận Tiện ích</option>
            </select>
          </div>
        </div>
      </Card>

      {/* KPI Cards Overview */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="p-4">
          <div className="text-xs font-semibold text-muted-foreground">Tỉ lệ phản hồi ≤ 4h (Chấm KPI)</div>
          <div className={`my-1 text-2xl font-extrabold ${overall.responseRateWithin4h >= 95 ? 'text-emerald-600 dark:text-emerald-400' : 'text-destructive'}`}>
            {overall.responseRateWithin4h}%
          </div>
          <div className="flex items-center gap-1.5">{getStatusBadge(overall.responseRateWithin4h)}</div>
        </Card>

        <Card className="p-4">
          <div className="text-xs font-semibold text-muted-foreground">Tổng sự cố phát sinh</div>
          <div className="my-1 text-2xl font-extrabold text-foreground">{overall.totalIncidents}</div>
          <div className="text-xs text-muted-foreground">Trong khoảng thời gian chọn</div>
        </Card>

        <Card className="p-4">
          <div className="text-xs font-semibold text-muted-foreground">Phản hồi đúng hạn (≤ 4h)</div>
          <div className="my-1 text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">{overall.respondedWithin4hCount}</div>
          <div className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            {overall.totalIncidents > 0 ? Math.round((overall.respondedWithin4hCount / overall.totalIncidents) * 100) : 100}% tổng sự cố
          </div>
        </Card>

        <Card className="p-4">
          <div className="text-xs font-semibold text-muted-foreground">Trễ hạn (&gt; 4h)</div>
          <div className="my-1 text-2xl font-extrabold text-destructive">{overall.overdueResponseCount}</div>
          <div className="text-xs font-semibold text-destructive">Cần giải trình trừ điểm KPI</div>
        </Card>

        <Card className="p-4">
          <div className="text-xs font-semibold text-muted-foreground">Thời gian phản hồi TB</div>
          <div className="my-1 text-2xl font-extrabold text-sky-600 dark:text-sky-400">{overall.averageResponseHours}h</div>
          <div className="text-xs text-muted-foreground">Kể từ lúc xưởng gửi yêu cầu</div>
        </Card>
      </div>

      {/* Bảng chấm điểm KPI theo Bộ phận hỗ trợ */}
      <Card className="p-5">
        <h4 className="mb-3 mt-0 text-sm font-extrabold text-foreground">
          📋 Bảng chấm điểm KPI theo Bộ phận hỗ trợ
        </h4>
        <div className="overflow-x-auto rounded-lg border border-border">
          <Table className="text-xs">
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Bộ phận hỗ trợ</TableHead>
                <TableHead className="text-center">Tổng sự cố</TableHead>
                <TableHead className="text-center">Đúng hạn (≤4h)</TableHead>
                <TableHead className="text-center">Trễ hạn (&gt;4h)</TableHead>
                <TableHead className="text-center">Tỉ lệ đúng hạn (%)</TableHead>
                <TableHead className="text-center">TG phản hồi TB</TableHead>
                <TableHead className="text-center">Đánh giá KPI (≥95%)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data?.bySupportDepartment?.length > 0 ? (
                data.bySupportDepartment.map((dept: any) => (
                  <TableRow key={dept.department}>
                    <TableCell className="font-bold text-foreground">{dept.department}</TableCell>
                    <TableCell className="text-center font-semibold">{dept.totalIncidents}</TableCell>
                    <TableCell className="text-center font-bold text-emerald-600 dark:text-emerald-400">{dept.respondedWithin4hCount}</TableCell>
                    <TableCell className={`text-center font-bold ${dept.overdueResponseCount > 0 ? 'text-destructive' : 'text-muted-foreground'}`}>
                      {dept.overdueResponseCount}
                    </TableCell>
                    <TableCell className="text-center">
                      <strong className={`text-sm ${dept.responseRateWithin4h >= 95 ? 'text-emerald-600 dark:text-emerald-400' : 'text-destructive'}`}>
                        {dept.responseRateWithin4h}%
                      </strong>
                    </TableCell>
                    <TableCell className="text-center">{dept.averageResponseHours} giờ</TableCell>
                    <TableCell className="text-center">{getStatusBadge(dept.responseRateWithin4h)}</TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={7} className="py-6 text-center text-muted-foreground">
                    Chưa có dữ liệu sự cố trong khoảng thời gian này
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* Danh sách sự cố trễ hạn > 4h */}
      {data?.overdueIncidents?.length > 0 && (
        <Card className="border-destructive/30 p-5">
          <div className="mb-3 flex items-center gap-2">
            <AlertTriangle size={18} className="text-destructive" />
            <h4 className="m-0 text-sm font-extrabold text-destructive">
              ⚠️ Danh sách sự cố trễ hạn phản hồi (&gt; 4 giờ làm việc) — Cần đối soát giải trình
            </h4>
          </div>
          <div className="overflow-x-auto rounded-lg border border-destructive/20">
            <Table className="text-xs">
              <TableHeader>
                <TableRow className="bg-destructive/10">
                  <TableHead>Mã sự cố</TableHead>
                  <TableHead>Thiết bị</TableHead>
                  <TableHead>Xưởng báo</TableHead>
                  <TableHead>Bộ phận hỗ trợ</TableHead>
                  <TableHead>Thời điểm giao KTV</TableHead>
                  <TableHead>Thời gian chờ</TableHead>
                  <TableHead>Hiện trạng / Trạng thái</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.overdueIncidents.map((inc: any) => (
                  <TableRow key={inc.requestId}>
                    <TableCell className="font-bold text-primary">{inc.requestCode}</TableCell>
                    <TableCell>
                      <strong>{inc.equipmentCode}</strong> - {inc.equipmentName}
                    </TableCell>
                    <TableCell>{inc.workshop}</TableCell>
                    <TableCell className="font-semibold">{inc.supportDepartment}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {inc.assignedAt ? new Date(inc.assignedAt).toLocaleString('vi-VN') : new Date(inc.requestCreatedAt).toLocaleString('vi-VN')}
                    </TableCell>
                    <TableCell className="font-extrabold text-destructive">{inc.hoursWaited} giờ làm việc</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="border-destructive/40 bg-destructive/10 text-[11px] font-semibold text-destructive">
                        {inc.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}
    </div>
  );
};
