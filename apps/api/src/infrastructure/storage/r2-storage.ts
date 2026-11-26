import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createHash } from 'node:crypto';
import { fail } from '../../portal/context.js';

export interface PutObjectInput {
  key: string;
  body: Buffer;
  contentType: string;
  metadata?: Record<string, string> | undefined;
}

export interface ObjectStorageAdapter {
  readonly provider: 'r2' | 'memory';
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

  if (!accessKeyId || !secretAccessKey || !bucket || !endpoint) {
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
