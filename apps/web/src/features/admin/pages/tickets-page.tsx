import * as React from 'react';
import {
  ArrowRight,
  Eye,
  Kanban,
  List,
  MoreHorizontal,
  Paperclip,
  Plus,
  RefreshCw,
  Search,
  Star,
  UserCheck,
} from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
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
import { toast } from '@/components/ui/toast';
import {
  StatusIndicator,
  type StatusTone,
} from '@/features/admin/components/status-indicator';
import {
  TablePagination,
  usePagination,
} from '@/features/admin/components/table-pagination';
import { TicketComposerDialog } from '@/features/admin/components/ticket-composer-dialog';
import {
  TICKET_PRIORITY_META,
  TICKET_STATUS_META,
  TicketDetailSheet,
} from '@/features/admin/components/ticket-detail-sheet';
import type { AdminOutletContext } from '@/features/admin/components/admin-layout';
import { formatVnd } from '@/features/admin/lib/format';
import {
  fetchTicketsApi,
  isTicketConflictError,
  updateTicketApi,
  type AdminTicketAssignee,
  type AdminTicketItem,
  type AdminTicketRoomOption,
  type AdminTicketStatus,
  type OperatorTicketStatus,
} from '@/features/admin/lib/tickets-api';
import { cn } from '@/lib/utils';

type ViewMode = 'kanban' | 'list';
type ListStatusFilter =
  | 'all'
  | 'incoming'
  | 'active'
  | 'awaiting_acceptance'
  | 'completed'
  | 'cancelled';

interface KanbanColumnDef {
  id: string;
  label: string;
  tone: StatusTone;
  statuses: readonly AdminTicketStatus[];
}

const KANBAN_COLUMNS: readonly KanbanColumnDef[] = [
  {
    id: 'incoming',
    label: 'Mới & xử lý lại',
    tone: 'expiring',
    statuses: ['new', 'reopened'],
  },
  {
    id: 'active',
    label: 'Đang xử lý',
    tone: 'maintenance',
    statuses: ['assigned', 'in_progress'],
  },
  {
    id: 'awaiting_acceptance',
    label: 'Chờ nghiệm thu',
    tone: 'occupied',
    statuses: ['awaiting_acceptance'],
  },
  {
    id: 'completed',
    label: 'Hoàn tất',
    tone: 'occupied',
    statuses: ['completed'],
  },
];

function getNextOperatorAction(
  ticket: AdminTicketItem,
): { status: OperatorTicketStatus; label: string } | null {
  switch (ticket.status) {
    case 'new':
    case 'reopened':
      return { status: 'in_progress', label: 'Bắt đầu xử lý' };
    case 'assigned':
      return { status: 'in_progress', label: 'Chuyển Đang xử lý' };
    case 'in_progress':
      return { status: 'awaiting_acceptance', label: 'Gửi cư dân nghiệm thu' };
    default:
      return null;
  }
}

export function TicketsPage() {
  const { facilityName } = useOutletContext<AdminOutletContext>();
  const [tickets, setTickets] = React.useState<AdminTicketItem[]>([]);
  const [assignees, setAssignees] = React.useState<AdminTicketAssignee[]>([]);
  const [rooms, setRooms] = React.useState<AdminTicketRoomOption[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [busyTicketId, setBusyTicketId] = React.useState<string | null>(null);

  const [viewMode, setViewMode] = React.useState<ViewMode>('kanban');
  const [statusFilter, setStatusFilter] = React.useState<ListStatusFilter>('all');
  const [urgentOnly, setUrgentOnly] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState('');

  const [composerOpen, setComposerOpen] = React.useState(false);
  const [detailTicketId, setDetailTicketId] = React.useState<string | null>(null);

  const loadTickets = React.useCallback(async (mode: 'initial' | 'refresh' = 'initial') => {
    if (mode === 'initial') setIsLoading(true);
    else setIsRefreshing(true);
    setLoadError(null);
    try {
      const res = await fetchTicketsApi();
      setTickets(res.tickets);
      setAssignees(res.assignees);
      setRooms(res.rooms);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Không thể tải danh sách sự cố sửa chữa.',
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  React.useEffect(() => {
    void loadTickets('initial');
  }, [loadTickets]);

  const incomingTickets = React.useMemo(
    () => tickets.filter((t) => t.status === 'new' || t.status === 'reopened'),
    [tickets],
  );
  const activeTickets = React.useMemo(
    () => tickets.filter((t) => t.status === 'assigned' || t.status === 'in_progress'),
    [tickets],
  );
  const awaitingTickets = React.useMemo(
    () => tickets.filter((t) => t.status === 'awaiting_acceptance'),
    [tickets],
  );
  const completedTickets = React.useMemo(
    () => tickets.filter((t) => t.status === 'completed'),
    [tickets],
  );
  const cancelledTickets = React.useMemo(
    () => tickets.filter((t) => t.status === 'cancelled'),
    [tickets],
  );

  const urgentOpenCount = React.useMemo(
    () =>
      tickets.filter(
        (t) =>
          t.priority === 'urgent' &&
          t.status !== 'completed' &&
          t.status !== 'cancelled',
      ).length,
    [tickets],
  );

  const averageRating = React.useMemo(() => {
    const rated = completedTickets.filter((t) => t.rating !== null);
    if (rated.length === 0) return null;
    const sum = rated.reduce((acc, t) => acc + (t.rating ?? 0), 0);
    return (sum / rated.length).toFixed(1);
  }, [completedTickets]);

  const filteredTickets = React.useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return tickets.filter((ticket) => {
      if (urgentOnly && ticket.priority !== 'urgent') {
        return false;
      }
      if (viewMode === 'list' && statusFilter !== 'all') {
        if (
          statusFilter === 'incoming' &&
          ticket.status !== 'new' &&
          ticket.status !== 'reopened'
        ) {
          return false;
        }
        if (
          statusFilter === 'active' &&
          ticket.status !== 'assigned' &&
          ticket.status !== 'in_progress'
        ) {
          return false;
        }
        if (
          statusFilter === 'awaiting_acceptance' &&
          ticket.status !== 'awaiting_acceptance'
        ) {
          return false;
        }
        if (statusFilter === 'completed' && ticket.status !== 'completed') {
          return false;
        }
        if (statusFilter === 'cancelled' && ticket.status !== 'cancelled') {
          return false;
        }
      }
      if (!query) return true;
      return (
        ticket.ticketNumber.toLowerCase().includes(query) ||
        ticket.roomCode.toLowerCase().includes(query) ||
        ticket.title.toLowerCase().includes(query) ||
        (ticket.residentName?.toLowerCase().includes(query) ?? false) ||
        ticket.category.toLowerCase().includes(query) ||
        (ticket.assigneeName?.toLowerCase().includes(query) ?? false)
      );
    });
  }, [tickets, urgentOnly, viewMode, statusFilter, searchQuery]);

  const {
    currentPage,
    totalPages,
    totalItems,
    startIndex,
    endIndex,
    pageItems: pagedTickets,
    setPage,
  } = usePagination(filteredTickets, 8);

  const detailTicket = React.useMemo(
    () => tickets.find((t) => t.id === detailTicketId) ?? null,
    [tickets, detailTicketId],
  );

  const listFilterOptions: readonly {
    value: ListStatusFilter;
    label: string;
    count: number;
  }[] = [
    { value: 'all', label: 'Tất cả', count: tickets.length },
    { value: 'incoming', label: 'Mới', count: incomingTickets.length },
    { value: 'active', label: 'Đang xử lý', count: activeTickets.length },
    { value: 'awaiting_acceptance', label: 'Chờ nghiệm thu', count: awaitingTickets.length },
    { value: 'completed', label: 'Hoàn tất', count: completedTickets.length },
    ...(cancelledTickets.length > 0
      ? [{ value: 'cancelled' as const, label: 'Đã hủy', count: cancelledTickets.length }]
      : []),
  ];

  const handleQuickTransition = async (
    ticket: AdminTicketItem,
    nextStatus: OperatorTicketStatus,
  ) => {
    if (busyTicketId) return;
    if (
      (nextStatus === 'assigned' ||
        nextStatus === 'in_progress' ||
        nextStatus === 'awaiting_acceptance') &&
      !ticket.assigneeId &&
      !ticket.externalContractorNote
    ) {
      setDetailTicketId(ticket.id);
      toast.add({
        title: 'Vui lòng phân công người xử lý hoặc thợ ngoài trước khi bắt đầu xử lý.',
        type: 'info',
      });
      return;
    }
    setBusyTicketId(ticket.id);
    try {
      const updated = await updateTicketApi(ticket.id, {
        expectedVersion: ticket.version,
        status: nextStatus,
      });
      setTickets((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      toast.add({
        title: `Đã chuyển ${updated.ticketNumber} sang "${TICKET_STATUS_META[updated.status].label}".`,
        type: 'success',
      });
    } catch (err) {
      toast.add({
        title:
          err instanceof Error ? err.message : 'Không thể chuyển trạng thái yêu cầu sửa chữa.',
        type: 'error',
      });
      if (isTicketConflictError(err)) {
        void loadTickets('refresh');
      }
    } finally {
      setBusyTicketId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            Sự cố &amp; sửa chữa{facilityName ? ` · ${facilityName}` : ''}
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Tiếp nhận, phân công xử lý và ghi nhận chi phí sửa chữa theo phòng.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            isDisabled={isLoading || isRefreshing}
            onClick={() => void loadTickets('refresh')}
          >
            {isRefreshing ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <RefreshCw data-icon="inline-start" aria-hidden="true" />
            )}
            Làm mới
          </Button>
          <Button
            type="button"
            size="sm"
            isDisabled={isLoading}
            onClick={() => setComposerOpen(true)}
          >
            <Plus data-icon="inline-start" aria-hidden="true" />
            Tạo yêu cầu
          </Button>
        </div>
      </div>

      {loadError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          <span>{loadError}</span>
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => void loadTickets('initial')}
          >
            Thử lại
          </Button>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-4">
          <div className="grid divide-y divide-border rounded-xl border border-border bg-card sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="space-y-2 px-5 py-3.5">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-7 w-16" />
              </div>
            ))}
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }).map((_, colIdx) => (
              <div
                key={colIdx}
                className="space-y-3 rounded-lg border border-border bg-card p-3.5"
              >
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-24 w-full" />
                <Skeleton className="h-24 w-full" />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className="grid divide-y divide-border rounded-xl border border-border bg-card sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
            <div className="px-5 py-3.5">
              <div className="text-xs text-muted-foreground">Mới &amp; xử lý lại</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                  {incomingTickets.length}
                </span>
                {urgentOpenCount > 0 ? (
                  <span className="text-xs font-medium text-[var(--status-overdue)] tabular-nums">
                    {urgentOpenCount} khẩn cấp
                  </span>
                ) : (
                  <span className="text-xs text-muted-foreground">chờ tiếp nhận</span>
                )}
              </div>
            </div>

            <div className="px-5 py-3.5">
              <div className="text-xs text-muted-foreground">Đang xử lý</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                  {activeTickets.length}
                </span>
                <span className="text-xs text-muted-foreground">đã phân công</span>
              </div>
            </div>

            <div className="px-5 py-3.5">
              <div className="text-xs text-muted-foreground">Chờ nghiệm thu</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-semibold tracking-tight text-[var(--status-occupied)] tabular-nums">
                  {awaitingTickets.length}
                </span>
                <span className="text-xs text-muted-foreground">chờ cư dân</span>
              </div>
            </div>

            <div className="px-5 py-3.5">
              <div className="text-xs text-muted-foreground">Hoàn tất</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                  {completedTickets.length}
                </span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {averageRating ? `TB ${averageRating}/5 sao` : 'đã nghiệm thu'}
                </span>
              </div>
            </div>
          </div>

          <Card className="gap-0 py-0 shadow-none">
            <CardHeader className="border-b border-border py-3.5">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <CardTitle className="text-sm font-semibold">
                  {viewMode === 'kanban' ? 'Bảng tiến độ xử lý' : 'Danh sách yêu cầu sửa chữa'}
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
                      placeholder="Tìm mã, phòng, tiêu đề..."
                      aria-label="Tìm kiếm sự cố"
                      className="h-8 pl-8 text-xs"
                    />
                  </div>

                  {viewMode === 'list' && (
                    <div
                      role="group"
                      aria-label="Lọc trạng thái sự cố"
                      className="inline-flex h-8 items-center rounded-md border border-border bg-muted/60 p-0.5"
                    >
                      {listFilterOptions.map((option) => {
                        const selected = statusFilter === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => {
                              setStatusFilter(option.value);
                              setPage(1);
                            }}
                            className={cn(
                              'inline-flex items-center gap-1 rounded-[5px] px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                              selected
                                ? 'bg-card text-foreground shadow-xs'
                                : 'text-muted-foreground hover:text-foreground',
                            )}
                          >
                            <span>{option.label}</span>
                            <span className="text-[11px] text-muted-foreground tabular-nums">
                              {option.count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <button
                    type="button"
                    aria-pressed={urgentOnly}
                    onClick={() => {
                      setUrgentOnly((prev) => !prev);
                      setPage(1);
                    }}
                    className={cn(
                      'inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      urgentOnly
                        ? 'border-[var(--status-overdue)]/40 bg-[var(--status-overdue)]/5 text-[var(--status-overdue)]'
                        : 'border-border bg-card text-muted-foreground hover:text-foreground',
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className="size-1.5 rounded-full bg-[var(--status-overdue)]"
                    />
                    <span>Khẩn cấp</span>
                  </button>

                  <div
                    role="group"
                    aria-label="Chế độ hiển thị"
                    className="inline-flex h-8 items-center rounded-md border border-border bg-muted/60 p-0.5"
                  >
                    <button
                      type="button"
                      aria-pressed={viewMode === 'kanban'}
                      onClick={() => setViewMode('kanban')}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-[5px] px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        viewMode === 'kanban'
                          ? 'bg-card text-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      <Kanban className="size-3.5" aria-hidden="true" />
                      <span>Kanban</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={viewMode === 'list'}
                      onClick={() => {
                        setViewMode('list');
                        setPage(1);
                      }}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-[5px] px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        viewMode === 'list'
                          ? 'bg-card text-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground',
                      )}
                    >
                      <List className="size-3.5" aria-hidden="true" />
                      <span>Danh sách</span>
                    </button>
                  </div>
                </div>
              </div>
            </CardHeader>

            <CardContent className={viewMode === 'kanban' ? 'p-4' : 'p-0'}>
              {filteredTickets.length === 0 ? (
                <div className="px-6 py-12 text-center">
                  <p className="text-sm font-medium text-foreground">
                    Không có yêu cầu sửa chữa phù hợp
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Thử đổi bộ lọc hoặc tạo yêu cầu mới.
                  </p>
                </div>
              ) : viewMode === 'kanban' ? (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                  {KANBAN_COLUMNS.map((column) => {
                    const columnTickets = filteredTickets.filter((t) =>
                      column.statuses.includes(t.status),
                    );
                    return (
                      <section
                        key={column.id}
                        aria-label={column.label}
                        className="flex flex-col rounded-lg border border-border bg-muted/25"
                      >
                        <div className="flex items-center justify-between border-b border-border px-3.5 py-2.5">
                          <StatusIndicator
                            label={column.label}
                            tone={column.tone}
                            className="text-xs font-medium"
                          />
                          <span className="text-xs font-medium text-muted-foreground tabular-nums">
                            {columnTickets.length}
                          </span>
                        </div>

                        <div className="flex-1 space-y-2.5 p-2.5">
                          {columnTickets.length === 0 ? (
                            <div className="rounded-md border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">
                              Trống
                            </div>
                          ) : (
                            columnTickets.map((ticket) => {
                              const priorityMeta = TICKET_PRIORITY_META[ticket.priority];
                              const nextAction = getNextOperatorAction(ticket);
                              const isBusy = busyTicketId === ticket.id;
                              return (
                                <article
                                  key={ticket.id}
                                  onClick={() => setDetailTicketId(ticket.id)}
                                  className={cn(
                                    'group cursor-pointer rounded-lg border border-border bg-card p-3 transition-colors hover:border-primary/40',
                                    ticket.status === 'reopened' &&
                                      'border-l-2 border-l-[var(--status-overdue)]',
                                  )}
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex min-w-0 items-center gap-1.5 text-xs">
                                      <span className="font-mono text-muted-foreground">
                                        {ticket.ticketNumber}
                                      </span>
                                      <span className="text-muted-foreground">·</span>
                                      <span className="font-semibold text-foreground">
                                        {ticket.roomCode}
                                      </span>
                                    </div>

                                    <div
                                      className="flex items-center gap-1"
                                      onClick={(event) => event.stopPropagation()}
                                    >
                                      {(ticket.priority === 'urgent' ||
                                        ticket.priority === 'high') && (
                                        <Badge variant={priorityMeta.variant}>
                                          {priorityMeta.label}
                                        </Badge>
                                      )}

                                      <DropdownMenuTrigger>
                                        <Button
                                          type="button"
                                          variant="ghost"
                                          size="icon-xs"
                                          isDisabled={isBusy}
                                          aria-label={`Thao tác cho ${ticket.ticketNumber}`}
                                        >
                                          {isBusy ? (
                                            <Spinner />
                                          ) : (
                                            <MoreHorizontal className="size-3.5" aria-hidden="true" />
                                          )}
                                        </Button>
                                        <DropdownMenu>
                                          <DropdownMenuGroup>
                                            <DropdownMenuLabel>
                                              {ticket.ticketNumber}
                                            </DropdownMenuLabel>
                                            <DropdownMenuItem
                                              textValue="Xem và xử lý"
                                              onAction={() => setDetailTicketId(ticket.id)}
                                            >
                                              <Eye className="size-3.5" aria-hidden="true" />
                                              Xem &amp; xử lý
                                            </DropdownMenuItem>
                                            {nextAction && (
                                              <>
                                                <DropdownMenuSeparator />
                                                <DropdownMenuItem
                                                  textValue={nextAction.label}
                                                  onAction={() =>
                                                    void handleQuickTransition(
                                                      ticket,
                                                      nextAction.status,
                                                    )
                                                  }
                                                >
                                                  <ArrowRight className="size-3.5" aria-hidden="true" />
                                                  {nextAction.label}
                                                </DropdownMenuItem>
                                              </>
                                            )}
                                          </DropdownMenuGroup>
                                        </DropdownMenu>
                                      </DropdownMenuTrigger>
                                    </div>
                                  </div>

                                  <h3 className="mt-2 line-clamp-2 text-sm font-medium leading-snug text-foreground group-hover:text-primary">
                                    {ticket.title}
                                  </h3>

                                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                    <Badge variant="outline">{ticket.category}</Badge>
                                    {ticket.status === 'reopened' && (
                                      <Badge variant="destructive">Xử lý lại</Badge>
                                    )}
                                    {ticket.attachments.length > 0 && (
                                      <span className="inline-flex items-center gap-0.5 text-[11px] text-muted-foreground tabular-nums">
                                        <Paperclip className="size-3" aria-hidden="true" />
                                        {ticket.attachments.length}
                                      </span>
                                    )}
                                  </div>

                                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-2 text-[11px] text-muted-foreground">
                                    <span className="inline-flex min-w-0 items-center gap-1 truncate">
                                      <UserCheck className="size-3 shrink-0" aria-hidden="true" />
                                      <span className="truncate">
                                        {ticket.assigneeName ?? 'Chưa phân công'}
                                      </span>
                                    </span>

                                    {ticket.status === 'completed' && ticket.rating !== null ? (
                                      <span className="inline-flex shrink-0 items-center gap-0.5 font-medium text-foreground tabular-nums">
                                        <Star
                                          className="size-3 fill-amber-400 text-amber-500"
                                          aria-hidden="true"
                                        />
                                        {ticket.rating}/5
                                      </span>
                                    ) : ticket.costVnd > 0 ? (
                                      <span className="shrink-0 font-medium text-foreground tabular-nums">
                                        {formatVnd(ticket.costVnd)}
                                      </span>
                                    ) : (
                                      <span className="shrink-0 tabular-nums">
                                        {ticket.updatedAt.slice(6)}
                                      </span>
                                    )}
                                  </div>
                                </article>
                              );
                            })
                          )}
                        </div>
                      </section>
                    );
                  })}
                </div>
              ) : (
                <>
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/35 hover:bg-muted/35">
                        <TableHead className="px-5 py-2.5 text-xs font-medium text-muted-foreground">
                          Sự cố
                        </TableHead>
                        <TableHead className="py-2.5 text-xs font-medium text-muted-foreground">
                          Phòng
                        </TableHead>
                        <TableHead className="py-2.5 text-xs font-medium text-muted-foreground">
                          Trạng thái
                        </TableHead>
                        <TableHead className="py-2.5 text-xs font-medium text-muted-foreground">
                          Phụ trách
                        </TableHead>
                        <TableHead className="py-2.5 text-right text-xs font-medium text-muted-foreground">
                          Chi phí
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
                      {pagedTickets.map((ticket) => {
                        const statusMeta = TICKET_STATUS_META[ticket.status];
                        const priorityMeta = TICKET_PRIORITY_META[ticket.priority];
                        const nextAction = getNextOperatorAction(ticket);
                        const isBusy = busyTicketId === ticket.id;

                        return (
                          <TableRow
                            key={ticket.id}
                            className="group cursor-pointer hover:bg-accent/35"
                            onClick={() => setDetailTicketId(ticket.id)}
                          >
                            <TableCell className="max-w-md px-5 py-3.5">
                              <div className="truncate font-medium text-foreground group-hover:text-primary">
                                {ticket.title}
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                                <span className="font-mono">{ticket.ticketNumber}</span>
                                <Badge variant="outline">{ticket.category}</Badge>
                                {ticket.priority !== 'normal' && (
                                  <Badge variant={priorityMeta.variant}>
                                    {priorityMeta.label}
                                  </Badge>
                                )}
                                {ticket.attachments.length > 0 && (
                                  <span className="inline-flex items-center gap-0.5 tabular-nums">
                                    <Paperclip className="size-3" aria-hidden="true" />
                                    {ticket.attachments.length}
                                  </span>
                                )}
                              </div>
                            </TableCell>

                            <TableCell className="py-3.5 text-sm">
                              <div className="font-medium text-foreground">{ticket.roomCode}</div>
                              <div className="text-xs text-muted-foreground">
                                {ticket.residentName ?? 'Phòng trống'}
                              </div>
                            </TableCell>

                            <TableCell className="py-3.5">
                              <StatusIndicator
                                label={statusMeta.label}
                                tone={statusMeta.tone}
                                className="text-xs"
                              />
                              {ticket.status === 'completed' && ticket.rating !== null && (
                                <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
                                  <Star
                                    className="size-3 fill-amber-400 text-amber-500"
                                    aria-hidden="true"
                                  />
                                  {ticket.rating}/5 sao
                                </div>
                              )}
                            </TableCell>

                            <TableCell className="py-3.5 text-xs text-foreground">
                              {ticket.assigneeName ?? (
                                <span className="text-muted-foreground">Chưa phân công</span>
                              )}
                            </TableCell>

                            <TableCell className="py-3.5 text-right text-xs tabular-nums">
                              {ticket.costVnd > 0 ? (
                                <div>
                                  <div className="font-medium text-foreground">
                                    {formatVnd(ticket.costVnd)}
                                  </div>
                                  <div className="text-[11px] text-muted-foreground">
                                    {ticket.costAllocation === 'expense'
                                      ? 'Chi tòa nhà'
                                      : 'Phụ thu cư dân'}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </TableCell>

                            <TableCell className="py-3.5 text-xs text-muted-foreground tabular-nums">
                              {ticket.updatedAt}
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
                                  isDisabled={isBusy}
                                  aria-label={`Thao tác cho ${ticket.ticketNumber}`}
                                >
                                  {isBusy ? (
                                    <Spinner />
                                  ) : (
                                    <MoreHorizontal className="size-4" aria-hidden="true" />
                                  )}
                                </Button>
                                <DropdownMenu>
                                  <DropdownMenuGroup>
                                    <DropdownMenuLabel>{ticket.ticketNumber}</DropdownMenuLabel>
                                    <DropdownMenuItem
                                      textValue="Xem và xử lý"
                                      onAction={() => setDetailTicketId(ticket.id)}
                                    >
                                      <Eye className="size-3.5" aria-hidden="true" />
                                      Xem &amp; xử lý
                                    </DropdownMenuItem>
                                    {nextAction && (
                                      <>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem
                                          textValue={nextAction.label}
                                          onAction={() =>
                                            void handleQuickTransition(ticket, nextAction.status)
                                          }
                                        >
                                          <ArrowRight className="size-3.5" aria-hidden="true" />
                                          {nextAction.label}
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

                  <TablePagination
                    currentPage={currentPage}
                    totalPages={totalPages}
                    totalItems={totalItems}
                    startIndex={startIndex}
                    endIndex={endIndex}
                    itemLabel="yêu cầu"
                    onPageChange={setPage}
                  />
                </>
              )}
            </CardContent>
          </Card>
        </>
      )}

      <TicketComposerDialog
        open={composerOpen}
        onOpenChange={setComposerOpen}
        rooms={rooms}
        assignees={assignees}
        onCreated={(created) => {
          setTickets((prev) => [created, ...prev]);
          setDetailTicketId(created.id);
          toast.add({
            title: `Đã tạo yêu cầu sửa chữa ${created.ticketNumber} cho phòng ${created.roomCode}.`,
            type: 'success',
          });
        }}
      />

      <TicketDetailSheet
        ticket={detailTicket}
        open={Boolean(detailTicket)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setDetailTicketId(null);
        }}
        assignees={assignees}
        onUpdated={(updated, message) => {
          setTickets((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
          toast.add({ title: message, type: 'success' });
        }}
      />
    </div>
  );
}
