# Customer Problems: HKDN Apartment Management System

**Version:** 1.1.0 | **Created:** 2026-09-13 | **Last Updated:** 2026-09-13  
**Domain:** WHY — Khẳng định lý do vì sao hệ thống cần được xây dựng  
**Prerequisite:** [00-business-context.md](file:///d:/Dev/Code/HKDN/.spec/00-business-context.md)

---

## Danh mục Customer Problems đã chuẩn hóa

| CP ID | Phát biểu chuẩn hóa | Phân loại | Chủ thể |
|---|---|---|---|
| **CP.00** | Ban quản lý **phải (must)** kiểm soát thống nhất trạng thái mặt bằng, tiền đặt cọc và vòng đời hợp đồng thuê **nếu không** sẽ xảy ra tình trạng trùng lặp phòng, thất thoát tiền cọc và thiếu căn cứ dữ liệu để vận hành. | **Obligation** | Ban quản lý cơ sở |
| **CP.01** | Ban quản lý **phải (must)** ghi nhận chỉ số điện năng chính xác và đúng thời điểm chốt kỳ hoặc thanh lý phòng **nếu không** sẽ thất thoát doanh thu, tốn nhân lực và gây tranh chấp với cư dân. | **Obligation** | Ban quản lý cơ sở |
| **CP.02** | Ban quản lý **phải (must)** xác minh tính hợp lệ của giao dịch thanh toán và cập nhật công nợ theo từng phòng **nếu không** sẽ đối mặt với giao dịch giả mạo và tốn nhiều thời gian đối soát. | **Obligation** | Ban quản lý / Chủ nhà |
| **CP.03** | Ban quản lý **phải (must)** bảo đảm quyền ra vào phù hợp với trạng thái cư trú và hợp đồng thuê **nếu không** người thuê cũ hoặc người lạ có thể ra vào trái phép, gây mất an toàn tài sản. | **Obligation** | Ban quản lý & Cư dân |
| **CP.04** | Cư dân **kỳ vọng (expects)** có thông tin kịp thời và dễ hiểu về mức tiêu thụ điện và chi phí dự kiến **nếu không** họ sẽ nghi ngờ cách tính tiền và bất ngờ khi nhận hóa đơn cuối tháng. | **Expectation** | Cư dân tòa nhà |
| **CP.05** | Cư dân và ban quản lý **kỳ vọng (expects)** các sự cố, lịch bảo trì, kết quả nghiệm thu và chi phí liên quan được theo dõi thống nhất **nếu không** chất lượng sống suy giảm, thiết bị nhanh xuống cấp và người thuê có thể chấm dứt hợp đồng sớm. | **Expectation** | Cư dân & Ban quản lý |
| **CP.06** | Ban quản lý và cư dân **kỳ vọng (expects)** có một kênh chính thức để phát và tiếp nhận thông báo của tòa nhà **nếu không** cư dân sẽ bỏ lỡ thông tin vận hành quan trọng, gây xáo trộn và khiếu nại. | **Expectation** | Ban quản lý & Cư dân |
| **CP.07** | Chủ nhà/Nhà đầu tư **hy vọng (hopes)** có số liệu hợp nhất về tỷ lệ lấp đầy, doanh thu và công nợ theo thời gian phù hợp **nếu không** quyết định điều hành và mở rộng chuỗi sẽ chậm trễ do dữ liệu phân mảnh. | **Hope** | Chủ nhà / Nhà đầu tư |
| **CP.08** | Ban quản lý cơ sở **phải (must)** cung cấp dữ liệu cư trú chính xác và đúng hạn cho cơ quan có thẩm quyền **nếu không** sẽ vi phạm quy định, bị xử phạt và gia tăng rủi ro an ninh trật tự. | **Obligation** | Ban quản lý cơ sở & Chủ nhà |

> **Quy ước đánh số:** `CP.00` được giữ làm nhóm nghiệp vụ nền tảng của hệ thống; các artifact con sử dụng cùng tiền tố `00` (`CN.00.x`, `FR.00.x.x`). Các nhóm customer problem mới tiếp tục từ `CP.01`.

---

## Chi tiết từng Customer Problem

### CP.00: Quản lý phân mảnh mặt bằng phòng, đặt cọc và hợp đồng thuê
**Statement:** Ban quản lý chuỗi căn hộ/nhà trọ phải (must) kiểm soát thống nhất trạng thái mặt bằng, tiền đặt cọc và vòng đời hợp đồng thuê, nếu không sẽ xảy ra tình trạng trùng lặp phòng, thất thoát tiền cọc và thiếu căn cứ dữ liệu để vận hành.

**Classification:** Obligation (Bắt buộc)  
**Subject:** Ban quản lý cơ sở (Building Management)  

**Consequence if Unsolved:**
- Không nắm bắt được trạng thái phòng trống/đã cọc dẫn đến nhận cọc trùng một phòng cho hai khách.
- Thất thoát tiền cọc bảo đảm và nhầm lẫn ngày bắt đầu tính tiền thuê.
- Quên ngày hết hạn hợp đồng dẫn đến bị động tìm khách thuê lấp chỗ.
- Tranh cãi khi trả phòng do không có biên bản bàn giao tài sản đối soát ban đầu.

**Benefit if Solved:**
- Sơ đồ trực quan Matrix Board cập nhật màu sắc phòng theo thời gian thực.
- Quản lý khép kín quy trình từ Đặt cọc -> Hợp đồng hiệu lực -> Cảnh báo hết hạn -> Quyết toán thanh lý hoàn cọc.
- Cung cấp dữ liệu gốc vững chắc cho các engine chốt bill và kích hoạt cổng vân tay.

---

### CP.01: Thất thoát và sai lệch chỉ số năng lượng
**Statement:** Ban quản lý chuỗi căn hộ/nhà trọ phải (must) ghi nhận chỉ số điện tiêu thụ chính xác và đúng thời điểm chốt kỳ hoặc thanh lý phòng, nếu không sẽ thất thoát doanh thu, tốn kém chi phí nhân sự và gây tranh chấp với cư dân.

**Classification:** Obligation (Bắt buộc)  
**Subject:** Ban quản lý cơ sở (Building Management)  

**Consequence if Unsolved:**
- Thất thoát tiền điện do ghi sai chỉ số, nhân viên ghi gian lận hoặc chậm trễ chốt số.
- Tốn nhiều ngày công nhân sự đi kiểm tra từng phòng mỗi cuối tháng.
- Bất đồng, tranh chấp và khiếu nại kéo dài giữa người thuê và ban quản lý khi chốt tiền cuối tháng hoặc khi trả phòng giữa kỳ.

**Benefit if Solved:**
- Tự động hóa việc chốt số điện đúng 23:59 ngày chốt kỳ đối với công tơ đủ điều kiện và hỗ trợ chốt tức thời khi thanh lý phòng.
- Triệt tiêu sai sót nhập liệu của con người; dữ liệu số điện được đóng băng minh bạch.
- Giảm đáng kể thời gian chốt số hàng tháng và giảm thao tác thủ công.

---

### CP.02: Gian lận và chậm trễ trong đối soát thanh toán
**Statement:** Ban quản lý phải (must) xác minh tính hợp lệ của giao dịch thanh toán và cập nhật công nợ theo từng phòng, nếu không sẽ đối mặt với giao dịch giả mạo và tốn nhiều giờ đối soát thủ công.

**Classification:** Obligation (Bắt buộc)  
**Subject:** Ban quản lý cơ sở & Kế toán chủ nhà (Management & Accountants)  

**Consequence if Unsolved:**
- Thất thoát tiền thuê do khách chụp biên lai chuyển khoản giả mạo (sửa số tiền, sửa ngày tháng).
- Chậm trễ phát hiện nợ đọng, dẫn đến tình trạng khách thuê trả phòng mà vẫn nợ tiền.
- Tốn từ 3 đến 5 ngày công mỗi tháng để so khớp sao kê ngân hàng với danh sách phòng nộp tiền.

**Benefit if Solved:**
- Mỗi hóa đơn có một mã VietQR động riêng; khi ngân hàng báo chuyển khoản thành công, hệ thống tự động gạch nợ ngay lập tức (< 30 giây).
- Hỗ trợ gạch nợ thủ công tiền mặt có đính kèm chứng từ và kiểm toán nghiêm ngặt.
- Dòng tiền thực thu được cập nhật tự động lên hệ thống theo thời gian thực.

---

### CP.03: Lỗ hổng an ninh cổng ra vào và kiểm soát quyền cư trú
**Statement:** Ban quản lý phải (must) bảo đảm quyền ra vào phù hợp với trạng thái cư trú và hợp đồng thuê, nếu không người thuê cũ hoặc người lạ có thể ra vào trái phép, gây mất an toàn và đe dọa tài sản của cư dân hiện hữu.

**Classification:** Obligation (Bắt buộc)  
**Subject:** Ban quản lý tòa nhà & Cư dân (Building Management & Residents)  

**Consequence if Unsolved:**
- Khách thuê đã trả phòng hoặc bị thanh lý hợp đồng vẫn mở được cổng ra vào tòa nhà.
- Khó kiểm soát việc ra vào của người lạ, gia tăng nguy cơ mất cắp tài sản (xe máy, đồ đạc).
- Khi mất mạng, lệnh hủy vân tay bị bỏ sót khiến thiết bị phần cứng vẫn cho người cũ mở cửa.

**Benefit if Solved:**
- Tự động kích hoạt quyền mở cổng khi hợp đồng có hiệu lực và đến ngày nhận phòng; tự động thu hồi ngay khi kết thúc/thanh lý.
- Có hàng đợi Hardware Command Queue đảm bảo lệnh xóa vân tay được ưu tiên thực thi ngay khi thiết bị có mạng trở lại.
- Giám sát nhật ký ra vào theo thời gian thực và phát hiện kịp thời các cảnh báo an ninh.

---

### CP.04: Thiếu minh bạch trong giám sát chi phí năng lượng
**Statement:** Cư dân kỳ vọng (expects) có thông tin kịp thời và dễ hiểu về mức tiêu thụ điện và chi phí dự kiến, nếu không họ sẽ hoài nghi về cách tính tiền và bất ngờ khi nhận hóa đơn cuối tháng.

**Classification:** Expectation (Kỳ vọng)  
**Subject:** Cư dân thuê phòng (Residents / Tenants)  

**Benefit if Solved:**
- Cư dân có thể mở app xem công suất tiêu thụ tức thời (W) và biểu đồ điện năng theo ngày/giờ.
- Hệ thống tự động tính và hiển thị dự báo tiền điện tạm tính theo bảng giá bậc thang đồng nhất với hóa đơn phát hành.

---

### CP.05: Chậm trễ trong tiếp nhận và giải quyết sự cố, bảo trì tài sản
**Statement:** Cư dân và ban quản lý kỳ vọng (expects) các sự cố, lịch bảo trì, kết quả nghiệm thu và chi phí liên quan được theo dõi thống nhất, nếu không chất lượng sống suy giảm, thiết bị nhanh xuống cấp và người thuê có thể chấm dứt hợp đồng sớm.

**Classification:** Expectation (Kỳ vọng)  
**Subject:** Cư dân & Ban quản lý cơ sở (Residents & Facility Managers)  

**Benefit if Solved:**
- Cư dân tạo ticket báo hỏng đính kèm ảnh/video; ban quản lý điều phối qua bảng Kanban; cư dân nghiệm thu và chấm điểm hài lòng.
- Tự động nhắc việc bảo trì thiết bị định kỳ trước 7 ngày.
- Chi phí khách chịu được đẩy vào Sổ phụ thu tách biệt (Ledger), không gây coupling với hóa đơn.

---

### CP.06: Thiếu kênh truyền thông và bảng tin tòa nhà tập trung
**Statement:** Ban quản lý và cư dân kỳ vọng (expects) có một kênh chính thức để phát và tiếp nhận thông báo của tòa nhà, nếu không cư dân sẽ bỏ lỡ thông tin vận hành quan trọng gây xáo trộn và khiếu nại.

**Classification:** Expectation (Kỳ vọng)  
**Subject:** Ban quản lý tòa nhà & Cư dân (Building Management & Residents)  

---

### CP.07: Báo cáo quản trị và kiểm soát dòng tiền chuỗi cơ sở bị phân mảnh
**Statement:** Chủ nhà/Nhà đầu tư hy vọng (hopes) có số liệu hợp nhất về tỷ lệ lấp đầy, doanh thu và công nợ theo thời gian phù hợp, nếu không quyết định điều hành và mở rộng chuỗi sẽ chậm trễ do dữ liệu phân mảnh.

**Classification:** Hope (Mong muốn)  
**Subject:** Chủ nhà / Nhà đầu tư chuỗi BĐS (Property Owners / Investors)  

---

### CP.08: Rủi ro pháp lý và xử phạt hành chính do chậm trễ hoặc sai sót trong đăng ký tạm trú
**Statement:** Ban quản lý cơ sở phải (must) cung cấp dữ liệu cư trú chính xác và đúng hạn cho cơ quan có thẩm quyền, nếu không sẽ vi phạm quy định, bị xử phạt và tiềm ẩn nguy cơ mất an ninh trật tự địa bàn.

**Classification:** Obligation (Bắt buộc tuân thủ pháp luật)  
**Subject:** Ban quản lý cơ sở & Chủ nhà (Building Management & Property Owners)  

**Consequence if Unsolved:**
- Bị xử phạt vi phạm hành chính theo quy định của Luật Cư trú do chậm trễ đăng ký tạm trú cho người thuê mới.
- Tốn nhiều thời gian tổng hợp thủ công thông tin cư dân, CCCD, quê quán từ các hợp đồng giấy rời rạc mỗi khi có đợt kiểm tra hành chính.
- Nguy cơ rò rỉ dữ liệu cá nhân cư dân khi chia sẻ tệp dữ liệu không an toàn (vi phạm Nghị định 13/2023/NĐ-CP).

**Benefit if Solved:**
- Xuất dữ liệu cư dân tức thời theo đúng định dạng biểu mẫu Excel chuẩn của cơ quan Công an chỉ với 1 click.
- Hỗ trợ tuân thủ quy định về cư trú và bảo vệ an toàn thông tin dữ liệu định danh cư dân.
