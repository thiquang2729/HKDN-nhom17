import 'reflect-metadata';
import { Controller, Get, Post, Delete, Body, Req, Res, Inject, Module, HttpCode } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Request,Response,NextFunction } from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { z } from 'zod';
import { AuthService } from './auth.service';
import { Database } from './database';
import { Settings } from './config';
import { ProblemFilter } from './errors';
import { AppModule as BaseAppModule } from './app.module';
import { IdentityModule } from './modules/identity';
import { TenantContextController, TenantMembersController } from './modules/identity/tenant-members.controller';
import { RoomsController } from './modules/rooms/rooms.controller';
import { ResidentsController } from './modules/residents/residents.controller';
const email=z.string().trim().toLowerCase().email('Email không hợp lệ.').max(254);
const registration=z.object({displayName:z.string().trim().min(2,'Nhập họ tên từ 2 ký tự.').max(120),organizationName:z.string().trim().min(2,'Nhập tên tòa nhà hoặc tổ chức.').max(160),facilityAddress:z.string().trim().min(5,'Nhập địa chỉ tòa nhà.').max(500),email,password:z.string().min(12,'Mật khẩu cần ít nhất 12 ký tự.').max(128)}).strict();
const contact=z.object({contact:email,channel:z.literal('email').optional()}).strict();
const verification=z.object({contact:email,code:z.string().regex(/^\d{6}$/,'Nhập đúng 6 chữ số.')}).strict();
@Controller()
class AuthController{
  constructor(@Inject('AUTH') private auth:AuthService){}
  private cookie(res:Response,name:string,value:string,seconds:number,path='/api/v1'){
    res.cookie(name,value,{httpOnly:true,secure:this.auth.settings.COOKIE_SECURE==='true',sameSite:'lax',path,maxAge:seconds*1000});
  }
  private sessions(res:Response,result:{access:string;refresh:string;user:unknown}){this.cookie(res,'hkdn_access',result.access,900);this.cookie(res,'hkdn_refresh',result.refresh,30*86400,'/api/v1/auth');return {data:result.user};}
  @Post('auth/registrations')@HttpCode(202)
  async register(@Body()body:unknown,@Req()req:Request,@Res({passthrough:true})res:Response){const input=registration.parse(body);const context=await this.auth.register(input,req.ip||'unknown');this.cookie(res,'hkdn_registration',context,86400,'/api/v1/auth');return {message:'Nếu thông tin đủ điều kiện, mã xác minh sẽ được gửi đến email của bạn.',retryAfter:60};}
  @Post('auth/contact-verification-challenges')@HttpCode(202)
  async resend(@Body()body:unknown,@Req()req:Request){const input=contact.parse(body);await this.auth.resend(input.contact,req.cookies.hkdn_registration||'',req.ip||'unknown');return {message:'Nếu thông tin đủ điều kiện, mã mới sẽ được gửi đến email của bạn.',retryAfter:60};}
  @Get('auth/verification-delivery')async delivery(@Req()req:Request){return {status:await this.auth.delivery(req.cookies.hkdn_registration||'')};}
  @Post('auth/contact-verifications')@HttpCode(204)
  async verify(@Body()body:unknown,@Req()req:Request,@Res({passthrough:true})res:Response){const input=verification.parse(body);await this.auth.verify(input.contact,input.code,req.cookies.hkdn_registration||'',req.ip||'unknown');this.cookie(res,'hkdn_registration','',0,'/api/v1/auth');}
  @Post('auth/sessions')@HttpCode(200)
  async login(@Body()body:unknown,@Req()req:Request,@Res({passthrough:true})res:Response){const input=z.object({login:email,password:z.string().min(1).max(128)}).strict().parse(body);return this.sessions(res,await this.auth.login(input.login,input.password,req.ip||'unknown'));}
  @Post('auth/tokens')@HttpCode(200)
  async rotate(@Req()req:Request,@Res({passthrough:true})res:Response){return this.sessions(res,await this.auth.rotate(req.cookies.hkdn_refresh||''));}
  @Delete('auth/sessions')@HttpCode(204)
  async logout(@Req()req:Request,@Res({passthrough:true})res:Response){await this.auth.logout(req.cookies.hkdn_refresh||'');this.cookie(res,'hkdn_access','',0);this.cookie(res,'hkdn_refresh','',0,'/api/v1/auth');}
  @Get('me')async me(@Req()req:Request){const token=req.cookies.hkdn_access||req.headers.authorization?.replace(/^Bearer /,'')||'';return {data:await this.auth.me(token)};}
  @Get('me/tenant-memberships')async memberships(@Req()req:Request){const {data}=await this.me(req);return {data:data.memberships,page:{hasMore:false,nextCursor:null}};}
}
export async function createApp(db:Database,settings:Settings){
  const auth=new AuthService(db,settings);
  @Module({imports:[BaseAppModule,IdentityModule.register(auth)],controllers:[AuthController,TenantContextController,TenantMembersController,RoomsController,ResidentsController]})class AppModule{}
  const app=await NestFactory.create(AppModule,{logger:settings.NODE_ENV==='test'?false:['error','warn','log'],bodyParser:true});
  app.use(helmet());app.use(cookieParser());
  app.enableCors({origin:settings.WEB_ORIGIN,credentials:true,methods:['GET','POST','PATCH','DELETE','OPTIONS'],allowedHeaders:['Content-Type','Authorization','X-Tenant-Id','X-Request-Id'],exposedHeaders:['Retry-After','X-Request-Id']});
  app.use((req:Request,res:Response,next:NextFunction)=>{
    res.setHeader('Cache-Control','no-store');
    if(['POST','DELETE','PATCH','PUT'].includes(req.method)&&req.headers.origin!==settings.WEB_ORIGIN){res.status(403).type('application/problem+json').json({type:'urn:hkdn:problem:origin-denied',status:403,title:'origin-denied',detail:'Nguồn yêu cầu không được phép.'});return;}next();
  });
  app.setGlobalPrefix('api/v1', {exclude:['health/live','health/ready']});app.useGlobalFilters(new ProblemFilter());
  return {app,auth};
}
