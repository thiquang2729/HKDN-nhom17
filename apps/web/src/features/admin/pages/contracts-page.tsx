import * as React from 'react';
import { CalendarDays, CheckCircle2, FileText, Printer, Search } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { Dialog, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import { MonthlyServiceFees } from '@/components/monthly-service-fees';
import { StatusIndicator, type StatusTone } from '@/features/admin/components/status-indicator';
import { fetchWithSessionRefresh, resolveAdminTenantId } from '@/features/admin/lib/tenant-context';
import { TableSkeleton } from '@/ported/components/page-skeleton';
import { RoomRentalContractPreview, type RentalContractRoom } from '@/ported/admin/components/room-rental-contract';
import type { AdminOutletContext } from '@/features/admin/components/admin-layout';

type ContractServiceSub = {
  serviceId: string;
  code: string;
  name: string;
  billingBasis: string;
  quantity: number;
  monthlyVnd: number | null;
};

type ContractParticipantItem = {
  id: string;
  residentId: string;
  displayName: string;
  email: string;
  phone: string | null;
  isPrimaryPayer: boolean;
  joinedOn: string;
};

type Contract = {
  id: string;
  contractNumber: string;
  roomId: string;
  roomCode: string;
  floor: number;
  roomType: string;
  areaSqm: string;
  capacity: number;
  residentId: string;
  residentName: string;
  residentEmail: string | null;
  residentPhone: string | null;
  participants?: ContractParticipantItem[];
  daysRemaining?: number;
  expiryReminderStage?: 'overdue' | 'within_15_days' | 'within_30_days' | 'normal';
  roomTenants: { name: string; startsOn: string; endsOn: string }[];
  services?: ContractServiceSub[];
  startsOn: string;
  endsOn: string;
  rentAmountVnd: string;
  requiredDepositVnd: string;
  depositPaidVnd?: string | null;
  settlement?: {finalChargesVnd:string;refundVnd:string;collectVnd:string;evidenceCode:string}|null;
  status: string;
};

type ContractState = 'active' | 'pending_activation' | 'upcoming' | 'expired' | 'terminated';
type ContractFilter = 'all' | 'active' | 'terminated';

const API = '/api/v1';

const today = () => {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
};

const dateLabel = (value: string) =>
  value ? new Intl.DateTimeFormat('vi-VN').format(new Date(`${value.slice(0, 10)}T00:00:00`)) : '—';

const moneyLabel = (value: string | number) =>
  `${new Intl.NumberFormat('vi-VN').format(Number(value) || 0)} đ`;

function stateOf(contract: Contract): ContractState {
  if (contract.status === 'terminated') return 'terminated';
  if (contract.status === 'pending_activation') return 'pending_activation';
  if (contract.endsOn < today()) return 'expired';
  if (contract.startsOn > today()) return 'upcoming';
  return 'active';
}

const stateMeta: Record<ContractState, { label: string; tone: StatusTone }> = {
  active: { label: 'Đang hiệu lực', tone: 'occupied' },
  pending_activation: { label: 'Chờ duyệt', tone: 'reserved' },
  upcoming: { label: 'Sắp bắt đầu', tone: 'reserved' },
  expired: { label: 'Đã hết hạn', tone: 'expiring' },
  terminated: { label: 'Đã kết thúc', tone: 'neutral' },
};

export function ContractsPage() {
  const { role } = useOutletContext<AdminOutletContext>();
  const [contracts, setContracts] = React.useState<Contract[]>([]);
  const [selectedId, setSelectedId] = React.useState(() => new URLSearchParams(window.location.search).get('settle') ?? '');
  const [query, setQuery] = React.useState('');
  const [filter, setFilter] = React.useState<ContractFilter>('all');
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState('');
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [checkout, setCheckout] = React.useState<{
    contractId: string;
    previewKey: string;
    refundVnd: number;
  } | null>(null);
  const request = React.useCallback(async (path: string, init: RequestInit = {}) => {
    const tenantId = await resolveAdminTenantId();
    const response = await fetchWithSessionRefresh(`${API}${path}`, {
      ...init,
      credentials: 'include',
      cache: 'no-store',
      headers: {
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        'X-Tenant-Id': tenantId,
        ...init.headers,
      },
    });
    const result = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) throw new Error(result?.detail || 'Không thể hoàn tất yêu cầu.');
    return result;
  }, []);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const contractResult = await request('/me/contracts');
      const nextContracts = (contractResult?.data ?? []) as Contract[];
      setContracts(nextContracts);
      setSelectedId((current) =>
        nextContracts.some((item) => item.id === current) ? current : nextContracts[0]?.id ?? '',
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không tải được danh sách hợp đồng.');
    } finally {
      setLoading(false);
    }
  }, [request]);

  React.useEffect(() => {
    void load();
  }, [load]);

  const visibleContracts = React.useMemo(() => {
    const term = query.trim().toLocaleLowerCase('vi');
    return contracts.filter((contract) => {
      const state = stateOf(contract);
      const matchFilter = filter === 'all' || filter === state;
      const matchText =
        !term ||
        [
          contract.contractNumber,
          contract.roomCode,
          contract.residentName,
          contract.residentEmail,
        ].some((value) => value?.toLocaleLowerCase('vi').includes(term));
      return matchFilter && matchText;
    });
  }, [contracts, filter, query]);

  const selected = contracts.find((item) => item.id === selectedId) ?? null;
  async function completeCheckout(contractId: string, previewKey: string) {
    await request('/me/contracts/' + contractId + '/settlement', {
      method: 'POST',
      body: JSON.stringify({ mode: 'paid_invoice', previewKey, confirmed: true }),
    });
    setCheckout(null);
    toast.add({ type: 'success', title: 'Trả phòng thành công. Hợp đồng đã kết thúc.' });
    await load();
  }

  async function terminateContract(contract: Contract) {
    if (role !== 'admin' || saving) return;
    setSaving(true);
    try {
      const { data } = await request('/me/contracts/' + contract.id + '/settlement-preview');
      if (!data.eligible) {
        toast.add({ type: 'error', title: 'Chưa thể trả phòng.', description: data.reason });
        return;
      }
      if (data.refundVnd > 0) {
        setCheckout({ contractId: contract.id, previewKey: data.previewKey, refundVnd: data.refundVnd });
        return;
      }
      await completeCheckout(contract.id, data.previewKey);
    } catch (cause) {
      toast.add({
        type: 'error',
        title: 'Chưa thể trả phòng.',
        description: cause instanceof Error ? cause.message : 'Vui lòng thử lại.',
      });
    } finally {
      setSaving(false);
    }
  }

  async function activateContract(contract: Contract) {
    setSaving(true);
    setError('');
    try {
      await request(`/me/contracts/${contract.id}/activate`, { method: 'POST' });
      toast.add({ type: 'success', title: `Đã duyệt kích hoạt hợp đồng ${contract.contractNumber}.` });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thể kích hoạt hợp đồng.');
    } finally {
      setSaving(false);
    }
  }

  async function confirmCheckout(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!checkout || saving) return;
    setSaving(true);
    try {
      await completeCheckout(checkout.contractId, checkout.previewKey);
    } catch (cause) {
      setCheckout(null);
      toast.add({
        type: 'error',
        title: 'Chưa thể trả phòng.',
        description: cause instanceof Error ? cause.message : 'Vui lòng thử lại.',
      });
    } finally {
      setSaving(false);
    }
  }

  const previewRoom: RentalContractRoom | null = selected
    ? {
        code: selected.roomCode,
        floor: String(selected.floor),
        roomType: selected.roomType,
        areaSqm: selected.areaSqm,
        capacity: String(selected.capacity),
        rentAmountVnd: selected.rentAmountVnd,
        requiredDepositVnd: selected.requiredDepositVnd,
        occupants: 1,
        tenants: selected.roomTenants.length
          ? selected.roomTenants
          : [{ name: selected.residentName, startsOn: selected.startsOn, endsOn: selected.endsOn }],
      }
    : null;

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {error && (
        <p
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 rounded-lg border border-border bg-card">
          <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row">
            <label className="relative min-w-0 flex-1">
              <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <span className="sr-only">Tìm hợp đồng</span>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Tìm mã hợp đồng, phòng hoặc cư dân"
                className="h-9 w-full rounded-md border border-border bg-background pr-3 pl-9 text-sm outline-none focus:border-primary"
              />
            </label>
            <select
              value={filter}
              onChange={(event) => setFilter(event.target.value as ContractFilter)}
              aria-label="Lọc trạng thái hợp đồng"
              className="h-9 rounded-md border border-border bg-background px-3 text-sm"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="active">Đang hiệu lực</option>
              <option value="terminated">Đã kết thúc</option>
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-border bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  {[
                    'Mã hợp đồng',
                    'Phòng',
                    'Cư dân',
                    'Thời hạn',
                    'Tiền thuê/tháng',
                    'Dịch vụ',
                    'Trạng thái',
                  ].map((label) => (
                    <th key={label} className="px-4 py-3 font-medium">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              {!loading && (
                <tbody className="divide-y divide-border">
                  {visibleContracts.map((contract) => {
                    const state = stateOf(contract);
                    const meta = stateMeta[state];
                    const svcCount = contract.services?.length ?? 0;
                    return (
                      <tr
                        key={contract.id}
                        onClick={() => setSelectedId(contract.id)}
                        className={`cursor-pointer hover:bg-accent/40 ${
                          contract.id === selectedId ? 'bg-accent/60' : ''
                        }`}
                      >
                        <td className="px-4 py-3 font-mono font-medium text-primary">
                          {contract.contractNumber}
                        </td>
                        <td className="px-4 py-3 font-medium">{contract.roomCode}</td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-foreground">{contract.residentName}</div>
                          <div className="text-xs text-muted-foreground">
                            {contract.residentEmail ?? '—'}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-muted-foreground tabular-nums">
                          {dateLabel(contract.startsOn)} – {dateLabel(contract.endsOn)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                          {moneyLabel(contract.rentAmountVnd)}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="outline" className="tabular-nums">
                            {svcCount} dịch vụ
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <StatusIndicator label={meta.label} tone={meta.tone} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              )}
            </table>
            {loading && <TableSkeleton columns={7} rows={5} />}
            {!loading && !visibleContracts.length && (
              <div className="p-10 text-center">
                <FileText className="mx-auto h-7 w-7 text-muted-foreground" />
                <p className="mt-2 text-sm font-medium text-foreground">
                  {contracts.length ? 'Không có hợp đồng phù hợp' : 'Chưa có hợp đồng'}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {contracts.length && 'Thử đổi từ khóa hoặc trạng thái lọc.'}
                </p>
              </div>
            )}
          </div>
        </div>

        <aside className="rounded-lg border border-border bg-card">
          {selected ? (
            <>
              <div className="flex items-start justify-between border-b border-border px-5 py-4">
                <div>
                  <p className="text-xs text-muted-foreground">Chi tiết hợp đồng</p>
                  <h2 className="mt-1 font-mono text-lg font-semibold text-foreground">
                    {selected.contractNumber}
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Phòng {selected.roomCode} · Tầng {selected.floor}
                  </p>
                </div>
                <FileText className="h-5 w-5 text-muted-foreground" />
              </div>
              <dl className="divide-y divide-border px-5">
                {[
                  ['Cư dân', selected.residentName],
                  ['Email', selected.residentEmail ?? '—'],
                  ['Điện thoại', selected.residentPhone || '—'],
                  ['Ngày bắt đầu', dateLabel(selected.startsOn)],
                  ['Ngày hết hạn', dateLabel(selected.endsOn)],
                  ['Tiền thuê/tháng', moneyLabel(selected.rentAmountVnd)],
                  ['Tiền cọc phòng', moneyLabel(selected.requiredDepositVnd)],
                  ['Cọc thực nhận', selected.depositPaidVnd == null ? 'Chưa xác nhận' : moneyLabel(selected.depositPaidVnd)],
                  ...(selected.settlement ? [['Phí quyết toán',moneyLabel(selected.settlement.finalChargesVnd)],['Đã hoàn',moneyLabel(selected.settlement.refundVnd)],['Đã thu thêm',moneyLabel(selected.settlement.collectVnd)],['Chứng từ',selected.settlement.evidenceCode]] : []),
                ].map(([label, value]) => (
                  <div key={label} className="flex items-start justify-between gap-4 py-2.5">
                    <dt className="text-sm text-muted-foreground">{label}</dt>
                    <dd className="text-right text-sm font-medium text-foreground tabular-nums">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>

              {!!selected.services?.length && (
                <div className="border-t border-border px-5 py-4">
                  <MonthlyServiceFees services={selected.services} />
                </div>
              )}

              <div className="flex flex-wrap gap-2 border-t border-border p-4">
                <button
                  type="button"
                  onClick={() => setPreviewOpen(true)}
                  className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-md border border-border px-3 text-sm hover:bg-accent"
                >
                  <Printer className="h-4 w-4" />
                  Xem / in hợp đồng
                </button>
                {role === 'admin' && selected.status === 'pending_activation' && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void activateContract(selected)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Duyệt kích hoạt
                  </button>
                )}
                {role === 'admin' && selected.status === 'active' && selected.startsOn <= today() && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void terminateContract(selected)}
                    className="h-9 rounded-md border border-destructive/30 px-3 text-sm text-destructive hover:bg-destructive/10 disabled:opacity-50"
                  >
                    Trả phòng
                  </button>
                )}
              </div>
              {role === 'manager' && (
                <p className="border-t border-border px-5 py-3 text-xs leading-5 text-muted-foreground">
                  Chỉ Admin được kết thúc hợp đồng.
                </p>
              )}
            </>
          ) : (
            <div className="flex min-h-64 flex-col items-center justify-center px-5 text-center">
              <CalendarDays className="mb-3 h-5 w-5 text-muted-foreground" />
              <p className="text-sm font-medium text-foreground">Chọn một hợp đồng</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Thông tin hợp đồng sẽ hiện tại đây.
              </p>
            </div>
          )}
        </aside>
      </section>

      <Dialog open={checkout !== null} onOpenChange={open => { if (!open && !saving) setCheckout(null); }}>
        <DialogHeader>
          <DialogTitle>Xác nhận trả phòng</DialogTitle>
          <DialogDescription>Cư dân đã thanh toán đầy đủ. Xác nhận sau khi đã hoàn cọc cho cư dân.</DialogDescription>
        </DialogHeader>
        {checkout && (
          <form className="grid gap-3" onSubmit={confirmCheckout}>
            <p className="flex justify-between gap-3 rounded-lg border border-border p-3 text-sm">
              Tiền cọc cần hoàn <strong className="tabular-nums">{moneyLabel(checkout.refundVnd)}</strong>
            </p>
            <Button type="submit" disabled={saving}>{saving ? 'Đang xác nhận…' : 'Xác nhận đã hoàn cọc'}</Button>
          </form>
        )}
      </Dialog>
      {previewOpen && previewRoom && (

        <RoomRentalContractPreview room={previewRoom} onClose={() => setPreviewOpen(false)} />
      )}
    </div>
  );
}
