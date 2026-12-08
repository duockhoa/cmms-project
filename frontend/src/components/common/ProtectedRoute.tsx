import { Navigate, useNavigate } from 'react-router-dom';
import { usePermissions } from '../../hooks/usePermissions';
import { getAccessToken, hasRefreshSession } from '../../utils/authStorage';
import { ShieldAlert, ArrowLeft, Home, RefreshCw } from 'lucide-react';
import { Button } from '../ui/button';

interface ProtectedRouteProps {
  permission: string;
  children: React.ReactNode;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ permission, children }) => {
  const { can, loading, user } = usePermissions();
  const navigate = useNavigate();

  if (loading) {
    // RequireAuth hides retained content while the new session is being verified.
    if (user) return <>{children}</>;
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-muted-foreground">
        <RefreshCw size={28} className="animate-spin text-primary" />
        <span className="text-xs font-medium">Đang kiểm tra quyền truy cập...</span>
      </div>
    );
  }

  if (!user && !getAccessToken() && !hasRefreshSession()) {
    const currentPath = window.location.pathname + window.location.search;
    return <Navigate to={`/login?redirect=${encodeURIComponent(currentPath)}`} replace />;
  }

  const hasAccess = can(permission);

  if (!hasAccess) {
    return (
      <div className="flex min-h-[65vh] flex-col items-center justify-center p-6 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
          <ShieldAlert size={36} />
        </div>

        <h2 className="mb-2 mt-0 text-xl font-bold text-foreground">
          Không có quyền truy cập
        </h2>

        <p className="mb-2 mt-0 max-w-md text-sm leading-relaxed text-muted-foreground">
          Tài khoản của bạn chưa được phân quyền xem màn hình này.
        </p>

        <div className="mb-5 rounded-md border border-border bg-muted/50 px-2.5 py-1 font-mono text-xs text-muted-foreground">
          Mã quyền yêu cầu: <strong className="text-foreground">{permission}</strong>
        </div>

        <div className="flex gap-2.5">
          <Button type="button" variant="outline" onClick={() => navigate(-1)} className="gap-1.5">
            <ArrowLeft size={15} /> Quay lại
          </Button>
          <Button type="button" onClick={() => navigate('/')} className="gap-1.5">
            <Home size={15} /> Về trang chính
          </Button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

/**
 * Điều hướng thông minh cho trang chủ (/):
 * - Nếu có quyền 'dashboard:view': Render Dashboard
 * - Nếu không có quyền: Tự động điều hướng đến View đầu tiên mà user được phép xem
 */
export const SmartHomeRoute: React.FC<{ dashboardComponent: React.ReactNode }> = ({ dashboardComponent }) => {
  const { can, loading, user } = usePermissions();

  if (loading) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-muted-foreground">
        <RefreshCw size={28} className="animate-spin text-primary" />
        <span className="text-xs font-medium">Đang kiểm tra quyền truy cập...</span>
      </div>
    );
  }

  if (!user && !getAccessToken() && !hasRefreshSession()) {
    const currentPath = window.location.pathname + window.location.search;
    return <Navigate to={`/login?redirect=${encodeURIComponent(currentPath)}`} replace />;
  }

  if (can('dashboard:view')) {
    return <>{dashboardComponent}</>;
  }

  const fallbackViews = [
    { perm: 'requests:view', path: '/requests' },
    { perm: 'operation_logs:view', path: '/operation-logs' },
    { perm: 'work_orders:view', path: '/work-orders' },
    { perm: 'fabrication:view', path: '/fabrication' },
    { perm: 'equipment:view', path: '/equipment' },
    { perm: 'utilities:view', path: '/utilities' },
    { perm: 'checklists:view', path: '/checklists' },
    { perm: 'inventory:view', path: '/spare-parts' },
    { perm: 'schedules:view', path: '/maintenance' },
    { perm: 'reports:view', path: '/reports' },
    { perm: 'feedbacks:view', path: '/feedbacks' },
    { perm: 'settings:view', path: '/settings' },
  ];

  const firstAccessible = fallbackViews.find((v) => can(v.perm));
  if (firstAccessible) {
    return <Navigate to={firstAccessible.path} replace />;
  }

  return <Navigate to="/about" replace />;
};
