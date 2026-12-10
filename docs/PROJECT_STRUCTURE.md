# Cấu trúc dự án

**Cập nhật:** 2026-12-10. Phản ánh chính xác cấu trúc mã nguồn đang chạy trong repository.

## Quyết định stack thực tế

- **Monorepo:** `npm workspaces` (`apps/api`, `apps/web`, `packages/contracts`, `packages/api-client`), Node.js `22.12+` / `24+`, TypeScript (ESM).
- **Backend (`@hkdn/api`):** **Express 5**, **Prisma 6** (`provider = "mysql"`), **Zod 4**, **Nodemailer**, **Cloudflare R2** (`@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`, fallback `LocalObjectStorageAdapter` ở dev), **Vitest + Supertest**. Modular monolith + **OutboxWorker in-process** + **SSE** (Room Chat & Admin Notifications).
- **Frontend (`@hkdn/web`):** **React 19**, **Vite 8**, **Tailwind CSS 4**, **React Router 7**, **TanStack Query 5**, **Recharts 3**, **shadcn** (`@base-ui/react`, `react-aria-components`, `radix-ui`), `@fontsource/be-vietnam-pro`.
- **Database:** **MySQL** (`database/schema.prisma`, 29 models, 18 migrations trong `database/migrations/`).

```text
HKDN/
├── apps/
│   ├── api/
│   │   ├── src/
│   │   │   ├── portal/                      # Runtime chính: app.ts, server.ts, context.ts, security.ts, validation.ts, dev-seed.ts
│   │   │   ├── modules/
│   │   │   │   ├── billing/                 # Kỳ, preflight, phát hành lô, void, đóng kỳ, billing.pdf.ts
│   │   │   │   ├── cash-ledger/             # Sổ quỹ thu chi append-only & bút toán bù trừ
│   │   │   │   ├── communications/          # Bảng tin (lịch/revision/read) + Room Chat (/mc/chat/* SSE)
│   │   │   │   ├── debts/                   # Công nợ, quá hạn, nhắc nợ & ngoại lệ tiền thừa
│   │   │   │   ├── files/                   # Upload R2/local (magic bytes, SHA-256) & Presigned URL theo quyền
│   │   │   │   ├── notifications/           # Admin Realtime Notifications (SSE hub + routes)
│   │   │   │   ├── outbox/                  # OutboxWorker in-process (email SMTP, tự thu hồi thông báo) & routes
│   │   │   │   ├── payments/                # Thu thủ công, PaymentRequest, ApiPay VietQR client & Webhook
│   │   │   │   ├── pricing/                 # Biểu giá bậc thang/cố định & dịch vụ định kỳ + ContractService
│   │   │   │   ├── reports/                 # Báo cáo tháng, lấp đầy, xuất CSV/PDF (admin-only)
│   │   │   │   ├── settings/                # Cấu hình cơ sở & tầng (hỗ trợ roomCount sinh phòng unconfigured)
│   │   │   │   ├── tickets/                 # Sự cố sửa chữa Kanban, work logs, chi phí & nghiệm thu
│   │   │   │   ├── utilities/               # Chỉ số điện nước thủ công, ước tính & khóa lập hóa đơn
│   │   │   │   └── health/                  # Scaffold cũ (dùng bởi app.ts cũ, không mount trong portal/server.ts)
│   │   │   ├── infrastructure/
│   │   │   │   ├── database/pool.ts         # Re-export PrismaClient
│   │   │   │   └── storage/r2-storage.ts    # CloudflareR2, LocalObjectStorage & InMemory adapters
│   │   │   ├── shared/http/                 # Tiện ích lỗi & validation dùng chung
│   │   │   └── server.ts                    # Entrypoint: import './portal/server.js'
│   │   └── Dockerfile
│   └── web/
│       ├── src/
│       │   ├── app/                         # App root, Toaster, Router
│       │   ├── assets/                      # login-building.jpg
│       │   ├── components/
│       │   │   ├── ui/                      # 33+ shadcn primitives (gồm bubble, chart, sidebar, toast, ...)
│       │   │   └── login-form.tsx           # Form đăng nhập chuẩn shadcn login-02
│       │   ├── features/admin/
│       │   │   ├── components/              # AdminLayout (dashboard-01), AdminSidebar, AdminNotificationsBell,
│       │   │   │                            # ApiPayWebhooksPanel, FloorDialog, EvidenceUpload/Preview, Charts, ...
│       │   │   ├── data/                    # sample-portal-data.ts (chỉ còn TypeScript types & TICKET_CATEGORIES)
│       │   │   ├── lib/                     # tenant-context.ts (fetchWithSessionRefresh) & API clients (*-api.ts)
│       │   │   ├── navigation/              # admin-navigation.ts (menu & phân quyền admin/manager)
│       │   │   └── pages/                   # account, cash-ledger, contracts, debts, invoices, meter-readings,
│       │   │                                # notices, reports, reservations-manager, settings, staff, tickets,
│       │   │                                # admin-module-placeholder-page (dùng cho /admin/compliance)
│       │   ├── lib/                         # files-api.ts, payment-requests-api.ts, utils
│       │   ├── ported/
│       │   │   ├── routes.tsx               # Bảng định tuyến toàn ứng dụng (Auth, Admin, Resident)
│       │   │   ├── RoomChatWidget.tsx       # Chat 2 chiều theo phòng (SSE + shadcn Bubble)
│       │   │   ├── admin/                   # PortalSessionGate, rooms/page.tsx, residents/page.tsx,
│       │   │   │                            # room-rental-contract.tsx (in/xem trước hợp đồng)
│       │   │   ├── resident/                # ResidentLayout, ResidentPortalShell, ResidentLiveProvider,
│       │   │   │                            # trang /resident, /notices, /tickets, /account, resident-invoice-card
│       │   │   └── web/                     # /dang-nhap, /dang-ky, /xac-thuc, /tai-khoan, /truy-cap, /dang-xuat
│       │   └── styles/globals.css           # Token thiết kế & Tailwind v4
│       ├── components.json
│       └── Dockerfile
├── database/
│   ├── schema.prisma                        # Nguồn schema MySQL hiện hành (29 models)
│   ├── migrations/                          # 18 migrations SQL MySQL đang chạy
│   ├── checks.sql                           # Ràng buộc CHECK cho MySQL
│   └── internal/                            # Thiết kế PostgreSQL gốc (chỉ tham khảo, không chạy runtime)
├── packages/
│   ├── contracts/                           # Generated OpenAPI types (tham khảo spec)
│   └── api-client/                          # Typed client từ OpenAPI (apps/web hiện gọi qua fetchWithSessionRefresh)
├── contracts/openapi.ts                     # Generated từ .spec/api/openapi.yaml
├── infra/nginx/default.conf                 # Reverse proxy cho Docker Compose
├── tools/                                   # check-docs.mjs, test-portal.mjs, setup scripts
├── .spec/                                   # FR, NFR, design docs, openapi.yaml
├── docs/                                    # REQUIREMENTS, ROLES, DESIGN, CONTEXT, HANDOFF, ...
└── compose.yaml                             # Docker Compose gồm api + web (MySQL chạy ngoài qua DATABASE_URL_DOCKER)
```

## Quy ước phát triển module

- **Backend:** Mỗi module nghiệp vụ trong `apps/api/src/modules/<module>/` tổ chức gọn thành `<module>.schemas.ts` (Zod), `<module>.domain.ts` (luật nghiệp vụ thuần, dễ unit test), `<module>.routes.ts` (route + kiểm tra quyền + `mutate()` transaction lock) và `index.ts` (public interface). Domain không import Express.
- **Bảo mật & đồng thời:** Mọi endpoint nghiệp vụ kiểm tra session + membership trong DB; thao tác ghi dùng `mutate()` (`SELECT id FROM Organization WHERE id=? FOR UPDATE`), kiểm tra `If-Match` / `version` và `idempotencyKey` cho tiền/đơn giá/thông báo/sự cố; không trả dữ liệu nhạy cảm (`passwordHash`, raw CCCD).
- **Frontend:** Dùng 100% component chuẩn trong `apps/web/src/components/ui/` và `apps/web/src/features/admin/components/` theo [AGENTS.md](../AGENTS.md); mọi lời gọi API đi qua `fetchWithSessionRefresh`.

## Thêm shadcn component

Chạy trong `apps/web`: `npx shadcn@latest add <component>` (ví dụ `dialog`, `input`, `table`, `bubble`). Source được copy trực tiếp vào `apps/web/src/components/ui/`.

## Tình trạng triển khai & điểm cần lưu ý

- **Đã hoàn thiện và chạy live API:** toàn bộ luồng xác thực, quản lý phòng/tầng (`roomCount`, `unconfigured`), cư dân, đặt cọc giữ chỗ, hợp đồng (`pending_activation` → `active` → `ended`, thành viên, nhắc hết hạn, quyết toán `paid_invoice`/`manual`), chỉ số điện nước, biểu giá/dịch vụ, hóa đơn & PDF, thanh toán thủ công & **ApiPay VietQR/Webhook**, công nợ, sổ quỹ, báo cáo tháng (CSV/PDF), sự cố sửa chữa, bảng tin, **Chat phòng (SSE)**, **Thông báo realtime Admin (SSE)**, **Cloudflare R2 / local storage**, **OutboxWorker SMTP** và **Cổng cư dân 4 tab Responsive**.
- **Chưa triển khai / còn placeholder:**
  - `/admin/compliance` (`FR.08.1.1` xuất tệp tạm trú `.xlsx` & giao diện tra cứu `AuditEvent`).
  - Luồng đổi Email/SĐT kèm OTP trên hồ sơ cá nhân cư dân (`FR.09.1.2`).
- **Tệp scaffold / legacy giữ lại tham khảo (không mount ở runtime):** `apps/api/src/app.ts`, `apps/api/src/config/env.ts`, `apps/api/src/modules/health/`, 5 trang legacy trong `apps/web/src/ported/admin/app/(admin)/{dashboard,facilities,members,organizations,staff}`, và thư mục `database/internal/`.
- **Triển khai production:** Docker Compose hiện gồm `api` + `web` (kết nối MySQL ngoài qua `DATABASE_URL_DOCKER`); production cần HTTPS, `MAIL_TRANSPORT=smtp`, Cloudflare R2, biến `APIPAY_*` và sao lưu MySQL định kỳ.
