import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  RefreshCw,
  Settings,
  Send,
  Clock,
  Power,
  PowerOff,
  AlertTriangle,
  CheckCircle2,
  Mail,
  Loader2,
  Calendar,
  ExternalLink,
  History,
  Plus,
  X,
  Users,
  Search,
  Link2,
  ShieldAlert,
} from 'lucide-react';
import { removeVietnameseTones } from '@/components/common/SearchableSelect';
import { api } from '@/services/api';
import { useToast } from '@/components/common/Toast';
import { usePermissions } from '@/hooks/usePermissions';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';

interface ScheduleConfig {
  enabled: boolean;
  sheetUrl: string;
  recipientEmails: string[];
  recipientMode?: 'CUSTOM_ONLY' | 'ATTENDANCE_SHIFT' | 'ATTENDANCE_SHIFT_PLUS_CUSTOM';
  attendanceDepartment?: string;
  fallbackToCustomWhenNoShift?: boolean;
  enableMismatchAlert?: boolean;
  earlyOnGraceMinutes?: number;
  earlyOffGraceMinutes?: number;
  forgotOnMinutes?: number;
  anomalyAlertEmails?: string[];
  onOffsets: number[];
  offOffsets: number[];
  syncIntervalMinutes: number;
  lastSyncedAt?: string | null;
  lastSyncSummary?: {
    sheetTitle?: string;
    sheetMonth?: number | null;
    sheetYear?: number | null;
    entriesCount?: number;
    monthMismatch?: boolean;
    error?: string | null;
  } | null;
}

interface ScheduleSlot {
  actionType: 'ON' | 'OFF';
  scheduledTime: string;
  items: Array<{
    id: string;
    equipmentName: string;
    groupName: string | null;
    turnOnTime: string | null;
    turnOffTime: string | null;
  }>;
  reminders: Array<{
    offsetMinutes: number;
    triggerTime: string;
    dedupeKey: string;
    status: 'SENT' | 'SIMULATED' | 'FAILED' | 'PENDING' | 'MISSED';
    sentAt: string | null;
  }>;
}

interface ReminderLog {
  id: string;
  scheduleDate: string;
  actionType: 'ON' | 'OFF';
  scheduledTime: string;
  offsetMinutes: number;
  equipmentCount: number;
  equipmentNames: string[];
  recipients: string[];
  status: string;
  errorMessage?: string | null;
  sentAt: string;
}

function getLocalDateStr(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatOffsetLabel(actionType: 'ON' | 'OFF', offset: number): string {
  const abs = Math.abs(offset);
  if (actionType === 'ON') {
    return offset < 0 ? `Trước ${abs}p` : `Sau ${abs}p`;
  }
  return offset < 0 ? `Trước tắt ${abs}p` : `Quá tắt +${abs}p`;
}

function renderReminderBadge(status: string, triggerTime: string, label: string) {
  const map: Record<string, string> = {
    SENT: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    SIMULATED: 'bg-sky-50 text-sky-700 border-sky-200',
    FAILED: 'bg-red-50 text-red-700 border-red-200',
    PENDING: 'bg-amber-50 text-amber-800 border-amber-200',
    MISSED: 'bg-slate-100 text-slate-500 border-slate-200',
  };
  const statusText: Record<string, string> = {
    SENT: 'Đã gửi',
    SIMULATED: 'Giả lập',
    FAILED: 'Lỗi',
    PENDING: 'Chờ gửi',
    MISSED: 'Đã qua',
  };
  return (
    <Badge
      key={`${triggerTime}-${label}`}
      variant="outline"
      className={`text-[11px] font-normal gap-1 ${map[status] || map.PENDING}`}
    >
      <Clock className="h-3 w-3" />
      <span className="font-mono font-semibold">{triggerTime}</span>
      <span>({label})</span>
      <span>• {statusText[status] || status}</span>
    </Badge>
  );
}

export const UtilityOperationScheduleTab: React.FC = () => {
  const toast = useToast();
  const { can } = usePermissions();
  const canManage = can('utilities:manage_points') || can('settings:system');

  const [selectedDate, setSelectedDate] = useState(() => getLocalDateStr(0));
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [slots, setSlots] = useState<ScheduleSlot[]>([]);
  const [entries, setEntries] = useState<any[]>([]);
  const [config, setConfig] = useState<ScheduleConfig | null>(null);
  const [logs, setLogs] = useState<ReminderLog[]>([]);
  const [anomalies, setAnomalies] = useState<any[]>([]);
  const [vietnamNow, setVietnamNow] = useState('');

  // Mapping dialog state
  const [mappingOpen, setMappingOpen] = useState(false);
  const [mappingLoading, setMappingLoading] = useState(false);
  const [savingMappings, setSavingMappings] = useState(false);
  const [mappingRows, setMappingRows] = useState<
    Array<{
      sheetEquipmentName: string;
      groupName?: string | null;
      manualPointId: string | null;
      suggestedPointId: string | null;
      effectivePointId: string | null;
    }>
  >([]);
  const [auxPoints, setAuxPoints] = useState<Array<{ id: string; code: string; name: string }>>([]);

  // Settings Modal state
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [formEnabled, setFormEnabled] = useState(true);
  const [formSheetUrl, setFormSheetUrl] = useState('');
  const [formRecipients, setFormRecipients] = useState<string[]>([]);
  const [formRecipientMode, setFormRecipientMode] = useState<
    'CUSTOM_ONLY' | 'ATTENDANCE_SHIFT' | 'ATTENDANCE_SHIFT_PLUS_CUSTOM'
  >('CUSTOM_ONLY');
  const [formAttendanceDept, setFormAttendanceDept] = useState('Cơ Điện');
  const [formFallbackCustom, setFormFallbackCustom] = useState(true);
  const [formEnableMismatch, setFormEnableMismatch] = useState(true);
  const [formEarlyOnGrace, setFormEarlyOnGrace] = useState('20');
  const [formEarlyOffGrace, setFormEarlyOffGrace] = useState('15');
  const [formForgotOnMin, setFormForgotOnMin] = useState('10');
  const [formAnomalyEmails, setFormAnomalyEmails] = useState('');
  const [newEmailInput, setNewEmailInput] = useState('');
  const [formOnOffsets, setFormOnOffsets] = useState('-10, -5');
  const [formOffOffsets, setFormOffOffsets] = useState('-5, 5');
  const [formSyncInterval, setFormSyncInterval] = useState('10');
  const [onDutyByTime, setOnDutyByTime] = useState<
    Record<
      string,
      {
        loading?: boolean;
        emails: string[];
        onDutyStaff: Array<{ fullName: string; email?: string | null; shiftName?: string }>;
        source?: string;
      }
    >
  >({});
  const [staffSuggestions, setStaffSuggestions] = useState<
    Array<{ id: string; name: string; email: string; department?: string }>
  >([]);
  const [staffSearch, setStaffSearch] = useState('');
  const [staffDeptFilter, setStaffDeptFilter] = useState('ALL');

  // Test send state
  const [testModalOpen, setTestModalOpen] = useState(false);
  const [testAction, setTestAction] = useState<'ON' | 'OFF'>('ON');
  const [testTime, setTestTime] = useState('');
  const [testOffset, setTestOffset] = useState('-10');
  const [testOverrideEmail, setTestOverrideEmail] = useState('');
  const [sendingTest, setSendingTest] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [schedRes, logsRes, anomRes] = await Promise.all([
        api.getUtilityOperationSchedule(selectedDate),
        api.getUtilityOperationScheduleLogs({ date: selectedDate, limit: 30 }),
        api.getUtilityScheduleAnomalies({ date: selectedDate, limit: 30 }),
      ]);
      setSlots(Array.isArray(schedRes?.slots) ? schedRes.slots : []);
      setEntries(Array.isArray(schedRes?.entries) ? schedRes.entries : []);
      setConfig(schedRes?.config || null);
      setVietnamNow(schedRes?.vietnamNow || '');
      setLogs(Array.isArray(logsRes) ? logsRes : []);
      setAnomalies(Array.isArray(anomRes) ? anomRes : []);
    } catch (err: any) {
      toast.error('Lỗi tải lịch bật/tắt', err?.message || 'Không thể tải dữ liệu');
    } finally {
      setLoading(false);
    }
  }, [selectedDate, toast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Load users for quick email picker in settings modal
  useEffect(() => {
    if (!settingsOpen || staffSuggestions.length > 0) return;
    api.catalog
      .getUsers()
      .then((res: any) => {
        const list = Array.isArray(res) ? res : [];
        const withEmail = list
          .filter((u: any) => u.email && !String(u.email).endsWith('@local.hrm'))
          .sort((a: any, b: any) => {
            const aCd = String(a.department || '').toLowerCase().includes('cơ điện') ? 0 : 1;
            const bCd = String(b.department || '').toLowerCase().includes('cơ điện') ? 0 : 1;
            return aCd - bCd || String(a.name || '').localeCompare(String(b.name || ''), 'vi');
          });
        setStaffSuggestions(withEmail);
      })
      .catch(() => {});
  }, [settingsOpen, staffSuggestions.length]);

  const openSettings = () => {
    if (config) {
      setFormEnabled(config.enabled);
      setFormSheetUrl(config.sheetUrl || '');
      setFormRecipients(config.recipientEmails || []);
      setFormRecipientMode(config.recipientMode || 'CUSTOM_ONLY');
      setFormAttendanceDept(config.attendanceDepartment || 'Cơ Điện');
      setFormFallbackCustom(config.fallbackToCustomWhenNoShift !== false);
      setFormEnableMismatch(config.enableMismatchAlert !== false);
      setFormEarlyOnGrace(String(config.earlyOnGraceMinutes ?? 20));
      setFormEarlyOffGrace(String(config.earlyOffGraceMinutes ?? 15));
      setFormForgotOnMin(String(config.forgotOnMinutes ?? 10));
      setFormAnomalyEmails((config.anomalyAlertEmails || []).join(', '));
      setFormOnOffsets((config.onOffsets || [-10, -5]).join(', '));
      setFormOffOffsets((config.offOffsets || [-5, 5]).join(', '));
      setFormSyncInterval(String(config.syncIntervalMinutes || 10));
    }
    setNewEmailInput('');
    setStaffSearch('');
    setStaffDeptFilter('ALL');
    setSettingsOpen(true);
  };

  const staffDepartments = useMemo(() => {
    const set = new Set<string>();
    for (const u of staffSuggestions) {
      if (u.department) set.add(u.department);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [staffSuggestions]);

  const filteredStaffSuggestions = useMemo(() => {
    const q = removeVietnameseTones(staffSearch.trim());
    return staffSuggestions.filter((u) => {
      if (staffDeptFilter !== 'ALL' && (u.department || '') !== staffDeptFilter) return false;
      if (!q) return true;
      return (
        removeVietnameseTones(u.name || '').includes(q) ||
        removeVietnameseTones(u.email || '').includes(q) ||
        removeVietnameseTones(u.department || '').includes(q)
      );
    });
  }, [staffSuggestions, staffSearch, staffDeptFilter]);

  const toggleStaffEmail = (email: string) => {
    const lower = email.toLowerCase();
    setFormRecipients((prev) =>
      prev.some((e) => e.toLowerCase() === lower)
        ? prev.filter((e) => e.toLowerCase() !== lower)
        : [...prev, email],
    );
  };

  const handleAddEmail = (raw?: string) => {
    const val = (raw ?? newEmailInput).trim();
    if (!val) return;
    const parts = val
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter((s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s));
    if (parts.length === 0) {
      toast.warning('Email không hợp lệ', 'Vui lòng nhập đúng định dạng email.');
      return;
    }
    setFormRecipients((prev) => {
      const existing = new Set(prev.map((e) => e.toLowerCase()));
      const merged = [...prev];
      for (const p of parts) {
        if (!existing.has(p.toLowerCase())) {
          existing.add(p.toLowerCase());
          merged.push(p);
        }
      }
      return merged;
    });
    if (!raw) setNewEmailInput('');
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const parseOffsets = (txt: string, fallback: number[]) => {
      const nums = txt
        .split(/[\s,;]+/)
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => Number.isFinite(n));
      return nums.length > 0 ? nums : fallback;
    };

    setSavingConfig(true);
    try {
      await api.updateUtilityOperationScheduleConfig({
        enabled: formEnabled,
        sheetUrl: formSheetUrl.trim(),
        recipientEmails: formRecipients,
        recipientMode: formRecipientMode,
        attendanceDepartment: formAttendanceDept.trim() || 'Cơ Điện',
        fallbackToCustomWhenNoShift: formFallbackCustom,
        enableMismatchAlert: formEnableMismatch,
        earlyOnGraceMinutes: Math.max(0, Number(formEarlyOnGrace) || 0),
        earlyOffGraceMinutes: Math.max(0, Number(formEarlyOffGrace) || 0),
        forgotOnMinutes: Math.max(1, Number(formForgotOnMin) || 10),
        anomalyAlertEmails: formAnomalyEmails
          .split(/[\n,;]+/)
          .map((s) => s.trim())
          .filter(Boolean),
        onOffsets: parseOffsets(formOnOffsets, [-10, -5]),
        offOffsets: parseOffsets(formOffOffsets, [-5, 5]),
        syncIntervalMinutes: Math.max(2, Number(formSyncInterval) || 10),
      });
      toast.success('Đã lưu cài đặt', 'Cấu hình lịch bật/tắt & danh sách email đã được cập nhật.');
      setSettingsOpen(false);
      await loadData();
    } catch (err: any) {
      toast.error('Lưu thất bại', err?.message || 'Không thể lưu cấu hình');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSyncNow = async () => {
    setSyncing(true);
    try {
      const res = await api.syncUtilityOperationSchedule();
      toast.success(
        'Đồng bộ Google Sheet thành công',
        `${res?.sheetTitle || ''} • Đã nạp ${res?.entriesCount ?? 0} dòng lịch bật/tắt.`,
      );
      await loadData();
    } catch (err: any) {
      toast.error('Đồng bộ thất bại', err?.message || 'Không đọc được Google Sheet');
    } finally {
      setSyncing(false);
    }
  };

  const openTestModal = (slot?: ScheduleSlot) => {
    if (slot) {
      setTestAction(slot.actionType);
      setTestTime(slot.scheduledTime);
      setTestOffset(slot.actionType === 'ON' ? '-10' : '-5');
    } else {
      setTestAction('ON');
      setTestTime(slots.find((s) => s.actionType === 'ON')?.scheduledTime || '08:00');
      setTestOffset('-10');
    }
    setTestOverrideEmail('');
    setTestModalOpen(true);
  };

  const handleTestSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingTest(true);
    try {
      const res = await api.testSendUtilityOperationSchedule({
        date: selectedDate,
        actionType: testAction,
        scheduledTime: testTime || undefined,
        offsetMinutes: Number(testOffset),
        overrideEmail: testOverrideEmail.trim() || undefined,
      });
      if (res?.success) {
        toast.success('Gửi email thử thành công', res?.message || 'Đã gửi email kiểm thử.');
      } else if (res?.simulated) {
        toast.info('Chế độ Giả lập (Simulation)', res?.message || 'Email chỉ ghi log vì chưa cấu hình SMTP.');
      } else {
        toast.warning('Chưa gửi được', res?.message || 'Kiểm tra lại cấu hình SMTP.');
      }
      setTestModalOpen(false);
    } catch (err: any) {
      toast.error('Gửi thử thất bại', err?.message || 'Không thể gửi email thử');
    } finally {
      setSendingTest(false);
    }
  };

  const handlePreviewOnDuty = async (time: string) => {
    setOnDutyByTime((prev) => ({
      ...prev,
      [time]: { ...(prev[time] || { emails: [], onDutyStaff: [] }), loading: true },
    }));
    try {
      const res = await api.previewUtilityScheduleOnDuty({ date: selectedDate, time });
      setOnDutyByTime((prev) => ({
        ...prev,
        [time]: {
          loading: false,
          emails: Array.isArray(res?.emails) ? res.emails : [],
          onDutyStaff: Array.isArray(res?.onDutyStaff) ? res.onDutyStaff : [],
          source: res?.source,
        },
      }));
    } catch (err: any) {
      toast.error('Không tra cứu được ca trực', err?.message || 'Lỗi kết nối Chấm công');
      setOnDutyByTime((prev) => ({
        ...prev,
        [time]: { ...(prev[time] || { emails: [], onDutyStaff: [] }), loading: false },
      }));
    }
  };

  const openMappingsModal = async () => {
    setMappingOpen(true);
    setMappingLoading(true);
    try {
      const res = await api.getUtilityScheduleMappings();
      setMappingRows(Array.isArray(res?.items) ? res.items : []);
      setAuxPoints(Array.isArray(res?.points) ? res.points : []);
    } catch (err: any) {
      toast.error('Lỗi tải ánh xạ', err?.message || 'Không thể tải danh sách ánh xạ thiết bị');
    } finally {
      setMappingLoading(false);
    }
  };

  const handleSaveMappings = async () => {
    setSavingMappings(true);
    try {
      await api.saveUtilityScheduleMappings(
        mappingRows.map((r) => ({
          sheetEquipmentName: r.sheetEquipmentName,
          utilityPointId: r.manualPointId || null,
        })),
      );
      toast.success('Đã lưu ánh xạ', 'Cập nhật ánh xạ hệ thống Google Sheet ↔ CMMS thành công.');
      setMappingOpen(false);
    } catch (err: any) {
      toast.error('Lưu ánh xạ thất bại', err?.message || 'Lỗi lưu ánh xạ');
    } finally {
      setSavingMappings(false);
    }
  };

  const todayStr = getLocalDateStr(0);
  const tomorrowStr = getLocalDateStr(1);

  return (
    <div className="space-y-4">
      {/* Status & Controls Bar */}
      <Card className="p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-foreground m-0 flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-primary" />
                Lịch Bật / Tắt Hệ thống Phụ trợ (Google Sheet)
              </h3>
              <Badge
                variant="outline"
                className={
                  config?.enabled
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-slate-100 text-slate-600 border-slate-200'
                }
              >
                {config?.enabled ? 'Đang bật tự động nhắc' : 'Đang tạm dừng'}
              </Badge>
              <Badge variant="secondary" className="text-[11px] gap-1">
                <Mail className="h-3 w-3" />
                {config?.recipientMode === 'ATTENDANCE_SHIFT'
                  ? `Theo ca trực Chấm công (${config.attendanceDepartment || 'Cơ Điện'})`
                  : config?.recipientMode === 'ATTENDANCE_SHIFT_PLUS_CUSTOM'
                    ? `Ca trực Chấm công + ${config.recipientEmails?.length || 0} email cố định`
                    : `${config?.recipientEmails?.length || 0} email nhận riêng`}
              </Badge>
            </div>
            <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>
                Nhắc BẬT: <strong>{(config?.onOffsets || [-10, -5]).map((m) => `${m}p`).join(', ')}</strong>
              </span>
              <span>
                Nhắc TẮT: <strong>{(config?.offOffsets || [-5, 5]).map((m) => (m > 0 ? `+${m}p` : `${m}p`)).join(', ')}</strong>
              </span>
              {config?.lastSyncedAt && (
                <span>
                  Đồng bộ gần nhất: <strong>{new Date(config.lastSyncedAt).toLocaleString('vi-VN')}</strong>
                </span>
              )}
              {vietnamNow && <span>Giờ VN: {vietnamNow}</span>}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {config?.sheetUrl && /^https?:\/\//i.test(config.sheetUrl.trim()) && (
              <Button variant="outline" size="sm" asChild className="gap-1.5">
                <a
                  href={config.sheetUrl.trim()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="no-underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Mở Google Sheet
                </a>
              </Button>
            )}
            {canManage && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleSyncNow}
                  disabled={syncing}
                  className="gap-1.5"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                  {syncing ? 'Đang đồng bộ...' : 'Đồng bộ Sheet ngay'}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={openMappingsModal}
                  className="gap-1.5"
                >
                  <Link2 className="h-3.5 w-3.5" /> Ánh xạ thiết bị
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => openTestModal()}
                  className="gap-1.5"
                >
                  <Send className="h-3.5 w-3.5" /> Gửi thử
                </Button>
                <Button size="sm" onClick={openSettings} className="gap-1.5">
                  <Settings className="h-3.5 w-3.5" /> Cài đặt & Email nhận
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Warnings */}
        {config &&
          (config.recipientMode || 'CUSTOM_ONLY') === 'CUSTOM_ONLY' &&
          config.recipientEmails.length === 0 && (
          <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Chưa cấu hình <strong>danh sách email nhận riêng</strong>. Vui lòng bấm{' '}
              <strong>"Cài đặt & Email nhận"</strong> để thêm email hoặc bật chế độ lấy tự động theo ca trực Chấm công.
            </span>
          </div>
        )}

        {config?.lastSyncSummary?.monthMismatch && (
          <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Google Sheet hiện tại là lịch <strong>Tháng {config.lastSyncSummary.sheetMonth}/{config.lastSyncSummary.sheetYear}</strong> (khác tháng hiện tại). Hãy cập nhật link/gid của tháng mới trong Cài đặt.
            </span>
          </div>
        )}

        {/* Date Picker */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-border">
          <span className="text-xs font-medium text-muted-foreground flex items-center gap-1">
            <Calendar className="h-3.5 w-3.5" /> Xem lịch ngày:
          </span>
          <Button
            type="button"
            size="sm"
            variant={selectedDate === todayStr ? 'default' : 'outline'}
            className="h-8 text-xs"
            onClick={() => setSelectedDate(todayStr)}
          >
            Hôm nay ({todayStr.split('-').reverse().join('/')})
          </Button>
          <Button
            type="button"
            size="sm"
            variant={selectedDate === tomorrowStr ? 'default' : 'outline'}
            className="h-8 text-xs"
            onClick={() => setSelectedDate(tomorrowStr)}
          >
            Ngày mai ({tomorrowStr.split('-').reverse().join('/')})
          </Button>
          <Input
            id="util-sched-date"
            name="scheduleDate"
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="h-8 w-40 text-xs"
          />
          <span className="text-xs text-muted-foreground ml-auto">
            {entries.length} thiết bị có lịch • {slots.length} mốc giờ bật/tắt
          </span>
        </div>
      </Card>

      {/* Timeline Slots Grouped by Action & Time */}
      {loading ? (
        <Card className="p-8 text-center text-sm text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2 text-primary" />
          Đang tải lịch bật/tắt...
        </Card>
      ) : slots.length === 0 ? (
        <Card className="p-8 text-center space-y-2">
          <div className="text-sm font-medium text-foreground">
            Chưa có lịch bật/tắt nào cho ngày {selectedDate.split('-').reverse().join('/')}.
          </div>
          <p className="text-xs text-muted-foreground m-0">
            Nếu phân xưởng vừa đăng ký lịch trên Google Sheet, hãy bấm <strong>"Đồng bộ Sheet ngay"</strong>.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {slots.map((slot) => {
            const isOn = slot.actionType === 'ON';
            return (
              <Card
                key={`${slot.actionType}-${slot.scheduledTime}`}
                className="p-4 space-y-3 border-border"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-lg p-2 ${
                        isOn ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {isOn ? <Power className="h-4 w-4" /> : <PowerOff className="h-4 w-4" />}
                    </span>
                    <div>
                      <div className="text-sm font-bold text-foreground">
                        {isOn ? 'BẬT hệ thống' : 'TẮT hệ thống'} lúc{' '}
                        <span className="font-mono text-primary">{slot.scheduledTime}</span>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {slot.items.length} hệ thống đến giờ trong khung này
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {config?.recipientMode && config.recipientMode !== 'CUSTOM_ONLY' && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs gap-1"
                        disabled={onDutyByTime[slot.scheduledTime]?.loading}
                        onClick={() => handlePreviewOnDuty(slot.scheduledTime)}
                      >
                        <Users className="h-3 w-3" />
                        {onDutyByTime[slot.scheduledTime]?.loading ? 'Đang tra...' : 'Xem ca trực'}
                      </Button>
                    )}
                    {canManage && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs gap-1"
                        onClick={() => openTestModal(slot)}
                      >
                        <Send className="h-3 w-3" /> Test mail
                      </Button>
                    )}
                  </div>
                </div>

                {/* On-duty shift preview (if loaded) */}
                {onDutyByTime[slot.scheduledTime] && !onDutyByTime[slot.scheduledTime].loading && (
                  <div className="rounded-md border border-primary/20 bg-primary/5 px-3 py-2 text-[11px] space-y-1">
                    <div className="font-semibold text-foreground flex items-center gap-1">
                      <Users className="h-3 w-3 text-primary" />
                      Nhân sự nhận mail lúc {slot.scheduledTime}:
                    </div>
                    {onDutyByTime[slot.scheduledTime].onDutyStaff.length > 0 ? (
                      <div className="text-muted-foreground">
                        {onDutyByTime[slot.scheduledTime].onDutyStaff
                          .map((s) => `${s.fullName}${s.shiftName ? ` (${s.shiftName})` : ''}`)
                          .join(', ')}
                      </div>
                    ) : (
                      <div className="text-amber-700">
                        Chấm công chưa có nhân sự trực ca lúc {slot.scheduledTime}
                        {onDutyByTime[slot.scheduledTime].emails.length > 0
                          ? ` → Dự phòng gửi tới: ${onDutyByTime[slot.scheduledTime].emails.join(', ')}`
                          : ' (chưa có email dự phòng)'}
                      </div>
                    )}
                  </div>
                )}

                {/* Equipment list */}
                <div className="rounded-lg border border-border divide-y divide-border text-xs">
                  {slot.items.map((it) => (
                    <div key={it.id} className="px-3 py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-medium text-foreground truncate" title={it.equipmentName}>
                          {it.equipmentName}
                        </div>
                        {it.groupName && (
                          <div className="text-[11px] text-muted-foreground">{it.groupName}</div>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-muted-foreground shrink-0">
                        {it.turnOnTime || '—'} → {it.turnOffTime || '—'}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Reminder milestones */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {slot.reminders.map((r) =>
                    renderReminderBadge(
                      r.status,
                      r.triggerTime,
                      formatOffsetLabel(slot.actionType, r.offsetMinutes),
                    ),
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Reverse Anomaly Alerts Log */}
      {anomalies.length > 0 && (
        <Card className="p-4 space-y-2.5 border-red-200 bg-red-50/20">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-red-700 m-0 flex items-center gap-1.5">
            <ShieldAlert className="h-4 w-4" /> Cảnh báo ngược lệch lịch ngày{' '}
            {selectedDate.split('-').reverse().join('/')} ({anomalies.length})
          </h4>
          <div className="rounded-lg border border-red-200 bg-background overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead className="bg-red-50/60 text-left text-[11px] text-red-900">
                <tr className="border-b border-red-200">
                  <th className="px-3 py-2">Thời điểm</th>
                  <th className="px-3 py-2">Loại lệch</th>
                  <th className="px-3 py-2">Hệ thống</th>
                  <th className="px-3 py-2">Lịch Sheet</th>
                  <th className="px-3 py-2">Người thao tác & Lý do</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {anomalies.map((a) => {
                  const typeLabel: Record<string, string> = {
                    UNSCHEDULED_ON: 'Bật máy không có lịch',
                    WRONG_TIME_ON: 'Bật sai khung giờ',
                    EARLY_OFF: 'Tắt sớm trước giờ',
                    FORGOT_ON: 'Quên bật máy',
                    FORGOT_OFF: 'Quên tắt máy',
                  };
                  return (
                    <tr key={a.id}>
                      <td className="px-3 py-2 whitespace-nowrap font-mono">
                        {new Date(a.createdAt).toLocaleTimeString('vi-VN')}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200 text-[11px]">
                          {typeLabel[a.anomalyType] || a.anomalyType}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 font-medium text-foreground">
                        {a.utilityPointName}
                        {a.utilityPointCode ? ` (${a.utilityPointCode})` : ''}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap font-mono text-muted-foreground">
                        {a.expectedWindow || '—'}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        <strong className="text-foreground">{a.actorName || 'Hệ thống'}</strong>
                        {a.reason ? ` • ${a.reason}` : ''}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Sent Reminder Logs */}
      {logs.length > 0 && (
        <Card className="p-4 space-y-2.5">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground m-0 flex items-center gap-1.5">
            <History className="h-3.5 w-3.5" /> Lịch sử email nhắc đã gửi ngày{' '}
            {selectedDate.split('-').reverse().join('/')} ({logs.length})
          </h4>
          <div className="rounded-lg border border-border overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead className="bg-muted/50 text-left text-[11px] text-muted-foreground">
                <tr className="border-b border-border">
                  <th className="px-3 py-2">Thời điểm gửi</th>
                  <th className="px-3 py-2">Mốc lịch</th>
                  <th className="px-3 py-2">Hệ thống</th>
                  <th className="px-3 py-2">Người nhận</th>
                  <th className="px-3 py-2">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="px-3 py-2 whitespace-nowrap font-mono">
                      {new Date(log.sentAt).toLocaleTimeString('vi-VN')}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <Badge variant="outline" className="text-[11px]">
                        {log.actionType === 'ON' ? 'BẬT' : 'TẮT'} {log.scheduledTime} (
                        {formatOffsetLabel(log.actionType, log.offsetMinutes)})
                      </Badge>
                    </td>
                    <td className="px-3 py-2 max-w-[260px] truncate" title={log.equipmentNames.join(', ')}>
                      {log.equipmentNames.join(', ')}
                    </td>
                    <td className="px-3 py-2 max-w-[200px] truncate" title={log.recipients.join(', ')}>
                      {log.recipients.join(', ')}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      <Badge
                        variant="outline"
                        className={
                          log.status === 'SENT'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : log.status === 'SIMULATED'
                              ? 'bg-sky-50 text-sky-700 border-sky-200'
                              : 'bg-red-50 text-red-700 border-red-200'
                        }
                      >
                        {log.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Settings Dialog */}
      <Dialog open={settingsOpen} onOpenChange={(o) => !o && setSettingsOpen(false)}>
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
          <DialogHeader className="px-6 py-4 border-b border-border shrink-0">
            <DialogTitle>Cài đặt Đồng bộ Lịch Bật/Tắt & Danh sách Email nhận riêng</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSaveConfig} className="flex flex-col flex-1 min-h-0">
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4 text-xs">
              <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3.5 py-2.5">
                <div>
                  <div className="font-semibold text-foreground">Bật tự động đồng bộ & gửi email nhắc</div>
                  <div className="text-muted-foreground">
                    Hệ thống tự quét từng phút theo giờ Việt Nam và gửi đúng mốc cho từng hệ thống.
                  </div>
                </div>
                <input
                  id="cfg-enabled"
                  type="checkbox"
                  checked={formEnabled}
                  onChange={(e) => setFormEnabled(e.target.checked)}
                  className="h-4 w-4 accent-primary cursor-pointer"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cfg-sheet-url">Link Google Sheet lịch bật/tắt (công khai xem)</Label>
                <Input
                  id="cfg-sheet-url"
                  value={formSheetUrl}
                  onChange={(e) => setFormSheetUrl(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/.../edit?gid=..."
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="cfg-on-offsets">Mốc nhắc BẬT (phút)</Label>
                  <Input
                    id="cfg-on-offsets"
                    value={formOnOffsets}
                    onChange={(e) => setFormOnOffsets(e.target.value)}
                    placeholder="-10, -5"
                  />
                  <p className="text-[11px] text-muted-foreground m-0">
                    Số âm = trước giờ bật (VD: <code>-10, -5</code>)
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="cfg-off-offsets">Mốc nhắc TẮT (phút)</Label>
                  <Input
                    id="cfg-off-offsets"
                    value={formOffOffsets}
                    onChange={(e) => setFormOffOffsets(e.target.value)}
                    placeholder="-5, 5"
                  />
                  <p className="text-[11px] text-muted-foreground m-0">
                    <code>-5</code> = trước 5p, <code>5</code> = quá giờ 5p
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="cfg-sync-min">Chu kỳ đồng bộ Sheet (phút)</Label>
                  <Input
                    id="cfg-sync-min"
                    type="number"
                    min={2}
                    max={120}
                    value={formSyncInterval}
                    onChange={(e) => setFormSyncInterval(e.target.value)}
                  />
                </div>
              </div>

              {/* Recipient Mode Selection (Chấm công integration) */}
              <div className="space-y-2.5 rounded-lg border border-border bg-muted/20 p-3.5">
                <div className="space-y-1">
                  <Label htmlFor="cfg-recipient-mode">Chế độ chọn người nhận Email</Label>
                  <select
                    id="cfg-recipient-mode"
                    value={formRecipientMode}
                    onChange={(e) => setFormRecipientMode(e.target.value as any)}
                    className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
                  >
                    <option value="ATTENDANCE_SHIFT">
                      Tự động lấy nhân sự đang trực ca bên hệ thống Chấm công
                    </option>
                    <option value="ATTENDANCE_SHIFT_PLUS_CUSTOM">
                      Nhân sự đang trực ca Chấm công + Danh sách email cố định (CC thêm)
                    </option>
                    <option value="CUSTOM_ONLY">
                      Chỉ gửi cho danh sách email cấu hình riêng (không lấy theo ca)
                    </option>
                  </select>
                </div>

                {formRecipientMode !== 'CUSTOM_ONLY' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div className="space-y-1">
                      <Label htmlFor="cfg-att-dept">Bộ phận tra cứu ca trực (Chấm công)</Label>
                      <Input
                        id="cfg-att-dept"
                        value={formAttendanceDept}
                        onChange={(e) => setFormAttendanceDept(e.target.value)}
                        placeholder="Cơ Điện"
                      />
                    </div>
                    <div className="flex items-center gap-2 pt-5">
                      <input
                        id="cfg-fallback"
                        type="checkbox"
                        checked={formFallbackCustom}
                        onChange={(e) => setFormFallbackCustom(e.target.checked)}
                        className="h-4 w-4 accent-primary cursor-pointer"
                      />
                      <Label htmlFor="cfg-fallback" className="cursor-pointer font-normal">
                        Nếu chưa chia ca → gửi dự phòng về email cố định
                      </Label>
                    </div>
                  </div>
                )}
              </div>

              {/* Reverse Mismatch Alert Settings */}
              <div className="space-y-2.5 rounded-lg border border-red-200/80 bg-red-50/30 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-red-900">Cảnh báo ngược khi bật/tắt nhầm so với lịch Sheet</div>
                    <div className="text-[11px] text-red-800/80">
                      Hiện cảnh báo ngay khi bấm Bật/Tắt lệch lịch & gửi email ngược cho quản lý nếu bật nhầm, tắt sớm hoặc quên bật/tắt.
                    </div>
                  </div>
                  <input
                    id="cfg-enable-mismatch"
                    type="checkbox"
                    checked={formEnableMismatch}
                    onChange={(e) => setFormEnableMismatch(e.target.checked)}
                    className="h-4 w-4 accent-primary cursor-pointer"
                  />
                </div>

                {formEnableMismatch && (
                  <div className="space-y-2.5 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div className="space-y-1">
                        <Label htmlFor="cfg-early-on" className="text-[11px]">Cho phép bật sớm (phút)</Label>
                        <Input
                          id="cfg-early-on"
                          type="number"
                          min={0}
                          max={120}
                          className="h-8 text-xs"
                          value={formEarlyOnGrace}
                          onChange={(e) => setFormEarlyOnGrace(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="cfg-early-off" className="text-[11px]">Cho phép tắt sớm (phút)</Label>
                        <Input
                          id="cfg-early-off"
                          type="number"
                          min={0}
                          max={120}
                          className="h-8 text-xs"
                          value={formEarlyOffGrace}
                          onChange={(e) => setFormEarlyOffGrace(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="cfg-forgot-on" className="text-[11px]">Báo quên bật sau (phút)</Label>
                        <Input
                          id="cfg-forgot-on"
                          type="number"
                          min={1}
                          max={120}
                          className="h-8 text-xs"
                          value={formForgotOnMin}
                          onChange={(e) => setFormForgotOnMin(e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="cfg-anom-emails" className="text-[11px]">
                        Email Quản lý nhận cảnh báo ngược (ngăn cách bằng dấu phẩy — hệ thống tự gửi kèm ca trực hiện tại)
                      </Label>
                      <Input
                        id="cfg-anom-emails"
                        className="h-8 text-xs"
                        value={formAnomalyEmails}
                        onChange={(e) => setFormAnomalyEmails(e.target.value)}
                        placeholder="VD: hiepmaihoa1977@gmail.com, hoangcuong18971994@gmail.com"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Dedicated recipient emails */}
              <div className="space-y-2">
                <Label>
                  {formRecipientMode === 'CUSTOM_ONLY'
                    ? 'Danh sách Email nhận riêng (chỉ gửi cho các email này)'
                    : 'Danh sách Email cố định (dùng để gửi thêm hoặc dự phòng khi chưa chia ca)'}
                </Label>
                <div className="flex gap-2">
                  <Input
                    id="cfg-new-email"
                    value={newEmailInput}
                    onChange={(e) => setNewEmailInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddEmail();
                      }
                    }}
                    placeholder="Nhập email nhân viên vận hành (có thể dán nhiều email cách nhau bằng dấu phẩy)..."
                  />
                  <Button type="button" variant="outline" size="sm" onClick={() => handleAddEmail()} className="gap-1 shrink-0">
                    <Plus className="h-3.5 w-3.5" /> Thêm
                  </Button>
                </div>

                {/* Searchable & filterable CMMS staff email picker */}
                {staffSuggestions.length > 0 && (
                  <div className="rounded-lg border border-border bg-muted/20 p-2.5 space-y-2">
                    <div className="text-[11px] font-medium text-muted-foreground">
                      Tìm & chọn nhân sự CMMS để lấy email (ưu tiên Cơ Điện):
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <div className="relative flex-1">
                        <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <Input
                          id="cfg-staff-search"
                          value={staffSearch}
                          onChange={(e) => setStaffSearch(e.target.value)}
                          placeholder="Tìm theo tên, email hoặc bộ phận..."
                          className="h-8 pl-8 text-xs"
                        />
                      </div>
                      <select
                        id="cfg-staff-dept"
                        aria-label="Lọc nhân sự theo bộ phận"
                        value={staffDeptFilter}
                        onChange={(e) => setStaffDeptFilter(e.target.value)}
                        className="h-8 rounded-md border border-input bg-background px-2 text-xs sm:w-44"
                      >
                        <option value="ALL">Tất cả bộ phận ({staffSuggestions.length})</option>
                        {staffDepartments.map((dept) => (
                          <option key={dept} value={dept}>
                            {dept}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="max-h-40 overflow-y-auto rounded-md border border-border bg-background divide-y divide-border">
                      {filteredStaffSuggestions.length === 0 ? (
                        <div className="py-4 text-center text-[11px] text-muted-foreground">
                          Không tìm thấy nhân sự phù hợp.
                        </div>
                      ) : (
                        filteredStaffSuggestions.map((u) => {
                          const checked = formRecipients.some(
                            (e) => e.toLowerCase() === u.email.toLowerCase(),
                          );
                          return (
                            <label
                              key={u.id}
                              className={`flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs cursor-pointer hover:bg-muted/40 ${
                                checked ? 'bg-primary/5' : ''
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleStaffEmail(u.email)}
                                  className="h-3.5 w-3.5 accent-primary cursor-pointer shrink-0"
                                />
                                <div className="min-w-0">
                                  <span className="font-medium text-foreground">{u.name}</span>
                                  {u.department && (
                                    <span className="text-[11px] text-muted-foreground">
                                      {' '}• {u.department}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <span className="font-mono text-[11px] text-muted-foreground truncate max-w-[200px]">
                                {u.email}
                              </span>
                            </label>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}

                {formRecipients.length === 0 ? (
                  <div className="rounded-md border border-dashed border-border p-3 text-center text-muted-foreground">
                    Chưa có email nào trong danh sách nhận riêng.
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {formRecipients.map((email) => (
                      <Badge
                        key={email}
                        variant="secondary"
                        className="gap-1.5 py-1 px-2.5 font-normal text-xs"
                      >
                        <span>{email}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setFormRecipients((prev) => prev.filter((e) => e !== email))
                          }
                          className="text-muted-foreground hover:text-destructive bg-transparent border-0 p-0 cursor-pointer"
                          aria-label={`Xóa ${email}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <DialogFooter className="px-6 py-3.5 border-t border-border shrink-0 sm:justify-end bg-card">
              <Button type="button" variant="outline" onClick={() => setSettingsOpen(false)} disabled={savingConfig}>
                Hủy
              </Button>
              <Button type="submit" disabled={savingConfig} className="gap-1.5">
                {savingConfig ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                Lưu cấu hình
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Mapping Dialog: Google Sheet <-> CMMS UtilityPoint */}
      <Dialog open={mappingOpen} onOpenChange={(o) => !o && !savingMappings && setMappingOpen(false)}>
        <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col p-0 gap-0 overflow-hidden">
          <DialogHeader className="px-6 py-4 border-b border-border shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <Link2 className="h-4 w-4 text-primary" />
              Ánh xạ Hệ thống Google Sheet ↔ Điểm phụ trợ CMMS
            </DialogTitle>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3 text-xs">
            <p className="text-muted-foreground m-0">
              Hệ thống tự động khớp theo tên chính (VD: <code>HVAC 04- Siro Thuốc</code> ↔ <code>HVAC 4</code>). Bạn có thể chọn ghi đè thủ công bên dưới nếu tên khác nhau.
            </p>

            {mappingLoading ? (
              <div className="py-10 text-center text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2 text-primary" />
                Đang tải danh sách ánh xạ...
              </div>
            ) : mappingRows.length === 0 ? (
              <div className="py-8 text-center text-muted-foreground">
                Chưa có dữ liệu từ Google Sheet. Hãy bấm "Đồng bộ Sheet ngay" trước.
              </div>
            ) : (
              <div className="rounded-lg border border-border overflow-hidden">
                <table className="w-full text-xs border-collapse">
                  <thead className="bg-muted/50 text-left text-[11px] text-muted-foreground">
                    <tr className="border-b border-border">
                      <th className="px-3 py-2">Tên trên Google Sheet</th>
                      <th className="px-3 py-2">Điểm phụ trợ CMMS tương ứng</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {mappingRows.map((row, idx) => (
                      <tr key={row.sheetEquipmentName}>
                        <td className="px-3 py-2">
                          <div className="font-medium text-foreground">{row.sheetEquipmentName}</div>
                          {row.suggestedPointId && !row.manualPointId && (
                            <div className="text-[11px] text-emerald-700">Đã tự động khớp</div>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          <select
                            aria-label={`Ánh xạ cho ${row.sheetEquipmentName}`}
                            value={row.manualPointId ?? row.suggestedPointId ?? ''}
                            onChange={(e) => {
                              const val = e.target.value || null;
                              setMappingRows((prev) =>
                                prev.map((r, i) =>
                                  i === idx ? { ...r, manualPointId: val, effectivePointId: val } : r,
                                ),
                              );
                            }}
                            className="flex h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
                          >
                            <option value="">-- Không liên kết (chỉ gửi nhắc mail) --</option>
                            {auxPoints.map((pt) => (
                              <option key={pt.id} value={pt.id}>
                                {pt.code} — {pt.name}
                              </option>
                            ))}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <DialogFooter className="px-6 py-3.5 border-t border-border shrink-0 sm:justify-end bg-card">
            <Button type="button" variant="outline" onClick={() => setMappingOpen(false)} disabled={savingMappings}>
              Đóng
            </Button>
            <Button type="button" onClick={handleSaveMappings} disabled={savingMappings || mappingLoading} className="gap-1.5">
              {savingMappings ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              Lưu ánh xạ
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Test Send Dialog */}
      <Dialog open={testModalOpen} onOpenChange={(o) => !o && setTestModalOpen(false)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Gửi email kiểm thử nhắc lịch Bật/Tắt</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleTestSend} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="test-action">Loại nhắc</Label>
                <select
                  id="test-action"
                  value={testAction}
                  onChange={(e) => {
                    const next = e.target.value as 'ON' | 'OFF';
                    setTestAction(next);
                    setTestOffset(next === 'ON' ? '-10' : '-5');
                  }}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
                >
                  <option value="ON">Nhắc BẬT máy</option>
                  <option value="OFF">Nhắc TẮT máy</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="test-offset">Mốc nhắc</Label>
                <select
                  id="test-offset"
                  value={testOffset}
                  onChange={(e) => setTestOffset(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
                >
                  {testAction === 'ON' ? (
                    <>
                      <option value="-10">Trước giờ bật 10 phút (-10)</option>
                      <option value="-5">Trước giờ bật 5 phút (-5)</option>
                    </>
                  ) : (
                    <>
                      <option value="-5">Trước giờ tắt 5 phút (-5)</option>
                      <option value="5">Sau giờ tắt 5 phút (+5 — nhắc lại)</option>
                    </>
                  )}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="test-time">Khung giờ (HH:mm)</Label>
              <Input
                id="test-time"
                value={testTime}
                onChange={(e) => setTestTime(e.target.value)}
                placeholder="08:00"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="test-email">Email nhận thử (để trống = gửi tới danh sách đã cấu hình)</Label>
              <Input
                id="test-email"
                type="email"
                value={testOverrideEmail}
                onChange={(e) => setTestOverrideEmail(e.target.value)}
                placeholder="vd: yourname@gmail.com"
              />
            </div>

            <DialogFooter className="pt-2 sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setTestModalOpen(false)} disabled={sendingTest}>
                Hủy
              </Button>
              <Button type="submit" disabled={sendingTest} className="gap-1.5">
                {sendingTest ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                Gửi thử ngay
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};
