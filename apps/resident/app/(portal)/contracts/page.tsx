export default function ResidentContractsPage() {
  return (
    <div className="space-y-4">
      <div className="bg-white border border-border p-4 rounded-sm">
        <div className="flex items-center justify-between text-xs text-muted mb-2">
          <span>Hợp đồng thuê #HD-2026-001</span>
          <span className="text-status-success font-medium">Đang hiệu lực</span>
        </div>
        <div className="text-sm font-semibold text-charcoal">Phòng P201 — Sunrise Building</div>
        <div className="text-xs text-muted mt-1">Thời hạn: 01/01/2026 – 31/12/2026</div>

        <div className="mt-4 pt-4 border-t border-border space-y-1.5 text-xs text-muted">
          <div className="flex justify-between">
            <span>Tiền thuê hàng tháng</span>
            <span className="text-charcoal font-medium">3.000.000 ₫</span>
          </div>
          <div className="flex justify-between">
            <span>Tiền cọc giữ chỗ</span>
            <span className="text-charcoal font-medium">3.000.000 ₫</span>
          </div>
          <div className="flex justify-between">
            <span>Người đứng tên</span>
            <span className="text-charcoal font-medium">Nguyễn Văn A</span>
          </div>
        </div>
      </div>
    </div>
  );
}
