# Design System: HKDN

**Nguồn tham chiếu:** hai màn hình Admin `Phòng` và `Chi tiết cư dân` đã được duyệt; `Chi tiết hợp đồng` và các bản Resident là bản thiết kế tham khảo, chưa đánh dấu hoàn tất trong checklist. Tài liệu này là nguồn luật cho mọi prompt Stitch và UI được triển khai.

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

## 6. Checklist thiết kế tối ưu theo màn hình lõi

### Quy tắc đếm và bàn giao

- Một ô checkbox = **một màn hình lõi / họ màn hình** cần thống nhất giao diện; các tab, form tạo/sửa, side sheet, dialog xác nhận, màn hình phụ và responsive variant là **biến thể của màn hình đó**, không phải một mục riêng. Vẫn phải thiết kế và review những biến thể có rủi ro; gộp checklist không có nghĩa là bỏ chức năng.
- `[x]` chỉ khi bản Stitch đã được người dùng duyệt. Hai màn hình Admin được duyệt là Ma trận phòng và Chi tiết cư dân; các prompt hoặc bản phác còn lại giữ `[ ]`.
- **Owner** là người thiết kế Stitch **và code UI** của module: Người A phụ trách Identity/Facilities/Residents/Reporting; Người B phụ trách Energy/Billing/Access/Maintenance/Communications và shared UI primitives. Mục giao cắt ghi người chủ trì, người còn lại review phần module của mình.
- `Must`/`Should` theo `.spec/functional-requirements/_index.md`; `Nền tảng` là màn hình cần để vận hành nhưng không có FR riêng. Mỗi mục dẫn FR/API liên quan để không mất phạm vi khi gộp.
- Thiết kế Resident **mobile-first và kiểm tra desktop cùng một mục**; chỉ tạo thêm artboard desktop cho layout đổi đáng kể (Home, Hóa đơn/VietQR), không nhân đôi toàn bộ checklist.

### 6.1 Dùng chung và Platform — Người A (4 màn hình lõi)

- [ ] **F01 · Đăng nhập / phiên làm việc** — **A, Nền tảng**: email/số điện thoại, mật khẩu, đăng xuất, hết hạn phiên, lỗi giới hạn đăng nhập; một mẫu responsive dùng cho Admin và Resident. *OpenAPI Authentication; NFR.05.*
- [ ] **F02 · Đăng ký / xác minh liên hệ** — **A, Nền tảng**: form đăng ký + bước yêu cầu/nhập OTP, hết hạn, gửi lại và trạng thái tài khoản chưa thuộc tòa nhà; không tiết lộ tài khoản tồn tại. *`/auth/registrations`, `/auth/contact-verifications`.*
- [ ] **F03 · Chọn tenant và tài khoản** — **A, Nền tảng**: chọn membership hợp lệ, đổi active tenant, trạng thái chưa được gán và menu tài khoản; chọn cơ sở trong tenant là filter, không phải quyền truy cập mới. *`/me`, `/me/tenant-memberships`; NFR.01.*
- [ ] **F04 · Quản trị thành viên** — **A, Nền tảng**: platform-admin cấp tenant/gán membership trong khu riêng; landlord gán nhân viên theo exact contact, fixed role và facility scope trong Admin settings. Phân biệt rõ platform vs tenant context; có xác nhận và audit. *`/platform/v1/tenants`, `/tenant-memberships`; NFR.01/NFR.05.*

### 6.2 Admin — Người A (12 màn hình lõi)

- [ ] **A01 · Cơ sở và tầng** — **A, Nền tảng**: danh sách/chi tiết cơ sở, thêm/sửa facility, timezone, thứ tự tầng; form nằm trong cùng workspace. *Facilities API.*
- [x] **A02 · Ma trận phòng** — **A chủ trì, B review dữ liệu điện/cảnh báo; Must**: theo tầng, lọc/tìm, chọn phòng; side sheet cần mở rộng để hiển thị cư dân, số điện tức thời, hóa đơn và cảnh báo có quyền. Trạng thái xuất phát từ read model, không sửa trực tiếp. *FR.00.1.1, FR.01.2.1.*
- [ ] **A03 · Chi tiết phòng và tài sản** — **A chủ trì, B review meter/billing; Nền tảng**: dữ liệu vật lý, asset list, form thêm/sửa phòng/asset; links đến hợp đồng, meter, hóa đơn; file upload là component dùng chung. *Facilities/Files API; NFR.03.*
- [ ] **A04 · Danh sách cư dân** — **A, Nền tảng**: tìm kiếm/phân trang, form tạo/sửa cư dân và bind exact verified contact; bảo vệ CCCD. *Residents API; NFR.03.*
- [x] **A05 · Chi tiết cư dân** — **A, Nền tảng**: hồ sơ đã duyệt; bổ sung tab/section giấy tờ 2 mặt, xe, hợp đồng, preview file có quyền và audit. *Residents/Files API; NFR.03/NFR.05.*
- [ ] **A06 · Giữ chỗ và cọc** — **A, Must**: danh sách + hồ sơ giữ chỗ; form đặt cọc, ghi nhận thu tiền/chứng từ, xác nhận khóa phòng, xử lý quá hạn/hủy/tịch thu; conflict nếu phòng không còn trống. *FR.00.2.1.*
- [ ] **A07 · Danh sách hợp đồng** — **A, Must**: lọc trạng thái; nhắc hết hạn 30/15 ngày và điều hướng đến xử lý gia hạn. *FR.00.2.2.*
- [ ] **A08 · Chi tiết và soạn hợp đồng** — **A, Must**: bản ghi điều khoản/file/lịch sử; biến thể form draft + participants/primary payer, tiền cọc/dịch vụ, gia hạn khi contract hỗ trợ, rà soát điều kiện trước kích hoạt và lỗi `If-Match`. *FR.00.2.2, FR.03.1.1.*
- [ ] **A09 · Bàn giao tài sản** — **A, Must**: cùng mẫu cho check-in/check-out; checklist asset, số lượng/tình trạng, ảnh, biên bản PDF; bản check-out so sánh với snapshot check-in. *FR.00.2.2.*
- [ ] **A10 · Quyết toán trả phòng** — **A chủ trì, B review meter và access; Must**: chốt số theo yêu cầu, trạng thái offline → nhập tay có ảnh; nợ, điện lẻ kỳ, hư hại, cấn trừ/hoàn cọc; màn review xác nhận `If-Match` và thông báo thu hồi quyền. *FR.00.2.2, FR.01.1.2, FR.03.1.2.*
- [ ] **A11 · Báo cáo đa cơ sở** — **A, Should**: KPI lấp đầy, doanh thu dự kiến/thực thu, nợ và biểu đồ năng lượng đúng như FR; lọc cơ sở/kỳ. Đây là ngoại lệ hợp lệ cho KPI/chart trong thiết kế. *FR.07.1.1.*
- [ ] **A12 · Tuân thủ và audit** — **A, Must cho export / Nền tảng cho audit**: tab xuất cư trú (lọc, xác nhận quyền, trạng thái job, tải file hạn chế) và tab audit events (actor/action/time/target). *FR.08.1.1; NFR.03/NFR.05.*

### 6.3 Admin — Người B (14 màn hình lõi)

- [ ] **B01 · Công tơ và readings** — **B, Must**: danh sách/chi tiết công tơ, đăng ký thiết bị, last seen, readings và nguồn IoT/manual; provider config không lộ bí mật. *Energy API; FR.01.1.1.*
- [ ] **B02 · Nhập chỉ số thủ công** — **B, Must**: nhập điện/nước theo lô, khóa điện đã IoT chốt, so sánh kỳ trước và ảnh đồng hồ bắt buộc; xem evidence ngay trong row/side sheet. *FR.01.3.1.*
- [ ] **B03 · Chốt kỳ và snapshot** — **B, Must**: theo kỳ/cơ sở, chốt tự động 23:59, immutable snapshot, offline fallback, phòng chờ bổ sung và trạng thái job; chốt trả phòng được mở từ A10. *FR.01.1.1, FR.01.1.2.*
- [ ] **B04 · Cảnh báo điện** — **B, Must**: overload/mất tín hiệu, thời điểm/ngưỡng, acknowledge và đường đến công tơ/phòng. *FR.01.2.1.*
- [ ] **B05 · Cấu hình tính tiền** — **B chủ trì, A review cấu hình cơ sở; Nền tảng**: biểu giá điện/nước theo thời hiệu và bậc, dịch vụ/rates, tài khoản nhận VietQR; form quản trị có phiên bản, không sửa đơn giá đã dùng trên invoice. *ERD §5.4; Billing/Facilities contracts.*
- [ ] **B06 · Kỳ hóa đơn và phát hành lô** — **B, Must**: kỳ, preflight ready/pending-meter, xác nhận phát hành một phần, trạng thái queue/thành công/lỗi và liên kết nhập số phòng bị thiếu. *FR.02.1.1; NFR.04.*
- [ ] **B07 · Danh sách hóa đơn** — **B, Must**: lọc kỳ/cơ sở/trạng thái, phân trang, nợ/đã thanh toán một phần/quá hạn; không có nút “Tạo hóa đơn lẻ” nếu OpenAPI hiện chỉ hỗ trợ batch. *FR.02.1.1, FR.02.3.1; `/invoices`.*
- [ ] **B08 · Chi tiết hóa đơn Admin** — **B, Must**: immutable lines, ảnh chỉ số nếu nhập tay, file/PDF, VietQR, số đã thu/còn nợ và lịch sử. Side sheet: hủy hóa đơn **chưa có tiền phân bổ** với lý do; form ghi nhận tiền mặt/chuyển khoản ngoài QR có ảnh chứng từ, `If-Match`, conflict nếu webhook đã cập nhật. *FR.02.1.1, FR.02.1.2, FR.02.2.1, FR.02.4.1.*
- [ ] **B09 · Công nợ và sổ quỹ** — **B, Must cho công nợ**: tab phòng nợ/quá hạn + gửi nhắc; tab ledger thu/chi có filter và drill-down quyền hạn. *FR.02.3.1; `/debts`, `/cash-ledger-entries`.*
- [ ] **B10 · Giao dịch cần đối soát** — **B, Must**: chuyển thừa/không khớp, chứng từ, quyết định xử lý có quyền và audit; không tự chuyển phần dư thành cọc/credit. *FR.02.2.1; `/payment-exceptions`.*
- [ ] **B11 · Thiết bị và quyền ra vào** — **B, Must**: tab thiết bị, credential reference, entitlement và device commands; chờ nạp/lỗi offline/thu hồi ưu tiên, retry/dead-letter; không render mẫu sinh trắc. *FR.03.1.1, FR.03.1.2.*
- [ ] **B12 · Giám sát an ninh** — **B, Must**: access log realtime, 5 lần quét lỗi, giới nghiêm, pending revocation và acknowledge, facility scope. *FR.03.2.1, FR.03.1.2.*
- [ ] **B13 · Sự cố và bảo trì** — **B, Should**: Kanban ticket + chi tiết/assignee/work log, `If-Match`; tab kế hoạch/nhắc 7 ngày và biên bản thực hiện; form ghi chi phí tòa nhà hoặc phụ thu chưa lập hóa đơn. *FR.05.1.1, FR.05.2.1, FR.05.3.1.*
- [ ] **B14 · Thông báo tòa nhà** — **B, Should**: danh sách/draft, soạn tệp và chọn phạm vi, xem trước/xác nhận phát hành, delivery status và chi tiết đã đăng. *FR.06.1.1.*

### 6.4 Resident Portal — Người A (2 màn hình lõi)

- [ ] **R01 · Hồ sơ cư dân** — **A, Nền tảng**: thông tin cá nhân được phép xem, mục tài khoản/đăng xuất; chỉ cho sửa dữ liệu mà API cho phép. *Residents/Identity API; NFR.03.*
- [ ] **R02 · Hợp đồng và tài sản bàn giao** — **A, Must**: hợp đồng hiện hành, ngày/participants được phép thấy, file PDF và snapshot tài sản/ảnh; biến thể không có hợp đồng còn hiệu lực. *FR.00.2.2.*

### 6.5 Resident Portal — Người B (7 màn hình lõi)

- [ ] **R03 · Trang chủ — mobile và desktop** — **B, Nền tảng**: khoản tiền/công việc quan trọng nhất, điện nước cô đọng, dịch vụ và cập nhật; mobile không copy Admin dashboard, desktop dùng cùng dữ liệu. *Product brief; liên kết FR.02/FR.04/FR.05/FR.06.*
- [ ] **R04 · Danh sách hóa đơn** — **B, Must**: các kỳ, số còn nợ, partial/paid/overdue; dùng responsive layout cho desktop thay vì tạo checklist thứ hai. *FR.02.2.1, FR.02.3.1; `/invoices`.*
- [ ] **R05 · Chi tiết hóa đơn và VietQR — mobile và desktop** — **B, Must**: bản kê, nguồn chỉ số/ảnh, QR động chứa số tiền và mã hóa đơn, tải PDF; cập nhật đủ/thiếu tiền realtime, còn nợ sau thanh toán một phần và trạng thái chờ xác nhận. *FR.02.1.2, FR.02.2.1; NFR.02.*
- [ ] **R06 · Năng lượng cá nhân** — **B, Should**: W hiện tại, biểu đồ kWh giờ/ngày, lịch sử tháng, dự báo theo bậc, timestamp tạm tính; fallback khi không có IoT hoặc mất kết nối. *FR.04.1.1, FR.04.2.1.*
- [ ] **R07 · Yêu cầu sửa chữa** — **B, Should**: danh sách → form tạo (loại, khẩn cấp, mô tả, tối đa 5 ảnh + 1 video 30 giây) → chi tiết/tiến độ; nghiệm thu 1–5 sao hoặc yêu cầu xử lý lại, chi phí chỉ khi được phép. *FR.05.1.1, FR.05.2.1.*
- [ ] **R08 · Bảng tin tòa nhà** — **B, Should**: feed mới nhất, nhận biết thông báo khẩn bằng chữ/icon, đọc chi tiết và tải file theo quyền. *FR.06.2.1.*
- [ ] **R09 · Tùy chọn nhận tin** — **B, Nền tảng**: preference của resident/staff dùng chung mẫu; giải thích thông báo khẩn bắt buộc. Có thể đặt trong hồ sơ/settings, không thêm tab điều hướng riêng. *`/notification-preferences`; Communications.*

**Tổng: 39 màn hình lõi** (4 dùng chung + 12 Admin A + 14 Admin B + 2 Resident A + 7 Resident B). 2 đã duyệt; checkbox còn lại biểu thị **giao diện chưa được duyệt**, không phải chức năng chưa được thực hiện. Mỗi mục bao gồm các biến thể nêu ngay trong mô tả; không sinh 39 artboard một lần mà làm theo vertical slice.

**Nhịp Stitch đề xuất:** dùng 2 bản đã duyệt làm chuẩn; tiếp theo dựng 8 màn hình đại diện `A06`, `A08`, `A10`, `B02`, `B06`, `B08`, `R03` và `R05` (mỗi lần một màn hình). Từ đó triển khai tiếp các mục Must theo luồng nghiệp vụ, rồi Should. Các biến thể có layout khác hẳn hoặc chứa quyết định nhạy cảm (ví dụ form ticket mobile, xác nhận quyết toán, conflict thanh toán, mất kết nối thiết bị) có thể cần artboard phụ dù chỉ có một checkbox cho họ màn hình.

### Các điểm cần chốt khi thiết kế, không tự sửa SRS/API

- **Màu Matrix Board:** `FR.00.1.1` yêu cầu Trống xanh / Đã cọc vàng / Đang ở đỏ / Sắp hết hạn cam / Bảo trì xám, trong khi màn hình đã duyệt và mục 4 dùng chấm màu trầm khác nghĩa. Giữ bản đã duyệt làm tham chiếu thẩm mỹ nhưng cần đội dự án chốt bảng ánh xạ màu/label với SRS trước nghiệm thu; trạng thái luôn có chữ, không chỉ màu. Matrix theo tầng vẫn phải có cách nhìn bao quát, dù trình bày dạng list/table gọn.
- **Ưu tiên FR.08.1.1:** `_index.md` ghi Must Have, file FR riêng ghi Should Have. Tạm xếp vào đợt Must để không bỏ sót cho tới khi thống nhất scope.
- **Luồng chưa có hợp đồng API rõ:** không hứa tính năng chỉnh sửa hóa đơn đã phát hành, tạo hóa đơn lẻ, gia hạn bằng nút chuyên biệt hoặc tra cứu access history của resident khi OpenAPI chưa có contract tương ứng. Chỉ thiết kế biến thể dựa trên contract được duyệt hoặc đánh dấu chờ xác nhận API.

## 7. States, Safety và Accessibility Checklist

Áp dụng cho **mọi** màn hình/flow có dữ liệu; không coi là “tùy chọn”.

- [ ] Loading: skeleton giữ layout, không nhấp nháy và không render dữ liệu cũ như dữ liệu mới.
- [ ] Empty: giải thích tình trạng và action hợp lệ; không dùng minh họa trang trí vô nghĩa.
- [ ] Error/retry: RFC 7807 message được chuyển thành copy có ích; hiển thị request ID cho support khi phù hợp.
- [ ] `401`: đăng nhập lại; `403`: không có quyền; `404`: không tiết lộ sự tồn tại dữ liệu tenant khác.
- [ ] `409`/`412`: stale/conflict state phải giữ input an toàn, giải thích và bắt buộc refresh/review trước retry.
- [ ] Async `202`: trạng thái queued/in-progress/success/failed, polling hoặc realtime recovery rõ ràng.
- [ ] Realtime/offline: hiển thị last-updated, reconnect và REST refresh fallback; không ngầm khẳng định dữ liệu live khi mất kết nối.
- [ ] File: MIME/kích thước/quét lỗi, preview có quyền, sensitive file masking, URL tải có thời hạn.
- [ ] Financial/destructive confirmation: hiển thị hậu quả, số tiền/trạng thái hiện hành và action không thể hoàn tác; không dùng confirm mơ hồ.
- [ ] Privacy: CCCD, số điện thoại, chứng từ, access data mặc định che bớt khi không cần xem đầy đủ; không render biometric template.
- [ ] Role/facility scope: menu, CTA và data đều phản ánh quyền thực tế; UI ẩn action không đủ quyền nhưng backend vẫn là authority.
- [ ] Accessibility: WCAG 2.2 AA, keyboard, focus, form label/error liên kết, contrast, semantic status không chỉ dựa vào màu và `prefers-reduced-motion`.

## 8. Design Completion Gates

- [ ] Mỗi mục Must có ít nhất một happy path, loading, empty, validation/error và forbidden/stale state phù hợp.
- [ ] Mỗi flow tài chính/hợp đồng/ra vào đã có confirm, async/retry và audit-aware copy.
- [ ] Mỗi route Resident đã được kiểm ở mobile nhỏ và desktop; Resident không được thấy Admin-only data hoặc action.
- [ ] Mỗi màn hình Admin data-dense được kiểm ở desktop 1280px, zoom 200% và keyboard navigation.
- [ ] Trước code, owner module gắn link Stitch, route dự kiến, FR/OpenAPI trace và trạng thái review vào handoff.
- [ ] Trước merge, implementation được so với screen đã duyệt và mục 7; khác biệt có chủ đích phải cập nhật lại `DESIGN.md`.
