# Diễn tập nâng cấp và phát hành CMMS

## Kiểm tra cục bộ trước khi đưa lên staging

Chạy từ thư mục `backend` với Node.js 22, MySQL qua loopback, `mysql` và `mysqldump` trong `PATH`.

```powershell
npm run build
npm run test:auth:mysql
npm run test:release:mysql
npm test
```

Script kiểm tra phát hành tạo hai database tên ngẫu nhiên rồi dọn chính hai database đó. Script áp dụng baseline, đối chiếu schema với Prisma, dựng một phiếu bảo trì cũ có quan hệ, chuyển dữ liệu hai lần, khôi phục bản sao lưu và kiểm tra `/api/v1/health` từ entry point đã biên dịch. Fixture có metadata tệp đính kèm. Kiểm tra khôi phục tệp nhị phân cần thư mục `uploads` của staging. [Script kiểm tra](../backend/scripts/verify-mysql-release.ts).

Từ thư mục `frontend`, chạy `npm run build`, `npm run test:auth` và `npm run test:auth:browser`. Bài kiểm thử trình duyệt dùng Edge hoặc Chrome cục bộ. Từ `mcp-server`, chạy `npm run build` sau khi cài dependencies cho backend để sinh Prisma client từ cùng schema.

## Chọn đường nâng cấp MySQL theo hiện trạng

Baseline MySQL tại `backend/prisma/baselines/20261207_mysql.sql` là snapshot DDL từ schema Prisma của đợt phát hành và dành cho database trống. Thư mục `backend/prisma/migrations` gồm các migration lịch sử SQLite và MySQL. Việc triển khai dùng baseline hoặc DDL tăng dần đã đối soát với database đích. [Baseline MySQL](../backend/prisma/baselines/20261207_mysql.sql).

### Database trống

Sau khi đã xác nhận `DATABASE_URL` trỏ đến database thử nghiệm mới, chạy từ `backend`.

```powershell
npx prisma db execute --schema prisma/schema.prisma --file prisma/baselines/20261207_mysql.sql
npx prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --exit-code
```

Mã thoát `0` của lệnh diff nghĩa là schema introspect được trùng với schema Prisma. Nếu môi trường cần trigger, routine hoặc thiết lập SQL ngoài Prisma, ghi nhận và kiểm tra chúng riêng. Bổ sung dữ liệu thử hoặc seed được chủ hệ thống duyệt cho môi trường mới.

### Database đã có dữ liệu

1. Dùng kết nối chỉ đọc để kiểm tra phiên bản MySQL, `_prisma_migrations` nếu có, các bảng/cột/khóa ngoại liên quan, DDL ngoài Prisma và tổng số bản ghi liên quan. Ghi nhận có hay chưa các bảng `MaintenanceOrder`, `MaintenanceOrderItem`, `MaintenanceExecutionLog`, `MaintenanceWorkSession`, và các cột tham chiếu mới. Chụp cả trạng thái scope của các nhóm quyền.
2. Tạo bản sao staging với bản sao thư mục `uploads`. Chạy `prisma migrate diff` trên bản sao. Nếu có chênh lệch schema, xuất DDL bằng `--script`, so với các migration MySQL hiện có rồi xác định đúng phần DDL còn thiếu. Kiểm tra các trigger áp dụng với `WorkflowHistory`, vì script chuyển phiếu cập nhật loại đối tượng ở bảng này.
3. Trước khi chạy script dữ liệu, đối chiếu tập phiếu cũ khớp điều kiện trong script. Xử lý mọi mã hoặc ID đồng thời xuất hiện ở cả hai miền. Chỉ chạy `npm run db:migrate:maintenance-orders` sau khi schema đích đã sẵn sàng và tập bản ghi cần chuyển đã được duyệt. Script giữ ID và mã phiếu, chuyển quan hệ rồi xóa bản ghi nguồn tương ứng. Nếu database đã chuyển, xác minh số phiếu còn khớp điều kiện và quyết định có còn bước dữ liệu nào cần chạy. [Điều kiện và giao dịch chuyển phiếu](../backend/prisma/migrate-separate-maintenance-orders.ts#L45).
4. Đối soát số lượng, ID, trạng thái và chi phí phiếu ở hai miền, lịch liên quan, checklist và kết quả, số lượng tồn và giao dịch kho, phiên làm việc, nhật ký, tệp đính kèm và quyền. Mở thử tệp thực trên staging. Xác nhận ít nhất một phiếu sửa chữa độc lập vẫn ở miền sửa chữa.

## Nghiệm thu và khôi phục

| Luồng | Người xác nhận | Kiểm tra |
|---|---|---|
| Đăng nhập, phân quyền | Quản trị QLTB | Cùng phòng ban, khác phòng ban, phòng ban kiêm nhiệm, tài khoản `ALL`, tài khoản thiếu phạm vi, đổi tài khoản và đăng xuất. Thiết bị chưa gán phòng ban hiện được coi là dùng chung cho tài khoản có phòng ban và phạm vi tường minh. Quy tắc cho tài khoản chưa cấu hình cần xác nhận trước khi thay đổi hành vi cũ. |
| Sự cố và sửa chữa | Sản xuất, kỹ thuật, QA | Báo sự cố, phân công, bắt đầu, hoàn tất hoặc gửi bàn giao, nghiệm thu và truy xuất nhật ký. |
| Bảo trì định kỳ | Điều phối bảo trì | Sinh phiếu đúng kỳ, mở chi tiết, thực hiện checklist, dùng vật tư và nghiệm thu. Kiểm tra lịch tháng và lịch sử trên Web. |
| Kho và tệp đính kèm | Thủ kho, quản trị QLTB | Xuất và trả vật tư, đối chiếu số tồn và sổ giao dịch, tải một tệp đã sao lưu trong `uploads`. |
| Mobile và MCP | Kỹ thuật viên, người dùng báo cáo | Nghiệm thu Mobile trên thiết bị thật với tem hiện dùng. Đối chiếu `repairCost`, `maintenanceCost`, `totalCost` và số phiếu MCP với dữ liệu Web trong cùng phạm vi, theo từng nhóm quyền. |

Trong cửa sổ triển khai, tạm dừng ghi từ Web, Mobile, scheduler và các tích hợp có ghi dữ liệu. Sao lưu MySQL, `uploads` và cấu hình đang chạy, giữ bản build cũ, rồi chạy các bước đã diễn tập. Mở lại quyền ghi sau khi health, đăng nhập và đối soát đều đạt. Nếu đối soát thất bại trước khi mở lại ghi, khôi phục database, `uploads` và bản build tương ứng từ bản sao đã thử. Nếu đã mở ghi, xác định và bảo toàn giao dịch phát sinh sau mốc sao lưu trước khi quyết định phục hồi.
