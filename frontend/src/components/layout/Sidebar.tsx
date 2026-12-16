import React from 'react';
import { NavLink } from 'react-router-dom';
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

const ALL_MENU_ITEMS: MenuItemConfig[] = [
  { id: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard, permission: 'dashboard:view' },
  { id: 'equipment', label: 'Thiết bị', icon: Cpu, permission: 'equipment:view' },
  { id: 'requests', label: 'Báo cáo sự cố', icon: AlertCircle, permission: 'requests:view' },
  { id: 'operation-logs', label: 'Sổ vận hành', icon: ClipboardList, permission: 'operation_logs:view' },
  { id: 'utilities', label: 'Điện, Nước & Tiện ích', icon: Zap, permission: 'utilities:view' },
  { id: 'work-orders', label: 'Phiếu sửa chữa', icon: Wrench, permission: 'work_orders:view' },
  { id: 'maintenance-orders', label: 'Phiếu bảo trì', icon: ClipboardCheck, permission: 'maintenance_orders:view' },
  { id: 'fabrication', label: 'Gia công & Chế tạo', icon: Hammer, permission: 'fabrication:view' },
  { id: 'checklists', label: 'Checklist bảo trì', icon: CheckSquare, permission: 'checklists:view' },
  { id: 'spare-parts', label: 'Kho phụ tùng', icon: Package, permission: 'inventory:view' },
  { id: 'reports', label: 'Báo cáo & Phân tích', icon: BarChart3, permission: 'reports:view' },
  { id: 'maintenance', label: 'Lịch bảo trì', icon: Calendar, permission: 'schedules:view' },
  { id: 'calibration', label: 'Kiểm định & Hiệu chuẩn', icon: Scale, permission: 'calibration:view' },
  { id: 'procurement', label: 'Mua sắm & Bàn giao', icon: ShoppingCart, permission: 'procurement:view' },
  { id: 'feedbacks', label: 'Góp ý & Báo lỗi', icon: MessageSquarePlus, permission: 'feedbacks:view' },
  { id: 'settings', label: 'Cài đặt hệ thống', icon: Settings, permission: 'settings:view' },
  { id: 'about', label: 'Giới thiệu', icon: Info },
];

export const Sidebar: React.FC<SidebarProps> = ({ collapsed, onCloseSidebar }) => {
  const { can } = usePermissions();
  const isDesktop = useMediaQuery('(min-width: 769px)');

  const visibleMenuItems = ALL_MENU_ITEMS.filter((item) => {
    if (!item.permission) return true;
    return can(item.permission);
  });

  const renderNavList = (isMobileSheet: boolean) => (
    <>
      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-2.5 py-3">
        {visibleMenuItems.map((item) => {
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
                  'group flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] no-underline transition-colors',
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
                      isActive ? 'text-primary-foreground' : 'text-muted-foreground group-hover:text-foreground',
                    )}
                  />
                  <span className="truncate">{item.label}</span>
                </>
              )}
            </NavLink>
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
