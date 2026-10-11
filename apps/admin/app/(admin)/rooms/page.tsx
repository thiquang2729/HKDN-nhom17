export default function RoomMatrixPage() {
  const rooms = [
    { code: 'P101', floor: 'Tầng 1', status: 'occupied', label: 'Đang ở' },
    { code: 'P102', floor: 'Tầng 1', status: 'vacant', label: 'Trống' },
    { code: 'P103', floor: 'Tầng 1', status: 'reserved', label: 'Đã cọc' },
    { code: 'P201', floor: 'Tầng 2', status: 'occupied', label: 'Đang ở' },
    { code: 'P202', floor: 'Tầng 2', status: 'expiring', label: 'Sắp hết hạn' },
    { code: 'P203', floor: 'Tầng 2', status: 'maintenance', label: 'Bảo trì' },
  ];

  return (
    <div>
      <div className="flex items-center justify-between pb-4 border-b border-border mb-6">
        <div>
          <h1 className="text-lg font-semibold text-charcoal">Ma trận phòng</h1>
          <p className="text-xs text-muted mt-0.5">Theo dõi trực quan tình trạng phòng theo thời gian thực</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted">Lọc theo tầng:</span>
          <select className="text-xs border border-border rounded-sm px-2 py-1 bg-white">
            <option>Tất cả các tầng</option>
            <option>Tầng 1</option>
            <option>Tầng 2</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
        {rooms.map((room) => (
          <div
            key={room.code}
            className="p-3 bg-white border border-border rounded-sm hover:border-navy transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-semibold text-charcoal">{room.code}</span>
              <span className="text-[10px] text-muted">{room.floor}</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-muted">
              <span
                className={`w-2 h-2 rounded-full ${
                  room.status === 'occupied'
                    ? 'bg-status-success'
                    : room.status === 'vacant'
                    ? 'bg-muted'
                    : room.status === 'reserved'
                    ? 'bg-status-warning'
                    : room.status === 'expiring'
                    ? 'bg-status-warning'
                    : 'bg-status-danger'
                }`}
              />
              <span className="text-[11px]">{room.label}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
