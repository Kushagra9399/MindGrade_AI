import { SolutionImage } from '../types';

const MAX_DIMENSION = 1400;
const JPEG_QUALITY = 0.82;
const MAX_RAW_FILE_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB

const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

function readFileAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image. Please try a JPG, PNG, or WebP image.'));
    img.src = src;
  });
}

/**
 * Validates and compresses a student's uploaded solution image so it remains
 * crisp for handwriting/equation OCR while staying lightweight for API calls.
 */
export async function processSolutionImage(file: File): Promise<SolutionImage> {
  if (!file.type.startsWith('image/') && !ALLOWED_TYPES.has(file.type)) {
    throw new Error('Please upload a valid image file (JPG, PNG, or WebP).');
  }

  if (file.size > MAX_RAW_FILE_SIZE_BYTES) {
    throw new Error('Image is too large (max 15 MB). Please choose a smaller photo.');
  }

  const rawDataUrl = await readFileAsDataURL(file);
  const img = await loadImage(rawDataUrl);

  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;

  if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
    if (width >= height) {
      height = Math.round((height * MAX_DIMENSION) / width);
      width = MAX_DIMENSION;
    } else {
      width = Math.round((width * MAX_DIMENSION) / height);
      height = MAX_DIMENSION;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      dataUrl: rawDataUrl,
      mimeType: file.type || 'image/jpeg',
      name: file.name || 'solution-image.jpg',
      size: file.size,
    };
  }

  // Fill white background before drawing so transparent PNGs remain legible
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  const outputMimeType = 'image/jpeg';
  const compressedDataUrl = canvas.toDataURL(outputMimeType, JPEG_QUALITY);
  const approxBytes = Math.round(((compressedDataUrl.length - compressedDataUrl.indexOf(',') - 1) * 3) / 4);

  return {
    id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    dataUrl: compressedDataUrl,
    mimeType: outputMimeType,
    name: file.name || `solution-${new Date().toLocaleTimeString()}.jpg`,
    size: approxBytes,
  };
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
