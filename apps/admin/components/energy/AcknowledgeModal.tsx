'use client';

import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import type { EnergyAlertItem } from '@/lib/energy-data';

interface AcknowledgeModalProps {
  alert: EnergyAlertItem | null;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (alertId: string, note: string) => void;
}

export function AcknowledgeModal({ alert, isOpen, onClose, onConfirm }: AcknowledgeModalProps) {
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen || !alert) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setTimeout(() => {
      onConfirm(alert.id, note);
      setIsSubmitting(false);
      setNote('');
      onClose();
    }, 300);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md bg-white border border-border rounded-sm shadow-md overflow-hidden animate-in fade-in duration-150">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-status-warning" />
            <h3 className="text-sm font-semibold text-charcoal">
              Xác nhận tiếp nhận cảnh báo #{alert.id}
            </h3>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="text-muted hover:text-charcoal p-1 rounded-sm"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-4">
          <div className="p-3 bg-paper border border-border rounded-sm text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-muted">Phòng &amp; Công tơ:</span>
              <span className="font-semibold text-charcoal">
                {alert.roomCode} ({alert.meterCode})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Loại cảnh báo:</span>
              <span className="font-medium text-charcoal">
                {alert.type === 'overload' ? 'Quá tải công suất' : 'Mất kết nối thiết bị'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Giá trị ghi nhận:</span>
              <span className="font-semibold text-status-danger">
                {alert.valueDetected} (Ngưỡng: {alert.threshold})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Thời điểm phát hiện:</span>
              <span className="text-muted">{alert.openedAt}</span>
            </div>
          </div>

          <div>
            <label htmlFor="ackNote" className="block text-xs font-medium text-charcoal mb-1">
              Ghi chú xử lý kỹ thuật <span className="text-muted font-normal">(Tùy chọn)</span>
            </label>
            <textarea
              id="ackNote"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ví dụ: Đã liên hệ cư dân tắt bếp từ, đã kiểm tra tủ điện tầng 4..."
              className="w-full p-2.5 text-xs bg-white border border-border rounded-sm focus:outline-none focus:border-navy text-charcoal placeholder-muted resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-3 py-1.5 text-xs border border-border text-charcoal rounded-sm hover:bg-paper transition-colors"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-3.5 py-1.5 text-xs font-medium bg-navy text-white rounded-sm hover:bg-navy-dark transition-colors flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Đang xác nhận...' : 'Xác nhận xử lý'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
