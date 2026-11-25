import { PrismaClient } from '@prisma/client';
import nodemailer from 'nodemailer';
import { z } from 'zod';
import { createPortalApp } from './app.js';
import { seedDevelopmentOwners } from './dev-seed.js';
import { startOutboxWorker } from '../modules/outbox/index.js';
const env=z.object({NODE_ENV:z.enum(['development','test','production']).default('development'),PORT:z.coerce.number().int().min(1).max(65535).default(3001),WEB_ORIGIN:z.string().url().default('http://localhost:5173'),DATABASE_URL:z.string().startsWith('mysql://'),APP_SECRET:z.string().min(64),MAIL_TRANSPORT:z.enum(['local','smtp']).default('local'),SMTP_HOST:z.string().optional(),SMTP_PORT:z.coerce.number().int().min(1).max(65535).default(587),SMTP_SECURE:z.enum(['true','false']).default('false').transform(value=>value==='true'),SMTP_USER:z.string().optional(),SMTP_PASS:z.string().optional(),MAIL_FROM:z.string().default('HKDN <no-reply@hkdn.local>')}).parse(process.env);
if(env.NODE_ENV==='production'&&(env.MAIL_TRANSPORT!=='smtp'||!env.SMTP_HOST||!env.WEB_ORIGIN.startsWith('https://')))throw new Error('Production requires SMTP and HTTPS WEB_ORIGIN.');
if(env.MAIL_TRANSPORT==='smtp'&&(!env.SMTP_HOST||!env.SMTP_USER||!env.SMTP_PASS))throw new Error('SMTP_HOST, SMTP_USER, and SMTP_PASS are required when MAIL_TRANSPORT=smtp.');
const db=new PrismaClient();
const transport=env.MAIL_TRANSPORT==='smtp'?nodemailer.createTransport({host:env.SMTP_HOST!,port:env.SMTP_PORT,secure:env.SMTP_SECURE,auth:{user:env.SMTP_USER!,pass:env.SMTP_PASS!}}):null;
const app=createPortalApp(db,{origin:env.WEB_ORIGIN,development:env.NODE_ENV==='development',secret:env.APP_SECRET,secureCookies:env.NODE_ENV==='production',localMail:env.MAIL_TRANSPORT==='local',sendCode:async(to,code)=>{if(transport)await transport.sendMail({from:env.MAIL_FROM,to,subject:'Mã xác minh tài khoản HKDN',text:`Mã xác minh của bạn: ${code}. Mã có hiệu lực trong 10 phút. Không chia sẻ mã với người khác.`});}});
await db.$connect();
if(env.NODE_ENV==='development')await seedDevelopmentOwners(db);
const outboxWorker=startOutboxWorker(db,{intervalMs:5000,sendMail:async({to,subject,text})=>{if(transport)await transport.sendMail({from:env.MAIL_FROM,to,subject,text});}});
const server=app.listen(env.PORT,process.env.HOST||'127.0.0.1',()=>console.log(`HKDN API http://localhost:${env.PORT} — MySQL; mail: ${env.MAIL_TRANSPORT}; outbox: active`));
let stopping=false;
function shutdown(){if(stopping)return;stopping=true;void outboxWorker.stop().finally(()=>{server.close(()=>{void db.$disconnect().finally(()=>process.exit(0));});});setTimeout(()=>process.exit(1),10000).unref();}
process.on('SIGTERM',shutdown);process.on('SIGINT',shutdown);
