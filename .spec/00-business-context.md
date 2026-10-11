# Business Context: HKDN Apartment Management System

**Version:** 1.0.0 | **Created:** 2026-09-13 | **Last Updated:** 2026-09-13

## Project Identity

| Field | Value |
|-------|-------|
| **Project Name** | HKDN Apartment Management System |
| **Business Domain** | Quản lý bất động sản cho thuê (Căn hộ dịch vụ, Nhà trọ) & PropTech SaaS |
| **Purpose** | Cung cấp nền tảng SaaS quản lý căn hộ dịch vụ và dãy trọ toàn diện, tự động hóa các khâu chốt chỉ số năng lượng và gạch nợ thanh toán trong phạm vi dữ liệu, thiết bị và giao dịch đủ điều kiện, qua đó giảm sai sót và thất thoát doanh thu. |
| **Inception Date** | 2026-09 |

---

## Business Principles

### BP-001: Tự động hóa chốt chỉ số năng lượng IoT
**Statement:** Chỉ số điện tiêu thụ của các phòng lắp công tơ thông minh và đang kết nối phải được hệ thống tự động chụp và đóng băng vào đúng thời điểm chốt kỳ (mặc định 23:59 ngày chốt tháng); trường hợp mất kết nối phải chuyển sang quy trình fallback có kiểm soát.  
**Class:** Mandatory  
**Rationale:** Chốt số thủ công bằng tay mất nhiều nhân lực, dễ sai số, dễ phát sinh gian lận và là nguồn cơn gây tranh chấp, khiếu nại giữa cư dân và ban quản lý.

### BP-002: Tự động đối soát và gạch nợ thanh toán tức thời
**Statement:** Mỗi hóa đơn hàng tháng phải được gắn mã VietQR động chứa chính xác số tiền và mã định danh hóa đơn; khi có tín hiệu Webhook từ ngân hàng/cổng thanh toán, hệ thống phải tự động xác thực và gạch nợ ngay lập tức mà không cần nhân sự đối soát bằng tay.  
**Class:** Mandatory  
**Rationale:** Đối soát tiền thuê qua hình ảnh chụp biên lai chuyển khoản rất tốn công và có nguy cơ bị làm giả biên lai (fake bill), gây thất thoát tài chính trực tiếp cho chủ nhà.

### BP-003: Cô lập dữ liệu đa người thuê (Multi-tenancy Isolation)
**Statement:** Nền tảng SaaS phải đảm bảo cô lập dữ liệu tuyệt đối giữa các chủ nhà / chuỗi cơ sở (tenants). Không một tenant nào có thể xem hoặc truy cập dữ liệu tài chính, khách thuê hay thiết bị của tenant khác.  
**Class:** Mandatory  
**Rationale:** Đây là yêu cầu sống còn của một sản phẩm SaaS B2B để đảm bảo tính bảo mật và tuân thủ dữ liệu khách hàng doanh nghiệp.

### BP-004: Kiểm soát an ninh sinh trắc học gắn liền với vòng đời hợp đồng
**Statement:** Quyền truy cập cổng ra vào tòa nhà qua vân tay chỉ được cấp phát khi có đặt cọc/hợp đồng hợp lệ và bắt buộc phải tự động thu hồi ngay khi hợp đồng kết thúc hoặc thanh lý.  
**Class:** Guiding  
**Rationale:** Ngăn chặn triệt để tình trạng khách cũ đã trả phòng nhưng vẫn giữ quyền ra vào tòa nhà, gây mất an ninh trật tự cho các cư dân hiện hữu.

### BP-005: Minh bạch chi phí và trải nghiệm số cho cư dân
**Statement:** Cư dân phải được cung cấp công cụ trực quan để theo dõi công suất tiêu thụ realtime, dự báo tiền điện tạm tính và kiểm tra chi tiết bảng kê từng loại chi phí trong hóa đơn.  
**Class:** Guiding  
**Rationale:** Giúp cư dân chủ động kiểm soát chi tiêu, tăng niềm tin với ban quản lý và nâng cao tính chuyên nghiệp của cơ sở lưu trú.

### BP-006: Khả năng dự phòng và ghi nhận ngoại tuyến (Offline & Fallback Tolerance)
**Statement:** Nền tảng nên hỗ trợ cơ chế ghi nhận dự phòng (nhập tay chỉ số kèm ảnh chụp công tơ) cho những phòng chưa trang bị thiết bị IoT, đồng thời hỗ trợ lưu giữ nhật ký thiết bị khi mất mạng tạm thời.  
**Class:** Aspirational  
**Rationale:** Đảm bảo tính khả thi khi triển khai tại các cơ sở hạ tầng cũ đang trong giai đoạn nâng cấp hoặc khi có sự cố đường truyền mạng.

---

## Stakeholders

| Role | Name/Group | Interest | Influence |
|------|------------|----------|-----------|
| **Sponsor / Super Admin** | Đơn vị phát triển nền tảng SaaS HKDN | Hiệu quả kinh doanh sản phẩm, sự ổn định của hệ thống, bảo mật đa người thuê, mở rộng lượng tenant. | Quyết định cao nhất (Decision Authority) |
| **Customer / Chủ nhà (Landlord)** | Chủ sở hữu chuỗi căn hộ, dãy trọ | Tối ưu hóa doanh thu, giảm thất thoát tiền điện nước, giảm chi phí nhân sự vận hành, kiểm soát dòng tiền ròng minh bạch. | Quyết định mua & cấu hình (Decision) |
| **User / Quản lý cơ sở (Building Manager)** | Quản lý tòa nhà, lễ tân | Quản lý hợp đồng, sơ đồ phòng trực quan, theo dõi hóa đơn, tiếp nhận và điều phối sự cố nhanh chóng. | Phản hồi trải nghiệm sử dụng (Usage Feedback) |
| **User / Kỹ thuật viên & Bảo vệ** | Nhân viên kỹ thuật, bảo vệ tòa nhà | Nhận cảnh báo an ninh cổng vân tay, cảnh báo quá tải điện, tiếp nhận lịch bảo trì thiết bị và sửa chữa ticket sự cố. | Đóng góp nghiệp vụ kỹ thuật (Technical Input) |
| **Customer / Cư dân (Residents / Tenants)** | Người thuê phòng sinh sống | Tiện lợi khi thanh toán VietQR, minh bạch tiền điện nước realtime, an ninh ra vào, phản ánh sự cố nhanh. | Trải nghiệm & Yêu cầu tính năng (Value Delivery) |
| **Regulator / Cơ quan nhà nước** | Công an khu vực, cơ quan quản lý tạm trú | Khai báo tạm trú, tạm vắng đúng biểu mẫu và dữ liệu định danh cư dân chính xác. | Ràng buộc pháp lý (Constraints) |

---

## Current Situation

### Current Process
- Quản lý cơ sở phải đi bộ đến từng phòng vào ngày cuối tháng để ghi chép chỉ số công tơ điện nước vào sổ tay hoặc bảng tính Excel.
- Hóa đơn được tính thủ công, in giấy gửi vào cửa phòng hoặc nhắn tin qua Zalo cho từng người thuê.
- Cư dân chuyển khoản ngân hàng rồi chụp ảnh màn hình biên lai gửi cho quản lý; người quản lý phải mở sao kê tài khoản ngân hàng để so khớp và gạch nợ thủ công.
- Cửa ra vào dùng chìa cơ hoặc máy vân tay độc lập; khi người thuê chuyển đi, quản lý thường quên xóa vân tay trên máy, dẫn đến lỗ hổng an ninh.
- Lịch bảo trì thiết bị (máy lạnh, bình nóng lạnh, máy giặt) ghi nhớ rời rạc, thường chỉ xử lý khi thiết bị đã hỏng hóc.

### Pain Points
- **Sai sót & Thất thoát số liệu:** Ghi chép thủ công dễ nhầm lẫn số điện/nước hoặc nhân viên gian lận số liệu.
- **Gian lận thanh toán:** Nguy cơ biên lai chuyển khoản giả mạo qua hình ảnh, mất hàng giờ để đối soát tài khoản ngân hàng.
- **Mất an ninh:** Người thuê cũ đã thanh lý hợp đồng vẫn có thể tự do mở cổng ra vào tòa nhà.
- **Tranh chấp chi phí:** Cư dân nghi ngờ số điện nhảy vọt vào cuối tháng nhưng không có dữ liệu đối chứng hàng ngày.
- **Thiết bị nhanh xuống cấp:** Không có lịch nhắc bảo dưỡng định kỳ (vệ sinh điều hòa, máy bơm, bình PCCC), làm tăng chi phí sửa chữa đột xuất.

### Existing Systems
- Bảng tính Microsoft Excel / Google Sheets quản lý phòng và tính toán tiền thuê.
- Ứng dụng chat Zalo / Messenger để liên lạc và gửi thông báo, tiếp nhận báo hỏng.
- Ứng dụng Mobile Banking cá nhân để kiểm tra biến động số dư.
- Thiết bị máy chấm công / vân tay ngoại tuyến (offline standalone).

### What Works Well
- Quy định hợp đồng thuê và các điều khoản đặt cọc đã có sẵn mẫu chuẩn.
- Bảng giá dịch vụ và biểu giá điện nước bậc thang đã được thiết lập rõ ràng.
- Các thiết bị phần cứng công tơ Wi-Fi và máy kiểm soát vân tay chuẩn kết nối mạng sẵn có trên thị trường.

---

## Domain Boundaries

### In Scope
1. **Nền tảng Quản trị Trung tâm (Web Portal dành cho Chủ nhà & Ban quản lý):**
   - Quản lý đa cơ sở, danh mục phòng và sơ đồ mặt bằng trực quan (Visual Matrix Board).
   - Quản lý cư dân, dữ liệu CCCD, xuất file mẫu khai báo tạm trú và quy trình hợp đồng/cọc/trả phòng.
    - Tích hợp IoT: Giám sát tải điện trực tiếp và chốt số tự động lúc 23:59 đối với công tơ Wi-Fi đủ điều kiện.
   - Tích hợp sinh trắc học: Đồng bộ vân tay, tự động kích hoạt/thu hồi quyền mở cổng theo hợp đồng, giám sát nhật ký ra vào.
   - Engine tính giá lũy tiến bậc thang và nhập dữ liệu dự phòng có ảnh chụp công tơ.
   - Quản lý lịch bảo trì thiết bị định kỳ, nhắc việc tự động qua Background Job/Dashboard/Email.
   - Sinh hóa đơn hàng loạt qua hàng đợi (Queue), mã VietQR động, tự động gạch nợ qua Webhook ngân hàng và sổ quỹ thu chi.
   - Bảng điều phối sự cố Kanban và phân bổ chi phí sửa chữa.
   - Báo cáo phân tích doanh thu, tỷ lệ lấp đầy, dòng tiền và biểu đồ tiêu thụ năng lượng.
   - Phân quyền người dùng (Super Admin, Chủ nhà, Quản lý, Kỹ thuật/Bảo vệ) và Audit Log hệ thống.
2. **Cổng thông tin Cư dân (Resident Portal - Web Responsive / Mobile App):**
   - Tra cứu hợp đồng, danh mục tài sản bàn giao.
   - Giám sát điện năng realtime: Công suất tức thời, biểu đồ ngày/giờ, dự báo tiền điện tạm tính.
   - Tra cứu hóa đơn chi tiết, nút thanh toán VietQR động và tải hóa đơn PDF.
   - Xem nhật ký quẹt vân tay cá nhân, gửi ticket báo hỏng và xem bảng tin tòa nhà.
3. **Kiến trúc Multi-tenant SaaS:** Đảm bảo bảo mật cô lập dữ liệu giữa các chủ nhà.

### Out of Scope
- Trực tiếp sản xuất thiết bị phần cứng IoT hoặc firmware (hệ thống chỉ giao tiếp với thiết bị thông qua các giao thức chuẩn như MQTT / HTTP REST API).
- Xử lý các thủ tục pháp lý tranh chấp hợp đồng ngoài đời thực.
- Nghiệp vụ kế toán tài chính doanh nghiệp phức tạp (chuẩn kế toán thuế, khấu hao tài sản doanh nghiệp lớn - ERP).

### Adjacent Systems
- **Cổng thanh toán / Ngân hàng Open Banking:** Cung cấp hạ tầng sinh mã VietQR động và bắn Webhook thông báo biến động số dư (Casso, SePay, VietQR API hoặc Open Banking).
- **IoT Broker / Cloud (MQTT Broker):** Trung gian nhận và truyền tải dữ liệu tức thời từ các công tơ điện Wi-Fi thông minh.
- **Hardware Access Control Gateway:** Bộ điều khiển cổng vân tay (kết nối qua SDK/API mạng nội bộ hoặc Cloud).
- **Hệ thống gửi thông báo (Notification Services):** Mail server (SMTP), SMS Gateway hoặc Zalo ZNS API.

### Future Considerations
- Mở rộng hỗ trợ đồng hồ nước thông minh tự động (khi chi phí thiết bị đồng hồ nước IoT đạt mức tối ưu).
- Tích hợp khóa thông minh cho từng cửa phòng riêng biệt (Smart Door Locks BLE/Zigbee).
- Áp dụng AI phân tích phát hiện bất thường tiêu thụ điện (phát hiện rò rỉ điện hoặc sự cố chập cháy ngầm).

---

## Constraints

| Category | Constraint | Impact |
|----------|-----------|--------|
| **Technical** | Hệ thống phải xử lý tải đồng thời cao khi chốt số điện hàng loạt vào 23:59 và nhận các Webhook thanh toán tức thời. Cần hạ tầng Message Queue (Redis / RabbitMQ). | Yêu cầu kiến trúc backend phân tán, hàng đợi bất đồng bộ và cơ chế bảo vệ Idempotency khi nhận webhook ngân hàng. |
| **Security & Privacy** | Lưu trữ thông tin định danh cư dân (CCCD 2 mặt, số điện thoại, biển số xe) phải tuân thủ Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân. | Bắt buộc mã hóa dữ liệu nhạy cảm ở trạng thái nghỉ (at rest) và trong khi truyền (in transit). |
| **Multi-tenancy** | Cơ sở dữ liệu và logic phân quyền phải tuyệt đối ngăn chặn rò rỉ chéo dữ liệu giữa các chủ nhà (Cross-tenant data leak). | Cần thiết kế kiến trúc cô lập dữ liệu theo Tenant ID nghiêm ngặt ở mọi tầng truy vấn. |
| **Operational** | Vẫn tồn tại một số phòng/cơ sở chưa có công tơ IoT hoặc trong giai đoạn mất kết nối mạng. | Phải thiết kế giao diện nhập liệu thủ công dự phòng kèm tính năng bắt buộc đính kèm ảnh chụp công tơ để đối chứng. |

---

## Success Criteria

| ID | Criterion | Measure | Target |
|----|-----------|---------|--------|
| **SC-01** | Tự động hóa chốt số điện năng | Tỷ lệ phòng có công tơ Wi-Fi đang kết nối được chốt số tự động vào 23:59 ngày chốt kỳ | **100%** phòng đủ điều kiện; phòng mất kết nối phải được gắn cờ và chuyển sang fallback |
| **SC-02** | Tốc độ gạch nợ thanh toán VietQR | Thời gian từ khi cư dân chuyển khoản thành công đến khi hóa đơn tự động chuyển trạng thái "Đã thanh toán" | **< 30 giây** |
| **SC-03** | Giảm thiểu sai sót & khiếu nại tiền điện nước | Tỷ lệ hóa đơn phát sinh khiếu nại về số điện nước mỗi chu kỳ chốt tiền | **< 0.5%** tổng số hóa đơn |
| **SC-04** | Tự động hóa an ninh ra vào | Tỷ lệ lệnh thu hồi quyền mở cửa được tạo tự động ngay khi hợp đồng kết thúc/thanh lý | **100%** lệnh được tạo tự động; thiết bị offline được ưu tiên đồng bộ theo SLA |
| **SC-05** | Tối ưu hóa thu hồi công nợ | Tỷ lệ cư dân thanh toán đúng hạn trong vòng 5 ngày kể từ ngày phát hành hóa đơn | Tăng ít nhất **30%** so với quy trình gửi bill giấy thủ công |
| **SC-06** | Tính toàn vẹn dữ liệu Multi-tenant | Số lượng sự cố rò rỉ dữ liệu chéo giữa các tenant | **0 sự cố** |
