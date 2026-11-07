import { readSettings } from './config';
import { PostgresDatabase, migrate } from './database';
import { createApp } from './app';
import { MailWorker } from './mail';

async function bootstrap() {
  const settings = readSettings();
  const db = new PostgresDatabase(settings.DATABASE_URL);
  let closed = false;
  const closeDatabase = async () => {
    if (closed) return;
    closed = true;
    await db.close();
  };
  try {
    await migrate(db);
    const { app, auth } = await createApp(db, settings);
    const worker = new MailWorker(db, settings);
    const cleanup = setInterval(() => {
      void auth.cleanup().catch(() => console.error('cleanup_failed'));
    }, 3600000);
    cleanup.unref();
    let stopping = false;
    const stop = async () => {
      if (stopping) return;
      stopping = true;
      clearInterval(cleanup);
      await worker.stop();
      await app.close();
      await closeDatabase();
    };
    process.on('SIGINT', () => void stop());
    process.on('SIGTERM', () => void stop());
    try {
      await app.listen(settings.PORT, '0.0.0.0');
      worker.start();
    } catch (error) {
      await stop();
      throw error;
    }
    console.log(`API server is running on http://localhost:${settings.PORT}`);
    if (!settings.SMTP_USER || !settings.SMTP_PASS) {
      console.warn('SMTP chưa cấu hình: điền SMTP_USER và SMTP_PASS trong .env.');
    }
  } catch (error) {
    await closeDatabase();
    throw error;
  }
}

bootstrap().catch((error: unknown) => {
  const detail = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  console.error('Không khởi động được API. Chi tiết:', detail);
  process.exitCode = 1;
});
