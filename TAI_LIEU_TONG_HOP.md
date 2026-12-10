# HKDN — Tài liệu tổng hợp để code từ đầu

> **Lưu ý đồng bộ (Cập nhật 2026-12-10):** Các chương bên dưới là **bản gộp khởi tạo ngày 2026-11-11** (mô tả đề xuất ban đầu dùng NestJS/Next.js/PostgreSQL/Redis và để sau VietQR/Webhook). Ứng dụng thực tế đã được triển khai và mở rộng đến `2026-12-10` với các thay đổi chính sau — vui lòng đọc **các tệp tài liệu độc lập đã được đồng bộ** làm nguồn chính thức:
> - **Stack thực tế:** Express 5 + **MySQL / Prisma 6** ([schema.prisma](database/schema.prisma), 29 models, 18 migrations) + **React 19 / Vite 8 / Tailwind CSS 4 / shadcn** (`dashboard-01` & Resident Responsive 4 tab) + **Cloudflare R2** (+ local fallback dev) + **OutboxWorker in-process (SMTP Nodemailer)**. Xem [README.md](README.md), [docs/PROJECT_STRUCTURE.md](docs/PROJECT_STRUCTURE.md), [.spec/design/03-technology-stack.md](.spec/design/03-technology-stack.md).
> - **Tính năng đã nâng cấp & bổ sung so với bản 2026-11-11:** tích hợp **ApiPay VietQR & Webhook tự động gạch nợ** (`FR.02.1.2`, `FR.02.2.1`, `NFR.02`), **Chat 2 chiều theo phòng (SSE + shadcn `Bubble`)**, **Thông báo realtime Admin/Manager (SSE + chuông)**, giao diện đăng nhập `login-02`, trang hồ sơ `/admin/account` & `/resident/account`, sinh/giảm hàng loạt phòng `unconfigured` theo tầng (`roomCount`), quyết toán 2 chế độ (`paid_invoice` nhanh & `manual`), `ContractParticipant` & nhắc hết hạn hợp đồng 30/15 ngày. Xem [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md), [docs/CONTEXT.md](docs/CONTEXT.md), [docs/DESIGN.md](docs/DESIGN.md), [docs/ROLES.md](docs/ROLES.md).
> - **Nhật ký triển khai & hạng mục còn mở:** xem [docs/HANDOFF.md](docs/HANDOFF.md) và [docs/TWO_DEVELOPER_PLAN.md](docs/TWO_DEVELOPER_PLAN.md) *(còn mở: `/admin/compliance` xuất cư trú `.xlsx`/tra cứu audit, đổi Email/SĐT cư dân qua OTP, đo thời lượng video MP4 server-side trên R2 và đồng bộ `.spec/api/openapi.yaml`)*.

Phân công hai người mới nhất ở [docs/TWO_DEVELOPER_PLAN.md](docs/TWO_DEVELOPER_PLAN.md).

Các chương dưới đây giữ nguyên bản gộp tham khảo ban đầu; liên kết đã được quy về gốc gói.


---

## Chương 1 · PRODUCT.md

# Product

**Phạm vi cập nhật 2026-11-11:** quản lý nội bộ một tòa nhà hoặc một dãy trọ. Xem [yêu cầu hiện hành](docs/REQUIREMENTS.md). Bộ đặc tả này dùng để triển khai mới từ đầu.

Để sau quản lý/bàn giao tài sản, IoT/năng lượng realtime/dự báo, VietQR/webhook và kiểm soát ra vào. Bỏ nhắc lịch bảo trì; giữ ticket sửa chữa, nhắc hợp đồng/công nợ và thu tiền thủ công.

## Users

HKDN có đúng ba role theo [ROLES.md](docs/ROLES.md):

- **admin:** toàn quyền chức năng hiện hành, quản trị tài khoản/role, hợp đồng và báo cáo doanh thu/tài chính tháng.
- **manager:** quản lý phòng, hồ sơ cư dân, chỉ số điện nước thủ công, hóa đơn/PDF, thu tiền/công nợ, ticket và thông báo/bảng tin. Chỉ thêm/xem hợp đồng, không sửa/xóa/chuyển trạng thái hợp đồng đã tạo; chỉ tạo resident, không tạo admin/manager; không xem doanh thu/báo cáo tháng.
- **resident:** cập nhật hồ sơ cá nhân, xem hóa đơn/hợp đồng/PDF của mình, gửi/theo dõi/nghiệm thu ticket và đọc bảng tin.

Admin Portal phục vụ admin/manager trên desktop theo quyền; Resident Portal ưu tiên mobile. Chức danh kế toán/kỹ thuật không phải role độc lập.

## Product Purpose

HKDN giúp vận hành nội bộ một tòa nhà hoặc một dãy trọ: phòng/cư dân/hợp đồng, điện nước nhập tay kèm ảnh, hóa đơn PDF, thanh toán thủ công/công nợ, thu chi, ticket và bảng tin. Không có SaaS onboarding hoặc tenant switcher.

Giao diện giúp admin/manager xử lý đúng nghiệp vụ được cấp và giúp resident tự phục vụ thông tin của mình. Không hiển thị doanh thu hoặc báo cáo tháng toàn cơ sở cho manager.

## Brand Personality

**Tin cậy, chuyên nghiệp, hiện đại.**

Giao diện ưu tiên sự rõ ràng và cảm giác kiểm soát hơn là trang trí. Thông tin tài chính, trạng thái phòng, công nợ quá hạn và hành động không thể hoàn tác phải dễ nhận biết. Motion chỉ hỗ trợ định hướng, phản hồi thao tác và chuyển đổi trạng thái, không làm chậm hoặc gây phân tán.

Typography dùng **Be Vietnam Pro** xuyên suốt Admin Portal và Resident Portal để bảo đảm tiếng Việt rõ ràng, nhất quán và dễ đọc.

## Anti-references

- Không dùng dark mode làm giao diện chính.
- Không dùng dashboard dày đặc card, biểu đồ hoặc màu sắc cạnh tranh nhau.
- Không dùng gradient trang trí, glassmorphism, hiệu ứng neon hoặc motion chỉ để gây chú ý.
- Không che giấu hành động tài chính, thay đổi hợp đồng hoặc cảnh báo trong menu/phần tử mơ hồ.
- Không để giao diện Admin bị đơn giản hóa đến mức khó quét bảng dữ liệu; không để Resident portal bị giống dashboard nghiệp vụ.

## Design Principles

1. **Trạng thái trước, trang trí sau:** mọi trạng thái phòng, hóa đơn, ticket và cảnh báo phải có nhãn, màu, icon hoặc nội dung rõ ràng; không chỉ dựa vào màu.
2. **Một việc chính trên một màn hình:** mỗi màn hình nêu rõ hành động ưu tiên và các hậu quả liên quan, nhất là payment, contract transition và settlement.
3. **Admin quét nhanh, Resident hành động nhanh:** Admin tối ưu desktop cho dữ liệu và tác vụ hàng loạt; Resident tối ưu mobile cho thông tin cá nhân và thao tác ngắn.
4. **Nhất quán xuyên module:** cùng status, bảng, form, empty state, error state và xác nhận hành động có cùng cách thể hiện.
5. **Motion có mục đích:** dùng GSAP hoặc CSS motion cho điều hướng, phản hồi thành công, mở/đóng panel và thể hiện thay đổi dữ liệu; luôn tôn trọng `prefers-reduced-motion`.

## Accessibility & Inclusion

- Mục tiêu tối thiểu: **WCAG 2.2 AA**.
- Văn bản thường có độ tương phản ít nhất 4.5:1; trạng thái không chỉ truyền đạt bằng màu.
- Toàn bộ form, dialog, bảng và hành động phải dùng được bằng bàn phím, có focus indicator rõ ràng và nhãn có nghĩa.
- Admin desktop vẫn hỗ trợ zoom/reflow; Resident portal được kiểm thử trên màn hình mobile nhỏ.
- Motion phải có phương án giảm hoặc tắt bằng `prefers-reduced-motion`; không được giấu nội dung phụ thuộc animation.


---

## Chương 2 · docs/REQUIREMENTS.md

# HKDN — Phạm vi quản lý nội bộ một cơ sở

**Cập nhật:** 2026-11-11. Quyết định phạm vi do chủ dự án xác nhận trong cuộc trao đổi cùng ngày.

## 1. Mô hình sản phẩm

HKDN phục vụ nội bộ **một tòa nhà hoặc một dãy trọ** do một đơn vị quản lý vận hành. Cơ sở có nhiều phòng và có thể có nhiều tầng. Không xây sản phẩm SaaS cho nhiều chủ nhà, không quản lý chuỗi, không bán gói dịch vụ, không có giao diện tạo/chọn/chuyển tenant hay quản trị khách hàng SaaS.

Hệ thống chỉ có ba role: **admin, manager, resident**, theo [bảng phân quyền](docs/ROLES.md). Admin toàn quyền; manager vận hành phòng/cư dân/điện nước/hóa đơn/thu tiền/công nợ, quản lý ticket và bảng tin, chỉ thêm/xem hợp đồng và chỉ tạo tài khoản resident. Manager không sửa/xóa/chuyển trạng thái hợp đồng đã tạo, không tạo/cấp role admin hoặc manager, không xem doanh thu/báo cáo tháng. Resident xem hóa đơn/hợp đồng của mình, cập nhật hồ sơ cá nhân, gửi/theo dõi/nghiệm thu ticket và đọc bảng tin.

Admin Portal là cổng vận hành cho admin và manager theo quyền; Resident Portal phục vụ resident. Quyền xem dữ liệu phải kiểm tra ở backend theo role và quan hệ cư dân/phòng/hợp đồng.

Đây là baseline yêu cầu/thiết kế/database/API duy nhất cho dự án khởi tạo mới. Database trống được tạo từ SQL trong gói; không cần mã nguồn hoặc dữ liệu của dự án trước.

## 2. Tính năng hiện tại

| Nhóm | Phạm vi thực hiện |
|---|---|
| Cơ sở và phòng | Cấu hình thông tin một cơ sở; quản lý tầng, phòng, diện tích, sức chứa, giá thuê; ma trận phòng và trạng thái. |
| Cư dân và hợp đồng | Hồ sơ, giấy tờ, phương tiện, thành viên; cọc giữ chỗ, hợp đồng/PDF, nhắc hết hạn 30/15 ngày, quyết toán trả phòng. |
| Điện nước thủ công | Nhập chỉ số đầu/cuối kỳ theo phòng, ảnh đồng hồ bắt buộc, kiểm tra chênh lệch; nhập chỉ số cuối khi trả phòng. |
| Dịch vụ và đơn giá | Phí theo phòng/người/phương tiện; giá điện nước cố định hoặc bậc thang, có thời hiệu. |
| Hóa đơn | Kiểm tra dữ liệu, lập/phát hành theo lô, xem chi tiết, xuất/tải PDF và lịch sử hóa đơn. Hóa đơn đã phát hành giữ nguyên số liệu. |
| Thanh toán thủ công và công nợ | Nhân viên xác nhận tiền mặt/chuyển khoản trực tiếp kèm chứng từ, gạch nợ đủ/một phần; theo dõi còn nợ/quá hạn và nhắc nợ. |
| Thu chi và báo cáo | Sổ quỹ thu/chi, số tiền lập hóa đơn, thực thu, công nợ, lấp đầy và tiêu thụ từ chỉ số thủ công của một cơ sở. |
| Sự cố sửa chữa | Cư dân báo hỏng; phân loại, phân công, Kanban, tiến độ, nghiệm thu/đánh giá và ghi nhận chi phí theo ticket. |
| Thông báo và cổng cư dân | Bảng tin, thông báo; cư dân xem hồ sơ/hợp đồng, hóa đơn, tình trạng thanh toán, gửi/theo dõi ticket. |
| Quản trị và dữ liệu | Chỉ ba role admin/manager/resident theo ROLES.md; bảo vệ giấy tờ/chứng từ, audit và xuất cư trú theo quyền. Admin quản trị mọi role; manager chỉ tạo resident. |

## 3. Để sau và loại bỏ

| Hạng mục | Quyết định |
|---|---|
| Quản lý tài sản, thiết bị trong phòng | **Deferred — để sau.** Chưa lập danh mục tài sản/serial, khấu hao hoặc vòng đời tài sản. |
| Bàn giao tài sản check-in/check-out | **Deferred — để sau.** Không bắt buộc danh mục, ảnh/biên bản bàn giao hoặc đối soát hư hao tài sản để kích hoạt/thanh lý hợp đồng. |
| IoT và năng lượng realtime | **Deferred — để sau.** Chưa tích hợp MQTT/công tơ Wi-Fi, telemetry, chốt tự động 23:59, lệnh chốt tức thời, cảnh báo thiết bị, biểu đồ realtime hoặc dự báo tiền điện. |
| VietQR và webhook ngân hàng | **Deferred — để sau.** Chưa tạo QR, tích hợp ngân hàng hay tự gạch nợ. Chuyển khoản được nhân viên ghi nhận thủ công. |
| Kiểm soát ra vào | **Deferred — để sau.** Chưa tích hợp vân tay, thiết bị cổng, cấp/thu hồi quyền, access log hay cảnh báo an ninh. |
| Nhắc lịch bảo trì | **Removed — bỏ khỏi yêu cầu.** Không có lịch/chu kỳ/job nhắc bảo trì trước 7 ngày, popup hoặc email nhắc bảo trì. Báo hỏng và xử lý sửa chữa theo ticket vẫn giữ. |
| SaaS, nhiều chủ nhà/nhiều cơ sở | **Superseded — thay mô hình.** Thay bằng vận hành nội bộ một cơ sở; không coi đây là backlog SaaS bắt buộc. |

## 4. Quy tắc cho các luồng bị ảnh hưởng

1. **Nhận phòng:** hồ sơ → xác nhận cọc thủ công → hợp đồng/thành viên/người trả tiền chính → admin kích hoạt. Manager được thêm hợp đồng mới, không đổi hợp đồng đã lưu. Chưa có bước bàn giao tài sản hoặc cấp quyền vân tay.
2. **Hóa đơn tháng:** nhập chỉ số thủ công và ảnh → kiểm tra đơn giá/dịch vụ/chỉ số → phát hành cho phòng đủ dữ liệu → xuất PDF. Phòng thiếu chỉ số cần thiết được đưa vào danh sách chờ bổ sung, không tính bằng 0 hoặc bằng dữ liệu demo.
3. **Thu tiền:** nhân viên nhập thực thu, phương thức, ghi chú/chứng từ → xác nhận có quyền → ghi payment/phân bổ vào hóa đơn → cập nhật công nợ và sổ quỹ. Thiếu tiền giữ nợ; đủ tiền đánh dấu đã thanh toán; thừa tiền chờ người có quyền xử lý, không tự chuyển thành cọc/credit.
4. **Chống trùng:** hai nhân viên hoặc hai lần gửi lại cùng thao tác không được ghi nhận trùng tiền. Kiểm tra phiên bản/trạng thái hóa đơn trước xác nhận; dữ liệu cũ phải được tải lại và rà soát.
5. **Trả phòng (admin xác nhận quyết toán/thanh lý):** nhập chỉ số cuối thủ công kèm ảnh → tính tiền điện/nước lẻ kỳ và công nợ → cấn trừ/hoàn cọc → thanh lý → trả phòng về trống/bảo trì. Giữ quy tắc phân bổ bậc theo số ngày ở thực tế đã có; không chờ IoT, bàn giao tài sản hoặc lệnh thu hồi vân tay.
6. **Sửa chữa:** ticket có thể gắn phòng mà không cần mã tài sản. Chi phí tòa nhà vào sổ chi; khoản cư dân chịu được duyệt thành phụ thu kỳ sau. Không sửa trực tiếp hóa đơn đã phát hành.
7. **Phân quyền:** các quyền khác theo [ROLES.md](docs/ROLES.md); báo cáo doanh thu/tài chính tháng toàn cơ sở chỉ admin, manager chỉ xem dữ liệu hóa đơn/giao dịch/công nợ phục vụ vận hành.
8. **Bảo mật:** một cơ sở vẫn cần kiểm tra quyền backend, giới hạn dữ liệu cư dân, bảo vệ file/CCCD, audit và sao lưu. Chưa có lý do tắt RLS hoặc dùng quyền database đặc biệt.

## 5. Trạng thái yêu cầu và nghiệm thu

- Danh mục có tổng 31 mã FR: **20 Active, 10 Deferred, 1 Removed**. Active là phạm vi hiện tại, không đồng nghĩa đã code hoặc đã nghiệm thu.
- Phần tài sản/bàn giao trong FR.00.2.2 được để sau; phần hợp đồng/quyết toán vẫn Active.
- NFR.01 đổi thành kiểm soát dữ liệu nội bộ; NFR.02 về độ trễ webhook để sau; NFR.04 chỉ giữ hiệu năng lập hóa đơn, để sau tải chốt công tơ IoT.
- FR.08.1.1 là Should Have và vẫn trong phạm vi hiện tại. Bổ sung FR.09 cho tài khoản/role, self-profile, cơ sở/phòng, hồ sơ cư dân, đơn giá, sổ quỹ và file/audit.
- Luồng nghiệm thu hiện tại: giữ chỗ → hợp đồng; chỉ số thủ công → hóa đơn PDF; thanh toán thủ công → công nợ/sổ quỹ; trả phòng bằng chỉ số thủ công; ticket → nghiệm thu; thông báo → cư dân.
- Không yêu cầu QR, MQTT, thiết bị vân tay, bàn giao tài sản hay nhắc bảo trì để nghiệm thu các luồng hiện tại.

## 6. Cách đọc tài liệu

Tài liệu này là nguồn xác định **phạm vi sản phẩm hiện hành**, cùng [danh mục FR](.spec/functional-requirements/_index.md), [NFR](.spec/non-functional-requirements/_index.md), [phân quyền](docs/ROLES.md), [thiết kế UI](docs/DESIGN.md) và [kế hoạch triển khai](docs/IMPLEMENTATION_PLAN.md).

Bắt đầu theo [kế hoạch triển khai mới](docs/IMPLEMENTATION_PLAN.md). ADR/ERD, SQL/Prisma và OpenAPI trong gói xác định thiết kế triển khai mới. Không cần duy trì schema hoặc client khác. Trạng thái triển khai thực tế do bạn cập nhật sau từng đợt kiểm thử.

## 7. Nguồn database/API hiện hành

[ERD](.spec/design/06-database-erd.md) · [SQL baseline](database/internal/migrations/0001_internal.sql) · [Prisma target](database/schema.prisma) · [OpenAPI v2](.spec/api/openapi.yaml) · [khởi tạo mới](database/internal/SETUP.md). Database mới không có tenant/membership hay bảng của tính năng để sau. Chỉ số thủ công là nguồn billable; nợ cũ không tạo nghĩa vụ trùng.

Chi tiết đã đối chiếu xuyên UI/FR/API/SQL tại [cross-layer contract](.spec/design/08-cross-layer-contract.md); dùng cùng quyết định khi triển khai, áp dụng cùng quy tắc trong mọi module.


---

## Chương 3 · docs/ROLES.md

# HKDN — Phân quyền admin, manager, resident

**Cập nhật:** 2026-11-11. Chủ dự án đã xác nhận manager có quyền vận hành phòng/cư dân/điện nước/hóa đơn/thu tiền/công nợ; resident giữ quyền hợp đồng, ticket và bảng tin.

Áp dụng cho [phạm vi quản lý nội bộ một cơ sở](docs/REQUIREMENTS.md). Chỉ có **3 role chính xác:** `admin`, `manager`, `resident`. Chức danh chủ nhà, kế toán, kỹ thuật viên hoặc bảo vệ không tạo thêm role. Admin Portal là tên cổng quản trị dùng cho admin và manager theo quyền, không phải role thứ tư.

## 1. Bảng phân quyền

| Chức năng | admin | manager | resident |
|---|---|---|---|
| Cấu hình hệ thống/cơ sở, đơn giá và dịch vụ | Toàn quyền | Không quản trị cấu hình toàn hệ thống | Không |
| Phòng, tầng và ma trận phòng | Toàn quyền | Quản lý vận hành phòng và tầng | Không truy cập dữ liệu quản trị |
| Hồ sơ cư dân | Toàn quyền | Quản lý hồ sơ cư dân | Xem/cập nhật hồ sơ của chính mình |
| Cọc giữ chỗ, chính sách cọc | Toàn quyền | Không được cấp thêm quyền ngoài tạo hợp đồng trong lần chốt role này | Chỉ xem tiền cọc trên hợp đồng của mình |
| Xem/tạo hợp đồng | Toàn quyền | Xem và thêm hợp đồng mới | Chỉ xem hợp đồng của mình |
| Sửa/xóa hợp đồng đã tạo | Toàn quyền theo ràng buộc dữ liệu nghiệp vụ | **Không** | Không |
| Kích hoạt/gia hạn/thanh lý, xác nhận quyết toán làm đổi trạng thái hợp đồng | Toàn quyền | **Không**; quyền thêm không bao gồm thay đổi hợp đồng đã tạo | Không |
| Nhập chỉ số điện/nước thủ công và ảnh | Toàn quyền | Được nhập/quản lý dữ liệu nghiệp vụ | Chỉ xem số liệu/ảnh trên hóa đơn của mình |
| Lập/phát hành/xem/xuất hóa đơn PDF | Toàn quyền | Được vận hành hóa đơn | Chỉ xem/tải hóa đơn của mình |
| Ghi nhận thanh toán thủ công và công nợ | Toàn quyền | Được ghi nhận tiền mặt/chuyển khoản, theo dõi nợ và nhắc nợ | Chỉ xem tình trạng thanh toán/nợ của mình |
| Ticket sửa chữa | Toàn quyền | Tiếp nhận, tạo, phân công, cập nhật tiến độ, xử lý theo luồng nghiệm thu và ghi chi phí; không tự chấm điểm/xác nhận thay resident | Gửi/theo dõi ticket của mình, nghiệm thu/đánh giá hoặc yêu cầu xử lý lại |
| Thông báo và bảng tin | Toàn quyền | Tạo/sửa/xóa, phát hành và quản lý bảng tin/thông báo của cơ sở | Đọc thông báo được gửi cho mình |
| Tạo tài khoản admin | Được | **Không** | Không |
| Tạo tài khoản manager | Được | **Không** | Không |
| Tạo tài khoản resident | Được | Được | Không tạo tài khoản cho người khác |
| Cấp/đổi role hoặc quyền hệ thống | Toàn quyền | Không; tài khoản manager tạo luôn là resident | Không |
| Báo cáo doanh thu tòa nhà, tổng hợp tài chính/báo cáo tháng | **Toàn quyền** | **Không xem/tải/xuất** | Không |
| Số tiền từng hóa đơn/giao dịch/công nợ phục vụ vận hành | Toàn quyền | Được xem trong nghiệp vụ được giao | Chỉ dữ liệu của mình |
| Báo cáo quản trị toàn cơ sở, sổ quỹ tổng hợp, audit và xuất cư trú | Toàn quyền | Chưa cấp quyền; không suy ra từ quyền vận hành | Không |

Quyền chưa được cấp rõ trong bảng thuộc admin. Quyền admin toàn bộ chức năng hiện hành vẫn tuân thủ ràng buộc dữ liệu: không sửa hóa đơn đã phát hành tùy ý, không xóa audit hoặc phá liên kết tiền/hợp đồng. Các tính năng Deferred/Removed không tự trở lại scope vì admin có toàn quyền.

## 2. Giới hạn hợp đồng của manager

- Cho phép nhập thông tin và **thêm một hợp đồng mới**, xem lại hợp đồng và PDF theo nghiệp vụ.
- Sau khi hợp đồng đã được lưu/tạo, manager không sửa điều khoản, thành viên, tiền cọc, ngày, giá hoặc trạng thái; không xóa/hủy/gia hạn/thanh lý hay xác nhận quyết toán làm đổi hợp đồng.
- Quyền vận hành phòng/hồ sơ cư dân không cho phép xóa dây chuyền, sửa liên kết hoặc dùng endpoint khác để thay đổi/xóa hợp đồng. Ghi nhận tiền hoặc sửa thông tin hồ sơ không tự viết lại điều khoản/snapshot hợp đồng đã lưu.
- Không mặc định kế thừa toàn bộ quyền của role quản lý cũ trong code. Việc chuyển trạng thái hợp đồng sau tạo do admin thực hiện theo ràng buộc nghiệp vụ.

## 3. Tài khoản và cập nhật hồ sơ

- Admin tạo và quản lý tài khoản với một trong ba role.
- Manager chỉ tạo tài khoản resident. Server kiểm tra role đích, không chỉ ẩn lựa chọn admin/manager; không cho manager dùng sửa tài khoản, import, gán membership hoặc sửa permission để nâng quyền.
- Manager không quản trị tài khoản admin/manager khác; việc cập nhật mật khẩu/thông tin tài khoản của chính mình theo luồng cá nhân vẫn được phép.
- Resident xem và cập nhật hồ sơ cá nhân của chính mình; các trường thông tin cá nhân như họ tên, ngày sinh, thông tin liên hệ, địa chỉ/ảnh hồ sơ được kiểm tra hợp lệ. Thay email/SĐT dùng quy trình xác minh liên hệ.
- Cập nhật hồ sơ không được đổi role, permission, chủ sở hữu hồ sơ, phòng, liên kết hợp đồng, tiền cọc, hóa đơn, thanh toán hoặc thông tin của người khác.
- Nếu có đăng ký công khai trong code hiện hữu, không cho người đăng ký tự chọn admin/manager. Cơ chế tạo/kích hoạt tài khoản phải tuân thủ ba role và bước gán quyền hợp lệ.

## 4. Doanh thu và báo cáo

- Manager được xem tiền và công nợ theo hóa đơn/giao dịch để thực hiện thu tiền; đây không phải quyền xem báo cáo doanh thu tòa nhà.
- Dashboard/KPI doanh thu, tổng thu/chi/dòng tiền toàn cơ sở, báo cáo tài chính tháng và file xuất tương ứng chỉ admin được truy cập.
- Chặn manager ở API, query tổng hợp, export, file/download và kênh cập nhật dữ liệu; không chỉ giấu menu hoặc nút.
- Response phục vụ manager không kèm sẵn tổng doanh thu, số liệu báo cáo tháng hoặc liên kết tải báo cáo. Không nhúng các giá trị đó trong trang/HTML rồi chỉ ẩn bằng CSS.

## 5. Ticket, bảng tin và dữ liệu cư dân

- Manager quản lý ticket và bảng tin trong cơ sở duy nhất. Người phụ trách xử lý trong hệ thống là tài khoản admin/manager; thợ ngoài có thể được ghi là thông tin công việc, không tạo role technician.
- Resident chỉ truy cập hồ sơ/hợp đồng/hóa đơn/ticket của chính mình và thông báo đúng người nhận; không xem dữ liệu cư dân khác bằng cách đổi ID.
- Chi phí ticket có thể ghi nhận theo nghiệp vụ; việc này không cấp quyền xem báo cáo doanh thu/sổ quỹ tổng hợp cho manager.
- Tệp hồ sơ, chứng từ, PDF, ảnh ticket và export đều tuân theo cùng quyền của đối tượng liên quan.

## 6. Tiêu chí kiểm tra khi triển khai

- [ ] Hệ thống chỉ nhận ba role admin/manager/resident; role không hợp lệ bị từ chối.
- [ ] Admin thực hiện được đầy đủ chức năng trong scope với các ràng buộc dữ liệu còn hiệu lực.
- [ ] Manager quản lý được phòng/cư dân, chỉ số thủ công, hóa đơn/PDF, thu tiền/công nợ, ticket và thông báo/bảng tin.
- [ ] Manager thêm/xem được hợp đồng nhưng không sửa/xóa hoặc thay đổi trạng thái hợp đồng đã tạo; kiểm tra cả thao tác gián tiếp.
- [ ] Manager tạo được resident; mọi cách tạo/gán/nâng quyền lên manager/admin đều bị từ chối ở backend.
- [ ] Manager không đọc được báo cáo doanh thu/tháng qua trang, API, export, file hoặc response tổng hợp.
- [ ] Resident cập nhật được hồ sơ của mình, xem hợp đồng/hóa đơn/PDF, gửi/theo dõi/nghiệm thu ticket và đọc bảng tin.
- [ ] Resident không sửa role, quan hệ phòng/hợp đồng, hóa đơn/tiền hoặc dữ liệu người khác.
- [ ] Truy cập/thao tác nhạy cảm được ghi audit; ẩn menu không thay thế kiểm tra quyền.


## 7. Hợp đồng triển khai

Áp dụng [cross-layer contract](.spec/design/08-cross-layer-contract.md). Bộ tài liệu là đầu vào để xây ứng dụng mới; không coi kiểm tra schema là bằng chứng HTTP/UI đã hoàn thành.


---

## Chương 4 · docs/idea.md

# HKDN — Ý tưởng và tính năng chính

**Phạm vi cập nhật 2026-11-11:** phần mềm quản lý nội bộ một tòa nhà hoặc một dãy trọ. Xem [yêu cầu chi tiết](docs/REQUIREMENTS.md).

## Dành cho cổng quản trị (admin/manager theo quyền)

1. Quản lý một cơ sở, tầng, phòng và ma trận trạng thái phòng.
2. Quản lý hồ sơ cư dân, giấy tờ, phương tiện, cọc giữ chỗ và hợp đồng thuê.
3. Nhắc hợp đồng sắp hết hạn 30/15 ngày; quyết toán và hoàn/cấn trừ cọc khi trả phòng.
4. Nhập chỉ số điện/nước thủ công kèm ảnh, tính lượng tiêu thụ và tiền cuối kỳ/trả phòng.
5. Cấu hình đơn giá điện/nước và phí dịch vụ theo phòng, người, phương tiện.
6. Lập/phát hành hóa đơn theo lô, xem bảng kê và xuất PDF.
7. Ghi nhận tiền mặt/chuyển khoản thủ công kèm chứng từ; gạch nợ đủ/một phần, theo dõi công nợ và quá hạn.
8. Ghi sổ thu chi; báo cáo lấp đầy, tiền hóa đơn, thực thu, công nợ và tiêu thụ của cơ sở.
9. Tiếp nhận, phân công, theo dõi và nghiệm thu yêu cầu sửa chữa; ghi nhận chi phí theo ticket.
10. Đăng thông báo, phân quyền tài khoản, bảo vệ dữ liệu/file, ghi audit và xuất dữ liệu khai báo tạm trú.

## Phân quyền

Chỉ có [3 role](docs/ROLES.md): admin toàn quyền; manager quản lý phòng, hồ sơ cư dân, chỉ số thủ công, hóa đơn, thu tiền/công nợ, ticket và bảng tin, được thêm/xem hợp đồng và tạo resident. Manager không sửa/xóa/thay đổi trạng thái hợp đồng đã tạo, không tạo admin/manager, không xem doanh thu/báo cáo tháng. Cấu hình, quyết toán/thanh lý, báo cáo tổng hợp, audit và xuất cư trú thuộc admin nếu chưa có quyền khác được cấp rõ trong ROLES.md.

## Dành cho cư dân (resident)

- Đăng nhập; xem và cập nhật hồ sơ của chính mình; xem hợp đồng và tiền cọc của mình theo quyền.
- Xem hóa đơn, chỉ số/ảnh đồng hồ, cách tính tiền, lịch sử và số tiền còn nợ; tải PDF.
- Xem tình trạng thanh toán sau khi quản lý ghi nhận thủ công. Chưa có thanh toán QR.
- Gửi báo hỏng kèm ảnh/video, theo dõi tiến độ, xác nhận hoặc yêu cầu xử lý lại và đánh giá.
- Đọc thông báo tòa nhà.

## Để sau

- Quản lý tài sản và bàn giao tài sản.
- IoT, năng lượng realtime, chốt công tơ tự động và dự báo điện.
- VietQR/webhook và gạch nợ tự động.
- Kiểm soát ra vào/vân tay và nhật ký an ninh.

## Bỏ khỏi yêu cầu

- Nhắc lịch bảo trì định kỳ; vẫn giữ báo hỏng và xử lý sửa chữa.
- Mô hình SaaS nhiều chủ nhà/chuỗi cơ sở; thay bằng một cơ sở nội bộ.


---

## Chương 5 · docs/CONTEXT.md

# HKDN — Ngữ cảnh nghiệp vụ

**Cập nhật:** 2026-11-11. [Phạm vi hiện hành](docs/REQUIREMENTS.md).

## Mô hình hiện tại

HKDN phục vụ nội bộ một tòa nhà hoặc một dãy trọ. Không có luồng SaaS tạo/chọn tenant, quản lý nhiều chủ nhà hoặc tổng hợp chuỗi cơ sở. Admin và Resident Portal dùng chung dữ liệu của cơ sở duy nhất theo quyền.

## Role sản phẩm

Chỉ có `admin`, `manager`, `resident` theo [ROLES.md](docs/ROLES.md). Admin toàn quyền trong scope; manager có quyền vận hành, ticket và bảng tin nhưng chỉ thêm/xem hợp đồng, chỉ tạo resident, không xem báo cáo doanh thu/tháng. Resident tự cập nhật hồ sơ, xem hóa đơn/hợp đồng, ticket của mình và bảng tin được phép. Chức danh kế toán/kỹ thuật không tạo thêm role. Admin Portal là tên cổng dùng chung cho admin và manager.

## Thuật ngữ

- **Cơ sở (Facility):** tòa nhà/dãy trọ duy nhất được cấu hình trong hệ thống; có nhiều phòng và có thể có nhiều tầng.
- **Phòng (Room):** đơn vị cho thuê trong cơ sở. Trống/đã cọc/đang ở/sắp hết hạn được suy ra từ giữ chỗ và hợp đồng; trạng thái vật lý trống/bảo trì được quản lý riêng.
- **Cư dân (Resident):** người thuê/thành viên hợp đồng. Không dùng từ tenant để chỉ cư dân.
- **Người trả tiền chính (Primary payer):** một thành viên chịu trách nhiệm hóa đơn và cọc của hợp đồng.
- **Giữ chỗ (Reservation):** giữ một phòng có hạn sau khi ghi nhận cọc thủ công; chưa phải hợp đồng đang thuê.
- **Cọc bảo đảm (Security deposit):** tiền giữ theo hợp đồng; tách khỏi thanh toán hóa đơn.
- **Chỉ số thủ công (Manual meter reading):** chỉ số điện/nước do nhân viên nhập theo phòng và kỳ, kèm ảnh đồng hồ. Đây là nguồn dữ liệu hiện tại để lập hóa đơn và quyết toán.
- **Chỉ số chốt kỳ:** dữ liệu được xác nhận làm căn cứ tính tiền; không tự thay đổi theo lần nhập mới sau phát hành hóa đơn.
- **Hóa đơn (Invoice):** yêu cầu thanh toán đã phát hành theo hợp đồng/kỳ; chi tiết đơn giá, lượng dùng và số tiền được giữ nguyên; hỗ trợ xuất PDF.
- **Thanh toán (Payment):** thực thu tiền mặt/chuyển khoản được nhân viên có quyền ghi nhận kèm chứng từ, sau đó phân bổ vào hóa đơn.
- **Công nợ:** số còn phải thu sau các khoản thanh toán đã phân bổ; hỗ trợ thanh toán một phần và theo dõi quá hạn.
- **Tiền thừa:** phần thực thu chưa được phân bổ, chờ người có quyền xử lý; không tự thành cọc hoặc credit.
- **Ticket:** yêu cầu sửa chữa có thể gắn phòng, người báo, người xử lý, tiến độ, nghiệm thu và chi phí; không bắt buộc có danh mục tài sản.
- **Thu chi:** sổ theo dõi tiền thực thu và khoản chi, tránh tính hai lần khoản thanh toán/phụ thu.

## Mô hình kỹ thuật

property_settings singleton, users.role và app.actor_id là nền tảng của mô hình một cơ sở. SQL/Prisma ở database/internal; HTTP /api/v1 theo .spec/api/openapi.yaml. Backend xác minh session, đọc role/status mới từ database và không nhận tenant/role tùy ý từ client.

## Toàn vẹn tiền

current_total_vnd là nghĩa vụ mới của hóa đơn. prior_debt_display_vnd chỉ hiển thị tham chiếu, không tạo thêm gốc phải thu. Payments cash/bank_manual được phân bổ về hóa đơn gốc; tiền thừa chờ admin, tiền cọc thuộc hợp đồng. Hóa đơn, receipt, ledger và audit giữ lịch sử theo ràng buộc.

Chi tiết theo [cross-layer contract](.spec/design/08-cross-layer-contract.md).


---

## Chương 6 · .spec/00-business-context.md

# Business Context — HKDN nội bộ một cơ sở

**Cập nhật:** 2026-11-11. [Phạm vi hiện hành](docs/REQUIREMENTS.md).

HKDN là phần mềm dùng nội bộ cho một tòa nhà hoặc một dãy trọ của một đơn vị vận hành. Mục tiêu là quản lý phòng, cư dân, hợp đồng, chỉ số điện nước nhập tay, hóa đơn PDF, thu tiền thủ công, công nợ, thu chi, sự cố và thông báo.

## Business Principles

- **BP-001:** ghi nhận chỉ số điện/nước thủ công kèm ảnh, tính đúng kỳ và minh bạch; phần tự chốt IoT để sau.
- **BP-002:** lập/xuất hóa đơn và ghi nhận thực thu thủ công có chứng từ, chống trùng; VietQR/webhook để sau.
- **BP-003:** bảo vệ dữ liệu nội bộ bằng vai trò và quan hệ cư dân/phòng/hợp đồng; thay mô hình SaaS nhiều chủ nhà.
- **BP-004:** kiểm soát ra vào/vân tay để sau, không phụ thuộc vào thiết bị cổng để kích hoạt hoặc thanh lý hợp đồng hiện tại.
- **BP-005:** cư dân xem bảng kê, chỉ số/ảnh đồng hồ, hợp đồng, công nợ, ticket và thông báo rõ ràng; năng lượng realtime/dự báo để sau.
- **BP-006:** vận hành các luồng hiện tại không yêu cầu thiết bị IoT/ngân hàng/vân tay; dữ liệu quan trọng có lịch sử và sao lưu.

## Stakeholders

Chỉ ba role **admin, manager, resident** theo [ROLES.md](docs/ROLES.md). Admin toàn quyền; manager vận hành phòng/cư dân/chỉ số/hóa đơn/thu tiền/công nợ, ticket và bảng tin, chỉ thêm/xem hợp đồng và tạo resident, không xem doanh thu/báo cáo tháng. Resident cập nhật hồ sơ, xem hóa đơn/hợp đồng, gửi/theo dõi/nghiệm thu ticket và đọc bảng tin. Chức danh kế toán/kỹ thuật không tạo thêm role; không có nhóm khách hàng SaaS hoặc platform-admin nhiều chủ nhà.

## Giới hạn

Quản lý/bàn giao tài sản để sau. Bỏ nhắc lịch bảo trì định kỳ, giữ sửa chữa theo ticket. Khởi tạo database trống theo schema trong gói; kiểm tra quyền và nghiệp vụ trước khi nghiệm thu ứng dụng.


---

## Chương 7 · .spec/01-customer-problems.md

# Customer Problems — HKDN nội bộ một cơ sở

**Cập nhật:** 2026-11-11. [Phạm vi](docs/REQUIREMENTS.md). Giữ mã CP để truy vết, không còn phạm vi chuỗi/SaaS.

| ID | Vấn đề/phạm vi hiện tại |
|---|---|
| CP.00 | Kiểm soát phòng, cọc và hợp đồng để tránh trùng phòng, sai tiền cọc hoặc bỏ lỡ hạn hợp đồng. |
| CP.01 | Chỉ số điện/nước nhập tay cần bằng chứng và kiểm tra để giảm sai tiền và tranh chấp. |
| CP.02 | Lập hóa đơn và ghi nhận tiền thủ công cần chính xác, có chứng từ, chống trùng và cập nhật công nợ. |
| CP.03 | Nhu cầu kiểm soát ra vào được để sau cùng thiết bị/vân tay. |
| CP.04 | Nhu cầu xem điện realtime/dự báo được để sau; hiện tại cư dân xem số liệu đã dùng trên hóa đơn. |
| CP.05 | Cư dân và quản lý cần theo dõi báo hỏng, tiến độ, nghiệm thu và chi phí sửa chữa; bỏ nhắc lịch bảo trì. |
| CP.06 | Cần kênh thông báo chính thức trong tòa nhà/dãy trọ. |
| CP.07 | Chủ nhà cần báo cáo lấp đầy, hóa đơn, thực thu, công nợ và thu chi của một cơ sở. |
| CP.08 | Cần xuất dữ liệu cư trú được phép theo biểu mẫu và ghi audit. |
| CP.09 | Một cơ sở cần tài khoản/ba role, cấu hình phòng/cư dân/giá, self-profile, sổ quỹ và bảo vệ file/audit rõ ràng để tránh nghiệp vụ bị thiếu hoặc truy cập trái quyền. |


---

## Chương 8 · .spec/02-software-glance.md

# Software Glance — HKDN

**Cập nhật:** 2026-11-11. [Phạm vi](docs/REQUIREMENTS.md).

- **Sản phẩm:** quản lý nội bộ một tòa nhà hoặc một dãy trọ, không SaaS.
- **admin:** toàn quyền; **manager:** vận hành theo [ROLES.md](docs/ROLES.md), chỉ thêm/xem hợp đồng, chỉ tạo resident, không xem doanh thu/báo cáo tháng. Hai role dùng cổng quản trị ưu tiên desktop.
- **resident:** xem hóa đơn/hợp đồng, tự cập nhật hồ sơ, gửi/theo dõi/nghiệm thu ticket và đọc bảng tin; ưu tiên mobile, chỉ truy cập dữ liệu được phép. Tổng cộng đúng ba role.
- **Đầu vào:** phòng/cư dân/hợp đồng/cọc; chỉ số thủ công và ảnh; dịch vụ/đơn giá; chứng từ thu tiền; ticket.
- **Đầu ra:** trạng thái phòng, hợp đồng PDF, hóa đơn PDF, công nợ/sổ quỹ, báo cáo một cơ sở, tiến độ ticket, bảng tin và file xuất cư trú.
- **Để sau:** tài sản/bàn giao, IoT/realtime/dự báo, QR/webhook, kiểm soát ra vào.
- **Bỏ:** nhắc lịch bảo trì. Giữ ticket sửa chữa và nhắc hợp đồng/công nợ.
- **Triển khai mới:** SQL/Prisma nằm tại database/internal, API duy nhất là .spec/api/openapi.yaml. Tạo app/database mới theo docs/IMPLEMENTATION_PLAN.md.


---

## Chương 9 · .spec/03-customer-needs.md

# Customer Needs — HKDN nội bộ một cơ sở

**Cập nhật:** 2026-11-11. [Phạm vi](docs/REQUIREMENTS.md). Giữ 20 mã CN cũ, bổ sung 7 CN nền tảng; scope status không phải trạng thái code.

| ID | CP | Scope status | Kết quả cần đạt |
|---|---|---|---|
| CN.00.1 | CP.00 | Active | Ma trận phòng của một cơ sở. |
| CN.00.2 | CP.00 | Active | Cọc, hợp đồng, nhắc 30/15 ngày và quyết toán thủ công; bàn giao tài sản để sau. |
| CN.01.1 | CP.01 | Deferred | Chốt công tơ IoT tự động/đúng lúc trả phòng. |
| CN.01.2 | CP.01 | Deferred | Cảnh báo công suất và trạng thái công tơ IoT. |
| CN.01.3 | CP.01 | Active | Nhập điện/nước thủ công kèm ảnh là luồng chính. |
| CN.02.1 | CP.02 | Active | Lập/phát hành hóa đơn và xuất PDF; VietQR thuộc FR.02.1.2 để sau. |
| CN.02.2 | CP.02 | Deferred | Tự động đối soát webhook ngân hàng. |
| CN.02.3 | CP.02 | Active | Theo dõi còn nợ/quá hạn và nhắc nợ. |
| CN.02.4 | CP.02 | Active | Ghi nhận tiền mặt/chuyển khoản và gạch nợ thủ công có chứng từ. |
| CN.03.1 | CP.03 | Deferred | Cấp/thu hồi quyền vân tay theo hợp đồng. |
| CN.03.2 | CP.03 | Deferred | Nhật ký/cảnh báo ra vào. |
| CN.04.1 | CP.04 | Deferred | Công suất realtime và đồ thị năng lượng. |
| CN.04.2 | CP.04 | Deferred | Dự báo tiền điện. |
| CN.05.1 | CP.05 | Active | Báo hỏng kèm media. |
| CN.05.2 | CP.05 | Active | Điều phối, nghiệm thu và ghi nhận chi phí ticket. |
| CN.05.3 | CP.05 | Removed | Bỏ nhắc lịch bảo trì; không bỏ sửa chữa ticket. |
| CN.06.1 | CP.06 | Active | Soạn/phát hành thông báo trong một cơ sở. |
| CN.06.2 | CP.06 | Active | Bảng tin cư dân. |
| CN.07.1 | CP.07 | Active | Báo cáo một cơ sở chỉ admin, không tổng hợp chuỗi; manager không xem doanh thu/báo cáo tháng. |
| CN.08.1 | CP.08 | Active | Xuất dữ liệu khai báo tạm trú theo quyền. |
| CN.09.1 | CP.09 | Active | Tài khoản, phiên và ba role. |
| CN.09.2 | CP.09 | Active | Resident tự cập nhật hồ sơ. |
| CN.09.3 | CP.09 | Active | Cấu hình một cơ sở và quản lý phòng. |
| CN.09.4 | CP.09 | Active | Hồ sơ cư dân, giấy tờ và phương tiện. |
| CN.09.5 | CP.09 | Active | Đơn giá điện nước và dịch vụ. |
| CN.09.6 | CP.09 | Active | Sổ thu chi. |
| CN.09.7 | CP.09 | Active | Tệp bảo vệ và audit. |


---

## Chương 10 · .spec/04-software-vision.md

# Software Vision — HKDN nội bộ một cơ sở

**Cập nhật:** 2026-11-11. [Phạm vi chi tiết](docs/REQUIREMENTS.md).

## Tầm nhìn

Giúp một tòa nhà hoặc dãy trọ vận hành phòng/cư dân/hợp đồng, minh bạch điện nước và hóa đơn, ghi nhận thu tiền thủ công, theo dõi công nợ và xử lý yêu cầu cư dân.

## Luồng giá trị

1. Phòng → giữ chỗ/cọc thủ công → hợp đồng/thành viên → nhận phòng.
2. Chỉ số điện/nước nhập tay + ảnh → đơn giá/dịch vụ → hóa đơn PDF.
3. Nhân viên xác nhận thực thu + chứng từ → payment/phân bổ → công nợ/sổ quỹ.
4. Chỉ số cuối thủ công + nợ + cọc → quyết toán/thanh lý → phòng trống/bảo trì.
5. Báo hỏng → phân công/Kanban → nghiệm thu → chi phí/phụ thu.
6. Thông báo → bảng tin cư dân; dữ liệu vận hành → báo cáo một cơ sở và xuất cư trú theo quyền.

## Ranh giới

Không có SaaS nhiều chủ nhà, chuỗi cơ sở hoặc giao diện tenant switcher. Tài sản/bàn giao, IoT/năng lượng realtime, VietQR/webhook và kiểm soát ra vào để sau. Bỏ nhắc lịch bảo trì; giữ nhắc hợp đồng và công nợ.

Admin ưu tiên desktop; Resident ưu tiên mobile và vẫn có kiểm tra desktop. Đăng nhập, phân quyền, bảo vệ file/dữ liệu, audit và sao lưu vẫn cần thiết.

## Kỹ thuật và nghiệm thu

Thiết kế triển khai theo kiến trúc modular monolith, SQL/Prisma và OpenAPI trong gói; mỗi phần phải qua kiểm thử quyền và dữ liệu trước khi hoàn thành.

FR/NFR hiện hành và kế hoạch mới được dẫn từ docs/REQUIREMENTS.md. Nghiệm thu các luồng hiện tại không phụ thuộc MQTT, ngân hàng, cổng vân tay, biên bản tài sản hoặc job nhắc bảo trì.

## Phân quyền

Chỉ có [admin, manager, resident](docs/ROLES.md). Admin toàn quyền. Manager được vận hành phòng/cư dân/chỉ số/hóa đơn/thu tiền/công nợ, ticket và bảng tin; chỉ thêm/xem hợp đồng và tạo resident. Không sửa/xóa/chuyển trạng thái hợp đồng đã tạo, không tạo/gán admin/manager và không xem báo cáo doanh thu/tháng. Resident cập nhật hồ sơ cá nhân, xem hóa đơn/hợp đồng, ticket của mình và bảng tin.

## Baseline đích đã viết lại

31 FR (20 Active/10 Deferred/1 Removed), 5 NFR (4 Active/1 Deferred); database/internal có 45 bảng không tenant và API v2 được mô tả riêng. Đây là thiết kế duy nhất cho một codebase mới.


---

## Chương 11 · .spec/functional-requirements/_index.md

# Functional Requirements Index — HKDN internal v2

**Updated:** 2026-11-11. [Phạm vi](docs/REQUIREMENTS.md) · [Phân quyền](docs/ROLES.md).

**31 FR = 20 Active + 10 Deferred + 1 Removed.** Các yêu cầu FR.09 mô tả nền tảng tài khoản, hồ sơ, cơ sở/phòng, cư dân, giá, sổ quỹ và file/audit. Đây là số yêu cầu, không phải số module hoặc số chức năng đã code.

| ID | Yêu cầu | Priority | Scope status | CN |
|---|---|---|---|---|
| [FR.00.1.1](.spec/functional-requirements/FR.00.1.1-visual-room-matrix-board.md) | Ma trận phòng | Must Have | Active | CN.00.1 |
| [FR.00.2.1](.spec/functional-requirements/FR.00.2.1-booking-deposit-management.md) | Cọc giữ chỗ | Must Have | Active | CN.00.2 |
| [FR.00.2.2](.spec/functional-requirements/FR.00.2.2-contract-lifecycle-and-settlement.md) | Hợp đồng và quyết toán trả phòng | Must Have | Active | CN.00.2 |
| [FR.01.1.1](.spec/functional-requirements/FR.01.1.1-automatic-meter-freeze.md) | Chốt IoT định kỳ | Không áp dụng bản hiện tại | Deferred | CN.01.1 |
| [FR.01.1.2](.spec/functional-requirements/FR.01.1.2-on-demand-meter-freeze.md) | Chốt IoT khi trả phòng | Không áp dụng bản hiện tại | Deferred | CN.01.1 |
| [FR.01.2.1](.spec/functional-requirements/FR.01.2.1-power-overload-alert.md) | Cảnh báo công tơ/quá tải | Không áp dụng bản hiện tại | Deferred | CN.01.2 |
| [FR.01.3.1](.spec/functional-requirements/FR.01.3.1-manual-meter-entry-with-photo.md) | Nhập chỉ số điện nước thủ công | Must Have | Active | CN.01.3 |
| [FR.02.1.1](.spec/functional-requirements/FR.02.1.1-batch-invoice-generation.md) | Lập và xuất hóa đơn PDF | Must Have | Active | CN.02.1 |
| [FR.02.1.2](.spec/functional-requirements/FR.02.1.2-dynamic-vietqr-generation.md) | VietQR động | Không áp dụng bản hiện tại | Deferred | CN.02.1 |
| [FR.02.2.1](.spec/functional-requirements/FR.02.2.1-automated-webhook-reconciliation.md) | Webhook và gạch nợ tự động | Không áp dụng bản hiện tại | Deferred | CN.02.2 |
| [FR.02.3.1](.spec/functional-requirements/FR.02.3.1-debt-and-overdue-tracking.md) | Công nợ và nhắc nợ | Must Have | Active | CN.02.3 |
| [FR.02.4.1](.spec/functional-requirements/FR.02.4.1-manual-payment-reconciliation.md) | Thanh toán và gạch nợ thủ công | Must Have | Active | CN.02.4 |
| [FR.03.1.1](.spec/functional-requirements/FR.03.1.1-biometric-access-activation.md) | Cấp quyền ra vào | Không áp dụng bản hiện tại | Deferred | CN.03.1 |
| [FR.03.1.2](.spec/functional-requirements/FR.03.1.2-biometric-access-revocation.md) | Thu hồi quyền ra vào | Không áp dụng bản hiện tại | Deferred | CN.03.1 |
| [FR.03.2.1](.spec/functional-requirements/FR.03.2.1-realtime-access-logs-and-alerts.md) | Nhật ký/cảnh báo an ninh | Không áp dụng bản hiện tại | Deferred | CN.03.2 |
| [FR.04.1.1](.spec/functional-requirements/FR.04.1.1-resident-realtime-power-monitor.md) | Năng lượng realtime cư dân | Không áp dụng bản hiện tại | Deferred | CN.04.1 |
| [FR.04.2.1](.spec/functional-requirements/FR.04.2.1-projected-energy-cost-estimation.md) | Dự báo tiền điện | Không áp dụng bản hiện tại | Deferred | CN.04.2 |
| [FR.05.1.1](.spec/functional-requirements/FR.05.1.1-issue-ticket-submission.md) | Gửi và theo dõi báo hỏng | Should Have | Active | CN.05.1 |
| [FR.05.2.1](.spec/functional-requirements/FR.05.2.1-kanban-issue-dispatch-and-costing.md) | Xử lý ticket và chi phí sửa chữa | Should Have | Active | CN.05.2 |
| [FR.05.3.1](.spec/functional-requirements/FR.05.3.1-preventive-maintenance-scheduler.md) | Nhắc lịch bảo trì | Không áp dụng | Removed | CN.05.3 |
| [FR.06.1.1](.spec/functional-requirements/FR.06.1.1-notice-broadcast-management.md) | Thông báo và bảng tin tòa nhà | Should Have | Active | CN.06.1 |
| [FR.06.2.1](.spec/functional-requirements/FR.06.2.1-resident-notice-board-feed.md) | Cư dân đọc bảng tin | Should Have | Active | CN.06.2 |
| [FR.07.1.1](.spec/functional-requirements/FR.07.1.1-single-property-analytics-dashboard.md) | Báo cáo vận hành và tài chính | Should Have | Active | CN.07.1 |
| [FR.08.1.1](.spec/functional-requirements/FR.08.1.1-residence-declaration-export.md) | Xuất dữ liệu khai báo tạm trú | Should Have | Active | CN.08.1 |
| [FR.09.1.1](.spec/functional-requirements/FR.09.1.1-account-session-role-management.md) | Tài khoản, phiên và ba role | Must Have | Active | CN.09.1 |
| [FR.09.1.2](.spec/functional-requirements/FR.09.1.2-resident-self-profile.md) | Resident tự cập nhật hồ sơ | Must Have | Active | CN.09.2 |
| [FR.09.2.1](.spec/functional-requirements/FR.09.2.1-single-property-room-management.md) | Cấu hình một cơ sở và quản lý phòng | Must Have | Active | CN.09.3 |
| [FR.09.2.2](.spec/functional-requirements/FR.09.2.2-resident-record-management.md) | Hồ sơ cư dân, giấy tờ và phương tiện | Must Have | Active | CN.09.4 |
| [FR.09.3.1](.spec/functional-requirements/FR.09.3.1-service-tariff-management.md) | Đơn giá điện nước và dịch vụ | Must Have | Active | CN.09.5 |
| [FR.09.4.1](.spec/functional-requirements/FR.09.4.1-cash-ledger.md) | Sổ thu chi | Must Have | Active | CN.09.6 |
| [FR.09.5.1](.spec/functional-requirements/FR.09.5.1-protected-files-and-audit.md) | Tệp bảo vệ và audit | Must Have | Active | CN.09.7 |

FR.08.1.1 thống nhất Should Have theo FR riêng gốc; vẫn Active. Quản lý/bàn giao tài sản thuộc phần để sau, không có bước bắt buộc trong hợp đồng. Các tính năng Deferred/Removed không nằm trong phạm vi triển khai hiện tại.


---

## Chương 12 · .spec/functional-requirements/FR.00.1.1-visual-room-matrix-board.md

# FR.00.1.1: Ma trận phòng

**Scope status:** Active. **Priority:** Must Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ ma trận phòng trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](docs/REQUIREMENTS.md) và [ba role](docs/ROLES.md).

## Traceability

- Customer Need: CN.00.1; Customer Problem: CP.00.
- Database: [ERD hiện hành](.spec/design/06-database-erd.md), [schema SQL](database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](.spec/api/openapi.yaml).

## Acceptance Criteria

- [ ] Admin/manager xem phòng theo tầng, tìm/lọc theo trạng thái trong cơ sở duy nhất.
- [ ] Các nhãn Trống/Đã cọc/Đang ở/Sắp hết hạn/Bảo trì được suy ra từ trạng thái phòng, giữ chỗ và hợp đồng; không có công suất/cảnh báo IoT.
- [ ] Hiển thị cư dân/liên hệ theo quyền, hợp đồng, trạng thái hóa đơn/công nợ. Resident không được mở ma trận quản trị.

- [ ] API Matrix trả RoomMatrixItem.displayStatus đúng năm giá trị; bỏ phòng inactive, ưu tiên maintenance → expiring → occupied → reserved → vacant, màu theo design hiện hành.

Chi tiết: [cross-layer contract](.spec/design/08-cross-layer-contract.md).

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.


---

## Chương 13 · .spec/functional-requirements/FR.00.2.1-booking-deposit-management.md

# FR.00.2.1: Cọc giữ chỗ

**Scope status:** Active. **Priority:** Must Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ cọc giữ chỗ trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](docs/REQUIREMENTS.md) và [ba role](docs/ROLES.md).

## Traceability

- Customer Need: CN.00.2; Customer Problem: CP.00.
- Database: [ERD hiện hành](.spec/design/06-database-erd.md), [schema SQL](database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](.spec/api/openapi.yaml).

## Acceptance Criteria

- [ ] Admin tạo phiếu giữ chỗ với cư dân, phòng, tiền cọc, dự kiến nhận phòng và hạn ký.
- [ ] Xác nhận thu cọc thủ công kèm chứng từ; khóa phòng và từ chối giữ chỗ đồng thời/trùng phòng đã có người ở.
- [ ] Quá hạn gửi nhắc admin xác nhận hủy hoặc xử lý cọc; chuyển thành hợp đồng phải ghi nhận việc chuyển cọc đúng một lần.
- [ ] Manager chỉ được thêm hợp đồng, không được cấp thêm quyền quản trị giữ chỗ/chính sách cọc.

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.


---

## Chương 14 · .spec/functional-requirements/FR.00.2.2-contract-lifecycle-and-settlement.md

# FR.00.2.2: Hợp đồng và quyết toán trả phòng

**Scope status:** Active. **Priority:** Must Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ hợp đồng và quyết toán trả phòng trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](docs/REQUIREMENTS.md) và [ba role](docs/ROLES.md).

## Traceability

- Customer Need: CN.00.2; Customer Problem: CP.00.
- Database: [ERD hiện hành](.spec/design/06-database-erd.md), [schema SQL](database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](.spec/api/openapi.yaml).

## Acceptance Criteria

- [ ] Admin quản lý vòng đời hợp đồng. Manager chỉ thêm/xem hợp đồng mới, gồm thành viên/dịch vụ trong cùng lệnh tạo; sau lưu không sửa/xóa, kích hoạt, gia hạn hoặc thanh lý.
- [ ] Hợp đồng có thời hạn, chu kỳ 1/3/6/12 tháng, ngày chốt, tiền thuê, cọc, thành viên và đúng một người trả tiền chính. Có PDF và snapshot thông tin khi ký.
- [ ] Kích hoạt do admin, đủ điều kiện phòng, thành viên/cọc; không trùng khoảng thuê. Nhắc hết hạn trước 30/15 ngày.
- [ ] Admin xác nhận quyết toán bằng chỉ số điện/nước cuối nhập tay kèm ảnh, công nợ và cọc; không có đối chiếu tài sản hoặc vân tay.
- [ ] Tiền điện lẻ kỳ dùng định mức bậc theo số ngày ở thực tế/tổng số ngày trong tháng; lưu cách tính, số phải thu/hoàn và chứng từ cấn trừ.
- [ ] Resident chỉ xem hợp đồng/tiền cọc của mình; cập nhật hồ sơ không viết lại điều khoản đã lưu.

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.


---

## Chương 15 · .spec/functional-requirements/FR.01.1.1-automatic-meter-freeze.md

# FR.01.1.1: Chốt IoT định kỳ

**Scope status:** Deferred — để sau. **Updated:** 2026-11-11.

Không phải điều kiện triển khai/nghiệm thu phiên bản hiện tại. Không tạo bảng/endpoint/provider tương ứng trong schema/API nội bộ đích.

- Truy vết: CN.01.1; CP.01.
- Tham chiếu hiện hành: [phạm vi](docs/REQUIREMENTS.md).


---

## Chương 16 · .spec/functional-requirements/FR.01.1.2-on-demand-meter-freeze.md

# FR.01.1.2: Chốt IoT khi trả phòng

**Scope status:** Deferred — để sau. **Updated:** 2026-11-11.

Không phải điều kiện triển khai/nghiệm thu phiên bản hiện tại. Không tạo bảng/endpoint/provider tương ứng trong schema/API nội bộ đích.

- Truy vết: CN.01.1; CP.01.
- Tham chiếu hiện hành: [phạm vi](docs/REQUIREMENTS.md).


---

## Chương 17 · .spec/functional-requirements/FR.01.2.1-power-overload-alert.md

# FR.01.2.1: Cảnh báo công tơ/quá tải

**Scope status:** Deferred — để sau. **Updated:** 2026-11-11.

Không phải điều kiện triển khai/nghiệm thu phiên bản hiện tại. Không tạo bảng/endpoint/provider tương ứng trong schema/API nội bộ đích.

- Truy vết: CN.01.2; CP.01.
- Tham chiếu hiện hành: [phạm vi](docs/REQUIREMENTS.md).


---

## Chương 18 · .spec/functional-requirements/FR.01.3.1-manual-meter-entry-with-photo.md

# FR.01.3.1: Nhập chỉ số điện nước thủ công

**Scope status:** Active. **Priority:** Must Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ nhập chỉ số điện nước thủ công trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](docs/REQUIREMENTS.md) và [ba role](docs/ROLES.md).

## Traceability

- Customer Need: CN.01.3; Customer Problem: CP.01.
- Database: [ERD hiện hành](.spec/design/06-database-erd.md), [schema SQL](database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](.spec/api/openapi.yaml).

## Acceptance Criteria

- [ ] Admin/manager nhập theo phòng, utility điện/nước, kỳ hoặc trả phòng; đây là luồng chính, không cần đăng ký công tơ IoT.
- [ ] Mỗi chỉ số bắt buộc ảnh đồng hồ đã tải lên hợp lệ, thời gian, người nhập, chỉ số trước và chỉ số hiện tại.
- [ ] Không chấp nhận tiêu thụ âm; nếu có chỉ số trước được liên kết phải khớp phòng/utility/giá trị và thứ tự thời gian.
- [ ] Chỉ số đã dùng trong hóa đơn/quyết toán là bất biến. Việc sửa trước khi dùng phải ghi audit.
- [ ] Resident xem chỉ số/ảnh trên hóa đơn của mình, không nhập/sửa chỉ số.

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.


---

## Chương 19 · .spec/functional-requirements/FR.02.1.1-batch-invoice-generation.md

# FR.02.1.1: Lập và xuất hóa đơn PDF

**Scope status:** Active. **Priority:** Must Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ lập và xuất hóa đơn pdf trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](docs/REQUIREMENTS.md) và [ba role](docs/ROLES.md).

## Traceability

- Customer Need: CN.02.1; Customer Problem: CP.02.
- Database: [ERD hiện hành](.spec/design/06-database-erd.md), [schema SQL](database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](.spec/api/openapi.yaml).

## Acceptance Criteria

- [ ] Admin/manager kiểm tra hợp đồng, kỳ, dịch vụ, giá và chỉ số thủ công; phát hành theo lô đủ dữ liệu, tách phòng chờ bổ sung.
- [ ] Bảng kê gồm thuê, điện/nước, dịch vụ và phụ thu được duyệt; lưu lượng dùng, đơn giá, bậc và cách làm tròn tại phát hành.
- [ ] Nợ cũ hiển thị để tham khảo/tổng phải thu nhưng vẫn thuộc hóa đơn gốc; không cộng lại thành khoản gốc mới hoặc phân bổ tiền hai lần.
- [ ] Hóa đơn đã phát hành và lines bất biến. Chỉ hủy khi chưa có tiền phân bổ; phụ thu được trả về chưa lập hóa đơn khi hủy hợp lệ.
- [ ] Có số hóa đơn, hạn trả, xem lịch sử và tải PDF theo quyền; retry không phát hành trùng cùng hợp đồng/kỳ.
- [ ] Resident chỉ xem/tải hóa đơn của mình. Không có VietQR, webhook hoặc phụ thuộc snapshot IoT.

- [ ] Resident không xem draft invoice/lines/PDF/evidence; dòng điện/nước trả meterEvidence. Void không chuyển lại issued; record sửa được phát hành bằng quy trình tạo mới hợp lệ.

Chi tiết: [cross-layer contract](.spec/design/08-cross-layer-contract.md).

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.


---

## Chương 20 · .spec/functional-requirements/FR.02.1.2-dynamic-vietqr-generation.md

# FR.02.1.2: VietQR động

**Scope status:** Deferred — để sau. **Updated:** 2026-11-11.

Không phải điều kiện triển khai/nghiệm thu phiên bản hiện tại. Không tạo bảng/endpoint/provider tương ứng trong schema/API nội bộ đích.

- Truy vết: CN.02.1; CP.02.
- Tham chiếu hiện hành: [phạm vi](docs/REQUIREMENTS.md).


---

## Chương 21 · .spec/functional-requirements/FR.02.2.1-automated-webhook-reconciliation.md

# FR.02.2.1: Webhook và gạch nợ tự động

**Scope status:** Deferred — để sau. **Updated:** 2026-11-11.

Không phải điều kiện triển khai/nghiệm thu phiên bản hiện tại. Không tạo bảng/endpoint/provider tương ứng trong schema/API nội bộ đích.

- Truy vết: CN.02.2; CP.02.
- Tham chiếu hiện hành: [phạm vi](docs/REQUIREMENTS.md).


---

## Chương 22 · .spec/functional-requirements/FR.02.3.1-debt-and-overdue-tracking.md

# FR.02.3.1: Công nợ và nhắc nợ

**Scope status:** Active. **Priority:** Must Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ công nợ và nhắc nợ trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](docs/REQUIREMENTS.md) và [ba role](docs/ROLES.md).

## Traceability

- Customer Need: CN.02.3; Customer Problem: CP.02.
- Database: [ERD hiện hành](.spec/design/06-database-erd.md), [schema SQL](database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](.spec/api/openapi.yaml).

## Acceptance Criteria

- [ ] Admin/manager theo dõi số còn nợ và số ngày quá hạn theo hóa đơn/phòng; được gửi nhắc nợ.
- [ ] Số còn nợ bằng tổng hóa đơn hiện hành trừ các khoản phân bổ hợp lệ; không ghi đè tổng tiền để gạch nợ.
- [ ] Nợ các kỳ trước giữ tham chiếu về hóa đơn gốc; không tạo thêm nghĩa vụ trả tiền khi hiển thị ở kỳ mới.
- [ ] Resident chỉ xem công nợ của mình; manager không có báo cáo doanh thu/tài chính tháng toàn cơ sở.

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.


---

## Chương 23 · .spec/functional-requirements/FR.02.4.1-manual-payment-reconciliation.md

# FR.02.4.1: Thanh toán và gạch nợ thủ công

**Scope status:** Active. **Priority:** Must Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ thanh toán và gạch nợ thủ công trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](docs/REQUIREMENTS.md) và [ba role](docs/ROLES.md).

## Traceability

- Customer Need: CN.02.4; Customer Problem: CP.02.
- Database: [ERD hiện hành](.spec/design/06-database-erd.md), [schema SQL](database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](.spec/api/openapi.yaml).

## Acceptance Criteria

- [ ] Admin/manager ghi thực thu tiền mặt/chuyển khoản trực tiếp với số tiền, thời gian, ghi chú và ảnh chứng từ; không có kênh bank_webhook.
- [ ] Ghi payment độc lập và phân bổ trong cùng giao dịch. Thiếu tiền giữ nợ, đủ tiền đánh dấu đã thanh toán.
- [ ] Tiền thừa là ngoại lệ chờ admin xử lý, không tự chuyển thành cọc/credit. Giữ liên kết chứng từ và quyết định có audit.
- [ ] Khóa hóa đơn, kiểm tra If-Match/version; request trùng trả lại kết quả cũ, cùng key nhưng khác nội dung bị từ chối.
- [ ] Ghi sổ thu đúng một lần. Resident không được tự xác nhận đã trả tiền hoặc sửa dữ liệu tài chính.

- [ ] Admin chỉ giải quyết ngoại lệ bằng note/actor/time và audit, không sửa payment_id hoặc số tiền excess của receipt gốc.

Chi tiết: [cross-layer contract](.spec/design/08-cross-layer-contract.md).

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.


---

## Chương 24 · .spec/functional-requirements/FR.03.1.1-biometric-access-activation.md

# FR.03.1.1: Cấp quyền ra vào

**Scope status:** Deferred — để sau. **Updated:** 2026-11-11.

Không phải điều kiện triển khai/nghiệm thu phiên bản hiện tại. Không tạo bảng/endpoint/provider tương ứng trong schema/API nội bộ đích.

- Truy vết: CN.03.1; CP.03.
- Tham chiếu hiện hành: [phạm vi](docs/REQUIREMENTS.md).


---

## Chương 25 · .spec/functional-requirements/FR.03.1.2-biometric-access-revocation.md

# FR.03.1.2: Thu hồi quyền ra vào

**Scope status:** Deferred — để sau. **Updated:** 2026-11-11.

Không phải điều kiện triển khai/nghiệm thu phiên bản hiện tại. Không tạo bảng/endpoint/provider tương ứng trong schema/API nội bộ đích.

- Truy vết: CN.03.1; CP.03.
- Tham chiếu hiện hành: [phạm vi](docs/REQUIREMENTS.md).


---

## Chương 26 · .spec/functional-requirements/FR.03.2.1-realtime-access-logs-and-alerts.md

# FR.03.2.1: Nhật ký/cảnh báo an ninh

**Scope status:** Deferred — để sau. **Updated:** 2026-11-11.

Không phải điều kiện triển khai/nghiệm thu phiên bản hiện tại. Không tạo bảng/endpoint/provider tương ứng trong schema/API nội bộ đích.

- Truy vết: CN.03.2; CP.03.
- Tham chiếu hiện hành: [phạm vi](docs/REQUIREMENTS.md).


---

## Chương 27 · .spec/functional-requirements/FR.04.1.1-resident-realtime-power-monitor.md

# FR.04.1.1: Năng lượng realtime cư dân

**Scope status:** Deferred — để sau. **Updated:** 2026-11-11.

Không phải điều kiện triển khai/nghiệm thu phiên bản hiện tại. Không tạo bảng/endpoint/provider tương ứng trong schema/API nội bộ đích.

- Truy vết: CN.04.1; CP.04.
- Tham chiếu hiện hành: [phạm vi](docs/REQUIREMENTS.md).


---

## Chương 28 · .spec/functional-requirements/FR.04.2.1-projected-energy-cost-estimation.md

# FR.04.2.1: Dự báo tiền điện

**Scope status:** Deferred — để sau. **Updated:** 2026-11-11.

Không phải điều kiện triển khai/nghiệm thu phiên bản hiện tại. Không tạo bảng/endpoint/provider tương ứng trong schema/API nội bộ đích.

- Truy vết: CN.04.2; CP.04.
- Tham chiếu hiện hành: [phạm vi](docs/REQUIREMENTS.md).


---

## Chương 29 · .spec/functional-requirements/FR.05.1.1-issue-ticket-submission.md

# FR.05.1.1: Gửi và theo dõi báo hỏng

**Scope status:** Active. **Priority:** Should Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ gửi và theo dõi báo hỏng trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](docs/REQUIREMENTS.md) và [ba role](docs/ROLES.md).

## Traceability

- Customer Need: CN.05.1; Customer Problem: CP.05.
- Database: [ERD hiện hành](.spec/design/06-database-erd.md), [schema SQL](database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](.spec/api/openapi.yaml).

## Acceptance Criteria

- [ ] Resident gửi ticket của phòng đang có quan hệ hợp đồng hợp lệ; admin/manager cũng được tạo ticket vận hành.
- [ ] Có danh mục, mức độ, mô tả; tối đa 5 ảnh và 1 video không quá 30 giây, file theo quyền.
- [ ] Cấp mã ticket, thông báo tiếp nhận cho admin/manager; resident chỉ xem ticket của mình. Không yêu cầu mã tài sản hoặc role kỹ thuật viên.

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.


---

## Chương 30 · .spec/functional-requirements/FR.05.2.1-kanban-issue-dispatch-and-costing.md

# FR.05.2.1: Xử lý ticket và chi phí sửa chữa

**Scope status:** Active. **Priority:** Should Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ xử lý ticket và chi phí sửa chữa trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](docs/REQUIREMENTS.md) và [ba role](docs/ROLES.md).

## Traceability

- Customer Need: CN.05.2; Customer Problem: CP.05.
- Database: [ERD hiện hành](.spec/design/06-database-erd.md), [schema SQL](database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](.spec/api/openapi.yaml).

## Acceptance Criteria

- [ ] Admin/manager tiếp nhận, phân công tài khoản admin/manager, cập nhật Kanban và ghi công việc. Thợ ngoài chỉ là thông tin công việc, không thêm role.
- [ ] Luồng new → assigned/in_progress → awaiting_acceptance → completed; resident có thể yêu cầu xử lý lại (reopened). Mọi thay đổi có lịch sử và kiểm tra version.
- [ ] Resident nghiệm thu ticket của mình, đánh giá 1–5 sao hoặc phản hồi cần xử lý lại.
- [ ] Chi phí tòa nhà ghi sổ chi; chi phí cư dân chịu được duyệt và gắn đúng hợp đồng/phòng để thành phụ thu chưa lập hóa đơn, không sửa hóa đơn cũ.
- [ ] Manager quản lý ticket/chi phí nghiệp vụ không được cấp quyền xem sổ quỹ tổng hợp hoặc doanh thu tháng. Không có nhắc lịch bảo trì.

- [ ] Operator không tự gán completed/reopened hoặc rating/feedback thay reporter; hoàn tất/yêu cầu xử lý lại đi qua resident acceptance.

Chi tiết: [cross-layer contract](.spec/design/08-cross-layer-contract.md).

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.


---

## Chương 31 · .spec/functional-requirements/FR.05.3.1-preventive-maintenance-scheduler.md

# FR.05.3.1: Nhắc lịch bảo trì

**Scope status:** Removed — đã bỏ. **Updated:** 2026-11-11.

Không có lịch/chu kỳ/job, popup hoặc email nhắc bảo trì trong bản hiện tại; không coi đây là backlog bắt buộc. Ticket báo hỏng, sửa chữa và nghiệm thu vẫn Active tại FR.05.1.1/FR.05.2.1. Quản lý/bàn giao tài sản được để sau riêng.

Truy vết: CN.05.3 / CP.05. Xem [phạm vi](docs/REQUIREMENTS.md).


---

## Chương 32 · .spec/functional-requirements/FR.06.1.1-notice-broadcast-management.md

# FR.06.1.1: Thông báo và bảng tin tòa nhà

**Scope status:** Active. **Priority:** Should Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ thông báo và bảng tin tòa nhà trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](docs/REQUIREMENTS.md) và [ba role](docs/ROLES.md).

## Traceability

- Customer Need: CN.06.1; Customer Problem: CP.06.
- Database: [ERD hiện hành](.spec/design/06-database-erd.md), [schema SQL](database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](.spec/api/openapi.yaml).

## Acceptance Criteria

- [ ] Admin/manager soạn, sửa, phát hành, quản lý thông báo trong cơ sở duy nhất; có tiêu đề/nội dung/mức độ và file.
- [ ] Phạm vi toàn bộ cư dân hoặc danh sách cư dân được chọn, không có target tenant/facility của chuỗi.
- [ ] Lưu người đăng/thời điểm/phiên bản. Thông báo đã phát hành được sửa có lịch sử hoặc thu hồi; xóa bản nháp khi chưa có lịch sử/liên kết cản trở.

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.


---

## Chương 33 · .spec/functional-requirements/FR.06.2.1-resident-notice-board-feed.md

# FR.06.2.1: Cư dân đọc bảng tin

**Scope status:** Active. **Priority:** Should Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ cư dân đọc bảng tin trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](docs/REQUIREMENTS.md) và [ba role](docs/ROLES.md).

## Traceability

- Customer Need: CN.06.2; Customer Problem: CP.06.
- Database: [ERD hiện hành](.spec/design/06-database-erd.md), [schema SQL](database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](.spec/api/openapi.yaml).

## Acceptance Criteria

- [ ] Resident nhận và đọc thông báo đã phát hành đúng phạm vi người nhận; không xem bản nháp/đã thu hồi.
- [ ] Bảng tin xếp mới nhất, có nhãn khẩn cấp và tải file theo quyền; lịch sử đã đọc được bảo vệ theo tài khoản.
- [ ] Thông báo in-app cập nhật trong 5 giây khi người dùng đang online trong môi trường nghiệm thu; không giả định đã gửi SMS/Zalo/push ngoài khi chưa có provider.

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.


---

## Chương 34 · .spec/functional-requirements/FR.07.1.1-single-property-analytics-dashboard.md

# FR.07.1.1: Báo cáo vận hành và tài chính

**Scope status:** Active. **Priority:** Should Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ báo cáo vận hành và tài chính trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](docs/REQUIREMENTS.md) và [ba role](docs/ROLES.md).

## Traceability

- Customer Need: CN.07.1; Customer Problem: CP.07.
- Database: [ERD hiện hành](.spec/design/06-database-erd.md), [schema SQL](database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](.spec/api/openapi.yaml).

## Acceptance Criteria

- [ ] Chỉ admin xem/xuất KPI lấp đầy, doanh thu/hóa đơn, tiền đã phân bổ, tiền thực thu, còn nợ, thu/chi và báo cáo tháng của cơ sở.
- [ ] Phân biệt tổng tiền hóa đơn, tiền thực thu, tiền đã phân bổ và tiền thừa chờ xử lý; cọc không phải doanh thu thuê thông thường.
- [ ] Điện/nước dựa chỉ số thủ công; lọc thời gian/phòng/tầng, không có tổng hợp chuỗi.
- [ ] Chặn manager/resident ở API, export, file và response chứa báo cáo. Manager vẫn được xem từng hóa đơn/giao dịch/công nợ để vận hành; không hứa ngăn suy luận từ các dữ liệu được cấp hợp lệ.

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.


---

## Chương 35 · .spec/functional-requirements/FR.08.1.1-residence-declaration-export.md

# FR.08.1.1: Xuất dữ liệu khai báo tạm trú

**Scope status:** Active. **Priority:** Should Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ xuất dữ liệu khai báo tạm trú trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](docs/REQUIREMENTS.md) và [ba role](docs/ROLES.md).

## Traceability

- Customer Need: CN.08.1; Customer Problem: CP.08.
- Database: [ERD hiện hành](.spec/design/06-database-erd.md), [schema SQL](database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](.spec/api/openapi.yaml).

## Acceptance Criteria

- [ ] Admin lọc cư dân theo thời gian nhận phòng/phòng và yêu cầu xuất theo phiên bản biểu mẫu được đơn vị sử dụng xác nhận.
- [ ] Tạo file XLSX qua job có trạng thái và audit; không khẳng định một cấu trúc cột cố định luôn là mẫu hành chính hiện hành.
- [ ] File xuất là restricted/admin-only, tải có thời hạn; không công khai CCCD. Manager không được xuất danh sách cư trú.
- [ ] Ưu tiên thống nhất Should Have theo file FR gốc; tính năng vẫn thuộc phạm vi hiện tại, không bị loại khỏi danh sách.

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.


---

## Chương 36 · .spec/functional-requirements/FR.09.1.1-account-session-role-management.md

# FR.09.1.1: Tài khoản, phiên và ba role

**Scope status:** Active. **Priority:** Must Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ tài khoản, phiên và ba role trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](docs/REQUIREMENTS.md) và [ba role](docs/ROLES.md).

## Traceability

- Customer Need: CN.09.1; Customer Problem: CP.09.
- Database: [ERD hiện hành](.spec/design/06-database-erd.md), [schema SQL](database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](.spec/api/openapi.yaml).

## Acceptance Criteria

- [ ] Chỉ admin/manager/resident. Admin toàn quyền trong scope; manager chỉ tạo resident, không tạo/cấp/nâng quyền thành admin hoặc manager.
- [ ] Đăng nhập, xác minh liên hệ, refresh rotation, đăng xuất/revoke, chống dò tài khoản và giới hạn thử; không dùng mật khẩu/OTP mặc định.
- [ ] Nếu giữ đăng ký công khai, tài khoản tạo ở trạng thái invited với role resident, chưa có dữ liệu nghiệp vụ đến khi xác minh/gán hồ sơ hợp lệ; không có role thứ tư cho trạng thái chờ.
- [ ] Backend xác minh actor/session, đọc role/status mới từ database, không tin role/user/tenant do client khai.
- [ ] Manager không sửa/xóa/chuyển trạng thái hợp đồng đã lưu, không xem doanh thu/báo cáo tháng hoặc các file tương ứng.

- [ ] Cả ba role có /me/account và /me/password; private Identity pool không có quyền role/status/business-table DML. Logout không bắt buộc If-Match.

Chi tiết: [cross-layer contract](.spec/design/08-cross-layer-contract.md).

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.


---

## Chương 37 · .spec/functional-requirements/FR.09.1.2-resident-self-profile.md

# FR.09.1.2: Resident tự cập nhật hồ sơ

**Scope status:** Active. **Priority:** Must Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ resident tự cập nhật hồ sơ trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](docs/REQUIREMENTS.md) và [ba role](docs/ROLES.md).

## Traceability

- Customer Need: CN.09.2; Customer Problem: CP.09.
- Database: [ERD hiện hành](.spec/design/06-database-erd.md), [schema SQL](database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](.spec/api/openapi.yaml).

## Acceptance Criteria

- [ ] Resident xem và cập nhật họ tên, ngày sinh, giới tính, địa chỉ liên hệ và ảnh hồ sơ của mình.
- [ ] Đổi email/SĐT qua luồng xác minh liên hệ riêng; không tự đổi role/status/quyền, user/resident ID, phòng hoặc liên kết hợp đồng.
- [ ] CCCD dùng trong hồ sơ hành chính/hợp đồng do admin/manager cập nhật có kiểm soát; self-service không tự thay thông tin định danh đã dùng trên hợp đồng phát hành.
- [ ] Backend dùng danh sách trường cho phép, ghi audit; thay hồ sơ không viết lại snapshot hợp đồng/hóa đơn.

- [ ] Đổi liên hệ có challenge purpose=contact_change gắn actor; không dùng initial_verification công khai để đổi contact. Ảnh tự cập nhật phải đúng purpose/owner và available.

Chi tiết: [cross-layer contract](.spec/design/08-cross-layer-contract.md).

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.


---

## Chương 38 · .spec/functional-requirements/FR.09.2.1-single-property-room-management.md

# FR.09.2.1: Cấu hình một cơ sở và quản lý phòng

**Scope status:** Active. **Priority:** Must Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ cấu hình một cơ sở và quản lý phòng trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](docs/REQUIREMENTS.md) và [ba role](docs/ROLES.md).

## Traceability

- Customer Need: CN.09.3; Customer Problem: CP.09.
- Database: [ERD hiện hành](.spec/design/06-database-erd.md), [schema SQL](database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](.spec/api/openapi.yaml).

## Acceptance Criteria

- [ ] Có duy nhất một bản cấu hình tòa nhà/dãy trọ: tên/địa chỉ/timezone/ngày chốt và hạn thanh toán; admin cấu hình.
- [ ] Admin/manager quản lý tầng/phòng, mã duy nhất, diện tích, sức chứa, loại phòng, giá niêm yết và trạng thái vật lý.
- [ ] Không có tạo/chọn/chuyển tenant, chuỗi, subscription hoặc nhiều cơ sở; phòng không có tenant_id/facility_id trong mô hình đích.
- [ ] Không xóa dây chuyền hồ sơ/hợp đồng/tiền. Khóa/xóa phòng có dữ liệu tham chiếu phải theo ràng buộc, manager không dùng nghiệp vụ phòng để vượt cấm sửa hợp đồng.

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.


---

## Chương 39 · .spec/functional-requirements/FR.09.2.2-resident-record-management.md

# FR.09.2.2: Hồ sơ cư dân, giấy tờ và phương tiện

**Scope status:** Active. **Priority:** Must Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ hồ sơ cư dân, giấy tờ và phương tiện trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](docs/REQUIREMENTS.md) và [ba role](docs/ROLES.md).

## Traceability

- Customer Need: CN.09.4; Customer Problem: CP.09.
- Database: [ERD hiện hành](.spec/design/06-database-erd.md), [schema SQL](database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](.spec/api/openapi.yaml).

## Acceptance Criteria

- [ ] Admin/manager quản lý hồ sơ cư dân, giấy tờ hai mặt và xe; gắn đúng tài khoản resident bằng quy trình xác minh liên hệ.
- [ ] Một hồ sơ tương ứng một tài khoản; CCCD mã hóa và hash khóa cho tra cứu trùng, không lưu số rõ trong log.
- [ ] Manager không đổi liên kết tài khoản của hồ sơ đã lưu hoặc sửa thông tin bằng cách nâng role; không xóa dây chuyền hợp đồng.
- [ ] Resident chỉ xem dữ liệu của mình; chỉnh sửa self-service theo FR.09.1.2.

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.


---

## Chương 40 · .spec/functional-requirements/FR.09.3.1-service-tariff-management.md

# FR.09.3.1: Đơn giá điện nước và dịch vụ

**Scope status:** Active. **Priority:** Must Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ đơn giá điện nước và dịch vụ trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](docs/REQUIREMENTS.md) và [ba role](docs/ROLES.md).

## Traceability

- Customer Need: CN.09.5; Customer Problem: CP.09.
- Database: [ERD hiện hành](.spec/design/06-database-erd.md), [schema SQL](database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](.spec/api/openapi.yaml).

## Acceptance Criteria

- [ ] Admin quản trị biểu giá điện/nước cố định/bậc thang theo thời hiệu; không chồng khoảng hiệu lực hoặc bậc tính.
- [ ] Dịch vụ tính theo phòng/người/phương tiện, có giá theo thời hiệu và đăng ký trên hợp đồng.
- [ ] Manager dùng giá hiện hành để vận hành hóa đơn và thêm hợp đồng, không được đổi cấu hình giá toàn hệ thống.
- [ ] Giá đã dùng trên hóa đơn phát hành không sửa/xóa; tạo phiên bản thời hiệu mới và giữ snapshot để tái hiện số tiền.

- [ ] Không thêm tier vào plan đã dùng trên hóa đơn phát hành. Fixed có một tier [0,∞); tiered có dải không chồng/bao phủ lượng dùng, engine kiểm tra và làm tròn theo quy tắc được cấu hình.

Chi tiết: [cross-layer contract](.spec/design/08-cross-layer-contract.md).

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.


---

## Chương 41 · .spec/functional-requirements/FR.09.4.1-cash-ledger.md

# FR.09.4.1: Sổ thu chi

**Scope status:** Active. **Priority:** Must Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ sổ thu chi trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](docs/REQUIREMENTS.md) và [ba role](docs/ROLES.md).

## Traceability

- Customer Need: CN.09.6; Customer Problem: CP.09.
- Database: [ERD hiện hành](.spec/design/06-database-erd.md), [schema SQL](database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](.spec/api/openapi.yaml).

## Acceptance Criteria

- [ ] Admin xem sổ quỹ/tổng hợp và ghi khoản thu/chi ngoài hóa đơn có lý do, thời gian và chứng từ phù hợp.
- [ ] Thu từ payment và chi sửa chữa được ghi đúng một lần, có liên kết nguồn; không dùng sổ quỹ để sửa công nợ hóa đơn.
- [ ] Số liệu đã ghi là append-only; điều chỉnh bằng nghiệp vụ bù trừ được duyệt, không sửa/xóa lịch sử.
- [ ] Manager ghi nhận thu tiền theo hóa đơn và chi phí theo ticket nhưng không được xem sổ quỹ tổng hợp/doanh thu/báo cáo tháng.

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.


---

## Chương 42 · .spec/functional-requirements/FR.09.5.1-protected-files-and-audit.md

# FR.09.5.1: Tệp bảo vệ và audit

**Scope status:** Active. **Priority:** Must Have. **Updated:** 2026-11-11.

## Requirement

HKDN hỗ trợ tệp bảo vệ và audit trong một tòa nhà/dãy trọ nội bộ, theo [phạm vi](docs/REQUIREMENTS.md) và [ba role](docs/ROLES.md).

## Traceability

- Customer Need: CN.09.7; Customer Problem: CP.09.
- Database: [ERD hiện hành](.spec/design/06-database-erd.md), [schema SQL](database/internal/migrations/0001_internal.sql).
- API đích: [OpenAPI internal v2](.spec/api/openapi.yaml).

## Acceptance Criteria

- [ ] File chỉ lưu metadata trong database, bytes ở object storage; kiểm tra purpose, MIME, size, checksum và trạng thái trước sử dụng.
- [ ] Xem/tải file kiểm tra quyền đối tượng liên quan, URL có hạn. Financial report/residency export chỉ admin dù có link hoặc biết UUID.
- [ ] Audit thao tác nhạy cảm thành công/bị từ chối, người thực hiện/role/thời gian/đối tượng/request ID; không ghi mật khẩu, token hay CCCD rõ.
- [ ] Audit bất biến. Lỗi quyền bị rollback trong DB phải được API ghi denial audit sau rollback, không giả định trigger trong transaction lỗi đã lưu được log.

- [ ] Upload completion nhận checksum/byteSize, backend xác minh bytes/MIME/quét và tự đo thời lượng video trước gắn ticket.

Chi tiết: [cross-layer contract](.spec/design/08-cross-layer-contract.md).

Trạng thái Active không xác nhận ứng dụng hiện tại đã triển khai/nghiệm thu.


---

## Chương 43 · .spec/non-functional-requirements/_index.md

# Non-Functional Requirements Index — HKDN nội bộ một cơ sở

**Cập nhật:** 2026-11-11. [Phạm vi hiện hành](docs/REQUIREMENTS.md).

| ID | Yêu cầu | Ưu tiên | Scope status |
|---|---|---|---|
| [NFR.01](.spec/non-functional-requirements/NFR.01-internal-data-access-control.md) | Phân quyền dữ liệu nội bộ của một cơ sở; giới hạn dữ liệu cư dân | Must Have | Active |
| [NFR.02](.spec/non-functional-requirements/NFR.02-payment-reconciliation-latency.md) | Độ trễ đối soát webhook | Không áp dụng hiện tại | Deferred |
| [NFR.03](.spec/non-functional-requirements/NFR.03-personal-data-encryption.md) | Bảo vệ hồ sơ/file nhạy cảm | Must Have | Active |
| [NFR.04](.spec/non-functional-requirements/NFR.04-batch-billing-throughput.md) | Hiệu năng lập hóa đơn; phần tải chốt công tơ để sau | Must Have | Active |
| [NFR.05](.spec/non-functional-requirements/NFR.05-access-control-and-audit.md) | Phân quyền và audit nội bộ | Must Have | Active |

Mã NFR dùng để truy vết với FR và thiết kế. Scope status chỉ xác định phạm vi thực hiện, không xác nhận ứng dụng đã hoàn thành.

Phân quyền chỉ ba role theo [ROLES.md](docs/ROLES.md); NFR.01/NFR.05 phải kiểm tra giới hạn hợp đồng/tài khoản/báo cáo của manager và phạm vi dữ liệu cá nhân của resident.


---

## Chương 44 · .spec/non-functional-requirements/NFR.01-internal-data-access-control.md

# NFR.01: Kiểm soát dữ liệu nội bộ một cơ sở

**Cập nhật:** 2026-11-11. **Priority:** Must Have. **Scope status:** Active.

[Phạm vi hiện hành](docs/REQUIREMENTS.md). Đây là tiêu chí yêu cầu cho ứng dụng mới. Kiểm tra SQL/Prisma không thay thế nghiệm thu HTTP/UI của ứng dụng bạn triển khai.


## Requirement

Mọi thao tác được bảo vệ phải được xác thực, giới hạn trong cơ sở nội bộ duy nhất và kiểm tra quyền theo vai trò/quan hệ dữ liệu.

## Acceptance Criteria

- [ ] Nhân viên thiếu quyền không đọc/sửa được tài chính, hồ sơ nhạy cảm hoặc cấu hình.
- [ ] Cư dân chỉ xem dữ liệu cá nhân, hợp đồng/phòng/hóa đơn/ticket/thông báo được phép; thay ID không truy cập được dữ liệu người khác.
- [ ] Không tin facility/tenant/role do client tự khai; API kiểm tra phạm vi phía server.
- [ ] Các nhóm chức năng được kiểm thử truy cập trái quyền theo đúng ba role [admin/manager/resident](docs/ROLES.md); chặn manager ở sửa/xóa hợp đồng, tạo admin/manager và báo cáo doanh thu/tháng; chặn resident ở dữ liệu người khác và trường nâng quyền. Ghi nhận sự kiện nhạy cảm.
- [ ] Runtime không sở hữu bảng/hàm/schema, không SUPERUSER/BYPASSRLS và không kế thừa role owner; kiểm tra grant trước khi chạy app.

## Phạm vi

Áp dụng phân quyền dữ liệu nội bộ cho một cơ sở. Không có tiêu chí UI chọn/chuyển tenant hoặc quản lý nhiều chủ nhà. 

## Thiết kế áp dụng

[ERD internal v2](.spec/design/06-database-erd.md) · [SQL baseline](database/internal/migrations/0001_internal.sql) · [API v2](.spec/api/openapi.yaml). API role/status/actor lấy từ session xác minh; không dùng X-Tenant-Id hoặc role tùy ý từ client.


---

## Chương 45 · .spec/non-functional-requirements/NFR.02-payment-reconciliation-latency.md

# NFR.02: Độ trễ webhook

**Scope status:** Deferred. Không nghiệm thu webhook 30 giây/p95 2 giây trong bản hiện tại vì QR/webhook đã để sau. Thu tiền thủ công phải bảo đảm transaction, version và idempotency theo FR.02.4.1/NFR.05.

[Phạm vi hiện hành](docs/REQUIREMENTS.md).


---

## Chương 46 · .spec/non-functional-requirements/NFR.03-personal-data-encryption.md

# NFR.03: Bảo vệ dữ liệu cá nhân và tệp nhạy cảm

**Cập nhật:** 2026-11-11. **Priority:** Must Have. **Scope status:** Active.

[Phạm vi hiện hành](docs/REQUIREMENTS.md). Đây là tiêu chí yêu cầu cho ứng dụng mới. Kiểm tra SQL/Prisma không thay thế nghiệm thu HTTP/UI của ứng dụng bạn triển khai.


## Requirement

Bảo vệ hồ sơ cư dân, CCCD, chứng từ thanh toán và tệp nghiệp vụ khi truyền/lưu trữ. Một cơ sở vẫn phải có bảo mật dữ liệu cá nhân.

## Acceptance Criteria

- [ ] Dữ liệu nhạy cảm được mã hóa khi lưu và truyền; không lưu password/token ở dạng rõ.
- [ ] Mọi lần xem/tải file đều kiểm tra quyền; URL tải có thời hạn và không công khai ảnh CCCD/chứng từ.
- [ ] Ghi audit người truy cập, đối tượng và thời gian; che dữ liệu khi không cần hiển thị đầy đủ.
- [ ] Không cho cư dân/nhân viên thiếu quyền truy cập file bằng cách đổi ID hoặc dùng URL không được cấp cho mình.

Sinh trắc học và thiết bị vân tay thuộc phần để sau; không yêu cầu thu thập/lưu dữ liệu sinh trắc để vận hành bản hiện tại. Chỉ thu thập trường thông tin cần thiết cho nghiệp vụ; kiểm tra quyền, mã hóa và lưu audit theo đặc tả.

## Thiết kế áp dụng

[ERD internal v2](.spec/design/06-database-erd.md) · [SQL baseline](database/internal/migrations/0001_internal.sql) · [API v2](.spec/api/openapi.yaml). API role/status/actor lấy từ session xác minh; không dùng X-Tenant-Id hoặc role tùy ý từ client.


---

## Chương 47 · .spec/non-functional-requirements/NFR.04-batch-billing-throughput.md

# NFR.04: Hiệu năng lập hóa đơn

**Cập nhật:** 2026-11-11. **Priority:** Must Have. **Scope status:** Active.

[Phạm vi hiện hành](docs/REQUIREMENTS.md). Đây là tiêu chí yêu cầu cho ứng dụng mới. Kiểm tra SQL/Prisma không thay thế nghiệm thu HTTP/UI của ứng dụng bạn triển khai.


## Requirement

Giữ tiêu chí hiện hữu tạo 1.000 hóa đơn trong vòng 30 giây mà không làm nghiệp vụ thông thường mất khả dụng. Chốt IoT 10.000 phòng/60 giây được để sau cùng IoT.

## Acceptance Criteria

- [ ] Load test lập 1.000 hóa đơn đủ dữ liệu thủ công trong 30 giây; không phát hành trùng khi retry.
- [ ] API nghiệp vụ thông thường không suy giảm thời gian phản hồi quá 20% trong tác vụ lô.
- [ ] Phòng thiếu chỉ số được tách thành chờ bổ sung; không làm ngừng lô đủ dữ liệu.
- [ ] Ghi rõ môi trường, kích thước fixture và cách đo. 1.000 hóa đơn là mục tiêu kiểm thử tải giữ từ baseline, không hàm ý vận hành nhiều cơ sở.

Không dùng tải chốt công tơ/MQTT hoặc độ trễ webhook làm điều kiện nghiệm thu phiên bản hiện tại.

## Thiết kế áp dụng

[ERD internal v2](.spec/design/06-database-erd.md) · [SQL baseline](database/internal/migrations/0001_internal.sql) · [API v2](.spec/api/openapi.yaml). API role/status/actor lấy từ session xác minh; không dùng X-Tenant-Id hoặc role tùy ý từ client.


---

## Chương 48 · .spec/non-functional-requirements/NFR.05-access-control-and-audit.md

# NFR.05: Phân quyền và nhật ký kiểm toán nội bộ

**Cập nhật:** 2026-11-11. **Priority:** Must Have. **Scope status:** Active.

[Phạm vi hiện hành](docs/REQUIREMENTS.md). Đây là tiêu chí yêu cầu cho ứng dụng mới. Kiểm tra SQL/Prisma không thay thế nghiệm thu HTTP/UI của ứng dụng bạn triển khai.


## Requirement

100% thao tác được bảo vệ phải kiểm tra quyền nội bộ; thao tác nhạy cảm thành công/bị từ chối cần ghi người thực hiện, phạm vi cơ sở, hành động, đối tượng và thời gian.

## Acceptance Criteria

- [ ] Chỉ ba role admin/manager/resident theo [ROLES.md](docs/ROLES.md); chức danh kế toán/kỹ thuật không tạo role; không tự cấp vai trò khi đăng ký.
- [ ] Admin toàn quyền chức năng trong scope, giữ các ràng buộc toàn vẹn dữ liệu và audit.
- [ ] Manager vận hành phòng/cư dân/chỉ số/hóa đơn/thu tiền/công nợ, ticket và bảng tin; chỉ thêm/xem hợp đồng, không sửa/xóa/chuyển trạng thái hợp đồng đã tạo, kể cả qua thao tác gián tiếp.
- [ ] Manager chỉ tạo resident, không được tạo/gán/nâng quyền thành admin/manager hoặc thay quyền của tài khoản cấp bằng/cao hơn.
- [ ] Báo cáo doanh thu/tổng hợp tài chính/báo cáo tháng chỉ admin; chặn manager ở API/query tổng hợp/export/file và UI.
- [ ] Resident cập nhật hồ sơ của mình, xem hóa đơn/hợp đồng, gửi/theo dõi/nghiệm thu ticket và đọc bảng tin; không đổi role, phòng, liên kết hợp đồng hoặc dữ liệu tiền.
- [ ] Kiểm tra quyền backend và quan hệ cư dân/phòng/hợp đồng; không dựa vào việc ẩn menu.
- [ ] Audit cho truy cập giấy tờ/file, hợp đồng/cọc/quyết toán, nhập/sửa chỉ số, thay đơn giá, phát hành/hủy hóa đơn, ghi nhận tiền, thu chi và xuất cư trú.
- [ ] Người dùng nghiệp vụ không được sửa/xóa audit trực tiếp.
- [ ] Thanh toán thủ công kiểm soát ghi trùng và thao tác đồng thời; giữ lịch sử tiền/chứng từ.

Không cần platform-admin quản trị khách hàng SaaS hoặc quyền vận hành thiết bị ra vào trong bản hiện tại. Các role/permission cũ trong code cần mapping riêng khi triển khai, chưa bị sửa bởi tài liệu này.

## Thiết kế áp dụng

[ERD internal v2](.spec/design/06-database-erd.md) · [SQL baseline](database/internal/migrations/0001_internal.sql) · [API v2](.spec/api/openapi.yaml). API role/status/actor lấy từ session xác minh; không dùng X-Tenant-Id hoặc role tùy ý từ client.


---

## Chương 49 · .spec/design/00-architecture-kickoff.md

# Architecture baseline — HKDN internal v2

**Updated:** 2026-11-11. Baseline triển khai mới.

## Đầu vào đã chốt

- Một tòa nhà hoặc một dãy trọ nội bộ, nhiều tầng/phòng; không có tenant/chuỗi/subscription.
- Chỉ admin, manager, resident theo docs/ROLES.md; manager vận hành nhưng không sửa/xóa hợp đồng đã lưu, tạo ngang/cao hơn hoặc xem doanh thu/tháng.
- Điện/nước nhập tay có ảnh; hóa đơn PDF, thu tiền thủ công, công nợ; ticket và bảng tin; báo cáo/xuất cư trú admin-only.
- Tài sản/bàn giao, IoT, QR/webhook và cổng ra vào để sau. Nhắc lịch bảo trì bỏ.

## Quyết định

Giữ modular monolith TypeScript/NestJS/Next.js, PostgreSQL, Redis/worker và object storage. Tạo SQL/Prisma trên database trống và xây API/client từ OpenAPI trong gói. Kiểm thử từ actor/RLS tới HTTP/UI theo từng luồng.

Đặc tả hiện hành là requirements/roles, design, SQL/Prisma internal và openapi.yaml. Không cần lấy thêm source code hoặc schema từ nơi khác để hiểu đặc tả này.


---

## Chương 50 · .spec/design/01-architecture-decisions.md

# Architecture Decisions — internal v2

**Updated:** 2026-11-11. [Phạm vi](docs/REQUIREMENTS.md) · [Role](docs/ROLES.md).

## ADR-001 — Modular monolith + worker (giữ)

NestJS chia module theo dữ liệu sở hữu; API/worker là process riêng; giao tiếp public interface hoặc outbox. Không microservices/Kubernetes.

## ADR-007 — Một cơ sở và quyền theo actor (thay SaaS)

Mỗi database phục vụ một tòa nhà/dãy trọ. property_settings dùng singleton id=1; các phòng không có tenant_id/facility_id; users có enum role đúng admin/manager/resident. Không tenant registry, membership hoặc X-Tenant-Id trong API v2.

API xác minh session rồi đặt app.actor_id/app.request_id bằng SET LOCAL trong transaction. Role/status được đọc mới từ users, không nhận từ client. RLS giới hạn dữ liệu theo role và quan hệ cư dân. Credential tables không được runtime đọc trực tiếp; command/view bị giới hạn trường và role. SQL owner khác runtime; runtime NOSUPERUSER NOBYPASSRLS và không sở hữu bảng/hàm. Các helper SECURITY DEFINER có search_path cố định, PUBLIC EXECUTE bị thu hồi; không FORCE RLS trên bảng cần helper owner để tránh recursion, phải kiểm tra role/ownership khi cấp grant.

## ADR-008 — Object storage (giữ)

Database lưu metadata/purpose/checksum và liên kết FK. Bytes ở S3-compatible storage. File báo cáo doanh thu/xuất cư trú admin-only; biết UUID hoặc URL cũ không thay quyền.

## ADR-009 — Docker Compose/VPS (giữ)

PostgreSQL/Redis private; HTTPS ở reverse proxy. Backup dữ liệu và object storage; không yêu cầu MQTT/banking/biometric cho bản hiện tại.

## ADR-010 — SQL là nguồn physical schema đích

database/internal/migrations/0001_internal.sql dành riêng database trống; schema.prisma cùng thư mục là mô hình ORM tương ứng. RLS, trigger, partial/exclusion index do SQL quản lý, không dùng prisma db push để thay SQL. Dùng schema Prisma đi cùng SQL và một migration runner mới; SQL là nguồn physical schema.

## ADR-011 — Bảo toàn tiền và lịch sử

Invoice lines phát hành, payment/allocation, sổ quỹ và audit bất biến. Nợ cũ hiển thị trên kỳ mới nhưng vẫn được thanh toán về hóa đơn gốc. Khóa hóa đơn và idempotency cho thu tiền; tiền thừa chờ admin, không tự chuyển cọc/credit. Không có webhook trong bản này.

## ADR-012 — Một API contract duy nhất

[.spec/api/openapi.yaml](.spec/api/openapi.yaml) mô tả HTTP /api/v1. Generate client/types từ file này cho cả cổng quản trị và cư dân; không duy trì contract song song. Mọi thay đổi DTO/route/quyền phải cập nhật đồng thời FR/design/test.

## Hợp đồng liên tầng

Áp dụng [08-cross-layer-contract.md](.spec/design/08-cross-layer-contract.md) cho Matrix, Identity, file/evidence, ETag, invoice visibility, ticket acceptance và SQL/service responsibilities.


---

## Chương 51 · .spec/design/02-bounded-contexts.md

# Modules and ownership — internal v2

| Module | Dữ liệu sở hữu | Công việc |
|---|---|---|
| Identity | users, refresh_sessions, contact_verification_challenges | Phiên, xác minh liên hệ, ba role và tạo tài khoản bị giới hạn. |
| Property | property_settings, floors, rooms | Một cấu hình cơ sở, phòng và matrix. |
| Residents | residents, resident_document_files, vehicles | Hồ sơ/self-profile theo trường cho phép và tài liệu cá nhân. |
| Contracts | reservations, contracts, participants, documents, deposit_movements, settlements, settlement_readings | Giữ chỗ/cọc, tạo hợp đồng nguyên khối, admin lifecycle/quyết toán. |
| Manual utilities | manual_meter_readings | Chỉ số thủ công, evidence, kỳ/trả phòng; không MQTT/meters/telemetry. |
| Billing | tariffs/tiers, services/rates, contract_services, periods/batches, invoices/lines, payments/allocations/exceptions, surcharges, cash_ledger_entries | Tính tiền/PDF, thu thủ công, công nợ và dòng tiền có liên kết. |
| Tickets | categories, tickets, media, work_logs, costs | Báo hỏng, phân công admin/manager, nghiệm thu và chi phí. |
| Communications | notices, recipients, files, revisions, notifications | Bảng tin một cơ sở, lịch sử và thông báo in-app. |
| Reporting/Files/Audit | export_jobs, files, audit_events, outbox_events | Báo cáo/xuất cư trú admin-only, file theo quyền và event bền vững. |

Không có module SaaS tenant, tài sản/bàn giao, IoT, QR/webhook, cổng/vân tay hoặc nhắc bảo trì trong scope giao hàng. Tên bảng chi tiết và FK theo [ERD](.spec/design/06-database-erd.md).

Module khác không import repository nội bộ của nhau. Tạo hợp đồng bao gồm participants/services trong cùng transaction; manager không được thêm/sửa child record vào hợp đồng đã lưu. Event hiện hành gồm ContractActivated/Terminated, ManualReadingRecorded, InvoiceIssued, ManualPaymentRecorded, TicketCreated/StatusChanged, NoticePublished. Không có consumer bắt buộc cấp/thu hồi vân tay hoặc chốt công tơ.

## Hợp đồng chi tiết đã đối chiếu

Áp dụng [08-cross-layer-contract.md](.spec/design/08-cross-layer-contract.md) cho Matrix/DTO, account/contact/password, private Identity pool, ETag, invoice evidence/draft visibility, ticket acceptance và phần UI ngoài scope. Các kiểm tra ở DB và trách nhiệm service được phân biệt rõ; không coi API/schema là runtime đã hoàn thành.


---

## Chương 52 · .spec/design/03-technology-stack.md

# Technology Stack — internal v2

| Lớp | Lựa chọn |
|---|---|
| Monorepo | pnpm/Turborepo, TypeScript |
| UI | Next.js; Admin Portal cho admin/manager, Resident Portal mobile-first |
| API/worker | NestJS; REST v2 và worker theo public module commands |
| Database | PostgreSQL 16+, schema một cơ sở, role enum/RLS, SQL-first + Prisma model |
| Queue | Redis/BullMQ cho invoice/PDF, thông báo, export và nhắc hợp đồng/công nợ |
| File | S3-compatible storage; database metadata/checksum/purpose, URL theo quyền |
| Auth | Session/JWT + refresh rotation, xác minh liên hệ, role/status đọc mới từ DB |
| Deploy | Docker Compose, reverse proxy HTTPS, database/Redis private |
| Verify | SQL behavioral tests với role non-bypass, Prisma validate, OpenAPI/reference checks; PostgreSQL thực và kiểm thử ứng dụng khi tích hợp |

MQTT, SDK thiết bị, payment provider/VietQR không phải dependency runtime bắt buộc của bản nội bộ. Chỉ thêm dependency phục vụ chức năng Active. package.json trong gói là công cụ kiểm tra đặc tả, chưa phải dependency manifest hoàn chỉnh của ứng dụng.


---

## Chương 53 · .spec/design/04-deployment-architecture.md

# Deployment — internal v2

```mermaid
flowchart LR
  UI[Admin / Manager / Resident] -->|HTTPS| Proxy[Reverse proxy]
  Proxy --> Web[Next.js portals]
  Proxy --> API[NestJS API v2]
  API --> DB[(PostgreSQL internal)]
  API --> Queue[Redis queue]
  Queue --> Worker[NestJS worker]
  Worker --> DB
  API --> Storage[S3-compatible files]
  Worker --> Storage
```

Một deployment phục vụ một tòa nhà/dãy trọ. PostgreSQL/Redis không public; chỉ reverse proxy có cổng HTTP/HTTPS. Không cần port MQTT hoặc endpoint webhook ngân hàng.

Schema đích và runtime-grants chỉ chạy vào database mới, với owner và runtime role tách biệt; không seed tenant hoặc tài khoản/mật khẩu mặc định. Admin đầu tiên được provision bằng quy trình quản trị có hash/password secret riêng, không seed mật khẩu mặc định.

Khởi tạo môi trường mới theo [SETUP.md](database/internal/SETUP.md), rồi triển khai API/worker/portals cùng database và object storage. Chỉ đưa vào sử dụng sau khi chạy E2E, kiểm tra phân quyền và thử backup/restore.

Backup PostgreSQL và object storage có mã hóa, lưu ngoài máy chạy; kiểm tra restore. Chỉ triển khai sau kiểm thử phân quyền ba role, hợp đồng, hóa đơn/thu tiền và dữ liệu cư dân. Đây là thiết kế, không xác nhận ứng dụng đã được triển khai.


---

## Chương 54 · .spec/design/05-integration-and-resilience.md

# Async processing and resilience — internal v2

## Các tác vụ hiện hành

- Lập hóa đơn/PDF, gửi thông báo/bảng tin, xuất cư trú/báo cáo và nhắc hết hạn hợp đồng/công nợ.
- Outbox được ghi cùng transaction nghiệp vụ; consumer chống trùng, retry/backoff, trạng thái lỗi và khả năng xử lý lại.
- Chỉ số và thanh toán được nhập thủ công; không phụ thuộc network của công tơ/ngân hàng/cổng vân tay.

## Tiền và concurrency

Thu tiền khóa invoice, kiểm tra version trước ghi; cùng idempotency key/payload trả lại payment cũ; key khác nội dung bị từ chối. Payment/allocation/sổ quỹ ghi nguyên khối, không tự gạch nợ vì upload ảnh. Chi phí ticket ghi nguyên khối thành sổ chi hoặc phụ thu đúng hợp đồng. Không tạo job webhook/reconciliation tự động.

## Identity và worker

Không có role business worker/system/platform_admin. Worker là process kỹ thuật có DB role riêng và các command được cấp tối thiểu; job có actor/correlation/idempotency bền vững. Khi thực hiện công việc được người dùng khởi tạo phải kiểm tra lại quyền hiện hành; không giả làm admin để vượt cấm của manager. Các thao tác kỹ thuật như lưu PDF chỉ được cấp qua command hẹp, không cấp quyền sửa điều khoản hợp đồng đã lưu.

## File và audit

Upload → kiểm tra MIME/size/checksum/quét file → available → liên kết nghiệp vụ. File xuất doanh thu/cư trú admin-only ở request, job, metadata và download. Không dùng presigned URL làm nguồn phân quyền.

Trigger ghi audit thành công; denial audit của transaction bị rollback phải được API ghi sau rollback. Không ghi secret, raw CCCD, password/token hoặc body tài chính đầy đủ vào log.

## Ngoài scope

Không có MQTT ingest/freeze, VietQR/bank webhook, biometric command/revocation hoặc maintenance reminder scheduler. Simulator cũ là tài sản thử nghiệm lịch sử, không nằm trong cổng nghiệm thu hiện tại.

## Hợp đồng chi tiết đã đối chiếu

Áp dụng [08-cross-layer-contract.md](.spec/design/08-cross-layer-contract.md) cho Matrix/DTO, account/contact/password, private Identity pool, ETag, invoice evidence/draft visibility, ticket acceptance và phần UI ngoài scope. Các kiểm tra ở DB và trách nhiệm service được phân biệt rõ; không coi API/schema là runtime đã hoàn thành.


---

## Chương 55 · .spec/design/06-database-erd.md

# Database ERD — HKDN internal v2

**Updated:** 2026-11-11. **Physical source:** [SQL baseline](database/internal/migrations/0001_internal.sql); [Prisma target](database/schema.prisma). Hai file dành database mới của dự án.

## Mô hình một cơ sở

Không có tenants, tenant_memberships, facility_staff_assignments, tenant_id hoặc danh sách facilities. property_settings có khóa singleton CHECK(id=1); floors/rooms là toàn bộ mặt bằng của một tòa nhà/dãy trọ. users.role là enum đúng admin/manager/resident, status tài khoản là enum riêng và không tạo role mới.

```mermaid
erDiagram
  USERS ||--o| RESIDENTS : profile
  FLOORS ||--o{ ROOMS : contains
  ROOMS ||--o{ CONTRACTS : leases
  ROOMS ||--o{ RESERVATIONS : holds
  CONTRACTS ||--o{ CONTRACT_PARTICIPANTS : includes
  RESIDENTS ||--o{ CONTRACT_PARTICIPANTS : joins
  CONTRACTS ||--o{ DEPOSIT_MOVEMENTS : holds
  CONTRACTS ||--o| SETTLEMENTS : closes
  ROOMS ||--o{ MANUAL_METER_READINGS : measured
  BILLING_PERIODS ||--o{ MANUAL_METER_READINGS : closes
  CONTRACTS ||--o{ INVOICES : billed
  INVOICES ||--o{ INVOICE_LINES : snapshots
  INVOICES ||--o{ PAYMENTS : receives
  PAYMENTS ||--o| PAYMENT_ALLOCATIONS : allocates
  PAYMENTS ||--o| PAYMENT_EXCEPTIONS : excess
  PAYMENTS ||--o| CASH_LEDGER_ENTRIES : receipt
  ROOMS ||--o{ TICKETS : repairs
  TICKETS ||--o{ TICKET_COSTS : incurs
  TICKET_COSTS ||--o| SURCHARGES : bills
  NOTICES ||--o{ NOTICE_RECIPIENTS : targets
  NOTICES ||--o{ NOTICE_REVISIONS : preserves
```

## Danh mục physical tables

### Identity

| Table | Cột chính / FK |
|---|---|
| `users` | `id`, `role`, `status`, `email`, `phone`, `display_name`, `password_hash`, `email_verified_at`, `phone_verified_at` |
| `refresh_sessions` | `id`, `user_id → users`, `token_hash`, `expires_at`, `revoked_at` |
| `contact_verification_challenges` | `id`, `user_id → users`, `contact`, `channel`, `purpose`, `code_hash`, `expires_at`, `used_at`, `failed_attempts`, `max_attempts` |

### Property/residents

| Table | Cột chính / FK |
|---|---|
| `property_settings` | `id`, `name`, `address`, `timezone`, `billing_close_day`, `due_days` |
| `floors` | `id`, `name`, `sort_order` |
| `rooms` | `id`, `floor_id → floors`, `code`, `display_name`, `room_type`, `area_sqm`, `capacity`, `listed_rent_vnd`, `operational_status` |
| `files` | `id`, `purpose`, `bucket`, `object_key`, `content_type`, `byte_size`, `sha256`, `state`, `uploaded_by_user_id → users` |
| `residents` | `id`, `user_id → users`, `full_name`, `birth_date`, `gender`, `contact_address`, `national_id_ciphertext`, `national_id_lookup_hash`, `encryption_key_version`, `profile_photo_file_id → files` |
| `resident_document_files` | `id`, `resident_id → residents`, `file_id → files`, `side` |
| `vehicles` | `id`, `resident_id → residents`, `plate_number`, `vehicle_type`, `active` |

### Contracts/deposits

| Table | Cột chính / FK |
|---|---|
| `reservations` | `id`, `room_id → rooms`, `resident_id → residents`, `status`, `booking_deposit_vnd`, `deposit_received_vnd`, `expected_move_in_on`, `hold_until`, `evidence_file_id → files`, `created_by_user_id → users` |
| `contracts` | `id`, `room_id → rooms`, `reservation_id → reservations`, `contract_number`, `status`, `starts_on`, `ends_on`, `billing_cycle_months`, `billing_close_day`, `rent_vnd`, `security_deposit_required_vnd`, `terms_snapshot`, `version`, `created_by_user_id → users`, `created_transaction_id` |
| `contract_participants` | `id`, `contract_id → contracts`, `resident_id → residents`, `participant_role`, `is_primary_payer`, `identity_snapshot` |
| `contract_document_files` | `id`, `contract_id → contracts`, `file_id → files`, `document_type` |
| `deposit_movements` | `id`, `contract_id → contracts`, `kind`, `amount_vnd`, `evidence_file_id → files`, `recorded_by_user_id → users`, `request_key`, `occurred_at` |
| `settlements` | `id`, `contract_id → contracts`, `status`, `move_out_on`, `calculation_snapshot`, `confirmed_by_user_id → users`, `confirmed_at`, `version` |
| `settlement_readings` | `id`, `settlement_id → settlements`, `reading_id → manual_meter_readings`, `utility` |

### Manual utilities/pricing

| Table | Cột chính / FK |
|---|---|
| `billing_periods` | `id`, `starts_on`, `ends_on`, `due_on`, `state` |
| `manual_meter_readings` | `id`, `room_id → rooms`, `utility`, `purpose`, `billing_period_id → billing_periods`, `contract_id → contracts`, `previous_reading_id → manual_meter_readings`, `previous_value`, `current_value`, `read_at`, `evidence_file_id → files`, `captured_by_user_id → users` |
| `tariff_plans` | `id`, `utility`, `name`, `pricing_method`, `valid_from`, `valid_to`, `version` |
| `tariff_tiers` | `id`, `tariff_plan_id → tariff_plans`, `position`, `from_quantity`, `to_quantity`, `unit_price_vnd` |
| `services` | `id`, `code`, `name`, `billing_basis`, `active` |
| `service_rates` | `id`, `service_id → services`, `valid_from`, `valid_to`, `amount_vnd` |
| `contract_services` | `id`, `contract_id → contracts`, `service_id → services`, `starts_on`, `ends_on` |

### Billing/money

| Table | Cột chính / FK |
|---|---|
| `invoice_batches` | `id`, `billing_period_id → billing_periods`, `requested_by_user_id → users`, `request_key`, `state`, `pending_room_ids` |
| `invoices` | `id`, `contract_id → contracts`, `billing_period_id → billing_periods`, `batch_id → invoice_batches`, `invoice_number`, `status`, `current_total_vnd`, `prior_debt_display_vnd`, `issued_at`, `due_on`, `pdf_file_id → files`, `version` |
| `invoice_lines` | `id`, `invoice_id → invoices`, `kind`, `description`, `quantity`, `unit_price_vnd`, `amount_vnd`, `manual_reading_id → manual_meter_readings`, `tariff_plan_id → tariff_plans`, `service_rate_id → service_rates`, `pricing_snapshot` |
| `payments` | `id`, `invoice_id → invoices`, `channel`, `amount_vnd`, `received_at`, `reason`, `evidence_file_id → files`, `external_reference`, `confirmed_by_user_id → users`, `request_key` |
| `payment_allocations` | `id`, `payment_id → payments`, `invoice_id → invoices`, `amount_vnd`, `allocated_at` |
| `payment_exceptions` | `id`, `payment_id → payments`, `excess_vnd`, `state`, `resolution_note`, `resolved_by_user_id → users`, `resolved_at` |
| `surcharges` | `id`, `contract_id → contracts`, `ticket_cost_id → ticket_costs`, `amount_vnd`, `state`, `invoice_line_id → invoice_lines` |
| `cash_ledger_entries` | `id`, `direction`, `amount_vnd`, `payment_id → payments`, `ticket_cost_id → ticket_costs`, `category`, `note`, `evidence_file_id → files`, `request_key`, `recorded_by_user_id → users`, `occurred_at` |

### Tickets

| Table | Cột chính / FK |
|---|---|
| `ticket_categories` | `id`, `name`, `active` |
| `tickets` | `id`, `room_id → rooms`, `reporter_resident_id → residents`, `category_id → ticket_categories`, `assigned_user_id → users`, `external_technician_note`, `description`, `urgency`, `status`, `rating`, `feedback`, `created_by_user_id → users`, `version` |
| `ticket_media` | `id`, `ticket_id → tickets`, `file_id → files`, `media_kind`, `duration_seconds` |
| `ticket_work_logs` | `id`, `ticket_id → tickets`, `actor_user_id → users`, `from_status`, `to_status`, `note`, `occurred_at` |
| `ticket_costs` | `id`, `ticket_id → tickets`, `contract_id → contracts`, `responsibility`, `amount_vnd`, `evidence_file_id → files`, `recorded_by_user_id → users`, `request_key` |

### Communications/operations

| Table | Cột chính / FK |
|---|---|
| `notices` | `id`, `title`, `body`, `importance`, `audience`, `status`, `author_user_id → users`, `published_at`, `version` |
| `notice_recipients` | `id`, `notice_id → notices`, `resident_id → residents` |
| `notice_files` | `id`, `notice_id → notices`, `file_id → files` |
| `notice_revisions` | `id`, `notice_id → notices`, `version`, `content_snapshot`, `actor_user_id → users`, `occurred_at` |
| `notifications` | `id`, `recipient_user_id → users`, `category`, `title`, `body`, `dedup_key`, `read_at` |
| `export_jobs` | `id`, `kind`, `requested_by_user_id → users`, `filters`, `state`, `file_id → files`, `request_key` |
| `audit_events` | `id`, `actor_user_id → users`, `actor_role`, `action`, `target_type`, `target_id`, `result`, `request_id`, `metadata`, `occurred_at` |
| `outbox_events` | `id`, `event_type`, `aggregate_type`, `aggregate_id`, `payload`, `dedup_key`, `occurred_at`, `published_at` |

## Ràng buộc và command

1. Singleton cơ sở và unique mã phòng; FK RESTRICT tránh xóa dây chuyền hợp đồng/tiền. Bảng của tính năng để sau không nằm trong schema đích.
2. Giữ chỗ/activation khóa cùng room row; confirmed reservation không đè phòng có hợp đồng. Exclusion constraint ngăn hợp đồng active/expiring/expired/settling trùng khoảng ngày.
3. Manager chỉ INSERT hợp đồng draft. Participants/services của lệnh tạo được thêm cùng transaction và cùng creator; sau lưu không sửa/xóa/chuyển trạng thái hoặc thay child qua đường khác. Active contract phải có đúng một primary payer và đủ cọc.
4. Manual readings không có meter/provider/source=iot. Bắt buộc file purpose=meter_photo/available; kiểm tra nonnegative và prior reading khớp phòng/utility. Snapshot số tính tiền được giữ trong invoice lines/settlement; đọc đã dùng không sửa.
5. Tariff/service rates có thời hiệu không chồng; bậc từ/to không chồng. Giá dùng trên invoice phát hành giữ nguyên; số tiền VND bigint không âm, lượng dùng numeric(14,3).
6. Invoice current_total_vnd bằng tổng lines khi phát hành. prior_debt_display_vnd chỉ hiển thị, không tham gia gốc phải thu mới. Balance view trừ allocations trên từng invoice gốc; không lưu cache paid/outstanding tùy ý.
7. app.record_manual_payment khóa hóa đơn, kiểm tra version, request key và bằng chứng; tạo payment/allocation/exception/cash receipt nguyên khối. Một payment khớp một invoice; excess chờ admin. Không cho runtime trực tiếp INSERT payment/allocation/ledger.
8. Lines phát hành, payments/allocations, ledger/deposit movements, ticket costs/work logs, notice revisions và audit append-only. Hủy hóa đơn có tiền phân bổ bị chặn; hủy không có tiền trả phụ thu về unbilled.
9. app.record_ticket_cost ghi cost → expense hoặc surcharge nguyên khối; phụ thu phải khớp hợp đồng/phòng/số tiền. Ticket media tối đa 5 ảnh + 1 video 30 giây; assignee chỉ admin/manager.
10. Notice có all_residents hoặc selected_residents, không tenant/facility targets. Sau phát hành sửa có revision hoặc thu hồi; không xóa lịch sử. Notifications chỉ cho owner đánh dấu đã đọc.
11. File report/residency_export và export_jobs chỉ admin; uploader không vượt giới hạn purpose. SQL runtime không phải owner/superuser/BYPASSRLS. Helper SECURITY DEFINER dùng search_path cố định và revoke PUBLIC.
12. Audit trigger lưu success; API phải ghi denial sau rollback. Các công việc ứng dụng như tính biểu giá/PDF, gửi thông báo, xử lý outbox và export chưa được coi là đã triển khai chỉ vì tồn tại bảng/constraint.

## Khởi tạo và triển khai

Tạo database trống và các kết nối owner/business runtime/private Identity theo [SETUP.md](database/internal/SETUP.md). Không dùng prisma db push thay cho SQL RLS/trigger/exclusion index. Kiểm tra cột/FK/nullability qua regression trước khi xây repository.

Các quy tắc chi tiết theo [cross-layer contract](.spec/design/08-cross-layer-contract.md): challenge purpose, draft invoice visibility, giá đã dùng, room expiry/hold, ticket acceptance và confirmed settlement cùng bằng chứng bất biến. Các bước tính giá/PDF/Identity HTTP/file scanning vẫn cần triển khai ở service.


---

## Chương 56 · .spec/design/07-api-architecture.md

# API Architecture — HKDN internal v2

**Contract:** [openapi.yaml](.spec/api/openapi.yaml), HTTP /api/v1.

## Giao thức

REST /api/v1, JSON camelCase, UUID, VND nguyên, timestamp UTC và business date theo timezone cơ sở. Không X-Tenant-Id, tenantId/facilityId từ client, platform routes, membership discovery hoặc tenant switcher.

API xác minh session, đặt app.actor_id/app.request_id trong transaction; role/status đọc mới. Chỉ admin, manager, resident theo [ROLES.md](docs/ROLES.md). Mỗi operation có x-roles và guard resource scope; role alone không đủ cho resident truy cập record.

## Quyền quan trọng

- POST /contracts: admin/manager, tạo bundle nguyên khối; GET: admin/manager hoặc resident có quan hệ. PATCH/DELETE và mọi activation/renewal/termination/settlement confirmation chỉ admin.
- POST /accounts: admin tạo ba role, manager chỉ resident; đổi role chỉ admin. Không cho manager nâng quyền qua update/import/mass assignment.
- GET/PATCH /me/profile: hồ sơ chính mình, whitelist fields; thay contact qua challenge, không sửa role, chủ sở hữu, phòng, hợp đồng hoặc tiền.
- Điện nước/hóa đơn/thu tiền/công nợ: admin/manager; resident chỉ dữ liệu của mình. Không QR/webhook, không snapshot IoT.
- Ticket: resident tạo/theo dõi/nghiệm thu ticket của mình; admin/manager xử lý. Bảng tin: admin/manager quản lý; resident đọc đúng người nhận.
- Reports, tổng hợp ledger, export cư trú/financial và file tương ứng: chỉ admin; không trả tổng doanh thu/báo cáo tháng trong response manager.

## Đồng thời và lỗi

Command tạo/thu tiền dùng Idempotency-Key UUID; cùng key khác body trả 409. Thay đổi mutable workflow dùng If-Match, thiếu 428 và stale 412; state conflict 409; invalid 422; unauthenticated 401; forbidden 403; 404 không tiết lộ record người khác. Lỗi application/problem+json có code/requestId. Collection có limit/cursor, tối đa 100; pagination không được giấu aggregate doanh thu trong metadata.

Async trả 202 với resource/job ID, trạng thái queued/running/completed/failed và cách truy vấn. REST refresh/polling là fallback; không yêu cầu WebSocket mới lập được hóa đơn/thu tiền.

## Hóa đơn và tiền

ManualPaymentInput chỉ cash/bank_manual, amountVnd, receivedAt, reason/evidence. Không nhận confirmedByUserId hoặc role. Backend gắn actor, khóa invoice và gọi command nguyên khối. Prior debt là phần hiển thị tham chiếu, không tạo nghĩa vụ gốc mới. API Invoice có currentTotalVnd, priorDebtDisplayVnd, paidVnd/outstandingVnd; số phải thu không đếm hai lần nợ cũ.

## Triển khai mới

Generate client từ OpenAPI trong gói. Xây controller/service/repository và hai portal theo cùng contract; SQL không thay thế HTTP guards hoặc tính toán nghiệp vụ. Đọc [cross-layer contract](.spec/design/08-cross-layer-contract.md) trước khi code.


---

## Chương 57 · .spec/design/08-cross-layer-contract.md

# Cross-layer contract — consistency review 2026-11-11

Nguồn hành vi: [REQUIREMENTS](docs/REQUIREMENTS.md), [ROLES](docs/ROLES.md), FR Active. SQL/Prisma/API/UI phải tuân thủ các quyết định dưới đây; gói này là thiết kế cho codebase mới.

## Matrix và màu

GET /room-matrix trả RoomMatrixItem có displayStatus; không dùng Room.operationalStatus thay cho trạng thái thuê. SQL app.room_matrix ưu tiên maintenance → expiring → occupied → reserved → vacant. Phòng inactive không xuất hiện trong matrix nhưng vẫn có trong quản trị phòng khi lọc. Tooltip mở dữ liệu cư dân/hợp đồng/hóa đơn qua endpoint đã kiểm tra quyền.

Các trạng thái giữ chỗ ở là active/expiring/expired/settling. Qua ngày hết hạn nhưng chưa thanh lý không tự biến phòng thành trống: Matrix báo expiring/cần xử lý quá hạn; resident còn quan hệ ở được gửi ticket. Hợp đồng đã có hiệu lực nhưng ngày bắt đầu ở tương lai hiển thị reserved. Admin phải kết thúc hợp đồng cũ trước khi kích hoạt người mới nhận phòng hiện tại. Đây không phải tự gia hạn hay tự tính thêm tiền thuê ngoài thời hạn; Billing/Contracts phải dựa điều khoản và quyết định gia hạn/quyết toán của admin.

RoomMatrixItem.isContractOverdue phân biệt “Sắp hết hạn” và “Quá hạn hợp đồng” trong cùng trạng thái expiring. Các collection có filter được khai báo trong OpenAPI (tầng/phòng/trạng thái/kỳ/search); filter không làm rộng quyền hoặc dữ liệu resident.

| Trạng thái | Nhãn | Màu/ngữ nghĩa UI |
|---|---|---|
| vacant | Trống | Xám trung tính |
| reserved | Đã cọc | Vàng/cam trầm |
| occupied | Đang ở | Xanh lá trầm |
| expiring | Sắp hết hạn | Cam cần chú ý |
| maintenance | Bảo trì | Xám + nhãn/biểu tượng sửa chữa |

Đây là palette theo design hiện hành, đỏ được dùng cho lỗi/quá hạn thay vì trạng thái đang ở. Mọi trạng thái có chữ; màu đỏ dành lỗi/quá hạn/cần xử lý khẩn. Không đổi nghĩa trạng thái chỉ bằng màu.

## Hồ sơ và Identity

- GET/PATCH /me/account cho cả ba role, chỉ sửa displayName; POST /me/password xác minh mật khẩu cũ, lưu hash mới và revoke phiên khác.
- GET/PATCH /me/profile chỉ resident, whitelist họ tên/ngày sinh/giới tính/địa chỉ/ảnh của mình; giấy tờ đã dùng trong hợp đồng không tự sửa ở đây.
- Đổi email/SĐT đi /me/contact-change-challenges → /me/contact-changes, bound session actor; challenge purpose=contact_change khác initial_verification. Code hash, expiry, single-use/attempt limits do Identity kiểm tra; không lấy user ID/role từ body.
- Credential tables không mở cho business runtime. Private Identity pool dùng DB role hkdn_internal_identity theo identity-grants.sql, không có role/status UPDATE, account create hoặc business-table DML. Nó là danh tính kỹ thuật của service, không phải role sản phẩm thứ tư. Auth service phải kiểm tra code/password và actor/challenge ownership; SQL grants không thay kiểm tra đó.
- AccountCreate/RegistrationInput bắt buộc ít nhất email hoặc phone. Resident response có identityDocuments/vehicles theo quyền; không trả ciphertext/hash/key version.

## Hóa đơn và số điện nước

- Resident không xem draft invoice hoặc lines/PDF/evidence của draft. Sau phát hành hoặc hủy có lịch sử, chỉ xem hóa đơn có quan hệ của mình.
- InvoiceLine điện/nước có meterEvidence gồm chỉ số trước/sau, utility, thời gian và evidenceFileId. API compose từ dòng hóa đơn + reading được quyền; không cấp endpoint vận hành manual-readings cho resident. SQL RLS chỉ đọc reading đã gắn hóa đơn được phép hoặc quyết toán đã xác nhận của mình.
- period_close yêu cầu billingPeriodId; move_out yêu cầu contractId. Không phụ thuộc meter ID/IoT.
- Void là trạng thái cuối, không phát hành lại cùng record; muốn sửa phát hành record mới hợp lệ. Payment-exception payment/amount giữ nguyên, chỉ admin giải quyết bằng note/actor/time có audit.
- SettlementCalculation có depositHeldVnd/outstandingDebtVnd/utilityChargesVnd/depositAppliedVnd/refundVnd/remainingPayableVnd. Draft chưa tính có thể dùng null; trước confirm phải có object được module tính/kiểm tra, không tin tổng tiền do client tự khai.

## Ticket và upload

Ticket bắt đầu new, không có rating/feedback giả. Admin/manager đưa tiến độ sang assigned/in_progress/awaiting_acceptance/cancelled; reporting resident quyết định completed hoặc reopened và chấm điểm/phản hồi. Thợ ngoài không tạo role mới. Hoàn tất upload dùng checksum/byteSize, backend đối chiếu bytes/MIME/quét file; video duration do server đọc và lưu, không tin client. Ảnh profile phải đúng purpose, available và thuộc resident khi tự cập nhật.

## Giá, revisions và phần chưa thuộc scope

Biểu giá đã dùng không thêm/sửa/xóa tiers; tạo plan/thời hiệu mới. Fixed dùng một tier [0,∞); tiered không chồng và phải bao phủ lượng dùng được tính. Kiểm tra độ liên tục/cách làm tròn và tính giá thuộc Billing service, không tuyên bố SQL đã có toàn bộ engine tính giá.

Resource responses cung cấp ETag; If-Match áp dụng mutation có kiểm soát phiên bản. Logout không yêu cầu ETag chưa có. Snapshot/record append-only không được sửa bằng việc đổi version.

R09 tùy chọn nhận tin chưa thuộc FR Active/schema/API nên nằm ngoài scope hiện tại. Chức năng thông báo/bảng tin và đánh dấu đã đọc vẫn giữ; không tự thêm bảng notification_preferences hoặc mở lại nhắc bảo trì.

## Trạng thái thực thi

Các ràng buộc có trigger/policy được kiểm tra bằng regression SQL. Các bước Identity HTTP, tính giá/quyết toán/PDF, video scanning, outbox/delivery/export và ETag HTTP vẫn là yêu cầu triển khai API/app v2; không coi OpenAPI/schema là bằng chứng runtime đã hoàn tất.


---

## Chương 58 · .spec/design/09-implementation-structure.md

# Cấu trúc triển khai đề xuất

```text
apps/
  api/             # NestJS: controller, guards, application services, repositories
  worker/          # Invoice/PDF, notification, export, contract/debt reminders
  admin/           # Next.js, admin và manager theo quyền
  resident/        # Next.js mobile-first cho resident
packages/
  contracts/       # Generated OpenAPI types/client và event DTO
  database/        # SQL runner, Prisma client, actor transaction helpers
  ui/              # Shared primitives theo docs/DESIGN.md
database/internal/ # Physical schema và grants trong gói
.spec/             # FR/NFR/design/API
docs/              # Scope, role, UI, plan, acceptance
```

Đây là cấu trúc để bạn tạo mới, không yêu cầu có sẵn những thư mục app/package đó trong bộ tài liệu. package.json ở gốc gói chỉ phục vụ kiểm tra SQL/API/types/docs; khi tạo monorepo hãy đưa các tool tương ứng vào workspace phù hợp.

## Quy tắc ranh giới

Controller chỉ gọi application service của module. Module khác gọi public interface/event, không truy cập repository nội bộ. Domain state/outbox ghi cùng transaction; retry có idempotency. App dùng business runtime DB role và actor đã xác minh; Identity module giữ private pool riêng, không cho role sản phẩm chuyển DB role.

## Nguồn dùng để code

- [SQL/ORM](database/internal/README.md), [API](.spec/api/openapi.yaml), [cross-layer rules](.spec/design/08-cross-layer-contract.md).
- [Plan](docs/IMPLEMENTATION_PLAN.md), [acceptance](docs/ACCEPTANCE_CHECKLIST.md).


---

## Chương 59 · docs/DESIGN.md

# Design System: HKDN

Đặc tả UI cho dự án mới. Gói không kèm artboard/ảnh màn hình; dùng các nguyên tắc và checklist dưới đây khi thiết kế, review và triển khai.

## 1. Visual Theme & Atmosphere

HKDN là product UI vận hành bất động sản: **điềm tĩnh, chính xác, có chủ đích và dễ quét**. Giao diện dùng cấu trúc, khoảng trắng và typography để tổ chức thông tin; không dựa vào trang trí, card dày đặc hoặc màu sắc cạnh tranh.

Admin là desktop-first, giống một sổ vận hành rõ ràng. Resident Portal là resident-first, giống bản kê dịch vụ/thanh toán cá nhân, không phải dashboard SaaS thu nhỏ.

## 2. Color Palette & Roles

- **Navy điều hành (`#18364C`):** điều hướng đang chọn, hành động chính và liên kết quan trọng.
- **Nền giấy nhạt (`#F6F7F8`):** nền ứng dụng, không ngả xanh hoặc dùng gradient.
- **Bề mặt trắng (`#FFFFFF`):** nội dung, sidebar, bảng và form.
- **Chữ than (`#26343D`):** tiêu đề, số liệu và nội dung chính.
- **Xám thông tin (`#6E7B84`):** metadata, mô tả, dữ liệu thứ cấp.
- **Đường chia mảnh (`#E4E8EA`):** phân tách hàng, vùng và section.
- **Trạng thái có ngữ cảnh:** xanh lá trầm cho hoàn tất/đang ở, cam trầm cho cần chú ý, đỏ trầm cho quá hạn/lỗi. Không dùng các màu này để trang trí.

## 3. Typography Rules

- Dùng **Be Vietnam Pro** xuyên suốt cả Admin Portal và Resident Portal.
- Dùng sentence case; không dùng all-caps làm nhãn trang trí.
- Hierarchy đến từ cỡ chữ, weight và khoảng cách, không đến từ nhiều màu hay badge.
- Số tiền và ngày quan trọng được căn chỉnh, dễ quét; dữ liệu thứ cấp dùng xám thông tin.

## 4. Component Stylings

- **Buttons:** góc bo nhẹ, navy chỉ dành cho một hành động chính trong mỗi màn hình. Các hành động phụ là outline hoặc text action yên tĩnh.
- **Status:** chữ thường đi cùng chấm tròn nhỏ. Tuyệt đối không dùng pill, chip, badge nền màu hoặc viền màu.
- **Cards/containers:** chỉ dùng cho một nhóm thông tin có quan hệ chặt chẽ (ví dụ hồ sơ cư dân hoặc section hợp đồng). Không bọc từng hàng, từng form field hoặc từng action trong card.
- **Tables/lists:** ưu tiên nền trắng phẳng và đường chia ngang mảnh. Dòng được chọn dùng nền navy rất nhạt cùng chỉ dấu dọc mảnh.
- **Inputs/forms:** input có viền mảnh, chiều cao vừa phải và label rõ phía trên. Không dùng nền màu, shadow, icon trong ô màu hoặc phần tử bo tròn quá lớn. Form được chia bằng spacing và divider thay vì chuỗi card.
- **Icons:** line icon nhỏ, trung tính, chỉ dùng khi giúp nhận diện hành động. Không đặt icon trong ô màu trừ một ngoại lệ có ý nghĩa rõ ràng.
- **Feedback:** confirmation, error và loading ngắn gọn, nằm gần thao tác liên quan; không có banner/toast cỡ lớn làm gián đoạn.

## 5. Layout Principles

- **Admin desktop:** sidebar hẹp, top bar yên tĩnh, vùng nội dung căn trái trong lưới rõ ràng; ưu tiên list/table cho dữ liệu vận hành.
- **Resident mobile:** bề mặt phẳng, một thông tin ưu tiên duy nhất, section phân cách bằng divider và khoảng trắng; tránh xếp chồng card.
- **Resident desktop:** nội dung căn giữa với chiều rộng đọc dễ chịu; không sao chép sidebar Admin.
- Mỗi màn hình chỉ có một primary action. Chỉ dùng màu semantic khi có sự kiện cần xử lý.
- Motion chỉ phản hồi hành động của người dùng như mở panel, chọn dòng hoặc xác nhận. Tôn trọng `prefers-reduced-motion`.


## 6. Checklist phạm vi hiện tại — 2026-11-11

Áp dụng cho một tòa nhà/dãy trọ nội bộ theo [REQUIREMENTS.md](docs/REQUIREMENTS.md). Checkbox dùng để theo dõi thiết kế/triển khai mới; mã màn hình được giữ ổn định để truy vết.

### Quyền truy cập màn hình

Chỉ có admin, manager, resident theo [ROLES.md](docs/ROLES.md). Admin Portal là cổng cho admin/manager theo quyền. Admin toàn quyền các màn trong scope. Manager được vận hành phòng/tầng, hồ sơ cư dân, chỉ số, hóa đơn/thu tiền/công nợ, ticket và thông báo/bảng tin; A07/A08 chỉ xem/thêm hợp đồng, F04 chỉ tạo resident. Manager không sửa/xóa/chuyển trạng thái hợp đồng đã tạo và không truy cập A11/báo cáo doanh thu/tháng hoặc dữ liệu tổng hợp tương ứng. Cấu hình hệ thống/đơn giá, cọc giữ chỗ, xác nhận quyết toán/thanh lý, audit/xuất cư trú chưa cấp cho manager, thuộc admin. Các quyền chi tiết theo ROLES.md, không suy ra quyền chỉ vì nhìn thấy một màn hình.

Resident chỉ truy cập hồ sơ/hợp đồng/hóa đơn/ticket của chính mình và bảng tin đúng người nhận.

### Dùng chung

- [ ] **F01 · Đăng nhập/phiên:** đăng nhập, refresh, đăng xuất, hết hạn và giới hạn đăng nhập.
- [ ] **F02 · Đăng ký/xác minh liên hệ:** giữ xác minh và tài khoản chờ được gán quyền; không tự cấp vai trò.
- [ ] **F03 · Tài khoản:** hồ sơ tài khoản/đăng xuất; bỏ chọn/chuyển tenant và tạo cơ sở SaaS.
- [ ] **F04 · Người dùng/phân quyền nội bộ:** admin quản trị ba role; manager chỉ tạo tài khoản resident, không chọn/gán role admin/manager. Backend kiểm tra cả tạo và nâng quyền; không có platform tenant provisioning.

### Quản lý phòng, cư dân và hợp đồng

- [ ] **A01 · Cấu hình cơ sở và tầng:** một cơ sở, địa chỉ, lịch chốt, timezone và các tầng; không có danh sách chuỗi.
- [ ] **A02 · Ma trận phòng:** hiển thị theo tầng và dữ liệu vận hành; dữ liệu cư dân/hợp đồng/hóa đơn; bỏ công suất live và cảnh báo IoT. Review giao diện trước khi đánh dấu hoàn thành.
- [ ] **A03 · Chi tiết phòng:** dữ liệu vật lý, giá thuê, sức chứa; liên kết hợp đồng/hóa đơn; chưa có danh mục tài sản.
- [ ] **A04 · Danh sách cư dân:** tìm/lọc, tạo/sửa và gắn tài khoản đúng liên hệ đã xác minh.
- [ ] **A05 · Chi tiết cư dân:** hồ sơ, giấy tờ/xe/hợp đồng và file theo quyền; che dữ liệu nhạy cảm khi không cần hiển thị đầy đủ.
- [ ] **A06 · Cọc và giữ chỗ:** xác nhận tiền thủ công/chứng từ, hạn, hủy và xung đột phòng.
- [ ] **A07 · Danh sách hợp đồng:** tìm/lọc và cảnh báo hết hạn 30/15 ngày.
- [ ] **A08 · Soạn/chi tiết hợp đồng (manager chỉ thêm/xem):** điều khoản, thành viên, người trả tiền chính, tiền cọc, dịch vụ và PDF; chưa có checklist bàn giao tài sản.
- [ ] **A10 · Quyết toán trả phòng (admin xác nhận):** chỉ số cuối nhập tay có ảnh, nợ, tiền lẻ kỳ, hoàn/cấn trừ cọc; chưa có IoT, đối soát tài sản hoặc thu hồi quyền cổng.
- [ ] **A11 · Báo cáo một cơ sở (chỉ admin):** lấp đầy, hóa đơn, thực thu, công nợ, thu chi và điện/nước từ dữ liệu thủ công; lọc thời gian/phòng, không lọc chuỗi.
- [ ] **A12 · Cư trú và audit:** xuất dữ liệu theo quyền; theo dõi job/file và hành động nhạy cảm.

### Điện nước, hóa đơn và vận hành

- [ ] **B02 · Chỉ số thủ công:** điện/nước, kỳ trước/kỳ này, ảnh bắt buộc, kiểm tra dữ liệu; đây là luồng chính, không phải fallback IoT.
- [ ] **B05 · Dịch vụ và đơn giá:** theo phòng/người/xe, fixed/tiered, thời hiệu; không sửa giá trị đã dùng trên hóa đơn phát hành. Chưa cần cấu hình VietQR.
- [ ] **B06 · Kỳ và phát hành hóa đơn:** kiểm tra dữ liệu, phát hành lô đủ điều kiện, danh sách thiếu số, tiến độ/lỗi.
- [ ] **B07 · Danh sách hóa đơn:** kỳ/phòng/trạng thái, số đã thu/còn nợ/quá hạn.
- [ ] **B08 · Chi tiết hóa đơn:** bảng kê/ảnh đồng hồ, PDF, thu thủ công bằng tiền mặt/chuyển khoản kèm chứng từ, lịch sử/audit và stale-state conflict. Chưa có QR.
- [ ] **B09 · Công nợ và sổ quỹ:** manager được xử lý công nợ/nhắc nợ và nghiệp vụ thu tiền; sổ quỹ tổng hợp, doanh thu/tổng thu chi/báo cáo tháng chỉ admin. Khoản thu thừa chờ xử lý thủ công có quyền/audit.
- [ ] **B13 · Sự cố sửa chữa (admin/manager quản lý):** Kanban, assignee, work log, nghiệm thu/đánh giá, chi phí/phụ thu; không có tab/lịch/job nhắc bảo trì.
- [ ] **B14 · Thông báo (admin/manager quản lý):** soạn, chọn người nhận trong cơ sở, phát hành và trạng thái gửi.

### Cổng cư dân — mobile-first, kiểm tra desktop

- [ ] **R01 · Hồ sơ/tài khoản:** resident xem/cập nhật hồ sơ của mình; thay liên hệ qua xác minh; không đổi role, phòng, liên kết hợp đồng hoặc dữ liệu tiền.
- [ ] **R02 · Hợp đồng:** điều khoản, tiền cọc và PDF; chưa có tài sản bàn giao.
- [ ] **R03 · Trang chủ:** hóa đơn/công nợ, ticket và cập nhật; bỏ đồng hồ điện live và nút thanh toán QR.
- [ ] **R04 · Danh sách hóa đơn:** các kỳ và số còn nợ.
- [ ] **R05 · Chi tiết hóa đơn:** bảng kê, chỉ số/ảnh, PDF, lịch sử thanh toán được quản lý ghi nhận; không hiển thị quét QR hay thông báo tự động xác nhận chuyển khoản.
- [ ] **R07 · Yêu cầu sửa chữa:** mô tả, mức độ, tối đa 5 ảnh và 1 video 30 giây; tiến độ, nghiệm thu 1–5 sao hoặc yêu cầu xử lý lại.
- [ ] **R08 · Bảng tin:** danh sách/chi tiết và file theo quyền.


### Để sau / bỏ

- **R09:** tùy chọn nhận tin chưa thuộc FR Active, SQL hoặc API v2; không là màn phải triển khai hiện tại. Giữ thông báo/bảng tin/đã đọc.

- **A09:** bàn giao tài sản; phần asset của A03/R02: để sau.
- **B01/B03/B04/R06:** quản trị công tơ IoT, freeze/snapshot tự động, cảnh báo và năng lượng realtime: để sau. Nhập số và dữ liệu chốt thủ công vẫn thuộc B02/B06/A10.
- **B10:** ngoại lệ từ webhook/đối soát tự động: để sau; thu thừa từ nhập tay vẫn xử lý ở B09 theo quyền.
- **B11/B12:** thiết bị/quyền ra vào và giám sát an ninh: để sau.
- **VietQR trong B08/R05:** để sau.
- **Lịch/nhắc bảo trì của B13:** bỏ; giữ sửa chữa ticket.

### Quyết định đã thống nhất sau rà soát

- Màu/trạng thái Matrix đã thống nhất theo [cross-layer contract](.spec/design/08-cross-layer-contract.md): đang ở xanh lá, các trạng thái có nhãn chữ; áp dụng cùng quy tắc nhãn và màu ở các màn hình.
- FR.08.1.1 thống nhất Should Have; vẫn giữ màn xuất cư trú admin-only trong phạm vi.
- API v2 đích đã bổ sung DTO/route cần thiết; tài liệu UI không xác nhận controller/runtime đã triển khai.

## 7. Trạng thái, bảo mật và nghiệm thu giao diện

- [ ] Có loading, empty, validation/error/retry; không trình bày dữ liệu cũ/demo như dữ liệu mới.
- [ ] Xử lý 401/403/404; không để cư dân thấy dữ liệu của phòng/hợp đồng khác.
- [ ] Xử lý conflict 409/412 và giữ input; rà soát dữ liệu mới trước khi ghi nhận tiền/hợp đồng.
- [ ] Async có queued/in-progress/success/failed và cách tải lại; không phụ thuộc IoT/WebSocket để xuất PDF hay ghi nhận tiền.
- [ ] File có MIME/size policy, kiểm tra quyền, URL có hạn; che dữ liệu CCCD/chứng từ khi không cần xem đầy đủ.
- [ ] Xác nhận thao tác tài chính/hợp đồng hiển thị số tiền, trạng thái và hậu quả cụ thể.
- [ ] Backend quyết định quyền; ẩn menu/nút không thay thế authorization.
- [ ] WCAG 2.2 AA, keyboard/focus, nhãn form, semantic status có chữ và reduced motion.
- [ ] Admin kiểm tra desktop/zoom; Resident kiểm tra mobile nhỏ và desktop.
- [ ] Chỉ đánh dấu hoàn thành UI sau review thực tế; cập nhật tài liệu không tương đương nghiệm thu runtime.

- [ ] Kiểm tra manager bị chặn báo cáo doanh thu/tháng qua API/export/file; không nhúng số liệu cấm trong response rồi chỉ ẩn UI.
- [ ] Kiểm tra manager không sửa/xóa/chuyển trạng thái hợp đồng đã tạo, không tạo hoặc nâng quyền lên admin/manager bằng endpoint khác.

## 8. Hợp đồng dữ liệu hiện hành

Thiết kế theo [API v2](.spec/api/openapi.yaml), [ERD](.spec/design/06-database-erd.md) và ROLES.md. Không nhận tenant/facility từ client. Chỉ số nhập tay không yêu cầu meter ID; người xử lý ticket là user ID admin/manager, không membership/technician ID. Invoice tách nghĩa vụ kỳ mới và phần hiển thị nợ cũ; không hiển thị KPI doanh thu cho manager. Tạo hợp đồng là một form/lệnh bundle; manager không có nút sửa/xóa/kích hoạt sau lưu.

## 9. Đồng bộ các luồng chi tiết

Theo [cross-layer contract](.spec/design/08-cross-layer-contract.md): Matrix dùng displayStatus và ẩn phòng inactive; self-account/password áp dụng cả ba role; contact change tách initial verification; R05 dùng meterEvidence và không xem draft invoice; ticket completion/rating là nghiệm thu của resident, operator cập nhật tiến độ. Upload completion dùng checksum/byteSize, không dùng form nhập lý do.


---

## Chương 60 · database/internal/README.md

# Database internal v2

## Nguồn

SQL trong migrations/0001_internal.sql là physical schema: 45 bảng, RLS, trigger, index, bất biến tiền/lịch sử và command giao dịch. schema.prisma ánh xạ cùng bảng/cột/FK; model.json dùng cho kiểm tra đối chiếu. Đọc [SETUP.md](database/internal/SETUP.md) để khởi tạo.

## Kết nối và quyền

- Owner/migrator tạo schema/object; không dùng làm kết nối app.
- hkdn_internal_runtime: business connection non-owner, NOSUPERUSER/NOBYPASSRLS; đặt app.actor_id/app.request_id trong transaction sau xác minh session.
- hkdn_internal_identity: private Identity connection cho password/session/challenge/contact; không role/status UPDATE hoặc business DML. Đây là danh tính DB kỹ thuật, không phải role sản phẩm thứ tư.
- Admin đầu tiên được provision riêng bằng hash và secret của môi trường; không seed password/OTP mặc định.

Chỉ dùng app.record_manual_payment, app.record_ticket_cost, app.record_cash_entry và app.record_contract_deposit cho các giao dịch tương ứng; không cấp INSERT trực tiếp payment/allocation/ledger cho business runtime.

## Kiểm tra

Từ gốc gói: npm install → npm run validate:prisma → npm run test:database. Mặc định regression chạy PGlite in-memory. Muốn chạy PostgreSQL thật, trỏ HKDN_INTERNAL_TEST_URL đến database/cluster thử nghiệm trống, dùng một lần. Script từ chối database có bảng, không drop/clear dữ liệu. Kết quả JSON có thể ghi qua HKDN_INTERNAL_TEST_RESULTS.

SQL không tạo cả ứng dụng. Identity HTTP/code/password checks, tính giá/rounding/quyết toán, file scanning/PDF, worker/outbox/delivery/export và ETag vẫn phải được triển khai/kiểm thử theo [cross-layer contract](.spec/design/08-cross-layer-contract.md).


---

## Chương 61 · database/internal/SETUP.md

# Khởi tạo database cho dự án mới

## 1. Chuẩn bị

PostgreSQL 16+, database **trống**, owner/migration login riêng. Thiết lập secret qua môi trường của bạn, không dùng tài khoản/mật khẩu mẫu từ tài liệu. Extensions cần có btree_gist; SQL từ chối schema public đã chứa bảng.

## 2. Tạo cấu trúc

Chạy bằng owner (psql đã cấu hình kết nối qua biến môi trường/service của bạn):

```sh
psql -v ON_ERROR_STOP=1 -f database/internal/migrations/0001_internal.sql
```

Script nằm trong transaction; không dùng prisma db push thay cho nó. Với các thay đổi schema về sau, tạo migration tiếp theo và cập nhật Prisma/metadata cùng kiểm tra.

## 3. Tạo danh tính DB kỹ thuật

DBA provision hkdn_internal_runtime và hkdn_internal_identity, đều NOSUPERUSER/NOBYPASSRLS/NOCREATEROLE/NOCREATEDB/NOREPLICATION, không sở hữu object và không kế thừa nhau/owner. Cấu hình LOGIN/password riêng bằng secret của môi trường; không dùng các lệnh test tạo NOLOGIN role để kết nối production.

Sau đó chạy bằng owner:

```sh
psql -v ON_ERROR_STOP=1 -f database/internal/runtime-grants.sql
psql -v ON_ERROR_STOP=1 -f database/internal/identity-grants.sql
```

App business và Identity dùng hai pool khác credentials; không cho request chọn role hoặc pool bằng body/header.

## 4. Provision admin và property đầu tiên

Viết một command bootstrap dành riêng vận hành: nhập liên hệ và tên, lấy password qua secret/interactive input, hash bằng thuật toán an toàn, tạo users.role=admin và trạng thái/xác minh hợp lệ sau xác thực người sở hữu. Ghi audit. Chỉ chạy khi chưa có admin hoặc bằng quy trình cấp quyền được kiểm soát; không ghi đè mật khẩu tài khoản hiện hữu.

Admin khởi tạo property_settings(id=1), cấu hình cơ sở/giá, rồi tạo manager/resident. Manager chỉ tạo resident; không cấp quyền ngang/cao hơn.

## 5. Client và kiểm thử

- npm run generate:types để tạo client contract.
- npm run validate:prisma chỉ kiểm schema, không kết nối/chạy migration.
- npm run test:database để chạy regression in-memory; HKDN_INTERNAL_TEST_URL chỉ dùng cho database thử nghiệm trống nếu chạy PostgreSQL thật.
- Triển khai HTTP/UI theo docs/IMPLEMENTATION_PLAN.md và nghiệm thu theo docs/ACCEPTANCE_CHECKLIST.md.


---

## Chương 62 · docs/IMPLEMENTATION_PLAN.md

# Kế hoạch code lại từ đầu

**Phân công hai người:** xem [TWO_DEVELOPER_PLAN.md](docs/TWO_DEVELOPER_PLAN.md) để biết module Người A/Người B, dependency và mốc tích hợp. Bảng dưới đây giữ thứ tự triển khai chung.

Mỗi giai đoạn là một luồng chạy được từ UI → API → database/worker, có test và dữ liệu fixture. Checkbox dưới đây bắt đầu chưa hoàn thành; không lấy kết quả SQL/schema làm bằng chứng app đã xong.

## 1. Khung dự án và contract

- [ ] Khởi tạo pnpm workspace/Turborepo, NestJS API/worker, Next.js Admin/Resident, contracts/database/UI packages.
- [ ] Generate client từ .spec/api/openapi.yaml; cấu hình validate/lint/test/build và health endpoints.
- [ ] Khởi tạo PostgreSQL trống bằng SQL; owner/runtime/Identity tách riêng; chạy regression 31 tình huống và kiểm tra PostgreSQL thật khi tích hợp.

## 2. Identity và quyền

- [ ] Đăng nhập, challenge/xác minh, refresh rotation, logout, private Identity pool; hash password/token/code, rate limits.
- [ ] Provision admin đầu tiên không có mật khẩu mặc định. Admin tạo ba role; manager chỉ tạo resident.
- [ ] /me/account, password, contact change và resident profile theo whitelist; đọc role/status mới, actor transaction và denial audit.
- [ ] Chặn manager nâng quyền, sửa hợp đồng và báo cáo; resident không đọc/sửa dữ liệu người khác.

## 3. Cơ sở, phòng và cư dân

- [ ] Singleton property, tầng/phòng, tìm/lọc và Matrix/overdue flag; không có tenant switcher.
- [ ] Resident hồ sơ/giấy tờ/xe, file upload/scanning/download và mã hóa CCCD.
- [ ] Admin/manager thao tác đúng quyền; resident xem/cập nhật phần được phép.

## 4. Hợp đồng, cọc, quyết toán

- [ ] Admin quản lý giữ chỗ/cọc. Manager tạo draft contract nguyên khối gồm participants/services; sau lưu không sửa/xóa/kích hoạt.
- [ ] Admin activation/renewal/termination; một primary payer, không chồng phòng, nhắc 30/15 ngày.
- [ ] PDF hợp đồng, số cuối điện/nước thủ công, tính lẻ kỳ, cấn trừ/hoàn cọc và confirmed settlement bất biến.

## 5. Giá, chỉ số, hóa đơn và thu tiền

- [ ] Admin cấu hình giá fixed/tiered và dịch vụ có thời hiệu; engine tính giá/rounding, fixture biên bậc.
- [ ] Nhập điện/nước kèm ảnh; preflight, lô đủ dữ liệu/chờ bổ sung, invoice lines/PDF bất biến.
- [ ] Nợ cũ tham chiếu hóa đơn gốc, không lập gốc lại. Thu cash/bank_manual có chứng từ/version/idempotency, excess chờ admin.
- [ ] Công nợ/nhắc nợ, sổ quỹ/báo cáo admin-only; resident xem invoice/reading/evidence sau phát hành.

## 6. Vận hành cư dân

- [ ] Ticket new → assigned/in_progress → awaiting_acceptance → resident completed/reopened; media limits, chi phí → ledger/surcharge.
- [ ] Bảng tin đúng người nhận, revision/withdrawal, thông báo in-app và đánh dấu đọc.
- [ ] Export cư trú/báo cáo admin-only, file restricted và audit.

## 7. Nghiệm thu và triển khai

- [ ] Hoàn tất acceptance checklist; HTTP/browser E2E cả ba role, mobile/desktop, stale state và direct API/export/file denial.
- [ ] Kiểm tra tải batch NFR.04, retry/worker restart/outbox replay và tiền đồng thời trên PostgreSQL.
- [ ] Docker Compose + HTTPS, DB/Redis private, secrets riêng, backup/restore và smoke test.

Tài sản/bàn giao, IoT, QR/webhook và kiểm soát ra vào không thuộc các giai đoạn hiện tại. Không xây nhắc lịch bảo trì. Không thêm các module này để làm điều kiện hoàn thành chức năng Active.


---

## Chương 63 · docs/IMPLEMENTATION_NOTES.md

# Phân định schema có sẵn và phần cần code

Gói này cung cấp mô hình/constraint/contract, không phải API backend hoàn chỉnh. Những chỗ dưới đây cần được hoàn thiện tường minh trong các bước triển khai; không giải quyết bằng việc cấp owner/superuser cho API.

| Phần | Đầu vào có sẵn | Việc cần triển khai |
|---|---|---|
| Identity | users/sessions/challenges, role enum, grants và account commands | Password/code hash verification, expiry/single-use/rate limit, rotation/revoke, actor binding, HTTP cookies/token và contact uniqueness. |
| Account provisioning | app.create_account cho admin/manager đúng role | Gắn profile đúng verified contact, provision admin lần đầu bằng command vận hành, không mật khẩu mặc định. |
| Public signup nếu bật | Route registration và FR.09.1.1 là có điều kiện | Bổ sung command DB hẹp riêng: chỉ resident/invited, không role/status tùy ý, không overwrite account. Chỉ cấp command đó cho private Identity pool và kiểm non-enumeration. Baseline không cấp INSERT users tổng quát cho Identity. Nếu chọn không bật public signup, ẩn form đăng ký và không mở route đó; vẫn giữ xác minh account được admin/manager tạo. |
| Contract/PDF | Bundle transaction guard, participants, services, document links | Public application command nguyên khối; lưu snapshot điều khoản và PDF. Worker lưu PDF qua command hẹp, không mạo danh admin hoặc mở quyền sửa hợp đồng cho manager. |
| Billing | Reading evidence, tariffs, invoice/lines, payment atomic commands | Engine tính giá/thời hiệu/bậc/rounding/proration, preflight, batch queue/PDF; nợ cũ chỉ là tham chiếu. |
| Settlement | Draft/confirmed schema, typed calculation, immutable guards | Tính và đối chiếu tổng nợ/utility/cọc, cấn trừ/hoàn, liên kết chứng từ và chuyển trạng thái hợp đồng trong transaction được kiểm soát. |
| Outbox/worker | outbox_events, append-only/audit và domain state | Bổ sung command DB hẹp để ghi state + outbox cùng transaction; private worker grants, retry/dedup/DLQ và actor recheck. Không grant broad outbox/owner cho business runtime. |
| Notifications/export | notice targeting/revisions, notifications/export_jobs/files | Delivery/read-state, XLSX/PDF generation, admin-only job/download guards và restricted file purposes. |
| File | Purpose/state/owner/hash/byte size, junction FKs | Object storage adapter, MIME/size/virus checks, server-side video duration, completion và authorized signed URLs. |
| Concurrency/audit | Version/lock/idempotency ở các command SQL đã có | ETag HTTP, request IDs, actor transaction, denial audit sau rollback và các command/version checks còn lại. |

Nếu cần thêm command/grant hoặc bảng phục vụ đúng FR Active, tạo migration mới sau baseline, cập nhật Prisma/metadata/API/test nếu bị ảnh hưởng. Không sửa baseline đã áp dụng hoặc tự mở thêm module Deferred/Removed.


---

## Chương 64 · docs/ACCEPTANCE_CHECKLIST.md

# Checklist nghiệm thu ứng dụng mới

## Phạm vi và phân quyền

- [ ] Chỉ một property, ba role; không SaaS onboarding/tenant switcher.
- [ ] Admin toàn quyền theo ràng buộc dữ liệu; manager không sửa/xóa/chuyển trạng thái hợp đồng đã lưu, không tạo/cấp admin/manager, không xem report/export doanh thu/tháng.
- [ ] Manager vận hành phòng/cư dân/chỉ số/hóa đơn/thu tiền/công nợ/ticket/bảng tin; chỉ tạo resident và thêm hợp đồng.
- [ ] Resident chỉ dữ liệu của mình: profile, hợp đồng, invoice/PDF/evidence, ticket/acceptance và bảng tin.

## Luồng chính

- [ ] Giữ chỗ/cọc → tạo hợp đồng bundle → admin kích hoạt; reject duplicate occupancy và điều kiện thiếu.
- [ ] Matrix đúng năm trạng thái, overdue flag, inactive ẩn; quá hạn chưa thanh lý không hiện trống, hợp đồng tương lai hiển thị giữ chỗ.
- [ ] Chỉ số có ảnh → giá đúng thời hiệu/bậc → preflight → lô/PDF; phòng thiếu số không bị tính bằng 0.
- [ ] Cash/bank_manual partial/full/excess; request trùng không ghi tiền hai lần, stale version bị từ chối, race hai connection không over-allocate.
- [ ] Nợ cũ không tạo nghĩa vụ mới. Payment/ledger/audit/confirmed settlement/giá đã dùng giữ nguyên lịch sử.
- [ ] Admin quyết toán với số cuối/công nợ/cọc; không phụ thuộc tài sản, IoT hoặc vân tay.
- [ ] Ticket → tiến độ → resident nghiệm thu/reopen; operator không tự ghi rating/feedback. Chi phí đúng nguồn ledger/surcharge.
- [ ] Thông báo đúng người nhận, không lộ draft; sửa bài đã phát hành có revision; export admin-only.

## File, Identity và chất lượng

- [ ] Password/session/challenge bound đúng account, expiry/single-use/rate limit; logout revoke thật, contact change không dùng challenge initial.
- [ ] Profile whitelist; ảnh đúng owner/purpose; không sửa role/link/tiền bằng mass assignment.
- [ ] File kiểm bytes/MIME/hash/scanning, video duration đo server-side; signed download sau authorization; report/residency export không lộ cho manager/resident.
- [ ] RLS với runtime non-owner/non-bypass, Identity pool không role/status/business DML; denial audit sau rollback.
- [ ] DTO/ETag/filter/pagination đúng OpenAPI; filter không rộng quyền; UI loading/empty/error/conflict/offline và accessibility.
- [ ] API/UI/PDF/notification/export chạy thật; không dùng fixture/demo để kết luận tích hợp hoàn tất.
- [ ] Backup/restore, secret handling, queue retry/restart và load NFR đạt trước triển khai.


---

## Chương 65 · docs/masterpromt.md

# Prompt giao việc cho coding agent

```text
Bạn đang triển khai mới HKDN, phần mềm quản lý nội bộ một tòa nhà hoặc một dãy trọ.

Đọc theo thứ tự: README.md → docs/REQUIREMENTS.md → docs/ROLES.md → FR/NFR liên quan → .spec/design/08-cross-layer-contract.md → thiết kế module/ERD → .spec/api/openapi.yaml → database/internal/README.md.

Nhiệm vụ hiện tại: <một giai đoạn hoặc luồng cụ thể trong docs/IMPLEMENTATION_PLAN.md>.
Kết quả cần đạt: <hành vi và test có thể kiểm chứng>.

Chỉ có admin/manager/resident. Manager vận hành nhưng không sửa/xóa/chuyển trạng thái hợp đồng đã lưu, không tạo/cấp admin/manager và không xem doanh thu/tháng. Resident chỉ dữ liệu của mình.

Điện/nước và thu tiền là thủ công có chứng từ. Không xây tài sản/bàn giao, IoT, QR/webhook, kiểm soát ra vào hoặc nhắc lịch bảo trì.

SQL là physical source; Prisma không thay RLS/trigger/exclusion index. Tạo database trống theo SETUP.md; không dùng owner/superuser cho app. Identity pool riêng, không role sản phẩm thứ tư.

Giữ contract/API/role/state/financial invariants; đồng bộ FR/design/OpenAPI/test khi thay đổi. Không lấy thành công của schema test làm bằng chứng HTTP/UI đã triển khai. Hoàn thành một vertical slice, chạy test đúng phạm vi, cập nhật checklist và báo rõ phần còn thiếu.
```

---

## Phân công hai người

# Phân công công việc cho 2 người — HKDN

**Áp dụng:** dự án mới, một tòa nhà/dãy trọ; ba role sản phẩm admin/manager/resident. Người A và Người B là người phát triển, không phải role trong ứng dụng. Hai bạn có thể thay A/B bằng tên thật.

## 1. Nguyên tắc chia việc

Chia theo module nghiệp vụ từ database → API → UI → test. Mỗi người chịu trách nhiệm một luồng chạy hoàn chỉnh; không chia cứng một người chỉ backend, người còn lại chỉ frontend.

| Phạm vi | Người A — Nền tảng, cư dân và hợp đồng | Người B — Vận hành và tài chính |
|---|---|---|
| Nền tảng | Workspace, cấu hình môi trường/CI, database bootstrap, actor/RLS và Identity | Generated API client, UI primitives, queue/worker foundation |
| Module chính | Property/phòng/Matrix; Residents; Reservations/Contracts; Files; Audit; Reporting/Residency Export | Manual Utilities; Pricing/Services; Billing/Payments/Debts; Cash Ledger; Tickets; Communications |
| Admin Portal | Đăng nhập/tài khoản/quyền; cơ sở/tầng/phòng; cư dân/cọc/hợp đồng/quyết toán; báo cáo/xuất cư trú/audit | Chỉ số; giá/dịch vụ; hóa đơn/thu tiền/công nợ/sổ quỹ; ticket; thông báo/bảng tin |
| Resident Portal | Tài khoản/hồ sơ cá nhân; hợp đồng/PDF và tiền cọc theo quyền | Trang chủ hóa đơn/công nợ; invoice/PDF/evidence; ticket/nghiệm thu; bảng tin/notifications |
| Worker/PDF | Quy tắc hợp đồng, nhắc hết hạn; template hợp đồng/xuất cư trú và Files commands | Hạ tầng worker/outbox, invoice/PDF, nhắc nợ, notification delivery và các job vận hành |
| Database | Chủ trì runner, schema/grants chung, actor helpers và migration của module A | Migration/SQL command/test cho module B; review nền tảng và không tự đổi schema chung |
| Nghiệm thu | Chủ trì kiểm quyền, RLS/Identity, hợp đồng, dữ liệu cá nhân | Chủ trì kiểm tiền đồng thời, batch performance, worker và deployment smoke |

Không triển khai tài sản/bàn giao, IoT, QR/webhook, kiểm soát ra vào hoặc nhắc lịch bảo trì trong kế hoạch này.

## 2. Việc cụ thể của Người A

- [ ] **A1 · Project foundation:** tạo monorepo/API/portal skeleton, convention config/errors/request IDs, database runner và CI; cùng B chốt DTO.
- [ ] **A2 · Identity:** ba role, account provisioning, sessions/verification/refresh/logout, own account/password/contact/profile, private Identity pool và permission guards.
- [ ] **A3 · Property & Residents:** singleton property, tầng/phòng/Matrix/overdue, hồ sơ/giấy tờ/xe và dữ liệu riêng cư dân.
- [ ] **A4 · Files & Audit:** storage/scanning/metadata/purpose, signed download đúng quyền; API audit cho success/denied, không lộ dữ liệu nhạy cảm.
- [ ] **A5 · Reservations & Contracts:** admin cọc giữ chỗ, manager tạo contract bundle; admin activation/renewal/termination, primary payer, overlap và contract PDF.
- [ ] **A6 · Settlement:** orchestrate quyết toán theo chỉ số/tính giá/công nợ do public interfaces của B cung cấp; admin xác nhận, cọc/hoàn/thu bổ sung và trạng thái phòng.
- [ ] **A7 · Reporting/Compliance:** dashboard/báo cáo và export cư trú admin-only. Phần số liệu tài chính lấy từ public query của B, không tự viết lại engine tiền.
- [ ] **A8 · UI/test:** hoàn thiện UI của các module A trên Admin/Resident, test phân quyền và E2E; review invariant tiền/schema cùng B.

## 3. Việc cụ thể của Người B

- [ ] **B1 · Shared client/UI/worker:** generate OpenAPI client/types, primitives theo DESIGN, queue/outbox/retry/idempotency và job status; không mạo danh admin.
- [ ] **B2 · Manual utilities:** nhập chỉ số điện/nước theo phòng/kỳ/trả phòng, ảnh bắt buộc, kiểm tra số trước/sau và freeze evidence khi đã dùng.
- [ ] **B3 · Pricing & services:** biểu giá fixed/tiered theo thời hiệu, dịch vụ theo phòng/người/xe, engine tính giá/rounding/proration và giữ giá đã dùng.
- [ ] **B4 · Invoicing:** billing periods, preflight/batch, pending-meter, immutable invoice lines, PDF/evidence và resident invoice view; không QR.
- [ ] **B5 · Payments/debts/ledger:** thu cash/bank_manual kèm chứng từ, partial/full/excess, version/idempotency/locks, nợ/nhắc nợ và sổ quỹ. Không gạch nợ tự động hoặc tính gốc nợ cũ hai lần.
- [ ] **B6 · Tickets:** báo hỏng/media, assignee admin/manager, Kanban/work log, resident acceptance/rating, chi phí → expense/surcharge; không nhắc lịch bảo trì.
- [ ] **B7 · Communications:** notices/targeting/revisions/withdrawal, resident feed/notifications/read state và delivery jobs.
- [ ] **B8 · UI/test/release:** hoàn thiện UI module B, concurrency/performance/worker tests, Compose/deployment smoke; phối hợp A kiểm quyền và Files/report/export.

## 4. Ánh xạ toàn bộ 20 FR Active

| FR | Người chủ trì | Người phối hợp/review |
|---|---|---|
| FR.00.1.1 · Matrix | A | B review các link invoice/evidence |
| FR.00.2.1 · Cọc giữ chỗ | A | B review tiền/chứng từ |
| FR.00.2.2 · Hợp đồng/quyết toán | A | B cung cấp chỉ số, utility calculation và công nợ |
| FR.01.3.1 · Chỉ số thủ công | B | A review scope phòng/resident và Files |
| FR.02.1.1 · Hóa đơn/PDF | B | A review contract/role/file scope |
| FR.02.3.1 · Công nợ | B | A review resident access |
| FR.02.4.1 · Thu tiền thủ công | B | A review quyền và audit |
| FR.05.1.1 · Gửi báo hỏng | B | A cung cấp scope cư dân/phòng và Files |
| FR.05.2.1 · Xử lý ticket/chi phí | B | A review quyền/acceptance/audit |
| FR.06.1.1 · Quản lý thông báo | B | A review role và file scope |
| FR.06.2.1 · Bảng tin cư dân | B | A review đúng người nhận |
| FR.07.1.1 · Báo cáo | A | B sở hữu public finance queries; admin-only end-to-end |
| FR.08.1.1 · Xuất cư trú | A | B hỗ trợ queue/export job infrastructure |
| FR.09.1.1 · Account/session/roles | A | B tích hợp client và kiểm gate module B |
| FR.09.1.2 · Self-profile | A | B review UI primitives |
| FR.09.2.1 · Cơ sở/phòng | A | B dùng public room scope/query |
| FR.09.2.2 · Hồ sơ cư dân | A | B dùng public participant/payer scopes |
| FR.09.3.1 · Giá/dịch vụ | B | A tích hợp khi tạo hợp đồng |
| FR.09.4.1 · Sổ quỹ | B | A review admin-only/report audit |
| FR.09.5.1 · Files/audit | A | B gọi public interfaces và ghi event của module B |

NFR.01/NFR.03/NFR.05: A chủ trì nền tảng, cả hai kiểm tra module mình. NFR.04: B chủ trì load test batch, A hỗ trợ hạ tầng. NFR.02 và mọi FR Deferred/Removed không giao vào scope hiện tại.

## 5. Mốc tích hợp và dependency

Đây là thứ tự làm việc, chưa gán ngày cố định. Sau mỗi mốc, demo một luồng với dữ liệu thật của database phát triển, không chỉ màn hình demo.

| Mốc | Người A | Người B | Điều kiện qua mốc |
|---|---|---|---|
| M0 · Chốt nền tảng | Workspace, schema/grants, Identity/actor interface | API client, UI primitives, worker contract | Build/typecheck; schema regression; DTO/interface được cả hai thống nhất |
| M1 · Dữ liệu vận hành | Auth + property/room/resident/Files | Manual readings + pricing/services | Login ba role; scope room/resident; nhập số và giá chạy đúng quyền |
| M2 · Hợp đồng và hóa đơn | Reservation/contract lifecycle + Resident contract view | Invoice batch/PDF + manual payments/debts | Tạo hợp đồng → kích hoạt → hóa đơn PDF → partial/full payment; manager không vượt quyền |
| M3 · Quyết toán và vận hành | Settlement + admin reports/export/audit | Tickets/acceptance + notices + ledger/delivery | Trả phòng có chỉ số/cọc/nợ; ticket → nghiệm thu; bảng tin đúng người nhận |
| M4 · Release | Security/RLS/privacy và acceptance | Concurrency/performance/worker/deployment | Cả hai E2E UI/API/files; backup/restore và deployment smoke đạt |

## 6. Các public interfaces phải chốt sớm

Các mục này là hợp đồng application giữa hai người; đặt tên/signature cụ thể trong code khi làm M0, đồng bộ DTO với OpenAPI. Không import repository nội bộ của nhau.

| Interface/phạm vi | Người cung cấp | Người dùng |
|---|---|---|
| Verified actor, role/permission và session checks | A | B |
| Room/resident/contract participant/primary payer scope | A | B |
| Files upload/evidence/download và audit append commands | A | B |
| Đọc chỉ số cuối, tính utility lẻ kỳ, công nợ/thu tiền snapshot | B | A Settlement |
| Finance/report queries admin-only và invoice/payment read models | B | A Reporting |
| Queue/outbox/export/PDF-job primitives | B | A và B theo command được cấp |
| OpenAPI types và shared UI primitives | B | A và B |

Public interfaces vẫn kiểm tra actor/scope; nội bộ gọi nhau không có nghĩa bỏ quyền. Report queries không cấp dữ liệu tổng doanh thu cho manager. Worker không lấy quyền admin để vượt cấm sửa hợp đồng của manager.

## 7. Quy tắc tránh đụng code

- A sở hữu root workspace/CI/schema bootstrap; B sở hữu client generation/shared UI/worker foundation. Thay đổi chéo phần sở hữu phải review với người đó.
- Cả hai review mọi thay đổi SQL migration/grants/RLS, contract state, tiền, Files và OpenAPI/shared DTO. Chốt tên/thứ tự migration trước khi tạo, không cùng dùng một số migration.
- Một nhánh/PR tập trung một module hoặc một thay đổi nền tảng có mục tiêu; ví dụ dev-a/contracts và dev-b/billing.
- Không tự sửa module của người còn lại để cho test qua. Đề xuất interface/DTO, thống nhất rồi thay đổi đúng owner.
- Bàn giao mỗi phần bằng: endpoint/DTO/event, trạng thái dữ liệu, test đã chạy, dependency còn thiếu và bước tích hợp tiếp theo.
- Có thể dùng mock đúng contract để phát triển song song; chỉ đánh dấu tích hợp hoàn thành khi nối API/database/worker thật và kiểm quyền bằng cả ba role.

## 8. Cách đọc cùng các tài liệu khác

Chi tiết chức năng và quyền ở `docs/REQUIREMENTS.md`, `docs/ROLES.md`; thứ tự kỹ thuật ở `docs/IMPLEMENTATION_PLAN.md`; giới hạn schema/service ở `docs/IMPLEMENTATION_NOTES.md`; chuẩn chéo ở `.spec/design/08-cross-layer-contract.md`; cổng nghiệm thu ở `docs/ACCEPTANCE_CHECKLIST.md`.

Phân công này không làm rộng scope sản phẩm hoặc thay quyền admin/manager/resident. Đánh dấu các checkbox sau khi người chủ trì và người review có bằng chứng kiểm tra phù hợp.
