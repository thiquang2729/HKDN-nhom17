import { Router, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import {
  getDefaultObjectStorage,
  getLocalStorageAdapter,
  storageForKey,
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
      return ['payments.manage', 'resident.invoices.read'];
    case 'ledger_evidence':
      return ['ledger.manage'];
    case 'ticket_cost_evidence':
      return ['tickets.manage'];
    case 'notice_attachment':
      return ['notices.manage'];
    case 'ticket_attachment':
      return ['tickets.manage', 'resident.tickets.manage'];
    case 'residency_export':
      return ['compliance.manage'];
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

  router.get('/me/files/local-content',wrap(async(req,res)=>{
    if(typeof req.query.key!=='string'||typeof req.query.sig!=='string'||typeof req.query.expires!=='string')return fail(400,'Thiếu thông tin liên kết tệp.');
    const key=req.query.key;
    const record=await db.fileObject.findFirst({where:{objectKey:key,storageProvider:'local',status:'available'},select:{mimeType:true,fileName:true,purpose:true}});
    if(!record)return fail(404,'Không tìm thấy tệp.');
    const body=await getLocalStorageAdapter().readSigned(key,Number(req.query.expires),req.query.sig);
    res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');
    if(record.purpose==='residency_export'){
      const safeName=record.fileName.replace(/["\r\n]/g,'_');
      res.setHeader('Content-Disposition',`attachment; filename="${safeName}"`);
    }
    res.type(record.mimeType).send(body);
  }));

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

      const objectKey=storage.provider==="local"?"local/"+prepared.objectKey:prepared.objectKey;
      try { await storage.putObject({
        key: objectKey,
        body: uploaded.buffer,
        contentType: prepared.mimeType,
        metadata: {
          purpose: rawPurpose,
          sha256: prepared.checksumSha256,
        },
      }); } catch(error) {
        console.error("File upload failed:",error instanceof Error?error.name:"unknown");
        return fail(503,"Không thể lưu ảnh chứng từ. Kiểm tra cấu hình lưu trữ ảnh và quyền truy cập.");
      }

      const created = await db.$transaction(async (tx) => {
        const record = await tx.fileObject.create({
          data: {
            tenantId,
            uploadedById: user.id,
            purpose: rawPurpose,
            storageProvider: storage.provider,
            bucket: storage.bucket,
            objectKey,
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
          authorized =
            file.purpose !== 'ledger_evidence' && file.purpose !== 'residency_export';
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
                if (match) {
                  authorized = true;
                } else if (file.purpose === 'ticket_attachment') {
                  // Also authorize RoomChatMessage media for residents of the same room (since contract.startsOn)
                  const chatMsg = await db.roomChatMessage.findFirst({
                    where: { tenantId: file.tenantId, fileId: file.id },
                    select: { roomId: true, createdAt: true },
                  });
                  if (chatMsg) {
                    const activeContract = await db.contract.findFirst({
                      where: {
                        tenantId: file.tenantId,
                        residentId: resident.id,
                        roomId: chatMsg.roomId,
                        status: 'active',
                        startsOn: { lte: chatMsg.createdAt },
                      },
                      select: { id: true },
                    });
                    authorized = Boolean(activeContract);
                  }
                }
              } else if (file.purpose === 'notice_attachment') {
                const now = new Date();
                const match = await db.notice.findFirst({
                  where: {
                    tenantId: file.tenantId,
                    status: 'published',
                    attachments: { some: { fileId: file.id } },
                    AND: [
                      { OR: [{ visibleFrom: null }, { visibleFrom: { lte: now } }] },
                      { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
                      {
                        OR: [
                          { recipients: { some: { residentId: resident.id } } },
                          { targetScope: 'all_residents', recipientSnapshotted: false },
                        ],
                      },
                    ],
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

      const url = await storageForKey(file.objectKey,storage).getPresignedGetUrl(file.objectKey);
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
