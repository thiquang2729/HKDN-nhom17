import { createCipheriv, createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
const derive = promisify(scrypt);
export const digest = (value: string) => createHash('sha256').update(value).digest('hex');
export const token = () => randomBytes(32).toString('hex');
export async function hashPassword(value: string) {
  const salt = randomBytes(16).toString('hex');
  const hash = await derive(value, salt, 64) as Buffer;
  return `scrypt:${salt}:${hash.toString('hex')}`;
}
export async function verifyPassword(value: string, stored: string) {
  const [algorithm, salt, encoded] = stored.split(':');
  if (algorithm !== 'scrypt' || !salt || !encoded) return false;
  const actual = await derive(value, salt, 64) as Buffer;
  const expected = Buffer.from(encoded, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
export function sealIdentity(value: string, secret: string) {
  const normalized = value.replace(/[ -]/g, '');
  const key = createHmac('sha256', secret).update('identity-encryption-v1').digest();
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(normalized, 'utf8'), cipher.final()]);
  return { nationalIdEncrypted: Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64'),
    nationalIdHash: createHmac('sha256', secret).update('identity-lookup:'+normalized).digest('hex') };
}
export const otpDigest = (context: string, code: string, secret: string) => createHmac('sha256', secret).update(context+':'+code).digest('hex');
