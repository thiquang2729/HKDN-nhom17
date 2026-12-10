import type { PrismaClient } from '@prisma/client';

export interface AuditTargetDetail {
  entityType: string;
  title: string;
  fields: Array<{ label: string; value: string }>;
}

function formatVnd(value: unknown): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return '—';
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(num))} đ`;
}

function formatDate(value: Date | null | undefined): string {
  if (!value) return '—';
  return new Intl.DateTimeFormat('vi-VN').format(value);
}

const RESIDENT_STATUS: Record<string, string> = {
  active: 'Đang hoạt động',
  archived: 'Đã lưu trữ',
};

const ROOM_STATUS: Record<string, string> = {
  available: 'Sẵn sàng cho thuê',
  reserved: 'Đang giữ chỗ',
  maintenance: 'Đang bảo trì',
  unconfigured: 'Chưa cấu hình',
  inactive: 'Đã lưu trữ',
};

const RESERVATION_STATUS: Record<string, string> = {
  active: 'Đang giữ chỗ',
  converted: 'Đã chuyển hợp đồng',
  cancelled: 'Đã hủy',
  expired: 'Hết hạn',
};

const CONTRACT_STATUS: Record<string, string> = {
  active: 'Đang hiệu lực',
  pending_activation: 'Chờ kích hoạt',
  terminated: 'Đã kết thúc',
  cancelled: 'Đã hủy',
};

const INVOICE_STATUS: Record<string, string> = {
  draft: 'Nháp',
  issued: 'Đã phát hành',
  partially_paid: 'Thanh toán một phần',
  paid: 'Đã thanh toán',
  overdue: 'Quá hạn',
  voided: 'Đã hủy',
};

const TICKET_STATUS: Record<string, string> = {
  new: 'Mới tiếp nhận',
  in_progress: 'Đang xử lý',
  waiting_parts: 'Chờ vật tư',
  resolved: 'Đã xử lý',
  closed: 'Đã đóng',
  cancelled: 'Đã hủy',
};

const NOTICE_STATUS: Record<string, string> = {
  draft: 'Bản nháp',
  published: 'Đã phát hành',
  withdrawn: 'Đã thu hồi',
};

const COMPLIANCE_STATUS: Record<string, string> = {
  unregistered: 'Chưa đăng ký',
  registered: 'Đã đăng ký',
  expiring: 'Sắp hết hạn',
  expired: 'Hết hạn',
};

export async function resolveAuditTargetDetail(
  db: PrismaClient,
  tenantId: string,
  action: string,
  targetId: string | null,
): Promise<AuditTargetDetail | null> {
  if (!targetId) return null;

  try {
    if (action.startsWith('resident.')) {
      const r = await db.resident.findFirst({
        where: { id: targetId, tenantId },
        include: { user: { select: { displayName: true, email: true, phone: true } } },
      });
      if (!r) return null;
      return {
        entityType: 'Cư dân',
        title: r.user.displayName,
        fields: [
          { label: 'Họ và tên', value: r.user.displayName },
          { label: 'Số điện thoại', value: r.user.phone || 'Chưa cập nhật' },
          { label: 'Email', value: r.user.email },
          { label: 'Trạng thái', value: RESIDENT_STATUS[r.status] ?? r.status },
        ],
      };
    }

    if (action.startsWith('room.reservation.')) {
      const hold = await db.roomReservation.findFirst({
        where: { id: targetId, tenantId },
        include: { room: { select: { code: true, floor: true } } },
      });
      if (!hold) return null;
      const fields: Array<{ label: string; value: string }> = [
        { label: 'Phòng', value: `${hold.room.code} (Tầng ${hold.room.floor})` },
        { label: 'Người đặt cọc', value: hold.fullName },
        { label: 'Số điện thoại', value: hold.phone },
        { label: 'Tiền cọc', value: formatVnd(hold.amountVnd) },
        { label: 'Hạn giữ chỗ', value: formatDate(hold.expiresAt) },
        { label: 'Trạng thái', value: RESERVATION_STATUS[hold.status] ?? hold.status },
      ];
      if (hold.refundVnd != null) {
        fields.push({ label: 'Tiền hoàn cọc', value: formatVnd(hold.refundVnd) });
      }
      if (hold.cancellationNote) {
        fields.push({ label: 'Ghi chú hủy', value: hold.cancellationNote });
      }
      return {
        entityType: 'Phiếu đặt cọc',
        title: `${hold.room.code} · ${hold.fullName}`,
        fields,
      };
    }

    if (action === 'room.resident.assigned' || action.startsWith('contract.')) {
      const c = await db.contract.findFirst({
        where: { id: targetId, tenantId },
        include: {
          room: { select: { code: true, floor: true } },
          resident: { include: { user: { select: { displayName: true, phone: true } } } },
        },
      });
      if (c) {
        return {
          entityType: 'Hợp đồng',
          title: `HD-${c.id.slice(0, 8).toUpperCase()} · ${c.room.code}`,
          fields: [
            { label: 'Phòng', value: `${c.room.code} (Tầng ${c.room.floor})` },
            { label: 'Cư dân đại diện', value: c.resident.user.displayName },
            { label: 'Thời hạn', value: `${formatDate(c.startsOn)} → ${formatDate(c.endsOn)}` },
            { label: 'Tiền thuê/tháng', value: formatVnd(c.rentAmountVnd) },
            { label: 'Tiền cọc', value: formatVnd(c.requiredDepositVnd) },
            { label: 'Trạng thái', value: CONTRACT_STATUS[c.status] ?? c.status },
          ],
        };
      }
    }

    if (action.startsWith('room.')) {
      const room = await db.room.findFirst({
        where: { id: targetId, tenantId },
      });
      if (!room) return null;
      return {
        entityType: 'Phòng',
        title: `${room.code} · Tầng ${room.floor}`,
        fields: [
          { label: 'Mã phòng', value: room.code },
          { label: 'Tầng', value: `Tầng ${room.floor}` },
          { label: 'Loại phòng', value: room.roomType || '—' },
          { label: 'Diện tích', value: room.areaSqm ? `${room.areaSqm.toString()} m²` : '—' },
          { label: 'Sức chứa', value: `${room.capacity} người` },
          { label: 'Tiền thuê/tháng', value: formatVnd(room.rentAmountVnd) },
          {
            label: 'Trạng thái vận hành',
            value: ROOM_STATUS[room.operationalStatus] ?? room.operationalStatus,
          },
        ],
      };
    }

    if (action.startsWith('billing.invoice.') || action.startsWith('debts.')) {
      const inv = await db.invoice.findFirst({
        where: { id: targetId, tenantId },
        include: { room: { select: { code: true } } },
      });
      if (!inv) return null;
      return {
        entityType: 'Hóa đơn',
        title: `${inv.invoiceNumber} · ${inv.room.code}`,
        fields: [
          { label: 'Số hóa đơn', value: inv.invoiceNumber },
          { label: 'Phòng', value: inv.room.code },
          { label: 'Người thanh toán', value: inv.primaryPayerName },
          { label: 'Tổng hóa đơn', value: formatVnd(inv.currentTotalVnd) },
          { label: 'Đã thanh toán', value: formatVnd(inv.paidVnd) },
          { label: 'Còn nợ', value: formatVnd(inv.outstandingVnd) },
          { label: 'Hạn đóng', value: formatDate(inv.dueOn) },
          { label: 'Trạng thái', value: INVOICE_STATUS[inv.status] ?? inv.status },
        ],
      };
    }

    if (action.startsWith('billing.period.')) {
      const period = await db.billingPeriod.findFirst({
        where: { id: targetId, tenantId },
      });
      if (!period) return null;
      return {
        entityType: 'Kỳ tính tiền',
        title: period.label,
        fields: [
          { label: 'Mã kỳ', value: period.code },
          { label: 'Tên kỳ', value: period.label },
          { label: 'Khoảng thời gian', value: `${formatDate(period.startsOn)} → ${formatDate(period.endsOn)}` },
          { label: 'Hạn thanh toán', value: formatDate(period.dueOn) },
          { label: 'Trạng thái', value: period.status === 'closed' ? 'Đã chốt' : 'Đang mở' },
        ],
      };
    }

    if (action.startsWith('ledger.entry.')) {
      const entry = await db.cashLedgerEntry.findFirst({
        where: { id: targetId, tenantId },
      });
      if (!entry) return null;
      const fields: Array<{ label: string; value: string }> = [
        { label: 'Loại bút toán', value: entry.direction === 'in' ? 'Thu tiền' : 'Chi tiền' },
        { label: 'Danh mục', value: entry.category },
        { label: 'Mô tả', value: entry.description },
        { label: 'Số tiền', value: formatVnd(entry.amountVnd) },
        { label: 'Kênh', value: entry.channelLabel },
        { label: 'Mã chứng từ', value: entry.evidenceCode },
      ];
      if (entry.detail) {
        fields.push({ label: 'Ghi chú', value: entry.detail });
      }
      return {
        entityType: 'Bút toán sổ quỹ',
        title: `${entry.direction === 'in' ? '+' : '-'}${formatVnd(entry.amountVnd)} · ${entry.category}`,
        fields,
      };
    }

    if (action === 'payment.instructions.updated') {
      const org = await db.organization.findFirst({
        where: { id: tenantId },
        select: {
          name: true,
          paymentBankName: true,
          paymentAccountNumber: true,
          paymentAccountName: true,
        },
      });
      if (org) {
        return {
          entityType: 'Tài khoản nhận thanh toán',
          title: org.name,
          fields: [
            { label: 'Ngân hàng', value: org.paymentBankName || '—' },
            { label: 'Số tài khoản', value: org.paymentAccountNumber || '—' },
            { label: 'Chủ tài khoản', value: org.paymentAccountName || '—' },
          ],
        };
      }
    }

    if (action.startsWith('payment.') || action.startsWith('payments.')) {
      const PAYMENT_REQ_STATUS: Record<string, string> = {
        pending: 'Chờ duyệt',
        awaiting_bank: 'Chờ chuyển khoản',
        approved: 'Đã duyệt',
        paid: 'Đã thanh toán',
        rejected: 'Đã từ chối',
        expired: 'Hết hạn',
        cancelled: 'Đã hủy',
      };

      const req = await db.paymentRequest.findFirst({
        where: { id: targetId, tenantId },
        include: {
          invoice: {
            select: { invoiceNumber: true, room: { select: { code: true } } },
          },
        },
      });
      if (req) {
        return {
          entityType:
            req.channel === 'apipay_qr' ? 'Giao dịch ApiPay' : 'Yêu cầu thanh toán',
          title: `${req.invoice.invoiceNumber} · ${formatVnd(req.amountVnd)}`,
          fields: [
            { label: 'Hóa đơn', value: req.invoice.invoiceNumber },
            { label: 'Phòng', value: req.invoice.room.code },
            { label: 'Số tiền', value: formatVnd(req.amountVnd) },
            { label: 'Kênh', value: req.channel === 'apipay_qr' ? 'ApiPay QR' : req.channel },
            ...(req.paymentCode ? [{ label: 'Mã giao dịch', value: req.paymentCode }] : []),
            ...(req.bankCode ? [{ label: 'Ngân hàng', value: req.bankCode }] : []),
            ...(req.transferContent
              ? [{ label: 'Nội dung CK', value: req.transferContent }]
              : []),
            { label: 'Trạng thái', value: PAYMENT_REQ_STATUS[req.status] ?? req.status },
          ],
        };
      }

      const pay = await db.payment.findFirst({
        where: { id: targetId, tenantId },
        include: {
          invoice: {
            select: { invoiceNumber: true, room: { select: { code: true } } },
          },
        },
      });
      if (pay) {
        return {
          entityType: 'Giao dịch thanh toán',
          title: `${pay.invoice.invoiceNumber} · ${formatVnd(pay.amountVnd)}`,
          fields: [
            { label: 'Hóa đơn', value: pay.invoice.invoiceNumber },
            { label: 'Phòng', value: pay.invoice.room.code },
            { label: 'Số tiền nhận', value: formatVnd(pay.amountVnd) },
            { label: 'Đã phân bổ', value: formatVnd(pay.allocatedVnd) },
            ...(Number(pay.excessVnd) > 0
              ? [{ label: 'Tiền thừa', value: formatVnd(pay.excessVnd) }]
              : []),
            { label: 'Kênh', value: pay.channel },
            { label: 'Lý do', value: pay.reason },
          ],
        };
      }
    }

    if (action.startsWith('tickets.')) {
      const ticket = await db.ticket.findFirst({
        where: { id: targetId, tenantId },
        include: { room: { select: { code: true } } },
      });
      if (!ticket) return null;
      return {
        entityType: 'Sự cố & Sửa chữa',
        title: `${ticket.ticketNumber} · ${ticket.title}`,
        fields: [
          { label: 'Mã sự cố', value: ticket.ticketNumber },
          { label: 'Tiêu đề', value: ticket.title },
          { label: 'Phòng', value: ticket.room.code },
          { label: 'Danh mục', value: ticket.category },
          { label: 'Trạng thái', value: TICKET_STATUS[ticket.status] ?? ticket.status },
          ...(ticket.assigneeName
            ? [{ label: 'Người phụ trách', value: ticket.assigneeName }]
            : []),
        ],
      };
    }

    if (action.startsWith('notices.')) {
      const notice = await db.notice.findFirst({
        where: { id: targetId, tenantId },
      });
      if (!notice) return null;
      return {
        entityType: 'Thông báo',
        title: notice.title,
        fields: [
          { label: 'Tiêu đề', value: notice.title },
          { label: 'Trạng thái', value: NOTICE_STATUS[notice.status] ?? notice.status },
          { label: 'Phiên bản', value: `v${notice.revision}` },
          { label: 'Người phát hành', value: notice.publishedByName },
        ],
      };
    }

    if (action.startsWith('utilities.reading.')) {
      const reading = await db.meterReading.findFirst({
        where: { id: targetId, tenantId },
        include: { room: { select: { code: true } } },
      });
      if (!reading) return null;
      return {
        entityType: 'Chỉ số điện nước',
        title: `${reading.room.code} · ${reading.utility === 'electricity' ? 'Điện' : 'Nước'}`,
        fields: [
          { label: 'Phòng', value: reading.room.code },
          { label: 'Loại', value: reading.utility === 'electricity' ? 'Điện' : 'Nước' },
          {
            label: 'Chỉ số',
            value: `${reading.previousValue.toString()} → ${reading.currentValue.toString()} ${reading.unit}`,
          },
          { label: 'Tiêu thụ', value: `${reading.consumption.toString()} ${reading.unit}` },
          ...(reading.auditNote ? [{ label: 'Ghi chú', value: reading.auditNote }] : []),
        ],
      };
    }

    if (action.startsWith('settings.floor.')) {
      const floor = await db.floor.findFirst({
        where: { id: targetId, tenantId },
      });
      if (!floor) return null;
      return {
        entityType: 'Tầng',
        title: floor.name,
        fields: [
          { label: 'Tên tầng', value: floor.name },
          { label: 'Thứ tự tầng', value: String(floor.sortOrder) },
        ],
      };
    }

    if (action.startsWith('staff.') || action.startsWith('membership.')) {
      const member = await db.membership.findFirst({
        where: {
          tenantId,
          OR: [{ id: targetId }, { userId: targetId }],
        },
        include: { user: { select: { displayName: true, email: true, phone: true } } },
      });
      if (member) {
        return {
          entityType: 'Nhân sự',
          title: member.user.displayName,
          fields: [
            { label: 'Họ và tên', value: member.user.displayName },
            { label: 'Email', value: member.user.email },
            {
              label: 'Vai trò',
              value:
                member.role === 'landlord' || member.role === 'admin'
                  ? 'Admin'
                  : member.role === 'manager'
                    ? 'Quản lý'
                    : member.role,
            },
            { label: 'Trạng thái', value: member.status === 'active' ? 'Đang hoạt động' : member.status },
          ],
        };
      }
    }

    if (action.startsWith('compliance.')) {
      const reg = await db.residenceRegistration.findFirst({
        where: {
          tenantId,
          OR: [{ id: targetId }, { residentId: targetId }],
        },
        include: {
          resident: { include: { user: { select: { displayName: true, phone: true } } } },
        },
      });
      if (reg) {
        return {
          entityType: 'Đăng ký tạm trú',
          title: reg.resident.user.displayName,
          fields: [
            { label: 'Cư dân', value: reg.resident.user.displayName },
            { label: 'Trạng thái', value: COMPLIANCE_STATUS[reg.status] ?? reg.status },
            ...(reg.declarationCode
              ? [{ label: 'Mã hồ sơ', value: reg.declarationCode }]
              : []),
            ...(reg.policeAuthority
              ? [{ label: 'Cơ quan tiếp nhận', value: reg.policeAuthority }]
              : []),
          ],
        };
      }
      const resRow = await db.resident.findFirst({
        where: { id: targetId, tenantId },
        include: { user: { select: { displayName: true, phone: true } } },
      });
      if (resRow) {
        return {
          entityType: 'Hồ sơ tạm trú',
          title: resRow.user.displayName,
          fields: [
            { label: 'Cư dân', value: resRow.user.displayName },
            { label: 'Số điện thoại', value: resRow.user.phone || 'Chưa cập nhật' },
          ],
        };
      }
    }

    if (action.startsWith('settings.property.') || action.startsWith('reports.')) {
      const org = await db.organization.findFirst({
        where: { id: tenantId },
        select: { name: true, address: true },
      });
      if (org) {
        return {
          entityType: 'Cơ sở / Tòa nhà',
          title: org.name,
          fields: [
            { label: 'Tên cơ sở', value: org.name },
            { label: 'Địa chỉ', value: org.address || '—' },
          ],
        };
      }
    }
  } catch {
    return null;
  }

  return null;
}
