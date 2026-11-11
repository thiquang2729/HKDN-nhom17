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
