import {
  getUserDepartments,
  hasPermission,
  isGlobalAdmin,
  resolveExplicitDataScope,
  UserWithPermissions,
} from '../utils/rbac.helper';

export function equipmentIdentifierWhere(identifier: string) {
  return {
    OR: [
      { id: identifier },
      { code: identifier },
      { oldCode: identifier },
      { accountingCode: identifier },
      { code: identifier.toUpperCase() },
      { oldCode: identifier.toUpperCase() },
    ],
  };
}

export function equipmentScope(actor?: UserWithPermissions | null): any {
  if (!actor || isGlobalAdmin(actor)) {
    return {};
  }

  const explicitScope = resolveExplicitDataScope(actor);
  if (explicitScope === 'ALL') {
    return {};
  }
  if (explicitScope === 'DEPARTMENT' || explicitScope === 'OWN') {
    const departments = getUserDepartments(actor);
    return departments.length
      ? { OR: [{ department: { in: departments } }, { department: null }] }
      : { id: { in: [] } };
  }

  // Legacy fallback when no explicit dataScope is configured on the role/user
  if (actor.role === 'TECHNICIAN' || actor.role === 'MANAGER' || hasPermission(actor, 'equipment:view')) {
    return {};
  }
  const departments = getUserDepartments(actor);
  return departments.length ? { OR: [{ department: { in: departments } }, { department: null }] } : {};
}

export function scheduleScope(actor?: UserWithPermissions | null): any {
  if (!actor || isGlobalAdmin(actor)) return {};
  const explicitScope = resolveExplicitDataScope(actor);
  if (explicitScope === 'ALL') return {};
  if (explicitScope === 'OWN') return { assignedTechnicianId: actor.id };
  return { OR: [{ assignedTechnicianId: actor.id }, { equipment: equipmentScope(actor) }] };
}

export function fabricationScope(actor?: UserWithPermissions | null): any {
  if (!actor || isGlobalAdmin(actor)) return {};
  const explicitScope = resolveExplicitDataScope(actor);
  if (explicitScope === 'ALL') return {};

  const personal = [
    { creatorId: actor.id },
    { assignedTechnicianId: actor.id },
    { supporterIds: { contains: JSON.stringify(actor.id) } },
  ];
  const departments = getUserDepartments(actor);

  if (explicitScope === 'DEPARTMENT') {
    return {
      OR: departments.length
        ? [...personal, { targetDepartment: { in: departments } }, { equipment: { department: { in: departments } } }]
        : personal,
    };
  }
  if (explicitScope === 'OWN') {
    return { OR: personal };
  }

  // Legacy fallback when no explicit dataScope is configured
  return {
    OR:
      actor.role === 'MANAGER' && departments.length
        ? [...personal, { targetDepartment: { in: departments } }, { equipment: { department: { in: departments } } }]
        : personal,
  };
}
