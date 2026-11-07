//  Kết nối DB và migration hiện tại
import { Pool } from 'pg';
export interface Queryable { query(sql:string,params?:any[]):Promise<{rows:any[];rowCount?:number|null}>; }
export interface Database extends Queryable { transaction<T>(fn:(tx:Queryable)=>Promise<T>):Promise<T>; close():Promise<void>; }
export class PostgresDatabase implements Database {
  private pool:Pool;
  constructor(url:string){this.pool=new Pool({connectionString:url,max:10,connectionTimeoutMillis:8000});}
  query(sql:string,params?:any[]){return this.pool.query(sql,params);}
  async transaction<T>(fn:(tx:Queryable)=>Promise<T>):Promise<T>{
    const client=await this.pool.connect();
    try{await client.query('BEGIN');const result=await fn(client);await client.query('COMMIT');return result;}
    catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
  }
  close(){return this.pool.end();}
}
// OTP/session compatibility storage; public.users remains authoritative for identity.
export const migration = `
CREATE SCHEMA IF NOT EXISTS hkdn_auth;
CREATE TABLE IF NOT EXISTS hkdn_auth.users (
 id uuid PRIMARY KEY, email text UNIQUE NOT NULL, display_name text NOT NULL,
 password_hash text NOT NULL, verified_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS hkdn_auth.challenges (
 id uuid PRIMARY KEY, context_hash text UNIQUE NOT NULL, email text NOT NULL, display_name text NOT NULL, organization_name text, facility_address text,
 password_hash text NOT NULL, code_hash text NOT NULL, expires_at timestamptz NOT NULL,
 attempts integer NOT NULL DEFAULT 0, consumed_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE hkdn_auth.challenges ADD COLUMN IF NOT EXISTS organization_name text;
ALTER TABLE hkdn_auth.challenges ADD COLUMN IF NOT EXISTS facility_address text;
CREATE INDEX IF NOT EXISTS challenges_email ON hkdn_auth.challenges(email);
CREATE TABLE IF NOT EXISTS hkdn_auth.sessions (
 id uuid PRIMARY KEY, family_id uuid NOT NULL, user_id uuid NOT NULL REFERENCES hkdn_auth.users(id),
 token_hash text UNIQUE NOT NULL, expires_at timestamptz NOT NULL, used_at timestamptz, revoked_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sessions_family ON hkdn_auth.sessions(family_id);
CREATE TABLE IF NOT EXISTS hkdn_auth.mail_jobs (
 id uuid PRIMARY KEY, challenge_id uuid NOT NULL REFERENCES hkdn_auth.challenges(id) ON DELETE CASCADE,
 encrypted_payload text, status text NOT NULL DEFAULT 'queued', attempts integer NOT NULL DEFAULT 0,
 next_attempt_at timestamptz NOT NULL DEFAULT now(), locked_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS hkdn_auth.rate_limits (key text PRIMARY KEY, hits integer NOT NULL, expires_at timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS hkdn_auth.audit_events (
 id uuid PRIMARY KEY, action text NOT NULL, user_id uuid, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE hkdn_auth.users ADD COLUMN IF NOT EXISTS business_user_id uuid;
INSERT INTO public.users(id,email,display_name,password_hash,status,email_verified_at,created_at)
 SELECT id,email,display_name,password_hash,'active',verified_at,created_at
 FROM hkdn_auth.users WHERE business_user_id IS NULL
 ON CONFLICT(email) DO NOTHING;
-- An email match is not proof that an old session owns the existing business account.
UPDATE hkdn_auth.sessions s SET revoked_at=COALESCE(s.revoked_at,now())
 WHERE s.family_id IN (
  SELECT old.family_id FROM hkdn_auth.sessions old
  JOIN hkdn_auth.users a ON a.id=old.user_id
  JOIN public.users b ON b.email=a.email::public.citext
  WHERE a.business_user_id IS NULL AND a.id<>b.id
 );
UPDATE hkdn_auth.users a SET business_user_id=b.id
 FROM public.users b WHERE a.business_user_id IS NULL AND b.email=a.email::public.citext;
CREATE UNIQUE INDEX IF NOT EXISTS auth_users_business_user_id ON hkdn_auth.users(business_user_id);
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='hkdn_auth.users'::regclass AND conname='auth_users_business_user_fk') THEN
  ALTER TABLE hkdn_auth.users ADD CONSTRAINT auth_users_business_user_fk
   FOREIGN KEY(business_user_id) REFERENCES public.users(id) ON DELETE RESTRICT;
 END IF;
END $$;
ALTER TABLE hkdn_auth.users ALTER COLUMN business_user_id SET NOT NULL;
`;
export async function migrate(db:Database){await db.transaction(async tx=>{
  await tx.query('SELECT pg_advisory_xact_lock(726451239)');
  await tx.query(migration);
});}
