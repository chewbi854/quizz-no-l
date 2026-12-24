import {
  AVATAR_PHOTO_DATA_URL_RE,
  MAX_AVATAR_PHOTO_DATA_URL_LENGTH,
} from '../../../shared/constants.ts';

export interface SquareCropRect {
  sx: number;
  sy: number;
  size: number;
}

export interface PhotoTransformOptions {
  /** Rotation clockwise in degrees (0, 90, 180, 270). */
  rotationDeg?: 0 | 90 | 180 | 270;
  /** Flip horizontally (useful for front-facing selfie cameras). */
  mirror?: boolean;
  /** Target max data URL length to keep Socket.IO payloads fast on mobile networks. */
  maxDataUrlLength?: number;
}

const DEFAULT_TARGET_MAX_DATA_URL = 38_000;
const OUTPUT_SIZES = [224, 184, 148] as const;
const QUALITY_STEPS = [0.78, 0.65, 0.52] as const;
const MAX_INPUT_FILE_BYTES = 18 * 1024 * 1024;

export function isSafeAvatarPhotoDataUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  if (value.length === 0 || value.length > MAX_AVATAR_PHOTO_DATA_URL_LENGTH) return false;
  return AVATAR_PHOTO_DATA_URL_RE.test(value);
}

export function computeCenterSquareCrop(width: number, height: number): SquareCropRect {
  const safeW = Number.isFinite(width) && width > 0 ? width : 1;
  const safeH = Number.isFinite(height) && height > 0 ? height : 1;
  const size = Math.min(safeW, safeH);
  return {
    sx: Math.round((safeW - size) / 2),
    sy: Math.round((safeH - size) / 2),
    size: Math.max(1, Math.round(size)),
  };
}

export function normalizeRotationDeg(deg: number): 0 | 90 | 180 | 270 {
  const normalized = ((Math.round(deg / 90) * 90) % 360 + 360) % 360;
  if (normalized === 90 || normalized === 180 || normalized === 270) {
    return normalized;
  }
  return 0;
}

export function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return 0;
  const base64 = dataUrl.slice(commaIdx + 1);
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

function encodeCanvasAdaptive(
  canvas: HTMLCanvasElement,
  mimeType: 'image/webp' | 'image/jpeg',
  maxLen: number
): string | null {
  for (const q of QUALITY_STEPS) {
    const out = canvas.toDataURL(mimeType, q);
    // Older Safari returns image/png when asked for image/webp; ignore fallback mismatches
    if (!out.startsWith(`data:${mimeType};base64,`)) {
      return null;
    }
    if (out.length <= maxLen && isSafeAvatarPhotoDataUrl(out)) {
      return out;
    }
  }
  return null;
}

function renderCroppedSquareCanvas(
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  outputSize: number,
  rotationDeg: 0 | 90 | 180 | 270,
  mirror: boolean
): HTMLCanvasElement {
  const crop = computeCenterSquareCrop(sourceWidth, sourceHeight);
  const canvas = document.createElement('canvas');
  canvas.width = outputSize;
  canvas.height = outputSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Impossible de préparer la photo sur cet appareil.');
  }

  // Warm navy background in case the uploaded PNG has transparent pixels
  ctx.fillStyle = '#0F1E3A';
  ctx.fillRect(0, 0, outputSize, outputSize);

  ctx.save();
  ctx.translate(outputSize / 2, outputSize / 2);
  if (rotationDeg !== 0) {
    ctx.rotate((rotationDeg * Math.PI) / 180);
  }
  if (mirror) {
    ctx.scale(-1, 1);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    source,
    crop.sx,
    crop.sy,
    crop.size,
    crop.size,
    -outputSize / 2,
    -outputSize / 2,
    outputSize,
    outputSize
  );
  ctx.restore();
  return canvas;
}

export function encodeSourceToAvatarDataUrl(
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  options: PhotoTransformOptions = {}
): string {
  const rotationDeg = normalizeRotationDeg(options.rotationDeg ?? 0);
  const mirror = Boolean(options.mirror);
  const maxLen = Math.min(
    options.maxDataUrlLength ?? DEFAULT_TARGET_MAX_DATA_URL,
    MAX_AVATAR_PHOTO_DATA_URL_LENGTH
  );

  let lastFallback = '';
  for (const outputSize of OUTPUT_SIZES) {
    const canvas = renderCroppedSquareCanvas(
      source,
      sourceWidth,
      sourceHeight,
      outputSize,
      rotationDeg,
      mirror
    );

    const webp = encodeCanvasAdaptive(canvas, 'image/webp', maxLen);
    if (webp) return webp;

    const jpeg = encodeCanvasAdaptive(canvas, 'image/jpeg', maxLen);
    if (jpeg) return jpeg;

    lastFallback = canvas.toDataURL('image/jpeg', 0.48);
  }

  if (isSafeAvatarPhotoDataUrl(lastFallback)) {
    return lastFallback;
  }
  throw new Error('La photo n’a pas pu être compressée correctement.');
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Impossible de lire cette image.'));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Impossible de lire le fichier photo.'));
      }
    };
    reader.onerror = () => reject(new Error('Impossible de lire le fichier photo.'));
    reader.readAsDataURL(file);
  });
}

export async function processImageFileToAvatar(
  file: File,
  options: PhotoTransformOptions = {}
): Promise<string> {
  if (!file.type || !file.type.startsWith('image/')) {
    throw new Error('Sélectionnez une vraie photo (JPEG, PNG ou WebP).');
  }
  if (file.type === 'image/svg+xml') {
    throw new Error('Les fichiers SVG ne sont pas acceptés. Prenez une photo.');
  }
  if (file.size > MAX_INPUT_FILE_BYTES) {
    throw new Error('Cette photo est trop lourde (max 18 Mo).');
  }

  // Prefer createImageBitmap with EXIF orientation support (Safari 15+, Chrome, Firefox, Edge, Opera)
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      try {
        return encodeSourceToAvatarDataUrl(bitmap, bitmap.width, bitmap.height, options);
      } finally {
        bitmap.close?.();
      }
    } catch {
      // Fall back to standard Image loader on browsers without imageOrientation support
    }
  }

  const dataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(dataUrl);
  return encodeSourceToAvatarDataUrl(img, img.naturalWidth || img.width, img.naturalHeight || img.height, options);
}

export async function transformAvatarDataUrl(
  photoDataUrl: string,
  options: PhotoTransformOptions
): Promise<string> {
  if (!isSafeAvatarPhotoDataUrl(photoDataUrl)) {
    throw new Error('Photo invalide.');
  }
  const img = await loadImageElement(photoDataUrl);
  return encodeSourceToAvatarDataUrl(img, img.naturalWidth || img.width, img.naturalHeight || img.height, options);
}

export function captureVideoFrameToAvatar(
  video: HTMLVideoElement,
  options: PhotoTransformOptions = {}
): string {
  const width = video.videoWidth;
  const height = video.videoHeight;
  if (!width || !height) {
    throw new Error('La caméra n’est pas encore prête. Patientez une seconde.');
  }
  return encodeSourceToAvatarDataUrl(video, width, height, options);
}
