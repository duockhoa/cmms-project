import { api } from '../api';

export const analyticsApi = {
  getDashboard: api.getDashboard,
  getKpis: api.getKpis,
  getIncidentResponseKpiReport: api.getIncidentResponseKpiReport,
};

export const equipmentApi = {
  getEquipment: api.getEquipment,
  getEquipmentLookup: api.getEquipmentLookup,
  getEquipmentById: api.getEquipmentById,
  createEquipment: api.createEquipment,
  importEquipment: api.importEquipment,
  updateEquipment: api.updateEquipment,
  deleteEquipment: api.deleteEquipment,
  getEquipmentDepartments: api.getEquipmentDepartments,
  getEquipmentSpareParts: api.getEquipmentSpareParts,
  addEquipmentSparePart: api.addEquipmentSparePart,
  deleteEquipmentSparePart: api.deleteEquipmentSparePart,
  getFunctionalUnitLibrary: api.getFunctionalUnitLibrary,
  createFunctionalUnitLibraryItem: api.createFunctionalUnitLibraryItem,
  updateFunctionalUnitLibraryItem: api.updateFunctionalUnitLibraryItem,
  deleteFunctionalUnitLibraryItem: api.deleteFunctionalUnitLibraryItem,
  getEquipmentFunctionalUnits: api.getEquipmentFunctionalUnits,
  createEquipmentFunctionalUnit: api.createEquipmentFunctionalUnit,
  createBatchEquipmentFunctionalUnits: api.createBatchEquipmentFunctionalUnits,
  updateEquipmentFunctionalUnit: api.updateEquipmentFunctionalUnit,
  deleteEquipmentFunctionalUnit: api.deleteEquipmentFunctionalUnit,
  cloneEquipmentFunctionalUnits: api.cloneEquipmentFunctionalUnits,
  importFunctionalUnitsByEquipment: api.importFunctionalUnitsByEquipment,
};

export const requestsApi = {
  getRequests: api.getRequests,
  getRequestById: api.getRequestById,
  createRequest: api.createRequest,
  updateRequest: api.updateRequest,
  deleteRequest: api.deleteRequest,
  approveRequest: api.approveRequest,
  rejectRequest: api.rejectRequest,
  returnRequest: api.returnRequest,
  resubmitRequest: api.resubmitRequest,
  cancelRequest: api.cancelRequest,
  getRequestHistory: api.getRequestHistory,
};

export const workOrdersApi = {
  getWorkOrders: api.getWorkOrders,
  getWorkOrderById: api.getWorkOrderById,
  getWorkOrdersByEquipmentQr: api.getWorkOrdersByEquipmentQr,
  getWorkOrderRepairLogs: api.getWorkOrderRepairLogs,
  createWorkOrderRepairLog: api.createWorkOrderRepairLog,
  createWorkOrder: api.createWorkOrder,
  updateWorkOrderStatus: api.updateWorkOrderStatus,
  escalateWorkOrder: api.escalateWorkOrder,
  classifyWorkOrder: api.classifyWorkOrder,
  assignExecutor: api.assignExecutor,
  submitHandover: api.submitHandover,
  acceptHandover: api.acceptHandover,
  rejectHandover: api.rejectHandover,
  qaVerifyWorkOrder: api.qaVerifyWorkOrder,
  qaRejectWorkOrder: api.qaRejectWorkOrder,
  getWorkOrderActiveSession: api.getWorkOrderActiveSession,
  startWorkOrderWithAssessment: api.startWorkOrderWithAssessment,
  startWorkOrderSession: api.startWorkOrderSession,
  stopWorkOrderSession: api.stopWorkOrderSession,
  getWorkOrderSessions: api.getWorkOrderSessions,
  addWorkOrderItem: api.addWorkOrderItem,
  deleteWorkOrder: api.deleteWorkOrder,
  cancelWorkOrder: api.cancelWorkOrder,
};

export const notificationsApi = {
  getNotifications: api.getNotifications,
  markNotificationRead: api.markNotificationRead,
};

export const fabricationApi = {
  getFabricationOrders: api.getFabricationOrders,
  getFabricationStats: api.getFabricationStats,
  getFabricationOrderById: api.getFabricationOrderById,
  createFabricationOrder: api.createFabricationOrder,
  updateFabricationOrder: api.updateFabricationOrder,
  deleteFabricationOrder: api.deleteFabricationOrder,
  getFabricationHistory: api.getFabricationHistory,
  getFabricationProgressLogs: api.getFabricationProgressLogs,
  createFabricationProgressLog: api.createFabricationProgressLog,
  deleteFabricationProgressLog: api.deleteFabricationProgressLog,
  getFabricationActiveSession: api.getFabricationActiveSession,
  startFabricationSession: api.startFabricationSession,
  stopFabricationSession: api.stopFabricationSession,
  getFabricationSessions: api.getFabricationSessions,
};

export const oeeApi = {
  getOeeShiftContext: api.getOeeShiftContext,
  getEquipmentOeeRecords: api.getEquipmentOeeRecords,
  submitEquipmentOeeRecord: api.submitEquipmentOeeRecord,
  updateEquipmentOeeConfig: api.updateEquipmentOeeConfig,
  getAllOeeRecords: api.getAllOeeRecords,
  getOeeAnalytics: api.getOeeAnalytics,
  voidOeeRecord: api.voidOeeRecord,
};
