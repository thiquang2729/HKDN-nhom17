# Functional Requirements Index — HKDN internal v2

**Updated:** 2026-12-10. [Phạm vi](../../docs/REQUIREMENTS.md) · [Phân quyền](../../docs/ROLES.md).

**31 FR = 22 Active + 8 Deferred + 1 Removed.** Các yêu cầu FR.09 mô tả nền tảng tài khoản, hồ sơ, cơ sở/phòng, cư dân, giá, sổ quỹ và file/audit. Ngoài danh mục 31 FR gốc, bản triển khai thực tế đã mở rộng thêm **Chat 2 chiều theo phòng (SSE + shadcn Bubble)** và **Thông báo realtime cho Admin/Manager (SSE)**.

| ID | Yêu cầu | Priority | Scope status | Trạng thái thực tế | CN |
|---|---|---|---|---|---|
| [FR.00.1.1](FR.00.1.1-visual-room-matrix-board.md) | Ma trận phòng | Must Have | Active | Đã triển khai (gồm trạng thái `unconfigured` theo `roomCount`) | CN.00.1 |
| [FR.00.2.1](FR.00.2.1-booking-deposit-management.md) | Cọc giữ chỗ | Must Have | Active | Đã triển khai (`/admin/reservations`, chứng từ & hủy có/không hoàn cọc) | CN.00.2 |
| [FR.00.2.2](FR.00.2.2-contract-lifecycle-and-settlement.md) | Hợp đồng và quyết toán trả phòng | Must Have | Active | Đã triển khai (`pending_activation`, `ContractParticipant`, nhắc 30/15 ngày, quyết toán `paid_invoice` & `manual`) | CN.00.2 |
| [FR.01.1.1](FR.01.1.1-automatic-meter-freeze.md) | Chốt IoT định kỳ | Không áp dụng bản hiện tại | Deferred | Chưa triển khai | CN.01.1 |
| [FR.01.1.2](FR.01.1.2-on-demand-meter-freeze.md) | Chốt IoT khi trả phòng | Không áp dụng bản hiện tại | Deferred | Chưa triển khai | CN.01.1 |
| [FR.01.2.1](FR.01.2.1-power-overload-alert.md) | Cảnh báo công tơ/quá tải | Không áp dụng bản hiện tại | Deferred | Chưa triển khai | CN.01.2 |
| [FR.01.3.1](FR.01.3.1-manual-meter-entry-with-photo.md) | Nhập chỉ số điện nước thủ công | Must Have | Active | Đã triển khai (ảnh R2/local, ước tính, khóa lập hóa đơn) | CN.01.3 |
| [FR.02.1.1](FR.02.1.1-batch-invoice-generation.md) | Lập và xuất hóa đơn PDF | Must Have | Active | Đã triển khai (preflight, batch prorate, PDF, void, đóng kỳ, email SMTP) | CN.02.1 |
| [FR.02.1.2](FR.02.1.2-dynamic-vietqr-generation.md) | VietQR động (ApiPay) | Must Have | **Active** | **Đã triển khai** (tích hợp ApiPay cho hóa đơn cư dân) | CN.02.1 |
| [FR.02.2.1](FR.02.2.1-automated-webhook-reconciliation.md) | Webhook và gạch nợ tự động (ApiPay) | Must Have | **Active** | **Đã triển khai** (`POST /api/v1/webhooks/apipay` HMAC-SHA256 + `BankWebhookEvent`) | CN.02.2 |
| [FR.02.3.1](FR.02.3.1-debt-and-overdue-tracking.md) | Công nợ và nhắc nợ | Must Have | Active | Đã triển khai (in-app + email SMTP, lịch sử nhắc nợ) | CN.02.3 |
| [FR.02.4.1](FR.02.4.1-manual-payment-reconciliation.md) | Thanh toán và gạch nợ thủ công | Must Have | Active | Đã triển khai (`cash`/`bank_manual`, tiền thừa, `If-Match` & idempotency) | CN.02.4 |
| [FR.03.1.1](FR.03.1.1-biometric-access-activation.md) | Cấp quyền ra vào | Không áp dụng bản hiện tại | Deferred | Chưa triển khai | CN.03.1 |
| [FR.03.1.2](FR.03.1.2-biometric-access-revocation.md) | Thu hồi quyền ra vào | Không áp dụng bản hiện tại | Deferred | Chưa triển khai | CN.03.1 |
| [FR.03.2.1](FR.03.2.1-realtime-access-logs-and-alerts.md) | Nhật ký/cảnh báo an ninh | Không áp dụng bản hiện tại | Deferred | Chưa triển khai | CN.03.2 |
| [FR.04.1.1](FR.04.1.1-resident-realtime-power-monitor.md) | Năng lượng realtime cư dân | Không áp dụng bản hiện tại | Deferred | Chưa triển khai | CN.04.1 |
| [FR.04.2.1](FR.04.2.1-projected-energy-cost-estimation.md) | Dự báo tiền điện | Không áp dụng bản hiện tại | Deferred | Chưa triển khai | CN.04.2 |
| [FR.05.1.1](FR.05.1.1-issue-ticket-submission.md) | Gửi và theo dõi báo hỏng | Should Have | Active | Đã triển khai (tối đa 5 ảnh + 1 video ≤ 15 MB, R2/local) | CN.05.1 |
| [FR.05.2.1](FR.05.2.1-kanban-issue-dispatch-and-costing.md) | Xử lý ticket và chi phí sửa chữa | Should Have | Active | Đã triển khai (Kanban, work logs, nghiệm thu 1–5 sao, chi phí sổ quỹ/phụ thu) | CN.05.2 |
| [FR.05.3.1](FR.05.3.1-preventive-maintenance-scheduler.md) | Nhắc lịch bảo trì | Không áp dụng | Removed | Bỏ khỏi yêu cầu | CN.05.3 |
| [FR.06.1.1](FR.06.1.1-notice-broadcast-management.md) | Thông báo và bảng tin tòa nhà | Should Have | Active | Đã triển khai (hẹn lịch, đóng băng người nhận, revision, tự thu hồi + SSE Admin) | CN.06.1 |
| [FR.06.2.1](FR.06.2.1-resident-notice-board-feed.md) | Cư dân đọc bảng tin | Should Have | Active | Đã triển khai (`/resident/notices` feed, đọc tất cả, xem ảnh/PDF) | CN.06.2 |
| [FR.07.1.1](FR.07.1.1-single-property-analytics-dashboard.md) | Báo cáo vận hành và tài chính | Should Have | Active | Đã triển khai (`/admin/reports`, admin-only, xuất CSV/PDF) | CN.07.1 |
| [FR.08.1.1](FR.08.1.1-residence-declaration-export.md) | Xuất dữ liệu khai báo tạm trú | Should Have | Active | **Chưa triển khai** (`/admin/compliance` hiện là placeholder) | CN.08.1 |
| [FR.09.1.1](FR.09.1.1-account-session-role-management.md) | Tài khoản, phiên và ba role | Must Have | Active | Đã triển khai (`admin`/`landlord`, `manager`, `resident`, refresh 15p đa tab) | CN.09.1 |
| [FR.09.1.2](FR.09.1.2-resident-self-profile.md) | Resident tự cập nhật hồ sơ | Must Have | Active | Một phần (avatar, họ tên, mật khẩu, xem cư trú; chưa có OTP đổi email/SĐT) | CN.09.2 |
| [FR.09.2.1](FR.09.2.1-single-property-room-management.md) | Cấu hình một cơ sở và quản lý phòng | Must Have | Active | Đã triển khai (`/admin/settings`, `/admin/rooms`, sinh phòng theo tầng) | CN.09.3 |
| [FR.09.2.2](FR.09.2.2-resident-record-management.md) | Hồ sơ cư dân, giấy tờ và phương tiện | Must Have | Active | Đã triển khai (`/admin/residents`, mã hóa CCCD AES-256-GCM) | CN.09.4 |
| [FR.09.3.1](FR.09.3.1-service-tariff-management.md) | Đơn giá điện nước và dịch vụ | Must Have | Active | Đã triển khai (`/admin/settings?tab=pricing`, bậc thang ≥ 2 bậc, `ContractService`) | CN.09.5 |
| [FR.09.4.1](FR.09.4.1-cash-ledger.md) | Sổ thu chi | Must Have | Active | Đã triển khai (`/admin/cash-ledger`, append-only + bút toán bù trừ, admin-only) | CN.09.6 |
| [FR.09.5.1](FR.09.5.1-protected-files-and-audit.md) | Tệp bảo vệ và audit | Must Have | Active | Đã triển khai R2/local `FileObject` & ghi `AuditEvent` *(chưa có UI tra cứu audit)* | CN.09.7 |

Quản lý/bàn giao tài sản, IoT và kiểm soát ra vào tiếp tục để sau; không có bước bắt buộc trong hợp đồng.
