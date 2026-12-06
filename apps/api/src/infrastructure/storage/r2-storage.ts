import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdir, writeFile, readFile, unlink } from 'node:fs/promises';
import path from 'node:path';
import { fail } from '../../portal/context.js';

export interface PutObjectInput {
  key: string;
  body: Buffer;
  contentType: string;
  metadata?: Record<string, string> | undefined;
}

export interface ObjectStorageAdapter {
  readonly provider: 'r2' | 'memory' | 'local';
  readonly bucket: string;
  readonly presignedTtlSeconds: number;
  putObject(input: PutObjectInput): Promise<void>;
  getPresignedGetUrl(key: string, ttlSeconds?: number): Promise<string>;
  deleteObject(key: string): Promise<void>;
}

export interface R2StorageConfig {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  endpoint: string;
  presignedTtlSeconds: number;
}

export function resolveR2Config(
  env: NodeJS.ProcessEnv = process.env,
): R2StorageConfig | null {
  const accountId = env.R2_ACCOUNT_ID?.trim() || '';
  const accessKeyId = env.R2_ACCESS_KEY_ID?.trim() || '';
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY?.trim() || '';
  const bucket = env.R2_BUCKET_NAME?.trim() || '';
  const endpoint =
    env.R2_ENDPOINT?.trim() ||
    (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : '');

  const placeholder = [accountId, accessKeyId, secretAccessKey].some(value => /example|your[_-]|replace|changeme|placeholder|dummy|[<>]/i.test(value));
  if (!accessKeyId || !secretAccessKey || !bucket || !endpoint || placeholder) {
    return null;
  }

  const rawTtl = Number(env.R2_PRESIGNED_TTL_SECONDS || 900);
  const presignedTtlSeconds =
    Number.isFinite(rawTtl) && rawTtl >= 60 && rawTtl <= 86_400
      ? Math.floor(rawTtl)
      : 900;

  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucket,
    endpoint,
    presignedTtlSeconds,
  };
}

export class CloudflareR2StorageAdapter implements ObjectStorageAdapter {
  readonly provider = 'r2' as const;
  readonly bucket: string;
  readonly presignedTtlSeconds: number;
  private readonly client: S3Client;

  constructor(config: R2StorageConfig) {
    this.bucket = config.bucket;
    this.presignedTtlSeconds = config.presignedTtlSeconds;
    this.client = new S3Client({
      region: 'auto',
      endpoint: config.endpoint,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
      // Cloudflare R2 works cleanly with path-style addressing on custom/account endpoints.
      forcePathStyle: true,
    });
  }

  async putObject(input: PutObjectInput): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: input.key,
        Body: input.body,
        ContentType: input.contentType,
        Metadata: input.metadata,
      }),
    );
  }

  async getPresignedGetUrl(key: string, ttlSeconds?: number): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
    });
    return getSignedUrl(this.client, command, {
      expiresIn: ttlSeconds ?? this.presignedTtlSeconds,
    });
  }

  async deleteObject(key: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key,
      }),
    );
  }
}

export class InMemoryObjectStorageAdapter implements ObjectStorageAdapter {
  readonly provider = 'memory' as const;
  readonly bucket = 'hkdn-test-memory';
  readonly presignedTtlSeconds = 900;
  private readonly store = new Map<string, { body: Buffer; contentType: string }>();

  async putObject(input: PutObjectInput): Promise<void> {
    this.store.set(input.key, {
      body: Buffer.from(input.body),
      contentType: input.contentType,
    });
  }

  async getPresignedGetUrl(key: string, ttlSeconds?: number): Promise<string> {
    const ttl = ttlSeconds ?? this.presignedTtlSeconds;
    const sig = createHash('sha256')
      .update(`${key}:${ttl}`)
      .digest('hex')
      .slice(0, 16);
    const encodedKey = key
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');
    return `https://r2-test.local/${this.bucket}/${encodedKey}?X-Amz-Expires=${ttl}&X-Amz-Signature=${sig}`;
  }

  async deleteObject(key: string): Promise<void> {
    this.store.delete(key);
  }

  hasObject(key: string): boolean {
    return this.store.has(key);
  }
}

// Development-only durable files; capability URLs are signed and expire, like R2.
export class LocalObjectStorageAdapter implements ObjectStorageAdapter {
  readonly provider = 'local' as const;
  readonly bucket = 'hkdn-local';
  readonly presignedTtlSeconds = 900;
  private readonly secret = randomBytes(32);
  constructor(private readonly root = path.resolve(process.env.HKDN_LOCAL_STORAGE_DIR || '.local/uploads')) {}
  private filePath(key:string):string {
    if(!/^local\/hkdn\/[a-zA-Z0-9_/-]+\/[a-f0-9-]+\.[a-z0-9]+$/.test(key)||key.split('/').some(s=>s==='..'||s==='.')) return fail(400,'Đường dẫn tệp không hợp lệ.');
    const target=path.resolve(this.root,key);
    if(!target.startsWith(path.resolve(this.root)+path.sep))return fail(400,'Đường dẫn tệp không hợp lệ.');
    return target;
  }
  async putObject(input:PutObjectInput){const target=this.filePath(input.key);await mkdir(path.dirname(target),{recursive:true});await writeFile(target,input.body,{flag:'wx'});}
  private signature(key:string,expires:number){return createHmac('sha256',this.secret).update(key+'|'+expires).digest('hex');}
  async getPresignedGetUrl(key:string,ttlSeconds=this.presignedTtlSeconds){
    this.filePath(key);const expires=Math.floor(Date.now()/1000)+ttlSeconds;
    return '/api/v1/me/files/local-content?'+new URLSearchParams({key,expires:String(expires),sig:this.signature(key,expires)}).toString();
  }
  async readSigned(key:string,expires:number,sig:string):Promise<Buffer>{
    if(!Number.isSafeInteger(expires)||expires<Math.floor(Date.now()/1000)||!/^[a-f0-9]{64}$/.test(sig)||!timingSafeEqual(Buffer.from(sig,'hex'),Buffer.from(this.signature(key,expires),'hex')))return fail(403,'Liên kết chứng từ không hợp lệ hoặc đã hết hạn.');
    try{return await readFile(this.filePath(key));}catch{return fail(404,'Không tìm thấy tệp cục bộ.');}
  }
  async deleteObject(key:string){await unlink(this.filePath(key));}
}
let localStorageAdapter:LocalObjectStorageAdapter|null=null;
export function getLocalStorageAdapter():LocalObjectStorageAdapter{
  if(process.env.NODE_ENV==='production')return fail(503,'Lưu trữ cục bộ chỉ hỗ trợ môi trường phát triển.');
  return localStorageAdapter??=new LocalObjectStorageAdapter();
}
export function storageForKey(key:string,preferred:ObjectStorageAdapter=getDefaultObjectStorage()):ObjectStorageAdapter{
  if(key.startsWith('local/'))return getLocalStorageAdapter();
  if(preferred.provider==='local')return fail(503,'Ảnh này đã được lưu trên Cloudflare R2 trước đây; cần cấu hình R2 để xem.');
  return preferred;
}

class UnconfiguredR2StorageAdapter implements ObjectStorageAdapter {
  readonly provider = 'r2' as const;
  readonly bucket = 'unconfigured';
  readonly presignedTtlSeconds = 900;

  private reject(): never {
    return fail(
      503,
      'Chưa cấu hình Cloudflare R2 (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME) trong biến môi trường.',
    );
  }

  async putObject(): Promise<void> {
    this.reject();
  }

  async getPresignedGetUrl(): Promise<string> {
    this.reject();
  }

  async deleteObject(): Promise<void> {
    this.reject();
  }
}

let cachedDefaultStorage: ObjectStorageAdapter | null = null;

export function createObjectStorageFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): ObjectStorageAdapter {
  const config = resolveR2Config(env);
  if (config) {
    return new CloudflareR2StorageAdapter(config);
  }
  if (env.NODE_ENV === 'test' || env.VITEST === 'true') {
    return new InMemoryObjectStorageAdapter();
  }
  if (env.NODE_ENV === 'development') return getLocalStorageAdapter();
  return new UnconfiguredR2StorageAdapter();
}

export function getDefaultObjectStorage(): ObjectStorageAdapter {
  if (!cachedDefaultStorage) {
    cachedDefaultStorage = createObjectStorageFromEnv();
  }
  return cachedDefaultStorage;
}

export function resetDefaultObjectStorageForTest(): void {
  cachedDefaultStorage = null;
}
