import { Body, Controller, Delete, Get, Inject, Param, Patch, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { AuthService } from '../../auth.service';
import { hashPassword, protectNationalId } from '../../crypto';
import { Problem } from '../../errors';
import { IdentityAccess } from '../identity/identity-access';

const id = z.string().uuid();
const createInput = z.object({
  displayName: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(254),
  phone: z.string().trim().regex(/^[0-9+() .-]{8,24}$/).optional().or(z.literal('')),
  password: z.string().min(12).max(128),
  nationalId: z.string().trim().regex(/^[0-9 -]{9,15}$/).refine(value => /^[0-9]{9,12}$/.test(value.replace(/[\s-]/g, '')), 'CCCD/CMND phải gồm 9 đến 12 chữ số.'),
}).strict();
const updateInput = z.object({
  displayName: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().toLowerCase().email().max(254).optional(),
  phone: z.string().trim().regex(/^[0-9+() .-]{8,24}$/).optional().or(z.literal('')),
  password: z.string().min(12).max(128).optional(),
}).strict().refine(value => Object.keys(value).length > 0, 'Cần có thông tin cập nhật.');

@Controller('me/residents')
export class ResidentsController {
  constructor(@Inject('AUTH') private readonly auth: AuthService, private readonly identity: IdentityAccess) {}

  private token(req: Request) {
    return req.cookies?.hkdn_access || req.headers.authorization?.replace(/^Bearer /, '') || '';
  }

  private async context(req: Request, requiredPermissionCodes: string[] = ['membership.manage']) {
    return this.identity.resolveTenantContext({
      accessToken: this.token(req),
      requestedTenantId: String(req.header('X-Tenant-Id') || ''),
      correlationId: req.header('X-Request-Id') || undefined,
      requiredPermissionCodes,
    });
  }

  private scoped<T>(tenantId: string, fn: (tx: import('../../database').Queryable) => Promise<T>) {
    return this.auth.db.transaction(async tx => {
      await tx.query("SELECT set_config('app.current_tenant_id', $1, true)", [tenantId]);
      return fn(tx);
    });
  }

  @Get()
  async list(@Req() req: Request) {
    const { tenantId } = await this.context(req);
    const data = await this.scoped(tenantId, async tx => (await tx.query(`
      SELECT r.id, r.legal_name AS "displayName", u.email, u.phone,
        r.residency_status AS status,
        current_room.code AS "roomCode", current_room.id AS "roomId",
        to_char(current_contract.starts_on, 'YYYY-MM-DD') AS "startsOn",
        to_char(current_contract.ends_on, 'YYYY-MM-DD') AS "endsOn"
      FROM public.residents r
      JOIN public.users u ON u.id=r.user_id
      LEFT JOIN LATERAL (
        SELECT c.id, c.room_id, c.starts_on, c.ends_on
        FROM public.contract_participants cp
        JOIN public.contracts c ON c.id=cp.contract_id AND c.tenant_id=cp.tenant_id
        WHERE cp.tenant_id=r.tenant_id AND cp.resident_id=r.id AND cp.role='representative'
          AND (cp.ends_on IS NULL OR cp.ends_on >= current_date)
          AND c.status IN ('active','expiring','settling')
          AND c.starts_on <= current_date AND c.ends_on > current_date
        ORDER BY c.ends_on DESC, c.created_at DESC LIMIT 1
      ) current_contract ON true
      LEFT JOIN public.rooms current_room ON current_room.id=current_contract.room_id AND current_room.tenant_id=r.tenant_id
      WHERE r.tenant_id=$1
      ORDER BY CASE r.residency_status WHEN 'active' THEN 0 WHEN 'inactive' THEN 1 ELSE 2 END, r.legal_name, r.id
    `, [tenantId])).rows);
    return { data };
  }

  @Get('dashboard')
  async dashboard(@Req() req: Request) {
    const context = await this.context(req, ['organization.read']);
    const data = await this.scoped(context.tenantId, async tx => {
      const resident = (await tx.query(`
        SELECT r.id, r.legal_name AS "residentName", r.residency_status AS "residentStatus"
        FROM public.residents r
        WHERE r.tenant_id=$1 AND r.user_id=$2
        LIMIT 1
      `, [context.tenantId, context.userId])).rows[0];
      if (!resident) throw new Problem(404, 'resident-profile-not-found', 'Tài khoản này chưa có hồ sơ cư dân trong tổ chức đang chọn.');

      const current = (await tx.query(`
        SELECT facility.name AS "facilityName", room.code AS "roomCode", floor.name AS "floorName",
          contract.contract_number AS "contractNumber",
          to_char(contract.starts_on, 'YYYY-MM-DD') AS "startsOn",
          to_char(contract.ends_on, 'YYYY-MM-DD') AS "endsOn",
          contract.rent_amount_vnd::text AS "rentAmountVnd",
          contract.required_deposit_vnd::text AS "requiredDepositVnd",
          contract.status AS "contractStatus",
          due.invoice_number AS "invoiceNumber",
          due.outstanding_vnd::text AS "invoiceOutstandingVnd",
          due.total_vnd::text AS "invoiceTotalVnd",
          due.paid_vnd::text AS "invoicePaidVnd",
          to_char(due.due_at::date, 'YYYY-MM-DD') AS "invoiceDueOn",
          due.status AS "invoiceStatus",
          COALESCE(due.lines, '[]'::json) AS "invoiceLines"
        FROM public.contract_participants participant
        JOIN public.contracts contract ON contract.id=participant.contract_id AND contract.tenant_id=participant.tenant_id
        JOIN public.rooms room ON room.id=contract.room_id AND room.tenant_id=contract.tenant_id
        JOIN public.floors floor ON floor.id=room.floor_id AND floor.tenant_id=room.tenant_id
        JOIN public.facilities facility ON facility.id=room.facility_id AND facility.tenant_id=room.tenant_id
        LEFT JOIN LATERAL (
          SELECT invoice.invoice_number, invoice.outstanding_vnd, invoice.total_vnd, invoice.paid_vnd,
            invoice.due_at, invoice.status,
            (SELECT json_agg(json_build_object('description', line.description, 'amountVnd', line.amount_vnd::text) ORDER BY line.created_at, line.id)
              FROM public.invoice_lines line WHERE line.tenant_id=invoice.tenant_id AND line.invoice_id=invoice.id) AS lines
          FROM public.invoices invoice
          WHERE invoice.tenant_id=contract.tenant_id AND invoice.contract_id=contract.id
            AND invoice.outstanding_vnd > 0 AND invoice.status IN ('issued','partially_paid','overdue')
          ORDER BY invoice.due_at, invoice.created_at
          LIMIT 1
        ) due ON true
        WHERE participant.tenant_id=$1 AND participant.resident_id=$2
          AND participant.starts_on <= current_date AND (participant.ends_on IS NULL OR participant.ends_on >= current_date)
          AND contract.status IN ('active','expiring','settling')
          AND contract.starts_on <= current_date AND contract.ends_on > current_date
        ORDER BY contract.ends_on, contract.created_at DESC
        LIMIT 1
      `, [context.tenantId, resident.id])).rows[0] ?? null;
      return { ...resident, ...(current ?? {}), hasCurrentContract: Boolean(current) };
    });
    return { data };
  }

  @Post()
  async create(@Req() req: Request, @Body() body: unknown) {
    const context = await this.context(req);
    const { tenantId } = context;
    const input = createInput.parse(body);
    const passwordHash = await hashPassword(input.password);
    const nationalId = protectNationalId(input.nationalId, this.auth.settings.MAIL_ENCRYPTION_KEY);
    try {
      const data = await this.scoped(tenantId, async tx => {
        const existingUser = await tx.query(`SELECT id FROM public.users WHERE lower(email::text)=lower($1)
          OR ($2::text IS NOT NULL AND phone=$2) LIMIT 1`, [input.email, input.phone || null]);
        if (existingUser.rows.length) throw new Problem(409, 'resident-account-exists', 'Email hoặc số điện thoại này đã có tài khoản.');
        const userId = randomUUID();
        const residentId = randomUUID();
        const role = (await tx.query("SELECT id FROM public.roles WHERE code='resident'")).rows[0];
        if (!role) throw new Error('Vai trò cư dân chưa được tạo trong database.');
        await tx.query(`INSERT INTO public.users(id,email,phone,display_name,password_hash,status,email_verified_at)
          VALUES($1,$2,NULLIF($3,''),$4,$5,'active',now())`, [userId, input.email, input.phone || '', input.displayName, passwordHash]);
        await tx.query(`INSERT INTO public.tenant_memberships(tenant_id,user_id,role_id,status) VALUES($1,$2,$3,'active')`, [tenantId, userId, role.id]);
        await tx.query(`INSERT INTO public.residents(id,tenant_id,user_id,legal_name,encrypted_national_id,national_id_lookup_hash,national_id_key_version)
          VALUES($1,$2,$3,$4,$5,$6,1)`, [residentId, tenantId, userId, input.displayName, nationalId.encrypted, nationalId.lookupHash]);
        await tx.query(`INSERT INTO public.audit_events(tenant_id,actor_user_id,action,target_type,target_id,result,metadata)
          VALUES($1,$2,'resident.created','resident',$3,'succeeded','{}'::jsonb)`, [tenantId, context.userId, residentId]);
        return { id: residentId, displayName: input.displayName, email: input.email, phone: input.phone || null, status: 'active', roomCode: null };
      });
      return { data };
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === '23505') {
        throw new Problem(409, 'resident-already-registered', 'Tài khoản hoặc CCCD/CMND này đã được đăng ký trong tổ chức.');
      }
      throw error;
    }
  }

  @Patch(':residentId')
  async update(@Req() req: Request, @Param('residentId') residentIdInput: string, @Body() body: unknown) {
    const { tenantId } = await this.context(req);
    const residentId = id.parse(residentIdInput);
    const input = updateInput.parse(body);
    const passwordHash = input.password ? await hashPassword(input.password) : null;
    try {
      const data = await this.scoped(tenantId, async tx => {
        const resident = (await tx.query(`SELECT r.user_id FROM public.residents r WHERE r.id=$1 AND r.tenant_id=$2 FOR UPDATE`, [residentId, tenantId])).rows[0];
        if (!resident) throw new Problem(404, 'resident-not-found', 'Không tìm thấy cư dân.');
        if (input.email) {
          const duplicate = await tx.query('SELECT id FROM public.users WHERE lower(email::text)=lower($1) AND id<>$2 LIMIT 1', [input.email, resident.user_id]);
          if (duplicate.rows.length) throw new Problem(409, 'resident-email-exists', 'Email này đã được tài khoản khác sử dụng.');
        }
        const changes: unknown[] = [resident.user_id];
        let set = '';
        if (input.displayName !== undefined) { changes.push(input.displayName); set += `,display_name=$${changes.length}`; }
        if (input.email !== undefined) { changes.push(input.email); set += `,email=$${changes.length}`; }
        if (input.phone !== undefined) { changes.push(input.phone || null); set += `,phone=$${changes.length}`; }
        if (passwordHash) { changes.push(passwordHash); set += `,password_hash=$${changes.length}`; }
        await tx.query(`UPDATE public.users SET updated_at=now()${set} WHERE id=$1`, changes);
        if (passwordHash) {
          await tx.query(`UPDATE hkdn_auth.sessions SET revoked_at=COALESCE(revoked_at,now())
            WHERE user_id IN (SELECT id FROM hkdn_auth.users WHERE business_user_id=$1)`, [resident.user_id]);
        }
        if (input.displayName !== undefined) await tx.query('UPDATE public.residents SET legal_name=$3,updated_at=now() WHERE id=$1 AND tenant_id=$2', [residentId, tenantId, input.displayName]);
        return (await tx.query(`SELECT r.id,r.legal_name AS "displayName",u.email,u.phone,r.residency_status AS status
          FROM public.residents r JOIN public.users u ON u.id=r.user_id WHERE r.id=$1 AND r.tenant_id=$2`, [residentId, tenantId])).rows[0];
      });
      return { data };
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === '23505') throw new Problem(409, 'resident-email-exists', 'Email này đã được sử dụng.');
      throw error;
    }
  }

  @Delete(':residentId')
  async archive(@Req() req: Request, @Param('residentId') residentIdInput: string) {
    const context = await this.context(req);
    const { tenantId } = context;
    const residentId = id.parse(residentIdInput);
    return this.scoped(tenantId, async tx => {
      const resident = (await tx.query('SELECT id,user_id,residency_status FROM public.residents WHERE id=$1 AND tenant_id=$2 FOR UPDATE', [residentId, tenantId])).rows[0];
      if (!resident) throw new Problem(404, 'resident-not-found', 'Không tìm thấy cư dân.');
      const activeContract = await tx.query(`SELECT c.id FROM public.contract_participants cp
        JOIN public.contracts c ON c.id=cp.contract_id AND c.tenant_id=cp.tenant_id
        WHERE cp.tenant_id=$1 AND cp.resident_id=$2 AND cp.role='representative'
          AND (cp.ends_on IS NULL OR cp.ends_on >= current_date)
          AND c.status IN ('active','expiring','settling') AND c.starts_on <= current_date AND c.ends_on > current_date LIMIT 1`, [tenantId, residentId]);
      if (activeContract.rows.length) throw new Problem(409, 'resident-has-active-contract', 'Cư dân đang có hợp đồng hiệu lực. Hãy kết thúc hợp đồng trước khi lưu trữ hồ sơ.');
      await tx.query(`UPDATE public.residents SET residency_status='archived',updated_at=now() WHERE id=$1 AND tenant_id=$2`, [residentId, tenantId]);
      await tx.query(`UPDATE public.tenant_memberships SET status='revoked',updated_at=now() WHERE tenant_id=$1 AND user_id=$2`, [tenantId, resident.user_id]);
      await tx.query(`INSERT INTO public.audit_events(tenant_id,actor_user_id,action,target_type,target_id,result,metadata)
        VALUES($1,$2,'resident.archived','resident',$3,'succeeded','{}'::jsonb)`, [tenantId, context.userId, residentId]);
      return { data: { id: residentId, status: 'archived' } };
    });
  }
}
