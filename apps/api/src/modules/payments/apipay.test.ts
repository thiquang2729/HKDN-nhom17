import { createHmac } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import {
  APIPAY_CHANNEL,
  buildTransferContent,
  createApiPayPaymentRequest,
  extractPaymentCode,
  generatePaymentCode,
  getApiPayConfig,
  parseApiPayWebhookPayload,
  verifyApiPaySignature,
} from './apipay.client.js';
import { processApiPayWebhook } from './apipay.webhook.js';

function sign(raw: Buffer | string, secret: string): string {
  return createHmac('sha256', secret).update(raw).digest('hex');
}

describe('apipay.client', () => {
  it('generates uppercase alphanumeric payment codes and extracts them from noisy bank memos', () => {
    const code = generatePaymentCode();
    expect(code).toMatch(/^HKDN[0-9A-F]{10}$/);

    expect(extractPaymentCode(`${code} HD202612P101`)).toBe(code);
    expect(extractPaymentCode(`MBVCB.12345.${code.toLowerCase()}.CT TU NGUYEN VAN A`)).toBe(code);
    expect(extractPaymentCode(`FT261208${code}P101`)).toBe(code);
    expect(extractPaymentCode('Chuyen khoan tien an trua')).toBeNull();
  });

  it('builds clean ASCII transfer content without diacritics', () => {
    const content = buildTransferContent('HKDN0123456789', 'HĐ-2026/12-001', 'P.101');
    expect(content).toContain('HKDN0123456789');
    expect(content).not.toMatch(/[^\x20-\x7E]/);
    expect(content.length).toBeLessThanOrEqual(120);
  });

  it('verifies HMAC-SHA256 signatures safely on raw body', () => {
    const secret = 'whsec_test_real_secret_123';
    const raw = Buffer.from('{"event":"transaction.in","data":{"amount":"100000"}}', 'utf8');
    const validSig = sign(raw, secret);

    expect(verifyApiPaySignature(raw, validSig, secret)).toBe(true);
    expect(verifyApiPaySignature(raw, validSig.toUpperCase(), secret)).toBe(true);
    expect(verifyApiPaySignature(Buffer.from(raw.toString('utf8') + ' '), validSig, secret)).toBe(false);
    expect(verifyApiPaySignature(raw, validSig, 'wrong_secret')).toBe(false);
    expect(verifyApiPaySignature(raw, 'not-hex!!!', secret)).toBe(false);
    expect(verifyApiPaySignature(raw, 'abcd', secret)).toBe(false);
    expect(verifyApiPaySignature(raw, undefined, secret)).toBe(false);
    expect(verifyApiPaySignature(raw, validSig, '')).toBe(false);
  });

  it('only sets redirectUrl when WEB_ORIGIN uses https', () => {
    const localCfg = getApiPayConfig({
      APIPAY_ACCESS_KEY: 'ak',
      APIPAY_SECRET_KEY: 'sk',
      APIPAY_BANK_PUBLIC_ID: 'bnk_1',
      APIPAY_WEBHOOK_SECRET: 'wh_1',
      WEB_ORIGIN: 'http://localhost:5173',
    });
    expect(localCfg.configured).toBe(true);
    expect(localCfg.webhookConfigured).toBe(true);
    expect(localCfg.redirectUrl).toBeNull();

    const prodCfg = getApiPayConfig({
      APIPAY_ACCESS_KEY: 'ak',
      APIPAY_SECRET_KEY: 'sk',
      APIPAY_BANK_PUBLIC_ID: 'bnk_1',
      WEB_ORIGIN: 'https://portal.hkdn.vn',
    });
    expect(prodCfg.redirectUrl).toBe('https://portal.hkdn.vn/resident');
  });

  it('calls ApiPay /v1/client/payment-requests with Bearer base64(accessKey:secretKey) and validates HTTPS URLs', async () => {
    const cfg = getApiPayConfig({
      APIPAY_BASE_URL: 'https://app.apipay.vn',
      APIPAY_ACCESS_KEY: 'my_ak',
      APIPAY_SECRET_KEY: 'my_sk',
      APIPAY_BANK_PUBLIC_ID: 'bnk_abc',
      WEB_ORIGIN: 'https://portal.hkdn.vn',
    });

    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            publicId: 'APIPAY123',
            payUrl: 'https://pay.apipay.vn/APIPAY123',
            qrUrl: 'https://app.apipay.vn/v1/payment-requests/APIPAY123/qr-image',
            bankCode: 'MB',
            accountNumber: '0123456789',
            amount: '2500000',
            content: 'HKDN0123456789 HD01',
          },
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const res = await createApiPayPaymentRequest(
      cfg,
      {
        amountVnd: 2_500_000,
        content: 'HKDN0123456789 HD01',
        title: 'Thanh toán HD01',
        expiresAtIso: '2026-12-08T18:00:00.000Z',
      },
      mockFetch as unknown as typeof fetch,
    );

    expect(res.publicId).toBe('APIPAY123');
    expect(res.qrUrl).toBe('https://app.apipay.vn/v1/payment-requests/APIPAY123/qr-image');
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [calledUrl, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(calledUrl).toBe('https://app.apipay.vn/v1/client/payment-requests');
    expect((init.headers as Record<string, string>).Authorization).toBe(
      `Bearer ${Buffer.from('my_ak:my_sk').toString('base64')}`,
    );
  });

  it('rejects amounts exceeding ApiPay 300,000,000 VND limit', async () => {
    const cfg = getApiPayConfig({
      APIPAY_ACCESS_KEY: 'ak',
      APIPAY_SECRET_KEY: 'sk',
      APIPAY_BANK_PUBLIC_ID: 'bnk_1',
    });
    await expect(
      createApiPayPaymentRequest(cfg, {
        amountVnd: 300_000_001,
        content: 'HKDN0123456789',
        title: 'Test',
        expiresAtIso: '2026-12-08T18:00:00.000Z',
      }),
    ).rejects.toThrow();
  });

  it('parses valid ApiPay webhook payloads', () => {
    const raw = Buffer.from(
      JSON.stringify({
        event: 'transaction.in',
        sandbox: false,
        data: {
          transactionId: 'tx-001',
          referenceCode: 'FT261208999',
          amount: '1500000',
          type: 'IN',
          content: 'HKDN1122334455 HD01',
        },
      }),
      'utf8',
    );
    const parsed = parseApiPayWebhookPayload(raw);
    expect(parsed).toEqual({
      event: 'transaction.in',
      sandbox: false,
      transactionId: 'tx-001',
      referenceCode: 'FT261208999',
      amountVnd: 1_500_000,
      type: 'IN',
      content: 'HKDN1122334455 HD01',
    });
  });
});

describe('apipay.webhook', () => {
  const secret = 'whsec_prod_secret_key';
  const cfg = getApiPayConfig({
    APIPAY_ACCESS_KEY: 'ak',
    APIPAY_SECRET_KEY: 'sk',
    APIPAY_BANK_PUBLIC_ID: 'bnk_1',
    APIPAY_WEBHOOK_SECRET: secret,
  });

  it('rejects requests with invalid signature (401)', async () => {
    const db = {} as unknown as PrismaClient;
    const raw = Buffer.from(JSON.stringify({ event: 'transaction.in', data: {} }), 'utf8');
    const result = await processApiPayWebhook(db, raw, 'deadbeef', cfg);
    expect(result.httpStatus).toBe(401);
  });

  it('ignores sandbox webhooks and never settles invoices', async () => {
    const createdEvents: Array<Record<string, unknown>> = [];
    const db = {
      bankWebhookEvent: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockImplementation(async ({ data }) => {
          createdEvents.push(data);
          return { id: 'ev-1' };
        }),
      },
      $transaction: vi.fn(),
    } as unknown as PrismaClient;

    const raw = Buffer.from(
      JSON.stringify({
        event: 'transaction.in',
        sandbox: true,
        data: {
          transactionId: 'tx-sandbox-1',
          amount: '1000000',
          type: 'IN',
          content: 'HKDN1122334455',
        },
      }),
      'utf8',
    );

    const res = await processApiPayWebhook(db, raw, sign(raw, secret), cfg);
    expect(res.httpStatus).toBe(200);
    expect(res.body.status).toBe('ignored_sandbox');
    expect(createdEvents[0]?.status).toBe('ignored_sandbox');
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it('reconciles a matching bank transfer atomically into Payment, Invoice, CashLedgerEntry, AuditEvent, and BankWebhookEvent', async () => {
    const txMocks = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: 'tenant-1' }]),
      bankWebhookEvent: {
        findUnique: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({ id: 'ev-matched' }),
      },
      payment: {
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue({ id: 'pay-1' }),
      },
      invoice: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'inv-1',
          tenantId: 'tenant-1',
          invoiceNumber: 'HD-202612-001',
          status: 'issued',
          paidVnd: 0,
          outstandingVnd: 2_000_000,
          room: { code: 'P101' },
        }),
        update: vi.fn().mockResolvedValue({}),
      },
      cashLedgerEntry: {
        create: vi.fn().mockResolvedValue({ id: 'ledger-1' }),
      },
      paymentRequest: {
        findUnique: vi.fn().mockResolvedValue({ paymentId: null }),
        update: vi.fn().mockResolvedValue({}),
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      auditEvent: {
        create: vi.fn().mockResolvedValue({ id: 'audit-1' }),
      },
    };

    const db = {
      bankWebhookEvent: {
        findUnique: vi.fn().mockResolvedValue(null),
      },
      paymentRequest: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'req-1',
          tenantId: 'tenant-1',
          invoiceId: 'inv-1',
          channel: APIPAY_CHANNEL,
          paymentCode: 'HKDN1122334455',
        }),
      },
      $transaction: vi.fn().mockImplementation(async (fn: (tx: typeof txMocks) => unknown) => fn(txMocks)),
    } as unknown as PrismaClient;

    const raw = Buffer.from(
      JSON.stringify({
        event: 'transaction.in',
        sandbox: false,
        data: {
          transactionId: 'tx-real-1',
          referenceCode: 'FT2612080001',
          amount: '2200000',
          type: 'IN',
          content: 'MBVCB.HKDN1122334455.THANH TOAN PHONG 101',
        },
      }),
      'utf8',
    );

    const res = await processApiPayWebhook(db, raw, sign(raw, secret), cfg);
    expect(res.httpStatus).toBe(200);
    expect(res.body).toEqual({ received: true, status: 'matched', paymentId: 'pay-1' });

    // Excess 200,000 VND recorded, invoice marked paid with 0 outstanding
    const paymentCreateArg = txMocks.payment.create.mock.calls[0]?.[0]?.data;
    expect(Number(paymentCreateArg.allocatedVnd)).toBe(2_000_000);
    expect(Number(paymentCreateArg.excessVnd)).toBe(200_000);
    expect(paymentCreateArg.channel).toBe('bank_apipay');
    expect(paymentCreateArg.idempotencyKey).toBe('apipay:tx-real-1');

    const invoiceUpdateArg = txMocks.invoice.update.mock.calls[0]?.[0]?.data;
    expect(invoiceUpdateArg.status).toBe('paid');
    expect(Number(invoiceUpdateArg.outstandingVnd)).toBe(0);
    expect(Number(invoiceUpdateArg.paidVnd)).toBe(2_000_000);

    expect(txMocks.cashLedgerEntry.create).toHaveBeenCalledTimes(1);
    expect(txMocks.auditEvent.create).toHaveBeenCalledTimes(1);
    expect(txMocks.bankWebhookEvent.create).toHaveBeenCalledTimes(1);
  });

  it('handles duplicate transactionId idempotently with 200 OK', async () => {
    const db = {
      bankWebhookEvent: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'ev-existing',
          status: 'matched',
          paymentId: 'pay-1',
        }),
      },
      $transaction: vi.fn(),
    } as unknown as PrismaClient;

    const raw = Buffer.from(
      JSON.stringify({
        event: 'transaction.in',
        data: {
          transactionId: 'tx-real-1',
          amount: '2000000',
          type: 'IN',
          content: 'HKDN1122334455',
        },
      }),
      'utf8',
    );

    const res = await processApiPayWebhook(db, raw, sign(raw, secret), cfg);
    expect(res.httpStatus).toBe(200);
    expect(res.body.status).toBe('duplicate');
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});
