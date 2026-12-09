import { Router } from 'express';
import { fail, type PortalContextHelpers } from '../../portal/context.js';
import { uuid } from '../../portal/validation.js';
import {
  buildFloorDtos,
  computeMissingFloorNumbers,
  defaultFloorName,
  validateFloorDeletion,
  validateFloorSortOrderChange,
} from './settings.domain.js';
import {
  createFloorSchema,
  updateFloorSchema,
  updatePropertySettingsSchema,
} from './settings.schemas.js';

export function createSettingsRouter(portal: PortalContextHelpers): Router {
  const router = Router();
  const { db, context, mutate, audit } = portal;

  router.get('/me/property-settings', async (req, res) => {
    const ctx = await context(req, 'settings.read');
    const org = await db.organization.findUnique({
      where: { id: ctx.tenantId },
      select: {
        id: true,
        name: true,
        address: true,
        timezone: true,
        billingCloseDay: true,
        dueDays: true,
        updatedAt: true,
      },
    });
    if (!org) return fail(404, 'Không tìm thấy cấu hình cơ sở.');

    res.json({
      data: {
        id: org.id,
        name: org.name,
        address: org.address,
        timezone: org.timezone,
        billingCloseDay: org.billingCloseDay,
        dueDays: org.dueDays,
        updatedAt: org.updatedAt.toISOString(),
      },
      canManage: ctx.member.role === 'landlord' || ctx.member.role === 'admin',
    });
  });

  router.patch('/me/property-settings', async (req, res) => {
    const input = updatePropertySettingsSchema.parse(req.body);
    const updated = await mutate(req, 'settings.manage', async (tx, ctx) => {
      const org = await tx.organization.update({
        where: { id: ctx.tenantId },
        data: {
          name: input.name,
          address: input.address,
          timezone: input.timezone,
          billingCloseDay: input.billingCloseDay,
          dueDays: input.dueDays,
        },
        select: {
          id: true,
          name: true,
          address: true,
          timezone: true,
          billingCloseDay: true,
          dueDays: true,
          updatedAt: true,
        },
      });
      await audit(tx, ctx, 'settings.property.updated', org.id);
      return org;
    });

    res.json({
      data: {
        id: updated.id,
        name: updated.name,
        address: updated.address,
        timezone: updated.timezone,
        billingCloseDay: updated.billingCloseDay,
        dueDays: updated.dueDays,
        updatedAt: updated.updatedAt.toISOString(),
      },
    });
  });

  router.get('/me/floors', async (req, res) => {
    const ctx = await context(req, 'settings.read');
    const [existingFloors, rooms] = await Promise.all([
      db.floor.findMany({
        where: { tenantId: ctx.tenantId },
        orderBy: { sortOrder: 'asc' },
      }),
      db.room.findMany({
        where: { tenantId: ctx.tenantId, operationalStatus: { not: 'inactive' } },
        select: { floor: true, operationalStatus: true },
      }),
    ]);

    const missingFloors = computeMissingFloorNumbers(
      existingFloors.map((f) => f.sortOrder),
      rooms,
    );

    let floors = existingFloors;
    if (missingFloors.length > 0) {
      await db.floor.createMany({
        data: missingFloors.map((floorNum) => ({
          tenantId: ctx.tenantId,
          name: defaultFloorName(floorNum),
          sortOrder: floorNum,
        })),
        skipDuplicates: true,
      });
      floors = await db.floor.findMany({
        where: { tenantId: ctx.tenantId },
        orderBy: { sortOrder: 'asc' },
      });
    }

    res.json({
      data: buildFloorDtos(floors, rooms),
      canManage: ctx.member.role === 'landlord' || ctx.member.role === 'admin',
    });
  });

  router.post('/me/floors', async (req, res) => {
    const input = createFloorSchema.parse(req.body);
    const created = await mutate(req, 'settings.manage', async (tx, ctx) => {
      const duplicate = await tx.floor.findFirst({
        where: {
          tenantId: ctx.tenantId,
          OR: [{ sortOrder: input.sortOrder }, { name: input.name }],
        },
      });
      if (duplicate) {
        if (duplicate.sortOrder === input.sortOrder) {
          return fail(409, `Thứ tự tầng ${input.sortOrder} đã tồn tại.`);
        }
        return fail(409, `Tên tầng "${input.name}" đã tồn tại.`);
      }

      const codes = Array.from({ length: input.roomCount ?? 0 }, (_, i) =>
        'P.' + String(input.sortOrder * 100 + i).padStart(3, '0'),
      );
      if (codes.length > 0) {
        const conflict = await tx.room.findFirst({
          where: { tenantId: ctx.tenantId, code: { in: codes } },
          select: { code: true },
        });
        if (conflict) return fail(409, 'Mã phòng ' + conflict.code + ' đã tồn tại.');
      }
      const floor = await tx.floor.create({
        data: {
          tenantId: ctx.tenantId,
          name: input.name,
          sortOrder: input.sortOrder,
        },
      });
      if (codes.length > 0) {
        await tx.room.createMany({
          data: codes.map((code) => ({
            tenantId: ctx.tenantId, code, floor: floor.sortOrder,
            roomType: '', operationalStatus: 'unconfigured',
            capacity: 1, rentAmountVnd: 0, requiredDepositVnd: 0,
          })),
        });
      }
      await audit(tx, ctx, 'settings.floor.created', floor.id);
      const roomCount = await tx.room.count({
        where: {
          tenantId: ctx.tenantId,
          floor: floor.sortOrder,
          operationalStatus: { not: 'inactive' },
        },
      });
      return { floor, roomCount };
    });

    res.status(201).json({
      data: {
        id: created.floor.id,
        name: created.floor.name,
        sortOrder: created.floor.sortOrder,
        roomCount: created.roomCount,
        createdAt: created.floor.createdAt.toISOString(),
        updatedAt: created.floor.updatedAt.toISOString(),
      },
    });
  });

  router.patch('/me/floors/:id', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const input = updateFloorSchema.parse(req.body);

    const updated = await mutate(req, 'settings.manage', async (tx, ctx) => {
      const existing = await tx.floor.findFirst({
        where: { id, tenantId: ctx.tenantId },
      });
      if (!existing) return fail(404, 'Không tìm thấy tầng.');

      const roomCount = await tx.room.count({
        where: {
          tenantId: ctx.tenantId,
          floor: existing.sortOrder,
          operationalStatus: { not: 'inactive' },
        },
      });

      if (input.roomCount !== undefined) {
        if ((input.name !== undefined && input.name !== existing.name) ||
            (input.sortOrder !== undefined && input.sortOrder !== existing.sortOrder)) {
          return fail(422, 'Không được thay đổi tên hoặc thứ tự tầng khi chỉnh sửa số phòng.');
        }
        const delta = input.roomCount - roomCount;
        if (delta > 0) {
          if (existing.sortOrder < 0) return fail(422, 'Tầng tạo phòng phải từ 0 đến 100.');
          const used = await tx.room.findMany({
            where: { tenantId: ctx.tenantId }, select: { code: true },
          });
          const usedCodes = new Set(used.map(room => room.code));
          const codes = Array.from({length:100}, (_, i) =>
            'P.' + String(existing.sortOrder * 100 + i).padStart(3, '0'),
          ).filter(code => !usedCodes.has(code)).slice(0, delta);
          if (codes.length < delta) return fail(409, 'Không còn đủ mã phòng trống cho tầng này.');
          await tx.room.createMany({ data: codes.map(code => ({
            tenantId: ctx.tenantId, code, floor: existing.sortOrder, roomType: '',
            operationalStatus: 'unconfigured', capacity: 1, rentAmountVnd: 0, requiredDepositVnd: 0,
          })) });
        } else if (delta < 0) {
          // Only blank, unused rooms may be removed. Never discard configured rooms or related data.
          const removable = { tenantId: ctx.tenantId, floor: existing.sortOrder,
            operationalStatus: 'unconfigured', contracts: { none: {} },
            meterReadings: { none: {} }, invoices: { none: {} }, tickets: { none: {} },
            reservations: { none: {} }, chatMessages: { none: {} } };
          const candidates = await tx.room.findMany({ where: removable,
            select: { id: true }, orderBy: { code: 'desc' }, take: -delta });
          if (candidates.length !== -delta) return fail(409,
            'Không thể giảm số phòng vì có phòng đã nhập thông tin hoặc đã phát sinh dữ liệu.');
          const removed = await tx.room.deleteMany({ where: { ...removable, id: { in: candidates.map(room => room.id) } } });
          if (removed.count !== -delta) return fail(409, 'Danh sách phòng vừa thay đổi. Vui lòng thử lại.');
        }
        if (delta !== 0) await audit(tx, ctx, 'settings.floor.rooms.updated', existing.id);
        return { floor: existing, roomCount: input.roomCount };
      }

      const nextSortOrder = input.sortOrder ?? existing.sortOrder;
      const nextName = input.name ?? existing.name;

      const sortOrderError = validateFloorSortOrderChange(
        existing.sortOrder,
        nextSortOrder,
        roomCount,
      );
      if (sortOrderError) return fail(409, sortOrderError);

      const duplicate = await tx.floor.findFirst({
        where: {
          tenantId: ctx.tenantId,
          id: { not: id },
          OR: [{ sortOrder: nextSortOrder }, { name: nextName }],
        },
      });
      if (duplicate) {
        if (duplicate.sortOrder === nextSortOrder) {
          return fail(409, `Thứ tự tầng ${nextSortOrder} đã tồn tại.`);
        }
        return fail(409, `Tên tầng "${nextName}" đã tồn tại.`);
      }

      const floor = await tx.floor.update({
        where: { id },
        data: {
          name: nextName,
          sortOrder: nextSortOrder,
        },
      });
      await audit(tx, ctx, 'settings.floor.updated', floor.id);
      return { floor, roomCount };
    });

    res.json({
      data: {
        id: updated.floor.id,
        name: updated.floor.name,
        sortOrder: updated.floor.sortOrder,
        roomCount: updated.roomCount,
        createdAt: updated.floor.createdAt.toISOString(),
        updatedAt: updated.floor.updatedAt.toISOString(),
      },
    });
  });

  router.delete('/me/floors/:id', async (req, res) => {
    const id = uuid.parse(req.params.id);

    const deleted = await mutate(req, 'settings.manage', async (tx, ctx) => {
      const existing = await tx.floor.findFirst({
        where: { id, tenantId: ctx.tenantId },
      });
      if (!existing) return fail(404, 'Không tìm thấy tầng.');

      const roomCount = await tx.room.count({
        where: {
          tenantId: ctx.tenantId,
          floor: existing.sortOrder,
          operationalStatus: { not: 'inactive' },
        },
      });

      const deletionError = validateFloorDeletion(roomCount);
      if (deletionError) return fail(409, deletionError);

      await tx.floor.delete({ where: { id } });
      await audit(tx, ctx, 'settings.floor.deleted', id);
      return { id };
    });

    res.json({ data: deleted });
  });

  return router;
}
