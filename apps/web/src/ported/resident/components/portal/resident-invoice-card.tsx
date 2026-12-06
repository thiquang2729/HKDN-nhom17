import { useCallback, useEffect, useState } from 'react';
import { Bell, Receipt } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import type { PortalUser } from '@/ported/resident/lib/portal-auth';
import type { ApiInvoiceItem } from '@/features/admin/lib/billing-api';
import { uploadFileApi } from '@/lib/files-api';
import { loadResidentInvoices, loadResidentRequests, loadBank, paymentApi, paymentMoney, type BankDetails, type PaymentRequest, loadSandbox, sandboxLabel, type SandboxPayment, testMethodLabel } from '@/lib/payment-requests-api';

const labels = { rent:'Tiền thuê phòng', electricity:'Tiền điện', water:'Tiền nước', service:'Tiền dịch vụ', surcharge:'Phụ phí' } as const;
const date = (v:string) => new Date(v).toLocaleDateString('vi-VN');
const currentMonth = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit'}).format(new Date());
const isFuture = (i:ApiInvoiceItem,month:string) => /^\d{4}-\d{2}$/.test(i.periodLabel)&&i.periodLabel>month;
export function ResidentInvoiceCard({user}:{user:PortalUser}){
  const memberships=user.memberships.filter(m=>m.role==='resident'&&m.status==='active');
  const saved=localStorage.getItem('hkdn_tenant_id');
  const tenantId=memberships.find(m=>m.tenantId===saved)?.tenantId ?? (memberships.length===1?memberships[0]?.tenantId:'') ?? '';
  const [invoices,setInvoices]=useState<ApiInvoiceItem[]>([]);
  const [requests,setRequests]=useState<PaymentRequest[]>([]);
  const [bank,setBank]=useState<BankDetails|null>(null);
  const [selected,setSelected]=useState(()=>new URLSearchParams(window.location.search).get('sandboxInvoice')??'');
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [open,setOpen]=useState(false);
  const [channel,setChannel]=useState<'cash'|'bank_manual'|'zalopay_sandbox'|'bank_test'|'zalopay_test'>('cash');
  const [sandbox,setSandbox]=useState<{enabled:boolean;localTestEnabled:boolean;rows:SandboxPayment[]}>({enabled:false,localTestEnabled:false,rows:[]});
  const [sandboxError,setSandboxError]=useState('');
  const [sampleConfirmed,setSampleConfirmed]=useState(false);
  const [testCard,setTestCard]=useState('9704540000000062');
  const [testName,setTestName]=useState('NGUYEN VAN A');
  const [testDate,setTestDate]=useState('10/18');
  const sampleCardValid=testCard.replace(/\s/g,'')==='9704540000000062'&&testName.trim().toUpperCase()==='NGUYEN VAN A'&&testDate.trim()==='10/18';
  const isLocalTest=channel==='bank_test'||channel==='zalopay_test';
  const [amount,setAmount]=useState('');
  const [reference,setReference]=useState('');
  const [file,setFile]=useState<File|null>(null);
  const [busy,setBusy]=useState(false);
  const [issuing,setIssuing]=useState(false);
  const [issueError,setIssueError]=useState('');
  const [month,setMonth]=useState(currentMonth);
  const [formError,setFormError]=useState('');
  const load=useCallback(async()=>{
    try{
      setMonth(currentMonth());
      if(!tenantId)throw new Error('Không xác định được nhà trọ.');
      const [items,reqs,details]=await Promise.all([loadResidentInvoices(tenantId),loadResidentRequests(tenantId),loadBank(tenantId)]);
      void loadSandbox(tenantId).then(setSandbox).catch(()=>setSandbox({enabled:false,localTestEnabled:false,rows:[]}));
      setInvoices(items.filter(i=>i.status!=='void'));setRequests(reqs);setBank(details);setError('');
    }catch(e){setError(e instanceof Error?e.message:'Không tải được hóa đơn.');}
    finally{setLoading(false);}
  },[tenantId]);
  useEffect(()=>{void load();const timer=window.setInterval(()=>void load(),30000);const focus=()=>void load();window.addEventListener('focus',focus);return()=>{window.clearInterval(timer);window.removeEventListener('focus',focus);};},[load]);
  const currentInvoices=invoices.filter(i=>i.periodLabel===month);
  const invoice=invoices.find(i=>i.id===selected)??currentInvoices[0]??invoices.find(i=>i.outstandingVnd>0&&!isFuture(i,month))??invoices[0];
  const future=Boolean(invoice&&isFuture(invoice,month));
  const monthPaid=currentInvoices.length>0&&currentInvoices.every(i=>i.outstandingVnd===0);
  async function issueCurrent(){
    setIssuing(true);setIssueError('');
    try{
      const result=await paymentApi<{issued:ApiInvoiceItem[];skippedPendingMeter:unknown[]}>(tenantId,'/me/resident/invoices/current',{method:'POST'});
      setSelected(result.issued[0]?.id??'');await load();
      if(result.skippedPendingMeter.length)setIssueError('Một số phòng chưa đủ chỉ số điện nước để lập hóa đơn.');
    }catch(e){setIssueError(e instanceof Error?e.message:'Không lập được hóa đơn tháng này.');}
    finally{setIssuing(false);}
  }
  const pending=requests.find(r=>r.invoiceId===invoice?.id&&r.status==='pending');
  const latest=requests.find(r=>r.invoiceId===invoice?.id);
  const rejected=latest?.status==='rejected'?latest:null;
  const unpaid=invoices.filter(i=>i.outstandingVnd>0&&!isFuture(i,month));
  const bankReady=Boolean(bank?.bankName&&bank.accountNumber&&bank.accountName);
  const testPayment=sandbox.rows.find(r=>r.invoiceId===invoice?.id);
  const refreshTest=useCallback(async(id:string)=>{
    try{await paymentApi(tenantId,'/me/resident/sandbox-payments/'+id+'/query',{method:'POST'});setSandbox(await loadSandbox(tenantId));setSandboxError('');}
    catch(e){setSandboxError(e instanceof Error?e.message:'Chưa kiểm tra được giao dịch thử.');}
  },[tenantId]);
  const testId=testPayment?.status==='sandbox_pending'&&sandbox.enabled?testPayment.id:null;
  useEffect(()=>{if(!testId)return;void refreshTest(testId);const timer=window.setInterval(()=>void refreshTest(testId),15000);return()=>window.clearInterval(timer);},[testId,refreshTest]);
  async function submit(){
    if(!invoice||busy||future||invoice.outstandingVnd<=0||pending)return;
    setBusy(true);setFormError('');
    try{
      if(isLocalTest){
        if(!sampleConfirmed)throw new Error('Hãy xác nhận sử dụng dữ liệu kiểm thử.');
        if(channel==='zalopay_test'&&!sampleCardValid)throw new Error('Chỉ nhập đúng thông tin thẻ mẫu được cung cấp.');
        await paymentApi(tenantId,'/me/resident/invoices/'+invoice.id+'/test-payment',{method:'POST',body:JSON.stringify({channel})});
        setSandbox(await loadSandbox(tenantId));setOpen(false);setSampleConfirmed(false);return;
      }
      if(channel==='zalopay_sandbox'){
        const result=await paymentApi<{id:string;orderUrl:string|null}>(tenantId,'/me/resident/invoices/'+invoice.id+'/sandbox-payment',{method:'POST'});
        if(!result.orderUrl)throw new Error('Giao dịch thử đang chờ xác minh.');
        window.location.assign(result.orderUrl);return;
      }
      const value=Number(amount);
      if(!Number.isSafeInteger(value)||value<=0||value>invoice.outstandingVnd)throw new Error('Số tiền phải từ 1 đồng đến số tiền còn nợ.');
      if(channel==='bank_manual'&&(!bankReady||!reference.trim()||!file))throw new Error('Nhập mã giao dịch và đính kèm chứng từ chuyển khoản.');
      const evidence=channel==='bank_manual'&&file?await uploadFileApi(file,'payment_evidence',{tenantId}):null;
      await paymentApi(tenantId,'/me/resident/invoices/'+invoice.id+'/payment-requests',{method:'POST',body:JSON.stringify({channel,amountVnd:value,...(evidence?{externalReference:reference.trim(),evidenceFileId:evidence.id}:{})})});
      setOpen(false);await load();
    }catch(e){setFormError(e instanceof Error?e.message:'Không gửi được yêu cầu.');}finally{setBusy(false);}
  }
  if(loading)return <Skeleton className="h-64 w-full"/>;
  return <section className="space-y-3 rounded-lg border border-border bg-white p-5 shadow-sm">
    {error&&<div role="alert" className="text-sm text-red-700">{error} <Button size="sm" variant="outline" onClick={()=>void load()}>Thử lại</Button></div>}
    <div className="space-y-2 rounded-md border border-border bg-slate-50 p-3">
      <p className="text-sm font-semibold">Kỳ thanh toán tháng {month.slice(5)}/{month.slice(0,4)}</p>
      {monthPaid?<p className="text-sm text-emerald-700">Đã đóng đủ tháng này. Kỳ mới mở từ ngày 01 tháng sau.</p>:<p className="text-sm text-muted">Có thể đóng bất cứ ngày nào trong tháng sau khi chủ trọ chốt đủ điện, nước.</p>}
      {!currentInvoices.length&&<Button className="w-full" disabled={issuing||Boolean(error)} onClick={()=>void issueCurrent()}>{issuing?'Đang lập hóa đơn...':'Lập hóa đơn tháng này'}</Button>}
      {issueError&&<p role="alert" className="text-sm text-red-700">{issueError}</p>}
    </div>
    {unpaid.length>0&&<div className="flex items-center gap-2 rounded-md bg-blue-50 p-3 text-sm text-blue-800"><Bell className="h-4 w-4 shrink-0"/>Bạn có {unpaid.length} hóa đơn cần thanh toán.</div>}
    {!invoice?<p className="text-sm text-muted">Chưa có hóa đơn được chủ trọ phát hành.</p>:<>
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-lg font-semibold text-charcoal"><Receipt className="h-5 w-5"/>Hóa đơn {invoice.periodLabel}</h2><span className={'rounded-full px-2 py-1 text-xs font-medium '+(invoice.outstandingVnd===0?'bg-emerald-100 text-emerald-700':'bg-amber-100 text-amber-800')}>{invoice.outstandingVnd===0?'Đã thanh toán':pending?'Chờ xác nhận':invoice.status==='overdue'?'Quá hạn':invoice.paidVnd>0?'Đã đóng một phần':'Chưa thanh toán'}</span></div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted"><p>Phòng {invoice.roomCode} · Hạn đóng {date(invoice.dueOn)}</p><select aria-label="Chọn hóa đơn" className="rounded border p-1" value={invoice.id} onChange={e=>setSelected(e.target.value)} disabled={open}>{invoices.map(i=><option key={i.id} value={i.id}>{i.periodLabel} · {i.roomCode}</option>)}</select></div>
      <dl className="space-y-3 border-y border-border py-4 text-sm">{Object.entries(labels).filter(([key])=>key!=='surcharge'||invoice.lines.some(l=>l.kind===key)).map(([key,label])=><div key={key} className="flex justify-between gap-3"><dt className="text-muted">{label}{key==='rent'&&invoice.lines.find(l=>l.kind==='rent')?.unitLabel.match(/\d+\/\d+/)&&<span className="block text-xs">({invoice.lines.find(l=>l.kind==='rent')?.unitLabel})</span>}</dt><dd className="font-medium">{paymentMoney(invoice.lines.filter(l=>l.kind===key).reduce((sum,l)=>sum+l.amountVnd,0))}</dd></div>)}<div className="flex justify-between font-medium"><dt>Tổng hóa đơn</dt><dd>{paymentMoney(invoice.currentTotalVnd)}</dd></div>{invoice.paidVnd>0&&<div className="flex justify-between text-emerald-700"><dt>Đã thu</dt><dd>{paymentMoney(invoice.paidVnd)}</dd></div>}</dl>
      <p className="text-sm text-muted">Tổng tiền cần thanh toán</p><p className="text-3xl font-semibold text-blue-600">{paymentMoney(invoice.outstandingVnd)}</p>
      {pending&&<p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">Đã gửi yêu cầu {paymentMoney(pending.amountVnd)}. Chờ chủ trọ kiểm tra và xác nhận đã nhận tiền.</p>}
      {!pending&&rejected&&invoice.outstandingVnd>0&&<p className="text-sm text-red-700">Yêu cầu trước bị từ chối: {rejected.decisionNote}</p>}
      {future&&<p className="rounded bg-slate-50 p-3 text-sm text-muted">Chưa đến tháng thanh toán hóa đơn này.</p>}
      {invoice.outstandingVnd>0&&!pending&&!future&&<Button className="w-full bg-navy text-white" disabled={Boolean(error)} onClick={()=>{setAmount(String(invoice.outstandingVnd));setReference('');setFile(null);setChannel('cash');setSampleConfirmed(false);setFormError('');setOpen(true);}}>Thanh toán</Button>}
      {testPayment&&<div className="space-y-2 rounded-md border border-blue-200 bg-blue-50 p-3 text-sm">
        <strong>{testMethodLabel(testPayment.channel)} · {testPayment.status==='sandbox_paid'?'Đã thanh toán (TEST)':sandboxLabel(testPayment.status)}</strong>
        <p>{paymentMoney(testPayment.amountVnd)} · Không dùng tiền thật, không giảm công nợ thật.</p>
        {testPayment.status==='sandbox_pending'&&sandbox.enabled&&<div className="flex flex-wrap gap-2">
          {testPayment.orderUrl&&<Button variant="outline" size="sm" onClick={()=>window.location.assign(testPayment.orderUrl!)}>Mở lại cổng TEST</Button>}
          <Button variant="outline" size="sm" onClick={()=>void refreshTest(testPayment.id)}>Kiểm tra kết quả</Button>
        </div>}
        {sandboxError&&<p role="alert" className="text-red-700">{sandboxError}</p>}
      </div>}
      {invoice.payments.length>0&&<div className="border-t pt-3 text-sm"><h3 className="font-medium">Lịch sử đã xác nhận</h3>{invoice.payments.map(p=><p className="mt-2 flex justify-between text-xs" key={p.id}><span>{date(p.receivedAt)} · {p.channel==='cash'?'Tiền mặt':'Chuyển khoản'}</span><strong>{paymentMoney(p.amountVnd)}</strong></p>)}</div>}
    </>}
    <Dialog open={open} onOpenChange={v=>{if(!busy)setOpen(v);}}><DialogHeader><DialogTitle>Thanh toán hóa đơn</DialogTitle><DialogDescription>{isLocalTest?'Chế độ mô phỏng. Không chuyển tiền hoặc kết nối ngân hàng thật.':'Chủ trọ xác nhận sau khi thực nhận tiền. Giao dịch Sandbox không trừ công nợ thật.'}</DialogDescription></DialogHeader>
      <form className="space-y-3" onSubmit={e=>{e.preventDefault();void submit();}}>
        <label className="block text-sm">Phương thức<select className="mt-1 w-full rounded border p-2" value={channel} onChange={e=>{setChannel(e.target.value as typeof channel);setSampleConfirmed(false);setFormError('');}} disabled={busy}>
          <option value="cash">Tiền mặt</option>
          <option value="bank_test" disabled={!sandbox.localTestEnabled}>Chuyển khoản (TEST)</option>
          <option value="zalopay_test" disabled={!sandbox.localTestEnabled}>ZaloPay (TEST)</option>
          {bankReady&&<option value="bank_manual">Chuyển khoản thật (chủ trọ xác nhận)</option>}
          {sandbox.enabled&&<option value="zalopay_sandbox">ZaloPay Sandbox (API kiểm thử)</option>}
        </select></label>
        <label className="block text-sm">Số tiền (VND)<input type="number" min="1" max={invoice?.outstandingVnd} step="1" required className="mt-1 w-full rounded border p-2" value={isLocalTest||channel==='zalopay_sandbox'?String(invoice?.outstandingVnd??0):amount} disabled={busy||isLocalTest||channel==='zalopay_sandbox'} onChange={e=>setAmount(e.target.value)}/></label>
        {isLocalTest?<div className="space-y-3 rounded-md border border-blue-200 bg-blue-50 p-3 text-sm">
          <strong>THANH TOÁN MÔ PHỎNG — KHÔNG MẤT TIỀN</strong>
          {channel==='bank_test'?<><p>Ngân hàng: Ngân hàng kiểm thử HKDN (giả lập)</p><p>Mã tài khoản: HKDN-TEST</p><p>Nội dung: TEST {invoice?.invoiceNumber}</p><p>Không cần chuyển khoản hoặc tải chứng từ thật.</p></>:<><p>Thẻ ATM mẫu: 9704540000000062 · NGUYEN VAN A · 10/18</p>
          <label className="block">Số thẻ kiểm thử<input className="mt-1 w-full rounded border bg-white p-2" inputMode="numeric" autoComplete="off" value={testCard} maxLength={22} onChange={e=>setTestCard(e.target.value)} disabled={busy}/></label>
          <label className="block">Chủ thẻ kiểm thử<input className="mt-1 w-full rounded border bg-white p-2" autoComplete="off" value={testName} maxLength={80} onChange={e=>setTestName(e.target.value)} disabled={busy}/></label>
          <label className="block">Ngày phát hành (MM/YY)<input className="mt-1 w-full rounded border bg-white p-2" autoComplete="off" value={testDate} maxLength={5} onChange={e=>setTestDate(e.target.value)} disabled={busy}/></label>
          <p>Không nhập thông tin thẻ thật. Đây không phải cổng ZaloPay chính thức. Dữ liệu nhập chỉ kiểm tra trên trình duyệt, không gửi lên máy chủ.</p>
          {!sampleCardValid&&<p className="text-red-700">Thông tin phải khớp với thẻ mẫu phía trên.</p>}</>}
          <label className="flex gap-2 items-start"><input type="checkbox" checked={sampleConfirmed} onChange={e=>setSampleConfirmed(e.target.checked)} disabled={busy}/><span>Tôi xác nhận thanh toán bằng dữ liệu TEST, không sử dụng tiền thật.</span></label>
          {testPayment?.status==='sandbox_paid'&&<p className="font-medium text-emerald-700">Hóa đơn này đã thanh toán thử; không thể thanh toán thử lần nữa.</p>}
          {testPayment?.status==='sandbox_pending'&&<p className="font-medium">Hóa đơn đang có giao dịch thử chờ xử lý.</p>}
        </div>:channel==='zalopay_sandbox'?<div className="rounded bg-blue-50 p-3 text-sm"><strong>Chế độ TEST – không trừ tiền thật.</strong><p>Nhập thẻ ATM kiểm thử trên trang ZaloPay, không nhập thẻ thật. Kết quả được lưu riêng với hóa đơn, không tính vào sổ quỹ.</p><p>Số thẻ: 9704540000000062 · NGUYEN VAN A · 10/18</p></div>:channel==='cash'?<p className="rounded bg-slate-50 p-3 text-sm">Giao tiền trực tiếp cho chủ trọ và gửi yêu cầu xác nhận.</p>:<><div className="rounded bg-blue-50 p-3 text-sm"><p>Ngân hàng: {bank?.bankName}</p><p>Số tài khoản: {bank?.accountNumber}</p><p>Chủ tài khoản: {bank?.accountName}</p><p>Nội dung: {invoice?.invoiceNumber}</p></div><label className="block text-sm">Mã giao dịch<input required maxLength={120} className="mt-1 w-full rounded border p-2" value={reference} onChange={e=>setReference(e.target.value)}/></label><label className="block text-sm">Chứng từ (ảnh/PDF)<input required type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="mt-1 w-full text-sm" onChange={e=>setFile(e.target.files?.[0]??null)}/></label></>}
        {formError&&<p role="alert" className="text-sm text-red-700">{formError}</p>}
        <Button type="submit" disabled={busy||future||Boolean(pending)||Boolean(error)||(isLocalTest&&(!sampleConfirmed||(channel==='zalopay_test'&&!sampleCardValid)||!sandbox.localTestEnabled||testPayment?.status==='sandbox_paid'||testPayment?.status==='sandbox_pending'))||(channel==='zalopay_sandbox'&&testPayment?.status==='sandbox_paid')} className="w-full">{busy?'Đang xử lý...':isLocalTest?'Thanh toán thử (TEST)':channel==='zalopay_sandbox'?'Mở thanh toán TEST':'Gửi yêu cầu xác nhận'}</Button>
      </form>
    </Dialog>
  </section>;
}
