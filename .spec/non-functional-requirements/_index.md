# Non-Functional Requirements Index — HKDN nội bộ một cơ sở

**Cập nhật:** 2026-12-10. [Phạm vi hiện hành](../../docs/REQUIREMENTS.md).

| ID | Yêu cầu | Ưu tiên | Scope status |
|---|---|---|---|
| [NFR.01](NFR.01-internal-data-access-control.md) | Phân quyền dữ liệu nội bộ của một cơ sở; giới hạn dữ liệu cư dân | Must Have | Active |
| [NFR.02](NFR.02-payment-reconciliation-latency.md) | Độ trễ và toàn vẹn đối soát webhook ngân hàng (ApiPay) | Must Have | **Active** |
| [NFR.03](NFR.03-personal-data-encryption.md) | Bảo vệ hồ sơ/file nhạy cảm (CCCD AES-256-GCM, Cloudflare R2) | Must Have | Active |
| [NFR.04](NFR.04-batch-billing-throughput.md) | Hiệu năng lập hóa đơn; phần tải chốt công tơ IoT để sau | Must Have | Active |
| [NFR.05](NFR.05-access-control-and-audit.md) | Phân quyền và audit nội bộ | Must Have | Active |

Phân quyền áp dụng ba role sản phẩm theo [ROLES.md](../../docs/ROLES.md); NFR.01/NFR.05 kiểm tra giới hạn hợp đồng/tài khoản/báo cáo/webhook của `manager` và phạm vi dữ liệu cá nhân của `resident`.
