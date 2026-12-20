/**
 * Client-side image quality inspector & smart compressor.
 * Checks resolution, lighting (average brightness), contrast, and Laplacian-based sharpness
 * before sending label photos to the AI extraction Edge Function.
 */

export interface ClientImageCheck {
  width: number;
  height: number;
  brightness: number; // 0-255
  sharpness: number; // variance of Laplacian proxy
  qualityScore: number; // 0-100
  status: 'good' | 'caution' | 'poor';
  issues: string[];
  guidance: string;
}

export async function processAndInspectImage(
  file: File,
  maxDimension = 1600,
  quality = 0.86
): Promise<{ dataUrl: string; check: ClientImageCheck }> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable in this browser.');

    ctx.drawImage(img, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', quality);

    // Inspect a downsampled copy for fast sharpness & lighting estimation
    const sampleSize = 256;
    const sScale = Math.min(1, sampleSize / Math.max(width, height));
    const sw = Math.max(16, Math.round(width * sScale));
    const sh = Math.max(16, Math.round(height * sScale));
    const sampleCanvas = document.createElement('canvas');
    sampleCanvas.width = sw;
    sampleCanvas.height = sh;
    const sCtx = sampleCanvas.getContext('2d');
    if (!sCtx) {
      return {
        dataUrl,
        check: {
          width,
          height,
          brightness: 128,
          sharpness: 100,
          qualityScore: 80,
          status: 'good',
          issues: [],
          guidance: 'Make sure the ingredients and nutrition information are clearly visible.',
        },
      };
    }
    sCtx.drawImage(canvas, 0, 0, sw, sh);
    const pixels = sCtx.getImageData(0, 0, sw, sh).data;

    const gray = new Float32Array(sw * sh);
    let sum = 0;
    for (let i = 0; i < sw * sh; i++) {
      const idx = i * 4;
      const g = 0.299 * pixels[idx] + 0.587 * pixels[idx + 1] + 0.114 * pixels[idx + 2];
      gray[i] = g;
      sum += g;
    }
    const brightness = sum / (sw * sh);

    // Variance of discrete Laplacian (sharpness metric)
    let lapSum = 0;
    let lapSqSum = 0;
    let count = 0;
    for (let y = 1; y < sh - 1; y++) {
      for (let x = 1; x < sw - 1; x++) {
        const i = y * sw + x;
        const lap = gray[i - 1] + gray[i + 1] + gray[i - sw] + gray[i + sw] - 4 * gray[i];
        lapSum += lap;
        lapSqSum += lap * lap;
        count++;
      }
    }
    const lapMean = lapSum / Math.max(1, count);
    const sharpness = lapSqSum / Math.max(1, count) - lapMean * lapMean;

    const issues: string[] = [];
    let score = 100;

    if (img.naturalWidth < 500 || img.naturalHeight < 500) {
      issues.push('Low resolution — small label text may be hard to read.');
      score -= 30;
    }
    if (brightness < 60) {
      issues.push('Image looks too dark. Move to brighter, even lighting.');
      score -= 28;
    } else if (brightness > 228) {
      issues.push('Image looks overexposed or washed out by glare.');
      score -= 22;
    }
    if (sharpness < 110) {
      issues.push('Image may be slightly blurry or low contrast.');
      score -= 32;
    } else if (sharpness < 240) {
      issues.push('Check that fine print on the ingredients panel looks sharp.');
      score -= 10;
    }

    score = Math.max(10, Math.min(100, score));
    const status: ClientImageCheck['status'] = score >= 75 ? 'good' : score >= 50 ? 'caution' : 'poor';
    const guidance =
      status === 'good'
        ? 'Photo looks clear. Confirm when ready.'
        : 'Make sure the ingredients and nutrition information are clearly visible, well-lit, and in focus.';

    return {
      dataUrl,
      check: {
        width: img.naturalWidth,
        height: img.naturalHeight,
        brightness: Math.round(brightness),
        sharpness: Math.round(sharpness),
        qualityScore: score,
        status,
        issues,
        guidance,
      },
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode the selected image file.'));
    img.src = src;
  });
}
