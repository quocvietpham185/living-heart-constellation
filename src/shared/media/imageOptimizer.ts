export interface ProcessedPhotoResult {
  imageDataUrl: string;
  thumbnailDataUrl: string;
  fullBytes: Uint8Array;
  thumbBytes: Uint8Array;
  fileStem: string;
}

function loadFileToImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Unable to decode image file: ${file.name}`));
    };
    img.src = objectUrl;
  });
}

function renderResizedCanvas(
  img: HTMLImageElement,
  maxSide: number,
  quality: number
): Promise<{ dataUrl: string; bytes: Uint8Array }> {
  const ratio = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
  const w = Math.max(1, Math.round((img.naturalWidth || 1) * ratio));
  const h = Math.max(1, Math.round((img.naturalHeight || 1) * ratio));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);
  }

  const mime = 'image/webp';
  const dataUrl = canvas.toDataURL(mime, quality);

  return new Promise((resolve) => {
    canvas.toBlob(
      async (blob) => {
        if (blob) {
          const buf = await blob.arrayBuffer();
          resolve({ dataUrl, bytes: new Uint8Array(buf) });
        } else {
          resolve({ dataUrl, bytes: new Uint8Array(0) });
        }
      },
      mime,
      quality
    );
  });
}

/**
 * Browser-side mobile VRAM safeguard:
 * Automatically converts user-selected phone photos into:
 * 1) `<= 1400px` crisp WebP for Lightbox & Timeline viewing
 * 2) `<= 512px` lightweight WebP for 3D Christmas Tree Polaroid frames
 */
export async function optimizePhotoForGiftBundle(
  file: File,
  memoryId: string
): Promise<ProcessedPhotoResult> {
  const img = await loadFileToImage(file);
  const full = await renderResizedCanvas(img, 1400, 0.85);
  const thumb = await renderResizedCanvas(img, 512, 0.78);
  const cleanId = memoryId.replace(/[^a-z0-9-_]/gi, '').toLowerCase() || `photo-${Date.now()}`;

  return {
    imageDataUrl: full.dataUrl,
    thumbnailDataUrl: thumb.dataUrl,
    fullBytes: full.bytes,
    thumbBytes: thumb.bytes,
    fileStem: cleanId,
  };
}
