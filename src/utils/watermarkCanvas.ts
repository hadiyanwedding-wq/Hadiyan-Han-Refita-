import type { PhotoFrameStyle } from './weddingRules';

export interface ActiveFrameRenderOptions {
  style: PhotoFrameStyle;
  accentColor: string;
  footerText: string;
  overlayImage?: HTMLImageElement | null;
}

export async function applyWatermarkToImageSource(
  source: HTMLImageElement | HTMLVideoElement,
  options: {
    watermarkEnabled: boolean;
    watermarkText: string;
    maxDimension?: number;
    targetOrientation?: 'portrait' | 'landscape';
    frame?: ActiveFrameRenderOptions | null;
  }
): Promise<string> {
  const maxDim = options.maxDimension ?? 1600;

  const srcWidth =
    source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
  const srcHeight =
    source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;

  if (!srcWidth || !srcHeight) {
    throw new Error('Dimensi gambar belum siap.');
  }

  let sx = 0;
  let sy = 0;
  let sw = srcWidth;
  let sh = srcHeight;

  if (options.targetOrientation) {
    const targetAspect = options.targetOrientation === 'portrait' ? 3 / 4 : 4 / 3;
    const srcAspect = srcWidth / srcHeight;
    if (srcAspect > targetAspect + 0.005) {
      sw = Math.max(1, Math.round(srcHeight * targetAspect));
      sx = Math.max(0, Math.round((srcWidth - sw) / 2));
    } else if (srcAspect < targetAspect - 0.005) {
      sh = Math.max(1, Math.round(srcWidth / targetAspect));
      sy = Math.max(0, Math.round((srcHeight - sh) / 2));
    }
  }

  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const photoW = Math.max(1, Math.round(sw * scale));
  const photoH = Math.max(1, Math.round(sh * scale));

  const frame = options.frame ?? null;
  const isPolaroid = frame?.style === 'polaroid';

  const sidePad = isPolaroid ? Math.max(26, Math.round(photoW * 0.055)) : 0;
  const topPad = isPolaroid ? Math.max(26, Math.round(photoW * 0.055)) : 0;
  const bottomPad = isPolaroid ? Math.max(82, Math.round(photoW * 0.16)) : 0;

  const width = photoW + sidePad * 2;
  const height = photoH + topPad + bottomPad;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas tidak tersedia di peramban ini.');
  }

  if (isPolaroid && frame) {
    // Warm cream Polaroid paper mat
    ctx.fillStyle = '#FAF8F3';
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = frame.accentColor || '#2F5E4E';
    ctx.lineWidth = Math.max(2, Math.round(width * 0.004));
    ctx.strokeRect(
      Math.round(sidePad * 0.45),
      Math.round(topPad * 0.45),
      width - Math.round(sidePad * 0.9),
      height - Math.round(topPad * 0.9)
    );
  }

  ctx.drawImage(source, sx, sy, sw, sh, sidePad, topPad, photoW, photoH);

  // Decorative or custom PNG frame overlay
  if (frame) {
    const accent = frame.accentColor || '#2F5E4E';

    if (frame.style === 'custom-png' && frame.overlayImage) {
      ctx.drawImage(frame.overlayImage, sidePad, topPad, photoW, photoH);
    } else if (frame.style === 'classic-double') {
      const outer = Math.max(16, Math.round(photoW * 0.028));
      const inner = outer + Math.max(8, Math.round(photoW * 0.012));

      // Subtle edge vignette at bottom for footer legibility
      const footerH = Math.max(58, Math.round(photoH * 0.11));
      const grad = ctx.createLinearGradient(0, photoH - footerH, 0, photoH);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(15,18,16,0.62)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, photoH - footerH, photoW, footerH);

      ctx.strokeStyle = 'rgba(255,255,255,0.88)';
      ctx.lineWidth = Math.max(2, Math.round(photoW * 0.0045));
      ctx.strokeRect(outer, outer, photoW - outer * 2, photoH - outer * 2);

      ctx.strokeStyle = accent;
      ctx.lineWidth = Math.max(1.5, Math.round(photoW * 0.0025));
      ctx.strokeRect(inner, inner, photoW - inner * 2, photoH - inner * 2);

      if (frame.footerText.trim()) {
        const fontSize = Math.max(16, Math.round(photoW * 0.027));
        ctx.font = `600 ${fontSize}px "Cormorant Garamond", Georgia, serif`;
        ctx.fillStyle = '#FAF8F3';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.shadowColor = 'rgba(0,0,0,0.6)';
        ctx.shadowBlur = 8;
        const watermarkOffset =
          options.watermarkEnabled && options.watermarkText.trim().length > 0
            ? Math.round(photoW * 0.032)
            : 0;
        ctx.fillText(
          frame.footerText,
          photoW / 2,
          photoH - inner - Math.round(outer * 0.45) - watermarkOffset
        );
        ctx.shadowBlur = 0;
      }
    } else if (frame.style === 'corner-ornament') {
      const m = Math.max(18, Math.round(photoW * 0.032));
      const arm = Math.max(36, Math.round(photoW * 0.095));
      const lw = Math.max(3, Math.round(photoW * 0.006));

      ctx.strokeStyle = accent;
      ctx.lineWidth = lw;
      ctx.lineCap = 'square';

      const corners: Array<[number, number, number, number]> = [
        [m, m, 1, 1],
        [photoW - m, m, -1, 1],
        [m, photoH - m, 1, -1],
        [photoW - m, photoH - m, -1, -1],
      ];
      for (const [cx, cy, dx, dy] of corners) {
        ctx.beginPath();
        ctx.moveTo(cx, cy + dy * arm);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx + dx * arm, cy);
        ctx.stroke();
      }

      if (frame.footerText.trim()) {
        const pillFont = Math.max(15, Math.round(photoW * 0.025));
        ctx.font = `600 ${pillFont}px "Cormorant Garamond", Georgia, serif`;
        const tw = ctx.measureText(frame.footerText).width;
        const boxW = Math.min(photoW - m * 3, tw + Math.round(pillFont * 2.2));
        const boxH = Math.round(pillFont * 1.9);
        const boxX = (photoW - boxW) / 2;
        const boxY = photoH - m - boxH + Math.round(lw);

        ctx.fillStyle = 'rgba(250, 248, 243, 0.92)';
        ctx.fillRect(boxX, boxY, boxW, boxH);
        ctx.strokeStyle = accent;
        ctx.lineWidth = Math.max(1.5, Math.round(lw * 0.55));
        ctx.strokeRect(boxX, boxY, boxW, boxH);

        ctx.fillStyle = '#232522';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(frame.footerText, photoW / 2, boxY + boxH / 2 + 1, boxW - 16);
      }
    } else if (isPolaroid && frame.footerText.trim()) {
      const capFont = Math.max(18, Math.round(photoW * 0.036));
      ctx.font = `600 ${capFont}px "Cormorant Garamond", Georgia, serif`;
      ctx.fillStyle = '#232522';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        frame.footerText,
        width / 2,
        topPad + photoH + Math.round(bottomPad * 0.44),
        photoW - 16
      );
    }
  }

  // Automatic copyright watermark
  if (options.watermarkEnabled && options.watermarkText.trim().length > 0) {
    if (isPolaroid) {
      const wmFont = Math.max(12, Math.round(photoW * 0.019));
      ctx.font = `500 ${wmFont}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = '#5C5F58';
      ctx.fillText(
        options.watermarkText,
        width / 2,
        height - Math.max(14, Math.round(bottomPad * 0.16)),
        photoW
      );
    } else {
      const padding = Math.max(14, Math.round(photoW * 0.025));
      let fontSize = Math.max(10, Math.round(photoW * 0.02));
      const brandLabel = 'Lumina Wedding';
      const maxTotalTextWidth = photoW - padding * 2;

      ctx.font = `500 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
      const wmWidth = ctx.measureText(options.watermarkText).width;
      ctx.font = `italic 600 ${Math.round(fontSize * 1.1)}px "Cormorant Garamond", Georgia, serif`;
      const brandWidth = ctx.measureText(brandLabel).width;

      const showBrand = photoW >= 520 && wmWidth + brandWidth + padding <= maxTotalTextWidth;
      if (!showBrand && wmWidth > maxTotalTextWidth) {
        fontSize = Math.max(9, Math.floor((fontSize * maxTotalTextWidth) / wmWidth));
      }

      if (!frame || frame.style === 'corner-ornament' || frame.style === 'custom-png') {
        const scrimHeight = Math.round(fontSize * 3.1);
        const gradient = ctx.createLinearGradient(0, photoH - scrimHeight, 0, photoH);
        gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
        gradient.addColorStop(1, 'rgba(12, 14, 13, 0.56)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, photoH - scrimHeight, photoW, scrimHeight);
      }

      const classicInner =
        Math.max(16, Math.round(photoW * 0.028)) + Math.max(8, Math.round(photoW * 0.012));
      const yPos =
        frame?.style === 'classic-double'
          ? photoH - classicInner - Math.max(8, Math.round(photoW * 0.01))
          : frame?.style === 'corner-ornament'
          ? photoH - Math.max(10, Math.round(padding * 0.45))
          : photoH - Math.max(10, Math.round(padding * 0.75));

      ctx.font = `500 ${fontSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.textBaseline = 'bottom';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 8;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';

      if (showBrand) {
        ctx.textAlign = 'right';
        ctx.fillText(options.watermarkText, photoW - padding, yPos, maxTotalTextWidth - brandWidth - padding);

        ctx.textAlign = 'left';
        ctx.font = `italic 600 ${Math.round(fontSize * 1.1)}px "Cormorant Garamond", Georgia, serif`;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
        ctx.fillText(brandLabel, padding, yPos);
      } else {
        ctx.textAlign = 'center';
        ctx.fillText(options.watermarkText, photoW / 2, yPos, maxTotalTextWidth);
      }
      ctx.shadowBlur = 0;
    }
  }

  return canvas.toDataURL('image/jpeg', 0.88);
}

export function loadImageFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Gagal memuat berkas gambar.'));
    reader.readAsDataURL(file);
  });
}

export function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat overlay frame gambar.'));
    img.src = url;
  });
}

export async function readUploadedFrameDesignAsDataUrl(file: File): Promise<string> {
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Ukuran file desain frame maksimal 5 MB.');
  }

  const lowerName = file.name.toLowerCase();
  const isSvg = file.type === 'image/svg+xml' || lowerName.endsWith('.svg');
  const isPngOrWebp =
    file.type === 'image/png' ||
    file.type === 'image/webp' ||
    lowerName.endsWith('.png') ||
    lowerName.endsWith('.webp');
  const isJpeg =
    file.type === 'image/jpeg' ||
    file.type === 'image/jpg' ||
    lowerName.endsWith('.jpg') ||
    lowerName.endsWith('.jpeg');

  if (!isSvg && !isPngOrWebp && !isJpeg) {
    throw new Error('Format file harus berupa PNG, WebP, JPG, atau SVG.');
  }

  if (isPngOrWebp) {
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Gagal membaca file desain frame.'));
      reader.readAsDataURL(file);
    });
  }

  // Safely rasterize SVG or JPEG to PNG data URL in-browser
  const img = await loadImageFile(file);
  const w = Math.min(1800, Math.max(400, img.naturalWidth || 1200));
  const h = Math.min(1800, Math.max(400, img.naturalHeight || 1600));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas tidak tersedia di peramban ini.');
  }
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/png');
}

