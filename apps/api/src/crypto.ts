import { randomBytes, scrypt, timingSafeEqual, createHmac, createHash, createCipheriv, createDecipheriv } from 'node:crypto';
import { promisify } from 'node:util';
const derive=promisify(scrypt);
export async function hashPassword(password:string){const salt=randomBytes(16).toString('hex');const hash=await derive(password,salt,64) as Buffer;return `scrypt:${salt}:${hash.toString('hex')}`;}
export async function verifyPassword(password:string,stored:string){const [algorithm,salt,hash]=stored.split(':');if(algorithm!=='scrypt'||!salt||!hash)return false;const actual=await derive(password,salt,64) as Buffer;const expected=Buffer.from(hash,'hex');return expected.length===actual.length&&timingSafeEqual(actual,expected);}
export const tokenHash=(v:string)=>createHash('sha256').update(v).digest('hex');
export const codeHash=(id:string,code:string,secret:string)=>createHmac('sha256',secret).update(id+':'+code).digest('hex');
export function equalHash(a:string,b:string){const x=Buffer.from(a,'hex'),y=Buffer.from(b,'hex');return x.length===y.length&&timingSafeEqual(x,y);}
export function encrypt(value:unknown,key:string){const iv=randomBytes(12);const c=createCipheriv('aes-256-gcm',Buffer.from(key,'hex'),iv);const data=Buffer.concat([c.update(JSON.stringify(value),'utf8'),c.final()]);return [iv,c.getAuthTag(),data].map(b=>b.toString('base64')).join('.');}
export function decrypt(value:string,key:string){const [iv,tag,data]=value.split('.').map(v=>Buffer.from(v,'base64'));const d=createDecipheriv('aes-256-gcm',Buffer.from(key,'hex'),iv);d.setAuthTag(tag);return JSON.parse(Buffer.concat([d.update(data),d.final()]).toString('utf8'));}
export function protectNationalId(value:string,secret:string){
  const normalized=value.replace(/[\s-]/g,'').toUpperCase();
  const encryptionKey=createHmac('sha256',secret).update('hkdn:resident-national-id:encryption:v1').digest();
  const lookupKey=createHmac('sha256',secret).update('hkdn:resident-national-id:lookup:v1').digest();
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',encryptionKey,iv);
  const ciphertext=Buffer.concat([cipher.update(normalized,'utf8'),cipher.final()]);
  return {
    encrypted:Buffer.concat([iv,cipher.getAuthTag(),ciphertext]),
    lookupHash:createHmac('sha256',lookupKey).update(normalized).digest(),
  };
}
