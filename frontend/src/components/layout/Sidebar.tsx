import React, { useState, useEffect, useMemo } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { usePermissions } from '../../hooks/usePermissions';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  Cpu,
  Wrench,
  CheckSquare,
  Package,
  BarChart3,
  Calendar,
  Settings,
  Info,
  AlertCircle,
  ClipboardList,
  MessageSquarePlus,
  Zap,
  Hammer,
  ClipboardCheck,
  Scale,
  ShoppingCart,
  ChevronDown,
} from 'lucide-react';

interface SidebarProps {
  collapsed: boolean;
  onCloseSidebar?: () => void;
}

interface MenuItemConfig {
  id: string;
  label: string;
  icon: any;
  permission?: string;
}

interface MenuGroupConfig {
  id: string;
  label: string;
  items: MenuItemConfig[];
}

const MENU_GROUPS: MenuGroupConfig[] = [
  {
    id: 'overview',
    label: 'Tổng quan & Báo cáo',
    items: [
      { id: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard, permission: 'dashboard:view' },
      { id: 'reports', label: 'Báo cáo & Phân tích', icon: BarChart3, permission: 'reports:view' },
    ],
  },
  {
    id: 'assets',
    label: 'Tài sản & Vận hành',
    items: [
      { id: 'equipment', label: 'Thiết bị', icon: Cpu, permission: 'equipment:view' },
      { id: 'operation-logs', label: 'Sổ vận hành', icon: ClipboardList, permission: 'operation_logs:view' },
      { id: 'utilities', label: 'Điện, Nước & Tiện ích', icon: Zap, permission: 'utilities:view' },
      { id: 'calibration', label: 'Kiểm định & Hiệu chuẩn', icon: Scale, permission: 'calibration:view' },
    ],
  },
  {
    id: 'maintenance',
    label: 'Bảo trì & Sửa chữa',
    items: [
      { id: 'requests', label: 'Báo cáo sự cố', icon: AlertCircle, permission: 'requests:view' },
      { id: 'work-orders', label: 'Phiếu sửa chữa', icon: Wrench, permission: 'work_orders:view' },
      { id: 'maintenance-orders', label: 'Phiếu bảo trì', icon: ClipboardCheck, permission: 'maintenance_orders:view' },
      { id: 'maintenance', label: 'Lịch bảo trì', icon: Calendar, permission: 'schedules:view' },
      { id: 'checklists', label: 'Checklist bảo trì', icon: CheckSquare, permission: 'checklists:view' },
      { id: 'fabrication', label: 'Gia công & Chế tạo', icon: Hammer, permission: 'fabrication:view' },
    ],
  },
  {
    id: 'supply',
    label: 'Kho & Mua sắm',
    items: [
      { id: 'spare-parts', label: 'Kho phụ tùng', icon: Package, permission: 'inventory:view' },
      { id: 'procurement', label: 'Mua sắm & Bàn giao', icon: ShoppingCart, permission: 'procurement:view' },
    ],
  },
  {
    id: 'system',
    label: 'Hệ thống',
    items: [
      { id: 'feedbacks', label: 'Góp ý & Báo lỗi', icon: MessageSquarePlus, permission: 'feedbacks:view' },
      { id: 'settings', label: 'Cài đặt hệ thống', icon: Settings, permission: 'settings:view' },
      { id: 'about', label: 'Giới thiệu', icon: Info },
    ],
  },
];

const STORAGE_KEY = 'cmms_sidebar_collapsed_groups';

function readCollapsedGroups(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export const Sidebar: React.FC<SidebarProps> = ({ collapsed, onCloseSidebar }) => {
  const { can } = usePermissions();
  const location = useLocation();
  const isDesktop = useMediaQuery('(min-width: 769px)');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>(readCollapsedGroups);

  const visibleGroups = useMemo(() => {
    return MENU_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) => (!item.permission ? true : can(item.permission))),
    })).filter((group) => group.items.length > 0);
  }, [can]);

  // Automatically expand the group containing the active route
  useEffect(() => {
    const activeGroup = visibleGroups.find((group) =>
      group.items.some((item) => {
        const targetPath = item.id === 'dashboard' ? '/' : `/${item.id}`;
        if (targetPath === '/') return location.pathname === '/';
        return location.pathname === targetPath || location.pathname.startsWith(`${targetPath}/`);
      }),
    );
    if (activeGroup && collapsedGroups[activeGroup.id]) {
      setCollapsedGroups((prev) => {
        const next = { ...prev, [activeGroup.id]: false };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {}
        return next;
      });
    }
  }, [location.pathname, visibleGroups]);

  const toggleGroup = (groupId: string) => {
    setCollapsedGroups((prev) => {
      const next = { ...prev, [groupId]: !prev[groupId] };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const renderNavList = (isMobileSheet: boolean) => (
    <>
      <nav className="flex flex-1 flex-col gap-3 overflow-y-auto px-2.5 py-3">
        {visibleGroups.map((group, groupIdx) => {
          const isGroupCollapsed = Boolean(collapsedGroups[group.id]);
          return (
            <div
              key={group.id}
              className={cn(groupIdx > 0 && 'border-t border-border/60 pt-2.5')}
            >
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                className="group mb-1 flex w-full items-center justify-between rounded-md px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80 hover:text-foreground transition-colors bg-transparent border-0 cursor-pointer"
                aria-expanded={!isGroupCollapsed}
              >
                <span className="truncate">{group.label}</span>
                <ChevronDown
                  size={13}
                  className={cn(
                    'shrink-0 text-muted-foreground/70 transition-transform duration-150',
                    isGroupCollapsed && '-rotate-90',
                  )}
                />
              </button>

              {!isGroupCollapsed && (
                <div className="flex flex-col gap-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const targetPath = item.id === 'dashboard' ? '/' : `/${item.id}`;
                    return (
                      <NavLink
                        key={item.id}
                        to={targetPath}
                        end={item.id === 'dashboard'}
                        onClick={() => {
                          if (isMobileSheet) {
                            onCloseSidebar?.();
                          }
                          window.dispatchEvent(
                            new CustomEvent('app:navigate-menu', {
                              detail: { id: item.id, path: targetPath },
                            }),
                          );
                        }}
                        className={({ isActive }) =>
                          cn(
                            'group flex items-center gap-2.5 rounded-lg px-3 py-1.5 text-[13px] no-underline transition-colors',
                            isActive
                              ? 'bg-primary text-primary-foreground font-semibold shadow-sm'
                              : 'text-muted-foreground font-medium hover:bg-accent hover:text-accent-foreground',
                          )
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <Icon
                              size={16}
                              className={cn(
                                'shrink-0 transition-colors',
                                isActive
                                  ? 'text-primary-foreground'
                                  : 'text-muted-foreground group-hover:text-foreground',
                              )}
                            />
                            <span className="truncate">{item.label}</span>
                          </>
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="border-t border-border px-4 py-3 text-xs text-muted-foreground flex items-center justify-between">
        <span className="font-semibold text-foreground/80">DK.QLTB</span>
        <span>v2.0</span>
      </div>
    </>
  );

  if (!isDesktop) {
    return (
      <Sheet open={!collapsed} onOpenChange={(open) => !open && onCloseSidebar?.()}>
        <SheetContent side="left" className="p-0 flex flex-col w-[268px]" aria-describedby={undefined}>
          <SheetHeader className="px-4 py-3.5 border-b border-border flex flex-row items-center gap-2.5 pr-10">
            <img src="/dkpharmalogo.png" alt="Logo" className="h-7 w-auto object-contain" />
            <SheetTitle className="text-sm font-bold uppercase tracking-wide">Quản lý Thiết bị</SheetTitle>
          </SheetHeader>
          {renderNavList(true)}
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <aside className={cn('sidebar bg-card border-r border-border', collapsed && 'collapsed')} style={{ top: '60px' }}>
      {renderNavList(false)}
    </aside>
  );
};
