-- Legacy development-owner tenants were seeded before their MAIN facility was created.
-- Ensure every existing tenant has one active facility for its single property.
INSERT INTO public.facilities(tenant_id,code,name,address,status)
SELECT t.id,'MAIN',t.display_name,'Địa chỉ chưa cập nhật','active'
FROM public.tenants t
WHERE NOT EXISTS (
  SELECT 1 FROM public.facilities f
  WHERE f.tenant_id=t.id AND f.status='active'
)
ON CONFLICT(tenant_id,code) DO UPDATE
SET status='active',updated_at=now();
