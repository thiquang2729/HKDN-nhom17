import ExcelJS from 'exceljs';
import {
  formatVnDate,
  REGISTRATION_STATUS_LABELS,
  REGISTRATION_TYPE_LABELS,
  sanitizeSpreadsheetText,
} from './compliance.domain.js';
import type {
  ExportTemplateVersion,
  RegistrationStatus,
  RegistrationType,
} from './compliance.schemas.js';

export interface ResidencyExportRow {
  displayName: string;
  nationalId: string;
  phone: string | null;
  email: string;
  roomCode: string | null;
  floor: number | null;
  startsOn: string | null;
  endsOn: string | null;
  registrationType: RegistrationType;
  status: RegistrationStatus;
  registeredOn: string | null;
  expiresOn: string | null;
  declarationCode: string | null;
  policeAuthority: string | null;
  reason: string | null;
  note: string | null;
}

export interface BuildResidencyWorkbookInput {
  facilityName: string;
  facilityAddress: string;
  templateVersion: ExportTemplateVersion;
  exportedByName: string;
  exportedAt: Date;
  filterSummary: string;
  rows: readonly ResidencyExportRow[];
}

const NAVY_ARGB = 'FF18364C';
const PAPER_ARGB = 'FFF6F7F8';
const BORDER_ARGB = 'FFD5DCE0';
const MUTED_ARGB = 'FF596873';

export async function buildResidencyWorkbookBuffer(
  input: BuildResidencyWorkbookInput,
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'HKDN';
  workbook.created = input.exportedAt;

  const isAsm = input.templateVersion === 'asm_v1';
  const sheetName = isAsm ? 'Thong_bao_luu_tru_ASM' : 'Tong_hop_tam_tru_CT01';
  const sheet = workbook.addWorksheet(sheetName, {
    views: [{ state: 'frozen', ySplit: 6 }],
  });

  const titleText = isAsm
    ? 'DANH SÁCH THÔNG BÁO LƯU TRÚ / TẠM TRÚ (MẪU THAM CHIẾU ASM - BỘ CÔNG AN)'
    : 'BẢNG TỔNG HỢP THEO DÕI ĐĂNG KÝ TẠM TRÚ CƯ DÂN (LUẬT CƯ TRÚ 2020)';

  const totalCols = isAsm ? 12 : 14;

  sheet.mergeCells(1, 1, 1, totalCols);
  const titleCell = sheet.getCell(1, 1);
  titleCell.value = titleText;
  titleCell.font = { name: 'Arial', size: 13, bold: true, color: { argb: NAVY_ARGB } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left' };
  sheet.getRow(1).height = 24;

  sheet.mergeCells(2, 1, 2, totalCols);
  const facilityCell = sheet.getCell(2, 1);
  facilityCell.value = `Cơ sở: ${sanitizeSpreadsheetText(input.facilityName)} — Địa chỉ: ${sanitizeSpreadsheetText(input.facilityAddress)}`;
  facilityCell.font = { name: 'Arial', size: 10, bold: true };

  sheet.mergeCells(3, 1, 3, totalCols);
  const metaCell = sheet.getCell(3, 1);
  const exportedStr = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(input.exportedAt);
  metaCell.value = `Ngày xuất: ${exportedStr} · Người xuất: ${sanitizeSpreadsheetText(input.exportedByName)} · Bộ lọc: ${sanitizeSpreadsheetText(input.filterSummary)}`;
  metaCell.font = { name: 'Arial', size: 9, color: { argb: MUTED_ARGB } };

  sheet.mergeCells(4, 1, 4, totalCols);
  const noteCell = sheet.getCell(4, 1);
  noteCell.value =
    'Lưu ý: Cột Số CCCD đã định dạng Text (@) để giữ số 0 ở đầu. Các trường chưa lưu trong hệ thống (Ngày sinh, Giới tính, Nơi thường trú) được để trống để bổ sung theo biểu mẫu cơ quan công an địa phương.';
  noteCell.font = { name: 'Arial', size: 9, italic: true, color: { argb: MUTED_ARGB } };

  sheet.getRow(5).height = 8;

  const headers = isAsm
    ? [
        'STT',
        'Họ và tên',
        'Số CCCD / ĐDCN',
        'Ngày sinh',
        'Giới tính',
        'Số điện thoại',
        'Số phòng',
        'Từ ngày',
        'Đến ngày (dự kiến)',
        'Lý do lưu trú',
        'Trạng thái khai báo',
        'Ghi chú / Mã hồ sơ',
      ]
    : [
        'STT',
        'Họ và tên',
        'Số CCCD / ĐDCN',
        'Ngày sinh',
        'Giới tính',
        'Nơi thường trú',
        'Số điện thoại',
        'Email',
        'Phòng',
        'Ngày nhận phòng',
        'Loại khai báo',
        'Trạng thái tạm trú',
        'Ngày đăng ký',
        'Hạn tạm trú',
      ];

  const widths = isAsm
    ? [6, 26, 18, 14, 11, 15, 11, 14, 18, 18, 22, 26]
    : [6, 26, 18, 14, 11, 28, 15, 24, 10, 15, 18, 22, 14, 14];

  widths.forEach((w, idx) => {
    sheet.getColumn(idx + 1).width = w;
  });

  const headerRow = sheet.getRow(6);
  headerRow.height = 26;
  headers.forEach((text, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = text;
    cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY_ARGB } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: BORDER_ARGB } },
      bottom: { style: 'thin', color: { argb: BORDER_ARGB } },
      left: { style: 'thin', color: { argb: BORDER_ARGB } },
      right: { style: 'thin', color: { argb: BORDER_ARGB } },
    };
  });

  input.rows.forEach((row, index) => {
    const excelRow = sheet.getRow(7 + index);
    const values = isAsm
      ? [
          index + 1,
          sanitizeSpreadsheetText(row.displayName),
          row.nationalId.replace(/[\r\n\0]+/g, '').trim(),
          '',
          '',
          sanitizeSpreadsheetText(row.phone),
          sanitizeSpreadsheetText(row.roomCode ? `${row.roomCode}${row.floor !== null ? ` (T${row.floor})` : ''}` : ''),
          formatVnDate(row.startsOn),
          formatVnDate(row.endsOn),
          sanitizeSpreadsheetText(row.reason || 'Thuê trọ'),
          REGISTRATION_STATUS_LABELS[row.status],
          sanitizeSpreadsheetText(
            [row.declarationCode ? `Mã: ${row.declarationCode}` : '', row.note ?? '']
              .filter(Boolean)
              .join(' · '),
          ),
        ]
      : [
          index + 1,
          sanitizeSpreadsheetText(row.displayName),
          row.nationalId.replace(/[\r\n\0]+/g, '').trim(),
          '',
          '',
          '',
          sanitizeSpreadsheetText(row.phone),
          sanitizeSpreadsheetText(row.email),
          sanitizeSpreadsheetText(row.roomCode),
          formatVnDate(row.startsOn),
          REGISTRATION_TYPE_LABELS[row.registrationType],
          REGISTRATION_STATUS_LABELS[row.status],
          formatVnDate(row.registeredOn),
          formatVnDate(row.expiresOn),
        ];

    values.forEach((val, colIdx) => {
      const cell = excelRow.getCell(colIdx + 1);
      cell.value = val;
      cell.font = { name: 'Arial', size: 10 };
      if (colIdx === 2 || colIdx === 5 || (!isAsm && colIdx === 6)) {
        cell.numFmt = '@';
      }
      cell.alignment = {
        vertical: 'middle',
        horizontal: colIdx === 0 ? 'center' : 'left',
      };
      if (index % 2 === 1) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PAPER_ARGB } };
      }
      cell.border = {
        top: { style: 'thin', color: { argb: BORDER_ARGB } },
        bottom: { style: 'thin', color: { argb: BORDER_ARGB } },
        left: { style: 'thin', color: { argb: BORDER_ARGB } },
        right: { style: 'thin', color: { argb: BORDER_ARGB } },
      };
    });
    excelRow.height = 20;
  });

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
