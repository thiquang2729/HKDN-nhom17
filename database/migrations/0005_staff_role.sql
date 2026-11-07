-- Add a standard general employee role for owner-managed accounts.
INSERT INTO public.roles(code,name,is_system)
VALUES('staff','Nhân viên',true)
ON CONFLICT(code) DO NOTHING;

INSERT INTO public.role_permissions(role_id,permission_code)
SELECT id,'organization.read' FROM public.roles WHERE code='staff'
ON CONFLICT DO NOTHING;
