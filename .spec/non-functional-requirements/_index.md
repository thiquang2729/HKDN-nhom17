# Non-Functional Requirements Index — HKDN nội bộ một cơ sở

**Cập nhật:** 2026-11-11. [Phạm vi hiện hành](../../docs/REQUIREMENTS.md).

| ID | Yêu cầu | Ưu tiên | Scope status |
|---|---|---|---|
| [NFR.01](NFR.01-internal-data-access-control.md) | Phân quyền dữ liệu nội bộ của một cơ sở; giới hạn dữ liệu cư dân | Must Have | Active |
| [NFR.02](NFR.02-payment-reconciliation-latency.md) | Độ trễ đối soát webhook | Không áp dụng hiện tại | Deferred |
| [NFR.03](NFR.03-personal-data-encryption.md) | Bảo vệ hồ sơ/file nhạy cảm | Must Have | Active |
| [NFR.04](NFR.04-batch-billing-throughput.md) | Hiệu năng lập hóa đơn; phần tải chốt công tơ để sau | Must Have | Active |
| [NFR.05](NFR.05-access-control-and-audit.md) | Phân quyền và audit nội bộ | Must Have | Active |

Mã NFR dùng để truy vết với FR và thiết kế. Scope status chỉ xác định phạm vi thực hiện, không xác nhận ứng dụng đã hoàn thành.

Phân quyền chỉ ba role theo [ROLES.md](../../docs/ROLES.md); NFR.01/NFR.05 phải kiểm tra giới hạn hợp đồng/tài khoản/báo cáo của manager và phạm vi dữ liệu cá nhân của resident.
