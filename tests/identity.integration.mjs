import {test,before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,createHmac} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {fixture} from './helpers.mjs';
import {decrypt,hashPassword,tokenHash} from '../apps/api/dist/src/crypto.js';
import {migrate} from '../apps/api/dist/src/database.js';
import {linkBusinessUser,readBusinessUser} from '../apps/api/dist/src/identity.js';

let f,counter=0;
const password='MatKhauAnToan2026!',otherPassword='OtherSafePassword2026!';
const decodeJwt=token=>JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString());
function legacyAccess(subject,family,secret){
 const header=Buffer.from(JSON.stringify({alg:'HS256'})).toString('base64url');
 const payload=Buffer.from(JSON.stringify({sub:subject,sid:family,iss:'hkdn-auth',aud:'hkdn-web',exp:Math.floor(Date.now()/1000)+900})).toString('base64url');
 const input=header+'.'+payload;return input+'.'+createHmac('sha256',secret).update(input).digest('base64url');
}
before(async()=>{f=await fixture();});
after(async()=>{if(f)await f.close();});
beforeEach(async()=>{await f.db.query('DELETE FROM hkdn_auth.rate_limits');});
async function request(path,method='GET',body,cookies={},headers={}){
 const response=await fetch(f.origin+'/api/v1'+path,{method,headers:{Origin:'http://localhost:3000',...(body?{'Content-Type':'application/json'}:{}),Cookie:Object.entries(cookies).map(([k,v])=>`${k}=${v}`).join('; '),...headers},body:body?JSON.stringify(body):undefined});
 for(const value of response.headers.getSetCookie()){const [part]=value.split(';');const i=part.indexOf('=');cookies[part.slice(0,i)]=part.slice(i+1);}
 return {status:response.status,data:response.status===204?null:await response.json(),cookies};
}
async function verify(email=`identity${++counter}@example.test`,chosenPassword=password){
 const cookies={};assert.equal((await request('/auth/registrations','POST',{displayName:'Identity User',email,password:chosenPassword},cookies)).status,202);
 const job=(await f.db.query('SELECT j.encrypted_payload FROM hkdn_auth.mail_jobs j JOIN hkdn_auth.challenges c ON c.id=j.challenge_id WHERE c.context_hash=$1',[tokenHash(cookies.hkdn_registration)])).rows[0];
 const {code}=decrypt(job.encrypted_payload,f.settings.MAIL_ENCRYPTION_KEY);
 assert.equal((await request('/auth/contact-verifications','POST',{contact:email,code},cookies)).status,204);
 return {email,cookies};
}
async function publicUser(status='active',email=`public${++counter}@example.test`){
 const id=randomUUID(),hash=await hashPassword(password);
 await f.db.query('INSERT INTO public.users(id,email,display_name,password_hash,status) VALUES($1,$2,$3,$4,$5)',[id,email,'Canonical User',hash,status]);
 return {id,email,hash};
}
async function membership(user,code,status='active',db=f.db){
 const tenantId=randomUUID(),roleId=randomUUID();
 await db.query('INSERT INTO public.tenants(id,code,legal_name,display_name) VALUES($1,$2,$2,$2)',[tenantId,code]);
 await db.query("INSERT INTO public.roles(id,code,name) VALUES($1,$2,$2) ON CONFLICT(code) DO NOTHING",[roleId,'resident']);
 const role=(await db.query("SELECT id FROM public.roles WHERE code='resident'")).rows[0].id;
  const m=(await db.query('INSERT INTO public.tenant_memberships(tenant_id,user_id,role_id,status) VALUES($1,$2,$3,$4) RETURNING id,created_at',[tenantId,user.id,role,status])).rows[0];
  return {id:m.id,createdAt:new Date(m.created_at).toISOString(),tenantId,role:'resident',status};
}
test('verification creates canonical active identity and no automatic tenant or role grants',async()=>{
 const s=await verify(),u=(await f.db.query('SELECT * FROM public.users WHERE email=$1',[s.email])).rows[0];
 assert.ok(u);assert.equal(u.status,'active');assert.ok(u.email_verified_at);
 const r=await request('/auth/sessions','POST',{login:s.email,password},s.cookies);
 assert.equal(r.status,200);assert.equal(r.data.data.id,u.id);assert.equal(r.data.data.status,'active');assert.deepEqual(r.data.data.memberships,[]);
 assert.equal(decodeJwt(s.cookies.hkdn_access).sub,u.id);
 assert.equal((await f.db.query('SELECT business_user_id FROM hkdn_auth.users WHERE email=$1',[s.email])).rows[0].business_user_id,u.id);
 assert.equal((await f.db.query('SELECT count(*)::int AS n FROM public.roles')).rows[0].n,0);
});
test('public-only login creates storage link and membership endpoints isolate server-selected user',async()=>{
 const a=await publicUser(),b=await publicUser();const own=await membership(a,'own'),foreign=await membership(b,'foreign');
 assert.equal((await request('/auth/sessions','POST',{login:a.email,password:otherPassword})).status,401);
 assert.equal((await f.db.query('SELECT id FROM hkdn_auth.users WHERE business_user_id=$1',[a.id])).rows.length,0);
 const cookies={};const login=await request('/auth/sessions','POST',{login:a.email,password},cookies);
 assert.equal(login.status,200);assert.equal(login.data.data.id,a.id);assert.deepEqual(login.data.data.memberships,[own]);
 assert.equal(login.data.data.password_hash,undefined);
 const result=await request('/me/tenant-memberships?userId='+b.id,'GET',null,cookies,{'X-User-Id':b.id});
 assert.equal(result.status,200);assert.deepEqual(result.data.data,[own]);assert.ok(!JSON.stringify(result.data).includes(foreign.tenantId));
 await f.db.query("UPDATE public.tenant_memberships SET status='revoked' WHERE user_id=$1",[a.id]);
 assert.deepEqual((await request('/me','GET',null,cookies)).data.data.memberships,[{...own,status:'revoked'}]);
 assert.deepEqual((await request('/me/tenant-memberships','GET',null,cookies)).data.data,[{...own,status:'revoked'}]);
 assert.equal((await request('/auth/sessions','POST',{login:a.email,password,userId:b.id})).status,422);
});
for(const status of ['suspended','disabled','invited']){
 test(`${status} canonical account rejects login, refresh and me and revokes families`,async()=>{
  const s=await verify();await request('/auth/sessions','POST',{login:s.email,password},s.cookies);
  const refreshCookies={...s.cookies},accessCookies={...s.cookies};
  await f.db.query('UPDATE public.users SET status=$2 WHERE email=$1',[s.email,status]);
  assert.equal((await request('/auth/sessions','POST',{login:s.email,password})).status,401);
  assert.equal((await request('/me','GET',null,accessCookies)).status,401);
  assert.equal((await request('/auth/tokens','POST',null,refreshCookies)).status,401);
  assert.ok((await f.db.query('SELECT revoked_at FROM hkdn_auth.sessions s JOIN hkdn_auth.users u ON u.id=s.user_id WHERE u.email=$1',[s.email])).rows.every(s=>s.revoked_at));
  await f.db.query("UPDATE public.users SET status='active' WHERE email=$1",[s.email]);
  assert.equal((await request('/me','GET',null,accessCookies)).status,401);
  assert.equal((await request('/auth/tokens','POST',null,refreshCookies)).status,401);
 });
}
test('refresh alone detects disabled account and commits family revocation',async()=>{
 const s=await verify();await request('/auth/sessions','POST',{login:s.email,password},s.cookies);
 await f.db.query("UPDATE public.users SET status='disabled' WHERE email=$1",[s.email]);
 assert.equal((await request('/auth/tokens','POST',null,s.cookies)).status,401);
 const rows=(await f.db.query('SELECT revoked_at FROM hkdn_auth.sessions WHERE token_hash=$1',[tokenHash(s.cookies.hkdn_refresh)])).rows;
 // The controller does not erase cookies on failure.
 assert.equal(rows.length,1);assert.ok(rows[0].revoked_at);
});
test('duplicate verification and repeated migration never restore stale mirror credentials or status',async()=>{
 const s=await verify();const original=(await f.db.query('SELECT * FROM public.users WHERE email=$1',[s.email])).rows[0];
 const changed=await hashPassword(otherPassword);
 await f.db.query("UPDATE public.users SET password_hash=$2,status='suspended',display_name='Canonical Changed' WHERE id=$1",[original.id,changed]);
 await f.db.query('DELETE FROM hkdn_auth.rate_limits');await verify(s.email,password);await migrate(f.db);await migrate(f.db);
 const u=(await f.db.query('SELECT * FROM public.users WHERE id=$1',[original.id])).rows[0];
 assert.equal(u.password_hash,changed);assert.equal(u.status,'suspended');assert.equal(u.display_name,'Canonical Changed');
 assert.equal((await request('/auth/sessions','POST',{login:s.email,password:otherPassword})).status,401);
 await f.db.query("UPDATE public.users SET status='active' WHERE id=$1",[u.id]);
 assert.equal((await request('/auth/sessions','POST',{login:s.email,password})).status,401);
 assert.equal((await request('/auth/sessions','POST',{login:s.email,password:otherPassword})).status,200);
});
test('existing canonical account survives duplicate OTP registration without privilege or credential changes',async()=>{
 const u=await publicUser('disabled');const own=await membership(u,'disabled-owner');
 await verify(u.email,otherPassword);
 const stored=(await f.db.query('SELECT * FROM public.users WHERE id=$1',[u.id])).rows[0];
 assert.equal(stored.password_hash,u.hash);assert.equal(stored.status,'disabled');
 assert.equal((await f.db.query('SELECT business_user_id FROM hkdn_auth.users WHERE email=$1',[u.email])).rows[0].business_user_id,u.id);
 assert.equal((await f.db.query('SELECT tenant_id FROM public.tenant_memberships WHERE user_id=$1',[u.id])).rows[0].tenant_id,own.tenantId);
});
test('migration preserves legacy-only IDs and overlapping canonical accounts, revokes conflicting sessions, and is idempotent',async()=>{
 const legacy=randomUUID(),overlap=randomUUID(),business=randomUUID(),family=randomUUID(),legacyFamily=randomUUID();
 let preservedMembership;
 const legacyHash=await hashPassword(password),canonicalHash=await hashPassword(otherPassword),refresh='legacy-refresh';
 const isolated=await fixture(0,async db=>{
  await db.query(`CREATE SCHEMA hkdn_auth;
   CREATE TABLE hkdn_auth.users(id uuid PRIMARY KEY,email text UNIQUE NOT NULL,display_name text NOT NULL,password_hash text NOT NULL,verified_at timestamptz NOT NULL DEFAULT now(),created_at timestamptz NOT NULL DEFAULT now());
   CREATE TABLE hkdn_auth.sessions(id uuid PRIMARY KEY,family_id uuid NOT NULL,user_id uuid NOT NULL REFERENCES hkdn_auth.users(id),token_hash text UNIQUE NOT NULL,expires_at timestamptz NOT NULL,used_at timestamptz,revoked_at timestamptz,created_at timestamptz NOT NULL DEFAULT now());`);
  await db.query('INSERT INTO hkdn_auth.users(id,email,display_name,password_hash) VALUES($1,$2,$3,$4),($5,$6,$3,$4)',[legacy,'legacy@example.test','Legacy',legacyHash,overlap,'OVERLAP@example.test']);
  await db.query("INSERT INTO public.users(id,email,display_name,password_hash,status) VALUES($1,'overlap@example.test','Canonical',$2,'suspended')",[business,canonicalHash]);
  preservedMembership=await membership({id:business},'preserved','active',db);
  await db.query("INSERT INTO hkdn_auth.sessions(id,family_id,user_id,token_hash,expires_at) VALUES($1,$2,$3,$4,now()+interval '1 day'),($5,$2,$3,$6,now()+interval '1 day')",[randomUUID(),family,overlap,tokenHash(refresh),randomUUID(),tokenHash('older')]);
  await db.query("INSERT INTO hkdn_auth.sessions(id,family_id,user_id,token_hash,expires_at) VALUES($1,$2,$3,$4,now()+interval '1 day')",[randomUUID(),legacyFamily,legacy,tokenHash('legacy-only-refresh')]);
 });
 try{
  await migrate(isolated.db);await migrate(isolated.db);
  const users=(await isolated.db.query('SELECT * FROM public.users ORDER BY email')).rows;
  assert.equal(users.length,2);assert.equal(users[0].id,legacy);assert.equal(users[0].password_hash,legacyHash);assert.equal(users[0].status,'active');
  assert.equal(users[1].id,business);assert.equal(users[1].password_hash,canonicalHash);assert.equal(users[1].status,'suspended');
  assert.equal((await isolated.db.query('SELECT count(*)::int AS n FROM hkdn_auth.users')).rows[0].n,2);
  assert.equal((await isolated.db.query('SELECT tenant_id FROM public.tenant_memberships WHERE user_id=$1',[business])).rows[0].tenant_id,preservedMembership.tenantId);
  assert.equal((await isolated.db.query('SELECT business_user_id FROM hkdn_auth.users WHERE id=$1',[overlap])).rows[0].business_user_id,business);
  assert.ok((await isolated.db.query('SELECT revoked_at FROM hkdn_auth.sessions WHERE family_id=$1',[family])).rows.every(s=>s.revoked_at));
  assert.equal((await isolated.db.query('SELECT revoked_at FROM hkdn_auth.sessions WHERE family_id=$1',[legacyFamily])).rows[0].revoked_at,null);
  const retained=await isolated.auth.me(legacyAccess(legacy,legacyFamily,isolated.settings.JWT_SECRET));assert.equal(retained.id,legacy);
  assert.equal((await isolated.auth.rotate('legacy-only-refresh')).user.id,legacy);
  await isolated.db.query("UPDATE public.users SET status='active' WHERE id=$1",[business]);
  await assert.rejects(isolated.auth.rotate(refresh),e=>e.status===401);
  const oldAccess=legacyAccess(overlap,family,isolated.settings.JWT_SECRET);
  await assert.rejects(isolated.auth.me(oldAccess),e=>e.status===401);
  const login=await isolated.auth.login('overlap@example.test',otherPassword,'migration-test');
  assert.equal(login.user.id,business);assert.equal(decodeJwt(login.access).sub,business);
  assert.deepEqual(login.user.memberships,[preservedMembership]);
  assert.equal((await isolated.auth.me(login.access)).id,business);
  assert.equal((await isolated.auth.rotate(login.refresh)).user.id,business);
  assert.equal((await isolated.db.query('SELECT user_id FROM hkdn_auth.sessions WHERE token_hash=$1',[tokenHash(login.refresh)])).rows[0].user_id,overlap);
  const legacyLogin=await isolated.auth.login('legacy@example.test',password,'migration-test');assert.equal(legacyLogin.user.id,legacy);
 }finally{await isolated.close();}
});
test('auth storage links enforce unique, mandatory and restrictive foreign keys',async()=>{
 const a=await publicUser();await f.auth.login(a.email,password,'constraints');
 const storage=(await f.db.query('SELECT id FROM hkdn_auth.users WHERE business_user_id=$1',[a.id])).rows[0];
 assert.equal(await f.db.transaction(tx=>linkBusinessUser(tx,storage.id)),a.id);
 const safe=await f.db.transaction(tx=>readBusinessUser(tx,a.id));assert.deepEqual(Object.keys(safe).sort(),['displayName','email','id','memberships','status']);
 const hash=await hashPassword(password);
 await assert.rejects(f.db.query('INSERT INTO hkdn_auth.users(id,email,display_name,password_hash,business_user_id) VALUES($1,$2,$3,$4,$5)',[randomUUID(),'duplicate-link@example.test','Duplicate',hash,a.id]),e=>e.code==='23505');
 await assert.rejects(f.db.query('INSERT INTO hkdn_auth.users(id,email,display_name,password_hash) VALUES($1,$2,$3,$4)',[randomUUID(),'no-link@example.test','No Link',hash]),e=>e.code==='23502');
 await assert.rejects(f.db.query('INSERT INTO hkdn_auth.users(id,email,display_name,password_hash,business_user_id) VALUES($1,$2,$3,$4,$5)',[randomUUID(),'invalid-link@example.test','Invalid Link',hash,randomUUID()]),e=>e.code==='23503');
 await assert.rejects(f.db.query('DELETE FROM public.users WHERE id=$1',[a.id]),e=>e.code==='23503');
});
test('missing business identity schema fails migration rather than silently running standalone auth',async()=>{
 await assert.rejects(fixture(0,async db=>{
  await db.query('DROP TABLE public.users CASCADE');
  try{await migrate(db);}catch(error){
   assert.equal((await db.query("SELECT to_regnamespace('hkdn_auth') AS schema")).rows[0].schema,null);
   throw error;
  }
  assert.fail('migration must reject a missing business schema');
 }),e=>e.code==='42P01');
});
test('me preserves diagnosable database failures rather than treating them as invalid credentials',async()=>{
 const s=await verify(),login=await f.auth.login(s.email,password,'db-error');
 const original=f.auth.db,failure=new Error('isolated database unavailable');
 f.auth.db={...original,transaction:async()=>{throw failure;}};
 try{await assert.rejects(f.auth.me(login.access),e=>e===failure);}
 finally{f.auth.db=original;}
});
test('membership collection has required id and ISO createdAt fields',async()=>{
 const a=await publicUser(),own=await membership(a,'collection-fields');
 const result=await f.db.transaction(tx=>readBusinessUser(tx,a.id));
 assert.equal(result.memberships[0].id,own.id);
 assert.equal(new Date(result.memberships[0].createdAt).toISOString(),own.createdAt);
});
test('forced RLS self-discovery uses non-bypass role and transaction-local trusted context only',async()=>{
 const a=await publicUser(),b=await publicUser();const own=await membership(a,'rls-own'),foreign=await membership(b,'rls-other');
 await f.db.query("INSERT INTO public.facilities(tenant_id,code,name,address) VALUES($1,'RLS','Facility','Address')",[own.tenantId]);
 const db=f.restrictedDb;
 const role=(await db.query('SELECT rolsuper,rolbypassrls FROM pg_roles WHERE rolname=current_user')).rows[0];
 assert.equal(role.rolsuper,false);assert.equal(role.rolbypassrls,false);
 const table=(await f.db.query("SELECT relrowsecurity,relforcerowsecurity,relowner=(SELECT oid FROM pg_roles WHERE rolname='hkdn_fixture_app') AS owned FROM pg_class WHERE oid='public.tenant_memberships'::regclass")).rows[0];
 assert.equal(table.relrowsecurity,true);assert.equal(table.relforcerowsecurity,true);
 assert.equal(table.owned,false);
 assert.deepEqual((await db.query('SELECT id FROM public.tenant_memberships')).rows,[]);
 await db.transaction(async tx=>{
  const user=await readBusinessUser(tx,a.id);
  assert.deepEqual(user.memberships.map(m=>m.tenantId),[own.tenantId]);
  assert.equal((await tx.query("SELECT current_setting('app.current_user_id',true) AS id")).rows[0].id,a.id);
  assert.deepEqual((await tx.query('SELECT id FROM public.facilities')).rows,[]);
  assert.equal((await tx.query("UPDATE public.tenant_memberships SET status='revoked' RETURNING id")).rows.length,0);
 });
 assert.deepEqual((await db.query('SELECT id FROM public.tenant_memberships')).rows,[]);
 assert.ok(!(await db.query("SELECT current_setting('app.current_user_id',true) AS id")).rows[0].id);
 const sentinel=new Error('rollback identity context');
 await assert.rejects(db.transaction(async tx=>{await readBusinessUser(tx,b.id);throw sentinel;}),e=>e===sentinel);
 assert.deepEqual((await db.query('SELECT id FROM public.tenant_memberships')).rows,[]);
 await db.transaction(async tx=>{
  await tx.query("SELECT set_config('app.current_tenant_id',$1,true)",[foreign.tenantId]);
  const user=await readBusinessUser(tx,a.id);
  assert.deepEqual(user.memberships.map(m=>m.tenantId),[own.tenantId]);
 });
 await assert.rejects(db.transaction(async tx=>{
  await readBusinessUser(tx,a.id);
  await tx.query('INSERT INTO public.tenant_memberships(tenant_id,user_id,role_id) SELECT $1,$2,id FROM public.roles LIMIT 1',[foreign.tenantId,a.id]);
 }),e=>e.code==='42501');
 await assert.rejects(db.transaction(async tx=>{
  await readBusinessUser(tx,a.id);
  await tx.query("INSERT INTO public.facilities(tenant_id,code,name,address) VALUES($1,'DENIED','Denied','Denied')",[own.tenantId]);
 }),e=>e.code==='42501');
 assert.equal((await f.db.query('SELECT status FROM public.tenant_memberships WHERE id=$1',[own.id])).rows[0].status,'active');
});
test('discovery migration retries after commit-before-ledger gap without changing other RLS policies',async()=>{
 const filename='0003_membership_identity_discovery.sql';
 const sql=await readFile(new URL('../database/migrations/'+filename,import.meta.url),'utf8');
 const a=await publicUser(),b=await publicUser(),own=await membership(a,'retry-own');
 await membership(b,'retry-other');
 await f.db.query('CREATE TABLE schema_migrations(filename text PRIMARY KEY,applied_at timestamptz NOT NULL DEFAULT now())');
 // Fixture already committed this migration, but the runner ledger is still empty.
 assert.equal((await f.db.query('SELECT count(*)::int AS n FROM schema_migrations WHERE filename=$1',[filename])).rows[0].n,0);
 const policies=()=>f.db.query("SELECT tablename,policyname,cmd,qual,with_check FROM pg_policies WHERE schemaname='public' ORDER BY tablename,policyname");
 const before=(await policies()).rows;
 try{await f.db.query(sql);await f.db.query(sql);}
 catch(error){await f.db.query('ROLLBACK');throw error;}
 await f.db.query('INSERT INTO schema_migrations(filename) VALUES($1)',[filename]);
 assert.deepEqual((await policies()).rows,before);
 const flags=(await f.db.query("SELECT relrowsecurity,relforcerowsecurity FROM pg_class WHERE oid='public.tenant_memberships'::regclass")).rows[0];
 assert.deepEqual(flags,{relrowsecurity:true,relforcerowsecurity:true});
 assert.deepEqual((await f.restrictedDb.query('SELECT id FROM public.tenant_memberships')).rows,[]);
 await f.restrictedDb.transaction(async tx=>{
  const user=await readBusinessUser(tx,a.id);
  assert.deepEqual(user.memberships.map(m=>m.tenantId),[own.tenantId]);
  assert.deepEqual((await tx.query('SELECT id FROM public.facilities')).rows,[]);
  assert.deepEqual((await tx.query("UPDATE public.tenant_memberships SET status='revoked' RETURNING id")).rows,[]);
 });
 assert.deepEqual((await f.restrictedDb.query('SELECT id FROM public.tenant_memberships')).rows,[]);
 assert.equal((await f.db.query('SELECT status FROM public.tenant_memberships WHERE id=$1',[own.id])).rows[0].status,'active');
});
