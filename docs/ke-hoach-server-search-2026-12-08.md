# Kế hoạch chuẩn hóa & chuyển đổi toàn bộ Search sang Server-side Search

- **Ngày lập:** 08/12/2026
- **Phạm vi:** Toàn bộ dự án DK Pharma CMMS (`frontend/` + `backend/`)
- **Trạng thái:** Đã hoàn thành toàn bộ Giai đoạn 1 → 4 (08/12/2026)

---

## 1. Kiến trúc chuẩn dùng chung (Foundation)

Trước khi chuyển từng trang, tạo nền tảng dùng chung để tránh lặp code và tránh lỗi race condition khi người dùng gõ nhanh:

1. **Hook `useDebouncedValue(value, delay = 350)`** (`frontend/src/hooks/useDebouncedValue.ts`):
   - Trì hoãn gọi API `300–350ms` sau khi ngừng gõ (giảm ~80% số request thừa vào MySQL).
   - Tự reset `page = 1` khi từ khóa debounced thay đổi.
2. **Chống race condition (stale response guard / `AbortController`):**
   - Dùng `requestIdRef` hoặc `AbortController` trong các hook fetch dữ liệu để đảm bảo kết quả của từ khóa cũ không ghi đè kết quả mới khi mạng chậm.
3. **Chuẩn hóa Backend search:**
   - Trim chuỗi tìm kiếm, trả về đầy đủ theo phân trang khi `search` rỗng.
   - Đảm bảo hỗ trợ tìm trên các cột chính (mã, tên, tiêu đề, mô tả, tên thiết bị/nhân sự liên quan) kèm `page`/`limit` ổn định.
   - Kiểm tra MySQL collation của database `dk_cmms` để đảm bảo tìm kiếm tiếng Việt không dấu (ví dụ gõ `may dap` vẫn khớp `Máy dập`, `cuong` vẫn khớp `Cường`) hoạt động nhất quán.

---

## 2. Bản đồ hiện trạng toàn dự án (FE ↔ BE)

### Nhóm A — ĐÃ có Server Search nhưng THIẾU Debounce / còn lỗi kết nối

| Module / Trang | File Frontend | Backend Endpoint | Vấn đề hiện tại |
|---|---|---|---|
| **Thanh tìm kiếm nhanh (Navbar)** | `frontend/src/components/layout/HeaderSearch.tsx` | `GET /equipment?search=` | Bấm Enter điều hướng `/equipment?q=...` nhưng `useEquipmentPage` **không đọc `q` / `search` từ URL** → gõ xong bị trắng ô tìm kiếm. |
| **Thiết bị** | `frontend/src/hooks/useEquipmentPage.ts` | `GET /equipment` (`@Query('search')`) | Đã server search, nhưng **chưa debounce** (gõ mỗi ký tự bắn 1 request) và chưa sync URL param `?search=`/`?q=`. |
| **Phiếu sửa chữa** | `frontend/src/hooks/useWorkOrdersPage.ts` | `GET /work-orders` (`@Query('search')`) | Đã server search, **chưa debounce**. |
| **Phiếu bảo trì** | `frontend/src/pages/MaintenanceOrdersPage.tsx` | `GET /maintenance-orders` (`@Query('search')`) | Đã server search, **chưa debounce**. |
| **Gia công & Chế tạo** | `frontend/src/hooks/useFabricationPage.ts` | `GET /fabrication-orders` (`@Query('search')`) | Đã server search, **chưa debounce**. |
| **Góp ý & Báo lỗi** | `frontend/src/hooks/useFeedbacksPage.ts` | `GET /feedbacks` (`@Query('search')`) | Đã server search, **chưa debounce**. |
| **Lịch sử kết nối (Cài đặt)** | `frontend/src/components/settings/ConnectionLogsSettingsTab.tsx` | `GET /user-connections` (`@Query('search')`) | Đã server search, **chưa debounce**. |
| **Kho phụ tùng (Danh mục & Phiếu nhập)** | `frontend/src/pages/SparePartsPage.tsx`, `frontend/src/hooks/useInventoryReceipts.ts` | `GET /inventory`, `GET /inventory/receipts` | `useInventoryReceipts` đã tốt (server + debounce); `SparePartsPage` cần thêm debounce. |

---

### Nhóm B — ĐANG lọc Client-side (hoặc chưa gửi search) — CẦN chuyển sang Server Search

| # | Module / Màn hình | File Frontend | Trạng thái Backend | Việc cần làm (BE + FE) |
|---|---|---|---|---|
| 1 | **Báo cáo sự cố** | `frontend/src/pages/RequestsPage.tsx`, `frontend/src/hooks/useRequestsPage.ts` | **ĐÃ CÓ** `GET /requests?search=` | Bổ sung ô `SearchInput` (debounced) trên UI và truyền `search` vào `api.getRequests(...)`. |
| 2 | **Lịch bảo trì định kỳ** | `frontend/src/hooks/useMaintenancePage.ts`, `frontend/src/components/maintenance/MaintenanceScheduleTab.tsx` | **CHƯA CÓ** `@Query('search')` trên `GET /maintenance-schedules` | FE đang gửi `search` nhưng **BE đang bỏ qua**. Cần thêm `@Query('search')` vào `SchedulesController` & `SchedulesService` + thêm debounce ở FE. |
| 3 | **Bảo trì theo tháng (Tab)** | `frontend/src/components/maintenance/MonthlyMaintenanceTab.tsx` | Dùng `GET /maintenance-schedules` / `GET /maintenance-orders` | Chuyển lọc client sang truyền `search` debounced xuống API. |
| 4 | **Kho phụ tùng — Xuất kho** | `frontend/src/hooks/useInventoryIssues.ts`, `frontend/src/components/inventory/IssuesTab.tsx` | **CHƯA CÓ** `@Query('search')` trên `GET /inventory/transactions` | Hiện tại đang tải `limit=500` rồi lọc client. Thêm `@Query('search')`, `type`, `page`, `limit` vào `InventoryController.getAllTransactions` & service, rồi chuyển FE sang server search. |
| 5 | **Kho phụ tùng — Báo cáo tồn kho** | `frontend/src/hooks/useStockReport.ts` | **CHƯA CÓ** `@Query('search')` trên `GET /inventory/report` | Thêm `@Query('search')` vào `GET /inventory/report` (lọc theo mã/tên vật tư, danh mục) và truyền `debouncedSearch` từ FE. |
| 6 | **Checklist bảo trì** | `frontend/src/pages/ChecklistsPage.tsx` | **CHƯA CÓ** `@Query('search')` trên `GET /checklist-templates` | Thêm `@Query('search')`, `status`, `category` vào `ChecklistTemplatesController/Service`, chuyển FE sang gọi server search debounced. |
| 7 | **Sổ vận hành (Danh sách thiết bị & Lịch sử)** | `frontend/src/hooks/useOperationLogsPage.ts`, `frontend/src/components/equipment/EquipmentOperationLogsTab.tsx` | `GET /equipment` đã có `search`; `GET /equipment/:id/operation-logs` **chưa có `search`** | Dùng `GET /equipment?search=` (debounced) cho sidebar Sổ vận hành; thêm `@Query('search')` cho `GET /equipment/:id/operation-logs` (tìm theo người ghi, ghi chú, tên thông số). |
| 8 | **Điện, Nước & Tiện ích (Cài đặt điểm đo)** | `frontend/src/hooks/useUtilitySettings.ts` | **ĐÃ CÓ** `GET /utilities/points?search=` | Hiện FE gọi tải hết rồi lọc client → chuyển sang truyền `debouncedSearch` vào `GET /utilities/points`. |
| 9 | **Quản lý Người dùng & KTV (Cài đặt)** | `frontend/src/components/settings/UsersSettingsTab.tsx`, `frontend/src/components/settings/TechniciansSettingsTab.tsx` | **CHƯA CÓ** `@Query('search')` trên `GET /users` | Thêm `@Query('search')`, `department`, `role` vào `UsersController/UsersService`, chuyển cả 2 tab sang server search debounced. |
| 10 | **Chọn nhân sự (Modal tạo/đổi nhân sự)** | `frontend/src/components/common/TechnicianMultiSelect.tsx`, `frontend/src/components/work-orders/detail/WorkOrderDispatchModals.tsx` | `GET /users/assignees` / `GET /users` | Bổ sung `@Query('search')` + `@Query('department')` trên endpoint assignees để khi nhân sự đông có thể tìm trực tiếp trên server có debounce. |
| 11 | **Các tab danh mục Cài đặt khác** | `CategoriesSettingsTab`, `LocationsSettingsTab`, `ProductionLinesSettingsTab`, `ChecklistLibraryTab`, `FunctionalUnitLibraryTab`, `StandardParametersTab`, `StandardTechnicalSpecsTab`, `SparePartsTab` | **CHƯA CÓ** `@Query('search')` | Thêm `@Query('search')` vào các controller danh mục tương ứng và nối debounce từ FE. |

---

## 3. Lộ trình triển khai đề xuất (4 Giai đoạn)

### Giai đoạn 1 — Nền tảng chung + Sửa lỗi & thêm Debounce cho các trang chính (Nhóm A)
- Tạo `frontend/src/hooks/useDebouncedValue.ts`.
- Sửa `HeaderSearch.tsx` ↔ `useEquipmentPage.ts` để bấm Enter từ Navbar lọc đúng trên trang Thiết bị.
- Thêm debounce + stale-response guard cho: Thiết bị, Phiếu sửa chữa, Phiếu bảo trì, Gia công & Chế tạo, Kho phụ tùng, Góp ý, Lịch sử kết nối.

### Giai đoạn 2 — Chuyển đổi các phân hệ nghiệp vụ cốt lõi sang Server Search (Ưu tiên cao)
- **Báo cáo sự cố (`Requests`):** Thêm `SearchInput` nối thẳng `GET /requests?search=`.
- **Lịch bảo trì (`Schedules`):** Thêm `@Query('search')` ở BE + nối FE (`MaintenanceScheduleTab` & `MonthlyMaintenanceTab`).
- **Kho phụ tùng (`Inventory Issues` & `Stock Report`):** Thêm `@Query('search')` cho `GET /inventory/transactions` và `GET /inventory/report` + chuyển FE sang server search.
- **Checklist bảo trì & Sổ vận hành:** Thêm `@Query('search')` ở BE + chuyển FE sang server search.
- **Tiện ích (`UtilitySettings`):** Nối FE vào `GET /utilities/points?search=` có sẵn.

### Giai đoạn 3 — Nhân sự & Các tab Cài đặt hệ thống
- Thêm `@Query('search')` + `@Query('department')` cho `GET /users` & `GET /users/assignees`.
- Chuyển `UsersSettingsTab`, `TechniciansSettingsTab` và `TechnicianMultiSelect` sang server search.
- Thêm `@Query('search')` cho 7 bảng danh mục trong `Settings` (`Categories`, `Locations`, `ProductionLines`, `ChecklistLibrary`, `FunctionalUnitLibrary`, `StandardParameters`, `StandardTechnicalSpecs`) và `SparePartsTab`.

### Giai đoạn 4 — Kiểm chứng toàn diện
- Chạy `npm run build` (BE + FE).
- Bổ sung & chạy Jest unit tests cho các endpoint `@Query('search')` mới.
- Kiểm tra `backend/src/common/auth/route-policy.ts` đảm bảo không phát sinh lỗi 403.
- Chạy `npm run test:auth` và `npm run test:auth:browser`.
