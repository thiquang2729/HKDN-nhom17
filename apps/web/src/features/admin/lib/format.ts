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

function padTwo(value: number): string {
  return String(value).padStart(2, '0');
}

export function getCurrentDateTimeLocalValue(): string {
  const now = new Date();
  return `${now.getFullYear()}-${padTwo(now.getMonth() + 1)}-${padTwo(now.getDate())}T${padTwo(now.getHours())}:${padTwo(now.getMinutes())}`;
}

export function getCurrentIsoDate(): string {
  const now = new Date();
  return `${now.getFullYear()}-${padTwo(now.getMonth() + 1)}-${padTwo(now.getDate())}`;
}

export function formatDateTimeInputToDisplay(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return `${padTwo(parsed.getDate())}/${padTwo(parsed.getMonth() + 1)}/${parsed.getFullYear()} ${padTwo(parsed.getHours())}:${padTwo(parsed.getMinutes())}`;
}

export function displayDateTimeToInputValue(display: string): string {
  const match = display.match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})$/);
  if (!match) {
    return getCurrentDateTimeLocalValue();
  }
  const [, day, month, year, hour, minute] = match;
  return `${year}-${month}-${day}T${hour}:${minute}`;
}

const VIETNAMESE_DIGITS = [
  'không',
  'một',
  'hai',
  'ba',
  'bốn',
  'năm',
  'sáu',
  'bảy',
  'tám',
  'chín',
] as const;

function readThreeDigits(block: number, showLeadingZeroHundreds: boolean): string {
  const hundreds = Math.floor(block / 100);
  const tens = Math.floor((block % 100) / 10);
  const ones = block % 10;
  const parts: string[] = [];

  if (hundreds > 0 || showLeadingZeroHundreds) {
    parts.push(VIETNAMESE_DIGITS[hundreds] ?? 'không', 'trăm');
  }

  if (tens > 1) {
    parts.push(VIETNAMESE_DIGITS[tens] ?? '', 'mươi');
  } else if (tens === 1) {
    parts.push('mười');
  } else if ((hundreds > 0 || showLeadingZeroHundreds) && ones > 0) {
    parts.push('linh');
  }

  if (ones > 0) {
    if (ones === 1 && tens > 1) {
      parts.push('mốt');
    } else if (ones === 5 && tens >= 1) {
      parts.push('lăm');
    } else {
      parts.push(VIETNAMESE_DIGITS[ones] ?? '');
    }
  }

  return parts.join(' ');
}

function readUnderBillion(value: number, hasHigherBillion: boolean): string {
  const units = [
    { scale: 1_000_000, label: 'triệu' },
    { scale: 1_000, label: 'nghìn' },
    { scale: 1, label: '' },
  ] as const;

  let remaining = value;
  let seenNonZero = hasHigherBillion;
  const chunks: string[] = [];

  for (const unit of units) {
    const block = Math.floor(remaining / unit.scale);
    remaining %= unit.scale;
    if (block === 0) continue;

    const text = readThreeDigits(block, seenNonZero);
    chunks.push(unit.label ? `${text} ${unit.label}` : text);
    seenNonZero = true;
  }

  return chunks.join(' ');
}

export function formatVndInWords(amount: number): string {
  if (!Number.isSafeInteger(amount) || amount < 0) {
    return '';
  }
  if (amount === 0) {
    return 'không đồng';
  }

  const scales: number[] = [];
  let remaining = amount;
  while (remaining > 0) {
    scales.unshift(remaining % 1_000_000_000);
    remaining = Math.floor(remaining / 1_000_000_000);
  }

  const parts: string[] = [];
  let hasHigher = false;
  for (let index = 0; index < scales.length; index += 1) {
    const segment = scales[index] ?? 0;
    const isBillionGroup = index < scales.length - 1;
    if (segment > 0) {
      const segmentText = readUnderBillion(segment, hasHigher);
      parts.push(isBillionGroup ? `${segmentText} tỷ` : segmentText);
      hasHigher = true;
    } else if (isBillionGroup && hasHigher) {
      parts.push('tỷ');
    }
  }

  return `${parts.join(' ')} đồng`;
}

const TICKET_STATUS_WORKLOG_LABELS: Record<string, string> = {
  new: 'Mới tiếp nhận',
  assigned: 'Đã phân công',
  in_progress: 'Đang xử lý',
  awaiting_acceptance: 'Chờ nghiệm thu',
  reopened: 'Xử lý lại',
  completed: 'Hoàn tất',
  cancelled: 'Đã hủy',
};

const TICKET_ALLOCATION_WORKLOG_LABELS: Record<string, string> = {
  none: 'Không phát sinh',
  expense: 'Chi tòa nhà',
  surcharge: 'Phụ thu cư dân',
};

export function formatTicketWorkLogNote(note: string): string {
  return note
    .replace(
      /(Chuyển trạng thái sang\s+)(new|assigned|in_progress|awaiting_acceptance|reopened|completed|cancelled)\b/g,
      (_, prefix: string, code: string) =>
        `${prefix}${TICKET_STATUS_WORKLOG_LABELS[code] ?? code}`,
    )
    .replace(
      /(Ghi nhận chi phí\s*\()(none|expense|surcharge)(?=\s*:)/g,
      (_, prefix: string, code: string) =>
        `${prefix}${TICKET_ALLOCATION_WORKLOG_LABELS[code] ?? code}`,
    );
}

export function formatIsoDateToDisplay(isoDate: string | null | undefined): string {
  if (!isoDate) return 'Không giới hạn';
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function addOneDayIsoDate(isoDate: string): string {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + 1),
  );
  return `${date.getUTCFullYear()}-${padTwo(date.getUTCMonth() + 1)}-${padTwo(date.getUTCDate())}`;
}
