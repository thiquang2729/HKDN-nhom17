# Software Glance: HKDN Apartment Management System

**Version:** 1.0.0 | **Created:** 2026-09-13 | **Last Updated:** 2026-09-13  
**Domain:** Phác thảo giải pháp trừu tượng ban đầu (Step 2 of 5)  
**Prerequisites:** [00-business-context.md](file:///d:/Dev/Code/HKDN/.spec/00-business-context.md) và [01-customer-problems.md](file:///d:/Dev/Code/HKDN/.spec/01-customer-problems.md)

---

### Description
HKDN Apartment Management System là nền tảng đám mây đa người thuê (Multi-tenant SaaS) kết nối ban quản lý tòa nhà, cư dân thuê phòng và các thiết bị phần cứng thông minh trong một hệ sinh thái vận hành thống nhất. Hệ thống cung cấp cổng web quản trị trực quan cho chủ nhà và quản lý cơ sở để theo dõi mặt bằng phòng, quản lý hợp đồng cư dân, sinh hóa đơn hàng loạt và phát bảng tin tòa nhà; đồng thời cung cấp ứng dụng di động/web thân thiện cho cư dân để tự giám sát công suất điện realtime, quét mã VietQR thanh toán tức thì và gửi ticket báo hỏng. Nền tảng tự động hóa hoàn toàn việc chốt số công tơ điện Wi-Fi định kỳ, tích hợp cổng vân tay để tự động cấp/hủy quyền mở cửa theo trạng thái hợp đồng và lắng nghe Webhook biến động số dư ngân hàng để tự động gạch nợ hóa đơn trong vài giây. Toàn bộ dữ liệu vận hành, tài chính và chỉ số thiết bị được lưu trữ an toàn, cô lập theo từng tenant và hỗ trợ cơ chế nhập liệu ngoại tuyến dự phòng khi mất kết nối.

---

### System Diagram

```mermaid
flowchart TB
    subgraph Actors["Tác nhân người dùng (Actors)"]
        Landlord["Chủ nhà / Super Admin"]
        Manager["Quản lý cơ sở"]
        TechStaff["Kỹ thuật viên / Bảo vệ"]
        Resident["Cư dân thuê phòng"]
    end

    subgraph SystemBoundary["Hệ thống HKDN Apartment Management System (SaaS)"]
        AdminWeb["Cổng Web Quản trị & Vận hành\n(Matrix Board, Hợp đồng, Hóa đơn, Bảng tin)"]
        ResidentApp["Ứng dụng Cư dân (Mobile/Web)\n(Điện realtime, VietQR, Ticket, Bảng tin)"]
        
        subgraph CoreEngine["Khối Xử lý Trung tâm (Core Engines)"]
            IoTEngine["Bộ Xử lý IoT & Năng lượng\n(Thu thập số điện, Chốt số 23:59)"]
            AccessEngine["Bộ Điều khiển Quyền Ra/Vào\n(Đồng bộ vân tay theo hợp đồng)"]
            BillingEngine["Engine Hóa đơn & Gạch nợ\n(Sinh VietQR động, Queue, Webhook)"]
            ServiceTicketEngine["Bộ Quản lý Sự cố & Bảo trì\n(Kanban ticket, Nhắc việc tự động)"]
            NoticeBoardEngine["Bảng tin Tòa nhà & Phát thông báo"]
        end

        Database[(Cơ sở dữ liệu Multi-tenant\n& Hàng đợi Message Queue)]
    end

    subgraph ExternalSystems["Hệ thống Phần cứng & Đối tác Ngoại vi"]
        SmartMeters["Công tơ điện Wi-Fi IoT\n(MQTT / HTTP)"]
        AccessHardware["Cổng kiểm soát vân tay\n(Biometric Controller LAN/Cloud)"]
        BankWebhook["Hệ thống Ngân hàng / VietQR\n(Open Banking / Payment Gateway)"]
        NotiService["Dịch vụ gửi thông báo\n(Email / Zalo ZNS / Push Noti)"]
    end

    %% Tương tác người dùng
    Landlord -- "Web: Cấu hình, Báo cáo tài chính" --> AdminWeb
    Manager -- "Web: Quản lý phòng, Hợp đồng, Thu chi" --> AdminWeb
    TechStaff -- "Web: Xem bảo trì, Giám sát cổng, Nhận ticket" --> AdminWeb
    Resident -- "Mobile/Web: Xem điện, Quét QR, Báo hỏng" --> ResidentApp

    %% Liên kết giao diện với lõi
    AdminWeb --> CoreEngine
    ResidentApp --> CoreEngine
    CoreEngine --> Database

    %% Tương tác hệ thống ngoại vi
    SmartMeters -- "Dữ liệu W, V, A, kWh" --> IoTEngine
    AccessEngine -- "Kích hoạt / Khóa mã vân tay" --> AccessHardware
    AccessHardware -- "Nhật ký quẹt vân tay realtime" --> AccessEngine
    BillingEngine -- "Tạo mã QR thanh toán" --> ResidentApp
    BankWebhook -- "Webhook báo có tiền" --> BillingEngine
    NoticeBoardEngine -- "Đẩy thông báo khẩn/định kỳ" --> NotiService
    NotiService -- "Push / Email thông báo" --> Resident
```

---

### System Boundary

**Actors:**
- **Chủ nhà (Landlord / Super Admin):** Quản lý cấu hình toàn chuỗi cơ sở, duyệt giá thuê, xem báo cáo doanh thu, dòng tiền ròng và tỷ lệ lấp đầy.
- **Quản lý cơ sở (Building Manager):** Vận hành hàng ngày qua sơ đồ Matrix Board, tạo hợp đồng/cọc, chốt hóa đơn, quản lý sổ quỹ thu chi, đăng tin bảng tin tòa nhà.
- **Kỹ thuật viên & Bảo vệ (Technician / Security):** Giám sát an ninh cổng ra vào, nhận cảnh báo quá tải điện, tiếp nhận lịch bảo dưỡng định kỳ và xử lý ticket sự cố.
- **Cư dân (Resident / Tenant):** Tra cứu hợp đồng, theo dõi công suất điện tức thời, quét mã VietQR thanh toán hóa đơn, nhận thông báo bảng tin và gửi ticket báo hỏng.

**External Systems:**
- **Công tơ điện thông minh Wi-Fi (Smart Meters):** Thiết bị đo đếm điện năng gửi chỉ số liên tục và hỗ trợ chụp chỉ số đóng băng qua MQTT/HTTP.
- **Thiết bị kiểm soát cổng vân tay (Access Control Hardware):** Máy nhận dạng sinh trắc học điều khiển khóa cửa từ, gửi log quét vân tay và nhận lệnh nạp/hủy vân tay.
- **Hạ tầng Ngân hàng / Cổng thanh toán VietQR:** Cung cấp thông tin tài khoản đích và bắn Webhook thông báo giao dịch thành công theo thời gian thực.
- **Dịch vụ gửi thông báo (Notification Gateway):** Dịch vụ gửi Push Notification trên app, Email SMTP hoặc tin nhắn ZNS thông báo đến người dùng.

---

### High-Level Components

- **Cổng Quản trị Web (Management Web Portal):** Giao diện tương tác tập trung của ban quản lý (Sơ đồ phòng Matrix Board, hồ sơ cư dân, hợp đồng, biểu giá bậc thang, điều phối Kanban ticket, sổ quỹ thu chi, báo cáo đồ thị).
- **Ứng dụng Cư dân (Resident App):** Giao diện web responsive/mobile cho người thuê xem công suất điện realtime, dự báo tiền điện, nút thanh toán VietQR động, xem bảng tin và gửi báo hỏng.
- **Bộ Xử lý IoT & Năng lượng (IoT & Energy Processing Engine):** Thu thập công suất (W), dòng điện (A), điện áp (V), số điện (kWh); tự động đóng băng chỉ số toàn bộ phòng đúng 23:59 ngày chốt kỳ; phát cảnh báo quá tải tức thời.
- **Bộ Điều khiển Quyền Ra/Vào Sinh trắc học (Access Control Engine):** Tự động đồng bộ mã vân tay cư dân với phần cứng; kích hoạt khi có cọc/hợp đồng và tự động thu hồi khi kết thúc; giám sát nhật ký mở cửa.
- **Engine Hóa đơn & Gạch nợ Tự động (Billing & Automated Reconciliation Engine):** Quét phòng đang thuê, gom các loại phí (phòng, điện IoT, nước, dịch vụ) qua hàng đợi (Queue), sinh mã VietQR động và tự động gạch nợ khi nhận Webhook ngân hàng.
- **Bộ Quản lý Sự cố & Bảo trì (Issue Ticketing & Preventive Maintenance Engine):** Tiếp nhận yêu cầu báo hỏng đính kèm media, điều phối theo luồng Kanban; background job quét và nhắc lịch bảo dưỡng thiết bị định kỳ trước 7 ngày.
- **Bảng tin Tòa nhà (Digital Notice Board & Broadcast Service):** Quản lý và phân phối các thông báo chung từ ban quản lý (lịch cắt điện nước, PCCC, nội quy) theo từng cơ sở đến cư dân.
- **Cơ sở Dữ liệu & Lưu trữ (Multi-tenant Cloud Database & Message Queue):** Lưu trữ dữ liệu cô lập theo tenant ID, duy trì hàng đợi xử lý tác vụ nền và lưu trữ hình ảnh/biên lai/hóa đơn PDF.

---

### Interfaces

| Interface | Type | Connected To | Purpose |
|-----------|------|--------------|---------|
| **Admin Web UI** | Web HTTPS | Chủ nhà, Quản lý, Kỹ thuật | Giao diện quản trị, vận hành, phân quyền, báo cáo và điều phối hoạt động tòa nhà |
| **Resident App UI** | Web / Mobile HTTPS | Cư dân tòa nhà | Tra cứu điện năng, nhận hóa đơn, thanh toán VietQR, đọc bảng tin, gửi báo hỏng |
| **IoT MQTT/REST Ingestion** | MQTT / REST API | Công tơ điện Wi-Fi | Nhận dòng dữ liệu thông số điện tức thời và chỉ số kWh chốt kỳ từ phần cứng |
| **Biometric Sync Interface** | TCP/IP Socket / SDK / REST | Máy kiểm soát vân tay | Đẩy mã đăng ký vân tay vào máy và nhận luồng log quẹt cổng thời gian thực |
| **Banking Webhook API** | REST Webhook (HTTPS) | Ngân hàng / Cổng VietQR | Nhận thông báo giao dịch chuyển khoản thành công có kèm mã hóa đơn để tự động gạch nợ |
| **Notification Provider API** | REST API | FCM / Apple Push / Email / Zalo | Phát thông báo đẩy, hóa đơn mới, lịch bảo trì và tin tức bảng tin tòa nhà |

---

### Data Considerations

- **Dữ liệu cư dân & hợp đồng:** Họ tên, CCCD 2 mặt, thông tin liên hệ, danh sách thành viên cùng phòng, thông tin xe cộ, chu kỳ thanh toán, tiền cọc, ngày bắt đầu/kết thúc hợp đồng.
- **Dữ liệu năng lượng:** Chỉ số kWh đóng băng đầu kỳ/cuối kỳ, lịch sử công suất tiêu thụ tức thời theo phút/giờ phục vụ vẽ biểu đồ và cảnh báo quá tải.
- **Dữ liệu an ninh sinh trắc học:** Mã định danh sinh trắc học (Biometric ID) liên kết với cư dân, nhật ký thời gian quẹt vân tay (hợp lệ/từ chối).
- **Dữ liệu tài chính & hóa đơn:** Các thành phần giá, biểu giá bậc thang, số tiền hóa đơn, mã VietQR thanh toán, trạng thái gạch nợ (Chờ thanh toán / Đã thanh toán), sổ quỹ thu chi.
- **Dữ liệu bảo trì & sự cố:** Danh mục thiết bị cần bảo dưỡng kèm chu kỳ, phiếu báo hỏng từ cư dân, ảnh chụp hư hỏng, trạng thái Kanban, chi phí đền bù/sửa chữa.
- **Dữ liệu bảng tin:** Tiêu đề thông báo, nội dung, tệp đính kèm, phạm vi gửi (toàn chuỗi hoặc từng tòa nhà cụ thể), mốc thời gian đăng.

---

### Traceability

| Customer Problem (CP) | How Glance Addresses It |
|-----------------------|-------------------------|
| **CP.00: Quản lý phân mảnh mặt bằng, đặt cọc và hợp đồng** | **Cổng Quản trị Web** cung cấp Matrix Board, quản lý đặt cọc và vòng đời hợp đồng làm nguồn dữ liệu vận hành thống nhất. |
| **CP.01: Thất thoát & sai lệch chỉ số điện** | **Bộ xử lý IoT & Năng lượng** tự động nhận dữ liệu liên tục từ công tơ Wi-Fi và đóng băng chỉ số đúng 23:59 ngày chốt kỳ, loại bỏ ghi chép thủ công. |
| **CP.02: Gian lận & chậm trễ gạch nợ** | **Engine Hóa đơn** tạo mã VietQR động nhúng sẵn mã hóa đơn; **Banking Webhook API** nhận tín hiệu chuyển khoản và tự động đổi trạng thái hóa đơn sang "Đã thanh toán" tức thì. |
| **CP.03: Lỗ hổng an ninh cổng vân tay** | **Bộ điều khiển Quyền Ra/Vào** tự động khóa/hủy vân tay của khách trên thiết bị phần cứng ngay khi hợp đồng kết thúc hoặc bị thanh lý. |
| **CP.04: Thiếu minh bạch chi phí điện** | **Ứng dụng Cư dân** hiển thị đồng hồ công suất realtime, biểu đồ tiêu thụ theo giờ và dự báo tiền điện tạm tính theo đơn giá bậc thang. |
| **CP.05: Chậm trễ sửa chữa & bảo trì thiết bị** | **Bộ Quản lý Sự cố & Bảo trì** tiếp nhận ticket báo hỏng qua app, điều phối trên bảng Kanban và chạy background job tự động nhắc lịch bảo trì định kỳ trước 7 ngày. |
| **CP.06: Thiếu kênh bảng tin tòa nhà** | **Bảng tin Tòa nhà & Broadcast Service** cho phép quản lý đăng thông báo chính thức tức thời đến ứng dụng của cư dân, lưu lại lịch sử rõ ràng. |
| **CP.07: Phân mảnh báo cáo chuỗi cơ sở** | **Cổng Quản trị Web** cung cấp dashboard thời gian thực tổng hợp tỷ lệ lấp đầy, doanh thu dự kiến vs thực thu và cơ cấu nợ trên toàn chuỗi tòa nhà. |
| **CP.08: Rủi ro pháp lý do sai sót đăng ký tạm trú** | **Cổng Quản trị Web** cho phép tổng hợp và xuất dữ liệu cư dân theo biểu mẫu hành chính được phê duyệt, có kiểm soát quyền truy cập. |
