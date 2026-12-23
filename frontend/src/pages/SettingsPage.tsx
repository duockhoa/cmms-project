import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { usePermissions } from '../hooks/usePermissions';
import {
  Settings,
  Layers,
  MapPin,
  Cpu,
  Shield,
  Users,
  ListChecks,
  UserCheck,
  Gauge,
  AlertTriangle,
  RefreshCw,
  LucideIcon,
  Sliders,
  BookOpen,
  Activity,
  Zap,
  Calendar,
  Mail,
  Clock,
} from 'lucide-react';
import { PageHeader, Tabs } from '../components/common';
import { Card, CardContent } from '@/components/ui/card';

const CategoriesSettingsTab = lazy(() => import('../components/settings/CategoriesSettingsTab').then((module) => ({ default: module.CategoriesSettingsTab })));
const LocationsSettingsTab = lazy(() => import('../components/settings/LocationsSettingsTab').then((module) => ({ default: module.LocationsSettingsTab })));
const ProductionLinesSettingsTab = lazy(() => import('../components/settings/ProductionLinesSettingsTab').then((module) => ({ default: module.ProductionLinesSettingsTab })));
const StandardTechnicalSpecsTab = lazy(() => import('../components/settings/StandardTechnicalSpecsTab').then((module) => ({ default: module.StandardTechnicalSpecsTab })));
const StandardParametersTab = lazy(() => import('../components/settings/StandardParametersTab').then((module) => ({ default: module.StandardParametersTab })));
const ChecklistLibraryTab = lazy(() => import('../components/settings/ChecklistLibraryTab').then((module) => ({ default: module.ChecklistLibraryTab })));
const SystemSettingsTab = lazy(() => import('../components/settings/SystemSettingsTab').then((module) => ({ default: module.SystemSettingsTab })));
const MailSettingsTab = lazy(() => import('../components/settings/MailSettingsTab').then((module) => ({ default: module.MailSettingsTab })));
const UtilityOperationScheduleTab = lazy(() => import('../components/utilities/UtilityOperationScheduleTab').then((module) => ({ default: module.UtilityOperationScheduleTab })));
const UtilitySettingsTab = lazy(() => import('../components/settings/UtilitySettingsTab').then((module) => ({ default: module.UtilitySettingsTab })));
const RolesSettingsTab = lazy(() => import('../components/settings/RolesSettingsTab').then((module) => ({ default: module.RolesSettingsTab })));
const UsersSettingsTab = lazy(() => import('../components/settings/UsersSettingsTab').then((module) => ({ default: module.UsersSettingsTab })));
const TechniciansSettingsTab = lazy(() => import('../components/settings/TechniciansSettingsTab').then((module) => ({ default: module.TechniciansSettingsTab })));
const ConnectionLogsSettingsTab = lazy(() => import('../components/settings/ConnectionLogsSettingsTab').then((module) => ({ default: module.ConnectionLogsSettingsTab })));
const EquipmentParameterAssignTab = lazy(() => import('../components/settings/EquipmentParameterAssignTab').then((module) => ({ default: module.EquipmentParameterAssignTab })));
const FunctionalUnitLibraryTab = lazy(() => import('../components/settings/FunctionalUnitLibraryTab').then((module) => ({ default: module.FunctionalUnitLibraryTab })));
const MaintenancePlansSettingsTab = lazy(() => import('../components/settings/MaintenancePlansSettingsTab').then((module) => ({ default: module.MaintenancePlansSettingsTab })));

export type SettingsTabId =
  | 'categories'
  | 'locations'
  | 'production-lines'
  | 'functional-unit-library'
  | 'standard-technical-specs'
  | 'standard-parameters'
  | 'equipment-parameters'
  | 'maintenance-plans'
  | 'checklist-library'
  | 'utility-settings'
  | 'system-settings'
  | 'mail-settings'
  | 'operation-schedule-mail'
  | 'users'
  | 'roles'
  | 'technicians'
  | 'connection-logs';

interface NavGroup {
  title: string;
  items: {
    id: SettingsTabId;
    label: string;
    icon: LucideIcon;
    permissions: string[];
  }[];
}

const SETTINGS_GROUPS: NavGroup[] = [
  {
    title: 'DANH MỤC CƠ SỞ',
    items: [
      { id: 'categories', label: 'Phân loại thiết bị', icon: Cpu, permissions: ['settings:view', 'settings:system'] },
      { id: 'locations', label: 'Vị trí & Nhà xưởng', icon: MapPin, permissions: ['settings:view', 'settings:system'] },
      { id: 'production-lines', label: 'Khu vực / Dây chuyền', icon: Layers, permissions: ['settings:view', 'settings:system'] },
      { id: 'functional-unit-library', label: 'Thư viện Cụm chức năng', icon: Cpu, permissions: ['settings:view', 'settings:system', 'equipment:edit'] },
      { id: 'standard-technical-specs', label: 'Thư viện Thông số KT', icon: BookOpen, permissions: ['settings:view', 'settings:system'] },
      { id: 'standard-parameters', label: 'Thư viện Tham số Vận hành', icon: Gauge, permissions: ['settings:view', 'settings:system'] },
      { id: 'equipment-parameters', label: 'Thiết lập thông số máy', icon: Sliders, permissions: ['settings:view', 'settings:system', 'equipment:edit'] },
    ],
  },
  {
    title: 'VẬN HÀNH & CHECKLIST',
    items: [
      { id: 'maintenance-plans', label: 'Kế hoạch bảo trì định kỳ', icon: Calendar, permissions: ['settings:view', 'settings:system', 'schedules:view'] },
      { id: 'checklist-library', label: 'Thư viện Checklist', icon: ListChecks, permissions: ['settings:view', 'settings:system', 'checklists:view'] },
      { id: 'utility-settings', label: 'Chỉ số đầu kỳ Điện & Nước', icon: Zap, permissions: ['settings:view', 'settings:system', 'utilities:baseline'] },
      { id: 'system-settings', label: 'Tham số hệ thống', icon: Settings, permissions: ['settings:view', 'settings:system'] },
      { id: 'mail-settings', label: 'Cấu hình Email & Nhận tin', icon: Mail, permissions: ['settings:system'] },
      { id: 'operation-schedule-mail', label: 'Lịch Bật/Tắt & Nhắc Mail', icon: Clock, permissions: ['settings:view', 'settings:system', 'utilities:manage_points'] },
    ],
  },
  {
    title: 'NGƯỜI DÙNG & PHÂN QUYỀN',
    items: [
      { id: 'users', label: 'Người dùng & Tài khoản', icon: Users, permissions: ['settings:users', 'settings:user_perms', 'settings:merge_users'] },
      { id: 'roles', label: 'Quản lý Nhóm quyền', icon: Shield, permissions: ['settings:roles'] },
      { id: 'technicians', label: 'Kỹ thuật viên', icon: UserCheck, permissions: ['settings:users', 'settings:view'] },
      { id: 'connection-logs', label: 'Lịch sử kết nối', icon: Activity, permissions: ['settings:view', 'settings:users'] },
    ],
  },
];

export const SettingsPage: React.FC = () => {
  const { isAdmin, canAny, loading: permsLoading } = usePermissions();
  const [activeTab, setActiveTab] = useState<SettingsTabId>('categories');

  const visibleGroups = useMemo(() => {
    return SETTINGS_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) => isAdmin || canAny(item.permissions)),
    })).filter((group) => group.items.length > 0);
  }, [isAdmin, canAny]);

  const visibleTabIds = useMemo(
    () => visibleGroups.flatMap((group) => group.items.map((item) => item.id)),
    [visibleGroups],
  );

  useEffect(() => {
    if (visibleTabIds.length > 0 && !visibleTabIds.includes(activeTab)) {
      setActiveTab(visibleTabIds[0]);
    }
  }, [visibleTabIds, activeTab]);

  if (permsLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-3">
        <RefreshCw className="h-6 w-6 animate-spin text-primary" />
        <span className="text-sm">Đang kiểm tra quyền truy cập...</span>
      </div>
    );
  }

  if (visibleTabIds.length === 0) {
    return (
      <div className="mx-auto my-10 max-w-xl px-4">
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-10 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <AlertTriangle className="h-7 w-7" />
            </div>
            <h2 className="text-lg font-bold text-foreground">Từ chối truy cập</h2>
            <p className="max-w-md text-sm text-muted-foreground">
              Bạn không có quyền truy cập vào mục <strong>Cài đặt hệ thống</strong>. Vui lòng liên hệ Quản trị viên (Admin) để được phân quyền.
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-6">
      <PageHeader
        title="Cài đặt & Cấu hình hệ thống"
        badge={<Settings className="h-5 w-5 text-primary" />}
      />

      {/* Mobile / Tablet Selector */}
      <div className="lg:hidden">
        <select
          className="form-select w-full font-medium"
          value={activeTab}
          onChange={(e) => setActiveTab(e.target.value as SettingsTabId)}
        >
          {visibleGroups.map((group) => (
            <optgroup key={group.title} label={group.title}>
              {group.items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>

      {/* Main Responsive Layout: Left Vertical Nav (Desktop) + Right Active Content */}
      <div className="flex flex-col lg:flex-row items-start gap-5">
        <Card className="hidden lg:block w-64 shrink-0">
          <CardContent className="p-3 space-y-4">
            {visibleGroups.map((group) => (
              <div key={group.title} className="space-y-1">
                <div className="px-2.5 pt-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {group.title}
                </div>
                <Tabs
                  orientation="vertical"
                  variant="segmented"
                  activeKey={activeTab}
                  onChange={(key) => setActiveTab(key as SettingsTabId)}
                  items={group.items.map((item) => ({
                    key: item.id,
                    label: item.label,
                    icon: item.icon,
                  }))}
                  style={{ padding: 0, background: 'transparent' }}
                />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="w-full flex-1 min-w-0">
          <CardContent className="p-4 sm:p-6 min-h-[560px]">
            <Suspense
              fallback={
                <div className="py-12 text-center text-sm text-muted-foreground">
                  Đang tải cấu hình...
                </div>
              }
            >
              {activeTab === 'categories' && <CategoriesSettingsTab />}
              {activeTab === 'locations' && <LocationsSettingsTab />}
              {activeTab === 'production-lines' && <ProductionLinesSettingsTab />}
              {activeTab === 'functional-unit-library' && <FunctionalUnitLibraryTab />}
              {activeTab === 'standard-technical-specs' && <StandardTechnicalSpecsTab />}
              {activeTab === 'standard-parameters' && <StandardParametersTab />}
              {activeTab === 'equipment-parameters' && <EquipmentParameterAssignTab />}
              {activeTab === 'maintenance-plans' && <MaintenancePlansSettingsTab />}
              {activeTab === 'checklist-library' && <ChecklistLibraryTab />}
              {activeTab === 'utility-settings' && <UtilitySettingsTab />}
              {activeTab === 'system-settings' && <SystemSettingsTab onNavigateTab={setActiveTab} />}
              {activeTab === 'mail-settings' && <MailSettingsTab />}
              {activeTab === 'operation-schedule-mail' && <UtilityOperationScheduleTab />}
              {activeTab === 'users' && <UsersSettingsTab />}
              {activeTab === 'roles' && <RolesSettingsTab />}
              {activeTab === 'technicians' && <TechniciansSettingsTab />}
              {activeTab === 'connection-logs' && <ConnectionLogsSettingsTab />}
            </Suspense>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default SettingsPage;
