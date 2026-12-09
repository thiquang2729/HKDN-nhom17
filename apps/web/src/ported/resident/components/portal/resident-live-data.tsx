import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Bell, Droplet, Zap, ChevronRight, Paperclip } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { usePortalSession } from '@/ported/resident/components/auth/PortalSessionGate';
import { fetchWithSessionRefresh } from '@/features/admin/lib/tenant-context';
import { resolveResidentTenantId } from '@/ported/resident/lib/resident-api';

export type ResidentReading = {
  id: string;
  roomCode: string;
  utility: 'electricity' | 'water';
  periodCode: string;
  periodLabel: string;
  previousValue: number;
  currentValue: number;
  consumption: number;
  unit: string;
  readAt: string;
  amountVnd: number | null;
  billed: boolean;
};

export type ResidentNoticeAttachment = {
  id: string;
  fileId?: string | null;
  evidenceCode?: string;
  fileName: string;
  url: string | null;
  mimeType?: string | null;
  mediaKind?: string | null;
  byteSize?: number | null;
};

export type ResidentNotice = {
  id: string;
  title: string;
  body: string;
  importance: string;
  revision?: number;
  publishedAt: string;
  expiresAt?: string | null;
  readAt: string | null;
  publishedByName: string | null;
  attachments: ResidentNoticeAttachment[];
};

type Live = {
  readings: ResidentReading[];
  notices: ResidentNotice[];
  unreadCount: number;
  loading: boolean;
  readingError: string;
  noticeError: string;
  refresh: () => void;
  markRead: (id: string) => Promise<void>;
};

const LiveContext = createContext<Live | null>(null);

export function useResidentLive() {
  const ctx = useContext(LiveContext);
  if (!ctx) throw new Error('ResidentLiveProvider is missing');
  return ctx;
}

const format = (v: number) =>
  new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 3 }).format(v);
const money = (v: number) => `${format(v)} đ`;
const date = (s: string) =>
  new Date(s).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });

async function request<T>(
  tenantId: string,
  url: string,
  init: RequestInit = {},
): Promise<T> {
  if (!tenantId) throw new Error('Không xác định được cơ sở đang thuê.');
  const res = await fetchWithSessionRefresh(`/api/v1${url}`, {
    ...init,
    credentials: 'include',
    cache: 'no-store',
    headers: { 'X-Tenant-Id': tenantId, ...init.headers },
  });
  const body = (await res.json().catch(() => null)) as { detail?: string } | null;
  if (!res.ok) throw new Error(body?.detail ?? 'Không tải được dữ liệu.');
  return body as T;
}

export function ResidentLiveProvider({ children }: { children: ReactNode }) {
  const user = usePortalSession();
  const tenantId = resolveResidentTenantId(user);
  const [readings, setReadings] = useState<ResidentReading[]>([]);
  const [notices, setNotices] = useState<ResidentNotice[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [readingError, setReadingError] = useState('');
  const [noticeError, setNoticeError] = useState('');
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => { setLoading(true); setRevision((n) => n + 1); }, []);

  useEffect(() => {
    let active = true;
    let running = false;
    const controller = new AbortController();
    const load = async () => {
      if (running) return;
      running = true;
      const [meter, news] = await Promise.allSettled([
        request<{ data: ResidentReading[] }>(tenantId, '/me/resident/meter-readings', {
          signal: controller.signal,
        }),
        request<{ data: ResidentNotice[]; unreadCount: number }>(
          tenantId,
          '/me/resident/notices',
          { signal: controller.signal },
        ),
      ]);
      if (!active) return;
      if (meter.status === 'fulfilled') {
        setReadings(meter.value.data);
        setReadingError('');
      } else {
        setReadingError(
          meter.reason instanceof Error
            ? meter.reason.message
            : 'Không tải được điện nước.',
        );
      }
      if (news.status === 'fulfilled') {
        setNotices(news.value.data);
        setUnreadCount(news.value.unreadCount);
        setNoticeError('');
      } else {
        setNoticeError(
          news.reason instanceof Error
            ? news.reason.message
            : 'Không tải được thông báo.',
        );
      }
      setLoading(false);
      running = false;
    };
    void load();
    const interval = window.setInterval(() => {
      if (!document.hidden) void load();
    }, 30_000);
    const focus = () => void load();
    window.addEventListener('focus', focus);
    document.addEventListener('visibilitychange', focus);
    return () => {
      active = false;
      controller.abort();
      window.clearInterval(interval);
      window.removeEventListener('focus', focus);
      document.removeEventListener('visibilitychange', focus);
    };
  }, [tenantId, revision]);

  const markRead = async (id: string) => {
    await request(tenantId, `/me/resident/notices/${id}/read`, { method: 'POST' });
    setRevision((n) => n + 1);
  };

  return (
    <LiveContext.Provider
      value={{
        readings,
        notices,
        unreadCount,
        loading,
        readingError,
        noticeError,
        refresh,
        markRead,
      }}
    >
      {children}
    </LiveContext.Provider>
  );
}

export function noticeImportanceLabel(importance: string): string | null {
  if (importance === 'urgent') return 'Khẩn cấp';
  if (importance === 'important') return 'Quan trọng';
  return null;
}

export function isImageAttachment(att: ResidentNoticeAttachment): boolean {
  if (att.mediaKind === 'image') return true;
  if (att.mimeType?.startsWith('image/')) return true;
  return /\.(png|jpe?g|webp|gif)$/i.test(att.fileName);
}

export function ResidentUsageCard({ kind }: { kind: 'electricity' | 'water' }) {
  const { readings, loading, readingError, refresh } = useResidentLive();
  const [selectedId, setSelectedId] = useState('');
  const [details, setDetails] = useState(false);
  const rows = readings
    .filter((r) => r.utility === kind)
    .sort((a, b) => a.periodCode.localeCompare(b.periodCode))
    .slice(-6);
  const reading = rows.find((r) => r.id === selectedId) ?? rows.at(-1);
  const selectedIndex = rows.findIndex((r) => r.id === reading?.id);
  const previous = rows[selectedIndex - 1];
  const change =
    previous && previous.consumption > 0 && reading
      ? Math.round(
          ((reading.consumption - previous.consumption) / previous.consumption) * 100,
        )
      : null;
  const max = Math.max(...rows.map((r) => r.consumption), 1);
  const Icon = kind === 'electricity' ? Zap : Droplet;
  const label = kind === 'electricity' ? 'Điện' : 'Nước';
  const unit = kind === 'electricity' ? 'kWh' : 'm³';

  const isElec = kind === 'electricity';

  return (
    <section className="space-y-3 rounded-xl border border-border bg-white p-4 shadow-xs">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <span
              className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                isElec
                  ? 'bg-amber-50 text-amber-600'
                  : 'bg-sky-50 text-sky-600'
              }`}
            >
              <Icon className="h-4 w-4" />
            </span>
            <span>
              {label}
              {reading ? ` · ${reading.periodLabel}` : ''}
            </span>
          </h3>
        </div>
        {rows.length > 0 && (
          <select
            aria-label={`Chọn kỳ ${label}`}
            className="rounded-lg border border-border bg-white p-2 text-xs text-charcoal"
            value={reading?.id ?? ''}
            onChange={(e) => setSelectedId(e.target.value)}
          >
            {rows.map((r) => (
              <option key={r.id} value={r.id}>
                {r.periodLabel}
              </option>
            ))}
          </select>
        )}
      </div>
      {reading && (
        <p className="text-2xl font-semibold text-charcoal tabular-nums">
          {format(reading.consumption)}{' '}
          <span className="whitespace-nowrap text-sm font-normal text-muted-foreground">
            {unit} · cả phòng
          </span>
        </p>
      )}
      {readingError && (
        <p role="alert" className="text-xs text-red-700">
          {readingError}{' '}
          <Button size="sm" variant="ghost" onClick={refresh}>
            Thử lại
          </Button>
        </p>
      )}
      {loading ? (
        <div role="status" aria-label="Đang tải chỉ số" className="space-y-3"><Skeleton className="h-7 w-2/3" /><Skeleton className="h-20 w-full" /><Skeleton className="h-28 w-full" /></div>
      ) : !reading ? (
        <p className="text-sm text-muted-foreground">
          Chưa có chỉ số {label.toLowerCase()} được chủ trọ ghi nhận cho phòng của bạn.
        </p>
      ) : (
        <>
          {change !== null && (
            <p className="text-xs text-muted-foreground">
              {change === 0
                ? 'Không đổi'
                : `${format(Math.abs(change))}% ${change > 0 ? 'tăng' : 'giảm'}`}{' '}
              so với kỳ trước
            </p>
          )}
          <div
            className={`space-y-2 rounded-lg border p-3 text-xs ${
              isElec
                ? 'border-amber-100 bg-amber-50/40'
                : 'border-sky-100 bg-sky-50/40'
            }`}
          >
            <div className="flex justify-between">
              <span className="text-muted-foreground">Chỉ số cũ / mới</span>
              <strong className="tabular-nums text-charcoal">
                {format(reading.previousValue)} / {format(reading.currentValue)}
              </strong>
            </div>
            <div className="flex items-start justify-between gap-2">
              <span className="min-w-0 text-muted-foreground">
                {reading.billed
                  ? 'Tiền trên hóa đơn của bạn'
                  : 'Tiền dự kiến cả phòng'}
              </span>
              <strong className="shrink-0 text-right tabular-nums text-charcoal">
                {reading.amountVnd === null
                  ? 'Chưa có đơn giá'
                  : <span className="whitespace-nowrap">{money(reading.amountVnd)}</span>}
              </strong>
            </div>
            <p className="text-muted-foreground">
              Ghi nhận: {date(reading.readAt)}
            </p>
          </div>
          <div className="border-t border-border pt-3">
            <p className="mb-2 text-xs text-muted-foreground">
              {rows.length} kỳ có dữ liệu gần nhất · {unit}
            </p>
            <div className="flex h-28 items-end gap-2">
              {rows.map((r) => (
                <button
                  type="button"
                  key={r.id}
                  className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1"
                  aria-label={`${r.periodLabel} ${format(r.consumption)} ${unit}`}
                  onClick={() => setSelectedId(r.id)}
                >
                  <span className="text-[10px] tabular-nums text-charcoal">
                    {format(r.consumption)}
                  </span>
                  <span
                    style={{ height: Math.max(2, (r.consumption / max) * 70) }}
                    className={`w-full max-w-12 rounded-t-md ${
                      r.id === reading.id
                        ? isElec
                          ? 'bg-amber-500'
                          : 'bg-sky-600'
                        : isElec
                          ? 'bg-amber-200'
                          : 'bg-sky-200'
                    }`}
                  />
                  <span className="max-w-full truncate text-[10px] text-muted-foreground">
                    {r.periodCode}
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div className="border-t border-border pt-2 text-right">
            <Button size="sm" variant="ghost" onClick={() => setDetails(true)}>
              Chi tiết <ChevronRight className="size-4" />
            </Button>
          </div>
        </>
      )}
      <Dialog open={details} onOpenChange={setDetails}>
        <DialogHeader>
          <DialogTitle>Chỉ số {label.toLowerCase()} thực tế</DialogTitle>
          <DialogDescription>
            Chỉ số phòng trong thời gian bạn đang thuê.
          </DialogDescription>
        </DialogHeader>
        <div className="divide-y divide-border">
          {rows
            .slice()
            .reverse()
            .map((r) => (
              <div key={r.id} className="py-3 text-sm">
                <p className="font-semibold text-charcoal">
                  {r.periodLabel} · Phòng {r.roomCode}
                </p>
                <p className="text-muted-foreground tabular-nums">
                  Cũ {format(r.previousValue)} → mới {format(r.currentValue)} (
                  {format(r.consumption)} {unit})
                </p>
                <p className="tabular-nums text-charcoal">
                  {r.amountVnd === null ? 'Chưa có đơn giá' : money(r.amountVnd)} ·{' '}
                  {r.billed ? 'Đã lập hóa đơn' : 'Dự kiến cả phòng'}
                </p>
              </div>
            ))}
        </div>
      </Dialog>
    </section>
  );
}

export function ResidentNoticesCard({
  onViewAll,
}: {
  onViewAll?: () => void;
}) {
  const { notices, unreadCount, loading, noticeError, refresh, markRead } =
    useResidentLive();
  const [selected, setSelected] = useState<string | null>(null);
  const [readError, setReadError] = useState('');
  const notice = notices.find((n) => n.id === selected);
  const previewNotices = notices.slice(0, 6);

  return (
    <section
      id="resident-notices"
      className="scroll-mt-20 rounded-sm border border-border bg-white p-4 shadow-sm"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-charcoal">Thông báo mới</h3>
        <span className="text-xs text-muted-foreground tabular-nums">
          {unreadCount} chưa đọc / {notices.length}
        </span>
      </div>
      {noticeError && (
        <p role="alert" className="text-xs text-red-700">
          {noticeError}{' '}
          <Button size="sm" variant="ghost" onClick={refresh}>
            Thử lại
          </Button>
        </p>
      )}
      {loading ? (
        <div role="status" aria-label="Đang tải thông báo" className="space-y-3">{[0, 1, 2].map((i) => <div key={i} className="flex gap-3"><Skeleton className="h-9 w-9 shrink-0 rounded-full" /><div className="flex-1 space-y-2"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-3 w-full" /></div></div>)}</div>
      ) : previewNotices.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Chưa có thông báo nào từ chủ trọ.
        </p>
      ) : (
        <div className="max-h-64 divide-y divide-border overflow-y-auto">
          {previewNotices.map((n) => {
            const importanceText = noticeImportanceLabel(n.importance);
            return (
              <button
                key={n.id}
                type="button"
                className="flex w-full items-start gap-3 py-3 text-left transition-colors hover:bg-slate-50/70"
                onClick={() => {
                  setSelected(n.id);
                  setReadError('');
                  if (!n.readAt) {
                    void markRead(n.id).catch((e) =>
                      setReadError(
                        e instanceof Error
                          ? e.message
                          : 'Không đánh dấu đã đọc được.',
                      ),
                    );
                  }
                }}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                    n.readAt
                      ? 'bg-slate-100 text-muted-foreground'
                      : 'bg-blue-50 text-blue-700'
                  }`}
                >
                  <Bell size={16} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-charcoal">
                    <span className="break-words">{n.title}</span>
                    {!n.readAt && (
                      <span className="text-xs font-medium text-blue-600">
                        · Mới
                      </span>
                    )}
                    {importanceText && (
                      <Badge
                        variant={
                          n.importance === 'urgent' ? 'destructive' : 'secondary'
                        }
                        className="text-[10px]"
                      >
                        {importanceText}
                      </Badge>
                    )}
                  </span>
                  <span className="mt-0.5 block line-clamp-2 text-xs text-muted-foreground">
                    {n.body}
                  </span>
                  <span className="mt-1 flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
                    <span>{date(n.publishedAt)}</span>
                    {n.attachments.length > 0 && (
                      <span className="inline-flex items-center gap-0.5">
                        <Paperclip className="h-3 w-3" />
                        {n.attachments.length}
                      </span>
                    )}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 self-center text-muted-foreground" />
              </button>
            );
          })}
        </div>
      )}
      {onViewAll && (
        <div className="mt-3 border-t border-border pt-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full"
            onClick={onViewAll}
          >
            Xem tất cả bảng tin
            <ChevronRight className="size-4" />
          </Button>
        </div>
      )}
      <Dialog
        open={Boolean(notice)}
        onOpenChange={(v) => {
          if (!v) setSelected(null);
        }}
      >
        <DialogHeader>
          <DialogTitle>{notice?.title ?? 'Thông báo'}</DialogTitle>
          <DialogDescription>
            {notice
              ? `${notice.publishedByName ? `${notice.publishedByName} · ` : ''}${date(notice.publishedAt)}`
              : ''}
          </DialogDescription>
        </DialogHeader>
        <p className="whitespace-pre-wrap text-sm leading-6 text-charcoal">
          {notice?.body}
        </p>
        {notice && notice.attachments.length > 0 && (
          <div className="space-y-2 border-t border-border pt-3">
            <p className="text-xs font-medium text-muted-foreground">
              Tệp đính kèm ({notice.attachments.length})
            </p>
            {notice.attachments.map((a) =>
              a.url ? (
                <div key={a.id} className="space-y-1.5">
                  {isImageAttachment(a) && (
                    <a
                      href={a.url}
                      target="_blank"
                      rel="noreferrer"
                      className="block overflow-hidden rounded-md border border-border"
                    >
                      <img
                        src={a.url}
                        alt={a.fileName}
                        className="max-h-56 w-full object-contain bg-slate-50"
                      />
                    </a>
                  )}
                  <a
                    href={a.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm text-primary underline underline-offset-4"
                  >
                    <Paperclip className="h-3.5 w-3.5" />
                    {a.fileName}
                  </a>
                </div>
              ) : (
                <p key={a.id} className="text-sm text-muted-foreground">
                  {a.fileName} (không có liên kết)
                </p>
              ),
            )}
          </div>
        )}
        {readError && <p className="text-sm text-red-700">{readError}</p>}
      </Dialog>
    </section>
  );
}
