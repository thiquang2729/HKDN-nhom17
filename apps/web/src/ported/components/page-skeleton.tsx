import { Skeleton } from '@/components/ui/skeleton';
import { useLocation } from 'react-router-dom';

function AdminSkeleton() {
  return <div className="min-h-screen bg-paper md:flex" role="status" aria-label="Đang tải trang quản trị" aria-busy="true">
    <aside className="hidden w-60 shrink-0 border-r border-border bg-white p-4 md:block">
      <div className="flex items-center gap-3"><Skeleton className="h-9 w-9"/><div className="space-y-2"><Skeleton className="h-3 w-28"/><Skeleton className="h-2.5 w-36"/></div></div>
      <div className="mt-10 space-y-3">{Array.from({length:5},(_,i)=><Skeleton key={i} className="h-9 w-full"/>)}</div>
    </aside>
    <div className="min-w-0 flex-1">
      <header className="flex h-14 items-center justify-between border-b border-border bg-white px-6"><Skeleton className="h-8 w-72"/><Skeleton className="h-8 w-36"/></header>
      <main className="space-y-5 p-6" aria-busy="true">
        <div className="space-y-2 border-b border-border pb-5"><Skeleton className="h-3 w-48"/><Skeleton className="h-7 w-44"/><Skeleton className="h-4 w-80"/></div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{Array.from({length:4},(_,i)=><Skeleton key={i} className="h-36 w-full"/>)}</div>
        <div className="grid gap-5 xl:grid-cols-2">{Array.from({length:2},(_,i)=><Skeleton key={i} className="h-64 w-full"/>)}</div>
        <Skeleton className="h-52 w-full"/>
      </main>
    </div>
  </div>;
}

export function ResidentCardSkeleton({ rows = 4, large = false, className = '' }: { rows?: number; large?: boolean; className?: string }) {
  return (
    <section className={`space-y-4 rounded-xl border border-border bg-white p-4 shadow-xs ${className}`} aria-busy="true">
      <div className="flex items-center gap-3">
        <Skeleton className="h-9 w-9 shrink-0 rounded-lg" />
        <div className="flex-1 space-y-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-1/3" /></div>
      </div>
      {large && <Skeleton className="h-24 w-full rounded-lg" />}
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center justify-between gap-3 border-t border-border pt-3">
          <Skeleton className="h-3 w-2/5" /><Skeleton className="h-3 w-1/4" />
        </div>
      ))}
    </section>
  );
}

export function ResidentContentSkeleton() {
  const { pathname } = useLocation();
  const account = pathname.startsWith('/resident/account');
  const feed = pathname.startsWith('/resident/notices') || pathname.startsWith('/resident/tickets');
  return (
    <div role="status" aria-label="Đang tải trang cư dân" aria-busy="true" className={account ? 'mx-auto grid max-w-4xl gap-4 lg:grid-cols-2' : feed ? 'mx-auto max-w-2xl space-y-3' : 'mx-auto grid max-w-lg gap-4 lg:max-w-none lg:grid-cols-12'}>
      {account ? <>
        <div className="space-y-4"><ResidentCardSkeleton rows={2} large /><ResidentCardSkeleton rows={5} /></div>
        <div className="space-y-4"><ResidentCardSkeleton rows={5} /><ResidentCardSkeleton rows={3} /></div>
      </> : feed ? <>
        <ResidentCardSkeleton rows={1} />
        {[0, 1, 2].map((i) => <ResidentCardSkeleton key={i} rows={2} large />)}
      </> : <>
        <div className="space-y-4 lg:col-span-5"><ResidentCardSkeleton rows={3} large /><ResidentCardSkeleton rows={5} /><ResidentCardSkeleton rows={3} /></div>
        <div className="space-y-4 lg:col-span-7"><ResidentCardSkeleton rows={5} large /><div className="grid gap-4 md:grid-cols-2"><ResidentCardSkeleton rows={3} large /><ResidentCardSkeleton rows={3} large /></div></div>
      </>}
    </div>
  );
}

export function ResidentSkeleton() {
  return <div className="mx-auto flex min-h-screen w-full max-w-md flex-col border-x border-border bg-slate-50 lg:max-w-none lg:border-x-0" aria-busy="true">
    <header className="bg-primary px-4">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between lg:h-16">
        <Skeleton className="h-8 w-24 bg-white/20" />
        <div className="hidden gap-3 lg:flex"><Skeleton className="h-8 w-24 bg-white/20" /><Skeleton className="h-8 w-24 bg-white/20" /></div>
        <div className="flex items-center gap-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-7 w-7 rounded-full bg-white/20" />)}</div>
      </div>
    </header>
    <main className="mx-auto w-full max-w-5xl flex-1 p-4 lg:p-6"><ResidentContentSkeleton /></main>
    <div className="mt-auto grid grid-cols-4 gap-3 border-t border-border bg-white p-3 lg:hidden">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-8 w-full" />)}</div>
  </div>;
}

function AuthSkeleton() {
  return <main className="min-h-screen bg-paper px-4 py-16" role="status" aria-label="Đang tải trang" aria-busy="true">
    <Skeleton className="mx-auto mb-16 h-9 w-28"/>
    <section className="mx-auto max-w-lg space-y-6 border border-border bg-white p-8">
      <div className="space-y-3 text-center"><Skeleton className="mx-auto h-14 w-14"/><Skeleton className="mx-auto h-8 w-44"/><Skeleton className="mx-auto h-4 w-72"/></div>
      <Skeleton className="h-11 w-full"/><Skeleton className="h-11 w-full"/><Skeleton className="h-12 w-full"/>
    </section>
  </main>;
}

export function RouteSkeleton() {
  const { pathname } = useLocation();
  if (pathname.startsWith('/admin')) return <AdminSkeleton/>;
  if (pathname.startsWith('/resident')) return <ResidentSkeleton/>;
  return <AuthSkeleton/>;
}

export function TableSkeleton({ rows = 5, columns = 5 }: { rows?: number; columns?: number }) {
  return <div className="overflow-hidden border border-border bg-white" role="status" aria-label="Đang tải dữ liệu">
    <div className="flex gap-4 border-b border-border bg-paper px-4 py-3">{Array.from({length:columns},(_,i)=><Skeleton key={i} className="h-3 flex-1"/>)}</div>
    <div className="divide-y divide-border">{Array.from({length:rows},(_,row)=><div key={row} className="flex gap-4 px-4 py-4">{Array.from({length:columns},(_,col)=><Skeleton key={col} className={`h-4 flex-1 ${col===0?'max-w-32':''}`}/>)}</div>)}</div>
  </div>;
}
