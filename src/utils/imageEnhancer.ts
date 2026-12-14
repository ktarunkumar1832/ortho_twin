export interface ImageEnhancementOptions {
  windowLevel: number; // -100 to 700
  windowWidth: number; // 400 to 2400
  sharpen: number; // 0 to 100
  clarity: number; // 0 to 100
  invert: boolean;
  shiftX: number; // px
  shiftY: number; // px
  zoom: number; // 0.6 to 2.4
  rotateDeg: number; // -30 to 30
}

export function renderEnhancedImageToCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  targetCanvas: HTMLCanvasElement,
  opts: ImageEnhancementOptions
): void {
  const ctx = targetCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  const w = targetCanvas.width;
  const h = targetCanvas.height;

  ctx.fillStyle = '#030508';
  ctx.fillRect(0, 0, w, h);

  const srcW = source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  const srcH = source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;
  if (!srcW || !srcH) return;

  const fitScale = Math.min(w / srcW, h / srcH);
  const drawW = srcW * fitScale;
  const drawH = srcH * fitScale;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(w / 2 + opts.shiftX, h / 2 + opts.shiftY);
  ctx.rotate((opts.rotateDeg * Math.PI) / 180);
  ctx.scale(opts.zoom, opts.zoom);
  ctx.drawImage(source, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const totalPixels = w * h;

  // Step 1: Window Level / Window Width + Clarity S-Curve + Invert
  const contrastFactor = 1500 / Math.max(400, opts.windowWidth);
  const brightnessOffset = ((350 - opts.windowLevel) / 800) * 110;
  const clarityGain = 1 + (opts.clarity / 100) * 0.75;

  const grayBuffer = new Float32Array(totalPixels);

  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    // Brightness / Window contrast
    r = (r - 128) * contrastFactor + 128 + brightnessOffset;
    g = (g - 128) * contrastFactor + 128 + brightnessOffset;
    b = (b - 128) * contrastFactor + 128 + brightnessOffset;

    // Local clarity S-curve around midtone
    if (opts.clarity > 0) {
      r = 128 + (r - 128) * clarityGain;
      g = 128 + (g - 128) * clarityGain;
      b = 128 + (b - 128) * clarityGain;
    }

    if (opts.invert) {
      r = 255 - r;
      g = 255 - g;
      b = 255 - b;
    }

    r = r < 0 ? 0 : r > 255 ? 255 : r;
    g = g < 0 ? 0 : g > 255 ? 255 : g;
    b = b < 0 ? 0 : b > 255 ? 255 : b;

    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    grayBuffer[p] = 0.299 * r + 0.587 * g + 0.114 * b;
  }

  // Step 2: 3x3 Unsharp Mask Convolution for crisp cortical bone & screw thread clarity
  if (opts.sharpen > 0) {
    const amount = (opts.sharpen / 100) * 1.45;
    const copy = new Uint8ClampedArray(data);

    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const idx = row + x;
        const center = grayBuffer[idx];
        const avgNeighbors =
          (grayBuffer[idx - w] +
            grayBuffer[idx + w] +
            grayBuffer[idx - 1] +
            grayBuffer[idx + 1] +
            grayBuffer[idx - w - 1] +
            grayBuffer[idx - w + 1] +
            grayBuffer[idx + w - 1] +
            grayBuffer[idx + w + 1]) *
          0.125;

        const detail = (center - avgNeighbors) * amount;
        const p4 = idx * 4;
        data[p4] = Math.max(0, Math.min(255, copy[p4] + detail));
        data[p4 + 1] = Math.max(0, Math.min(255, copy[p4 + 1] + detail));
        data[p4 + 2] = Math.max(0, Math.min(255, copy[p4 + 2] + detail));
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
}
