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

function isSafePreviewUrl(rawUrl: string | undefined): rawUrl is string {
  if (!rawUrl) return false;
  if (rawUrl.startsWith('https://') || rawUrl.startsWith('blob:')) return true;
  if (rawUrl.startsWith('http://localhost') || rawUrl.startsWith('http://127.0.0.1')) return true;
  return false;
}

function detectKindFromUrl(url: string | undefined): 'pdf' | 'video' | 'image' {
  if (!url) return 'image';
  try {
    const pathname = new URL(url).pathname.toLowerCase();
    if (pathname.endsWith('.pdf')) return 'pdf';
    if (pathname.endsWith('.mp4') || pathname.endsWith('.webm')) return 'video';
  } catch {
    // ignore malformed URL
  }
  return 'image';
}

export function EvidencePreviewDialog({
  item,
  onOpenChange,
}: EvidencePreviewDialogProps) {
  const safeUrl = isSafePreviewUrl(item?.previewUrl) ? item.previewUrl : undefined;
  const resolvedKind = item?.mediaKind ?? detectKindFromUrl(safeUrl);
  const isVideo = resolvedKind === 'video';
  const isPdf = resolvedKind === 'pdf';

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
                target="_blank"
                rel="noreferrer"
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
