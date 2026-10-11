import { NestFactory } from '@nestjs/core';
import { WorkerModule } from './worker.module';

async function bootstrap() {
  const app = await NestFactory.create(WorkerModule);
  app.enableShutdownHooks();

  const port = process.env.WORKER_PORT ? parseInt(process.env.WORKER_PORT, 10) : 4001;
  await app.listen(port);
  console.log(`Worker service is running on http://localhost:${port}`);
}

bootstrap();
