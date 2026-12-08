'use client';

import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCheck,
  Clock,
  ExternalLink,
  FileText,
  Megaphone,
  Paperclip,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from '@/components/ui/toast';
import {
  EvidencePreviewDialog,
  type PreviewEvidenceItem,
} from '@/features/admin/components/evidence-preview-dialog';
import { PortalSessionGate } from '@/ported/resident/components/auth/PortalSessionGate';
import { ResidentPortalShell } from '@/ported/resident/components/portal/ResidentPortalShell';
import {
  isImageAttachment,
  noticeImportanceLabel,
  ResidentLiveProvider,
  useResidentLive,
  type ResidentNotice,
  type ResidentNoticeAttachment,
} from '@/ported/resident/components/portal/resident-live-data';

type NoticeFilter = 'all' | 'unread' | 'important';

function formatRelativeTime(iso: string): string {
  const target = new Date(iso);
  const diffMs = Date.now() - target.getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return 'Vừa xong';
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay === 1) {
    const time = target.toLocaleTimeString('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      hour: '2-digit',
      minute: '2-digit',
    });
    return `Hôm qua lúc ${time}`;
  }
  if (diffDay < 7) return `${diffDay} ngày trước`;
  return target.toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatFullDateTime(iso: string): string {
  return new Date(iso).toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getInitials(name: string | null): string {
  const clean = (name || 'Ban quản lý').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'BQ';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}

function PostPhotoGrid({
  images,
  noticeTitle,
  onPreview,
}: {
  images: ResidentNoticeAttachment[];
  noticeTitle: string;
  onPreview: (item: PreviewEvidenceItem) => void;
}) {
  if (images.length === 0) return null;

  const openImage = (att: ResidentNoticeAttachment) => {
    onPreview({
      code: att.evidenceCode || att.fileName,
      title: att.fileName,
      subtitle: noticeTitle,
      previewUrl: att.url ?? undefined,
      mediaKind: 'image',
    });
  };

  if (images.length === 1) {
    const img = images[0]!;
    return (
      <button
        type="button"
        onClick={() => openImage(img)}
        className="block w-full overflow-hidden border-y border-border bg-muted/30"
      >
        <img
          src={img.url ?? ''}
          alt={img.fileName}
          className="max-h-80 w-full object-cover transition-opacity hover:opacity-95"
        />
      </button>
    );
  }

  if (images.length === 2) {
    return (
      <div className="grid grid-cols-2 gap-0.5 overflow-hidden border-y border-border bg-border">
        {images.map((img) => (
          <button
            key={img.id}
            type="button"
            onClick={() => openImage(img)}
            className="block aspect-square overflow-hidden bg-muted/30"
          >
            <img
              src={img.url ?? ''}
              alt={img.fileName}
              className="h-full w-full object-cover transition-opacity hover:opacity-95"
            />
          </button>
        ))}
      </div>
    );
  }

  if (images.length === 3) {
    const [first, second, third] = images;
    return (
      <div className="space-y-0.5 overflow-hidden border-y border-border bg-border">
        <button
          type="button"
          onClick={() => openImage(first!)}
          className="block max-h-60 w-full overflow-hidden bg-muted/30"
        >
          <img
            src={first!.url ?? ''}
            alt={first!.fileName}
            className="h-56 w-full object-cover transition-opacity hover:opacity-95"
          />
        </button>
        <div className="grid grid-cols-2 gap-0.5">
          {[second!, third!].map((img) => (
            <button
              key={img.id}
              type="button"
              onClick={() => openImage(img)}
              className="block aspect-4/3 overflow-hidden bg-muted/30"
            >
              <img
                src={img.url ?? ''}
                alt={img.fileName}
                className="h-full w-full object-cover transition-opacity hover:opacity-95"
              />
            </button>
          ))}
        </div>
      </div>
    );
  }

  const visible = images.slice(0, 4);
  const extraCount = images.length - 4;
  return (
    <div className="grid grid-cols-2 gap-0.5 overflow-hidden border-y border-border bg-border">
      {visible.map((img, idx) => (
        <button
          key={img.id}
          type="button"
          onClick={() => openImage(img)}
          className="relative block aspect-square overflow-hidden bg-muted/30"
        >
          <img
            src={img.url ?? ''}
            alt={img.fileName}
            className="h-full w-full object-cover transition-opacity hover:opacity-95"
          />
          {idx === 3 && extraCount > 0 && (
            <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-lg font-semibold text-white">
              +{extraCount}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

function NoticeFeedPost({
  notice,
  marking,
  onMarkRead,
  onPreviewImage,
}: {
  notice: ResidentNotice;
  marking: boolean;
  onMarkRead: () => void;
  onPreviewImage: (item: PreviewEvidenceItem) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const isUnread = notice.readAt === null;
  const importanceText = noticeImportanceLabel(notice.importance);
  const isUrgent = notice.importance === 'urgent';
  const isImportant = notice.importance === 'important';
  const isLongBody = notice.body.length > 220 || notice.body.split('\n').length > 4;

  const images = notice.attachments.filter((a) => a.url && isImageAttachment(a));
  const files = notice.attachments.filter((a) => !a.url || !isImageAttachment(a));
  const authorName = notice.publishedByName || 'Ban quản lý nhà trọ';

  return (
    <Card
      className={`gap-0 overflow-hidden rounded-xl border py-0 shadow-xs ${
        isUrgent
          ? 'border-destructive/40'
          : isUnread
            ? 'border-primary/25'
            : 'border-border'
      }`}
    >
      {/* Header bài đăng giống Facebook */}
      <div className="flex items-start gap-3 px-4 pt-4 pb-3">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
            isUrgent
              ? 'bg-red-100 text-[var(--status-overdue)]'
              : isImportant
                ? 'bg-amber-100 text-[var(--status-attention)]'
                : 'bg-primary text-primary-foreground'
          }`}
        >
          {getInitials(notice.publishedByName)}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="truncate text-sm font-semibold text-foreground">
              {authorName}
            </span>
            {importanceText && (
              <Badge
                variant={isUrgent ? 'destructive' : 'secondary'}
                className="h-5 px-1.5 text-[10px]"
              >
                {importanceText}
              </Badge>
            )}
            {isUnread && (
              <Badge variant="default" className="h-5 px-1.5 text-[10px]">
                Mới
              </Badge>
            )}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <Clock className="h-3 w-3 shrink-0" />
            <time
              dateTime={notice.publishedAt}
              title={formatFullDateTime(notice.publishedAt)}
              className="tabular-nums"
            >
              {formatRelativeTime(notice.publishedAt)}
            </time>
            {notice.revision && notice.revision > 1 && (
              <span>· Đã chỉnh sửa (v{notice.revision})</span>
            )}
          </div>
        </div>
      </div>

      {/* Nội dung bài đăng hiển thị trực tiếp */}
      <div className="space-y-1.5 px-4 pb-3">
        <h3 className="text-[15px] font-semibold leading-snug text-foreground">
          {notice.title}
        </h3>
        <p
          className={`whitespace-pre-wrap text-sm leading-relaxed text-foreground/90 ${
            !expanded && isLongBody ? 'line-clamp-4' : ''
          }`}
        >
          {notice.body}
        </p>
        {isLongBody && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="text-xs font-semibold text-primary hover:underline"
          >
            {expanded ? 'Thu gọn' : 'Xem thêm'}
          </button>
        )}
        {notice.expiresAt && (
          <p className="pt-1 text-[11px] text-muted-foreground tabular-nums">
            Hiệu lực đến {formatFullDateTime(notice.expiresAt)}
          </p>
        )}
      </div>

      {/* Lưới ảnh tràn viền giống Facebook */}
      <PostPhotoGrid
        images={images}
        noticeTitle={notice.title}
        onPreview={onPreviewImage}
      />

      {/* Tệp đính kèm khác (PDF, tài liệu...) */}
      {files.length > 0 && (
        <div className="space-y-2 px-4 py-3">
          {files.map((file) => (
            <div
              key={file.id}
              className="flex items-center justify-between gap-2.5 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs"
            >
              <div className="flex min-w-0 items-center gap-2">
                <FileText className="h-4 w-4 shrink-0 text-primary" />
                <span className="truncate font-medium text-foreground">
                  {file.fileName}
                </span>
                {file.byteSize ? (
                  <span className="shrink-0 text-muted-foreground tabular-nums">
                    ({formatFileSize(file.byteSize)})
                  </span>
                ) : null}
              </div>
              {file.url ? (
                <a
                  href={file.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 font-medium text-primary hover:underline"
                >
                  Mở
                  <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                <span className="shrink-0 text-muted-foreground">
                  Chưa có link
                </span>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Thanh hành động chân bài đăng kiểu Facebook Mobile */}
      <Separator />
      <div className="flex items-center justify-between gap-2 px-2 py-1">
        {notice.attachments.length > 0 && (
          <span className="inline-flex items-center gap-1 px-2 text-xs text-muted-foreground tabular-nums">
            <Paperclip className="h-3.5 w-3.5" />
            {notice.attachments.length} tệp
          </span>
        )}

        {isUnread ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className={`h-9 text-xs font-medium text-primary hover:bg-primary/10 hover:text-primary ${
              notice.attachments.length === 0 ? 'w-full' : 'ml-auto'
            }`}
            isDisabled={marking}
            onClick={onMarkRead}
          >
            {marking ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <Check className="h-4 w-4" data-icon="inline-start" />
            )}
            Đánh dấu đã đọc
          </Button>
        ) : (
          <span
            className={`inline-flex h-9 items-center justify-center gap-1.5 px-2 text-xs text-muted-foreground ${
              notice.attachments.length === 0 ? 'w-full' : 'ml-auto'
            }`}
          >
            <CheckCheck className="h-4 w-4 text-[var(--status-occupied)]" />
            Đã đọc
          </span>
        )}
      </div>
    </Card>
  );
}

function ResidentNoticesFeed() {
  const { notices, unreadCount, loading, noticeError, refresh, markRead } =
    useResidentLive();
  const [filter, setFilter] = useState<NoticeFilter>('all');
  const [search, setSearch] = useState('');
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [previewEvidence, setPreviewEvidence] =
    useState<PreviewEvidenceItem | null>(null);

  const importantCount = useMemo(
    () =>
      notices.filter(
        (n) => n.importance === 'important' || n.importance === 'urgent',
      ).length,
    [notices],
  );

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return notices.filter((n) => {
      if (filter === 'unread' && n.readAt !== null) return false;
      if (
        filter === 'important' &&
        n.importance !== 'important' &&
        n.importance !== 'urgent'
      ) {
        return false;
      }
      if (!query) return true;
      return (
        n.title.toLowerCase().includes(query) ||
        n.body.toLowerCase().includes(query) ||
        (n.publishedByName ?? '').toLowerCase().includes(query)
      );
    });
  }, [notices, filter, search]);

  async function handleMarkSingle(id: string) {
    if (markingId) return;
    setMarkingId(id);
    try {
      await markRead(id);
    } catch (e) {
      toast.add({
        title: 'Không đánh dấu đã đọc được',
        description: e instanceof Error ? e.message : 'Vui lòng thử lại.',
        type: 'error',
      });
    } finally {
      setMarkingId(null);
    }
  }

  async function handleMarkAllRead() {
    const unread = notices.filter((n) => n.readAt === null);
    if (unread.length === 0 || markingAll) return;
    setMarkingAll(true);
    try {
      const results = await Promise.allSettled(
        unread.map((n) => markRead(n.id)),
      );
      const failed = results.filter((r) => r.status === 'rejected').length;
      if (failed === 0) {
        toast.add({
          title: 'Đã đọc tất cả bảng tin',
          type: 'success',
        });
      } else {
        toast.add({
          title: `${failed} bài chưa đánh dấu được`,
          type: 'error',
        });
      }
    } finally {
      setMarkingAll(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg space-y-3 pb-4">
      {/* Thanh điều khiển gọn trên đầu bảng tin mobile */}
      <Card className="gap-3 rounded-xl border px-4 py-3.5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold text-foreground">
              Bảng tin nhà trọ
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            {unreadCount > 0 && (
              <Button
                type="button"
                variant="outline"
                size="xs"
                isDisabled={markingAll}
                onClick={() => void handleMarkAllRead()}
              >
                {markingAll ? (
                  <Spinner data-icon="inline-start" />
                ) : (
                  <CheckCheck
                    className="h-3.5 w-3.5"
                    data-icon="inline-start"
                  />
                )}
                Đọc tất cả
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Tải lại bảng tin"
              onClick={refresh}
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm kiếm bài đăng..."
            aria-label="Tìm kiếm bảng tin"
            className="h-9 rounded-full bg-slate-100 pr-8 pl-9 text-sm"
          />
          {search && (
            <button
              type="button"
              aria-label="Xóa tìm kiếm"
              onClick={() => setSearch('')}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-0.5 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <Tabs
          value={filter}
          onValueChange={(value) => setFilter(value as NoticeFilter)}
        >
          <TabsList className="no-scrollbar flex w-full justify-start gap-1.5 overflow-x-auto bg-transparent p-0">
            <TabsTrigger
              value="all"
              className="shrink-0 rounded-full border border-border bg-slate-100 px-3 py-1.5 text-xs data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              Tất cả ({notices.length})
            </TabsTrigger>
            <TabsTrigger
              value="unread"
              className="shrink-0 rounded-full border border-border bg-slate-100 px-3 py-1.5 text-xs data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              Chưa đọc ({unreadCount})
            </TabsTrigger>
            <TabsTrigger
              value="important"
              className="shrink-0 rounded-full border border-border bg-slate-100 px-3 py-1.5 text-xs data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              Quan trọng ({importantCount})
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </Card>

      {noticeError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Không tải được bảng tin</AlertTitle>
          <AlertDescription className="flex items-center justify-between gap-2">
            <span>{noticeError}</span>
            <Button type="button" size="xs" variant="outline" onClick={refresh}>
              Thử lại
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Dòng thời gian bài đăng (Feed) */}
      {loading ? (
        <div className="space-y-3.5">
          {[1, 2].map((idx) => (
            <Card key={idx} className="gap-3 p-4">
              <div className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3.5 w-1/2" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              </div>
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-44 w-full rounded-md" />
            </Card>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card className="items-center gap-2 px-6 py-10 text-center">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Megaphone className="h-5 w-5" />
          </span>
          <p className="text-sm font-medium text-foreground">
            {notices.length === 0
              ? 'Chưa có bài đăng nào'
              : 'Không có bài đăng phù hợp'}
          </p>
          <p className="text-xs text-muted-foreground">
            {notices.length === 0
              ? 'Các thông báo mới từ ban quản lý sẽ hiển thị tại đây.'
              : 'Thử chuyển tab hoặc xóa từ khóa tìm kiếm.'}
          </p>
          {(filter !== 'all' || search) && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              className="mt-1"
              onClick={() => {
                setFilter('all');
                setSearch('');
              }}
            >
              Xem tất cả bài đăng
            </Button>
          )}
        </Card>
      ) : (
        <div className="space-y-3.5">
          {filtered.map((notice) => (
            <NoticeFeedPost
              key={notice.id}
              notice={notice}
              marking={markingId === notice.id}
              onMarkRead={() => void handleMarkSingle(notice.id)}
              onPreviewImage={setPreviewEvidence}
            />
          ))}
        </div>
      )}

      <EvidencePreviewDialog
        item={previewEvidence}
        onOpenChange={(open) => {
          if (!open) setPreviewEvidence(null);
        }}
      />
    </div>
  );
}

export default function ResidentNoticesPage() {
  return (
    <PortalSessionGate>
      <ResidentLiveProvider>
        <ResidentPortalShell>
          <ResidentNoticesFeed />
        </ResidentPortalShell>
      </ResidentLiveProvider>
    </PortalSessionGate>
  );
}
