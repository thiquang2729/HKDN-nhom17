# Architecture Kickoff: HKDN Apartment Management System

**Status:** Discovery complete — ready for detailed design  
**Created:** 2026-09-22  
**Purpose:** Ghi nhận các quyết định kiến trúc và chi tiết triển khai được tách khỏi FR/NFR.

---

## 1. Cơ sở thiết kế đã xác nhận từ SRS

- Sản phẩm là nền tảng **SaaS quản lý căn hộ/nhà trọ đa tenant**.
- Nghiệp vụ trọng yếu: quản lý hợp đồng/cọc, chốt điện IoT lúc 23:59, sinh hóa đơn và đối soát VietQR, kiểm soát ra vào, ticket/bảo trì, thông báo và báo cáo.
- Mục tiêu hiệu năng đã có: gạch nợ thanh toán dưới 30 giây; chốt chỉ số cho 10.000 phòng trong dưới 60 giây; API nghiệp vụ thông thường p95 dưới 300 ms.
- Bảo mật và cô lập tenant là bắt buộc; dữ liệu định danh cư dân cần được bảo vệ theo Nghị định 13/2023/NĐ-CP.
- Có các tích hợp ngoài: công tơ qua MQTT/HTTP, gateway sinh trắc học, ngân hàng/cổng thanh toán qua webhook, và dịch vụ thông báo.

## 2. Phạm vi quyết định của design

Tài liệu design sẽ chốt và lưu vết các nội dung sau, không đưa lại vào FR/NFR:

1. Kiến trúc tổng thể: modular monolith, microservices hoặc phương án khác.
2. Technology stack: frontend, backend, database, cache/queue, broker, object storage và quan sát hệ thống.
3. Deployment architecture: cloud/on-prem, container/orchestration, network, môi trường và vận hành.
4. Bounded contexts/modules, ownership dữ liệu và giao tiếp đồng bộ/bất đồng bộ.
5. Cơ chế triển khai: multi-tenancy/RLS, Redis, MQTT, event-driven, idempotency, retry/DLQ, bảo mật và chính sách thiết bị offline.

## 3. Các quyết định chưa chốt

| ID | Quyết định | Trạng thái | Cần xác nhận |
|---|---|---|---|
| ADR-001 | Kiến trúc tổng thể | Open | Độ ưu tiên time-to-market, quy mô đội ngũ và lộ trình mở rộng |
| ADR-002 | Cloud và mô hình triển khai | Open | Nhà cung cấp cloud, yêu cầu data residency và vận hành |
| ADR-003 | Technology stack | Open | Kỹ năng đội ngũ, công nghệ bắt buộc/cấm và ngân sách vận hành |
| ADR-004 | Bounded contexts và dữ liệu | Open | Ranh giới module, chủ sở hữu dữ liệu và nhu cầu tách dịch vụ |
| ADR-005 | Tích hợp thiết bị và offline | Open | Nhà cung cấp/SDK thực tế, topology mạng và SLA đồng bộ lại |

## 4. Kết quả kickoff — Vòng 1

| Chủ đề | Thông tin đã xác nhận | Hệ quả kiến trúc |
|---|---|---|
| Bối cảnh triển khai | Đồ án tốt nghiệp; nhóm 2 sinh viên | Ưu tiên đơn giản, tốc độ hoàn thành, dễ kiểm thử/demo và chi phí thấp hơn tối ưu quy mô enterprise. |
| Hạ tầng | Ban đầu chọn managed cloud; cập nhật ở vòng 3 thành tự DevOps trên VPS | Ưu tiên Docker Compose trên một VPS; không vận hành Kubernetes, database cluster hoặc broker cluster cho đồ án. |
| Stack & vendor | Chưa chốt | Cần chọn stack theo năng lực nhóm; thiết kế adapter để có thể demo bằng simulator trước khi thay vendor thật. |

### Đề xuất ban đầu cần xác nhận

**ADR-001 (confirmed): Modular Monolith.** Một backend triển khai độc lập, chia module/bounded context rõ ràng, kết hợp worker bất đồng bộ. Phương án này đáp ứng phạm vi đồ án của nhóm 2 người, giảm độ phức tạp triển khai và vẫn cho phép tách riêng các workload IoT, billing hoặc notification sau này nếu cần.

Không khuyến nghị microservices hoặc Kubernetes cho phiên bản đồ án, trừ khi đó là yêu cầu chấm điểm bắt buộc.

## 5. Kết quả kickoff — Vòng 2

| Chủ đề | Quyết định | Hệ quả thiết kế |
|---|---|---|
| ADR-001 | **Modular Monolith + worker nền** | Không chia microservices/Kubernetes ở MVP; áp dụng ranh giới module và event nội bộ để dễ tách sau này. |
| Ngôn ngữ chính | **TypeScript/JavaScript** | Stack frontend/backend, công cụ kiểm thử và shared types ưu tiên hệ sinh thái TypeScript. |
| Chiến lược tích hợp | **Kết hợp tích hợp thật và simulator/mock** | Các adapter tích hợp phải có interface ổn định; mỗi provider có thể thay bằng mock phục vụ demo/test. |

## 6. Kết quả kickoff — Vòng 3

| Chủ đề | Quyết định | Hệ quả thiết kế |
|---|---|---|
| ADR-002 | **Tự DevOps trên VPS** | Dùng Docker Compose trên một VPS thay vì platform managed; vẫn áp dụng dịch vụ object storage bên ngoài hoặc self-hosted tùy ngân sách. |
| ADR-003 | **Next.js + NestJS + PostgreSQL + Redis + S3-compatible storage + MQTT broker** | Stack TypeScript đã được chốt cho tài liệu thiết kế. Chi tiết phiên bản và thư viện sẽ được chuẩn hóa trong artifact technology stack. |
| ADR-005 | **Payment webhook tích hợp thật** | Ưu tiên một provider thanh toán thực tế; IoT/MQTT và cổng vân tay mặc định dùng simulator nhưng bắt buộc đi qua adapter thay thế được. |

## 7. Kết quả kickoff — Vòng 4

| Chủ đề | Quyết định | Hệ quả thiết kế |
|---|---|---|
| VPS & public HTTPS | **Chưa có** | Thiết kế baseline 1 VPS Linux, Docker Compose, reverse proxy Caddy/Nginx và TLS tự động. Cần domain/IP public trước khi nhận webhook thật trên môi trường demo. |
| Payment provider | **Chưa chốt** | Áp dụng `PaymentProvider` adapter và webhook contract nội bộ; chọn provider sau theo khả năng đăng ký/sandbox. |
| ADR-006 | **JWT + refresh token + RBAC + tenant context tự xây dựng trong NestJS** | Không phụ thuộc identity provider bên ngoài; tenant context phải được xác minh từ membership phía server, không tin giá trị client gửi. |

## 8. Kết quả kickoff — Vòng 5

| Chủ đề | Quyết định | Hệ quả thiết kế |
|---|---|---|
| ADR-007 | **Shared PostgreSQL database/schema + `tenant_id` + RLS** | Mọi dữ liệu có phạm vi tenant phải được lọc theo tenant ở application layer và cưỡng chế lần nữa ở database layer bằng RLS. |
| ADR-008 | **Object storage tương thích S3 (ưu tiên Cloudflare R2)** | Tệp nhạy cảm và media không lưu trong PostgreSQL hay local disk VPS; backend truy cập qua `ObjectStorage` adapter. |
| ADR-009 | **GitHub Actions CI/CD** | Khi merge vào `main`, pipeline phải lint, test, build image và triển khai qua SSH lên VPS bằng Docker Compose. |

## 9. Quyết định còn mở

| ID | Nội dung | Cách xử lý hiện tại |
|---|---|---|
| OPEN-001 | Nhà cung cấp payment webhook | `PaymentProvider` adapter + mock; chỉ triển khai adapter vendor khi có tài khoản/API. |
| OPEN-002 | Nhà cung cấp VPS, domain và IP public | Baseline Docker Compose độc lập nhà cung cấp; hoàn thiện topology sau khi mua VPS/domain. |
| OPEN-003 | Vendor công tơ và cổng vân tay | Simulator mặc định + adapter interface; không ràng buộc domain core vào SDK vendor. |

## 10. Artifact thiết kế tiếp theo

- `01-architecture-decisions.md` — lựa chọn kiến trúc tổng thể và ADR.
- `02-bounded-contexts.md` — module, ownership và giao tiếp.
- `03-technology-stack.md` — stack đã phê duyệt.
- `04-deployment-architecture.md` — topology triển khai và vận hành.
- `05-integration-and-resilience.md` — MQTT, webhook, queue, retry, idempotency và offline.
