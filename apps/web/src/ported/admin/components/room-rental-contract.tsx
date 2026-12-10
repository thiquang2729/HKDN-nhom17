import { FileText, Printer, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { Button } from '@/components/ui/button';
import './room-rental-contract.css';

export type RentalContractRoom = {
  code: string;
  floor: string;
  roomType: string;
  areaSqm: string;
  capacity: string;
  rentAmountVnd: string;
  requiredDepositVnd: string;
  occupants: number;
  contractNumber?: string;
  propertyAddress?: string;
  tenants: { name: string; startsOn: string; endsOn: string }[];
};

function valueOrBlank(value: string, fallback = '........................................') {
  return value.trim() || fallback;
}

function currency(value: string) {
  const amount = Number(value);
  return Number.isFinite(amount) && value.trim() !== '' ? `${new Intl.NumberFormat('vi-VN').format(amount)} đồng` : '........................................ đồng';
}

export function RoomRentalContractLink({ onClick }: { onClick: () => void }) {
  return (
    <Button type="button" variant="outline" className="w-full" onClick={onClick}>
      <FileText data-icon="inline-start" aria-hidden="true" />
      Hợp đồng thuê nhà
    </Button>
  );
}

export function RoomRentalContractPreview({ room, onClose, readOnly = false }: { room: RentalContractRoom; onClose: () => void; readOnly?: boolean }) {
  const editable = (label: string) => (
    <span className="contract-editable" contentEditable={!readOnly} suppressContentEditableWarning aria-label={label} title={readOnly ? undefined : 'Bấm để sửa nội dung này'}>........................................</span>
  );
  const code = valueOrBlank(room.code, 'Chưa nhập mã phòng');
  const floor = valueOrBlank(room.floor, 'Chưa nhập tầng');
  const type = valueOrBlank(room.roomType, 'Chưa nhập loại phòng');
  const area = room.areaSqm.trim() ? `${room.areaSqm} m²` : '........................................ m²';
  const capacity = room.capacity.trim() ? `${room.capacity} người` : '........................................ người';
  const rent = currency(room.rentAmountVnd);
  const deposit = currency(room.requiredDepositVnd);
  const tenantRows = room.tenants.length
    ? room.tenants.map((tenant, index) => <li key={`${tenant.name}-${index}`}><strong>{tenant.name}</strong> — đăng ký thuê từ <strong>{new Intl.DateTimeFormat('vi-VN').format(new Date(`${tenant.startsOn.slice(0, 10)}T00:00:00`))}</strong> đến <strong>{new Intl.DateTimeFormat('vi-VN').format(new Date(`${tenant.endsOn.slice(0, 10)}T00:00:00`))}</strong>; CCCD/Hộ chiếu: {editable(`CCCD/Hộ chiếu người thuê ${tenant.name}`)}.</li>)
    : <li>{editable('Họ tên người thuê')} — CCCD/Hộ chiếu: {editable('CCCD/Hộ chiếu người thuê')}.</li>;

  const preview = <div className={readOnly ? "contract-preview-overlay resident-contract-preview" : "contract-preview-overlay"} role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="contract-preview-toolbar" role="toolbar" aria-label="Thao tác hợp đồng">
      <p><FileText className="h-4 w-4"/> Hợp đồng phòng {code}</p>
      <div className="flex items-center gap-2">
        <Button type="button" size="sm" onClick={() => window.print()}><Printer data-icon="inline-start" />In hợp đồng</Button>
        <Button type="button" variant="outline" size="sm" onClick={onClose} aria-label="Đóng bản xem"><X data-icon="inline-start" />Đóng</Button>
      </div>
    </div>

    <article className="rental-contract-page" contentEditable={!readOnly} suppressContentEditableWarning>
      <header className="contract-heading">
        <p className="contract-country">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</p>
        <p className="contract-motto">Độc lập - Tự do - Hạnh phúc</p>
        <p className="contract-rule">________________________</p>
        <h1>HỢP ĐỒNG THUÊ NHÀ Ở</h1>
        {room.contractNumber && <p>Số: {room.contractNumber}</p>}
      </header>

      <section className="contract-preamble">
        <p>Căn cứ Bộ luật Dân sự số 91/2015/QH13 ngày 24 tháng 11 năm 2015;</p>
        <p>Căn cứ Luật Nhà ở số 27/2023/QH15 ngày 27 tháng 11 năm 2023;</p>
        <p>Căn cứ Luật Cư trú số 68/2020/QH14 ngày 13 tháng 11 năm 2020 và các văn bản hướng dẫn thi hành;</p>
        <p>Căn cứ nhu cầu và sự tự nguyện thỏa thuận của các bên.</p>
        <p>Hôm nay, ngày {editable('Ngày lập hợp đồng')} tháng {editable('Tháng lập hợp đồng')} năm {editable('Năm lập hợp đồng')}, tại {room.propertyAddress || editable('Địa điểm lập hợp đồng')}, chúng tôi gồm:</p>
      </section>

      <section className="contract-section">
        <h2>I. BÊN CHO THUÊ NHÀ Ở (BÊN A)</h2>
        <p>- Tên tổ chức / Ông (Bà): {editable('Tên bên cho thuê')}</p>
        <p>- Người đại diện (nếu là tổ chức): {editable('Người đại diện')} · Chức vụ: {editable('Chức vụ')}</p>
        <p>- Số CCCD / Định danh cá nhân / MSDN: {editable('Giấy tờ bên cho thuê')} · Ngày cấp: {editable('Ngày cấp Bên A')} · Nơi cấp: {editable('Nơi cấp Bên A')}</p>
        <p>- Địa chỉ thường trú / trụ sở: {editable('Địa chỉ bên cho thuê')}</p>
        <p>- Điện thoại: {editable('Điện thoại bên cho thuê')} · Email: {editable('Email bên cho thuê')}</p>
        <h2>II. BÊN THUÊ NHÀ Ở (BÊN B)</h2>
        <p>- Danh sách người thuê phòng <strong>{code}</strong> ({room.occupants}/{room.capacity} người theo sức chứa; người đứng tên đầu tiên là đại diện ký hợp đồng và thanh toán):</p>
        <ol className="contract-tenant-list">{tenantRows}</ol>
        <p>- Ngày cấp CCCD: {editable('Ngày cấp Bên B')} · Nơi cấp: {editable('Nơi cấp Bên B')}</p>
        <p>- Địa chỉ thường trú: {editable('Địa chỉ thường trú bên thuê')}</p>
        <p>- Điện thoại liên hệ: {editable('Điện thoại bên thuê')} · Email: {editable('Email bên thuê')}</p>
        <p>Hai bên cùng thống nhất ký kết Hợp đồng thuê nhà ở với các điều khoản theo Điều 163 Luật Nhà ở 2023 như sau:</p>
      </section>

      <section className="contract-section">
        <h2>Điều 1. Đặc điểm nhà ở cho thuê và tài sản bàn giao</h2>
        <p>1. Địa chỉ nhà/tòa nhà: {room.propertyAddress || editable('Địa chỉ nhà hoặc tòa nhà')}.</p>
        <p>2. Phòng cho thuê: <strong>{code}</strong>, tầng <strong>{floor}</strong>, loại phòng: <strong>{type}</strong>.</p>
        <p>3. Diện tích sử dụng riêng: <strong>{area}</strong>; sức chứa tối đa: <strong>{capacity}</strong>.</p>
        <p>4. Hiện trạng, trang thiết bị bàn giao kèm theo: {editable('Hiện trạng và trang thiết bị bàn giao')}.</p>
        <p>5. Chỉ số đồng hồ bàn giao ban đầu — Điện: {editable('Chỉ số điện đầu')} kWh; Nước: {editable('Chỉ số nước đầu')} m³.</p>
        <p>6. Bên B xác nhận đã kiểm tra hiện trạng phòng, trang thiết bị và nhận bàn giao đúng thực tế.</p>
      </section>

      <section className="contract-section">
        <h2>Điều 2. Mục đích thuê và quy định ở ghép</h2>
        <p>1. Bên B thuê phòng <strong>{code}</strong> duy nhất vào mục đích để ở; không sử dụng vào mục đích kinh doanh trái phép hoặc vi phạm pháp luật.</p>
        <p>2. Số người cư trú tối đa là <strong>{capacity}</strong> (hiện ghi nhận <strong>{room.occupants}/{room.capacity} người</strong>). Trong thời hạn hợp đồng, việc thêm người ở ghép hoặc có thành viên rời đi phải nằm trong giới hạn sức chứa, được Bên A chấp thuận và thực hiện khai báo lưu trú/đăng ký tạm trú theo quy định.</p>
        <p>3. Bên B không được tự ý cho thuê lại, chuyển nhượng hợp đồng hoặc thay đổi kết cấu phòng khi chưa có sự đồng ý bằng văn bản của Bên A.</p>
      </section>

      <section className="contract-section">
        <h2>Điều 3. Thời hạn thuê, bàn giao và gia hạn</h2>
        <p>1. Thời hạn thuê của hợp đồng theo thông tin cư trú đã ghi nhận:</p>
        {room.tenants.length ? <ul className="contract-tenant-list">{room.tenants.map((tenant, index) => <li key={`${tenant.name}-${index}`}><strong>{tenant.name}</strong>: từ ngày <strong>{new Intl.DateTimeFormat('vi-VN').format(new Date(`${tenant.startsOn.slice(0, 10)}T00:00:00`))}</strong> đến ngày <strong>{new Intl.DateTimeFormat('vi-VN').format(new Date(`${tenant.endsOn.slice(0, 10)}T00:00:00`))}</strong>.</li>)}</ul> : <p>Từ ngày {editable('Ngày bắt đầu thuê')} đến ngày {editable('Ngày hết hạn thuê')}.</p>}
        <p>2. Thời điểm bàn giao phòng và chìa khóa: ngày {editable('Ngày bàn giao')}.</p>
        <p>3. Khi hết thời hạn thuê, nếu Bên B có nhu cầu tiếp tục thuê và Bên A đồng ý, hai bên lập phụ lục gia hạn hoặc ký hợp đồng mới trước ngày hết hạn ít nhất 15 ngày.</p>
      </section>

      <section className="contract-section">
        <h2>Điều 4. Giá thuê, tiền đặt cọc và phương thức thanh toán</h2>
        <p>1. <strong>Giá thuê phòng:</strong> <strong>{rent}/tháng</strong> (bằng chữ: {editable('Tiền thuê bằng chữ')}). Mức giá này áp dụng cố định cho toàn bộ phòng <strong>{code}</strong>, không tính nhân theo đầu người.</p>
        <p>2. <strong>Tiền đặt cọc (Điều 328 Bộ luật Dân sự 2015):</strong> <strong>{deposit}</strong> (bằng chữ: {editable('Tiền cọc bằng chữ')}), tính một lần cho cả phòng, không thu thêm cọc theo từng người ở ghép. Trường hợp một thành viên ở ghép rời phòng mà vẫn còn người thuê tiếp tục thực hiện hợp đồng, hợp đồng và khoản tiền cọc phòng vẫn được giữ nguyên cho đến khi thanh lý trả phòng.</p>
        <p>3. <strong>Chi phí dịch vụ:</strong> Tiền điện, nước, internet, vệ sinh, gửi xe và các dịch vụ sử dụng riêng khác do Bên B thanh toán theo chỉ số thực tế/biểu phí thỏa thuận: {editable('Đơn giá điện, nước và phí dịch vụ')}.</p>
        <p>4. <strong>Phương thức và kỳ thanh toán:</strong> Thanh toán bằng {editable('Tiền mặt / Chuyển khoản')} vào ngày {editable('Ngày thanh toán')} hằng tháng. Thông tin tài khoản nhận thanh toán: {editable('Số tài khoản / Ngân hàng / Chủ tài khoản')}.</p>
      </section>

      <section className="contract-section">
        <h2>Điều 5. Quyền và nghĩa vụ của Bên A (Bên cho thuê)</h2>
        <p>1. Bàn giao phòng và trang thiết bị đúng thời hạn, hiện trạng; bảo đảm quyền sử dụng nhà ở ổn định, hợp pháp cho Bên B trong suốt thời hạn thuê.</p>
        <p>2. Bảo trì, sửa chữa các hư hỏng kết cấu hoặc hệ thống kỹ thuật không do lỗi của Bên B; thông báo trước cho Bên B khi cần kiểm tra hoặc sửa chữa phòng (trừ trường hợp khẩn cấp về PCCC, điện, nước).</p>
        <p>3. Phối hợp, xác nhận và hướng dẫn Bên B thực hiện thông báo lưu trú, đăng ký tạm trú theo Luật Cư trú 2020.</p>
        <p>4. Được nhận đủ tiền thuê, tiền cọc và chi phí dịch vụ đúng hạn; yêu cầu Bên B chấp hành nội quy và bồi thường thiệt hại do lỗi của Bên B gây ra.</p>
        <p>5. Hoàn trả đầy đủ tiền đặt cọc còn lại cho Bên B sau khi đối chiếu công nợ, chi phí cuối kỳ và kiểm tra hiện trạng bàn giao phòng khi thanh lý hợp đồng.</p>
      </section>

      <section className="contract-section">
        <h2>Điều 6. Quyền và nghĩa vụ của Bên B (Bên thuê)</h2>
        <p>1. Nhận phòng đúng thỏa thuận; yêu cầu Bên A sửa chữa kịp thời các hư hỏng không do lỗi của Bên B.</p>
        <p>2. Thanh toán đầy đủ, đúng hạn tiền thuê phòng <strong>{rent}/tháng</strong> và các khoản chi phí dịch vụ theo Điều 4.</p>
        <p>3. Cung cấp trung thực giấy tờ tùy thân (CCCD/Định danh điện tử VNeID) cho Bên A để thực hiện khai báo lưu trú trong ngày đến ở và đăng ký tạm trú khi lưu trú từ 30 ngày trở lên theo Luật Cư trú 2020.</p>
        <p>4. Giữ gìn phòng và tài sản bàn giao; tuân thủ nghiêm quy định về an ninh trật tự, vệ sinh chung và <strong>phòng cháy chữa cháy (PCCC)</strong>; không tàng trữ chất cháy nổ, chất cấm.</p>
        <p>5. Bồi thường thiệt hại đối với tài sản bị hư hỏng, mất mát do lỗi của mình và bàn giao lại phòng đúng hiện trạng khi kết thúc hợp đồng.</p>
      </section>

      <section className="contract-section">
        <h2>Điều 7. Chấm dứt, đơn phương chấm dứt hợp đồng và xử lý tiền cọc</h2>
        <p>1. Hợp đồng chấm dứt khi hết thời hạn thuê mà không gia hạn, theo thỏa thuận bằng văn bản của hai bên, hoặc các trường hợp khác theo Điều 171 Luật Nhà ở 2023.</p>
        <p>2. <strong>Đơn phương chấm dứt hợp đồng (Điều 172 Luật Nhà ở 2023):</strong></p>
        <p>- Bên A có quyền đơn phương chấm dứt hợp đồng nếu Bên B không trả tiền thuê theo thỏa thuận từ 03 tháng trở lên không có lý do chính đáng; sử dụng phòng sai mục đích; tự ý cải tạo, đục phá kết cấu; cho thuê lại trái phép; hoặc vi phạm nghiêm trọng nội quy an ninh, PCCC dù đã được nhắc nhở bằng văn bản.</p>
        <p>- Bên B có quyền đơn phương chấm dứt hợp đồng nếu Bên A không sửa chữa hư hỏng nặng ảnh hưởng đến an toàn sử dụng; tăng giá thuê bất hợp lý hoặc không thông báo trước theo thỏa thuận.</p>
        <p>3. <strong>Thời hạn báo trước (Khoản 4 Điều 172 Luật Nhà ở 2023):</strong> Bên đơn phương chấm dứt hợp đồng phải thông báo bằng văn bản cho bên kia biết trước <strong>ít nhất 30 (ba mươi) ngày</strong>, trừ trường hợp hai bên có thỏa thuận khác: {editable('Thỏa thuận báo trước khác (nếu có)')}.</p>
        <p>4. <strong>Xử lý tiền cọc:</strong> Nếu Bên B chấm dứt hợp đồng trước hạn mà không báo trước đúng thời hạn hoặc vi phạm nghiêm trọng nghĩa vụ hợp đồng thì mất toàn bộ tiền cọc (trừ trường hợp lỗi do Bên A). Nếu Bên A đơn phương chấm dứt trái thỏa thuận thì phải hoàn trả tiền cọc và bồi thường cho Bên B theo thỏa thuận: {editable('Mức phạt / bồi thường vi phạm')}.</p>
      </section>

      <section className="contract-section">
        <h2>Điều 8. Giải quyết tranh chấp và hiệu lực hợp đồng</h2>
        <p>1. Mọi tranh chấp phát sinh được ưu tiên giải quyết bằng thương lượng, hòa giải. Trường hợp không thỏa thuận được, mỗi bên có quyền khởi kiện tại Tòa án nhân dân có thẩm quyền theo quy định pháp luật Việt Nam.</p>
        <p>2. Mọi sửa đổi, bổ sung (bao gồm danh sách người ở ghép, điều chỉnh dịch vụ, gia hạn) phải được lập thành phụ lục có xác nhận của hai bên và là bộ phận không tách rời hợp đồng.</p>
        <p>3. Hợp đồng có hiệu lực kể từ ngày {editable('Ngày hiệu lực hợp đồng')}, được lập thành <strong>02 (hai) bản</strong> có giá trị pháp lý như nhau, mỗi bên giữ <strong>01 (một) bản</strong>.</p>
      </section>

      <footer className="contract-signatures">
        <div><strong>BÊN CHO THUÊ (BÊN A)</strong><span>(Ký, ghi rõ họ tên)</span><br/><br/><br/><span>{editable('Họ tên bên cho thuê ký')}</span></div>
        <div><strong>BÊN THUÊ (BÊN B)</strong><span>(Ký, ghi rõ họ tên)</span><br/><br/><br/><span>{editable('Họ tên bên thuê ký')}</span></div>
      </footer>
      {readOnly && <p className="contract-footer-note">Bản mẫu từ thông tin hợp đồng hiện có; chưa thay thế hợp đồng đã ký.</p>}
    </article>
  </div>;
  return readOnly ? createPortal(preview, document.body) : preview;
}
