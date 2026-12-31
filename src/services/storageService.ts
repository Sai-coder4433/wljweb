import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from './firebase';

export interface UploadResult {
  url: string;
  compactDataUrl?: string;
  isCloudStorage: boolean;
  storagePath?: string;
  name: string;
  sizeKb: number;
  width?: number;
  height?: number;
}

/**
 * Converts a Blob into a Base64 Data URL for graceful fallback if Cloud Storage fails
 */
function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to convert blob to data URL'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Optimizes an image using an offscreen canvas to a Blob (WebP/JPEG) while preserving aspect ratio
 */
export function optimizeImageToBlob(
  file: File,
  maxWidth = 2160,
  maxHeight = 2160,
  quality = 0.9
): Promise<{ blob: Blob; dataUrl: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Selected file is not an image'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.onload = (readerEvent) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Failed to parse image data'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not get canvas context'));
          return;
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, width, height);

        // Convert to dataUrl for quick preview/fallback
        let dataUrl: string;
        try {
          dataUrl = canvas.toDataURL('image/webp', quality);
          if (!dataUrl.startsWith('data:image/webp')) {
            dataUrl = canvas.toDataURL('image/jpeg', quality);
          }
        } catch {
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }

        // Convert to Blob for Firebase Storage upload
        const mimeType = dataUrl.startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';
        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve({ blob, dataUrl, width, height });
            } else {
              // Fallback to fetch from dataUrl
              fetch(dataUrl)
                .then((r) => r.blob())
                .then((b) => resolve({ blob: b, dataUrl, width, height }))
                .catch(reject);
            }
          },
          mimeType,
          quality
        );
      };

      if (readerEvent.target?.result) {
        img.src = readerEvent.target.result as string;
      }
    };

    reader.readAsDataURL(file);
  });
}

/**
 * Upload single image to Firebase Cloud Storage with automatic fallback to optimized base64
 */
export async function uploadImageToStorage(
  file: File,
  folder = 'products'
): Promise<UploadResult> {
  // 1. Optimize image first
  const { blob, dataUrl } = await optimizeImageToBlob(file);
  const sizeKb = Math.round(blob.size / 1024);

  // 2. Try Firebase Storage upload
  try {
    const cleanFileName = file.name
      .toLowerCase()
      .replace(/[^a-z0-9.]+/g, '_')
      .replace(/_{2,}/g, '_');
    const storagePath = `wlj_jewellers/${folder}/${Date.now()}_${cleanFileName}`;
    const storageRef = ref(storage, storagePath);

    // Upload blob
    const snapshot = await uploadBytes(storageRef, blob, {
      contentType: blob.type || 'image/jpeg',
      customMetadata: {
        originalName: file.name,
        uploadedAt: new Date().toISOString(),
      },
    });

    // Get public download URL
    const downloadUrl = await getDownloadURL(snapshot.ref);
    console.log(`✅ Firebase Storage Upload Success [${folder}]:`, downloadUrl);

    return {
      url: downloadUrl,
      isCloudStorage: true,
      storagePath,
      name: file.name,
      sizeKb,
    };
  } catch (err: any) {
    console.error(
      '❌ Firebase Storage upload failed, falling back to optimized base64 data URL:',
      err?.code,
      err?.message || err
    );
    // Graceful fallback: return the high-performance base64 data URL
    return {
      url: dataUrl,
      isCloudStorage: false,
      name: file.name,
      sizeKb,
    };
  }
}

/**
 * Uploads the official Master Brand Logo preserving full alpha transparency.
 * Uses Firebase Storage URL primarily, and if Storage fails, compacts to transparent WebP (< 700 KB)
 * so Firestore's 1 MB field limit is never exceeded.
 */
export async function uploadMasterLogoToStorage(file: File): Promise<UploadResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select a valid PNG, WebP, or SVG logo file.');
  }

  const { blob, fallbackDataUrl, width, height } = await new Promise<{
    blob: Blob;
    fallbackDataUrl: string;
    width: number;
    height: number;
  }>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read logo file'));
    reader.onload = (ev) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Failed to decode logo image'));
      img.onload = () => {
        const maxDim = 900;
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.clearRect(0, 0, w, h);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, w, h);

        // Compact transparent WebP for fallback (< 700 KB safely under Firestore 1 MB limit)
        let compactUrl = canvas.toDataURL('image/webp', 0.85);
        if (!compactUrl.startsWith('data:image/webp') || compactUrl.length > 750000) {
          const smallCanvas = document.createElement('canvas');
          const scale = Math.min(1, 500 / Math.max(w, h));
          smallCanvas.width = Math.max(1, Math.round(w * scale));
          smallCanvas.height = Math.max(1, Math.round(h * scale));
          const sCtx = smallCanvas.getContext('2d');
          if (sCtx) {
            sCtx.clearRect(0, 0, smallCanvas.width, smallCanvas.height);
            sCtx.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
            const webpSmall = smallCanvas.toDataURL('image/webp', 0.8);
            compactUrl = webpSmall.startsWith('data:image/webp')
              ? webpSmall
              : smallCanvas.toDataURL('image/png');
          }
        }

        canvas.toBlob(
          (b) => {
            if (b) {
              resolve({ blob: b, fallbackDataUrl: compactUrl, width: w, height: h });
            } else {
              fetch(compactUrl)
                .then((r) => r.blob())
                .then((fb) => resolve({ blob: fb, fallbackDataUrl: compactUrl, width: w, height: h }))
                .catch(reject);
            }
          },
          'image/png'
        );
      };
      img.src = String(ev.target?.result || '');
    };
    reader.readAsDataURL(file);
  });

  const sizeKb = Math.round(blob.size / 1024);

  try {
    const cleanName = file.name
      .toLowerCase()
      .replace(/\.[^.]+$/, '')
      .replace(/[^a-z0-9]+/g, '_');
    const storagePath = `wlj_jewellers/branding/master_logo_${Date.now()}_${cleanName}.png`;
    const storageRef = ref(storage, storagePath);

    const snapshot = await uploadBytes(storageRef, blob, {
      contentType: 'image/png',
      customMetadata: {
        originalName: file.name,
        role: 'master_watermark_logo',
        uploadedAt: new Date().toISOString(),
      },
    });
    const downloadUrl = await getDownloadURL(snapshot.ref);

    return {
      url: downloadUrl,
      compactDataUrl: fallbackDataUrl,
      isCloudStorage: true,
      storagePath,
      name: file.name,
      sizeKb,
      width,
      height,
    };
  } catch (err: any) {
    console.warn('Master logo Storage upload failed, using compact transparent fallback:', err?.message);
    return {
      url: fallbackDataUrl,
      compactDataUrl: fallbackDataUrl,
      isCloudStorage: false,
      name: file.name,
      sizeKb,
      width,
      height,
    };
  }
}

/**
 * Uploads an already-processed (watermarked / inpainted) Blob directly to Firebase Storage
 * without re-compressing or changing resolution/aspect ratio.
 */
export async function uploadProcessedBlobToStorage(
  blob: Blob,
  originalName: string,
  folder = 'products',
  customMetadata: Record<string, string> = {}
): Promise<UploadResult> {
  const sizeKb = Math.round(blob.size / 1024);

  try {
    const cleanFileName = originalName
      .toLowerCase()
      .replace(/\.[^.]+$/, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/_{2,}/g, '_');
    const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
    const storagePath = `wlj_jewellers/${folder}/${Date.now()}_${cleanFileName}_wm.${ext}`;
    const storageRef = ref(storage, storagePath);

    const snapshot = await uploadBytes(storageRef, blob, {
      contentType: blob.type || 'image/webp',
      customMetadata: {
        originalName,
        watermarked: 'true',
        uploadedAt: new Date().toISOString(),
        ...customMetadata,
      },
    });

    const downloadUrl = await getDownloadURL(snapshot.ref);
    return {
      url: downloadUrl,
      isCloudStorage: true,
      storagePath,
      name: originalName,
      sizeKb,
    };
  } catch (err: any) {
    console.error('❌ Processed image upload failed, falling back to data URL:', err?.message);
    const fallbackUrl = await blobToDataUrl(blob);
    return {
      url: fallbackUrl,
      isCloudStorage: false,
      name: originalName,
      sizeKb,
    };
  }
}

/**
 * Upload multiple images concurrently
 */
export async function uploadMultipleImagesToStorage(
  files: File[],
  folder = 'products'
): Promise<UploadResult[]> {
  const uploadPromises = files.map((file) => uploadImageToStorage(file, folder));
  return Promise.all(uploadPromises);
}
