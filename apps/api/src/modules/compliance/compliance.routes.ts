import { Router, type NextFunction, type Request, type Response } from 'express';
import { randomUUID } from 'node:crypto';
import {
  getDefaultObjectStorage,
  storageForKey,
  type ObjectStorageAdapter,
} from '../../infrastructure/storage/r2-storage.js';
import {
  day,
  fail,
  iso,
  type PortalContextHelpers,
} from '../../portal/context.js';
import { unsealIdentity } from '../../portal/security.js';
import { uuid } from '../../portal/validation.js';
import { processPendingOutboxJobs } from '../outbox/outbox.worker.js';
import { buildComplianceSummary } from './compliance.domain.js';
import {
  createResidenceExportSchema,
  listComplianceResidentsQuerySchema,
  upsertResidenceRegistrationSchema,
} from './compliance.schemas.js';
import {
  buildComplianceResidentRecord,
  loadTenantResidentStays,
} from './compliance.service.js';

export interface ComplianceRouterOptions {
  secret: string;
  storage?: ObjectStorageAdapter | undefined;
}

export function createComplianceRouter(
  helpers: PortalContextHelpers,
  options: ComplianceRouterOptions,
): Router {
  const { db, context, mutate, audit } = helpers;
  const storage = options.storage ?? getDefaultObjectStorage();
  const router = Router();

  const wrap =
    (fn: (req: Request, res: Response) => Promise<void>) =>
    (req: Request, res: Response, next: NextFunction) => {
      fn(req, res).catch(next);
    };

  // GET /api/v1/me/compliance/residents (Admin-only)
  router.get(
    '/me/compliance/residents',
    wrap(async (req, res) => {
      const ctx = await context(req, 'compliance.manage');
      const query = listComplianceResidentsQuerySchema.parse(req.query);
      const todayDate = day();

      const [stays, rooms] = await Promise.all([
        loadTenantResidentStays(db, ctx.tenantId),
        db.room.findMany({
          where: { tenantId: ctx.tenantId, operationalStatus: { not: 'inactive' } },
          select: { id: true, code: true, floor: true },
          orderBy: [{ floor: 'asc' }, { code: 'asc' }],
        }),
      ]);

      // Chỉ hiển thị cư dân đang có hợp đồng/ở ghép, hoặc đã từng đăng ký tạm trú / cần xóa tạm trú
      const relevant = stays
        .map((s) => buildComplianceResidentRecord(s, options.secret, todayDate))
        .filter(
          (item) =>
            item.hasActiveStay ||
            item.alertKind === 'deregistration_needed' ||
            item.status === 'registered' ||
            item.status === 'deregistered',
        );

      const summary = buildComplianceSummary(relevant);

      const searchLower = query.search?.toLowerCase() ?? '';
      const filtered = relevant.filter((item) => {
        if (query.floor !== undefined && item.floor !== query.floor) return false;
        if (query.roomId && item.roomId !== query.roomId) return false;
        if (query.status && item.status !== query.status) return false;
        if (query.alert && query.alert !== 'all') {
          if (query.alert === 'action_needed' && !item.needsAction) return false;
          if (query.alert !== 'action_needed' && item.alertKind !== query.alert) {
            return false;
          }
        }
        if (searchLower) {
          const hay = [
            item.displayName,
            item.roomCode ?? '',
            item.phone ?? '',
            item.email,
            item.declarationCode ?? '',
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(searchLower)) return false;
        }
        return true;
      });

      const floors = Array.from(new Set(rooms.map((r) => r.floor))).sort((a, b) => a - b);

      res.json({
        data: {
          facility: {
            id: ctx.tenantId,
            name: ctx.member.tenant.name,
            address: ctx.member.tenant.address,
          },
          summary,
          filterOptions: {
            floors,
            rooms,
          },
          items: filtered,
        },
      });
    }),
  );

  // PUT /api/v1/me/compliance/residents/:residentId (Admin-only)
  router.put(
    '/me/compliance/residents/:residentId',
    wrap(async (req, res) => {
      const residentId = uuid.parse(req.params.residentId);
      const input = upsertResidenceRegistrationSchema.parse(req.body);

      const saved = await mutate(req, 'compliance.manage', async (tx, ctx) => {
        const resident = await tx.resident.findFirst({
          where: { id: residentId, tenantId: ctx.tenantId },
          select: { id: true },
        });
        if (!resident) {
          return fail(404, 'Không tìm thấy hồ sơ cư dân.');
        }

        const registeredOn = input.registeredOn
          ? new Date(`${input.registeredOn}T00:00:00Z`)
          : null;
        const expiresOn = input.expiresOn
          ? new Date(`${input.expiresOn}T00:00:00Z`)
          : null;

        const record = await tx.residenceRegistration.upsert({
          where: { residentId },
          create: {
            tenantId: ctx.tenantId,
            residentId,
            registrationType: input.registrationType,
            status: input.status,
            registeredOn,
            expiresOn,
            declarationCode: input.declarationCode || null,
            policeAuthority: input.policeAuthority || null,
            reason: input.reason || null,
            note: input.note || null,
            updatedById: ctx.user.id,
            updatedByName: ctx.user.displayName,
          },
          update: {
            registrationType: input.registrationType,
            status: input.status,
            registeredOn,
            expiresOn,
            declarationCode: input.declarationCode || null,
            policeAuthority: input.policeAuthority || null,
            reason: input.reason || null,
            note: input.note || null,
            updatedById: ctx.user.id,
            updatedByName: ctx.user.displayName,
          },
        });

        await audit(tx, ctx, 'compliance.registration.updated', residentId);
        return record;
      });

      res.json({
        data: {
          id: saved.id,
          residentId: saved.residentId,
          registrationType: saved.registrationType,
          status: saved.status,
          registeredOn: iso(saved.registeredOn),
          expiresOn: iso(saved.expiresOn),
          declarationCode: saved.declarationCode,
          policeAuthority: saved.policeAuthority,
          reason: saved.reason,
          note: saved.note,
          updatedByName: saved.updatedByName,
          updatedAt: saved.updatedAt.toISOString(),
        },
      });
    }),
  );

  // GET /api/v1/me/compliance/residents/:residentId/ct01 (Admin-only, returns decrypted CCCD for CT01 print)
  router.get(
    '/me/compliance/residents/:residentId/ct01',
    wrap(async (req, res) => {
      const ctx = await context(req, 'compliance.manage');
      const residentId = uuid.parse(req.params.residentId);

      const stays = await loadTenantResidentStays(db, ctx.tenantId);
      const target = stays.find((s) => s.residentId === residentId);
      if (!target) {
        return fail(404, 'Không tìm thấy hồ sơ cư dân.');
      }

      const landlordMember = await db.membership.findFirst({
        where: {
          tenantId: ctx.tenantId,
          role: { in: ['landlord', 'admin'] },
          status: 'active',
        },
        include: { user: { select: { displayName: true, phone: true } } },
      });

      let plainNationalId = '';
      try {
        plainNationalId = unsealIdentity(target.nationalIdEncrypted, options.secret);
      } catch {
        plainNationalId = '';
      }

      await db.auditEvent.create({
        data: {
          tenantId: ctx.tenantId,
          actorId: ctx.user.id,
          action: 'compliance.ct01.viewed',
          targetId: residentId,
        },
      });

      res.json({
        data: {
          residentId: target.residentId,
          fullName: target.displayName,
          nationalId: plainNationalId,
          phone: target.phone,
          email: target.email,
          // Các trường chưa có trong CSDL để null để bản in CT01 hiện dòng chấm tự viết tay
          dateOfBirth: null,
          gender: null,
          permanentAddress: null,
          placeOfBirth: null,
          hometown: null,
          ethnicity: null,
          religion: null,
          nationality: 'Việt Nam',
          facilityName: ctx.member.tenant.name,
          facilityAddress: ctx.member.tenant.address,
          roomCode: target.roomCode,
          floor: target.floor,
          startsOn: iso(target.startsOn),
          endsOn: iso(target.endsOn),
          ownerName: landlordMember?.user.displayName ?? ctx.user.displayName,
          ownerPhone: landlordMember?.user.phone ?? ctx.user.phone ?? null,
          policeAuthority: target.policeAuthority,
          registrationType: target.registrationType,
          status: target.status,
          registeredOn: iso(target.registeredOn),
          expiresOn: iso(target.expiresOn),
          declarationCode: target.declarationCode,
          reason: target.reason || 'Thuê trọ',
          generatedAt: new Date().toISOString(),
        },
      });
    }),
  );

  // GET /api/v1/me/compliance/exports (Admin-only)
  router.get(
    '/me/compliance/exports',
    wrap(async (req, res) => {
      const ctx = await context(req, 'compliance.manage');
      const jobs = await db.residenceExportJob.findMany({
        where: { tenantId: ctx.tenantId },
        include: {
          file: { select: { id: true, fileName: true, byteSize: true, status: true } },
        },
        orderBy: [{ createdAt: 'desc' }],
        take: 30,
      });

      res.json({
        data: jobs.map((j) => {
          let filters: Record<string, unknown> = {};
          try {
            const parsed = JSON.parse(j.filtersJson) as unknown;
            if (parsed && typeof parsed === 'object') {
              filters = parsed as Record<string, unknown>;
            }
          } catch {
            filters = {};
          }
          return {
            id: j.id,
            templateVersion: j.templateVersion,
            filters,
            status: j.status,
            rowCount: j.rowCount,
            fileId: j.fileId,
            fileName: j.file?.fileName ?? null,
            byteSize: j.file?.byteSize ?? null,
            requestedByName: j.requestedByName,
            errorMessage: j.errorMessage,
            completedAt: j.completedAt ? j.completedAt.toISOString() : null,
            createdAt: j.createdAt.toISOString(),
          };
        }),
      });
    }),
  );

  // POST /api/v1/me/compliance/exports (Admin-only, FR.08.1.1 via OutboxJob + restricted FileObject)
  router.post(
    '/me/compliance/exports',
    wrap(async (req, res) => {
      const input = createResidenceExportSchema.parse(req.body ?? {});
      const idempotencyHeader = (req.get('Idempotency-Key') || '').trim();

      const created = await mutate(req, 'compliance.manage', async (tx, ctx) => {
        if (input.roomId) {
          const room = await tx.room.findFirst({
            where: { id: input.roomId, tenantId: ctx.tenantId },
            select: { id: true },
          });
          if (!room) {
            return fail(404, 'Không tìm thấy phòng đã chọn.');
          }
        }

        const outboxKey = idempotencyHeader
          ? `residency-export:${idempotencyHeader.slice(0, 100)}`
          : `residency-export:${randomUUID()}`;

        const existingOutbox = await tx.outboxJob.findUnique({
          where: {
            tenantId_idempotencyKey: {
              tenantId: ctx.tenantId,
              idempotencyKey: outboxKey,
            },
          },
        });

        if (existingOutbox) {
          const existingExport = await tx.residenceExportJob.findFirst({
            where: { tenantId: ctx.tenantId, outboxJobId: existingOutbox.id },
          });
          if (existingExport) {
            return { job: existingExport, reused: true };
          }
        }

        const exportJobId = randomUUID();
        const outboxJob = await tx.outboxJob.create({
          data: {
            tenantId: ctx.tenantId,
            jobType: 'residency_export',
            idempotencyKey: outboxKey,
            payloadJson: JSON.stringify({ exportJobId }),
            status: 'queued',
            createdById: ctx.user.id,
          },
        });

        const exportJob = await tx.residenceExportJob.create({
          data: {
            id: exportJobId,
            tenantId: ctx.tenantId,
            templateVersion: input.templateVersion,
            filtersJson: JSON.stringify(input),
            status: 'queued',
            outboxJobId: outboxJob.id,
            requestedById: ctx.user.id,
            requestedByName: ctx.user.displayName,
          },
        });

        await audit(tx, ctx, 'compliance.export.requested', exportJob.id);
        return { job: exportJob, reused: false };
      });

      // Chạy xử lý OutboxJob cho cơ sở này ngay sau commit để sẵn sàng nhanh nhưng vẫn đi đúng pipeline OutboxJob
      if (!created.reused) {
        try {
          await processPendingOutboxJobs(db, {
            tenantId: created.job.tenantId,
            batchSize: 5,
            identitySecret: options.secret,
            storage,
          });
        } catch {
          // Lỗi đã được ghi lại vào OutboxJob & ResidenceExportJob, worker nền sẽ thử lại
        }
      }

      const latest = await db.residenceExportJob.findUnique({
        where: { id: created.job.id },
        include: {
          file: { select: { id: true, fileName: true, byteSize: true } },
        },
      });

      const current = latest ?? created.job;
      res.status(202).json({
        data: {
          id: current.id,
          templateVersion: current.templateVersion,
          status: current.status,
          rowCount: current.rowCount,
          fileId: current.fileId,
          fileName: latest?.file?.fileName ?? null,
          byteSize: latest?.file?.byteSize ?? null,
          requestedByName: current.requestedByName,
          errorMessage: current.errorMessage,
          completedAt: current.completedAt ? current.completedAt.toISOString() : null,
          createdAt: current.createdAt.toISOString(),
        },
      });
    }),
  );

  // GET /api/v1/me/compliance/exports/:id (Admin-only)
  router.get(
    '/me/compliance/exports/:id',
    wrap(async (req, res) => {
      const ctx = await context(req, 'compliance.manage');
      const id = uuid.parse(req.params.id);
      const job = await db.residenceExportJob.findFirst({
        where: { id, tenantId: ctx.tenantId },
        include: {
          file: { select: { id: true, fileName: true, byteSize: true } },
        },
      });
      if (!job) {
        return fail(404, 'Không tìm thấy lệnh xuất cư trú.');
      }
      res.json({
        data: {
          id: job.id,
          templateVersion: job.templateVersion,
          status: job.status,
          rowCount: job.rowCount,
          fileId: job.fileId,
          fileName: job.file?.fileName ?? null,
          byteSize: job.file?.byteSize ?? null,
          requestedByName: job.requestedByName,
          errorMessage: job.errorMessage,
          completedAt: job.completedAt ? job.completedAt.toISOString() : null,
          createdAt: job.createdAt.toISOString(),
        },
      });
    }),
  );

  // GET /api/v1/me/compliance/exports/:id/download-url (Admin-only short-lived signed URL)
  router.get(
    '/me/compliance/exports/:id/download-url',
    wrap(async (req, res) => {
      const ctx = await context(req, 'compliance.manage');
      const id = uuid.parse(req.params.id);
      const job = await db.residenceExportJob.findFirst({
        where: { id, tenantId: ctx.tenantId },
        include: { file: true },
      });
      if (!job) {
        return fail(404, 'Không tìm thấy lệnh xuất cư trú.');
      }
      if (job.status !== 'completed' || !job.file || job.file.status !== 'available') {
        return fail(409, 'Tệp xuất chưa sẵn sàng để tải.');
      }

      const adapter = storageForKey(job.file.objectKey, storage);
      const url = await adapter.getPresignedGetUrl(job.file.objectKey, 300);

      await db.auditEvent.create({
        data: {
          tenantId: ctx.tenantId,
          actorId: ctx.user.id,
          action: 'compliance.export.downloaded',
          targetId: job.id,
        },
      });

      res.json({
        data: {
          url,
          fileName: job.file.fileName,
          byteSize: job.file.byteSize,
          expiresInSeconds: 300,
        },
      });
    }),
  );

  return router;
}
