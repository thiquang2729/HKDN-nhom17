-- Tenant membership administration and facility-scoped access.
ALTER TYPE membership_status ADD VALUE IF NOT EXISTS 'suspended';

INSERT INTO public.roles(code,name,is_system) VALUES
  ('landlord','Chủ nhà',true),
  ('manager','Quản lý cơ sở',true),
  ('accountant','Kế toán',true),
  ('technician','Kỹ thuật viên',true),
  ('security','Bảo vệ',true),
  ('resident','Cư dân',true)
ON CONFLICT(code) DO NOTHING;

-- Membership administration is owner-only by default. Other feature permissions
-- remain governed by the permission matrix already used by IdentityAccessService.
INSERT INTO public.role_permissions(role_id,permission_code)
SELECT id,'membership.manage' FROM public.roles WHERE code='landlord'
ON CONFLICT DO NOTHING;
INSERT INTO public.role_permissions(role_id,permission_code)
SELECT id,'organization.read' FROM public.roles
ON CONFLICT DO NOTHING;
