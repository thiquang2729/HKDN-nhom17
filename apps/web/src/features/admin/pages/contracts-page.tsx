import * as React from 'react';
import { Bell, CalendarDays, CheckCircle2, Ellipsis, FileText, Plus, Printer, RefreshCw, Search, Settings2, Trash2, UserPlus } from 'lucide-react';
import { useOutletContext } from 'react-router-dom';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/ui/toast';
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
  residentEmail: string;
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

type RoomOption = {
  id: string;
  code: string;
  floor: number;
  capacity: number;
  occupants: number;
  rentAmountVnd: string;
  requiredDepositVnd: string;
  operationalStatus: string;
};

type ResidentOption = {
  id: string;
  displayName: string;
  email: string;
  phone: string | null;
};

type ServiceOption = {
  id: string;
  code: string;
  name: string;
  billingBasis: string;
  currentRateVnd: number;
};

type ContractOptions = {
  rooms: RoomOption[];
  residents: ResidentOption[];
  services?: ServiceOption[];
};

type ContractState = 'active' | 'pending_activation' | 'upcoming' | 'expired' | 'terminated';
type ContractFilter = 'all' | ContractState | 'expiring_30' | 'expiring_15';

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

function basisLabel(basis: string): string {
  if (basis === 'per_room') return 'phòng';
  if (basis === 'per_resident') return 'người';
  if (basis === 'per_vehicle') return 'xe';
  return 'đơn vị';
}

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
  const [options, setOptions] = React.useState<ContractOptions>({
    rooms: [],
    residents: [],
    services: [],
  });
  const [selectedId, setSelectedId] = React.useState(() => new URLSearchParams(window.location.search).get('settle') ?? '');
  const [query, setQuery] = React.useState('');
  const [filter, setFilter] = React.useState<ContractFilter>('all');
  const [addingParticipantId, setAddingParticipantId] = React.useState('');
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState('');
  const [createOpen, setCreateOpen] = React.useState(false);
  const [servicesDialogOpen, setServicesDialogOpen] = React.useState(false);
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [renewOpen,setRenewOpen]=React.useState(false);
  const [renewDate,setRenewDate]=React.useState('');
  const [settlementOpen,setSettlementOpen]=React.useState(false);
  const [settlementPreview,setSettlementPreview]=React.useState<{eligible:false;reason:string}|{eligible:true;month:string;rentVnd:number;electricityVnd:number;waterVnd:number;otherVnd:number;totalPaidVnd:number;refundVnd:number;depositConfirmed:boolean;previewKey:string}|null>(null);
  const [settlementLoading,setSettlementLoading]=React.useState(false);
  const [settlementContractId,setSettlementContractId]=React.useState('');
  const settlementRequest=React.useRef(0);
  const [paidDeposit,setPaidDeposit]=React.useState('');
  const [finalCharges,setFinalCharges]=React.useState('');
  const [settlementEvidence,setSettlementEvidence]=React.useState('');
  const [settlementNote,setSettlementNote]=React.useState('');
  const [settlementConfirmed,setSettlementConfirmed]=React.useState(false);
  const [roomId, setRoomId] = React.useState('');
  const [residentId, setResidentId] = React.useState('');
  const [startsOn, setStartsOn] = React.useState(today());
  const [endsOn, setEndsOn] = React.useState(() => {
    const date = new Date();
    date.setFullYear(date.getFullYear() + 1);
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    return date.toISOString().slice(0, 10);
  });
  const [serviceQtyMap, setServiceQtyMap] = React.useState<Record<string, number>>({});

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
      const [contractResult, optionResult] = await Promise.all([
        request('/me/contracts'),
        request('/me/contracts/options'),
      ]);
      const nextContracts = (contractResult?.data ?? []) as Contract[];
      setContracts(nextContracts);
      setOptions(optionResult?.data ?? { rooms: [], residents: [], services: [] });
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
      const matchFilter =
        filter === 'all' ||
        (filter === 'expiring_30'
          ? contract.expiryReminderStage === 'within_30_days' ||
            contract.expiryReminderStage === 'within_15_days'
          : filter === 'expiring_15'
            ? contract.expiryReminderStage === 'within_15_days'
            : filter === state);
      const matchText =
        !term ||
        [
          contract.contractNumber,
          contract.roomCode,
          contract.residentName,
          contract.residentEmail,
        ].some((value) => value.toLocaleLowerCase('vi').includes(term));
      return matchFilter && matchText;
    });
  }, [contracts, filter, query]);

  const selected = contracts.find((item) => item.id === selectedId) ?? null;
  const createRoom = options.rooms.find((room) => room.id === roomId);
  const availableServices = options.services ?? [];

  function openCreate() {
    setRoomId(options.rooms.find((room) => room.operationalStatus === 'available')?.id ?? '');
    setResidentId(options.residents[0]?.id ?? '');
    setStartsOn(today());
    const date = new Date();
    date.setFullYear(date.getFullYear() + 1);
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    setEndsOn(date.toISOString().slice(0, 10));
    const defaults: Record<string, number> = {};
    for (const svc of availableServices) {
      if (svc.billingBasis === 'per_room') defaults[svc.id] = 1;
    }
    setServiceQtyMap(defaults);
    setError('');
    setCreateOpen(true);
  }

  function openEditServices(contract: Contract) {
    const map: Record<string, number> = {};
    for (const item of contract.services ?? []) {
      map[item.serviceId] = item.quantity;
    }
    setServiceQtyMap(map);
    setError('');
    setServicesDialogOpen(true);
  }

  function toggleServiceSelection(serviceId: string, checked: boolean) {
    setServiceQtyMap((prev) => {
      const next = { ...prev };
      if (checked) {
        next[serviceId] = next[serviceId] && next[serviceId] > 0 ? next[serviceId] : 1;
      } else {
        delete next[serviceId];
      }
      return next;
    });
  }

  function updateServiceQuantity(serviceId: string, rawValue: string) {
    const parsed = Math.max(1, Math.min(100, Number.parseInt(rawValue, 10) || 1));
    setServiceQtyMap((prev) => ({ ...prev, [serviceId]: parsed }));
  }

  async function createContract(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const services = Object.entries(serviceQtyMap)
        .filter(([, qty]) => qty >= 1)
        .map(([serviceId, quantity]) => ({ serviceId, quantity }));
      const result = await request('/me/contracts', {
        method: 'POST',
        body: JSON.stringify({ roomId, residentId, startsOn, endsOn, services }),
      });
      setCreateOpen(false);
      toast.add({ type: 'success', title: `Đã tạo hợp đồng ${result?.data?.contractNumber ?? ''}.` });
      await load();
      if (result?.data?.id) setSelectedId(result.data.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không tạo được hợp đồng.');
    } finally {
      setSaving(false);
    }
  }

  async function saveContractServices(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    setSaving(true);
    setError('');
    try {
      const items = Object.entries(serviceQtyMap)
        .filter(([, qty]) => qty >= 1)
        .map(([serviceId, quantity]) => ({ serviceId, quantity }));
      await request(`/me/contracts/${selected.id}/services`, {
        method: 'PUT',
        body: JSON.stringify({ items }),
      });
      setServicesDialogOpen(false);
      toast.add({ type: 'success', title: `Đã cập nhật dịch vụ đăng ký cho ${selected.contractNumber}.` });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không lưu được dịch vụ hợp đồng.');
    } finally {
      setSaving(false);
    }
  }


  async function terminateContract(contract: Contract) {
    if(role!=='admin')return;
    const seq=++settlementRequest.current;
    setSettlementContractId(contract.id);setSettlementPreview(null);setSettlementLoading(true);
    setPaidDeposit(contract.depositPaidVnd??'');
    setFinalCharges('');setSettlementEvidence('');setSettlementNote('');setSettlementConfirmed(false);setError('');setSettlementOpen(true);
    try{
      const result=await request('/me/contracts/'+contract.id+'/settlement-preview');
      if(seq===settlementRequest.current)setSettlementPreview(result.data);
    }catch(cause){if(seq===settlementRequest.current)setError(cause instanceof Error?cause.message:'Không tải được thông tin quyết toán. Vui lòng mở lại.');}
    finally{if(seq===settlementRequest.current)setSettlementLoading(false);}
  }
  async function submitRenew(e:React.FormEvent){
    e.preventDefault();if(!selected)return;setSaving(true);setError('');
    try{await request('/me/contracts/'+selected.id+'/renew',{method:'PATCH',body:JSON.stringify({endsOn:renewDate})});setRenewOpen(false);toast.add({ type: 'success', title: 'Đã gia hạn hợp đồng.' });await load();}
    catch(cause){setError(cause instanceof Error?cause.message:'Không gia hạn được.');}finally{setSaving(false);}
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

  async function sendExpiryReminders() {
    setSaving(true);
    setError('');
    try {
      const res = await request('/me/contracts/expiry-reminders', { method: 'POST' });
      const sent = Number(res?.data?.sentCount ?? 0);
      const checked = Number(res?.data?.checkedCount ?? 0);
      toast.add({
        type: sent > 0 ? 'success' : 'info',
        title:
          sent > 0
            ? `Đã gửi ${sent}/${checked} nhắc nhở sắp hết hạn (30/15 ngày).`
            : `Đã kiểm tra ${checked} hợp đồng sắp hết hạn; tất cả đã được nhắc trước đó.`,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không gửi được nhắc hết hạn.');
    } finally {
      setSaving(false);
    }
  }

  async function addParticipant(contract: Contract) {
    if (!addingParticipantId) return;
    setSaving(true);
    setError('');
    try {
      await request(`/me/contracts/${contract.id}/participants`, {
        method: 'POST',
        body: JSON.stringify({ residentId: addingParticipantId }),
      });
      setAddingParticipantId('');
      toast.add({ type: 'success', title: 'Đã thêm thành viên ở cùng vào hợp đồng.' });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không thêm được thành viên.');
    } finally {
      setSaving(false);
    }
  }

  async function setPrimaryPayer(contract: Contract, participantId: string) {
    setSaving(true);
    setError('');
    try {
      await request(`/me/contracts/${contract.id}/participants/${participantId}/primary-payer`, {
        method: 'PATCH',
      });
      toast.add({ type: 'success', title: 'Đã cập nhật người đại diện thanh toán.' });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không cập nhật được người đại diện.');
    } finally {
      setSaving(false);
    }
  }

  async function removeParticipant(contract: Contract, participantId: string) {
    setSaving(true);
    setError('');
    try {
      await request(`/me/contracts/${contract.id}/participants/${participantId}`, {
        method: 'DELETE',
      });
      toast.add({ type: 'success', title: 'Đã gỡ thành viên khỏi hợp đồng.' });
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không gỡ được thành viên.');
    } finally {
      setSaving(false);
    }
  }

  async function submitSettlement(e:React.FormEvent){
    e.preventDefault();
    if(!selected||selected.id!==settlementContractId||settlementLoading||!settlementPreview||saving||(!settlementPreview.eligible&&!settlementConfirmed))return;
    setSaving(true);setError('');
    const body=settlementPreview.eligible?{mode:'paid_invoice',previewKey:settlementPreview.previewKey,confirmed:true}:{depositPaidVnd:Number(paidDeposit),finalChargesVnd:Number(finalCharges),evidenceCode:settlementEvidence,note:settlementNote,confirmed:true};
    try{await request('/me/contracts/'+selected.id+'/settlement',{method:'POST',body:JSON.stringify(body)});setSettlementOpen(false);toast.add({ type: 'success', title: 'Đã xác nhận trả phòng và kết thúc hợp đồng.' });await load();}
    catch(cause){setError(cause instanceof Error?cause.message:'Không quyết toán được.');}finally{setSaving(false);}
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
      {error && !createOpen && !servicesDialogOpen && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 rounded-lg border border-border bg-card">
          <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <label className="sr-only" htmlFor="contracts-search">Tìm hợp đồng</label>
              <Input
                id="contracts-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Tìm mã hợp đồng, phòng hoặc cư dân"
                className="bg-background pl-9"
              />
            </div>
            <div className="sm:w-56">
              <NativeSelect
                value={filter}
                onChange={(event) => setFilter(event.target.value as ContractFilter)}
                aria-label="Lọc trạng thái hợp đồng"
              >
                <option value="all">Tất cả trạng thái</option>
                <option value="active">Đang hiệu lực</option>
                <option value="expiring_30">Sắp hết hạn ≤ 30 ngày</option>
                <option value="expiring_15">Sắp hết hạn ≤ 15 ngày</option>
                <option value="pending_activation">Chờ duyệt kích hoạt</option>
                <option value="upcoming">Sắp bắt đầu</option>
                <option value="expired">Đã hết hạn</option>
                <option value="terminated">Đã kết thúc</option>
              </NativeSelect>
            </div>
            <DropdownMenuTrigger>
              <Button type="button" variant="outline" size="icon" aria-label="Thao tác hợp đồng" title="Thao tác hợp đồng" className="self-end sm:self-auto">
                <Ellipsis className="h-4 w-4" />
              </Button>
              <DropdownMenu aria-label="Thao tác hợp đồng">
                <DropdownMenuItem id="create" onAction={openCreate} textValue="Tạo hợp đồng">
                  <Plus className="h-4 w-4" /> Tạo hợp đồng
                </DropdownMenuItem>
                <DropdownMenuItem id="refresh" isDisabled={loading} onAction={() => void load()} textValue="Làm mới">
                  <RefreshCw className="h-4 w-4" /> Làm mới
                </DropdownMenuItem>
                {role === 'admin' && (
                  <DropdownMenuItem id="remind" isDisabled={saving || loading} onAction={() => void sendExpiryReminders()} textValue="Nhắc hết hạn 30/15 ngày">
                    <Bell className="h-4 w-4" /> Nhắc hết hạn 30/15 ngày
                  </DropdownMenuItem>
                )}
              </DropdownMenu>
            </DropdownMenuTrigger>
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
                            {contract.residentEmail}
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
                  {contracts.length
                    ? 'Thử đổi từ khóa hoặc trạng thái lọc.'
                    : 'Tạo hợp đồng từ phòng và cư dân đang hoạt động.'}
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
                  ['Email', selected.residentEmail],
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

              <div className="border-t border-border px-5 py-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">
                    Thành viên ở cùng ({selected.participants?.length ?? 1}/{selected.capacity})
                  </span>
                </div>
                <ul className="mt-2 space-y-2 text-xs">
                  {(selected.participants ?? []).map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">{p.displayName}</p>
                        <p className="truncate text-[11px] text-muted-foreground">{p.email}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {p.isPrimaryPayer ? (
                          <Badge variant="default" className="text-[10px]">
                            Đại diện thanh toán
                          </Badge>
                        ) : (
                          role === 'admin' &&
                          selected.status !== 'terminated' && (
                            <>
                              <Button
                                type="button"
                                variant="outline"
                                size="xs"
                                isDisabled={saving}
                                onClick={() => void setPrimaryPayer(selected, p.id)}
                              >
                                Đặt đại diện
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-xs"
                                aria-label={`Gỡ ${p.displayName}`}
                                isDisabled={saving}
                                onClick={() => void removeParticipant(selected, p.id)}
                                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                              >
                                <Trash2 />
                              </Button>
                            </>
                          )
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
                {role === 'admin' &&
                  selected.status !== 'terminated' &&
                  (selected.participants?.length ?? 1) < selected.capacity && (
                    <div className="mt-2.5 flex items-center gap-1.5">
                      <div className="min-w-0 flex-1">
                        <NativeSelect
                          aria-label="Chọn cư dân ở cùng"
                          value={addingParticipantId}
                          onChange={(e) => setAddingParticipantId(e.target.value)}
                          className="h-8 text-xs"
                        >
                          <option value="">Thêm thành viên ở cùng...</option>
                          {options.residents
                            .filter(
                              (r) =>
                                !(selected.participants ?? []).some((p) => p.residentId === r.id),
                            )
                            .map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.displayName} ({r.email})
                              </option>
                            ))}
                        </NativeSelect>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        isDisabled={saving || !addingParticipantId}
                        onClick={() => void addParticipant(selected)}
                      >
                        <UserPlus data-icon="inline-start" />
                        Thêm
                      </Button>
                    </div>
                  )}
              </div>

              <div className="border-t border-border px-5 py-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">
                    Dịch vụ đăng ký ({selected.services?.length ?? 0})
                  </span>
                  {role === 'admin' && selected.status !== 'terminated' && (
                    <Button
                      type="button"
                      variant="link"
                      size="xs"
                      onClick={() => openEditServices(selected)}
                      className="h-auto p-0"
                    >
                      <Settings2 data-icon="inline-start" />
                      Cấu hình
                    </Button>
                  )}
                </div>
                {!selected.services || selected.services.length === 0 ? (
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    Chưa đăng ký dịch vụ định kỳ trên hợp đồng này.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-1.5 text-xs">
                    {selected.services.map((svc) => (
                      <li key={svc.serviceId} className="flex items-center justify-between gap-2">
                        <span className="text-foreground">{svc.name}</span>
                        <Badge variant="secondary" className="tabular-nums">
                          {svc.quantity} {basisLabel(svc.billingBasis)}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="flex flex-wrap gap-2 border-t border-border p-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPreviewOpen(true)}
                  className="flex-1"
                >
                  <Printer data-icon="inline-start" />
                  Xem / in hợp đồng
                </Button>
                {role === 'admin' && selected.status === 'pending_activation' && (
                  <Button
                    type="button"
                    isDisabled={saving}
                    onClick={() => void activateContract(selected)}
                  >
                    <CheckCircle2 data-icon="inline-start" />
                    Duyệt kích hoạt
                  </Button>
                )}
                {role === 'admin' && selected.status === 'active' && (
                  <Button
                    type="button"
                    variant="outline"
                    isDisabled={saving}
                    onClick={() => {
                      setRenewDate('');
                      setError('');
                      setRenewOpen(true);
                    }}
                  >
                    Gia hạn
                  </Button>
                )}
                {role === 'admin' && selected.status === 'active' && selected.startsOn <= today() && (
                  <Button
                    type="button"
                    variant="outline"
                    isDisabled={saving}
                    onClick={() => void terminateContract(selected)}
                    className="border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  >
                    Quyết toán trả phòng
                  </Button>
                )}
              </div>
              {role === 'manager' && (
                <p className="border-t border-border px-5 py-3 text-xs leading-5 text-muted-foreground">
                  Manager có thể xem và tạo hợp đồng mới (kèm dịch vụ ban đầu). Chỉ Admin được sửa dịch vụ hoặc kết thúc hợp đồng đã lưu.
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

      <Dialog open={createOpen} onOpenChange={setCreateOpen} className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Tạo hợp đồng thuê</DialogTitle>
          <DialogDescription>
            Chọn phòng, cư dân, thời hạn và các dịch vụ đăng ký sử dụng theo hợp đồng.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={createContract} className="grid gap-4 sm:grid-cols-2">
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="create-contract-room">Phòng</FieldLabel>
            <NativeSelect
              id="create-contract-room"
              required
              value={roomId}
              onChange={(event) => setRoomId(event.target.value)}
            >
              <option value="">Chọn phòng</option>
              {options.rooms.map((room) => (
                <option
                  key={room.id}
                  value={room.id}
                  disabled={room.operationalStatus !== 'available'}
                >
                  {room.code} · Tầng {room.floor} · Hiện ở {room.occupants}/{room.capacity}{' '}
                  người{room.operationalStatus !== 'available' ? ' · Bảo trì' : ''}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field className="sm:col-span-2">
            <FieldLabel htmlFor="create-contract-resident">Cư dân</FieldLabel>
            <NativeSelect
              id="create-contract-resident"
              required
              value={residentId}
              onChange={(event) => setResidentId(event.target.value)}
            >
              <option value="">Chọn cư dân</option>
              {options.residents.map((resident) => (
                <option key={resident.id} value={resident.id}>
                  {resident.displayName} · {resident.email}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field>
            <FieldLabel htmlFor="create-contract-starts">Ngày bắt đầu</FieldLabel>
            <Input
              id="create-contract-starts"
              required
              type="date"
              value={startsOn}
              onChange={(event) => setStartsOn(event.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="create-contract-ends">Ngày hết hạn</FieldLabel>
            <Input
              id="create-contract-ends"
              required
              type="date"
              min={startsOn}
              value={endsOn}
              onChange={(event) => setEndsOn(event.target.value)}
            />
          </Field>

          {createRoom && (
            <div className="rounded-md border border-border bg-muted/40 p-3 text-sm sm:col-span-2">
              <p className="font-medium text-foreground">
                Điều khoản theo phòng {createRoom.code}
              </p>
              <p className="mt-1 text-muted-foreground tabular-nums">
                Tiền thuê: {moneyLabel(createRoom.rentAmountVnd)}/tháng · Tiền cọc:{' '}
                {moneyLabel(createRoom.requiredDepositVnd)} · Sức chứa: {createRoom.capacity}{' '}
                người
              </p>
            </div>
          )}

          {availableServices.length > 0 && (
            <div className="space-y-2 sm:col-span-2">
              <div className="text-sm font-medium text-foreground">
                Dịch vụ đăng ký theo hợp đồng (FR.09.3.1)
              </div>
              <div className="divide-y divide-border rounded-md border border-border">
                {availableServices.map((svc) => {
                  const checked = svc.id in serviceQtyMap;
                  const qty = serviceQtyMap[svc.id] ?? 1;
                  return (
                    <div
                      key={svc.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
                    >
                      <label className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => toggleServiceSelection(svc.id, e.target.checked)}
                          className="size-4 accent-[var(--primary)]"
                        />
                        <div>
                          <span className="font-medium text-foreground">{svc.name}</span>
                          <span className="ml-2 text-xs text-muted-foreground tabular-nums">
                            {moneyLabel(svc.currentRateVnd)} / {basisLabel(svc.billingBasis)}
                          </span>
                        </div>
                      </label>
                      {checked && (
                        <div className="flex items-center gap-1.5 text-xs">
                          <span className="text-muted-foreground">SL:</span>
                          <Input
                            type="number"
                            min={1}
                            max={100}
                            value={qty}
                            onChange={(e) => updateServiceQuantity(svc.id, e.target.value)}
                            aria-label={`Số lượng ${svc.name}`}
                            className="h-7 w-16 px-2 text-right tabular-nums"
                          />
                          <span className="text-muted-foreground">
                            {basisLabel(svc.billingBasis)}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {!options.residents.length && (
            <p className="text-sm text-[var(--status-attention)] sm:col-span-2">
              Chưa có cư dân đang hoạt động. Hãy tạo hồ sơ cư dân trước.
            </p>
          )}
          {!options.rooms.some((room) => room.operationalStatus === 'available') && (
            <p className="text-sm text-[var(--status-attention)] sm:col-span-2">
              Hiện không có phòng sẵn sàng cho thuê.
            </p>
          )}
          {error && (
            <Alert variant="destructive" className="sm:col-span-2">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Hủy
            </Button>
            <Button
              type="submit"
              isDisabled={
                saving ||
                !options.residents.length ||
                !options.rooms.some((room) => room.operationalStatus === 'available')
              }
            >
              {saving ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Đang lưu…
                </>
              ) : (
                'Tạo hợp đồng'
              )}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>

      <Dialog
        open={servicesDialogOpen && Boolean(selected)}
        onOpenChange={setServicesDialogOpen}
        className="max-w-lg"
      >
        {selected && (
          <>
            <DialogHeader>
              <DialogTitle>Dịch vụ đăng ký · {selected.contractNumber}</DialogTitle>
              <DialogDescription>
                Chỉ các dịch vụ được chọn và số lượng dưới đây mới tính vào hóa đơn kỳ tiếp theo.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={saveContractServices} className="space-y-4">
              {availableServices.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Chưa có dịch vụ nào đang bật trong mục Cấu hình cơ sở.
                </p>
              ) : (
                <div className="divide-y divide-border rounded-md border border-border">
                  {availableServices.map((svc) => {
                    const checked = svc.id in serviceQtyMap;
                    const qty = serviceQtyMap[svc.id] ?? 1;
                    return (
                      <div
                        key={svc.id}
                        className="flex items-center justify-between gap-2 px-3 py-2.5 text-sm"
                      >
                        <label className="flex items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => toggleServiceSelection(svc.id, e.target.checked)}
                            className="size-4 accent-[var(--primary)]"
                          />
                          <div>
                            <div className="font-medium text-foreground">{svc.name}</div>
                            <div className="text-xs text-muted-foreground tabular-nums">
                              {moneyLabel(svc.currentRateVnd)} / {basisLabel(svc.billingBasis)}
                            </div>
                          </div>
                        </label>
                        {checked && (
                          <div className="flex items-center gap-1.5 text-xs">
                            <span className="text-muted-foreground">SL:</span>
                            <Input
                              type="number"
                              min={1}
                              max={100}
                              value={qty}
                              onChange={(e) => updateServiceQuantity(svc.id, e.target.value)}
                              aria-label={`Số lượng ${svc.name}`}
                              className="h-7 w-16 px-2 text-right tabular-nums"
                            />
                            <span className="text-muted-foreground">
                              {basisLabel(svc.billingBasis)}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setServicesDialogOpen(false)}
                >
                  Đóng
                </Button>
                <Button type="submit" isDisabled={saving}>
                  {saving ? (
                    <>
                      <Spinner data-icon="inline-start" />
                      Đang lưu…
                    </>
                  ) : (
                    'Lưu dịch vụ'
                  )}
                </Button>
              </DialogFooter>
            </form>
          </>
        )}
      </Dialog>

      <Dialog open={renewOpen} onOpenChange={setRenewOpen}>
        <DialogHeader>
          <DialogTitle>Gia hạn hợp đồng</DialogTitle>
          <DialogDescription>Hạn hiện tại: {selected ? dateLabel(selected.endsOn) : '—'}</DialogDescription>
        </DialogHeader>
        <form className="grid gap-4" onSubmit={submitRenew}>
          <Field>
            <FieldLabel htmlFor="renew-date-input">Ngày hết hạn mới</FieldLabel>
            <Input
              id="renew-date-input"
              required
              type="date"
              value={renewDate}
              onChange={(e) => setRenewDate(e.target.value)}
            />
          </Field>
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRenewOpen(false)}>
              Hủy
            </Button>
            <Button type="submit" isDisabled={saving}>
              {saving ? (
                <>
                  <Spinner data-icon="inline-start" />
                  Đang lưu…
                </>
              ) : (
                'Xác nhận gia hạn'
              )}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
      <Dialog open={settlementOpen} onOpenChange={setSettlementOpen}>
        <DialogHeader>
          <DialogTitle>Quyết toán trả phòng</DialogTitle>
          <DialogDescription>
            {settlementPreview?.eligible
              ? 'Hóa đơn tháng này đã được thanh toán đầy đủ.'
              : 'Kiểm tra hóa đơn, công nợ và tiền cọc trước khi trả phòng.'}
          </DialogDescription>
        </DialogHeader>
        <form className="grid gap-4" onSubmit={submitSettlement}>
          {settlementLoading ? (
            <div role="status" className="flex items-center gap-2 rounded-md border border-border p-4 text-sm text-muted-foreground">
              <Spinner />
              Đang kiểm tra hóa đơn và tiền cọc…
            </div>
          ) : settlementPreview?.eligible ? (
            <>
              <div className="flex items-center justify-between gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
                <span>Kỳ thanh toán {settlementPreview.month}</span>
                <Badge variant="outline" className="border-emerald-300 text-emerald-700">
                  Đã thanh toán
                </Badge>
              </div>
              <dl className="divide-y divide-border rounded-lg border border-border px-4 text-sm">
                <div className="flex justify-between gap-3 py-3"><dt>Tiền phòng đã đóng</dt><dd className="font-medium tabular-nums">{moneyLabel(settlementPreview.rentVnd)}</dd></div>
                <div className="flex justify-between gap-3 py-3"><dt>Tiền điện đã đóng</dt><dd className="font-medium tabular-nums">{moneyLabel(settlementPreview.electricityVnd)}</dd></div>
                <div className="flex justify-between gap-3 py-3"><dt>Tiền nước đã đóng</dt><dd className="font-medium tabular-nums">{moneyLabel(settlementPreview.waterVnd)}</dd></div>
                {settlementPreview.otherVnd !== 0 && <div className="flex justify-between gap-3 py-3"><dt>Khoản khác</dt><dd className="tabular-nums">{moneyLabel(settlementPreview.otherVnd)}</dd></div>}
                <div className="flex justify-between gap-3 py-3 font-semibold"><dt>Tổng đã thanh toán</dt><dd className="tabular-nums">{moneyLabel(settlementPreview.totalPaidVnd)}</dd></div>
                <div className="flex justify-between gap-3 py-3"><dt>Còn phải thu</dt><dd className="font-semibold text-emerald-700 tabular-nums">{moneyLabel(0)}</dd></div>
              </dl>
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-800">
                <p className="text-sm font-medium">Tiền cọc hoàn trả cho cư dân</p>
                <strong className="mt-1 block text-2xl tabular-nums">{moneyLabel(settlementPreview.refundVnd)}</strong>
                <p className="mt-2 text-xs">
                  {settlementPreview.depositConfirmed
                    ? 'Theo tiền cọc thực nhận đã ghi trong hợp đồng.'
                    : 'Theo mức cọc hợp đồng (chưa có xác nhận thực nhận). Chỉ xác nhận nếu đã thực nhận đúng số cọc này.'}
                </p>
              </div>
              <p className="text-sm text-muted-foreground">
                Chỉ bấm xác nhận sau khi đã hoàn cọc thực tế (nếu có). Hợp đồng sẽ kết thúc và khoản hoàn cọc được ghi vào sổ thu chi.
              </p>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setSettlementOpen(false)}>
                  Hủy
                </Button>
                <Button type="submit" isDisabled={saving}>
                  {saving ? (
                    <>
                      <Spinner data-icon="inline-start" />
                      Đang xác nhận…
                    </>
                  ) : (
                    'Xác nhận trả phòng'
                  )}
                </Button>
              </DialogFooter>
            </>
          ) : settlementPreview ? (
            <>
              <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                {settlementPreview.reason} Vui lòng xử lý theo luồng quyết toán đầy đủ bên dưới.
              </p>
              <Field>
                <FieldLabel htmlFor="settlement-paid-deposit">Tiền cọc thực nhận (đ)</FieldLabel>
                <Input
                  id="settlement-paid-deposit"
                  required
                  type="number"
                  min="0"
                  step="1"
                  value={paidDeposit}
                  readOnly={selected?.depositPaidVnd != null}
                  onChange={(e) => setPaidDeposit(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="settlement-final-charges">Phí cuối kỳ chưa lập hóa đơn (đ)</FieldLabel>
                <Input
                  id="settlement-final-charges"
                  required
                  type="number"
                  min="0"
                  step="1"
                  value={finalCharges}
                  onChange={(e) => setFinalCharges(e.target.value)}
                />
              </Field>
              <div className="grid grid-cols-2 gap-3 rounded-md border border-border p-3 text-sm">
                <div>Hoàn cọc<strong className="block tabular-nums">{moneyLabel(Math.max(0, Number(paidDeposit) - Number(finalCharges)))}</strong></div>
                <div>Thu thêm<strong className="block tabular-nums">{moneyLabel(Math.max(0, Number(finalCharges) - Number(paidDeposit)))}</strong></div>
              </div>
              <Field>
                <FieldLabel htmlFor="settlement-evidence">Mã chứng từ</FieldLabel>
                <Input
                  id="settlement-evidence"
                  required
                  maxLength={64}
                  value={settlementEvidence}
                  onChange={(e) => setSettlementEvidence(e.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="settlement-note">Chi tiết phí và xử lý cọc</FieldLabel>
                <Textarea
                  id="settlement-note"
                  required
                  minLength={5}
                  maxLength={500}
                  value={settlementNote}
                  onChange={(e) => setSettlementNote(e.target.value)}
                />
              </Field>
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  required
                  checked={settlementConfirmed}
                  onChange={(e) => setSettlementConfirmed(e.target.checked)}
                  className="mt-1 size-4 accent-[var(--primary)]"
                />
                Tôi xác nhận đã thực thu/hoàn số tiền hiển thị và kết thúc hợp đồng.
              </label>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setSettlementOpen(false)}>
                  Hủy
                </Button>
                <Button type="submit" isDisabled={saving || !settlementConfirmed}>
                  {saving ? (
                    <>
                      <Spinner data-icon="inline-start" />
                      Đang xử lý…
                    </>
                  ) : (
                    'Xác nhận quyết toán'
                  )}
                </Button>
              </DialogFooter>
            </>
          ) : null}
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
        </form>
      </Dialog>
      {previewOpen && previewRoom && (

        <RoomRentalContractPreview room={previewRoom} onClose={() => setPreviewOpen(false)} />
      )}
    </div>
  );
}
