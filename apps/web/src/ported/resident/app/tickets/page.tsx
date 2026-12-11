'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Clock,
  ImagePlus,
  MessageSquareText,
  Plus,
  RefreshCw,
  RotateCcw,
  Star,
  Trash2,
  UserCheck,
  Video,
  Wrench,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { ResidentContentSkeleton } from '@/ported/components/page-skeleton';
import { Spinner } from '@/components/ui/spinner';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/ui/toast';
import {
  EvidencePreviewDialog,
  type PreviewEvidenceItem,
} from '@/features/admin/components/evidence-preview-dialog';
import { formatTicketWorkLogNote } from '@/features/admin/lib/format';
import {
  StatusIndicator,
  type StatusTone,
} from '@/features/admin/components/status-indicator';
import { uploadFileApi } from '@/lib/files-api';
import {
  compressImageForUpload,
  isImageFile,
} from '@/lib/image-compression';
import { usePortalSession } from '@/ported/resident/components/auth/PortalSessionGate';
import {
  createResidentTicket,
  fetchResidentTickets,
  resolveResidentTenantId,
  submitResidentTicketAcceptance,
  type ResidentTicketAttachment,
  type ResidentTicketItem,
  type ResidentTicketPriority,
  type ResidentTicketStatus,
} from '@/ported/resident/lib/resident-api';

type TicketFilter = 'all' | 'active' | 'awaiting_acceptance' | 'closed';

const TICKET_CATEGORIES = [
  'Điện',
  'Nước',
  'Điều hòa / Thiết bị',
  'Khóa cửa / Nội thất',
  'Internet / Wifi',
  'Vệ sinh / Môi trường',
  'Khác',
] as const;

const PRIORITY_OPTIONS: Array<{ value: ResidentTicketPriority; label: string }> = [
  { value: 'low', label: 'Thấp' },
  { value: 'normal', label: 'Bình thường' },
  { value: 'high', label: 'Cao' },
  { value: 'urgent', label: 'Khẩn cấp' },
];

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const ALLOWED_VIDEO_TYPES = new Set(['video/mp4', 'video/webm']);
const MAX_IMAGES = 5;
const MAX_VIDEOS = 1;
const MAX_VIDEO_BYTES = 15 * 1024 * 1024;

type StagedMedia = {
  id: string;
  file: File | Blob;
  fileName: string;
  mimeType: string;
  mediaKind: 'image' | 'video';
  previewUrl: string;
  durationSeconds?: number;
};

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatRelativeTime(iso: string): string {
  const target = new Date(iso);
  const diffMs = Date.now() - target.getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return 'Vừa xong';
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay} ngày trước`;
  return formatDateTime(iso);
}

function ticketStatusMeta(status: ResidentTicketStatus): {
  label: string;
  tone: StatusTone;
} {
  switch (status) {
    case 'new':
      return { label: 'Mới tiếp nhận', tone: 'reserved' };
    case 'assigned':
      return { label: 'Đã phân công', tone: 'maintenance' };
    case 'in_progress':
      return { label: 'Đang sửa chữa', tone: 'expiring' };
    case 'awaiting_acceptance':
      return { label: 'Chờ nghiệm thu', tone: 'expiring' };
    case 'reopened':
      return { label: 'Yêu cầu làm lại', tone: 'overdue' };
    case 'completed':
      return { label: 'Hoàn tất', tone: 'occupied' };
    case 'cancelled':
      return { label: 'Đã hủy', tone: 'neutral' };
  }
}

function priorityLabel(priority: ResidentTicketPriority): string {
  return PRIORITY_OPTIONS.find((p) => p.value === priority)?.label ?? priority;
}

function TicketPhotoGrid({
  attachments,
  ticketTitle,
  onPreview,
}: {
  attachments: ResidentTicketAttachment[];
  ticketTitle: string;
  onPreview: (item: PreviewEvidenceItem) => void;
}) {
  const images = attachments.filter(
    (a) => a.mediaKind === 'image' && Boolean(a.previewUrl),
  );
  if (images.length === 0) return null;

  const openImage = (att: ResidentTicketAttachment) => {
    onPreview({
      code: att.evidenceCode || att.fileName,
      title: att.fileName,
      subtitle: ticketTitle,
      previewUrl: att.previewUrl ?? undefined,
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
          src={img.previewUrl ?? ''}
          alt={img.fileName}
          className="max-h-64 w-full object-cover transition-opacity hover:opacity-95"
        />
      </button>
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
          className="relative block aspect-4/3 overflow-hidden bg-muted/30"
        >
          <img
            src={img.previewUrl ?? ''}
            alt={img.fileName}
            className="h-full w-full object-cover transition-opacity hover:opacity-95"
          />
          {idx === 3 && extraCount > 0 && (
            <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-base font-semibold text-white">
              +{extraCount}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(min-width: 1024px)').matches
      : false,
  );
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return isDesktop;
}

function ResidentTicketsContent() {
  const user = usePortalSession();
  const tenantId = resolveResidentTenantId(user);
  const isDesktop = useIsDesktop();
  const sheetSide = isDesktop ? 'right' : 'bottom';
  const sheetClassName = isDesktop
    ? 'flex h-dvh w-full max-w-lg flex-col gap-0 p-0 sm:max-w-lg'
    : 'mx-auto flex max-h-[90dvh] max-w-md flex-col gap-0 rounded-t-2xl p-0';

  const [tickets, setTickets] = useState<ResidentTicketItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<TicketFilter>('all');

  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(TICKET_CATEGORIES[0]);
  const [priority, setPriority] = useState<ResidentTicketPriority>('normal');
  const [description, setDescription] = useState('');
  const [images, setImages] = useState<StagedMedia[]>([]);
  const [compressingMedia, setCompressingMedia] = useState(false);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [acceptBusy, setAcceptBusy] = useState(false);
  const [acceptRating, setAcceptRating] = useState<number>(5);
  const [reopenMode, setReopenMode] = useState(false);
  const [reopenNote, setReopenNote] = useState('');
  const [acceptError, setAcceptError] = useState('');
  const [previewEvidence, setPreviewEvidence] =
    useState<PreviewEvidenceItem | null>(null);

  const loadTickets = useCallback(
    async (signal?: AbortSignal) => {
      if (!tenantId) {
        setError('Không xác định được cơ sở đang thuê.');
        setLoading(false);
        return;
      }
      try {
        const rows = await fetchResidentTickets(tenantId, signal);
        if (!signal?.aborted) {
          setTickets(rows);
          setError('');
        }
      } catch (e) {
        if (!signal?.aborted) {
          setError(
            e instanceof Error
              ? e.message
              : 'Không tải được danh sách yêu cầu sửa chữa.',
          );
        }
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [tenantId],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadTickets(controller.signal);
    const interval = window.setInterval(() => {
      if (!document.hidden) void loadTickets();
    }, 15_000);
    const onFocus = () => void loadTickets();
    window.addEventListener('focus', onFocus);
    return () => {
      controller.abort();
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [loadTickets]);

  const counts = useMemo(() => {
    const active = tickets.filter((t) =>
      ['new', 'assigned', 'in_progress', 'reopened'].includes(t.status),
    ).length;
    const awaiting = tickets.filter(
      (t) => t.status === 'awaiting_acceptance',
    ).length;
    const closed = tickets.filter((t) =>
      ['completed', 'cancelled'].includes(t.status),
    ).length;
    return { active, awaiting, closed };
  }, [tickets]);

  const filtered = useMemo(() => {
    return tickets.filter((t) => {
      if (filter === 'active') {
        return ['new', 'assigned', 'in_progress', 'reopened'].includes(t.status);
      }
      if (filter === 'awaiting_acceptance') {
        return t.status === 'awaiting_acceptance';
      }
      if (filter === 'closed') {
        return ['completed', 'cancelled'].includes(t.status);
      }
      return true;
    });
  }, [tickets, filter]);

  const selectedTicket = tickets.find((t) => t.id === selectedId) ?? null;

  function resetCreateForm() {
    images.forEach((img) => URL.revokeObjectURL(img.previewUrl));
    setTitle('');
    setCategory(TICKET_CATEGORIES[0]);
    setPriority('normal');
    setDescription('');
    setImages([]);
    setFormError('');
  }

  async function handlePickImages(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setFormError('');
    setCompressingMedia(true);
    try {
      const next: StagedMedia[] = [...images];
      for (const file of files) {
        const isVideo = ALLOWED_VIDEO_TYPES.has(file.type);
        const isImage = !isVideo && isImageFile(file);
        if (!isImage && !isVideo) {
          setFormError('Chỉ hỗ trợ ảnh hoặc video (MP4, WebM).');
          continue;
        }
        if (isImage) {
          if (next.filter((m) => m.mediaKind === 'image').length >= MAX_IMAGES) {
            setFormError(`Chỉ đính kèm tối đa ${MAX_IMAGES} ảnh cho mỗi yêu cầu.`);
            continue;
          }
          const compressed = await compressImageForUpload(
            file,
            'ticket_attachment',
            file.name,
          );
          next.push({
            id: `${compressed.fileName}-${compressed.byteSize}-${Date.now()}-${Math.random()}`,
            file: compressed.blob,
            fileName: compressed.fileName,
            mimeType: compressed.mimeType,
            mediaKind: 'image',
            previewUrl: URL.createObjectURL(compressed.blob),
          });
        } else {
          if (next.filter((m) => m.mediaKind === 'video').length >= MAX_VIDEOS) {
            setFormError(`Chỉ đính kèm tối đa ${MAX_VIDEOS} video (≤ 30 giây) cho mỗi yêu cầu.`);
            continue;
          }
          if (file.size > MAX_VIDEO_BYTES) {
            setFormError(`Video "${file.name}" vượt quá giới hạn 15 MB.`);
            continue;
          }
          next.push({
            id: `${file.name}-${file.size}-${Date.now()}-${Math.random()}`,
            file,
            fileName: file.name,
            mimeType: file.type,
            mediaKind: 'video',
            previewUrl: URL.createObjectURL(file),
            durationSeconds: 15,
          });
        }
      }
      setImages(next);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Không thể xử lý nén ảnh. Vui lòng thử ảnh khác.',
      );
    } finally {
      setCompressingMedia(false);
    }
  }

  function removeImage(id: string) {
    setImages((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((i) => i.id !== id);
    });
  }

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const trimmedTitle = title.trim();
    const trimmedDesc = description.trim();
    if (trimmedTitle.length < 3) {
      setFormError('Tiêu đề sự cố cần ít nhất 3 ký tự.');
      return;
    }
    if (trimmedDesc.length < 5) {
      setFormError('Mô tả chi tiết cần ít nhất 5 ký tự.');
      return;
    }

    setSubmitting(true);
    setFormError('');
    try {
      const uploadedAttachments: Array<{
        fileId: string;
        mediaKind: 'image' | 'video';
        fileName: string;
        mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'video/mp4' | 'video/webm';
        byteSize: number;
        durationSeconds?: number;
      }> = [];

      for (const item of images) {
        const uploaded = await uploadFileApi(item.file, 'ticket_attachment', {
          tenantId,
          fileName: item.fileName,
        });
        const mimeType =
          ALLOWED_IMAGE_TYPES.has(uploaded.mimeType) ||
          ALLOWED_VIDEO_TYPES.has(uploaded.mimeType)
            ? (uploaded.mimeType as
                | 'image/jpeg'
                | 'image/png'
                | 'image/webp'
                | 'video/mp4'
                | 'video/webm')
            : (item.mimeType as
                | 'image/jpeg'
                | 'image/png'
                | 'image/webp'
                | 'video/mp4'
                | 'video/webm');
        uploadedAttachments.push({
          fileId: uploaded.id,
          mediaKind: item.mediaKind,
          fileName: uploaded.fileName,
          mimeType,
          byteSize: uploaded.byteSize,
          ...(item.mediaKind === 'video' && item.durationSeconds
            ? { durationSeconds: item.durationSeconds }
            : {}),
        });
      }

      const created = await createResidentTicket(tenantId, {
        title: trimmedTitle,
        description: trimmedDesc,
        category,
        priority,
        ...(uploadedAttachments.length > 0
          ? { attachments: uploadedAttachments }
          : {}),
      });

      setTickets((prev) => [created, ...prev]);
      resetCreateForm();
      setCreateOpen(false);
      toast.add({
        title: 'Đã gửi báo cáo sự cố',
        description: `Mã yêu cầu ${created.ticketNumber} đã được chuyển tới ban quản lý.`,
        type: 'success',
      });
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Không gửi được yêu cầu sửa chữa.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAcceptance(
    ticket: ResidentTicketItem,
    decision: 'completed' | 'reopened',
  ) {
    if (acceptBusy) return;
    const trimmedNote = reopenNote.trim();
    if (decision === 'reopened' && trimmedNote.length < 3) {
      setAcceptError('Vui lòng nhập lý do cần xử lý lại (tối thiểu 3 ký tự).');
      return;
    }

    setAcceptBusy(true);
    setAcceptError('');
    try {
      const updated = await submitResidentTicketAcceptance(
        tenantId,
        ticket.id,
        {
          expectedVersion: ticket.version,
          decision,
          ...(decision === 'completed' ? { rating: acceptRating } : {}),
          ...(trimmedNote ? { note: trimmedNote } : {}),
        },
      );
      setTickets((prev) =>
        prev.map((t) => (t.id === updated.id ? updated : t)),
      );
      setReopenMode(false);
      setReopenNote('');
      toast.add({
        title:
          decision === 'completed'
            ? 'Đã xác nhận hoàn tất sửa chữa'
            : 'Đã gửi yêu cầu xử lý lại',
        type: 'success',
      });
    } catch (err) {
      setAcceptError(
        err instanceof Error
          ? err.message
          : 'Không cập nhật được trạng thái nghiệm thu.',
      );
    } finally {
      setAcceptBusy(false);
    }
  }

  function openTicketDetail(ticket: ResidentTicketItem, startReopen = false) {
    setSelectedId(ticket.id);
    setReopenMode(startReopen);
    setReopenNote('');
    setAcceptError('');
  }

  if (loading) return <ResidentContentSkeleton />;

  return (
    <div className="mx-auto max-w-3xl space-y-3 pb-4">
      {/* Thanh đầu trang mobile gọn gàng */}
      <Card className="gap-3 rounded-xl border px-4 py-3.5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
              <Wrench className="h-4 w-4" />
            </span>
            <h2 className="text-sm font-semibold text-foreground">
              Báo cáo sự cố
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Tải lại danh sách sự cố"
              onClick={() => { setLoading(true); void loadTickets(); }}
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              size="sm"
              className="h-8 rounded-full px-3 text-xs"
              onClick={() => {
                setFormError('');
                setCreateOpen(true);
              }}
            >
              <Plus className="h-3.5 w-3.5" data-icon="inline-start" />
              Báo sự cố
            </Button>
          </div>
        </div>

        {/* Ô gợi ý tạo nhanh giống "Bạn đang nghĩ gì?" trên Facebook Mobile */}
        <button
          type="button"
          onClick={() => {
            setFormError('');
            setCreateOpen(true);
          }}
          className="flex w-full items-center gap-2.5 rounded-full border border-border bg-slate-100 px-3.5 py-2 text-left text-xs text-muted-foreground transition-colors hover:bg-slate-200/70"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Wrench className="h-3.5 w-3.5" />
          </span>
          <span className="flex-1 truncate">
            Phòng gặp sự cố điện, nước, thiết bị? Bấm để báo ngay...
          </span>
          <ImagePlus className="h-4 w-4 shrink-0 text-primary" />
        </button>

        {/* Bộ lọc pill cuộn ngang chuẩn mobile */}
        <Tabs
          value={filter}
          onValueChange={(value) => setFilter(value as TicketFilter)}
        >
          <TabsList className="no-scrollbar flex w-full justify-start gap-1.5 overflow-x-auto bg-transparent p-0">
            <TabsTrigger
              value="all"
              className="shrink-0 rounded-full border border-border bg-slate-100 px-3 py-1.5 text-xs data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              Tất cả ({tickets.length})
            </TabsTrigger>
            <TabsTrigger
              value="active"
              className="shrink-0 rounded-full border border-border bg-slate-100 px-3 py-1.5 text-xs data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              Đang xử lý ({counts.active})
            </TabsTrigger>
            <TabsTrigger
              value="awaiting_acceptance"
              className="shrink-0 rounded-full border border-border bg-slate-100 px-3 py-1.5 text-xs data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              Nghiệm thu ({counts.awaiting})
            </TabsTrigger>
            <TabsTrigger
              value="closed"
              className="shrink-0 rounded-full border border-border bg-slate-100 px-3 py-1.5 text-xs data-[state=active]:border-primary data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
            >
              Hoàn tất ({counts.closed})
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </Card>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Không tải được danh sách sự cố</AlertTitle>
          <AlertDescription className="flex items-center justify-between gap-2">
            <span>{error}</span>
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => { setLoading(true); void loadTickets(); }}
            >
              Thử lại
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Danh sách sự cố dạng Mobile Feed */}
      {filtered.length === 0 ? (
        <Card className="items-center gap-2 rounded-xl border px-6 py-10 text-center shadow-xs">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Wrench className="h-5 w-5" />
          </span>
          <p className="text-sm font-medium text-foreground">
            {tickets.length === 0
              ? 'Chưa có yêu cầu sửa chữa nào'
              : 'Không có yêu cầu thuộc trạng thái này'}
          </p>
          <p className="text-xs text-muted-foreground">
            {tickets.length === 0
              ? 'Khi phòng gặp sự cố, bạn có thể gửi báo hỏng kèm ảnh tại đây.'
              : 'Thử chuyển sang bộ lọc khác để xem các yêu cầu còn lại.'}
          </p>
          {tickets.length === 0 && (
            <Button
              type="button"
              size="sm"
              className="mt-2"
              onClick={() => {
                setFormError('');
                setCreateOpen(true);
              }}
            >
              <Plus className="h-4 w-4" data-icon="inline-start" />
              Tạo báo cáo sự cố
            </Button>
          )}
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((ticket) => {
            const meta = ticketStatusMeta(ticket.status);
            const isAwaiting = ticket.status === 'awaiting_acceptance';
            const isUrgent = ticket.priority === 'urgent';
            return (
              <Card
                key={ticket.id}
                className={`gap-0 overflow-hidden rounded-xl border py-0 shadow-xs ${
                  isAwaiting
                    ? 'border-amber-300'
                    : isUrgent
                      ? 'border-destructive/40'
                      : 'border-border'
                }`}
              >
                {/* Header thẻ sự cố */}
                <div className="flex items-start justify-between gap-2 px-4 pt-3.5 pb-2.5">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-semibold text-primary tabular-nums">
                        {ticket.ticketNumber}
                      </span>
                      <Badge variant="outline" className="h-5 px-1.5 text-[10px]">
                        {ticket.category}
                      </Badge>
                      {(ticket.priority === 'high' || isUrgent) && (
                        <Badge
                          variant={isUrgent ? 'destructive' : 'secondary'}
                          className="h-5 px-1.5 text-[10px]"
                        >
                          {priorityLabel(ticket.priority)}
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground tabular-nums">
                      <Clock className="h-3 w-3 shrink-0" />
                      <span>{formatRelativeTime(ticket.updatedAt)}</span>
                      {ticket.assigneeName && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 truncate">
                            <UserCheck className="h-3 w-3 shrink-0" />
                            {ticket.assigneeName}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  <StatusIndicator label={meta.label} tone={meta.tone} />
                </div>

                {/* Tiêu đề & mô tả trực tiếp */}
                <div className="space-y-1 px-4 pb-3">
                  <h3 className="text-[15px] font-semibold leading-snug text-foreground">
                    {ticket.title}
                  </h3>
                  <p className="line-clamp-3 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                    {ticket.description}
                  </p>
                </div>

                {/* Ảnh đính kèm tràn mép */}
                <TicketPhotoGrid
                  attachments={ticket.attachments}
                  ticketTitle={`${ticket.ticketNumber} · ${ticket.title}`}
                  onPreview={setPreviewEvidence}
                />

                {/* Thanh nghiệm thu nhanh khi đang chờ nghiệm thu */}
                {isAwaiting && (
                  <div className="space-y-2 border-t border-amber-200 bg-amber-50/70 px-4 py-3">
                    <p className="text-xs font-medium text-amber-900">
                      Ban quản lý đã báo sửa xong. Bạn đã kiểm tra chưa?
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        size="sm"
                        className="h-9 text-xs"
                        isDisabled={acceptBusy}
                        onClick={() =>
                          void handleAcceptance(ticket, 'completed')
                        }
                      >
                        {acceptBusy ? (
                          <Spinner data-icon="inline-start" />
                        ) : (
                          <CheckCircle2
                            className="h-4 w-4"
                            data-icon="inline-start"
                          />
                        )}
                        Hoàn tất
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-9 bg-white text-xs"
                        isDisabled={acceptBusy}
                        onClick={() => openTicketDetail(ticket, true)}
                      >
                        <RotateCcw
                          className="h-3.5 w-3.5"
                          data-icon="inline-start"
                        />
                        Làm lại
                      </Button>
                    </div>
                  </div>
                )}

                {/* Thanh chân thẻ mở chi tiết & nhật ký */}
                <Separator />
                <button
                  type="button"
                  onClick={() => openTicketDetail(ticket)}
                  className="flex h-10 w-full items-center justify-between px-4 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground"
                >
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <MessageSquareText className="h-3.5 w-3.5" />
                    {ticket.workLogs.length} cập nhật tiến độ
                  </span>
                  <span className="inline-flex items-center gap-1 text-primary">
                    Xem chi tiết
                    <ChevronRight className="h-4 w-4" />
                  </span>
                </button>
              </Card>
            );
          })}
        </div>
      )}

      {/* Bottom Sheet tạo báo cáo sự cố mới */}
      <Sheet
        open={createOpen}
        onOpenChange={(open) => {
          if (!submitting) {
            if (!open) resetCreateForm();
            setCreateOpen(open);
          }
        }}
      >
        <SheetContent side={sheetSide} className={sheetClassName}>
          {!isDesktop && (
            <div className="flex justify-center pt-2.5 pb-1">
              <span className="h-1 w-10 rounded-full bg-border" />
            </div>
          )}
          <SheetHeader className="px-5 pt-4 pb-3 text-left lg:pt-5">
            <SheetTitle className="text-base">Báo cáo sự cố mới</SheetTitle>
            <SheetDescription className="text-xs">
              Gửi mô tả và ảnh hiện trạng để ban quản lý tiếp nhận xử lý.
            </SheetDescription>
          </SheetHeader>
          <Separator />

          <ScrollArea className="min-h-0 flex-1">
            <form
              id="resident-ticket-create-form"
              className="space-y-4 px-5 py-4"
              onSubmit={(e) => void handleCreateSubmit(e)}
            >
              <div className="space-y-1.5">
                <label
                  htmlFor="resident-ticket-title"
                  className="block text-xs font-medium text-foreground"
                >
                  Tiêu đề sự cố *
                </label>
                <Input
                  id="resident-ticket-title"
                  required
                  maxLength={160}
                  placeholder="Ví dụ: Vòi nước bồn rửa bị rỉ"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={submitting}
                />
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-foreground">
                  Danh mục
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {TICKET_CATEGORIES.map((item) => (
                    <button
                      key={item}
                      type="button"
                      disabled={submitting}
                      onClick={() => setCategory(item)}
                      className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                        category === item
                          ? 'border-primary bg-primary font-medium text-primary-foreground'
                          : 'border-border bg-muted/40 text-foreground hover:bg-muted'
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-foreground">
                  Mức độ ưu tiên
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {PRIORITY_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={submitting}
                      onClick={() => setPriority(opt.value)}
                      className={`h-8 rounded-lg border text-xs transition-colors ${
                        priority === opt.value
                          ? 'border-primary bg-primary font-medium text-primary-foreground'
                          : 'border-border bg-card text-foreground hover:bg-muted/60'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="resident-ticket-desc"
                  className="block text-xs font-medium text-foreground"
                >
                  Mô tả chi tiết *
                </label>
                <Textarea
                  id="resident-ticket-desc"
                  required
                  rows={3}
                  maxLength={2000}
                  placeholder="Mô tả vị trí hư hỏng và khung giờ thuận tiện để thợ vào sửa..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  disabled={submitting}
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-foreground">
                    Ảnh / video hiện trạng ({images.length}/{MAX_IMAGES + MAX_VIDEOS})
                  </span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,video/mp4,video/webm"
                    multiple
                    className="hidden"
                    onChange={(e) => void handlePickImages(e.target.files)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    isDisabled={
                      submitting ||
                      compressingMedia ||
                      images.length >= MAX_IMAGES + MAX_VIDEOS
                    }
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {compressingMedia ? (
                      <Spinner
                        className="h-3.5 w-3.5"
                        data-icon="inline-start"
                      />
                    ) : (
                      <ImagePlus
                        className="h-3.5 w-3.5"
                        data-icon="inline-start"
                      />
                    )}
                    {compressingMedia ? 'Đang nén ảnh…' : 'Thêm ảnh/video'}
                  </Button>
                </div>

                {images.length > 0 && (
                  <div className="grid grid-cols-3 gap-2">
                    {images.map((img) => (
                      <div
                        key={img.id}
                        className="relative overflow-hidden rounded-lg border border-border bg-muted/40"
                      >
                        {img.mediaKind === 'video' ? (
                          <div className="flex h-20 w-full flex-col items-center justify-center gap-1 bg-slate-900 text-white">
                            <Video className="h-5 w-5" />
                            <span className="max-w-full truncate px-1 text-[10px]">
                              {img.fileName}
                            </span>
                          </div>
                        ) : (
                          <img
                            src={img.previewUrl}
                            alt={img.fileName}
                            className="h-20 w-full object-cover"
                          />
                        )}
                        <button
                          type="button"
                          aria-label={`Xóa ảnh ${img.fileName}`}
                          onClick={() => removeImage(img.id)}
                          disabled={submitting || compressingMedia}
                          className="absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/65 text-white hover:bg-black/80"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {formError && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{formError}</AlertDescription>
                </Alert>
              )}
            </form>
          </ScrollArea>

          <Separator />
          <div className="flex gap-2 px-5 py-3">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              isDisabled={submitting}
              onClick={() => {
                resetCreateForm();
                setCreateOpen(false);
              }}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              form="resident-ticket-create-form"
              className="flex-1"
              isDisabled={submitting || compressingMedia}
            >
              {submitting && <Spinner data-icon="inline-start" />}
              {submitting ? 'Đang gửi...' : 'Gửi báo cáo'}
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Bottom Sheet xem chi tiết & nhật ký xử lý */}
      <Sheet
        open={Boolean(selectedTicket)}
        onOpenChange={(open) => {
          if (!open && !acceptBusy) setSelectedId(null);
        }}
      >
        <SheetContent side={sheetSide} className={sheetClassName}>
          {!isDesktop && (
            <div className="flex justify-center pt-2.5 pb-1">
              <span className="h-1 w-10 rounded-full bg-border" />
            </div>
          )}

          <SheetHeader className="gap-2 px-5 pt-4 pb-3 text-left lg:pt-5">
            <div className="flex flex-wrap items-center gap-1.5 pr-6">
              {selectedTicket && (
                <StatusIndicator
                  label={ticketStatusMeta(selectedTicket.status).label}
                  tone={ticketStatusMeta(selectedTicket.status).tone}
                />
              )}
              {selectedTicket && (
                <Badge variant="outline" className="text-[10px]">
                  {selectedTicket.category}
                </Badge>
              )}
              {selectedTicket && (
                <Badge variant="secondary" className="text-[10px]">
                  {priorityLabel(selectedTicket.priority)}
                </Badge>
              )}
            </div>
            <SheetTitle className="pr-6 text-base leading-snug">
              {selectedTicket
                ? `${selectedTicket.ticketNumber} · ${selectedTicket.title}`
                : 'Chi tiết sự cố'}
            </SheetTitle>
            <SheetDescription className="text-xs tabular-nums">
              {selectedTicket
                ? `Phòng ${selectedTicket.roomCode} · Tạo lúc ${formatDateTime(selectedTicket.createdAt)}`
                : ''}
            </SheetDescription>
          </SheetHeader>

          <Separator />

          <ScrollArea className="min-h-0 flex-1">
            {selectedTicket && (
              <div className="space-y-4 px-5 py-4 text-sm">
                <p className="whitespace-pre-wrap leading-6 text-foreground">
                  {selectedTicket.description}
                </p>

                {(selectedTicket.assigneeName ||
                  selectedTicket.externalContractorNote) && (
                  <div className="space-y-1 rounded-lg border border-border bg-muted/40 p-3 text-xs">
                    {selectedTicket.assigneeName && (
                      <p className="text-foreground">
                        <span className="text-muted-foreground">
                          Người phụ trách:{' '}
                        </span>
                        <strong>{selectedTicket.assigneeName}</strong>
                      </p>
                    )}
                    {selectedTicket.externalContractorNote && (
                      <p className="text-foreground">
                        <span className="text-muted-foreground">
                          Ghi chú kỹ thuật:{' '}
                        </span>
                        {selectedTicket.externalContractorNote}
                      </p>
                    )}
                  </div>
                )}

                {selectedTicket.attachments.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-muted-foreground">
                      Tệp đính kèm ({selectedTicket.attachments.length})
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {selectedTicket.attachments.map((att) =>
                        att.previewUrl ? (
                          <button
                            key={att.id}
                            type="button"
                            onClick={() =>
                              setPreviewEvidence({
                                code: att.evidenceCode || att.fileName,
                                title: att.fileName,
                                subtitle: `${selectedTicket.ticketNumber} · ${selectedTicket.title}`,
                                previewUrl: att.previewUrl ?? undefined,
                                mediaKind: att.mediaKind === 'video' ? 'video' : 'image',
                              })
                            }
                            className="overflow-hidden rounded-lg border border-border bg-muted/30"
                          >
                            {att.mediaKind === 'video' ? (
                              <div className="flex h-28 w-full flex-col items-center justify-center gap-1 bg-slate-900 text-white">
                                <Video className="h-6 w-6" />
                                <span className="max-w-full truncate px-2 text-[11px]">
                                  {att.fileName}
                                </span>
                              </div>
                            ) : (
                              <img
                                src={att.previewUrl}
                                alt={att.fileName}
                                className="h-28 w-full object-cover"
                              />
                            )}
                          </button>
                        ) : null,
                      )}
                    </div>
                  </div>
                )}

                {selectedTicket.status === 'awaiting_acceptance' && (
                  <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
                    <p className="text-xs font-semibold text-amber-900">
                      Ban quản lý đã báo hoàn tất sửa chữa. Vui lòng đánh giá và xác nhận:
                    </p>
                    {!reopenMode && (
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-amber-900">Đánh giá:</span>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            aria-label={`Đánh giá ${star} sao`}
                            disabled={acceptBusy}
                            onClick={() => setAcceptRating(star)}
                            className="p-0.5 text-amber-500 transition-transform hover:scale-110"
                          >
                            <Star
                              className={`h-5 w-5 ${
                                star <= acceptRating
                                  ? 'fill-amber-400 text-amber-500'
                                  : 'text-amber-300'
                              }`}
                            />
                          </button>
                        ))}
                        <span className="ml-1 text-xs font-medium text-amber-900">
                          {acceptRating}/5
                        </span>
                      </div>
                    )}
                    {reopenMode ? (
                      <div className="space-y-2">
                        <Textarea
                          rows={2}
                          placeholder="Nhập lý do cần xử lý lại..."
                          value={reopenNote}
                          onChange={(e) => setReopenNote(e.target.value)}
                          disabled={acceptBusy}
                          className="bg-white"
                        />
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="flex-1 bg-white"
                            isDisabled={acceptBusy}
                            onClick={() => {
                              setReopenMode(false);
                              setReopenNote('');
                              setAcceptError('');
                            }}
                          >
                            Quay lại
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            className="flex-1"
                            isDisabled={acceptBusy}
                            onClick={() =>
                              void handleAcceptance(selectedTicket, 'reopened')
                            }
                          >
                            {acceptBusy && <Spinner data-icon="inline-start" />}
                            Gửi yêu cầu làm lại
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          size="sm"
                          className="flex-1"
                          isDisabled={acceptBusy}
                          onClick={() =>
                            void handleAcceptance(selectedTicket, 'completed')
                          }
                        >
                          {acceptBusy ? (
                            <Spinner data-icon="inline-start" />
                          ) : (
                            <CheckCircle2
                              className="h-4 w-4"
                              data-icon="inline-start"
                            />
                          )}
                          Xác nhận hoàn tất
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="flex-1 bg-white"
                          isDisabled={acceptBusy}
                          onClick={() => {
                            setReopenMode(true);
                            setAcceptError('');
                          }}
                        >
                          <RotateCcw
                            className="h-4 w-4"
                            data-icon="inline-start"
                          />
                          Yêu cầu làm lại
                        </Button>
                      </div>
                    )}
                    {acceptError && (
                      <p role="alert" className="text-xs text-red-700">
                        {acceptError}
                      </p>
                    )}
                  </div>
                )}

                {selectedTicket.cancelledReason && (
                  <p className="rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
                    Lý do hủy: {selectedTicket.cancelledReason}
                  </p>
                )}

                {selectedTicket.workLogs.length > 0 && (
                  <>
                    <Separator />
                    <div className="space-y-2.5">
                      <p className="text-xs font-medium text-muted-foreground">
                        Nhật ký xử lý ({selectedTicket.workLogs.length})
                      </p>
                      <ol className="space-y-2 border-l-2 border-border pl-3.5">
                        {selectedTicket.workLogs.map((log) => (
                          <li key={log.id} className="relative text-xs">
                            <span className="absolute top-1.5 -left-[19px] h-2 w-2 rounded-full bg-primary" />
                            <div className="flex items-center justify-between gap-2">
                              <strong className="text-foreground">
                                {log.actorName}
                              </strong>
                              <span className="text-[11px] text-muted-foreground tabular-nums">
                                {formatDateTime(log.createdAt)}
                              </span>
                            </div>
                            <p className="mt-0.5 leading-relaxed text-muted-foreground">
                              {formatTicketWorkLogNote(log.note)}
                            </p>
                          </li>
                        ))}
                      </ol>
                    </div>
                  </>
                )}
              </div>
            )}
          </ScrollArea>
        </SheetContent>
      </Sheet>

      <EvidencePreviewDialog
        item={previewEvidence}
        onOpenChange={(open) => {
          if (!open) setPreviewEvidence(null);
        }}
      />
    </div>
  );
}

export default function ResidentTicketsPage() {
  return <ResidentTicketsContent />;
}
