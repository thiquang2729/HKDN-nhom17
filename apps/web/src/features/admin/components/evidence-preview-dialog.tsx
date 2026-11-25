import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export interface PreviewEvidenceItem {
  code: string;
  title: string;
  subtitle?: string | undefined;
  previewUrl?: string | undefined;
  mediaKind?: 'image' | 'video' | 'pdf' | undefined;
}

interface EvidencePreviewDialogProps {
  item: PreviewEvidenceItem | null;
  onOpenChange: (open: boolean) => void;
}

const SAFE_PREVIEW_DATA_URL_REGEX =
  /^data:(image\/(jpeg|png|webp|svg\+xml)|video\/(mp4|webm)|application\/pdf);/i;

export function EvidencePreviewDialog({
  item,
  onOpenChange,
}: EvidencePreviewDialogProps) {
  const safeUrl =
    item?.previewUrl && SAFE_PREVIEW_DATA_URL_REGEX.test(item.previewUrl)
      ? item.previewUrl
      : undefined;

  const isVideo =
    item?.mediaKind === 'video' || Boolean(safeUrl?.startsWith('data:video/'));
  const isPdf =
    item?.mediaKind === 'pdf' || Boolean(safeUrl?.startsWith('data:application/pdf'));

  return (
    <Dialog
      open={item !== null}
      onOpenChange={onOpenChange}
      className={isPdf ? 'sm:max-w-2xl' : 'sm:max-w-md'}
    >
      <DialogHeader>
        <DialogTitle className="font-mono text-base">
          {item?.code ?? 'Chứng từ'}
        </DialogTitle>
        <DialogDescription>
          {item?.title}
          {item?.subtitle ? ` · ${item.subtitle}` : ''}
        </DialogDescription>
      </DialogHeader>

      {safeUrl ? (
        isPdf ? (
          <div className="space-y-3">
            <iframe
              src={safeUrl}
              title={item?.title ?? 'Tài liệu PDF'}
              className="h-96 w-full rounded-md border border-border bg-card"
            />
            <DialogFooter>
              <a
                href={safeUrl}
                download={`${item?.code ?? 'tai-lieu'}.pdf`}
                className="inline-flex"
              >
                <Button type="button" variant="outline" size="sm">
                  <Download data-icon="inline-start" aria-hidden="true" />
                  Tải tệp PDF
                </Button>
              </a>
            </DialogFooter>
          </div>
        ) : isVideo ? (
          <video
            src={safeUrl}
            controls
            playsInline
            className="max-h-72 w-full rounded-md border border-border bg-black"
          />
        ) : (
          <img
            src={safeUrl}
            alt={item?.title ?? 'Chứng từ'}
            className="max-h-72 w-full rounded-md border border-border bg-muted/30 object-contain"
          />
        )
      ) : (
        <div className="rounded-md border border-border bg-muted/30 p-4 text-xs text-muted-foreground">
          Tệp đính kèm <span className="font-mono font-medium text-foreground">{item?.code}</span> chưa có dữ liệu xem trước trực tiếp.
        </div>
      )}
    </Dialog>
  );
}
