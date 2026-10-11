# Product

## Register

product

## Users

HKDN có hai nhóm người dùng chính.

- **Admin:** chủ nhà, quản lý, kế toán, kỹ thuật viên và bảo vệ thao tác chủ yếu trên desktop trong bối cảnh vận hành tòa nhà. Họ cần xem trạng thái phòng, cư dân, hợp đồng, điện nước, hóa đơn, thanh toán, sự cố và thông báo một cách nhanh, chính xác.
- **Resident:** cư dân thao tác chủ yếu trên điện thoại để xem hợp đồng, điện năng, hóa đơn/VietQR, tạo ticket và đọc thông báo. Họ cần biết việc cần làm ngay mà không phải hiểu nghiệp vụ vận hành phía sau.

## Product Purpose

HKDN giúp vận hành nhà trọ/chung cư nhiều cơ sở với dữ liệu tenant được cô lập. Sản phẩm giảm thao tác thủ công trong vòng đời phòng và cư dân, chốt điện nước, lập hóa đơn, đối soát thanh toán, xử lý sự cố và giao tiếp với cư dân.

Thành công của giao diện là: Admin xử lý nghiệp vụ có tính tiền và trạng thái một cách tự tin, ít nhầm lẫn; Resident tự phục vụ được các việc thường ngày trên điện thoại.

## Brand Personality

**Tin cậy, chuyên nghiệp, hiện đại.**

Giao diện ưu tiên sự rõ ràng và cảm giác kiểm soát hơn là trang trí. Thông tin tài chính, trạng thái phòng, cảnh báo năng lượng và hành động không thể hoàn tác phải dễ nhận biết. Motion chỉ hỗ trợ định hướng, phản hồi thao tác và chuyển đổi trạng thái, không làm chậm hoặc gây phân tán.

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
