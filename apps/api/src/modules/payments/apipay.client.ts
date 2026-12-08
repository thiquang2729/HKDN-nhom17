import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { fail } from '../../portal/context.js';

export const APIPAY_CHANNEL = 'bank_apipay';
export const APIPAY_MAX_AMOUNT_VND = 300_000_000;
export const APIPAY_DEFAULT_BASE_URL = 'https://app.apipay.vn';
export const APIPAY_QR_TTL_MS = 30 * 60 * 1000; // 30 minutes
export const APIPAY_SYSTEM_ACTOR_ID = '00000000-0000-0000-0000-000000000000';
export const APIPAY_SYSTEM_ACTOR_NAME = 'Hệ thống ApiPay';

export interface ApiPayConfig {
  configured: boolean;
  webhookConfigured: boolean;
  baseUrl: string;
  accessKey: string;
  secretKey: string;
  bankPublicId: string;
  webhookSecret: string;
  redirectUrl: string | null;
}

export interface ApiPayCreatePaymentInput {
  amountVnd: number;
  content: string;
  title: string;
  expiresAtIso: string;
}

export interface ApiPayPaymentResponse {
  publicId: string;
  payUrl: string;
  qrUrl: string;
  bankCode: string;
  accountNumber: string;
  amount: string;
  content: string;
}

export interface ParsedApiPayWebhook {
  event: string;
  sandbox: boolean;
  transactionId: string;
  referenceCode: string | null;
  amountVnd: number;
  type: string | null;
  content: string;
}

function normalizeHttpsUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.trim().length === 0 || value.length > 500) {
    return null;
  }
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

export function getApiPayConfig(env: NodeJS.ProcessEnv = process.env): ApiPayConfig {
  const rawBase = env.APIPAY_BASE_URL?.trim() || APIPAY_DEFAULT_BASE_URL;
  let baseUrl = APIPAY_DEFAULT_BASE_URL;
  try {
    const parsed = new URL(rawBase);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      baseUrl = parsed.origin + parsed.pathname.replace(/\/+$/, '');
    }
  } catch {
    baseUrl = APIPAY_DEFAULT_BASE_URL;
  }

  const accessKey = env.APIPAY_ACCESS_KEY?.trim() || '';
  const secretKey = env.APIPAY_SECRET_KEY?.trim() || '';
  const bankPublicId = env.APIPAY_BANK_PUBLIC_ID?.trim() || '';
  const webhookSecret = env.APIPAY_WEBHOOK_SECRET?.trim() || '';

  // ApiPay requires redirectUrl to be a valid HTTPS URL.
  // Omit redirectUrl on non-HTTPS origins (e.g. http://localhost:5173) so ApiPay does not reject the request.
  let redirectUrl: string | null = null;
  const webOrigin = env.WEB_ORIGIN?.trim();
  if (webOrigin) {
    try {
      const originUrl = new URL(webOrigin);
      if (originUrl.protocol === 'https:') {
        redirectUrl = new URL('/resident', originUrl).href;
      }
    } catch {
      redirectUrl = null;
    }
  }

  return {
    configured: Boolean(accessKey && secretKey && bankPublicId),
    webhookConfigured: Boolean(webhookSecret),
    baseUrl,
    accessKey,
    secretKey,
    bankPublicId,
    webhookSecret,
    redirectUrl,
  };
}

/**
 * Generates an uppercase alphanumeric token (e.g. HKDN9A4F2C1E0B).
 * Pure [A-Z0-9] ensures Vietnamese banks preserve it verbatim in transfer memos.
 */
export function generatePaymentCode(): string {
  return `HKDN${randomBytes(5).toString('hex').toUpperCase()}`;
}

/**
 * Extracts our reconciliation token from a bank transfer memo.
 * Banks may prepend/append routing info or omit spaces around the memo.
 */
export function extractPaymentCode(content: string | null | undefined): string | null {
  if (!content) return null;
  const wordBoundaryMatch = content.match(/\b(HKDN[A-Z0-9]{10})\b/i);
  if (wordBoundaryMatch?.[1]) {
    return wordBoundaryMatch[1].toUpperCase();
  }
  const embeddedMatch = content.match(/(HKDN[A-Z0-9]{10})/i);
  return embeddedMatch?.[1] ? embeddedMatch[1].toUpperCase() : null;
}

export function buildTransferContent(
  paymentCode: string,
  invoiceNumber: string,
  roomCode: string,
): string {
  const cleanInvoice = invoiceNumber
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(0, 24);
  const cleanRoom = roomCode
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(0, 12);
  const parts = [paymentCode, cleanInvoice, cleanRoom ? `P${cleanRoom}` : ''].filter(Boolean);
  return parts.join(' ').slice(0, 120);
}

/**
 * Verifies ApiPay-Signature header using HMAC-SHA256 hex over the raw request body
 * with constant-time comparison to prevent timing attacks.
 */
export function verifyApiPaySignature(
  rawBody: Buffer | string,
  signatureHeader: string | string[] | undefined,
  webhookSecret: string | undefined,
): boolean {
  if (!webhookSecret || !signatureHeader) return false;
  const rawSig = Array.isArray(signatureHeader) ? signatureHeader[0] : signatureHeader;
  const signature = rawSig?.trim();
  if (!signature || signature.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(signature)) {
    return false;
  }

  const expectedHex = createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const receivedBuf = Buffer.from(signature, 'hex');
  if (expectedBuf.length !== receivedBuf.length) {
    return false;
  }
  return timingSafeEqual(receivedBuf, expectedBuf);
}

const apiPayCreateResponseSchema = z.object({
  data: z.object({
    publicId: z.string().trim().min(1).max(80),
    payUrl: z.string().trim().min(1).max(500),
    qrUrl: z.string().trim().min(1).max(500),
    bankCode: z.string().trim().min(1).max(32),
    accountNumber: z.string().trim().min(1).max(40),
    amount: z.union([z.string(), z.number()]).transform((v) => String(v)),
    content: z.string().trim().max(140).optional().default(''),
  }),
});

export async function createApiPayPaymentRequest(
  config: ApiPayConfig,
  input: ApiPayCreatePaymentInput,
  fetchImpl: typeof fetch = fetch,
): Promise<ApiPayPaymentResponse> {
  if (!config.configured) {
    return fail(503, 'Cổng thanh toán ngân hàng ApiPay chưa được cấu hình trên máy chủ.');
  }
  if (
    !Number.isSafeInteger(input.amountVnd) ||
    input.amountVnd < 1 ||
    input.amountVnd > APIPAY_MAX_AMOUNT_VND
  ) {
    return fail(
      422,
      `Số tiền mỗi giao dịch ApiPay phải từ 1 đ đến ${new Intl.NumberFormat('vi-VN').format(APIPAY_MAX_AMOUNT_VND)} đ.`,
    );
  }

  const authToken = Buffer.from(`${config.accessKey}:${config.secretKey}`).toString('base64');
  const payload: Record<string, string> = {
    bankPublicId: config.bankPublicId,
    amount: String(input.amountVnd),
    content: input.content.slice(0, 140),
    title: input.title.slice(0, 120),
    expiresAt: input.expiresAtIso,
  };
  if (config.redirectUrl) {
    payload.redirectUrl = config.redirectUrl;
  }

  let response: Response;
  try {
    response = await fetchImpl(`${config.baseUrl}/v1/client/payment-requests`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${authToken}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(12_000),
    });
  } catch {
    return fail(503, 'Không thể kết nối tới cổng thanh toán ApiPay. Vui lòng thử lại sau.');
  }

  if (!response.ok) {
    return fail(
      502,
      `Cổng thanh toán ApiPay từ chối yêu cầu (HTTP ${response.status}). Vui lòng kiểm tra cấu hình hoặc thử lại sau.`,
    );
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    return fail(502, 'Phản hồi từ cổng thanh toán ApiPay không hợp lệ.');
  }

  const parsed = apiPayCreateResponseSchema.safeParse(json);
  if (!parsed.success) {
    return fail(502, 'Dữ liệu tạo mã thanh toán từ ApiPay không đúng định dạng.');
  }

  const payUrl = normalizeHttpsUrl(parsed.data.data.payUrl);
  const qrUrl = normalizeHttpsUrl(parsed.data.data.qrUrl);
  if (!payUrl || !qrUrl) {
    return fail(502, 'Đường dẫn thanh toán hoặc mã QR từ ApiPay không hợp lệ.');
  }

  return {
    publicId: parsed.data.data.publicId,
    payUrl,
    qrUrl,
    bankCode: parsed.data.data.bankCode,
    accountNumber: parsed.data.data.accountNumber,
    amount: parsed.data.data.amount,
    content: parsed.data.data.content || input.content,
  };
}

const webhookPayloadSchema = z.object({
  event: z.string().trim().min(1).max(64),
  sandbox: z.boolean().optional().default(false),
  data: z.object({
    transactionId: z.union([z.string(), z.number()]).transform((v) => String(v).trim()),
    referenceCode: z
      .union([z.string(), z.number()])
      .transform((v) => String(v).trim())
      .optional()
      .nullable(),
    amount: z.union([z.string(), z.number()]),
    type: z.string().trim().optional().nullable(),
    content: z.string().optional().nullable(),
  }),
});

export function parseApiPayWebhookPayload(rawBody: Buffer | string): ParsedApiPayWebhook | null {
  let json: unknown;
  try {
    const text = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : rawBody;
    json = JSON.parse(text);
  } catch {
    return null;
  }

  const parsed = webhookPayloadSchema.safeParse(json);
  if (!parsed.success) return null;

  const { event, sandbox, data } = parsed.data;
  if (!data.transactionId || data.transactionId.length > 120) {
    return null;
  }

  const numericAmount =
    typeof data.amount === 'number'
      ? data.amount
      : Number(String(data.amount).replace(/,/g, '').trim());
  if (!Number.isFinite(numericAmount) || numericAmount < 0 || !Number.isSafeInteger(Math.round(numericAmount))) {
    return null;
  }

  return {
    event,
    sandbox: Boolean(sandbox),
    transactionId: data.transactionId,
    referenceCode: data.referenceCode ? data.referenceCode.slice(0, 120) : null,
    amountVnd: Math.round(numericAmount),
    type: data.type ? data.type.toUpperCase() : null,
    content: (data.content ?? '').trim().slice(0, 500),
  };
}
