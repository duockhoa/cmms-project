import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import { usePermissions } from '../hooks/usePermissions';
import { API_HOST } from '../services/api';
import { AUTH_CHANGED_EVENT, getAccessToken, isSessionVerified } from '../utils/authStorage';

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
  const refreshPermissionsRef = useRef(refreshPermissions);
  refreshPermissionsRef.current = refreshPermissions;
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const listenersMapRef = useRef<Map<string, Set<DataChangeListener>>>(new Map());

  // Connect singleton socket
  useEffect(() => {
    const userId = user?.id;
    if (!userId) {
      setSocket(null);
      setIsConnected(false);
      return;
    }

    const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const origin = isLocalhost ? new URL(API_HOST, window.location.origin).origin : window.location.origin;

    const s = io(`${origin}/notifications`, {
      auth: (callback) => callback({ token: getAccessToken() }),
      withCredentials: true,
      transports: ['websocket', 'polling'],
      tryAllTransports: true,
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 2000,
      timeout: 8000,
    });

    let disposed = false;
    let reconnectTimer: number | undefined;
    let reconnectAttempts = 0;
    let connectedAt = 0;

    const retryAfterServerDisconnect = () => {
      if (disposed || reconnectTimer !== undefined || reconnectAttempts >= 5) return;
      const delay = 1000 * 2 ** reconnectAttempts++;
      reconnectTimer = window.setTimeout(async () => {
        reconnectTimer = undefined;
        try {
          const { user: verifiedUser } = await refreshPermissionsRef.current();
          if (!disposed && verifiedUser?.id === userId && isSessionVerified() && !s.connected) s.connect();
        } catch {
          if (getAccessToken()) retryAfterServerDisconnect();
        }
      }, delay);
    };

    const syncAuthToken = () => {
      const nextToken = getAccessToken();
      if (nextToken && s.connected) s.emit('auth:token', nextToken);
    };
    window.addEventListener(AUTH_CHANGED_EVENT, syncAuthToken);

    s.on('connect', () => {
      connectedAt = Date.now();
      setIsConnected(true);
    });

    s.on('disconnect', (reason) => {
      setIsConnected(false);
      if (reason === 'io server disconnect') {
        if (Date.now() - connectedAt >= 30_000) reconnectAttempts = 0;
        retryAfterServerDisconnect();
      }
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
      disposed = true;
      window.clearTimeout(reconnectTimer);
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
