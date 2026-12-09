import type { Response } from 'express';

export type AdminNotificationKind = 'bank_payment' | 'ticket_created';

export interface AdminNotificationItem {
  id: string;
  kind: AdminNotificationKind;
  title: string;
  description: string;
  href: string;
  createdAt: string;
}

const tenantStreams = new Map<string, Set<Response>>();

export function subscribeAdminNotifications(tenantId: string, res: Response): () => void {
  const listeners = tenantStreams.get(tenantId) ?? new Set<Response>();
  listeners.add(res);
  tenantStreams.set(tenantId, listeners);

  return () => {
    listeners.delete(res);
    if (listeners.size === 0) {
      tenantStreams.delete(tenantId);
    }
  };
}

export function publishAdminNotification(
  tenantId: string,
  item: AdminNotificationItem,
): void {
  const listeners = tenantStreams.get(tenantId);
  if (!listeners || listeners.size === 0) return;

  const payload = `event: notification\ndata: ${JSON.stringify(item)}\n\n`;
  for (const client of listeners) {
    try {
      client.write(payload);
    } catch {
      listeners.delete(client);
    }
  }
  if (listeners.size === 0) {
    tenantStreams.delete(tenantId);
  }
}

export function formatNotificationVnd(amountVnd: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(amountVnd))} đ`;
}
