'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Radio,
  CheckCircle2,
  Clock,
  ArrowLeft,
  Search,
  Filter,
  Check,
} from 'lucide-react';
import { energyStore, type EnergyAlertItem } from '@/lib/energy-data';
import { AcknowledgeModal } from '@/components/energy/AcknowledgeModal';

export default function EnergyAlertsPage() {
  const [alerts, setAlerts] = useState<EnergyAlertItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<'all' | 'opened' | 'acknowledged'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'overload' | 'offline'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAlertForAck, setSelectedAlertForAck] = useState<EnergyAlertItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    const update = () => setAlerts(energyStore.getAlerts());
    update();
    const unsubscribe = energyStore.subscribe(update);
    return () => unsubscribe();
  }, []);

  const filteredAlerts = useMemo(() => {
    return alerts.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (typeFilter !== 'all' && a.type !== typeFilter) return false;
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchRoom = a.roomCode.toLowerCase().includes(query);
        const matchMeter = a.meterCode.toLowerCase().includes(query);
        if (!matchRoom && !matchMeter) return false;
      }
      return true;
    });
  }, [alerts, statusFilter, typeFilter, searchQuery]);

  const openedCount = alerts.filter((a) => a.status === 'opened').length;

  const handleOpenAck = (alert: EnergyAlertItem) => {
    setSelectedAlertForAck(alert);
    setIsModalOpen(true);
  };

  const handleConfirmAck = (alertId: string, note: string) => {
    energyStore.acknowledgeAlert(alertId, note);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <div className="text-xs text-muted mb-1 flex items-center gap-1.5">
          <Link href="/energy" className="hover:text-navy transition-colors">
            Năng lượng
          </Link>
          <span>/</span>
          <span className="text-charcoal font-medium">Cảnh báo sự cố</span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
          <div className="flex items-center gap-3">
            <Link
              href="/energy"
              className="p-1.5 rounded-sm border border-border hover:bg-paper transition-colors text-charcoal"
              title="Quay lại danh sách"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <h1 className="text-xl font-semibold text-charcoal tracking-tight">
                Cảnh báo Năng lượng &amp; Thiết bị
              </h1>
              <p className="text-xs text-muted mt-0.5">
                Giám sát quá tải công suất và công tơ mất kết nối theo thời gian thực
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Filter and Tabs Bar */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 p-3 bg-white border border-border rounded-sm">
        <div className="flex items-center gap-1 text-xs">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`px-3 py-1.5 rounded-sm transition-colors font-medium ${
              statusFilter === 'all'
                ? 'bg-navy text-white'
                : 'text-muted hover:text-charcoal hover:bg-paper'
            }`}
          >
            Tất cả ({alerts.length})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('opened')}
            className={`px-3 py-1.5 rounded-sm transition-colors font-medium flex items-center gap-1.5 ${
              statusFilter === 'opened'
                ? 'bg-navy text-white'
                : 'text-muted hover:text-charcoal hover:bg-paper'
            }`}
          >
            <span>Chưa xử lý</span>
            {openedCount > 0 && (
              <span className={`px-1.5 py-0.2 rounded text-[10px] ${statusFilter === 'opened' ? 'bg-white text-navy' : 'bg-status-danger text-white'}`}>
                {openedCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter('acknowledged')}
            className={`px-3 py-1.5 rounded-sm transition-colors font-medium ${
              statusFilter === 'acknowledged'
                ? 'bg-navy text-white'
                : 'text-muted hover:text-charcoal hover:bg-paper'
            }`}
          >
            Đã xác nhận ({alerts.filter((a) => a.status === 'acknowledged').length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as any)}
            className="text-xs border border-border rounded-sm px-2.5 py-1.5 bg-white text-charcoal focus:outline-none focus:border-navy"
          >
            <option value="all">Tất cả loại cảnh báo</option>
            <option value="overload">Quá tải công suất</option>
            <option value="offline">Mất kết nối thiết bị</option>
          </select>

          <div className="relative w-48 sm:w-60">
            <Search className="w-3.5 h-3.5 text-muted absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo phòng, công tơ..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-border rounded-sm text-charcoal placeholder-muted focus:outline-none focus:border-navy"
            />
          </div>
        </div>
      </div>

      {/* Alerts Table */}
      <div className="bg-white border border-border rounded-sm overflow-hidden shadow-sm">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-paper border-b border-border text-muted font-medium uppercase text-[11px]">
              <th className="py-2.5 px-4 font-medium">Mức độ</th>
              <th className="py-2.5 px-4 font-medium">Loại sự cố</th>
              <th className="py-2.5 px-4 font-medium">Phòng &amp; Công tơ</th>
              <th className="py-2.5 px-4 font-medium">Giá trị đo / Ngưỡng</th>
              <th className="py-2.5 px-4 font-medium">Thời điểm phát hiện</th>
              <th className="py-2.5 px-4 font-medium">Trạng thái</th>
              <th className="py-2.5 px-4 font-medium text-center">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-charcoal">
            {filteredAlerts.length > 0 ? (
              filteredAlerts.map((alert) => {
                const isOpened = alert.status === 'opened';
                return (
                  <tr key={alert.id} className="hover:bg-paper/40 transition-colors">
                    <td className="py-3 px-4">
                      {alert.severity === 'critical' ? (
                        <span className="inline-flex items-center gap-1 text-status-danger font-medium">
                          <span className="w-2 h-2 rounded-full bg-status-danger" />
                          Khẩn cấp
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-status-warning font-medium">
                          <span className="w-2 h-2 rounded-full bg-status-warning" />
                          Cảnh báo
                        </span>
                      )}
                    </td>

                    <td className="py-3 px-4 font-medium">
                      {alert.type === 'overload' ? 'Quá tải công suất (Overload)' : 'Mất tín hiệu (Offline)'}
                    </td>

                    <td className="py-3 px-4">
                      <Link
                        href={`/energy/${alert.meterId}`}
                        className="font-medium text-navy hover:underline"
                      >
                        {alert.roomCode}
                      </Link>{' '}
                      <span className="text-muted text-[11px]">({alert.meterCode})</span>
                    </td>

                    <td className="py-3 px-4">
                      <span className="font-semibold text-status-danger tabular-nums">
                        {alert.valueDetected}
                      </span>{' '}
                      <span className="text-muted text-[11px]">/ {alert.threshold}</span>
                    </td>

                    <td className="py-3 px-4 text-muted">
                      {alert.openedAt}
                    </td>

                    <td className="py-3 px-4">
                      {isOpened ? (
                        <span className="inline-flex items-center gap-1.5 text-status-danger text-xs font-medium">
                          <span className="w-1.5 h-1.5 rounded-full bg-status-danger" />
                          Chưa xử lý
                        </span>
                      ) : (
                        <div>
                          <span className="inline-flex items-center gap-1.5 text-status-success text-xs font-medium">
                            <span className="w-1.5 h-1.5 rounded-full bg-status-success" />
                            Đã xác nhận
                          </span>
                          {alert.acknowledgedBy && (
                            <div className="text-[10px] text-muted mt-0.5">
                              bởi {alert.acknowledgedBy}
                            </div>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-4 text-center">
                      {isOpened ? (
                        <button
                          type="button"
                          onClick={() => handleOpenAck(alert)}
                          className="px-2.5 py-1 text-xs font-medium bg-navy text-white hover:bg-navy-dark rounded-sm transition-colors"
                        >
                          Xác nhận xử lý
                        </button>
                      ) : (
                        <span className="text-muted text-[11px]">
                          Hoàn tất
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={7} className="py-8 text-center text-muted">
                  Không có cảnh báo nào.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <AcknowledgeModal
        isOpen={isModalOpen}
        alert={selectedAlertForAck}
        onClose={() => setIsModalOpen(false)}
        onConfirm={handleConfirmAck}
      />
    </div>
  );
}
