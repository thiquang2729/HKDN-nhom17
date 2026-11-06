import { config as dotenv } from 'dotenv';
import { resolve, basename, dirname } from 'node:path';
import { z } from 'zod';
const root = resolve(__dirname, basename(dirname(__dirname)) === 'dist' ? '../../../..' : '../../..');
dotenv({ path: resolve(root, '.env'), quiet: true });
const envSchema = z.object({
  NODE_ENV: z.enum(['development','test','production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().min(1), WEB_ORIGIN: z.string().url().default('http://localhost:3002'),
  JWT_SECRET: z.string().min(48), OTP_SECRET: z.string().min(48), MAIL_ENCRYPTION_KEY: z.string().regex(/^[a-f0-9]{64}$/),
  COOKIE_SECURE: z.enum(['true','false']).default('false'),
  SMTP_HOST: z.string().default('smtp.gmail.com'), SMTP_PORT: z.coerce.number().default(465),
  SMTP_SECURE: z.enum(['true','false']).default('true'), SMTP_USER: z.string().default(''), SMTP_PASS: z.string().default(''),
  MAIL_FROM_NAME: z.string().default('HKDN'), OTP_TTL_SECONDS: z.coerce.number().pipe(z.literal(600)).default(600),
});
export type Settings = z.infer<typeof envSchema>;
export function readSettings(): Settings {
  const result=envSchema.safeParse(process.env);
  if(!result.success) throw new Error('Cấu hình chưa hợp lệ: '+result.error.issues.map(x=>x.path.join('.')).join(', ')+'. Chạy npm run setup và kiểm tra .env.');
  if(result.data.NODE_ENV==='production' && result.data.WEB_ORIGIN.startsWith('https:') && result.data.COOKIE_SECURE!=='true') throw new Error('HTTPS yêu cầu COOKIE_SECURE=true.');
  return result.data;
}
