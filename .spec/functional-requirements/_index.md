# Functional Requirements Index

**Project:** HKDN Apartment Management System  
**Version:** 1.1.0 | **Last Updated:** 2026-09-13  
**Domain:** HOW — Danh mục chi tiết các yêu cầu chức năng (Step 5 of 5)

---

## Danh mục Yêu cầu Chức năng Toàn diện (24 FRs)

### Phân hệ 0: Quản lý Mặt bằng & Vòng đời Cư dân (Core Operations)
| FR ID | Tên yêu cầu chức năng | Traces to (CN) | Mức độ ưu tiên | Trạng thái |
|---|---|---|---|---|
| [FR.00.1.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.00.1.1-visual-room-matrix-board.md) | Hiển thị và điều hướng sơ đồ mặt bằng trực quan Matrix Board | CN.00.1 | Must Have | Approved |
| [FR.00.2.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.00.2.1-booking-deposit-management.md) | Tiếp nhận cọc giữ phòng và tự động khóa mặt bằng | CN.00.2 | Must Have | Approved |
| [FR.00.2.2](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.00.2.2-contract-lifecycle-and-settlement.md) | Quản lý vòng đời hợp đồng thuê, cảnh báo hết hạn và quyết toán trả phòng | CN.00.2 | Must Have | Approved |

### Phân hệ 1: Năng lượng & Công tơ IoT (Energy Management)
| FR ID | Tên yêu cầu chức năng | Traces to (CN) | Mức độ ưu tiên | Trạng thái |
|---|---|---|---|---|
| [FR.01.1.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.01.1.1-automatic-meter-freeze.md) | Tự động chốt và đóng băng chỉ số điện IoT lúc 23:59 | CN.01.1 | Must Have | Approved |
| [FR.01.1.2](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.01.1.2-on-demand-meter-freeze.md) | Chốt và đóng băng chỉ số điện tức thời theo yêu cầu khi trả phòng | CN.01.1 | Must Have | Approved |
| [FR.01.2.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.01.2.1-power-overload-alert.md) | Cảnh báo quá tải công suất điện tức thời và mất tín hiệu công tơ | CN.01.2 | Must Have | Approved |
| [FR.01.3.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.01.3.1-manual-meter-entry-with-photo.md) | Nhập chỉ số điện nước thủ công kèm ảnh chụp đối soát | CN.01.3 | Must Have | Approved |

### Phân hệ 2: Hóa đơn & Đối soát Thanh toán (Billing & Reconciliation)
| FR ID | Tên yêu cầu chức năng | Traces to (CN) | Mức độ ưu tiên | Trạng thái |
|---|---|---|---|---|
| [FR.02.1.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.02.1.1-batch-invoice-generation.md) | Sinh hóa đơn tiền thuê và dịch vụ hàng loạt qua hàng đợi (có kiểm tra dữ liệu) | CN.02.1 | Must Have | Approved |
| [FR.02.1.2](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.02.1.2-dynamic-vietqr-generation.md) | Tạo mã thanh toán VietQR động nhúng số tiền và mã hóa đơn | CN.02.1 | Must Have | Approved |
| [FR.02.2.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.02.2.1-automated-webhook-reconciliation.md) | Tự động xác thực và gạch nợ hóa đơn tức thì qua Webhook | CN.02.2 | Must Have | Approved |
| [FR.02.3.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.02.3.1-debt-and-overdue-tracking.md) | Giám sát danh sách công nợ và cảnh báo nợ đọng quá hạn | CN.02.3 | Must Have | Approved |
| [FR.02.4.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.02.4.1-manual-payment-reconciliation.md) | Gạch nợ hóa đơn thủ công và ghi nhận thanh toán tiền mặt có đối soát | CN.02.4 | Must Have | Approved |

### Phân hệ 3: Kiểm soát An ninh & Cổng Vân tay (Access Control)
| FR ID | Tên yêu cầu chức năng | Traces to (CN) | Mức độ ưu tiên | Trạng thái |
|---|---|---|---|---|
| [FR.03.1.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.03.1.1-biometric-access-activation.md) | Tự động kích hoạt quyền mở cổng vân tay theo hiệu lực hợp đồng và ngày nhận phòng | CN.03.1 | Must Have | Approved |
| [FR.03.1.2](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.03.1.2-biometric-access-revocation.md) | Tự động thu hồi và khóa mã vân tay khi hợp đồng kết thúc (hỗ trợ ngoại tuyến) | CN.03.1 | Must Have | Approved |
| [FR.03.2.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.03.2.1-realtime-access-logs-and-alerts.md) | Giám sát nhật ký mở cổng thời gian thực và cảnh báo an ninh | CN.03.2 | Must Have | Approved |

### Phân hệ 4: Cổng Cư dân & Giám sát Năng lượng (Resident Portal)
| FR ID | Tên yêu cầu chức năng | Traces to (CN) | Mức độ ưu tiên | Trạng thái |
|---|---|---|---|---|
| [FR.04.1.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.04.1.1-resident-realtime-power-monitor.md) | Giám sát công suất tiêu thụ điện thời gian thực và đồ thị ngày/giờ | CN.04.1 | Should Have | Approved |
| [FR.04.2.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.04.2.1-projected-energy-cost-estimation.md) | Tính toán và hiển thị số tiền điện dự báo tạm tính theo bậc thang (Đồng nhất lõi tính giá) | CN.04.2 | Should Have | Approved |

### Phân hệ 5: Sự cố & Bảo trì Thiết bị (Issue & Maintenance)
| FR ID | Tên yêu cầu chức năng | Traces to (CN) | Mức độ ưu tiên | Trạng thái |
|---|---|---|---|---|
| [FR.05.1.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.05.1.1-issue-ticket-submission.md) | Tạo phiếu báo hỏng thiết bị trực tuyến kèm ảnh và video | CN.05.1 | Should Have | Approved |
| [FR.05.2.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.05.2.1-kanban-issue-dispatch-and-costing.md) | Điều phối ticket sự cố trên bảng Kanban, nghiệm thu cư dân và phân bổ chi phí | CN.05.2 | Should Have | Approved |
| [FR.05.3.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.05.3.1-preventive-maintenance-scheduler.md) | Quản lý vòng đời và tự động nhắc lịch bảo trì thiết bị trước 7 ngày | CN.05.3 | Should Have | Approved |

### Phân hệ 6: Bảng tin Tòa nhà (Digital Notice Board)
| FR ID | Tên yêu cầu chức năng | Traces to (CN) | Mức độ ưu tiên | Trạng thái |
|---|---|---|---|---|
| [FR.06.1.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.06.1.1-notice-broadcast-management.md) | Soạn thảo và phát hành thông báo tòa nhà theo cơ sở | CN.06.1 | Should Have | Approved |
| [FR.06.2.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.06.2.1-resident-notice-board-feed.md) | Nhận thông báo tức thì và tra cứu bảng tin trên Cổng Cư dân | CN.06.2 | Should Have | Approved |

### Phân hệ 7: Báo cáo Quản trị & Tuân thủ Hành chính (Analytics & Compliance)
| FR ID | Tên yêu cầu chức năng | Traces to (CN) | Mức độ ưu tiên | Trạng thái |
|---|---|---|---|---|
| [FR.07.1.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.07.1.1-multi-facility-analytics-dashboard.md) | Dashboard phân tích kinh doanh và dòng tiền chuỗi cơ sở | CN.07.1 | Should Have | Approved |
| [FR.08.1.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.08.1.1-residence-declaration-export.md) | Xuất dữ liệu cư dân theo mẫu chuẩn khai báo tạm trú công an | CN.08.1 | Must Have | Approved |
