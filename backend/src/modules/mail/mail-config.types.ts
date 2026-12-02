export type MailEventCategory =
  | 'REQUEST'
  | 'WORK_ORDER'
  | 'FABRICATION'
  | 'SCHEDULE'
  | 'INVENTORY';

export type MailEventKey =
  | 'REQUEST_CREATED'
  | 'REQUEST_APPROVED'
  | 'REQUEST_REJECTED'
  | 'REQUEST_RETURNED'
  | 'WO_ASSIGNED'
  | 'WO_HANDOVER_SUBMIT'
  | 'WO_HANDOVER_ACCEPT'
  | 'WO_HANDOVER_REJECT'
  | 'WO_QA_VERIFY'
  | 'WO_QA_REJECT'
  | 'WO_ESCALATE'
  | 'WO_CLOSED'
  | 'FABRICATION_ASSIGNED'
  | 'FABRICATION_COMPLETED'
  | 'FABRICATION_REWORK'
  | 'FABRICATION_CLOSED'
  | 'SCHEDULE_WO_GENERATED'
  | 'INVENTORY_LOW_STOCK';

export type AdminDeliveryMode = 'cc' | 'bcc' | 'to';

export interface MailEventDefinition {
  key: MailEventKey;
  category: MailEventCategory;
  label: string;
  description: string;
  defaultDynamicTarget: string;
}

export interface MailCategoryDefinition {
  key: MailEventCategory;
  label: string;
  description: string;
}

export const MAIL_CATEGORIES: MailCategoryDefinition[] = [
  {
    key: 'REQUEST',
    label: 'Báo cáo sự cố & Yêu cầu',
    description: 'Báo sự cố mới, phê duyệt, từ chối và yêu cầu bổ sung thông tin',
  },
  {
    key: 'WORK_ORDER',
    label: 'Phiếu bảo trì (Work Orders)',
    description: 'Phân công KTV, bàn giao nghiệm thu xưởng, thẩm định QA, chuyển hỗ trợ Cơ điện và đóng phiếu',
  },
  {
    key: 'FABRICATION',
    label: 'Gia công & Chế tạo',
    description: 'Phân công/điều chuyển KTV gia công, hoàn thành, yêu cầu làm lại và nghiệm thu bàn giao',
  },
  {
    key: 'SCHEDULE',
    label: 'Bảo trì định kỳ (PM)',
    description: 'Tự động sinh phiếu bảo trì định kỳ đến hạn',
  },
  {
    key: 'INVENTORY',
    label: 'Kho vật tư & Phụ tùng',
    description: 'Cảnh báo vật tư chạm hoặc dưới ngưỡng tồn kho tối thiểu',
  },
];

export const MAIL_EVENT_CATALOG: MailEventDefinition[] = [
  // 1. Requests
  {
    key: 'REQUEST_CREATED',
    category: 'REQUEST',
    label: 'Báo sự cố thiết bị mới',
    description: 'Gửi khi có yêu cầu báo hỏng/sự cố mới từ phân xưởng.',
    defaultDynamicTarget: 'KTV phụ trách khu vực & Quản lý phân xưởng',
  },
  {
    key: 'REQUEST_APPROVED',
    category: 'REQUEST',
    label: 'Phê duyệt yêu cầu sự cố',
    description: 'Gửi khi sự cố được duyệt chuyển bộ phận kỹ thuật hoặc phân công KTV, kèm xác nhận cho người báo cáo.',
    defaultDynamicTarget: 'Bộ phận kỹ thuật / KTV được giao & Người báo sự cố',
  },
  {
    key: 'REQUEST_REJECTED',
    category: 'REQUEST',
    label: 'Từ chối yêu cầu sự cố',
    description: 'Gửi khi quản lý từ chối yêu cầu báo sự cố.',
    defaultDynamicTarget: 'Người báo cáo sự cố',
  },
  {
    key: 'REQUEST_RETURNED',
    category: 'REQUEST',
    label: 'Trả lại bổ sung thông tin',
    description: 'Gửi khi quản lý yêu cầu bổ sung, làm rõ thông tin sự cố.',
    defaultDynamicTarget: 'Người báo cáo sự cố',
  },

  // 2. Work Orders
  {
    key: 'WO_ASSIGNED',
    category: 'WORK_ORDER',
    label: 'Phân công phiếu bảo trì',
    description: 'Gửi khi phân công hoặc điều chuyển KTV / người phối hợp xử lý phiếu bảo trì.',
    defaultDynamicTarget: 'Tất cả KTV & người phối hợp được phân công',
  },
  {
    key: 'WO_HANDOVER_SUBMIT',
    category: 'WORK_ORDER',
    label: 'Đề nghị nghiệm thu bàn giao',
    description: 'Gửi khi KTV hoàn thành sửa chữa và đề nghị phân xưởng nghiệm thu chạy thử.',
    defaultDynamicTarget: 'Quản lý phân xưởng & Người báo sự cố',
  },
  {
    key: 'WO_HANDOVER_ACCEPT',
    category: 'WORK_ORDER',
    label: 'Chờ QA thẩm định GMP',
    description: 'Gửi khi phân xưởng nghiệm thu đạt và chuyển hồ sơ sang phòng QA.',
    defaultDynamicTarget: 'Nhân sự phòng QA / Đảm bảo chất lượng',
  },
  {
    key: 'WO_HANDOVER_REJECT',
    category: 'WORK_ORDER',
    label: 'Nghiệm thu xưởng không đạt',
    description: 'Gửi khi phân xưởng từ chối bàn giao và yêu cầu KTV xử lý lại.',
    defaultDynamicTarget: 'Tất cả KTV phụ trách phiếu bảo trì',
  },
  {
    key: 'WO_QA_VERIFY',
    category: 'WORK_ORDER',
    label: 'QA thẩm định đạt chuẩn',
    description: 'Gửi khi QA xác nhận đạt tiêu chuẩn GMP và cấp phép bàn giao sản xuất.',
    defaultDynamicTarget: 'KTV thực hiện, Quản lý phân xưởng & Người báo sự cố',
  },
  {
    key: 'WO_QA_REJECT',
    category: 'WORK_ORDER',
    label: 'QA từ chối / yêu cầu khắc phục',
    description: 'Gửi khi QA không đồng ý nghiệm thu và yêu cầu khắc phục lại.',
    defaultDynamicTarget: 'Tất cả KTV phụ trách phiếu bảo trì',
  },
  {
    key: 'WO_ESCALATE',
    category: 'WORK_ORDER',
    label: 'Chuyển hỗ trợ kỹ thuật Cơ điện',
    description: 'Gửi khi phân xưởng không tự xử lý được và chuyển yêu cầu hỗ trợ đến Tổ Cơ điện.',
    defaultDynamicTarget: 'Quản lý Tổ Cơ điện',
  },
  {
    key: 'WO_CLOSED',
    category: 'WORK_ORDER',
    label: 'Đóng hồ sơ phiếu bảo trì',
    description: 'Gửi khi phiếu bảo trì hoàn tất toàn bộ chu trình và được đóng lưu trữ.',
    defaultDynamicTarget: 'KTV thực hiện & Người báo sự cố',
  },

  // 3. Fabrication
  {
    key: 'FABRICATION_ASSIGNED',
    category: 'FABRICATION',
    label: 'Phân công gia công / chế tạo',
    description: 'Gửi khi tạo mới phân công hoặc điều chuyển KTV phụ trách công việc gia công.',
    defaultDynamicTarget: 'KTV phụ trách & người hỗ trợ phối hợp',
  },
  {
    key: 'FABRICATION_COMPLETED',
    category: 'FABRICATION',
    label: 'Hoàn thành gia công chờ nghiệm thu',
    description: 'Gửi khi KTV hoàn thành gia công và đề nghị kiểm tra nghiệm thu.',
    defaultDynamicTarget: 'Quản lý xưởng tiếp nhận & Người tạo yêu cầu',
  },
  {
    key: 'FABRICATION_REWORK',
    category: 'FABRICATION',
    label: 'Nghiệm thu gia công không đạt',
    description: 'Gửi khi sản phẩm gia công chưa đạt yêu cầu và cần làm lại.',
    defaultDynamicTarget: 'KTV phụ trách gia công',
  },
  {
    key: 'FABRICATION_CLOSED',
    category: 'FABRICATION',
    label: 'Nghiệm thu gia công đạt & bàn giao',
    description: 'Gửi khi sản phẩm gia công được nghiệm thu đạt chuẩn và đóng phiếu.',
    defaultDynamicTarget: 'KTV phụ trách & Người tạo yêu cầu',
  },

  // 4. Schedules
  {
    key: 'SCHEDULE_WO_GENERATED',
    category: 'SCHEDULE',
    label: 'Sinh phiếu bảo trì định kỳ đến hạn',
    description: 'Gửi khi hệ thống tự động tạo phiếu bảo trì từ kế hoạch định kỳ.',
    defaultDynamicTarget: 'KTV được gán trong kế hoạch bảo trì',
  },

  // 5. Inventory
  {
    key: 'INVENTORY_LOW_STOCK',
    category: 'INVENTORY',
    label: 'Cảnh báo tồn kho dưới ngưỡng',
    description: 'Gửi khi vật tư, phụ tùng giảm xuống mức hoặc dưới định mức tối thiểu.',
    defaultDynamicTarget: 'Nhân sự/Quản lý bộ phận Kho, Vật tư & Cơ điện',
  },
];

export const MAIL_EVENT_CATEGORY_MAP: Record<MailEventKey, MailEventCategory> = MAIL_EVENT_CATALOG.reduce(
  (acc, item) => {
    acc[item.key] = item.category;
    return acc;
  },
  {} as Record<MailEventKey, MailEventCategory>,
);

export interface MailEventRule {
  enabled: boolean;
  useDynamicRecipients: boolean;
  includeAdmins: boolean;
  extraUserIds: string[];
  extraEmails: string[];
}

export interface MailSendConfig {
  enabled: boolean;
  simulationMode: boolean;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  fromName: string;
  fromEmail: string;
  replyTo: string;
  subjectPrefix: string;
  appFrontendUrl: string;
  testRedirectEmail: string;
}

export interface MailReceiveConfig {
  includeAdmins: boolean;
  adminDeliveryMode: AdminDeliveryMode;
  globalCcEmails: string[];
  globalBccEmails: string[];
  events: Record<MailEventKey, MailEventRule>;
}

export interface MailConfigData {
  send: MailSendConfig;
  receive: MailReceiveConfig;
}

export interface UserMailPreference {
  enabled: boolean;
  overrideEmail?: string | null;
  disabledCategories?: MailEventCategory[];
}

export interface MailDeliveryResult {
  success: boolean;
  simulated?: boolean;
  skipped?: boolean;
  redirectedTo?: string;
  messageId?: string;
  message: string;
}
