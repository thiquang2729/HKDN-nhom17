import * as React from 'react';
import {
  CalendarClock,
  Eye,
  FilePenLine,
  Megaphone,
  MoreHorizontal,
  Paperclip,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  Undo2,
} from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/ui/toast';
import { Toggle } from '@/components/ui/toggle';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { NoticeComposerDialog } from '@/features/admin/components/notice-composer-dialog';
import { NoticeDetailSheet } from '@/features/admin/components/notice-detail-sheet';
import {
  StatusIndicator,
  type StatusTone,
} from '@/features/admin/components/status-indicator';
import {
  TablePagination,
  usePagination,
} from '@/features/admin/components/table-pagination';
import type { AdminOutletContext } from '@/features/admin/components/admin-layout';
import type {
  NoticeResidentDirectoryItem,
  NoticeSampleItem,
  NoticeStatus,
} from '@/features/admin/data/sample-portal-data';
import {
  deleteDraftNoticeApi,
  fetchNotices,
  publishNoticeApi,
  withdrawNoticeApi,
} from '@/features/admin/lib/notices-api';
import { cn } from '@/lib/utils';

type NoticeFilter = 'all' | NoticeStatus;

const NOTICE_STATUS_META: Record<NoticeStatus, { label: string; tone: StatusTone }> = {
  published: { label: 'Đã phát hành', tone: 'occupied' },
  draft: { label: 'Bản nháp', tone: 'expiring' },
  withdrawn: { label: 'Đã thu hồi', tone: 'neutral' },
};

export function NoticesPage() {
  const { facilityName } = useOutletContext<AdminOutletContext>();
  const [notices, setNotices] = React.useState<NoticeSampleItem[]>([]);
  const [residentDirectory, setResidentDirectory] = React.useState<
    NoticeResidentDirectoryItem[]
  >([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  const [statusFilter, setStatusFilter] = React.useState<NoticeFilter>('all');
  const [emergencyOnly, setEmergencyOnly] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState('');

  const [composerOpen, setComposerOpen] = React.useState(false);
  const [editingNoticeId, setEditingNoticeId] = React.useState<string | null>(null);
  const [detailNoticeId, setDetailNoticeId] = React.useState<string | null>(null);

  const [withdrawTarget, setWithdrawTarget] = React.useState<NoticeSampleItem | null>(null);
  const [withdrawReason, setWithdrawReason] = React.useState('');
  const [withdrawError, setWithdrawError] = React.useState<string | null>(null);
  const [isWithdrawing, setIsWithdrawing] = React.useState(false);

  const [deleteTarget, setDeleteTarget] = React.useState<NoticeSampleItem | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);

  const loadNotices = React.useCallback(async (showSpinner = false) => {
    if (showSpinner) setIsRefreshing(true);
    setLoadError(null);
    try {
      const response = await fetchNotices();
      setNotices(response.notices);
      setResidentDirectory(response.residentDirectory);
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : 'Không thể tải danh sách thông báo.',
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  React.useEffect(() => {
    void loadNotices(false);
  }, [loadNotices]);

  const publishedNotices = React.useMemo(
    () => notices.filter((item) => item.status === 'published'),
    [notices],
  );
  const draftNotices = React.useMemo(
    () => notices.filter((item) => item.status === 'draft'),
    [notices],
  );
  const withdrawnNotices = React.useMemo(
    () => notices.filter((item) => item.status === 'withdrawn'),
    [notices],
  );
  const activeEmergencyCount = React.useMemo(
    () => publishedNotices.filter((item) => item.importance === 'emergency').length,
    [publishedNotices],
  );

  const readMetrics = React.useMemo(() => {
    let totalDelivered = 0;
    let totalRead = 0;
    for (const notice of publishedNotices) {
      totalDelivered += notice.recipients.length;
      totalRead += notice.recipients.filter((r) => r.readAt !== null).length;
    }
    const percent =
      totalDelivered > 0 ? Math.round((totalRead / totalDelivered) * 100) : 0;
    return { totalDelivered, totalRead, percent };
  }, [publishedNotices]);

  const filteredNotices = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return notices.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) {
        return false;
      }
      if (emergencyOnly && item.importance !== 'emergency') {
        return false;
      }
      if (!query) return true;
      return (
        item.title.toLowerCase().includes(query) ||
        item.body.toLowerCase().includes(query) ||
        item.authorName.toLowerCase().includes(query) ||
        item.recipients.some(
          (recipient) =>
            recipient.roomCode.toLowerCase().includes(query) ||
            recipient.residentName.toLowerCase().includes(query),
        )
      );
    });
  }, [notices, statusFilter, emergencyOnly, searchQuery]);

  const {
    currentPage,
    totalPages,
    totalItems,
    startIndex,
    endIndex,
    pageItems: pagedNotices,
    setPage,
  } = usePagination(filteredNotices, 6);

  const editingNotice = React.useMemo(
    () => notices.find((item) => item.id === editingNoticeId) ?? null,
    [notices, editingNoticeId],
  );
  const detailNotice = React.useMemo(
    () => notices.find((item) => item.id === detailNoticeId) ?? null,
    [notices, detailNoticeId],
  );

  const filterOptions: readonly { value: NoticeFilter; label: string; count: number }[] = [
    { value: 'all', label: 'Tất cả', count: notices.length },
    { value: 'published', label: 'Phát hành', count: publishedNotices.length },
    { value: 'draft', label: 'Nháp', count: draftNotices.length },
    { value: 'withdrawn', label: 'Thu hồi', count: withdrawnNotices.length },
  ];

  const openCreateComposer = () => {
    setEditingNoticeId(null);
    setComposerOpen(true);
  };

  const openEditComposer = (notice: NoticeSampleItem) => {
    setEditingNoticeId(notice.id);
    setComposerOpen(true);
  };

  const handlePublish = async (notice: NoticeSampleItem) => {
    try {
      const published = await publishNoticeApi(notice.id, notice.etag);
      toast.add({
        type: 'success',
        title: 'Đã phát hành thông báo',
        description: `"${published.title}" đã gửi tới ${published.recipients.length} cư dân.`,
      });
      await loadNotices(false);
    } catch (error) {
      toast.add({
        type: 'error',
        title: 'Không thể phát hành',
        description: error instanceof Error ? error.message : 'Vui lòng thử lại.',
      });
    }
  };

  const openWithdrawDialog = (notice: NoticeSampleItem) => {
    setWithdrawTarget(notice);
    setWithdrawReason('');
    setWithdrawError(null);
  };

  const handleSubmitWithdraw = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!withdrawTarget || isWithdrawing) return;
    const trimmed = withdrawReason.trim();
    if (trimmed.length < 3) {
      setWithdrawError('Vui lòng nhập lý do thu hồi (ít nhất 3 ký tự).');
      return;
    }

    setIsWithdrawing(true);
    try {
      const updated = await withdrawNoticeApi(
        withdrawTarget.id,
        trimmed,
        withdrawTarget.etag,
      );
      toast.add({
        type: 'info',
        title: 'Đã thu hồi thông báo',
        description: `"${updated.title}" đã được ẩn khỏi bảng tin cư dân.`,
      });
      setWithdrawTarget(null);
      setWithdrawReason('');
      setWithdrawError(null);
      await loadNotices(false);
    } catch (error) {
      setWithdrawError(
        error instanceof Error ? error.message : 'Không thể thu hồi thông báo.',
      );
    } finally {
      setIsWithdrawing(false);
    }
  };

  const handleConfirmDeleteDraft = async () => {
    if (!deleteTarget || isDeleting) return;
    const targetId = deleteTarget.id;
    const targetEtag = deleteTarget.etag;
    const title = deleteTarget.title;
    setIsDeleting(true);
    try {
      await deleteDraftNoticeApi(targetId, targetEtag);
      if (detailNoticeId === targetId) {
        setDetailNoticeId(null);
      }
      toast.add({
        type: 'success',
        title: 'Đã xóa bản nháp',
        description: title,
      });
      setDeleteTarget(null);
      await loadNotices(false);
    } catch (error) {
      toast.add({
        type: 'error',
        title: 'Không thể xóa bản nháp',
        description: error instanceof Error ? error.message : 'Vui lòng thử lại.',
      });
      setDeleteTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            Thông báo &amp; bảng tin{facilityName ? ` · ${facilityName}` : ''}
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Soạn, phát hành và theo dõi lượt đọc bảng tin cư dân.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            isDisabled={isRefreshing}
            onClick={() => void loadNotices(true)}
          >
            {isRefreshing ? (
              <Spinner data-icon="inline-start" aria-hidden="true" />
            ) : (
              <RefreshCw data-icon="inline-start" aria-hidden="true" />
            )}
            Làm mới
          </Button>
          <Button type="button" size="sm" onClick={openCreateComposer}>
            <Plus data-icon="inline-start" aria-hidden="true" />
            Soạn thông báo
          </Button>
        </div>
      </div>

      {loadError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          <span>{loadError}</span>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => void loadNotices(true)}
          >
            Thử lại
          </Button>
        </div>
      )}

      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            setStatusFilter('all');
            setEmergencyOnly(false);
            setPage(1);
          }}
          className={cn(
            'group flex flex-col justify-between rounded-xl border bg-card p-4 text-left transition-all hover:border-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            statusFilter === 'all' && !emergencyOnly
              ? 'border-primary/40 ring-1 ring-primary/15'
              : 'border-border',
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Tổng bản tin
            </span>
            <span className="flex size-8 items-center justify-center rounded-lg bg-muted/70 text-muted-foreground transition-colors group-hover:text-foreground">
              <Megaphone className="size-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {notices.length}
            </span>
            <Badge variant="secondary" className="tabular-nums">
              {withdrawnNotices.length} thu hồi
            </Badge>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter('published');
            setEmergencyOnly(false);
            setPage(1);
          }}
          className={cn(
            'group flex flex-col justify-between rounded-xl border bg-card p-4 text-left transition-all hover:border-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            statusFilter === 'published' && !emergencyOnly
              ? 'border-primary/40 ring-1 ring-primary/15'
              : 'border-border',
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Đang phát hành
            </span>
            <span className="flex size-8 items-center justify-center rounded-lg bg-[var(--status-occupied)]/10 text-[var(--status-occupied)]">
              <Send className="size-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {publishedNotices.length}
            </span>
            {activeEmergencyCount > 0 ? (
              <Badge variant="destructive" className="tabular-nums">
                {activeEmergencyCount} khẩn cấp
              </Badge>
            ) : (
              <Badge variant="outline">Bình thường</Badge>
            )}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusFilter('draft');
            setEmergencyOnly(false);
            setPage(1);
          }}
          className={cn(
            'group flex flex-col justify-between rounded-xl border bg-card p-4 text-left transition-all hover:border-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            statusFilter === 'draft'
              ? 'border-primary/40 ring-1 ring-primary/15'
              : 'border-border',
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Bản nháp
            </span>
            <span className="flex size-8 items-center justify-center rounded-lg bg-[var(--status-attention)]/10 text-[var(--status-attention)]">
              <FilePenLine className="size-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
              {draftNotices.length}
            </span>
            <Badge variant="outline">Chờ phát hành</Badge>
          </div>
        </button>

        <div className="flex flex-col justify-between rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Tỷ lệ đã đọc
            </span>
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary/8 text-primary">
              <Eye className="size-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-3 space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                {readMetrics.percent}%
              </span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {readMetrics.totalRead}/{readMetrics.totalDelivered} lượt
              </span>
            </div>
            <Progress
              value={readMetrics.percent}
              aria-label={`Tỷ lệ đã đọc ${readMetrics.percent}%`}
              indicatorClassName="bg-[var(--status-occupied)]"
            />
          </div>
        </div>
      </div>

      <Card className="gap-0 py-0 shadow-none">
        <CardHeader className="flex flex-col gap-3 border-b border-border px-5 py-3.5 [.border-b]:pb-3.5 lg:flex-row lg:items-center lg:justify-between">
          <CardTitle className="text-sm font-semibold">
            Danh sách bảng tin
          </CardTitle>

          <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-full sm:w-56">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => {
                    setSearchQuery(event.target.value);
                    setPage(1);
                  }}
                  placeholder="Tìm tiêu đề, phòng..."
                  aria-label="Tìm kiếm thông báo"
                  className="h-8 pl-8 text-xs"
                />
              </div>

              <ToggleGroup
                variant="outline"
                size="sm"
                spacing={0}
                aria-label="Lọc trạng thái thông báo"
                value={[statusFilter]}
                onValueChange={(nextValues) => {
                  const next = nextValues[0];
                  if (
                    next === 'all' ||
                    next === 'published' ||
                    next === 'draft' ||
                    next === 'withdrawn'
                  ) {
                    setStatusFilter(next);
                    setPage(1);
                  }
                }}
              >
                {filterOptions.map((option) => (
                  <ToggleGroupItem
                    key={option.value}
                    value={option.value}
                    className="h-8 gap-1.5 text-xs"
                  >
                    <span>{option.label}</span>
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {option.count}
                    </span>
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>

              <Toggle
                variant="outline"
                size="sm"
                pressed={emergencyOnly}
                onPressedChange={(pressed) => {
                  setEmergencyOnly(pressed);
                  setPage(1);
                }}
                aria-label="Chỉ hiển thị thông báo khẩn cấp"
                className="h-8 gap-1.5 text-xs aria-pressed:border-destructive/40 aria-pressed:bg-destructive/10 aria-pressed:text-destructive"
              >
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full bg-destructive"
                />
                <span>Khẩn cấp</span>
              </Toggle>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-3 p-5">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : filteredNotices.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-foreground">
                Không có thông báo phù hợp
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Thử đổi bộ lọc hoặc tạo thông báo mới.
              </p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/35 hover:bg-muted/35">
                    <TableHead className="px-5 py-2.5 text-xs font-medium text-muted-foreground">
                      Tiêu đề
                    </TableHead>
                    <TableHead className="py-2.5 text-xs font-medium text-muted-foreground">
                      Người nhận
                    </TableHead>
                    <TableHead className="py-2.5 text-xs font-medium text-muted-foreground">
                      Trạng thái
                    </TableHead>
                    <TableHead className="py-2.5 text-xs font-medium text-muted-foreground">
                      Đã đọc
                    </TableHead>
                    <TableHead className="py-2.5 text-xs font-medium text-muted-foreground">
                      Cập nhật
                    </TableHead>
                    <TableHead className="w-12 px-5 py-2.5 text-right text-xs font-medium text-muted-foreground">
                      <span className="sr-only">Thao tác</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagedNotices.map((notice) => {
                    const statusMeta = NOTICE_STATUS_META[notice.status];
                    const totalRecipients = notice.recipients.length;
                    const readCount = notice.recipients.filter(
                      (r) => r.readAt !== null,
                    ).length;
                    const readPercent =
                      totalRecipients > 0
                        ? Math.round((readCount / totalRecipients) * 100)
                        : 0;
                    const roomPreview = notice.recipients
                      .slice(0, 2)
                      .map((r) => r.roomCode)
                      .join(', ');

                    return (
                      <TableRow
                        key={notice.id}
                        className="group cursor-pointer hover:bg-accent/35"
                        onClick={() => setDetailNoticeId(notice.id)}
                      >
                        <TableCell className="max-w-md px-5 py-3.5">
                          <div className="flex items-center gap-2">
                            <span className="truncate font-medium text-foreground group-hover:text-primary">
                              {notice.title}
                            </span>
                            {notice.importance === 'emergency' && (
                              <Badge variant="destructive">Khẩn cấp</Badge>
                            )}
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            <Badge variant="secondary" className="font-mono">
                              v{notice.version}
                            </Badge>
                            {notice.attachments.length > 0 && (
                              <Badge variant="outline" className="tabular-nums">
                                <Paperclip data-icon="inline-start" aria-hidden="true" />
                                {notice.attachments.length}
                              </Badge>
                            )}
                            {notice.status === 'published' &&
                              notice.visibleFrom &&
                              Date.parse(notice.visibleFrom) > Date.now() && (
                                <Badge variant="outline" className="tabular-nums">
                                  <CalendarClock data-icon="inline-start" aria-hidden="true" />
                                  Hẹn {notice.visibleFromLabel}
                                </Badge>
                              )}
                            {notice.status === 'published' && notice.expiresAtLabel && (
                              <Badge variant="outline" className="tabular-nums">
                                <CalendarClock data-icon="inline-start" aria-hidden="true" />
                                Hết {notice.expiresAtLabel}
                              </Badge>
                            )}
                          </div>
                        </TableCell>

                        <TableCell className="py-3.5 text-sm">
                          {notice.audience === 'all_residents' ? (
                            <span className="text-foreground tabular-nums">
                              Tất cả ({totalRecipients})
                            </span>
                          ) : notice.audience === 'floor' ? (
                            <div>
                              <span className="text-foreground tabular-nums">
                                Tầng {notice.targetFilter || '—'}
                              </span>
                              <div className="text-[11px] text-muted-foreground tabular-nums">
                                {totalRecipients} cư dân
                              </div>
                            </div>
                          ) : notice.audience === 'rooms' ? (
                            <div>
                              <span className="text-foreground tabular-nums">
                                Phòng {notice.targetFilter || '—'}
                              </span>
                              <div className="text-[11px] text-muted-foreground tabular-nums">
                                {totalRecipients} cư dân
                              </div>
                            </div>
                          ) : (
                            <div>
                              <span className="text-foreground tabular-nums">
                                {totalRecipients} cư dân
                              </span>
                              <div className="text-[11px] text-muted-foreground tabular-nums">
                                {roomPreview}
                                {totalRecipients > 2 ? ` +${totalRecipients - 2}` : ''}
                              </div>
                            </div>
                          )}
                        </TableCell>

                        <TableCell className="py-3.5">
                          <StatusIndicator
                            label={statusMeta.label}
                            tone={statusMeta.tone}
                          />
                        </TableCell>

                        <TableCell className="py-3.5">
                          {notice.status === 'draft' ? (
                            <span className="text-xs text-muted-foreground">—</span>
                          ) : (
                            <div className="w-28 space-y-1">
                              <div className="flex items-center justify-between text-xs tabular-nums">
                                <span className="font-medium text-foreground">
                                  {readCount}/{totalRecipients}
                                </span>
                                <span className="text-muted-foreground">
                                  {readPercent}%
                                </span>
                              </div>
                              <Progress
                                value={readPercent}
                                aria-label={`Đã đọc ${readPercent}%`}
                                indicatorClassName={
                                  readPercent > 0
                                    ? 'bg-[var(--status-occupied)]'
                                    : 'bg-muted-foreground/30'
                                }
                              />
                            </div>
                          )}
                        </TableCell>

                        <TableCell className="py-3.5">
                          <div className="text-xs text-foreground tabular-nums">
                            {notice.publishedAt ?? notice.updatedAt}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {notice.authorName}
                          </div>
                        </TableCell>

                        <TableCell
                          className="px-5 py-3.5 text-right"
                          onClick={(event) => event.stopPropagation()}
                        >
                          <DropdownMenuTrigger>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              aria-label={`Thao tác ${notice.title}`}
                            >
                              <MoreHorizontal aria-hidden="true" />
                            </Button>
                            <DropdownMenu>
                              <DropdownMenuGroup>
                                <DropdownMenuLabel>
                                  Phiên bản v{notice.version}
                                </DropdownMenuLabel>
                                <DropdownMenuItem
                                  textValue="Xem chi tiết"
                                  onAction={() => setDetailNoticeId(notice.id)}
                                >
                                  <Eye className="size-3.5" aria-hidden="true" />
                                  Xem chi tiết
                                </DropdownMenuItem>

                                {notice.status === 'draft' && (
                                  <>
                                    <DropdownMenuItem
                                      textValue="Chỉnh sửa"
                                      onAction={() => openEditComposer(notice)}
                                    >
                                      <Pencil className="size-3.5" aria-hidden="true" />
                                      Chỉnh sửa
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      textValue="Phát hành"
                                      onAction={() => handlePublish(notice)}
                                    >
                                      <Send className="size-3.5" aria-hidden="true" />
                                      Phát hành
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      textValue="Xóa bản nháp"
                                      className="text-[var(--status-overdue)]"
                                      onAction={() => setDeleteTarget(notice)}
                                    >
                                      <Trash2 className="size-3.5" aria-hidden="true" />
                                      Xóa bản nháp
                                    </DropdownMenuItem>
                                  </>
                                )}

                                {notice.status === 'published' && (
                                  <>
                                    <DropdownMenuItem
                                      textValue="Sửa phiên bản mới"
                                      onAction={() => openEditComposer(notice)}
                                    >
                                      <Pencil className="size-3.5" aria-hidden="true" />
                                      Sửa (tạo v{notice.version + 1})
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      textValue="Thu hồi"
                                      className="text-[var(--status-overdue)]"
                                      onAction={() => openWithdrawDialog(notice)}
                                    >
                                      <Undo2 className="size-3.5" aria-hidden="true" />
                                      Thu hồi
                                    </DropdownMenuItem>
                                  </>
                                )}
                              </DropdownMenuGroup>
                            </DropdownMenu>
                          </DropdownMenuTrigger>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>

              <div className="border-t border-border px-5 py-3">
                <TablePagination
                  currentPage={currentPage}
                  totalPages={totalPages}
                  totalItems={totalItems}
                  startIndex={startIndex}
                  endIndex={endIndex}
                  itemLabel="bản tin"
                  onPageChange={setPage}
                />
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <NoticeComposerDialog
        open={composerOpen}
        onOpenChange={(open) => {
          setComposerOpen(open);
          if (!open) setEditingNoticeId(null);
        }}
        editingNotice={editingNotice}
        residentDirectory={residentDirectory}
        onSaved={(_saved, message) => {
          toast.add({
            type: 'success',
            title: message,
          });
          void loadNotices(false);
        }}
      />

      <NoticeDetailSheet
        notice={detailNotice}
        open={detailNotice !== null}
        onOpenChange={(open) => {
          if (!open) setDetailNoticeId(null);
        }}
        onEdit={(notice) => {
          setDetailNoticeId(null);
          openEditComposer(notice);
        }}
        onPublish={(notice) => void handlePublish(notice)}
        onRequestWithdraw={(notice) => {
          setDetailNoticeId(null);
          openWithdrawDialog(notice);
        }}
        onRequestDeleteDraft={(notice) => setDeleteTarget(notice)}
      />

      <Dialog
        open={withdrawTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setWithdrawTarget(null);
            setWithdrawReason('');
            setWithdrawError(null);
          }
        }}
        className="max-w-md"
      >
        <DialogHeader>
          <DialogTitle>Thu hồi thông báo</DialogTitle>
          <DialogDescription>
            Ẩn ngay khỏi Bảng tin cư dân và giữ lại lịch sử phiên bản.
          </DialogDescription>
        </DialogHeader>

        {withdrawTarget && (
          <form onSubmit={handleSubmitWithdraw} className="space-y-4">
            <div className="rounded-lg border border-border bg-muted/35 px-3.5 py-2.5 text-xs">
              <div className="font-medium text-foreground">{withdrawTarget.title}</div>
              <div className="mt-0.5 text-muted-foreground tabular-nums">
                v{withdrawTarget.version} · {withdrawTarget.recipients.length} người nhận
              </div>
            </div>

            <Field>
              <FieldLabel htmlFor="withdraw-reason">Lý do thu hồi</FieldLabel>
              <Textarea
                id="withdraw-reason"
                rows={3}
                value={withdrawReason}
                onChange={(event) => {
                  setWithdrawReason(event.target.value);
                  setWithdrawError(null);
                }}
                placeholder="Nhập ngắn gọn lý do thu hồi..."
                required
              />
              {withdrawError && <FieldError>{withdrawError}</FieldError>}
            </Field>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                isDisabled={isWithdrawing}
                onClick={() => setWithdrawTarget(null)}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                size="sm"
                variant="destructive"
                isDisabled={isWithdrawing}
              >
                {isWithdrawing ? (
                  <Spinner data-icon="inline-start" aria-hidden="true" />
                ) : (
                  <Undo2 data-icon="inline-start" aria-hidden="true" />
                )}
                Thu hồi
              </Button>
            </DialogFooter>
          </form>
        )}
      </Dialog>

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa bản nháp này?</AlertDialogTitle>
            <AlertDialogDescription>
              Bản nháp <strong className="text-foreground">{deleteTarget?.title}</strong> sẽ bị xóa vĩnh viễn.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Hủy</AlertDialogCancel>
            <AlertDialogAction
              disabled={isDeleting}
              onClick={() => void handleConfirmDeleteDraft()}
              className="bg-[var(--status-overdue)] text-white hover:bg-[var(--status-overdue)]/90"
            >
              {isDeleting ? 'Đang xóa...' : 'Xóa'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
