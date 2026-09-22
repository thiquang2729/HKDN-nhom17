## **PHÂN HỆ I: DÀNH CHO QUẢN LÝ & KỸ THUẬT**

## **1\. Quản lý Mặt bằng & Bất động sản**

* **Quản lý chuỗi cơ sở:** Khai báo danh mục tòa nhà, địa chỉ, số tầng, cấu hình chu kỳ chốt tiền, thiết lập tài khoản ngân hàng nhận tiền riêng cho từng cơ sở.

* **Danh mục phòng chi tiết:** Thiết lập mã phòng, diện tích, giá niêm yết, số người ở tối đa, loại phòng (Studio, Duplex, 1PN, 2PN).

* **Mặt bằng trực quan (Visual Matrix Board):** Hiển thị sơ đồ lưới các tầng với màu trạng thái cập nhật theo thời gian thực: **Trống (Xanh)**, **Đã cọc (Vàng)**, **Đang thuê (Đỏ)**, **Bảo trì (Xám)**, **Sắp hết hạn hợp đồng (Cam)**.

* **Bàn giao tài sản ban đầu:** Ghi nhận danh mục thiết bị bàn giao theo phòng (loại thiết bị, mã serial, hiện trạng mới/cũ) phục vụ đối soát lúc trả phòng.

### **2\. Quản lý Cư dân & Hợp đồng thuê**

**Hồ sơ định danh:** Lưu trữ thông tin người đại diện và các thành viên cùng phòng (Họ tên, SĐT, Email, số CCCD, ảnh chụp 2 mặt CCCD, xe cộ, thông tin tạm trú).

* **Xuất dữ liệu hành chính:** Xuất danh sách cư dân theo định dạng mẫu chuẩn để khai báo tạm trú tạm vắng với cơ quan chức năng.

* **Quy trình đặt cọc giữ chỗ:** Tiếp nhận tiền cọc, tự động khóa phòng, thiết lập hạn chót ký hợp đồng; quá hạn tự động hủy giữ phòng hoặc xử lý hoàn/mất cọc.

* **Khởi tạo hợp đồng thuê:** Thiết lập thời hạn thuê, giá thuê chốt, số tiền cọc bảo đảm, chu kỳ thanh toán (1, 3, 6 tháng), ngày chốt tiền cố định hàng tháng; xuất file hợp đồng mẫu định dạng PDF.

* **Cảnh báo hợp đồng sắp hết hạn:** Tự động quét và đẩy danh sách cảnh báo các phòng sắp hết hạn trước 30 ngày và 15 ngày.

* **Quyết toán trả phòng:**

  * Đối chiếu danh mục tài sản bàn giao ban đầu, ghi nhận hư hỏng/mất mát và tính phí đền bù.

  * Tự động lấy chỉ số điện nước cuối cùng từ công tơ Wi-Fi để tính tiền chốt kỳ.

  * Hệ thống tự động tính toán: 

### **3\. Kiểm soát Ra/Vào & Cổng Vân tay**

* **Đồng bộ mã vân tay:** Liên kết mã định danh sinh trắc học (Biometric ID) của thiết bị phần cứng với hồ sơ cư dân tương ứng trong cơ sở dữ liệu.

* **Tự động kích hoạt/thu hồi quyền ra vào:** Khi ký hợp đồng hoặc cọc thành công, quyền ra vào tự động kích hoạt. Khi hợp đồng kết thúc/thanh lý, hệ thống tự động khóa mã vân tay để ngăn người cũ ra vào tòa nhà.

* **Nhật ký ra vào thời gian thực:** Giám sát liên tục các lượt quẹt vân tay tại cổng: hiển thị tên, phòng, mốc thời gian và trạng thái (Hợp lệ / Bị từ chối).

* **Cảnh báo an ninh:**

  * Cảnh báo khi một cổng bị quét sai vân tay liên tiếp quá 5 lần.

  * Báo động ra vào trong khung giờ giới nghiêm cấu hình trước (ví dụ: 1:00 AM \- 4:00 AM).

* **Phân tích lưu lượng:** Biểu đồ mật độ người ra vào theo từng khung giờ trong ngày để phục vụ việc điều phối bảo vệ hoặc vận hành thang máy.

### **4\. Giám sát Năng lượng & Công tơ điện Wi-Fi IoT**

* **Liên kết thiết bị IoT:** Gắn mã công tơ điện thông minh (Serial Number / MQTT Topic) vào từng phòng tương ứng.

* **Giám sát tải điện trực tiếp:** Hiển thị công suất tiêu thụ tức thời (W), điện áp (V), cường độ dòng điện (A) và số điện tích lũy (kWh) của toàn bộ các phòng trên Dashboard.

* **Chốt chỉ số tự động 100% :** Đúng 23:59 ngày chốt số hàng tháng, hệ thống tự động chụp và đóng băng chỉ số kWh từ công tơ Wi-Fi của từng phòng để đưa vào tính hóa đơn, loại bỏ hoàn toàn việc nhân viên đi ghi thủ công.

* **Cảnh báo quá tải/nguy cơ chập cháy:** Khi công suất tiêu thụ của một phòng vượt ngưỡng an toàn cấu hình trước, hệ thống kích hoạt cảnh báo đỏ trên màn hình và gửi thông báo khẩn cấp đến kỹ thuật viên.

### **5\. Dịch vụ & Cấu hình Đơn giá**

* **Bảng giá dịch vụ đa dạng:**

  * *Theo phòng:* Wifi, dọn vệ sinh hành lang.

  * *Theo đầu người:* Tiền rác, tiền nước sinh hoạt (nếu không dùng đồng hồ).

  * *Theo phương tiện:* Xe máy, ô tô (quản lý theo biển số xe).

* **Engine tính giá lũy tiến bậc thang:** Hỗ trợ tính tiền điện nước theo các bậc thang tùy biến (Bậc 1, Bậc 2, Bậc 3...) chuẩn biểu giá điện nhà nước hoặc giá cố định theo kWh

* **Nhập số liệu dự phòng:** Cung cấp giao diện bảng tính nhập nhanh chỉ số điện nước thủ công (kèm tính năng bắt buộc tải ảnh chụp đồng hồ) dành cho những phòng chưa lắp công tơ thông minh.

### **6\. Quản lý Vòng đời & Lịch Bảo trì Thiết bị Định kỳ**

* **Danh mục thiết bị cần bảo trì:** Quản lý toàn bộ thiết bị điện có chu kỳ khấu hao/vệ sinh: Điều hòa, máy giặt chung, bình nóng lạnh, bình cứu hỏa hành lang, máy bơm nước tòa nhà.

* **Thiết lập chu kỳ linh hoạt:** Cài đặt tần suất bảo dưỡng riêng cho từng dòng thiết bị (ví dụ: Vệ sinh máy lạnh 6 tháng/lần, Tẩy lồng máy giặt 3 tháng/lần, Bảo trì bình nóng lạnh 12 tháng/lần).

* **Cơ chế Cảnh báo & Nhắc việc tự động:**

  * **Background Job chạy hàng ngày:** Quét hạn bảo trì của tất cả thiết bị trong toàn bộ các cơ sở.

  * **Popup & Huy hiệu trên Dashboard:** Khi quản lý đăng nhập hệ thống, hiển thị ngay bảng popup danh sách thiết bị đến hạn bảo trì trong vòng 7 ngày tới hoặc đã quá hạn.

  * **Gửi thông báo tự động:** Tự động gửi email thông báo danh sách thiết bị đến kỳ vệ sinh/thay mới cho Trưởng ban quản lý hoặc đối tác kỹ thuật ngoài.

* **Ghi nhận lịch sử can thiệp:** Sau khi bảo trì xong, nhân viên nhập chi phí phát sinh, đính kèm hóa đơn/ảnh bảo dưỡng; hệ thống tự động cộng chu kỳ để sinh ra hạn bảo trì tiếp theo.

### **7\. Hóa đơn, Gạch nợ & Thu chi**

* **Sinh hóa đơn hàng loạt bằng hàng đợi:** Quét toàn bộ phòng đang thuê để tự động gom: Tiền phòng \+ Dịch vụ cố định \+ Tiền xe \+ Tiền điện (lấy tự động từ công tơ Wi-Fi) \+ Tiền nước \+ Nợ cũ chỉ với 1 cú click chuột qua Redis/Queue.

* **Mã VietQR động cho từng hóa đơn:** Tự động tạo mã QR thanh toán ngân hàng có nhúng sẵn số tiền chính xác và mã hóa đơn vào nội dung chuyển khoản.

* **Tự động gạch nợ tức thì:** Khi cư dân quét mã chuyển khoản thành công, hệ thống nhận tín hiệu Webhook từ cổng thanh toán/ngân hàng, tự động xác thực và chuyển hóa đơn sang trạng thái **ĐÃ THANH TOÁN** mà không cần đối soát bằng tay.

* **Gạch nợ thủ công:** Hỗ trợ ghi nhận các trường hợp nộp tiền mặt hoặc chuyển khoản trực tiếp (nhập số tiền, đính kèm biên lai).

* **Sổ quỹ thu \- chi vận hành:** Ghi chép các khoản chi phí định kỳ hoặc đột xuất của tòa nhà (tiền sửa máy bơm, mua vật tư, trả lương bảo vệ) để tính toán dòng tiền ròng.

### **8\. Vận hành Sự cố & Phản ánh**

* **Tiếp nhận ticket:** Xem danh sách yêu cầu sửa chữa từ cư dân kèm phân loại (Điện, Nước, Khóa cửa, Thiết bị điện lạnh), mức độ ưu tiên, ảnh chụp/video hư hỏng.

* **Bảng điều phối Kanban:** Kéo thả xử lý ticket theo các cột trạng thái: Chờ tiếp nhận \-\> Đang xử lý \-\> Đã hoàn thành \-\> Đóng.

* **Phân bổ chi phí sửa chữa:** Xác định chi phí do Chủ nhà bảo hành chịu hay kết chuyển vào hóa đơn kỳ tiếp theo của Khách thuê (nếu do lỗi người dùng làm hỏng).

### **9\. Báo cáo Thống kê & Phân tích Quản trị**

* **Chỉ số kinh doanh cốt lõi:**

  * Tỷ lệ lấp đầy phòng.

  * Doanh thu dự kiến so với Doanh thu thực tế đã thu.

  * Tổng tiền nợ đọng và danh sách các phòng quá hạn thanh toán.

* **Biểu đồ trực quan:**

  * Biểu đồ cột: Doanh thu theo từng tháng (bóc tách riêng tiền phòng và tiền dịch vụ).

  * Biểu đồ tiêu thụ năng lượng: Tổng lượng điện/nước toàn tòa nhà qua các tháng để giám sát thất thoát hoặc rò rỉ.

  * Tỷ trọng cơ cấu phòng (Đang ở, Trống, Đang sửa chữa).

### **10\. Quản trị Hệ thống & Phân quyền**

* **Phân quyền người dùng:**

  * Super Admin / Chủ nhà: Toàn quyền tài chính, cấu hình giá, xem báo cáo doanh thu, duyệt xóa dữ liệu.

  * Quản lý cơ sở: Quản lý khách, tạo hợp đồng, vận hành hóa đơn, xử lý sự cố.

  * Kỹ thuật viên / Bảo vệ: Chỉ có quyền giám sát nhật ký ra vào, xem lịch bảo trì thiết bị và tiếp nhận ticket sửa chữa.

* **Nhật ký hệ thống:** Ghi lại toàn bộ hành vi nhạy cảm: Ai đã sửa chỉ số điện, ai thay đổi giá phòng, ai bấm xóa hợp đồng kèm mốc thời gian (timestamp).

## **PHÂN HỆ II: DÀNH CHO CƯ DÂN**

### **1\. Quản lý Tài khoản & Phòng ở**

* Đăng nhập an toàn bằng Số điện thoại/Email và mật khẩu (hoặc mã OTP).

* Tra cứu thông tin hợp đồng đang thuê: Ngày bắt đầu, ngày hết hạn, số tiền cọc đang gửi tại ban quản lý.

* Xem danh sách trang thiết bị và tài sản đã bàn giao trong phòng.

### **2\. Giám sát Năng lượng Realtime**

* **Đồng hồ công suất tức thời :** Xem trực tiếp công suất các thiết bị đang chạy trong phòng tại thời điểm mở app 

* **Biểu đồ tiêu thụ theo ngày/giờ:** Theo dõi chi tiết lượng điện tiêu thụ trong ngày để biết khung giờ nào dùng nhiều nhất.

* **Dự báo tiền điện tạm tính:** Hệ thống tự động nhân số kWh đã dùng từ đầu tháng theo bảng giá bậc thang để hiển thị số tiền điện ước tính cần trả đến thời điểm hiện tại.

### **3\. Tra cứu Hóa đơn & Thanh toán Trực tuyến**

* Nhận thông báo tự động ngay khi có hóa đơn tháng mới.

* Bảng kê chi tiết, minh bạch:

  * Tiền phòng.

  * Tiền điện: Chỉ số đầu kỳ, chỉ số cuối kỳ, số điện tiêu thụ, đơn giá từng bậc thang.

  * Tiền nước và các khoản phí dịch vụ chung.

* **Nút bấm thanh toán VietQR:** Bấm thanh toán sẽ hiển thị mã VietQR động, cư dân lưu ảnh hoặc quét trực tiếp từ app ngân hàng; hệ thống gạch nợ tức thì mà không cần chụp màn hình gửi cho chủ nhà.

* Tải hóa đơn điện tử định dạng PDF về máy.

* Xem lại lịch sử các hóa đơn và biên lai các tháng trước.

### **4\. Nhật ký Ra/Vào Cá nhân & An ninh**

* Cư dân có thể tự tra cứu lịch sử quẹt vân tay ra vào cổng của chính mình hoặc các thành viên cùng phòng để đối chiếu an ninh khi cần thiết.

### **5\. Gửi Yêu cầu Báo hỏng & Phản ánh**

* Tạo phiếu báo hỏng thiết bị trực tiếp từ phòng: Chọn danh mục hư hỏng, mô tả chi tiết, chụp ảnh/quay video hiện trường.

* Theo dõi tiến độ sửa chữa: Thông báo khi ban quản lý tiếp nhận yêu cầu và khi thợ bắt đầu đến sửa.

* Đánh giá và xác nhận: Chấm điểm hài lòng (1 đến 5 sao) và để lại phản hồi sau khi sự cố được khắc phục.

### **6\. Bảng tin Tòa nhà**

* Xem các thông báo chung từ Ban quản lý: Lịch cắt điện/nước bảo trì, lịch vệ sinh bể ngầm, nội quy phòng cháy chữa cháy, thông báo họp cư dân.