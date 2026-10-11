export type DomainEvent<TType extends string, TPayload> = {
  id: string;
  type: TType;
  tenantId: string;
  occurredAt: string;
  correlationId: string;
  payload: TPayload;
};

export interface ContractActivatedPayload {
  contractId: string;
  facilityId: string;
  roomId: string;
  primaryPayerId: string;
  startDate: string;
  endDate: string;
  rentAmount: number;
}

export interface ContractTerminatedPayload {
  contractId: string;
  facilityId: string;
  roomId: string;
  terminatedAt: string;
  reason?: string;
}

export interface MeterSnapshotFrozenPayload {
  snapshotId: string;
  meterId: string;
  facilityId: string;
  roomId: string;
  purpose: 'period_close' | 'move_out' | 'manual_fallback';
  frozenValue: number;
  frozenAt: string;
}

export interface InvoiceIssuedPayload {
  invoiceId: string;
  contractId: string;
  facilityId: string;
  billingPeriodId: string;
  totalAmount: number;
  dueDate: string;
}

export interface PaymentReconciledPayload {
  paymentId: string;
  invoiceId: string;
  amount: number;
  channel: 'bank_webhook' | 'bank_manual' | 'cash';
  reconciledAt: string;
}

export interface TicketCreatedPayload {
  ticketId: string;
  facilityId: string;
  roomId: string;
  reporterId: string;
  title: string;
  category: string;
}

export interface TicketStatusChangedPayload {
  ticketId: string;
  previousStatus: string;
  newStatus: string;
  changedById: string;
  changedAt: string;
}

export interface NoticePublishedPayload {
  noticeId: string;
  facilityId: string;
  title: string;
  publishedAt: string;
}

export type ContractActivatedEvent = DomainEvent<'ContractActivated', ContractActivatedPayload>;
export type ContractTerminatedEvent = DomainEvent<'ContractTerminated', ContractTerminatedPayload>;
export type MeterSnapshotFrozenEvent = DomainEvent<'MeterSnapshotFrozen', MeterSnapshotFrozenPayload>;
export type InvoiceIssuedEvent = DomainEvent<'InvoiceIssued', InvoiceIssuedPayload>;
export type PaymentReconciledEvent = DomainEvent<'PaymentReconciled', PaymentReconciledPayload>;
export type TicketCreatedEvent = DomainEvent<'TicketCreated', TicketCreatedPayload>;
export type TicketStatusChangedEvent = DomainEvent<'TicketStatusChanged', TicketStatusChangedPayload>;
export type NoticePublishedEvent = DomainEvent<'NoticePublished', NoticePublishedPayload>;

export type HkdDomainEvent =
  | ContractActivatedEvent
  | ContractTerminatedEvent
  | MeterSnapshotFrozenEvent
  | InvoiceIssuedEvent
  | PaymentReconciledEvent
  | TicketCreatedEvent
  | TicketStatusChangedEvent
  | NoticePublishedEvent;
