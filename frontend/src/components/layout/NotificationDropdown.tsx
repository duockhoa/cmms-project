import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, ExternalLink } from 'lucide-react';
import { api } from '../../services/api';
import { QUERY_KEYS } from '../../hooks/queries/useCatalogQueries';
import { useSocket } from '../../context/SocketContext';
import { resolveNotificationDestination } from '../../utils/notificationRouter';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface NotificationDropdownProps {
  currentUser?: any;
}

export const NotificationDropdown: React.FC<NotificationDropdownProps> = ({ currentUser }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const queryKey = QUERY_KEYS.notifications(currentUser?.id);
  const { socket, isConnected } = useSocket();

  const { data: notifications = [], refetch: fetchNotifications } = useQuery<any[]>({
    queryKey,
    queryFn: async () => {
      const res = await api.getNotifications();
      return Array.isArray(res) ? res : [];
    },
    enabled: Boolean(currentUser?.id),
    staleTime: 30_000,
    refetchInterval: isConnected ? false : 30_000,
    refetchOnWindowFocus: 'always',
    refetchOnReconnect: 'always',
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => api.markNotificationRead(id),
    onSuccess: (_data, id) => {
      queryClient.setQueryData<any[]>(queryKey, (prev = []) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
    },
  });

  // WebSocket real-time listener using shared socket
  useEffect(() => {
    if (!socket || !currentUser?.id) return;

    const handleNotification = (newNotification: any) => {
      if (!newNotification?.id) return;
      queryClient.setQueryData<any[]>(queryKey, (prev = []) => {
        if (prev.some((n) => n.id === newNotification.id)) return prev;
        return [newNotification, ...prev];
      });
      void queryClient.invalidateQueries({ queryKey, exact: true });
    };

    const handleReconnect = () => {
      if (currentUser?.id) void fetchNotifications();
    };

    socket.on('notification', handleNotification);
    socket.on('connect', handleReconnect);

    return () => {
      socket.off('notification', handleNotification);
      socket.off('connect', handleReconnect);
    };
  }, [socket, currentUser?.id, queryClient, fetchNotifications]);

  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleMarkAsRead = async (id: string) => {
    try {
      await markReadMutation.mutateAsync(id);
    } catch (e) {
      console.error(e);
    }
  };

  const handleNotificationClick = async (n: any) => {
    setIsOpen(false);
    if (!n.isRead) {
      void handleMarkAsRead(n.id);
    }
    const destination = resolveNotificationDestination(n);
    if (destination) {
      navigate(destination);
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      const unreadIds = new Set(notifications.filter((n) => !n.isRead).map((n) => n.id));
      await Promise.all([...unreadIds].map((id) => api.markNotificationRead(id)));
      queryClient.setQueryData<any[]>(queryKey, (prev = []) =>
        prev.map((n) => unreadIds.has(n.id) ? { ...n, isRead: true } : n)
      );
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <Button
        type="button"
        variant="outline"
        size="icon"
        onClick={() => {
          const nextOpen = !isOpen;
          setIsOpen(nextOpen);
          if (nextOpen && currentUser?.id) {
            fetchNotifications();
          }
        }}
        className={cn(
          'relative h-9 w-9 text-muted-foreground hover:text-foreground',
          isOpen && 'bg-accent text-foreground',
        )}
        title="Thông báo"
        aria-label="Thông báo"
      >
        <Bell className="h-[17px] w-[17px]" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full border-2 border-background bg-destructive px-1 text-[10px] font-bold leading-none text-destructive-foreground">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </Button>

      {isOpen && (
        <div className="absolute right-0 top-11 z-[1000] max-h-[440px] w-[360px] max-w-[calc(100vw-24px)] overflow-y-auto rounded-xl border border-border bg-popover text-popover-foreground shadow-lg">
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-muted/60 px-4 py-3 backdrop-blur-sm">
            <div className="flex items-center gap-2">
              <span className="text-[13.5px] font-bold text-foreground">Thông báo</span>
              {unreadCount > 0 && (
                <Badge variant="destructive" className="h-5 px-1.5 text-[10.5px]">
                  {unreadCount} mới
                </Badge>
              )}
            </div>
            {unreadCount > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleMarkAllAsRead}
                className="h-7 gap-1 px-2 text-xs font-semibold text-primary hover:bg-primary/10 hover:text-primary"
              >
                <CheckCheck className="h-3.5 w-3.5" /> Đã đọc tất cả
              </Button>
            )}
          </div>

          <div className="flex flex-col divide-y divide-border">
            {notifications.length === 0 ? (
              <div className="px-4 py-9 text-center text-[13px] text-muted-foreground">
                <Bell className="mx-auto mb-2 h-7 w-7 opacity-30" />
                Chưa có thông báo nào.
              </div>
            ) : (
              notifications.slice(0, 10).map((n) => {
                const destination = resolveNotificationDestination(n);
                return (
                  <div
                    key={n.id}
                    onClick={() => handleNotificationClick(n)}
                    title={destination ? 'Bấm để mở chi tiết sự kiện' : undefined}
                    className={cn(
                      'flex cursor-pointer flex-col gap-1 px-4 py-3 transition-colors hover:bg-accent/70',
                      !n.isRead && 'bg-primary/5',
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={cn(
                          'text-[13px] text-foreground',
                          n.isRead ? 'font-semibold' : 'font-bold',
                        )}
                      >
                        {n.title}
                      </span>
                      {!n.isRead && (
                        <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary" />
                      )}
                    </div>
                    <span className="text-xs leading-snug text-muted-foreground">
                      {n.message}
                    </span>
                    <div className="mt-0.5 flex items-center justify-between">
                      {destination ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary">
                          Chi tiết <ExternalLink className="h-[11px] w-[11px]" />
                        </span>
                      ) : (
                        <span />
                      )}
                      <span className="text-[11px] text-muted-foreground">
                        {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} -{' '}
                        {new Date(n.createdAt).toLocaleDateString('vi-VN')}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
