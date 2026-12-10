# Kiểm tra chất lượng & kiểm thử dự án

**Cập nhật:** 2026-12-10.

## 1. Bộ lệnh kiểm tra runtime hiện hành (MySQL / Express 5 / React Vite)

Chạy tại thư mục gốc dự án:

```powershell
# Kiểm tra schema Prisma MySQL (29 models)
npm run db:validate

# Kiểm tra liên kết tài liệu Markdown và kiểm tra chung
node tools/check-docs.mjs
npm run check

# Kiểm tra TypeScript, ESLint và Build toàn workspace
npm run typecheck
npm run lint
npm run build

# Chạy toàn bộ unit & route tests Backend (Vitest + Supertest)
npm test

# Chạy kịch bản kiểm thử tích hợp trên MySQL thật (tạo DB tạm hkdn_check_... rồi tự xóa)
npm run test:mysql
```

- Các bài kiểm thử tự động bao phủ: `pricing`, `utilities`, `billing` (proration, preflight, batch, void, PDF), `payments` (thu thủ công, tiền thừa, `apipay.test.ts` xác thực HMAC & đối soát webhook), `debts`, `cash-ledger`, `tickets`, `communications` (bảng tin & room chat), `reports`, `settings` (cơ sở & `roomCount` theo tầng), `files` (R2/local, magic bytes, phân quyền Presigned URL), `outbox`.
- `npm run test:mysql` chạy `tools/test-portal.mjs` trên một database MySQL tạm, kiểm tra luồng đầu cuối auth, phòng, cư dân, hợp đồng, chỉ số R2, hóa đơn và quyết toán mà không ảnh hưởng `hkdn_db`.

## 2. Kiểm tra đặc tả & di sản thiết kế ban đầu

- `node tools/check-docs.mjs`: kiểm tra toàn bộ tệp `.md` trong repo (cân bằng code fence và không có liên kết nội bộ bị gãy).
- `npx spectral lint .spec/api/openapi.yaml`: kiểm tra cú pháp OpenAPI 3.1 *(lưu ý: `openapi.yaml` hiện chưa đồng bộ hết các endpoint mới thêm trên nhánh thực tế như `/me/files/*`, `/webhooks/apipay`, `/mc/chat/*`, `/me/admin/notifications*`)*.
- Thư mục `database/internal/` và `verification/package-checks.json` giữ lại kết quả kiểm tra thiết kế PostgreSQL ban đầu (33/33 kịch bản PostgreSQL 16 / 31/31 PGlite) chỉ mang tính tham khảo lịch sử, không phải bộ kiểm thử runtime MySQL hiện tại.

## 3. Hạng mục kiểm thử cần bổ sung trước triển khai production

- Kiểm thử E2E trình duyệt đầy đủ cho 3 vai trò (`admin`, `manager`, `resident`) trên desktop và mobile.
- Kiểm thử tải phát hành lô hóa đơn (`NFR.04`) và độ trễ xử lý webhook ApiPay (`NFR.02`).
- Diễn tập sao lưu/khôi phục MySQL và kiểm tra cấu hình HTTPS, SMTP, Cloudflare R2 và `APIPAY_WEBHOOK_SECRET` trên môi trường production.
