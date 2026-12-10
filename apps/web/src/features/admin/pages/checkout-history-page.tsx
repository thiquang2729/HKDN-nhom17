import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { TablePagination, usePagination } from '@/features/admin/components/table-pagination';
import { formatVnd } from '@/features/admin/lib/format';
import { fetchWithSessionRefresh, resolveAdminTenantId } from '@/features/admin/lib/tenant-context';

interface ContractWithSettlement {
  id: string;
  contractNumber: string;
  roomCode: string;
  residentName: string;
  settlement: {
    confirmedAt?: string;
    refundVnd: string;
    collectVnd: string;
  } | null;
}

const dateFormat = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short',
  timeStyle: 'short',
  timeZone: 'Asia/Ho_Chi_Minh',
});

export function CheckoutHistoryPage() {
  const [contracts, setContracts] = React.useState<ContractWithSettlement[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(false);
  const [attempt, setAttempt] = React.useState(0);

  React.useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(false);
    async function load() {
      try {
        const tenantId = await resolveAdminTenantId();
        const response = await fetchWithSessionRefresh('/api/v1/me/contracts', {
          credentials: 'include',
          cache: 'no-store',
          headers: { 'X-Tenant-Id': tenantId },
          signal: controller.signal,
        });
        if (!response.ok) throw new Error('Không tải được lịch sử trả phòng.');
        const { data } = (await response.json()) as { data: ContractWithSettlement[] };
        if (!controller.signal.aborted) setContracts(data);
      } catch {
        if (!controller.signal.aborted) setError(true);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [attempt]);

  const history = React.useMemo(
    () => contracts
      .flatMap(({ settlement, ...contract }) => settlement ? [{ ...contract, ...settlement }] : [])
      .sort((a, b) => (b.confirmedAt ?? '').localeCompare(a.confirmedAt ?? '')),
    [contracts],
  );
  const pagination = usePagination(history, 12);

  if (loading) return <p role="status" className="text-muted-foreground">Đang tải lịch sử…</p>;
  if (error) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <p role="alert">Không tải được lịch sử trả phòng.</p>
        <Button variant="outline" onClick={() => setAttempt((value) => value + 1)}>Thử lại</Button>
      </div>
    );
  }

  return (
    <Card className="gap-0 py-0">
      <CardContent className="p-0">
        <Table aria-label="Lịch sử trả phòng">
          <TableHeader>
            <TableRow>
              <TableHead className="pl-4">Ngày trả phòng</TableHead>
              <TableHead>Phòng</TableHead>
              <TableHead>Cư dân</TableHead>
              <TableHead>Hợp đồng</TableHead>
              <TableHead className="text-right">Hoàn cọc</TableHead>
              <TableHead className="pr-4 text-right">Thu thêm</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pagination.pageItems.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="pl-4">
                  {item.confirmedAt ? dateFormat.format(new Date(item.confirmedAt)) : '—'}
                </TableCell>
                <TableCell className="font-medium">{item.roomCode}</TableCell>
                <TableCell>{item.residentName}</TableCell>
                <TableCell>{item.contractNumber}</TableCell>
                <TableCell className="text-right tabular-nums">{formatVnd(Number(item.refundVnd))}</TableCell>
                <TableCell className="pr-4 text-right tabular-nums">{formatVnd(Number(item.collectVnd))}</TableCell>
              </TableRow>
            ))}
            {history.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                  Chưa có lượt trả phòng.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        {pagination.totalPages > 1 && (
          <TablePagination
            currentPage={pagination.currentPage}
            totalPages={pagination.totalPages}
            totalItems={pagination.totalItems}
            startIndex={pagination.startIndex}
            endIndex={pagination.endIndex}
            itemLabel="lượt trả phòng"
            onPageChange={pagination.setPage}
          />
        )}
      </CardContent>
    </Card>
  );
}
