import { Router, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import {
  getDefaultObjectStorage,
  type ObjectStorageAdapter,
} from '../../infrastructure/storage/r2-storage.js';
import {
  fail,
  normalizeProductRole,
  permissions,
  type PortalContextHelpers,
} from '../../portal/context.js';
import { uuid } from '../../portal/validation.js';
import {
  isFilePurpose,
  MAX_UPLOAD_BYTES,
  validateAndPrepareUpload,
  type FilePurpose,
} from './files.domain.js';

const uploadMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
  },
}).single('file');

function runSingleUpload(req: Request, res: Response): Promise<void> {
  return new Promise((resolve, reject) => {
    uploadMiddleware(req, res, (err: unknown) => {
      if (!err) {
        resolve();
        return;
      }
      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        reject(fail(400, 'Tệp vượt quá giới hạn tối đa 15 MB.'));
        return;
      }
      reject(err);
    });
  });
}

function requiredPermissionsForUpload(purpose: FilePurpose): string[] {
  switch (purpose) {
    case 'avatar':
      return [];
    case 'meter_evidence':
      return ['utilities.write'];
    case 'payment_evidence':
      return ['payments.manage'];
    case 'ledger_evidence':
      return ['ledger.manage'];
    case 'ticket_cost_evidence':
      return ['tickets.manage'];
    case 'notice_attachment':
      return ['notices.manage'];
    case 'ticket_attachment':
      return ['tickets.manage', 'resident.tickets.manage'];
  }
}

export function createFilesRouter(
  helpers: PortalContextHelpers,
  storage: ObjectStorageAdapter = getDefaultObjectStorage(),
): Router {
  const { db, actor, audit } = helpers;
  const router = Router();
  const wrap =
    (fn: (req: Request, res: Response) => Promise<void>) =>
    (req: Request, res: Response, next: NextFunction) => {
      fn(req, res).catch(next);
    };

  // POST /api/v1/me/files/upload (multipart/form-data: file + purpose)
  router.post(
    '/me/files/upload',
    wrap(async (req, res) => {
      await runSingleUpload(req, res);
      const { user } = await actor(req);

      const rawPurpose = String((req.body as Record<string, unknown>)?.purpose || '').trim();
      if (!isFilePurpose(rawPurpose)) {
        return fail(400, 'Mục đích tải tệp (purpose) không hợp lệ.');
      }

      const uploaded = req.file;
      if (!uploaded || !uploaded.buffer) {
        return fail(400, 'Vui lòng chọn tệp cần tải lên (field: file).');
      }

      let tenantId: string | null = null;
      if (rawPurpose !== 'avatar') {
        const rawTenant = req.get('X-Tenant-Id');
        tenantId = uuid.parse(rawTenant);
        const member = user.memberships.find(
          (m) => m.tenantId === tenantId && m.status === 'active',
        );
        const perms = member ? permissions(member.role) : [];
        const allowedPerms = requiredPermissionsForUpload(rawPurpose);
        if (!member || !allowedPerms.some((p) => perms.includes(p))) {
          await db.auditEvent.create({
            data: {
              tenantId,
              actorId: user.id,
              action: 'files.upload.denied',
              targetId: rawPurpose,
            },
          });
          return fail(403, 'Bạn không có quyền tải tệp cho mục đích này.');
        }
      }

      const prepared = validateAndPrepareUpload({
        purpose: rawPurpose,
        buffer: uploaded.buffer,
        originalName: uploaded.originalname,
        tenantId,
      });

      await storage.putObject({
        key: prepared.objectKey,
        body: uploaded.buffer,
        contentType: prepared.mimeType,
        metadata: {
          purpose: rawPurpose,
          sha256: prepared.checksumSha256,
        },
      });

      const created = await db.$transaction(async (tx) => {
        const record = await tx.fileObject.create({
          data: {
            tenantId,
            uploadedById: user.id,
            purpose: rawPurpose,
            storageProvider: storage.provider,
            bucket: storage.bucket,
            objectKey: prepared.objectKey,
            fileName: prepared.fileName,
            mimeType: prepared.mimeType,
            mediaKind: prepared.mediaKind,
            byteSize: prepared.byteSize,
            checksumSha256: prepared.checksumSha256,
            status: 'available',
          },
        });
        if (tenantId) {
          await audit(tx, { tenantId, user }, 'files.uploaded', record.id);
        }
        return record;
      });

      const url = await storage.getPresignedGetUrl(created.objectKey);
      res.status(201).json({
        id: created.id,
        purpose: created.purpose,
        fileName: created.fileName,
        mimeType: created.mimeType,
        mediaKind: created.mediaKind,
        byteSize: created.byteSize,
        checksumSha256: created.checksumSha256,
        url,
        expiresInSeconds: storage.presignedTtlSeconds,
      });
    }),
  );

  // GET /api/v1/me/files/:id/url — Issue short-lived presigned GET URL after permission check
  router.get(
    '/me/files/:id/url',
    wrap(async (req, res) => {
      const { user } = await actor(req);
      const fileId = uuid.parse(req.params.id);
      const file = await db.fileObject.findUnique({ where: { id: fileId } });
      if (!file || file.status !== 'available') {
        return fail(404, 'Không tìm thấy tệp.');
      }

      let authorized = false;

      if (file.purpose === 'avatar') {
        if (file.uploadedById === user.id) {
          authorized = true;
        } else {
          // Operators in the same tenant as the avatar owner may view it.
          const ownerMemberships = await db.membership.findMany({
            where: { userId: file.uploadedById, status: 'active' },
            select: { tenantId: true },
          });
          const ownerTenantIds = new Set(ownerMemberships.map((m) => m.tenantId));
          authorized = user.memberships.some(
            (m) =>
              m.status === 'active' &&
              ownerTenantIds.has(m.tenantId) &&
              (normalizeProductRole(m.role) === 'admin' ||
                normalizeProductRole(m.role) === 'manager'),
          );
        }
      } else if (file.tenantId) {
        const member = user.memberships.find(
          (m) => m.tenantId === file.tenantId && m.status === 'active',
        );
        const role = member ? normalizeProductRole(member.role) : null;
        if (role === 'admin') {
          authorized = true;
        } else if (role === 'manager') {
          authorized = file.purpose !== 'ledger_evidence';
        } else if (role === 'resident') {
          if (file.uploadedById === user.id) {
            authorized = true;
          } else {
            const resident = await db.resident.findFirst({
              where: { tenantId: file.tenantId, userId: user.id, status: 'active' },
              select: { id: true },
            });
            if (resident) {
              if (file.purpose === 'meter_evidence') {
                const match = await db.invoiceLine.findFirst({
                  where: {
                    meterReading: { evidenceFileId: file.id },
                    invoice: {
                      tenantId: file.tenantId,
                      residentId: resident.id,
                      status: { not: 'draft' },
                    },
                  },
                  select: { id: true },
                });
                authorized = Boolean(match);
              } else if (file.purpose === 'payment_evidence') {
                const match = await db.payment.findFirst({
                  where: {
                    tenantId: file.tenantId,
                    evidenceFileId: file.id,
                    invoice: { residentId: resident.id, status: { not: 'draft' } },
                  },
                  select: { id: true },
                });
                authorized = Boolean(match);
              } else if (
                file.purpose === 'ticket_attachment' ||
                file.purpose === 'ticket_cost_evidence'
              ) {
                const match = await db.ticket.findFirst({
                  where: {
                    tenantId: file.tenantId,
                    residentId: resident.id,
                    OR: [
                      { evidenceFileId: file.id },
                      { attachments: { some: { fileId: file.id } } },
                    ],
                  },
                  select: { id: true },
                });
                authorized = Boolean(match);
              } else if (file.purpose === 'notice_attachment') {
                const match = await db.notice.findFirst({
                  where: {
                    tenantId: file.tenantId,
                    status: 'published',
                    attachments: { some: { fileId: file.id } },
                    recipients: { some: { residentId: resident.id } },
                  },
                  select: { id: true },
                });
                authorized = Boolean(match);
              }
            }
          }
        }
      }

      if (!authorized) {
        await db.auditEvent.create({
          data: {
            tenantId: file.tenantId,
            actorId: user.id,
            action: 'files.access.denied',
            targetId: file.id,
          },
        });
        return fail(403, 'Bạn không có quyền xem tệp này.');
      }

      const url = await storage.getPresignedGetUrl(file.objectKey);
      res.json({
        id: file.id,
        purpose: file.purpose,
        fileName: file.fileName,
        mimeType: file.mimeType,
        mediaKind: file.mediaKind,
        byteSize: file.byteSize,
        url,
        expiresInSeconds: storage.presignedTtlSeconds,
      });
    }),
  );

  return router;
}
