import { fetchWithSessionRefresh } from '@/features/admin/lib/tenant-context';
import type { ApiInvoiceItem } from '@/features/admin/lib/billing-api';
export type BankDetails={bankName:string;accountNumber:string;accountName:string};
export type PaymentRequest={id:string;invoiceId:string;amountVnd:number;channel:'cash'|'bank_manual';status:'pending'|'approved'|'rejected';decisionNote:string|null;createdAt:string};
export type ReviewRequest={id:string;invoiceId:string;invoiceNumber:string;roomCode:string;residentName:string;amountVnd:number;outstandingVnd:number;version:number;invoiceStatus:string;channel:'cash'|'bank_manual';externalReference:string|null;evidenceFileId:string|null;createdAt:string};
export async function paymentApi<T>(tenantId:string,path:string,init:RequestInit={}):Promise<T>{
  const response=await fetchWithSessionRefresh('/api/v1'+path,{...init,credentials:'include',cache:'no-store',headers:{'X-Tenant-Id':tenantId,...(init.body?{'Content-Type':'application/json'}:{}),...init.headers}});
  const result=await response.json().catch(()=>null);
  if(!response.ok)throw new Error(result?.detail||'Không thể hoàn tất yêu cầu.');
  return result.data as T;
}
export const loadResidentInvoices=(tenantId:string)=>paymentApi<ApiInvoiceItem[]>(tenantId,'/me/resident/invoices');
export const loadResidentRequests=(tenantId:string)=>paymentApi<PaymentRequest[]>(tenantId,'/me/resident/payment-requests');
export const loadBank=(tenantId:string)=>paymentApi<BankDetails>(tenantId,'/me/payment-instructions');
export function paymentMoney(v:number){return new Intl.NumberFormat('vi-VN').format(v)+' đ';}

export type SandboxPayment={channel:'bank_test'|'zalopay_test'|'zalopay_sandbox'|'vnpay_test';id:string;invoiceId:string;amountVnd:number;status:'sandbox_pending'|'sandbox_paid'|'sandbox_failed';orderUrl?:string|null;createdAt:string};
export type SandboxReview=SandboxPayment&{invoiceNumber:string;roomCode:string};
export const loadSandbox=(tenantId:string)=>paymentApi<{enabled:boolean;localTestEnabled:boolean;rows:SandboxPayment[]}>(tenantId,'/me/resident/sandbox-payments');
export const sandboxLabel=(status:SandboxPayment['status'])=>status==='sandbox_paid'?'Thành công (TEST)':status==='sandbox_failed'?'Thất bại / hết hạn':'Chờ thanh toán (TEST)';

export const testMethodLabel=(channel:SandboxPayment['channel'])=>channel==='vnpay_test'?'VNPAY (TEST)':channel==='bank_test'?'Chuyển khoản mô phỏng':channel==='zalopay_test'?'ZaloPay mô phỏng':'ZaloPay Sandbox';
