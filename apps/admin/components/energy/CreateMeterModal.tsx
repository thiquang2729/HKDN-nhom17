'use client';

import React, { useState } from 'react';
import { X, Plus, Check } from 'lucide-react';
import { energyStore, type UtilityType } from '@/lib/energy-data';

interface CreateMeterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function CreateMeterModal({ isOpen, onClose, onSuccess }: CreateMeterModalProps) {
  const [roomCode, setRoomCode] = useState('P.103');
  const [floor, setFloor] = useState('Tầng 1');
  const [utilityType, setUtilityType] = useState<UtilityType>('electricity');
  const [serialNumber, setSerialNumber] = useState('');
  const [providerCode, setProviderCode] = useState('SIMULATED_MQTT');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!serialNumber.trim()) {
      setErrorMsg('Vui lòng nhập số serial của thiết bị');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');

    try {
      energyStore.createMeter({
        roomCode,
        floor,
        utilityType,
        serialNumber: serialNumber.trim(),
        providerCode,
      });
      setIsSubmitting(false);
      onSuccess();
      onClose();
    } catch {
      setErrorMsg('Có lỗi xảy ra khi tạo công tơ');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md bg-white border border-border rounded-sm shadow-md overflow-hidden animate-in fade-in duration-150">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <h3 className="text-sm font-semibold text-charcoal">
            Đăng ký Công tơ mới cho Phòng
          </h3>
          <button
            onClick={onClose}
            type="button"
            className="text-muted hover:text-charcoal p-1 rounded-sm"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3.5">
          {errorMsg && (
            <div className="p-2.5 text-xs text-status-danger bg-status-danger/10 border border-status-danger/20 rounded-sm">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-charcoal mb-1">
              Phòng gán công tơ
            </label>
            <input
              type="text"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value)}
              placeholder="VD: P.103, P.202..."
              className="w-full px-3 py-2 text-xs border border-border rounded-sm focus:outline-none focus:border-navy text-charcoal"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-charcoal mb-1">
                Tầng
              </label>
              <select
                value={floor}
                onChange={(e) => setFloor(e.target.value)}
                className="w-full px-2.5 py-2 text-xs border border-border rounded-sm bg-white focus:outline-none focus:border-navy text-charcoal"
              >
                <option value="Tầng 1">Tầng 1</option>
                <option value="Tầng 2">Tầng 2</option>
                <option value="Tầng 3">Tầng 3</option>
                <option value="Tầng 4">Tầng 4</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-charcoal mb-1">
                Loại tiện ích
              </label>
              <select
                value={utilityType}
                onChange={(e) => setUtilityType(e.target.value as UtilityType)}
                className="w-full px-2.5 py-2 text-xs border border-border rounded-sm bg-white focus:outline-none focus:border-navy text-charcoal"
              >
                <option value="electricity">Điện (kWh)</option>
                <option value="water">Nước (m³)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-charcoal mb-1">
              Số Serial thiết bị <span className="text-status-danger">*</span>
            </label>
            <input
              type="text"
              value={serialNumber}
              onChange={(e) => setSerialNumber(e.target.value)}
              placeholder="VD: SN-103-EL-2026"
              className="w-full px-3 py-2 text-xs border border-border rounded-sm focus:outline-none focus:border-navy text-charcoal"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-charcoal mb-1">
              Giao thức / Nhà cung cấp IoT
            </label>
            <input
              type="text"
              value={providerCode}
              onChange={(e) => setProviderCode(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-border rounded-sm focus:outline-none focus:border-navy text-charcoal bg-paper text-muted"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 text-xs border border-border text-charcoal rounded-sm hover:bg-paper"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-3.5 py-1.5 text-xs font-medium bg-navy text-white rounded-sm hover:bg-navy-dark flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Đăng ký công tơ</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
