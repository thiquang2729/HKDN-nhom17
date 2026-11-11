# Functional Requirements Index — HKDN internal v2

**Updated:** 2026-11-11. [Phạm vi](../../docs/REQUIREMENTS.md) · [Phân quyền](../../docs/ROLES.md).

**31 FR = 20 Active + 10 Deferred + 1 Removed.** Các yêu cầu FR.09 mô tả nền tảng tài khoản, hồ sơ, cơ sở/phòng, cư dân, giá, sổ quỹ và file/audit. Đây là số yêu cầu, không phải số module hoặc số chức năng đã code.

| ID | Yêu cầu | Priority | Scope status | CN |
|---|---|---|---|---|
| [FR.00.1.1](FR.00.1.1-visual-room-matrix-board.md) | Ma trận phòng | Must Have | Active | CN.00.1 |
| [FR.00.2.1](FR.00.2.1-booking-deposit-management.md) | Cọc giữ chỗ | Must Have | Active | CN.00.2 |
| [FR.00.2.2](FR.00.2.2-contract-lifecycle-and-settlement.md) | Hợp đồng và quyết toán trả phòng | Must Have | Active | CN.00.2 |
| [FR.01.1.1](FR.01.1.1-automatic-meter-freeze.md) | Chốt IoT định kỳ | Không áp dụng bản hiện tại | Deferred | CN.01.1 |
| [FR.01.1.2](FR.01.1.2-on-demand-meter-freeze.md) | Chốt IoT khi trả phòng | Không áp dụng bản hiện tại | Deferred | CN.01.1 |
| [FR.01.2.1](FR.01.2.1-power-overload-alert.md) | Cảnh báo công tơ/quá tải | Không áp dụng bản hiện tại | Deferred | CN.01.2 |
| [FR.01.3.1](FR.01.3.1-manual-meter-entry-with-photo.md) | Nhập chỉ số điện nước thủ công | Must Have | Active | CN.01.3 |
| [FR.02.1.1](FR.02.1.1-batch-invoice-generation.md) | Lập và xuất hóa đơn PDF | Must Have | Active | CN.02.1 |
| [FR.02.1.2](FR.02.1.2-dynamic-vietqr-generation.md) | VietQR động | Không áp dụng bản hiện tại | Deferred | CN.02.1 |
| [FR.02.2.1](FR.02.2.1-automated-webhook-reconciliation.md) | Webhook và gạch nợ tự động | Không áp dụng bản hiện tại | Deferred | CN.02.2 |
| [FR.02.3.1](FR.02.3.1-debt-and-overdue-tracking.md) | Công nợ và nhắc nợ | Must Have | Active | CN.02.3 |
| [FR.02.4.1](FR.02.4.1-manual-payment-reconciliation.md) | Thanh toán và gạch nợ thủ công | Must Have | Active | CN.02.4 |
| [FR.03.1.1](FR.03.1.1-biometric-access-activation.md) | Cấp quyền ra vào | Không áp dụng bản hiện tại | Deferred | CN.03.1 |
| [FR.03.1.2](FR.03.1.2-biometric-access-revocation.md) | Thu hồi quyền ra vào | Không áp dụng bản hiện tại | Deferred | CN.03.1 |
| [FR.03.2.1](FR.03.2.1-realtime-access-logs-and-alerts.md) | Nhật ký/cảnh báo an ninh | Không áp dụng bản hiện tại | Deferred | CN.03.2 |
| [FR.04.1.1](FR.04.1.1-resident-realtime-power-monitor.md) | Năng lượng realtime cư dân | Không áp dụng bản hiện tại | Deferred | CN.04.1 |
| [FR.04.2.1](FR.04.2.1-projected-energy-cost-estimation.md) | Dự báo tiền điện | Không áp dụng bản hiện tại | Deferred | CN.04.2 |
| [FR.05.1.1](FR.05.1.1-issue-ticket-submission.md) | Gửi và theo dõi báo hỏng | Should Have | Active | CN.05.1 |
| [FR.05.2.1](FR.05.2.1-kanban-issue-dispatch-and-costing.md) | Xử lý ticket và chi phí sửa chữa | Should Have | Active | CN.05.2 |
| [FR.05.3.1](FR.05.3.1-preventive-maintenance-scheduler.md) | Nhắc lịch bảo trì | Không áp dụng | Removed | CN.05.3 |
| [FR.06.1.1](FR.06.1.1-notice-broadcast-management.md) | Thông báo và bảng tin tòa nhà | Should Have | Active | CN.06.1 |
| [FR.06.2.1](FR.06.2.1-resident-notice-board-feed.md) | Cư dân đọc bảng tin | Should Have | Active | CN.06.2 |
| [FR.07.1.1](FR.07.1.1-single-property-analytics-dashboard.md) | Báo cáo vận hành và tài chính | Should Have | Active | CN.07.1 |
| [FR.08.1.1](FR.08.1.1-residence-declaration-export.md) | Xuất dữ liệu khai báo tạm trú | Should Have | Active | CN.08.1 |
| [FR.09.1.1](FR.09.1.1-account-session-role-management.md) | Tài khoản, phiên và ba role | Must Have | Active | CN.09.1 |
| [FR.09.1.2](FR.09.1.2-resident-self-profile.md) | Resident tự cập nhật hồ sơ | Must Have | Active | CN.09.2 |
| [FR.09.2.1](FR.09.2.1-single-property-room-management.md) | Cấu hình một cơ sở và quản lý phòng | Must Have | Active | CN.09.3 |
| [FR.09.2.2](FR.09.2.2-resident-record-management.md) | Hồ sơ cư dân, giấy tờ và phương tiện | Must Have | Active | CN.09.4 |
| [FR.09.3.1](FR.09.3.1-service-tariff-management.md) | Đơn giá điện nước và dịch vụ | Must Have | Active | CN.09.5 |
| [FR.09.4.1](FR.09.4.1-cash-ledger.md) | Sổ thu chi | Must Have | Active | CN.09.6 |
| [FR.09.5.1](FR.09.5.1-protected-files-and-audit.md) | Tệp bảo vệ và audit | Must Have | Active | CN.09.7 |

FR.08.1.1 thống nhất Should Have theo FR riêng gốc; vẫn Active. Quản lý/bàn giao tài sản thuộc phần để sau, không có bước bắt buộc trong hợp đồng. Các tính năng Deferred/Removed không nằm trong phạm vi triển khai hiện tại.
