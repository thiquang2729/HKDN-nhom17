import * as React from 'react';
import { createPortal } from 'react-dom';
import { FileText, Printer, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { ApiCt01Data } from '@/features/admin/lib/compliance-api';
import './ct01-declaration-preview.css';

type Ct01ProposalKind = 'register' | 'extend' | 'deregister';

function formatVnDate(isoDate: string | null | undefined): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}/.test(isoDate)) return '';
  const [y, m, d] = isoDate.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

function BlankDots({
  dots = '....................................',
  label,
}: {
  dots?: string | undefined;
  label: string;
}) {
  return (
    <span
      className="ct01-blank"
      contentEditable
      suppressContentEditableWarning
      aria-label={label}
      title="Bấm để điền trực tiếp hoặc để nguyên dấu chấm để viết tay sau khi in"
    >
      {dots}
    </span>
  );
}

export interface Ct01DeclarationPreviewProps {
  data: ApiCt01Data;
  onClose: () => void;
}

export function Ct01DeclarationPreview({ data, onClose }: Ct01DeclarationPreviewProps) {
  const defaultProposal: Ct01ProposalKind =
    data.status === 'deregistered'
      ? 'deregister'
      : data.status === 'registered'
        ? 'extend'
        : 'register';

  const [proposal, setProposal] = React.useState<Ct01ProposalKind>(defaultProposal);

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const cccdDigits = data.nationalId.replace(/\D/g, '').padEnd(12, ' ').slice(0, 12).split('');
  const tempAddress = [
    data.roomCode ? `Phòng ${data.roomCode}` : '',
    data.floor !== null ? `Tầng ${data.floor}` : '',
    data.facilityName,
    data.facilityAddress,
  ]
    .filter(Boolean)
    .join(', ');

  const proposalSummary = React.useMemo(() => {
    const fromText = formatVnDate(data.startsOn) || '..../..../20....';
    const toText = formatVnDate(data.expiresOn ?? data.endsOn) || '..../..../20....';
    if (proposal === 'register') {
      return `Đăng ký tạm trú tại địa chỉ: ${tempAddress} (từ ngày ${fromText} đến ngày ${toText}; lý do: ${data.reason || 'Thuê trọ'}).`;
    }
    if (proposal === 'extend') {
      return `Gia hạn tạm trú tại địa chỉ: ${tempAddress} (đến ngày ${toText}).`;
    }
    return `Xóa đăng ký tạm trú tại địa chỉ: ${tempAddress} (lý do: đã chuyển đi nơi khác / chấm dứt hợp đồng thuê phòng).`;
  }, [data.endsOn, data.expiresOn, data.reason, data.startsOn, proposal, tempAddress]);

  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();

  const overlay = (
    <div
      className="ct01-preview-overlay"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="ct01-preview-toolbar" role="toolbar" aria-label="Thao tác tờ khai CT01">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-sm font-medium text-foreground">
            <FileText className="size-4 text-primary" />
            <span>Mẫu CT01 · {data.fullName}</span>
          </div>
          <ToggleGroup
            value={[proposal]}
            onValueChange={(values) => {
              const next = values[0] as Ct01ProposalKind | undefined;
              if (next) setProposal(next);
            }}
            size="sm"
            variant="outline"
            spacing={0}
          >
            <ToggleGroupItem value="register">Đăng ký tạm trú</ToggleGroupItem>
            <ToggleGroupItem value="extend">Gia hạn tạm trú</ToggleGroupItem>
            <ToggleGroupItem value="deregister">Xóa tạm trú</ToggleGroupItem>
          </ToggleGroup>
        </div>

        <div className="flex items-center gap-2">
          <Button type="button" size="sm" onClick={() => window.print()}>
            <Printer data-icon="inline-start" className="size-4" />
            In / Lưu PDF (A4)
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={onClose}>
            <X data-icon="inline-start" className="size-4" />
            Đóng
          </Button>
        </div>
      </div>

      <article className="ct01-page">
        <div className="ct01-top-meta">
          <div className="ct01-top-meta-box">
            <strong>Mẫu CT01</strong>
            <br />
            <em>
              (Ban hành kèm theo Thông tư số 66/2023/TT-BCA
              <br />
              và Thông tư sửa đổi 53/2025/TT-BCA của Bộ Công an)
            </em>
          </div>
        </div>

        <header className="ct01-heading">
          <p className="ct01-country">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</p>
          <p className="ct01-motto">Độc lập - Tự do - Hạnh phúc</p>
          <h1 className="ct01-title">TỜ KHAI THAY ĐỔI THÔNG TIN CƯ TRÚ</h1>
        </header>

        <p className="ct01-row" style={{ textAlign: 'center', marginBottom: '0.8rem' }}>
          Kính gửi<sup>(1)</sup>:{' '}
          {data.policeAuthority ? (
            <strong contentEditable suppressContentEditableWarning>
              {data.policeAuthority}
            </strong>
          ) : (
            <BlankDots
              dots="Công an xã/phường.................................................................."
              label="Cơ quan công an tiếp nhận"
            />
          )}
        </p>

        <p className="ct01-row">
          1. Họ, chữ đệm và tên:{' '}
          <strong contentEditable suppressContentEditableWarning>
            {data.fullName.toUpperCase()}
          </strong>
        </p>

        <div className="ct01-grid-2">
          <div>
            2. Ngày, tháng, năm sinh:{' '}
            <BlankDots dots="........ / ........ / ............" label="Ngày tháng năm sinh" />
          </div>
          <div>
            3. Giới tính: <BlankDots dots="........................" label="Giới tính" />
          </div>
        </div>

        <div className="ct01-row">
          4. Số định danh cá nhân / CCCD:
          <span className="ct01-cccd-boxes" aria-label="Số căn cước công dân">
            {cccdDigits.map((digit, index) => (
              <span
                key={index}
                className="ct01-cccd-cell"
                contentEditable
                suppressContentEditableWarning
              >
                {digit.trim()}
              </span>
            ))}
          </span>
        </div>

        <div className="ct01-grid-2">
          <div>
            5. Số điện thoại liên hệ:{' '}
            {data.phone ? (
              <strong contentEditable suppressContentEditableWarning>
                {data.phone}
              </strong>
            ) : (
              <BlankDots dots="................................" label="Số điện thoại" />
            )}
          </div>
          <div>
            6. Email:{' '}
            {data.email ? (
              <span contentEditable suppressContentEditableWarning>
                {data.email}
              </span>
            ) : (
              <BlankDots dots="................................" label="Email" />
            )}
          </div>
        </div>

        <div className="ct01-grid-3">
          <div>
            7. Dân tộc: <BlankDots dots="................" label="Dân tộc" />
          </div>
          <div>
            8. Tôn giáo: <BlankDots dots="................" label="Tôn giáo" />
          </div>
          <div>
            9. Quốc tịch:{' '}
            <span contentEditable suppressContentEditableWarning>
              {data.nationality || 'Việt Nam'}
            </span>
          </div>
        </div>

        <p className="ct01-row">
          10. Quê quán / Nơi đăng ký khai sinh:{' '}
          <BlankDots
            dots="........................................................................................................"
            label="Quê quán"
          />
        </p>

        <p className="ct01-row">
          11. Nơi thường trú:{' '}
          <BlankDots
            dots="........................................................................................................................"
            label="Nơi thường trú"
          />
        </p>

        <p className="ct01-row">
          12. Nơi tạm trú / Nơi ở hiện tại:{' '}
          <strong contentEditable suppressContentEditableWarning>
            {tempAddress}
          </strong>
        </p>

        <div className="ct01-grid-2">
          <div>
            13. Họ, chữ đệm và tên chủ hộ / chủ chỗ ở:{' '}
            <strong contentEditable suppressContentEditableWarning>
              {data.ownerName}
            </strong>
          </div>
          <div>
            14. Quan hệ với chủ hộ:{' '}
            <span contentEditable suppressContentEditableWarning>
              Ở thuê
            </span>
          </div>
        </div>

        <p className="ct01-row">
          15. Số định danh cá nhân / CCCD của chủ hộ / chủ chỗ ở:{' '}
          <BlankDots
            dots="................................................................................"
            label="Số CCCD chủ sở hữu chỗ ở"
          />
        </p>

        <p className="ct01-row">
          16. Nội dung đề nghị<sup>(2)</sup>:{' '}
          <span contentEditable suppressContentEditableWarning>
            {proposalSummary}
          </span>
        </p>

        <p className="ct01-row" style={{ marginTop: '0.5rem' }}>
          17. Những thành viên trong hộ gia đình cùng thay đổi (nếu có):
        </p>
        <table className="ct01-table">
          <thead>
            <tr>
              <th style={{ width: '6%' }}>TT</th>
              <th style={{ width: '28%' }}>Họ, chữ đệm và tên</th>
              <th style={{ width: '16%' }}>Ngày, tháng, năm sinh</th>
              <th style={{ width: '10%' }}>Giới tính</th>
              <th style={{ width: '22%' }}>Số định danh cá nhân</th>
              <th style={{ width: '18%' }}>Mối quan hệ với người kê khai</th>
            </tr>
          </thead>
          <tbody>
            {[1, 2].map((idx) => (
              <tr key={idx}>
                <td style={{ textAlign: 'center' }}>{idx}</td>
                <td contentEditable suppressContentEditableWarning />
                <td contentEditable suppressContentEditableWarning />
                <td contentEditable suppressContentEditableWarning />
                <td contentEditable suppressContentEditableWarning />
                <td contentEditable suppressContentEditableWarning />
              </tr>
            ))}
          </tbody>
        </table>

        <section className="ct01-signatures">
          <div>
            <p className="ct01-date-line">
              Ngày {dd} tháng {mm} năm {yyyy}
            </p>
            <strong>Ý KIẾN CỦA CHỦ HỘ / CHỦ SỞ HỮU CHỖ Ở HỢP PHÁP</strong>
            <em>(Ghi rõ nội dung đồng ý, ký, ghi rõ họ tên)</em>
            <br />
            <br />
            <br />
            <span>
              <BlankDots dots={data.ownerName} label="Chữ ký chủ sở hữu" />
            </span>
          </div>

          <div>
            <p className="ct01-date-line">
              Ngày ..... tháng ..... năm 20.....
            </p>
            <strong>Ý KIẾN CỦA CHA, MẸ HOẶC NGƯỜI GIÁM HỘ</strong>
            <em>(Nếu người kê khai là người chưa thành niên)</em>
            <br />
            <br />
            <br />
            <span>
              <BlankDots dots=".............................." label="Chữ ký cha mẹ hoặc giám hộ" />
            </span>
          </div>

          <div>
            <p className="ct01-date-line">
              Ngày {dd} tháng {mm} năm {yyyy}
            </p>
            <strong>NGƯỜI KÊ KHAI</strong>
            <em>(Ký, ghi rõ họ tên)</em>
            <br />
            <br />
            <br />
            <span>
              <strong contentEditable suppressContentEditableWarning>
                {data.fullName}
              </strong>
            </span>
          </div>
        </section>

        <footer className="ct01-footnote">
          <div>
            (1) Ghi tên cơ quan đăng ký cư trú (Công an xã, phường, thị trấn nơi đề nghị tạm trú).
          </div>
          <div>
            (2) Ghi rõ nội dung đề nghị: Đăng ký tạm trú, Gia hạn tạm trú hoặc Xóa đăng ký tạm trú. Các
            mục có dấu chấm có thể bấm gõ trực tiếp trước khi in hoặc để nguyên để điền tay.
          </div>
        </footer>
      </article>
    </div>
  );

  return createPortal(overlay, document.body);
}
