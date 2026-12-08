import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {PrismaClient} from '@prisma/client';
import request from 'supertest';
import {createPortalApp} from '../apps/api/dist/portal/app.js';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const base=new URL(process.env.DATABASE_URL);
assert.equal(base.protocol,'mysql:');
const database='hkdn_check_'+randomUUID().replaceAll('-','');
assert.match(database,/^hkdn_check_[a-f0-9]{32}$/);
const mysql=process.env.MYSQL_CLI||'C:/Program Files/MySQL/MySQL Server 26.10/bin/mysql.exe';
function sql(statement){const result=spawnSync(mysql,['--host='+base.hostname,'--port='+(base.port||'3306'),'--user='+decodeURIComponent(base.username),'--batch','--execute='+statement],{env:{...process.env,MYSQL_PWD:decodeURIComponent(base.password)},encoding:'utf8'});if(result.status!==0)throw new Error('MySQL test database operation failed: '+result.stderr);}
sql(`CREATE DATABASE ${database} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
const testUrl=new URL(base);testUrl.pathname='/'+database;
let db;
let checks=0;
function check(value,message){assert.ok(value,message);checks++;}
try{
 const migrate=spawnSync(process.execPath,['node_modules/prisma/build/index.js','migrate','deploy','--schema','database/schema.prisma'],{cwd:root,env:{...process.env,DATABASE_URL:testUrl.href},encoding:'utf8'});
 if(migrate.status!==0)throw new Error('Test migration failed: '+migrate.stderr);
 db=new PrismaClient({datasources:{db:{url:testUrl.href}}});
 const codes=new Map();const origin='http://localhost:5173';
 const app=createPortalApp(db,{origin,secret:'test-secret-'.repeat(8),secureCookies:false,localMail:false,sendCode:async(email,code)=>{codes.set(email,code);}});
 const owner=request.agent(app),other=request.agent(app),resident=request.agent(app),manager=request.agent(app);
 const post=(agent,url,body)=>agent.post('/api/v1'+url).set('Origin',origin).send(body);
 const patch=(agent,url,body,tenant)=>agent.patch('/api/v1'+url).set('Origin',origin).set('X-Tenant-Id',tenant).send(body);
 const get=(agent,url,tenant)=>agent.get('/api/v1'+url).set('X-Tenant-Id',tenant);
 const pass='IntegrationPass!2026';
 async function register(agent,address){
  let r=await post(agent,'/auth/registrations',{displayName:'Chủ nhà kiểm thử',organizationName:'Tòa nhà kiểm thử',facilityAddress:'123 đường kiểm thử',email:address,password:pass});check(r.status===202,'Registration accepted');
  r=await agent.get('/api/v1/auth/verification-delivery');check(!r.body.developmentCode,'SMTP mode never exposes OTP');
  r=await post(agent,'/auth/contact-verifications',{contact:address,code:'000000'});check(r.status===400,'Wrong OTP rejected');
  const attempts=await db.registration.findFirst({where:{email:address}});check(attempts.attempts===1,'Failed OTP attempt persists');
  r=await post(agent,'/auth/contact-verifications',{contact:address,code:codes.get(address)});check(r.status===204,'Valid OTP creates owner and organization');
  r=await post(agent,'/auth/sessions',{login:address,password:pass});check(r.status===200,'Owner login');return r.body.data.memberships[0].tenantId;
 }
 const tenant=await register(owner,'owner@example.test');const foreign=await register(other,'other@example.test');
 check((await request(app).get('/api/v1/me')).status===401,'Anonymous denied');
 check((await owner.post('/api/v1/identity/tenant-context').send({tenantId:tenant})).status===403,'Origin required for mutation');
 check((await post(owner,'/identity/tenant-context',{tenantId:foreign})).status===403,'Cross-tenant context denied');
 const residentBody={displayName:'Cư dân kiểm thử',email:'resident@example.test',phone:'0900000001',password:pass,nationalId:'123456789012'};
 let r=await owner.post('/api/v1/me/residents').set('Origin',origin).set('X-Tenant-Id',tenant).send(residentBody);check(r.status===201,'Resident persisted');const residentId=r.body.data.id;
 r=await owner.post('/api/v1/me/residents').set('Origin',origin).set('X-Tenant-Id',tenant).send({...residentBody,email:'duplicate@example.test',phone:'0900000002'});check(r.status===409,'Duplicate identity rejected');check(!await db.user.findUnique({where:{email:'duplicate@example.test'}}),'Failed resident creation rolls back user');
 r=await post(resident,'/auth/sessions',{login:residentBody.email,password:pass});check(r.status===200,'Resident can log in');
 check((await get(resident,'/me/rooms',tenant)).status===403,'Resident cannot list other rooms');
 check((await get(other,'/me/residents',tenant)).status===403,'Cross-tenant residents denied');
 async function room(code){const response=await owner.post('/api/v1/me/rooms').set('Origin',origin).set('X-Tenant-Id',tenant).send({code,floor:1,roomType:'Căn hộ',capacity:2});check(response.status===201,'Room creation');return response.body.data.id;}
 const roomId=await room('P101');const room2=await room('P102');
 const lease={residentId,startsOn:'2020-01-01',endsOn:'2090-01-01',rentAmountVnd:5000000,requiredDepositVnd:10000000};
 const concurrent=await Promise.all([roomId,room2].map(id=>owner.post(`/api/v1/me/rooms/${id}/residents`).set('Origin',origin).set('X-Tenant-Id',tenant).send(lease)));
 check(concurrent.filter(x=>x.status===201).length===1&&concurrent.filter(x=>x.status===409).length===1,'Concurrent overlapping leases: one success, one conflict');
 const occupied=concurrent[0].status===201?roomId:room2;
 r=await get(owner,'/me/rooms',tenant);check(r.body.data.find(x=>x.id===occupied).tenantName===residentBody.displayName,'Room lists current resident');
 r=await get(resident,'/me/residents/dashboard',tenant);check(r.body.data.hasCurrentContract&&r.body.data.rentAmountVnd==='5000000','Resident sees own contract');
 r=await owner.delete('/api/v1/me/residents/'+residentId).set('Origin',origin).set('X-Tenant-Id',tenant);check(r.status===409,'Active lease blocks resident archive');
 r=await owner.post('/api/v1/me/tenant-memberships/invitations').set('Origin',origin).set('X-Tenant-Id',tenant).send({displayName:'Quản lý kiểm thử',email:'manager@example.test',password:pass,roleCode:'manager',facilityIds:[tenant]});check(r.status===201,'Staff created');const memberId=r.body.data.membershipId;
 check((await post(manager,'/auth/sessions',{login:'manager@example.test',password:pass})).status===200,'Manager login');
 check((await get(manager,'/me/tenant-memberships/members',tenant)).status===403,'Manager cannot manage staff');
 check((await get(manager,'/me/rooms/resident-options',tenant)).status===200,'Manager may choose resident for room');
 r=await patch(owner,'/me/tenant-memberships/members/'+memberId,{status:'suspended'},tenant);check(r.status===200,'Staff suspended');check((await manager.get('/api/v1/me')).status===401,'Suspension invalidates existing session');
 check((await patch(owner,'/me/tenant-memberships/members/'+memberId,{status:'active'},tenant)).status===200,'Staff reactivated');
 r=await patch(resident,'/me/profile',{displayName:'Tên đã sửa'},tenant);check(r.status===200&&r.body.data.displayName==='Tên đã sửa','Profile name persisted');
 const refreshBefore=(await db.session.findFirst({where:{user:{email:residentBody.email}}})).refreshHash;
 check((await post(resident,'/auth/tokens',{})).status===200,'Session refresh');const refreshAfter=(await db.session.findFirst({where:{user:{email:residentBody.email}}})).refreshHash;check(refreshBefore!==refreshAfter,'Refresh token rotated');
 check((await post(resident,'/me/password',{currentPassword:pass,newPassword:'ChangedPassword!2026'})).status===200,'Password changed');
 const fresh=request.agent(app);check((await post(fresh,'/auth/sessions',{login:residentBody.email,password:pass})).status===401,'Old password rejected');check((await post(fresh,'/auth/sessions',{login:residentBody.email,password:'ChangedPassword!2026'})).status===200,'New password accepted');
 const activeLease=(await get(owner,'/me/contracts',tenant)).body.data.find(x=>x.roomId===occupied&&x.status==='active');
 check((await owner.post('/api/v1/me/contracts/'+activeLease.id+'/settlement').set('Origin',origin).set('X-Tenant-Id',tenant).send({depositPaidVnd:0,finalChargesVnd:0,evidenceCode:'QT-BLOCK',note:'Thử quyết toán trước khi chốt điện nước',confirmed:true})).status===409,'Settlement blocked until move_out readings recorded');
 const ownerUser=await db.user.findFirst({where:{email:ownerEmail}});
 for(const utility of ['electricity','water']){
   const evFile=await db.fileObject.create({data:{tenantId:tenant,uploadedById:ownerUser.id,purpose:'meter_evidence',objectKey:`test/${tenant}/mo-${utility}.png`,fileName:`mo-${utility}.png`,mimeType:'image/png',mediaKind:'image',byteSize:68,checksumSha256:'0'.repeat(64),status:'available'}});
   const mr=await owner.post('/api/v1/me/meter-readings').set('Origin',origin).set('X-Tenant-Id',tenant).send({roomId:occupied,contractId:activeLease.id,utility,purpose:'move_out',previousValue:0,currentValue:10,evidenceCode:'MO_'+utility.toUpperCase(),evidenceFileId:evFile.id});
   check(mr.status===201,'Move-out reading recorded: '+utility);
 }
 check((await owner.post('/api/v1/me/contracts/'+activeLease.id+'/settlement').set('Origin',origin).set('X-Tenant-Id',tenant).send({depositPaidVnd:0,finalChargesVnd:0,evidenceCode:'QT-TEST',note:'Quyết toán kiểm thử tự động',confirmed:true})).status===201,'Lease settled & terminated');
 check((await owner.delete('/api/v1/me/residents/'+residentId).set('Origin',origin).set('X-Tenant-Id',tenant)).status===200,'Resident archived after lease');
 check((await fresh.get('/api/v1/me')).status===401,'Archive invalidates sessions');
 const record=await db.resident.findUnique({where:{id:residentId}});check(!record.nationalIdEncrypted.includes(residentBody.nationalId),'Identity stored encrypted');
 check(await db.auditEvent.count()>5,'Business changes audited');
 console.log(`PASS: ${checks} checks against real MySQL, including OTP, authorization, isolation, concurrent leases, staff, profile and session revocation.`);
}finally{if(db)await db.$disconnect();sql(`DROP DATABASE ${database}`);}
