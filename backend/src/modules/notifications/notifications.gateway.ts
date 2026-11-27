import * as passport from 'passport';
import { WebSocketGateway, WebSocketServer, OnGatewayConnection, OnGatewayDisconnect } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { isGlobalAdmin, parseDepartmentList } from '../../common/utils/rbac.helper';
import { browserOrigin, allowedBrowserOrigins } from '../../common/auth/browser-origin';
import { UserConnectionsService } from './user-connections.service';

@WebSocketGateway({
  cors: {
    origin: browserOrigin,
    credentials: true,
  },
  namespace: 'notifications',
  allowRequest: (req, callback) => callback(null, !req.headers.origin || allowedBrowserOrigins().has(req.headers.origin)),
})
export class NotificationsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private sessions = new Map<string, ReturnType<typeof setInterval>>();

  constructor(private readonly userConnectionsService?: UserConnectionsService) {}

  private authenticateClient(token?: string, cookieHeader?: string): Promise<any> {
    return new Promise((resolve, reject) => {
      const headers: Record<string, string> = {};
      if (token) headers.authorization = `Bearer ${token}`;
      if (cookieHeader) headers.cookie = cookieHeader;

      passport.authenticate('jwt', { session: false }, (error: any, user: any) => {
        if (error || !user) reject(error || new Error('Unauthorized socket'));
        else resolve(user);
      })({ headers } as any, {} as any, reject);
    });
  }

  async handleConnection(client: Socket) {
    let activeToken = typeof client.handshake.auth?.token === 'string' ? client.handshake.auth.token : '';
    const cookieHeader = typeof client.handshake.headers?.cookie === 'string' ? client.handshake.headers.cookie : '';

    if (!activeToken && !cookieHeader) {
      client.disconnect(true);
      return;
    }

    try {
      const user = await this.authenticateClient(activeToken || undefined, cookieHeader || undefined);
      if (!client.connected) return;

      client.join(`user:${user.id}`);
      client.join(`role:${user.role}`);
      for (const department of parseDepartmentList(user.managedDepartments || user.department)) {
        client.join(`dept:${department}`);
        if (user.role) {
          client.join(`role:${user.role}:dept:${department}`);
        }
      }
      if (isGlobalAdmin(user)) {
        client.join('global:admins');
      }
      client.join('global');

      // Allow frontend to push rotated access token without dropping the socket
      client.on?.('auth:token', (nextToken: unknown) => {
        if (typeof nextToken === 'string' && nextToken.length > 20) {
          activeToken = nextToken;
        }
      });

      const headers = client.handshake.headers || {};
      const rawIp = (headers['x-forwarded-for'] as string) || client.handshake.address || '';
      const ipAddress = rawIp.split(',')[0].trim().replace(/^::ffff:/, '') || '127.0.0.1';
      const userAgent = (headers['user-agent'] as string) || '';

      this.userConnectionsService?.recordConnection({
        userId: user.id,
        userName: user.name || user.username || user.hrmId || 'Unknown',
        hrmId: user.hrmId || null,
        department: user.department || null,
        role: user.role || 'USER',
        socketId: client.id,
        ipAddress,
        userAgent,
      })?.catch((err) => console.error('[UserConnections] Failed to record connection:', err?.message));

      const signature = JSON.stringify([user.id, user.role, user.managedDepartments, user.department]);
      let verifying = false;
      this.sessions.set(client.id, setInterval(async () => {
        if (verifying) return;
        verifying = true;
        try {
          const latestCookie = typeof client.handshake.headers?.cookie === 'string' ? client.handshake.headers.cookie : cookieHeader;
          const current = await this.authenticateClient(activeToken || undefined, latestCookie || undefined);
          if (JSON.stringify([current.id, current.role, current.managedDepartments, current.department]) !== signature) {
            client.disconnect(true);
            return;
          }
          this.userConnectionsService?.recordHeartbeat(client.id)?.catch(() => {});
        } catch {
          client.disconnect(true);
        } finally {
          verifying = false;
        }
      }, 30000));
    } catch {
      client.disconnect(true);
    }
  }

  handleDisconnect(client: Socket) {
    const timer = this.sessions.get(client.id);
    if (timer) clearInterval(timer);
    this.sessions.delete(client.id);
    this.userConnectionsService?.recordDisconnect(client.id)?.catch((err) => {
      console.error('[UserConnections] Failed to record disconnect:', err?.message);
    });
  }

  sendNotificationToRooms(
    userId: string | null,
    role: string | null,
    department: string | null,
    notification: any,
  ) {
    if (!this.server) {
      console.warn('[WEBSOCKET] Server not initialized yet.');
      return;
    }

    if (userId) {
      this.server.to(`user:${userId}`).emit('notification', notification);
      return;
    }
    if (role && department) {
      this.server.to(`role:${role}:dept:${department}`).emit('notification', notification);
      this.server.to('global:admins').emit('notification', notification);
      return;
    }
    if (role) {
      this.server.to(`role:${role}`).emit('notification', notification);
      if (role !== 'ADMIN' && role !== 'SUPER_ADMIN') {
        this.server.to('global:admins').emit('notification', notification);
      }
      return;
    }
    if (department) {
      this.server.to(`dept:${department}`).emit('notification', notification);
      this.server.to('global:admins').emit('notification', notification);
      return;
    }
    this.server.to('global').emit('notification', notification);
  }

  broadcastDataChange(payload: {
    entity: string;
    action: string;
    id?: string;
    department?: string | null;
    role?: string | null;
    userId?: string | null;
    metadata?: any;
  }) {
    if (!this.server) {
      console.warn('[WEBSOCKET] Server not initialized yet.');
      return;
    }

    // Broadcast data change event to all connected clients in 'global'
    this.server.to('global').emit('data:changed', { entity: payload.entity, action: payload.action });

    if (payload.department) {
      this.server.to(`dept:${payload.department}`).emit('data:changed', payload);
    }
    if (payload.userId) {
      this.server.to(`user:${payload.userId}`).emit('data:changed', payload);
    }
  }
}
