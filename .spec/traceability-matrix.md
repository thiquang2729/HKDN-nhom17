# Traceability Matrix: HKDN Apartment Management System

**Version:** 1.1.0 | **Created:** 2026-09-13 | **Last Updated:** 2026-09-13  
**Methodology:** Problem-Based SRS (Gorski & Stadzisz) & Axiomatic Design (Suh)  
**Traceability Chain:** Customer Problems (CP) → Customer Needs (CN) → Functional Requirements (FR) / Non-Functional Requirements (NFR)

---

## Ma trận Truy vết Đầy đủ (CP → CN → FR/NFR)

| Customer Problem (CP - WHY) | Customer Need (CN - WHAT) | Functional Requirement (FR - HOW) | Non-Functional Req (NFR) | Trạng thái |
|---|---|---|---|---|
| **CP.00: Quản lý mặt bằng & hợp đồng** (Obligation) | **CN.00.1** (Information): Hiển thị sơ đồ mặt bằng các phòng trực quan dạng lưới (Matrix Board) | [FR.00.1.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.00.1.1-visual-room-matrix-board.md) Sơ đồ mặt bằng phòng trực quan Matrix Board | [NFR.01](file:///d:/Dev/Code/HKDN/.spec/non-functional-requirements/NFR.01-multi-tenancy-data-isolation.md) | ✅ Hoàn chỉnh |
| | **CN.00.2** (Control): Quản lý khép kín quy trình đặt cọc giữ chỗ và vòng đời hợp đồng thuê | [FR.00.2.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.00.2.1-booking-deposit-management.md) Tiếp nhận cọc giữ phòng và tự động khóa mặt bằng<br>[FR.00.2.2](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.00.2.2-contract-lifecycle-and-settlement.md) Quản lý vòng đời hợp đồng thuê, cảnh báo hết hạn và quyết toán trả phòng | [NFR.03](file:///d:/Dev/Code/HKDN/.spec/non-functional-requirements/NFR.03-personal-data-encryption.md) | ✅ Hoàn chỉnh |
| **CP.01: Thất thoát & sai lệch chỉ số điện** (Obligation) | **CN.01.1** (Control): Tự động kiểm soát & đóng băng chỉ số điện lúc 23:59 và khi thanh lý | [FR.01.1.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.01.1.1-automatic-meter-freeze.md) Tự động chốt và đóng băng chỉ số điện IoT lúc 23:59<br>[FR.01.1.2](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.01.1.2-on-demand-meter-freeze.md) Chốt và đóng băng chỉ số điện tức thời theo yêu cầu khi trả phòng | [NFR.04](file:///d:/Dev/Code/HKDN/.spec/non-functional-requirements/NFR.04-batch-billing-throughput.md) | ✅ Hoàn chỉnh |
| | **CN.01.2** (Information): Cảnh báo quá tải điện và mất kết nối công tơ | [FR.01.2.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.01.2.1-power-overload-alert.md) Cảnh báo quá tải công suất điện tiêu thụ tức thời và mất tín hiệu công tơ | - | ✅ Hoàn chỉnh |
| | **CN.01.3** (Construction): Ghi nhận chỉ số dự phòng có ảnh chụp công tơ | [FR.01.3.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.01.3.1-manual-meter-entry-with-photo.md) Nhập chỉ số điện nước thủ công kèm ảnh chụp đối soát | - | ✅ Hoàn chỉnh |
| **CP.02: Gian lận & chậm trễ gạch nợ** (Obligation) | **CN.02.1** (Construction): Tạo mã VietQR thanh toán động theo hóa đơn | [FR.02.1.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.02.1.1-batch-invoice-generation.md) Sinh hóa đơn tiền thuê và dịch vụ hàng loạt qua hàng đợi (có kiểm tra dữ liệu)<br>[FR.02.1.2](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.02.1.2-dynamic-vietqr-generation.md) Tạo mã thanh toán VietQR động nhúng số tiền và mã hóa đơn | [NFR.04](file:///d:/Dev/Code/HKDN/.spec/non-functional-requirements/NFR.04-batch-billing-throughput.md) | ✅ Hoàn chỉnh |
| | **CN.02.2** (Control): Tự động xác minh giao dịch và cập nhật đúng trạng thái hóa đơn khi có thông báo thanh toán | [FR.02.2.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.02.2.1-automated-webhook-reconciliation.md) Tự động xác thực và cập nhật trạng thái hóa đơn trong các kịch bản thanh toán đủ, thiếu hoặc thừa | [NFR.02](file:///d:/Dev/Code/HKDN/.spec/non-functional-requirements/NFR.02-payment-reconciliation-latency.md) | ✅ Hoàn chỉnh |
| | **CN.02.3** (Information): Danh sách công nợ và phòng quá hạn thanh toán | [FR.02.3.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.02.3.1-debt-and-overdue-tracking.md) Giám sát danh sách công nợ và cảnh báo nợ đọng quá hạn | - | ✅ Hoàn chỉnh |
| | **CN.02.4** (Construction): Gạch nợ thủ công và thanh toán tiền mặt có đối soát | [FR.02.4.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.02.4.1-manual-payment-reconciliation.md) Gạch nợ hóa đơn thủ công và ghi nhận thanh toán tiền mặt có đối soát | - | ✅ Hoàn chỉnh |
| **CP.03: Lỗ hổng an ninh cổng vân tay** (Obligation) | **CN.03.1** (Control): Đồng bộ tự động quyền mở cổng vân tay theo hợp đồng và hỗ trợ ngoại tuyến | [FR.03.1.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.03.1.1-biometric-access-activation.md) Tự động kích hoạt quyền mở cổng vân tay theo hiệu lực hợp đồng và ngày nhận phòng<br>[FR.03.1.2](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.03.1.2-biometric-access-revocation.md) Tự động thu hồi và khóa mã vân tay khi hợp đồng kết thúc (hỗ trợ ngoại tuyến) | [NFR.03](file:///d:/Dev/Code/HKDN/.spec/non-functional-requirements/NFR.03-personal-data-encryption.md) | ✅ Hoàn chỉnh |
| | **CN.03.2** (Information): Nhật ký quẹt cổng và cảnh báo an ninh | [FR.03.2.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.03.2.1-realtime-access-logs-and-alerts.md) Giám sát nhật ký mở cổng thời gian thực và cảnh báo an ninh | - | ✅ Hoàn chỉnh |
| **CP.04: Thiếu minh bạch chi phí điện** (Expectation) | **CN.04.1** (Information): Giám sát công suất tức thời và biểu đồ điện | [FR.04.1.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.04.1.1-resident-realtime-power-monitor.md) Giám sát công suất tiêu thụ điện thời gian thực và đồ thị ngày/giờ | - | ✅ Hoàn chỉnh |
| | **CN.04.2** (Information): Dự báo tiền điện tạm tính theo bậc thang (đồng nhất lõi) | [FR.04.2.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.04.2.1-projected-energy-cost-estimation.md) Tính toán và hiển thị số tiền điện dự báo tạm tính theo bậc thang (Đồng nhất lõi tính giá) | - | ✅ Hoàn chỉnh |
| **CP.05: Chậm trễ sửa chữa & bảo trì thiết bị** (Expectation) | **CN.05.1** (Construction): Phiếu báo hỏng thiết bị trực tuyến kèm media | [FR.05.1.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.05.1.1-issue-ticket-submission.md) Tạo phiếu báo hỏng thiết bị trực tuyến kèm ảnh và video | - | ✅ Hoàn chỉnh |
| | **CN.05.2** (Information): Tiến độ sửa chữa Kanban, nghiệm thu & Sổ phụ thu | [FR.05.2.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.05.2.1-kanban-issue-dispatch-and-costing.md) Điều phối ticket sự cố trên bảng Kanban, nghiệm thu cư dân và phân bổ chi phí | - | ✅ Hoàn chỉnh |
| | **CN.05.3** (Control): Kiểm soát chu kỳ & nhắc lịch bảo trì thiết bị | [FR.05.3.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.05.3.1-preventive-maintenance-scheduler.md) Quản lý vòng đời và tự động nhắc lịch bảo trì thiết bị trước 7 ngày | - | ✅ Hoàn chỉnh |
| **CP.06: Thiếu kênh bảng tin tòa nhà** (Expectation) | **CN.06.1** (Construction): Soạn thảo & phát hành thông báo tòa nhà | [FR.06.1.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.06.1.1-notice-broadcast-management.md) Soạn thảo và phát hành thông báo tòa nhà theo cơ sở | - | ✅ Hoàn chỉnh |
| | **CN.06.2** (Information): Cư dân nhận thông báo & tra cứu bảng tin | [FR.06.2.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.06.2.1-resident-notice-board-feed.md) Nhận thông báo tức thì và tra cứu bảng tin trên Cổng Cư dân | - | ✅ Hoàn chỉnh |
| **CP.07: Phân mảnh báo cáo chuỗi cơ sở** (Hope) | **CN.07.1** (Information): Dashboard quản trị kinh doanh chuỗi BĐS | [FR.07.1.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.07.1.1-multi-facility-analytics-dashboard.md) Dashboard phân tích kinh doanh và dòng tiền chuỗi cơ sở | [NFR.01](file:///d:/Dev/Code/HKDN/.spec/non-functional-requirements/NFR.01-multi-tenancy-data-isolation.md) | ✅ Hoàn chỉnh |
| **CP.08: Rủi ro xử phạt chậm khai báo tạm trú** (Obligation) | **CN.08.1** (Construction): Xuất dữ liệu cư dân theo mẫu chuẩn khai báo tạm trú công an | [FR.08.1.1](file:///d:/Dev/Code/HKDN/.spec/functional-requirements/FR.08.1.1-residence-declaration-export.md) Xuất dữ liệu cư dân theo mẫu chuẩn khai báo tạm trú công an | [NFR.03](file:///d:/Dev/Code/HKDN/.spec/non-functional-requirements/NFR.03-personal-data-encryption.md) | ✅ Hoàn chỉnh |

---

## Đánh giá Chất lượng Ma trận Truy vết (Quality Metrics)
- **100% CPs** (từ CP.00 đến CP.08, gồm 9 CPs chuẩn hóa) được giải quyết bởi ít nhất một CN.
- **100% CNs** (20 CNs) được giải quyết bởi tối thiểu một FR.
- **24 FRs** đều có nguồn gốc rõ ràng (No Orphan FRs), loại bỏ tình trạng phát triển dư thừa (Gold Plating).
- **Tính độc lập thiết kế (Axiomatic Design):** Các điểm phụ thuộc chéo còn lại đã được đánh dấu để rà soát; chi tiết kiến trúc được quản lý riêng trong tài liệu design.
- **Hỗ trợ ngoại tuyến & Tính bất biến:** Yêu cầu fallback cho thiết bị và kiểm tra dữ liệu trước khi sinh bill đã được ghi nhận; SLA cụ thể cần được chốt trong NFR/design.

## CP → CN Coverage Matrix

| CP | CN bao phủ | Độ phủ |
|---|---|---|
| CP.00 | CN.00.1, CN.00.2 | C |
| CP.01 | CN.01.1, CN.01.2, CN.01.3 | C |
| CP.02 | CN.02.1, CN.02.2, CN.02.3, CN.02.4 | C |
| CP.03 | CN.03.1, CN.03.2 | C |
| CP.04 | CN.04.1, CN.04.2 | C |
| CP.05 | CN.05.1, CN.05.2, CN.05.3 | C |
| CP.06 | CN.06.1, CN.06.2 | C |
| CP.07 | CN.07.1 | C |
| CP.08 | CN.08.1 | C |

**Legend:** `C` = Complete.

## CN → FR Coverage Matrix

| CN | FR bao phủ | Độ phủ |
|---|---|---|
| CN.00.1 | FR.00.1.1 | C |
| CN.00.2 | FR.00.2.1, FR.00.2.2 | C |
| CN.01.1 | FR.01.1.1, FR.01.1.2 | C |
| CN.01.2 | FR.01.2.1 | C |
| CN.01.3 | FR.01.3.1 | C |
| CN.02.1 | FR.02.1.1, FR.02.1.2 | C |
| CN.02.2 | FR.02.2.1 | C |
| CN.02.3 | FR.02.3.1 | C |
| CN.02.4 | FR.02.4.1 | C |
| CN.03.1 | FR.03.1.1, FR.03.1.2 | C |
| CN.03.2 | FR.03.2.1 | C |
| CN.04.1 | FR.04.1.1 | C |
| CN.04.2 | FR.04.2.1 | C |
| CN.05.1 | FR.05.1.1 | C |
| CN.05.2 | FR.05.2.1 | C |
| CN.05.3 | FR.05.3.1 | C |
| CN.06.1 | FR.06.1.1 | C |
| CN.06.2 | FR.06.2.1 | C |
| CN.07.1 | FR.07.1.1 | C |
| CN.08.1 | FR.08.1.1 | C |

## Gap, Orphan và Redundancy Report

| Loại | Kết quả | Hành động |
|---|---|---|
| Uncovered CP | Không còn sau khi sửa CP.08 → CN.08.1 | Duy trì kiểm tra sau mỗi lần thêm CP. |
| Orphan CN | Không phát hiện | Mọi CN đều có CP và FR hợp lệ. |
| Orphan FR | Không phát hiện | Mọi FR đều có CN hợp lệ. |
| Coupled FR | Một số FR liên quan đến billing, settlement và notification | Tách construction details sang design; rà soát lại khi phân rã FR. |
| Scope gap | Backup/restore, availability, data retention/deletion và phân tích lưu lượng ra/vào chưa có requirement độc lập | Thêm requirement hoặc chuyển mục tương ứng sang Future/Out of Scope. |

## Cross-cutting NFR Coverage

| NFR | Phạm vi |
|---|---|
| NFR.01 | Cô lập tenant trên toàn bộ 24 FR |
| NFR.02 | FR.02.2.1 |
| NFR.03 | FR xử lý dữ liệu cá nhân, sinh trắc học, chứng từ và xuất dữ liệu |
| NFR.04 | FR.01.1.1 và FR.02.1.1 |
| NFR.05 | Các FR có thao tác quản trị, thanh toán, ra vào hoặc xuất dữ liệu nhạy cảm |

**Trạng thái validation:** Pass về cấu trúc ID và CP → CN → FR sau các chỉnh sửa trên; các scope gap và NFR quality cần được chốt trước khi phát hành bản baseline.
