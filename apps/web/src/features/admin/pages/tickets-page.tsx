import * as React from 'react';
import {
  Paperclip,
  Plus,
  UserCheck,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/toast';
import {
  StatusIndicator,
  type StatusTone,
} from '@/features/admin/components/status-indicator';
import { TicketComposerDialog } from '@/features/admin/components/ticket-composer-dialog';
import {
  TICKET_PRIORITY_META,
  TicketDetailSheet,
} from '@/features/admin/components/ticket-detail-sheet';
import {
  fetchTicketsApi,
  type AdminTicketAssignee,
  type AdminTicketItem,
  type AdminTicketRoomOption,
  type AdminTicketStatus,
} from '@/features/admin/lib/tickets-api';
import { cn } from '@/lib/utils';

interface KanbanColumnDef {
  id: string;
  label: string;
  tone: StatusTone;
  statuses: readonly AdminTicketStatus[];
}

const KANBAN_COLUMNS: readonly KanbanColumnDef[] = [
  {
    id: 'incoming',
    label: 'Mới',
    tone: 'expiring',
    statuses: ['new', 'reopened'],
  },
  {
    id: 'active',
    label: 'Đang xử lý',
    tone: 'maintenance',
    statuses: ['assigned', 'in_progress', 'awaiting_acceptance'],
  },
  {
    id: 'completed',
    label: 'Hoàn tất',
    tone: 'occupied',
    statuses: ['completed'],
  },
  {
    id: 'cancelled',
    label: 'Đã hủy',
    tone: 'neutral',
    statuses: ['cancelled'],
  },
];

export function TicketsPage() {
  const [tickets, setTickets] = React.useState<AdminTicketItem[]>([]);
  const [assignees, setAssignees] = React.useState<AdminTicketAssignee[]>([]);
  const [rooms, setRooms] = React.useState<AdminTicketRoomOption[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);


  const [composerOpen, setComposerOpen] = React.useState(false);
  const [detailTicketId, setDetailTicketId] = React.useState<string | null>(null);

  const loadTickets = React.useCallback(async (mode: 'initial' | 'refresh' = 'initial') => {
    if (mode === 'initial') setIsLoading(true);
    setLoadError(null);
    try {
      const res = await fetchTicketsApi();
      setTickets((previous) => {
        const merged = new Map(res.tickets.map((ticket) => [ticket.id, ticket]));
        for (const ticket of previous) {
          if ((merged.get(ticket.id)?.version ?? -1) < ticket.version) merged.set(ticket.id, ticket);
        }
        return [...merged.values()];
      });
      setAssignees(res.assignees);
      setRooms(res.rooms);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Không thể tải danh sách sự cố sửa chữa.',
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadTickets('initial');
    const timer = window.setInterval(() => {
      if (!document.hidden) void loadTickets('refresh');
    }, 5000);
    return () => window.clearInterval(timer);
  }, [loadTickets]);

  const incomingTickets = React.useMemo(
    () => tickets.filter((t) => t.status === 'new' || t.status === 'reopened'),
    [tickets],
  );
  const activeTickets = React.useMemo(
    () => tickets.filter((t) => t.status === 'assigned' || t.status === 'in_progress' || t.status === 'awaiting_acceptance'),
    [tickets],
  );
  const completedTickets = React.useMemo(
    () => tickets.filter((t) => t.status === 'completed'),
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

  const visibleColumns = tickets.some((ticket) => ticket.status === 'cancelled')
    ? KANBAN_COLUMNS
    : KANBAN_COLUMNS.filter((column) => column.id !== 'cancelled');

  const detailTicket = React.useMemo(
    () => tickets.find((t) => t.id === detailTicketId) ?? null,
    [tickets, detailTicketId],
  );

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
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
          <div className="grid divide-y divide-border rounded-xl border border-border bg-card sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="space-y-2 px-5 py-3.5">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-7 w-16" />
              </div>
            ))}
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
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
          <div className="grid divide-y divide-border rounded-xl border border-border bg-card sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-3">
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
              </div>
            </div>

            <div className="px-5 py-3.5">
              <div className="text-xs text-muted-foreground">Hoàn tất</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                  {completedTickets.length}
                </span>
              </div>
            </div>
          </div>

          <Card className="gap-0 py-0 shadow-none">
            <CardHeader className="border-b border-border py-3.5">
              <CardTitle>Bảng tiến độ xử lý</CardTitle>
            </CardHeader>

            <CardContent className="p-4">
              {tickets.length === 0 ? (
                <div className="px-6 py-12 text-center">
                  <p className="text-sm font-medium text-foreground">
                    Không có yêu cầu sửa chữa phù hợp
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Tạo yêu cầu để bắt đầu theo dõi.
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {visibleColumns.map((column) => {
                    const columnTickets = tickets.filter((t) =>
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

                                      <span className="shrink-0 tabular-nums">
                                        {ticket.updatedAt.slice(6)}
                                      </span>
                                  </div>
                                  {ticket.status !== 'completed' && ticket.status !== 'cancelled' && (
                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="outline"
                                      className="mt-3 w-full"
                                      onClick={() => setDetailTicketId(ticket.id)}
                                    >
                                      {ticket.status === 'assigned' || ticket.status === 'in_progress' || ticket.status === 'awaiting_acceptance'
                                        ? 'Hoàn tất'
                                        : 'Xử lý'}
                                    </Button>
                                  )}
                                </article>
                              );
                            })
                          )}
                        </div>
                      </section>
                    );
                  })}
                </div>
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
          if (updated.status !== detailTicket?.status) setDetailTicketId(null);
          toast.add({ title: message, type: 'success' });
        }}
      />
    </div>
  );
}
