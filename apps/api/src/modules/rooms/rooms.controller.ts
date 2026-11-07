import { Body, Controller, Get, Inject, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { AuthService } from '../../auth.service';
import { hashPassword, protectNationalId } from '../../crypto';
import { Problem } from '../../errors';
import { IdentityAccess } from '../identity/identity-access';

const uuid = z.string().uuid();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, 'Ngày không hợp lệ.');
const roomInput = z.object({
  code: z.string().trim().min(1).max(32),
  floor: z.number().int().min(0).max(100),
  roomType: z.string().trim().min(1).max(80).default('Căn hộ'),
  areaSqm: z.number().positive().max(10000).optional(),
  capacity: z.number().int().min(1).max(100).default(1),
}).strict();
const renterInput = z.object({
  displayName: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(254),
  phone: z.string().trim().regex(/^[0-9+() .-]{8,24}$/).optional().or(z.literal('')),
  password: z.string().min(12).max(128),
  nationalId: z.string().trim().regex(/^[0-9 -]{9,15}$/).refine(value => /^[0-9]{9,12}$/.test(value.replace(/[\s-]/g, '')), 'CCCD/CMND phải gồm 9 đến 12 chữ số.'),
  startsOn: isoDate,
  endsOn: isoDate,
  rentAmountVnd: z.number().int().min(0).max(9_000_000_000_000),
  requiredDepositVnd: z.number().int().min(0).max(9_000_000_000_000),
}).strict().refine(input => input.endsOn > input.startsOn, {
  path: ['endsOn'], message: 'Ngày hết hạn phải sau ngày đăng ký.',
});
const existingResidentInput = z.object({
  residentId: uuid,
  startsOn: isoDate,
  endsOn: isoDate,
  rentAmountVnd: z.number().int().min(0).max(9_000_000_000_000),
  requiredDepositVnd: z.number().int().min(0).max(9_000_000_000_000),
}).strict().refine(input => input.endsOn > input.startsOn, {
  path: ['endsOn'], message: 'Ngày hết hạn phải sau ngày đăng ký.',
});

@Controller('me/rooms')
export class RoomsController {
  constructor(
    @Inject('AUTH') private readonly auth: AuthService,
    private readonly identity: IdentityAccess,
  ) {}

  private token(req: Request) {
    return req.cookies?.hkdn_access || req.headers.authorization?.replace(/^Bearer /, '') || '';
  }

  private context(req: Request, manage = false) {
    return this.identity.resolveTenantContext({
      accessToken: this.token(req),
      requestedTenantId: String(req.header('X-Tenant-Id') || ''),
      correlationId: req.header('X-Request-Id') || undefined,
      requiredPermissionCodes: manage ? ['room.manage'] : ['organization.read'],
    });
  }

  private scoped<T>(tenantId: string, fn: (tx: import('../../database').Queryable) => Promise<T>) {
    return this.auth.db.transaction(async tx => {
      await tx.query("SELECT set_config('app.current_tenant_id', $1, true)", [tenantId]);
      return fn(tx);
    });
  }

  private async facilityId(tx: import('../../database').Queryable, tenantId: string) {
    const result = await tx.query(`
      SELECT id FROM public.facilities
      WHERE tenant_id=$1 AND status='active'
      ORDER BY CASE WHEN code='MAIN' THEN 0 ELSE 1 END, created_at, id
      LIMIT 1
    `, [tenantId]);
    if (!result.rows[0]) throw new Problem(409, 'property-not-configured', 'Tài khoản chưa có nhà/tòa nhà hoạt động.');
    return String(result.rows[0].id);
  }

  @Get()
  async list(@Req() req: Request) {
    const context = await this.context(req);
    const data = await this.scoped(context.tenantId, async tx => {
      const facilityId = await this.facilityId(tx, context.tenantId);
      const result = await tx.query(`
        SELECT r.id, r.code, r.display_name AS "displayName", r.room_type AS "roomType",
          r.area_sqm::text AS "areaSqm", r.capacity, r.operational_status AS "operationalStatus",
          to_char(r.created_at::date, 'YYYY-MM-DD') AS "createdAt",
          f.sort_order AS floor,
          lease.tenant_name AS "tenantName",
          lease.contract_id AS "contractId",
          to_char(lease.starts_on, 'YYYY-MM-DD') AS "registeredAt",
          to_char(lease.ends_on, 'YYYY-MM-DD') AS "expiresAt",
          lease.rent_amount_vnd::text AS "rentAmountVnd",
          CASE
            WHEN r.operational_status='maintenance' THEN 'maintenance'
            WHEN r.operational_status='inactive' THEN 'inactive'
            WHEN lease.contract_id IS NULL THEN 'vacant'
            WHEN lease.ends_on <= current_date + 30 THEN 'expiring'
            ELSE 'occupied'
          END AS status
        FROM public.rooms r
        JOIN public.floors f ON f.id=r.floor_id AND f.tenant_id=r.tenant_id AND f.facility_id=r.facility_id
        LEFT JOIN LATERAL (
          SELECT c.id AS contract_id, c.starts_on, c.ends_on, c.rent_amount_vnd,
            resident.legal_name AS tenant_name
          FROM public.contracts c
          JOIN public.contract_participants cp ON cp.contract_id=c.id AND cp.tenant_id=c.tenant_id
            AND cp.role='representative' AND (cp.ends_on IS NULL OR cp.ends_on >= current_date)
          JOIN public.residents resident ON resident.id=cp.resident_id AND resident.tenant_id=c.tenant_id
          WHERE c.room_id=r.id AND c.tenant_id=r.tenant_id
            AND c.status IN ('active','expiring','settling')
            AND c.starts_on <= current_date AND c.ends_on > current_date
          ORDER BY c.ends_on DESC, c.created_at DESC
          LIMIT 1
        ) lease ON true
        WHERE r.tenant_id=$1 AND r.facility_id=$2
        ORDER BY f.sort_order DESC, r.code, r.id
      `, [context.tenantId, facilityId]);
      return result.rows;
    });
    return { data };
  }

  @Post()
  async create(@Req() req: Request, @Body() body: unknown) {
    const context = await this.context(req, true);
    const input = roomInput.parse(body);
    try {
      const data = await this.scoped(context.tenantId, async tx => {
        const facilityId = await this.facilityId(tx, context.tenantId);
        await tx.query('SELECT pg_advisory_xact_lock(hashtextextended($1::text, 0))', [`room-code:${facilityId}`]);
        const duplicate = await tx.query(`
          SELECT id FROM public.rooms WHERE tenant_id=$1 AND facility_id=$2 AND lower(code)=lower($3)
        `, [context.tenantId, facilityId, input.code]);
        if (duplicate.rows.length) throw new Problem(409, 'room-already-exists', 'Mã phòng này đã tồn tại trong nhà/tòa nhà.');

        const floor = (await tx.query(`
          INSERT INTO public.floors(tenant_id,facility_id,name,sort_order)
          VALUES($1,$2,$3,$4)
          ON CONFLICT(facility_id,sort_order) DO UPDATE SET name=EXCLUDED.name
          RETURNING id
        `, [context.tenantId, facilityId, `Tầng ${input.floor}`, input.floor])).rows[0];
        const room = (await tx.query(`
          INSERT INTO public.rooms(tenant_id,facility_id,floor_id,code,display_name,room_type,area_sqm,capacity)
          VALUES($1,$2,$3,$4,$4,$5,$6,$7)
          RETURNING id,code,display_name AS "displayName",room_type AS "roomType",area_sqm::text AS "areaSqm",capacity,operational_status AS "operationalStatus",to_char(created_at::date,'YYYY-MM-DD') AS "createdAt"
        `, [context.tenantId, facilityId, floor.id, input.code, input.roomType, input.areaSqm ?? null, input.capacity])).rows[0];
        await tx.query(`
          INSERT INTO public.audit_events(tenant_id,actor_user_id,action,target_type,target_id,result,metadata)
          VALUES($1,$2,'room.created','room',$3,'succeeded',jsonb_build_object('code',$4::text,'floor',$5::integer))
        `, [context.tenantId, context.userId, room.id, input.code, input.floor]);
        return { ...room, floor: input.floor, status: 'vacant', tenantName: null, contractId: null, registeredAt: null, expiresAt: null, rentAmountVnd: null };
      });
      return { data };
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === '23505') {
        throw new Problem(409, 'room-already-exists', 'Mã phòng này đã tồn tại trong nhà/tòa nhà.');
      }
      throw error;
    }
  }

  @Post(':roomId/renters')
  async addRenter(@Req() req: Request, @Param('roomId') roomIdInput: string, @Body() body: unknown) {
    const context = await this.context(req, true);
    const roomId = uuid.parse(roomIdInput);
    const input = renterInput.parse(body);
    const passwordHash = await hashPassword(input.password);
    const nationalId = protectNationalId(input.nationalId, this.auth.settings.MAIL_ENCRYPTION_KEY);

    try {
      const data = await this.scoped(context.tenantId, async tx => {
        const room = (await tx.query(`
          SELECT id,facility_id,code,operational_status FROM public.rooms
          WHERE id=$1 AND tenant_id=$2 FOR UPDATE
        `, [roomId, context.tenantId])).rows[0];
        if (!room) throw new Problem(404, 'room-not-found', 'Không tìm thấy phòng trong nhà/tòa nhà này.');
        if (room.operational_status !== 'available') throw new Problem(409, 'room-not-available', 'Phòng đang bảo trì hoặc không hoạt động.');

        const occupied = await tx.query(`
          SELECT id FROM public.contracts WHERE room_id=$1 AND tenant_id=$2
            AND status IN ('active','expiring','expired','settling')
            AND daterange(starts_on, ends_on, '[)') && daterange($3::date, $4::date, '[)')
          LIMIT 1
        `, [roomId, context.tenantId, input.startsOn, input.endsOn]);
        if (occupied.rows.length) throw new Problem(409, 'room-already-occupied', 'Phòng đã có hợp đồng thuê trong thời gian này.');

        const existingUser = await tx.query(`
          SELECT id FROM public.users WHERE lower(email::text)=lower($1)
            OR ($2::text IS NOT NULL AND phone=$2) LIMIT 1
        `, [input.email, input.phone || null]);
        if (existingUser.rows.length) throw new Problem(409, 'renter-account-exists', 'Email hoặc số điện thoại này đã có tài khoản.');

        const duplicateId = await tx.query(`
          SELECT id FROM public.residents WHERE tenant_id=$1 AND national_id_lookup_hash=$2 LIMIT 1
        `, [context.tenantId, nationalId.lookupHash]);
        if (duplicateId.rows.length) throw new Problem(409, 'renter-id-exists', 'Số giấy tờ này đã được đăng ký trong tổ chức.');

        const userId = randomUUID();
        const residentId = randomUUID();
        const contractId = randomUUID();
        const email = input.email.trim().toLowerCase();
        await tx.query(`
          INSERT INTO public.users(id,email,phone,display_name,password_hash,status,email_verified_at)
          VALUES($1,$2,NULLIF($3,''),$4,$5,'active',now())
        `, [userId, email, input.phone || '', input.displayName, passwordHash]);
        const role = (await tx.query("SELECT id FROM public.roles WHERE code='resident'")).rows[0];
        if (!role) throw new Error('Vai trò cư dân chưa được tạo trong database.');
        await tx.query(`
          INSERT INTO public.tenant_memberships(tenant_id,user_id,role_id,status)
          VALUES($1,$2,$3,'active')
        `, [context.tenantId, userId, role.id]);
        await tx.query(`
          INSERT INTO public.residents(id,tenant_id,user_id,legal_name,encrypted_national_id,national_id_lookup_hash,national_id_key_version)
          VALUES($1,$2,$3,$4,$5,$6,1)
        `, [residentId, context.tenantId, userId, input.displayName, nationalId.encrypted, nationalId.lookupHash]);
        const contractNumber = `HD-${randomUUID().slice(0, 8).toUpperCase()}`;
        await tx.query(`
          INSERT INTO public.contracts(id,tenant_id,room_id,contract_number,starts_on,ends_on,rent_amount_vnd,required_deposit_vnd,status,activated_at,created_by_user_id)
          VALUES($1,$2,$3,$4,$5::date,$6::date,$7,$8,'active',now(),$9)
        `, [contractId, context.tenantId, roomId, contractNumber, input.startsOn, input.endsOn, input.rentAmountVnd, input.requiredDepositVnd, context.userId]);
        await tx.query(`
          INSERT INTO public.contract_participants(tenant_id,contract_id,resident_id,role,is_primary_payer,starts_on)
          VALUES($1,$2,$3,'representative',true,$4::date)
        `, [context.tenantId, contractId, residentId, input.startsOn]);
        await tx.query(`
          INSERT INTO public.audit_events(tenant_id,actor_user_id,action,target_type,target_id,result,metadata)
          VALUES($1,$2,'room.renter.assigned','contract',$3,'succeeded',jsonb_build_object('room_id',$4::uuid))
        `, [context.tenantId, context.userId, contractId, roomId]);

        return {
          roomId, residentId, contractId, tenantName: input.displayName,
          registeredAt: input.startsOn, expiresAt: input.endsOn,
          rentAmountVnd: String(input.rentAmountVnd), status: 'occupied',
        };
      });
      return { data };
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === '23P01') {
        throw new Problem(409, 'room-contract-overlap', 'Thời hạn hợp đồng bị trùng với hợp đồng khác của phòng.');
      }
      if (error && typeof error === 'object' && 'code' in error && error.code === '23505') {
        throw new Problem(409, 'renter-already-registered', 'Tài khoản, giấy tờ hoặc hợp đồng của người thuê đã tồn tại.');
      }
      throw error;
    }
  }

  @Post(':roomId/residents')
  async assignResident(@Req() req: Request, @Param('roomId') roomIdInput: string, @Body() body: unknown) {
    const context = await this.context(req, true);
    const roomId = uuid.parse(roomIdInput);
    const input = existingResidentInput.parse(body);
    try {
      const data = await this.scoped(context.tenantId, async tx => {
        const room = (await tx.query(`SELECT id,code,operational_status FROM public.rooms WHERE id=$1 AND tenant_id=$2 FOR UPDATE`, [roomId, context.tenantId])).rows[0];
        if (!room) throw new Problem(404, 'room-not-found', 'Không tìm thấy phòng trong nhà/tòa nhà này.');
        if (room.operational_status !== 'available') throw new Problem(409, 'room-not-available', 'Phòng đang bảo trì hoặc không hoạt động.');
        const occupied = await tx.query(`SELECT id FROM public.contracts WHERE room_id=$1 AND tenant_id=$2
          AND status IN ('active','expiring','expired','settling')
          AND daterange(starts_on,ends_on,'[)') && daterange($3::date,$4::date,'[)') LIMIT 1`,
        [roomId, context.tenantId, input.startsOn, input.endsOn]);
        if (occupied.rows.length) throw new Problem(409, 'room-already-occupied', 'Phòng đã có hợp đồng thuê trong thời gian này.');
        const resident = (await tx.query(`SELECT r.id,r.legal_name AS "displayName" FROM public.residents r
          JOIN public.tenant_memberships m ON m.tenant_id=r.tenant_id AND m.user_id=r.user_id AND m.status='active'
          WHERE r.id=$1 AND r.tenant_id=$2 AND r.residency_status='active' FOR UPDATE OF r`, [input.residentId, context.tenantId])).rows[0];
        if (!resident) throw new Problem(404, 'resident-not-found', 'Không tìm thấy cư dân đang hoạt động trong tổ chức này.');
        const residentOverlap = await tx.query(`SELECT c.id FROM public.contract_participants cp
          JOIN public.contracts c ON c.id=cp.contract_id AND c.tenant_id=cp.tenant_id
          WHERE cp.tenant_id=$1 AND cp.resident_id=$2 AND cp.role='representative'
            AND (cp.ends_on IS NULL OR cp.ends_on >= $3::date)
            AND c.status IN ('active','expiring','settling')
            AND daterange(c.starts_on,c.ends_on,'[)') && daterange($3::date,$4::date,'[)') LIMIT 1`,
        [context.tenantId, input.residentId, input.startsOn, input.endsOn]);
        if (residentOverlap.rows.length) throw new Problem(409, 'resident-already-assigned', 'Cư dân đã có hợp đồng trùng thời gian ở một phòng khác.');

        const contractId = randomUUID();
        const contractNumber = `HD-${randomUUID().slice(0, 8).toUpperCase()}`;
        await tx.query(`INSERT INTO public.contracts(id,tenant_id,room_id,contract_number,starts_on,ends_on,rent_amount_vnd,required_deposit_vnd,status,activated_at,created_by_user_id)
          VALUES($1,$2,$3,$4,$5::date,$6::date,$7,$8,'active',now(),$9)`,
        [contractId, context.tenantId, roomId, contractNumber, input.startsOn, input.endsOn, input.rentAmountVnd, input.requiredDepositVnd, context.userId]);
        await tx.query(`INSERT INTO public.contract_participants(tenant_id,contract_id,resident_id,role,is_primary_payer,starts_on)
          VALUES($1,$2,$3,'representative',true,$4::date)`, [context.tenantId, contractId, input.residentId, input.startsOn]);
        await tx.query(`INSERT INTO public.audit_events(tenant_id,actor_user_id,action,target_type,target_id,result,metadata)
          VALUES($1,$2,'room.resident.assigned','contract',$3,'succeeded',jsonb_build_object('room_id',$4::uuid,'resident_id',$5::uuid))`,
        [context.tenantId, context.userId, contractId, roomId, input.residentId]);
        return { roomId, roomCode: room.code, residentId: input.residentId, contractId,
          tenantName: resident.displayName, registeredAt: input.startsOn, expiresAt: input.endsOn,
          rentAmountVnd: String(input.rentAmountVnd), status: 'occupied' };
      });
      return { data };
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === '23P01') {
        throw new Problem(409, 'room-contract-overlap', 'Thời hạn hợp đồng bị trùng với hợp đồng khác của phòng.');
      }
      if (error && typeof error === 'object' && 'code' in error && error.code === '23505') {
        throw new Problem(409, 'resident-already-assigned', 'Cư dân đã được gán vào hợp đồng này.');
      }
      throw error;
    }
  }
}
