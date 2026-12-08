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
  loadBank,
  paymentApi,
  paymentMoney,
  type BankDetails,
  type ReviewRequest,
} from '@/lib/payment-requests-api';

const emptyBank = { bankName: '', accountNumber: '', accountName: '' };

export function PaymentRequestsPanel({
  role,
  onUpdated,
}: {
  role: string;
  onUpdated: () => void;
}) {
  const [rows, setRows] = useState<ReviewRequest[]>([]);
  const [bank, setBank] = useState<BankDetails>(emptyBank);
  const [draft, setDraft] = useState<BankDetails>(emptyBank);
  const [tenantId, setTenantId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [bankOpen, setBankOpen] = useState(false);
  const [review, setReview] = useState<{
    row: ReviewRequest;
    action: 'approve' | 'reject';
  } | null>(null);
  const [checked, setChecked] = useState(false);
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    try {
      const id = await resolveAdminTenantId();
      const [items, details] = await Promise.all([
        paymentApi<ReviewRequest[]>(id, '/me/payment-requests'),
        loadBank(id),
      ]);
      setTenantId(id);
      setRows(items);
      setBank(details);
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

  async function saveBank() {
    setBusy(true);
    setFormError('');
    try {
      const details = await paymentApi<BankDetails>(
        tenantId,
        '/me/payment-instructions',
        { method: 'PATCH', body: JSON.stringify(draft) },
      );
      setBank(details);
      setBankOpen(false);
    } catch (e) {
      setFormError(
        e instanceof Error ? e.message : 'Không lưu được tài khoản.',
      );
    } finally {
      setBusy(false);
    }
  }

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

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Yêu cầu thanh toán của cư dân ({rows.length})</CardTitle>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => void load()}>
              Làm mới
            </Button>
            {role === 'admin' && (
              <Button
                variant="outline"
                size="sm"
                isDisabled={!tenantId}
                onClick={() => {
                  setDraft(bank);
                  setFormError('');
                  setBankOpen(true);
                }}
              >
                Cấu hình chuyển khoản
              </Button>
            )}
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          Chỉ xác nhận khi đã kiểm tra và thực nhận tiền. Hóa đơn, công nợ và
          sổ quỹ sẽ được cập nhật cùng lúc.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        {loading ? (
          <p className="text-sm text-muted-foreground">Đang tải...</p>
        ) : rows.length === 0 ? (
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
                {rows.map((row) => (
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
        open={bankOpen}
        onOpenChange={(v) => {
          if (!busy) setBankOpen(v);
        }}
      >
        <DialogHeader>
          <DialogTitle>Thông tin nhận chuyển khoản</DialogTitle>
          <DialogDescription>
            Thông tin này hiển thị cho cư dân thuộc nhà trọ.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void saveBank();
          }}
        >
          <label className="block text-sm">
            Ngân hàng
            <Input
              required
              maxLength={120}
              value={draft.bankName}
              onChange={(e) => setDraft({ ...draft, bankName: e.target.value })}
            />
          </label>
          <label className="block text-sm">
            Số tài khoản
            <Input
              required
              maxLength={40}
              value={draft.accountNumber}
              onChange={(e) =>
                setDraft({ ...draft, accountNumber: e.target.value })
              }
            />
          </label>
          <label className="block text-sm">
            Chủ tài khoản
            <Input
              required
              maxLength={160}
              value={draft.accountName}
              onChange={(e) =>
                setDraft({ ...draft, accountName: e.target.value })
              }
            />
          </label>
          {formError && (
            <p role="alert" className="text-sm text-red-700">
              {formError}
            </p>
          )}
          <Button type="submit" isDisabled={busy} className="w-full">
            Lưu tài khoản
          </Button>
        </form>
      </Dialog>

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
