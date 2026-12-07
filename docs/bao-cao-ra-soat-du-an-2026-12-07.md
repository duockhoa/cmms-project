# Báo cáo rà soát tổng thể dự án DK Pharma CMMS

**Ngày rà soát:** 07/12/2026  
**Phiên bản:** `feat/shadcn-ui` tại `5df12579`, bao gồm 37 tệp frontend đã sửa trong workspace.

## 1. Kết luận

**Tạm hoãn phát hành trạng thái hiện tại.** Frontend dừng ở bước biên dịch và lệnh `start:prod` của backend không tìm thấy tệp thực thi. Sau khi gỡ hai lỗi này, việc phát hành còn phụ thuộc vào xác nhận chính sách phiên đăng nhập và phạm vi dữ liệu, cùng một lần diễn tập nâng cấp cơ sở dữ liệu MySQL trên bản sao.

Backend có 20 module và đã triển khai các luồng lõi cho thiết bị, sự cố, sửa chữa, bảo trì, kho và báo cáo. 259/266 ca Jest đạt. Mobile biên dịch TypeScript và đóng gói được JavaScript Android, nhưng có ba sai lệch giữa giao diện và API ảnh hưởng trực tiếp đến thao tác hiện trường. Hai triển khai MCP hiện có các mô hình truy cập và phạm vi dữ liệu khác nhau.

## 2. Phạm vi và kiến trúc

Kiểm kê 652 tệp đang được Git theo dõi trước khi thêm báo cáo, gồm 296 backend, 257 frontend, 63 mobile, 16 MCP độc lập, 19 tài liệu và `.gitignore`. Rà soát mã theo các luồng nghiệp vụ, đối chiếu hợp đồng giữa client và API, kiểm tra cấu hình chạy, lịch sử migration và thực thi các bộ kiểm thử khả dụng với Node.js `22.20.0`.

| Thành phần | Trách nhiệm và hiện trạng |
|---|---|
| Backend | NestJS, Prisma/MySQL, REST `/api/v1`, Swagger và Socket.IO. JWT/HRM, bộ kiểm tra quyền và DTO ở tầng API. [AppModule](../backend/src/app.module.ts#L27), [bootstrap](../backend/src/main.ts#L13) |
| Web | React/Vite, TanStack Query, tải lười theo màn hình, kiểm tra quyền ở router, giao diện shadcn/Radix và drawer responsive. Đợt thay đổi hiện tại tập trung vào yêu cầu, phiếu sửa chữa, bảo trì, checklist và dashboard. [Router](../frontend/src/App.tsx#L16), [Modal](../frontend/src/components/common/Modal.tsx#L32) |
| Mobile | Expo/React Native, đăng nhập HRM qua trình duyệt, token lưu bằng SecureStore, tra cứu thiết bị, xem công việc và quét QR. Có các sai lệch tích hợp nêu ở phần 4. [Màn đăng nhập](../mobileapp/src/app/%28auth%29/login.tsx#L15), [API mobile](../mobileapp/src/services/api.ts#L1) |
| MCP | Module MCP trong NestJS dùng xác thực và bộ lọc theo người dùng. Máy chủ độc lập chạy `stdio` hoặc SSE, yêu cầu quyền quản trị trung tâm và dùng Prisma trực tiếp. [MCP NestJS](../backend/src/modules/mcp/mcp.controller.ts#L30), [MCP độc lập](../mcp-server/src/server.ts#L11) |
| Dữ liệu | Prisma schema MySQL, 19 thư mục migration. Mô hình dữ liệu phân biệt phiếu sửa chữa `WorkOrder` và phiếu bảo trì `MaintenanceOrder`, cùng nhật ký, ca thực hiện và các liên kết kho. [Schema](../backend/prisma/schema.prisma#L1), [MaintenanceOrder](../backend/prisma/schema.prisma#L1308) |

## 3. Kết quả kiểm tra

| Kiểm tra | Kết quả thực đo |
|---|---|
| Backend `npm run build` | Đạt. Tệp thực thi được sinh tại `dist/src/main.js`. |
| Backend `npm run start:prod` | Lỗi `MODULE_NOT_FOUND` do script trỏ đến `dist/main.js`. |
| Backend `npm test -- --coverage` | 36/40 suite đạt, 259/266 ca đạt. Coverage 52,54% statements, 36,02% branches, 45,09% functions và 52,52% lines. Jest báo còn tài nguyên mở sau khi hoàn thành. Tiến trình của lần chạy đã được dừng sau khi thu đủ kết quả. |
| Prisma `validate` | Schema MySQL hợp lệ. Các bộ tích hợp tạo được schema bằng `db push` trên các database test cục bộ. |
| Backend `npm run test:auth:mysql` | Đạt 10/10 trên database MySQL cô lập. Đã kiểm tra migration dành cho phiên, refresh đồng thời qua hai worker, xoay vòng, đăng xuất, thu hồi và dọn phiên. |
| Web `npm run build` | Lỗi TS2322 tại hai nơi dùng `Tabs`. Kiểm tra TypeScript với nội dung 37 tệp ở `HEAD` được nạp thay thế trong bộ nhớ cho 0 lỗi. |
| Web `npm run test:auth` | Đạt 29/29, gồm đổi tài khoản qua nhiều tab, refresh, logout, dữ liệu đến muộn và cách ly cache theo phiên. |
| Web `npm run test:auth:browser` | Thất bại do Vite của test runner thiếu alias `@` và hết thời gian. Thử bổ sung alias trong bộ nhớ bị chặn tiếp ở khâu phân giải dependency của esbuild trong sandbox, nên chưa có kết quả trình duyệt đạt. |
| Mobile `tsc --noEmit` và Expo export Android | TypeScript đạt. Export Android với `--no-bytecode` đạt, Metro đóng gói 1.668 module. Export mặc định dừng do môi trường từ chối quyền chạy `hermesc.exe`, nên bytecode và bản cài đặt Android/iOS chưa được xác minh. |
| MCP độc lập `npm run build` | Đạt TypeScript với dependencies đang có. Chưa thực thi công cụ MCP qua kết nối thực. |
| `git diff --check` | Đạt trên các thay đổi của nhánh làm việc. |

### Bảy ca Jest lỗi

| Suite | Số ca | Kết quả và cách diễn giải |
|---|---:|---|
| Attachments | 3 | Upload PNG hợp lệ và ca nội dung tệp sai định dạng nhận `401` ngay trước bước kiểm tra upload. Ca vượt kích thước gặp `ECONNRESET`. Fixture gửi `x-user-id`, cần đưa request qua xác thực hợp lệ trước khi đánh giá quy tắc upload. [Fixture](../backend/src/modules/attachments/attachments.spec.ts#L57) |
| Equipment | 1 | Ca tạo/sửa/xóa mềm dừng ở request tạo với `401`; fixture cũng dùng `x-user-id`. Cần chạy lại bằng danh tính kỹ thuật viên được cấp quyền. [Fixture](../backend/src/modules/equipment/equipment.spec.ts#L44) |
| Authorization | 2 | Ca chặn thiết bị ngoài bộ phận và ca lọc dữ liệu MCP nhận phạm vi rộng hơn kỳ vọng. Mã có fallback mở rộng khi actor được cấp `equipment:view` và thiếu cấu hình scope. Cần xác nhận quy tắc nghiệp vụ cho `ALL`, `DEPARTMENT`, `OWN` và trường hợp thiếu cấu hình. [Test](../backend/src/common/auth/authorization.spec.ts#L86), [scope](../backend/src/common/auth/resource-scope.ts#L8) |
| JWT identity | 1 | Ca mong chặn request chỉ có cookie với hai phiên khác nhau nhận danh tính hợp lệ. Extractor hiện ưu tiên một alias cookie. Cần thống nhất xử lý phiên mâu thuẫn giữa JWT, web, Socket.IO và MCP. [Test](../backend/src/modules/auth/jwt-identity.spec.ts#L44), [extractor](../backend/src/modules/auth/jwt.strategy.ts#L24) |

Coverage theo dòng của một số service cần ưu tiên kiểm thử thêm gồm checklist execution **4,1%**, MCP **5,8%**, KPI engine **7,3%**, attachments **8,7%**, kho **13,6%**, bảo trì **31,3%** và sửa chữa **38,0%**. Browser session service đạt **92,8%**. Các số đo bao gồm ca thất bại và phản ánh lượng mã đã được thực thi trong lần chạy này.

## 4. Phát hiện và độ ưu tiên

| Mức | Phát hiện và ảnh hưởng | Tiêu chí xử lý |
|---|---|---|
| **P0** | **Web không build.** Chi tiết phiếu bảo trì truyền `tabs`, trong khi component dùng `items`. Màn lịch bảo trì truyền `marginBottom`; kiểu `TabsProps` hỗ trợ `style`. [Chi tiết phiếu](../frontend/src/components/maintenance-orders/MaintenanceOrderDetailView.tsx#L526), [màn lịch](../frontend/src/pages/MaintenancePage.tsx#L31), [TabsProps](../frontend/src/components/common/Tabs.tsx#L16) | Build web thành công và dùng được các tab chi tiết, lịch tháng và lịch sử trên desktop/mobile. |
| **P0** | **Backend không khởi động bằng script production.** Tệp build nằm dưới `dist/src`; script tìm tệp ở `dist`. [Package](../backend/package.json#L8), [tsconfig](../backend/tsconfig.json#L11) | Nối đúng entry point và chạy smoke test `/api/v1/health` từ bản build sạch. |
| **P0** | **Quy trình triển khai database thiếu một chuỗi MySQL nhất quán.** Migration lock vẫn là SQLite, migration đầu là SQLite, còn schema và các migration mới sử dụng MySQL. Script tách phiếu chuyển quan hệ rồi xóa các bản ghi legacy tương ứng. [Migration lock](../backend/prisma/migrations/migration_lock.toml#L3), [migration đầu](../backend/prisma/migrations/20260727113400_init/migration.sql#L1), [script chuyển dữ liệu](../backend/prisma/migrate-separate-maintenance-orders.ts#L81) | Có baseline MySQL và hướng dẫn nâng cấp từ bản đang chạy. Diễn tập trên MySQL trống và bản sao dữ liệu, đối soát số phiếu, vật tư, checklist, nhật ký, phân quyền và phương án khôi phục. |
| **P1** | **Chính sách xác thực và phân quyền có kết quả trái kỳ vọng của test.** Phạm vi thiết bị có thể mở rộng sang toàn bộ khi thiếu cấu hình, bao gồm cả một số trường hợp scope theo phòng ban nhưng actor thiếu phòng ban; riêng xác thực cookie chọn một alias khi có phiên mâu thuẫn. Dữ liệu production chịu ảnh hưởng đến đâu còn tùy cấu hình và đường xác thực được dùng. [Scope](../backend/src/common/auth/resource-scope.ts#L8), [JWT](../backend/src/modules/auth/jwt.strategy.ts#L19) | Chốt ma trận vai trò/phạm vi và cách xử lý phiên mâu thuẫn. Dùng cùng bộ ca quyết định cho API, realtime và MCP. |
| **P1** | **Mobile mở sai chi tiết phiếu bảo trì.** Danh sách bảo trì gọi đúng API, nhưng các dòng ở cả hai tab đều mở `/work-order/:id`. Màn đích gọi API phiếu sửa chữa nên tra cứu sai loại bản ghi. [Danh sách](../mobileapp/src/app/%28tabs%29/tasks.tsx#L12), [chi tiết](../mobileapp/src/app/work-order/%5Bid%5D.tsx#L15) | Tách tuyến chi tiết theo loại phiếu và thử bằng bản ghi thật của từng loại trên staging. |
| **P1** | **Mobile gửi sai hợp đồng cập nhật trạng thái phiếu sửa chữa.** Client gửi `{ action }` với giá trị `START`/`COMPLETE` vào endpoint legacy đọc `body.status`. Hai nút chính không hoàn thành được thao tác qua hợp đồng này. [API mobile](../mobileapp/src/services/api.ts#L40), [xử lý legacy](../backend/src/modules/work-orders/work-orders.service.ts#L1518) | Gọi API hành động `/start` và `/complete` theo DTO của backend, gửi `expectedVersion` và các trường bắt buộc của từng luồng. |
| **P1** | **QR thiết bị giữa web và mobile lệch định dạng.** Tem web có thể mang dạng `mã$tên`. Mobile đưa cả nội dung quét vào route, còn API chi tiết tìm theo ID hoặc mã thiết bị. [Tạo QR](../frontend/src/components/equipment/QRCodeTab.tsx#L11), [quét QR](../mobileapp/src/app/%28tabs%29/scanner.tsx#L20), [tra thiết bị](../backend/src/modules/equipment/equipment.service.ts#L229) | Chuẩn hóa bộ đọc QR và thử trên tem đã in lẫn tem mới, bao gồm mã thuần và mã kèm tên. |
| **P1** | **MCP lệch miền sau khi tách bảo trì.** Một số truy vấn MCP dùng riêng `WorkOrder` và bộ lọc checklist của MCP chỉ gắn với `workOrder`. Dashboard đã truy vấn riêng cả `WorkOrder` lẫn `MaintenanceOrder`. Có thể thiếu dữ liệu khi người dùng hiểu báo cáo MCP là tổng cả hai nghiệp vụ. [MCP tools](../backend/src/modules/mcp/mcp.service.ts#L451), [MCP scope](../backend/src/common/auth/scoped-reader.ts#L8), [Dashboard](../backend/src/modules/analytics/analytics.service.ts#L40) | Xác định rõ chỉ số nào là sửa chữa và chỉ số nào tổng hợp. Đối chiếu kết quả MCP với dashboard trên cùng dữ liệu và cùng quyền. |
| **P2** | **Bản sao SQLite đang nằm trong Git.** `dev.db.bak` chứa bảy bảng và hai bản ghi người dùng; kiểm tra chỉ đọc metadata và số lượng. Tệp Excel danh sách thiết bị đang bị Git bỏ qua, nên bản checkout mới sẽ không có workbook cục bộ. [Bản sao](../backend/prisma/dev.db.bak), [gitignore](../.gitignore#L17) | Xác nhận phân loại dữ liệu và nhu cầu lưu mẫu. Dùng dữ liệu giả lập cho fixture và ghi rõ nguồn workbook dùng cho nhập liệu. |
| **P2** | **Thiếu cổng kiểm tra chung và hướng dẫn vận hành hiện hành.** Git không có workflow CI, Docker/Compose hay README gốc. Tài liệu gap và migration vẫn mô tả giai đoạn SQLite, README mobile còn là mẫu Expo. [Gap cũ](gap-analysis.md#L217), [Migration cũ](database-migration-impact.md#L55), [README mobile](../mobileapp/README.md#L1) | CI chạy build và kiểm thử với MySQL riêng. Tài liệu thống nhất thứ tự khởi động, biến môi trường, version Node, nâng cấp/rollback và một quy trình xác minh sau triển khai. |

## 5. Đánh giá theo nghiệp vụ và vận hành

| Phân hệ | Hiện trạng | Kịch bản nghiệm thu còn cần |
|---|---|---|
| Thiết bị, cụm chức năng, thông số | Có danh mục, nhập Excel, cụm chức năng, thông số kỹ thuật/vận hành, QR và lịch sử. Các test import và thông số nằm trong bộ Jest; fixture CRUD còn lỗi xác thực. | Nhập file thực tế vào dữ liệu thử, tra theo mã mới/cũ, quét cùng một tem trên web và mobile. |
| Yêu cầu, sự cố, sửa chữa | Có các bước lập phiếu, điều phối, thực hiện, ghi ca, bàn giao và QA. API kiểm tra chuyển trạng thái, phiên bản và lưu lịch sử. | Người báo sự cố → điều phối → kỹ thuật viên → sản xuất/QA. Thử hai người cập nhật cùng phiếu và xử lý xung đột phiên bản. |
| Lịch, phiếu bảo trì, checklist | Scheduler sinh phiếu vào miền `MaintenanceOrder`. Checklist hỗ trợ liên kết cả phiếu sửa chữa và bảo trì. [Scheduler](../backend/src/modules/schedules/schedules.service.ts#L703), [Checklist](../backend/src/modules/checklist-executions/checklist-executions.controller.ts#L58) | Lịch đến hạn, sinh phiếu đúng kỳ, lịch thay đổi/hủy, tạo phiếu đột xuất, giao việc, checklist, xuất/trả vật tư, nghiệm thu, đối chiếu lịch sử. |
| Kho và phụ tùng | Có nhập, xuất, điều chỉnh, hoàn trả, giao dịch theo loại phiếu. Các thao tác số lượng chính dùng transaction. [Inventory](../backend/src/modules/inventory/inventory.service.ts#L175) | Xuất/trả đồng thời, gửi lại cùng thao tác, số lượng vượt tồn hoặc vượt lượng hoàn, đồng nhất sổ giao dịch và tồn kho. |
| Nhật ký, OEE, analytics, tiện ích | Có nhật ký ca, OEE, KPI sự cố và ghi chỉ số tiện ích. Một số phép tính và ca hoàn tác chỉ số có bộ test riêng. | Đối soát ca qua ngày, thời gian dừng, sản lượng, đơn vị đo và số báo cáo theo quyền với bộ số liệu đã biết kết quả. |
| Chế tạo, phản hồi, thông báo, email | Có luồng chế tạo và theo dõi tiến độ, tiếp nhận phản hồi, thông báo theo sự kiện và gửi email. Test backend sử dụng chế độ mô phỏng email. | Thử người nhận đúng vai trò, nội dung và liên kết, email SMTP staging, nhận realtime qua reverse proxy. |
| Tệp đính kèm, quản trị, xác thực | Có xác thực HRM, quản lý người dùng/vai trò và phiên trình duyệt. Tệp đính kèm ghi vào `uploads` theo thư mục làm việc. [Lưu tệp](../backend/src/modules/attachments/attachments.service.ts#L23) | Kiểm thử upload/tải theo quyền, đối soát backup DB với `uploads`, restart nhiều tiến trình và xác nhận đăng xuất/đổi tài khoản. |

Một số tệp tập trung nhiều trách nhiệm, gồm `FabricationDetailView.tsx` khoảng 2.716 dòng, `utilities.service.ts` 2.558 dòng, `work-orders.service.ts` 1.947 dòng và API client web 1.242 dòng. Sau khi khóa được hành vi bằng test nghiệp vụ, nên tách dần theo luồng có ranh giới rõ như ghi chỉ số, chuyển trạng thái và tích hợp kho.

## 6. Thứ tự xử lý đề xuất

1. **Khôi phục khả năng dựng và chạy.** Sửa hợp đồng `Tabs` và `start:prod`. Sửa cấu hình test trình duyệt rồi thêm smoke test chạy từ bản build sạch.
2. **Khóa chính sách phiên và phạm vi dữ liệu.** Xử lý các ca mâu thuẫn JWT/phạm vi trước. Cập nhật fixture upload và equipment, chạy lại đủ 266 ca và xử lý tài nguyên Jest còn mở.
3. **Diễn tập triển khai MySQL.** Chuẩn hóa baseline, kiểm tra thứ tự DDL và chuyển dữ liệu phiếu bảo trì. Chụp số liệu trước/sau và thực hành phục hồi trên bản sao.
4. **Kiểm thử luồng người dùng.** Ưu tiên web bảo trì, luồng sửa chữa và kho từ đầu đến cuối. Với mobile, hoàn tất điều hướng, thao tác phiếu và đọc QR, sau đó thử trên thiết bị thật. Đối soát MCP theo cả loại phiếu và phạm vi người dùng.
5. **Đưa kiểm tra vào CI và bàn giao vận hành.** Bắt buộc build web/backend, chạy kiểm thử tự động và smoke test, dùng MySQL cô lập và ghi lại kết quả nghiệm thu.

## 7. Giới hạn của đợt rà soát

Kết luận dựa trên workspace, dependencies đang cài, các kiểm tra tự động và MySQL kiểm thử cục bộ. Chưa kiểm chứng HRM, SMTP, reverse proxy, MCP thực tế, thiết bị Android/iOS, tải đồng thời trên staging, lịch sử migration của môi trường đang vận hành hay khả năng khôi phục dữ liệu tại đó. Chưa đối chiếu CVE của các phiên bản dependency. Các kết luận từ đối chiếu mã đã nêu rõ khi chưa có phép thử thực tế. Các thay đổi mã nguồn có sẵn được giữ nguyên; tệp này là nội dung bàn giao của đợt rà soát.
