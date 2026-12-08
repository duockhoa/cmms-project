import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { api } from '../../services/api';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { RefreshCw, Clock, CheckCircle2, AlertTriangle, Search, Camera, XCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '../common/Modal';
import { useToast } from '../common/Toast';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';
import { Badge } from '../ui/badge';
import { Card } from '../ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';

interface EquipmentOperationLogsTabProps {
  equipmentId: string;
}

interface GroupedLogSession {
  key: string;
  recordedAt: string;
  recordedByName: string;
  notes: string;
  paramValues: Record<string, {
    id: string;
    value: number;
    isOutlier: boolean;
    unit?: string;
    isVoided?: boolean;
    voidReason?: string;
    voidedByName?: string;
    voidedAt?: string;
  }>;
  outlierCount: number;
  isVoided: boolean;
  voidReason?: string;
  voidedByName?: string;
  voidedAt?: string;
  logIds: string[];
}

export const EquipmentOperationLogsTab: React.FC<EquipmentOperationLogsTabProps> = ({ equipmentId }) => {
  const toast = useToast();
  const [logs, setLogs] = useState<any[]>([]);
  const [parameters, setParameters] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebouncedValue(search, 350);
  const requestIdRef = useRef(0);
  const [voidTargetSession, setVoidTargetSession] = useState<GroupedLogSession | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [voidSubmitting, setVoidSubmitting] = useState(false);
  const navigate = useNavigate();

  const fetchData = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    try {
      setLoading(true);
      const [logsData, paramsData] = await Promise.all([
        api.getEquipmentLogs(equipmentId, debouncedSearch.trim() || undefined),
        api.getEquipmentParameters(equipmentId),
      ]);
      if (reqId !== requestIdRef.current) return;
      setLogs(Array.isArray(logsData) ? logsData : []);
      setParameters(Array.isArray(paramsData) ? paramsData : []);
    } catch (error) {
      if (reqId === requestIdRef.current) console.error('Lỗi khi tải lịch sử sổ vận hành:', error);
    } finally {
      if (reqId === requestIdRef.current) setLoading(false);
    }
  }, [equipmentId, debouncedSearch]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleVoidSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidTargetSession) return;
    if (!voidReason.trim() || voidReason.trim().length < 3) {
      toast.warning('Thiếu lý do', 'Vui lòng nhập lý do hủy kết quả sai (tối thiểu 3 ký tự).');
      return;
    }

    try {
      setVoidSubmitting(true);
      await api.voidOperationLogSession(equipmentId, {
        logIds: voidTargetSession.logIds,
        recordedAt: voidTargetSession.recordedAt,
        reason: voidReason.trim(),
      });
      await fetchData();
      toast.success('Đã đánh dấu hủy', 'Đã hủy phiên ghi nhận sổ vận hành.');
      setVoidTargetSession(null);
      setVoidReason('');
    } catch (error: any) {
      toast.error('Lỗi', error.message || 'Lỗi khi đánh dấu hủy kết quả.');
    } finally {
      setVoidSubmitting(false);
    }
  };

  // Group raw logs into Matrix by Timestamp
  const groupedSessions = useMemo<GroupedLogSession[]>(() => {
    const sessionMap = new Map<string, GroupedLogSession>();

    const sortedLogs = [...logs].sort(
      (a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime()
    );

    sortedLogs.forEach((log) => {
      const dateObj = new Date(log.recordedAt);
      const timeKey = `${dateObj.toISOString().slice(0, 19)}_${log.recordedById || log.recordedBy?.name || 'unknown'}`;

      if (!sessionMap.has(timeKey)) {
        sessionMap.set(timeKey, {
          key: timeKey,
          recordedAt: log.recordedAt,
          recordedByName: log.recordedBy?.name || 'Kỹ thuật viên',
          notes: log.notes || '',
          paramValues: {},
          outlierCount: 0,
          isVoided: Boolean(log.isVoided),
          voidReason: log.voidReason || '',
          voidedByName: log.voidedBy?.name || '',
          voidedAt: log.voidedAt || '',
          logIds: [],
        });
      }

      const session = sessionMap.get(timeKey)!;
      session.logIds.push(log.id);
      session.paramValues[log.parameterId] = {
        id: log.id,
        value: log.value,
        isOutlier: log.isOutlier,
        unit: log.parameter?.unit,
        isVoided: Boolean(log.isVoided),
        voidReason: log.voidReason,
        voidedByName: log.voidedBy?.name,
        voidedAt: log.voidedAt,
      };

      if (log.isVoided) {
        session.isVoided = true;
        if (!session.voidReason && log.voidReason) session.voidReason = log.voidReason;
        if (!session.voidedByName && log.voidedBy?.name) session.voidedByName = log.voidedBy.name;
        if (!session.voidedAt && log.voidedAt) session.voidedAt = log.voidedAt;
      } else {
        if (log.isOutlier) {
          session.outlierCount += 1;
        }
      }

      if (log.notes && !session.notes) {
        session.notes = log.notes;
      }
    });

    return Array.from(sessionMap.values());
  }, [logs]);

  const filteredSessions = useMemo(() => {
    if (!search.trim()) return groupedSessions;
    const term = search.toLowerCase();
    return groupedSessions.filter((s) => {
      const matchTime = new Date(s.recordedAt).toLocaleString('vi-VN').toLowerCase().includes(term);
      const matchUser = s.recordedByName.toLowerCase().includes(term);
      const matchNotes = s.notes.toLowerCase().includes(term);
      const matchReason = (s.voidReason || '').toLowerCase().includes(term);
      return matchTime || matchUser || matchNotes || matchReason;
    });
  }, [groupedSessions, search]);

  return (
    <div className="py-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h3 className="m-0 flex items-center gap-2 text-base font-bold text-foreground">
            <Clock size={18} className="text-primary" />
            Sổ Vận Hành &amp; Nhật Ký Giám Sát Theo Giờ
          </h3>
          <p className="mb-0 mt-1 text-xs text-muted-foreground">
            Xem lại toàn bộ bảng số liệu đo theo từng phiên ghi nhận / ca làm việc của thiết bị.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-56">
            <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Tìm giờ, người ghi, lý do..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 pl-8 text-xs"
            />
          </div>

          <Button type="button" variant="outline" size="sm" onClick={fetchData} disabled={loading} className="h-8 gap-1.5 text-xs">
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Làm mới
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={() => navigate(`/equipment/${equipmentId}/operation-log-form`)}
            className="h-8 gap-1.5 text-xs"
            title="Bắt buộc quét mã QR tại máy để ghi ca"
          >
            <Camera size={13} /> Quét QR
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="py-10 text-center text-sm text-muted-foreground">
          <RefreshCw size={22} className="mx-auto mb-2 animate-spin" />
          Đang tải nhật ký sổ vận hành...
        </div>
      ) : filteredSessions.length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">
          Chưa có dữ liệu vận hành nào được ghi nhận cho thiết bị này.
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table className="whitespace-nowrap">
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="w-[50px] text-center">STT</TableHead>
                  <TableHead className="w-[155px]">Thời gian ghi</TableHead>
                  <TableHead className="w-[145px]">Người ghi</TableHead>
                  {parameters.map((p) => (
                    <TableHead key={p.id} className="min-w-[110px] text-center">
                      <div>{p.name}</div>
                      <div className="text-[11px] font-medium text-muted-foreground">
                        {p.unit ? `(${p.unit})` : ''}{' '}
                        {p.minSpec !== null && p.maxSpec !== null
                          ? `[${p.minSpec}~${p.maxSpec}]`
                          : p.minSpec !== null
                          ? `[≥${p.minSpec}]`
                          : p.maxSpec !== null
                          ? `[≤${p.maxSpec}]`
                          : ''}
                      </div>
                    </TableHead>
                  ))}
                  <TableHead className="w-[125px] text-center">Đánh giá</TableHead>
                  <TableHead className="min-w-[150px]">Ghi chú / Lý do hủy</TableHead>
                  <TableHead className="w-[110px] text-center">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredSessions.map((session, idx) => {
                  const hasOutlier = session.outlierCount > 0;
                  const dateObj = new Date(session.recordedAt);
                  const timeStr = dateObj.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                  const dateStr = dateObj.toLocaleDateString('vi-VN');

                  return (
                    <TableRow
                      key={session.key}
                      className={
                        session.isVoided
                          ? 'bg-muted/40 opacity-80'
                          : hasOutlier
                          ? 'bg-destructive/[0.04]'
                          : undefined
                      }
                    >
                      <TableCell className="text-center text-xs text-muted-foreground">{idx + 1}</TableCell>
                      <TableCell>
                        <div className={`text-xs font-bold ${session.isVoided ? 'text-muted-foreground' : 'text-foreground'}`}>{timeStr}</div>
                        <div className="text-[11.5px] text-muted-foreground">{dateStr}</div>
                      </TableCell>
                      <TableCell className="text-xs font-semibold text-foreground">{session.recordedByName}</TableCell>

                      {parameters.map((p) => {
                        const valObj = session.paramValues[p.id];
                        if (!valObj) {
                          return <TableCell key={p.id} className="text-center text-muted-foreground">—</TableCell>;
                        }

                        const isItemVoided = session.isVoided || valObj.isVoided;
                        return (
                          <TableCell key={p.id} className="text-center">
                            {isItemVoided ? (
                              <span className="text-xs text-muted-foreground line-through" title="Giá trị đã đánh dấu hủy">
                                {valObj.value}
                              </span>
                            ) : valObj.isOutlier ? (
                              <Badge variant="outline" className="border-destructive/40 bg-destructive/10 px-2 py-0.5 text-xs font-bold text-destructive">
                                ⚠️ {valObj.value}
                              </Badge>
                            ) : (
                              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                                {valObj.value}
                              </span>
                            )}
                          </TableCell>
                        );
                      })}

                      <TableCell className="text-center">
                        {session.isVoided ? (
                          <Badge variant="secondary" className="text-[11px] font-bold">
                            🚫 Đã hủy
                          </Badge>
                        ) : hasOutlier ? (
                          <Badge variant="outline" className="gap-1 border-destructive/40 bg-destructive/10 text-[11px] font-bold text-destructive">
                            <AlertTriangle size={12} /> {session.outlierCount} vượt ngưỡng
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="gap-1 border-emerald-300 bg-emerald-500/10 text-[11px] font-semibold text-emerald-700 dark:border-emerald-800 dark:text-emerald-400">
                            <CheckCircle2 size={12} /> Đạt chuẩn
                          </Badge>
                        )}
                      </TableCell>

                      <TableCell className="whitespace-normal text-xs text-muted-foreground">
                        {session.notes && <div>{session.notes}</div>}
                        {session.isVoided && (
                          <div className="mt-0.5 text-[11px] font-semibold text-destructive">
                            🚫 Hủy bởi {session.voidedByName}: {session.voidReason}
                          </div>
                        )}
                        {!session.notes && !session.isVoided && '—'}
                      </TableCell>

                      <TableCell className="text-center">
                        {session.isVoided ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => navigate(`/equipment/${equipmentId}/operation-log-form`)}
                            className="h-7 gap-1 px-2 text-[11px] text-primary"
                            title="Quét QR tại máy để ghi nhận lại số liệu đúng"
                          >
                            <Camera size={11} /> Nhập lại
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
                            className="h-7 gap-1 border-destructive/40 px-2 text-[11px] text-destructive hover:bg-destructive/10 hover:text-destructive"
                            title="Đánh dấu hủy kết quả sai (kết quả vẫn được lưu vết kiểm toán)"
                          >
                            <XCircle size={11} /> Báo sai
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      {/* Modal: Xác nhận đánh dấu hủy kết quả sai (GxP Data Integrity Compliant) */}
      <Modal
        isOpen={Boolean(voidTargetSession)}
        onClose={() => !voidSubmitting && setVoidTargetSession(null)}
        title="Đánh dấu Hủy kết quả sai"
        maxWidth="480px"
      >
        {voidTargetSession && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2.5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-500/20 text-rose-600 dark:text-rose-400">
                <XCircle className="h-5 w-5" />
              </div>
              <div className="text-xs text-muted-foreground">
                Phiên ghi lúc:{' '}
                <strong className="text-foreground">
                  {new Date(voidTargetSession.recordedAt).toLocaleString('vi-VN')}
                </strong>{' '}
                ({voidTargetSession.recordedByName})
              </div>
            </div>

            <form onSubmit={handleVoidSubmit} className="flex flex-col gap-4">
              <div className="space-y-1.5">
                <Label className="text-[13px] font-semibold">
                  Lý do hủy kết quả sai <span className="text-destructive">*</span>
                </Label>
                <Textarea
                  rows={3}
                  required
                  placeholder="Ví dụ: Nhập nhầm thang đo áp suất, đọc nhầm đồng hồ, thao tác nhầm thiết bị..."
                  value={voidReason}
                  onChange={(e) => setVoidReason(e.target.value)}
                />
              </div>

              {/* Quick Reason Suggestion Chips */}
              <div className="space-y-1.5">
                <div className="text-[11.5px] text-muted-foreground">Gợi ý nhanh:</div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    'Nhập nhầm số liệu',
                    'Đọc nhầm thang đo',
                    'Thiết bị vừa bảo trì chưa reset',
                    'Thao tác nhầm phiên ghi',
                  ].map((preset) => (
                    <Button
                      key={preset}
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2 text-[11px]"
                      onClick={() => setVoidReason(preset)}
                    >
                      + {preset}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-border pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={voidSubmitting}
                  onClick={() => setVoidTargetSession(null)}
                >
                  Đóng
                </Button>
                <Button
                  type="submit"
                  variant="destructive"
                  size="sm"
                  disabled={voidSubmitting || !voidReason.trim()}
                  className="gap-1.5"
                >
                  {voidSubmitting ? (
                    <>
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" /> Đang đánh dấu...
                    </>
                  ) : (
                    <>
                      <XCircle className="h-3.5 w-3.5" /> Xác nhận Đánh dấu Hủy
                    </>
                  )}
                </Button>
              </div>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
};
