'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Camera,
  Upload,
  CheckCircle2,
  AlertCircle,
  FileText,
  X,
  History,
} from 'lucide-react';
import { energyStore, type MeterItem, type MeterReadingRecord } from '@/lib/energy-data';

function ManualReadingFormContent() {
  const searchParams = useSearchParams();
  const preselectedMeterId = searchParams.get('meterId');

  const [meters, setMeters] = useState<MeterItem[]>([]);
  const [selectedMeterCode, setSelectedMeterCode] = useState<string>('');
  const [readingValue, setReadingValue] = useState<string>('');
  const [readAt, setReadAt] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    const list = energyStore.getMeters();
    setMeters(list);
    if (preselectedMeterId) {
      const match = list.find((m) => m.id === preselectedMeterId || m.code === preselectedMeterId);
      if (match) setSelectedMeterCode(match.code);
    } else if (list.length > 0) {
      setSelectedMeterCode(list[0].code);
    }

    // Default datetime string: current local time
    const now = new Date();
    const formatted = now.toISOString().slice(0, 16);
    setReadAt(formatted);
  }, [preselectedMeterId]);

  const currentMeter = useMemo(() => {
    return meters.find((m) => m.code === selectedMeterCode) || null;
  }, [meters, selectedMeterCode]);

  const consumptionDiff = useMemo(() => {
    if (!currentMeter || !readingValue) return null;
    const currentNum = parseFloat(readingValue);
    if (isNaN(currentNum)) return null;
    return Number((currentNum - currentMeter.lastReadingValue).toFixed(2));
  }, [currentMeter, readingValue]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setFeedback({ type: 'error', message: 'Dung lượng ảnh vượt quá 5MB. Vui lòng chọn ảnh nhỏ hơn.' });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setPreviewImage(reader.result as string);
      setFeedback(null);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentMeter) return;

    const val = parseFloat(readingValue);
    if (isNaN(val) || val <= 0) {
      setFeedback({ type: 'error', message: 'Vui lòng nhập chỉ số hợp lệ lớn hơn 0' });
      return;
    }

    if (!previewImage) {
      setFeedback({
        type: 'error',
        message: 'Bắt buộc phải tải ảnh chụp đồng hồ làm bằng chứng xác thực (FR.01.3.1)',
      });
      return;
    }

    setIsSubmitting(true);
    setFeedback(null);

    setTimeout(() => {
      try {
        energyStore.addManualReading(currentMeter.code, {
          value: val,
          readAt: new Date(readAt).toLocaleString('vi-VN'),
          note,
          evidenceUrl: previewImage,
          recordedBy: 'Ban quản trị HKDN',
        });

        setIsSubmitting(false);
        setFeedback({
          type: 'success',
          message: `Đã ghi nhận chỉ số thành công cho công tơ ${currentMeter.code} (${val} ${currentMeter.lastReadingUnit}).`,
        });
        setReadingValue('');
        setNote('');
        setPreviewImage(null);
      } catch (err: any) {
        setIsSubmitting(false);
        setFeedback({ type: 'error', message: err.message || 'Lỗi khi lưu chỉ số' });
      }
    }, 400);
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
          <span className="text-charcoal font-medium">Nhập chỉ số thủ công</span>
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
                Ghi nhận Chỉ số Thủ công (Manual Reading)
              </h1>
              <p className="text-xs text-muted mt-0.5">
                Dùng khi công tơ mất kết nối hoặc rà soát định kỳ; bắt buộc tải ảnh chụp thực tế
              </p>
            </div>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 text-xs rounded-sm border flex items-center justify-between ${
            feedback.type === 'success'
              ? 'bg-status-success/10 text-status-success border-status-success/30'
              : 'bg-status-danger/10 text-status-danger border-status-danger/30'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 hover:opacity-75"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main 2-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left: Input Form (2 cols) */}
        <div className="lg:col-span-2 bg-white border border-border rounded-sm p-5 shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-charcoal mb-1">
                Chọn công tơ cần ghi nhận
              </label>
              <select
                value={selectedMeterCode}
                onChange={(e) => setSelectedMeterCode(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-border rounded-sm bg-white text-charcoal focus:outline-none focus:border-navy"
              >
                {meters.map((m) => (
                  <option key={m.id} value={m.code}>
                    {m.code} — {m.roomCode} ({m.floor}) — {m.utilityType === 'electricity' ? 'Điện' : 'Nước'} (Hiện tại: {m.lastReadingValue} {m.lastReadingUnit})
                  </option>
                ))}
              </select>
            </div>

            {currentMeter && (
              <div className="p-3 bg-paper border border-border rounded-sm text-xs grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <span className="text-muted block text-[11px]">Chỉ số kỳ trước:</span>
                  <span className="font-semibold text-charcoal">
                    {currentMeter.lastReadingValue} {currentMeter.lastReadingUnit}
                  </span>
                </div>
                <div>
                  <span className="text-muted block text-[11px]">Phòng / Tầng:</span>
                  <span className="text-charcoal">
                    {currentMeter.roomCode} ({currentMeter.floor})
                  </span>
                </div>
                <div>
                  <span className="text-muted block text-[11px]">Trạng thái thiết bị:</span>
                  <span className="text-charcoal font-medium">
                    {currentMeter.status === 'offline' ? 'Mất kết nối' : 'Trực tuyến'}
                  </span>
                </div>
                <div>
                  <span className="text-muted block text-[11px]">Lần cuối cập nhật:</span>
                  <span className="text-muted">{currentMeter.lastSeenAt}</span>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-charcoal mb-1">
                  Chỉ số đọc mới ({currentMeter?.lastReadingUnit || 'kWh'}) <span className="text-status-danger">*</span>
                </label>
                <input
                  type="number"
                  step="0.001"
                  min="0"
                  value={readingValue}
                  onChange={(e) => setReadingValue(e.target.value)}
                  placeholder="VD: 1592.4"
                  required
                  className="w-full px-3 py-2 text-xs border border-border rounded-sm text-charcoal focus:outline-none focus:border-navy"
                />
                {consumptionDiff !== null && (
                  <div className="text-[11px] mt-1 text-muted">
                    Sản lượng chênh lệch:{' '}
                    <strong className={consumptionDiff < 0 ? 'text-status-danger' : 'text-navy'}>
                      {consumptionDiff > 0 ? `+${consumptionDiff}` : consumptionDiff} {currentMeter?.lastReadingUnit}
                    </strong>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-charcoal mb-1">
                  Thời điểm ghi nhận <span className="text-status-danger">*</span>
                </label>
                <input
                  type="datetime-local"
                  value={readAt}
                  onChange={(e) => setReadAt(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-xs border border-border rounded-sm text-charcoal focus:outline-none focus:border-navy bg-white"
                />
              </div>
            </div>

            {/* Evidence Image Upload */}
            <div>
              <label className="block text-xs font-medium text-charcoal mb-1">
                Ảnh chụp mặt đồng hồ công tơ làm bằng chứng <span className="text-status-danger">*</span>
              </label>

              {previewImage ? (
                <div className="p-3 border border-border rounded-sm bg-paper flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={previewImage}
                      alt="Bằng chứng chỉ số"
                      className="w-16 h-16 object-cover rounded-sm border border-border"
                    />
                    <div>
                      <div className="text-xs font-medium text-charcoal">Ảnh đã tải lên</div>
                      <div className="text-[11px] text-status-success font-medium">
                        ✓ Đã xác thực bằng chứng
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewImage(null)}
                    className="p-1.5 text-muted hover:text-status-danger rounded-sm transition-colors"
                    title="Xóa ảnh"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <label className="border-2 border-dashed border-border hover:border-navy/50 rounded-sm p-6 flex flex-col items-center justify-center cursor-pointer transition-colors bg-white">
                  <Camera className="w-8 h-8 text-muted mb-2" />
                  <span className="text-xs font-medium text-charcoal">
                    Nhấp để chọn hoặc kéo thả ảnh chụp công tơ
                  </span>
                  <span className="text-[11px] text-muted mt-0.5">
                    Định dạng PNG, JPG, JPEG (tối đa 5MB)
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-charcoal mb-1">
                Ghi chú bổ sung
              </label>
              <textarea
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Lý do ghi nhận tay, hiện trạng mặt kính, niêm chì..."
                className="w-full p-2.5 text-xs border border-border rounded-sm text-charcoal placeholder-muted focus:outline-none focus:border-navy resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <Link
                href="/energy"
                className="px-3 py-1.5 text-xs border border-border text-charcoal rounded-sm hover:bg-paper"
              >
                Hủy
              </Link>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-4 py-2 text-xs font-medium bg-navy text-white hover:bg-navy-dark rounded-sm transition-colors flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{isSubmitting ? 'Đang lưu...' : 'Lưu và Xác thực chỉ số'}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Right: Audit & Guidelines (1 col) */}
        <div className="space-y-4">
          <div className="bg-white border border-border rounded-sm p-4">
            <h3 className="text-xs font-semibold text-charcoal mb-2 flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-navy" />
              Quy tắc kiểm toán chỉ số (Audit Policy)
            </h3>
            <ul className="text-xs text-muted space-y-2 list-disc list-inside">
              <li>Mọi số liệu nhập tay bắt buộc đính kèm tối thiểu 1 ảnh bằng chứng rõ nét dãy số.</li>
              <li>Chỉ số mới không được nhỏ hơn chỉ số kỳ trước trừ trường hợp thay mới công tơ.</li>
              <li>Sau khi lưu, chỉ số sẽ được gán nhãn &quot;Nhập tay&quot; và lưu vĩnh viễn trong nhật ký đối soát.</li>
            </ul>
          </div>

          <div className="bg-white border border-border rounded-sm p-4">
            <h3 className="text-xs font-semibold text-charcoal mb-2 flex items-center gap-1.5">
              <History className="w-4 h-4 text-muted" />
              Công tơ chờ bổ sung số
            </h3>
            <div className="text-xs text-muted space-y-2">
              <div className="p-2 border border-border rounded-sm bg-paper flex justify-between items-center">
                <span>P.205 (MTR-E-205)</span>
                <span className="text-status-warning font-medium">Mất tín hiệu</span>
              </div>
              <div className="p-2 border border-border rounded-sm bg-paper flex justify-between items-center">
                <span>P.102 (MTR-W-102)</span>
                <span className="text-muted">Chưa chốt nước</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ManualReadingPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-muted">Đang tải biểu mẫu...</div>}>
      <ManualReadingFormContent />
    </Suspense>
  );
}
