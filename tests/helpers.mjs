import {PGlite} from '@electric-sql/pglite';
import {SMTPServer} from 'smtp-server';
import nodemailer from 'nodemailer';
import {randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {citext} from '@electric-sql/pglite/contrib/citext';
import {migrate} from '../apps/api/dist/src/database.js';
import {createApp} from '../apps/api/dist/src/app.js';
import {MailWorker} from '../apps/api/dist/src/mail.js';
export async function fixture(port=0,beforeMigrate){
  const pg=new PGlite({extensions:{citext}});
  await pg.exec(await readFile(new URL('./fixtures/business-identity.sql',import.meta.url),'utf8'));
  // Exercise the authoritative discovery policy before starting auth runtime.
  await pg.exec(await readFile(new URL('../database/migrations/0003_membership_identity_discovery.sql',import.meta.url),'utf8'));
  // pg accepts migration batches without parameters; PGlite uses exec for that protocol.
  const queryable=client=>({query:async(sql,params)=>params?client.query(sql,params):(await client.exec(sql)).at(-1)});
  const db={...queryable(pg),transaction:fn=>pg.transaction(tx=>fn(queryable(tx))),close:()=>pg.close()};
  try{if(beforeMigrate)await beforeMigrate(db);await migrate(db);}
  catch(error){await pg.close();throw error;}
  await db.query(`CREATE ROLE hkdn_fixture_app NOSUPERUSER NOBYPASSRLS;
    GRANT USAGE ON SCHEMA public,app,hkdn_auth TO hkdn_fixture_app;
    GRANT SELECT,INSERT,UPDATE,DELETE ON ALL TABLES IN SCHEMA hkdn_auth TO hkdn_fixture_app;
    GRANT SELECT,INSERT,UPDATE,DELETE ON public.users,public.tenant_memberships,public.facilities TO hkdn_fixture_app;
    GRANT SELECT ON public.tenants,public.roles TO hkdn_fixture_app;`);
  // Every runtime statement uses a genuine non-owner, non-bypass role. Admin db
  // is retained only for fixture setup/assertions; SET LOCAL ROLE resets on exit.
  const restrictedDb={transaction:fn=>db.transaction(async tx=>{
    await tx.query('SET LOCAL ROLE hkdn_fixture_app');return fn(tx);
  }),close:()=>pg.close()};
  restrictedDb.query=(sql,params)=>restrictedDb.transaction(tx=>tx.query(sql,params));
  const messages=[];const smtpServer=new SMTPServer({authOptional:true,disabledCommands:['STARTTLS','AUTH'],onData(stream,session,done){let value='';stream.on('data',c=>value+=c);stream.on('end',()=>{messages.push(value);done();});},logger:false});
  await new Promise(r=>smtpServer.listen(0,'127.0.0.1',r));const smtpPort=smtpServer.server.address().port;
  const settings={NODE_ENV:'test',PORT:port,DATABASE_URL:'test',WEB_ORIGIN:'http://localhost:3000',JWT_SECRET:randomBytes(32).toString('hex'),OTP_SECRET:randomBytes(32).toString('hex'),MAIL_ENCRYPTION_KEY:randomBytes(32).toString('hex'),COOKIE_SECURE:'false',SMTP_HOST:'127.0.0.1',SMTP_PORT:smtpPort,SMTP_SECURE:'false',SMTP_USER:'',SMTP_PASS:'',MAIL_FROM_NAME:'HKDN',OTP_TTL_SECONDS:600};
  const {app,auth}=await createApp(restrictedDb,settings);await app.listen(port,'127.0.0.1');
  const origin=`http://127.0.0.1:${app.getHttpServer().address().port}`;
  const transport=nodemailer.createTransport({host:'127.0.0.1',port:smtpPort,secure:false,ignoreTLS:true});
  const worker=new MailWorker(restrictedDb,settings,transport);
  return {db,restrictedDb,settings,app,auth,worker,messages,origin,async close(){await worker.stop();await app.close();await new Promise(r=>smtpServer.close(r));await pg.close();}};
}
