import { deflateSync } from 'node:zlib';

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

const FONT_5X7: Record<string, readonly number[]> = {
  ' ': [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00],
  '-': [0x00, 0x00, 0x00, 0x1f, 0x00, 0x00, 0x00],
  '.': [0x00, 0x00, 0x00, 0x00, 0x00, 0x0c, 0x0c],
  ':': [0x00, 0x0c, 0x0c, 0x00, 0x0c, 0x0c, 0x00],
  '/': [0x01, 0x02, 0x04, 0x08, 0x10, 0x00, 0x00],
  '(': [0x06, 0x08, 0x10, 0x10, 0x10, 0x08, 0x06],
  ')': [0x0c, 0x02, 0x01, 0x01, 0x01, 0x02, 0x0c],
  '#': [0x0a, 0x1f, 0x0a, 0x0a, 0x1f, 0x0a, 0x00],
  '+': [0x00, 0x04, 0x04, 0x1f, 0x04, 0x04, 0x00],
  '0': [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e],
  '1': [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  '2': [0x0e, 0x11, 0x01, 0x06, 0x08, 0x10, 0x1f],
  '3': [0x1f, 0x02, 0x04, 0x06, 0x01, 0x11, 0x0e],
  '4': [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  '5': [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  '6': [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  '7': [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  '8': [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  '9': [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c],
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  D: [0x1c, 0x12, 0x11, 0x11, 0x11, 0x12, 0x1c],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f],
  H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  J: [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  Q: [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d],
  R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x1b, 0x11],
  X: [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  Y: [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04],
  Z: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
};

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]!) & 0xff]! ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

class PixelCanvas {
  readonly width: number;
  readonly height: number;
  private readonly data: Uint8Array;

  constructor(width: number, height: number, bg: Rgb) {
    this.width = width;
    this.height = height;
    this.data = new Uint8Array(width * height * 3);
    this.fillRect(0, 0, width, height, bg);
  }

  fillRect(x0: number, y0: number, w: number, h: number, color: Rgb): void {
    const startX = Math.max(0, Math.floor(x0));
    const startY = Math.max(0, Math.floor(y0));
    const endX = Math.min(this.width, Math.floor(x0 + w));
    const endY = Math.min(this.height, Math.floor(y0 + h));
    for (let y = startY; y < endY; y++) {
      for (let x = startX; x < endX; x++) {
        const idx = (y * this.width + x) * 3;
        this.data[idx] = color.r;
        this.data[idx + 1] = color.g;
        this.data[idx + 2] = color.b;
      }
    }
  }

  strokeRect(x0: number, y0: number, w: number, h: number, thickness: number, color: Rgb): void {
    this.fillRect(x0, y0, w, thickness, color);
    this.fillRect(x0, y0 + h - thickness, w, thickness, color);
    this.fillRect(x0, y0, thickness, h, color);
    this.fillRect(x0 + w - thickness, y0, thickness, h, color);
  }

  drawText(text: string, x0: number, y0: number, scale: number, color: Rgb): void {
    const upper = text.toUpperCase();
    let cursorX = x0;
    for (let i = 0; i < upper.length; i++) {
      const ch = upper[i]!;
      const glyph = FONT_5X7[ch] ?? FONT_5X7[' ']!;
      for (let row = 0; row < 7; row++) {
        const bits = glyph[row]!;
        for (let col = 0; col < 5; col++) {
          if ((bits & (1 << (4 - col))) !== 0) {
            this.fillRect(cursorX + col * scale, y0 + row * scale, scale, scale, color);
          }
        }
      }
      cursorX += 6 * scale;
    }
  }

  toPngBuffer(): Buffer {
    const stride = this.width * 3 + 1;
    const raw = Buffer.alloc(stride * this.height);
    for (let y = 0; y < this.height; y++) {
      const rowOffset = y * stride;
      raw[rowOffset] = 0; // Filter type 0 (None)
      const srcOffset = y * this.width * 3;
      Buffer.from(this.data.buffer, srcOffset, this.width * 3).copy(raw, rowOffset + 1);
    }

    const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(this.width, 0);
    ihdr.writeUInt32BE(this.height, 4);
    ihdr[8] = 8; // 8-bit depth
    ihdr[9] = 2; // Truecolor RGB
    ihdr[10] = 0;
    ihdr[11] = 0;
    ihdr[12] = 0;

    const compressed = deflateSync(raw, { level: 6 });
    return Buffer.concat([
      signature,
      pngChunk('IHDR', ihdr),
      pngChunk('IDAT', compressed),
      pngChunk('IEND', Buffer.alloc(0)),
    ]);
  }
}

export interface DemoEvidenceSpec {
  key: string;
  fileName: string;
  purpose:
    | 'meter_evidence'
    | 'payment_evidence'
    | 'ledger_evidence'
    | 'ticket_attachment'
    | 'ticket_cost_evidence'
    | 'notice_attachment';
  accent: Rgb;
  headerTitle: string;
  badgeText: string;
  bigDisplay: string;
  lines: readonly string[];
}

export function renderEvidenceCardPng(spec: DemoEvidenceSpec): Buffer {
  const canvas = new PixelCanvas(640, 420, { r: 244, g: 246, b: 250 });

  // Outer card
  canvas.fillRect(20, 20, 600, 380, { r: 255, g: 255, b: 255 });
  canvas.strokeRect(20, 20, 600, 380, 2, { r: 216, g: 222, b: 233 });

  // Top header bar
  canvas.fillRect(20, 20, 600, 68, spec.accent);
  canvas.drawText(spec.headerTitle, 42, 43, 3, { r: 255, g: 255, b: 255 });

  // Badge pill on top right
  canvas.fillRect(468, 36, 132, 34, { r: 255, g: 255, b: 255 });
  canvas.drawText(spec.badgeText, 482, 46, 2, spec.accent);

  // Main LCD / highlight readout box
  canvas.fillRect(42, 110, 556, 86, { r: 236, g: 243, b: 250 });
  canvas.strokeRect(42, 110, 556, 86, 2, spec.accent);
  canvas.drawText(spec.bigDisplay, 66, 139, 4, { r: 17, g: 24, b: 39 });

  // Detail lines
  let y = 222;
  for (const line of spec.lines) {
    canvas.drawText(line, 46, y, 2, { r: 55, g: 65, b: 81 });
    y += 30;
  }

  // Footer verification strip
  canvas.fillRect(42, 348, 556, 34, { r: 248, g: 250, b: 252 });
  canvas.strokeRect(42, 348, 556, 34, 1, { r: 226, g: 232, b: 240 });
  canvas.drawText('BINH THANH RESIDENCE - HKDN VERIFIED 2026', 58, 358, 2, {
    r: 100,
    g: 116,
    b: 139,
  });

  return canvas.toPngBuffer();
}

export const DEMO_EVIDENCE_SPECS: readonly DemoEvidenceSpec[] = [
  {
    key: 'elec_1',
    fileName: 'dong-ho-dien-tang-1-2.png',
    purpose: 'meter_evidence',
    accent: { r: 23, g: 58, b: 115 },
    headerTitle: 'CONG TO DIEN 1 PHA',
    badgeText: 'DIEN KWH',
    bigDisplay: '01842.5 KWH',
    lines: [
      'CUM CONG TO: TANG 1 - TANG 2',
      'CAP CHINH XAC: CLASS 1.0 - 220V 50HZ',
      'NIEM PHONG CHI: BTR-EL-2026-OK',
      'CHOT SO DINH KY NGAY 25 HANG THANG',
    ],
  },
  {
    key: 'elec_2',
    fileName: 'dong-ho-dien-tang-3-4.png',
    purpose: 'meter_evidence',
    accent: { r: 23, g: 58, b: 115 },
    headerTitle: 'CONG TO DIEN 1 PHA',
    badgeText: 'DIEN KWH',
    bigDisplay: '02419.0 KWH',
    lines: [
      'CUM CONG TO: TANG 3 - TANG 4',
      'CAP CHINH XAC: CLASS 1.0 - 220V 50HZ',
      'NIEM PHONG CHI: BTR-EL-2026-OK',
      'CHOT SO DINH KY NGAY 25 HANG THANG',
    ],
  },
  {
    key: 'elec_3',
    fileName: 'dong-ho-dien-tang-5.png',
    purpose: 'meter_evidence',
    accent: { r: 23, g: 58, b: 115 },
    headerTitle: 'CONG TO DIEN 1 PHA',
    badgeText: 'DIEN KWH',
    bigDisplay: '03105.8 KWH',
    lines: [
      'CUM CONG TO: TANG 5 DUPLEX',
      'CAP CHINH XAC: CLASS 1.0 - 220V 50HZ',
      'NIEM PHONG CHI: BTR-EL-2026-OK',
      'CHOT SO DINH KY NGAY 25 HANG THANG',
    ],
  },
  {
    key: 'water_1',
    fileName: 'dong-ho-nuoc-sinh-hoat-a.png',
    purpose: 'meter_evidence',
    accent: { r: 14, g: 116, b: 144 },
    headerTitle: 'DONG HO NUOC SINH HOAT',
    badgeText: 'NUOC M3',
    bigDisplay: '00164.0 M3',
    lines: [
      'TU KY THUAT CAP NUOC TRUC A',
      'TIEU CHUAN: ISO 4064 - DN15',
      'TINH TRANG VAN KHOA: BINH THUONG',
      'KIEM TRA BOI BAN QUAN LY TOA NHA',
    ],
  },
  {
    key: 'water_2',
    fileName: 'dong-ho-nuoc-sinh-hoat-b.png',
    purpose: 'meter_evidence',
    accent: { r: 14, g: 116, b: 144 },
    headerTitle: 'DONG HO NUOC SINH HOAT',
    badgeText: 'NUOC M3',
    bigDisplay: '00238.0 M3',
    lines: [
      'TU KY THUAT CAP NUOC TRUC B',
      'TIEU CHUAN: ISO 4064 - DN15',
      'TINH TRANG VAN KHOA: BINH THUONG',
      'KIEM TRA BOI BAN QUAN LY TOA NHA',
    ],
  },
  {
    key: 'payment_bank_1',
    fileName: 'unc-chuyen-khoan-vcb-01.png',
    purpose: 'payment_evidence',
    accent: { r: 21, g: 128, b: 61 },
    headerTitle: 'BIEN LAI CHUYEN KHOAN',
    badgeText: 'THANH CONG',
    bigDisplay: 'VCB DIGIBANK 24/7',
    lines: [
      'NHAN: BINH THANH RESIDENCE',
      'STK: 1029384756 - VIETCOMBANK CN HCM',
      'NOI DUNG: THANH TOAN HOA DON PHONG',
      'TRANG THAI: GIAO DICH HOAN TAT',
    ],
  },
  {
    key: 'payment_bank_2',
    fileName: 'unc-chuyen-khoan-mbbank-02.png',
    purpose: 'payment_evidence',
    accent: { r: 21, g: 128, b: 61 },
    headerTitle: 'UY NHIEM CHI NAPAS 247',
    badgeText: 'DA DUYET',
    bigDisplay: 'NAPAS FAST 247',
    lines: [
      'THU HUONG: BINH THANH RESIDENCE',
      'STK: 1029384756 - VIETCOMBANK',
      'KENH: CHUYEN KHOAN NGAN HANG NOI DIA',
      'DOI SOAT THU CONG BOI QUAN LY',
    ],
  },
  {
    key: 'ledger_doc_1',
    fileName: 'chung-tu-thu-chi-so-quy.png',
    purpose: 'ledger_evidence',
    accent: { r: 71, g: 85, b: 105 },
    headerTitle: 'PHIEU CHUNG TU SO QUY',
    badgeText: 'SO QUY',
    bigDisplay: 'CHUNG TU GOC 2026',
    lines: [
      'DON VI: BINH THANH RESIDENCE',
      'LOAI PHIEU: THU COC / CHI VAN HANH',
      'XAC NHAN: QUAN LY & CHU TOA NHA',
      'LUU TRU APPEND-ONLY DOI CHIEU',
    ],
  },
  {
    key: 'ticket_ac',
    fileName: 'hien-trang-dieu-hoa-nho-nuoc.png',
    purpose: 'ticket_attachment',
    accent: { r: 180, g: 83, b: 9 },
    headerTitle: 'HIEN TRANG SU CO PHONG',
    badgeText: 'KY THUAT',
    bigDisplay: 'DIEU HOA / DIEN NUOC',
    lines: [
      'ANH CHUP HIEN TRANG BOI CU DAN',
      'PHAN LOAI: BAO TRI THIET BI TRONG PHONG',
      'TIEP NHAN QUA HE THONG KANBAN HKDN',
      'BAN QUAN LY XAC NHAN XU LY',
    ],
  },
  {
    key: 'ticket_cost',
    fileName: 'hoa-don-vat-tu-sua-chua.png',
    purpose: 'ticket_cost_evidence',
    accent: { r: 153, g: 27, b: 27 },
    headerTitle: 'HOA DON VAT TU SUA CHUA',
    badgeText: 'CHI PHI',
    bigDisplay: 'PHIEU VAT TU #2026',
    lines: [
      'LINH KIEN THAY THE & NHAN CONG THO',
      'NGHIEM THU THUC TE TAI PHONG CU DAN',
      'HACH TOAN CHI PHI / PHU THU HOP DONG',
      'DA KIEM TRA BOI QUAN LY KY THUAT',
    ],
  },
  {
    key: 'notice_doc',
    fileName: 'thong-bao-lich-bao-tri-pccc-2026.png',
    purpose: 'notice_attachment',
    accent: { r: 30, g: 64, b: 175 },
    headerTitle: 'THONG BAO BAN QUAN LY',
    badgeText: 'VAN BAN',
    bigDisplay: 'NOI QUY & LICH PCCC',
    lines: [
      'TOA NHA: BINH THANH RESIDENCE',
      'PHAM VI AP DUNG: TOAN BO CU DAN 5 TANG',
      'KIEM TRA DINH KY HE THONG PCCC & THANG MAY',
      'LIEN HE HOTLINE BQL: 0901 234 568',
    ],
  },
];
