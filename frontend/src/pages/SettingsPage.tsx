import React, { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { usePermissions } from '../hooks/usePermissions';
import { 
  Settings, Layers, MapPin, Cpu, Shield, Users, 
  ListChecks, UserCheck, Gauge, AlertTriangle, RefreshCw,
  LucideIcon, Sliders, BookOpen, Activity, Zap, Calendar, Mail
} from 'lucide-react';

import { PageHeader, Tabs } from '../components/common';

const CategoriesSettingsTab = lazy(() => import('../components/settings/CategoriesSettingsTab').then(module => ({ default: module.CategoriesSettingsTab })));
const LocationsSettingsTab = lazy(() => import('../components/settings/LocationsSettingsTab').then(module => ({ default: module.LocationsSettingsTab })));
const ProductionLinesSettingsTab = lazy(() => import('../components/settings/ProductionLinesSettingsTab').then(module => ({ default: module.ProductionLinesSettingsTab })));
const StandardTechnicalSpecsTab = lazy(() => import('../components/settings/StandardTechnicalSpecsTab').then(module => ({ default: module.StandardTechnicalSpecsTab })));
const StandardParametersTab = lazy(() => import('../components/settings/StandardParametersTab').then(module => ({ default: module.StandardParametersTab })));
const ChecklistLibraryTab = lazy(() => import('../components/settings/ChecklistLibraryTab').then(module => ({ default: module.ChecklistLibraryTab })));
const SystemSettingsTab = lazy(() => import('../components/settings/SystemSettingsTab').then(module => ({ default: module.SystemSettingsTab })));
const MailSettingsTab = lazy(() => import('../components/settings/MailSettingsTab').then(module => ({ default: module.MailSettingsTab })));
const UtilitySettingsTab = lazy(() => import('../components/settings/UtilitySettingsTab').then(module => ({ default: module.UtilitySettingsTab })));
const RolesSettingsTab = lazy(() => import('../components/settings/RolesSettingsTab').then(module => ({ default: module.RolesSettingsTab })));
const UsersSettingsTab = lazy(() => import('../components/settings/UsersSettingsTab').then(module => ({ default: module.UsersSettingsTab })));
const TechniciansSettingsTab = lazy(() => import('../components/settings/TechniciansSettingsTab').then(module => ({ default: module.TechniciansSettingsTab })));
const ConnectionLogsSettingsTab = lazy(() => import('../components/settings/ConnectionLogsSettingsTab').then(module => ({ default: module.ConnectionLogsSettingsTab })));
const EquipmentParameterAssignTab = lazy(() => import('../components/settings/EquipmentParameterAssignTab').then(module => ({ default: module.EquipmentParameterAssignTab })));
const FunctionalUnitLibraryTab = lazy(() => import('../components/settings/FunctionalUnitLibraryTab').then(module => ({ default: module.FunctionalUnitLibraryTab })));
const MaintenancePlansSettingsTab = lazy(() => import('../components/settings/MaintenancePlansSettingsTab').then(module => ({ default: module.MaintenancePlansSettingsTab })));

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
      {
        id: 'categories',
        label: 'Phân loại thiết bị',
        icon: Cpu,
        permissions: ['settings:view', 'settings:system'],
      },
      {
        id: 'locations',
        label: 'Vị trí & Nhà xưởng',
        icon: MapPin,
        permissions: ['settings:view', 'settings:system'],
      },
      {
        id: 'production-lines',
        label: 'Khu vực / Dây chuyền',
        icon: Layers,
        permissions: ['settings:view', 'settings:system'],
      },
      {
        id: 'functional-unit-library',
        label: 'Thư viện Cụm chức năng',
        icon: Cpu,
        permissions: ['settings:view', 'settings:system', 'equipment:edit'],
      },
      {
        id: 'standard-technical-specs',
        label: 'Thư viện Thông số KT',
        icon: BookOpen,
        permissions: ['settings:view', 'settings:system'],
      },
      {
        id: 'standard-parameters',
        label: 'Thư viện Tham số Vận hành',
        icon: Gauge,
        permissions: ['settings:view', 'settings:system'],
      },
      {
        id: 'equipment-parameters',
        label: 'Thiết lập thông số máy',
        icon: Sliders,
        permissions: ['settings:view', 'settings:system', 'equipment:edit'],
      },
    ],
  },
  {
    title: 'VẬN HÀNH & CHECKLIST',
    items: [
      {
        id: 'maintenance-plans',
        label: 'Kế hoạch bảo trì định kỳ',
        icon: Calendar,
        permissions: ['settings:view', 'settings:system', 'schedules:view'],
      },
      {
        id: 'checklist-library',
        label: 'Thư viện Checklist',
        icon: ListChecks,
        permissions: ['settings:view', 'settings:system', 'checklists:view'],
      },
      {
        id: 'utility-settings',
        label: 'Chỉ số đầu kỳ Điện & Nước',
        icon: Zap,
        permissions: ['settings:view', 'settings:system', 'utilities:baseline'],
      },
      {
        id: 'system-settings',
        label: 'Tham số hệ thống',
        icon: Settings,
        permissions: ['settings:view', 'settings:system'],
      },
      {
        id: 'mail-settings',
        label: 'Cấu hình Email & Nhận tin',
        icon: Mail,
        permissions: ['settings:system'],
      },
    ],
  },
  {
    title: 'NGƯỜI DÙNG & PHÂN QUYỀN',
    items: [
      {
        id: 'users',
        label: 'Người dùng & Tài khoản',
        icon: Users,
        permissions: ['settings:users', 'settings:user_perms', 'settings:merge_users'],
      },
      {
        id: 'roles',
        label: 'Quản lý Nhóm quyền',
        icon: Shield,
        permissions: ['settings:roles'],
      },
      {
        id: 'technicians',
        label: 'Kỹ thuật viên',
        icon: UserCheck,
        permissions: ['settings:users', 'settings:view'],
      },
      {
        id: 'connection-logs',
        label: 'Lịch sử kết nối',
        icon: Activity,
        permissions: ['settings:view', 'settings:users'],
      },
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
      <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-secondary)' }}>
        <RefreshCw size={28} className="animate-spin" style={{ margin: '0 auto 12px auto' }} />
        <div>Đang kiểm tra quyền truy cập...</div>
      </div>
    );
  }

  if (visibleTabIds.length === 0) {
    return (
      <div style={{ padding: '24px', maxWidth: '800px', margin: '40px auto', textAlign: 'center' }}>
        <div
          className="card"
          style={{
            padding: '48px 24px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '16px',
            backgroundColor: 'var(--bg-secondary, #ffffff)',
          }}
        >
          <div
            style={{
              width: '64px',
              height: '64px',
              borderRadius: '50%',
              backgroundColor: 'rgba(220, 38, 38, 0.1)',
              color: 'var(--danger, #dc2626)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <AlertTriangle size={32} />
          </div>
          <h2 style={{ fontSize: '18px', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
            Từ chối truy cập
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '13.5px', maxWidth: '440px', margin: 0 }}>
            Bạn không có quyền truy cập vào mục <strong>Cài đặt hệ thống</strong>. Vui lòng liên hệ Quản trị viên (Admin) để được phân quyền.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: '0 0 24px 0' }}>
      {/* Page Header */}
      <PageHeader
        title="Cài đặt & Cấu hình hệ thống"
        badge={<Settings size={22} style={{ color: 'var(--accent-blue, #2563eb)' }} />}
      />

      {/* Main Grid: Left Nav + Right Content */}
      <div
        style={{
          display: 'flex',
          gap: '20px',
          alignItems: 'flex-start',
          flexDirection: 'row',
        }}
      >
        {/* Left Nav Menu Panel */}
        <div
          className="card"
          style={{
            width: '280px',
            flexShrink: 0,
            padding: '12px 8px',
            backgroundColor: 'var(--bg-secondary, #ffffff)',
            borderRadius: '10px',
            border: '1px solid var(--border-color, #e2e8f0)',
          }}
        >
          {visibleGroups.map((group, gIdx) => (
            <div key={group.title} style={{ marginBottom: gIdx < visibleGroups.length - 1 ? '16px' : '0' }}>
              <div
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  color: 'var(--text-muted, #94a3b8)',
                  padding: '6px 12px 4px 12px',
                  letterSpacing: '0.5px',
                  textTransform: 'uppercase',
                }}
              >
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
        </div>

        {/* Right Active Content Panel */}
        <div
          className="card"
          style={{
            flex: 1,
            padding: '24px',
            minHeight: '560px',
            backgroundColor: 'var(--bg-secondary, #ffffff)',
            borderRadius: '10px',
            border: '1px solid var(--border-color, #e2e8f0)',
            overflow: 'hidden',
          }}
        >
          <Suspense fallback={<div style={{ padding: '48px', textAlign: 'center', color: 'var(--text-secondary)' }}>Đang tải cấu hình...</div>}>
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
            {activeTab === 'users' && <UsersSettingsTab />}
            {activeTab === 'roles' && <RolesSettingsTab />}
            {activeTab === 'technicians' && <TechniciansSettingsTab />}
            {activeTab === 'connection-logs' && <ConnectionLogsSettingsTab />}
          </Suspense>
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
