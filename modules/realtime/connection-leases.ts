import { Injectable, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
@Injectable()
export class ConnectionLeases implements OnModuleDestroy {
  private readonly redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379', { lazyConnect: true, maxRetriesPerRequest: 1, connectTimeout: 2000, commandTimeout: 3000 });
  constructor() { this.redis.on('error', () => undefined); }
  private key(userId: string): string { return `hkdn:realtime:connections:${userId}`; }
  async acquire(userId: string, connectionId: string): Promise<boolean> {
    const result = await this.redis.eval(`
      local now = redis.call('TIME'); local ms = now[1] * 1000 + math.floor(now[2] / 1000)
      redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', ms)
      if redis.call('ZCARD', KEYS[1]) >= 3 then return 0 end
      redis.call('ZADD', KEYS[1], ms + 60000, ARGV[1]); redis.call('PEXPIRE', KEYS[1], 60000); return 1
    `, 1, this.key(userId), connectionId);
    return result === 1;
  }
  async renew(userId: string, connectionId: string): Promise<boolean> {
    const result = await this.redis.eval(`
      local now = redis.call('TIME'); local ms = now[1] * 1000 + math.floor(now[2] / 1000)
      local expiry = redis.call('ZSCORE', KEYS[1], ARGV[1])
      if not expiry or tonumber(expiry) <= ms then return 0 end
      redis.call('ZADD', KEYS[1], 'XX', ms + 60000, ARGV[1]); redis.call('PEXPIRE', KEYS[1], 60000); return 1
    `, 1, this.key(userId), connectionId);
    return result === 1;
  }
  async release(userId: string, connectionId: string): Promise<void> { await this.redis.zrem(this.key(userId), connectionId); }
  async onModuleDestroy(): Promise<void> { this.redis.disconnect(); }
}
