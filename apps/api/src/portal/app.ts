import express, { type Request, type Response, type ErrorRequestHandler } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import { PrismaClient, Prisma } from '@prisma/client';
import { randomInt } from 'node:crypto';
import { z } from 'zod';
import { digest, token, hashPassword, verifyPassword, sealIdentity, otpDigest } from './security.js';
import { email, name, password, phone, roles, uuid, residentInput, roomInput, leaseInput, newRenterInput, contractInput } from './validation.js';
import { Problem, createPortalContext, fail, isAdminRole, permissions as allPermissions, type Tx } from './context.js';
import { createPricingRouter } from '../modules/pricing/index.js';
import { createUtilitiesRouter, getLatestRoomReadings } from '../modules/utilities/index.js';
import { createBillingRouter } from '../modules/billing/index.js';
import {
  createApiPayWebhookHandler,
  createPaymentsRouter,
  getContractOutstandingDebt,
} from '../modules/payments/index.js';
import { createDebtsRouter } from '../modules/debts/index.js';
import { createCashLedgerRouter } from '../modules/cash-ledger/index.js';
import { createReportsRouter } from '../modules/reports/index.js';
import { createTicketsRouter, getContractUnbilledTicketSurcharges } from '../modules/tickets/index.js';
import { createCommunicationsRouter } from '../modules/communications/index.js';
import { createAdminNotificationsRouter } from '../modules/notifications/index.js';
import { createSettingsRouter } from '../modules/settings/index.js';
import { createOutboxRouter } from '../modules/outbox/index.js';
import { createComplianceRouter } from '../modules/compliance/index.js';
import {
  assertAvailableFile,
  createFilesRouter,
  signFileUrl,
} from '../modules/files/index.js';

export interface PortalOptions {
  origin: string;
  development?: boolean;
  secret: string;
  secureCookies: boolean;
  localMail: boolean;
  sendCode: (email:string,code:string)=>Promise<void>;
  sendMail?: (params:{to:string;subject:string;text:string})=>Promise<void>;
}
const userInclude = {memberships:{include:{tenant:true}},avatarFile:true} as const;
const publicUser=async (u:Prisma.UserGetPayload<{include:typeof userInclude}>)=>({id:u.id,email:u.email,displayName:u.displayName,phone:u.phone,avatarFileId:u.avatarFileId,avatarUrl:await signFileUrl(u.avatarFile),status:u.status,createdAt:u.createdAt,emailVerifiedAt:u.emailVerifiedAt,memberships:u.memberships.map(m=>({id:m.id,tenantId:m.tenantId,tenantName:m.tenant.name,role:m.role,status:m.status}))});
const day=()=>new Date(new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())+'T00:00:00Z');
const currentLease=()=>({status:'active',startsOn:{lte:day()}});
const iso=(d:Date|null|undefined)=>d?.toISOString().slice(0,10)??null;
const permissions=allPermissions;
const staffRoles=['admin','landlord',...roles] as const;
const staffNames:Record<string,string>={admin:'Admin',landlord:'Admin',manager:'Manager'};

export function createPortalApp(db:PrismaClient, options:PortalOptions) {
  const app=express();
  const localCodes=new Map<string,{code:string;expires:number}>();
  const allowedOrigins=new Set([options.origin]);
  if(options.development){
    const configured=new URL(options.origin);
    if(configured.hostname==='localhost'||configured.hostname==='127.0.0.1'){
      for(const hostname of ['localhost','127.0.0.1']){
        const alias=new URL(options.origin);alias.hostname=hostname;allowedOrigins.add(alias.origin);
      }
    }
  }
  const isAllowedOrigin=(origin:string|undefined)=>!!origin&&allowedOrigins.has(origin);
  app.disable('x-powered-by');app.use(helmet());app.use(cors({origin:(origin,callback)=>callback(null,isAllowedOrigin(origin)),credentials:true,exposedHeaders:['Retry-After','ETag','Content-Disposition']}));
  // Server-to-server ApiPay webhook must be mounted BEFORE express.json() (needs raw body for HMAC-SHA256)
  // and BEFORE browser Origin CSRF check.
  app.post(
    '/api/v1/webhooks/apipay',
    rateLimit({
      windowMs: 60_000,
      limit: 120,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { detail: 'Quá nhiều yêu cầu webhook.' },
    }),
    express.raw({ type: '*/*', limit: '1mb' }),
    createApiPayWebhookHandler(db),
  );
  app.use(cookieParser());app.use(express.json({limit:'2mb'}));
  app.use((_req,res,next)=>{res.setHeader('Cache-Control','no-store');next();});
  app.get('/health/live',(_req,res)=>res.json({status:'ok'}));
  app.get('/health/ready',async(_req,res)=>{await db.$queryRaw`SELECT 1`;res.json({status:'ok',database:'mysql'});});
  app.use('/api', (req,res,next)=>{if(!['GET','HEAD','OPTIONS'].includes(req.method)&&!isAllowedOrigin(req.get('origin'))){res.status(403).json({detail:'Nguồn yêu cầu không được phép.'});return;}next();});
  app.use('/api/v1/auth',rateLimit({windowMs:60_000,limit:30,standardHeaders:'draft-8',legacyHeaders:false,message:{detail:'Quá nhiều yêu cầu. Vui lòng thử lại sau.'}}));
  const router=express.Router();app.use('/api/v1',router);
  function cookie(res:Response,key:string,value:string,ms:number,path='/api/v1'){res.cookie(key,value,{httpOnly:true,sameSite:'lax',secure:options.secureCookies,path,maxAge:ms});}
  async function actor(req:Request){
    const hash=digest(String(req.cookies.hkdn_access||''));
    const session=await db.session.findUnique({where:{tokenHash:hash},include:{user:{include:userInclude}}});
    if(!session||session.accessExpiresAt<new Date()||session.expiresAt<new Date()||session.user.status!=='active')return fail(401,'Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.');
    return {session,user:session.user};
  }
  async function context(req:Request,permission='organization.read'){
    const {user}=await actor(req);const tenantId=uuid.parse(req.get('X-Tenant-Id'));
    const member=user.memberships.find(m=>m.tenantId===tenantId&&m.status==='active');
    if(!member||!permissions(member.role).includes(permission))return fail(403,'Bạn không có quyền thực hiện thao tác này.');
    return {user,member,tenantId};
  }
  // Lock one organization for every business mutation. This also serializes
  // overlapping room/resident assignments and membership revocation checks.
  async function mutate<T>(req:Request,permission:string,fn:(tx:Tx,ctx:Awaited<ReturnType<typeof context>>)=>Promise<T>){
    const ctx=await context(req,permission);
    return db.$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM Organization WHERE id=${ctx.tenantId} FOR UPDATE`;
      const member=await tx.membership.findUnique({where:{id:ctx.member.id}});
      if(!member||member.status!=='active'||!permissions(member.role).includes(permission))return fail(403,'Quyền truy cập đã thay đổi.');
      return fn(tx,ctx);
    },{maxWait:10_000,timeout:20_000});
  }
  async function audit(tx:Tx,ctx:{tenantId:string;user:{id:string}},action:string,targetId:string){await tx.auditEvent.create({data:{tenantId:ctx.tenantId,actorId:ctx.user.id,action,targetId}});}
  async function deliver(id:string,address:string,code:string){
    try {await options.sendCode(address,code);await db.registration.update({where:{id},data:{delivery:options.localMail?'local':'sent'}});if(options.localMail){for(const [key,value] of localCodes)if(value.expires<Date.now())localCodes.delete(key);localCodes.set(id,{code,expires:Date.now()+600_000});}}
    catch {await db.registration.update({where:{id},data:{delivery:'failed'}});}
  }
  router.post('/auth/registrations',async(req,res)=>{
    if(process.env.NODE_ENV==='production'&&process.env.ALLOW_PUBLIC_REGISTRATION!=='true'&&(await db.organization.count())>0){
      return fail(403,'Hệ thống đã có cơ sở đang hoạt động. Vui lòng liên hệ quản trị viên để được cấp tài khoản.');
    }
    const input=z.object({displayName:name,organizationName:z.string().trim().min(2).max(160),facilityAddress:z.string().trim().min(5).max(500),email,password}).strict().parse(req.body);
    const contextToken=token();cookie(res,'hkdn_registration',contextToken,86400_000,'/api/v1/auth');
    const existing=await db.user.findUnique({where:{email:input.email}});
    if(!existing){const code=String(randomInt(100000,1000000));const {password:plainPassword,...details}=input;const registration=await db.registration.create({data:{...details,passwordHash:await hashPassword(plainPassword),contextHash:digest(contextToken),codeHash:otpDigest(contextToken,code,options.secret),expiresAt:new Date(Date.now()+600_000)}});await deliver(registration.id,input.email,code);}
    res.status(202).json({message:'Nếu thông tin đủ điều kiện, mã xác minh sẽ được gửi đến email của bạn.',retryAfter:60});
  });
  router.get('/auth/verification-delivery',async(req,res)=>{
    const registration=await db.registration.findUnique({where:{contextHash:digest(String(req.cookies.hkdn_registration||''))}});
    const local=registration&&!registration.consumed&&registration.expiresAt>new Date()?localCodes.get(registration.id):undefined;
    res.json({status:registration?.delivery??'unknown',...(options.localMail&&local&&local.expires>Date.now()?{developmentCode:local.code}:{})});
  });
  router.post('/auth/contact-verification-challenges',async(req,res)=>{
    const input=z.object({contact:email,channel:z.literal('email').optional()}).strict().parse(req.body);const contextToken=String(req.cookies.hkdn_registration||'');
    const code=String(randomInt(100000,1000000));
    const id=await db.$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM Registration WHERE contextHash=${digest(contextToken)} FOR UPDATE`;
      const r=await tx.registration.findUnique({where:{contextHash:digest(contextToken)}});
      if(!r||r.email!==input.contact||r.consumed)return null;
      if(Date.now()-r.lastSentAt.getTime()<60000){res.setHeader('Retry-After','60');return fail(429,'Vui lòng chờ 60 giây trước khi gửi lại.');}
      await tx.registration.update({where:{id:r.id},data:{codeHash:otpDigest(contextToken,code,options.secret),attempts:0,expiresAt:new Date(Date.now()+600_000),lastSentAt:new Date(),delivery:'queued'}});return r.id;
    });
    if(id)await deliver(id,input.contact,code);res.status(202).json({retryAfter:60});
  });
  router.post('/auth/contact-verifications',async(req,res)=>{
    const input=z.object({contact:email,code:z.string().regex(/^\d{6}$/)}).strict().parse(req.body);const contextToken=String(req.cookies.hkdn_registration||'');
    const ok=await db.$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM Registration WHERE contextHash=${digest(contextToken)} FOR UPDATE`;
      const r=await tx.registration.findUnique({where:{contextHash:digest(contextToken)}});
      if(!r||r.email!==input.contact||r.consumed||r.expiresAt<new Date()||r.attempts>=5)return false;
      if(r.codeHash!==otpDigest(contextToken,input.code,options.secret)){await tx.registration.update({where:{id:r.id},data:{attempts:{increment:1}}});return false;}
      const user=await tx.user.create({data:{email:r.email,displayName:r.displayName,passwordHash:r.passwordHash}});
      await tx.organization.create({data:{name:r.organizationName,address:r.facilityAddress,memberships:{create:{userId:user.id,role:'landlord'}}}});
      await tx.registration.update({where:{id:r.id},data:{consumed:true}});localCodes.delete(r.id);return true;
    });
    if(!ok)return fail(400,'Mã xác minh không đúng hoặc đã hết hạn.');cookie(res,'hkdn_registration','',0,'/api/v1/auth');res.sendStatus(204);
  });
  async function issue(res:Response,userId:string){const access=token(),refresh=token();await db.session.create({data:{userId,tokenHash:digest(access),refreshHash:digest(refresh),accessExpiresAt:new Date(Date.now()+900_000),expiresAt:new Date(Date.now()+30*86400_000)}});cookie(res,'hkdn_access',access,900_000);cookie(res,'hkdn_refresh',refresh,30*86400_000,'/api/v1/auth');}
  router.post('/auth/sessions',rateLimit({windowMs:900_000,limit:30,skipSuccessfulRequests:true,legacyHeaders:false,standardHeaders:'draft-8',message:{detail:'Đăng nhập thất bại quá nhiều lần. Thử lại sau 15 phút.'}}),async(req,res)=>{
    const input=z.object({login:email,password:z.string().min(1).max(128)}).strict().parse(req.body);
    const user=await db.user.findUnique({where:{email:input.login},include:userInclude});
    if(!user||user.status!=='active'||!await verifyPassword(input.password,user.passwordHash))return fail(401,'Email hoặc mật khẩu không đúng.');
    await issue(res,user.id);res.json({data:await publicUser(user)});
  });
  router.post('/auth/tokens',async(req,res)=>{
    const hash=digest(String(req.cookies.hkdn_refresh||''));const access=token(),refresh=token();
    const session=await db.session.findUnique({where:{refreshHash:hash},include:{user:{include:userInclude}}});
    if(!session||session.expiresAt<new Date()||session.user.status!=='active')return fail(401,'Vui lòng đăng nhập lại.');
    const changed=await db.session.updateMany({where:{id:session.id,refreshHash:hash,expiresAt:{gt:new Date()}},data:{tokenHash:digest(access),refreshHash:digest(refresh),accessExpiresAt:new Date(Date.now()+900_000)}});
    if(!changed.count)return fail(401,'Phiên đăng nhập đã được thay thế.');
    cookie(res,'hkdn_access',access,900_000);cookie(res,'hkdn_refresh',refresh,Math.max(0,session.expiresAt.getTime()-Date.now()),'/api/v1/auth');res.json({data:await publicUser(session.user)});
  });
  router.delete('/auth/sessions',async(req,res)=>{await db.session.deleteMany({where:{OR:[{tokenHash:digest(String(req.cookies.hkdn_access||''))},{refreshHash:digest(String(req.cookies.hkdn_refresh||''))}]}});cookie(res,'hkdn_access','',0);cookie(res,'hkdn_refresh','',0,'/api/v1/auth');res.sendStatus(204);});
  router.get(['/me','/me/profile'],async(req,res)=>res.json({data:await publicUser((await actor(req)).user)}));
  router.patch('/me/profile',async(req,res)=>{
    const {user}=await actor(req);const input=z.object({displayName:name.optional(),phone:phone.optional(),avatarFileId:uuid.nullable().optional()}).strict().refine(v=>Object.keys(v).length>0).parse(req.body);
    if(input.phone!==undefined&&!user.memberships.some(m=>m.status==='active'&&isAdminRole(m.role))){
      return fail(403,'Thay đổi số điện thoại yêu cầu xác thực OTP hoặc cập nhật qua quản trị viên.');
    }
    if(input.avatarFileId){await assertAvailableFile(db,{fileId:input.avatarFileId,tenantId:null,allowedPurposes:['avatar'],uploadedById:user.id});}
    const updated=await db.user.update({where:{id:user.id},data:{...(input.displayName!==undefined?{displayName:input.displayName}:{}),...(input.avatarFileId!==undefined?{avatarFileId:input.avatarFileId}:{}),...(input.phone!==undefined?{phone:input.phone||null}:{})},include:userInclude});res.json({data:await publicUser(updated)});
  });
  router.post('/me/password',async(req,res)=>{
    const {user,session}=await actor(req);const input=z.object({currentPassword:z.string().min(1).max(128),newPassword:password}).strict().refine(v=>v.currentPassword!==v.newPassword,'Mật khẩu mới phải khác mật khẩu hiện tại.').parse(req.body);
    if(!await verifyPassword(input.currentPassword,user.passwordHash))return fail(400,'Mật khẩu hiện tại không đúng.');
    const passwordHash=await hashPassword(input.newPassword);
    await db.$transaction(async tx=>{const changed=await tx.user.updateMany({where:{id:user.id,passwordHash:user.passwordHash},data:{passwordHash}});if(!changed.count)return fail(409,'Mật khẩu đã thay đổi. Vui lòng đăng nhập lại.');await tx.session.deleteMany({where:{userId:user.id,id:{not:session.id}}});});res.json({message:'Mật khẩu đã được thay đổi.'});
  });
  router.get('/me/tenant-memberships',async(req,res)=>res.json({data:(await publicUser((await actor(req)).user)).memberships,page:{hasMore:false,nextCursor:null}}));
  router.post('/identity/tenant-context',async(req,res)=>{
    const {tenantId}=z.object({tenantId:uuid}).strict().parse(req.body);const {user}=await actor(req);const m=user.memberships.find(m=>m.tenantId===tenantId&&m.status==='active');if(!m)return fail(403,'Không có quyền truy cập tổ chức.');res.json({data:{tenantId,permissionCodes:permissions(m.role)}});
  });
  router.post('/me/tenant-memberships/accept',async(req,res)=>{const {tenantId}=z.object({tenantId:uuid}).strict().parse(req.body);const {user}=await actor(req);const result=await db.membership.updateMany({where:{tenantId,userId:user.id,status:'invited'},data:{status:'active'}});if(!result.count)return fail(404,'Không tìm thấy lời mời.');res.json({data:{status:'active'}});});
  router.get('/me/tenant-memberships/roles',async(req,res)=>{const ctx=await context(req,'membership.read');res.json({data:['landlord','manager'].map(code=>({code,name:staffNames[code],assignable:true})),canManage:isAdminRole(ctx.member.role)});});
  router.get('/me/tenant-memberships/facilities',async(req,res)=>{const ctx=await context(req,'membership.read');res.json({data:[{id:ctx.tenantId,name:ctx.member.tenant.name,code:'MAIN'}]});});
  router.get('/me/tenant-memberships/members',async(req,res)=>{const ctx=await context(req,'membership.read');const rows=await db.membership.findMany({where:{tenantId:ctx.tenantId,role:{in:[...staffRoles]}},include:{user:true},orderBy:{user:{displayName:'asc'}}});res.json({data:rows.map(m=>({id:m.id,displayName:m.user.displayName,email:m.user.email,role:m.role,status:m.status,facilityIds:m.status==='active'?[ctx.tenantId]:[]})),canManage:isAdminRole(ctx.member.role)});});
  router.post('/me/tenant-memberships/invitations',async(req,res)=>{
    const input=z.object({email,displayName:name.optional(),password:password.optional(),roleCode:z.enum(roles),facilityIds:z.array(uuid).min(1).max(1)}).strict().parse(req.body);
    const passwordHash=input.password?await hashPassword(input.password):null;
    const data=await mutate(req,'membership.manage',async(tx,ctx)=>{
      if(input.facilityIds[0]!==ctx.tenantId)return fail(400,'Nhà/tòa nhà không thuộc tổ chức này.');
      let user=await tx.user.findUnique({where:{email:input.email}});const accountCreated=!user;
      if(!user){if(!input.displayName||!passwordHash)return fail(422,'Tài khoản mới cần họ tên và mật khẩu ít nhất 12 ký tự.');user=await tx.user.create({data:{email:input.email,displayName:input.displayName,passwordHash}});}
      if(user.status!=='active')return fail(409,'Tài khoản không hoạt động.');
      const old=await tx.membership.findUnique({where:{tenantId_userId:{tenantId:ctx.tenantId,userId:user.id}}});
      if(old&&(old.status==='active'||old.role==='landlord'||old.role==='resident'))return fail(409,'Tài khoản đã có vai trò trong tổ chức.');
      const data={tenantId:ctx.tenantId,userId:user.id,role:input.roleCode,status:accountCreated?'active':'invited'};
      const member=await tx.membership.upsert({where:{tenantId_userId:{tenantId:ctx.tenantId,userId:user.id}},create:data,update:data});await audit(tx,ctx,'staff.invited',member.id);return {membershipId:member.id,status:member.status,accountCreated,email:user.email};
    });res.status(201).json({data});
  });
  router.patch('/me/tenant-memberships/members/:id',async(req,res)=>{
    const id=uuid.parse(req.params.id);const input=z.object({displayName:name.optional(),roleCode:z.enum(roles).optional(),status:z.enum(['active','suspended','revoked']).optional(),facilityIds:z.array(uuid).min(1).max(1).optional()}).strict().refine(v=>Object.keys(v).length>0).parse(req.body);
    const data=await mutate(req,'membership.manage',async(tx,ctx)=>{
      if(input.facilityIds&&input.facilityIds[0]!==ctx.tenantId)return fail(400,'Nhà/tòa nhà không hợp lệ.');const m=await tx.membership.findFirst({where:{id,tenantId:ctx.tenantId,role:{in:['manager','landlord']}}});if(!m)return fail(404,'Không tìm thấy nhân sự có thể quản lý.');
      if(m.userId===ctx.user.id&&input.status&&input.status!=='active')return fail(409,'Không thể tự khóa tài khoản quản trị đang đăng nhập.');
      if(input.displayName)await tx.user.update({where:{id:m.userId},data:{displayName:input.displayName}});
      const updated=await tx.membership.update({where:{id},data:{...(input.roleCode?{role:input.roleCode}:{}),...(input.status?{status:input.status}:{})}});
      if(input.status&&input.status!=='active')await tx.session.deleteMany({where:{userId:m.userId}});await audit(tx,ctx,'staff.updated',id);return {id,status:updated.status};
    });res.json({data});
  });
  router.delete('/me/tenant-memberships/members/:id',async(req,res)=>{const id=uuid.parse(req.params.id);const data=await mutate(req,'membership.manage',async(tx,ctx)=>{const m=await tx.membership.findFirst({where:{id,tenantId:ctx.tenantId,role:'manager'}});if(!m)return fail(404,'Không tìm thấy nhân sự có thể quản lý.');await tx.membership.update({where:{id},data:{status:'revoked'}});await tx.session.deleteMany({where:{userId:m.userId}});await audit(tx,ctx,'staff.removed',id);return {id,status:'revoked'};});res.json({data});});

  async function createResident(tx:Tx,tenantId:string,input:z.infer<typeof residentInput>,passwordHash:string){
    const user=await tx.user.create({data:{email:input.email,displayName:input.displayName,phone:input.phone||null,passwordHash,memberships:{create:{tenantId,role:'resident'}}}});
    return tx.resident.create({data:{tenantId,userId:user.id,...sealIdentity(input.nationalId,options.secret)},include:{user:true}});
  }
  router.get('/me/residents',async(req,res)=>{
    const ctx=await context(req,'resident.read');const rows=await db.resident.findMany({where:{tenantId:ctx.tenantId},include:{user:true,contracts:{where:currentLease(),include:{room:true},orderBy:{endsOn:'desc'},take:1},contractParticipants:{where:{leftOn:null,contract:currentLease()},include:{contract:{include:{room:true}}},orderBy:{joinedOn:'desc'},take:1}},orderBy:{user:{displayName:'asc'}}});
    res.json({data:rows.map(r=>{const activeContract=r.contracts[0]??r.contractParticipants[0]?.contract??null;return {id:r.id,displayName:r.user.displayName,email:r.user.email,phone:r.user.phone,status:r.status,roomCode:activeContract?.room.code??null,startsOn:iso(activeContract?.startsOn),endsOn:iso(activeContract?.endsOn)};})});
  });
  router.get('/me/reservations',async(req,res)=>{const ctx=await context(req,'contract.manage');await db.roomReservation.updateMany({where:{tenantId:ctx.tenantId,status:'active',expiresAt:{lte:new Date()}},data:{status:'expired'}});const expired=await db.roomReservation.findMany({where:{tenantId:ctx.tenantId,status:'expired'},select:{roomId:true}});const activeHolds=await db.roomReservation.findMany({where:{tenantId:ctx.tenantId,status:'active',expiresAt:{gt:new Date()}},select:{roomId:true}});const activeRoomIds=new Set(activeHolds.map(x=>x.roomId));const releasable=expired.map(x=>x.roomId).filter(id=>!activeRoomIds.has(id));if(releasable.length)await db.room.updateMany({where:{tenantId:ctx.tenantId,id:{in:releasable},operationalStatus:'reserved'},data:{operationalStatus:'available'}});const rows=await db.roomReservation.findMany({where:{tenantId:ctx.tenantId},orderBy:{receivedAt:'desc'}});const rooms=await db.room.findMany({where:{tenantId:ctx.tenantId},select:{id:true,code:true}});const codes=new Map(rooms.map(r=>[r.id,r.code]));const ledgerEvidence=rows.length?await db.cashLedgerEntry.findMany({where:{tenantId:ctx.tenantId,idempotencyKey:{in:rows.map(r=>'reservation:'+r.id)}},select:{idempotencyKey:true,evidenceFileId:true,evidenceFileName:true}}):[];const evidenceByHold=new Map(ledgerEvidence.map(e=>[e.idempotencyKey,e]));res.json({data:rows.map(r=>({id:r.id,roomId:r.roomId,roomCode:codes.get(r.roomId)??'—',fullName:r.fullName,phone:r.phone,amountVnd:r.amountVnd.toString(),receivedAt:iso(r.receivedAt),expiresAt:iso(r.expiresAt),status:r.status,residentId:r.residentId,contractId:r.contractId,refundVnd:r.refundVnd?.toString()??null,cancellationNote:r.cancellationNote,evidenceFileId:evidenceByHold.get('reservation:'+r.id)?.evidenceFileId??null,evidenceFileName:evidenceByHold.get('reservation:'+r.id)?.evidenceFileName??null}))});});
router.post('/me/rooms/:id/reservations',async(req,res)=>{
  if(req.body?.confirmed!==true)return fail(422,'Cần xác nhận đã nhận cọc trước khi giữ phòng.');
  const evidenceFileId=z.string().uuid().nullable().optional().parse(req.body?.evidenceFileId);
  const holdDaysParsed=z.number().int().min(1).max(90).default(7).safeParse(req.body?.holdDays);
  if(!holdDaysParsed.success)return fail(422,'Hạn cọc phòng phải là số nguyên từ 1 đến 90 ngày.');
  const holdDays=holdDaysParsed.data;
  const residentIdParsed=uuid.safeParse(req.body?.residentId);
  if(!residentIdParsed.success)return fail(422,'Vui lòng chọn cư dân chưa có phòng.');
  const residentId=residentIdParsed.data;
  const data=await mutate(req,'contract.manage',async(tx,ctx)=>{
    const room=await tx.room.findFirst({where:{id:req.params.id,tenantId:ctx.tenantId,operationalStatus:'available'},include:{contracts:{where:{status:'active'},select:{id:true}}}});
    if(!room)return fail(409,'Phòng không còn trống hoặc đã được giữ chỗ.');
    if(room.contracts.length>0)return fail(409,'Phòng đã đủ sức chứa.');
    const resident=await tx.resident.findFirst({
      where:{id:residentId,tenantId:ctx.tenantId,status:'active',user:{status:'active',memberships:{some:{tenantId:ctx.tenantId,status:'active',role:'resident'}}}},
      include:{user:{select:{displayName:true,phone:true}}},
    });
    if(!resident)return fail(404,'Không tìm thấy cư dân đang hoạt động.');
    const phone=(resident.user.phone??'').trim();
    if(phone.length<8||phone.length>20)return fail(422,'Cư dân chưa có số điện thoại hợp lệ. Vui lòng cập nhật SĐT ở mục Cư dân trước khi đặt cọc.');
    const [activePrimaryContract,activeParticipant,activeHold]=await Promise.all([
      tx.contract.count({where:{tenantId:ctx.tenantId,residentId:resident.id,status:'active'}}),
      tx.contractParticipant.count({where:{tenantId:ctx.tenantId,residentId:resident.id,leftOn:null,contract:{status:'active'}}}),
      tx.roomReservation.count({where:{tenantId:ctx.tenantId,status:'active',expiresAt:{gt:new Date()},OR:[{residentId:resident.id},{phone}]}}),
    ]);
    if(activePrimaryContract>0||activeParticipant>0)return fail(409,'Cư dân này hiện đã có phòng.');
    if(activeHold>0)return fail(409,'Cư dân này đang có phiếu đặt cọc giữ phòng khác.');
    if(Number(room.requiredDepositVnd)>0&&!evidenceFileId)return fail(422,'Vui lòng tải ảnh minh chứng thanh toán tiền cọc.');
    const evidence=evidenceFileId?await assertAvailableFile(tx,{fileId:evidenceFileId,tenantId:ctx.tenantId,uploadedById:ctx.user.id,allowedPurposes:['ledger_evidence']}):null;
    if(evidence&&(evidence.mediaKind!=='image'||Number(room.requiredDepositVnd)<=0))return fail(422,'Minh chứng phải là ảnh và phòng phải có tiền cọc.');
    const locked=await tx.room.updateMany({where:{id:room.id,tenantId:ctx.tenantId,operationalStatus:'available'},data:{operationalStatus:'reserved'}});
    if(locked.count!==1)return fail(409,'Phòng vừa được người khác giữ chỗ.');
    const now=new Date(),expiresAt=new Date(now.getTime()+holdDays*24*60*60*1000);
    const reservation=await tx.roomReservation.create({data:{tenantId:ctx.tenantId,roomId:room.id,residentId:resident.id,fullName:resident.user.displayName,phone,amountVnd:room.requiredDepositVnd,receivedAt:now,expiresAt}});
    if(Number(reservation.amountVnd)>0)await tx.cashLedgerEntry.create({data:{tenantId:ctx.tenantId,direction:'in',category:'Cọc giữ phòng',description:'Nhận cọc phòng '+room.code,amountVnd:reservation.amountVnd,actorId:ctx.user.id,actorName:ctx.user.displayName,channelLabel:'Thu cọc thủ công',evidenceCode:reservation.id,evidenceFileId:evidence?.id??null,evidenceFileName:evidence?.fileName??null,idempotencyKey:'reservation:'+reservation.id}});
    await audit(tx,ctx,'room.reservation.created',reservation.id);
    return reservation;
  });
  res.status(201).json({data:{...data,amountVnd:data.amountVnd.toString(),receivedAt:iso(data.receivedAt),expiresAt:iso(data.expiresAt)}});
});
router.post('/me/reservations/:id/cancel',async(req,res)=>{
   const id=uuid.parse(req.params.id);
   const input=z.object({refundVnd:z.number().int().min(0).max(9e12),evidenceCode:z.string().trim().min(2).max(64),note:z.string().trim().min(5).max(500)}).strict().parse(req.body);
   const data=await mutate(req,'contract.manage',async(tx,ctx)=>{
     const hold=await tx.roomReservation.findFirst({where:{id,tenantId:ctx.tenantId,status:{in:['active','expired']}}});
     if(!hold)return fail(409,'Phiếu đã được xử lý hoặc không tồn tại.');
     if(input.refundVnd>Number(hold.amountVnd))return fail(422,'Tiền hoàn không được lớn hơn tiền cọc đã nhận.');
     if(input.refundVnd>0)await tx.cashLedgerEntry.create({data:{tenantId:ctx.tenantId,direction:'out',category:'Hoàn cọc giữ phòng',description:'Hoàn cọc phiếu '+id,detail:input.note,amountVnd:input.refundVnd,actorId:ctx.user.id,actorName:ctx.user.displayName,channelLabel:'Hoàn cọc thủ công',evidenceCode:input.evidenceCode,idempotencyKey:'reservation-refund:'+id}});
     await tx.roomReservation.update({where:{id},data:{status:'cancelled',refundVnd:input.refundVnd,cancellationNote:input.note,refundEvidenceCode:input.evidenceCode}});
     if(!await tx.roomReservation.count({where:{tenantId:ctx.tenantId,roomId:hold.roomId,status:'active',expiresAt:{gt:new Date()}}}))await tx.room.updateMany({where:{id:hold.roomId,tenantId:ctx.tenantId,operationalStatus:'reserved'},data:{operationalStatus:'available'}});
     await audit(tx,ctx,'room.reservation.cancelled',id);
     return {id,refundVnd:input.refundVnd};
   });
   res.json({data});
  });
  router.post('/me/reservations/:id/convert',async(req,res)=>{const startsOn=String(req.body?.startsOn??''),endsOn=String(req.body?.endsOn??''),residentId=String(req.body?.residentId??'');const validDate=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;if(!validDate(startsOn)||!validDate(endsOn))return fail(422,'Ngày hợp đồng không hợp lệ.');if(!/^\d{4}-\d{2}-\d{2}$/.test(startsOn)||!/^\d{4}-\d{2}-\d{2}$/.test(endsOn)||new Date(endsOn)<=new Date(startsOn))return fail(422,'Ngày hợp đồng không hợp lệ.');const newAccount=req.body?.newResident?residentInput.omit({displayName:true,phone:true}).parse(req.body.newResident):null;if(!newAccount&&!uuid.safeParse(residentId).success)return fail(422,'Vui lòng chọn cư dân.');const hashed=newAccount?await hashPassword(newAccount.password):null;const data=await mutate(req,'contract.manage',async(tx,ctx)=>{const hold=await tx.roomReservation.findFirst({where:{id:req.params.id,tenantId:ctx.tenantId,status:'active',expiresAt:{gt:new Date()}}});if(!hold)return fail(409,'Phiếu giữ chỗ đã hết hạn hoặc không còn hiệu lực.');const room=await tx.room.findFirst({where:{id:hold.roomId,tenantId:ctx.tenantId,operationalStatus:'reserved'},include:{contracts:{where:{status:'active',startsOn:{lt:new Date(endsOn+'T00:00:00Z')},endsOn:{gt:new Date(startsOn+'T00:00:00Z')}},select:{id:true}}}});if(!room)return fail(409,'Phòng không còn được giữ bởi phiếu này.');const resident=newAccount?await createResident(tx,ctx.tenantId,{...newAccount,displayName:hold.fullName,phone:hold.phone},hashed!):await tx.resident.findFirst({where:{id:residentId,tenantId:ctx.tenantId,status:'active',user:{memberships:{some:{tenantId:ctx.tenantId,status:'active',role:'resident'}}}},include:{user:true}});if(!resident)return fail(404,'Không tìm thấy cư dân đang hoạt động.');if(resident.user.phone!==hold.phone)return fail(422,'Số điện thoại cư dân được chọn không khớp phiếu đặt cọc.');if(room.contracts.length>=room.capacity)return fail(409,'Phòng đã đủ sức chứa trong thời hạn hợp đồng.');if(await tx.contract.count({where:{tenantId:ctx.tenantId,residentId:resident.id,status:'active',startsOn:{lt:new Date(endsOn+'T00:00:00Z')},endsOn:{gt:new Date(startsOn+'T00:00:00Z')}}}))return fail(409,'Cư dân đã có hợp đồng trùng thời gian.');if(await tx.contractParticipant.count({where:{tenantId:ctx.tenantId,residentId:resident.id,leftOn:null,contract:{status:'active',startsOn:{lt:new Date(endsOn+'T00:00:00Z')},endsOn:{gt:new Date(startsOn+'T00:00:00Z')}}}}))return fail(409,'Cư dân đang ở ghép trong phòng khác.');const contract=await tx.contract.create({data:{tenantId:ctx.tenantId,roomId:room.id,residentId:resident.id,startsOn:new Date(startsOn+'T00:00:00Z'),endsOn:new Date(endsOn+'T00:00:00Z'),rentAmountVnd:room.rentAmountVnd,requiredDepositVnd:room.requiredDepositVnd,depositPaidVnd:hold.amountVnd,status:'active',participants:{create:{residentId:resident.id,isPrimaryPayer:true,joinedOn:new Date(startsOn+'T00:00:00Z')}}}});await tx.roomReservation.update({where:{id:hold.id},data:{status:'converted',residentId:resident.id,contractId:contract.id}});await tx.room.update({where:{id:room.id},data:{operationalStatus:'available'}});await audit(tx,ctx,'room.reservation.converted',hold.id);return {reservationId:hold.id,contractId:contract.id,roomId:room.id};});res.json({data});});
  router.get('/me/contracts',async(req,res)=>{
    const ctx=await context(req,'contract.read');
    const rows=await db.contract.findMany({where:{tenantId:ctx.tenantId},include:{room:true,resident:{include:{user:true}},services:{include:{service:true}},participants:{where:{leftOn:null},include:{resident:{include:{user:true}}},orderBy:[{isPrimaryPayer:'desc'},{joinedOn:'asc'}]}},orderBy:[{startsOn:'desc'},{endsOn:'desc'}]});
    const settlements=await db.contractSettlement.findMany({where:{tenantId:ctx.tenantId},select:{contractId:true,finalChargesVnd:true,refundVnd:true,collectVnd:true,evidenceCode:true}});const byContract=new Map(settlements.map(x=>[x.contractId,x]));
    const todayDate=day();
    res.json({data:rows.map(c=>{
      const daysRemaining=Math.ceil((c.endsOn.getTime()-todayDate.getTime())/86400_000);
      const expiryReminderStage=c.status!=='active'?'normal':daysRemaining<=0?'overdue':daysRemaining<=15?'within_15_days':daysRemaining<=30?'within_30_days':'normal';
      const participants=c.participants.length>0
        ?c.participants.map(p=>({id:p.id,residentId:p.residentId,displayName:p.resident.user.displayName,email:p.resident.user.email,phone:p.resident.user.phone,isPrimaryPayer:p.isPrimaryPayer,joinedOn:iso(p.joinedOn)!}))
        :[{id:'primary-'+c.id,residentId:c.residentId,displayName:c.resident.user.displayName,email:c.resident.user.email,phone:c.resident.user.phone,isPrimaryPayer:true,joinedOn:iso(c.startsOn)!}];
      return {
        id:c.id,contractNumber:'HD-'+c.id.slice(0,8).toUpperCase(),roomId:c.roomId,roomCode:c.room.code,
        floor:c.room.floor,roomType:c.room.roomType,areaSqm:c.room.areaSqm?.toString()??'',capacity:c.room.capacity,
        residentId:c.residentId,residentName:c.resident.user.displayName,residentEmail:c.resident.user.email,residentPhone:c.resident.user.phone,
        participants,daysRemaining,expiryReminderStage,
        roomTenants:rows.filter(other=>other.roomId===c.roomId&&other.status==='active'&&other.startsOn<c.endsOn&&other.endsOn>c.startsOn)
          .map(other=>({name:other.resident.user.displayName,startsOn:iso(other.startsOn)!,endsOn:iso(other.endsOn)!})),
        services:c.services.map(s=>({serviceId:s.serviceId,code:s.service.code,name:s.service.name,billingBasis:s.service.billingBasis,quantity:s.quantity})),
        startsOn:iso(c.startsOn),endsOn:iso(c.endsOn),rentAmountVnd:c.rentAmountVnd.toString(),requiredDepositVnd:c.requiredDepositVnd.toString(),depositPaidVnd:c.depositPaidVnd?.toString()??null,status:c.status,settlement:byContract.get(c.id)??null,
      };
    })});
  });
  router.post('/me/contracts/:id/participants',async(req,res)=>{
    const id=uuid.parse(req.params.id);
    const input=z.object({residentId:uuid,isPrimaryPayer:z.boolean().optional(),joinedOn:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()}).strict().parse(req.body);
    const data=await mutate(req,'contract.manage',async(tx,ctx)=>{
      const c=await tx.contract.findFirst({where:{id,tenantId:ctx.tenantId,status:{in:['active','pending_activation']}},include:{room:true,participants:{where:{leftOn:null}}}});
      if(!c)return fail(404,'Không tìm thấy hợp đồng đang hiệu lực.');
      if(c.endsOn<=day())return fail(409,'Hợp đồng đã quá hạn, không thể thêm người ở ghép.');
      const resident=await tx.resident.findFirst({where:{id:input.residentId,tenantId:ctx.tenantId,status:'active',user:{memberships:{some:{tenantId:ctx.tenantId,status:'active',role:'resident'}}}},include:{user:true}});
      if(!resident)return fail(404,'Không tìm thấy cư dân đang hoạt động.');
      const existingCount=Math.max(1,c.participants.length);
      if(c.residentId===resident.id||c.participants.some(p=>p.residentId===resident.id))return fail(409,'Cư dân này đã là thành viên trong hợp đồng.');
      if(existingCount>=c.room.capacity)return fail(409,`Phòng đã đạt sức chứa tối đa (${c.room.capacity} người).`);
      const now=new Date();
      const phone=resident.user.phone?.trim()||'';
      const [otherPrimary,otherParticipant,activeHold]=await Promise.all([
        tx.contract.count({where:{tenantId:ctx.tenantId,id:{not:c.id},residentId:resident.id,status:'active'}}),
        tx.contractParticipant.count({where:{tenantId:ctx.tenantId,contractId:{not:c.id},residentId:resident.id,leftOn:null,contract:{status:'active'}}}),
        tx.roomReservation.count({where:{tenantId:ctx.tenantId,status:'active',expiresAt:{gt:now},OR:[{residentId:resident.id},...(phone?[{phone}]:[])]}}),
      ]);
      if(otherPrimary>0||otherParticipant>0)return fail(409,'Cư dân này hiện đã có phòng.');
      if(activeHold>0)return fail(409,'Cư dân này đang có phiếu đặt cọc chưa hết hạn.');
      if(c.participants.length===0){
        await tx.contractParticipant.create({data:{tenantId:ctx.tenantId,contractId:c.id,residentId:c.residentId,isPrimaryPayer:true,joinedOn:c.startsOn}});
      }
      const makePrimary=input.isPrimaryPayer===true;
      if(makePrimary){
        await tx.contractParticipant.updateMany({where:{tenantId:ctx.tenantId,contractId:c.id,isPrimaryPayer:true},data:{isPrimaryPayer:false}});
        await tx.contract.update({where:{id:c.id},data:{residentId:resident.id}});
      }
      const joinedOn=input.joinedOn?new Date(input.joinedOn+'T00:00:00Z'):day();
      const created=await tx.contractParticipant.upsert({
        where:{contractId_residentId:{contractId:c.id,residentId:resident.id}},
        create:{tenantId:ctx.tenantId,contractId:c.id,residentId:resident.id,isPrimaryPayer:makePrimary,joinedOn},
        update:{leftOn:null,isPrimaryPayer:makePrimary,joinedOn},
      });
      await audit(tx,ctx,'contract.participant.added',`${c.id}:${resident.id}`);
      return {id:created.id,residentId:resident.id,displayName:resident.user.displayName,email:resident.user.email,phone:resident.user.phone,isPrimaryPayer:created.isPrimaryPayer,joinedOn:iso(created.joinedOn)!};
    });
    res.status(201).json({data});
  });
  router.patch('/me/contracts/:id/participants/:participantId/primary-payer',async(req,res)=>{
    const id=uuid.parse(req.params.id);
    const participantId=uuid.parse(req.params.participantId);
    const data=await mutate(req,'contract.manage',async(tx,ctx)=>{
      const c=await tx.contract.findFirst({where:{id,tenantId:ctx.tenantId,status:{in:['active','pending_activation']}}});
      if(!c)return fail(404,'Không tìm thấy hợp đồng đang hiệu lực.');
      const target=await tx.contractParticipant.findFirst({where:{id:participantId,tenantId:ctx.tenantId,contractId:c.id,leftOn:null}});
      if(!target)return fail(404,'Không tìm thấy thành viên trong hợp đồng.');
      await tx.contractParticipant.updateMany({where:{tenantId:ctx.tenantId,contractId:c.id},data:{isPrimaryPayer:false}});
      await tx.contractParticipant.update({where:{id:target.id},data:{isPrimaryPayer:true}});
      await tx.contract.update({where:{id:c.id},data:{residentId:target.residentId}});
      await audit(tx,ctx,'contract.primary_payer.changed',`${c.id}:${target.residentId}`);
      return {contractId:c.id,residentId:target.residentId,participantId:target.id};
    });
    res.json({data});
  });
  router.delete('/me/contracts/:id/participants/:participantId',async(req,res)=>{
    const id=uuid.parse(req.params.id);
    const participantId=uuid.parse(req.params.participantId);
    const autoTransfer=String(req.query.autoTransfer??'')==='true';
    const data=await mutate(req,'contract.manage',async(tx,ctx)=>{
      const c=await tx.contract.findFirst({where:{id,tenantId:ctx.tenantId,status:{in:['active','pending_activation']}}});
      if(!c)return fail(404,'Không tìm thấy hợp đồng đang hiệu lực.');
      const activeParticipants=await tx.contractParticipant.findMany({where:{tenantId:ctx.tenantId,contractId:id,leftOn:null},orderBy:[{isPrimaryPayer:'desc'},{joinedOn:'asc'}]});
      const target=activeParticipants.find(p=>p.id===participantId);
      if(!target)return fail(404,'Không tìm thấy thành viên trong hợp đồng.');
      const remaining=activeParticipants.filter(p=>p.id!==target.id);
      if(remaining.length===0)return fail(409,'Đây là người thuê cuối cùng trong phòng. Vui lòng quyết toán trả phòng thay vì gỡ thành viên.');
      let transferredToResidentId:string|null=null;
      if(target.isPrimaryPayer){
        if(!autoTransfer)return fail(409,'Không thể gỡ người đại diện thanh toán. Hãy chuyển quyền đại diện thanh toán cho thành viên khác trước.');
        const nextPrimary=remaining[0]!;
        await tx.contractParticipant.update({where:{id:target.id},data:{isPrimaryPayer:false,leftOn:day()}});
        await tx.contractParticipant.update({where:{id:nextPrimary.id},data:{isPrimaryPayer:true}});
        await tx.contract.update({where:{id:c.id},data:{residentId:nextPrimary.residentId}});
        transferredToResidentId=nextPrimary.residentId;
        await audit(tx,ctx,'contract.primary_payer.changed',`${id}:${nextPrimary.residentId}`);
      } else {
        await tx.contractParticipant.update({where:{id:target.id},data:{leftOn:day()}});
      }
      await audit(tx,ctx,'contract.participant.removed',`${id}:${target.residentId}`);
      return {id:target.id,removed:true,transferredToResidentId};
    });
    res.json({data});
  });
  router.post('/me/contracts/expiry-reminders',async(req,res)=>{
    const data=await mutate(req,'contract.manage',async(tx,ctx)=>{
      const todayDate=day();
      const in30Days=new Date(todayDate.getTime()+30*86400_000);
      const expiring=await tx.contract.findMany({
        where:{tenantId:ctx.tenantId,status:'active',endsOn:{gt:todayDate,lte:in30Days}},
        include:{room:true,resident:{include:{user:true}}},
      });
      let sentCount=0;
      for(const c of expiring){
        const daysRemaining=Math.ceil((c.endsOn.getTime()-todayDate.getTime())/86400_000);
        const stage=daysRemaining<=15?'15d':'30d';
        const key=`contract-expiry:${c.id}:${stage}:${iso(c.endsOn)}`;
        const existingJob=await tx.outboxJob.findFirst({where:{tenantId:ctx.tenantId,idempotencyKey:key}});
        if(existingJob)continue;
        await tx.outboxJob.create({data:{tenantId:ctx.tenantId,jobType:'contract_expiry_reminder',idempotencyKey:key,payloadJson:JSON.stringify({contractId:c.id,daysRemaining,stage}),createdById:ctx.user.id}});
        await tx.notice.create({data:{
          tenantId:ctx.tenantId,title:`Nhắc sắp hết hạn hợp đồng · Phòng ${c.room.code}`,
          body:`Hợp đồng thuê phòng ${c.room.code} sẽ hết hạn vào ngày ${iso(c.endsOn)} (còn ${daysRemaining} ngày). Vui lòng liên hệ Ban quản lý để gia hạn hoặc quyết toán trả phòng.`,
          importance:daysRemaining<=15?'urgent':'important',targetScope:'selected_residents',recipientSnapshotted:true,
          status:'published',publishedAt:new Date(),visibleFrom:new Date(),
          publishedById:ctx.user.id,publishedByName:'Hệ thống HKDN',
          recipients:{create:{residentId:c.residentId,userId:c.resident.userId,residentName:c.resident.user.displayName,roomCode:c.room.code,floor:c.room.floor}},
        }});
        sentCount+=1;
      }
      if(sentCount>0)await audit(tx,ctx,'contract.expiry_reminders.sent',String(sentCount));
      return {checkedCount:expiring.length,sentCount};
    });
    res.json({data});
  });
  router.get('/me/contracts/options',async(req,res)=>{
    const ctx=await context(req,'contract.read');
    const today=day();
    const [rooms,residents,services]=await Promise.all([
      db.room.findMany({where:{tenantId:ctx.tenantId,operationalStatus:{notIn:['inactive','unconfigured']}},include:{contracts:{where:currentLease(),include:{participants:{where:{leftOn:null},select:{id:true}}}}},orderBy:[{floor:'asc'},{code:'asc'}]}),
      db.resident.findMany({where:{tenantId:ctx.tenantId,status:'active',user:{memberships:{some:{tenantId:ctx.tenantId,status:'active',role:'resident'}}}},include:{user:true},orderBy:{user:{displayName:'asc'}}}),
      db.serviceItem.findMany({where:{tenantId:ctx.tenantId,active:true},include:{rates:{where:{validFrom:{lte:today},OR:[{validTo:null},{validTo:{gte:today}}]},orderBy:{validFrom:'desc'},take:1}},orderBy:{code:'asc'}}),
    ]);
    res.json({data:{
      rooms:rooms.map(r=>({id:r.id,code:r.code,floor:r.floor,capacity:r.capacity,occupants:r.contracts.reduce((sum,c)=>sum+Math.max(1,c.participants.length),0),rentAmountVnd:r.rentAmountVnd.toString(),requiredDepositVnd:r.requiredDepositVnd.toString(),operationalStatus:r.operationalStatus})),
      residents:residents.map(r=>({id:r.id,displayName:r.user.displayName,email:r.user.email,phone:r.user.phone})),
      services:services.map(s=>({id:s.id,code:s.code,name:s.name,billingBasis:s.billingBasis,currentRateVnd:s.rates[0]?Number(s.rates[0].amountVnd):0})),
    }});
  });
  router.post('/me/contracts',async(req,res)=>{
    const input=contractInput.parse(req.body);
    const serviceItems=input.services??[];
    if(new Set(serviceItems.map(s=>s.serviceId)).size!==serviceItems.length)return fail(422,'Không được chọn trùng cùng một dịch vụ trên hợp đồng.');
    const startsOn=new Date(input.startsOn+'T00:00:00Z'),endsOn=new Date(input.endsOn+'T00:00:00Z');
    const data=await mutate(req,'contract.create',async(tx,ctx)=>{
      const room=await tx.room.findFirst({where:{id:input.roomId,tenantId:ctx.tenantId,operationalStatus:{not:'inactive'}}});
      if(!room)return fail(404,'Không tìm thấy phòng.');
      if(room.operationalStatus!=='available')return fail(409,'Phòng đang bảo trì hoặc chưa sẵn sàng cho thuê.');
      const resident=await tx.resident.findFirst({where:{id:input.residentId,tenantId:ctx.tenantId,status:'active',user:{memberships:{some:{tenantId:ctx.tenantId,status:'active',role:'resident'}}}},include:{user:true}});
      if(!resident)return fail(404,'Không tìm thấy cư dân đang hoạt động.');
      if(serviceItems.length>0){
        const validSvc=await tx.serviceItem.findMany({where:{tenantId:ctx.tenantId,id:{in:serviceItems.map(s=>s.serviceId)},active:true},select:{id:true}});
        if(validSvc.length!==serviceItems.length)return fail(404,'Một hoặc nhiều dịch vụ đăng ký không hợp lệ.');
      }
      if(await tx.contract.count({where:{tenantId:ctx.tenantId,roomId:room.id,status:'active',endsOn:{lte:day()}}}))return fail(409,'Phòng còn hợp đồng quá hạn chưa quyết toán.');
      const overlap={status:'active',startsOn:{lt:endsOn},endsOn:{gt:startsOn}};
      if(await tx.contract.count({where:{roomId:room.id,...overlap}})>0)return fail(409,'Phòng đã có hợp đồng trong khoảng thời gian này. Hãy thêm người ở ghép vào hợp đồng hiện tại thay vì tạo hợp đồng mới.');
      if(await tx.contract.count({where:{residentId:resident.id,...overlap}})>0||await tx.contractParticipant.count({where:{tenantId:ctx.tenantId,residentId:resident.id,leftOn:null,contract:overlap}})>0)return fail(409,'Cư dân đã có hợp đồng hoặc đang ở ghép trùng thời gian.');
      const initialStatus=isAdminRole(ctx.member.role)?'active':'pending_activation';
      const contract=await tx.contract.create({
        data:{
          tenantId:ctx.tenantId,roomId:room.id,residentId:resident.id,startsOn,endsOn,rentAmountVnd:room.rentAmountVnd,requiredDepositVnd:room.requiredDepositVnd,status:initialStatus,
          participants:{create:{residentId:resident.id,isPrimaryPayer:true,joinedOn:startsOn}},
          ...(serviceItems.length>0?{services:{create:serviceItems.map(s=>({tenantId:ctx.tenantId,serviceId:s.serviceId,quantity:s.quantity}))}}:{}),
        },
        include:{services:{include:{service:true}}},
      });
      await audit(tx,ctx,'contract.created',contract.id);
      return {id:contract.id,contractNumber:'HD-'+contract.id.slice(0,8).toUpperCase(),roomId:room.id,roomCode:room.code,floor:room.floor,roomType:room.roomType,areaSqm:room.areaSqm?.toString()??'',capacity:room.capacity,residentId:resident.id,residentName:resident.user.displayName,residentEmail:resident.user.email,residentPhone:resident.user.phone,roomTenants:[{name:resident.user.displayName,startsOn:iso(contract.startsOn)!,endsOn:iso(contract.endsOn)!}],services:contract.services.map(s=>({serviceId:s.serviceId,code:s.service.code,name:s.service.name,billingBasis:s.service.billingBasis,quantity:s.quantity})),startsOn:iso(contract.startsOn),endsOn:iso(contract.endsOn),rentAmountVnd:contract.rentAmountVnd.toString(),requiredDepositVnd:contract.requiredDepositVnd.toString(),status:contract.status};
    });
    res.status(201).json({data});
  });
  router.post('/me/contracts/:id/activate',async(req,res)=>{
    const id=uuid.parse(req.params.id);
    const data=await mutate(req,'contract.manage',async(tx,ctx)=>{
      const c=await tx.contract.findFirst({where:{id,tenantId:ctx.tenantId},include:{room:true}});
      if(!c)return fail(404,'Không tìm thấy hợp đồng.');
      if(c.status!=='pending_activation')return fail(409,'Hợp đồng không ở trạng thái chờ kích hoạt.');
      if(c.room.operationalStatus!=='available')return fail(409,'Phòng đang bảo trì hoặc chưa sẵn sàng.');
      const overlap={status:'active',startsOn:{lt:c.endsOn},endsOn:{gt:c.startsOn}};
      if(await tx.contract.count({where:{roomId:c.roomId,...overlap}})>=c.room.capacity)return fail(409,'Phòng đã đủ sức chứa trong khoảng thời gian này.');
      if(await tx.contract.count({where:{residentId:c.residentId,...overlap}}))return fail(409,'Cư dân đã có hợp đồng trùng thời gian.');
      const updated=await tx.contract.update({where:{id:c.id},data:{status:'active'}});
      await audit(tx,ctx,'contract.activated',c.id);
      return {id:updated.id,status:updated.status};
    });
    res.json({data});
  });
  async function verifyAndLockContractTermination(
    tx: Tx,
    actorMember: { role: string; status: string },
    tenantId: string,
    contract: { id: string; roomId: string; startsOn: Date },
  ) {
    const [outstandingDebt, unbilledSurcharges, moveOutReadings] = await Promise.all([
      getContractOutstandingDebt(tx, actorMember, tenantId, contract.id),
      getContractUnbilledTicketSurcharges(tx, actorMember, tenantId, contract.id),
      getLatestRoomReadings(tx, actorMember, tenantId, contract.roomId, {
        purpose: 'move_out',
        contractId: contract.id,
      }),
    ]);

    if (outstandingDebt.totalOutstandingVnd > 0) {
      return fail(
        409,
        `Hợp đồng còn công nợ hóa đơn chưa thanh toán (${outstandingDebt.totalOutstandingVnd.toLocaleString('vi-VN')} đ). Vui lòng tất toán trước khi chấm dứt.`,
      );
    }
    if (unbilledSurcharges.totalUnbilledSurchargeVnd > 0) {
      return fail(
        409,
        `Hợp đồng còn phụ thu sửa chữa chưa lập hóa đơn (${unbilledSurcharges.totalUnbilledSurchargeVnd.toLocaleString('vi-VN')} đ). Vui lòng lập hóa đơn hoặc xử lý trước khi chấm dứt.`,
      );
    }
    if (contract.startsOn <= day() && (!moveOutReadings.electricity || !moveOutReadings.water)) {
      const missing: string[] = [];
      if (!moveOutReadings.electricity) missing.push('điện');
      if (!moveOutReadings.water) missing.push('nước');
      return fail(
        409,
        `Chưa chốt chỉ số ${missing.join(' và ')} trả phòng (move_out) kèm ảnh cho hợp đồng này.`,
      );
    }

    const readingIdsToLock = [moveOutReadings.electricity?.id, moveOutReadings.water?.id].filter(
      (rid): rid is string => Boolean(rid),
    );
    if (readingIdsToLock.length > 0) {
      await tx.meterReading.updateMany({
        where: { id: { in: readingIdsToLock }, tenantId },
        data: { lockedForBilling: true },
      });
    }

    return moveOutReadings;
  }


  router.patch('/me/contracts/:id/renew',async(req,res)=>{
    const id=uuid.parse(req.params.id);
    const {endsOn}=z.object({endsOn:z.string().regex(/^\d{4}-\d{2}-\d{2}$/)}).strict().parse(req.body);
    const until=new Date(endsOn+'T00:00:00Z');
    if(Number.isNaN(+until)||iso(until)!==endsOn)return fail(422,'Ngày hết hạn không hợp lệ.');
    const data=await mutate(req,'contract.manage',async(tx,ctx)=>{
      const c=await tx.contract.findFirst({where:{id,tenantId:ctx.tenantId,status:'active'},include:{room:true}});
      if(!c)return fail(404,'Không tìm thấy hợp đồng chưa kết thúc.');
      if(until<=c.endsOn||until<=day())return fail(422,'Ngày gia hạn phải sau hạn cũ và ngày hiện tại.');
      if(c.room.operationalStatus!=='available')return fail(409,'Phòng đang không sẵn sàng.');
      const overlap={status:'active',id:{not:id},startsOn:{lt:until},endsOn:{gt:c.endsOn}};
      if(await tx.contract.count({where:{tenantId:ctx.tenantId,residentId:c.residentId,...overlap}}))return fail(409,'Cư dân có hợp đồng trùng thời gian gia hạn.');
      if(await tx.contract.count({where:{tenantId:ctx.tenantId,roomId:c.roomId,...overlap}})>=c.room.capacity)return fail(409,'Phòng không đủ chỗ trong thời gian gia hạn.');
      await tx.contract.update({where:{id},data:{endsOn:until}});
      await audit(tx,ctx,'contract.renewed',id);
      return {id,endsOn:iso(until)};
    });
    res.json({data});
  });
  async function getQuickSettlement(tx:Tx, actorMember:{role:string;status:string}, tenantId:string, c:{id:string;roomId:string;startsOn:Date;depositPaidVnd:Prisma.Decimal|null;requiredDepositVnd:Prisma.Decimal}) {
    const month=day().toISOString().slice(0,7);
    const blocked=(reason:string)=>({eligible:false as const,reason});
    if(c.startsOn>day())return blocked('Hợp đồng chưa bắt đầu.');
    const [invoices,debt,surcharges,latest]=await Promise.all([
      tx.invoice.findMany({where:{tenantId,contractId:c.id,billingPeriod:{code:month},status:{notIn:['void','draft']}},include:{lines:{include:{meterReading:true}}},orderBy:{id:'asc'}}),
      getContractOutstandingDebt(tx,actorMember,tenantId,c.id),
      getContractUnbilledTicketSurcharges(tx,actorMember,tenantId,c.id),
      getLatestRoomReadings(tx,actorMember,tenantId,c.roomId),
    ]);
    if(debt.totalOutstandingVnd>0)return blocked('Hợp đồng còn công nợ chưa thanh toán.');
    if(surcharges.totalUnbilledSurchargeVnd>0)return blocked('Còn phụ thu sửa chữa chưa lập hóa đơn.');
    if(!invoices.length||invoices.some(i=>i.status!=='paid'||Number(i.outstandingVnd)!==0))return blocked('Chưa có hóa đơn tháng này đã thanh toán đầy đủ.');
    const lines=invoices.flatMap(i=>i.lines);
    if(!lines.some(l=>l.kind==='rent'))return blocked('Hóa đơn chưa có tiền phòng.');
    for(const utility of ['electricity','water'] as const){
      const reading=lines.filter(l=>l.kind===utility&&l.meterReading).map(l=>l.meterReading!).sort((a,b)=>b.readAt.getTime()-a.readAt.getTime())[0];
      const newest=latest[utility];
      if(!reading||!reading.lockedForBilling||!newest||newest.currentValue!==Number(reading.currentValue))return blocked('Chưa có đủ chỉ số điện nước đã thanh toán hoặc có chỉ số mới cần xử lý.');
    }
    const sum=(kind:string)=>lines.filter(l=>l.kind===kind).reduce((s,l)=>s+Number(l.amountVnd),0);
    const depositConfirmed=c.depositPaidVnd!==null;
    const refundVnd=Number(c.depositPaidVnd??c.requiredDepositVnd);
    const rentVnd=sum('rent'),electricityVnd=sum('electricity'),waterVnd=sum('water');
    const totalPaidVnd=invoices.reduce((s,i)=>s+Number(i.paidVnd),0);
    const otherVnd=totalPaidVnd-rentVnd-electricityVnd-waterVnd;
    const previewKey=digest(JSON.stringify({month,invoices:invoices.map(i=>[i.id,i.version]),rentVnd,electricityVnd,waterVnd,totalPaidVnd,refundVnd,depositConfirmed,latest}));
    return {eligible:true as const,month,rentVnd,electricityVnd,waterVnd,otherVnd,totalPaidVnd,refundVnd,depositConfirmed,previewKey};
  }
  router.get('/me/contracts/:id/settlement-preview',async(req,res)=>{
    const id=uuid.parse(req.params.id);
    const ctx=await context(req,'contract.manage');
    const c=await db.contract.findFirst({where:{id,tenantId:ctx.tenantId,status:'active'}});
    if(!c)return fail(409,'Hợp đồng đã kết thúc hoặc không tồn tại.');
    res.json({data:await getQuickSettlement(db,ctx.member,ctx.tenantId,c)});
  });
  router.post('/me/contracts/:id/settlement',async(req,res)=>{
    const id=uuid.parse(req.params.id);
    const parsed=z.union([
      z.object({mode:z.literal('paid_invoice'),previewKey:z.string().regex(/^[a-f0-9]{64}$/),confirmed:z.literal(true)}).strict(),
      z.object({depositPaidVnd:z.number().int().min(0).max(9e12),finalChargesVnd:z.number().int().min(0).max(9e12),evidenceCode:z.string().trim().min(2).max(64),note:z.string().trim().min(5).max(500),confirmed:z.literal(true)}).strict(),
    ]).parse(req.body);
    const data=await mutate(req,'contract.manage',async(tx,ctx)=>{
      const c=await tx.contract.findFirst({where:{id,tenantId:ctx.tenantId,status:'active'}});
      if(!c)return fail(409,'Hợp đồng đã kết thúc hoặc không tồn tại.');
      if(c.startsOn>day())return fail(409,'Hợp đồng chưa bắt đầu.');
      let input:{depositPaidVnd:number;finalChargesVnd:number;evidenceCode:string;note:string};
      if('mode' in parsed){
        const preview=await getQuickSettlement(tx,ctx.member,ctx.tenantId,c);
        if(!preview.eligible)return fail(409,preview.reason);
        if(preview.previewKey!==parsed.previewKey)return fail(409,'Dữ liệu đã thay đổi. Vui lòng mở lại quyết toán.');
        input={depositPaidVnd:preview.refundVnd,finalChargesVnd:0,evidenceCode:'QT-'+id,note:'Quyết toán hóa đơn đã thanh toán '+preview.month+'; phòng '+preview.rentVnd+'; điện '+preview.electricityVnd+'; nước '+preview.waterVnd+'; hoàn cọc '+preview.refundVnd+(preview.depositConfirmed?'':' (chủ trọ xác nhận đã nhận cọc theo hợp đồng và đã hoàn cọc).')};
      }else{
        input=parsed;
        if(c.depositPaidVnd!==null&&Number(c.depositPaidVnd)!==input.depositPaidVnd)return fail(422,'Tiền cọc thực nhận không khớp dữ liệu hợp đồng.');
        await verifyAndLockContractTermination(tx,ctx.member,ctx.tenantId,c);
      }
      const refundVnd=Math.max(0,input.depositPaidVnd-input.finalChargesVnd),collectVnd=Math.max(0,input.finalChargesVnd-input.depositPaidVnd);
      const settlement=await tx.contractSettlement.create({data:{tenantId:ctx.tenantId,contractId:id,depositPaidVnd:input.depositPaidVnd,finalChargesVnd:input.finalChargesVnd,refundVnd,collectVnd,evidenceCode:input.evidenceCode,note:input.note,actorId:ctx.user.id}});
      if(c.depositPaidVnd===null&&input.depositPaidVnd>0){
        await tx.cashLedgerEntry.create({data:{tenantId:ctx.tenantId,direction:'in',category:'Tiền cọc hợp đồng',description:'Ghi nhận cọc hợp đồng khi quyết toán '+id,amountVnd:input.depositPaidVnd,actorId:ctx.user.id,actorName:ctx.user.displayName,channelLabel:'Quyết toán trả phòng',evidenceCode:input.evidenceCode,idempotencyKey:'settlement-deposit:'+id}});
      }
      if(refundVnd||collectVnd)await tx.cashLedgerEntry.create({data:{tenantId:ctx.tenantId,direction:refundVnd?'out':'in',category:refundVnd?'Hoàn cọc':'Thu quyết toán',description:'Quyết toán hợp đồng '+id,amountVnd:refundVnd||collectVnd,actorId:ctx.user.id,actorName:ctx.user.displayName,channelLabel:'Quyết toán trả phòng',evidenceCode:input.evidenceCode,idempotencyKey:'settlement:'+id}});
      await tx.contract.update({where:{id},data:{status:'terminated',depositPaidVnd:input.depositPaidVnd}});
      await audit(tx,ctx,'contract.settlement.confirmed',settlement.id);
      return {id:settlement.id,contractId:id,refundVnd,collectVnd};
    });
    res.status(201).json({data});
  });
  router.patch('/me/contracts/:id/terminate',async(req,_res)=>{await context(req,'contract.manage');return fail(409,'Vui lòng hoàn tất quyết toán trả phòng trước khi kết thúc hợp đồng.');});
  // Managers can choose existing residents for a lease without gaining account administration.
  router.get('/me/rooms/resident-options',async(req,res)=>{
    const ctx=await context(req,'room.manage');
    const now=new Date();
    const [rows,activeHolds]=await Promise.all([
      db.resident.findMany({
        where:{tenantId:ctx.tenantId,status:'active',user:{status:'active',memberships:{some:{tenantId:ctx.tenantId,status:'active',role:'resident'}}}},
        include:{
          user:{select:{displayName:true,email:true,phone:true}},
          contracts:{where:{status:'active'},include:{room:{select:{code:true}}},take:1},
          contractParticipants:{where:{leftOn:null,contract:{status:'active'}},include:{contract:{include:{room:{select:{code:true}}}}},take:1},
        },
        orderBy:{user:{displayName:'asc'}},
      }),
      db.roomReservation.findMany({where:{tenantId:ctx.tenantId,status:'active',expiresAt:{gt:now}},select:{residentId:true,phone:true}}),
    ]);
    const heldResidentIds=new Set(activeHolds.map(h=>h.residentId).filter((v):v is string=>Boolean(v)));
    const heldPhones=new Set(activeHolds.map(h=>h.phone.trim()).filter(Boolean));
    res.json({data:rows.map(r=>{
      const roomCode=r.contracts[0]?.room.code??r.contractParticipants[0]?.contract.room.code??null;
      const phone=r.user.phone?.trim()||null;
      const hasActiveReservation=heldResidentIds.has(r.id)||(phone?heldPhones.has(phone):false);
      return {id:r.id,displayName:r.user.displayName,email:r.user.email,phone,status:r.status,roomCode,hasRoom:Boolean(roomCode),hasActiveReservation};
    })});
  });
  router.post('/me/residents',async(req,res)=>{const input=residentInput.parse(req.body);const hashed=await hashPassword(input.password);const data=await mutate(req,'resident.manage',async(tx,ctx)=>{const r=await createResident(tx,ctx.tenantId,input,hashed);await audit(tx,ctx,'resident.created',r.id);return {id:r.id,displayName:r.user.displayName,email:r.user.email,phone:r.user.phone,status:r.status};});res.status(201).json({data});});
  router.patch('/me/residents/:id',async(req,res)=>{
    const id=uuid.parse(req.params.id);const input=z.object({displayName:name.optional(),email:email.optional(),phone:phone.optional(),password:password.optional()}).strict().refine(v=>Object.keys(v).length>0).parse(req.body);const hashed=input.password?await hashPassword(input.password):undefined;
    const data=await mutate(req,'resident.manage',async(tx,ctx)=>{const r=await tx.resident.findFirst({where:{id,tenantId:ctx.tenantId}});if(!r)return fail(404,'Không tìm thấy cư dân.');if(r.status==='archived')return fail(409,'Hồ sơ cư dân đã lưu trữ, không thể chỉnh sửa thông tin.');const user=await tx.user.update({where:{id:r.userId},data:{...(input.displayName?{displayName:input.displayName}:{}),...(input.email?{email:input.email}:{}),...(input.phone!==undefined?{phone:input.phone||null}:{}),...(hashed?{passwordHash:hashed}:{})}});if(hashed)await tx.session.deleteMany({where:{userId:r.userId}});await audit(tx,ctx,'resident.updated',id);return {id,displayName:user.displayName,email:user.email,phone:user.phone,status:r.status};});res.json({data});
  });
  router.delete('/me/residents/:id',async(req,res)=>{const id=uuid.parse(req.params.id);const data=await mutate(req,'resident.manage',async(tx,ctx)=>{const r=await tx.resident.findFirst({where:{id,tenantId:ctx.tenantId}});if(!r)return fail(404,'Không tìm thấy cư dân.');if(r.status==='archived')return fail(409,'Hồ sơ cư dân đã được lưu trữ trước đó.');if(await tx.contract.count({where:{residentId:id,status:'active'}})>0||await tx.contractParticipant.count({where:{tenantId:ctx.tenantId,residentId:id,leftOn:null,contract:{status:'active'}}})>0)return fail(409,'Cư dân đang có hợp đồng hoặc đang ở ghép trong phòng. Hãy gỡ khỏi phòng hoặc kết thúc hợp đồng trước khi lưu trữ.');await tx.resident.update({where:{id},data:{status:'archived'}});await tx.membership.updateMany({where:{tenantId:ctx.tenantId,userId:r.userId},data:{status:'revoked'}});await tx.session.deleteMany({where:{userId:r.userId}});await audit(tx,ctx,'resident.archived',id);return {id,status:'archived'};});res.json({data});});
  router.get('/me/rooms',async(req,res)=>{const ctx=await context(req,'room.manage');await db.roomReservation.updateMany({where:{tenantId:ctx.tenantId,status:'active',expiresAt:{lte:new Date()}},data:{status:'expired'}});const expiredHolds=await db.roomReservation.findMany({where:{tenantId:ctx.tenantId,status:'expired'},select:{roomId:true}});const activeHolds=await db.roomReservation.findMany({where:{tenantId:ctx.tenantId,status:'active',expiresAt:{gt:new Date()}},select:{roomId:true}});const activeRoomIds=new Set(activeHolds.map(x=>x.roomId));const releasable=expiredHolds.map(x=>x.roomId).filter(id=>!activeRoomIds.has(id));if(releasable.length)await db.room.updateMany({where:{tenantId:ctx.tenantId,id:{in:releasable},operationalStatus:'reserved'},data:{operationalStatus:'available'}});if(ctx.member.role==='resident')return fail(403,'Không có quyền xem danh sách phòng.');const rows=await db.room.findMany({where:{tenantId:ctx.tenantId,operationalStatus:{not:'inactive'}},include:{contracts:{where:{status:'active'},include:{resident:{include:{user:true}},participants:{where:{leftOn:null},include:{resident:{include:{user:true}}},orderBy:[{isPrimaryPayer:'desc'},{joinedOn:'asc'}]}},orderBy:{startsOn:'asc'}}},orderBy:[{floor:'asc'},{code:'asc'}]});const todayDate=day();const soonDate=new Date(todayDate.getTime()+30*86400_000);res.json({data:rows.map(r=>{const currentContracts=r.contracts.filter(x=>x.startsOn<=todayDate);const c=currentContracts[0];const seenResidentIds=new Set<string>();const currentTenants:{participantId:string|null;residentId:string;contractId:string;displayName:string;isPrimaryPayer:boolean;joinedOn:string;startsOn:string;endsOn:string;rentAmountVnd:string}[]=[];for(const contract of currentContracts){const members=contract.participants.length>0?contract.participants.map(p=>({participantId:p.id,residentId:p.residentId,displayName:p.resident.user.displayName,isPrimaryPayer:p.isPrimaryPayer,joinedOn:iso(p.joinedOn)!})):[{participantId:null,residentId:contract.resident.id,displayName:contract.resident.user.displayName,isPrimaryPayer:true,joinedOn:iso(contract.startsOn)!}];for(const member of members){if(seenResidentIds.has(member.residentId))continue;seenResidentIds.add(member.residentId);currentTenants.push({participantId:member.participantId,residentId:member.residentId,contractId:contract.id,displayName:member.displayName,isPrimaryPayer:member.isPrimaryPayer,joinedOn:member.joinedOn,startsOn:iso(contract.startsOn)!,endsOn:iso(contract.endsOn)!,rentAmountVnd:contract.rentAmountVnd.toString()});}}const occupants=currentTenants.length;const isContractOverdue=currentContracts.some(x=>x.endsOn<=todayDate);const isExpiringSoon=!isContractOverdue&&currentContracts.some(x=>x.endsOn>todayDate&&x.endsOn<=soonDate);const derivedStatus=r.operationalStatus==='unconfigured'?'unconfigured':r.operationalStatus==='maintenance'?'maintenance':r.operationalStatus==='reserved'?'reserved':occupants>=r.capacity?'full':'available';return {id:r.id,code:r.code,displayName:r.code,floor:r.floor,roomType:r.roomType,areaSqm:r.areaSqm?.toString()??null,capacity:r.capacity,rentAmountVnd:r.rentAmountVnd.toString(),requiredDepositVnd:r.requiredDepositVnd.toString(),occupants,hasUpcomingContract:r.contracts.some(x=>x.startsOn>todayDate),isContractOverdue,isExpiringSoon,operationalStatus:r.operationalStatus,createdAt:iso(r.createdAt),tenantName:currentTenants[0]?.displayName??null,tenantNames:currentTenants.map(tenant=>tenant.displayName),currentTenants,contractId:c?.id??null,registeredAt:iso(c?.startsOn),expiresAt:iso(c?.endsOn),status:derivedStatus};})});});
  router.post('/me/rooms',async(req,res)=>{const input=roomInput.parse(req.body);const data=await mutate(req,'room.manage',async(tx,ctx)=>{const r=await tx.room.create({data:{...input,areaSqm:input.areaSqm??null,operationalStatus:input.operationalStatus??'available',tenantId:ctx.tenantId}});await audit(tx,ctx,'room.created',r.id);return r;});res.status(201).json({data});});
  router.patch('/me/rooms/:id',async(req,res)=>{const id=uuid.parse(req.params.id);const {operationalStatus,...roomFields}=roomInput.parse(req.body);const data=await mutate(req,'room.manage',async(tx,ctx)=>{const room=await tx.room.findFirst({where:{id,tenantId:ctx.tenantId,operationalStatus:{not:'inactive'}}});if(!room)return fail(404,'Không tìm thấy phòng.');if(roomFields.code!==room.code||roomFields.floor!==room.floor)return fail(422,'Mã phòng và tầng không thể thay đổi.');if(room.operationalStatus==='unconfigured'&&(!['Bình thường','VIP'].includes(roomFields.roomType)||roomFields.areaSqm==null||!operationalStatus))return fail(422,'Vui lòng nhập đầy đủ thông tin phòng và chọn loại Bình thường hoặc VIP.');const activeContracts=await tx.contract.findMany({where:{roomId:id,...currentLease()},include:{participants:{where:{leftOn:null},select:{id:true}}}});const occupants=activeContracts.reduce((sum,c)=>sum+Math.max(1,c.participants.length),0);if(roomFields.capacity<occupants)return fail(409,`Sức chứa không thể thấp hơn ${occupants} người đang ở.`);if(operationalStatus==='maintenance'&&(occupants>0||room.operationalStatus==='reserved'))return fail(409,'Không thể chuyển sang bảo trì khi phòng đang có khách ở hoặc đang giữ chỗ.');const updated=await tx.room.update({where:{id},data:{...roomFields,areaSqm:roomFields.areaSqm??null,...(operationalStatus?{operationalStatus}:{})}});await audit(tx,ctx,'room.updated',id);return updated;});res.json({data});});
  router.delete('/me/rooms/:id',async(req,res)=>{const id=uuid.parse(req.params.id);const data=await mutate(req,'room.manage',async(tx,ctx)=>{const room=await tx.room.findFirst({where:{id,tenantId:ctx.tenantId,operationalStatus:{not:'inactive'}}});if(!room)return fail(404,'Không tìm thấy phòng.');if(room.operationalStatus==='reserved')return fail(409,'Phòng đang được giữ chỗ.');if(await tx.contract.count({where:{roomId:id,status:'active'}}))return fail(409,'Phòng còn hợp đồng đang có hiệu lực hoặc sắp bắt đầu. Hãy kết thúc hợp đồng trước khi xóa phòng.');await tx.room.update({where:{id},data:{operationalStatus:'inactive'}});await audit(tx,ctx,'room.archived',id);return {id,status:'inactive'};});res.json({data});});
  for(const mode of ['residents','renters'] as const)router.post('/me/rooms/:id/'+mode,async(req,res)=>{
    const id=uuid.parse(req.params.id);const input=mode==='residents'?leaseInput.parse(req.body):newRenterInput.parse(req.body);const hashed='password'in input?await hashPassword(input.password):null;
    const data=await mutate(req,'room.manage',async(tx,ctx)=>{
      const room=await tx.room.findFirst({where:{id,tenantId:ctx.tenantId}});if(!room)return fail(404,'Không tìm thấy phòng.');if(room.operationalStatus!=='available')return fail(409,'Phòng không sẵn sàng cho thuê.');
      const startsOn=new Date(input.startsOn+'T00:00:00Z'),endsOn=new Date(input.endsOn+'T00:00:00Z');
      if(await tx.contract.count({where:{tenantId:ctx.tenantId,roomId:id,status:'active',endsOn:{lte:day()}}}))return fail(409,'Phòng còn hợp đồng quá hạn chưa quyết toán.');
      const overlap={status:'active',startsOn:{lt:endsOn},endsOn:{gt:startsOn}};
      if(await tx.contract.count({where:{roomId:id,...overlap}})>=room.capacity)return fail(409,'Phòng đã đủ sức chứa trong khoảng thời gian này.');
      const resident='residentId'in input?await tx.resident.findFirst({where:{id:input.residentId,tenantId:ctx.tenantId,status:'active',user:{memberships:{some:{tenantId:ctx.tenantId,status:'active',role:'resident'}}}},include:{user:true}}):await createResident(tx,ctx.tenantId,input,hashed!);
      if(!resident)return fail(404,'Không tìm thấy cư dân đang hoạt động.');if(await tx.contract.count({where:{residentId:resident.id,...overlap}}))return fail(409,'Cư dân đã có hợp đồng trùng thời gian ở phòng khác.');
      const initialStatus=isAdminRole(ctx.member.role)?'active':'pending_activation';
      const c=await tx.contract.create({data:{tenantId:ctx.tenantId,roomId:id,residentId:resident.id,startsOn,endsOn,rentAmountVnd:room.rentAmountVnd,requiredDepositVnd:room.requiredDepositVnd,status:initialStatus}});await audit(tx,ctx,'room.resident.assigned',c.id);return {roomId:id,residentId:resident.id,contractId:c.id,status:c.status,tenantName:resident.user.displayName,rentAmountVnd:room.rentAmountVnd.toString(),requiredDepositVnd:room.requiredDepositVnd.toString()};
    });res.status(201).json({data});
  });
  router.post('/me/rooms/:id/terminate',async(req,_res)=>{await context(req,'contract.manage');return fail(409,'Vui lòng quyết toán hợp đồng tại trang Hợp đồng.');});
  router.get('/me/residents/dashboard',async(req,res)=>{
    const ctx=await context(req);
    const r=await db.resident.findFirst({
      where:{tenantId:ctx.tenantId,userId:ctx.user.id},
      include:{
        contracts:{where:{status:'active'},include:{room:{include:{contracts:{where:{status:'active'},include:{resident:{include:{user:true}},participants:{where:{leftOn:null},include:{resident:{include:{user:true}}},orderBy:[{isPrimaryPayer:'desc'},{joinedOn:'asc'}]}},orderBy:{startsOn:'asc'}}}}},orderBy:{startsOn:'desc'}},
        contractParticipants:{where:{leftOn:null,contract:{status:'active'}},include:{contract:{include:{room:{include:{contracts:{where:{status:'active'},include:{resident:{include:{user:true}},participants:{where:{leftOn:null},include:{resident:{include:{user:true}}},orderBy:[{isPrimaryPayer:'desc'},{joinedOn:'asc'}]}},orderBy:{startsOn:'asc'}}}}}}},orderBy:{joinedOn:'desc'}},
      },
    });
    if(!r)return fail(404,'Chưa có hồ sơ cư dân.');
    const todayDate=day();
    const allContracts=[...r.contracts,...r.contractParticipants.map(p=>p.contract)];
    const c=allContracts.find(contract=>contract.startsOn<=todayDate)??allContracts[0];
    const roomMemberNames:string[]=[];
    if(c){
      const seen=new Set<string>();
      for(const rc of c.room.contracts.filter(contract=>contract.startsOn<c.endsOn&&contract.endsOn>c.startsOn)){
        const members=rc.participants.length>0?rc.participants.map(p=>({id:p.residentId,name:p.resident.user.displayName})):[{id:rc.resident.id,name:rc.resident.user.displayName}];
        for(const m of members){if(seen.has(m.id))continue;seen.add(m.id);roomMemberNames.push(m.name);}
      }
    }
    res.json({data:{
      residentName:ctx.user.displayName,residentStatus:r.status,hasCurrentContract:!!c,
      ...(c?{
        isContractOverdue:c.endsOn<=todayDate,
        facilityName:ctx.member.tenant.name,facilityAddress:ctx.member.tenant.address,
        billingCloseDay:ctx.member.tenant.billingCloseDay,dueDays:ctx.member.tenant.dueDays,
        roomCode:c.room.code,floorName:'Tầng '+c.room.floor,
        roomType:c.room.roomType,areaSqm:c.room.areaSqm?.toString()??null,capacity:c.room.capacity,
        occupantCount:roomMemberNames.length,
        tenantNames:roomMemberNames,
        contractNumber:'HD-'+c.id.slice(0,8).toUpperCase(),startsOn:iso(c.startsOn),endsOn:iso(c.endsOn),
        rentAmountVnd:c.rentAmountVnd.toString(),requiredDepositVnd:c.requiredDepositVnd.toString(),
        depositPaidVnd:c.depositPaidVnd?.toString()??null,contractStatus:c.status,
      }:{}),
    }});
  });
  const portalCtx = createPortalContext(db);
  router.use(createFilesRouter(portalCtx));
  router.use(createPricingRouter(portalCtx));
  router.use(createUtilitiesRouter(portalCtx));
  router.use(createBillingRouter(portalCtx));
  router.use(createPaymentsRouter(portalCtx));
  router.use(createDebtsRouter(portalCtx));
  router.use(createCashLedgerRouter(portalCtx));
  router.use(createReportsRouter(portalCtx));
  router.use(createTicketsRouter(portalCtx));
  router.use(createCommunicationsRouter(portalCtx));
  router.use(createAdminNotificationsRouter(portalCtx));
  router.use(createSettingsRouter(portalCtx));
  router.use(createComplianceRouter(portalCtx, { secret: options.secret }));
  router.use(createOutboxRouter(portalCtx, options.sendMail, options.secret));

  app.use((_req,res)=>res.status(404).json({detail:'Không tìm thấy tài nguyên.'}));
  const errorHandler:ErrorRequestHandler=(error,_req,res,_next)=>{
    if(error instanceof z.ZodError){res.status(422).json({detail:error.issues[0]?.message??'Dữ liệu không hợp lệ.',errors:error.issues.map(i=>({field:i.path.join('.'),message:i.message}))});return;}
    if(error instanceof Problem){res.status(error.status).json({detail:error.message});return;}
    if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==='P2002'){res.status(409).json({detail:'Email, số điện thoại, CCCD hoặc mã phòng đã tồn tại.'});return;}
    if(error instanceof Prisma.PrismaClientKnownRequestError&&['P2034','P2028'].includes(error.code)){res.status(409).json({detail:'Dữ liệu đang được cập nhật. Vui lòng thử lại.'});return;}
    if(error instanceof SyntaxError){res.status(400).json({detail:'Nội dung JSON không hợp lệ.'});return;}
    console.error('API request failed:',error instanceof Error?error.name:'unknown');res.status(500).json({detail:'Không thể xử lý yêu cầu. Vui lòng thử lại.'});
  };app.use(errorHandler);return app;
}
