export default function ResidentInvoicesPage() {
  return (
    <div className="space-y-4">
      <div className="bg-white border border-border p-4 rounded-sm">
        <div className="flex items-center justify-between text-xs text-muted mb-2">
          <span>Kỳ 09/2026</span>
          <span className="text-status-warning font-medium">Chờ thanh toán</span>
        </div>
        <div className="text-2xl font-semibold text-charcoal">3.450.000 ₫</div>
        <div className="text-xs text-muted mt-1">Hạn thanh toán: 05/10/2026</div>

        <div className="mt-4 pt-4 border-t border-border space-y-1.5 text-xs text-muted">
          <div className="flex justify-between">
            <span>Tiền phòng</span>
            <span className="text-charcoal font-medium">3.000.000 ₫</span>
          </div>
          <div className="flex justify-between">
            <span>Tiền điện (85 kWh)</span>
            <span className="text-charcoal font-medium">255.000 ₫</span>
          </div>
          <div className="flex justify-between">
            <span>Dịch vụ chung</span>
            <span className="text-charcoal font-medium">195.000 ₫</span>
          </div>
        </div>

        <button className="mt-5 w-full py-2.5 px-4 text-xs font-medium bg-navy text-white hover:bg-navy-light transition-colors rounded-sm">
          Thanh toán nhanh bằng VietQR
        </button>
      </div>
    </div>
  );
}
