export interface RoutePolicy {
  any?: readonly string[];
  authenticated?: boolean;
  public?: boolean;
  machine?: 'evn';
  scope?: 'equipment' | 'request' | 'workOrder' | 'schedule' | 'fabrication' | 'feedback';
}

/** Explicit route inventory. A new route is denied until it has a reviewed policy. */
export const ROUTE_POLICIES: Record<string, RoutePolicy> = {};
function routes(controller: string, entries: Record<string, RoutePolicy | string | string[]>) {
  for (const [handlers, value] of Object.entries(entries)) {
    const policy = typeof value === 'string' ? { any: [value] } : Array.isArray(value) ? { any: value } : value;
    for (const handler of handlers.split(' ')) ROUTE_POLICIES[`${controller}.${handler}`] = policy;
  }
}
const session = { authenticated: true };
const publicRoute = { public: true };
const equipmentRead = ['equipment:view', 'requests:create', 'work_orders:create', 'maintenance_orders:create', 'schedules:view', 'operation_logs:view', 'operation_logs:create'];
const lookup = { authenticated: true };
routes('AuthController', { 'login refresh logout adoptSession getSession': publicRoute, getMe: session });
routes('HealthController', { check: publicRoute });
routes('WellKnownController', { 'getDiscovery getProtectedResource': publicRoute });
routes('McpController', {
  'getHealth getOAuthDiscovery registerClient handleAuthorize handleAuthorizeSubmit exchangeToken': publicRoute,
  'handlePostRoot handlePostSse handleSseRoot handleSse handleMessages': session,
});
routes('AnalyticsController', {
  'getDashboardSummary getKpiSummary getIncidentResponseKpi': ['dashboard:view', 'reports:view'],
  getOperationLogsReport: ['reports:view', 'operation_logs:view'],
});
// Entity-specific permissions/ownership are additionally enforced inside AttachmentsService.
routes('AttachmentsController', { 'uploadFile getAttachments downloadFile viewFile deleteFile': session });
routes('EquipmentController', {
  'findAll findOne getSpareParts': equipmentRead, 'getDepartments lookup': lookup,
  syncStatuses: 'settings:system', 'update addSparePart removeSparePart importFunctionalUnits': 'equipment:edit', 'create importBulk': 'equipment:create', remove: 'equipment:delete',
});
routes('EquipmentParametersController', {
  getParameters: equipmentRead, 'createParameter bulkAssign sync batchUpdate updateParameter deleteParameter': 'equipment:edit', reorder: 'equipment:reorder_parameters',
});
routes('EquipmentTechnicalSpecsController', { getSpecs: equipmentRead, 'createSpec bulkAssign sync batchUpdate updateSpec deleteSpec': 'equipment:edit' });
routes('FunctionalUnitsController', { getByEquipment: equipmentRead, 'createForEquipment createBatchForEquipment updateForEquipment cloneFromEquipment deleteForEquipment': 'equipment:edit' });
routes('FunctionalUnitLibraryController', { getLibrary: lookup, 'createLibraryItem updateLibraryItem deleteLibraryItem': 'equipment:edit' });
routes('EquipmentOeeRecordsController', { 'getShiftContext getRecordsByEquipment': 'operation_logs:view', submitOeeRecord: 'operation_logs:create', updateOeeConfig: 'equipment:edit' });
routes('GlobalOeeRecordsController', { 'getAllRecords getOeeAnalyticsSummary': 'operation_logs:view', voidRecord: 'operation_logs:void' });
routes('OperationLogsController', { getLogs: 'operation_logs:view', submitLogs: 'operation_logs:create', voidSession: 'operation_logs:void' });
routes('GlobalOperationLogsController', { getAllLogs: 'operation_logs:view' });
routes('RequestsController', {
  'findAll findOne getHistory': 'requests:view', create: 'requests:create', update: 'requests:edit', delete: 'requests:delete',
  approve: 'requests:approve', 'reject returnRequest': 'requests:reject', resubmitRequest: ['requests:create', 'requests:edit'],
  cancelRequest: ['requests:create', 'requests:cancel'],
});
routes('WorkOrdersController', {
  'findByEquipmentQr getExecutionLogs findAll findOne getWorkOrderTransactions getActiveSession getSessions': 'work_orders:view',
  create: 'work_orders:create', 'assign assignExecutor': 'work_orders:assign',
  'createExecutionLog start startWithAssessment pause resume complete startSession stopSession': 'work_orders:execute',
  'updateStatus escalate classify': 'work_orders:edit',
  'submitHandover': ['work_orders:execute', 'work_orders:edit'],
  'acceptHandover rejectHandover verify close': 'work_orders:close',
  'qaVerify qaReject': 'work_orders:qa_verify',
  cancel: 'work_orders:cancel', addItem: ['inventory:out', 'work_orders:edit'], materialReturn: 'inventory:in', remove: 'work_orders:delete',
});
routes('MaintenanceOrdersController', {
  'findByEquipmentQr getExecutionLogs findAll findOne getTransactions getActiveSession getSessions': 'maintenance_orders:view',
  create: 'maintenance_orders:create', assign: 'maintenance_orders:assign',
  'createExecutionLog start pause resume complete startSession stopSession': 'maintenance_orders:execute',
  update: 'maintenance_orders:edit',
  submitHandover: ['maintenance_orders:execute', 'maintenance_orders:edit'],
  'acceptHandover rejectHandover verify close': 'maintenance_orders:close',
  'qaVerify qaReject': 'maintenance_orders:qa_verify',
  cancel: 'maintenance_orders:cancel', addItem: ['inventory:out', 'maintenance_orders:edit'], materialReturn: 'inventory:in', remove: 'maintenance_orders:delete',
});
routes('SchedulesController', {
  'findAll findOne getHistory': 'schedules:view', create: 'schedules:create', 'update complete generateWorkOrder': 'schedules:edit', processDueSchedules: 'settings:system',
  'activate pause': 'schedules:pause_resume', cancel: 'schedules:cancel', remove: 'schedules:delete',
});
routes('CalibrationController', {
  'getSummary findAll findOne': 'calibration:view',
  'create importBulk': 'calibration:create',
  'update batchSend scanDue': 'calibration:edit',
  'createRecord updateRecord batchRecord': 'calibration:record',
  'remove deleteRecord': 'calibration:delete',
});
routes('ProcurementIntegrationController', {
  handleRequestWebhook: publicRoute,
});
routes('ProcurementController', {
  getConfig: lookup,
  'getSummary findAll findOne': 'procurement:view',
  'syncFromRequest updateCase': 'procurement:manage',
  handoverCase: 'procurement:handover',
  'requestAdvance requestPayment': 'procurement:finance',
});
routes('FabricationController', {
  'getStats findAll findOne getHistory getProgressLogs getActiveSession getWorkSessions': 'fabrication:view', create: 'fabrication:create',
  'createProgressLog deleteProgressLog startSession stopSession': 'fabrication:edit', update: ['fabrication:edit', 'fabrication:assign', 'fabrication:close'], remove: 'fabrication:delete',
});
routes('InventoryController', {
  'getInventoryReport findAllReceipts findReceiptOne getAllTransactions findAll findOne getItemTransactions': 'inventory:view', create: 'inventory:create', update: 'inventory:edit',
  createReceipt: 'inventory:in', directIssue: 'inventory:out', 'adjustStock adjustIn adjustOut': 'inventory:adjust', remove: 'inventory:delete',
});
routes('ChecklistTemplatesController', { 'findAll findOne': ['checklists:view', 'schedules:view'], create: 'checklists:create', 'update remove addItems removeItem reorderItems': 'checklists:edit' });
routes('ChecklistExecutionsController', {
  'createExecution createForMaintenanceOrder': 'checklists:create',
  'getExecutions getForMaintenanceOrder getExecutionById': 'checklists:view',
  updateItem: 'checklists:execute',
  completeExecution: 'checklists:approve',
  cancelExecution: 'checklists:edit',
});
routes('ChecklistLibraryController', { findAll: ['checklists:view', 'schedules:view'], 'create update remove': 'checklists:edit' });
routes('FeedbacksController', { create: 'feedbacks:create', 'findAll findOne': 'feedbacks:view', update: 'feedbacks:reply', remove: 'feedbacks:delete' });
routes('RolesController', { 'findAll findOne create update delete': 'settings:roles' });
for (const controller of ['EquipmentCategoryController', 'LocationController', 'ProductionLineController']) {
  routes(controller, { 'findAll findOne': lookup, 'create update remove': 'settings:system' });
}
routes('SystemSettingController', { 'findAll findOne': 'settings:view', update: 'settings:system' });
routes('StandardParametersController', { findAll: lookup, 'create update remove': 'settings:system' });
routes('StandardTechnicalSpecsController', { 'findAll findOne': lookup, 'create update remove': 'settings:system' });
routes('UsersController', {
  'previewMerge confirmMerge getMergeHistory getMergeAudit': 'settings:merge_users',
  'syncHrmUsers identityAudit cleanDuplicates createUser updateUser deleteUser updateTechnicalProfile': 'settings:users',
  'getUsers getAssignees getDepartments getUserById': lookup, updateAvailability: ['settings:users', 'work_orders:assign', 'maintenance_orders:assign'],
  updateRole: 'settings:roles', updateCustomPermissions: 'settings:user_perms',
});
routes('NotificationsController', { 'getNotifications markAsRead': session });
routes('UserConnectionsController', { getConnections: 'settings:view', forceDisconnect: 'settings:users' });
routes('MailController', { 'getStatus verifySmtp getConfig updateConfig getUsers updateUserPreference bulkUpdateUserPreferences testSend': 'settings:system' });
routes('UtilitiesController', {
  'getPoints getPointByIdOrCode getPeriodBaselines getReadings getStatusLogs getAnalytics getCumulativeReport getTrendMatrixReport': 'utilities:view',
  'getOperationScheduleConfig getOperationSchedule getOperationScheduleLogs previewOperationScheduleOnDuty getOperationScheduleMappings getOperationScheduleAnomalies': ['utilities:view', 'settings:view', 'settings:system'],
  checkOperationScheduleAction: ['utilities:status_toggle', 'utilities:view', 'settings:system'],
  'createPoint updatePoint updateOperationScheduleConfig syncOperationSchedule testSendOperationSchedule saveOperationScheduleMappings': ['utilities:manage_points', 'settings:system'],
  'batchSetBaselines setBaselineReading batchSetPeriodBaselines': 'utilities:baseline',
  deletePoint: 'utilities:delete_point', recordReading: 'utilities:record', updateReading: 'utilities:edit_reading',
  voidReading: 'utilities:void_reading', recalculateReadings: 'utilities:recalculate', recordSystemStatus: 'utilities:status_toggle',
  syncEvnReadings: { any: ['utilities:record'], machine: 'evn' },
});

export function getRoutePolicy(controller: string, handler: string): RoutePolicy | undefined {
  return ROUTE_POLICIES[`${controller}.${handler}`];
}
export const AUTHENTICATED_REQUEST = Symbol('qltb.authenticated');
