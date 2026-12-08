import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../../services/api';
import { useToast } from '../common/Toast';
import {
  Mail,
  Send,
  Save,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Users,
  Sliders,
  Server,
  Eye,
  EyeOff,
  Search,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  Info,
  Check,
  X,
} from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';
import { Badge } from '../ui/badge';
import { Card } from '../ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';

const selectClassName =
  'flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50';

type MailEventCategory = 'REQUEST' | 'WORK_ORDER' | 'FABRICATION' | 'SCHEDULE' | 'INVENTORY';
type AdminDeliveryMode = 'cc' | 'bcc' | 'to';

interface MailEventDefinition {
  key: string;
  category: MailEventCategory;
  label: string;
  description: string;
  defaultDynamicTarget: string;
}

interface MailCategoryDefinition {
  key: MailEventCategory;
  label: string;
  description: string;
}

interface MailEventRule {
  enabled: boolean;
  useDynamicRecipients: boolean;
  includeAdmins: boolean;
  extraUserIds: string[];
  extraEmails: string[];
}

interface MailSendConfig {
  enabled: boolean;
  simulationMode: boolean;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  fromName: string;
  fromEmail: string;
  replyTo: string;
  subjectPrefix: string;
  appFrontendUrl: string;
  testRedirectEmail: string;
}

interface MailReceiveConfig {
  includeAdmins: boolean;
  adminDeliveryMode: AdminDeliveryMode;
  globalCcEmails: string[];
  globalBccEmails: string[];
  events: Record<string, MailEventRule>;
}

interface MailUserItem {
  id: string;
  name: string;
  email: string;
  role: string;
  department: string | null;
  specialty: string | null;
  isActive: boolean;
  accessBlocked: boolean;
  effectiveEmail: string | null;
  mailPreference: {
    enabled: boolean;
    overrideEmail: string | null;
    disabledCategories: MailEventCategory[];
  };
}

const SHORT_CATEGORY_LABELS: Record<MailEventCategory, string> = {
  REQUEST: 'Sự cố',
  WORK_ORDER: 'Bảo trì',
  FABRICATION: 'Gia công',
  SCHEDULE: 'Định kỳ',
  INVENTORY: 'Tồn kho',
};

const ALL_CATEGORIES: MailEventCategory[] = ['REQUEST', 'WORK_ORDER', 'FABRICATION', 'SCHEDULE', 'INVENTORY'];

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Quản trị viên',
  SUPER_ADMIN: 'Quản trị cấp cao',
  MANAGER: 'Quản lý',
  TECHNICIAN: 'Kỹ thuật viên',
  QA: 'QA',
  USER: 'Người dùng',
};

function parseEmailInput(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  );
}

export const MailSettingsTab: React.FC = () => {
  const toast = useToast();
  const [subTab, setSubTab] = useState<'send' | 'receive' | 'users'>('send');
  const [loading, setLoading] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);

  // Status & Verification
  const [mailStatus, setMailStatus] = useState<{
    success: boolean;
    mode?: 'live' | 'simulation' | 'disabled' | 'unconfigured';
    message: string;
  } | null>(null);
  const [verifyingSmtp, setVerifyingSmtp] = useState(false);

  // Config data
  const [sendConfig, setSendConfig] = useState<MailSendConfig>({
    enabled: true,
    simulationMode: false,
    host: 'smtp.gmail.com',
    port: 587,
    secure: false,
    user: '',
    fromName: 'DK Pharma - Quản Lý Thiết Bị',
    fromEmail: '',
    replyTo: '',
    subjectPrefix: '[CMMS]',
    appFrontendUrl: 'http://localhost:5174',
    testRedirectEmail: '',
  });
  const [smtpPasswordInput, setSmtpPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [hasPassword, setHasPassword] = useState(false);
  const [passwordSource, setPasswordSource] = useState<'database' | 'env' | 'none'>('none');

  const [receiveConfig, setReceiveConfig] = useState<MailReceiveConfig>({
    includeAdmins: true,
    adminDeliveryMode: 'cc',
    globalCcEmails: [],
    globalBccEmails: [],
    events: {},
  });
  const [globalCcText, setGlobalCcText] = useState('');
  const [globalBccText, setGlobalBccText] = useState('');
  const [categories, setCategories] = useState<MailCategoryDefinition[]>([]);
  const [eventCatalog, setEventCatalog] = useState<MailEventDefinition[]>([]);
  const [expandedEventKey, setExpandedEventKey] = useState<string | null>(null);
  const [eventExtraEmailDrafts, setEventExtraEmailDrafts] = useState<Record<string, string>>({});
  const [eventUserSearch, setEventUserSearch] = useState('');

  // Test send
  const [testEmail, setTestEmail] = useState('');
  const [testName, setTestName] = useState('');
  const [sendingTest, setSendingTest] = useState(false);

  // Users preferences
  const [mailUsers, setMailUsers] = useState<MailUserItem[]>([]);
  const [pendingUserPrefs, setPendingUserPrefs] = useState<
    Record<string, { enabled: boolean; overrideEmail: string; disabledCategories: MailEventCategory[] }>
  >({});
  const [savingUserId, setSavingUserId] = useState<string | null>(null);
  const [savingAllUsers, setSavingAllUsers] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('');
  const [userMailFilter, setUserMailFilter] = useState<'all' | 'enabled' | 'disabled'>('all');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [configRes, usersRes, statusRes] = await Promise.all([
        api.getMailConfig(),
        api.getMailUsers(),
        api.getMailStatus().catch((err: any) => ({
          success: false,
          mode: 'unconfigured',
          message: err.message || 'Không kiểm tra được trạng thái SMTP',
        })),
      ]);

      if (configRes?.send) {
        setSendConfig(configRes.send);
      }
      if (configRes?.receive) {
        setReceiveConfig(configRes.receive);
        setGlobalCcText((configRes.receive.globalCcEmails || []).join(', '));
        setGlobalBccText((configRes.receive.globalBccEmails || []).join(', '));
        const extraDrafts: Record<string, string> = {};
        Object.entries(configRes.receive.events || {}).forEach(([key, rule]: [string, any]) => {
          extraDrafts[key] = (rule?.extraEmails || []).join(', ');
        });
        setEventExtraEmailDrafts(extraDrafts);
      }
      setHasPassword(Boolean(configRes?.hasPassword));
      setPasswordSource(configRes?.passwordSource || 'none');
      setCategories(Array.isArray(configRes?.categories) ? configRes.categories : []);
      setEventCatalog(Array.isArray(configRes?.eventCatalog) ? configRes.eventCatalog : []);
      setSmtpPasswordInput('');
      setMailUsers(Array.isArray(usersRes) ? usersRes : []);
      setPendingUserPrefs({});
      setMailStatus(statusRes);
    } catch (err: any) {
      toast.error('Lỗi tải cấu hình Email', err.message || 'Không thể tải cấu hình gửi nhận email.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleVerifySmtp = async (useFormValues = false) => {
    setVerifyingSmtp(true);
    try {
      const res = useFormValues
        ? await api.verifyMailSmtp({
            host: sendConfig.host,
            port: Number(sendConfig.port) || 587,
            secure: sendConfig.secure,
            user: sendConfig.user,
            pass: smtpPasswordInput || undefined,
          })
        : await api.getMailStatus();
      setMailStatus(res);
      if (res.success) {
        toast.success('Kết nối SMTP thành công', res.message);
      } else {
        toast.warning('Trạng thái SMTP', res.message);
      }
    } catch (err: any) {
      const msg = err.message || 'Không thể kiểm tra kết nối SMTP';
      setMailStatus({ success: false, mode: 'live', message: msg });
      toast.error('Lỗi kết nối SMTP', msg);
    } finally {
      setVerifyingSmtp(false);
    }
  };

  const handleSaveSendConfig = async (e: React.FormEvent, clearPassword = false) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const payload: any = {
        send: {
          ...sendConfig,
          port: Number(sendConfig.port) || 587,
          ...(smtpPasswordInput ? { pass: smtpPasswordInput } : {}),
          ...(clearPassword ? { clearPassword: true } : {}),
        },
      };
      const updated = await api.updateMailConfig(payload);
      if (updated?.send) setSendConfig(updated.send);
      setHasPassword(Boolean(updated?.hasPassword));
      setPasswordSource(updated?.passwordSource || 'none');
      setSmtpPasswordInput('');
      toast.success('Đã lưu cấu hình gửi Email', 'Cấu hình SMTP đã được áp dụng ngay lập tức.');
      const status = await api.getMailStatus().catch(() => null);
      if (status) setMailStatus(status);
    } catch (err: any) {
      toast.error('Lỗi lưu cấu hình gửi', err.message || 'Không thể lưu cấu hình SMTP.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSaveReceiveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const eventsPayload: Record<string, MailEventRule> = {};
      for (const item of eventCatalog) {
        const rule = receiveConfig.events[item.key] || {
          enabled: true,
          useDynamicRecipients: true,
          includeAdmins: true,
          extraUserIds: [],
          extraEmails: [],
        };
        eventsPayload[item.key] = {
          ...rule,
          extraEmails: parseEmailInput(eventExtraEmailDrafts[item.key] ?? (rule.extraEmails || []).join(', ')),
        };
      }

      const updated = await api.updateMailConfig({
        receive: {
          ...receiveConfig,
          globalCcEmails: parseEmailInput(globalCcText),
          globalBccEmails: parseEmailInput(globalBccText),
          events: eventsPayload,
        },
      });
      if (updated?.receive) {
        setReceiveConfig(updated.receive);
        setGlobalCcText((updated.receive.globalCcEmails || []).join(', '));
        setGlobalBccText((updated.receive.globalBccEmails || []).join(', '));
      }
      toast.success('Đã lưu cấu hình nhận Email', 'Các quy tắc gửi thông báo theo sự kiện đã được cập nhật.');
    } catch (err: any) {
      toast.error('Lỗi lưu cấu hình nhận', err.message || 'Không thể lưu quy tắc nhận email.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleTestSend = async () => {
    if (!testEmail.trim() || !testEmail.includes('@')) {
      toast.error('Thiếu địa chỉ email', 'Vui lòng nhập email nhận thử nghiệm hợp lệ.');
      return;
    }
    setSendingTest(true);
    try {
      const res = await api.testSendMail({
        email: testEmail.trim(),
        name: testName.trim() || undefined,
      });
      if (res.success) {
        toast.success('Gửi thử nghiệm thành công', res.message);
      } else if (res.simulated) {
        toast.warning('Chế độ Giả lập', res.message);
      } else {
        toast.error('Không gửi được email', res.message || 'Kiểm tra lại cấu hình SMTP.');
      }
      const status = await api.getMailStatus().catch(() => null);
      if (status) setMailStatus(status);
    } catch (err: any) {
      toast.error('Lỗi gửi thử nghiệm', err.message || 'Không thể gửi email thử nghiệm.');
    } finally {
      setSendingTest(false);
    }
  };

  const updateEventRule = (eventKey: string, patch: Partial<MailEventRule>) => {
    setReceiveConfig((prev) => ({
      ...prev,
      events: {
        ...prev.events,
        [eventKey]: {
          enabled: true,
          useDynamicRecipients: true,
          includeAdmins: true,
          extraUserIds: [],
          extraEmails: [],
          ...(prev.events[eventKey] || {}),
          ...patch,
        },
      },
    }));
  };

  const toggleCategoryEvents = (category: MailEventCategory, enabled: boolean) => {
    setReceiveConfig((prev) => {
      const nextEvents = { ...prev.events };
      eventCatalog
        .filter((e) => e.category === category)
        .forEach((e) => {
          nextEvents[e.key] = {
            enabled,
            useDynamicRecipients: true,
            includeAdmins: true,
            extraUserIds: [],
            extraEmails: [],
            ...(nextEvents[e.key] || {}),
          };
          nextEvents[e.key].enabled = enabled;
        });
      return { ...prev, events: nextEvents };
    });
  };

  const toggleExtraUserOnEvent = (eventKey: string, userId: string) => {
    const current = receiveConfig.events[eventKey]?.extraUserIds || [];
    const exists = current.includes(userId);
    const next = exists ? current.filter((id) => id !== userId) : [...current, userId];
    updateEventRule(eventKey, { extraUserIds: next });
  };

  // Per-user preference helpers
  const getUserDraft = (u: MailUserItem) => {
    return (
      pendingUserPrefs[u.id] || {
        enabled: u.mailPreference.enabled,
        overrideEmail: u.mailPreference.overrideEmail || '',
        disabledCategories: u.mailPreference.disabledCategories || [],
      }
    );
  };

  const isUserModified = (u: MailUserItem) => {
    const draft = pendingUserPrefs[u.id];
    if (!draft) return false;
    const origEmail = u.mailPreference.overrideEmail || '';
    const origDisabled = [...(u.mailPreference.disabledCategories || [])].sort().join(',');
    const draftDisabled = [...draft.disabledCategories].sort().join(',');
    return (
      draft.enabled !== u.mailPreference.enabled ||
      draft.overrideEmail.trim() !== origEmail ||
      draftDisabled !== origDisabled
    );
  };

  const setUserDraft = (
    u: MailUserItem,
    patch: Partial<{ enabled: boolean; overrideEmail: string; disabledCategories: MailEventCategory[] }>,
  ) => {
    const base = getUserDraft(u);
    setPendingUserPrefs((prev) => ({
      ...prev,
      [u.id]: { ...base, ...patch },
    }));
  };

  const toggleUserCategory = (u: MailUserItem, cat: MailEventCategory) => {
    const draft = getUserDraft(u);
    const isDisabled = draft.disabledCategories.includes(cat);
    const nextDisabled = isDisabled
      ? draft.disabledCategories.filter((c) => c !== cat)
      : [...draft.disabledCategories, cat];
    setUserDraft(u, { disabledCategories: nextDisabled });
  };

  const handleSaveSingleUser = async (u: MailUserItem) => {
    const draft = pendingUserPrefs[u.id];
    if (!draft) return;
    if (draft.overrideEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.overrideEmail.trim())) {
      toast.error('Email thay thế không hợp lệ', `Vui lòng kiểm tra lại email cho ${u.name}.`);
      return;
    }
    setSavingUserId(u.id);
    try {
      await api.updateUserMailPreference(u.id, {
        enabled: draft.enabled,
        overrideEmail: draft.overrideEmail.trim() || null,
        disabledCategories: draft.disabledCategories,
      });
      toast.success('Đã lưu', `Đã cập nhật cấu hình nhận email cho ${u.name}.`);
      const updatedUsers = await api.getMailUsers();
      setMailUsers(Array.isArray(updatedUsers) ? updatedUsers : []);
      setPendingUserPrefs((prev) => {
        const next = { ...prev };
        delete next[u.id];
        return next;
      });
    } catch (err: any) {
      toast.error('Lỗi lưu cài đặt người dùng', err.message || 'Không thể cập nhật.');
    } finally {
      setSavingUserId(null);
    }
  };

  const modifiedUsers = useMemo(() => mailUsers.filter(isUserModified), [mailUsers, pendingUserPrefs]);

  const handleSaveAllUsers = async () => {
    if (modifiedUsers.length === 0) return;
    for (const u of modifiedUsers) {
      const draft = pendingUserPrefs[u.id];
      if (draft?.overrideEmail?.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.overrideEmail.trim())) {
        toast.error('Email thay thế không hợp lệ', `Vui lòng kiểm tra lại email cho ${u.name}.`);
        return;
      }
    }
    setSavingAllUsers(true);
    try {
      await api.bulkUpdateUserMailPreferences(
        modifiedUsers.map((u) => {
          const d = pendingUserPrefs[u.id];
          return {
            userId: u.id,
            enabled: d.enabled,
            overrideEmail: d.overrideEmail.trim() || null,
            disabledCategories: d.disabledCategories,
          };
        }),
      );
      toast.success('Thành công', `Đã lưu cấu hình nhận email cho ${modifiedUsers.length} người dùng.`);
      const updatedUsers = await api.getMailUsers();
      setMailUsers(Array.isArray(updatedUsers) ? updatedUsers : []);
      setPendingUserPrefs({});
    } catch (err: any) {
      toast.error('Lỗi lưu hàng loạt', err.message || 'Không thể lưu cấu hình người dùng.');
    } finally {
      setSavingAllUsers(false);
    }
  };

  const activeUsers = useMemo(() => mailUsers.filter((u) => u.isActive && !u.accessBlocked), [mailUsers]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return mailUsers.filter((u) => {
      const draft = getUserDraft(u);
      const matchSearch =
        !q ||
        u.name.toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.department || '').toLowerCase().includes(q) ||
        (draft.overrideEmail || '').toLowerCase().includes(q);
      const matchRole = !userRoleFilter || u.role === userRoleFilter;
      const matchMail =
        userMailFilter === 'all' ||
        (userMailFilter === 'enabled' && draft.enabled) ||
        (userMailFilter === 'disabled' && !draft.enabled);
      return matchSearch && matchRole && matchMail;
    });
  }, [mailUsers, pendingUserPrefs, userSearch, userRoleFilter, userMailFilter]);

  const handleBulkToggleFiltered = (enabled: boolean) => {
    setPendingUserPrefs((prev) => {
      const next = { ...prev };
      filteredUsers.forEach((u) => {
        const base = prev[u.id] || {
          enabled: u.mailPreference.enabled,
          overrideEmail: u.mailPreference.overrideEmail || '',
          disabledCategories: u.mailPreference.disabledCategories || [],
        };
        next[u.id] = { ...base, enabled };
      });
      return next;
    });
  };

  const userStats = useMemo(() => {
    let enabled = 0;
    let disabled = 0;
    let overridden = 0;
    mailUsers.forEach((u) => {
      const d = getUserDraft(u);
      if (d.enabled) enabled++;
      else disabled++;
      if (d.overrideEmail.trim()) overridden++;
    });
    return { total: mailUsers.length, enabled, disabled, overridden };
  }, [mailUsers, pendingUserPrefs]);

  const renderStatusBadge = () => {
    if (!mailStatus) return null;
    if (mailStatus.success) {
      return (
        <Badge
          variant="outline"
          className="gap-1.5 border-emerald-300 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-800 dark:text-emerald-400"
          title={mailStatus.message}
        >
          <CheckCircle2 size={13} /> SMTP Sẵn sàng (Live Mode)
        </Badge>
      );
    }
    if (mailStatus.mode === 'disabled') {
      return (
        <Badge variant="secondary" className="gap-1.5 px-2.5 py-1 text-xs font-semibold" title={mailStatus.message}>
          <X size={13} /> Đang tắt gửi Email
        </Badge>
      );
    }
    if (mailStatus.mode === 'simulation') {
      return (
        <Badge
          variant="outline"
          className="gap-1.5 border-amber-300 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:border-amber-800 dark:text-amber-400"
          title={mailStatus.message}
        >
          <AlertCircle size={13} /> Chế độ Giả lập (Simulation)
        </Badge>
      );
    }
    return (
      <Badge
        variant="outline"
        className="gap-1.5 border-destructive/40 bg-destructive/10 px-2.5 py-1 text-xs font-semibold text-destructive"
        title={mailStatus.message}
      >
        <AlertCircle size={13} /> Chưa kết nối được SMTP
      </Badge>
    );
  };

  if (loading) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        <RefreshCw size={24} className="mx-auto mb-3 animate-spin" />
        <div className="text-sm">Đang tải cấu hình Email &amp; Người nhận...</div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="m-0 flex items-center gap-2 text-base font-bold text-foreground">
            <Mail size={20} className="text-primary" />
            Cấu hình Email &amp; Quản lý Người nhận
          </h3>
          <p className="mb-0 mt-1 text-xs text-muted-foreground">
            Thiết lập máy chủ gửi SMTP, quy tắc gửi nhận theo từng sự kiện nghiệp vụ và tùy chọn nhận email cho từng người dùng.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {renderStatusBadge()}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handleVerifySmtp(false)}
            disabled={verifyingSmtp}
            className="gap-1.5"
          >
            <RefreshCw size={13} className={verifyingSmtp ? 'animate-spin' : ''} /> Kiểm tra SMTP
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={loadAll}
            disabled={loading}
            className="gap-1.5"
          >
            <RefreshCw size={13} /> Tải lại
          </Button>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border">
        {[
          { id: 'send' as const, label: '1. Cấu hình gửi (SMTP)', icon: Server },
          { id: 'receive' as const, label: `2. Cấu hình nhận & Sự kiện (${eventCatalog.length})`, icon: Sliders },
          {
            id: 'users' as const,
            label: `3. Người dùng nhận Email (${userStats.enabled}/${userStats.total})`,
            icon: Users,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`-mb-px inline-flex cursor-pointer items-center gap-1.5 border-0 border-b-2 bg-transparent px-4 py-2.5 text-sm transition-colors ${
                active
                  ? 'border-primary font-bold text-primary'
                  : 'border-transparent font-medium text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icon size={15} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* SUB-TAB 1: CẤU HÌNH GỬI (SMTP) */}
      {subTab === 'send' && (
        <form onSubmit={(e) => handleSaveSendConfig(e, false)} className="flex flex-col gap-4">
          {mailStatus && !mailStatus.success && (
            <div
              className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-xs ${
                mailStatus.mode === 'disabled'
                  ? 'border-border bg-muted/50 text-muted-foreground'
                  : 'border-amber-300/60 bg-amber-500/10 text-amber-800 dark:border-amber-800/60 dark:text-amber-300'
              }`}
            >
              <Info size={16} className="mt-0.5 shrink-0" />
              <span>{mailStatus.message}</span>
            </div>
          )}

          {/* Global Switches */}
          <Card className="grid grid-cols-1 gap-4 p-4 md:grid-cols-2">
            <label className="flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                checked={sendConfig.enabled}
                onChange={(e) => setSendConfig({ ...sendConfig, enabled: e.target.checked })}
                className="mt-0.5 h-4 w-4 accent-primary"
              />
              <div>
                <div className="text-sm font-bold text-foreground">Bật hệ thống gửi Email tự động</div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  Công tắc tổng. Khi tắt, toàn bộ luồng nghiệp vụ sẽ không gửi email ra ngoài.
                </div>
              </div>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                checked={sendConfig.simulationMode}
                onChange={(e) => setSendConfig({ ...sendConfig, simulationMode: e.target.checked })}
                className="mt-0.5 h-4 w-4 accent-primary"
              />
              <div>
                <div className="text-sm font-bold text-foreground">Chế độ Giả lập (Simulation Mode)</div>
                <div className="mt-0.5 text-xs text-muted-foreground">
                  Chỉ ghi nội dung gửi vào log server, không kết nối SMTP thật (phù hợp môi trường dev/test).
                </div>
              </div>
            </label>
          </Card>

          {/* SMTP Server Settings */}
          <Card className="space-y-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="m-0 flex items-center gap-1.5 text-sm font-bold text-foreground">
                <Server size={16} className="text-primary" /> Thông số máy chủ SMTP
              </h4>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => setSendConfig({ ...sendConfig, host: 'smtp.gmail.com', port: 587, secure: false })}
                >
                  Mẫu Gmail STARTTLS (587)
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => setSendConfig({ ...sendConfig, host: 'smtp.gmail.com', port: 465, secure: true })}
                >
                  Mẫu Gmail SSL (465)
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">SMTP Host *</Label>
                <Input
                  type="text"
                  value={sendConfig.host}
                  onChange={(e) => setSendConfig({ ...sendConfig, host: e.target.value })}
                  placeholder="smtp.gmail.com"
                  required
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold">SMTP Port *</Label>
                <Input
                  type="number"
                  min={1}
                  max={65535}
                  value={sendConfig.port}
                  onChange={(e) => {
                    const p = parseInt(e.target.value || '587', 10);
                    setSendConfig({ ...sendConfig, port: p, secure: p === 465 ? true : sendConfig.secure });
                  }}
                  required
                />
              </div>

              <div className="flex items-end pb-2">
                <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    checked={sendConfig.secure}
                    onChange={(e) => setSendConfig({ ...sendConfig, secure: e.target.checked })}
                    className="h-4 w-4 accent-primary"
                  />
                  <span>Dùng SSL/TLS trực tiếp (Port 465)</span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Tài khoản SMTP (Username)</Label>
                <Input
                  type="text"
                  value={sendConfig.user}
                  onChange={(e) => setSendConfig({ ...sendConfig, user: e.target.value })}
                  placeholder="cmms.dkpharma@gmail.com"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-semibold">Mật khẩu SMTP / App Password</Label>
                  <span className={`text-[11px] font-semibold ${hasPassword ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
                    {passwordSource === 'database'
                      ? 'Đã lưu mã hóa trong CSDL'
                      : passwordSource === 'env'
                        ? 'Đang dùng từ .env'
                        : 'Chưa có mật khẩu'}
                  </span>
                </div>
                <div className="flex gap-1.5">
                  <div className="relative flex-1">
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      value={smtpPasswordInput}
                      onChange={(e) => setSmtpPasswordInput(e.target.value)}
                      placeholder={hasPassword ? 'Để trống để giữ nguyên mật khẩu hiện tại' : 'Nhập mật khẩu ứng dụng SMTP'}
                      className="pr-9"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer border-0 bg-transparent p-0 text-muted-foreground hover:text-foreground"
                      title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    >
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                  {passwordSource === 'database' && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={(e) => handleSaveSendConfig(e as any, true)}
                      disabled={savingConfig}
                      className="whitespace-nowrap text-xs"
                      title="Xóa mật khẩu lưu trong CSDL để quay về biến môi trường .env"
                    >
                      Dùng .env
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </Card>

          {/* Sender Identity & Safety Redirect */}
          <Card className="space-y-4 p-5">
            <h4 className="m-0 flex items-center gap-1.5 text-sm font-bold text-foreground">
              <Mail size={16} className="text-primary" /> Định danh người gửi &amp; Đường dẫn hệ thống
            </h4>

            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Tên người gửi (From Name)</Label>
                <Input
                  type="text"
                  value={sendConfig.fromName}
                  onChange={(e) => setSendConfig({ ...sendConfig, fromName: e.target.value })}
                  placeholder="DK Pharma - Quản Lý Thiết Bị"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold">Email người gửi (From Email)</Label>
                <Input
                  type="email"
                  value={sendConfig.fromEmail}
                  onChange={(e) => setSendConfig({ ...sendConfig, fromEmail: e.target.value })}
                  placeholder="cmms.dkpharma@gmail.com"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold">Email nhận phản hồi (Reply-To)</Label>
                <Input
                  type="email"
                  value={sendConfig.replyTo}
                  onChange={(e) => setSendConfig({ ...sendConfig, replyTo: e.target.value })}
                  placeholder="Tùy chọn (VD: kythuat@dkpharma.vn)"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold">Tiền tố tiêu đề (Subject Prefix)</Label>
                <Input
                  type="text"
                  value={sendConfig.subjectPrefix}
                  onChange={(e) => setSendConfig({ ...sendConfig, subjectPrefix: e.target.value })}
                  placeholder="[CMMS]"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold">URL giao diện Web (Link nút bấm Email)</Label>
                <Input
                  type="url"
                  value={sendConfig.appFrontendUrl}
                  onChange={(e) => setSendConfig({ ...sendConfig, appFrontendUrl: e.target.value })}
                  placeholder="https://qltb.dkpharma.io.vn"
                />
              </div>
            </div>

            {/* Safe Test Redirect */}
            <div className="rounded-lg border border-amber-300/60 bg-amber-500/10 p-3.5">
              <Label className="flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300">
                <ShieldAlert size={15} /> Chuyển hướng toàn bộ email về 1 địa chỉ kiểm thử (Tùy chọn)
              </Label>
              <Input
                type="email"
                className="mt-1.5 max-w-md bg-background"
                value={sendConfig.testRedirectEmail}
                onChange={(e) => setSendConfig({ ...sendConfig, testRedirectEmail: e.target.value })}
                placeholder="Để trống khi vận hành thật. Nhập email test để chặn gửi tới nhân viên."
              />
              <p className="mb-0 mt-1.5 text-[11.5px] text-amber-800/90 dark:text-amber-300/90">
                Khi có giá trị, mọi email nghiệp vụ tự động sẽ chỉ chuyển về địa chỉ này (tiêu đề thêm <code>[REDIRECT]</code>) để kiểm thử an toàn mà không làm phiền các bộ phận khác.
              </p>
            </div>
          </Card>

          {/* Save & Verify Row */}
          <div className="flex flex-wrap justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleVerifySmtp(true)}
              disabled={verifyingSmtp || savingConfig}
              className="gap-1.5"
            >
              <RefreshCw size={14} className={verifyingSmtp ? 'animate-spin' : ''} />
              Thử kết nối
            </Button>
            <Button type="submit" disabled={savingConfig} className="gap-1.5">
              {savingConfig ? <RefreshCw size={14} className="animate-spin" /> : <Save size={14} />}
              Lưu cấu hình
            </Button>
          </div>

          {/* Test Send Box */}
          <Card className="border-l-4 border-l-primary p-5">
            <div className="mb-1 flex items-center gap-1.5 text-sm font-bold text-foreground">
              <Send size={15} className="text-primary" /> Gửi Email thử nghiệm (theo cấu hình đã lưu)
            </div>
            <p className="mb-3 mt-0 text-xs text-muted-foreground">
              Kiểm tra trực tiếp việc gửi mẫu HTML thương hiệu DK Pharma về hòm thư của bạn.
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <Input
                type="email"
                className="max-w-xs flex-1 min-w-[220px]"
                placeholder="Email nhận thử nghiệm (VD: ban@dkpharma.vn)"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
              />
              <Input
                type="text"
                className="max-w-[220px] flex-1 min-w-[160px]"
                placeholder="Tên người nhận (tùy chọn)"
                value={testName}
                onChange={(e) => setTestName(e.target.value)}
              />
              <Button
                type="button"
                onClick={handleTestSend}
                disabled={sendingTest || !testEmail.trim()}
                className="gap-1.5"
              >
                {sendingTest ? <RefreshCw size={14} className="animate-spin" /> : <Send size={14} />}
                Gửi thử
              </Button>
            </div>
          </Card>
        </form>
      )}

      {/* SUB-TAB 2: CẤU HÌNH NHẬN & LUỒNG SỰ KIỆN */}
      {subTab === 'receive' && (
        <form onSubmit={handleSaveReceiveConfig} className="flex flex-col gap-4">
          {/* Global Receive Defaults */}
          <Card className="space-y-4 p-5">
            <h4 className="m-0 text-sm font-bold text-foreground">
              Quy tắc nhận chung toàn hệ thống
            </h4>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={receiveConfig.includeAdmins}
                  onChange={(e) => setReceiveConfig({ ...receiveConfig, includeAdmins: e.target.checked })}
                  className="mt-0.5 h-4 w-4 accent-primary"
                />
                <div>
                  <div className="text-sm font-bold text-foreground">Tự động gửi kèm Quản trị viên (ADMIN)</div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    Chỉ áp dụng với các Admin đang bật nhận email ở tab <em>Người dùng nhận Email</em>.
                  </div>
                </div>
              </label>

              <div className="space-y-1">
                <Label className="text-xs font-semibold">Hình thức gửi cho Quản trị viên</Label>
                <select
                  className={selectClassName}
                  value={receiveConfig.adminDeliveryMode}
                  onChange={(e) => setReceiveConfig({ ...receiveConfig, adminDeliveryMode: e.target.value as AdminDeliveryMode })}
                  disabled={!receiveConfig.includeAdmins}
                >
                  <option value="cc">CC — Đồng nhận công khai (Khuyên dùng)</option>
                  <option value="bcc">BCC — Đồng nhận ẩn danh</option>
                  <option value="to">TO — Người nhận chính</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">
                  Danh sách Email luôn nhận CC (phân cách bởi dấu phẩy hoặc xuống dòng)
                </Label>
                <Textarea
                  rows={2}
                  value={globalCcText}
                  onChange={(e) => setGlobalCcText(e.target.value)}
                  placeholder="VD: codien@dkpharma.vn, quanly@dkpharma.vn"
                  className="text-xs"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold">
                  Danh sách Email luôn nhận BCC (lưu trữ / giám sát ẩn)
                </Label>
                <Textarea
                  rows={2}
                  value={globalBccText}
                  onChange={(e) => setGlobalBccText(e.target.value)}
                  placeholder="VD: audit-cmms@dkpharma.vn"
                  className="text-xs"
                />
              </div>
            </div>
          </Card>

          {/* Per-Category & Per-Event Rules */}
          {categories.map((cat) => {
            const catEvents = eventCatalog.filter((e) => e.category === cat.key);
            const enabledCount = catEvents.filter((e) => receiveConfig.events[e.key]?.enabled !== false).length;

            return (
              <Card key={cat.key} className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-4 py-3">
                  <div>
                    <div className="text-sm font-bold text-foreground">
                      {cat.label}{' '}
                      <span className="text-xs font-medium text-primary">
                        ({enabledCount}/{catEvents.length} đang bật)
                      </span>
                    </div>
                    <div className="text-xs text-muted-foreground">{cat.description}</div>
                  </div>
                  <div className="flex gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2.5 text-xs"
                      onClick={() => toggleCategoryEvents(cat.key, true)}
                    >
                      Bật tất cả
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 px-2.5 text-xs"
                      onClick={() => toggleCategoryEvents(cat.key, false)}
                    >
                      Tắt tất cả
                    </Button>
                  </div>
                </div>

                <div className="divide-y divide-border">
                  {catEvents.map((ev) => {
                    const rule: MailEventRule = receiveConfig.events[ev.key] || {
                      enabled: true,
                      useDynamicRecipients: true,
                      includeAdmins: true,
                      extraUserIds: [],
                      extraEmails: [],
                    };
                    const isExpanded = expandedEventKey === ev.key;
                    const extraEmailsCount = parseEmailInput(eventExtraEmailDrafts[ev.key] || '').length;
                    const extrasTotal = (rule.extraUserIds?.length || 0) + extraEmailsCount;

                    return (
                      <div key={ev.key} className={`px-4 py-3 ${rule.enabled ? '' : 'opacity-60'}`}>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex flex-1 min-w-[260px] items-start gap-2.5">
                            <input
                              type="checkbox"
                              checked={rule.enabled}
                              onChange={(e) => updateEventRule(ev.key, { enabled: e.target.checked })}
                              className="mt-1 h-4 w-4 cursor-pointer accent-primary"
                            />
                            <div>
                              <div className="text-sm font-semibold text-foreground">{ev.label}</div>
                              <div className="mt-0.5 text-xs text-muted-foreground">{ev.description}</div>
                              <div className="mt-0.5 text-[11px] text-primary">
                                Mặc định gửi: <strong>{ev.defaultDynamicTarget}</strong>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-3">
                            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-foreground">
                              <input
                                type="checkbox"
                                checked={rule.useDynamicRecipients}
                                disabled={!rule.enabled}
                                onChange={(e) => updateEventRule(ev.key, { useDynamicRecipients: e.target.checked })}
                                className="h-3.5 w-3.5 accent-primary"
                              />
                              Người liên quan
                            </label>

                            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-foreground">
                              <input
                                type="checkbox"
                                checked={rule.includeAdmins}
                                disabled={!rule.enabled || !receiveConfig.includeAdmins}
                                onChange={(e) => updateEventRule(ev.key, { includeAdmins: e.target.checked })}
                                className="h-3.5 w-3.5 accent-primary"
                              />
                              Kèm Admin
                            </label>

                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setExpandedEventKey(isExpanded ? null : ev.key);
                                setEventUserSearch('');
                              }}
                              className={`h-7 gap-1 px-2.5 text-xs ${
                                extrasTotal > 0 ? 'border-primary/50 text-primary' : ''
                              }`}
                            >
                              Người nhận bổ sung{extrasTotal > 0 ? ` (${extrasTotal})` : ''}
                              {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                            </Button>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="mt-3 grid grid-cols-1 gap-3.5 rounded-md border border-border bg-muted/30 p-3.5 md:grid-cols-2">
                            <div className="space-y-1.5">
                              <div className="text-xs font-semibold text-foreground">
                                Chọn người dùng hệ thống luôn nhận email sự kiện này ({rule.extraUserIds.length})
                              </div>
                              <Input
                                type="text"
                                placeholder="Tìm nhanh người dùng..."
                                value={eventUserSearch}
                                onChange={(e) => setEventUserSearch(e.target.value)}
                                className="h-8 text-xs"
                              />
                              <div className="max-h-40 overflow-y-auto rounded-md border border-border bg-card p-1">
                                {activeUsers
                                  .filter((u) => {
                                    const q = eventUserSearch.trim().toLowerCase();
                                    return (
                                      !q ||
                                      u.name.toLowerCase().includes(q) ||
                                      (u.email || '').toLowerCase().includes(q) ||
                                      (u.department || '').toLowerCase().includes(q)
                                    );
                                  })
                                  .map((u) => {
                                    const checked = rule.extraUserIds.includes(u.id);
                                    return (
                                      <label
                                        key={u.id}
                                        className={`flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs ${
                                          checked ? 'bg-primary/10 font-semibold text-foreground' : 'text-foreground hover:bg-muted/50'
                                        }`}
                                      >
                                        <input
                                          type="checkbox"
                                          checked={checked}
                                          onChange={() => toggleExtraUserOnEvent(ev.key, u.id)}
                                          className="h-3.5 w-3.5 accent-primary"
                                        />
                                        <span>{u.name}</span>
                                        <span className="text-[11px] font-normal text-muted-foreground">
                                          ({u.department || ROLE_LABELS[u.role] || u.role})
                                        </span>
                                      </label>
                                    );
                                  })}
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <div className="text-xs font-semibold text-foreground">
                                Email bổ sung ngoài hệ thống (VD: group mail bộ phận)
                              </div>
                              <Textarea
                                rows={4}
                                value={eventExtraEmailDrafts[ev.key] ?? ''}
                                onChange={(e) =>
                                  setEventExtraEmailDrafts((prev) => ({ ...prev, [ev.key]: e.target.value }))
                                }
                                placeholder="VD: nhom-baotri@dkpharma.vn, qa@dkpharma.vn"
                                className="text-xs"
                              />
                              <p className="m-0 text-[11px] text-muted-foreground">
                                Nhập nhiều email phân cách bởi dấu phẩy hoặc xuống dòng.
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </Card>
            );
          })}

          <div className="flex justify-end">
            <Button type="submit" disabled={savingConfig} className="gap-1.5">
              {savingConfig ? <RefreshCw size={14} className="animate-spin" /> : <Save size={14} />}
              Lưu cấu hình
            </Button>
          </div>
        </form>
      )}

      {/* SUB-TAB 3: NGƯỜI DÙNG NHẬN EMAIL */}
      {subTab === 'users' && (
        <div className="space-y-4">
          {/* Summary Strip */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Card className="p-3.5">
              <div className="text-xs text-muted-foreground">Tổng tài khoản</div>
              <div className="mt-0.5 text-lg font-bold text-foreground">{userStats.total}</div>
            </Card>
            <Card className="border-emerald-300/60 bg-emerald-500/10 p-3.5 dark:border-emerald-800/60">
              <div className="text-xs text-emerald-700 dark:text-emerald-400">Đang bật nhận Email</div>
              <div className="mt-0.5 text-lg font-bold text-emerald-800 dark:text-emerald-300">{userStats.enabled}</div>
            </Card>
            <Card className="border-destructive/30 bg-destructive/10 p-3.5">
              <div className="text-xs text-destructive">Đang tắt nhận Email</div>
              <div className="mt-0.5 text-lg font-bold text-destructive">{userStats.disabled}</div>
            </Card>
            <Card className="border-primary/30 bg-primary/10 p-3.5">
              <div className="text-xs text-primary">Có Email thay thế</div>
              <div className="mt-0.5 text-lg font-bold text-primary">{userStats.overridden}</div>
            </Card>
          </div>

          {/* Filters & Bulk Save */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative w-full sm:w-64">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="text"
                placeholder="Tìm theo tên, email, phòng ban..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                className="h-9 pl-9 text-xs"
              />
            </div>

            <select
              className={`${selectClassName} w-40 text-xs`}
              value={userRoleFilter}
              onChange={(e) => setUserRoleFilter(e.target.value)}
            >
              <option value="">Tất cả vai trò</option>
              <option value="ADMIN">Quản trị viên</option>
              <option value="MANAGER">Quản lý</option>
              <option value="TECHNICIAN">Kỹ thuật viên</option>
              <option value="QA">QA</option>
              <option value="USER">Người dùng</option>
            </select>

            <select
              className={`${selectClassName} w-44 text-xs`}
              value={userMailFilter}
              onChange={(e) => setUserMailFilter(e.target.value as any)}
            >
              <option value="all">Tất cả trạng thái mail</option>
              <option value="enabled">Đang bật nhận mail</option>
              <option value="disabled">Đang tắt nhận mail</option>
            </select>

            <div className="ml-auto flex flex-wrap gap-1.5">
              <Button type="button" variant="outline" size="sm" onClick={() => handleBulkToggleFiltered(true)}>
                Bật theo bộ lọc
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => handleBulkToggleFiltered(false)}>
                Tắt theo bộ lọc
              </Button>
              {modifiedUsers.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  onClick={handleSaveAllUsers}
                  disabled={savingAllUsers}
                  className="gap-1.5"
                >
                  {savingAllUsers ? <RefreshCw size={13} className="animate-spin" /> : <Save size={13} />}
                  Lưu tất cả ({modifiedUsers.length})
                </Button>
              )}
            </div>
          </div>

          {/* Users Mail Table */}
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>Người dùng</TableHead>
                    <TableHead>Email nhận thông báo</TableHead>
                    <TableHead className="w-[110px] text-center">Nhận Email</TableHead>
                    <TableHead>Nhóm sự kiện được nhận</TableHead>
                    <TableHead className="w-[90px] text-center">Lưu</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredUsers.map((u) => {
                    const draft = getUserDraft(u);
                    const modified = isUserModified(u);
                    const isBlockedOrInactive = !u.isActive || u.accessBlocked;

                    return (
                      <TableRow
                        key={u.id}
                        className={`${modified ? 'bg-primary/5' : ''} ${isBlockedOrInactive ? 'opacity-55' : ''}`}
                      >
                        <TableCell>
                          <div className="text-sm font-semibold text-foreground">
                            {u.name}
                            {isBlockedOrInactive && (
                              <span className="ml-1.5 text-[10.5px] font-semibold text-destructive">
                                (Khóa)
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {ROLE_LABELS[u.role] || u.role}
                            {u.department ? ` • ${u.department}` : ''}
                          </div>
                        </TableCell>

                        <TableCell>
                          <div className="mb-1 text-xs text-muted-foreground">
                            Mặc định: <strong className="text-foreground">{u.email || '(Chưa có)'}</strong>
                          </div>
                          <Input
                            type="email"
                            placeholder="Email nhận thay thế (để trống = dùng mặc định)"
                            value={draft.overrideEmail}
                            disabled={isBlockedOrInactive}
                            onChange={(e) => setUserDraft(u, { overrideEmail: e.target.value })}
                            className="h-8 min-w-[210px] text-xs"
                          />
                        </TableCell>

                        <TableCell className="text-center">
                          <label
                            className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                              isBlockedOrInactive ? 'cursor-not-allowed' : 'cursor-pointer'
                            } ${draft.enabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-destructive'}`}
                          >
                            <input
                              type="checkbox"
                              checked={draft.enabled}
                              disabled={isBlockedOrInactive}
                              onChange={(e) => setUserDraft(u, { enabled: e.target.checked })}
                              className="h-4 w-4 accent-primary"
                            />
                            {draft.enabled ? 'Bật' : 'Tắt'}
                          </label>
                        </TableCell>

                        <TableCell>
                          <div className="flex flex-wrap gap-1.5">
                            {ALL_CATEGORIES.map((cat) => {
                              const active = draft.enabled && !draft.disabledCategories.includes(cat);
                              return (
                                <button
                                  key={cat}
                                  type="button"
                                  disabled={!draft.enabled || isBlockedOrInactive}
                                  onClick={() => toggleUserCategory(u, cat)}
                                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                                    !draft.enabled || isBlockedOrInactive ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
                                  } ${
                                    active
                                      ? 'border-primary/40 bg-primary/10 text-primary'
                                      : 'border-border bg-muted/40 text-muted-foreground'
                                  }`}
                                  title={active ? `Đang nhận nhóm ${SHORT_CATEGORY_LABELS[cat]}` : `Đã tắt nhóm ${SHORT_CATEGORY_LABELS[cat]}`}
                                >
                                  {active ? <Check size={10} /> : <X size={10} />}
                                  {SHORT_CATEGORY_LABELS[cat]}
                                </button>
                              );
                            })}
                          </div>
                        </TableCell>

                        <TableCell className="text-center">
                          {modified ? (
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => handleSaveSingleUser(u)}
                              disabled={savingUserId === u.id}
                              className="h-7 gap-1 px-2.5 text-xs"
                            >
                              {savingUserId === u.id ? <RefreshCw size={12} className="animate-spin" /> : <Save size={12} />}
                              Lưu
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">Đã lưu</span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {filteredUsers.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="py-7 text-center text-muted-foreground">
                        Không tìm thấy người dùng phù hợp.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
