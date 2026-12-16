export interface PermissionDefinition {
  code: string;
  name: string;
  description: string;
}

export interface ModulePermissions {
  id: string;
  name: string;
  permissions: PermissionDefinition[];
}

export const PERMISSIONS_REGISTRY: ModulePermissions[] = [
  {
    id: 'dashboard',
    name: 'Tổng quan (Dashboard)',
    permissions: [
      {
        code: 'dashboard:view',
        name: 'Xem Bảng điều khiển (Tổng quan)',
        description: 'Xem các chỉ số KPI, sự cố khẩn cấp và biểu đồ thống kê bảo trì',
      },
    ],
  },
  {
    id: 'utilities',
    name: 'Điện, Nước & Tiện ích',
    permissions: [
      {
        code: 'utilities:view',
        name: 'Xem giám sát & sổ ghi',
        description: 'Xem dashboard giám sát phụ trợ, sổ ghi chỉ số điện nước và báo cáo xu hướng',
      },
      {
        code: 'utilities:record',
        name: 'Ghi nhận chỉ số mới',
        description: 'Nhập chỉ số điện năng, nước sạch định kỳ theo ca',
      },
      {
        code: 'utilities:edit_reading',
        name: 'Chỉnh sửa bản ghi chỉ số',
        description: 'Chỉnh sửa chỉ số mới, chỉ số trước, thời gian ghi, ca và ghi chú của bản ghi đã ghi',
      },
      {
        code: 'utilities:void_reading',
        name: 'Hủy bản ghi chỉ số sai',
        description: 'Đánh dấu hủy sai cho bản ghi ghi nhầm (Audit trail)',
      },
      {
        code: 'utilities:recalculate',
        name: 'Chuẩn hóa & tính lại sản lượng',
        description: 'Thực hiện chuẩn hóa lại toàn bộ chuỗi số liệu lịch sử của các đồng hồ',
      },
      {
        code: 'utilities:manage_points',
        name: 'Cấu hình điểm đo & hệ thống',
        description: 'Thêm, sửa thông tin điểm đo, hệ số nhân TI/TU và cấu hình đồng hồ',
      },
      {
        code: 'utilities:delete_point',
        name: 'Xóa điểm đo',
        description: 'Xóa điểm đo hoặc đồng hồ khỏi hệ thống',
      },
      {
        code: 'utilities:baseline',
        name: 'Chốt mốc chỉ số đầu kỳ',
        description: 'Cài đặt và chốt chỉ số mốc đầu kỳ tính toán (tháng/năm)',
      },
      {
        code: 'utilities:status_toggle',
        name: 'Điều khiển hệ thống phụ trợ',
        description: 'Bật/tắt trạng thái và ghi nhận giờ chạy thiết bị phụ trợ (Chiller, RO, Khí nén...)',
      },
      {
        code: 'utilities:export',
        name: 'Xuất dữ liệu tiện ích',
        description: 'Tải file Excel/CSV danh sách ghi chỉ số và báo cáo xu hướng',
      },
    ],
  },
  {
    id: 'equipment',
    name: 'Thiết bị & Máy móc',
    permissions: [
      {
        code: 'equipment:view',
        name: 'Xem danh mục thiết bị',
        description: 'Xem danh sách, thông số kỹ thuật và hồ sơ lý lịch máy móc',
      },
      {
        code: 'equipment:create',
        name: 'Thêm mới thiết bị',
        description: 'Tạo mới hồ sơ máy móc, thiết bị vào hệ thống',
      },
      {
        code: 'equipment:edit',
        name: 'Chỉnh sửa thông tin thiết bị',
        description: 'Cập nhật thông số, hình ảnh, tài liệu và cấu hình thông số máy',
      },
      {
        code: 'equipment:delete',
        name: 'Xóa thiết bị',
        description: 'Xóa hoặc ngừng hoạt động thiết bị',
      },
      {
        code: 'equipment:export',
        name: 'Xuất danh sách thiết bị',
        description: 'Xuất file Excel/CSV danh mục máy móc thiết bị',
      },
      {
        code: 'equipment:qr',
        name: 'In & quét mã QR',
        description: 'In tem mã QR quản lý tài sản và quét tra cứu nhanh',
      },
      {
        code: 'equipment:reorder_parameters',
        name: 'Sắp xếp thứ tự thông số đo',
        description: 'Tùy chỉnh thứ tự hiển thị và nhập liệu các thông số vận hành của thiết bị',
      },
    ],
  },
  {
    id: 'requests',
    name: 'Báo cáo sự cố & Yêu cầu',
    permissions: [
      {
        code: 'requests:view',
        name: 'Xem danh sách yêu cầu sự cố',
        description: 'Xem các phiếu báo hỏng, sự cố máy và đề xuất bảo trì',
      },
      {
        code: 'requests:create',
        name: 'Tạo báo cáo sự cố mới',
        description: 'Gửi báo cáo sự cố bất thường của máy móc thiết bị',
      },
      {
        code: 'requests:edit',
        name: 'Chỉnh sửa yêu cầu sự cố',
        description: 'Cập nhật nội dung mô tả, mức độ ưu tiên của yêu cầu',
      },
      {
        code: 'requests:approve',
        name: 'Duyệt / Tiếp nhận sự cố',
        description: 'Phê duyệt tiếp nhận sự cố và chuyển đổi thành phiếu bảo trì',
      },
      {
        code: 'requests:reject',
        name: 'Từ chối / Trả lại',
        description: 'Từ chối hoặc yêu cầu bổ sung thông tin phiếu sự cố',
      },
      {
        code: 'requests:cancel',
        name: 'Hủy yêu cầu sự cố',
        description: 'Hủy bỏ yêu cầu bảo trì khi không còn nhu cầu',
      },
      {
        code: 'requests:delete',
        name: 'Xóa yêu cầu sự cố',
        description: 'Xóa vĩnh viễn phiếu sự cố khi chưa phát sinh phiếu sửa chữa',
      },
    ],
  },
  {
    id: 'work_orders',
    name: 'Phiếu sửa chữa (Work Orders)',
    permissions: [
      {
        code: 'work_orders:view',
        name: 'Xem phiếu sửa chữa',
        description: 'Xem danh sách, chi tiết tiến độ và nhật ký phiếu sửa chữa',
      },
      {
        code: 'work_orders:create',
        name: 'Tạo phiếu sửa chữa mới',
        description: 'Lập phiếu sửa chữa máy móc sự cố đột xuất',
      },
      {
        code: 'work_orders:edit',
        name: 'Chỉnh sửa phiếu sửa chữa',
        description: 'Cập nhật phương án sửa chữa, vật tư và thông tin phiếu',
      },
      {
        code: 'work_orders:assign',
        name: 'Phân công kỹ thuật viên sửa chữa',
        description: 'Giao việc cho kỹ thuật viên hoặc đội sửa chữa thực hiện',
      },
      {
        code: 'work_orders:execute',
        name: 'Thực hiện sửa chữa & ghi nhật ký',
        description: 'Bắt đầu, ghi nhận nhật ký xử lý, chụp ảnh và hoàn thành công việc sửa chữa',
      },
      {
        code: 'work_orders:close',
        name: 'Nghiệm thu & đóng phiếu sửa chữa',
        description: 'Xác nhận nghiệm thu bàn giao tại xưởng và đóng phiếu sửa chữa',
      },
      {
        code: 'work_orders:qa_verify',
        name: 'QA thẩm định & nghiệm thu GMP (Sửa chữa)',
        description: 'Thẩm định tác động GMP, xác nhận đạt hoặc yêu cầu khắc phục hồ sơ sửa chữa (Phòng QA)',
      },
      {
        code: 'work_orders:cancel',
        name: 'Hủy phiếu sửa chữa',
        description: 'Hủy phiếu sửa chữa không thực hiện',
      },
      {
        code: 'work_orders:delete',
        name: 'Xóa phiếu sửa chữa',
        description: 'Xóa vĩnh viễn phiếu sửa chữa (Dành cho Quản trị viên)',
      },
    ],
  },
  {
    id: 'maintenance_orders',
    name: 'Phiếu bảo trì (Maintenance Orders)',
    permissions: [
      {
        code: 'maintenance_orders:view',
        name: 'Xem phiếu bảo trì',
        description: 'Xem danh sách, chi tiết tiến độ, checklist và nhật ký phiếu bảo trì',
      },
      {
        code: 'maintenance_orders:create',
        name: 'Tạo phiếu bảo trì mới',
        description: 'Lập phiếu bảo trì định kỳ, kiểm tra, hiệu chuẩn hoặc bảo trì đột xuất',
      },
      {
        code: 'maintenance_orders:edit',
        name: 'Chỉnh sửa phiếu bảo trì',
        description: 'Cập nhật thông tin, vật tư và kết quả phiếu bảo trì',
      },
      {
        code: 'maintenance_orders:assign',
        name: 'Phân công kỹ thuật viên bảo trì',
        description: 'Giao việc hoặc đổi kỹ thuật viên phụ trách phiếu bảo trì',
      },
      {
        code: 'maintenance_orders:execute',
        name: 'Thực hiện bảo trì & ghi nhật ký',
        description: 'Bắt đầu, chấm công ca làm, ghi nhận nhật ký và hoàn thành bảo trì',
      },
      {
        code: 'maintenance_orders:close',
        name: 'Nghiệm thu & đóng phiếu bảo trì',
        description: 'Xác nhận nghiệm thu bàn giao tại xưởng và đóng phiếu bảo trì',
      },
      {
        code: 'maintenance_orders:qa_verify',
        name: 'QA thẩm định & nghiệm thu GMP (Bảo trì)',
        description: 'Thẩm định tác động GMP, xác nhận đạt hoặc yêu cầu khắc phục hồ sơ bảo trì (Phòng QA)',
      },
      {
        code: 'maintenance_orders:cancel',
        name: 'Hủy phiếu bảo trì',
        description: 'Hủy phiếu bảo trì không thực hiện',
      },
      {
        code: 'maintenance_orders:delete',
        name: 'Xóa phiếu bảo trì',
        description: 'Xóa vĩnh viễn phiếu bảo trì (Dành cho Quản trị viên)',
      },
    ],
  },
  {
    id: 'fabrication',
    name: 'Gia công & Chế tạo',
    permissions: [
      {
        code: 'fabrication:view',
        name: 'Xem công việc gia công & chế tạo',
        description: 'Xem danh sách và chi tiết các công việc gia công, chế tạo, cải tiến',
      },
      {
        code: 'fabrication:create',
        name: 'Tạo công việc gia công & chế tạo',
        description: 'Tạo công việc gia công, chế tạo mới',
      },
      {
        code: 'fabrication:assign',
        name: 'Phân công / đổi người phụ trách gia công',
        description: 'Phân công hoặc thay đổi kỹ thuật viên phụ trách và người phối hợp thực hiện công việc gia công',
      },
      {
        code: 'fabrication:edit',
        name: 'Cập nhật tiến độ & vật tư',
        description: 'Cập nhật tiến độ, số giờ công và vật tư sử dụng trong quá trình gia công',
      },
      {
        code: 'fabrication:close',
        name: 'Nghiệm thu & đóng công việc',
        description: 'Đánh giá nghiệm thu sản phẩm gia công và đóng phiếu công việc',
      },
      {
        code: 'fabrication:delete',
        name: 'Xóa phiếu gia công chế tạo',
        description: 'Xóa phiếu công việc gia công chế tạo (Dành cho Quản trị viên)',
      },
    ],
  },
  {
    id: 'checklists',
    name: 'Checklist bảo trì',
    permissions: [
      {
        code: 'checklists:view',
        name: 'Xem mẫu & lịch sử checklist',
        description: 'Xem thư viện các mẫu checklist và kết quả kiểm tra định kỳ',
      },
      {
        code: 'checklists:create',
        name: 'Tạo mẫu checklist mới',
        description: 'Thiết lập biểu mẫu kiểm tra định kỳ cho máy móc',
      },
      {
        code: 'checklists:edit',
        name: 'Chỉnh sửa mẫu checklist',
        description: 'Sửa các hạng mục và tiêu chí đánh giá trong checklist',
      },
      {
        code: 'checklists:execute',
        name: 'Thực hiện đi checklist',
        description: 'Tiến hành kiểm tra máy thực tế và đánh dấu Đạt / Không đạt',
      },
      {
        code: 'checklists:approve',
        name: 'Duyệt kết quả checklist',
        description: 'Quản lý phê duyệt kết quả kiểm tra checklist',
      },
    ],
  },
  {
    id: 'operation_logs',
    name: 'Sổ vận hành máy',
    permissions: [
      {
        code: 'operation_logs:view',
        name: 'Xem sổ vận hành máy',
        description: 'Xem các thông số vận hành hàng ngày của máy móc, dây chuyền',
      },
      {
        code: 'operation_logs:create',
        name: 'Ghi nhật ký vận hành ca',
        description: 'Nhập thông số vận hành (áp suất, nhiệt độ, dòng điện...) theo ca',
      },
      {
        code: 'operation_logs:edit',
        name: 'Chỉnh sửa bản ghi vận hành',
        description: 'Sửa các thông số vận hành đã ghi nhận',
      },
      {
        code: 'operation_logs:void',
        name: 'Hủy bản ghi vận hành sai',
        description: 'Đánh dấu hủy bản ghi thông số sai',
      },
      {
        code: 'operation_logs:export',
        name: 'Xuất sổ vận hành',
        description: 'Tải file Excel báo cáo nhật ký vận hành máy',
      },
    ],
  },
  {
    id: 'inventory',
    name: 'Kho & Phụ tùng',
    permissions: [
      {
        code: 'inventory:view',
        name: 'Xem tồn kho phụ tùng',
        description: 'Tra cứu danh mục vật tư, số lượng tồn kho và vị trí kệ',
      },
      {
        code: 'inventory:create',
        name: 'Thêm mới vật tư phụ tùng',
        description: 'Khai báo mã vật tư, phụ tùng thay thế mới',
      },
      {
        code: 'inventory:edit',
        name: 'Chỉnh sửa thông tin phụ tùng',
        description: 'Cập nhật định mức tồn tối thiểu, đơn giá, nhà cung cấp',
      },
      {
        code: 'inventory:in',
        name: 'Nhập kho phụ tùng',
        description: 'Lập và ghi nhận phiếu nhập kho vật tư',
      },
      {
        code: 'inventory:out',
        name: 'Xuất kho cho bảo trì',
        description: 'Lập phiếu xuất kho vật tư phụ tùng phục vụ bảo trì',
      },
      {
        code: 'inventory:adjust',
        name: 'Kiểm kê & điều chỉnh kho',
        description: 'Cân đối và điều chỉnh số lượng tồn kho thực tế',
      },
    ],
  },
  {
    id: 'schedules',
    name: 'Kế hoạch & Lịch bảo trì',
    permissions: [
      {
        code: 'schedules:view',
        name: 'Xem lịch bảo trì định kỳ',
        description: 'Xem lịch bảo trì phòng ngừa (PM) theo ngày, tuần, tháng',
      },
      {
        code: 'schedules:create',
        name: 'Tạo kế hoạch bảo trì mới',
        description: 'Thiết lập chu kỳ bảo trì định kỳ tự động cho thiết bị',
      },
      {
        code: 'schedules:edit',
        name: 'Chỉnh sửa kế hoạch bảo trì',
        description: 'Thay đổi chu kỳ, quy trình bảo dưỡng và thiết bị áp dụng',
      },
      {
        code: 'schedules:pause_resume',
        name: 'Tạm dừng / Kích hoạt lại',
        description: 'Bật/tắt tự động tạo phiếu bảo trì định kỳ',
      },
    ],
  },
  {
    id: 'calibration',
    name: 'Kiểm định & Hiệu chuẩn',
    permissions: [
      {
        code: 'calibration:view',
        name: 'Xem danh mục kiểm định & hiệu chuẩn',
        description: 'Xem danh sách thiết bị đo lường, lịch đến hạn và phiếu kết quả đối tác',
      },
      {
        code: 'calibration:create',
        name: 'Thêm mới & import thiết bị kiểm định',
        description: 'Thêm mới thiết bị kiểm định/hiệu chuẩn hoặc import danh sách từ Excel/CSV',
      },
      {
        code: 'calibration:edit',
        name: 'Chỉnh sửa & cập nhật trạng thái gửi đối tác',
        description: 'Cập nhật thông tin thiết bị, đánh dấu gửi đi đối tác và kích hoạt rà soát lịch',
      },
      {
        code: 'calibration:record',
        name: 'Ghi nhận kết quả & tải phiếu kiểm định',
        description: 'Nhập ngày hiệu chuẩn, số giấy chứng nhận và đính kèm phiếu kết quả PDF/ảnh',
      },
      {
        code: 'calibration:delete',
        name: 'Xóa thiết bị / bản ghi kiểm định',
        description: 'Xóa mềm thiết bị kiểm định hoặc xóa bản ghi kết quả đã nhập',
      },
      {
        code: 'calibration:export',
        name: 'Xuất danh sách kiểm định & hiệu chuẩn',
        description: 'Xuất file Excel danh mục và lịch kiểm định/hiệu chuẩn thiết bị',
      },
    ],
  },
  {
    id: 'procurement',
    name: 'Mua sắm & Bàn giao Thiết bị',
    permissions: [
      {
        code: 'procurement:view',
        name: 'Xem hồ sơ mua sắm & bàn giao',
        description: 'Xem danh sách PR đã duyệt từ DK Request, tiến độ đặt hàng, giao nhận và thanh toán',
      },
      {
        code: 'procurement:manage',
        name: 'Đồng bộ PR & cập nhật đặt hàng (PO)',
        description: 'Đồng bộ Đề nghị mua từ DK Request, cập nhật nhà cung cấp, số PO và ngày giao hàng',
      },
      {
        code: 'procurement:handover',
        name: 'Nghiệm thu & Bàn giao (sinh Thiết bị / Nhập kho)',
        description: 'Xác nhận nghiệm thu bàn giao, tự động tạo mã Equipment mới hoặc phiếu nhập kho phụ tùng',
      },
      {
        code: 'procurement:finance',
        name: 'Tạo phiếu Tạm ứng / Thanh toán sang DK Request',
        description: 'Đẩy đề nghị Tạm ứng hoặc Thanh toán kèm biên bản nghiệm thu sang hệ thống DK Request',
      },
    ],
  },
  {
    id: 'reports',
    name: 'Báo cáo & Phân tích',
    permissions: [
      {
        code: 'reports:view',
        name: 'Xem báo cáo & phân tích',
        description: 'Xem dashboard tổng hợp, các chỉ số MTBF, MTTR, chi phí và tỷ lệ hoàn thành',
      },
      {
        code: 'reports:export',
        name: 'Xuất báo cáo tổng hợp',
        description: 'Tải các báo cáo phân tích dưới dạng PDF hoặc Excel',
      },
    ],
  },
  {
    id: 'feedbacks',
    name: 'Góp ý & Báo lỗi',
    permissions: [
      {
        code: 'feedbacks:view',
        name: 'Xem danh sách góp ý',
        description: 'Xem các ý kiến phản hồi và báo lỗi từ người dùng',
      },
      {
        code: 'feedbacks:create',
        name: 'Gửi góp ý báo lỗi mới',
        description: 'Gửi ý kiến đóng góp hoặc phản ánh sự cố hệ thống',
      },
      {
        code: 'feedbacks:reply',
        name: 'Phản hồi & xử lý góp ý',
        description: 'Cập nhật trạng thái và phản hồi lại người gửi góp ý',
      },
    ],
  },
  {
    id: 'settings',
    name: 'Cài đặt & Quản trị',
    permissions: [
      {
        code: 'settings:view',
        name: 'Xem cài đặt hệ thống',
        description: 'Xem danh mục cơ sở và cấu hình tham số hệ thống',
      },
      {
        code: 'settings:users',
        name: 'Quản lý tài khoản người dùng',
        description: 'Xem, thêm, sửa, khóa tài khoản và đồng bộ nhân sự',
      },
      {
        code: 'settings:merge_users',
        name: 'Gộp tài khoản thủ công',
        description: 'Xem trước, xác nhận gộp cùng người và tra cứu dấu vết chuyển liên kết',
      },
      {
        code: 'settings:roles',
        name: 'Quản lý Vai trò & Nhóm quyền',
        description: 'Cấu hình các vai trò (Roles) và ma trận phân quyền theo vai trò',
      },
      {
        code: 'settings:user_perms',
        name: 'Cài đặt quyền riêng từng người dùng',
        description: 'Cấp thêm hoặc tùy biến quyền riêng cho từng tài khoản cụ thể',
      },
      {
        code: 'settings:system',
        name: 'Cấu hình tham số hệ thống chung',
        description: 'Thiết lập các ngưỡng cảnh báo và tham số vận hành',
      },
    ],
  },
];

// Explicit destructive actions are separate from editing ordinary fields.
for (const [moduleId, code, name] of [
  ['inventory', 'inventory:delete', 'Xóa vật tư phụ tùng'],
  ['schedules', 'schedules:cancel', 'Hủy kế hoạch bảo trì'],
  ['schedules', 'schedules:delete', 'Xóa kế hoạch bảo trì'],
  ['feedbacks', 'feedbacks:delete', 'Xóa góp ý báo lỗi'],
]) {
  PERMISSIONS_REGISTRY.find(module => module.id === moduleId)?.permissions.push({ code, name, description: name });
}

export const ALL_PERMISSION_CODES: string[] = PERMISSIONS_REGISTRY.flatMap((m) =>
  m.permissions.map((p) => p.code),
);
