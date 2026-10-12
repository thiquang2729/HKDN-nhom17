import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface MetricCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  subtextColor?: string;
  icon?: LucideIcon;
  badge?: string;
  badgeColor?: string;
}

export function MetricCard({
  label,
  value,
  subtext,
  subtextColor = 'text-muted',
  icon: Icon,
  badge,
  badgeColor = 'text-status-danger',
}: MetricCardProps) {
  return (
    <div className="p-4 bg-white border border-border rounded-sm flex flex-col justify-between">
      <div className="flex items-center justify-between text-xs text-muted mb-1">
        <span className="font-medium">{label}</span>
        {Icon && <Icon className="w-4 h-4 text-muted" />}
      </div>
      <div className="flex items-baseline gap-2 mt-1">
        <span className="text-2xl font-semibold text-charcoal tabular-nums">{value}</span>
        {badge && (
          <span className={`text-[11px] font-medium ${badgeColor}`}>
            {badge}
          </span>
        )}
      </div>
      {subtext && (
        <div className={`text-[11px] mt-1.5 ${subtextColor}`}>
          {subtext}
        </div>
      )}
    </div>
  );
}
