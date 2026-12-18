import imageCompression from 'browser-image-compression';

/**
 * Doctor profile image validation and compression powered by `browser-image-compression`.
 * - Pre-compression validation enforces supported formats (JPG, JPEG, PNG, WEBP) and non-empty files.
 * - Library compresses in a Web Worker within 512 x 512 px (~100-200 KB target), preserving aspect ratio and orientation.
 * - Post-compression validation enforces the backend's strict 2 MB upload limit.
 */

export const ALLOWED_IMAGE_MIME_TYPES = Object.freeze([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const ALLOWED_IMAGE_EXTENSIONS = Object.freeze([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
]);

export const MAX_UPLOADED_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB backend upload limit
export const MAX_PROFILE_IMAGE_DIMENSION = 512; // 512 x 512 px max
export const TARGET_IMAGE_MIN_BYTES = 100 * 1024; // 100 KB
export const TARGET_IMAGE_MAX_BYTES = 200 * 1024; // 200 KB
export const TARGET_IMAGE_SIZE_MB = 0.195; // ~200 KB target for browser-image-compression

const MIME_ALIASES = {
  'image/jpg': 'image/jpeg',
  'image/pjpeg': 'image/jpeg',
};

const EXTENSION_TO_MIME = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

const MIME_TO_EXTENSION = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

/**
 * Normalizes browser-reported MIME type or infers from filename extension when MIME is blank.
 */
export function resolveImageMimeType(file) {
  if (!file) return '';
  const rawMime = String(file.type || '').trim().toLowerCase();
  if (rawMime) {
    return MIME_ALIASES[rawMime] || rawMime;
  }
  const name = String(file.name || '').trim().toLowerCase();
  const extMatch = name.match(/\.[a-z0-9]+$/);
  return extMatch ? EXTENSION_TO_MIME[extMatch[0]] || '' : '';
}

/**
 * Formats byte sizes cleanly for UI telemetry and validation messages.
 */
export function formatBytes(bytes) {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num <= 0) return '0 B';
  if (num < 1024) return `${Math.round(num)} B`;
  if (num < 1024 * 1024) {
    const kb = num / 1024;
    return `${kb >= 100 ? Math.round(kb) : kb.toFixed(1)} KB`;
  }
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Validates image file format (JPG, JPEG, PNG, WEBP) and non-empty readability,
 * plus optional byte-size check (enforced AFTER compression for the 2 MB upload limit).
 * @param {File|Blob} file
 * @param {{ skipSizeCheck?: boolean, maxBytes?: number }} [options]
 * @returns {{ valid: boolean, error: string|null, mimeType?: string }}
 */
export function validateImageFile(file, options = {}) {
  const { skipSizeCheck = false, maxBytes = MAX_UPLOADED_IMAGE_BYTES } = options;
  if (!file || typeof file.size !== 'number') {
    return { valid: false, error: 'Please select a valid image file.' };
  }

  const normalizedMime = resolveImageMimeType(file);
  const name = String(file.name || '').trim().toLowerCase();
  const extMatch = name.match(/\.[a-z0-9]+$/);
  const hasAllowedExtension = extMatch ? ALLOWED_IMAGE_EXTENSIONS.includes(extMatch[0]) : true;

  if (!ALLOWED_IMAGE_MIME_TYPES.includes(normalizedMime) || !hasAllowedExtension) {
    return {
      valid: false,
      error: 'Unsupported file format. Please upload a JPG, JPEG, PNG, or WEBP image.',
    };
  }

  if (file.size <= 0) {
    return { valid: false, error: 'The selected image file is empty or unreadable.' };
  }

  if (!skipSizeCheck && Number.isFinite(maxBytes) && file.size > maxBytes) {
    const limitLabel = maxBytes === MAX_UPLOADED_IMAGE_BYTES ? '2 MB' : formatBytes(maxBytes);
    return {
      valid: false,
      error: `Image size (${formatBytes(file.size)}) exceeds the ${limitLabel} maximum upload limit.`,
    };
  }

  return { valid: true, error: null, mimeType: normalizedMime };
}

/**
 * Pre-compression format validation only so larger originals (1 MB, 3 MB, 7 MB, 12 MB+)
 * are compressed automatically before applying the 2 MB upload limit.
 */
export function validateImageFormat(file) {
  return validateImageFile(file, { skipSizeCheck: true });
}

function buildOutputFilename(originalName, mimeType) {
  const ext = MIME_TO_EXTENSION[mimeType] || '.jpg';
  const rawBase = String(originalName || 'doctor-profile')
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const baseName = rawBase || 'doctor-profile';
  return `${baseName}-optimized${ext}`;
}

async function readImageDimensions(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      const dims = { width: bitmap.width, height: bitmap.height };
      bitmap.close?.();
      return dims;
    } catch {
      // Fall back to Image or null if unsupported in current runtime
    }
  }
  if (typeof Image !== 'undefined' && typeof URL?.createObjectURL === 'function') {
    try {
      return await new Promise((resolve) => {
        const objectUrl = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          URL.revokeObjectURL(objectUrl);
          resolve({ width: img.naturalWidth || img.width || 0, height: img.naturalHeight || img.height || 0 });
        };
        img.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          resolve(null);
        };
        img.src = objectUrl;
      });
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Validates format, compresses via `browser-image-compression` (512 x 512 max, ~100-200 KB target,
 * Web Worker enabled, aspect ratio and orientation preserved), and enforces <= 2 MB output size.
 *
 * @param {File|Blob} file
 * @param {{ maxDimension?: number, maxSizeMB?: number, useWebWorker?: boolean, compressor?: Function }} [options]
 */
export async function compressProfileImage(file, options = {}) {
  const formatValidation = validateImageFormat(file);
  if (!formatValidation.valid) {
    throw new Error(formatValidation.error);
  }

  const sourceMime = formatValidation.mimeType;
  const maxDimension = Math.max(
    1,
    Number(options.maxDimension) || MAX_PROFILE_IMAGE_DIMENSION
  );
  const targetSizeMB =
    Number.isFinite(Number(options.maxSizeMB)) && Number(options.maxSizeMB) > 0
      ? Number(options.maxSizeMB)
      : TARGET_IMAGE_SIZE_MB;

  // Ensure File has explicit image/* MIME so browser-image-compression accepts files whose OS MIME was blank
  const sourceFileName = file.name || `doctor-profile${MIME_TO_EXTENSION[sourceMime] || '.jpg'}`;
  const inputFile =
    file instanceof File && String(file.type || '').toLowerCase() === sourceMime
      ? file
      : new File([file], sourceFileName, {
          type: sourceMime,
          lastModified: file.lastModified || Date.now(),
        });

  const runCompressor = options.compressor || imageCompression;

  let compressedBlob = await runCompressor(inputFile, {
    maxSizeMB: targetSizeMB,
    maxWidthOrHeight: maxDimension,
    useWebWorker: options.useWebWorker !== false,
    maxIteration: options.maxIteration ?? 12,
    initialQuality: options.initialQuality ?? 0.85,
    alwaysKeepResolution: false,
    preserveExif: false,
  });

  // Fallback to WebP if a complex PNG stayed over 2 MB after primary pass
  if (compressedBlob && compressedBlob.size > MAX_UPLOADED_IMAGE_BYTES && sourceMime === 'image/png') {
    const webpRetry = await runCompressor(inputFile, {
      maxSizeMB: targetSizeMB,
      maxWidthOrHeight: maxDimension,
      useWebWorker: options.useWebWorker !== false,
      maxIteration: options.maxIteration ?? 12,
      initialQuality: 0.82,
      fileType: 'image/webp',
      alwaysKeepResolution: false,
      preserveExif: false,
    });
    if (webpRetry && webpRetry.size < compressedBlob.size) {
      compressedBlob = webpRetry;
    }
  }

  const outMime = resolveImageMimeType(compressedBlob) || sourceMime;
  if (!(compressedBlob instanceof Blob)) {
    throw new Error('Image compression failed to produce a valid image file.');
  }
  const outputFile = new File([compressedBlob], buildOutputFilename(sourceFileName, outMime), {
    type: outMime,
    lastModified: Date.now(),
  });

  // Enforce strict 2 MB upload limit AFTER compression
  const outputValidation = validateImageFile(outputFile, {
    maxBytes: MAX_UPLOADED_IMAGE_BYTES,
  });
  if (!outputValidation.valid) {
    throw new Error(
      `Compressed ${outputValidation.error ? outputValidation.error.charAt(0).toLowerCase() + outputValidation.error.slice(1) : 'image exceeds the 2 MB maximum upload limit.'}`
    );
  }

  const dims = await readImageDimensions(outputFile);
  const previewUrl =
    typeof URL?.createObjectURL === 'function' ? URL.createObjectURL(outputFile) : '';

  return {
    file: outputFile,
    blob: outputFile,
    previewUrl,
    width: dims?.width ?? maxDimension,
    height: dims?.height ?? maxDimension,
    originalSize: file.size,
    compressedSize: outputFile.size,
    mimeType: outMime,
    wasResized: true,
    wasCompressed: outputFile.size < file.size,
  };
}

export default {
  ALLOWED_IMAGE_MIME_TYPES,
  ALLOWED_IMAGE_EXTENSIONS,
  MAX_UPLOADED_IMAGE_BYTES,
  MAX_PROFILE_IMAGE_DIMENSION,
  TARGET_IMAGE_MIN_BYTES,
  TARGET_IMAGE_MAX_BYTES,
  TARGET_IMAGE_SIZE_MB,
  resolveImageMimeType,
  formatBytes,
  validateImageFile,
  validateImageFormat,
  compressProfileImage,
};
