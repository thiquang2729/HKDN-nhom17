import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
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
export function unsealIdentity(encryptedBase64: string, secret: string): string {
  const raw = Buffer.from(encryptedBase64, 'base64');
  if (raw.length < 29) {
    throw new Error('Dữ liệu mã hóa CCCD không hợp lệ.');
  }
  const iv = raw.subarray(0, 12);
  const authTag = raw.subarray(12, 28);
  const ciphertext = raw.subarray(28);
  const key = createHmac('sha256', secret).update('identity-encryption-v1').digest();
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
}
export function maskNationalId(value: string): string {
  const digits = value.replace(/\s+/g, '');
  if (digits.length <= 4) return '••••';
  return `${'•'.repeat(Math.max(4, digits.length - 4))}${digits.slice(-4)}`;
}
export const otpDigest = (context: string, code: string, secret: string) => createHmac('sha256', secret).update(context+':'+code).digest('hex');
