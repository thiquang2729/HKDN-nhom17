-- Room operations are available to owners and property managers.
INSERT INTO public.role_permissions(role_id, permission_code)
SELECT id, 'room.manage'
FROM public.roles
WHERE code IN ('landlord', 'manager')
ON CONFLICT DO NOTHING;

-- A resident identity document may only be registered once per organization.
CREATE UNIQUE INDEX IF NOT EXISTS residents_tenant_national_id_lookup_unique
  ON public.residents(tenant_id, national_id_lookup_hash);
