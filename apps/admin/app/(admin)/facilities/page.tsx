export default function FacilitiesPage() {
  return (
    <div>
      <div className="flex items-center justify-between pb-4 border-b border-border mb-6">
        <div>
          <h1 className="text-lg font-semibold text-charcoal">Danh sách cơ sở</h1>
          <p className="text-xs text-muted mt-0.5">Quản lý các tòa nhà và thiết lập vận hành</p>
        </div>
        <button className="px-3.5 py-1.5 text-xs font-medium bg-navy text-white rounded-sm hover:bg-navy-light transition-colors">
          + Thêm cơ sở
        </button>
      </div>

      <div className="bg-white border border-border rounded-sm overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-paper border-b border-border text-muted font-medium">
            <tr>
              <th className="py-2.5 px-4">Mã</th>
              <th className="py-2.5 px-4">Tên cơ sở</th>
              <th className="py-2.5 px-4">Địa chỉ</th>
              <th className="py-2.5 px-4">Múi giờ</th>
              <th className="py-2.5 px-4">Trạng thái</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-charcoal">
            <tr>
              <td className="py-3 px-4 font-mono">FAC-01</td>
              <td className="py-3 px-4 font-medium">HKDN Sunrise Building</td>
              <td className="py-3 px-4 text-muted">123 Nguyễn Thị Minh Khai, Q.1, TP.HCM</td>
              <td className="py-3 px-4">Asia/Ho_Chi_Minh</td>
              <td className="py-3 px-4">
                <span className="inline-flex items-center gap-1.5 text-status-success">
                  <span className="w-1.5 h-1.5 rounded-full bg-status-success" />
                  Hoạt động
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
