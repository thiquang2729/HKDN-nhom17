export const REALTIME_EVENT_TYPES = ['room.matrix.updated', 'energy.telemetry.updated', 'energy.alert.opened', 'invoice.updated', 'ticket.updated', 'notice.published', 'access.event.recorded', 'security.alert.opened'] as const;
export type RealtimeEventType = typeof REALTIME_EVENT_TYPES[number];
export type RealtimeEvent = {
  eventId: string; type: RealtimeEventType; tenantId: string; occurredAt: string; correlationId: string;
  /** Monotonic aggregate/read-model version, supplied by the producer, never wall-clock derived. */
  version: number; resourceId: string; payload: Readonly<Record<string, unknown>>;
};
