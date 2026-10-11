import { readSettings } from './config';
import { PostgresDatabase,migrate } from './database';
import { createApp } from './app';
import { MailWorker } from './mail';
async function main(){const settings=readSettings(),db=new PostgresDatabase(settings.DATABASE_URL);await migrate(db);
  const {app,auth}=await createApp(db,settings);const worker=new MailWorker(db,settings);worker.start();
  const cleanup=setInterval(()=>void auth.cleanup().catch(()=>console.error('cleanup_failed')),3600000);cleanup.unref();
  let stopping=false;const stop=async()=>{if(stopping)return;stopping=true;clearInterval(cleanup);await worker.stop();await app.close();await db.close();};
  process.on('SIGINT',()=>void stop());process.on('SIGTERM',()=>void stop());
  await app.listen(settings.PORT,'0.0.0.0');
  if(!settings.SMTP_USER||!settings.SMTP_PASS)console.warn('Gmail SMTP chưa cấu hình: điền SMTP_USER và SMTP_PASS trong .env rồi khởi động lại.');
}
main().catch(()=>{console.error('Không khởi động được API. Kiểm tra .env, DATABASE_URL và PostgreSQL.');process.exitCode=1;});
