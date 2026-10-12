'use client';

import React, { useState } from 'react';
import { ShieldCheck, ChevronRight, X, CheckCircle2 } from 'lucide-react';

interface DiagnosticsCardProps {
  meterCode: string;
}

export function DiagnosticsCard({ meterCode }: DiagnosticsCardProps) {
  const [showModal, setShowModal] = useState(false);

  return (
    <>
      <div className="bg-white rounded-xl p-4 shadow-sm border border-border flex flex-col gap-2.5">
        <div className="flex items-start gap-2.5">
          <div className="w-7 h-7 rounded-sm bg-paper border border-border flex items-center justify-center shrink-0 text-navy">
            <ShieldCheck className="w-4 h-4 text-navy" />
          </div>
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-navy font-semibold">
              <span>Công tơ điện tử {meterCode}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-status-success" />
            </div>
            <p className="text-xs text-muted mt-0.5">
              Tín hiệu truyền dữ liệu bình thường. Không ghi nhận cảnh báo lệch áp hoặc quá tải trong 30 ngày qua.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between pt-1 text-[11px] text-muted border-t border-border">
          <span>Tần suất chốt số: 23:59 hàng ngày</span>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="text-navy hover:underline font-medium inline-flex items-center gap-0.5"
          >
            Kiểm tra thiết bị
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Device Check Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-sm bg-white border border-border rounded-xl shadow-md p-4 animate-in fade-in duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-navy">
                <ShieldCheck className="w-4 h-4 text-status-success" />
                <span>Chẩn đoán thiết bị {meterCode}</span>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1 text-muted hover:text-charcoal rounded-sm"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="py-3 space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-border/50">
                <span className="text-muted">Trạng thái kết nối MQTT:</span>
                <span className="text-status-success font-medium flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-status-success" />
                  Kết nối ổn định
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-border/50">
                <span className="text-muted">Độ trễ truyền tin:</span>
                <span className="text-charcoal font-medium">42 ms</span>
              </div>
              <div className="flex justify-between py-1 border-b border-border/50">
                <span className="text-muted">Điện áp đo được (U):</span>
                <span className="text-charcoal font-medium">221.4 V (Chuẩn)</span>
              </div>
              <div className="flex justify-between py-1 border-b border-border/50">
                <span className="text-muted">Tần số lưới (f):</span>
                <span className="text-charcoal font-medium">50.02 Hz</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-muted">Chứng nhận kiểm định:</span>
                <span className="text-navy font-medium">Đạt chuẩn EVN 2026</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="w-full mt-2 py-2 text-xs font-medium bg-navy text-white rounded-sm hover:bg-navy-dark transition-colors"
            >
              Đóng
            </button>
          </div>
        </div>
      )}
    </>
  );
}
