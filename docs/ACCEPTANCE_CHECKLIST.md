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
