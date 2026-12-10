import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { resolveAdminTenantId } from '@/features/admin/lib/tenant-context';
import { recordManualPaymentApi } from '@/features/admin/lib/billing-api';
import { refreshFileUrlApi } from '@/lib/files-api';
import {
  paymentApi,
  paymentMoney,
  type ReviewRequest,
} from '@/lib/payment-requests-api';

export function PaymentRequestsPanel({
  invoiceIds,
  onUpdated,
}: {
  invoiceIds?: ReadonlySet<string>;
  onUpdated: () => void;
}) {
  const [rows, setRows] = useState<ReviewRequest[]>([]);
  const [tenantId, setTenantId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState<{
    row: ReviewRequest;
    action: 'approve' | 'reject';
  } | null>(null);
  const [checked, setChecked] = useState(false);
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    try {
      const id = await resolveAdminTenantId();
      const items = await paymentApi<ReviewRequest[]>(id, '/me/payment-requests');
      setTenantId(id);
      setRows(items);
      setError('');
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Không tải được yêu cầu thanh toán.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(), 30000);
    return () => window.clearInterval(timer);
  }, [load]);

  async function decide() {
    if (!review || busy) return;
    const { row, action } = review;
    setBusy(true);
    setFormError('');
    try {
      if (action === 'approve') {
        if (!checked) throw new Error('Hãy xác nhận đã thực nhận tiền.');
        await recordManualPaymentApi(row.invoiceId, {
          idempotencyKey: `payment-request:${row.id}`,
          paymentRequestId: row.id,
          expectedVersion: row.version,
          channel: row.channel,
          amountVnd: row.amountVnd,
          reason: 'Chủ trọ xác nhận yêu cầu thanh toán của cư dân',
          evidenceCode: `REQ-${row.id}`,
          externalReference: row.externalReference ?? undefined,
          evidenceFileId: row.evidenceFileId ?? undefined,
        });
      } else {
        await paymentApi(tenantId, `/me/payment-requests/${row.id}/reject`, {
          method: 'POST',
          body: JSON.stringify({ note }),
        });
      }
      setReview(null);
      await load();
      onUpdated();
    } catch (e) {
      setFormError(
        e instanceof Error ? e.message : 'Không xử lý được yêu cầu.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function viewEvidence(id: string) {
    const tab = window.open('about:blank', '_blank');
    if (tab) tab.opener = null;
    try {
      const result = await refreshFileUrlApi(id);
      if (tab) tab.location.href = result.url;
      else throw new Error('Hãy cho phép mở tab mới để xem chứng từ.');
    } catch (e) {
      tab?.close();
      setError(e instanceof Error ? e.message : 'Không mở được chứng từ.');
    }
  }

  const visibleRows = invoiceIds ? rows.filter(row => invoiceIds.has(row.invoiceId)) : rows;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Yêu cầu thanh toán của cư dân ({visibleRows.length})</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        {loading ? (
          <p className="text-sm text-muted-foreground">Đang tải...</p>
        ) : visibleRows.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Không có yêu cầu đang chờ xác nhận.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="p-2">Hóa đơn / cư dân</th>
                  <th className="p-2">Số tiền</th>
                  <th className="p-2">Phương thức</th>
                  <th className="p-2">Xử lý</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row) => (
                  <tr key={row.id} className="border-b">
                    <td className="p-2">
                      <strong>
                        {row.invoiceNumber} · Phòng {row.roomCode}
                      </strong>
                      <p className="text-xs text-muted-foreground">
                        {row.residentName}
                      </p>
                    </td>
                    <td className="p-2 font-semibold tabular-nums">
                      {paymentMoney(row.amountVnd)}
                    </td>
                    <td className="p-2">
                      {row.channel === 'cash' ? 'Tiền mặt' : 'Chuyển khoản'}
                      {row.externalReference && (
                        <p className="text-xs text-muted-foreground">
                          Mã: {row.externalReference}
                        </p>
                      )}
                      {row.evidenceFileId && (
                        <Button
                          size="sm"
                          variant="link"
                          onClick={() => void viewEvidence(row.evidenceFileId!)}
                        >
                          Xem chứng từ
                        </Button>
                      )}
                    </td>
                    <td className="p-2">
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          isDisabled={
                            row.invoiceStatus === 'void' ||
                            row.amountVnd > row.outstandingVnd
                          }
                          onClick={() => {
                            setReview({ row, action: 'approve' });
                            setChecked(false);
                            setFormError('');
                          }}
                        >
                          Xác nhận
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setReview({ row, action: 'reject' });
                            setNote('');
                            setFormError('');
                          }}
                        >
                          Từ chối
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>

      <Dialog
        open={review !== null}
        onOpenChange={(v) => {
          if (!v && !busy) setReview(null);
        }}
      >
        <DialogHeader>
          <DialogTitle>
            {review?.action === 'approve'
              ? 'Xác nhận đã nhận tiền'
              : 'Từ chối yêu cầu'}
          </DialogTitle>
          <DialogDescription>
            {review?.row.invoiceNumber} ·{' '}
            {paymentMoney(review?.row.amountVnd ?? 0)}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void decide();
          }}
        >
          {review?.action === 'approve' ? (
            <label className="flex items-start gap-2 text-sm">
              <input
                type="checkbox"
                required
                checked={checked}
                onChange={(e) => setChecked(e.target.checked)}
                className="mt-1"
              />
              Tôi đã kiểm tra và thực nhận đúng số tiền này.
            </label>
          ) : (
            <label className="block text-sm">
              Lý do từ chối
              <Input
                required
                minLength={3}
                maxLength={500}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
          )}
          {formError && (
            <p role="alert" className="text-sm text-red-700">
              {formError}
            </p>
          )}
          <Button
            type="submit"
            isDisabled={
              busy ||
              (review?.action === 'approve' ? !checked : note.trim().length < 3)
            }
            className="w-full"
          >
            {busy ? 'Đang xử lý...' : 'Xác nhận thao tác'}
          </Button>
        </form>
      </Dialog>
    </Card>
  );
}
