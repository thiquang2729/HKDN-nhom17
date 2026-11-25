import {
  Dialog,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export interface PreviewEvidenceItem {
  code: string;
  title: string;
  subtitle?: string | undefined;
  previewUrl?: string | undefined;
  mediaKind?: 'image' | 'video' | undefined;
}

interface EvidencePreviewDialogProps {
  item: PreviewEvidenceItem | null;
  onOpenChange: (open: boolean) => void;
}

export function EvidencePreviewDialog({
  item,
  onOpenChange,
}: EvidencePreviewDialogProps) {
  const isVideo =
    item?.mediaKind === 'video' || Boolean(item?.previewUrl?.startsWith('data:video/'));

  return (
    <Dialog open={item !== null} onOpenChange={onOpenChange} className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle className="font-mono text-base">
          {item?.code ?? 'Chứng từ'}
        </DialogTitle>
        <DialogDescription>
          {item?.title}
          {item?.subtitle ? ` · ${item.subtitle}` : ''}
        </DialogDescription>
      </DialogHeader>
      {item?.previewUrl ? (
        isVideo ? (
          <video
            src={item.previewUrl}
            controls
            playsInline
            className="max-h-72 w-full rounded-md border border-border bg-black"
          />
        ) : (
          <img
            src={item.previewUrl}
            alt={item.title}
            className="max-h-72 w-full rounded-md border border-border bg-muted/30 object-contain"
          />
        )
      ) : (
        <div className="rounded-md border border-border bg-muted/30 p-4 text-xs text-muted-foreground">
          Ảnh / chứng từ mẫu ban đầu chỉ lưu mã định danh{' '}
          <span className="font-mono font-medium text-foreground">{item?.code}</span>; khi tải ảnh mới từ form nhập tay hoặc kết nối{' '}
          <code>GET /api/v1/files/{'{id}'}/download</code>, ảnh gốc sẽ hiển thị tại đây.
        </div>
      )}
    </Dialog>
  );
}
