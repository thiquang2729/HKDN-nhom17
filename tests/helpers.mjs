import {PGlite} from '@electric-sql/pglite';
import {SMTPServer} from 'smtp-server';
import nodemailer from 'nodemailer';
import {randomBytes} from 'node:crypto';
import {migration} from '../apps/api/dist/src/database.js';
import {createApp} from '../apps/api/dist/src/app.js';
import {MailWorker} from '../apps/api/dist/src/mail.js';
export async function fixture(port=0){
  const pg=new PGlite();await pg.exec(migration);
  const db={query:(sql,params)=>pg.query(sql,params),transaction:fn=>pg.transaction(tx=>fn({query:(sql,params)=>tx.query(sql,params)})),close:()=>pg.close()};
  const messages=[];const smtpServer=new SMTPServer({authOptional:true,disabledCommands:['STARTTLS','AUTH'],onData(stream,session,done){let value='';stream.on('data',c=>value+=c);stream.on('end',()=>{messages.push(value);done();});},logger:false});
  await new Promise(r=>smtpServer.listen(0,'127.0.0.1',r));const smtpPort=smtpServer.server.address().port;
  const settings={NODE_ENV:'test',PORT:port,DATABASE_URL:'test',WEB_ORIGIN:'http://localhost:3000',JWT_SECRET:randomBytes(32).toString('hex'),OTP_SECRET:randomBytes(32).toString('hex'),MAIL_ENCRYPTION_KEY:randomBytes(32).toString('hex'),COOKIE_SECURE:'false',SMTP_HOST:'127.0.0.1',SMTP_PORT:smtpPort,SMTP_SECURE:'false',SMTP_USER:'',SMTP_PASS:'',MAIL_FROM_NAME:'HKDN',OTP_TTL_SECONDS:600};
  const {app,auth}=await createApp(db,settings);await app.listen(port,'127.0.0.1');
  const origin=`http://127.0.0.1:${app.getHttpServer().address().port}`;
  const transport=nodemailer.createTransport({host:'127.0.0.1',port:smtpPort,secure:false,ignoreTLS:true});
  const worker=new MailWorker(db,settings,transport);
  return {db,settings,app,auth,worker,messages,origin,async close(){await worker.stop();await app.close();await new Promise(r=>smtpServer.close(r));await pg.close();}};
}
