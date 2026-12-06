import { describe, expect, it } from 'vitest';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { LocalObjectStorageAdapter, resolveR2Config } from './r2-storage.js';
describe('development local storage',()=>{
 it('recognizes placeholder credentials instead of attempting a cloud upload',()=>{
  expect(resolveR2Config({R2_ACCOUNT_ID:'your_account_id',R2_ACCESS_KEY_ID:'your_access_key',R2_SECRET_ACCESS_KEY:'your_secret',R2_BUCKET_NAME:'hkdn'})).toBeNull();
 });
 it('persists uploaded bytes, issues an expiring URL, rejects forged signature and traversal',async()=>{
  const dir=await mkdtemp(path.join(tmpdir(),'hkdn-local-'));
  const storage=new LocalObjectStorageAdapter(dir);
  const key='local/hkdn/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/meter_evidence/2026/12/11111111-1111-4111-8111-111111111111.png';
  const bytes=Buffer.from([137,80,78,71]);
  try {
   await storage.putObject({key,body:bytes,contentType:'image/png'});
   const url=new URL(await storage.getPresignedGetUrl(key),'http://localhost');
   expect(await storage.readSigned(key,Number(url.searchParams.get('expires')),url.searchParams.get('sig')!)).toEqual(bytes);
   await expect(storage.readSigned(key,Number(url.searchParams.get('expires')),'0'.repeat(64))).rejects.toMatchObject({status:403});
   await expect(storage.getPresignedGetUrl('local/hkdn/../../bad.png')).rejects.toMatchObject({status:400});
   await expect(storage.readSigned(key,1,url.searchParams.get('sig')!)).rejects.toMatchObject({status:403});
  } finally {await storage.deleteObject(key);}
 });
});
