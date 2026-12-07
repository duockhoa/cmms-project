import { ALL_PERMISSION_CODES } from '../constants/permissions.registry';

export type DataScopeLevel = 'ALL' | 'DEPARTMENT' | 'OWN';

export const VALID_DATA_SCOPES: readonly DataScopeLevel[] = ['ALL', 'DEPARTMENT', 'OWN'] as const;

export function normalizeDataScope(raw?: string | null): DataScopeLevel | null {
  if (!raw || typeof raw !== 'string') return null;
  const upper = raw.trim().toUpperCase();
  if (upper === 'ALL' || upper === 'DEPARTMENT' || upper === 'OWN') {
    return upper;
  }
  return null;
}

export interface RbacFallbackRuntimeConfig {
  legacyRoleFallbackEnabled: boolean;
  defaultRolePermissions: string[];
  defaultRoleDataScope: DataScopeLevel | null;
}

let rbacFallbackConfig: RbacFallbackRuntimeConfig = {
  legacyRoleFallbackEnabled: true,
  defaultRolePermissions: [],
  defaultRoleDataScope: null,
};

export function setRbacFallbackConfig(next: Partial<RbacFallbackRuntimeConfig>) {
  rbacFallbackConfig = {
    legacyRoleFallbackEnabled:
      typeof next.legacyRoleFallbackEnabled === 'boolean'
        ? next.legacyRoleFallbackEnabled
        : rbacFallbackConfig.legacyRoleFallbackEnabled,
    defaultRolePermissions: Array.isArray(next.defaultRolePermissions)
      ? next.defaultRolePermissions.filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
      : rbacFallbackConfig.defaultRolePermissions,
    defaultRoleDataScope:
      next.defaultRoleDataScope !== undefined
        ? normalizeDataScope(next.defaultRoleDataScope)
        : rbacFallbackConfig.defaultRoleDataScope,
  };
}

export function getRbacFallbackConfig(): RbacFallbackRuntimeConfig {
  return { ...rbacFallbackConfig, defaultRolePermissions: [...rbacFallbackConfig.defaultRolePermissions] };
}

export function resetRbacFallbackConfig() {
  rbacFallbackConfig = {
    legacyRoleFallbackEnabled: true,
    defaultRolePermissions: [],
    defaultRoleDataScope: null,
  };
}

export interface UserWithPermissions {
  id: string;
  name?: string | null;
  role?: string | null;
  isActive?: boolean;
  accessBlocked?: boolean;
  department?: string | null;
  managedDepartments?: string | string[] | null;
  dataScopeOverride?: DataScopeLevel | string | null;
  customRole?: {
    id?: string;
    isActive?: boolean;
    name?: string;
    permissions?: string | string[] | null;
    dataScope?: DataScopeLevel | string | null;
  } | null;
  customPermissions?: string | string[] | null;
}

/**
 * Phân tách chuỗi/mảng bộ phận (hỗ trợ JSON array '["PX1","PX3"]' hoặc chuỗi ngăn cách bằng dấu phẩy/chấm phẩy)
 */
export function parseDepartmentList(raw?: string | string[] | null): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw
      .flatMap((item) => parseDepartmentList(item))
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed
            .map((item) => String(item || '').trim())
            .filter(Boolean);
        }
      } catch {
        // Fallback to delimiter split
      }
    }
    return trimmed
      .split(/[,;|]+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

/**
 * Lấy danh sách tất cả bộ phận mà người dùng trực thuộc hoặc kiêm nhiệm quản lý (duy nhất, không phân biệt hoa thường)
 */
export function getUserDepartments(
  user?: { department?: string | null; managedDepartments?: string | string[] | null } | null
): string[] {
  if (!user) return [];
  const combined = [
    ...parseDepartmentList(user.department),
    ...parseDepartmentList(user.managedDepartments),
  ];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const dept of combined) {
    const key = dept.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(dept);
    }
  }
  return result;
}

/**
 * Kiểm tra xem người dùng có thuộc hoặc quản lý một bộ phận cụ thể hay không
 */
export function isUserInDepartment(
  user?: { department?: string | null; managedDepartments?: string | string[] | null } | null,
  targetDepartment?: string | null
): boolean {
  const target = (targetDepartment || '').trim().toLowerCase();
  if (!target) return false;
  return getUserDepartments(user).some((d) => d.toLowerCase() === target);
}

/**
 * Trích xuất danh sách mã quyền hiệu lực (Set<string>) từ user.
 */
export function extractEffectivePermissions(user: UserWithPermissions | null | undefined): Set<string> {
  if (!user || user.isActive === false || user.accessBlocked) return new Set();

  let rolePerms: string[] = [];
  if (user.customRole?.isActive !== false && user.customRole?.permissions) {
    try {
      rolePerms = typeof user.customRole.permissions === 'string'
        ? JSON.parse(user.customRole.permissions)
        : user.customRole.permissions;
    } catch (e) {
      rolePerms = [];
    }
  }

  let customPerms: string[] = [];
  if (user.customPermissions) {
    try {
      customPerms = typeof user.customPermissions === 'string'
        ? JSON.parse(user.customPermissions)
        : user.customPermissions;
    } catch (e) {
      customPerms = [];
    }
  }

  const perms = new Set<string>([...(Array.isArray(rolePerms) ? rolePerms : []), ...(Array.isArray(customPerms) ? customPerms : [])]);
  
  // Backward compatibility: If legacy role is ADMIN, grant global wildcard
  if (user.customRole?.isActive !== false && (user.role === 'ADMIN' || user.role === 'SUPER_ADMIN')) {
    perms.add('*');
  }

  // Configurable default Role or legacy fallback when user has no customRole / customPermissions
  if (!user.customRole && !user.customPermissions && perms.size === 0) {
    if (rbacFallbackConfig.defaultRolePermissions.length > 0) {
      for (const perm of rbacFallbackConfig.defaultRolePermissions) {
        perms.add(perm);
      }
    } else if (rbacFallbackConfig.legacyRoleFallbackEnabled) {
      if (user.role === 'TECHNICIAN') {
        perms.add('work_orders:view');
        perms.add('work_orders:execute');
        perms.add('maintenance_orders:view');
        perms.add('maintenance_orders:execute');
        perms.add('requests:view');
        perms.add('requests:create');
        perms.add('equipment:view');
        perms.add('checklists:view');
        perms.add('checklists:execute');
      } else if (user.role === 'MANAGER') {
        perms.add('work_orders:view');
        perms.add('work_orders:assign');
        perms.add('work_orders:close');
        perms.add('maintenance_orders:view');
        perms.add('maintenance_orders:assign');
        perms.add('maintenance_orders:close');
        perms.add('requests:view');
        perms.add('requests:approve');
        perms.add('requests:reject');
        perms.add('equipment:view');
      }
    }
  }

  return perms;
}

/**
 * Trả về mức phạm vi dữ liệu (Data Scope) được cấu hình tường minh trên User / Role / Default Role.
 * Trả về `null` nếu chưa cấu hình rõ để caller dùng fallback tương thích ngược.
 */
export function resolveExplicitDataScope(user?: UserWithPermissions | null): DataScopeLevel | null {
  if (!user || user.isActive === false || user.accessBlocked) return null;
  if (isGlobalAdmin(user)) return 'ALL';

  const userOverride = normalizeDataScope(user.dataScopeOverride);
  if (userOverride) return userOverride;

  if (user.customRole?.isActive !== false) {
    const roleScope = normalizeDataScope(user.customRole?.dataScope);
    if (roleScope) return roleScope;
  }

  if (!user.customRole && rbacFallbackConfig.defaultRoleDataScope) {
    return rbacFallbackConfig.defaultRoleDataScope;
  }

  return null;
}

/**
 * Xác định mức phạm vi dữ liệu hiệu lực (ALL | DEPARTMENT | OWN) cho người dùng.
 * Ưu tiên cấu hình tường minh (user override -> customRole -> default role), fallback theo vai trò cũ nếu chưa cấu hình.
 */
export function resolveDataScope(user?: UserWithPermissions | null): DataScopeLevel {
  const explicit = resolveExplicitDataScope(user);
  if (explicit) return explicit;

  const role = (user?.customRole?.isActive === false ? 'USER' : user?.role || '').toUpperCase();
  if (role === 'ADMIN' || role === 'SUPER_ADMIN') return 'ALL';
  if (role === 'MANAGER') return 'DEPARTMENT';
  if (role === 'TECHNICIAN') return 'OWN';
  return getUserDepartments(user).length > 0 ? 'DEPARTMENT' : 'OWN';
}

/**
 * Kiểm tra xem người dùng có quyền toàn quyền (Global Scope - ví dụ Admin) hay không.
 */
export function isGlobalAdmin(user: UserWithPermissions | null | undefined): boolean {
  if (!user || user.isActive === false || user.accessBlocked) return false;
  if (user.customRole?.isActive !== false && (user.role === 'ADMIN' || user.role === 'SUPER_ADMIN')) return true;
  const perms = extractEffectivePermissions(user);
  return perms.has('*') || perms.has('ALL') || ALL_PERMISSION_CODES.every((permission) => perms.has(permission));
}

/**
 * Kiểm tra xem user có mã quyền yêu cầu hay không (hỗ trợ wildcard '*', 'ALL', '{module}:*').
 */
export function hasPermission(user: UserWithPermissions | null | undefined, requiredPermission: string): boolean {
  if (!user || user.isActive === false || user.accessBlocked) return false;
  if (user.customRole?.isActive !== false && (user.role === 'ADMIN' || user.role === 'SUPER_ADMIN')) return true;

  const effectivePerms = extractEffectivePermissions(user);

  // 1. Direct match
  if (effectivePerms.has(requiredPermission)) return true;

  // 2. Global wildcard
  if (effectivePerms.has('*') || effectivePerms.has('ALL')) return true;

  // 3. Module-level wildcard, e.g. "requests:*" matches "requests:approve"
  const [moduleName] = requiredPermission.split(':');
  if (effectivePerms.has(`${moduleName}:*`) || effectivePerms.has(`${moduleName}:ALL`)) return true;

  return false;
}

/**
 * Kiểm tra xem Quản lý có thẩm quyền duyệt sự cố của một bộ phận cụ thể hay không:
 * - Admin / Global manager: Duyệt được tất cả các bộ phận.
 * - Quản lý phân xưởng: Phải có quyền `requests:approve` VÀ bộ phận của quản lý phải khớp với bộ phận sự cố.
 */
export function canManageDepartmentRequest(
  actor: UserWithPermissions | null | undefined,
  requestDepartment: string | null | undefined,
  requiredPermission: string = 'requests:approve',
  fallbackDepartment?: string | null
): { allowed: boolean; reason?: string } {
  if (!actor) {
    return { allowed: false, reason: 'Không xác định được danh tính người dùng.' };
  }

  if (!hasPermission(actor, requiredPermission)) {
    return { allowed: false, reason: `Bạn không có quyền thực hiện thao tác này (${requiredPermission}).` };
  }

  // Toàn quyền duyệt mọi bộ phận nếu là Global Admin
  if (isGlobalAdmin(actor)) {
    return { allowed: true };
  }

  // Lấy toàn bộ danh sách bộ phận mà Quản lý phụ trách (gồm bộ phận gốc + bộ phận kiêm nhiệm từ HRM)
  const actorDepts = getUserDepartments(actor);
  if (actorDepts.length === 0) {
    return { allowed: false, reason: 'Tài khoản của bạn chưa được gán bộ phận công tác nên không thể duyệt sự cố phân xưởng.' };
  }

  const candidateRequestDepts = [requestDepartment, fallbackDepartment]
    .flatMap((d) => parseDepartmentList(d))
    .filter(Boolean);

  if (candidateRequestDepts.length > 0) {
    const actorDeptSet = new Set(actorDepts.map((d) => d.toLowerCase()));
    const hasMatch = candidateRequestDepts.some((d) => actorDeptSet.has(d.toLowerCase()));
    if (!hasMatch) {
      return {
        allowed: false,
        reason: `Bạn là Quản lý bộ phận [${actorDepts.join(', ')}], không có thẩm quyền phê duyệt sự cố thuộc bộ phận [${requestDepartment || fallbackDepartment}].`,
      };
    }
  }

  return { allowed: true };
}

/** The same expansion is returned by /auth/me and enforced by every permission guard. */
export function effectivePermissionCodes(user: UserWithPermissions | null | undefined): string[] {
  const permissions = extractEffectivePermissions(user);
  if (permissions.has('*') || permissions.has('ALL')) return ['ALL', ...ALL_PERMISSION_CODES];
  return ALL_PERMISSION_CODES.filter(code => hasPermission(user, code));
}
