import React, { useState, useEffect } from 'react';
import { Settings, User, LayoutGrid, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { logoutSession } from '../../services/api';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';

export default function UserCard({ user }: { user: any }) {
  const [imageError, setImageError] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    setImageError(false);
  }, [user?.avatar]);

  const handleLogout = async () => {
    const result = await logoutSession();
    if (result.sessionChanged) return;
    window.location.href = result.localLoggedOut
      ? `/login?logout=local&hrm=${encodeURIComponent(result.hrmRevocation)}`
      : '/login?logout=unconfirmed';
  };

  const getInitials = (name?: string) => {
    if (!name) return 'CN';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  const portalUrl = import.meta.env.VITE_PORTAL_URL || 'https://app.dkpharma.io.vn';
  const subtitle =
    (user?.position ? `${user.position} ` : '') +
    ((Array.isArray(user?.managedDepartments) && user.managedDepartments.length > 0
      ? user.managedDepartments.join(', ')
      : user?.department) ||
      (user?.role === 'ADMIN'
        ? 'Quản trị viên'
        : user?.role === 'MANAGER'
          ? 'Quản lý'
          : user?.role === 'TECHNICIAN'
            ? 'Kỹ thuật viên'
            : ''));

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-2.5 rounded-lg px-2 py-1 hover:bg-accent transition-colors cursor-pointer border-0 bg-transparent text-left outline-none"
        >
          <div className="hidden sm:flex flex-col text-right leading-tight">
            <span className="text-[13px] font-bold text-foreground">
              {user?.name || 'Đang tải...'}
            </span>
            {subtitle && (
              <span className="text-[11px] text-muted-foreground max-w-[160px] truncate">
                {subtitle}
              </span>
            )}
          </div>

          <Avatar className="h-9 w-9 border border-border">
            {user?.avatar && !imageError && (
              <AvatarImage
                src={user.avatar}
                alt={user?.name || 'Avatar'}
                onError={() => setImageError(true)}
              />
            )}
            <AvatarFallback className="bg-red-700 text-white font-bold text-xs">
              {getInitials(user?.name)}
            </AvatarFallback>
          </Avatar>
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel className="sm:hidden">
          <div className="font-bold text-foreground truncate">{user?.name || 'Tài khoản'}</div>
          {subtitle && <div className="text-[11px] font-normal text-muted-foreground truncate">{subtitle}</div>}
        </DropdownMenuLabel>
        <DropdownMenuSeparator className="sm:hidden" />

        <DropdownMenuItem onClick={() => navigate('/settings')}>
          <Settings className="text-muted-foreground" />
          <span>Cài đặt</span>
        </DropdownMenuItem>

        <DropdownMenuItem onClick={() => { window.location.href = `${portalUrl.replace(/\/$/, '')}/profile`; }}>
          <User className="text-muted-foreground" />
          <span>Hồ sơ cá nhân</span>
        </DropdownMenuItem>

        <DropdownMenuItem onClick={() => { window.location.href = portalUrl; }}>
          <LayoutGrid className="text-muted-foreground" />
          <span>Tất cả ứng dụng</span>
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          onClick={handleLogout}
          className="text-red-600 focus:text-red-600 focus:bg-red-50 dark:focus:bg-red-950/40 font-semibold"
        >
          <LogOut className="text-red-600" />
          <span>Đăng xuất</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export { UserCard };
