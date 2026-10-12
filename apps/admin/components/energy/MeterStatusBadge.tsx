import React from 'react';
import type { MeterStatus } from '@/lib/energy-data';

interface MeterStatusBadgeProps {
  status: MeterStatus;
  label?: string;
  className?: string;
}

export function MeterStatusBadge({ status, label, className = '' }: MeterStatusBadgeProps) {
  let dotColor = 'bg-status-success';
  let textColor = 'text-status-success';
  let defaultLabel = 'Trực tuyến';

  switch (status) {
    case 'overload':
      dotColor = 'bg-status-danger';
      textColor = 'text-status-danger';
      defaultLabel = 'Quá tải';
      break;
    case 'offline':
      dotColor = 'bg-status-warning';
      textColor = 'text-status-warning';
      defaultLabel = 'Mất kết nối';
      break;
    case 'retired':
      dotColor = 'bg-muted';
      textColor = 'text-muted';
      defaultLabel = 'Ngưng sử dụng';
      break;
    case 'active':
    default:
      dotColor = 'bg-status-success';
      textColor = 'text-status-success';
      defaultLabel = 'Trực tuyến';
      break;
  }

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${textColor} ${className}`}>
      <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} />
      <span>{label || defaultLabel}</span>
    </span>
  );
}
