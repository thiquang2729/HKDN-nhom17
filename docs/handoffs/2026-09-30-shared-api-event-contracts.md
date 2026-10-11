# Handoff — Shared API and event contracts

## 1. Task và nguồn sự thật

Developer B, Task 3 trên branch `dev-thi`: công bố generated typed OpenAPI client dùng chung cho Admin/Resident, validation/staleness gates trong CI và mocked transport để kiểm chứng compile/runtime. Không commit hoặc push.

Đã đối chiếu đủ `DomainEvent`, 8 payload interfaces, 8 event aliases, union `HkdDomainEvent` và `VerifiedTenantContext` có sẵn. Không cần sửa các contract này.

Nguồn đã đọc:

- `docs/CONTEXT.md`.
- `docs/superpowers/plans/2026-09-23-two-developer-delivery-plan.md`, đặc biệt Task 3, dòng 112–121.
- `.spec/design/01-architecture-decisions.md` (ADR-001/007), `02-bounded-contexts.md`, `03-technology-stack.md`.
- `.spec/design/07-api-architecture.md`, đặc biệt §3–4, §6, §10–11.
- Toàn bộ `.spec/api/openapi.yaml`: OpenAPI 3.1.0, 978 dòng.
- `packages/contracts/src/events.ts`, `tenant-context.ts`, `index.ts`, `packages/contracts/package.json` và `tsconfig.json`.
- `apps/admin/package.json`, `apps/resident/package.json`, root `package.json`, `turbo.json`, `.github/workflows/ci.yml`.
- `docs/handoffs/2026-09-29-database-rls-test-harness.md`.

Contract bao phủ các API families liên quan FR.00–FR.08 và NFR trong API architecture §11. Task này cung cấp client/types và quality gates; implementation các functional flows thuộc những task tiếp theo.

## 2. Quyết định kỹ thuật

- Pin `openapi-typescript@7.13.0` cho codegen, `openapi-fetch@0.17.0` cho runtime và `@stoplight/spectral-cli@6.16.3` cho validation. Nhẹ, hỗ trợ OpenAPI 3.1 và inject được Fetch transport; không sinh controller/runtime SDK lớn và không phụ thuộc NestJS.
- `packages/contracts/openapi-codegen.config.mjs` dùng programmatic API của openapi-typescript, khai báo input `../../.spec/api/openapi.yaml`, output `src/generated/openapi.ts` bằng URL relative với config. Output này cần được đưa vào Git cùng config/lockfile khi người phụ trách commit. Không sửa generated file thủ công.
- Option `defaultNonNullable: false` giữ field có `default` nhưng không nằm trong `required` là optional, đúng contract; ví dụ `FacilityInput.timezone`.
- Facade `src/api.ts` export `createApiClient`, `ApiClient`, `ApiClientOptions`, `ApiTransport`, `ApiPaths`, `ApiComponents`, `ApiOperations`, `ApiSchemas`, `ApiProblem`. Consumer chỉ import `@hkdn/contracts`.
- Runtime dependency chỉ đặt tại contracts. Hai frontend đã depend contracts nên không cần depend trực tiếp vào codegen/openapi-fetch. Thêm `tsx@4.21.0` dev dependency để chạy minimal TypeScript mock tests bằng Node test runner.
- Contracts thêm DOM/DOM.Iterable lib cho Fetch types; tiếp tục build CommonJS/declarations theo cấu hình NodeNext sẵn có.
- Turbo `generate` chạy trước `build`, đọc cả spec nằm ngoài package và không cache generation để validation luôn thực thi. `pnpm generate` ở root gọi Turbo; contracts `generate` chạy Spectral trước codegen.
- Contracts `generate:check` tái sinh nội dung trong memory và so sánh với output, chỉ chuẩn hóa CRLF thành LF; không ghi đè output. Thiếu output hoặc khác biệt nội dung trả exit 1; contracts `test` chạy check này.
- Ruling sau fresh-context review: native CLI `--check` báo stale giả với Windows checkout CRLF. Dùng chung codegen config/script và chỉ normalize line endings khi check, giữ output generation LF. Không cần thêm file ngoài phạm vi được giao. Cost nếu sai: một khác biệt line ending sẽ không bị coi là thay đổi contract; thay đổi nội dung vẫn fail và đã được negative probe kiểm chứng.
- CI dùng local `spectral:oas` ruleset đã lock thay cho URL ruleset/npx động và bỏ hoàn toàn `|| true`. Lỗi validation khiến step fail. Spec hiện có 98 `operation-description` warnings và 0 errors; warning về chất lượng mô tả không bị coi là invalid schema.
- CI chạy generate, `git diff --exit-code -- packages/contracts/src/generated/`, kiểm tra generated files chưa tracked, rồi `generate:check`. Bắt được output stale, thiếu và output mới chưa được đưa vào Git.
- Có khác biệt giữa endpoint catalogue trong tài liệu prose và OpenAPI (ví dụ token/download URL/matrix/notice publication). Generated client dùng nguyên endpoint trong OpenAPI theo thứ tự ưu tiên được giao. Không đổi API hay hành vi nghiệp vụ.

## 3. File tạo/sửa

1. `packages/contracts/src/api.ts` — mới, public client facade.
2. `packages/contracts/src/generated/openapi.ts` — mới, generated paths/components/operations.
3. `packages/contracts/src/index.ts` — export API facade.
4. `packages/contracts/package.json` — tooling/runtime dependencies và generate/lint/check scripts.
5. `packages/contracts/tsconfig.json` — Fetch type libraries.
6. `packages/contracts/openapi-codegen.config.mjs` — mới, input/output/options codegen config và cross-platform staleness check.
7. `packages/contracts/.spectral.yaml` — mới, local OAS ruleset.
8. `package.json` — root generate script.
9. `turbo.json` — generate task và build dependency.
10. `.github/workflows/ci.yml` — strict validation và generated staleness gate.
11. `pnpm-lock.yaml` — dependencies đã pin và dependency graph tương ứng.
12. `apps/admin/package.json` — real mocked-contract test script và tsx dev dependency.
13. `apps/admin/test/api-contract.test.ts` — mới, minimal typed consumer/mock tests.
14. `apps/resident/package.json` — real mocked-contract test script và tsx dev dependency.
15. `apps/resident/test/api-contract.test.ts` — mới, minimal typed consumer/mock tests.
16. `docs/superpowers/plans/2026-09-23-two-developer-delivery-plan.md` — checklist nghiệm thu Task 3 sau khi verify pass; mục commit giữ unchecked.
17. `docs/handoffs/2026-09-30-shared-api-event-contracts.md` — handoff này.

Các thao tác chuyển tài liệu gốc sang `docs/`, thay đổi `.gitignore`, untracking `*.tsbuildinfo` và skill `Problem-Based-SRS` xuất hiện sẵn hoặc đồng thời trong working tree là công việc của người dùng, không thuộc thay đổi Task 3.

## 4. Frontend sử dụng client

```ts
import {
  createApiClient,
  type ApiSchemas,
  type ApiTransport,
} from '@hkdn/contracts';

const fixture = {
  data: [],
  page: { nextCursor: null, hasMore: false },
} satisfies ApiSchemas['CollectionEnvelope'];

const mockTransport: ApiTransport = async () => Response.json(fixture);
const api = createApiClient({
  baseUrl: 'https://api.hkdn.test/api/v1',
  fetch: mockTransport,
});

const { data, error, response } = await api.GET('/resident/notices', {
  params: { query: { limit: 20 } },
});

if (error) {
  console.log(error.code, response.status);
} else {
  console.log(data.page.nextCursor);
}
```

Khi tích hợp thật:

- Bỏ `fetch` để dùng global Fetch hoặc inject adapter của app. Truyền `baseUrl` từ config của app; không có hardcoded default server trong facade.
- Tạo client theo request/session scope. Auth layer truyền bearer header và requested `X-Tenant-Id` cho tenant operations. Backend mới xác minh membership/permission; frontend không tạo `VerifiedTenantContext` để làm authority.
- Browser refresh-cookie flow có thể truyền `credentials: 'include'` nếu topology/cookie/CORS của API yêu cầu; facade không lưu token hay tự retry financial writes.
- Financial command cần `params.header['If-Match']` và `params.header['Idempotency-Key']` theo schema. Xem Admin mock test cho ví dụ có typed body `ApiSchemas['ManualPaymentInput']`.
- `/platform/v1/...` dùng origin-only `baseUrl` override trên request hoặc client riêng, vì operation-level servers trong spec khác tenant API base path. Runtime không tự dispatch theo OpenAPI servers.
- Multipart upload cần `bodySerializer` tạo FormData theo schema; để Fetch tự đặt boundary. Đây là option của client, không phải API/backend mới.
- Response `Entity`/`CollectionEnvelope` trong spec vẫn là generic entity có `additionalProperties: true`. Client không tự bịa thêm DTO cho những resource chưa có schema chuyên biệt. Invoice detail có typed VND fields/lines qua `InvoiceEnvelope`.

Lệnh chuẩn:

```sh
pnpm generate
pnpm --filter @hkdn/contracts generate:check
pnpm build
pnpm --filter @hkdn/admin test
pnpm --filter @hkdn/resident test
```

Các lệnh `pnpm --filter <frontend> build/test` trực tiếp giả định contracts đã build; root Turbo commands xây dependency graph trước. Sau checkout mới, dùng root commands hoặc `pnpm --filter @hkdn/contracts build` sau generate.

## 5. Verification thực tế

Môi trường local: Windows, Node `v24.11.1`, pnpm `11.5.1`. CI giữ Node 22; GitHub Actions chưa được chạy trong session này.

| Lệnh / kiểm tra | Kết quả |
|---|---|
| `pnpm generate` | PASS: Spectral 0 errors, sinh output từ approved spec. |
| `pnpm lint` | PASS: 9/9 Turbo tasks. |
| `pnpm test` | PASS: 9/9 Turbo tasks; Admin 2 tests, Resident 3 tests; API/Worker mỗi app 3 unit tests; contracts check output hiện tại. |
| `pnpm build` | PASS: 7/7 Turbo tasks, gồm production Next.js builds và type checking. |
| `pnpm --filter @hkdn/admin build` | PASS: build riêng và kiểm tra typed mock consumer. |
| `pnpm --filter @hkdn/resident build` | PASS: build riêng và kiểm tra typed mock consumer. |
| `pnpm --filter @hkdn/admin --filter @hkdn/resident test` | PASS: 5/5 mocked transport tests. |
| `pnpm --filter @hkdn/contracts generate:check` | PASS với output đúng; output match spec và generation options. |
| `pnpm --store-dir D:\.pnpm-store install --frozen-lockfile --ignore-scripts` | PASS: lockfile up to date, resolution skipped. |
| Spectral với bản spec tạm có root field không hợp lệ | PASS negative gate: lệnh trả exit 1, `oas3-schema` error. |
| Codegen với bản spec tạm có `$ref` không tồn tại | PASS negative gate: lệnh trả exit 1. |
| `generate:check` với output tạm được thêm dòng stale | PASS negative gate: exit 1; sau restore byte-for-byte, check exit 0. |
| `generate:check` với output CRLF nhưng nội dung không đổi | PASS sau fix; đã tái hiện FAIL bằng native CLI trước fix. |
| `generate:check` với output CRLF có nội dung stale hoặc output bị thiếu | PASS negative gates: cả hai exit 1; restore output đúng thì exit 0. |
| Generate lại và so sánh SHA-256 output | PASS: nội dung không đổi, hash `AE0C374A975F2C56999BD9B474B662B8D4D9BDC3A5081B157CAB5FF9384D0A79`. |

Mock tests chứng minh serialization path/body/header cho financial command, parsing RFC 7807 lỗi 412/404, typed invoice VND/lines và cursor pagination với nullable nextCursor. Các `@ts-expect-error` được Next.js compile kiểm tra: thiếu financial headers, HTTP method không được khai báo, thiếu path param, endpoint không tồn tại và query enum không hợp lệ.

Trước implementation facade, 5 mock tests đã FAIL do chưa có `createApiClient`; sau implementation PASS. Trước generation, `generate:check` FAIL khi output chưa tồn tại. Đây là các bước RED→GREEN có chủ đích.

Ghi chú probe/tooling: phiên bản implementation ban đầu dùng Redocly config với CLI; CLI ưu tiên `apis` trong config hơn positional input, nên probe `$ref` đã được sửa để chạy ở thư mục temp không có config dự án. Probe đầu không kiểm tra file tạm và đã generate bằng default options; output đã được generate lại bằng options chuẩn. Sau review đã thay config này bằng programmatic codegen config/script để khắc phục CRLF false-stale; xác nhận output giữ nguyên hash và chạy lại đầy đủ `pnpm generate` → `pnpm lint` → `pnpm test` → `pnpm build`, tất cả PASS. Cài dependency ban đầu gặp `ERR_PNPM_UNEXPECTED_STORE`; dùng `--store-dir D:\.pnpm-store` theo store hiện có đã giải quyết, không đổi global pnpm config.

Log local nằm tại `C:\Users\QuangThi\AppData\Local\Temp\opencode\hkdn-task3-gates\`. Không chạy database/RLS integration tests trong Task 3.

## 6. Việc còn lại và dependency

- Developer A review facade, generated contract và CI gates trước merge.
- Người phụ trách đưa generated output/config/lockfile vào Git khi yêu cầu commit; session này không stage/commit/push các file Task 3. CI untracked-output gate được thiết kế fail nếu output chưa được track.
- Identity Task 4 cung cấp auth/session/tenant headers cho client; operational feature tasks dùng facade cho requests thật.
- 98 warning thiếu operation descriptions có thể được owner của OpenAPI bổ sung ở task tài liệu sau. Không có blocker triển khai Task 3.
- Fresh-context review phát hiện một Important issue (CRLF false-stale), đã fix và kiểm chứng RED→GREEN rồi chạy lại root suite. Hai minor deferred: filtered Turbo contracts lint/test có thể reuse cache khi chỉ external spec thay đổi (CI có explicit uncached validation/generate/check nên vẫn được bảo vệ); standalone frontend test dùng tsx không type-check (negative type assertions được enforce bằng Next.js build, đã ghi rõ ở trên). Khi chỉ muốn kiểm tra contract local, chạy trực tiếp `pnpm --filter @hkdn/contracts lint:openapi` và `generate:check` hoặc root `pnpm generate` trước validation.
- Migration, public HTTP endpoint/schema và domain event không thay đổi. Shared exports chỉ được bổ sung tương thích ngược.

## 7. Tiếp tục cho developer/agent sau

1. Đọc handoff và giữ nguyên ownership Task 2 của Developer A.
2. Cài dependencies bằng frozen lockfile; generate; chạy `generate:check` trước khi chỉnh feature.
3. Import client/types từ `@hkdn/contracts`; dùng hai mock test files làm ví dụ integration không cần server.
4. Khi OpenAPI được owner review và thay đổi tương thích ngược: chạy `pnpm generate`, review generated diff và đưa spec/output vào cùng thay đổi Git.
5. Trước merge chạy root generate/lint/test/build và CI; backend kiểm tra authorization/RLS độc lập với client typing.
