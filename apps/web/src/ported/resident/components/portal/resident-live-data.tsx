import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Bell, Droplet, Zap, ChevronRight } from 'lucide-react';
import { Dialog, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { usePortalSession } from '@/ported/resident/components/auth/PortalSessionGate';
import { fetchWithSessionRefresh } from '@/features/admin/lib/tenant-context';

type Reading={id:string;roomCode:string;utility:'electricity'|'water';periodCode:string;periodLabel:string;previousValue:number;currentValue:number;consumption:number;unit:string;readAt:string;amountVnd:number|null;billed:boolean};
type Notice={id:string;title:string;body:string;importance:string;publishedAt:string;readAt:string|null;publishedByName:string|null;attachments: {id:string;fileName:string;url:string|null}[]};
type Live={readings:Reading[];notices:Notice[];unreadCount:number;loading:boolean;readingError:string;noticeError:string;refresh:()=>void;markRead:(id:string)=>Promise<void>};
const LiveContext=createContext<Live|null>(null);
export function useResidentLive(){const ctx=useContext(LiveContext);if(!ctx)throw new Error('ResidentLiveProvider is missing');return ctx;}
const format=(v:number)=>new Intl.NumberFormat('vi-VN',{maximumFractionDigits:3}).format(v);
const money=(v:number)=>format(v)+' đ';
const date=(s:string)=>new Date(s).toLocaleString('vi-VN');
async function request<T>(tenantId:string,url:string,init:RequestInit={}):Promise<T>{
  if(!tenantId)throw new Error('Không xác định được cơ sở đang thuê.');
  const res=await fetchWithSessionRefresh('/api/v1'+url,{...init,credentials:'include',cache:'no-store',headers:{'X-Tenant-Id':tenantId,...init.headers}});
  const body=await res.json().catch(()=>null);
  if(!res.ok)throw new Error(body?.detail??'Không tải được dữ liệu.');
  return body as T;
}
export function ResidentLiveProvider({children}:{children:ReactNode}){
  const user=usePortalSession();
  const active=user.memberships.filter(m=>m.status==='active'&&m.role==='resident');
  const saved=localStorage.getItem('hkdn_tenant_id');
  const tenantId=active.find(m=>m.tenantId===saved)?.tenantId??(active.length===1?active[0]?.tenantId:'')??'';
  const [readings,setReadings]=useState<Reading[]>([]);
  const [notices,setNotices]=useState<Notice[]>([]);
  const [unreadCount,setUnreadCount]=useState(0);
  const [loading,setLoading]=useState(true);
  const [readingError,setReadingError]=useState('');
  const [noticeError,setNoticeError]=useState('');
  const [revision,setRevision]=useState(0);
  const refresh=useCallback(()=>setRevision(n=>n+1),[]);
  useEffect(()=>{
    let active=true, running=false;
    const controller=new AbortController();
    const load=async()=>{
      if(running)return;running=true;
      const [meter,news]=await Promise.allSettled([
        request<{data:Reading[]}>(tenantId,'/me/resident/meter-readings',{signal:controller.signal}),
        request<{data:Notice[];unreadCount:number}>(tenantId,'/me/resident/notices',{signal:controller.signal}),
      ]);
      if(!active)return;
      if(meter.status==='fulfilled'){setReadings(meter.value.data);setReadingError('');}else setReadingError(meter.reason instanceof Error?meter.reason.message:'Không tải được điện nước.');
      if(news.status==='fulfilled'){setNotices(news.value.data);setUnreadCount(news.value.unreadCount);setNoticeError('');}else setNoticeError(news.reason instanceof Error?news.reason.message:'Không tải được thông báo.');
      setLoading(false);running=false;
    };
    void load();const interval=window.setInterval(()=>{if(!document.hidden)void load();},5000);
    const focus=()=>void load();window.addEventListener('focus',focus);document.addEventListener('visibilitychange',focus);
    return()=>{active=false;controller.abort();window.clearInterval(interval);window.removeEventListener('focus',focus);document.removeEventListener('visibilitychange',focus);};
  },[tenantId,revision]);
  const markRead=async(id:string)=>{
    await request(tenantId,'/me/resident/notices/'+id+'/read',{method:'POST'});
    refresh();
  };
  return <LiveContext.Provider value={{readings,notices,unreadCount,loading,readingError,noticeError,refresh,markRead}}>{children}</LiveContext.Provider>;
}
export function ResidentUsageCard({kind}:{kind:'electricity'|'water'}){
  const {readings,loading,readingError,refresh}=useResidentLive();
  const [selectedId,setSelectedId]=useState('');
  const [details,setDetails]=useState(false);
  const rows=readings.filter(r=>r.utility===kind).sort((a,b)=>a.periodCode.localeCompare(b.periodCode)).slice(-6);
  const reading=rows.find(r=>r.id===selectedId)??rows.at(-1);
  const selectedIndex=rows.findIndex(r=>r.id===reading?.id);
  const previous=rows[selectedIndex-1];
  const change=previous&&previous.consumption>0&&reading?Math.round((reading.consumption-previous.consumption)/previous.consumption*100):null;
  const max=Math.max(...rows.map(r=>r.consumption),1);
  const Icon=kind==='electricity'?Zap:Droplet;
  const label=kind==='electricity'?'Điện':'Nước';
  const unit=kind==='electricity'?'kWh':'m³';
  return <section className="rounded-sm border border-border bg-white p-4 shadow-sm space-y-3">
    <div className="flex items-start justify-between gap-2"><div><h3 className="flex items-center gap-2 text-sm text-muted"><Icon className="h-4 w-4 text-navy"/>{label}{reading?' · '+reading.periodLabel:''}</h3>{reading&&<p className="mt-1 text-2xl font-semibold text-charcoal">{format(reading.consumption)} <span className="text-sm">{unit} · cả phòng</span></p>}</div>{rows.length>0&&<select aria-label={'Chọn kỳ '+label} className="rounded-sm border border-border p-2 text-xs" value={reading?.id??''} onChange={e=>setSelectedId(e.target.value)}>{rows.map(r=><option key={r.id} value={r.id}>{r.periodLabel}</option>)}</select>}</div>
    {readingError&&<p role="alert" className="text-xs text-red-700">{readingError} <Button size="sm" variant="ghost" onClick={refresh}>Thử lại</Button></p>}
    {loading?<Skeleton className="h-24 w-full"/>:!reading?<p className="text-sm text-muted">Chưa có chỉ số {label.toLowerCase()} được chủ trọ ghi nhận cho phòng của bạn.</p>:<>
      {change!==null&&<p className="text-xs text-muted">{change===0?'Không đổi':format(Math.abs(change))+'% '+(change>0?'tăng':'giảm')} so với kỳ trước</p>}
      <div className="rounded-sm bg-slate-50 p-3 text-xs space-y-2"><div className="flex justify-between"><span>Chỉ số cũ / mới</span><strong>{format(reading.previousValue)} / {format(reading.currentValue)}</strong></div><div className="flex justify-between gap-2"><span>{reading.billed?'Tiền trên hóa đơn của bạn':'Tiền dự kiến cả phòng'}</span><strong>{reading.amountVnd===null?'Chưa có đơn giá':money(reading.amountVnd)}</strong></div><p className="text-muted">Ghi nhận: {date(reading.readAt)}</p></div>
      <div className="border-t border-border pt-3"><p className="mb-2 text-xs text-muted">{rows.length} kỳ có dữ liệu gần nhất · {unit}</p><div className="flex h-28 items-end gap-2">{rows.map(r=><button type="button" key={r.id} className="flex flex-1 min-w-0 flex-col items-center justify-end gap-1" aria-label={r.periodLabel+' '+format(r.consumption)+' '+unit} onClick={()=>setSelectedId(r.id)}><span className="text-[10px]">{format(r.consumption)}</span><span style={{height:Math.max(2,r.consumption/max*70)}} className={'w-full max-w-12 rounded-t-sm '+(r.id===reading.id?'bg-navy':kind==='electricity'?'bg-amber-100':'bg-sky-100')}/><span className="text-[10px] text-muted truncate max-w-full">{r.periodCode}</span></button>)}</div></div>
      <div className="border-t border-border text-right pt-2"><Button size="sm" variant="ghost" onClick={()=>setDetails(true)}>Chi tiết <ChevronRight className="size-4"/></Button></div>
    </>}
    <Dialog open={details} onOpenChange={setDetails}><DialogHeader><DialogTitle>Chỉ số {label.toLowerCase()} thực tế</DialogTitle><DialogDescription>Chỉ số phòng trong thời gian bạn đang thuê.</DialogDescription></DialogHeader><div className="divide-y divide-border">{rows.slice().reverse().map(r=><div key={r.id} className="py-3 text-sm"><p className="font-semibold">{r.periodLabel} · Phòng {r.roomCode}</p><p className="text-muted">Cũ {format(r.previousValue)} → mới {format(r.currentValue)} ({format(r.consumption)} {unit})</p><p>{r.amountVnd===null?'Chưa có đơn giá':money(r.amountVnd)} · {r.billed?'Đã lập hóa đơn':'Dự kiến cả phòng'}</p></div>)}</div></Dialog>
  </section>;
}
export function ResidentNoticesCard(){
  const {notices,unreadCount,loading,noticeError,refresh,markRead}=useResidentLive();
  const [selected,setSelected]=useState<string|null>(null);
  const [readError,setReadError]=useState('');
  const notice=notices.find(n=>n.id===selected);
  return <section id="resident-notices" className="scroll-mt-20 rounded-sm border border-border bg-white p-4 shadow-sm">
    <div className="flex justify-between items-center gap-2 mb-3"><h3 className="text-sm font-semibold">Thông báo mới</h3><span className="text-xs text-muted">{unreadCount} chưa đọc / {notices.length}</span></div>
    {noticeError&&<p role="alert" className="text-xs text-red-700">{noticeError} <Button size="sm" variant="ghost" onClick={refresh}>Thử lại</Button></p>}
    {loading?<Skeleton className="h-20 w-full"/>:notices.length===0?<p className="text-sm text-muted">Chưa có thông báo nào từ chủ trọ.</p>:<div className="max-h-64 overflow-y-auto divide-y divide-border">{notices.map(n=><button key={n.id} type="button" className="flex w-full items-start gap-3 py-3 text-left" onClick={()=>{setSelected(n.id);setReadError('');if(!n.readAt)void markRead(n.id).catch(e=>setReadError(e instanceof Error?e.message:'Không đánh dấu đã đọc được.'));}}><span className={'flex h-8 w-8 shrink-0 items-center justify-center rounded-full '+(n.readAt?'bg-slate-100 text-muted':'bg-blue-50 text-blue-700')}><Bell size={16}/></span><span className="min-w-0 flex-1"><span className="block text-sm font-medium">{n.title}{!n.readAt&&<span className="text-blue-600"> · Mới</span>}</span><span className="block line-clamp-2 text-xs text-muted">{n.body}</span><span className="block text-xs text-muted mt-1">{date(n.publishedAt)}</span></span><ChevronRight className="h-4 w-4 self-center"/></button>)}</div>}
    <Dialog open={Boolean(notice)} onOpenChange={v=>{if(!v)setSelected(null);}}><DialogHeader><DialogTitle>{notice?.title??'Thông báo'}</DialogTitle><DialogDescription>{notice?date(notice.publishedAt):''}</DialogDescription></DialogHeader><p className="whitespace-pre-wrap text-sm">{notice?.body}</p>{notice?.attachments.map(a=>a.url?<a key={a.id} href={a.url} target="_blank" rel="noreferrer" className="block text-blue-700 underline text-sm">{a.fileName}</a>:<p key={a.id} className="text-sm">{a.fileName} (không có liên kết)</p>)}{readError&&<p className="text-sm text-red-700">{readError}</p>}</Dialog>
  </section>;
}
