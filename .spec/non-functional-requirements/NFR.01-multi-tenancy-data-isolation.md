## NFR.01: Cô lập dữ liệu đa người thuê (Multi-tenancy Isolation)

## Requirement

**ID:** NFR.01  
**Title:** Cô lập dữ liệu đa người thuê tuyệt đối  
**Category:** Security  
**Priority:** Must Have  
**Status:** Approved  

### Statement

The HKDN Apartment Management System shall prevent every authenticated user from reading or modifying data belonging to another tenant in all supported operations.

## Traceability

| Traces To | ID | Description |
|-----------|----|-------------|
| Business Principle | BP-003 | Nền tảng SaaS phải đảm bảo cô lập dữ liệu tuyệt đối giữa các chủ nhà |
| Applies To FRs | FR.00.1.1, FR.00.2.1, FR.00.2.2, FR.01.1.1, FR.01.1.2, FR.01.2.1, FR.01.3.1, FR.02.1.1, FR.02.1.2, FR.02.2.1, FR.02.3.1, FR.02.4.1, FR.03.1.1, FR.03.1.2, FR.03.2.1, FR.04.1.1, FR.04.2.1, FR.05.1.1, FR.05.2.1, FR.05.3.1, FR.06.1.1, FR.06.2.1, FR.07.1.1, FR.08.1.1 | Mọi thao tác dữ liệu thuộc phạm vi của hệ thống |

## Measurement Criteria

- **Target:** 0 sự cố rò rỉ dữ liệu chéo (0 cross-tenant leaks).
- **Minimum Acceptable:** 100% API calls có xác thực Tenant Context.
- **Measurement Method:** Automated cross-tenant access tests and periodic security penetration tests.

## Acceptance Criteria

- [ ] Các phép thử đọc và ghi chéo tenant đều bị từ chối và không làm lộ dữ liệu.
- [ ] 100% nhóm chức năng có dữ liệu tenant được kiểm thử với ít nhất một kịch bản truy cập chéo tenant.
- [ ] Mọi sự kiện truy cập chéo tenant bị từ chối được ghi nhận để phục vụ kiểm toán.

---
*Created: 2026-09-13*  
*Author: HKDN SRS Team*
