# Database — HKDN internal v2

- [Hướng dẫn](internal/README.md), [khởi tạo](internal/SETUP.md).
- [Physical SQL](internal/migrations/0001_internal.sql), [Prisma](internal/schema.prisma), [model metadata](internal/model.json).
- [Business runtime grants](internal/runtime-grants.sql), [private Identity grants](internal/identity-grants.sql).
- [ERD](../.spec/design/06-database-erd.md), [cross-layer contract](../.spec/design/08-cross-layer-contract.md).

Đây là baseline duy nhất cho database mới: 45 bảng, một cơ sở, ba role sản phẩm. Chạy SQL trước, giữ RLS/trigger/index do SQL quản lý. Không có bảng tenant/membership hoặc module Deferred/Removed.
