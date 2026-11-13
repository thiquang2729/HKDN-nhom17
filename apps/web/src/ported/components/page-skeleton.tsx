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

function ResidentSkeleton() {
  return <main className="mx-auto min-h-screen max-w-md space-y-4 border-x border-border bg-paper p-4" role="status" aria-label="Đang tải trang cư dân" aria-busy="true">
    <header className="flex items-center justify-between border-b border-border bg-white p-3"><div className="space-y-2"><Skeleton className="h-4 w-24"/><Skeleton className="h-3 w-32"/></div><Skeleton className="h-9 w-24"/></header>
    <Skeleton className="h-40 w-full"/><Skeleton className="h-28 w-full"/><Skeleton className="h-44 w-full"/><Skeleton className="h-36 w-full"/>
  </main>;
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
