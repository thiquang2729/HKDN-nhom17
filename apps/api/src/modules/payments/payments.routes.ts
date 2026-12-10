import { Router } from 'express';
import { createHmac } from 'node:crypto';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import {
  fail,
  toVietnamMonthKey,
  iso,
  permissions,
  type PortalContextHelpers,
  type Tx,
} from '../../portal/context.js';
import { uuid } from '../../portal/validation.js';
import { assertAvailableFile } from '../files/index.js';
import { buildInvoiceEtag } from '../billing/billing.domain.js';
import { allocatePayment } from './payments.domain.js';
import {
  APIPAY_CHANNEL,
  APIPAY_MAX_AMOUNT_VND,
  APIPAY_QR_TTL_MS,
  buildTransferContent,
  createApiPayPaymentRequest,
  generatePaymentCode,
  getApiPayConfig,
} from './apipay.client.js';
import {
  recordPaymentSchema,
  resolveExcessSchema,
} from './payments.schemas.js';

export interface OutstandingDebtActor {
  role: string;
  status?: string;
}

// Public interface for Person A Settlement (A6) — accepts PrismaClient or Tx and enforces actor check (H18)
export async function getContractOutstandingDebt(
  db: Pick<Tx, 'invoice'>,
  actor: OutstandingDebtActor,
  tenantId: string,
  contractId: string,
) {
  if (
    (actor.status && actor.status !== 'active') ||
    !permissions(actor.role).includes('debts.read')
  ) {
    return fail(403, 'Bạn không có quyền truy vấn công nợ hợp đồng.');
  }

  const unpaidInvoices = await db.invoice.findMany({
    where: {
      tenantId,
      contractId,
      status: { notIn: ['void', 'draft'] },
      outstandingVnd: { gt: 0 },
    },
    select: { id: true, invoiceNumber: true, outstandingVnd: true, dueOn: true },
    orderBy: { dueOn: 'asc' },
  });
  const totalOutstandingVnd = unpaidInvoices.reduce((sum, i) => sum + Number(i.outstandingVnd), 0);
  return {
    totalOutstandingVnd,
    invoices: unpaidInvoices.map((i) => ({
      id: i.id,
      invoiceNumber: i.invoiceNumber,
      outstandingVnd: Number(i.outstandingVnd),
      dueOn: iso(i.dueOn),
    })),
  };
}

// Sandbox is opt-in and never uses production endpoints or writes real receipts.
export function sandboxConfig(env: NodeJS.ProcessEnv = process.env) {
  const appId = Number(env.ZALOPAY_SANDBOX_APP_ID);
  const key = env.ZALOPAY_SANDBOX_KEY1?.trim();
  if (env.NODE_ENV !== 'development' || env.ZALOPAY_SANDBOX_ENABLED !== 'true' ||
      !Number.isSafeInteger(appId) || appId <= 0 || !key) return null;
  try {
    const origin = new URL(env.WEB_ORIGIN || 'http://localhost:5173');
    if (!['http:', 'https:'].includes(origin.protocol)) return null;
    return { appId, key, redirectUrl: new URL('/resident', origin).href };
  } catch { return null; }
}
export const sandboxMac = (key: string, fields: (string | number)[]) =>
  createHmac('sha256', key).update(fields.join('|')).digest('hex');
export function sandboxCheckoutUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 500) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port &&
      ['sbgateway.zalopay.vn','sandbox.zalopay.com.vn','sandbox.zalopay.vn'].includes(url.hostname) ? url.href : null;
  } catch { return null; }
}
export function sandboxResult(result: { return_code?: number; sub_return_code?: number; amount?: number }, expected: number) {
  if (result.return_code === 1) return result.amount === expected ? 'sandbox_paid' : 'amount_mismatch';
  if (result.return_code === 2 && result.sub_return_code === -54) return 'sandbox_failed';
  return 'sandbox_pending';
}
async function sandboxCall(endpoint: 'create' | 'query', body: Record<string, unknown>) {
  try {
    const response = await fetch('https://sb-openapi.zalopay.vn/v2/' + endpoint, {
      method: 'POST', redirect: 'error', headers: {'Content-Type':'application/json'},
      body: JSON.stringify(body), signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error('Sandbox HTTP error');
    return await response.json() as {return_code?:number;sub_return_code?:number;amount?:number;order_url?:string};
  } catch { return fail(503, 'Không kết nối được ZaloPay Sandbox. Hãy thử lại sau.'); }
}
const sandboxChannel = 'zalopay_sandbox';
const testChannels = [sandboxChannel,'bank_test','zalopay_test','vnpay_test'];
export const localTestEnabled = () => false;

export function createPaymentsRouter(portal: PortalContextHelpers): Router {
  const router = Router();
  const { db, context, mutate, audit } = portal;


  // Separate test states prevent these records from entering the real payment queue.
  router.get('/me/resident/sandbox-payments', async (req,res)=>{
    const ctx=await context(req,'resident.invoices.read');
    const resident=await db.resident.findFirst({where:{tenantId:ctx.tenantId,userId:ctx.user.id}});
    if(!resident)return fail(404,'Chưa có hồ sơ cư dân.');
    const rows=await db.paymentRequest.findMany({where:{tenantId:ctx.tenantId,channel:{in:testChannels},invoice:{residentId:resident.id}},orderBy:{createdAt:'desc'}});
    res.json({data:{enabled:false,localTestEnabled:localTestEnabled(),rows:rows.map(x=>({id:x.id,channel:x.channel,invoiceId:x.invoiceId,amountVnd:Number(x.amountVnd),status:x.status,orderUrl:null,createdAt:x.createdAt.toISOString()}))}});
  });
  // Online payment creation is retired; retain historical records for audit.
  router.post('/me/resident/invoices/:id/test-payment',()=>fail(403,'Chỉ hỗ trợ thanh toán bằng tiền mặt.'));
  router.post('/me/resident/invoices/:id/sandbox-payment',()=>fail(403,'Chỉ hỗ trợ thanh toán bằng tiền mặt.'));
  router.post('/me/resident/sandbox-payments/:id/query',async(req,res)=>{
    const id=uuid.parse(req.params.id), config=sandboxConfig();
    if(!config)return fail(503,'ZaloPay Sandbox chưa được cấu hình.');
    const data=await mutate(req,'resident.invoices.read',async(tx,ctx)=>{
      const resident=await tx.resident.findFirst({where:{tenantId:ctx.tenantId,userId:ctx.user.id}});
      if(!resident)return fail(404,'Chưa có hồ sơ cư dân.');
      const record=await tx.paymentRequest.findFirst({where:{id,tenantId:ctx.tenantId,channel:sandboxChannel,invoice:{residentId:resident.id}}});
      if(!record?.externalReference)return fail(404,'Không tìm thấy giao dịch kiểm thử.');
      if(record.status!=='sandbox_pending')return {status:record.status};
      const app_id=config.appId, app_trans_id=record.externalReference;
      const result=await sandboxCall('query',{app_id,app_trans_id,mac:sandboxMac(config.key,[app_id,app_trans_id,config.key])});
      const status=sandboxResult(result,Number(record.amountVnd));
      if(status==='amount_mismatch')return fail(502,'Số tiền Sandbox không khớp với giao dịch.');
      if(status!=='sandbox_pending'){
        await tx.paymentRequest.update({where:{id},data:{status,decisionNote:null,decidedAt:new Date()}});
        await audit(tx,ctx,'payment.'+status,id);
      }
      return {status};
    });
    res.json({data});
  });
  router.get('/me/sandbox-payments',async(req,res)=>{
    const ctx=await context(req,'payments.manage');
    const rows=await db.paymentRequest.findMany({where:{tenantId:ctx.tenantId,channel:{in:testChannels}},include:{invoice:{include:{room:true}}},orderBy:{createdAt:'desc'},take:100});
    res.json({data:rows.map(x=>({id:x.id,channel:x.channel,invoiceId:x.invoiceId,invoiceNumber:x.invoice.invoiceNumber,roomCode:x.invoice.room.code,amountVnd:Number(x.amountVnd),status:x.status,createdAt:x.createdAt.toISOString()}))});
  });

  const submissionSchema = z.object({
    channel: z.enum(['cash','bank_manual']),
    amountVnd: z.number().int().positive().max(1_000_000_000_000),
    externalReference: z.string().trim().min(2).max(120).optional(),
    evidenceFileId: uuid.optional(),
  }).strict().superRefine((v,ctx)=>{
    if(v.channel==='bank_manual'&&(!v.externalReference||!v.evidenceFileId))ctx.addIssue({code:'custom',path:['evidenceFileId'],message:'Chuyển khoản cần mã giao dịch và chứng từ.'});
    if(v.channel==='cash'&&(v.externalReference||v.evidenceFileId))ctx.addIssue({code:'custom',message:'Tiền mặt không dùng mã giao dịch ngân hàng.'});
  });
  const bankSchema=z.object({bankName:z.string().trim().min(2).max(120),accountNumber:z.string().trim().regex(/^[0-9A-Za-z-]{2,40}$/),accountName:z.string().trim().min(2).max(160)}).strict();
  router.get('/me/payment-instructions',async(req,res)=>{
    const ctx=await context(req);
    const org=await db.organization.findUnique({where:{id:ctx.tenantId},select:{paymentBankName:true,paymentAccountNumber:true,paymentAccountName:true}});
    res.json({data:{bankName:org?.paymentBankName??'',accountNumber:org?.paymentAccountNumber??'',accountName:org?.paymentAccountName??''}});
  });
  router.patch('/me/payment-instructions',async(req,res)=>{
    const input=bankSchema.parse(req.body);
    const data=await mutate(req,'settings.manage',async(tx,ctx)=>{
      await tx.organization.update({where:{id:ctx.tenantId},data:{paymentBankName:input.bankName,paymentAccountNumber:input.accountNumber,paymentAccountName:input.accountName}});
      await audit(tx,ctx,'payment.instructions.updated',ctx.tenantId);
      return input;
    });
    res.json({data});
  });
  router.get('/me/resident/payment-requests',async(req,res)=>{
    const ctx=await context(req,'resident.invoices.read');
    const resident=await db.resident.findFirst({where:{tenantId:ctx.tenantId,userId:ctx.user.id}});
    if(!resident)return fail(404,'Chưa có hồ sơ cư dân.');
    const requests=await db.paymentRequest.findMany({where:{tenantId:ctx.tenantId,channel:{in:['cash','bank_manual']},invoice:{residentId:resident.id}},orderBy:{createdAt:'desc'}});
    res.json({data:requests.map(x=>({id:x.id,invoiceId:x.invoiceId,amountVnd:Number(x.amountVnd),channel:x.channel,status:x.status,decisionNote:x.decisionNote,createdAt:x.createdAt.toISOString()}))});
  });
  router.post('/me/resident/invoices/:id/payment-requests',async(req,res)=>{
    if(req.body?.channel !== 'cash') return fail(403,'Chỉ hỗ trợ thanh toán bằng tiền mặt.');
    const invoiceId=uuid.parse(req.params.id),input=submissionSchema.parse(req.body);
    const item=await mutate(req,'resident.invoices.read',async(tx,ctx)=>{
      const resident=await tx.resident.findFirst({where:{tenantId:ctx.tenantId,userId:ctx.user.id}});
      if(!resident)return fail(404,'Chưa có hồ sơ cư dân.');
      const invoice=await tx.invoice.findFirst({where:{id:invoiceId,tenantId:ctx.tenantId,residentId:resident.id,status:{notIn:['draft','void']}},include:{billingPeriod:true}});
      if(!invoice)return fail(404,'Không tìm thấy hóa đơn của bạn.');
      const invoiceMonth = /^\d{4}-\d{2}$/.test(invoice.billingPeriod.code) ? invoice.billingPeriod.code : invoice.billingPeriod.endsOn.toISOString().slice(0, 7);
      if (invoiceMonth > toVietnamMonthKey()) return fail(409, 'Chưa đến tháng thanh toán hóa đơn này.');
      if(input.amountVnd>Number(invoice.outstandingVnd)||Number(invoice.outstandingVnd)<=0)return fail(409,'Số tiền không còn phù hợp với công nợ hiện tại. Hãy tải lại.');
      if(await tx.paymentRequest.findFirst({where:{invoiceId,tenantId:ctx.tenantId,status:'pending'}}))return fail(409,'Hóa đơn này đã có một yêu cầu đang chờ xác nhận.');
      if(input.channel==='bank_manual'){
        const org=await tx.organization.findUnique({where:{id:ctx.tenantId}});
        if(!org?.paymentBankName||!org.paymentAccountNumber||!org.paymentAccountName)return fail(409,'Chủ trọ chưa cấu hình tài khoản chuyển khoản.');
      }
      if(input.externalReference){
        if(await tx.payment.findFirst({where:{tenantId:ctx.tenantId,externalReference:input.externalReference}})||await tx.paymentRequest.findFirst({where:{tenantId:ctx.tenantId,externalReference:input.externalReference,status:{in:['pending','approved']}}}))return fail(409,'Mã giao dịch này đã được sử dụng.');
      }
      if(input.evidenceFileId){
        await assertAvailableFile(tx,{fileId:input.evidenceFileId,tenantId:ctx.tenantId,uploadedById:ctx.user.id,allowedPurposes:['payment_evidence']});
        if(await tx.paymentRequest.findFirst({where:{tenantId:ctx.tenantId,evidenceFileId:input.evidenceFileId,status:{in:['pending','approved']}}}))return fail(409,'Chứng từ đã được dùng.');
      }
      const request=await tx.paymentRequest.create({data:{tenantId:ctx.tenantId,invoiceId,amountVnd:input.amountVnd,channel:input.channel,externalReference:input.externalReference??null,evidenceFileId:input.evidenceFileId??null}});
      await audit(tx,ctx,'payment.request.submitted',request.id);
      return {id:request.id,status:request.status};
    });
    res.status(201).json({data:item});
  });
  const apiPayRequestSchema = z
    .object({
      amountVnd: z.number().int().positive().max(APIPAY_MAX_AMOUNT_VND),
      forceNew: z.boolean().optional().default(false),
    })
    .strict();

  router.get('/me/resident/apipay-status', async (req, res) => {
    await context(req, 'resident.invoices.read');
    const config = getApiPayConfig();
    res.json({
      data: {
        enabled: config.configured,
        maxAmountVnd: APIPAY_MAX_AMOUNT_VND,
      },
    });
  });

  router.get('/me/resident/invoices/:id/apipay-payment', async (req, res) => {
    const invoiceId = uuid.parse(req.params.id);
    const ctx = await context(req, 'resident.invoices.read');
    const resident = await db.resident.findFirst({
      where: { tenantId: ctx.tenantId, userId: ctx.user.id },
    });
    if (!resident) return fail(404, 'Chưa có hồ sơ cư dân.');

    const invoice = await db.invoice.findFirst({
      where: {
        id: invoiceId,
        tenantId: ctx.tenantId,
        residentId: resident.id,
        status: { notIn: ['draft', 'void'] },
      },
      select: {
        id: true,
        invoiceNumber: true,
        status: true,
        paidVnd: true,
        outstandingVnd: true,
      },
    });
    if (!invoice) return fail(404, 'Không tìm thấy hóa đơn của bạn.');

    const latest = await db.paymentRequest.findFirst({
      where: {
        tenantId: ctx.tenantId,
        invoiceId,
        channel: APIPAY_CHANNEL,
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      data: {
        invoice: {
          id: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          status: invoice.status,
          paidVnd: Number(invoice.paidVnd),
          outstandingVnd: Number(invoice.outstandingVnd),
        },
        paymentRequest: latest
          ? {
              id: latest.id,
              invoiceId: latest.invoiceId,
              amountVnd: Number(latest.amountVnd),
              status: latest.status,
              paymentCode: latest.paymentCode,
              providerPublicId: latest.providerPublicId,
              payUrl: latest.payUrl,
              qrUrl: latest.qrUrl,
              bankCode: latest.bankCode,
              accountNumber: latest.accountNumber,
              transferContent: latest.transferContent,
              expiresAt: latest.expiresAt?.toISOString() ?? null,
              decisionNote: latest.decisionNote,
              decidedAt: latest.decidedAt?.toISOString() ?? null,
              createdAt: latest.createdAt.toISOString(),
            }
          : null,
      },
    });
  });

  router.post('/me/resident/invoices/:id/apipay-payment', async (req, res) => {
    const invoiceId = uuid.parse(req.params.id);
    const input = apiPayRequestSchema.parse(req.body);
    const config = getApiPayConfig();
    if (!config.configured) {
      return fail(503, 'Cổng thanh toán ngân hàng ApiPay chưa được cấu hình trên máy chủ.');
    }

    const ctx = await context(req, 'resident.invoices.read');
    const resident = await db.resident.findFirst({
      where: { tenantId: ctx.tenantId, userId: ctx.user.id },
    });
    if (!resident) return fail(404, 'Chưa có hồ sơ cư dân.');

    const invoice = await db.invoice.findFirst({
      where: {
        id: invoiceId,
        tenantId: ctx.tenantId,
        residentId: resident.id,
        status: { notIn: ['draft', 'void'] },
      },
      include: { billingPeriod: true, room: true },
    });
    if (!invoice) return fail(404, 'Không tìm thấy hóa đơn của bạn.');

    const invoiceMonth = /^\d{4}-\d{2}$/.test(invoice.billingPeriod.code)
      ? invoice.billingPeriod.code
      : invoice.billingPeriod.endsOn.toISOString().slice(0, 7);
    if (invoiceMonth > toVietnamMonthKey()) {
      return fail(409, 'Chưa đến tháng thanh toán hóa đơn này.');
    }

    const currentOutstanding = Number(invoice.outstandingVnd);
    if (currentOutstanding <= 0 || input.amountVnd > currentOutstanding) {
      return fail(409, 'Số tiền không còn phù hợp với công nợ hiện tại. Hãy tải lại.');
    }

    const pendingManual = await db.paymentRequest.findFirst({
      where: {
        invoiceId,
        tenantId: ctx.tenantId,
        status: 'pending',
      },
    });
    if (pendingManual) {
      return fail(409, 'Hóa đơn này đang có yêu cầu thanh toán tiền mặt chờ xác nhận.');
    }

    const now = new Date();
    if (!input.forceNew) {
      const reusable = await db.paymentRequest.findFirst({
        where: {
          tenantId: ctx.tenantId,
          invoiceId,
          channel: APIPAY_CHANNEL,
          status: 'awaiting_bank',
          amountVnd: new Prisma.Decimal(input.amountVnd),
          expiresAt: { gt: new Date(now.getTime() + 60_000) },
        },
        orderBy: { createdAt: 'desc' },
      });
      if (reusable && reusable.qrUrl && reusable.payUrl && reusable.paymentCode) {
        res.status(200).json({
          data: {
            reused: true,
            id: reusable.id,
            invoiceId: reusable.invoiceId,
            amountVnd: Number(reusable.amountVnd),
            status: reusable.status,
            paymentCode: reusable.paymentCode,
            providerPublicId: reusable.providerPublicId,
            payUrl: reusable.payUrl,
            qrUrl: reusable.qrUrl,
            bankCode: reusable.bankCode,
            accountNumber: reusable.accountNumber,
            transferContent: reusable.transferContent,
            expiresAt: reusable.expiresAt?.toISOString() ?? null,
            createdAt: reusable.createdAt.toISOString(),
          },
        });
        return;
      }
    }

    // Call ApiPay outside DB transaction so we never hold a DB lock during outbound network I/O.
    const paymentCode = generatePaymentCode();
    const transferContent = buildTransferContent(paymentCode, invoice.invoiceNumber, invoice.room.code);
    const expiresAt = new Date(Date.now() + APIPAY_QR_TTL_MS);
    const apiPayRes = await createApiPayPaymentRequest(config, {
      amountVnd: input.amountVnd,
      content: transferContent,
      title: `Thanh toán ${invoice.invoiceNumber} — Phòng ${invoice.room.code}`,
      expiresAtIso: expiresAt.toISOString(),
    });

    const created = await mutate(req, 'resident.invoices.read', async (tx, lockedCtx) => {
      const freshInvoice = await tx.invoice.findFirst({
        where: {
          id: invoiceId,
          tenantId: lockedCtx.tenantId,
          residentId: resident.id,
          status: { notIn: ['draft', 'void'] },
        },
        select: { id: true, outstandingVnd: true },
      });
      if (!freshInvoice || Number(freshInvoice.outstandingVnd) <= 0 || input.amountVnd > Number(freshInvoice.outstandingVnd)) {
        return fail(409, 'Công nợ hóa đơn đã thay đổi. Vui lòng tải lại.');
      }

      const record = await tx.paymentRequest.create({
        data: {
          tenantId: lockedCtx.tenantId,
          invoiceId,
          amountVnd: new Prisma.Decimal(input.amountVnd),
          channel: APIPAY_CHANNEL,
          status: 'awaiting_bank',
          providerPublicId: apiPayRes.publicId,
          paymentCode,
          payUrl: apiPayRes.payUrl,
          qrUrl: apiPayRes.qrUrl,
          bankCode: apiPayRes.bankCode,
          accountNumber: apiPayRes.accountNumber,
          transferContent: apiPayRes.content,
          expiresAt,
        },
      });
      await audit(tx, lockedCtx, 'payment.apipay.created', record.id);
      return {
        reused: false,
        id: record.id,
        invoiceId: record.invoiceId,
        amountVnd: Number(record.amountVnd),
        status: record.status,
        paymentCode: record.paymentCode,
        providerPublicId: record.providerPublicId,
        payUrl: record.payUrl,
        qrUrl: record.qrUrl,
        bankCode: record.bankCode,
        accountNumber: record.accountNumber,
        transferContent: record.transferContent,
        expiresAt: record.expiresAt?.toISOString() ?? null,
        createdAt: record.createdAt.toISOString(),
      };
    });

    res.status(201).json({ data: created });
  });

  router.get('/me/apipay-webhooks', async (req, res) => {
    const ctx = await context(req, 'reports.read');
    const rawStatus = typeof req.query.status === 'string' ? req.query.status.trim() : 'all';
    const statusFilter = ['matched', 'unmatched', 'duplicate', 'ignored_sandbox', 'ignored_event', 'invoice_void'].includes(
      rawStatus,
    )
      ? rawStatus
      : undefined;

    const dateFilter = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional();
    const fromText = dateFilter.parse(req.query.from);
    const toText = dateFilter.parse(req.query.to);
    const from = fromText ? new Date(fromText + 'T00:00:00.000+07:00') : undefined;
    const to = toText ? new Date(toText + 'T23:59:59.999+07:00') : undefined;
    if ((from && !Number.isFinite(from.getTime())) || (to && !Number.isFinite(to.getTime())) || (from && to && from > to)) {
      return fail(422, 'Khoảng ngày nhận webhook không hợp lệ.');
    }
    const events = await db.bankWebhookEvent.findMany({
      where: {
        tenantId: ctx.tenantId,
        ...(statusFilter ? { status: statusFilter } : {}),
        ...(from || to ? { receivedAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}),
      },
      orderBy: [{ receivedAt: 'desc' }, { id: 'desc' }],
      ...(!from && !to ? { take: 100 } : {}),
    });

    const invoiceIds = Array.from(
      new Set(events.map((e) => e.invoiceId).filter((v): v is string => Boolean(v))),
    );
    const invoices = invoiceIds.length
      ? await db.invoice.findMany({
          where: { tenantId: ctx.tenantId, id: { in: invoiceIds } },
          select: { id: true, invoiceNumber: true, room: { select: { code: true } } },
        })
      : [];
    const invoiceMap = new Map(invoices.map((inv) => [inv.id, inv]));

    res.json({
      data: {
        configured: getApiPayConfig().configured,
        webhookConfigured: getApiPayConfig().webhookConfigured,
        items: events.map((ev) => {
          const inv = ev.invoiceId ? invoiceMap.get(ev.invoiceId) : undefined;
          return {
            id: ev.id,
            provider: ev.provider,
            eventType: ev.eventType,
            transactionId: ev.transactionId,
            referenceCode: ev.referenceCode,
            amountVnd: Number(ev.amountVnd),
            transferContent: ev.transferContent,
            matchedPaymentCode: ev.matchedPaymentCode,
            status: ev.status,
            note: ev.note,
            invoiceId: ev.invoiceId,
            invoiceNumber: inv?.invoiceNumber ?? null,
            roomCode: inv?.room.code ?? null,
            paymentId: ev.paymentId,
            receivedAt: ev.receivedAt.toISOString(),
            processedAt: ev.processedAt?.toISOString() ?? null,
          };
        }),
      },
    });
  });

  router.get('/me/payment-requests',async(req,res)=>{
    const ctx=await context(req,'payments.manage');
    const rows=await db.paymentRequest.findMany({where:{tenantId:ctx.tenantId,status:'pending'},include:{invoice:{include:{room:true}}},orderBy:{createdAt:'asc'}});
    res.json({data:rows.map(x=>({id:x.id,invoiceId:x.invoiceId,invoiceNumber:x.invoice.invoiceNumber,roomCode:x.invoice.room.code,residentName:x.invoice.primaryPayerName,amountVnd:Number(x.amountVnd),outstandingVnd:Number(x.invoice.outstandingVnd),version:x.invoice.version,invoiceStatus:x.invoice.status,channel:x.channel,externalReference:x.externalReference,evidenceFileId:x.evidenceFileId,createdAt:x.createdAt.toISOString()}))});
  });
  router.post('/me/payment-requests/:id/reject',async(req,res)=>{
    const id=uuid.parse(req.params.id),input=z.object({note:z.string().trim().min(3).max(500)}).strict().parse(req.body);
    const data=await mutate(req,'payments.manage',async(tx,ctx)=>{
      const item=await tx.paymentRequest.findFirst({where:{id,tenantId:ctx.tenantId,status:'pending'}});
      if(!item)return fail(409,'Yêu cầu không còn chờ xác nhận.');
      await tx.paymentRequest.update({where:{id},data:{status:'rejected',decisionNote:input.note,decidedAt:new Date(),decidedById:ctx.user.id}});
      await audit(tx,ctx,'payment.request.rejected',id);
      return {id,status:'rejected'};
    });
    res.json({data});
  });

  router.post('/me/invoices/:id/payments', async (req, res) => {
    const invoiceId = uuid.parse(req.params.id);
    const input = recordPaymentSchema.parse(req.body);
    const normalizedExternalRef = input.externalReference?.trim() || null;
    const ifMatch = req.get('if-match')?.trim();
    if((!input.paymentRequestId&&input.idempotencyKey.startsWith('payment-request:'))||(input.paymentRequestId&&input.idempotencyKey!=='payment-request:'+input.paymentRequestId))return fail(422,'Khóa xác nhận không hợp lệ.');

    const data = await mutate(req, 'payments.manage', async (tx, ctx) => {
      // Idempotency check (H10 & FR.02.4.1: compare full payload; same key + different payload -> 409)
      const existingPayment = await tx.payment.findUnique({
        where: {
          tenantId_idempotencyKey: {
            tenantId: ctx.tenantId,
            idempotencyKey: input.idempotencyKey,
          },
        },
      });
      if (existingPayment) {
        const samePayload =
          existingPayment.invoiceId === invoiceId &&
          Number(existingPayment.amountVnd) === input.amountVnd &&
          existingPayment.channel === input.channel &&
          (existingPayment.externalReference ?? null) === normalizedExternalRef &&
          existingPayment.evidenceCode === input.evidenceCode &&
          existingPayment.reason === input.reason;
        if (!samePayload) {
          return fail(
            409,
            'Khóa idempotency đã được sử dụng cho một giao dịch khác. Vui lòng tạo yêu cầu mới.',
          );
        }
        return {
          idempotentReplay: true,
          payment: {
            id: existingPayment.id,
            invoiceId: existingPayment.invoiceId,
            channel: existingPayment.channel,
            amountVnd: Number(existingPayment.amountVnd),
            allocatedVnd: Number(existingPayment.allocatedVnd),
            excessVnd: Number(existingPayment.excessVnd),
            receivedAt: existingPayment.receivedAt.toISOString(),
            evidenceCode: existingPayment.evidenceCode,
          },
        };
      }

      if (normalizedExternalRef) {
        const duplicateRef = await tx.payment.findFirst({
          where: {
            tenantId: ctx.tenantId,
            externalReference: normalizedExternalRef,
          },
          select: { id: true },
        });
        if (duplicateRef) {
          return fail(
            409,
            `Mã giao dịch tham chiếu "${normalizedExternalRef}" đã được ghi nhận trước đó, không thể ghi thu trùng.`,
          );
        }
      }

      const invoice = await tx.invoice.findFirst({
        where: { id: invoiceId, tenantId: ctx.tenantId },
        include: { room: true },
      });
      if (!invoice) return fail(404, 'Không tìm thấy hóa đơn.');
      if (invoice.status === 'void' || invoice.status === 'draft') {
        return fail(
          409,
          invoice.status === 'void'
            ? 'Hóa đơn đã bị hủy, không thể ghi nhận thanh toán.'
            : 'Hóa đơn đang ở trạng thái nháp, chưa được phép thu tiền.',
        );
      }

      const currentEtag = buildInvoiceEtag(invoice);
      if (!ifMatch || ifMatch === '*' || ifMatch !== currentEtag) {
        return fail(
          412,
          'Yêu cầu thu tiền bắt buộc có If-Match khớp phiên bản hóa đơn hiện tại. Vui lòng tải lại trước khi thu tiền.',
        );
      }
      if (invoice.version !== input.expectedVersion) {
        return fail(
          409,
          'Hóa đơn đã được cập nhật bởi thao tác khác. Vui lòng tải lại trước khi thu tiền.',
        );
      }

      const currentOutstanding = Number(invoice.outstandingVnd);
      if (currentOutstanding <= 0) {
        return fail(409, 'Hóa đơn này đã thanh toán đủ.');
      }

      const pending=await tx.paymentRequest.findFirst({where:{tenantId:ctx.tenantId,invoiceId,status:'pending'}});
      if(input.paymentRequestId){
        if(!pending||pending.id!==input.paymentRequestId)return fail(409,'Yêu cầu thanh toán đã được xử lý hoặc không thuộc hóa đơn này.');
        if(Number(pending.amountVnd)!==input.amountVnd||pending.channel!==input.channel||pending.externalReference!==normalizedExternalRef||pending.evidenceFileId!==(input.evidenceFileId??null))return fail(422,'Thông tin thu tiền không khớp yêu cầu cư dân.');
        if(input.amountVnd>currentOutstanding)return fail(409,'Công nợ đã thay đổi. Hãy kiểm tra lại yêu cầu.');
      }else if(pending){
        return fail(409,'Hóa đơn đã có yêu cầu thanh toán của cư dân. Hãy xác nhận hoặc từ chối yêu cầu đó trước.');
      }
      const allocation = allocatePayment(currentOutstanding, input.amountVnd);
      const receivedAt = input.receivedAt ? new Date(input.receivedAt) : new Date();
      const verifiedEvidence = input.evidenceFileId
        ? await assertAvailableFile(tx, {
            fileId: input.evidenceFileId,
            tenantId: ctx.tenantId,
            allowedPurposes: ['payment_evidence'],
          })
        : null;

      const payment = await tx.payment.create({
        data: {
          tenantId: ctx.tenantId,
          invoiceId: invoice.id,
          idempotencyKey: input.idempotencyKey,
          channel: input.channel,
          amountVnd: new Prisma.Decimal(input.amountVnd),
          allocatedVnd: new Prisma.Decimal(allocation.allocatedVnd),
          excessVnd: new Prisma.Decimal(allocation.excessVnd),
          receivedAt,
          reason: input.reason,
          externalReference: normalizedExternalRef,
          evidenceCode: input.evidenceCode,
          evidenceFileName: input.evidenceFileName ?? verifiedEvidence?.fileName ?? null,
          evidenceFileId: verifiedEvidence?.id ?? null,
          actorId: ctx.user.id,
          actorName: ctx.user.displayName,
        },
      });

      const newPaidVnd = Number(invoice.paidVnd) + allocation.allocatedVnd;
      await tx.invoice.update({
        where: { id: invoice.id },
        data: {
          paidVnd: new Prisma.Decimal(newPaidVnd),
          outstandingVnd: new Prisma.Decimal(allocation.newOutstandingVnd),
          status: allocation.nextStatus,
          version: { increment: 1 },
        },
      });

      // Automatically record cash inflow in CashLedgerEntry
      await tx.cashLedgerEntry.create({
        data: {
          tenantId: ctx.tenantId,
          occurredAt: receivedAt,
          direction: 'in',
          category: 'Thu tiền hóa đơn',
          description: `Thu ${invoice.invoiceNumber} — Phòng ${invoice.room.code}`,
          detail: input.reason,
          amountVnd: new Prisma.Decimal(input.amountVnd),
          actorId: ctx.user.id,
          actorName: ctx.user.displayName,
          channelLabel: input.channel === 'cash' ? 'Tiền mặt' : 'Chuyển khoản thủ công',
          evidenceCode: input.evidenceCode,
          evidenceFileName: input.evidenceFileName ?? verifiedEvidence?.fileName ?? null,
          evidenceFileId: verifiedEvidence?.id ?? null,
          sourceInvoiceId: invoice.id,
          sourcePaymentId: payment.id,
        },
      });

      if(input.paymentRequestId){
        await tx.paymentRequest.update({where:{id:input.paymentRequestId},data:{status:'approved',paymentId:payment.id,decidedAt:new Date(),decidedById:ctx.user.id}});
        await audit(tx,ctx,'payment.request.approved',input.paymentRequestId);
      }
      await audit(tx, ctx, 'payments.recorded', payment.id);
      return {
        idempotentReplay: false,
        payment: {
          id: payment.id,
          invoiceId: payment.invoiceId,
          channel: payment.channel,
          amountVnd: Number(payment.amountVnd),
          allocatedVnd: Number(payment.allocatedVnd),
          excessVnd: Number(payment.excessVnd),
          receivedAt: payment.receivedAt.toISOString(),
          evidenceCode: payment.evidenceCode,
        },
        invoice: {
          id: invoice.id,
          paidVnd: newPaidVnd,
          outstandingVnd: allocation.newOutstandingVnd,
          status: allocation.nextStatus,
          version: invoice.version + 1,
        },
      };
    });

    if ('invoice' in data && data.invoice) {
      res.setHeader('ETag', buildInvoiceEtag(data.invoice));
    }
    res.status(data.idempotentReplay ? 200 : 201).json({ data });
  });

  router.patch('/me/payments/:id/resolve-excess', async (req, res) => {
    const id = uuid.parse(req.params.id);
    const input = resolveExcessSchema.parse(req.body);
    const data = await mutate(req, 'payments.excess.resolve', async (tx, ctx) => {
      const payment = await tx.payment.findFirst({
        where: { id, tenantId: ctx.tenantId },
        include: { invoice: { include: { room: true } } },
      });
      if (!payment) return fail(404, 'Không tìm thấy khoản thanh toán.');
      if (Number(payment.excessVnd) <= 0) {
        return fail(409, 'Khoản thanh toán này không có tiền nộp dư.');
      }
      if (payment.excessResolved) {
        return fail(
          409,
          'Khoản tiền thừa này đã được xử lý trước đó và đã khóa bất biến.',
        );
      }

      const resolvedAt = new Date();
      const updated = await tx.payment.update({
        where: { id },
        data: {
          excessResolved: true,
          excessResolutionKind: input.resolutionKind,
          excessResolutionNote: input.note,
          excessResolvedAt: resolvedAt,
          excessResolvedById: ctx.user.id,
          excessResolvedByName: ctx.user.displayName,
        },
      });

      let refundLedgerEntryId: string | null = null;
      if (input.resolutionKind === 'refund') {
        const invoiceLabel = payment.invoice?.invoiceNumber ?? payment.invoiceId.slice(0, 8);
        const roomLabel = payment.invoice?.room?.code ?? '';
        const ledgerOut = await tx.cashLedgerEntry.create({
          data: {
            tenantId: ctx.tenantId,
            occurredAt: resolvedAt,
            direction: 'out',
            category: 'Hoàn tiền thừa hóa đơn',
            description: `Hoàn tiền thừa ${invoiceLabel}${roomLabel ? ` — Phòng ${roomLabel}` : ''}`.slice(
              0,
              255,
            ),
            detail: input.note,
            amountVnd: payment.excessVnd,
            actorId: ctx.user.id,
            actorName: ctx.user.displayName,
            channelLabel:
              payment.channel === 'cash'
                ? 'Tiền mặt'
                : payment.channel === APIPAY_CHANNEL
                  ? 'Chuyển khoản ngân hàng (ApiPay)'
                  : 'Chuyển khoản thủ công',
            evidenceCode: `HT_${payment.evidenceCode}`.slice(0, 64),
            sourceInvoiceId: payment.invoiceId,
            sourcePaymentId: payment.id,
          },
        });
        refundLedgerEntryId = ledgerOut.id;
      }

      await audit(tx, ctx, 'payments.excess.resolved', id);
      return {
        id: updated.id,
        excessVnd: Number(updated.excessVnd),
        excessResolved: updated.excessResolved,
        excessResolutionKind: updated.excessResolutionKind ?? input.resolutionKind,
        excessResolutionNote: updated.excessResolutionNote,
        excessResolvedAt: (updated.excessResolvedAt ?? resolvedAt).toISOString(),
        excessResolvedByName: updated.excessResolvedByName ?? ctx.user.displayName,
        refundLedgerEntryId,
      };
    });
    res.json({ data });
  });

  return router;
}
