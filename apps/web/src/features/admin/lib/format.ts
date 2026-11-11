const vndFormatter = new Intl.NumberFormat('vi-VN');

export function formatVnd(amount: number): string {
  return `${vndFormatter.format(amount)} đ`;
}

export function formatSignedVnd(amount: number, direction: 'in' | 'out'): string {
  const prefix = direction === 'in' ? '+' : '-';
  return `${prefix}${formatVnd(Math.abs(amount))}`;
}

export function formatNumber(value: number): string {
  return vndFormatter.format(value);
}

export function formatMillionVnd(amount: number): string {
  const millions = amount / 1_000_000;
  return `${millions.toFixed(millions >= 100 ? 0 : 1)}Tr`;
}

