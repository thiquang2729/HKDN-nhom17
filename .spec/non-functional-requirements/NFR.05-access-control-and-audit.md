## NFR.05: Phân quyền và nhật ký kiểm toán

## Requirement

**ID:** NFR.05  
**Title:** Kiểm soát truy cập và ghi nhật ký hành động nhạy cảm  
**Category:** Security  
**Priority:** Must Have  
**Status:** Approved  

### Statement

The HKDN Apartment Management System shall enforce role- and tenant-scoped access for protected operations and record every security-sensitive action with the actor, tenant, action, target and time.

## Traceability

| Traces To | ID | Description |
|-----------|-----|-------------|
| Business Context | BP-003 | Cô lập dữ liệu đa người thuê |
| Applies To FRs | FR.00.1.1, FR.00.2.1, FR.00.2.2, FR.02.4.1, FR.03.1.1, FR.03.1.2, FR.03.2.1, FR.08.1.1 | Các thao tác quản trị, thanh toán, ra vào và xuất dữ liệu nhạy cảm |

## Measurement Criteria

- **Target:** 100% chức năng được bảo vệ có kiểm tra quyền theo vai trò và tenant; 100% thao tác nhạy cảm tạo được bản ghi kiểm toán.
- **Minimum Acceptable:** Không có thao tác trái quyền thành công trong bộ kiểm thử truy cập; bản ghi kiểm toán có đủ actor, tenant, action, target và time.
- **Measurement Method:** Automated authorization tests, audit-log completeness reports and periodic security review.

## Acceptance Criteria

- [ ] Người dùng không có quyền không thể thực hiện thao tác ngoài vai trò hoặc tenant của mình.
- [ ] Các thao tác nhạy cảm bị từ chối hoặc thành công đều có bản ghi kiểm toán đầy đủ actor, tenant, action, target và time.
- [ ] Bản ghi kiểm toán không thể bị người dùng nghiệp vụ sửa hoặc xóa trực tiếp.

## Implementation Notes

<!-- Construction details belong in .spec/design/. -->

---
*Created: 2026-09-22*  
*Last Updated: 2026-09-22*
