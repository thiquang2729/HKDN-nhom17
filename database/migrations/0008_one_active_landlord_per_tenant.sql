-- A tenant represents one owner's operating space. Existing development seed
-- data accidentally placed multiple active landlord accounts in one tenant.
-- Keep the oldest owner with the current property and give each additional
-- owner a separate tenant and empty MAIN facility.
DO $$
DECLARE
  extra_owner record;
  new_tenant_id uuid;
  new_facility_id uuid;
  new_name text;
BEGIN
  FOR extra_owner IN
    SELECT ranked.membership_id, ranked.user_id, ranked.display_name
    FROM (
      SELECT m.id AS membership_id, m.user_id, u.display_name,
        row_number() OVER (
          PARTITION BY m.tenant_id
          ORDER BY m.created_at, u.display_name, m.id
        ) AS owner_number
      FROM public.tenant_memberships m
      JOIN public.roles r ON r.id=m.role_id AND r.code='landlord'
      JOIN public.users u ON u.id=m.user_id
      WHERE m.status='active'
    ) ranked
    WHERE ranked.owner_number > 1
    ORDER BY ranked.display_name, ranked.membership_id
  LOOP
    new_tenant_id := gen_random_uuid();
    new_name := COALESCE(NULLIF(btrim(extra_owner.display_name), ''), 'Chủ nhà') || ' - HKDN';

    INSERT INTO public.tenants(id,code,legal_name,display_name,status)
    VALUES(new_tenant_id,'owner-' || new_tenant_id::text,new_name,new_name,'active');

    INSERT INTO public.facilities(tenant_id,code,name,address,status)
    VALUES(new_tenant_id,'MAIN',new_name,'Địa chỉ chưa cập nhật','active')
    RETURNING id INTO new_facility_id;

    UPDATE public.facility_staff_assignments
    SET tenant_id=new_tenant_id, facility_id=new_facility_id
    WHERE membership_id=extra_owner.membership_id;

    UPDATE public.tenant_memberships
    SET tenant_id=new_tenant_id, updated_at=now()
    WHERE id=extra_owner.membership_id;
  END LOOP;
END $$;

-- Serialize owner changes per tenant so concurrent inserts cannot create a
-- second active landlord after the data has been split.
CREATE OR REPLACE FUNCTION public.enforce_single_active_landlord_per_tenant()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  landlord_role_id uuid;
BEGIN
  SELECT id INTO landlord_role_id FROM public.roles WHERE code='landlord';
  IF NEW.role_id IS DISTINCT FROM landlord_role_id OR NEW.status <> 'active' THEN
    RETURN NEW;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('tenant-owner:' || NEW.tenant_id::text, 0));

  IF EXISTS (
    SELECT 1 FROM public.tenant_memberships m
    WHERE m.tenant_id=NEW.tenant_id
      AND m.role_id=landlord_role_id
      AND m.status='active'
      AND m.id IS DISTINCT FROM NEW.id
  ) THEN
    RAISE EXCEPTION 'A tenant can have only one active landlord.'
      USING ERRCODE='23505', CONSTRAINT='tenant_single_active_landlord';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER tenant_memberships_single_active_landlord
BEFORE INSERT OR UPDATE OF tenant_id,role_id,status ON public.tenant_memberships
FOR EACH ROW EXECUTE FUNCTION public.enforce_single_active_landlord_per_tenant();
