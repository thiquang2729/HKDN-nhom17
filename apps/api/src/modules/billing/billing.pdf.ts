function toPdfAscii(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/([()\\])/g, '\\$1');
}

export interface InvoicePdfInput {
  organizationName: string;
  organizationAddress: string;
  invoice: {
    invoiceNumber: string;
    roomCode: string;
    contractCode: string;
    primaryPayer: string;
    periodLabel: string;
    issuedAt: string;
    dueOn: string | null;
    currentTotalVnd: number;
    priorDebtDisplayVnd: number;
    paidVnd: number;
    outstandingVnd: number;
    lines: ReadonlyArray<{
      description: string;
      quantity: number;
      unitLabel: string;
      unitPriceVnd: number;
      amountVnd: number;
    }>;
  };
}

/**
 * Generates a valid, standards-compliant %PDF-1.4 binary buffer for direct PDF download (H8).
 */
export function buildInvoicePdfBuffer(data: InvoicePdfInput): Buffer {
  const { invoice } = data;
  const fmtVnd = (n: number) => `${Math.round(n).toLocaleString('en-US')} VND`;

  const lines: string[] = [
    `${data.organizationName}`,
    `${data.organizationAddress}`,
    '----------------------------------------------------------------------',
    `HOA DON THU PHI: ${invoice.invoiceNumber}   |   Ky: ${invoice.periodLabel}`,
    `Phong: ${invoice.roomCode}   |   Hop dong: ${invoice.contractCode}`,
    `Cu dan: ${invoice.primaryPayer}`,
    `Phat hanh: ${invoice.issuedAt.slice(0, 10)}   |   Han thanh toan: ${invoice.dueOn ?? '-'}`,
    '----------------------------------------------------------------------',
    'KHOAN MUC / SL x DON GIA = THANH TIEN',
  ];

  for (const item of invoice.lines) {
    lines.push(
      `- ${item.description.slice(0, 52)}: ${item.quantity} ${item.unitLabel} x ${fmtVnd(item.unitPriceVnd)} = ${fmtVnd(item.amountVnd)}`,
    );
  }

  lines.push('----------------------------------------------------------------------');
  lines.push(`Tong nghia vu ky moi: ${fmtVnd(invoice.currentTotalVnd)}`);
  if (invoice.priorDebtDisplayVnd > 0) {
    lines.push(`No cu tham chieu (hoa don goc): ${fmtVnd(invoice.priorDebtDisplayVnd)}`);
  }
  lines.push(`Da thu phan bo: ${fmtVnd(invoice.paidVnd)}`);
  lines.push(`Con no hoa don nay: ${fmtVnd(invoice.outstandingVnd)}`);

  const LINES_PER_PAGE = 48;
  const pages: string[][] = [];
  for (let i = 0; i < lines.length; i += LINES_PER_PAGE) {
    pages.push(lines.slice(i, i + LINES_PER_PAGE));
  }
  if (pages.length === 0) pages.push(['']);

  // Object 1: Catalog, Object 2: Pages, Object 3: Font, then for each page: Page obj + Content obj
  const fontObjId = 3;
  const pageObjIds: number[] = [];
  const pageAndContentObjs: string[] = [];

  pages.forEach((pageLines, idx) => {
    const pageObjId = 4 + idx * 2;
    const contentObjId = pageObjId + 1;
    pageObjIds.push(pageObjId);

    const textOps: string[] = ['BT', '/F1 10 Tf', '42 790 Td', '14 TL'];
    for (const rawLine of pageLines) {
      textOps.push(`(${toPdfAscii(rawLine)}) Tj T*`);
    }
    if (pages.length > 1) {
      textOps.push(`(--- Trang ${idx + 1}/${pages.length} ---) Tj T*`);
    }
    textOps.push('ET');
    const streamContent = textOps.join('\n');
    const streamBytes = Buffer.byteLength(streamContent, 'utf8');

    pageAndContentObjs.push(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontObjId} 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`,
    );
    pageAndContentObjs.push(
      `${contentObjId} 0 obj\n<< /Length ${streamBytes} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    );
  });

  const kidsRef = pageObjIds.map((id) => `${id} 0 R`).join(' ');
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    `2 0 obj\n<< /Type /Pages /Kids [${kidsRef}] /Count ${pages.length} >>\nendobj\n`,
    `${fontObjId} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`,
    ...pageAndContentObjs,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]!).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
}
