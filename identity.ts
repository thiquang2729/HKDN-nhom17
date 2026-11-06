import { Queryable } from './database';

// Only unlinked legacy rows can create a public identity. Never copy a stale mirror
// back over an existing canonical password, status, name or membership.
export async function linkBusinessUser(tx:Queryable,authUserId:string):Promise<string>{
  const auth=(await tx.query('SELECT * FROM hkdn_auth.users WHERE id=$1 FOR UPDATE',[authUserId])).rows[0];
  if(!auth)throw new Error('Auth storage user not found');
  if(auth.business_user_id)return auth.business_user_id;
  await tx.query(`INSERT INTO public.users(id,email,display_name,password_hash,status,email_verified_at,created_at)
    VALUES($1,$2,$3,$4,'active',$5,$6) ON CONFLICT(email) DO NOTHING`,
    [auth.id,auth.email,auth.display_name,auth.password_hash,auth.verified_at,auth.created_at]);
  const business=(await tx.query('SELECT id FROM public.users WHERE email=$1 FOR SHARE',[auth.email])).rows[0];
  if(!business)throw new Error('Canonical identity not found');
  if(business.id!==auth.id)await tx.query(`UPDATE hkdn_auth.sessions SET revoked_at=COALESCE(revoked_at,now())
    WHERE family_id IN (SELECT family_id FROM hkdn_auth.sessions WHERE user_id=$1)`,[auth.id]);
  await tx.query('UPDATE hkdn_auth.users SET business_user_id=$2 WHERE id=$1',[auth.id,business.id]);
  return business.id;
}

// Caller locks the canonical row in its transaction. ON CONFLICT handles concurrent
// first logins/OTP challenges; a conflicting email linked to another ID fails closed.
export async function ensureAuthStorage(tx:Queryable,businessUserId:string):Promise<string>{
  await tx.query(`INSERT INTO hkdn_auth.users(id,email,display_name,password_hash,business_user_id)
    SELECT id,lower(email::text),display_name,password_hash,id FROM public.users WHERE id=$1
    ON CONFLICT(business_user_id) DO NOTHING`,[businessUserId]);
  const storage=(await tx.query('SELECT id FROM hkdn_auth.users WHERE business_user_id=$1',[businessUserId])).rows[0];
  if(!storage)throw new Error('Canonical identity has no auth storage link');
  return storage.id;
}

// Must run inside the caller's transaction with a server-validated canonical ID.
// Local identity context expires on commit/rollback and enables SELECT discovery
// only; it does not authorize tenant writes or reads of other tenant-owned tables.
export async function readBusinessUser(tx:Queryable,businessUserId:string){
  const user=(await tx.query(`SELECT id,display_name AS "displayName",email,status
    FROM public.users WHERE id=$1`,[businessUserId])).rows[0];
  if(!user)return null;
  await tx.query("SELECT set_config('app.current_user_id',$1,true)",[businessUserId]);
  const {rows:memberships}=await tx.query(`SELECT m.id,m.created_at AS "createdAt",m.tenant_id AS "tenantId",r.code AS role,m.status
    FROM public.tenant_memberships m JOIN public.roles r ON r.id=m.role_id
    JOIN public.tenants t ON t.id=m.tenant_id WHERE m.user_id=$1 ORDER BY m.created_at,m.id`,[businessUserId]);
  return {...user,memberships:memberships.map(m=>({...m,createdAt:new Date(m.createdAt).toISOString()}))};
}
