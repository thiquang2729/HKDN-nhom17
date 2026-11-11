import { useQuery } from '@tanstack/react-query';
import { Building2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

async function checkApi() {
  const response = await fetch('/health/live');
  if (!response.ok) throw new Error('API unavailable');
  const body: unknown = await response.json();
  if (!body || typeof body !== 'object' || !('status' in body) || body.status !== 'ok') throw new Error('Invalid health response');
  return true;
}

export function FoundationPage() {
  const health = useQuery({ queryKey: ['health'], queryFn: checkApi });
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b"><div className="mx-auto flex max-w-5xl items-center gap-3 px-6 py-5"><Building2 aria-hidden="true" className="text-primary" /><span className="font-semibold">HKDN</span><span className="text-sm text-muted-foreground">Quản lý nội bộ</span></div></header>
      <main className="mx-auto max-w-5xl px-6 py-16">
        <p className="mb-3 text-sm font-medium text-primary">NỀN TẢNG DỰ ÁN</p>
        <h1 className="text-3xl font-semibold tracking-tight">Không gian vận hành, được tổ chức rõ ràng.</h1>
        <p className="mt-4 max-w-2xl leading-7 text-muted-foreground">Khung ứng dụng cho một tòa nhà hoặc dãy trọ. Các luồng phòng, cư dân, hợp đồng và tài chính sẽ được phát triển theo từng module.</p>
        <section aria-labelledby="status-title" className="mt-10 rounded-xl border bg-card p-6">
          <h2 id="status-title" className="font-semibold">Kết nối hệ thống</h2>
          <p role="status" className="my-4 text-sm text-muted-foreground">{health.isPending ? 'Đang kiểm tra API…' : health.isError ? 'Chưa kết nối được API. Hãy khởi động backend.' : 'API đang hoạt động. Đây là kiểm tra liveness, không phải trạng thái database.'}</p>
          <Button variant="outline" disabled={health.isFetching} onClick={() => void health.refetch()}><RefreshCw aria-hidden="true" className="size-4" />Kiểm tra lại</Button>
        </section>
        <p className="mt-6 text-sm text-muted-foreground">Chưa có dữ liệu mẫu, tài khoản mặc định hoặc chức năng nghiệp vụ được kích hoạt.</p>
      </main>
    </div>
  );
}
