import { useState } from 'react';
import { NativeSelect } from '@/components/ui/native-select';

const monthFormatter = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
});

export function transactionMonth(timestamp: string | Date) {
  return monthFormatter.format(new Date(timestamp));
}

export interface MonthSelection {
  year: string;
  month: string;
}

export function useMonthSelection() {
  return useState<MonthSelection>(() => ({ year: transactionMonth(new Date()).slice(0, 4), month: 'all' }));
}

export function matchesMonth(key: string, { year, month }: MonthSelection) {
  return month === 'all' ? key.startsWith(year + '-') : key === year + '-' + month;
}

export function monthDateRange({ year, month }: MonthSelection) {
  if (month === 'all') return { from: year + '-01-01', to: year + '-12-31' };
  const lastDay = new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate();
  return { from: year + '-' + month + '-01', to: year + '-' + month + '-' + lastDay };
}

export function MonthFilter({ value, monthKeys, onChange }: {
  value: MonthSelection;
  monthKeys: readonly string[];
  onChange: (value: MonthSelection) => void;
}) {
  const years = [...new Set([value.year, transactionMonth(new Date()).slice(0, 4),
    ...monthKeys.filter(key => /^\d{4}-\d{2}$/.test(key)).map(key => key.slice(0, 4)),
  ])].sort((a, b) => b.localeCompare(a));

  return (
    <div className="grid w-full grid-cols-2 gap-2 sm:w-64">
      <NativeSelect aria-label="Lọc theo tháng" value={value.month}
        onChange={event => onChange({ ...value, month: event.target.value })}>
        <option value="all">Tất cả tháng</option>
        {Array.from({ length: 12 }, (_, index) => index + 1).map(month => (
          <option key={month} value={String(month).padStart(2, '0')}>Tháng {month}</option>
        ))}
      </NativeSelect>
      <NativeSelect aria-label="Lọc theo năm" value={value.year}
        onChange={event => onChange({ ...value, year: event.target.value })}>
        {years.map(year => <option key={year} value={year}>Năm {year}</option>)}
      </NativeSelect>
    </div>
  );
}

export function dateYear(value: string | null | undefined): string {
  if (!value) return '';
  const localYear = value.match(/\d{1,2}\/\d{1,2}\/(\d{4})$/)?.[1];
  if (localYear) return localYear;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : transactionMonth(date).slice(0, 4);
}

export function YearFilter({ value, dates, onChange }: {
  value: string;
  dates: readonly (string | null | undefined)[];
  onChange: (year: string) => void;
}) {
  const years = [...new Set([dateYear(new Date().toISOString()), ...dates.map(dateYear), value])]
    .filter((year) => year && year !== 'all')
    .sort((a, b) => b.localeCompare(a));

  return (
    <NativeSelect aria-label="Lọc theo năm" value={value}
      onChange={(event) => onChange(event.target.value)}>
      <option value="all">Tất cả năm</option>
      {years.map((year) => <option key={year} value={year}>Năm {year}</option>)}
    </NativeSelect>
  );
}
