export interface CompressedWebpImage {
  dataUrl: string;
  fileName: string;
  width: number;
  height: number;
}

const WEBP_QUALITY = 0.78;

export function buildUniqueWebpFileName(originalName: string): string {
  const withoutExt = (originalName || '')
    .trim()
    .replace(/\.[^/.]+$/, '')
    .replace(/\s+/g, '-')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '')
    .slice(0, 48);

  const timestamp = Date.now();
  const baseName = withoutExt || 'elghazal';
  return `${baseName}-${timestamp}.webp`;
}

export function compressImageToWebp(
  file: File,
  maxDimension = 1000
): Promise<CompressedWebpImage> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    const cleanup = () => {
      URL.revokeObjectURL(objectUrl);
    };

    img.onload = () => {
      try {
        const origWidth = img.naturalWidth || img.width;
        const origHeight = img.naturalHeight || img.height;

        if (!origWidth || !origHeight) {
          cleanup();
          reject(new Error('Invalid image dimensions'));
          return;
        }

        const aspectRatio = origWidth / origHeight;
        let targetWidth = origWidth;
        let targetHeight = origHeight;

        if (targetWidth > maxDimension || targetHeight > maxDimension) {
          if (aspectRatio >= 1) {
            targetWidth = maxDimension;
            targetHeight = Math.max(1, Math.round(maxDimension / aspectRatio));
          } else {
            targetHeight = maxDimension;
            targetWidth = Math.max(1, Math.round(maxDimension * aspectRatio));
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          cleanup();
          reject(new Error('Canvas 2D context unavailable'));
          return;
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

        const dataUrl = canvas.toDataURL('image/webp', WEBP_QUALITY);
        cleanup();

        resolve({
          dataUrl,
          fileName: buildUniqueWebpFileName(file.name),
          width: targetWidth,
          height: targetHeight,
        });
      } catch (err) {
        cleanup();
        reject(err instanceof Error ? err : new Error('Image compression failed'));
      }
    };

    img.onerror = () => {
      cleanup();
      reject(new Error('Failed to read image file'));
    };

    img.src = objectUrl;
  });
}
