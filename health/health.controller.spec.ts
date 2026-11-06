import { Test, TestingModule } from '@nestjs/testing';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  let controller: HealthController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
    }).compile();

    controller = module.get<HealthController>(HealthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getLive', () => {
    it('should return ok live status', () => {
      const result = controller.getLive();
      expect(result.status).toBe('ok');
      expect(result.service).toBe('api');
      expect(result.timestamp).toBeDefined();
    });
  });

  describe('getReady', () => {
    it('should return ok readiness status', () => {
      const result = controller.getReady();
      expect(result.status).toBe('ok');
      expect(result.service).toBe('api');
      expect(result.checks).toBeDefined();
    });
  });
});
