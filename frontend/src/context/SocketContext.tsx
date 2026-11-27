import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import { usePermissions } from '../hooks/usePermissions';
import { AUTH_CHANGED_EVENT, getAccessToken } from '../utils/authStorage';

export interface DataChangePayload {
  entity: string; // 'WORK_ORDER' | 'REQUEST' | 'MAINTENANCE_SCHEDULE' | 'EQUIPMENT' | 'INVENTORY' | 'FABRICATION' | 'OPERATION_LOG' | 'CHECKLIST' | 'UTILITY' | 'FEEDBACK'
  action: string; // 'CREATED' | 'UPDATED' | 'DELETED' | 'STATUS_CHANGED' | 'CANCELLED'
  id?: string;
  department?: string | null;
  role?: string | null;
  userId?: string | null;
  metadata?: any;
}

type DataChangeListener = (payload: DataChangePayload) => void;

interface SocketContextType {
  socket: Socket | null;
  isConnected: boolean;
  subscribeDataChange: (entities: string | string[], listener: DataChangeListener) => () => void;
}

const SocketContext = createContext<SocketContextType>({
  socket: null,
  isConnected: false,
  subscribeDataChange: () => () => {},
});

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();
  const { user, sessionVersion, refreshPermissions } = usePermissions();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const listenersMapRef = useRef<Map<string, Set<DataChangeListener>>>(new Map());

  // Connect singleton socket
  useEffect(() => {
    const token = getAccessToken();
    if (!user?.id) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
        setIsConnected(false);
      }
      return;
    }

    const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const socketUrl = isLocalhost
      ? `${window.location.protocol}//${window.location.hostname}:3001/notifications`
      : `${window.location.origin}/notifications`;

    const s = io(socketUrl, {
      auth: token ? { token } : undefined,
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 2000,
      timeout: 8000,
    });

    const syncAuthToken = () => {
      const nextToken = getAccessToken();
      if (nextToken) {
        s.auth = { token: nextToken };
        if (s.connected) s.emit('auth:token', nextToken);
      }
    };
    window.addEventListener(AUTH_CHANGED_EVENT, syncAuthToken);

    s.on('connect', () => {
      setIsConnected(true);
    });

    s.on('disconnect', (reason) => {
      setIsConnected(false);
      if (reason === 'io server disconnect') void refreshPermissions().catch(() => {});
    });

    s.on('data:changed', (payload: DataChangePayload) => {
      if (!payload || !payload.entity) return;
      const entity = payload.entity.toUpperCase();

      // Automatically invalidate matching React Query caches
      void queryClient.invalidateQueries({ queryKey: [entity] });

      // Trigger all listeners matching this entity or matching '*'
      const listeners = listenersMapRef.current.get(entity);
      if (listeners) {
        listeners.forEach((fn) => {
          try {
            fn(payload);
          } catch (e) {
            console.error('[SOCKET] Error in data change listener:', e);
          }
        });
      }

      const globalListeners = listenersMapRef.current.get('*');
      if (globalListeners) {
        globalListeners.forEach((fn) => {
          try {
            fn(payload);
          } catch (e) {}
        });
      }
    });

    setSocket(s);

    return () => {
      window.removeEventListener(AUTH_CHANGED_EVENT, syncAuthToken);
      s.disconnect();
    };
  }, [user?.id, user?.role, user?.department, sessionVersion]);

  // Subscribe helper
  const subscribeDataChange = useCallback(
    (entities: string | string[], listener: DataChangeListener) => {
      const entityList = Array.isArray(entities) ? entities : [entities];
      entityList.forEach((e) => {
        const key = e.toUpperCase();
        if (!listenersMapRef.current.has(key)) {
          listenersMapRef.current.set(key, new Set());
        }
        listenersMapRef.current.get(key)!.add(listener);
      });

      return () => {
        entityList.forEach((e) => {
          const key = e.toUpperCase();
          const set = listenersMapRef.current.get(key);
          if (set) {
            set.delete(listener);
            if (set.size === 0) {
              listenersMapRef.current.delete(key);
            }
          }
        });
      };
    },
    []
  );

  return (
    <SocketContext.Provider value={{ socket, isConnected, subscribeDataChange }}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => useContext(SocketContext);
