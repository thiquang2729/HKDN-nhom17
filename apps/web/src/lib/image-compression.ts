import type { FilePurpose } from '@/lib/files-api';

export type SupportedOutputImageMime = 'image/jpeg' | 'image/png' | 'image/webp';

export interface CompressedImageResult {
  blob: Blob;
  fileName: string;
  mimeType: SupportedOutputImageMime;
  byteSize: number;
  width: number;
  height: number;
  compressed: boolean;
}

interface CompressionPreset {
  maxDimension: number;
  minDimension: number;
  targetMaxBytes: number;
  hardMaxBytes: number;
  initialQuality: number;
  preferredMime: 'image/webp' | 'image/jpeg';
}

const BACKEND_ACCEPTED_IMAGE_MIMES = new Set<string>([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const IMAGE_FILE_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
  'bmp',
  'avif',
  'jfif',
  'tif',
  'tiff',
  'heic',
  'heif',
]);

const COMPRESSION_PRESETS: Record<FilePurpose, CompressionPreset> = {
  avatar: {
    maxDimension: 512,
    minDimension: 128,
    targetMaxBytes: 512 * 1024,
    hardMaxBytes: 1.8 * 1024 * 1024,
    initialQuality: 0.85,
    preferredMime: 'image/jpeg',
  },
  meter_evidence: {
    maxDimension: 1920,
    minDimension: 480,
    targetMaxBytes: 1.5 * 1024 * 1024,
    hardMaxBytes: 4.5 * 1024 * 1024,
    initialQuality: 0.82,
    preferredMime: 'image/webp',
  },
  payment_evidence: {
    maxDimension: 1920,
    minDimension: 480,
    targetMaxBytes: 1.5 * 1024 * 1024,
    hardMaxBytes: 4.5 * 1024 * 1024,
    initialQuality: 0.82,
    preferredMime: 'image/webp',
  },
  ledger_evidence: {
    maxDimension: 1920,
    minDimension: 480,
    targetMaxBytes: 1.5 * 1024 * 1024,
    hardMaxBytes: 4.5 * 1024 * 1024,
    initialQuality: 0.82,
    preferredMime: 'image/webp',
  },
  ticket_cost_evidence: {
    maxDimension: 1920,
    minDimension: 480,
    targetMaxBytes: 1.5 * 1024 * 1024,
    hardMaxBytes: 4.5 * 1024 * 1024,
    initialQuality: 0.82,
    preferredMime: 'image/webp',
  },
  ticket_attachment: {
    maxDimension: 1920,
    minDimension: 480,
    targetMaxBytes: 1.5 * 1024 * 1024,
    hardMaxBytes: 4.5 * 1024 * 1024,
    initialQuality: 0.82,
    preferredMime: 'image/webp',
  },
  notice_attachment: {
    maxDimension: 1920,
    minDimension: 480,
    targetMaxBytes: 1.5 * 1024 * 1024,
    hardMaxBytes: 4.5 * 1024 * 1024,
    initialQuality: 0.82,
    preferredMime: 'image/webp',
  },
};

/**
 * Records the strict hardMaxBytes budget each already-compressed Blob satisfied,
 * avoiding double compression when a UI compresses on pick and uploadFileApi
 * also invokes compressImageForUpload as a safety net.
 */
const compressedBudgetByBlob = new WeakMap<Blob, number>();

export function isImageFile(file: File | Blob, fileName?: string): boolean {
  if (file.type) {
    return file.type.startsWith('image/');
  }
  const resolvedName = fileName ?? (file instanceof File ? file.name : '');
  const dotIndex = resolvedName.lastIndexOf('.');
  if (dotIndex < 0) return false;
  const ext = resolvedName.slice(dotIndex + 1).toLowerCase();
  return IMAGE_FILE_EXTENSIONS.has(ext);
}

function extensionForMime(mimeType: SupportedOutputImageMime): string {
  switch (mimeType) {
    case 'image/webp':
      return 'webp';
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
  }
}

export function normalizeImageFileName(
  rawName: string | undefined,
  mimeType: SupportedOutputImageMime,
): string {
  const ext = extensionForMime(mimeType);
  const trimmed = (rawName || '').trim();
  if (!trimmed) {
    return `image.${ext}`;
  }
  const stem = trimmed.replace(/\.[^/.]+$/, '');
  return `${stem || 'image'}.${ext}`;
}

interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}

async function decodeImage(blob: Blob): Promise<DecodedImage> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall back to HTMLImageElement below for formats or browsers where createImageBitmap fails.
    }
  }

  return await new Promise<DecodedImage>((resolve, reject) => {
    const objectUrl = URL.createObjectURL(blob);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      if (width <= 0 || height <= 0) {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('Không đọc được kích thước của tệp ảnh.'));
        return;
      }
      resolve({
        source: img,
        width,
        height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(
        new Error(
          'Không thể đọc định dạng ảnh này trên trình duyệt hiện tại. Vui lòng chọn ảnh JPG, PNG hoặc WebP.',
        ),
      );
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: 'image/webp' | 'image/jpeg',
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((result) => resolve(result), mimeType, quality);
  });
}

async function encodeScaledCanvas(
  source: CanvasImageSource,
  width: number,
  height: number,
  preferredMime: 'image/webp' | 'image/jpeg',
  quality: number,
): Promise<{ blob: Blob; mimeType: 'image/webp' | 'image/jpeg' }> {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Trình duyệt không hỗ trợ xử lý nén ảnh.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  try {
    if (preferredMime === 'image/jpeg') {
      // Fill white behind transparent pixels before encoding JPEG.
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);

    const first = await canvasToBlob(canvas, preferredMime, quality);
    if (first && first.type === preferredMime) {
      return { blob: first, mimeType: preferredMime };
    }

    // Some browsers silently fall back to PNG when WebP encoding is unsupported.
    if (preferredMime === 'image/webp') {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
      const jpegFallback = await canvasToBlob(canvas, 'image/jpeg', quality);
      if (jpegFallback && jpegFallback.type === 'image/jpeg') {
        return { blob: jpegFallback, mimeType: 'image/jpeg' };
      }
    }

    throw new Error('Không thể nén ảnh trên trình duyệt này.');
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}

/**
 * Compress any browser-decodable image of arbitrary size so it fits comfortably
 * within backend & cloud storage limits while preserving visual clarity.
 */
export async function compressImageForUpload(
  file: File | Blob,
  purpose: FilePurpose,
  fileName?: string,
): Promise<CompressedImageResult> {
  const preset = COMPRESSION_PRESETS[purpose];
  const resolvedInputName =
    fileName ?? (file instanceof File ? file.name : undefined);

  // Skip re-compression if this exact Blob was already compressed for an equal or tighter budget.
  const previousHardBudget = compressedBudgetByBlob.get(file);
  if (
    previousHardBudget !== undefined &&
    previousHardBudget <= preset.hardMaxBytes &&
    BACKEND_ACCEPTED_IMAGE_MIMES.has(file.type)
  ) {
    const mimeType = file.type as SupportedOutputImageMime;
    return {
      blob: file,
      fileName: normalizeImageFileName(resolvedInputName, mimeType),
      mimeType,
      byteSize: file.size,
      width: 0,
      height: 0,
      compressed: false,
    };
  }

  if (typeof document === 'undefined') {
    const fallbackMime = BACKEND_ACCEPTED_IMAGE_MIMES.has(file.type)
      ? (file.type as SupportedOutputImageMime)
      : 'image/jpeg';
    return {
      blob: file,
      fileName: normalizeImageFileName(resolvedInputName, fallbackMime),
      mimeType: fallbackMime,
      byteSize: file.size,
      width: 0,
      height: 0,
      compressed: false,
    };
  }

  const decoded = await decodeImage(file);
  try {
    const originalLongestEdge = Math.max(decoded.width, decoded.height);
    const initialScale = Math.min(1, preset.maxDimension / originalLongestEdge);
    let currentWidth = Math.max(1, Math.round(decoded.width * initialScale));
    let currentHeight = Math.max(1, Math.round(decoded.height * initialScale));

    let best = await encodeScaledCanvas(
      decoded.source,
      currentWidth,
      currentHeight,
      preset.preferredMime,
      preset.initialQuality,
    );

    // If original is already compact, within maxDimension, and in an accepted format,
    // keep the original when re-encoding did not save bytes.
    const canKeepOriginal =
      BACKEND_ACCEPTED_IMAGE_MIMES.has(file.type) &&
      originalLongestEdge <= preset.maxDimension &&
      file.size <= preset.targetMaxBytes &&
      best.blob.size >= file.size;

    if (canKeepOriginal) {
      const originalMime = file.type as SupportedOutputImageMime;
      compressedBudgetByBlob.set(file, preset.hardMaxBytes);
      return {
        blob: file,
        fileName: resolvedInputName || normalizeImageFileName(undefined, originalMime),
        mimeType: originalMime,
        byteSize: file.size,
        width: decoded.width,
        height: decoded.height,
        compressed: false,
      };
    }

    // Step 1: lower quality at current dimensions until within targetMaxBytes.
    const qualitySteps = [0.72, 0.62, 0.52, 0.42];
    for (const quality of qualitySteps) {
      if (best.blob.size <= preset.targetMaxBytes) break;
      const candidate = await encodeScaledCanvas(
        decoded.source,
        currentWidth,
        currentHeight,
        best.mimeType,
        quality,
      );
      if (candidate.blob.size < best.blob.size) {
        best = candidate;
      }
    }

    // Step 2: if still larger than targetMaxBytes, scale down dimensions iteratively.
    let scaleRound = 0;
    while (
      best.blob.size > preset.targetMaxBytes &&
      Math.max(currentWidth, currentHeight) > preset.minDimension &&
      scaleRound < 6
    ) {
      scaleRound += 1;
      currentWidth = Math.max(1, Math.round(currentWidth * 0.75));
      currentHeight = Math.max(1, Math.round(currentHeight * 0.75));
      for (const quality of [0.72, 0.58, 0.45, 0.35]) {
        const candidate = await encodeScaledCanvas(
          decoded.source,
          currentWidth,
          currentHeight,
          best.mimeType,
          quality,
        );
        if (candidate.blob.size < best.blob.size) {
          best = candidate;
        }
        if (best.blob.size <= preset.targetMaxBytes) break;
      }
    }

    // Step 3: hard-limit guarantee for extreme/unusual images so backend never rejects.
    let emergencyRound = 0;
    while (
      best.blob.size > preset.hardMaxBytes &&
      Math.max(currentWidth, currentHeight) > 64 &&
      emergencyRound < 6
    ) {
      emergencyRound += 1;
      currentWidth = Math.max(1, Math.round(currentWidth * 0.65));
      currentHeight = Math.max(1, Math.round(currentHeight * 0.65));
      const candidate = await encodeScaledCanvas(
        decoded.source,
        currentWidth,
        currentHeight,
        best.mimeType,
        0.35,
      );
      if (candidate.blob.size < best.blob.size) {
        best = candidate;
      }
    }

    compressedBudgetByBlob.set(best.blob, preset.hardMaxBytes);
    return {
      blob: best.blob,
      fileName: normalizeImageFileName(resolvedInputName, best.mimeType),
      mimeType: best.mimeType,
      byteSize: best.blob.size,
      width: currentWidth,
      height: currentHeight,
      compressed: true,
    };
  } finally {
    decoded.cleanup();
  }
}

export async function compressAvatarImage(file: File): Promise<Blob> {
  if (!isImageFile(file)) {
    throw new Error('Vui lòng chọn tệp hình ảnh.');
  }
  const result = await compressImageForUpload(file, 'avatar', 'avatar.jpg');
  return result.blob;
}
