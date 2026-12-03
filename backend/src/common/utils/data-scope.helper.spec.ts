import { ALL_PERMISSION_CODES } from '../constants/permissions.registry';
import { buildRequestScopeWhere, buildWorkOrderScopeWhere } from './data-scope.helper';
import {
  hasPermission,
  isGlobalAdmin,
  resetRbacFallbackConfig,
  resolveDataScope,
  setRbacFallbackConfig,
  UserWithPermissions,
} from './rbac.helper';

const actor = (overrides: Partial<UserWithPermissions> = {}): UserWithPermissions => ({
  id: 'user-1',
  role: 'USER',
  department: 'Production A',
  ...overrides,
});

describe('data scope helpers', () => {
  it('grants global scope to legacy administrators', () => {
    expect(buildRequestScopeWhere(actor({ role: 'ADMIN' }))).toEqual({});
    expect(buildWorkOrderScopeWhere(actor({ role: 'ADMIN' }))).toEqual({});
  });

  it('grants global scope when every registered permission is assigned', () => {
    const fullAccessActor = actor({
      role: 'USER',
      customPermissions: ALL_PERMISSION_CODES,
    });

    expect(isGlobalAdmin(fullAccessActor)).toBe(true);
    expect(buildRequestScopeWhere(fullAccessActor)).toEqual({});
    expect(buildWorkOrderScopeWhere(fullAccessActor)).toEqual({});
  });

  it('fails closed for managers without a department', () => {
    const manager = actor({ role: 'MANAGER', department: null });

    expect(buildRequestScopeWhere(manager)).toEqual({ id: { in: [] } });
    expect(buildWorkOrderScopeWhere(manager)).toEqual({ id: { in: [] } });
  });

  it('uses exact department matching for managers', () => {
    const manager = actor({ role: 'MANAGER', department: 'Warehouse' });

    expect(buildRequestScopeWhere(manager)).toEqual({
      OR: [
        { department: { equals: 'Warehouse' } },
        { equipment: { department: { equals: 'Warehouse' } } },
      ],
    });
  });

  it('includes all managedDepartments for multi-department managers', () => {
    const multiDeptManager = actor({
      role: 'MANAGER',
      department: 'PX1',
      managedDepartments: JSON.stringify(['PX1', 'PX3']),
    });

    expect(buildRequestScopeWhere(multiDeptManager)).toEqual({
      OR: [
        { department: { in: ['PX1', 'PX3'] } },
        { equipment: { department: { in: ['PX1', 'PX3'] } } },
      ],
    });

    expect(buildWorkOrderScopeWhere(multiDeptManager)).toEqual({
      OR: [
        { equipment: { department: { in: ['PX1', 'PX3'] } } },
        { request: { department: { in: ['PX1', 'PX3'] } } },
        { assignedTechnician: { department: { in: ['PX1', 'PX3'] } } },
      ],
    });
  });

  it('limits ordinary users to their own or department records', () => {
    expect(buildRequestScopeWhere(actor())).toEqual({
      OR: [
        { reporterId: 'user-1' },
        { department: { equals: 'Production A' } },
        { equipment: { department: { equals: 'Production A' } } },
      ],
    });
  });

  it('limits technicians to assigned, supported, or unassigned pending work', () => {
    expect(buildWorkOrderScopeWhere(actor({ role: 'TECHNICIAN' }))).toEqual({
      OR: [
        { assignedTechnicianId: 'user-1' },
        { assignedTechnicianIds: { array_contains: 'user-1' } },
        { supporterIds: { array_contains: 'user-1' } },
        { status: 'PENDING', assignedTechnicianId: null },
      ],
    });
  });

  describe('explicit Role.dataScope, User.dataScopeOverride and configurable RBAC fallback', () => {
    afterEach(() => {
      resetRbacFallbackConfig();
    });

    it('grants plant-wide scope to non-admin role configured with dataScope=ALL', () => {
      const qaUser = actor({
        role: 'USER',
        department: 'QA',
        customRole: { id: 'r-qa', name: 'QA', isActive: true, permissions: '["work_orders:view","work_orders:qa_verify"]', dataScope: 'ALL' },
      });
      expect(resolveDataScope(qaUser)).toBe('ALL');
      expect(buildRequestScopeWhere(qaUser)).toEqual({});
      expect(buildWorkOrderScopeWhere(qaUser)).toEqual({});
    });

    it('lets user.dataScopeOverride take precedence over customRole.dataScope', () => {
      const overridden = actor({
        role: 'USER',
        department: 'PX2',
        dataScopeOverride: 'OWN',
        customRole: { id: 'r-all', name: 'Planner', isActive: true, permissions: '["requests:view"]', dataScope: 'ALL' },
      });
      expect(resolveDataScope(overridden)).toBe('OWN');
      expect(buildRequestScopeWhere(overridden)).toEqual({ reporterId: 'user-1' });
    });

    it('applies configured default unassigned role and can disable legacy role fallback', () => {
      const legacyTech = actor({ role: 'TECHNICIAN' });
      expect(hasPermission(legacyTech, 'work_orders:execute')).toBe(true);

      setRbacFallbackConfig({ legacyRoleFallbackEnabled: false, defaultRolePermissions: [], defaultRoleDataScope: null });
      expect(hasPermission(legacyTech, 'work_orders:execute')).toBe(false);

      setRbacFallbackConfig({
        legacyRoleFallbackEnabled: false,
        defaultRolePermissions: ['equipment:view', 'requests:create'],
        defaultRoleDataScope: 'DEPARTMENT',
      });
      expect(hasPermission(legacyTech, 'equipment:view')).toBe(true);
      expect(hasPermission(legacyTech, 'work_orders:execute')).toBe(false);
      expect(resolveDataScope(legacyTech)).toBe('DEPARTMENT');
    });
  });
});