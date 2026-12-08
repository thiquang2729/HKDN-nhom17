import * as React from 'react';
import { RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { StatusIndicator, type StatusTone } from '@/features/admin/components/status-indicator';
import { TablePagination, usePagination } from '@/features/admin/components/table-pagination';
import { formatVnd } from '@/features/admin/lib/format';
import { resolveAdminTenantId } from '@/features/admin/lib/tenant-context';
import {
  loadAdminApiPayWebhooks,
  type ApiPayWebhookItem,
} from '@/lib/payment-requests-api';

type FilterStatus = 'all' | 'matched' | 'unmatched';

const WEBHOOK_STATUS_META: Record<string, { label: string; tone: StatusTone }> = {
  matched: { label: 'Đã khớp', tone: 'occupied' },
  unmatched: { label: 'Không khớp', tone: 'expiring' },
  duplicate: { label: 'Trùng lặp', tone: 'neutral' },
  invoice_void: { label: 'HĐ đã hủy', tone: 'overdue' },
  ignored_sandbox: { label: 'Bỏ qua (sandbox)', tone: 'neutral' },
  ignored_event: { label: 'Bỏ qua', tone: 'neutral' },
};

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ApiPayWebhooksPanel({
  onOpenInvoice,
}: {
  onOpenInvoice?: (invoiceId: string) => void;
}) {
  const [items, setItems] = React.useState<ApiPayWebhookItem[]>([]);
  const [configured, setConfigured] = React.useState(false);
  const [webhookConfigured, setWebhookConfigured] = React.useState(false);
  const [filter, setFilter] = React.useState<FilterStatus>('all');
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const tenantId = await resolveAdminTenantId();
      const res = await loadAdminApiPayWebhooks(tenantId, filter);
      setItems(res.items);
      setConfigured(res.configured);
      setWebhookConfigured(res.webhookConfigured);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Không tải được lịch sử webhook ngân hàng.',
      );
    } finally {
      setLoading(false);
    }
  }, [filter]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const {
    pageItems,
    currentPage,
    totalPages,
    totalItems,
    startIndex,
    endIndex,
    setPage,
  } = usePagination(items, 10);

  return (
    <Card className="shadow-none">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle className="text-base">Lịch sử Webhook ngân hàng (ApiPay)</CardTitle>
          <Badge variant={configured ? 'secondary' : 'outline'}>
            {configured ? 'API đã cấu hình' : 'API chưa cấu hình'}
          </Badge>
          <Badge variant={webhookConfigured ? 'secondary' : 'outline'}>
            {webhookConfigured ? 'Webhook sẵn sàng' : 'Chưa có Webhook Secret'}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ToggleGroup
            variant="outline"
            size="sm"
            spacing={0}
            value={[filter]}
            onValueChange={(values) => {
              const next = values[0] as FilterStatus | undefined;
              if (!next) return;
              setFilter(next);
              setPage(1);
            }}
          >
            <ToggleGroupItem value="all">Tất cả</ToggleGroupItem>
            <ToggleGroupItem value="matched">Đã khớp</ToggleGroupItem>
            <ToggleGroupItem value="unmatched">Không khớp</ToggleGroupItem>
          </ToggleGroup>

          <Button
            type="button"
            variant="outline"
            size="sm"
            isDisabled={loading}
            onClick={() => void load()}
          >
            <RefreshCw className="size-3.5" data-icon="inline-start" />
            Làm mới
          </Button>
        </div>
      </CardHeader>

      <CardContent className="pt-0">
        {error && (
          <p role="alert" className="py-3 text-sm text-red-700">
            {error}
          </p>
        )}

        {loading ? (
          <div className="space-y-3 py-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : pageItems.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Chưa có giao dịch webhook ngân hàng nào.
          </p>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Thời gian</TableHead>
                  <TableHead>Mã giao dịch</TableHead>
                  <TableHead>Nội dung chuyển khoản</TableHead>
                  <TableHead className="text-right">Số tiền</TableHead>
                  <TableHead>Hóa đơn</TableHead>
                  <TableHead>Trạng thái</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageItems.map((item) => {
                  const meta = WEBHOOK_STATUS_META[item.status] ?? {
                    label: item.status,
                    tone: 'neutral' as StatusTone,
                  };
                  const canOpen = Boolean(item.invoiceId && onOpenInvoice);
                  return (
                    <TableRow
                      key={item.id}
                      className={canOpen ? 'cursor-pointer' : undefined}
                      onClick={() => {
                        if (item.invoiceId && onOpenInvoice) {
                          onOpenInvoice(item.invoiceId);
                        }
                      }}
                    >
                      <TableCell className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
                        {formatDateTime(item.receivedAt)}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        <div className="text-foreground">
                          {item.referenceCode || item.transactionId}
                        </div>
                        {item.matchedPaymentCode && (
                          <div className="text-muted-foreground">
                            {item.matchedPaymentCode}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="max-w-xs truncate text-xs text-foreground">
                        <div className="truncate" title={item.transferContent ?? ''}>
                          {item.transferContent || '—'}
                        </div>
                        {item.note && (
                          <div className="truncate text-muted-foreground" title={item.note}>
                            {item.note}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right font-medium tabular-nums">
                        {formatVnd(item.amountVnd)}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs">
                        {item.invoiceNumber ? (
                          <span className="font-medium text-foreground">
                            {item.invoiceNumber}
                            {item.roomCode ? ` · P.${item.roomCode}` : ''}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <StatusIndicator tone={meta.tone} label={meta.label} />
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
              itemLabel="giao dịch"
              onPageChange={setPage}
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}
