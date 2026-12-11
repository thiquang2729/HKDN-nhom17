import * as React from 'react';
import { Bell, CreditCard, Wrench } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Popover, PopoverTrigger } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/toast';
import { fetchWithSessionRefresh } from '@/features/admin/lib/tenant-context';
import { cn } from '@/lib/utils';

export type AdminNotificationKind = 'bank_payment' | 'ticket_created';

export interface AdminNotificationItem {
  id: string;
  kind: AdminNotificationKind;
  title: string;
  description: string;
  href: string;
  createdAt: string;
}

function seenStorageKey(tenantId: string): string {
  return `hkdn.admin.notifications.seenAt:${tenantId}`;
}

function readSeenAt(tenantId: string): number {
  if (typeof window === 'undefined') return Date.now();
  const raw = window.localStorage.getItem(seenStorageKey(tenantId));
  const parsed = raw ? Number(raw) : NaN;
  if (Number.isFinite(parsed) && parsed > 0) return parsed;
  const now = Date.now();
  window.localStorage.setItem(seenStorageKey(tenantId), String(now));
  return now;
}

function writeSeenAt(tenantId: string, ts: number): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(seenStorageKey(tenantId), String(ts));
}

function formatNotificationTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Vừa xong';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} phút trước`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} giờ trước`;
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function AdminNotificationsBell({ tenantId }: { tenantId: string }) {
  const navigate = useNavigate();
  const [open, setOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [items, setItems] = React.useState<AdminNotificationItem[]>([]);
  const [seenAt, setSeenAt] = React.useState<number>(() => readSeenAt(tenantId));
  const toastedIdsRef = React.useRef<Set<string>>(new Set());
  const initializedRef = React.useRef(false);

  const showRealtimeToast = React.useCallback(
    (item: AdminNotificationItem) => {
      if (toastedIdsRef.current.has(item.id)) return;
      toastedIdsRef.current.add(item.id);
      toast.add({
        type: item.kind === 'bank_payment' ? 'success' : 'info',
        title: item.title,
        description: item.description,
        timeout: 6000,
        actionProps: {
          children: 'Xem',
          onClick: () => {
            navigate(item.href);
          },
        },
      });
    },
    [navigate],
  );

  const loadNotifications = React.useCallback(
    async (isBackgroundRefresh = false) => {
      if (!isBackgroundRefresh) setLoading(true);
      try {
        const res = await fetchWithSessionRefresh('/api/v1/me/admin/notifications', {
          credentials: 'include',
          cache: 'no-store',
          headers: { 'X-Tenant-Id': tenantId },
        });
        if (!res.ok) return;
        const json = (await res.json().catch(() => null)) as {
          data?: { items?: AdminNotificationItem[] };
        } | null;
        const fetched = json?.data?.items ?? [];

        if (!initializedRef.current) {
          for (const item of fetched) {
            toastedIdsRef.current.add(item.id);
          }
          initializedRef.current = true;
        } else {
          for (const item of fetched) {
            if (!toastedIdsRef.current.has(item.id)) {
              showRealtimeToast(item);
            }
          }
        }
        setItems(fetched);
      } catch {
        // Giữ nguyên danh sách hiện tại nếu mạng tạm gián đoạn
      } finally {
        if (!isBackgroundRefresh) setLoading(false);
      }
    },
    [showRealtimeToast, tenantId],
  );

  React.useEffect(() => {
    initializedRef.current = false;
    toastedIdsRef.current = new Set();
    setSeenAt(readSeenAt(tenantId));
    void loadNotifications(false);
  }, [tenantId, loadNotifications]);

  React.useEffect(() => {
    if (!tenantId) return;

    let es: EventSource | null = null;
    try {
      es = new EventSource(
        `/api/v1/me/admin/notifications/stream?tenantId=${encodeURIComponent(tenantId)}`,
        { withCredentials: true },
      );
      es.addEventListener('notification', (event) => {
        try {
          const item = JSON.parse((event as MessageEvent<string>).data) as AdminNotificationItem;
          if (!item?.id) return;
          setItems((prev) => {
            if (prev.some((existing) => existing.id === item.id)) return prev;
            return [item, ...prev].slice(0, 25);
          });
          showRealtimeToast(item);
        } catch {
          // Bỏ qua sự kiện SSE không hợp lệ
        }
      });
    } catch {
      es = null;
    }

    const fallbackInterval = window.setInterval(() => {
      void loadNotifications(true);
    }, 30_000);

    return () => {
      es?.close();
      window.clearInterval(fallbackInterval);
    };
  }, [tenantId, loadNotifications, showRealtimeToast]);

  const unreadCount = React.useMemo(
    () => items.filter((item) => new Date(item.createdAt).getTime() > seenAt).length,
    [items, seenAt],
  );

  const markAllRead = React.useCallback(() => {
    const latestTs = items.reduce((max, item) => {
      const ts = new Date(item.createdAt).getTime();
      return Number.isFinite(ts) && ts > max ? ts : max;
    }, Date.now());
    setSeenAt(latestTs);
    writeSeenAt(tenantId, latestTs);
  }, [items, tenantId]);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      void loadNotifications(true);
    } else if (unreadCount > 0) {
      markAllRead();
    }
  };

  return (
    <PopoverTrigger isOpen={open} onOpenChange={handleOpenChange}>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="relative text-foreground hover:bg-accent hover:text-accent-foreground"
        aria-label={
          unreadCount > 0
            ? `Xem thông báo (${unreadCount} chưa đọc)`
            : 'Xem thông báo'
        }
        title="Thông báo"
      >
        <Bell className="size-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <Badge
            variant="destructive"
            className="pointer-events-none absolute -top-1 -right-1 h-4 min-w-4 px-1 text-[10px] leading-none tabular-nums"
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </Badge>
        )}
      </Button>

      <Popover placement="bottom end" className="w-80 overflow-hidden p-0 sm:w-96">
        <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
          <span className="text-sm font-medium text-foreground">Thông báo</span>
          {unreadCount > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={markAllRead}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              Đánh dấu đã đọc
            </Button>
          )}
        </div>

        <ScrollArea className="max-h-80">
          {loading ? (
            <div className="space-y-2 p-3">
              <Skeleton className="h-12 w-full rounded-md" />
              <Skeleton className="h-12 w-full rounded-md" />
              <Skeleton className="h-12 w-full rounded-md" />
            </div>
          ) : items.length === 0 ? (
            <p className="px-4 py-8 text-center text-xs text-muted-foreground">
              Chưa có thông báo thanh toán hoặc báo cáo nào.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {items.map((item) => {
                const isUnread = new Date(item.createdAt).getTime() > seenAt;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      markAllRead();
                      setOpen(false);
                      navigate(item.href);
                    }}
                    className={cn(
                      'flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50',
                      isUnread && 'bg-primary/[0.04]',
                    )}
                  >
                    <span
                      className={cn(
                        'mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md border border-border bg-background',
                        item.kind === 'bank_payment'
                          ? 'text-[var(--status-occupied)]'
                          : 'text-primary',
                      )}
                      aria-hidden="true"
                    >
                      {item.kind === 'bank_payment' ? (
                        <CreditCard className="size-3.5" />
                      ) : (
                        <Wrench className="size-3.5" />
                      )}
                    </span>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs font-medium text-foreground">
                          {item.title}
                        </p>
                        {isUnread && (
                          <span
                            className="size-2 shrink-0 rounded-full bg-primary"
                            aria-label="Chưa đọc"
                          />
                        )}
                      </div>
                      <p className="line-clamp-2 text-xs text-muted-foreground">
                        {item.description}
                      </p>
                      <p className="text-[11px] text-muted-foreground/80 tabular-nums">
                        {formatNotificationTime(item.createdAt)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </ScrollArea>
      </Popover>
    </PopoverTrigger>
  );
}
