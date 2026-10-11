import { Controller, Get } from '@nestjs/common';

@Controller('health')
export class HealthController {
  @Get('live')
  getLive() {
    return {
      status: 'ok',
      service: 'worker',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('ready')
  getReady() {
    return {
      status: 'ok',
      service: 'worker',
      timestamp: new Date().toISOString(),
      checks: {
        queue: 'ready',
      },
    };
  }
}
