# Customer Needs: HKDN Apartment Management System

**Version:** 1.1.0 | **Created:** 2026-09-13 | **Last Updated:** 2026-09-13  
**Domain:** WHAT — Xác định kết quả đầu ra hệ thống phải mang lại (Step 3 of 5)  
**Prerequisites:** [01-customer-problems.md](file:///d:/Dev/Code/HKDN/.spec/01-customer-problems.md) và [02-software-glance.md](file:///d:/Dev/Code/HKDN/.spec/02-software-glance.md)

---

## Tổng quan phân bổ Outcome Classes (20 CNs)

| Nhóm kết quả (Outcome Class) | Số lượng | Tỷ lệ (%) | Ý nghĩa giá trị mang lại |
|---|---|---|---|
| **Information (Thông tin)** | 9 | 45% | Nhận thức trực quan mặt bằng, báo cáo, dữ liệu realtime và thông báo tức thời |
| **Control (Kiểm soát & Tự động hóa)** | 5 | 25% | Tự động chốt số IoT, gạch nợ Webhook, khóa phòng cọc, đồng bộ vân tay và nhắc việc bảo trì |
| **Construction (Tạo tác số)** | 6 | 30% | Tạo hợp đồng/cọc, mã VietQR động, phiếu báo hỏng, bảng tin, gạch nợ thủ công, nhập số liệu có ảnh và xuất mẫu tạm trú |
| **Entertainment (Giải trí)** | 0 | 0% | Không thuộc phạm vi phần mềm quản lý vận hành |
| **Tổng cộng** | **20 CNs** | **100%** | Phù hợp chuẩn phân bổ hệ thống B2B PropTech & IoT |

---

## Danh mục Customer Needs theo từng Customer Problem

### Nhóm giải quyết CP.00: Quản lý phân mảnh mặt bằng phòng, đặt cọc và hợp đồng thuê

#### CN.00.1
**Phát biểu:** Ban quản lý cơ sở cần hệ thống để **hiển thị sơ đồ mặt bằng các phòng trực quan dạng lưới (Matrix Board)** cập nhật màu sắc trạng thái theo thời gian thực (Trống, Đã cọc, Đang ở, Bảo trì, Sắp hết hạn).
- **Outcome Class:** Information
- **Traces to:** [CP.00](file:///d:/Dev/Code/HKDN/.spec/01-customer-problems.md#cp00-quản-lý-phân-mảnh-mặt-bằng-phòng-đặt-cọc-và-hợp-đồng-thuê)

#### CN.00.2
**Phát biểu:** Ban quản lý cơ sở cần hệ thống để **quản lý khép kín quy trình đặt cọc giữ chỗ và vòng đời hợp đồng thuê** (tự động khóa phòng khi nhận cọc, cảnh báo hết hạn trước 30/15 ngày và quyết toán thanh lý hoàn cọc minh bạch).
- **Outcome Class:** Control
- **Traces to:** [CP.00](file:///d:/Dev/Code/HKDN/.spec/01-customer-problems.md#cp00-quản-lý-phân-mảnh-mặt-bằng-phòng-đặt-cọc-và-hợp-đồng-thuê)

---

### Nhóm giải quyết CP.01: Thất thoát và sai lệch chỉ số năng lượng

#### CN.01.1
**Phát biểu:** Ban quản lý cần hệ thống quản lý căn hộ để **tự động kiểm soát và đóng băng chỉ số điện tiêu thụ** từ công tơ Wi-Fi của toàn bộ các phòng đúng 23:59 ngày chốt kỳ hàng tháng và hỗ trợ chốt tức thời khi thanh lý phòng.
- **Outcome Class:** Control
- **Traces to:** [CP.01](file:///d:/Dev/Code/HKDN/.spec/01-customer-problems.md#cp01-thất-thoát-và-sai-lệch-chỉ-số-năng-lượng)

#### CN.01.2
**Phát biểu:** Kỹ thuật viên và ban quản lý cần hệ thống quản lý căn hộ để **nhận biết tức thời cảnh báo công suất tiêu thụ vượt ngưỡng an toàn hoặc mất kết nối thiết bị** tại từng phòng 24/7.
- **Outcome Class:** Information
- **Traces to:** [CP.01](file:///d:/Dev/Code/HKDN/.spec/01-customer-problems.md#cp01-thất-thoát-và-sai-lệch-chỉ-số-năng-lượng)

#### CN.01.3
**Phát biểu:** Quản lý cơ sở cần hệ thống quản lý căn hộ để **tạo bản ghi chỉ số điện nước dự phòng kèm hình ảnh chụp mặt công tơ** đối soát cho những phòng chưa trang bị công tơ thông minh trước mỗi đợt xuất hóa đơn.
- **Outcome Class:** Construction
- **Traces to:** [CP.01](file:///d:/Dev/Code/HKDN/.spec/01-customer-problems.md#cp01-thất-thoát-và-sai-lệch-chỉ-số-năng-lượng)

---

### Nhóm giải quyết CP.02: Gian lận và chậm trễ trong đối soát thanh toán

#### CN.02.1
**Phát biểu:** Ban quản lý cần hệ thống quản lý căn hộ để **tạo mã thanh toán VietQR động nhúng sẵn số tiền chính xác và mã định danh hóa đơn** cho từng phòng trong mỗi chu kỳ thanh toán.
- **Outcome Class:** Construction
- **Traces to:** [CP.02](file:///d:/Dev/Code/HKDN/.spec/01-customer-problems.md#cp02-gian-lận-và-chậm-trễ-trong-đối-soát-thanh-toán)

#### CN.02.2
**Phát biểu:** Ban quản lý cần hệ thống quản lý căn hộ để **tự động kiểm soát và chuyển trạng thái hóa đơn sang đã thanh toán** trong vòng 30 giây kể từ khi nhận được tín hiệu Webhook chuyển khoản thành công từ ngân hàng (xử lý đủ các trường hợp chuyển thiếu hoặc chuyển thừa).
- **Outcome Class:** Control
- **Traces to:** [CP.02](file:///d:/Dev/Code/HKDN/.spec/01-customer-problems.md#cp02-gian-lận-và-chậm-trễ-trong-đối-soát-thanh-toán)

#### CN.02.3
**Phát biểu:** Kế toán và quản lý cơ sở cần hệ thống quản lý căn hộ để **biết danh sách công nợ chi tiết và danh sách phòng quá hạn thanh toán** cập nhật theo thời gian thực hàng ngày.
- **Outcome Class:** Information
- **Traces to:** [CP.02](file:///d:/Dev/Code/HKDN/.spec/01-customer-problems.md#cp02-gian-lận-và-chậm-trễ-trong-đối-soát-thanh-toán)

#### CN.02.4
**Phát biểu:** Kế toán và quản lý cơ sở cần hệ thống quản lý căn hộ để **thực hiện gạch nợ thủ công và ghi nhận thanh toán tiền mặt có đính kèm chứng từ đối soát** cho các giao dịch nộp trực tiếp hoặc chuyển khoản sai cú pháp.
- **Outcome Class:** Construction
- **Traces to:** [CP.02](file:///d:/Dev/Code/HKDN/.spec/01-customer-problems.md#cp02-gian-lận-và-chậm-trễ-trong-đối-soát-thanh-toán)

---

### Nhóm giải quyết CP.03: Lỗ hổng an ninh cổng ra vào và kiểm soát quyền cư trú

#### CN.03.1
**Phát biểu:** Ban quản lý cần hệ thống quản lý căn hộ để **tự động điều khiển và đồng bộ hóa quyền mở cổng vân tay** (kích hoạt khi hợp đồng có hiệu lực và thu hồi ngay khi kết thúc hoặc thanh lý, có hàng đợi xử lý khi thiết bị ngoại tuyến) trên thiết bị phần cứng kiểm soát ra vào.
- **Outcome Class:** Control
- **Traces to:** [CP.03](file:///d:/Dev/Code/HKDN/.spec/01-customer-problems.md#cp03-lỗ-hổng-an-ninh-cổng-ra-vào-và-kiểm-soát-quyền-cư-trú)

#### CN.03.2
**Phát biểu:** Nhân viên bảo vệ và quản lý cần hệ thống quản lý căn hộ để **giám sát nhật ký quẹt vân tay và nhận cảnh báo an ninh bất thường** (quét sai quá 5 lần hoặc ra vào trong khung giờ giới nghiêm) tại các cổng theo thời gian thực.
- **Outcome Class:** Information
- **Traces to:** [CP.03](file:///d:/Dev/Code/HKDN/.spec/01-customer-problems.md#cp03-lỗ-hổng-an-ninh-cổng-ra-vào-và-kiểm-soát-quyền-cư-trú)

---

### Nhóm giải quyết CP.04: Thiếu minh bạch trong giám sát chi phí năng lượng

#### CN.04.1
**Phát biểu:** Cư dân cần ứng dụng cư dân để **theo dõi công suất tiêu thụ điện tức thời và biểu đồ điện năng theo ngày/giờ** của phòng mình tại mọi thời điểm mở ứng dụng.
- **Outcome Class:** Information
- **Traces to:** [CP.04](file:///d:/Dev/Code/HKDN/.spec/01-customer-problems.md#cp04-thiếu-minh-bạch-trong-giám-sát-chi-phí-năng-lượng)

#### CN.04.2
**Phát biểu:** Cư dân cần ứng dụng cư dân để **biết số tiền điện dự báo tạm tính** được tính lũy tiến theo bảng giá bậc thang đồng nhất với hóa đơn phát hành.
- **Outcome Class:** Information
- **Traces to:** [CP.04](file:///d:/Dev/Code/HKDN/.spec/01-customer-problems.md#cp04-thiếu-minh-bạch-trong-giám-sát-chi-phí-năng-lượng)

---

### Nhóm giải quyết CP.05: Chậm trễ trong tiếp nhận và giải quyết sự cố, bảo trì tài sản

#### CN.05.1
**Phát biểu:** Cư dân cần ứng dụng cư dân để **tạo phiếu báo hỏng thiết bị trực tuyến kèm mô tả chi tiết, hình ảnh và video hiện trường** bất cứ khi nào phát sinh sự cố trong phòng.
- **Outcome Class:** Construction
- **Traces to:** [CP.05](file:///d:/Dev/Code/HKDN/.spec/01-customer-problems.md#cp05-chậm-trễ-trong-tiếp-nhận-và-giải-quyết-sự-cố-bảo-trì-tài-sản)

#### CN.05.2
**Phát biểu:** Cư dân và ban quản lý cần hệ thống quản lý căn hộ để **theo dõi tiến độ sửa chữa trên bảng Kanban, xác nhận nghiệm thu chất lượng và biết rõ phương án phân bổ chi phí sửa chữa** qua từng giai đoạn xử lý.
- **Outcome Class:** Information
- **Traces to:** [CP.05](file:///d:/Dev/Code/HKDN/.spec/01-customer-problems.md#cp05-chậm-trễ-trong-tiếp-nhận-và-giải-quyết-sự-cố-bảo-trì-tài-sản)

#### CN.05.3
**Phát biểu:** Ban quản lý cần hệ thống quản lý căn hộ để **tự động kiểm soát chu kỳ và nhắc nhở lịch bảo trì thiết bị định kỳ** trước 7 ngày đến hạn.
- **Outcome Class:** Control
- **Traces to:** [CP.05](file:///d:/Dev/Code/HKDN/.spec/01-customer-problems.md#cp05-chậm-trễ-trong-tiếp-nhận-và-giải-quyết-sự-cố-bảo-trì-tài-sản)

---

### Nhóm giải quyết CP.06: Thiếu kênh truyền thông và bảng tin tòa nhà tập trung

#### CN.06.1
**Phát biểu:** Ban quản lý cần hệ thống quản lý căn hộ để **soạn thảo và phát hành các thông báo tòa nhà chính thức** theo phạm vi từng tòa nhà hoặc toàn chuỗi.
- **Outcome Class:** Construction
- **Traces to:** [CP.06](file:///d:/Dev/Code/HKDN/.spec/01-customer-problems.md#cp06-thiếu-kênh-truyền-thông-và-bảng-tin-tòa-nhà-tập-trung)

#### CN.06.2
**Phát biểu:** Cư dân cần ứng dụng cư dân để **nhận thông báo tức thì và tra cứu danh mục bảng tin của ban quản lý** tại mọi thời điểm sinh sống trong tòa nhà.
- **Outcome Class:** Information
- **Traces to:** [CP.06](file:///d:/Dev/Code/HKDN/.spec/01-customer-problems.md#cp06-thiếu-kênh-truyền-thông-và-bảng-tin-tòa-nhà-tập-trung)

---

### Nhóm giải quyết CP.07: Báo cáo quản trị và kiểm soát dòng tiền chuỗi cơ sở bị phân mảnh

#### CN.07.1
**Phát biểu:** Chủ nhà và nhà đầu tư cần hệ thống quản lý căn hộ để **biết các chỉ số kinh doanh cốt lõi** (tỷ lệ lấp đầy phòng, doanh thu dự kiến so với thực thu, tổng nợ đọng và biểu đồ tiêu thụ năng lượng) trên toàn bộ các cơ sở theo thời gian thực.
- **Outcome Class:** Information
- **Traces to:** [CP.07](file:///d:/Dev/Code/HKDN/.spec/01-customer-problems.md#cp07-báo-cáo-quản-trị-và-kiểm-soát-dòng-tiền-chuỗi-cơ-sở-bị-phân-mảnh)
---

### Nhóm giải quyết CP.08: Rủi ro pháp lý và xử phạt hành chính do chậm trễ hoặc sai sót trong đăng ký tạm trú

#### CN.08.1
**Phát biểu:** Quản lý cơ sở cần hệ thống quản lý căn hộ để **tạo tệp xuất danh sách cư dân theo định dạng mẫu chuẩn hành chính** để thực hiện thủ tục khai báo tạm trú với cơ quan công an khi có phát sinh người thuê mới.
- **Outcome Class:** Construction
- **Traces to:** [CP.08](file:///d:/Dev/Code/HKDN/.spec/01-customer-problems.md#cp08-rủi-ro-pháp-lý-và-xử-phạt-hành-chính-do-chậm-trễ-hoặc-sai-sót-trong-đăng-ký-tạm-trú) và ràng buộc **Security & Privacy** trong Business Context

---

## Ma trận truy vết ZigZag (Traceability Matrix: CP ↔ CN)

| Customer Problem (CP) | Customer Needs tương ứng (CNs) | Độ phủ (Status) |
|---|---|---|
| **CP.00: Quản lý mặt bằng & hợp đồng** | CN.00.1 (Information), CN.00.2 (Control) | ✅ Đầy đủ |
| **CP.01: Thất thoát & sai lệch chỉ số điện** | CN.01.1 (Control), CN.01.2 (Information), CN.01.3 (Construction) | ✅ Đầy đủ |
| **CP.02: Gian lận & chậm trễ gạch nợ** | CN.02.1 (Construction), CN.02.2 (Control), CN.02.3 (Information), CN.02.4 (Construction) | ✅ Đầy đủ |
| **CP.03: Lỗ hổng an ninh cổng vân tay** | CN.03.1 (Control), CN.03.2 (Information) | ✅ Đầy đủ |
| **CP.04: Thiếu minh bạch chi phí điện** | CN.04.1 (Information), CN.04.2 (Information) | ✅ Đầy đủ |
| **CP.05: Chậm trễ sửa chữa & bảo trì thiết bị** | CN.05.1 (Construction), CN.05.2 (Information), CN.05.3 (Control) | ✅ Đầy đủ |
| **CP.06: Thiếu kênh bảng tin tòa nhà** | CN.06.1 (Construction), CN.06.2 (Information) | ✅ Đầy đủ |
| **CP.07: Phân mảnh báo cáo chuỗi cơ sở** | CN.07.1 (Information) | ✅ Đầy đủ |
| **CP.08: Rủi ro xử phạt chậm khai báo tạm trú** | CN.08.1 (Construction) | ✅ Đầy đủ |
