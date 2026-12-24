import {
  getAccessToken,
  hasRefreshSession, markCookieSession, takeHandoffRefreshToken,
  saveAuthTokens,
  clearAuthTokens,
  getRawAccessToken,
  getTokenExpiry,
  getSessionVersion, getVerifiedHrmId, isSessionVerified, markSessionVerified, AUTH_CHANGED_EVENT, isLocallyLoggedOut,
} from '../utils/authStorage';
import { catalogCache } from './catalogCache';

export const API_HOST = import.meta.env.VITE_API_URL || 'http://localhost:3001';
const API_BASE = API_HOST + '/api/v1';
let cookieSession: { csrfToken: string; hrmId: string } | null = null;
let pendingHandoff: { token: string; refreshToken: string; operationId: string; version: number; expires: number } | null = null;

async function getCookieSession(expectedHrmId?: string, force = false) {
  if (force || !cookieSession || cookieSession.hrmId !== expectedHrmId) {
    const version = getSessionVersion();
    const response = await fetch(`${API_BASE}/auth/session`, { credentials: 'include', cache: 'no-store', signal: AbortSignal.timeout(10000) });
    if (!response.ok) {
      if (response.status === 401 && expectedHrmId && version === getSessionVersion()) clearAuthTokens();
      throw new Error(response.status === 401 ? 'AUTH_REQUIRED' : 'SESSION_REFRESH_UNAVAILABLE');
    }
    cookieSession = await response.json();
  }
  if (!cookieSession?.csrfToken || (expectedHrmId && cookieSession.hrmId !== expectedHrmId)) throw new Error('SESSION_CHANGED');
  return cookieSession;
}

export async function withAuthSessionLock<T>(work: () => Promise<T>): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks) return await navigator.locks.request('qltb-auth-session', work);
  return await work(); // Backend locking and idempotency remain authoritative.
}

export async function restoreBrowserSession(): Promise<string | null> {
  if (isLocallyLoggedOut() || (getRawAccessToken() && !getVerifiedHrmId())) return null;
  return refreshBrowserSession(true);
}

export interface LogoutResult {
  localLoggedOut: boolean;
  hrmRevocation: 'not_requested_shared' | 'revoked' | 'pending' | 'unknown';
  sessionChanged?: boolean;
}
export async function logoutSession(): Promise<LogoutResult> {
  const version = getSessionVersion();
  const expectedHrmId = getVerifiedHrmId();
  try {
    if (!expectedHrmId) return { localLoggedOut: false, hrmRevocation: 'unknown' };
    const session = await getCookieSession(expectedHrmId, true);
    if (version !== getSessionVersion()) return { localLoggedOut: false, hrmRevocation: 'unknown', sessionChanged: true };
    const response = await fetch(`${API_BASE}/auth/logout`, {
      method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': session.csrfToken },
      body: JSON.stringify({ expectedHrmId }), signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) return { localLoggedOut: false, hrmRevocation: 'unknown' };
    const data = await response.json();
    if (version !== getSessionVersion()) return { localLoggedOut: false, hrmRevocation: 'unknown', sessionChanged: true };
    return { localLoggedOut: data.localLoggedOut === true || data.revoked === true,
      hrmRevocation: data.hrmRevocation || (data.revoked === true ? 'revoked' : 'unknown') };
  } catch { return { localLoggedOut: false, hrmRevocation: 'unknown', sessionChanged: version !== getSessionVersion() }; }
  finally { if (version === getSessionVersion()) { cookieSession = null; clearAuthTokens(); invalidateMeCache(); } }
}

let refreshPromise: Promise<string | null> | null = null;
let refreshVersion = -1;
let silentRefreshTimer: any = null;
let refreshFailures = 0;

export async function refreshAccessToken(): Promise<string | null> {
  return refreshBrowserSession(false);
}
async function refreshBrowserSession(restore: boolean): Promise<string | null> {
  if (isLocallyLoggedOut()) return null;
  const version = getSessionVersion();
  if (refreshPromise && refreshVersion === version) return refreshPromise;
  const expectedHrmId = getVerifiedHrmId();
  if (!restore && (!hasRefreshSession() || !expectedHrmId)) return null;
  const pending = withAuthSessionLock(async () => {
    if (version !== getSessionVersion()) return expectedHrmId && getVerifiedHrmId() === expectedHrmId ? getAccessToken() : null;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000);
    try {
      const session = await getCookieSession(expectedHrmId || undefined, true);
      if (version !== getSessionVersion()) throw new Error('SESSION_CHANGED');
      // The backend verifies that the refreshed access token still belongs to this HRM user.
      const response = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': session.csrfToken },
        body: JSON.stringify({ expectedHrmId: session.hrmId }), signal: controller.signal,
      });
      if (getSessionVersion() !== version) {
        return getVerifiedHrmId() === session.hrmId ? getAccessToken() : null;
      }
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        if (response.status === 401 || response.status === 403 || error.code === 'SESSION_REAUTH_REQUIRED') clearAuthTokens();
        throw new Error('SESSION_REFRESH_FAILED');
      }
      const data = await response.json();
      if (getSessionVersion() !== version) throw new Error('SESSION_CHANGED');
      if (typeof data.accessToken !== 'string') throw new Error('SESSION_REFRESH_FAILED');
      saveAuthTokens(data.accessToken, null, session.hrmId);
      markCookieSession(session.hrmId);
      refreshFailures = 0;
      return data.accessToken;
    } catch {
      return null;
    } finally { clearTimeout(timeoutId); }
  });
  refreshPromise = pending;
  refreshVersion = version;
  try { return await pending; } finally {
    if (refreshPromise === pending) refreshPromise = null;
  }
}

/**
 * Ensures an active, valid access token is returned.
 * If expired or missing but refresh token exists, proactively refreshes token before issuing request.
 */
export async function ensureValidAccessToken(): Promise<string | null> {
  let token = getAccessToken();
  if (!token && hasRefreshSession()) {
    token = await refreshAccessToken();
  }
  return token;
}

/**
 * Renew relative to the actual lifetime; short-lived tokens must not refresh every five seconds.
 */
export function setupSilentRefresh() {
  if (typeof window === 'undefined') return;

  if (silentRefreshTimer) {
    clearTimeout(silentRefreshTimer);
    silentRefreshTimer = null;
  }

  if (!hasRefreshSession() || !getVerifiedHrmId()) return;

  const rawToken = getRawAccessToken();
  if (!rawToken) {
    refreshAccessToken();
    return;
  }

  const expMs = getTokenExpiry(rawToken);
  if (!expMs) return;

  const now = Date.now();
  const remaining = expMs - now;
  const lead = Math.min(2 * 60 * 1000, Math.max(1000, remaining * 0.2));
  const delay = Math.max(1000, remaining - lead);

  silentRefreshTimer = setTimeout(async () => {
    const res = await refreshAccessToken();
    if (res) {
      setupSilentRefresh();
    } else if (hasRefreshSession() && !isLocallyLoggedOut() && refreshFailures < 3) {
      const retryDelay = [5000, 15000, 60000][refreshFailures++];
      silentRefreshTimer = setTimeout(setupSilentRefresh, retryDelay);
    }
  }, delay);
}

let cachedMeData: any = null;
let cachedMeTimestamp = 0;
let cachedMeVersion = -1;
let inFlightMePromise: Promise<any> | null = null;
const ME_CACHE_TTL_MS = 5 * 60 * 1000; // 5 mins

export const invalidateMeCache = () => {
  cachedMeData = null;
  cachedMeTimestamp = 0;
  inFlightMePromise = null;
};

function handleAuthFailure() {
  clearAuthTokens();
  invalidateMeCache();
  if (window.location.pathname !== '/login') {
    const currentPath = window.location.pathname + window.location.search;
    window.location.href = `/login?redirect=${encodeURIComponent(currentPath)}`;
  }
}

let verificationPromise: Promise<boolean> | null = null;
let verificationVersion = -1;

export async function ensureSessionVerified(): Promise<boolean> {
  if (isSessionVerified()) return true;
  const token = getAccessToken();
  if (!token) return false;
  const version = getSessionVersion();
  if (verificationPromise && verificationVersion === version) {
    return verificationPromise;
  }
  verificationVersion = version;
  verificationPromise = (async () => {
    try {
      const res = await api.getMe();
      if (!res?.authenticated || !res?.user?.id) return false;
      const currentToken = getRawAccessToken();
      if (!currentToken || currentToken !== token) return false;
      markSessionVerified(currentToken, res.identity?.provider === 'hrm' ? res.identity.subject : undefined);
      return true;
    } catch {
      return false;
    } finally {
      if (verificationVersion === version) verificationPromise = null;
    }
  })();
  return verificationPromise;
}

const responseVersions = new WeakMap<Response, number>();
export const fetchWithAuth = async (url: string | URL, options: RequestInit = {}) => {
  const selectedVersion = getSessionVersion();
  const selectedHrmId = getVerifiedHrmId();
  let token = await ensureValidAccessToken();
  if (!token) throw new Error('AUTH_REQUIRED');
  let version = getSessionVersion();
  if (selectedVersion !== version) {
    if (!selectedHrmId || selectedHrmId !== getVerifiedHrmId()) throw new Error('SESSION_CHANGED');
    token = getAccessToken();
    if (!token) throw new Error('AUTH_REQUIRED');
  }
  const isProfile = String(url) === `${API_BASE}/auth/me`;
  if (!isProfile && !isSessionVerified()) {
    const verified = await ensureSessionVerified();
    if (version !== getSessionVersion()) throw new Error('SESSION_CHANGED');
    if (!verified) {
      throw new Error('SESSION_NOT_VERIFIED');
    }
    version = getSessionVersion();
  }
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  headers.set('Authorization', `Bearer ${token}`);
  const signal = options.signal || AbortSignal.timeout(15000);
  let response = await fetch(url, { ...options, cache: 'no-store', signal, credentials: 'include', headers });
  if (version !== getSessionVersion()) throw new Error('SESSION_CHANGED');
  if (response.status === 401) {
    const nextToken = await refreshAccessToken();
      if (!nextToken) {
        if (hasRefreshSession()) throw new Error('SESSION_REFRESH_UNAVAILABLE');
      if (version === getSessionVersion()) handleAuthFailure();
      throw new Error('AUTH_REQUIRED');
    }
    version = getSessionVersion();
    headers.set('Authorization', `Bearer ${nextToken}`);
    response = await fetch(url, { ...options, cache: 'no-store', signal, credentials: 'include', headers });
  }
  if (version !== getSessionVersion()) throw new Error('SESSION_CHANGED');
  if (response.status === 401) { handleAuthFailure(); throw new Error('AUTH_REQUIRED'); }
  responseVersions.set(response, version);
  return response;
};

async function request(endpoint: string, options: RequestInit = {}) {
  const response = await fetchWithAuth(`${API_BASE}${endpoint}`, options);
  const version = responseVersions.get(response);
  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: response.statusText }));
    throw new Error(error.message || 'API request failed');
  }
  if (response.status === 204) return null;
  const text = await response.text();
  if (version !== getSessionVersion()) throw new Error('SESSION_CHANGED');
  if (!text.trim()) return null;
  return JSON.parse(text);
}

if (typeof window !== 'undefined') {
  window.addEventListener(AUTH_CHANGED_EVENT, () => {
    cookieSession = null;
    pendingHandoff = null;
    if (cachedMeVersion !== getSessionVersion()) invalidateMeCache();
    catalogCache.invalidate('all');
    if (silentRefreshTimer) clearTimeout(silentRefreshTimer);
    silentRefreshTimer = null;
    refreshFailures = 0;
    refreshPromise = null;
    verificationPromise = null;
    queueMicrotask(setupSilentRefresh);
  });
}

function toQueryString(params?: Record<string, any>): string {
  if (!params) return '';
  const searchParams = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '' && value !== 'undefined') {
      searchParams.append(key, String(value));
    }
  }
  const str = searchParams.toString();
  return str ? `?${str}` : '';
}

export interface CreateWorkOrderPayload {
  title: string;
  equipmentId: string;
  description: string;
  requestId?: string;
  priority?: string;
  handlingRoute?: 'WORKSHOP_SELF_HANDLE' | 'TECHNICAL_MAINTENANCE_SUPPORT';
  technicianName?: string;
  assignedTechnicianId?: string;
  assignedTechnicianIds?: string[];
  supporterIds?: string[];
  plannedStartDate?: string;
  plannedEndDate?: string;
}

export const api = {
  // Analytics
  getDashboard: () => request('/analytics/dashboard'),
  getKpis: (params?: { timezone?: string; actedById?: string }) =>
    request(`/analytics/kpis${toQueryString(params)}`),

  // Equipment
  getEquipment: (params?: { search?: string; category?: string; department?: string; status?: string; location?: string }) => {
    const isUnfiltered = !params || (!params.search && !params.category && !params.department && !params.status && !params.location);
    if (isUnfiltered) {
      return catalogCache.fetchWithCache('equipment_all', () => request('/equipment'));
    }
    return request(`/equipment${toQueryString(params)}`);
  },
  getEquipmentLookup: (search?: string) => {
    if (!search?.trim()) {
      return catalogCache.fetchWithCache('equipment_lookup', () => request('/equipment/lookup'));
    }
    return request(`/equipment/lookup${toQueryString({ search: search.trim() })}`);
  },
  getEquipmentById: (id: string) => request(`/equipment/${id}`),
  createEquipment: async (data: any) => {
    const res = await request('/equipment', { method: 'POST', body: JSON.stringify(data) });
    catalogCache.invalidate('equipment');
    return res;
  },
  importEquipment: async (items: Record<string, any>[]) => {
    const res = await request('/equipment/import', {
      method: 'POST',
      body: JSON.stringify({ items }),
    });
    catalogCache.invalidate('equipment');
    return res;
  },
  importFunctionalUnitsByEquipment: async (items: Record<string, any>[]) => {
    const res = await request('/equipment/functional-units/import', {
      method: 'POST',
      body: JSON.stringify({ items }),
    });
    catalogCache.invalidate('equipment');
    return res;
  },
  updateEquipment: async (id: string, data: any) => {
    const res = await request(`/equipment/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
    catalogCache.invalidate('equipment');
    return res;
  },
  deleteEquipment: async (id: string) => {
    const res = await request(`/equipment/${id}`, { method: 'DELETE' });
    catalogCache.invalidate('equipment');
    return res;
  },
  getEquipmentSpareParts: (equipmentId: string) =>
    request(`/equipment/${equipmentId}/spare-parts`),
  addEquipmentSparePart: (equipmentId: string, data: any) =>
    request(`/equipment/${equipmentId}/spare-parts`, { method: 'POST', body: JSON.stringify(data) }),
  deleteEquipmentSparePart: (equipmentId: string, linkId: string) =>
    request(`/equipment/${equipmentId}/spare-parts/${linkId}`, { method: 'DELETE' }),

  // Functional Unit Library (Thư viện cụm chức năng dùng chung)
  getFunctionalUnitLibrary: (search?: string) =>
    request(`/functional-unit-library${toQueryString({ search: search?.trim() || undefined })}`),
  createFunctionalUnitLibraryItem: (data: any) =>
    request('/functional-unit-library', { method: 'POST', body: JSON.stringify(data) }),
  updateFunctionalUnitLibraryItem: (id: string, data: any) =>
    request(`/functional-unit-library/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteFunctionalUnitLibraryItem: (id: string) =>
    request(`/functional-unit-library/${id}`, { method: 'DELETE' }),

  // Equipment Functional Units (Cụm chức năng theo thiết bị)
  getEquipmentFunctionalUnits: (equipmentId: string) =>
    request(`/equipment/${equipmentId}/functional-units`),
  createEquipmentFunctionalUnit: (equipmentId: string, data: any) =>
    request(`/equipment/${equipmentId}/functional-units`, { method: 'POST', body: JSON.stringify(data) }),
  createBatchEquipmentFunctionalUnits: (equipmentId: string, items: any[]) =>
    request(`/equipment/${equipmentId}/functional-units/batch`, { method: 'POST', body: JSON.stringify({ items }) }),
  updateEquipmentFunctionalUnit: (equipmentId: string, id: string, data: any) =>
    request(`/equipment/${equipmentId}/functional-units/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteEquipmentFunctionalUnit: (equipmentId: string, id: string) =>
    request(`/equipment/${equipmentId}/functional-units/${id}`, { method: 'DELETE' }),
  cloneEquipmentFunctionalUnits: (equipmentId: string, data: { sourceEquipmentId: string; unitIds?: string[] }) =>
    request(`/equipment/${equipmentId}/functional-units/clone`, { method: 'POST', body: JSON.stringify(data) }),

  // Maintenance Requests
  getRequests: (params?: { status?: string; priority?: string; search?: string; page?: number; limit?: number }) =>
    request(`/requests${toQueryString(params)}`),
  getRequestById: (id: string) => request(`/requests/${id}`),
  createRequest: (data: any) => request('/requests', { method: 'POST', body: JSON.stringify(data) }),
  updateRequest: (id: string, data: any) =>
    request(`/requests/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteRequest: (id: string) =>
    request(`/requests/${id}`, { method: 'DELETE' }),
  approveRequest: (id: string, body?: any) =>
    request(`/requests/${id}/approve`, { method: 'POST', body: JSON.stringify(body || {}) }),
  rejectRequest: (id: string, body?: { reason?: string }) =>
    request(`/requests/${id}/reject`, { method: 'POST', body: JSON.stringify(body || {}) }),
  returnRequest: (id: string, body: any) =>
    request(`/requests/${id}/return`, { method: 'POST', body: JSON.stringify(body) }),
  resubmitRequest: (id: string, body: any) =>
    request(`/requests/${id}/resubmit`, { method: 'POST', body: JSON.stringify(body) }),
  cancelRequest: (id: string, body: any) =>
    request(`/requests/${id}/cancel`, { method: 'POST', body: JSON.stringify(body) }),
  getRequestHistory: (id: string) =>
    request(`/requests/${id}/history`),

  // Work Orders
  getWorkOrders: (params?: { status?: string; priority?: string; search?: string; equipmentId?: string }) =>
    request(`/work-orders${toQueryString(params)}`),
  getWorkOrderById: (id: string) => request(`/work-orders/${id}`),
  getWorkOrdersByEquipmentQr: (qrToken: string, scanMethod: string = 'QR_SCAN') =>
    request(`/work-orders/by-equipment-qr/${qrToken}?scanMethod=${scanMethod}`),
  getWorkOrderRepairLogs: (id: string) =>
    request(`/work-orders/${id}/execution-logs`),
  createWorkOrderRepairLog: (id: string, body: { content: string; result?: string; notes?: string; adjustedLogId?: string; adjustmentReason?: string }) =>
    request(`/work-orders/${id}/execution-logs`, { method: 'POST', body: JSON.stringify(body) }),
  createWorkOrder: (data: CreateWorkOrderPayload) => request('/work-orders', { method: 'POST', body: JSON.stringify(data) }),
  updateWorkOrderStatus: (id: string, body: { status: string; expectedVersion?: number; failureCause?: string; solution?: string; technicianName?: string; workDone?: string; equipmentStatusAfter?: string; testResult?: string; conclusion?: string; recommendation?: string }) =>
    request(`/work-orders/${id}/status`, { method: 'PATCH', body: JSON.stringify(body) }),
  escalateWorkOrder: (id: string, body: { expectedVersion: number; reason: string }) =>
    request(`/work-orders/${id}/escalate`, { method: 'POST', body: JSON.stringify(body) }),
  classifyWorkOrder: (id: string, body: { expectedVersion: number; classificationResult: string; classificationNotes?: string }) =>
    request(`/work-orders/${id}/classify`, { method: 'POST', body: JSON.stringify(body) }),
  assignExecutor: (id: string, body: { expectedVersion: number; assignedTechnicianId?: string; assignedTechnicianIds?: string[]; technicianName?: string; targetDepartment?: string }) =>
    request(`/work-orders/${id}/assign-executor`, { method: 'POST', body: JSON.stringify(body) }),
  submitHandover: (id: string, body: { expectedVersion: number; workDone: string; equipmentStatusAfter: string; testResult: string; conclusion: string; recommendation?: string }) =>
    request(`/work-orders/${id}/submit-handover`, { method: 'POST', body: JSON.stringify(body) }),
  acceptHandover: (id: string, body: { expectedVersion: number; comment: string; testRunResult?: string; cleanlinessResult?: string }) =>
    request(`/work-orders/${id}/accept-handover`, { method: 'POST', body: JSON.stringify(body) }),
  rejectHandover: (id: string, body: { expectedVersion: number; reason: string }) =>
    request(`/work-orders/${id}/reject-handover`, { method: 'POST', body: JSON.stringify(body) }),
  qaVerifyWorkOrder: (id: string, body: { expectedVersion: number; comment: string; gmpImpactAssessment?: string; lineClearanceResult?: string }) =>
    request(`/work-orders/${id}/qa-verify`, { method: 'POST', body: JSON.stringify(body) }),
  qaRejectWorkOrder: (id: string, body: { expectedVersion: number; reason: string }) =>
    request(`/work-orders/${id}/qa-reject`, { method: 'POST', body: JSON.stringify(body) }),
  getWorkOrderActiveSession: (id: string) =>
    request(`/work-orders/${id}/sessions/active`),
  startWorkOrderWithAssessment: (id: string, body: {
    expectedVersion: number;
    actualCondition: string;
    preliminaryCause: string;
    preliminaryCauseDetail?: string;
    proposedSolution: string;
    estimatedCompletionMinutes?: number;
    requireSpareParts?: boolean;
    sparePartsNeeded?: string;
    images?: string;
    notes?: string;
  }) => request(`/work-orders/${id}/start-with-assessment`, { method: 'POST', body: JSON.stringify(body) }),

  getIncidentResponseKpiReport: (params?: { startDate?: string; endDate?: string; supportDepartment?: string; workshop?: string }) =>
    request(`/analytics/kpis/incident-response-4h${toQueryString(params)}`),

  startWorkOrderSession: (id: string, data?: { taskContent?: string }) =>
    request(`/work-orders/${id}/sessions/start`, { method: 'POST', body: JSON.stringify(data || {}) }),
  stopWorkOrderSession: (id: string, data?: { taskContent?: string; resultNotes?: string; photos?: string[]; materialsUsed?: any[] }) =>
    request(`/work-orders/${id}/sessions/stop`, { method: 'POST', body: JSON.stringify(data || {}) }),
  getWorkOrderSessions: (id: string) =>
    request(`/work-orders/${id}/sessions`),
  addWorkOrderItem: (id: string, item: { inventoryItemId: string; quantity: number }) =>
    request(`/work-orders/${id}/items`, { method: 'POST', body: JSON.stringify(item) }),
  deleteWorkOrder: (id: string) => request(`/work-orders/${id}`, { method: 'DELETE' }),
  cancelWorkOrder: (id: string, body: { reason: string; expectedVersion: number }) =>
    request(`/work-orders/${id}/cancel`, { method: 'POST', body: JSON.stringify(body) }),

  // Schedules (Phase 3.7)
  getSchedules: (params?: any) =>
    request(`/maintenance-schedules${toQueryString(params)}`),
  getScheduleById: (id: string) => request(`/maintenance-schedules/${id}`),
  createSchedule: (data: any) => request('/maintenance-schedules', { method: 'POST', body: JSON.stringify(data) }),
  updateSchedule: (id: string, data: any) => request(`/maintenance-schedules/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  activateSchedule: (id: string, body: any) => request(`/maintenance-schedules/${id}/activate`, { method: 'POST', body: JSON.stringify(body) }),
  pauseSchedule: (id: string, body: any) => request(`/maintenance-schedules/${id}/pause`, { method: 'POST', body: JSON.stringify(body) }),
  completeSchedule: (id: string, body: any) => request(`/maintenance-schedules/${id}/complete`, { method: 'POST', body: JSON.stringify(body) }),
  cancelSchedule: (id: string, body: any) => request(`/maintenance-schedules/${id}/cancel`, { method: 'POST', body: JSON.stringify(body) }),
  generateWorkOrderFromSchedule: (id: string, body: any) => request(`/maintenance-schedules/${id}/generate-work-order`, { method: 'POST', body: JSON.stringify(body) }),
  getScheduleHistory: (id: string) => request(`/maintenance-schedules/${id}/history`),
  deleteSchedule: (id: string) => request(`/maintenance-schedules/${id}`, { method: 'DELETE' }),
  processDueSchedules: (actedById?: string) =>
    request('/maintenance-schedules/process-due', {
      method: 'POST',
      body: JSON.stringify(actedById ? { actedById } : {}),
    }),

  // Maintenance Orders (Phiếu bảo trì độc lập)
  getMaintenanceOrders: (params?: {
    status?: string;
    priority?: string;
    search?: string;
    equipmentId?: string;
    scheduleId?: string;
    maintenanceType?: string;
    technicianId?: string;
    page?: number | string;
    limit?: number | string;
  }) => request(`/maintenance-orders${toQueryString(params)}`),
  getMaintenanceOrderDetail: (id: string) => request(`/maintenance-orders/${id}`),
  createMaintenanceOrder: (data: any) =>
    request('/maintenance-orders', { method: 'POST', body: JSON.stringify(data) }),
  updateMaintenanceOrder: (id: string, data: any) =>
    request(`/maintenance-orders/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  assignMaintenanceOrder: (id: string, data: any) =>
    request(`/maintenance-orders/${id}/assign`, { method: 'POST', body: JSON.stringify(data) }),
  startMaintenanceOrder: (id: string, expectedVersion: number) =>
    request(`/maintenance-orders/${id}/start`, { method: 'POST', body: JSON.stringify({ expectedVersion }) }),
  pauseMaintenanceOrder: (id: string, reason: string, expectedVersion: number) =>
    request(`/maintenance-orders/${id}/pause`, { method: 'POST', body: JSON.stringify({ reason, expectedVersion }) }),
  resumeMaintenanceOrder: (id: string, expectedVersion: number) =>
    request(`/maintenance-orders/${id}/resume`, { method: 'POST', body: JSON.stringify({ expectedVersion }) }),
  completeMaintenanceOrder: (id: string, data: any) =>
    request(`/maintenance-orders/${id}/complete`, { method: 'POST', body: JSON.stringify(data) }),
  submitMaintenanceHandover: (id: string, data: any) =>
    request(`/maintenance-orders/${id}/submit-handover`, { method: 'POST', body: JSON.stringify(data) }),
  acceptMaintenanceHandover: (id: string, data: { comment?: string; expectedVersion: number }) =>
    request(`/maintenance-orders/${id}/accept-handover`, { method: 'POST', body: JSON.stringify(data) }),
  rejectMaintenanceHandover: (id: string, data: { reason: string; expectedVersion: number }) =>
    request(`/maintenance-orders/${id}/reject-handover`, { method: 'POST', body: JSON.stringify(data) }),
  qaVerifyMaintenanceOrder: (id: string, data: { comment?: string; expectedVersion: number }) =>
    request(`/maintenance-orders/${id}/qa-verify`, { method: 'POST', body: JSON.stringify(data) }),
  qaRejectMaintenanceOrder: (id: string, data: { reason: string; expectedVersion: number }) =>
    request(`/maintenance-orders/${id}/qa-reject`, { method: 'POST', body: JSON.stringify(data) }),
  verifyMaintenanceOrder: (id: string, data: { comment?: string; expectedVersion: number }) =>
    request(`/maintenance-orders/${id}/verify`, { method: 'POST', body: JSON.stringify(data) }),
  closeMaintenanceOrder: (id: string, data: { comment?: string; expectedVersion: number }) =>
    request(`/maintenance-orders/${id}/close`, { method: 'POST', body: JSON.stringify(data) }),
  cancelMaintenanceOrder: (id: string, reason: string, expectedVersion: number) =>
    request(`/maintenance-orders/${id}/cancel`, { method: 'POST', body: JSON.stringify({ reason, expectedVersion }) }),
  deleteMaintenanceOrder: (id: string) =>
    request(`/maintenance-orders/${id}`, { method: 'DELETE' }),
  addMaintenanceOrderItem: (id: string, inventoryItemId: string, quantity: number) =>
    request(`/maintenance-orders/${id}/items`, { method: 'POST', body: JSON.stringify({ inventoryItemId, quantity }) }),
  getMaintenanceOrderTransactions: (id: string) =>
    request(`/maintenance-orders/${id}/inventory-transactions`),
  returnMaintenanceOrderMaterial: (id: string, data: any) =>
    request(`/maintenance-orders/${id}/material-returns`, { method: 'POST', body: JSON.stringify(data) }),
  getMaintenanceExecutionLogs: (id: string) =>
    request(`/maintenance-orders/${id}/execution-logs`),
  createMaintenanceExecutionLog: (id: string, data: any) =>
    request(`/maintenance-orders/${id}/execution-logs`, { method: 'POST', body: JSON.stringify(data) }),
  getActiveMaintenanceSession: (id: string) =>
    request(`/maintenance-orders/${id}/sessions/active`),
  startMaintenanceSession: (id: string, data?: { taskContent?: string }) =>
    request(`/maintenance-orders/${id}/sessions/start`, { method: 'POST', body: JSON.stringify(data || {}) }),
  stopMaintenanceSession: (id: string, data?: any) =>
    request(`/maintenance-orders/${id}/sessions/stop`, { method: 'POST', body: JSON.stringify(data || {}) }),
  getMaintenanceSessions: (id: string) =>
    request(`/maintenance-orders/${id}/sessions`),
  getMaintenanceChecklistExecutions: (maintenanceOrderId: string) =>
    request(`/maintenance-orders/${maintenanceOrderId}/checklist-executions`),
  createMaintenanceChecklistExecution: (maintenanceOrderId: string, data: any) =>
    request(`/maintenance-orders/${maintenanceOrderId}/checklist-executions`, { method: 'POST', body: JSON.stringify(data) }),

  // Inventory
  getInventory: (params?: { category?: string; search?: string }) => {
    const isUnfiltered = !params || (!params.search && !params.category);
    if (isUnfiltered) {
      return catalogCache.fetchWithCache('inventory_all', () => request('/inventory'));
    }
    const query = new URLSearchParams(params as any).toString();
    return request(`/inventory${query ? `?${query}` : ''}`);
  },
  createInventory: async (data: any) => {
    const res = await request('/inventory', { method: 'POST', body: JSON.stringify(data) });
    catalogCache.invalidate('inventory');
    return res;
  },
  updateInventory: async (id: string, data: any) => {
    const res = await request(`/inventory/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
    catalogCache.invalidate('inventory');
    return res;
  },
  adjustInventoryStock: async (id: string, changeQuantity: number) => {
    const res = await request(`/inventory/${id}/adjust`, { method: 'POST', body: JSON.stringify({ changeQuantity }) });
    catalogCache.invalidate('inventory');
    return res;
  },
  adjustIn: async (itemId: string, body: any) => {
    const res = await request(`/inventory/${itemId}/adjust-in`, { method: 'POST', body: JSON.stringify(body) });
    catalogCache.invalidate('inventory');
    return res;
  },
  adjustOut: async (itemId: string, body: any) => {
    const res = await request(`/inventory/${itemId}/adjust-out`, { method: 'POST', body: JSON.stringify(body) });
    catalogCache.invalidate('inventory');
    return res;
  },
  getAllInventoryTransactions: (query?: Record<string, any>) => {
    return request(`/inventory/transactions${toQueryString(query)}`);
  },
  getInventoryTransactions: (itemId: string, query?: any) => {
    const q = new URLSearchParams(query as any).toString();
    return request(`/inventory/${itemId}/transactions${q ? `?${q}` : ''}`);
  },
  deleteInventory: async (id: string) => {
    const res = await request(`/inventory/${id}`, { method: 'DELETE' });
    catalogCache.invalidate('inventory');
    return res;
  },

  // Inventory Receipts (Nhập kho chính quy)
  getInventoryReceipts: (params?: { search?: string; page?: number | string; limit?: number | string; startDate?: string; endDate?: string }) => {
    const sp = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '' && v !== 'undefined') {
          sp.append(k, String(v));
        }
      });
    }
    const query = sp.toString();
    return request(`/inventory/receipts${query ? `?${query}` : ''}`);
  },
  getInventoryReceiptDetail: (id: string) => request(`/inventory/receipts/${id}`),
  createInventoryReceipt: async (data: any) => {
    const res = await request('/inventory/receipts', { method: 'POST', body: JSON.stringify(data) });
    catalogCache.invalidate('inventory');
    return res;
  },

  // Direct Issue (Xuất kho trực tiếp/nội bộ)
  directIssueInventory: async (data: any) => {
    const res = await request('/inventory/direct-issue', { method: 'POST', body: JSON.stringify(data) });
    catalogCache.invalidate('inventory');
    return res;
  },

  // Inventory Report (Báo cáo Nhập - Xuất - Tồn & Thẻ kho)
  getInventoryReport: (params?: { startDate?: string; endDate?: string; category?: string; location?: string; search?: string }) => {
    const sp = new URLSearchParams();
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '' && v !== 'undefined') {
          sp.append(k, String(v));
        }
      });
    }
    const query = sp.toString();
    return request(`/inventory/report${query ? `?${query}` : ''}`);
  },

  returnWorkOrderMaterial: (workOrderId: string, body: any) =>
    request(`/work-orders/${workOrderId}/material-returns`, { method: 'POST', body: JSON.stringify(body) }),
  getWorkOrderInventoryTransactions: (workOrderId: string) =>
    request(`/work-orders/${workOrderId}/inventory-transactions`),

  // Users & Technicians
  getUsers: (params?: { role?: string; includeInactive?: boolean; department?: string; search?: string }) => {
    const isUnfiltered = !params || (!params.role && !params.includeInactive && !params.department && !params.search?.trim());
    if (isUnfiltered) {
      return catalogCache.fetchWithCache('users_all', () => request('/users'));
    }
    const query = new URLSearchParams();
    if (params.role) query.append('role', params.role);
    if (params.includeInactive !== undefined) query.append('includeInactive', String(params.includeInactive));
    if (params.department) query.append('department', params.department);
    if (params.search?.trim()) query.append('search', params.search.trim());
    return request(`/users?${query.toString()}`);
  },
  getUserById: (id: string) => request(`/users/${id}`),
  getAssignees: (department?: string, search?: string) => {
    return request(`/users/assignees${toQueryString({ department, search: search?.trim() || undefined })}`);
  },
  getDepartments: () => request('/users/departments'),
  getEquipmentDepartments: () => catalogCache.fetchWithCache('equipment_departments', () => request('/equipment/departments')),
  updateUserTechnicalProfile: (id: string, body: { specialty?: string; isActive?: boolean; expectedVersion: number }) =>
    request(`/users/${id}/technical-profile`, { method: 'PATCH', body: JSON.stringify(body) }),
  updateUserAvailability: (id: string, body: { status: string; expectedVersion: number }) =>
    request(`/users/${id}/availability`, { method: 'PATCH', body: JSON.stringify(body) }),

  // Attachments
  getAttachments: (entityType: string, entityId: string) =>
    request(`/attachments?entityType=${entityType}&entityId=${entityId}`),
  deleteAttachment: (id: string) =>
    request(`/attachments/${id}`, { method: 'DELETE' }),
  uploadAttachment: async (formData: FormData) => {
    return fetchWithAuth(`${API_BASE}/attachments`, {
      method: 'POST',
      body: formData,
    }).then(async (res) => {
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: res.statusText }));
        throw new Error(err.message || 'Upload failed');
      }
      const version = responseVersions.get(res);
      const data = await res.json();
      if (version !== getSessionVersion()) throw new Error('SESSION_CHANGED');
      return data;
    });
  },

  // Checklist Executions
  createChecklistExecution: (workOrderId: string, body: any) =>
    request(`/work-orders/${workOrderId}/checklist-executions`, { method: 'POST', body: JSON.stringify(body) }),
  getChecklistExecutions: (workOrderId: string) =>
    request(`/work-orders/${workOrderId}/checklist-executions`),
  getChecklistExecutionById: (executionId: string) =>
    request(`/checklist-executions/${executionId}`),
  updateChecklistItem: (executionId: string, body: any) =>
    request(`/checklist-executions/${executionId}/items`, { method: 'PATCH', body: JSON.stringify(body) }),
  completeChecklistExecution: (executionId: string, body: any) =>
    request(`/checklist-executions/${executionId}/complete`, { method: 'POST', body: JSON.stringify(body) }),
  cancelChecklistExecution: (executionId: string, body: any) =>
    request(`/checklist-executions/${executionId}/cancel`, { method: 'POST', body: JSON.stringify(body) }),
  getMe: async (force = false) => {
    await ensureValidAccessToken();
    let version = getSessionVersion();
    if (force) invalidateMeCache();
    if (cachedMeData && cachedMeVersion === version && Date.now() - cachedMeTimestamp < ME_CACHE_TTL_MS) return cachedMeData;
    if (inFlightMePromise && cachedMeVersion === version) return inFlightMePromise;
    cachedMeVersion = version;
    const pending = request('/auth/me').then(async res => {
      if (version !== getSessionVersion()) throw new Error('SESSION_CHANGED');
      const token = getRawAccessToken();
      const handoff = token ? takeHandoffRefreshToken(token) : null;
      if (handoff) pendingHandoff = { token: token!, refreshToken: handoff, operationId: crypto.randomUUID(), version, expires: Date.now() + 120000 };
      const operation = pendingHandoff;
      if (operation && operation.token === token && operation.version === version && operation.expires > Date.now()) {
        const session = await withAuthSessionLock(async () => {
          if (version !== getSessionVersion()) throw new Error('SESSION_CHANGED');
          const response = await fetch(`${API_BASE}/auth/session`, {
            method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`,
              'X-Auth-Operation': operation.operationId },
            body: JSON.stringify({ refreshToken: operation.refreshToken }), signal: AbortSignal.timeout(20000),
          });
          if (!response.ok || version !== getSessionVersion()) throw new Error('SSO_SESSION_IMPORT_FAILED');
          return response.json();
        });
        if (version !== getSessionVersion() || session.hrmId !== res.identity?.subject) throw new Error('SESSION_CHANGED');
        if (typeof session.accessToken !== 'string') throw new Error('SSO_SESSION_IMPORT_FAILED');
        pendingHandoff = null;
        saveAuthTokens(session.accessToken, null, session.hrmId);
        cookieSession = session;
        markCookieSession(session.hrmId);
        version = getSessionVersion();
        cachedMeVersion = version;
      }
      cachedMeData = res;
      cachedMeTimestamp = Date.now();
      return res;
    });
    inFlightMePromise = pending;
    try { return await pending; } finally { if (inFlightMePromise === pending) inFlightMePromise = null; }
  },
  getNotifications: () => request('/notifications'),
  markNotificationRead: (id: string) => request(`/notifications/${id}/read`, { method: 'PATCH' }),

  // Operation Logs & Parameters
  getEquipmentParameters: (equipmentId: string) => request(`/equipment/${equipmentId}/parameters`),
  createEquipmentParameter: (equipmentId: string, body: any) => request(`/equipment/${equipmentId}/parameters`, { method: 'POST', body: JSON.stringify(body) }),
  updateEquipmentParameter: (equipmentId: string, paramId: string, body: any) => request(`/equipment/${equipmentId}/parameters/${paramId}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteEquipmentParameter: (equipmentId: string, paramId: string) => request(`/equipment/${equipmentId}/parameters/${paramId}`, { method: 'DELETE' }),
  bulkAssignEquipmentParameters: (equipmentId: string, standardParameterIds: string[]) =>
    request(`/equipment/${equipmentId}/parameters/bulk-assign`, { method: 'POST', body: JSON.stringify({ standardParameterIds }) }),
  batchUpdateEquipmentParameters: (equipmentId: string, items: any[]) =>
    request(`/equipment/${equipmentId}/parameters/batch`, { method: 'PUT', body: JSON.stringify({ items }) }),
  reorderEquipmentParameters: (equipmentId: string, parameterIds: string[]) =>
    request(`/equipment/${equipmentId}/parameters/reorder`, { method: 'PUT', body: JSON.stringify({ parameterIds }) }),
  getOperationLogs: (equipmentId: string, search?: string) =>
    request(`/equipment/${equipmentId}/operation-logs${toQueryString({ search: search?.trim() || undefined })}`),
  // Lấy lịch sử sổ vận hành theo thiết bị
  getEquipmentLogs: async (equipmentId: string, search?: string) => {
    return request(`/equipment/${equipmentId}/operation-logs${toQueryString({ search: search?.trim() || undefined })}`);
  },

  submitOperationLogs: (equipmentId: string, logs: any) => request(`/equipment/${equipmentId}/operation-logs`, { method: 'POST', body: JSON.stringify({ logs }) }),
  voidOperationLogSession: (equipmentId: string, data: { logIds?: string[]; recordedAt?: string; reason: string }) =>
    request(`/equipment/${equipmentId}/operation-logs/void-session`, { method: 'POST', body: JSON.stringify(data) }),
  getAllOperationLogs: () => request('/operation-logs'),
  getOperationLogsReport: () => request('/analytics/operation-logs-report'),

  // Standard Operating Parameters (Tham số vận hành theo dõi theo ca)
  getStandardParameters: (search?: string) =>
    request(`/standard-parameters${toQueryString({ search: search?.trim() || undefined })}`),
  createStandardParameter: (data: any) => request('/standard-parameters', { method: 'POST', body: JSON.stringify(data) }),
  updateStandardParameter: (id: string, data: any) => request(`/standard-parameters/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteStandardParameter: (id: string) => request(`/standard-parameters/${id}`, { method: 'DELETE' }),

  // Standard Technical Specs (Thư viện thông số kỹ thuật chuẩn từ NSX)
  getStandardTechnicalSpecs: (params?: { search?: string; category?: string }) =>
    request(`/standard-technical-specs${toQueryString({
      search: params?.search?.trim() || undefined,
      category: params?.category && params.category !== 'ALL' ? params.category : undefined,
    })}`),
  createStandardTechnicalSpec: (data: any) => request('/standard-technical-specs', { method: 'POST', body: JSON.stringify(data) }),
  updateStandardTechnicalSpec: (id: string, data: any) => request(`/standard-technical-specs/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteStandardTechnicalSpec: (id: string) => request(`/standard-technical-specs/${id}`, { method: 'DELETE' }),

  // Equipment Technical Specs (Thông số kỹ thuật gán cho máy theo hồ sơ NSX)
  getEquipmentTechnicalSpecs: (equipmentId: string) => request(`/equipment/${equipmentId}/technical-specs`),
  createEquipmentTechnicalSpec: (equipmentId: string, data: any) => request(`/equipment/${equipmentId}/technical-specs`, { method: 'POST', body: JSON.stringify(data) }),
  updateEquipmentTechnicalSpec: (equipmentId: string, id: string, data: any) => request(`/equipment/${equipmentId}/technical-specs/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteEquipmentTechnicalSpec: (equipmentId: string, id: string) => request(`/equipment/${equipmentId}/technical-specs/${id}`, { method: 'DELETE' }),
  bulkAssignEquipmentTechnicalSpecs: (equipmentId: string, standardSpecIds: string[]) =>
    request(`/equipment/${equipmentId}/technical-specs/bulk-assign`, { method: 'POST', body: JSON.stringify({ standardSpecIds }) }),
  batchUpdateEquipmentTechnicalSpecs: (equipmentId: string, items: any[]) =>
    request(`/equipment/${equipmentId}/technical-specs/batch`, { method: 'PUT', body: JSON.stringify({ items }) }),
  syncEquipmentTechnicalSpecs: (equipmentId: string, items: any[]) =>
    request(`/equipment/${equipmentId}/technical-specs/sync`, { method: 'POST', body: JSON.stringify({ items }) }),
  syncEquipmentParameters: (equipmentId: string, items: any[]) =>
    request(`/equipment/${equipmentId}/parameters/sync`, { method: 'POST', body: JSON.stringify({ items }) }),

  // Equipment Categories
  getEquipmentCategories: (search?: string) =>
    request(`/equipment-categories${toQueryString({ search: search?.trim() || undefined })}`),
  createEquipmentCategory: (data: any) => request('/equipment-categories', { method: 'POST', body: JSON.stringify(data) }),
  updateEquipmentCategory: (id: string, data: any) => request(`/equipment-categories/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteEquipmentCategory: (id: string) => request(`/equipment-categories/${id}`, { method: 'DELETE' }),

  // Locations / Workshops
  getLocations: (search?: string) =>
    request(`/locations${toQueryString({ search: search?.trim() || undefined })}`),
  createLocation: (data: any) => request('/locations', { method: 'POST', body: JSON.stringify(data) }),
  updateLocation: (id: string, data: any) => request(`/locations/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteLocation: (id: string) => request(`/locations/${id}`, { method: 'DELETE' }),

  // Production Lines
  getProductionLines: (search?: string) =>
    request(`/production-lines${toQueryString({ search: search?.trim() || undefined })}`),
  createProductionLine: (data: any) => request('/production-lines', { method: 'POST', body: JSON.stringify(data) }),
  updateProductionLine: (id: string, data: any) => request(`/production-lines/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteProductionLine: (id: string) => request(`/production-lines/${id}`, { method: 'DELETE' }),

  // System Settings
  getSystemSettings: () => request('/system-settings'),
  updateSystemSetting: (data: { key: string; value: string }) => request('/system-settings', { method: 'POST', body: JSON.stringify(data) }),

  // Roles & Permissions
  getRoles: () => request('/roles'),
  getRole: (id: string) => request(`/roles/${id}`),
  createRole: (role: any) => request('/roles', { method: 'POST', body: JSON.stringify(role) }),
  updateRole: (id: string, role: any) => request(`/roles/${id}`, { method: 'PUT', body: JSON.stringify(role) }),
  deleteRole: (id: string) => request(`/roles/${id}`, { method: 'DELETE' }),

  updateUserRole: async (id: string, roleId: string | null) => {
    return request(`/users/${id}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ roleId }),
    });
  },

  updateUserCustomPermissions: async (id: string, permissions: string[]) => {
    return request(`/users/${id}/custom-permissions`, {
      method: 'PATCH',
      body: JSON.stringify({ permissions }),
    });
  },

  createUser: async (data: any) => {
    const result = await request('/users', { method: 'POST', body: JSON.stringify(data) });
    catalogCache.invalidate('users');
    catalogCache.invalidate('departments');
    return result;
  },
  updateUser: async (id: string, data: any) => {
    const result = await request(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(data) });
    catalogCache.invalidate('users');
    catalogCache.invalidate('departments');
    return result;
  },
  deleteUser: async (id: string) => {
    const result = await request(`/users/${id}`, { method: 'DELETE' });
    catalogCache.invalidate('users');
    catalogCache.invalidate('departments');
    return result;
  },

  syncHrmUsers: async () => {
    const result = await request('/users/sync-hrm', {
      method: 'POST',
    });
    catalogCache.invalidate('users');
    catalogCache.invalidate('departments');
    return result;
  },
  getUserIdentityAudit: () => request('/users/identity-audit'),
  previewUserMerge: (sourceUserId: string, targetUserId: string) => request('/users/merge-preview', {
    method: 'POST', body: JSON.stringify({ sourceUserId, targetUserId }), signal: AbortSignal.timeout(45000),
  }),
  confirmUserMerge: async (data: { previewId: string; reason: string; evidence: string; confirmed: boolean }) => {
    const result = await request('/users/merge-confirm', { method: 'POST', body: JSON.stringify(data), signal: AbortSignal.timeout(60000) });
    catalogCache.invalidate('users');
    catalogCache.invalidate('departments');
    return result;
  },
  getUserMergeHistory: (userId: string) => request(`/users/${encodeURIComponent(userId)}/merge-history`),
  getUserMergeAudit: (auditId: string) => request(`/users/merge-audits/${encodeURIComponent(auditId)}`),

  // Checklist templates & library
  getChecklistLibrary: (params?: { search?: string; category?: string }) =>
    request(`/checklist-library${toQueryString({
      search: params?.search?.trim() || undefined,
      category: params?.category && params.category !== 'ALL' ? params.category : undefined,
    })}`),
  createChecklistLibraryItem: (data: any) => request('/checklist-library', { method: 'POST', body: JSON.stringify(data) }),
  updateChecklistLibraryItem: (id: string, data: any) => request(`/checklist-library/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteChecklistLibraryItem: (id: string) => request(`/checklist-library/${id}`, { method: 'DELETE' }),

  getChecklistTemplates: (params?: { search?: string; status?: string; category?: string }) =>
    request(`/checklist-templates${toQueryString({
      search: params?.search?.trim() || undefined,
      status: params?.status && params.status !== 'ALL' ? params.status : undefined,
      category: params?.category && params.category !== 'ALL' ? params.category : undefined,
    })}`),
  getChecklistTemplate: (id: string) => request(`/checklist-templates/${id}`),
  createChecklistTemplate: (data: any) => request('/checklist-templates', { method: 'POST', body: JSON.stringify(data) }),
  updateChecklistTemplate: (id: string, data: any) => request(`/checklist-templates/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteChecklistTemplate: (id: string) => request(`/checklist-templates/${id}`, { method: 'DELETE' }),

  addChecklistTemplateItems: (templateId: string, items: any[]) => request(`/checklist-templates/${templateId}/items`, { method: 'POST', body: JSON.stringify(items) }),
  deleteChecklistTemplateItem: (templateId: string, itemId: string) => request(`/checklist-templates/${templateId}/items/${itemId}`, { method: 'DELETE' }),
  reorderChecklistTemplateItems: (templateId: string, items: any[]) => request(`/checklist-templates/${templateId}/items/reorder`, { method: 'PUT', body: JSON.stringify(items) }),

  // Feedbacks & Bug reports
  getFeedbacks: (params?: { status?: string; type?: string; search?: string }) => {
    return request(`/feedbacks${toQueryString(params)}`);
  },
  getFeedbackById: (id: string) => request(`/feedbacks/${id}`),
  createFeedback: (data: any) => request('/feedbacks', { method: 'POST', body: JSON.stringify(data) }),
  updateFeedback: (id: string, data: any) => request(`/feedbacks/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteFeedback: (id: string) => request(`/feedbacks/${id}`, { method: 'DELETE' }),

  // Utilities & Energy monitoring
  getUtilityPoints: (params?: { type?: string; location?: string; search?: string; isActive?: boolean }) => {
    return request(`/utilities/points${toQueryString(params)}`);
  },
  getUtilityPointByIdOrCode: (idOrCode: string) => request(`/utilities/points/${idOrCode}`),
  createUtilityPoint: (data: any) => request('/utilities/points', { method: 'POST', body: JSON.stringify(data) }),
  updateUtilityPoint: (id: string, data: any) => request(`/utilities/points/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteUtilityPoint: (id: string) => request(`/utilities/points/${id}`, { method: 'DELETE' }),
  setUtilityBaselineReading: (id: string, data: { baselineValue: number; notes?: string }) =>
    request(`/utilities/points/${id}/baseline`, { method: 'PUT', body: JSON.stringify(data) }),
  batchSetUtilityBaselines: (items: Array<{ id: string; baselineValue: number; notes?: string }>) =>
    request('/utilities/points/batch-baselines', { method: 'PUT', body: JSON.stringify({ items }) }),
  getUtilityPeriodBaselines: (params?: { month?: number; year?: number }) =>
    request(`/utilities/period-baselines${toQueryString(params)}`),
  setUtilityPeriodBaselines: (data: {
    month: number;
    year: number;
    items: Array<{ pointId: string; baselineValue: number; currentValue?: number; notes?: string }>;
  }) => request('/utilities/period-baselines', { method: 'PUT', body: JSON.stringify(data) }),

  recordUtilityReading: (data: {
    pointId?: string;
    code?: string;
    shift?: string;
    readingValue: number;
    normalValue?: number;
    peakValue?: number;
    offPeakValue?: number;
    powerKw?: number;
    powerFactorCosPhi?: number;
    imageUrl?: string;
    notes?: string;
  }) => request('/utilities/readings', { method: 'POST', body: JSON.stringify(data) }),

  getUtilityReadings: (params?: {
    pointId?: string;
    type?: string;
    shift?: string;
    status?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
    includeEvn?: boolean;
  }) => {
    return request(`/utilities/readings${toQueryString(params)}`);
  },
  voidUtilityReading: (id: string, reason: string) =>
    request(`/utilities/readings/${id}/void`, { method: 'POST', body: JSON.stringify({ reason }) }),
  updateUtilityReading: (id: string, data: any) =>
    request(`/utilities/readings/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  recalculateUtilityReadings: (data?: { pointId?: string }) =>
    request('/utilities/readings/recalculate', { method: 'POST', body: JSON.stringify(data || {}) }),

  recordUtilitySystemStatus: (data: {
    pointId?: string;
    code?: string;
    status: 'RUNNING' | 'OFF' | 'STANDBY' | 'FAULT' | 'MAINTENANCE';
    runningHours?: number;
    reason?: string;
    parametersJson?: string;
  }) => request('/utilities/system-status', { method: 'POST', body: JSON.stringify(data) }),

  getUtilityStatusLogs: (params?: {
    pointId?: string;
    startDate?: string;
    endDate?: string;
    page?: number;
    limit?: number;
  }) => {
    return request(`/utilities/system-status/history${toQueryString(params)}`);
  },

  getUtilityAnalytics: (params?: { days?: number }) => {
    return request(`/utilities/analytics${toQueryString(params)}`);
  },

  getCumulativeUtilityReport: (params?: {
    type?: 'ELECTRICITY' | 'WATER';
    month?: number;
    year?: number;
  }) => {
    return request(`/utilities/reports/cumulative${toQueryString(params)}`);
  },

  getUtilityTrendMatrix: (params?: {
    type?: 'ELECTRICITY' | 'WATER';
    viewMode?: 'HOURLY' | 'DAILY' | 'MONTHLY' | 'YEARLY';
    day?: number;
    month?: number;
    year?: number;
    startYear?: number;
    endYear?: number;
  }) => {
    return request(`/utilities/reports/trend-matrix${toQueryString(params)}`);
  },

  // Fabrication & Manufacturing API
  getFabricationOrders: (params?: {
    status?: string;
    category?: string;
    search?: string;
    technicianId?: string;
  }) => {
    return request(`/fabrication-orders${toQueryString(params)}`);
  },

  getFabricationStats: () => {
    return request('/fabrication-orders/stats');
  },

  getFabricationOrderById: (id: string) => {
    return request(`/fabrication-orders/${id}`);
  },

  createFabricationOrder: (data: any) => {
    return request('/fabrication-orders', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  getFabricationOrder: (id: string) => {
    return request(`/fabrication-orders/${id}`);
  },

  updateFabricationOrder: (id: string, data: any) => {
    return request(`/fabrication-orders/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  deleteFabricationOrder: (id: string) => {
    return request(`/fabrication-orders/${id}`, {
      method: 'DELETE',
    });
  },

  getFabricationHistory: (id: string) => {
    return request(`/fabrication-orders/${id}/history`);
  },

  getFabricationProgressLogs: (id: string) => {
    return request(`/fabrication-orders/${id}/progress-logs`);
  },

  createFabricationProgressLog: (id: string, data: any) => {
    return request(`/fabrication-orders/${id}/progress-logs`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  deleteFabricationProgressLog: (id: string, logId: string) => {
    return request(`/fabrication-orders/${id}/progress-logs/${logId}`, {
      method: 'DELETE',
    });
  },

  getFabricationActiveSession: (orderId: string) => {
    return request(`/fabrication-orders/${orderId}/sessions/active`);
  },

  startFabricationSession: (orderId: string, data?: { notes?: string; autoSwitch?: boolean }) => {
    return request(`/fabrication-orders/${orderId}/sessions/start`, {
      method: 'POST',
      body: JSON.stringify(data || {}),
    });
  },

  stopFabricationSession: (orderId: string, sessionId: string, data?: { taskContent?: string; notes?: string; progressPercent?: number; progressText?: string; photos?: any[]; autoStopReason?: string }) => {
    return request(`/fabrication-orders/${orderId}/sessions/${sessionId}/stop`, {
      method: 'POST',
      body: JSON.stringify(data || {}),
    });
  },

  getFabricationSessions: (orderId: string) => {
    return request(`/fabrication-orders/${orderId}/sessions`);
  },

  // Mail Notifications & SMTP
  getMailStatus: () => {
    return request('/mail/status');
  },

  verifyMailSmtp: (data?: { host?: string; port?: number; secure?: boolean; user?: string; pass?: string }) => {
    return request('/mail/verify', {
      method: 'POST',
      body: JSON.stringify(data || {}),
    });
  },

  getMailConfig: () => {
    return request('/mail/config');
  },

  updateMailConfig: (data: any) => {
    return request('/mail/config', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  getMailUsers: () => {
    return request('/mail/users');
  },

  updateUserMailPreference: (
    userId: string,
    data: { enabled?: boolean; overrideEmail?: string | null; disabledCategories?: string[] },
  ) => {
    return request(`/mail/users/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  bulkUpdateUserMailPreferences: (
    items: Array<{ userId: string; enabled?: boolean; overrideEmail?: string | null; disabledCategories?: string[] }>,
  ) => {
    return request('/mail/users/bulk', {
      method: 'PUT',
      body: JSON.stringify({ items }),
    });
  },

  testSendMail: (data: { email: string; name?: string }) => {
    return request('/mail/test-send', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // OEE measurement & analytics
  getOeeShiftContext: (equipmentId: string, params?: { recordDate?: string; shift?: string }) => {
    return request(`/equipment/${equipmentId}/oee-records/shift-context${toQueryString(params)}`);
  },

  getEquipmentOeeRecords: (equipmentId: string, params?: { limit?: number }) => {
    return request(`/equipment/${equipmentId}/oee-records${toQueryString(params)}`);
  },

  submitEquipmentOeeRecord: async (equipmentId: string, data: any) => {
    const res = await request(`/equipment/${equipmentId}/oee-records`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
    catalogCache.invalidate('equipment');
    return res;
  },

  updateEquipmentOeeConfig: async (
    equipmentId: string,
    data: {
      isCritical: boolean;
      standardSpeedPerHour?: number;
      outputUnit?: string;
      plannedShiftMinutes?: number;
      oeeTarget?: number;
      productSpeedConfigs?: Array<{ productGroup: string; speedPerHour: number }>;
    },
  ) => {
    const res = await request(`/equipment/${equipmentId}/oee-records/config`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
    catalogCache.invalidate('equipment');
    return res;
  },

  getAllOeeRecords: (params?: {
    batchOeeId?: string;
    equipmentId?: string;
    department?: string;
    shift?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
  }) => {
    return request(`/oee-records${toQueryString(params)}`);
  },

  getOeeAnalytics: (params?: {
    calculationMethod?: 'PA1' | 'PA2' | 'PA3';
    batchOeeId?: string;
    startDate?: string;
    endDate?: string;
    department?: string;
    equipmentId?: string;
    criticalOnly?: string;
  }) => {
    return request(`/oee-records/analytics${toQueryString(params)}`);
  },

  voidOeeRecord: (recordId: string, reason: string) => {
    return request(`/oee-records/${recordId}/void`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  getUserConnections: (params?: {
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) => {
    return request(`/user-connections${toQueryString(params)}`);
  },

  forceDisconnectUserSession: (id: string) => {
    return request(`/user-connections/${id}/disconnect`, {
      method: 'POST',
    });
  },

  // Calibration & Verification (Kiểm định & Hiệu chuẩn thiết bị)
  getCalibrationSummary: () => request('/calibration-assets/summary'),
  getCalibrationAssets: (params?: {
    search?: string;
    department?: string;
    measurementGroup?: string;
    calibrationType?: string;
    status?: string;
    dueStatus?: string;
    missingCode?: string;
    page?: number;
    limit?: number;
  }) => request(`/calibration-assets${toQueryString(params)}`),
  getCalibrationAsset: (id: string) => request(`/calibration-assets/${id}`),
  createCalibrationAsset: (data: any) =>
    request('/calibration-assets', { method: 'POST', body: JSON.stringify(data) }),
  updateCalibrationAsset: (id: string, data: any) =>
    request(`/calibration-assets/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteCalibrationAsset: (id: string) =>
    request(`/calibration-assets/${id}`, { method: 'DELETE' }),
  createCalibrationRecord: (assetId: string, data: any) =>
    request(`/calibration-assets/${assetId}/records`, { method: 'POST', body: JSON.stringify(data) }),
  updateCalibrationRecord: (recordId: string, data: any) =>
    request(`/calibration-assets/records/${recordId}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteCalibrationRecord: (recordId: string) =>
    request(`/calibration-assets/records/${recordId}`, { method: 'DELETE' }),
  batchSendCalibration: (data: { assetIds: string[]; partnerName?: string; batchCode?: string; notes?: string }) =>
    request('/calibration-assets/batch-send', { method: 'POST', body: JSON.stringify(data) }),
  batchRecordCalibration: (data: {
    assetIds: string[];
    calibrationDate: string;
    nextDueDate?: string;
    partnerName: string;
    batchCode?: string;
    certificateNumber?: string;
    calibrationType?: string;
    result?: string;
    cost?: number;
    notes?: string;
  }) => request('/calibration-assets/batch-record', { method: 'POST', body: JSON.stringify(data) }),
  importCalibrationBulk: (data: { rows: any[]; duplicateMode?: 'skip' | 'update' }) =>
    request('/calibration-assets/import', { method: 'POST', body: JSON.stringify(data) }),
  scanCalibrationDue: () =>
    request('/calibration-assets/scan-due', { method: 'POST' }),

  // Procurement & Handover (Mua sắm & Bàn giao Thiết bị — Tích hợp DK Request)
  getProcurementConfig: () => request('/procurement/config'),
  getProcurementSummary: () => request('/procurement/summary'),
  getProcurementCases: (params?: {
    search?: string;
    status?: string;
    purchaseCategory?: string;
    department?: string;
    page?: number;
    limit?: number;
  }) => request(`/procurement/cases${toQueryString(params)}`),
  getProcurementCase: (id: string) => request(`/procurement/cases/${id}`),
  updateProcurementCase: (id: string, data: any) =>
    request(`/procurement/cases/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  syncProcurementFromRequest: () =>
    request('/procurement/sync-from-request', { method: 'POST' }),
  handoverProcurementCase: (id: string, data: any) =>
    request(`/procurement/cases/${id}/handover`, { method: 'POST', body: JSON.stringify(data) }),
  requestProcurementAdvance: (id: string, data?: { amount?: number; vendorName?: string; summary?: string }) =>
    request(`/procurement/cases/${id}/request-advance`, {
      method: 'POST',
      body: JSON.stringify(data || {}),
    }),
  requestProcurementPayment: (id: string, data?: { amount?: number; vendorName?: string; summary?: string }) =>
    request(`/procurement/cases/${id}/request-payment`, {
      method: 'POST',
      body: JSON.stringify(data || {}),
    }),

  // Utility Operation Schedule & Email Reminders (Google Sheet -> Cơ Điện)
  getUtilityOperationScheduleConfig: () => request('/utilities/operation-schedule/config'),
  updateUtilityOperationScheduleConfig: (data: {
    enabled?: boolean;
    sheetUrl?: string;
    recipientEmails?: string[];
    recipientMode?: 'CUSTOM_ONLY' | 'ATTENDANCE_SHIFT' | 'ATTENDANCE_SHIFT_PLUS_CUSTOM';
    attendanceDepartment?: string;
    fallbackToCustomWhenNoShift?: boolean;
    enableMismatchAlert?: boolean;
    earlyOnGraceMinutes?: number;
    earlyOffGraceMinutes?: number;
    forgotOnMinutes?: number;
    anomalyAlertEmails?: string[];
    onOffsets?: number[];
    offOffsets?: number[];
    syncIntervalMinutes?: number;
  }) =>
    request('/utilities/operation-schedule/config', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  syncUtilityOperationSchedule: () =>
    request('/utilities/operation-schedule/sync', { method: 'POST' }),
  getUtilityOperationSchedule: (date?: string) =>
    request(`/utilities/operation-schedule${toQueryString({ date })}`),
  getUtilityOperationScheduleLogs: (params?: { date?: string; limit?: number }) =>
    request(`/utilities/operation-schedule/logs${toQueryString(params)}`),
  previewUtilityScheduleOnDuty: (params?: { date?: string; time?: string }) =>
    request(`/utilities/operation-schedule/on-duty-preview${toQueryString(params)}`),
  getUtilityScheduleMappings: () => request('/utilities/operation-schedule/mappings'),
  saveUtilityScheduleMappings: (mappings: Array<{ sheetEquipmentName: string; utilityPointId?: string | null }>) =>
    request('/utilities/operation-schedule/mappings', {
      method: 'PUT',
      body: JSON.stringify({ mappings }),
    }),
  checkUtilityScheduleAction: (pointId: string, targetStatus: string) =>
    request(`/utilities/operation-schedule/check-action${toQueryString({ pointId, targetStatus })}`),
  getUtilityScheduleAnomalies: (params?: { date?: string; limit?: number }) =>
    request(`/utilities/operation-schedule/anomalies${toQueryString(params)}`),
  testSendUtilityOperationSchedule: (data: {
    date?: string;
    actionType?: 'ON' | 'OFF';
    scheduledTime?: string;
    offsetMinutes?: number;
    overrideEmail?: string;
  }) =>
    request('/utilities/operation-schedule/test-send', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  fetchAttachmentBlob: async (attachmentId: string, mode: 'view' | 'download' = 'view'): Promise<Blob> => {
    const res = await fetchWithAuth(`${API_BASE}/attachments/${attachmentId}/${mode}`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({ message: res.statusText }));
      throw new Error(err.message || 'Không thể tải tệp đính kèm');
    }
    return res.blob();
  },

  // Master Catalog Cache Interface
  catalog: {
    getEquipment: () => catalogCache.fetchWithCache('equipment_all', () => request('/equipment')),
    getInventory: () => catalogCache.fetchWithCache('inventory_all', () => request('/inventory')),
    getUsers: () => catalogCache.fetchWithCache('users_all', () => request('/users')),
    getDepartments: () => request('/users/departments'),
    invalidate: (key: string) => catalogCache.invalidate(key),
  },
};
