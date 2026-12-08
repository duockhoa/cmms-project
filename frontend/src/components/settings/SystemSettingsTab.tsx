import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { Settings, Save, RefreshCw, AlertCircle, CheckCircle2, Zap, Mail, Send, Info, ArrowRight, Shield } from 'lucide-react';
import { formatVN } from '../../utils/formatters';
import { useToast } from '../common/Toast';
import type { SettingsTabId } from '../../pages/SettingsPage';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Badge } from '../ui/badge';
import { Card } from '../ui/card';

interface SystemSettingsTabProps {
  onNavigateTab?: (tab: SettingsTabId) => void;
}

const selectClassName =
  'flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm text-foreground shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50';

export const SystemSettingsTab: React.FC<SystemSettingsTabProps> = ({ onNavigateTab }) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<Record<string, string>>({
    'app.name': 'DK-CMMS',
    'app.version': '1.0.0',
    'wo.autoAssign': 'false',
    'WARNING_LEAD_DAYS': '7',
    'COMPANY_NAME': 'CÔNG TY CỔ PHẦN DƯỢC KHOA (DKPHARMA)',
    'SYSTEM_ABBREVIATION': 'DK.QLTB',
    'DEFAULT_UNASSIGNED_ROLE_ID': '',
    'LEGACY_ROLE_FALLBACK_ENABLED': 'true',
  });
  const [availableRoles, setAvailableRoles] = useState<any[]>([]);
  const currentMonth = new Date().getMonth() + 1;
  const currentYear = new Date().getFullYear();
  const [supplyMeters, setSupplyMeters] = useState<any[]>([]);
  const [meterBaselines, setMeterBaselines] = useState<Record<string, string>>({});
  const [meterCurrents, setMeterCurrents] = useState<Record<string, string>>({});

  // Mail notification status & testing
  const [mailStatus, setMailStatus] = useState<{
    success: boolean;
    mode?: 'live' | 'simulation' | 'disabled' | 'unconfigured';
    message: string;
  } | null>(null);
  const [checkingMail, setCheckingMail] = useState(false);
  const [testEmail, setTestEmail] = useState('');
  const [sendingTestMail, setSendingTestMail] = useState(false);

  const toast = useToast();

  useEffect(() => {
    loadSettings();
    checkMailConnection();
  }, []);

  const checkMailConnection = async () => {
    setCheckingMail(true);
    try {
      const res = await api.getMailStatus();
      setMailStatus(res);
    } catch (err: any) {
      setMailStatus({ success: false, message: err.message || 'Không thể kết nối đến API Mail' });
    } finally {
      setCheckingMail(false);
    }
  };

  const handleSendTestEmail = async () => {
    if (!testEmail || !testEmail.includes('@')) {
      toast.error('Lỗi', 'Vui lòng nhập địa chỉ email hợp lệ để nhận thử nghiệm.');
      return;
    }
    setSendingTestMail(true);
    try {
      const res = await api.testSendMail({ email: testEmail.trim() });
      if (res.success) {
        toast.success('Thành công', res.message || `Đã gửi email thử nghiệm tới ${testEmail}`);
      } else if (res.simulated) {
        toast.warning('Chế độ Giả lập', res.message || 'Hệ thống đang chạy chế độ giả lập (Simulation Mode).');
      } else {
        toast.error('Không gửi được mail', res.message || 'Kiểm tra lại cấu hình SMTP.');
      }
      checkMailConnection();
    } catch (err: any) {
      toast.error('Lỗi gửi mail', err.message || 'Không thể gửi email thử nghiệm.');
    } finally {
      setSendingTestMail(false);
    }
  };

  const loadSettings = async () => {
    setLoading(true);
    try {
      const [data, periodRes, rolesRes] = await Promise.all([
        api.getSystemSettings(),
        api.getUtilityPeriodBaselines({ month: currentMonth, year: currentYear }),
        api.getRoles().catch(() => []),
      ]);
      setAvailableRoles(Array.isArray(rolesRes) ? rolesRes.filter((r: any) => r.isActive !== false) : []);

      if (Array.isArray(data)) {
        const map: Record<string, string> = {};
        data.forEach((item: any) => {
          map[item.key] = item.value;
        });
        setSettings((prev) => ({ ...prev, ...map }));
      }

      const supplies = periodRes?.supplyMeters || [];
      setSupplyMeters(supplies);

      const mapBaselines: Record<string, string> = {};
      const mapCurrents: Record<string, string> = {};
      supplies.forEach((p: any) => {
        mapBaselines[p.pointId] = p.baselineValue !== null && p.baselineValue !== undefined ? String(p.baselineValue) : '0';
        mapCurrents[p.pointId] = p.lastReadingValue !== null && p.lastReadingValue !== undefined ? String(p.lastReadingValue) : (p.baselineValue !== null && p.baselineValue !== undefined ? String(p.baselineValue) : '0');
      });
      setMeterBaselines(mapBaselines);
      setMeterCurrents(mapCurrents);
    } catch (error: any) {
      toast.error('Lỗi tải cấu hình', error.message || 'Không thể tải cấu hình tham số hệ thống.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await Promise.all(
        Object.entries(settings).map(([key, value]) =>
          api.updateSystemSetting({ key, value: String(value) })
        )
      );

      const itemsToSave = supplyMeters
        .filter((m) => {
          const valStr = meterBaselines[m.pointId];
          const currStr = meterCurrents[m.pointId];
          const val = parseFloat(valStr);
          const currVal = parseFloat(currStr);
          const baseChanged = !isNaN(val) && val !== m.baselineValue;
          const currChanged = !isNaN(currVal) && currVal !== m.lastReadingValue;
          return baseChanged || currChanged;
        })
        .map((m) => ({
          pointId: m.pointId,
          baselineValue: parseFloat(meterBaselines[m.pointId]),
          currentValue: !isNaN(parseFloat(meterCurrents[m.pointId])) ? parseFloat(meterCurrents[m.pointId]) : undefined,
          notes: `Chỉ số chốt đầu kỳ tính toán Tháng ${currentMonth}/${currentYear} (Tham số hệ thống)`,
        }));

      if (itemsToSave.length > 0) {
        await api.setUtilityPeriodBaselines({
          month: currentMonth,
          year: currentYear,
          items: itemsToSave,
        });
      }

      toast.success('Thành công', 'Đã lưu cấu hình hệ thống và cập nhật sản lượng nguồn tổng cấp.');
      loadSettings();
    } catch (err: any) {
      toast.error('Lỗi lưu cấu hình', err.message || 'Không thể lưu tham số.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="m-0 flex items-center gap-2 text-base font-bold text-foreground">
            <Settings size={20} className="text-primary" />
            Cấu hình tham số vận hành hệ thống
          </h3>
          <p className="mb-0 mt-1 text-xs text-muted-foreground">
            Điều chỉnh các thông số cảnh báo hạn bảo trì định kỳ và thông tin định danh toàn hệ thống.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={loadSettings}
          disabled={loading || saving}
          className="gap-1.5"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Tải lại
        </Button>
      </div>

      {loading ? (
        <div className="py-12 text-center text-muted-foreground">
          <RefreshCw size={24} className="mx-auto mb-3 animate-spin" />
          <div className="text-sm">Đang tải cấu hình hệ thống...</div>
        </div>
      ) : (
        <form onSubmit={handleSave}>
          <Card className="space-y-5 p-6">
            {/* Warning Lead Days */}
            <div className="space-y-1.5">
              <Label className="font-bold">
                Số ngày cảnh báo trước hạn bảo trì định kỳ (Warning Lead Days)
              </Label>
              <div className="max-w-xs">
                <Input
                  type="number"
                  min="0"
                  max="365"
                  value={settings['WARNING_LEAD_DAYS'] || '7'}
                  onChange={(e) => setSettings({ ...settings, WARNING_LEAD_DAYS: e.target.value })}
                  required
                />
              </div>
              <p className="m-0 text-xs text-muted-foreground">
                Số ngày cảnh báo trước hạn bảo trì định kỳ.
              </p>
            </div>

            <div className="h-px bg-border" />

            {/* Company Name */}
            <div className="space-y-1.5">
              <Label className="font-bold">
                Tên doanh nghiệp / Đơn vị quản lý
              </Label>
              <div className="max-w-lg">
                <Input
                  type="text"
                  value={settings['COMPANY_NAME'] || 'CÔNG TY CỔ PHẦN DƯỢC KHOA (DKPHARMA)'}
                  onChange={(e) => setSettings({ ...settings, COMPANY_NAME: e.target.value })}
                  required
                />
              </div>
              <p className="m-0 text-xs text-muted-foreground">
                Tên công ty xuất hiện trên tiêu đề phiếu bảo trì, báo cáo xuất PDF và biên bản nghiệm thu.
              </p>
            </div>

            <div className="h-px bg-border" />

            {/* System Abbreviation */}
            <div className="space-y-1.5">
              <Label className="font-bold">
                Tên viết tắt hệ thống (System Abbreviation)
              </Label>
              <div className="max-w-xs">
                <Input
                  type="text"
                  value={settings['SYSTEM_ABBREVIATION'] || 'DK.QLTB'}
                  onChange={(e) => setSettings({ ...settings, SYSTEM_ABBREVIATION: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="h-px bg-border" />

            {/* Auto Assign Work Order */}
            <div className="space-y-1.5">
              <Label className="font-bold">
                Tự động gán KTV phụ trách phân xưởng khi sinh Work Order
              </Label>
              <div className="max-w-xs">
                <select
                  className={selectClassName}
                  value={settings['wo.autoAssign'] || 'false'}
                  onChange={(e) => setSettings({ ...settings, 'wo.autoAssign': e.target.value })}
                >
                  <option value="true">Bật - Tự động gán KTV phụ trách xưởng</option>
                  <option value="false">Tắt - Phân công thủ công khi duyệt</option>
                </select>
              </div>
            </div>

            <div className="h-px bg-border" />

            {/* RBAC Default Fallback Policy */}
            <div className="space-y-3">
              <Label className="flex items-center gap-1.5 text-sm font-bold text-foreground">
                <Shield size={16} className="text-primary" />
                Phân quyền mặc định cho tài khoản chưa gán Nhóm quyền (RBAC Fallback)
              </Label>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">
                    Nhóm quyền mặc định (áp dụng khi user chưa được gán Nhóm quyền)
                  </Label>
                  <select
                    className={selectClassName}
                    value={settings['DEFAULT_UNASSIGNED_ROLE_ID'] || ''}
                    onChange={(e) => setSettings({ ...settings, DEFAULT_UNASSIGNED_ROLE_ID: e.target.value })}
                  >
                    <option value="">-- Không chọn nhóm mặc định --</option>
                    {availableRoles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                  <p className="m-0 text-[11.5px] leading-relaxed text-muted-foreground">
                    Nếu chọn, mọi tài khoản mới đồng bộ từ HRM chưa gán nhóm sẽ tự hưởng đúng bộ quyền &amp; phạm vi dữ liệu của Nhóm quyền này (không dùng mảng quyền cứng trong code).
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">
                    Chế độ fallback theo vai trò cũ (MANAGER / TECHNICIAN)
                  </Label>
                  <select
                    className={selectClassName}
                    value={settings['LEGACY_ROLE_FALLBACK_ENABLED'] || 'true'}
                    onChange={(e) => setSettings({ ...settings, LEGACY_ROLE_FALLBACK_ENABLED: e.target.value })}
                  >
                    <option value="true">Bật - Tương thích ngược khi chưa chọn nhóm mặc định</option>
                    <option value="false">Tắt - Bắt buộc gán Nhóm quyền RBAC (không cấp quyền ngầm)</option>
                  </select>
                  <p className="m-0 text-[11.5px] leading-relaxed text-muted-foreground">
                    Khi đã gán đầy đủ Nhóm quyền cho nhân sự, nên chuyển sang <strong>Tắt</strong> để toàn bộ hệ thống chạy 100% theo RBAC cấu hình động.
                  </p>
                </div>
              </div>
            </div>

            {/* KHỞI TẠO CHỈ SỐ ĐẦU KỲ TỔNG CẤP ĐIỆN & NƯỚC */}
            {supplyMeters.length > 0 && (
              <>
                <div className="h-px bg-border" />

                <div className="space-y-3">
                  <div>
                    <Label className="flex items-center gap-1.5 text-sm font-bold text-foreground">
                      <Zap size={16} className="text-amber-600 dark:text-amber-400" />
                      Chỉ số đầu kỳ Tổng cấp Điện &amp; Nước (Triển khai nhà máy)
                    </Label>
                    <p className="mb-0 mt-1 text-xs leading-relaxed text-muted-foreground">
                      Xác lập mốc số ban đầu (mặt số thực tế trên đồng hồ tổng) khi đưa phần mềm vào vận hành, giúp nhân viên không bị chặn lỗi <em>&quot;Số sau nhỏ hơn số trước&quot;</em> khi ghi số ca đầu tiên.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {supplyMeters.map((m) => {
                      const isElec = m.type === 'ELECTRICITY';
                      return (
                        <div
                          key={m.pointId}
                          className={`rounded-lg border bg-card p-4 ${
                            isElec
                              ? 'border-amber-200 border-l-4 border-l-amber-500 dark:border-amber-800/60 dark:border-l-amber-500'
                              : 'border-blue-200 border-l-4 border-l-blue-500 dark:border-blue-800/60 dark:border-l-blue-500'
                          }`}
                        >
                          <div className="mb-1 flex items-center justify-between gap-2">
                            <span
                              className={`text-[11px] font-bold ${
                                isElec
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-blue-700 dark:text-blue-400'
                              }`}
                            >
                              {isElec ? '⚡ TỔNG CẤP ĐIỆN' : '💧 TỔNG CẤP NƯỚC'} ({m.code})
                            </span>
                            <span className="text-[11px] text-muted-foreground">📍 {m.location}</span>
                          </div>
                          <div className="mb-1 text-sm font-semibold text-foreground">
                            {m.name}
                          </div>
                          <div
                            className={`mb-2.5 text-[11px] ${
                              isElec
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-sky-700 dark:text-sky-400'
                            }`}
                          >
                            Mốc bắt đầu kỳ: <strong>{m.startDayLabel}</strong>
                          </div>

                          <div className="mb-2 grid grid-cols-2 gap-2">
                            <div className="space-y-1">
                              <Label className="text-[11px] font-semibold text-muted-foreground">
                                1. Đầu kỳ ({m.unit}):
                              </Label>
                              <Input
                                type="number"
                                inputMode="decimal"
                                step="any"
                                className="h-8 text-sm font-bold"
                                value={meterBaselines[m.pointId] ?? ''}
                                onChange={(e) => setMeterBaselines({ ...meterBaselines, [m.pointId]: e.target.value })}
                              />
                            </div>

                            <div className="space-y-1">
                              <Label className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                2. Hiện tại ({m.unit}):
                              </Label>
                              <Input
                                type="number"
                                inputMode="decimal"
                                step="any"
                                className="h-8 border-emerald-300 text-sm font-bold text-emerald-700 dark:border-emerald-700 dark:text-emerald-400"
                                value={meterCurrents[m.pointId] ?? ''}
                                onChange={(e) => setMeterCurrents({ ...meterCurrents, [m.pointId]: e.target.value })}
                              />
                            </div>
                          </div>

                          {(() => {
                            const bVal = parseFloat(meterBaselines[m.pointId]);
                            const cVal = parseFloat(meterCurrents[m.pointId]);
                            if (!isNaN(bVal) && !isNaN(cVal) && cVal >= bVal) {
                              const diff = (cVal - bVal) * (m.multiplier || 1.0);
                              return (
                                <div className="flex items-center justify-between rounded bg-emerald-500/10 px-2 py-1 text-[11.5px] text-emerald-700 dark:text-emerald-400">
                                  <span>Sản lượng từ đầu kỳ đến nay:</span>
                                  <strong>+{formatVN(diff)} {m.unit}</strong>
                                </div>
                              );
                            }
                            return null;
                          })()}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {/* HỆ THỐNG THÔNG BÁO EMAIL DK PHARMA */}
            <div className="h-px bg-border" />

            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="flex items-center gap-2 text-sm font-bold text-foreground">
                  <Mail size={17} className="text-sky-600 dark:text-sky-400" />
                  Hệ thống Thông báo Email Tự động (DK Pharma Mail Service)
                </Label>

                <div className="flex items-center gap-2">
                  {mailStatus ? (
                    mailStatus.success ? (
                      <Badge variant="outline" className="gap-1 border-emerald-300 bg-emerald-500/10 text-emerald-700 dark:border-emerald-800 dark:text-emerald-400">
                        <CheckCircle2 size={13} /> SMTP Sẵn sàng (Live Mode)
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="gap-1 border-amber-300 bg-amber-500/10 text-amber-700 dark:border-amber-800 dark:text-amber-400"
                        title={mailStatus.message}
                      >
                        <AlertCircle size={13} />
                        {mailStatus.mode === 'disabled'
                          ? 'Đang tắt gửi Email'
                          : mailStatus.mode === 'simulation'
                            ? 'Giả lập log (Simulation Mode)'
                            : 'Chưa kết nối được SMTP'}
                      </Badge>
                    )
                  ) : null}

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground"
                    onClick={checkMailConnection}
                    disabled={checkingMail}
                    title="Kiểm tra lại kết nối SMTP"
                  >
                    <RefreshCw size={13} className={checkingMail ? 'animate-spin' : ''} />
                  </Button>
                </div>
              </div>

              <div className="rounded-lg border border-border border-l-4 border-l-sky-600 bg-muted/30 p-4">
                <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                  <p className="m-0 flex-1 text-xs leading-relaxed text-muted-foreground">
                    Hệ thống tự động kích hoạt thông báo HTML nhận diện thương hiệu Dược Khoa theo <strong className="text-foreground">Kiến trúc hướng sự kiện (EDA)</strong> cho 5 phân hệ nghiệp vụ:
                    <em> Yêu cầu sự cố, Phiếu bảo trì &amp; QA, Gia công chế tạo, Bảo trì định kỳ và Cảnh báo tồn kho.</em>
                  </p>
                  {onNavigateTab && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => onNavigateTab('mail-settings')}
                      className="gap-1.5 whitespace-nowrap"
                    >
                      Cấu hình Mail <ArrowRight size={14} />
                    </Button>
                  )}
                </div>

                {mailStatus && !mailStatus.success && (
                  <div className="mb-3.5 flex items-start gap-2 rounded-md border border-amber-300/60 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:border-amber-800/60 dark:text-amber-300">
                    <Info size={15} className="mt-0.5 shrink-0" />
                    <span>
                      {mailStatus.message} Bạn có thể thiết lập trực tiếp thông số SMTP, quy tắc nhận và danh sách người dùng nhận email tại mục <strong>Cấu hình Email &amp; Nhận tin</strong>.
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="max-w-md flex-1 min-w-[240px]">
                    <Input
                      type="email"
                      placeholder="Nhập email nhận thử nghiệm (VD: your.name@dkpharma.vn)"
                      value={testEmail}
                      onChange={(e) => setTestEmail(e.target.value)}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleSendTestEmail}
                    disabled={sendingTestMail || !testEmail}
                    className="gap-1.5"
                  >
                    {sendingTestMail ? <RefreshCw size={14} className="animate-spin" /> : <Send size={14} />}
                    Gửi thử
                  </Button>
                </div>
              </div>
            </div>

            {/* Submit Button */}
            <div className="flex justify-end border-t border-border pt-4">
              <Button type="submit" disabled={saving} className="gap-2">
                {saving ? <RefreshCw size={15} className="animate-spin" /> : <Save size={15} />}
                Lưu cấu hình
              </Button>
            </div>
          </Card>
        </form>
      )}
    </div>
  );
};
