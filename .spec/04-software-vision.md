# Software Vision: HKDN Apartment Management System

**Version:** 1.0.0 | **Created:** 2026-09-13 | **Last Updated:** 2026-09-13  
**Domain:** Định hình tầm nhìn, định vị và kiến trúc cấp cao (Step 4 of 5)  
**Prerequisites:** [02-software-glance.md](file:///d:/Dev/Code/HKDN/.spec/02-software-glance.md) và [03-customer-needs.md](file:///d:/Dev/Code/HKDN/.spec/03-customer-needs.md)

---

## Vision

### Tuyên ngôn Định vị Sản phẩm (Positioning Statement)
- **Dành cho:** Các chủ chuỗi căn hộ dịch vụ, nhà trọ cho thuê và ban quản lý bất động sản lưu trú vừa & nhỏ.
- **Những người:** Đang chịu áp lực lớn bởi việc chốt số điện nước thủ công sai lệch, gian lận biên lai chuyển khoản ngân hàng giả (fake bill), rủi ro an ninh khi người thuê cũ vẫn giữ chìa/vân tay ra vào và thiếu kênh truyền thông chính thống với cư dân.
- **HKDN Apartment Management System là một:** Nền tảng SaaS PropTech đám mây đa người thuê (Multi-tenant Cloud Platform).
- **Mang lại giá trị:** Tự động hóa việc chốt số điện năng cho các công tơ kết nối hợp lệ đúng 23:59 ngày chốt kỳ, gạch nợ trong vòng < 30 giây qua mã VietQR động, tự động thu hồi quyền mở cửa cổng vân tay khi thanh lý hợp đồng và cung cấp ứng dụng tương tác số cho cư dân (theo dõi điện realtime, thanh toán hóa đơn, xem bảng tin, báo hỏng).
- **Khác với:** Các phần mềm quản lý nhà trọ truyền thống chỉ ghi chép kế toán thủ công hoặc các tệp bảng tính Excel/Zalo rời rạc không thể kết nối trực tiếp với thiết bị phần cứng.
- **Sản phẩm của chúng tôi:** Là giải pháp tất-cả-trong-một (All-in-one) đồng bộ hóa chặt chẽ giữa **Dữ liệu Hợp đồng ↔ Thiết bị IoT Năng lượng ↔ Cổng Vân tay ↔ Ngân hàng số VietQR**, tăng tính minh bạch và giảm thất thoát doanh thu cho chủ sở hữu.

---

## Stakeholders

| Nhóm bên liên quan | Đối tượng cụ thể | Vai trò & Trách nhiệm chính |
|--------------------|------------------|-----------------------------|
| **Sponsor / Operator** | Đơn vị vận hành nền tảng SaaS HKDN | Quản trị hạ tầng đám mây, bảo đảm an toàn đa tenant, cấp phát tài khoản tenant và duy trì SLA hệ thống. |
| **Business Owners** | Chủ nhà, nhà đầu tư chuỗi BĐS | Cấu hình cơ sở, tài khoản ngân hàng nhận tiền, duyệt bảng giá dịch vụ, kiểm soát dòng tiền và tỷ lệ lấp đầy. |
| **Operational Users** | Quản lý cơ sở, lễ tân tòa nhà | Quản lý sơ đồ phòng Matrix Board, tiếp nhận cọc, ký hợp đồng, lập hóa đơn, đăng bảng tin và xử lý thanh lý phòng. |
| **Technical Users** | Nhân viên kỹ thuật, bảo vệ | Giám sát cảnh báo an ninh cổng vân tay, cảnh báo quá tải điện, nhận phiếu bảo trì thiết bị và sửa chữa ticket. |
| **End Users / Customers** | Cư dân thuê phòng | Tra cứu hợp đồng, theo dõi số điện tiêu thụ trực tiếp, thanh toán VietQR động, nhận bảng tin và gửi ticket báo hỏng. |
| **Regulators** | Cơ quan Công an khu vực | Tiếp nhận danh sách dữ liệu cư dân phục vụ công tác đăng ký tạm trú tạm vắng theo đúng biểu mẫu pháp luật. |
| **External Systems** | Ngân hàng / Casso / SePay / MQTT Broker | Cung cấp cổng Webhook thông báo giao dịch chuyển khoản và luồng dữ liệu telemetry thiết bị đo đếm điện. |

---

## Product Overview

### Purpose
Xóa bỏ hoàn toàn quy trình ghi chép - tính toán - đối soát thủ công dễ sai lệch trong quản lý vận hành căn hộ và dãy trọ bằng cách kết nối trực tiếp hệ thống phần mềm với công tơ điện thông minh, cổng vân tay sinh trắc học và hệ thống thanh toán tự động VietQR.

### Scope

#### Trong phạm vi (In Scope):
- Kiến trúc phần mềm Multi-tenant SaaS hỗ trợ hàng nghìn chủ nhà (tenants) với dữ liệu cô lập nghiêm ngặt.
- Cổng quản trị web (Web Portal) cho Ban quản lý với sơ đồ mặt bằng Matrix Board trực quan và đầy đủ quy trình vòng đời cư dân (cọc, ký, gia hạn, trả phòng).
- Engine chốt số điện IoT tự động đóng băng chỉ số lúc 23:59 và cơ chế nhập tay có kèm ảnh chụp mặt công tơ dự phòng.
- Bộ tích hợp cổng vân tay: Tự động nạp vân tay khi có cọc/hợp đồng và tự động thu hồi ngay khi kết thúc/thanh lý; giám sát cảnh báo quét sai liên tiếp.
- Engine sinh hóa đơn hàng loạt qua hàng đợi (Queue), tạo mã VietQR động và tự động gạch nợ qua Webhook ngân hàng.
- Bảng điều phối sự cố Kanban, quản lý lịch bảo dưỡng thiết bị định kỳ tự động nhắc việc trước 7 ngày.
- Bảng tin tòa nhà số hóa phân phối thông tin khẩn/định kỳ từ ban quản lý tới ứng dụng cư dân.
- Cổng cư dân (Resident Web Responsive / Mobile App) tra cứu hợp đồng, điện realtime, VietQR và ticket báo hỏng.
- Dashboard báo cáo doanh thu, công nợ, tỷ lệ lấp đầy và biểu đồ năng lượng theo thời gian thực.

#### Ngoài phạm vi (Out of Scope):
- Tự sản xuất bo mạch phần cứng, chip hay firmware (sử dụng giao thức chuẩn MQTT/HTTP của các nhà cung cấp thiết bị sẵn có).
- Can thiệp pháp lý hoặc cưỡng chế giải quyết tranh chấp ngoài đời thực.
- Kế toán tài chính doanh nghiệp lớn (ERP, khấu hao tài sản cố định phức tạp).

### Key Benefits
1. **Giảm thất thoát & Tiết kiệm thời gian:** Tự động hóa việc chốt số và gạch nợ trong phạm vi dữ liệu/thiết bị đủ điều kiện, giảm đáng kể thời gian vận hành cuối kỳ.
2. **An toàn tài chính:** Mã VietQR động chỉ định số tiền và mã hóa đơn, giảm rủi ro gian lận bằng biên lai chuyển khoản giả.
3. **An ninh chủ động:** Thu hồi quyền mở cửa vân tay tức thì khi hợp đồng kết thúc, ngăn chặn người ngoài xâm nhập trái phép.
4. **Minh bạch & Gắn kết cư dân:** Cư dân theo dõi điện tức thời và nhận thông báo bảng tin chính thống, hướng tới tỷ lệ khiếu nại dưới ngưỡng SC-03.

### Success Metrics
- **SC-01:** 100% phòng có công tơ thông minh đang kết nối được chốt số tự động lúc 23:59 ngày chốt kỳ; phòng mất kết nối phải được gắn cờ và chuyển sang quy trình fallback.
- **SC-02:** Hóa đơn được gạch nợ tự động trong vòng < 30 giây kể từ khi khách chuyển khoản thành công.
- **SC-03:** Tỷ lệ khiếu nại về tiền điện nước mỗi chu kỳ dưới 0.5% tổng số hóa đơn.
- **SC-04:** 100% lệnh thu hồi quyền mở cửa được tạo tự động khi hợp đồng kết thúc; thiết bị online thực thi trong SLA đã công bố, thiết bị offline được ưu tiên đồng bộ khi kết nối lại.
- **SC-05:** Tỷ lệ thanh toán đúng hạn trong 5 ngày đầu kỳ tăng thêm tối thiểu 30%.
- **SC-06:** Không có bất kỳ sự cố rò rỉ dữ liệu chéo nào giữa các tenant.

---

## High-Level Features

| Nhóm tính năng | Mô tả chi tiết tính năng | Giá trị mang lại | Mức độ ưu tiên | Traces to (CN) |
|----------------|--------------------------|------------------|----------------|----------------|
| **1. Chốt số Điện IoT Tự động** | Kết nối công tơ thông minh qua MQTT/REST; tự động chụp và đóng băng chỉ số đúng 23:59 ngày chốt kỳ; phát cảnh báo khi công suất vượt ngưỡng. | Loại bỏ ghi chép thủ công, không sai lệch, phát hiện nguy cơ chập cháy. | **Must-have** | CN.01.1, CN.01.2 |
| **2. Nhập số liệu Dự phòng có Ảnh** | Giao diện bảng tính nhập nhanh chỉ số điện nước thủ công, bắt buộc tải ảnh chụp đồng hồ đối soát cho các phòng chưa có IoT. | Đảm bảo tính liên tục vận hành cho các phòng/cơ sở chưa nâng cấp thiết bị. | **Must-have** | CN.01.3 |
| **3. Sinh Hóa đơn & VietQR Động** | Quét phòng qua hàng đợi gom: tiền phòng, điện bậc thang, nước, dịch vụ; tự động sinh mã VietQR động nhúng sẵn số tiền và mã hóa đơn. | Tạo hóa đơn hàng loạt trong 1 click, tiện lợi tối đa cho cư dân thanh toán. | **Must-have** | CN.02.1 |
| **4. Tự động Gạch nợ qua Webhook** | Tiếp nhận thông báo thanh toán, xác thực giao dịch và cập nhật đúng trạng thái hóa đơn theo số tiền nhận được. | Ngăn chặn biên lai giả mạo, cập nhật công nợ trong vòng < 30s mà không cần đối soát tay. | **Must-have** | CN.02.2, CN.02.3 |
| **5. Đồng bộ Vân tay Cổng Ra/Vào** | Tự động kích hoạt mã vân tay khi hợp đồng/cọc có hiệu lực; tự động khóa/thu hồi khi hợp đồng hết hạn hoặc thanh lý. | Đảm bảo an ninh tòa nhà, ngăn chặn người thuê cũ quay lại mở cổng. | **Must-have** | CN.03.1, CN.03.2 |
| **6. Giám sát Điện năng Realtime** | Cư dân xem công suất thiết bị đang chạy tức thời (W), biểu đồ kWh theo ngày/giờ và dự báo số tiền điện tạm tính theo bậc thang. | Giúp cư dân minh bạch chi tiêu, chủ động tiết kiệm điện, triệt tiêu nghi ngờ. | **Should-have** | CN.04.1, CN.04.2 |
| **7. Quản lý Sự cố Ticket Kanban** | Cư dân tạo ticket kèm ảnh/video; ban quản lý điều phối theo luồng Kanban (Chờ -> Đang sửa -> Xong); phân bổ chi phí sửa chữa. | Xử lý sự cố đúng hạn, minh bạch chi phí bảo hành hay khấu trừ khách. | **Should-have** | CN.05.1, CN.05.2 |
| **8. Nhắc lịch Bảo trì Thiết bị** | Quản lý danh mục thiết bị (điều hòa, máy bơm, PCCC) và chu kỳ; Background Job quét hàng ngày tự động nhắc lịch trước 7 ngày. | Kéo dài tuổi thọ thiết bị, chủ động phòng ngừa hỏng hóc lớn đột xuất. | **Should-have** | CN.05.3 |
| **9. Bảng tin Tòa nhà Số hóa** | Ban quản lý đăng thông báo (cắt điện nước, bảo trì, nội quy); cư dân nhận thông báo tức thì trên app và tra cứu lại lịch sử. | Truyền thông thông suốt, tránh bỏ lỡ tin quan trọng, nâng cao văn minh tòa nhà. | **Should-have** | CN.06.1, CN.06.2 |
| **10. Báo cáo Quản trị Chuỗi BĐS** | Dashboard trực quan: Tỷ lệ lấp đầy, doanh thu dự kiến vs thực thu, nợ đọng và biểu đồ cơ cấu phòng. | Giúp chủ nhà kiểm soát toàn diện chuỗi tòa nhà và đưa ra quyết định kinh doanh chính xác. | **Should-have** | CN.07.1 |
| **11. Sơ đồ Mặt bằng Matrix Board** | Giao diện lưới hiển thị trực quan trạng thái phòng theo màu thời gian thực: Trống (Xanh), Đã cọc (Vàng), Đang ở (Đỏ), Bảo trì (Xám), Sắp hết hạn (Cam). | Quản lý nắm bắt nhanh tình trạng toàn bộ cơ sở chỉ trong một màn hình. | **Must-have** | CN.00.1 |
| **12. Multi-tenant Data Isolation** | Cơ chế phân tách dữ liệu nghiêm ngặt giữa các chủ nhà và kiểm soát truy cập theo tenant. | Đảm bảo an toàn, bảo mật thông tin tài chính và khách thuê của từng đối tác. | **Must-have** | Cross-cutting: BP-003 → NFR.01, NFR.05 |
| **13. Xuất dữ liệu cư trú** | Xuất dữ liệu cư dân theo biểu mẫu hành chính được phê duyệt, có kiểm soát quyền truy cập và ghi nhận thao tác. | Hỗ trợ tuân thủ quy định cư trú và giảm rủi ro xử phạt. | **Must-have** | CN.08.1 |

---

## Environment and Constraints

### Deployment Environment
- **Hạ tầng Đám mây (Cloud-native):** Triển khai trên môi trường đám mây (AWS / Google Cloud / DigitalOcean) sử dụng kiến trúc Container (Docker/Kubernetes).
- **Phân tán theo vai trò:**
  - **Quản trị:** Web Application tương thích trình duyệt hiện đại (Chrome, Edge, Safari, Firefox).
  - **Cư dân:** Responsive Web App (PWA) hoặc Mobile App (iOS / Android).

### Technical Constraints
- **Multi-tenancy Model:** Chia sẻ ứng dụng và cơ sở dữ liệu với phân tách theo cột Tenant ID hoặc tách Schema kết hợp Row Level Security (RLS) để đảm bảo cô lập dữ liệu.
- **Hàng đợi & Xử lý bất đồng bộ (Message Queue):** Sử dụng Redis / RabbitMQ để xếp hàng xử lý các tác vụ nặng: Chốt số hàng loạt lúc 23:59, phát sinh hóa đơn, gửi thông báo hàng loạt và xử lý Webhook ngân hàng chống nghẽn.
- **Idempotency Protection:** Cơ chế kiểm tra trùng lặp khóa giao dịch (Transaction ID / Reference) đối với Webhook ngân hàng để không bao giờ xảy ra tình trạng gạch nợ trùng.

### Integration Requirements
- **MQTT Broker (EMQX / Mosquitto):** Tiếp nhận dữ liệu telemetry từ công tơ điện thông minh Wi-Fi qua giao thức MQTT bảo mật (MQTTS).
- **Access Control SDK / TCP Client:** Kết nối trực tiếp hoặc qua Gateway nội bộ đến thiết bị cổng vân tay để truyền lệnh Push/Pull dữ liệu sinh trắc học.
- **Banking / Payment Gateway Webhook:** Tiếp nhận thông báo biến động số dư định dạng JSON qua giao thức HTTPS POST có chữ ký xác thực (HMAC Signature).
- **Notification Services:** Tích hợp Firebase Cloud Messaging (FCM) cho thông báo đẩy ứng dụng, SMTP cho Email và Zalo Cloud API cho thông báo tiện ích ZNS.

### Security Requirements
- **Mã hóa dữ liệu:** Mã hóa toàn bộ dữ liệu khi truyền (TLS 1.3) và mã hóa dữ liệu nhạy cảm lưu trữ (AES-256 đối với ảnh CCCD 2 mặt của cư dân theo Nghị định 13/2023/NĐ-CP).
- **Xác thực & Phân quyền:** Sử dụng JWT / OAuth2 với phân quyền chi tiết dựa trên vai trò (Role-Based Access Control - RBAC) và Tenant Context bắt buộc trong mọi Request.

### Performance Requirements
- **Thời gian phản hồi API:** < 300ms cho 95% các thao tác nghiệp vụ thông thường.
- **Xử lý Webhook gạch nợ:** Xác thực và hoàn tất cập nhật trạng thái hóa đơn trong vòng < 2 giây kể từ khi nhận Webhook.
- **Chốt số điện cuối tháng:** Hoàn tất chụp và lưu trữ chỉ số cho 10.000 phòng trong vòng < 60 giây.

---

## High-Level Architecture

```mermaid
flowchart TB
    subgraph ClientLayer["Lớp Trải nghiệm Người dùng (Client Layer)"]
        AdminWeb["Cổng Quản trị Web\n(React / Vue SPA - Responsive)"]
        ResidentClient["Cổng Cư dân\n(PWA / Mobile App - Flutter/React Native)"]
    end

    subgraph GatewayLayer["Lớp Cổng Giao tiếp & Định tuyến (Gateway Layer)"]
        APIGateway["API Gateway & Reverse Proxy\n(Rate Limiting, JWT Auth, Tenant Context Injection)"]
        MQTTBroker["IoT MQTT Broker (MQTTS)\n(Thiết bị công tơ gửi telemetry)"]
    end

    subgraph ServiceLayer["Lớp Xử lý Nghiệp vụ Đa Người thuê (Core Microservices / Modular Services)"]
        TenantService["Quản lý Cơ sở, Phòng & Mặt bằng Matrix"]
        ContractResidentService["Quản lý Cư dân, CCCD & Hợp đồng thuê"]
        IoTTelemetryService["Bộ xử lý Năng lượng & Chốt số Điện 23:59"]
        AccessControlService["Bộ Điều khiển & Đồng bộ Vân tay Cổng"]
        BillingPaymentService["Engine Hóa đơn, VietQR & Gạch nợ Webhook"]
        TicketMaintenanceService["Quản lý Sự cố Kanban & Nhắc lịch Bảo trì"]
        NoticeBoardService["Bảng tin Tòa nhà & Dịch vụ Phát thông báo"]
        ReportAuditService["Báo cáo Phân tích Chuỗi & Nhật ký Hệ thống (Audit)"]
    end

    subgraph AsyncQueueLayer["Hàng đợi & Tác vụ Nền (Async & Worker Layer)"]
        JobQueue["Message Queue (Redis / RabbitMQ)\n(Queue sinh bill, Queue push noti, Idempotency Cache)"]
        ScheduledWorkers["Background Job Workers\n(Quét 23:59 chốt điện, Quét hạn bảo trì, Quét hết hạn HĐ)"]
    end

    subgraph StorageLayer["Lớp Lưu trữ Dữ liệu (Storage Layer)"]
        PrimaryDB[(Cơ sở dữ liệu Quan hệ\nPostgreSQL Multi-tenant với RLS)]
        TimescaleDB[(Cơ sở dữ liệu Chuỗi thời gian\nLưu trữ Telemetry Công tơ Điện)]
        ObjectStorage[(Lưu trữ Đối tượng S3/MinIO\nẢnh CCCD, Hóa đơn PDF, Ảnh sự cố, Ảnh công tơ)]
    end

    subgraph ExternalPartnerLayer["Đối tác & Phần cứng Ngoại vi"]
        SmartMeterHW["Công tơ điện Wi-Fi IoT"]
        BiometricHW["Máy cổng vân tay"]
        BankingPartner["Cổng VietQR / Webhook Ngân hàng"]
        PushService["Dịch vụ Thông báo (FCM / Zalo ZNS / SMTP)"]
    end

    %% Client -> Gateway
    AdminWeb -- "HTTPS / REST API" --> APIGateway
    ResidentClient -- "HTTPS / REST API" --> APIGateway
    SmartMeterHW -- "MQTTS Telemetry" --> MQTTBroker

    %% Gateway -> Services
    APIGateway --> TenantService
    APIGateway --> ContractResidentService
    APIGateway --> IoTTelemetryService
    APIGateway --> AccessControlService
    APIGateway --> BillingPaymentService
    APIGateway --> TicketMaintenanceService
    APIGateway --> NoticeBoardService
    APIGateway --> ReportAuditService

    MQTTBroker --> IoTTelemetryService

    %% Services -> Async Workers
    BillingPaymentService <--> JobQueue
    IoTTelemetryService <--> JobQueue
    NoticeBoardService <--> JobQueue
    JobQueue <--> ScheduledWorkers

    %% Services -> Storage
    ServiceLayer --> PrimaryDB
    IoTTelemetryService --> TimescaleDB
    ServiceLayer --> ObjectStorage

    %% Services -> External
    AccessControlService -- "Đồng bộ mã vân tay" --> BiometricHW
    BiometricHW -- "Log quẹt cổng" --> AccessControlService
    BankingPartner -- "Webhook báo có" --> APIGateway
    ScheduledWorkers -- "Gửi thông báo" --> PushService
    PushService --> ResidentClient
```

---

### Handoff to Next Step

Tài liệu Software Vision đã xác lập rõ ràng phạm vi, định vị và kiến trúc cấp cao. Toàn bộ các tính năng đều truy vết chặt chẽ về các Customer Needs (Step 3).

→ **MANDATORY**: Hồ sơ này sẵn sàng để chuyển sang **Bước 5: Functional Requirements (FR) & Non-Functional Requirements (NFR)** theo chuẩn cấu trúc từng file độc lập trong `.spec/functional-requirements/` và `.spec/non-functional-requirements/`.
