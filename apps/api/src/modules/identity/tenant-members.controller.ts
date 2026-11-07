import { Body, Controller, Delete, Get, Inject, Patch, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { AuthService } from '../../auth.service';
import { Problem } from '../../errors';
import { hashPassword } from '../../crypto';
import { IdentityAccess } from './identity-access';

const id = z.string().uuid();
const staffRoles = ['manager', 'accountant', 'technician', 'security', 'staff'] as const;
const inviteInput = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  displayName: z.string().trim().min(2).max(120).optional(),
  password: z.string().min(12).max(128).optional(),
  roleCode: z.string().trim().min(2).max(64),
  facilityIds: z.array(id).max(100).default([]),
}).strict();
const updateInput = z.object({
  roleCode: z.string().trim().min(2).max(64).optional(),
  status: z.enum(['active', 'suspended', 'revoked']).optional(),
  displayName: z.string().trim().min(2).max(120).optional(),
  facilityIds: z.array(id).max(100).optional(),
}).strict().refine(v => Object.values(v).some(value => value !== undefined));

@Controller('me/tenant-memberships')
export class TenantMembersController {
  constructor(
    @Inject('AUTH') private readonly auth: AuthService,
    private readonly identity: IdentityAccess,
  ) {}

  private token(req: Request) {
    return req.cookies?.hkdn_access || req.headers.authorization?.replace(/^Bearer /, '') || '';
  }

  private async context(req: Request, manage = false) {
    const context = await this.identity.resolveTenantContext({
      accessToken: this.token(req), requestedTenantId: String(req.header('X-Tenant-Id') || ''),
      correlationId: req.header('X-Request-Id') || undefined,
      requiredPermissionCodes: manage ? ['membership.manage'] : undefined,
    });
    return context;
  }

  private async scoped<T>(tenantId: string, fn: (tx: import('../../database').Queryable) => Promise<T>) {
    return this.auth.db.transaction(async tx => {
      await tx.query("SELECT set_config('app.current_tenant_id', $1, true)", [tenantId]);
      return fn(tx);
    });
  }

  @Get('members')
  async members(@Req() req: Request) {
    const context = await this.context(req, true);
    const data = await this.scoped(context.tenantId, async tx => (await tx.query(`
      SELECT m.id, u.display_name AS "displayName", u.email, r.code AS role, m.status,
        COALESCE(array_agg(DISTINCT f.id) FILTER (WHERE f.id IS NOT NULL), '{}') AS "facilityIds"
      FROM public.tenant_memberships m
      JOIN public.users u ON u.id=m.user_id
      JOIN public.roles r ON r.id=m.role_id
      LEFT JOIN public.facility_staff_assignments a ON a.tenant_id=m.tenant_id AND a.membership_id=m.id AND a.active=true
      LEFT JOIN public.facilities f ON f.id=a.facility_id AND f.tenant_id=m.tenant_id
      WHERE m.tenant_id=$1 AND r.code=ANY($2::text[])
      GROUP BY m.id,u.display_name,u.email,r.code ORDER BY u.display_name,m.id
    `, [context.tenantId, staffRoles])).rows);
    return { data };
  }

  @Get('roles')
  async roles(@Req() req: Request) {
    const context = await this.context(req, true);
    const data = await this.scoped(context.tenantId, async tx => (await tx.query(`
      SELECT r.code,r.name FROM public.roles r WHERE r.code=ANY($1::text[]) ORDER BY r.name
    `, [staffRoles])).rows);
    return { data };
  }

  @Get('facilities')
  async facilities(@Req() req: Request) {
    const context = await this.context(req, true);
    const data = await this.scoped(context.tenantId, async tx => (await tx.query(`
      SELECT id,name,code FROM public.facilities WHERE tenant_id=$1 AND status='active' ORDER BY name
    `, [context.tenantId])).rows);
    return { data };
  }

  @Post('invitations')
  async invite(@Req() req: Request, @Body() body: unknown) {
    const context = await this.context(req, true);
    const input = inviteInput.parse(body);
    const passwordHash = input.password ? await hashPassword(input.password) : null;
    return this.scoped(context.tenantId, async tx => {
      if (!staffRoles.includes(input.roleCode as typeof staffRoles[number])) throw new Problem(400, 'invalid-staff-role', 'Chỉ có thể tạo nhân sự với vai trò quản lý, kế toán, kỹ thuật, bảo vệ hoặc nhân viên.');
      if (!input.facilityIds.length) throw new Problem(422, 'staff-facility-required', 'Hãy chọn ít nhất một nhà/tòa nhà cho nhân sự.');
      const role = (await tx.query("SELECT id FROM public.roles WHERE code=$1", [input.roleCode])).rows[0];
      if (!role) throw new Problem(400, 'invalid-role', 'Vai trò không hợp lệ.');
      const facilities = await tx.query("SELECT id FROM public.facilities WHERE tenant_id=$1 AND id=ANY($2::uuid[]) AND status='active'", [context.tenantId, input.facilityIds]);
      if (facilities.rows.length !== input.facilityIds.length) throw new Problem(400, 'invalid-facility-scope', 'Một hoặc nhiều cơ sở không thuộc tổ chức này.');

      let user = (await tx.query('SELECT id,status FROM public.users WHERE lower(email::text)=lower($1) FOR UPDATE', [input.email])).rows[0];
      let accountCreated = false;
      let membershipStatus: 'active' | 'invited';
      if (!user) {
        if (!input.displayName || !passwordHash) {
          throw new Problem(422, 'account-credentials-required', 'Tài khoản mới cần họ tên và mật khẩu khởi tạo tối thiểu 12 ký tự.');
        }
        user = (await tx.query(`INSERT INTO public.users(id,email,display_name,password_hash,status,email_verified_at)
          VALUES($1,$2,$3,$4,'active',now()) RETURNING id,status`, [randomUUID(), input.email, input.displayName, passwordHash])).rows[0];
        accountCreated = true;
        membershipStatus = 'active';
      } else {
        if (user.status !== 'active') throw new Problem(409, 'user-not-active', 'Tài khoản email này chưa hoạt động hoặc đã bị đình chỉ.');
        membershipStatus = 'invited';
      }

      const previous = (await tx.query('SELECT id,status FROM public.tenant_memberships WHERE tenant_id=$1 AND user_id=$2 FOR UPDATE', [context.tenantId, user.id])).rows[0];
      if (previous?.status === 'active') throw new Problem(409, 'member-already-active', 'Tài khoản này đã là thành viên đang hoạt động của tổ chức.');
      const member = previous
        ? (await tx.query(`UPDATE public.tenant_memberships SET role_id=$3,status=$4,updated_at=now()
            WHERE tenant_id=$1 AND user_id=$2 RETURNING id`, [context.tenantId, user.id, role.id, membershipStatus])).rows[0]
        : (await tx.query(`INSERT INTO public.tenant_memberships(tenant_id,user_id,role_id,status)
            VALUES($1,$2,$3,$4) RETURNING id`, [context.tenantId, user.id, role.id, membershipStatus])).rows[0];
      await tx.query('UPDATE public.facility_staff_assignments SET active=false WHERE tenant_id=$1 AND membership_id=$2', [context.tenantId, member.id]);
      for (const facilityId of input.facilityIds) await tx.query(`INSERT INTO public.facility_staff_assignments(tenant_id,facility_id,membership_id,responsibility,active)
        VALUES($1,$2,$3,'management',true) ON CONFLICT(facility_id,membership_id,responsibility) DO UPDATE SET active=true`, [context.tenantId, facilityId, member.id]);
      return { data: { membershipId: member.id, status: membershipStatus, accountCreated, email: input.email } };
    });
  }
  @Post('accept')
  async accept(@Req() req: Request, @Body() body: unknown) {
    const { tenantId } = z.object({ tenantId: id }).strict().parse(body);
    const user = await this.auth.me(this.token(req));
    const pending = user.memberships.some((m: { tenantId: string; status: string }) => m.tenantId === tenantId && m.status === 'invited');
    if (!pending) throw new Problem(404, 'invitation-not-found', 'Không tìm thấy lời mời đang chờ của bạn.');
    const result = await this.scoped(tenantId, async tx => tx.query(`
      UPDATE public.tenant_memberships SET status='active',updated_at=now()
      WHERE tenant_id=$1 AND user_id=$2 AND status='invited' RETURNING id
    `, [tenantId, user.id]));
    if (!result.rows.length) throw new Problem(404, 'invitation-not-found', 'Không tìm thấy lời mời đang chờ của bạn.');
    return { data: { status: 'active' } };
  }

  @Patch('members/:membershipId')
  async update(@Req() req: Request, @Body() body: unknown) {
    const context = await this.context(req, true);
    const membershipId = id.parse(req.params.membershipId);
    const input = updateInput.parse(body);
    return this.scoped(context.tenantId, async tx => {
      const member = (await tx.query(`SELECT m.id,m.user_id,m.status,r.code AS role FROM public.tenant_memberships m
        JOIN public.roles r ON r.id=m.role_id WHERE m.tenant_id=$1 AND m.id=$2 FOR UPDATE OF m`, [context.tenantId, membershipId])).rows[0];
      if (!member || !staffRoles.includes(member.role as typeof staffRoles[number])) throw new Problem(404, 'staff-not-found', 'Không tìm thấy nhân sự trong tổ chức này.');
      const params: unknown[] = [context.tenantId, membershipId];
      let roleSql = '';
      if (input.roleCode) {
        if (!staffRoles.includes(input.roleCode as typeof staffRoles[number])) throw new Problem(400, 'invalid-staff-role', 'Vai trò nhân sự không hợp lệ.');
        const role = (await tx.query("SELECT id FROM public.roles WHERE code=$1", [input.roleCode])).rows[0];
        if (!role) throw new Problem(400, 'invalid-role', 'Vai trò không hợp lệ.');
        params.push(role.id); roleSql = `,role_id=$3`;
      }
      const status = input.status;
      if (status) { params.push(status); }
      const statusSql = status ? `,status=$${params.length}` : '';
      const nextStatus = status ?? member.status;
      if (input.displayName !== undefined) await tx.query('UPDATE public.users SET display_name=$2,updated_at=now() WHERE id=$1',
        [member.user_id, input.displayName]);
      const result = await tx.query(`UPDATE public.tenant_memberships SET updated_at=now()${roleSql}${statusSql}
        WHERE tenant_id=$1 AND id=$2 RETURNING id,status`, params);
      if (!result.rows.length) throw new Problem(404, 'membership-not-found', 'Không tìm thấy thành viên.');
      if (status && status !== 'active') await tx.query('UPDATE public.facility_staff_assignments SET active=false WHERE tenant_id=$1 AND membership_id=$2', [context.tenantId,membershipId]);
      if (input.facilityIds) {
        if (!input.facilityIds.length) throw new Problem(422, 'staff-facility-required', 'Hãy chọn ít nhất một nhà/tòa nhà cho nhân sự.');
        const facilities = await tx.query("SELECT id FROM public.facilities WHERE tenant_id=$1 AND id=ANY($2::uuid[]) AND status='active'", [context.tenantId, input.facilityIds]);
        if (facilities.rows.length !== input.facilityIds.length) throw new Problem(400, 'invalid-facility-scope', 'Một hoặc nhiều nhà/tòa nhà không thuộc tổ chức này.');
        await tx.query('UPDATE public.facility_staff_assignments SET active=false WHERE tenant_id=$1 AND membership_id=$2', [context.tenantId, membershipId]);
        if (nextStatus === 'active') for (const facilityId of input.facilityIds) await tx.query(`INSERT INTO public.facility_staff_assignments(tenant_id,facility_id,membership_id,responsibility,active)
          VALUES($1,$2,$3,'management',true) ON CONFLICT(facility_id,membership_id,responsibility) DO UPDATE SET active=true`, [context.tenantId, facilityId, membershipId]);
      } else if (status === 'active') {
        await tx.query('UPDATE public.facility_staff_assignments SET active=true WHERE tenant_id=$1 AND membership_id=$2', [context.tenantId, membershipId]);
      }
      return { data: result.rows[0] };
    });
  }

  @Delete('members/:membershipId')
  async removeStaff(@Req() req: Request) {
    const context = await this.context(req, true);
    const membershipId = id.parse(req.params.membershipId);
    return this.scoped(context.tenantId, async tx => {
      const member = (await tx.query(`SELECT m.id,r.code AS role FROM public.tenant_memberships m
        JOIN public.roles r ON r.id=m.role_id WHERE m.tenant_id=$1 AND m.id=$2 FOR UPDATE OF m`, [context.tenantId, membershipId])).rows[0];
      if (!member || !staffRoles.includes(member.role as typeof staffRoles[number])) throw new Problem(404, 'staff-not-found', 'Không tìm thấy nhân sự trong tổ chức này.');
      await tx.query("UPDATE public.tenant_memberships SET status='revoked',updated_at=now() WHERE tenant_id=$1 AND id=$2", [context.tenantId, membershipId]);
      await tx.query('UPDATE public.facility_staff_assignments SET active=false WHERE tenant_id=$1 AND membership_id=$2', [context.tenantId, membershipId]);
      await tx.query(`INSERT INTO public.audit_events(tenant_id,actor_user_id,action,target_type,target_id,result,metadata)
        VALUES($1,$2,'staff.removed','tenant_membership',$3,'succeeded','{}'::jsonb)`, [context.tenantId, context.userId, membershipId]);
      return { data: { id: membershipId, status: 'revoked' } };
    });
  }
}

@Controller('identity')
export class TenantContextController {
  constructor(private readonly identity: IdentityAccess) {}
  @Post('tenant-context')
  async selectTenant(@Req() req: Request, @Body() body: unknown) {
    const input = z.object({ tenantId: id }).strict().parse(body);
    const token = req.cookies?.hkdn_access || req.headers.authorization?.replace(/^Bearer /, '') || '';
    const context = await this.identity.resolveTenantContext({ accessToken: token, requestedTenantId: input.tenantId });
    return { data: { tenantId: context.tenantId, permissionCodes: context.permissionCodes } };
  }
}
