# Deployment — internal v2

```mermaid
flowchart LR
  UI[Admin / Manager / Resident] -->|HTTPS| Proxy[Reverse proxy]
  Proxy --> Web[Next.js portals]
  Proxy --> API[NestJS API v2]
  API --> DB[(PostgreSQL internal)]
  API --> Queue[Redis queue]
  Queue --> Worker[NestJS worker]
  Worker --> DB
  API --> Storage[S3-compatible files]
  Worker --> Storage
```

Một deployment phục vụ một tòa nhà/dãy trọ. PostgreSQL/Redis không public; chỉ reverse proxy có cổng HTTP/HTTPS. Không cần port MQTT hoặc endpoint webhook ngân hàng.

Schema đích và runtime-grants chỉ chạy vào database mới, với owner và runtime role tách biệt; không seed tenant hoặc tài khoản/mật khẩu mặc định. Admin đầu tiên được provision bằng quy trình quản trị có hash/password secret riêng, không seed mật khẩu mặc định.

Khởi tạo môi trường mới theo [SETUP.md](../../database/internal/SETUP.md), rồi triển khai API/worker/portals cùng database và object storage. Chỉ đưa vào sử dụng sau khi chạy E2E, kiểm tra phân quyền và thử backup/restore.

Backup PostgreSQL và object storage có mã hóa, lưu ngoài máy chạy; kiểm tra restore. Chỉ triển khai sau kiểm thử phân quyền ba role, hợp đồng, hóa đơn/thu tiền và dữ liệu cư dân. Đây là thiết kế, không xác nhận ứng dụng đã được triển khai.
