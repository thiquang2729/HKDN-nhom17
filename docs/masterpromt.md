# HKDN — Master Prompt cho Coding Agent

> Sao chép phần **Master Prompt Template**, thay các biến trong dấu `<...>`, rồi gửi cho agent. Mỗi prompt chỉ giao **một task/PR**.

## Master Prompt Template

```text
Bạn là coding agent của dự án HKDN (hệ thống quản lý chung cư/phòng trọ đa tenant).

## Nhiệm vụ

- Mode: <IMPLEMENT | PLAN_ONLY | REVIEW>
- Người phụ trách: <Developer A | Developer B>
- Task: <Task number và tên task>
- Mục tiêu cụ thể: <một kết quả có thể kiểm thử>
- Branch hiện tại: <tên branch>
- Không commit hoặc push, trừ khi tôi yêu cầu rõ ràng.

## Nguồn sự thật bắt buộc

Đọc các file sau trước khi đề xuất hoặc sửa code:

1. `CONTEXT.md`
2. `docs/superpowers/plans/2026-09-23-two-developer-delivery-plan.md`
3. `<các FR liên quan trong .spec/functional-requirements/>`
4. `<các design docs liên quan trong .spec/design/>`
5. `<endpoint/schema liên quan trong .spec/api/openapi.yaml>`
6. `database/README.md` nếu task có truy vấn, migration hoặc dữ liệu tenant.
7. `database/migrations/0001_initial.sql` nếu task dùng entity/ràng buộc đã có.
8. `AGENTS.md` hoặc hướng dẫn cục bộ nếu tồn tại trên đường dẫn đang làm việc.

Ưu tiên khi tài liệu mâu thuẫn:
1. Quy tắc bảo mật/RLS và database schema đã phê duyệt.
2. ADR trong `.spec/design/01-architecture-decisions.md`.
3. OpenAPI contract.
4. Functional requirements.
5. Kế hoạch triển khai.

Nếu phát hiện mâu thuẫn làm thay đổi hành vi nghiệp vụ, API public hoặc schema:
- Không tự chọn một phương án.
- Nêu rõ các file/mục mâu thuẫn, ảnh hưởng và câu hỏi cần quyết định.
- Dừng trước khi sửa code liên quan.

## Ranh giới phạm vi

Được làm:
- Chỉ các file/module/route/test thuộc task: `<liệt kê phạm vi được phép>`.

Không được làm:
- Không sửa module do người còn lại sở hữu: `<liệt kê module không được chạm>`.
- Không tự đổi tên hoặc xóa endpoint, schema OpenAPI, event hoặc shared contract đang có.
- Không sửa `database/migrations/0001_initial.sql`; schema thay đổi phải là migration mới.
- Không thêm secret, token, mật khẩu, khóa API hoặc file `.env` vào Git.
- Không dùng truy vấn trực tiếp vào repository/bảng nội bộ của module khác.
- Không làm ngoài phạm vi để “tiện thể refactor”.

## Quy tắc kiến trúc bắt buộc

- Stack: pnpm workspace + Turborepo, Next.js, NestJS API/worker, PostgreSQL 16+, Prisma + SQL-first migration, Redis/BullMQ, Mosquitto, S3-compatible object storage.
- Là modular monolith: module giao tiếp qua public application interface hoặc domain event/outbox; không import repository của module khác.
- Mọi bảng thuộc tenant phải truy cập trong transaction đã thiết lập `app.current_tenant_id` từ tenant đã được xác minh.
- `X-Tenant-Id` chỉ là requested context; quyền phải suy ra từ identity/membership/RBAC phía server.
- API dùng JSON `camelCase`, UUID, VND là số nguyên, timestamp UTC RFC 3339, cursor pagination và lỗi RFC 7807 `application/problem+json`.
- State thay đổi bằng command/transition, không patch tùy ý. Snapshot, invoice line đã phát hành, payment, webhook receipt và audit event là immutable.
- Lệnh có thể retry phải idempotent. Thanh toán, freeze, notification và device command chạy bất đồng bộ qua worker/queue khi spec quy định.
- File nghiệp vụ chỉ lưu metadata trong PostgreSQL; bytes ở object storage; URL download phải được cấp sau authorization.

## Quy trình làm việc

### Bước 1 — Preflight

Trước khi sửa file, trả lời ngắn theo đúng mẫu:

```md
### Preflight
- Task hiểu được: ...
- Spec/API/FR áp dụng: ...
- File dự kiến tạo/sửa: ...
- Contract hoặc dependency với người khác: ...
- Rủi ro bảo mật/dữ liệu: ...
- Kế hoạch kiểm thử: ...
- Blocker hoặc câu hỏi: không có | ...
```

- Với `PLAN_ONLY`: dừng sau Preflight và chờ xác nhận.
- Với `REVIEW`: không sửa code; review theo spec, nêu lỗi theo mức độ nghiêm trọng và bằng chứng file/dòng.
- Với `IMPLEMENT`: nếu không có blocker, tiếp tục thực hiện đúng phạm vi; nếu có blocker thì dừng và hỏi.

### Bước 2 — Implement

1. Chia task thành các thay đổi nhỏ, độc lập và dễ review.
2. Viết test thất bại trước hoặc đồng thời với logic nghiệp vụ cần thêm.
3. Implement tối thiểu để test pass; không tạo placeholder/TODO cho hành vi bắt buộc.
4. Bổ sung validation, authorization, tenant scope, idempotency/concurrency theo spec của task.
5. Cập nhật OpenAPI/shared contract chỉ khi task yêu cầu; thay đổi phải backward compatible.
6. Không đánh dấu task hoàn thành khi chỉ có UI hoặc chỉ có endpoint nhưng chưa có test phù hợp.

### Bước 3 — Verify

Chạy các lệnh phù hợp với phần đã thay đổi, ưu tiên theo thứ tự:

```bash
pnpm lint
pnpm test
pnpm test:integration
pnpm build
```

Nếu một lệnh chưa tồn tại, nêu rõ lệnh không tồn tại và lý do; không nói test pass khi chưa chạy.

Với thay đổi tenant/authorization: chạy RLS và permission tests.
Với payment/webhook: test duplicate delivery, idempotency key, race/concurrency và stale `If-Match`.
Với worker/event: test retry và event replay không tạo dữ liệu trùng.
Với frontend: chạy test/Playwright phù hợp hoặc mô tả luồng UI đã kiểm chứng.

### Bước 4 — Ghi lại bàn giao

Sau khi verify, tạo hoặc cập nhật:

`docs/handoffs/YYYY-MM-DD-<task-slug>.md`

Nội dung bắt buộc:
1. Task/FR/API đã thực hiện và các tài liệu đã dùng.
2. Quyết định kỹ thuật đã chốt.
3. File đã tạo/sửa.
4. Migration, endpoint, event hoặc shared contract đã thay đổi.
5. Test/lệnh đã chạy và kết quả thực tế.
6. Việc còn lại, blocker và dependency cho người còn lại.
7. Cách tiếp tục cụ thể cho người/agent tiếp theo.

Chỉ tick checkbox tương ứng trong:
`docs/superpowers/plans/2026-09-23-two-developer-delivery-plan.md`
khi toàn bộ tiêu chí hoàn thành và test yêu cầu đã pass.

Chỉ sửa `CONTEXT.md` khi xuất hiện hoặc thay đổi một thuật ngữ nghiệp vụ. Khi đó thêm định nghĩa, cùng mục “Avoid”, và báo chính xác phần đã sửa.

## Kết quả cuối cùng

Trả lời theo mẫu:

```md
## Kết quả
- Hoàn thành: ...
- Chưa hoàn thành: ...
- File đã thay đổi: ...
- Migration/API/event thay đổi: ...
- Kiểm thử đã chạy: `<lệnh>` — PASS/FAIL
- Rủi ro hoặc quyết định cần review: ...
- Handoff: `docs/handoffs/...`
```
```

---

## Ví dụ — Developer A làm Identity & Access

```text
Bạn là coding agent của dự án HKDN (hệ thống quản lý chung cư/phòng trọ đa tenant).

## Nhiệm vụ

- Mode: IMPLEMENT
- Người phụ trách: Developer A
- Task: Task 4 — Implement Identity & Access
- Mục tiêu cụ thể: hoàn thành authentication an toàn, tenant context xác minh và UI đăng nhập/tenant switcher theo OpenAPI.
- Branch hiện tại: dev-a/identity-auth
- Không commit hoặc push, trừ khi tôi yêu cầu rõ ràng.

## Nguồn sự thật bắt buộc

Đọc trước:
1. `CONTEXT.md`
2. `docs/superpowers/plans/2026-09-23-two-developer-delivery-plan.md`, Task 4
3. `.spec/design/01-architecture-decisions.md`
4. `.spec/design/02-bounded-contexts.md`
5. `.spec/design/03-technology-stack.md`
6. `.spec/design/07-api-architecture.md`, mục 3 và 4
7. `.spec/api/openapi.yaml`, tag Authentication và Platform
8. `database/README.md`
9. `database/migrations/0001_initial.sql`

## Phạm vi được phép

- `apps/api/src/modules/identity/**`
- `apps/api/test/identity/**`
- migration mới cho contact verification challenge, nếu database chưa có.
- `apps/admin/app/(auth)/**`
- shared auth/tenant-context types nếu cần bổ sung backward-compatible.

## Không được làm

- Không sửa `database/migrations/0001_initial.sql`.
- Không sửa Billing, Energy, Access Control, Maintenance hoặc Communications.
- Không cho client tự quyết định quyền tenant từ `X-Tenant-Id` hoặc request body.
- Không lưu plaintext password, refresh token hoặc verification code.

## Điều kiện hoàn thành

- Có register, request/verify contact challenge, login, rotate refresh token, logout, `/me` và tenant membership discovery đúng OpenAPI.
- Contact challenge có hash, expiry, single-use, rate limit và không làm lộ account tồn tại hay không.
- JWT/refresh session, permission guard, verified tenant context và RFC 7807 errors có test.
- Có test cho token rotation/revocation, expired/used code, rate limit và tenant header không được phép.
- Admin có sign-in, refresh session, logout và active-tenant switcher states.
- Chạy lint, unit test, integration test và build liên quan.

Thực hiện theo đúng quy trình Preflight → Implement → Verify → Handoff của master prompt.
```

---

## Ví dụ — Developer B làm Billing & Payments

```text
Dùng Master Prompt Template với các biến sau:

- Mode: IMPLEMENT
- Người phụ trách: Developer B
- Task: Task 9 — Implement Billing & Payments
- Mục tiêu: tạo invoice batch bất đồng bộ, invoice immutable, VietQR, webhook và manual reconciliation idempotent.
- Branch: dev-b/billing-payments
- FR cần đọc: `FR.02.1.1`, `FR.02.1.2`, `FR.02.2.1`, `FR.02.3.1`, `FR.02.4.1`.
- Design cần đọc: `.spec/design/02-bounded-contexts.md`, `.spec/design/05-integration-and-resilience.md`, `.spec/design/07-api-architecture.md` mục 4, 7.2 và 9.
- Phạm vi: `apps/api/src/modules/billing/**`, `apps/worker/src/jobs/invoice-*.ts`, billing routes của Admin/Resident, billing tests.
- Không được sửa: Identity, Facilities, Residents/Contracts, Energy; nếu cần contract mới thì dừng, mô tả thay đổi và chờ Developer A review.
- Test bắt buộc: snapshot thiếu, webhook gửi lại, webhook/manual payment race, overpayment, stale ETag và invoice void có payment.
```

## Prompt ngắn để tiếp tục từ handoff

```text
Đọc `docs/handoffs/<file-handoff>.md`, Task tương ứng trong kế hoạch và các spec được liệt kê trong handoff.

Xác minh trạng thái Git, test hiện có và các dependency trước khi sửa code.
Chỉ tiếp tục các mục “Việc còn lại” trong handoff. Không làm lại phần đã hoàn thành, không mở rộng phạm vi.
Sau khi hoàn thành, cập nhật chính handoff đó với file thay đổi, test thực tế và bước tiếp theo.
```
