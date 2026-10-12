'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Zap,
  Droplet,
  AlertTriangle,
  Radio,
  Plus,
  Edit3,
  Camera,
  Layers,
  Search,
  Filter,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import {
  energyStore,
  type MeterItem,
  type EnergyAlertItem,
  type UtilityType,
  type MeterStatus,
} from '@/lib/energy-data';
import { MetricCard } from '@/components/energy/MetricCard';
import { MeterStatusBadge } from '@/components/energy/MeterStatusBadge';
import { SideDrawer } from '@/components/energy/SideDrawer';
import { AcknowledgeModal } from '@/components/energy/AcknowledgeModal';
import { CreateMeterModal } from '@/components/energy/CreateMeterModal';

export default function EnergyDashboardPage() {
  const [meters, setMeters] = useState<MeterItem[]>([]);
  const [alerts, setAlerts] = useState<EnergyAlertItem[]>([]);
  const [selectedMeterCode, setSelectedMeterCode] = useState<string>('MTR-E-402');
  const [selectedAlertForAck, setSelectedAlertForAck] = useState<EnergyAlertItem | null>(null);
  const [isAckModalOpen, setIsAckModalOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // Filters
  const [statusFilter, setStatusFilter] = useState<'all' | 'overload' | 'offline' | 'active'>('all');
  const [floorFilter, setFloorFilter] = useState<string>('all');
  const [utilityFilter, setUtilityFilter] = useState<'all' | 'electricity' | 'water'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Pagination
  const [page, setPage] = useState<number>(1);
  const pageSize = 6;

  // Realtime subscription
  useEffect(() => {
    const updateState = () => {
      setMeters(energyStore.getMeters());
      setAlerts(energyStore.getAlerts());
    };
    updateState();
    const unsubscribe = energyStore.subscribe(updateState);
    return () => unsubscribe();
  }, []);

  // Filtered meters
  const filteredMeters = useMemo(() => {
    return meters.filter((m) => {
      if (statusFilter !== 'all' && m.status !== statusFilter) return false;
      if (floorFilter !== 'all' && m.floor !== floorFilter) return false;
      if (utilityFilter !== 'all' && m.utilityType !== utilityFilter) return false;
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchCode = m.code.toLowerCase().includes(query);
        const matchRoom = m.roomCode.toLowerCase().includes(query);
        const matchResident = m.residentName.toLowerCase().includes(query);
        if (!matchCode && !matchRoom && !matchResident) return false;
      }
      return true;
    });
  }, [meters, statusFilter, floorFilter, utilityFilter, searchQuery]);

  const totalPages = Math.ceil(filteredMeters.length / pageSize) || 1;
  const paginatedMeters = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredMeters.slice(start, start + pageSize);
  }, [filteredMeters, page, pageSize]);

  const selectedMeter = useMemo(() => {
    return meters.find((m) => m.code === selectedMeterCode || m.id === selectedMeterCode) || null;
  }, [meters, selectedMeterCode]);

  // Selected meter readings
  const selectedMeterReadings = useMemo(() => {
    if (!selectedMeter) return [];
    return energyStore.getReadings(selectedMeter.id);
  }, [selectedMeter]);

  // Metrics
  const activeAlertsCount = alerts.filter((a) => a.status === 'opened').length;
  const offlineMetersCount = meters.filter((m) => m.status === 'offline').length;
  const totalPowerKw = (
    meters
      .filter((m) => m.utilityType === 'electricity')
      .reduce((sum, m) => sum + m.currentPowerW, 0) / 1000
  ).toFixed(1);

  // Critical overload alert for banner
  const criticalOverloadAlert = alerts.find((a) => a.status === 'opened' && a.type === 'overload');

  const handleOpenAckModal = (alert: EnergyAlertItem) => {
    setSelectedAlertForAck(alert);
    setIsAckModalOpen(true);
  };

  const handleConfirmAck = (alertId: string, note: string) => {
    energyStore.acknowledgeAlert(alertId, note);
  };

  return (
    <div className="space-y-5">
      {/* Top Breadcrumb & Page Header */}
      <div>
        <div className="text-xs text-muted mb-1 flex items-center gap-1.5">
          <Link href="/energy" className="hover:text-navy transition-colors">
            Năng lượng
          </Link>
          <span>/</span>
          <span className="text-charcoal font-medium">Giám sát công tơ &amp; Cảnh báo</span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
          <div>
            <h1 className="text-xl font-semibold text-charcoal tracking-tight">
              Giám sát &amp; Quản lý Công tơ
            </h1>
            <p className="text-xs text-muted mt-0.5">
              Theo dõi phụ tải thời gian thực, cảnh báo quá tải và quản lý chỉ số điện nước theo phòng
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/energy/readings"
              className="px-3 py-1.5 text-xs border border-border bg-white text-charcoal hover:bg-paper rounded-sm transition-colors flex items-center gap-1.5"
            >
              <Edit3 className="w-3.5 h-3.5 text-muted" />
              <span>Nhập chỉ số tay</span>
            </Link>

            <Link
              href="/energy/snapshots"
              className="px-3 py-1.5 text-xs border border-border bg-white text-charcoal hover:bg-paper rounded-sm transition-colors flex items-center gap-1.5"
            >
              <Layers className="w-3.5 h-3.5 text-muted" />
              <span>Lịch sử Snapshot</span>
            </Link>

            <Link
              href="/energy/alerts"
              className="px-3 py-1.5 text-xs border border-border bg-white text-charcoal hover:bg-paper rounded-sm transition-colors flex items-center gap-1.5 relative"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-status-warning" />
              <span>Cảnh báo</span>
              {activeAlertsCount > 0 && (
                <span className="w-2 h-2 rounded-full bg-status-danger absolute top-1 right-1" />
              )}
            </Link>

            <button
              type="button"
              onClick={() => setIsCreateModalOpen(true)}
              className="px-3.5 py-1.5 text-xs font-medium bg-navy text-white hover:bg-navy-dark rounded-sm transition-colors flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Đăng ký công tơ</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3 Metric Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <MetricCard
          label="Cảnh báo chưa xử lý"
          value={activeAlertsCount < 10 ? `0${activeAlertsCount}` : activeAlertsCount}
          badge={activeAlertsCount > 0 ? 'Cần kiểm tra ngay' : 'Bình thường'}
          badgeColor="text-status-danger"
          icon={AlertTriangle}
          subtext="Bao gồm sự cố quá tải và mất tín hiệu"
        />

        <MetricCard
          label="Công suất tổng tòa nhà"
          value={`${totalPowerKw} kW`}
          badge="Live WebSocket"
          badgeColor="text-status-success"
          icon={Radio}
          subtext="Phụ tải tức thời toàn bộ các căn hộ"
        />

        <MetricCard
          label="Công tơ ngoại tuyến"
          value={`${offlineMetersCount} / ${meters.length}`}
          badge={offlineMetersCount > 0 ? 'Cần đọc số tay' : 'Đầy đủ'}
          badgeColor={offlineMetersCount > 0 ? 'text-status-warning' : 'text-status-success'}
          icon={Zap}
          subtext="Công tơ chưa gửi tín hiệu trong 15 phút qua"
        />
      </div>

      {/* Alert Banner (Overload incident) */}
      {criticalOverloadAlert && (
        <div className="p-3 bg-white border border-status-danger/40 rounded-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-full bg-status-danger/10 text-status-danger flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-semibold text-status-danger">
                Phát hiện quá tải công suất tại phòng {criticalOverloadAlert.roomCode} ({criticalOverloadAlert.meterCode})
              </div>
              <div className="text-[11px] text-muted">
                Công suất đo được: <strong className="text-charcoal">{criticalOverloadAlert.valueDetected}</strong> (Ngưỡng an toàn: {criticalOverloadAlert.threshold}) · Thời gian phát hiện: {criticalOverloadAlert.openedAt}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleOpenAckModal(criticalOverloadAlert)}
              className="px-3 py-1.5 text-xs font-medium bg-navy text-white hover:bg-navy-dark rounded-sm transition-colors flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Xác nhận xử lý (Acknowledge)</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedMeterCode(criticalOverloadAlert.meterCode)}
              className="px-3 py-1.5 text-xs border border-border text-charcoal hover:bg-paper rounded-sm transition-colors"
            >
              Xem vị trí
            </button>
          </div>
        </div>
      )}

      {/* Filters Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 p-3 bg-white border border-border rounded-sm">
        {/* Filter Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto text-xs">
          <button
            type="button"
            onClick={() => { setStatusFilter('all'); setPage(1); }}
            className={`px-3 py-1.5 rounded-sm transition-colors font-medium ${
              statusFilter === 'all'
                ? 'bg-navy text-white'
                : 'text-muted hover:text-charcoal hover:bg-paper'
            }`}
          >
            Tất cả ({meters.length})
          </button>
          <button
            type="button"
            onClick={() => { setStatusFilter('overload'); setPage(1); }}
            className={`px-3 py-1.5 rounded-sm transition-colors font-medium ${
              statusFilter === 'overload'
                ? 'bg-navy text-white'
                : 'text-muted hover:text-charcoal hover:bg-paper'
            }`}
          >
            Quá tải ({meters.filter((m) => m.status === 'overload').length})
          </button>
          <button
            type="button"
            onClick={() => { setStatusFilter('offline'); setPage(1); }}
            className={`px-3 py-1.5 rounded-sm transition-colors font-medium ${
              statusFilter === 'offline'
                ? 'bg-navy text-white'
                : 'text-muted hover:text-charcoal hover:bg-paper'
            }`}
          >
            Mất kết nối ({meters.filter((m) => m.status === 'offline').length})
          </button>
          <button
            type="button"
            onClick={() => { setStatusFilter('active'); setPage(1); }}
            className={`px-3 py-1.5 rounded-sm transition-colors font-medium ${
              statusFilter === 'active'
                ? 'bg-navy text-white'
                : 'text-muted hover:text-charcoal hover:bg-paper'
            }`}
          >
            Hoạt động ({meters.filter((m) => m.status === 'active').length})
          </button>
        </div>

        {/* Dropdowns and Search */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          <select
            value={floorFilter}
            onChange={(e) => { setFloorFilter(e.target.value); setPage(1); }}
            className="text-xs border border-border rounded-sm px-2.5 py-1.5 bg-white text-charcoal focus:outline-none focus:border-navy"
          >
            <option value="all">Tất cả các tầng</option>
            <option value="Tầng 1">Tầng 1</option>
            <option value="Tầng 2">Tầng 2</option>
            <option value="Tầng 3">Tầng 3</option>
            <option value="Tầng 4">Tầng 4</option>
          </select>

          <select
            value={utilityFilter}
            onChange={(e) => { setUtilityFilter(e.target.value as any); setPage(1); }}
            className="text-xs border border-border rounded-sm px-2.5 py-1.5 bg-white text-charcoal focus:outline-none focus:border-navy"
          >
            <option value="all">Tất cả tiện ích</option>
            <option value="electricity">Điện (kWh)</option>
            <option value="water">Nước (m³)</option>
          </select>

          <div className="relative flex-1 sm:w-60">
            <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
              placeholder="Tìm mã phòng, công tơ..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-border rounded-sm text-charcoal placeholder-muted focus:outline-none focus:border-navy"
            />
          </div>
        </div>
      </div>

      {/* Main Split Layout: Data Table (Left) + Side Drawer (Right) */}
      <div className="flex flex-col lg:flex-row items-start gap-4 w-full">
        {/* Left: Data Table */}
        <div className="w-full lg:w-[68%] bg-white border border-border rounded-sm overflow-hidden flex flex-col shadow-sm">
          <div className="overflow-x-auto w-full">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-paper border-b border-border text-muted font-medium uppercase tracking-wider text-[11px]">
                  <th className="py-2.5 px-3.5 font-medium">Mã công tơ</th>
                  <th className="py-2.5 px-3.5 font-medium">Phòng</th>
                  <th className="py-2.5 px-3.5 font-medium">Loại tiện ích</th>
                  <th className="py-2.5 px-3.5 font-medium">Trạng thái IoT</th>
                  <th className="py-2.5 px-3.5 font-medium text-right">Chỉ số mới nhất</th>
                  <th className="py-2.5 px-3.5 font-medium text-right">Công suất tải</th>
                  <th className="py-2.5 px-3.5 font-medium">Lần cuối nhận tin</th>
                  <th className="py-2.5 px-3.5 font-medium text-center">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-charcoal">
                {paginatedMeters.length > 0 ? (
                  paginatedMeters.map((meter) => {
                    const isSelected = selectedMeterCode === meter.code || selectedMeterCode === meter.id;
                    const isOverload = meter.status === 'overload';
                    return (
                      <tr
                        key={meter.id}
                        onClick={() => setSelectedMeterCode(meter.code)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-paper font-medium'
                            : 'hover:bg-paper/60'
                        }`}
                      >
                        <td className="py-3 px-3.5 font-semibold text-navy">
                          {meter.code}
                        </td>
                        <td className="py-3 px-3.5">
                          {meter.roomCode} <span className="text-muted font-normal">({meter.floor})</span>
                        </td>
                        <td className="py-3 px-3.5 text-muted">
                          <span className="flex items-center gap-1.5">
                            {meter.utilityType === 'electricity' ? (
                              <Zap className="w-3.5 h-3.5 text-status-warning" />
                            ) : (
                              <Droplet className="w-3.5 h-3.5 text-navy" />
                            )}
                            <span>{meter.utilityType === 'electricity' ? 'Điện (kWh)' : 'Nước (m³)'}</span>
                          </span>
                        </td>
                        <td className="py-3 px-3.5">
                          <MeterStatusBadge status={meter.status} />
                        </td>
                        <td className="py-3 px-3.5 text-right tabular-nums">
                          {meter.lastReadingValue.toLocaleString('vi-VN', {
                            minimumFractionDigits: 1,
                            maximumFractionDigits: 1,
                          })}{' '}
                          {meter.lastReadingUnit}
                        </td>
                        <td
                          className={`py-3 px-3.5 text-right tabular-nums font-semibold ${
                            isOverload ? 'text-status-danger' : 'text-charcoal'
                          }`}
                        >
                          {meter.currentPowerW > 0 ? `${meter.currentPowerW.toLocaleString('vi-VN')} W` : '--'}
                        </td>
                        <td className="py-3 px-3.5 text-muted text-[11px]">
                          {meter.lastSeenAt}
                        </td>
                        <td className="py-3 px-3.5 text-center">
                          {isSelected ? (
                            <span className="inline-block px-2 py-0.5 rounded text-[10px] font-medium bg-navy text-white">
                              Đang mở
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedMeterCode(meter.code);
                              }}
                              className="text-muted hover:text-navy underline text-[11px]"
                            >
                              Xem
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-muted">
                      Không tìm thấy công tơ nào phù hợp với bộ lọc.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Cursor / Page Navigation */}
          <div className="p-3 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-2 bg-white text-xs text-muted">
            <div>
              Hiển thị <strong>{filteredMeters.length > 0 ? (page - 1) * pageSize + 1 : 0}</strong> -{' '}
              <strong>{Math.min(page * pageSize, filteredMeters.length)}</strong> trên{' '}
              <strong>{filteredMeters.length}</strong> công tơ
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="h-7 px-2.5 rounded-sm border border-border disabled:opacity-40 hover:bg-paper transition-colors"
              >
                Trước
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPage(p)}
                  className={`h-7 w-7 rounded-sm text-xs font-medium transition-colors ${
                    p === page
                      ? 'bg-navy text-white'
                      : 'border border-border text-charcoal hover:bg-paper'
                  }`}
                >
                  {p}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="h-7 px-2.5 rounded-sm border border-border disabled:opacity-40 hover:bg-paper transition-colors"
              >
                Sau
              </button>
            </div>
          </div>
        </div>

        {/* Right: Side Drawer (Detail Panel) */}
        <SideDrawer
          meter={selectedMeter}
          readings={selectedMeterReadings}
          onClose={() => setSelectedMeterCode('')}
          onAcknowledgeAlert={(meter) => {
            const alert = alerts.find((a) => a.meterId === meter.id || a.meterCode === meter.code);
            if (alert) handleOpenAckModal(alert);
          }}
        />
      </div>

      {/* Modals */}
      <AcknowledgeModal
        isOpen={isAckModalOpen}
        alert={selectedAlertForAck}
        onClose={() => setIsAckModalOpen(false)}
        onConfirm={handleConfirmAck}
      />

      <CreateMeterModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={() => {}}
      />
    </div>
  );
}
