import { NotificationsGateway } from './notifications.gateway';
import { authenticate } from 'passport';

jest.mock('passport', () => ({ authenticate: jest.fn() }));
describe('notification identity', () => {
  let gateway: NotificationsGateway;
  let client: any;
  beforeEach(() => {
    jest.useFakeTimers();
    gateway = new NotificationsGateway();
    client = { id: 'socket', connected: true, handshake: { auth: { token: 'verified-token' }, query: { userId: 'forged-a', role: 'ADMIN', department: 'Other' } },
      join: jest.fn(), disconnect: jest.fn(() => gateway.handleDisconnect(client)) };
    (authenticate as jest.Mock).mockImplementation((_strategy, _options, callback) => (_request: any) => callback(null, {
      id: 'verified-b', role: 'USER', department: 'QA',
    }));
  });
  afterEach(() => { jest.clearAllTimers(); jest.useRealTimers(); jest.clearAllMocks(); });
  it('joins only rooms derived from the authenticated account, ignoring forged query fields', async () => {
    await gateway.handleConnection(client);
    expect(client.join.mock.calls.map(([room]: any) => room)).toEqual(['user:verified-b', 'role:USER', 'dept:QA', 'role:USER:dept:QA', 'global']);
  });
  it('joins both the primary and managed department rooms used by the notifications API', async () => {
    (authenticate as jest.Mock).mockImplementation((_strategy, _options, callback) => () => callback(null, {
      id: 'verified-b', role: 'MANAGER', department: 'QA', managedDepartments: '["Production","QA"]',
    }));
    await gateway.handleConnection(client);
    expect(client.join.mock.calls.map(([room]: any) => room)).toEqual([
      'user:verified-b', 'role:MANAGER', 'dept:QA', 'role:MANAGER:dept:QA',
      'dept:Production', 'role:MANAGER:dept:Production', 'global',
    ]);
  });
  it('sends role notices to administrators in one emission and keeps personal notices private', () => {
    const emit = jest.fn();
    const to = jest.fn().mockReturnValue({ emit });
    gateway.server = { to } as any;
    const notification = { id: 'notice' };
    gateway.sendNotificationToRooms(null, 'ADMIN', null, notification);
    gateway.sendNotificationToRooms('verified-b', 'ADMIN', 'QA', notification);
    expect(to.mock.calls).toEqual([[['role:ADMIN', 'global:admins']], ['user:verified-b']]);
    expect(emit.mock.calls).toEqual([['notification', notification], ['notification', notification]]);
  });
  it('disconnects unauthenticated clients before joining any room', async () => {
    delete client.handshake.auth.token;
    await gateway.handleConnection(client);
    expect(client.disconnect).toHaveBeenCalledWith(true);
    expect(client.join).not.toHaveBeenCalled();
  });
  it('disconnects when the session is revoked after connection', async () => {
    await gateway.handleConnection(client);
    (authenticate as jest.Mock).mockImplementation((_strategy, _options, callback) => () => callback(new Error('revoked')));
    await jest.advanceTimersByTimeAsync(30000);
    expect(client.disconnect).toHaveBeenCalledWith(true);
  });
});
