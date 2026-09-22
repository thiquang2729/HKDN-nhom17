# Validation Report: HKDN Apartment Management System

**Ngày kiểm định:** 2026-09-22  
**Phạm vi:** Toàn bộ `.spec/`  
**Chuẩn:** Problem-Based SRS, ZigZag validation và canonical dotted IDs.

## Trạng thái sau khi sửa

Các lỗi cấu trúc và truy vết chính đã được sửa:

- Chuỗi CP.08 hiện là `CP.08 → CN.08.1 → FR.08.1.1`.
- Yêu cầu thanh toán thủ công hiện là `FR.02.4.1 → CN.02.4 → CP.02`.
- Ba FR của CP.00 đã có dòng Customer Problem.
- Software Glance đã bao phủ CP.00 và CP.08.
- Software Vision đã dùng đúng CN cho Feature 10/11/12.
- Traceability matrix đã bổ sung CP→CN coverage, CN→FR coverage và gap/orphan report.
- Các FR/NFR đã được chuẩn hóa statement và loại bỏ phần lớn chi tiết triển khai.
- NFR.02 đã thống nhất chỉ tiêu đo; NFR.04 được nâng thành Must Have.

## Kết quả kiểm tra tự động

| Kiểm tra | Kết quả |
|---|---:|
| Customer Problems | 9 |
| Customer Needs | 20 |
| Functional Requirements | 24 |
| Non-Functional Requirements | 4 |
| FR có ID/filename/metadata khớp | 24/24 |
| FR có CN đúng theo ID | 24/24 |
| FR có Customer Problem trace | 24/24 |
| CN có CP đúng theo ID | 20/20 |
| Mermaid bắt buộc ở Software Glance/Vision | Đạt |

## Các điểm còn cần quyết định trước khi baseline

### 1. Quy ước `CP.00`

`CP.00` phù hợp dạng dotted notation nhưng khác ví dụ đánh số bắt đầu từ `CP.01`. Hiện tại giữ nguyên để tránh cascade rename; cần ghi rõ đây là nhóm nghiệp vụ nền tảng hoặc đổi toàn bộ hệ thống sang bắt đầu từ `CP.01` trước khi freeze ID.

### 2. Scope gap

Các nội dung sau vẫn cần quyết định thêm requirement hoặc chuyển sang Future/Out of Scope:

- RBAC, authentication và Audit Log tổng quát.
- Backup/restore, availability, data retention và data deletion.
- Sổ quỹ thu-chi và cấu hình bảng giá/dịch vụ.
- Tra cứu hợp đồng, tài sản và hóa đơn PDF của cư dân.
- Phân tích lưu lượng ra/vào.

### 3. Chính sách offline

SC-01/SC-04 và các FR liên quan đã ghi nhận fallback, nhưng SLA cụ thể cho thiết bị offline vẫn cần chốt trong NFR/design.

### 4. Construction details

Các lựa chọn công nghệ như Redis, MQTT, RLS, event và lock đã được loại khỏi FR/NFR. Nếu cần giữ, phải chuyển vào `.spec/design/` và không đưa trở lại requirement files.

## Kết luận

**Đạt về cấu trúc và traceability cốt lõi.** Chưa nên đóng baseline sản phẩm cho đến khi chủ dự án chốt các scope gap, chính sách offline và quy ước `CP.00`.
