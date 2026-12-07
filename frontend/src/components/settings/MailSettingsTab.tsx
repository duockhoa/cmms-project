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
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            fontSize: '12px',
            fontWeight: 600,
            padding: '4px 11px',
            borderRadius: '999px',
            backgroundColor: '#ecfdf5',
            color: '#065f46',
            border: '1px solid #a7f3d0',
          }}
          title={mailStatus.message}
        >
          <CheckCircle2 size={13} color="#059669" /> SMTP Sẵn sàng (Live Mode)
        </span>
      );
    }
    if (mailStatus.mode === 'disabled') {
      return (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            fontSize: '12px',
            fontWeight: 600,
            padding: '4px 11px',
            borderRadius: '999px',
            backgroundColor: 'var(--bg-hover)',
            color: '#475569',
            border: '1px solid #cbd5e1',
          }}
          title={mailStatus.message}
        >
          <X size={13} /> Đang tắt gửi Email
        </span>
      );
    }
    if (mailStatus.mode === 'simulation') {
      return (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            fontSize: '12px',
            fontWeight: 600,
            padding: '4px 11px',
            borderRadius: '999px',
            backgroundColor: '#fef3c7',
            color: '#92400e',
            border: '1px solid #fde68a',
          }}
          title={mailStatus.message}
        >
          <AlertCircle size={13} color="#d97706" /> Chế độ Giả lập (Simulation)
        </span>
      );
    }
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px',
          fontSize: '12px',
          fontWeight: 600,
          padding: '4px 11px',
          borderRadius: '999px',
          backgroundColor: '#fef2f2',
          color: '#b91c1c',
          border: '1px solid #fecaca',
        }}
        title={mailStatus.message}
      >
        <AlertCircle size={13} color="#dc2626" /> Chưa kết nối được SMTP
      </span>
    );
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '50px 20px', color: 'var(--text-secondary)' }}>
        <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 12px auto' }} />
        <div style={{ fontSize: '13.5px' }}>Đang tải cấu hình Email & Người nhận...</div>
      </div>
    );
  }

  return (
    <div>
      {/* Top Header */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          marginBottom: '18px',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div>
          <h3 style={{ fontSize: '16px', fontWeight: 700, margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Mail size={20} style={{ color: '#0284c7' }} />
            Cấu hình Email & Quản lý Người nhận
          </h3>
          <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '4px', marginBottom: 0 }}>
            Thiết lập máy chủ gửi SMTP, quy tắc gửi nhận theo từng sự kiện nghiệp vụ và tùy chọn nhận email cho từng người dùng.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          {renderStatusBadge()}
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => handleVerifySmtp(false)}
            disabled={verifyingSmtp}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12.5px' }}
          >
            <RefreshCw size={13} className={verifyingSmtp ? 'animate-spin' : ''} /> Kiểm tra SMTP
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={loadAll}
            disabled={loading}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12.5px' }}
          >
            <RefreshCw size={13} /> Tải lại
          </button>
        </div>
      </div>

      {/* Sub-tabs */}
      <div
        style={{
          display: 'flex',
          gap: '8px',
          borderBottom: '1px solid var(--border-color, #e2e8f0)',
          marginBottom: '20px',
          flexWrap: 'wrap',
        }}
      >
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
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '10px 16px',
                fontSize: '13px',
                fontWeight: active ? 700 : 500,
                color: active ? '#0284c7' : 'var(--text-secondary)',
                background: 'transparent',
                border: 'none',
                borderBottom: active ? '2px solid #0284c7' : '2px solid transparent',
                cursor: 'pointer',
                marginBottom: '-1px',
              }}
            >
              <Icon size={15} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ═══════════════════════════════════════════════════════════════════════
          SUB-TAB 1: CẤU HÌNH GỬI (SMTP)
         ═══════════════════════════════════════════════════════════════════════ */}
      {subTab === 'send' && (
        <form onSubmit={(e) => handleSaveSendConfig(e, false)} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {/* Status Detail Banner */}
          {mailStatus && !mailStatus.success && (
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px',
                padding: '12px 14px',
                borderRadius: '8px',
                backgroundColor: mailStatus.mode === 'disabled' ? '#f8fafc' : '#fffbeb',
                border: `1px solid ${mailStatus.mode === 'disabled' ? '#cbd5e1' : '#fde68a'}`,
                color: mailStatus.mode === 'disabled' ? '#475569' : '#92400e',
                fontSize: '12.5px',
              }}
            >
              <Info size={16} style={{ flexShrink: 0, marginTop: '1px' }} />
              <span>{mailStatus.message}</span>
            </div>
          )}

          {/* Global Switches */}
          <div
            style={{
              padding: '16px 18px',
              borderRadius: '8px',
              border: '1px solid var(--border-color, #e2e8f0)',
              backgroundColor: 'var(--bg-secondary)',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '14px',
            }}
          >
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={sendConfig.enabled}
                onChange={(e) => setSendConfig({ ...sendConfig, enabled: e.target.checked })}
                style={{ width: 17, height: 17, marginTop: '2px' }}
              />
              <div>
                <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#0f172a' }}>Bật hệ thống gửi Email tự động</div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  Công tắc tổng. Khi tắt, toàn bộ luồng nghiệp vụ sẽ không gửi email ra ngoài.
                </div>
              </div>
            </label>

            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={sendConfig.simulationMode}
                onChange={(e) => setSendConfig({ ...sendConfig, simulationMode: e.target.checked })}
                style={{ width: 17, height: 17, marginTop: '2px' }}
              />
              <div>
                <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#0f172a' }}>Chế độ Giả lập (Simulation Mode)</div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  Chỉ ghi nội dung gửi vào log server, không kết nối SMTP thật (phù hợp môi trường dev/test).
                </div>
              </div>
            </label>
          </div>

          {/* SMTP Server Settings */}
          <div
            style={{
              padding: '20px',
              borderRadius: '8px',
              border: '1px solid var(--border-color, #e2e8f0)',
              backgroundColor: 'var(--bg-secondary, #ffffff)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
              <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Server size={16} color="#0284c7" /> Thông số máy chủ SMTP
              </h4>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setSendConfig({ ...sendConfig, host: 'smtp.gmail.com', port: 587, secure: false })}
                  style={{ fontSize: '11.5px', padding: '4px 10px' }}
                >
                  Mẫu Gmail STARTTLS (587)
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setSendConfig({ ...sendConfig, host: 'smtp.gmail.com', port: 465, secure: true })}
                  style={{ fontSize: '11.5px', padding: '4px 10px' }}
                >
                  Mẫu Gmail SSL (465)
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
              <div>
                <label className="form-label" style={{ fontWeight: 600, fontSize: '12.5px' }}>SMTP Host *</label>
                <input
                  type="text"
                  className="form-input"
                  value={sendConfig.host}
                  onChange={(e) => setSendConfig({ ...sendConfig, host: e.target.value })}
                  placeholder="smtp.gmail.com"
                  required
                />
              </div>

              <div>
                <label className="form-label" style={{ fontWeight: 600, fontSize: '12.5px' }}>SMTP Port *</label>
                <input
                  type="number"
                  min={1}
                  max={65535}
                  className="form-input"
                  value={sendConfig.port}
                  onChange={(e) => {
                    const p = parseInt(e.target.value || '587', 10);
                    setSendConfig({ ...sendConfig, port: p, secure: p === 465 ? true : sendConfig.secure });
                  }}
                  required
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: '6px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px' }}>
                  <input
                    type="checkbox"
                    checked={sendConfig.secure}
                    onChange={(e) => setSendConfig({ ...sendConfig, secure: e.target.checked })}
                    style={{ width: 16, height: 16 }}
                  />
                  <span>Dùng SSL/TLS trực tiếp (Port 465)</span>
                </label>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px', marginTop: '14px' }}>
              <div>
                <label className="form-label" style={{ fontWeight: 600, fontSize: '12.5px' }}>Tài khoản SMTP (Username)</label>
                <input
                  type="text"
                  className="form-input"
                  value={sendConfig.user}
                  onChange={(e) => setSendConfig({ ...sendConfig, user: e.target.value })}
                  placeholder="cmms.dkpharma@gmail.com"
                />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <label className="form-label" style={{ fontWeight: 600, fontSize: '12.5px', margin: 0 }}>
                    Mật khẩu SMTP / App Password
                  </label>
                  <span style={{ fontSize: '11px', color: hasPassword ? '#047857' : '#b45309', fontWeight: 600 }}>
                    {passwordSource === 'database'
                      ? 'Đã lưu mã hóa trong CSDL'
                      : passwordSource === 'env'
                        ? 'Đang dùng từ .env'
                        : 'Chưa có mật khẩu'}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <div style={{ position: 'relative', flex: 1 }}>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      className="form-input"
                      value={smtpPasswordInput}
                      onChange={(e) => setSmtpPasswordInput(e.target.value)}
                      placeholder={hasPassword ? 'Để trống để giữ nguyên mật khẩu hiện tại' : 'Nhập mật khẩu ứng dụng SMTP'}
                      style={{ paddingRight: '34px' }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      style={{
                        position: 'absolute',
                        right: '8px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        border: 'none',
                        background: 'transparent',
                        cursor: 'pointer',
                        color: 'var(--text-secondary)',
                        display: 'flex',
                      }}
                      title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    >
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                  {passwordSource === 'database' && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={(e) => handleSaveSendConfig(e as any, true)}
                      disabled={savingConfig}
                      style={{ fontSize: '12px', whiteSpace: 'nowrap' }}
                      title="Xóa mật khẩu lưu trong CSDL để quay về biến môi trường .env"
                    >
                      Dùng .env
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Sender Identity & Safety Redirect */}
          <div
            style={{
              padding: '20px',
              borderRadius: '8px',
              border: '1px solid var(--border-color, #e2e8f0)',
              backgroundColor: 'var(--bg-secondary, #ffffff)',
            }}
          >
            <h4 style={{ margin: '0 0 14px 0', fontSize: '14px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Mail size={16} color="#0284c7" /> Định danh người gửi & Đường dẫn hệ thống
            </h4>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
              <div>
                <label className="form-label" style={{ fontWeight: 600, fontSize: '12.5px' }}>Tên người gửi (From Name)</label>
                <input
                  type="text"
                  className="form-input"
                  value={sendConfig.fromName}
                  onChange={(e) => setSendConfig({ ...sendConfig, fromName: e.target.value })}
                  placeholder="DK Pharma - Quản Lý Thiết Bị"
                />
              </div>

              <div>
                <label className="form-label" style={{ fontWeight: 600, fontSize: '12.5px' }}>Email người gửi (From Email)</label>
                <input
                  type="email"
                  className="form-input"
                  value={sendConfig.fromEmail}
                  onChange={(e) => setSendConfig({ ...sendConfig, fromEmail: e.target.value })}
                  placeholder="cmms.dkpharma@gmail.com"
                />
              </div>

              <div>
                <label className="form-label" style={{ fontWeight: 600, fontSize: '12.5px' }}>Email nhận phản hồi (Reply-To)</label>
                <input
                  type="email"
                  className="form-input"
                  value={sendConfig.replyTo}
                  onChange={(e) => setSendConfig({ ...sendConfig, replyTo: e.target.value })}
                  placeholder="Tùy chọn (VD: kythuat@dkpharma.vn)"
                />
              </div>

              <div>
                <label className="form-label" style={{ fontWeight: 600, fontSize: '12.5px' }}>Tiền tố tiêu đề (Subject Prefix)</label>
                <input
                  type="text"
                  className="form-input"
                  value={sendConfig.subjectPrefix}
                  onChange={(e) => setSendConfig({ ...sendConfig, subjectPrefix: e.target.value })}
                  placeholder="[CMMS]"
                />
              </div>

              <div>
                <label className="form-label" style={{ fontWeight: 600, fontSize: '12.5px' }}>URL giao diện Web (Link nút bấm Email)</label>
                <input
                  type="url"
                  className="form-input"
                  value={sendConfig.appFrontendUrl}
                  onChange={(e) => setSendConfig({ ...sendConfig, appFrontendUrl: e.target.value })}
                  placeholder="https://qltb.dkpharma.io.vn"
                />
              </div>
            </div>

            {/* Safe Test Redirect */}
            <div
              style={{
                marginTop: '16px',
                padding: '12px 14px',
                borderRadius: '8px',
                backgroundColor: '#fffbeb',
                border: '1px solid #fde68a',
              }}
            >
              <label className="form-label" style={{ fontWeight: 700, fontSize: '12.5px', color: '#92400e', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <ShieldAlert size={15} /> Chuyển hướng toàn bộ email về 1 địa chỉ kiểm thử (Tùy chọn)
              </label>
              <input
                type="email"
                className="form-input"
                style={{ maxWidth: '420px', marginTop: '4px' }}
                value={sendConfig.testRedirectEmail}
                onChange={(e) => setSendConfig({ ...sendConfig, testRedirectEmail: e.target.value })}
                placeholder="Để trống khi vận hành thật. Nhập email test để chặn gửi tới nhân viên."
              />
              <small style={{ display: 'block', marginTop: '5px', fontSize: '11.5px', color: '#b45309' }}>
                Khi có giá trị, mọi email nghiệp vụ tự động sẽ chỉ chuyển về địa chỉ này (tiêu đề thêm <code>[REDIRECT]</code>) để kiểm thử an toàn mà không làm phiền các bộ phận khác.
              </small>
            </div>
          </div>

          {/* Save & Verify Row */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => handleVerifySmtp(true)}
              disabled={verifyingSmtp || savingConfig}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <RefreshCw size={14} className={verifyingSmtp ? 'animate-spin' : ''} />
              Thử kết nối thông số đang nhập
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={savingConfig}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}
            >
              {savingConfig ? <RefreshCw size={14} className="animate-spin" /> : <Save size={14} />}
              Lưu cấu hình gửi Email
            </button>
          </div>

          {/* Test Send Box */}
          <div
            style={{
              padding: '18px 20px',
              borderRadius: '8px',
              backgroundColor: 'var(--bg-secondary)',
              border: '1px solid #cbd5e1',
              borderLeft: '4px solid #0284c7',
            }}
          >
            <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#0f172a', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Send size={15} color="#0284c7" /> Gửi Email thử nghiệm (theo cấu hình đã lưu)
            </div>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '0 0 12px 0' }}>
              Kiểm tra trực tiếp việc gửi mẫu HTML thương hiệu DK Pharma về hòm thư của bạn.
            </p>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                type="email"
                className="form-input"
                style={{ flex: '1 1 260px', maxWidth: '340px', height: '36px' }}
                placeholder="Email nhận thử nghiệm (VD: ban@dkpharma.vn)"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
              />
              <input
                type="text"
                className="form-input"
                style={{ flex: '1 1 180px', maxWidth: '240px', height: '36px' }}
                placeholder="Tên người nhận (tùy chọn)"
                value={testName}
                onChange={(e) => setTestName(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleTestSend}
                disabled={sendingTest || !testEmail.trim()}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', height: '36px' }}
              >
                {sendingTest ? <RefreshCw size={14} className="animate-spin" /> : <Send size={14} />}
                Gửi thử nghiệm
              </button>
            </div>
          </div>
        </form>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          SUB-TAB 2: CẤU HÌNH NHẬN & LUỒNG SỰ KIỆN
         ═══════════════════════════════════════════════════════════════════════ */}
      {subTab === 'receive' && (
        <form onSubmit={handleSaveReceiveConfig} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {/* Global Receive Defaults */}
          <div
            style={{
              padding: '20px',
              borderRadius: '8px',
              border: '1px solid var(--border-color, #e2e8f0)',
              backgroundColor: 'var(--bg-secondary)',
            }}
          >
            <h4 style={{ margin: '0 0 14px 0', fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>
              Quy tắc nhận chung toàn hệ thống
            </h4>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px', marginBottom: '14px' }}>
              <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={receiveConfig.includeAdmins}
                  onChange={(e) => setReceiveConfig({ ...receiveConfig, includeAdmins: e.target.checked })}
                  style={{ width: 17, height: 17, marginTop: '2px' }}
                />
                <div>
                  <div style={{ fontWeight: 700, fontSize: '13px', color: '#0f172a' }}>Tự động gửi kèm Quản trị viên (ADMIN)</div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                    Chỉ áp dụng với các Admin đang bật nhận email ở tab <em>Người dùng nhận Email</em>.
                  </div>
                </div>
              </label>

              <div>
                <label className="form-label" style={{ fontWeight: 600, fontSize: '12.5px' }}>Hình thức gửi cho Quản trị viên</label>
                <select
                  className="form-input"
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

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px' }}>
              <div>
                <label className="form-label" style={{ fontWeight: 600, fontSize: '12.5px' }}>
                  Danh sách Email luôn nhận CC (phân cách bởi dấu phẩy hoặc xuống dòng)
                </label>
                <textarea
                  className="form-input"
                  rows={2}
                  value={globalCcText}
                  onChange={(e) => setGlobalCcText(e.target.value)}
                  placeholder="VD: codien@dkpharma.vn, quanly@dkpharma.vn"
                  style={{ resize: 'vertical', fontSize: '12.5px' }}
                />
              </div>

              <div>
                <label className="form-label" style={{ fontWeight: 600, fontSize: '12.5px' }}>
                  Danh sách Email luôn nhận BCC (lưu trữ / giám sát ẩn)
                </label>
                <textarea
                  className="form-input"
                  rows={2}
                  value={globalBccText}
                  onChange={(e) => setGlobalBccText(e.target.value)}
                  placeholder="VD: audit-cmms@dkpharma.vn"
                  style={{ resize: 'vertical', fontSize: '12.5px' }}
                />
              </div>
            </div>
          </div>

          {/* Per-Category & Per-Event Rules */}
          {categories.map((cat) => {
            const catEvents = eventCatalog.filter((e) => e.category === cat.key);
            const enabledCount = catEvents.filter((e) => receiveConfig.events[e.key]?.enabled !== false).length;

            return (
              <div
                key={cat.key}
                style={{
                  borderRadius: '8px',
                  border: '1px solid var(--border-color, #e2e8f0)',
                  overflow: 'hidden',
                  backgroundColor: 'var(--bg-secondary, #ffffff)',
                }}
              >
                <div
                  style={{
                    padding: '12px 16px',
                    backgroundColor: 'var(--bg-secondary)',
                    borderBottom: '1px solid var(--border-color, #e2e8f0)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '8px',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#0f172a' }}>
                      {cat.label}{' '}
                      <span style={{ fontWeight: 500, fontSize: '12px', color: '#0284c7' }}>
                        ({enabledCount}/{catEvents.length} đang bật)
                      </span>
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{cat.description}</div>
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => toggleCategoryEvents(cat.key, true)}
                      style={{ fontSize: '11.5px', padding: '4px 10px' }}
                    >
                      Bật tất cả
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => toggleCategoryEvents(cat.key, false)}
                      style={{ fontSize: '11.5px', padding: '4px 10px' }}
                    >
                      Tắt tất cả
                    </button>
                  </div>
                </div>

                <div>
                  {catEvents.map((ev, idx) => {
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
                      <div
                        key={ev.key}
                        style={{
                          padding: '12px 16px',
                          borderBottom: idx < catEvents.length - 1 ? '1px solid var(--border-color, #e2e8f0)' : 'none',
                          opacity: rule.enabled ? 1 : 0.6,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', flex: '1 1 280px' }}>
                            <input
                              type="checkbox"
                              checked={rule.enabled}
                              onChange={(e) => updateEventRule(ev.key, { enabled: e.target.checked })}
                              style={{ width: 16, height: 16, marginTop: '3px', cursor: 'pointer' }}
                            />
                            <div>
                              <div style={{ fontWeight: 600, fontSize: '13px', color: '#0f172a' }}>{ev.label}</div>
                              <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                                {ev.description}
                              </div>
                              <div style={{ fontSize: '11px', color: '#0369a1', marginTop: '3px' }}>
                                Mặc định gửi: <strong>{ev.defaultDynamicTarget}</strong>
                              </div>
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px', cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={rule.useDynamicRecipients}
                                disabled={!rule.enabled}
                                onChange={(e) => updateEventRule(ev.key, { useDynamicRecipients: e.target.checked })}
                              />
                              Người liên quan
                            </label>

                            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '12px', cursor: 'pointer' }}>
                              <input
                                type="checkbox"
                                checked={rule.includeAdmins}
                                disabled={!rule.enabled || !receiveConfig.includeAdmins}
                                onChange={(e) => updateEventRule(ev.key, { includeAdmins: e.target.checked })}
                              />
                              Kèm Admin
                            </label>

                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => {
                                setExpandedEventKey(isExpanded ? null : ev.key);
                                setEventUserSearch('');
                              }}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                fontSize: '11.5px',
                                padding: '4px 10px',
                                borderColor: extrasTotal > 0 ? '#93c5fd' : undefined,
                                color: extrasTotal > 0 ? '#1d4ed8' : undefined,
                              }}
                            >
                              Người nhận bổ sung{extrasTotal > 0 ? ` (${extrasTotal})` : ''}
                              {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                            </button>
                          </div>
                        </div>

                        {isExpanded && (
                          <div
                            style={{
                              marginTop: '12px',
                              padding: '12px 14px',
                              borderRadius: '6px',
                              backgroundColor: 'var(--bg-secondary)',
                              border: '1px solid #e2e8f0',
                              display: 'grid',
                              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                              gap: '14px',
                            }}
                          >
                            <div>
                              <div style={{ fontSize: '12px', fontWeight: 600, marginBottom: '6px', color: '#0f172a' }}>
                                Chọn người dùng hệ thống luôn nhận email sự kiện này ({rule.extraUserIds.length})
                              </div>
                              <input
                                type="text"
                                className="form-input"
                                placeholder="Tìm nhanh người dùng..."
                                value={eventUserSearch}
                                onChange={(e) => setEventUserSearch(e.target.value)}
                                style={{ height: '30px', fontSize: '12px', marginBottom: '6px' }}
                              />
                              <div
                                style={{
                                  maxHeight: '160px',
                                  overflowY: 'auto',
                                  border: '1px solid #e2e8f0',
                                  borderRadius: '6px',
                                  backgroundColor: 'var(--bg-card)',
                                  padding: '4px',
                                }}
                              >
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
                                        style={{
                                          display: 'flex',
                                          alignItems: 'center',
                                          gap: '8px',
                                          padding: '5px 8px',
                                          borderRadius: '4px',
                                          cursor: 'pointer',
                                          fontSize: '12px',
                                          backgroundColor: checked ? '#eff6ff' : 'transparent',
                                        }}
                                      >
                                        <input
                                          type="checkbox"
                                          checked={checked}
                                          onChange={() => toggleExtraUserOnEvent(ev.key, u.id)}
                                        />
                                        <span style={{ fontWeight: checked ? 600 : 400 }}>{u.name}</span>
                                        <span style={{ color: 'var(--text-muted)', fontSize: '11px' }}>
                                          ({u.department || ROLE_LABELS[u.role] || u.role})
                                        </span>
                                      </label>
                                    );
                                  })}
                              </div>
                            </div>

                            <div>
                              <div style={{ fontSize: '12px', fontWeight: 600, marginBottom: '6px', color: '#0f172a' }}>
                                Email bổ sung ngoài hệ thống (VD: group mail bộ phận)
                              </div>
                              <textarea
                                className="form-input"
                                rows={4}
                                value={eventExtraEmailDrafts[ev.key] ?? ''}
                                onChange={(e) =>
                                  setEventExtraEmailDrafts((prev) => ({ ...prev, [ev.key]: e.target.value }))
                                }
                                placeholder="VD: nhom-baotri@dkpharma.vn, qa@dkpharma.vn"
                                style={{ fontSize: '12px', resize: 'vertical' }}
                              />
                              <small style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                                Nhập nhiều email phân cách bởi dấu phẩy hoặc xuống dòng.
                              </small>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={savingConfig}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}
            >
              {savingConfig ? <RefreshCw size={14} className="animate-spin" /> : <Save size={14} />}
              Lưu cấu hình nhận & Quy tắc sự kiện
            </button>
          </div>
        </form>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════
          SUB-TAB 3: NGƯỜI DÙNG NHẬN EMAIL
         ═══════════════════════════════════════════════════════════════════════ */}
      {subTab === 'users' && (
        <div>
          {/* Summary Strip */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
              gap: '10px',
              marginBottom: '16px',
            }}
          >
            <div style={{ padding: '12px 14px', borderRadius: '8px', backgroundColor: 'var(--bg-secondary)', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>Tổng tài khoản</div>
              <div style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a' }}>{userStats.total}</div>
            </div>
            <div style={{ padding: '12px 14px', borderRadius: '8px', backgroundColor: '#ecfdf5', border: '1px solid #a7f3d0' }}>
              <div style={{ fontSize: '11.5px', color: '#047857' }}>Đang bật nhận Email</div>
              <div style={{ fontSize: '18px', fontWeight: 700, color: '#065f46' }}>{userStats.enabled}</div>
            </div>
            <div style={{ padding: '12px 14px', borderRadius: '8px', backgroundColor: '#fef2f2', border: '1px solid #fecaca' }}>
              <div style={{ fontSize: '11.5px', color: '#b91c1c' }}>Đang tắt nhận Email</div>
              <div style={{ fontSize: '18px', fontWeight: 700, color: '#991b1b' }}>{userStats.disabled}</div>
            </div>
            <div style={{ padding: '12px 14px', borderRadius: '8px', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe' }}>
              <div style={{ fontSize: '11.5px', color: '#1d4ed8' }}>Có Email thay thế</div>
              <div style={{ fontSize: '18px', fontWeight: 700, color: '#1e40af' }}>{userStats.overridden}</div>
            </div>
          </div>

          {/* Filters & Bulk Save */}
          <div style={{ display: 'flex', gap: '10px', marginBottom: '14px', flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ position: 'relative', width: '260px' }}>
              <input
                type="text"
                className="form-input"
                placeholder="Tìm theo tên, email, phòng ban..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                style={{ paddingLeft: '32px', height: '36px', fontSize: '13px' }}
              />
              <Search
                size={15}
                style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
              />
            </div>

            <select
              className="form-input"
              value={userRoleFilter}
              onChange={(e) => setUserRoleFilter(e.target.value)}
              style={{ width: '160px', height: '36px', fontSize: '13px' }}
            >
              <option value="">Tất cả vai trò</option>
              <option value="ADMIN">Quản trị viên</option>
              <option value="MANAGER">Quản lý</option>
              <option value="TECHNICIAN">Kỹ thuật viên</option>
              <option value="QA">QA</option>
              <option value="USER">Người dùng</option>
            </select>

            <select
              className="form-input"
              value={userMailFilter}
              onChange={(e) => setUserMailFilter(e.target.value as any)}
              style={{ width: '170px', height: '36px', fontSize: '13px' }}
            >
              <option value="all">Tất cả trạng thái mail</option>
              <option value="enabled">Đang bật nhận mail</option>
              <option value="disabled">Đang tắt nhận mail</option>
            </select>

            <div style={{ display: 'flex', gap: '6px', marginLeft: 'auto', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => handleBulkToggleFiltered(true)}
                style={{ fontSize: '12px' }}
              >
                Bật theo bộ lọc
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => handleBulkToggleFiltered(false)}
                style={{ fontSize: '12px' }}
              >
                Tắt theo bộ lọc
              </button>
              {modifiedUsers.length > 0 && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleSaveAllUsers}
                  disabled={savingAllUsers}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12.5px' }}
                >
                  {savingAllUsers ? <RefreshCw size={13} className="animate-spin" /> : <Save size={13} />}
                  Lưu tất cả ({modifiedUsers.length})
                </button>
              )}
            </div>
          </div>

          {/* Users Mail Table */}
          <div className="table-wrapper">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Người dùng</th>
                  <th>Email nhận thông báo</th>
                  <th style={{ textAlign: 'center', width: '110px' }}>Nhận Email</th>
                  <th>Nhóm sự kiện được nhận</th>
                  <th style={{ textAlign: 'center', width: '90px' }}>Lưu</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u) => {
                  const draft = getUserDraft(u);
                  const modified = isUserModified(u);
                  const isBlockedOrInactive = !u.isActive || u.accessBlocked;

                  return (
                    <tr
                      key={u.id}
                      style={{
                        backgroundColor: modified ? 'rgba(37, 99, 235, 0.04)' : undefined,
                        opacity: isBlockedOrInactive ? 0.55 : 1,
                      }}
                    >
                      <td>
                        <div style={{ fontWeight: 600, fontSize: '13px' }}>
                          {u.name}
                          {isBlockedOrInactive && (
                            <span style={{ marginLeft: '6px', fontSize: '10.5px', color: '#dc2626', fontWeight: 600 }}>
                              (Khóa)
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                          {ROLE_LABELS[u.role] || u.role}
                          {u.department ? ` • ${u.department}` : ''}
                        </div>
                      </td>

                      <td>
                        <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
                          Mặc định: <strong>{u.email || '(Chưa có)'}</strong>
                        </div>
                        <input
                          type="email"
                          className="form-input"
                          placeholder="Email nhận thay thế (để trống = dùng mặc định)"
                          value={draft.overrideEmail}
                          disabled={isBlockedOrInactive}
                          onChange={(e) => setUserDraft(u, { overrideEmail: e.target.value })}
                          style={{ height: '30px', fontSize: '12px', minWidth: '210px' }}
                        />
                      </td>

                      <td style={{ textAlign: 'center' }}>
                        <label
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            cursor: isBlockedOrInactive ? 'not-allowed' : 'pointer',
                            fontSize: '12px',
                            fontWeight: 600,
                            color: draft.enabled ? '#059669' : '#dc2626',
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={draft.enabled}
                            disabled={isBlockedOrInactive}
                            onChange={(e) => setUserDraft(u, { enabled: e.target.checked })}
                            style={{ width: 16, height: 16 }}
                          />
                          {draft.enabled ? 'Bật' : 'Tắt'}
                        </label>
                      </td>

                      <td>
                        <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                          {ALL_CATEGORIES.map((cat) => {
                            const active = draft.enabled && !draft.disabledCategories.includes(cat);
                            return (
                              <button
                                key={cat}
                                type="button"
                                disabled={!draft.enabled || isBlockedOrInactive}
                                onClick={() => toggleUserCategory(u, cat)}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '3px',
                                  padding: '3px 8px',
                                  fontSize: '11px',
                                  fontWeight: 600,
                                  borderRadius: '999px',
                                  cursor: !draft.enabled || isBlockedOrInactive ? 'not-allowed' : 'pointer',
                                  border: active ? '1px solid #93c5fd' : '1px solid #cbd5e1',
                                  backgroundColor: active ? '#eff6ff' : '#f8fafc',
                                  color: active ? '#1d4ed8' : '#94a3b8',
                                }}
                                title={active ? `Đang nhận nhóm ${SHORT_CATEGORY_LABELS[cat]}` : `Đã tắt nhóm ${SHORT_CATEGORY_LABELS[cat]}`}
                              >
                                {active ? <Check size={10} /> : <X size={10} />}
                                {SHORT_CATEGORY_LABELS[cat]}
                              </button>
                            );
                          })}
                        </div>
                      </td>

                      <td style={{ textAlign: 'center' }}>
                        {modified ? (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => handleSaveSingleUser(u)}
                            disabled={savingUserId === u.id}
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11.5px', padding: '4px 10px' }}
                          >
                            {savingUserId === u.id ? <RefreshCw size={12} className="animate-spin" /> : <Save size={12} />}
                            Lưu
                          </button>
                        ) : (
                          <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Đã lưu</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filteredUsers.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: '28px', color: 'var(--text-muted)' }}>
                      Không tìm thấy người dùng phù hợp.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
