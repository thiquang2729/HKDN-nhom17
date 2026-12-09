import { FileText, Printer, X } from 'lucide-react';
import { createPortal } from 'react-dom';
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
  return <button type="button" onClick={onClick} className="contract-open-link"><FileText className="h-4 w-4" aria-hidden="true"/><span>Hợp đồng thuê nhà</span></button>;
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
      <div><button type="button" onClick={() => window.print()}><Printer className="h-4 w-4"/> In hợp đồng</button><button type="button" onClick={onClose} aria-label="Đóng bản xem"><X className="h-4 w-4"/> Đóng</button></div>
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
        <p>Căn cứ Bộ luật Dân sự ngày 24 tháng 11 năm 2015;</p>
        <p>Căn cứ Luật Kinh doanh bất động sản ngày 28 tháng 11 năm 2023;</p>
        <p>Căn cứ nhu cầu thuê và cho thuê nhà ở, cùng sự tự nguyện của các bên.</p>
        <p>Hai bên lập hợp đồng đối với phòng <strong>{code}</strong>, tầng <strong>{floor}</strong>, loại <strong>{type}</strong>, sức chứa tối đa <strong>{capacity}</strong>, gồm:</p>
      </section>

      <section className="contract-section">
        <h2>I. BÊN CHO THUÊ NHÀ Ở (BÊN A)</h2>
        <p>- Tên tổ chức, cá nhân: {editable('Tên bên cho thuê')}</p>
        <p>- Người đại diện: {editable('Người đại diện')} · Chức vụ: {editable('Chức vụ')}</p>
        <p>- CCCD/Hộ chiếu/Mã số doanh nghiệp: {editable('Giấy tờ bên cho thuê')}</p>
        <p>- Địa chỉ: {editable('Địa chỉ bên cho thuê')}</p>
        <p>- Điện thoại: {editable('Điện thoại bên cho thuê')} · Email: {editable('Email bên cho thuê')}</p>
        <h2>II. BÊN THUÊ NHÀ Ở (BÊN B)</h2>
        <p>- Người thuê phòng <strong>{code}</strong> ({room.occupants}/{room.capacity} người theo sức chứa):</p>
        <ol className="contract-tenant-list">{tenantRows}</ol>
        <p>- Địa chỉ cư trú: {editable('Địa chỉ bên thuê')}</p>
        <p>- Điện thoại liên hệ: {editable('Điện thoại bên thuê')} · Email: {editable('Email bên thuê')}</p>
        <p>Hai bên thống nhất ký hợp đồng thuê nhà ở với các điều khoản sau:</p>
      </section>

      <section className="contract-section">
        <h2>Điều 1. Thông tin nhà ở cho thuê</h2>
        <p>1. Loại nhà ở: <strong>{type}</strong>.</p>
        <p>2. Địa chỉ nhà/tòa nhà: {room.propertyAddress || editable('Địa chỉ nhà hoặc tòa nhà')}.</p>
        <p>3. Phòng thuê: <strong>{code}</strong>, tại tầng <strong>{floor}</strong>.</p>
        <p>4. Diện tích sử dụng: <strong>{area}</strong>; sức chứa tối đa: <strong>{capacity}</strong>.</p>
        <p>5. Hiện trạng, công năng và trang thiết bị bàn giao: {editable('Hiện trạng và trang thiết bị')}.</p>
        <p>6. Bên thuê xác nhận đã kiểm tra hiện trạng nhà ở và nhận bàn giao theo thỏa thuận của hai bên.</p>
      </section>

      <section className="contract-section">
        <h2>Điều 2. Giá thuê và tiền đặt cọc</h2>
        <p>1. Tiền thuê phòng <strong>{code}</strong> là <strong>{rent}/tháng</strong> (bằng chữ: {editable('Tiền thuê bằng chữ')}). Đây là mức tiền thuê cố định cho toàn bộ phòng, không nhân theo số người cùng thuê.</p>
        <p>2. Tiền đặt cọc là <strong>{deposit}</strong> (bằng chữ: {editable('Tiền cọc bằng chữ')}), thanh toán khi ký hợp đồng. Việc hoàn trả hoặc khấu trừ tiền cọc khi chấm dứt hợp đồng thực hiện theo thỏa thuận và nghĩa vụ còn lại của các bên.</p>
        <p>3. Tiền điện, nước, internet, phí dịch vụ và khoản sử dụng riêng do Bên B thanh toán theo mức sử dụng/thỏa thuận: {editable('Chi phí dịch vụ')}.</p>
      </section>

      <section className="contract-section">
        <h2>Điều 3. Phương thức và thời hạn thanh toán</h2>
        <p>1. Phương thức thanh toán: {editable('Phương thức thanh toán')} (tiền mặt/chuyển khoản).</p>
        <p>2. Tiền thuê được thanh toán vào ngày {editable('Ngày thanh toán')} hằng tháng, cho kỳ thuê từ {editable('Ngày bắt đầu kỳ thuê')} đến {editable('Ngày kết thúc kỳ thuê')}.</p>
        <p>3. Thông tin tài khoản hoặc thỏa thuận khác: {editable('Thông tin thanh toán')}.</p>
      </section>

      <section className="contract-section">
        <h2>Điều 4. Thời hạn thuê và bàn giao</h2>
        <p>1. Ngày đăng ký thuê và ngày hết hạn theo từng người thuê trong phòng:</p>
        {room.tenants.length ? <ul className="contract-tenant-list">{room.tenants.map((tenant, index) => <li key={`${tenant.name}-${index}`}><strong>{tenant.name}</strong>: ngày đăng ký <strong>{new Intl.DateTimeFormat('vi-VN').format(new Date(`${tenant.startsOn.slice(0, 10)}T00:00:00`))}</strong>; ngày hết hạn <strong>{new Intl.DateTimeFormat('vi-VN').format(new Date(`${tenant.endsOn.slice(0, 10)}T00:00:00`))}</strong>.</li>)}</ul> : <p>Chưa có người thuê được gán. Ngày đăng ký: {editable('Ngày đăng ký thuê')}; ngày hết hạn: {editable('Ngày hết hạn thuê')}.</p>}
        <p>2. Thời điểm bàn giao nhà: ngày {editable('Ngày bàn giao')}.</p>
        <p>3. Hồ sơ, chìa khóa và tài sản bàn giao kèm theo: {editable('Tài sản bàn giao')}.</p>
      </section>

      <section className="contract-section">
        <h2>Điều 5. Mục đích và quy định sử dụng</h2>
        <p>1. Những người có tên tại Điều II được cư trú tại phòng <strong>{code}</strong>. Sức chứa tối đa là <strong>{capacity}</strong>; hiện có <strong>{room.occupants}/{room.capacity} người</strong> được ghi nhận.</p>
        <p>2. Bên B giữ gìn tài sản, tuân thủ nội quy an ninh, vệ sinh, phòng cháy chữa cháy và quy định của nhà/tòa nhà.</p>
        <p>3. Không tự ý sửa chữa, cải tạo, cho thuê lại hoặc chuyển giao hợp đồng nếu chưa có sự đồng ý bằng văn bản của Bên A.</p>
        <p>4. Thỏa thuận bổ sung: {editable('Quy định sử dụng bổ sung')}.</p>
      </section>

      <section className="contract-section">
        <h2>Điều 6. Quyền và nghĩa vụ của Bên A</h2>
        <p>1. Bàn giao nhà ở đúng hiện trạng và thời hạn đã thỏa thuận; bảo đảm Bên B được sử dụng ổn định trong thời hạn thuê.</p>
        <p>2. Bảo trì, sửa chữa các hư hỏng không do lỗi của Bên B; thông báo trước khi cần kiểm tra hoặc sửa chữa nhà ở, trừ trường hợp khẩn cấp.</p>
        <p>3. Nhận đủ tiền thuê và các khoản phải trả; yêu cầu Bên B sử dụng, bảo quản nhà đúng thỏa thuận.</p>
        <p>4. Thực hiện các quyền, nghĩa vụ khác theo hợp đồng và quy định pháp luật.</p>
      </section>

      <section className="contract-section">
        <h2>Điều 7. Quyền và nghĩa vụ của Bên B</h2>
        <p>1. Nhận nhà đúng thỏa thuận; yêu cầu Bên A sửa chữa hư hỏng không do lỗi của mình gây ra.</p>
        <p>2. Thanh toán đầy đủ, đúng hạn tiền thuê <strong>{rent}/tháng</strong> và các chi phí đã thỏa thuận.</p>
        <p>3. Sử dụng nhà đúng mục đích, giữ gìn tài sản; bồi thường thiệt hại do lỗi của mình gây ra và trả nhà khi hợp đồng kết thúc.</p>
        <p>4. Không tự ý thay đổi kết cấu, cho thuê lại hoặc chuyển nhượng hợp đồng khi chưa được Bên A chấp thuận bằng văn bản.</p>
      </section>

      <section className="contract-section">
        <h2>Điều 8. Trách nhiệm do vi phạm hợp đồng</h2>
        <p>Bên vi phạm nghĩa vụ phải khắc phục vi phạm và bồi thường thiệt hại thực tế do lỗi của mình gây ra. Trường hợp bất khả kháng, các bên thông báo cho nhau và cùng thỏa thuận phương án xử lý.</p>
        <p>Thỏa thuận cụ thể về vi phạm: {editable('Trách nhiệm khi vi phạm')}.</p>
      </section>

      <section className="contract-section">
        <h2>Điều 9. Phạt vi phạm</h2>
        <p>Mức phạt và cách xử lý khi vi phạm: {editable('Mức phạt vi phạm')}.</p>
      </section>

      <section className="contract-section">
        <h2>Điều 10. Chấm dứt hợp đồng và xử lý tiền cọc</h2>
        <p>1. Hợp đồng chấm dứt khi hết thời hạn, theo thỏa thuận bằng văn bản, hoặc theo trường hợp chấm dứt được pháp luật quy định.</p>
        <p>2. Khi chấm dứt, Bên B bàn giao lại nhà và tài sản; hai bên đối chiếu công nợ, chi phí và khoản thiệt hại (nếu có) trước khi hoàn trả tiền cọc còn lại.</p>
        <p>3. Thời hạn báo trước và thỏa thuận khác: {editable('Thỏa thuận chấm dứt')}.</p>
      </section>

      <section className="contract-section">
        <h2>Điều 11. Giải quyết tranh chấp</h2>
        <p>Tranh chấp phát sinh được ưu tiên giải quyết thông qua thương lượng. Nếu không đạt được thỏa thuận, mỗi bên có quyền yêu cầu cơ quan có thẩm quyền giải quyết theo quy định pháp luật.</p>
      </section>

      <section className="contract-section">
        <h2>Điều 12. Hiệu lực hợp đồng</h2>
        <p>1. Hợp đồng có hiệu lực từ ngày {editable('Ngày hợp đồng có hiệu lực')}.</p>
        <p>2. Hợp đồng được lập thành {editable('Số bản hợp đồng')} bản có giá trị như nhau; mỗi bên giữ {editable('Số bản mỗi bên giữ')} bản.</p>
        <p>3. Phụ lục, biên bản bàn giao và văn bản sửa đổi có chữ ký của hai bên là bộ phận không tách rời hợp đồng.</p>
        <p>4. Hai bên xác nhận đã đọc, hiểu và tự nguyện ký kết hợp đồng này.</p>
      </section>

      <footer className="contract-signatures">
        <div><strong>BÊN THUÊ (BÊN B)</strong><span>(Ký, ghi rõ họ tên)</span><br/><br/><br/><span>{editable('Họ tên bên thuê ký')}</span></div>
        <div><strong>BÊN CHO THUÊ (BÊN A)</strong><span>(Ký, ghi rõ họ tên)</span><br/><br/><br/><span>{editable('Họ tên bên cho thuê ký')}</span></div>
      </footer>
      {readOnly && <p className="contract-footer-note">Bản mẫu từ thông tin hợp đồng hiện có; chưa thay thế hợp đồng đã ký.</p>}
    </article>
  </div>;
  return readOnly ? createPortal(preview, document.body) : preview;
}
