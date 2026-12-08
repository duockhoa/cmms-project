import React, { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '../../services/api';
import { useToast, useConfirmDialog } from '../common/Toast';
import { usePermissions } from '../../hooks/usePermissions';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { Activity, Clock, PowerOff, RefreshCw, Search, X } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Badge } from '../ui/badge';
import { Card } from '../ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';

interface ConnectionLog {
  id: string;
  userId: string;
  hrmId?: string | null;
  userName: string;
  department?: string | null;
  role: string;
  socketId?: string | null;
  status: 'CONNECTED' | 'RECONNECTING' | 'DISCONNECTED';
  connectedAt: string;
  lastSeenAt: string;
  disconnectedAt?: string | null;
  reconnectCount: number;
  ipAddress?: string | null;
  userAgent?: string | null;
}

interface ConnectionStats {
  connected: number;
  reconnecting: number;
  disconnected: number;
}

const selectClassName =
  'flex h-9 w-[180px] rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring';

function formatDateTime(dateStr?: string | Date | null): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '—';
  const pad = (n: number) => n.toString().padStart(2, '0');
  const hh = pad(d.getHours());
  const mm = pad(d.getMinutes());
  const ss = pad(d.getSeconds());
  const DD = pad(d.getDate());
  const MM = pad(d.getMonth() + 1);
  const YYYY = d.getFullYear();
  return `${hh}:${mm}:${ss} ${DD}/${MM}/${YYYY}`;
}

function formatDuration(startStr: string | Date, endStr?: string | Date | null): string {
  if (!startStr) return '—';
  const start = new Date(startStr).getTime();
  const end = endStr ? new Date(endStr).getTime() : Date.now();
  const diffSec = Math.max(0, Math.floor((end - start) / 1000));

  if (diffSec < 60) return `${diffSec} giây`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút`;
  const diffHr = Math.floor(diffMin / 60);
  const remMin = diffMin % 60;
  if (diffHr < 24) {
    return remMin > 0 ? `${diffHr} giờ ${remMin} phút` : `${diffHr} giờ`;
  }
  const diffDays = Math.floor(diffHr / 24);
  const remHr = diffHr % 24;
  return remHr > 0 ? `${diffDays} ngày ${remHr} giờ` : `${diffDays} ngày`;
}

export const ConnectionLogsSettingsTab: React.FC = () => {
  const { can } = usePermissions();
  const toast = useToast();
  const { confirm } = useConfirmDialog();

  const [logs, setLogs] = useState<ConnectionLog[]>([]);
  const [stats, setStats] = useState<ConnectionStats>({ connected: 0, reconnecting: 0, disconnected: 0 });
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearchTerm = useDebouncedValue(searchTerm, 350);
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [disconnectingId, setDisconnectingId] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const fetchLogs = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    try {
      const res = await api.getUserConnections({
        status: statusFilter,
        search: debouncedSearchTerm.trim() || undefined,
        page,
        limit: 15,
      });

      if (res) {
        setLogs(res.items || []);
        if (res.stats) {
          setStats(res.stats);
        }
        if (res.meta) {
          setTotalPages(res.meta.totalPages || 1);
          setTotalCount(res.meta.total || 0);
        }
      }
    } catch (err: any) {
      if (!isSilent) {
        toast.error('Không thể tải lịch sử kết nối: ' + (err?.message || 'Lỗi hệ thống'));
      }
    } finally {
      if (!isSilent) setLoading(false);
    }
  }, [statusFilter, debouncedSearchTerm, page, toast]);

  useEffect(() => {
    fetchLogs(false);
  }, [fetchLogs]);

  useEffect(() => {
    if (autoRefresh) {
      timerRef.current = setInterval(() => {
        fetchLogs(true);
      }, 10000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [autoRefresh, fetchLogs]);

  const handleStatusCardClick = (status: string) => {
    setPage(1);
    setStatusFilter(prev => prev === status ? 'ALL' : status);
  };

  const handleForceDisconnect = async (log: ConnectionLog) => {
    const ok = await confirm(
      'Xác nhận ngắt kết nối phiên',
      `Bạn có chắc chắn muốn ngắt phiên kết nối của "${log.userName}" (${log.hrmId || 'Không có mã HRM'})? Người dùng sẽ bị ngắt kết nối WebSocket ngay lập tức.`,
      {
        confirmText: 'Ngắt kết nối',
        cancelText: 'Hủy',
        type: 'danger',
      }
    );

    if (!ok) return;

    setDisconnectingId(log.id);
    try {
      await api.forceDisconnectUserSession(log.id);
      toast.success(`Đã ngắt phiên kết nối của ${log.userName}`);
      fetchLogs(true);
    } catch (err: any) {
      toast.error('Lỗi khi ngắt phiên kết nối: ' + (err?.message || 'Thao tác thất bại'));
    } finally {
      setDisconnectingId(null);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Tab Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="m-0 text-lg font-bold text-foreground">
            Lịch sử kết nối
          </h2>
        </div>

        <div className="flex items-center gap-3">
          <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            Tự động làm mới (10s)
          </label>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => fetchLogs(false)}
            disabled={loading}
            className="gap-1.5"
            title="Làm mới dữ liệu"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Làm mới
          </Button>
        </div>
      </div>

      {/* Metric Cards Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {/* Card 1: Connected */}
        <Card
          onClick={() => handleStatusCardClick('CONNECTED')}
          className={`flex cursor-pointer items-start justify-between p-4 transition-all ${
            statusFilter === 'CONNECTED' || statusFilter === 'ALL'
              ? 'border-primary/60 bg-primary/5 ring-1 ring-primary/20'
              : 'hover:border-primary/30'
          }`}
        >
          <div>
            <div className="mb-2 text-xs font-medium text-muted-foreground">
              Đang kết nối
            </div>
            <div className="text-2xl font-bold leading-none text-foreground">
              {stats.connected.toLocaleString('vi-VN')}
            </div>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <Activity size={19} />
          </div>
        </Card>

        {/* Card 2: Reconnecting */}
        <Card
          onClick={() => handleStatusCardClick('RECONNECTING')}
          className={`flex cursor-pointer items-start justify-between p-4 transition-all ${
            statusFilter === 'RECONNECTING'
              ? 'border-amber-500/60 bg-amber-500/10 ring-1 ring-amber-500/20'
              : 'hover:border-amber-500/30'
          }`}
        >
          <div>
            <div className="mb-2 text-xs font-medium text-muted-foreground">
              Chờ kết nối lại
            </div>
            <div className="text-2xl font-bold leading-none text-foreground">
              {stats.reconnecting.toLocaleString('vi-VN')}
            </div>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <Clock size={19} />
          </div>
        </Card>

        {/* Card 3: Disconnected */}
        <Card
          onClick={() => handleStatusCardClick('DISCONNECTED')}
          className={`flex cursor-pointer items-start justify-between p-4 transition-all ${
            statusFilter === 'DISCONNECTED'
              ? 'border-muted-foreground/50 bg-muted/50 ring-1 ring-muted-foreground/20'
              : 'hover:border-muted-foreground/30'
          }`}
        >
          <div>
            <div className="mb-2 text-xs font-medium text-muted-foreground">
              Đã kết thúc
            </div>
            <div className="text-2xl font-bold leading-none text-foreground">
              {stats.disconnected.toLocaleString('vi-VN')}
            </div>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <PowerOff size={18} />
          </div>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[240px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Tìm kiếm..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            className="pl-9 pr-8"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => { setSearchTerm(''); setPage(1); }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 border-0 bg-transparent p-0.5 text-muted-foreground hover:text-foreground"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className={selectClassName}
        >
          <option value="ALL">Tất cả trạng thái</option>
          <option value="CONNECTED">Đang kết nối</option>
          <option value="RECONNECTING">Chờ kết nối lại</option>
          <option value="DISCONNECTED">Đã kết thúc</option>
        </select>
      </div>

      {/* Main Table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Phiên / Người dùng</TableHead>
                <TableHead>Mở EBR lúc</TableHead>
                <TableHead>Lần cuối kết nối</TableHead>
                <TableHead>Ngắt / Kết thúc lúc</TableHead>
                <TableHead>Thời lượng phiên</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead className="text-center">Số lần kết nối</TableHead>
                <TableHead>Địa chỉ IP</TableHead>
                <TableHead>Thiết bị / Trình duyệt</TableHead>
                <TableHead className="text-center">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="py-10 text-center text-muted-foreground">
                    <RefreshCw size={22} className="mx-auto mb-2 animate-spin" />
                    <div>Đang tải dữ liệu phiên làm việc...</div>
                  </TableCell>
                </TableRow>
              ) : logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="py-10 text-center text-muted-foreground">
                    Không có dữ liệu phiên kết nối.
                  </TableCell>
                </TableRow>
              ) : (
                logs.map((log) => {
                  const shortId = log.id.length > 8 ? log.id.slice(-6) : log.id;
                  const isOnline = log.status === 'CONNECTED';
                  const isReconnecting = log.status === 'RECONNECTING';

                  return (
                    <TableRow
                      key={log.id}
                      className={isOnline ? 'bg-emerald-500/[0.03]' : undefined}
                    >
                      <TableCell>
                        <div className="text-sm font-semibold text-foreground">
                          {log.userName || 'Chưa định danh'}
                        </div>
                        <div className="mt-0.5 text-[11.5px] text-muted-foreground">
                          #{shortId} - {log.hrmId || 'Không có mã'}
                        </div>
                      </TableCell>

                      <TableCell className="whitespace-nowrap text-xs">
                        {formatDateTime(log.connectedAt)}
                      </TableCell>

                      <TableCell className="whitespace-nowrap text-xs">
                        {formatDateTime(log.lastSeenAt)}
                      </TableCell>

                      <TableCell className={`whitespace-nowrap text-xs ${log.disconnectedAt ? 'text-foreground' : 'text-muted-foreground'}`}>
                        {log.disconnectedAt ? formatDateTime(log.disconnectedAt) : '—'}
                      </TableCell>

                      <TableCell className="whitespace-nowrap text-xs font-medium">
                        {formatDuration(log.connectedAt, log.disconnectedAt)}
                      </TableCell>

                      <TableCell className="whitespace-nowrap">
                        {isOnline ? (
                          <Badge variant="outline" className="gap-1.5 border-emerald-300 bg-emerald-500/10 text-emerald-700 dark:border-emerald-800 dark:text-emerald-400">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            Đang kết nối
                          </Badge>
                        ) : isReconnecting ? (
                          <Badge variant="outline" className="gap-1.5 border-amber-300 bg-amber-500/10 text-amber-700 dark:border-amber-800 dark:text-amber-400">
                            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                            Chờ kết nối lại
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="gap-1.5 text-muted-foreground">
                            <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/60" />
                            Đã kết thúc
                          </Badge>
                        )}
                      </TableCell>

                      <TableCell className="text-center text-xs">
                        {log.reconnectCount || 1}
                      </TableCell>

                      <TableCell className="whitespace-nowrap text-xs">
                        {log.ipAddress || '—'}
                      </TableCell>

                      <TableCell className="max-w-[280px]">
                        <div
                          title={log.userAgent || 'Không có thông tin'}
                          className="truncate text-xs text-muted-foreground"
                        >
                          {log.userAgent || '—'}
                        </div>
                      </TableCell>

                      <TableCell className="whitespace-nowrap text-center">
                        {isOnline && can('settings:users') ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleForceDisconnect(log)}
                            disabled={disconnectingId === log.id}
                            className="h-7 gap-1 border-destructive/40 px-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                            title="Buộc ngắt kết nối phiên này"
                          >
                            <PowerOff size={12} />
                            Ngắt kết nối
                          </Button>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* Pagination Footer */}
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <div>
          Tổng: <strong className="text-foreground">{totalCount.toLocaleString('vi-VN')}</strong> phiên
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1 || loading}
          >
            &lt; Trước
          </Button>
          <span>
            Trang <strong className="text-foreground">{page}</strong> / {totalPages || 1}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages || loading}
          >
            Sau &gt;
          </Button>
        </div>
      </div>
    </div>
  );
};
