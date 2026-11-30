import {
  COLLAGE_SOCIAL_PRESETS,
  computeCollageCells,
  type CollageLayoutStyle,
  type CollagePresetId,
  type CollageThemeId,
  type PhotoRecord,
} from './weddingRules';
import { loadImageFromUrl } from './watermarkCanvas';

export interface RenderCollageOptions {
  photos: PhotoRecord[];
  presetId: CollagePresetId;
  layout: CollageLayoutStyle;
  theme: CollageThemeId;
  gap: number;
  titleText: string;
  subtitleText: string;
  showHeader: boolean;
  showWatermarkFooter: boolean;
  coupleNames: string;
  eventDate: string;
}

const THEME_PALETTES: Record<
  CollageThemeId,
  {
    bg: string;
    cardBg: string;
    border: string;
    title: string;
    subtitle: string;
    accent: string;
  }
> = {
  ivory: {
    bg: '#F5F3EE',
    cardBg: '#FDFCF9',
    border: '#DCD7CC',
    title: '#232522',
    subtitle: '#5C5F58',
    accent: '#2F5E4E',
  },
  white: {
    bg: '#FFFFFF',
    cardBg: '#FFFFFF',
    border: '#E4E4E7',
    title: '#18181B',
    subtitle: '#52525B',
    accent: '#2F5E4E',
  },
  sage: {
    bg: '#23473B',
    cardBg: '#FAF8F3',
    border: '#8AB0A0',
    title: '#FAF8F3',
    subtitle: '#D5E3DC',
    accent: '#E3C58F',
  },
  charcoal: {
    bg: '#131715',
    cardBg: '#1C221F',
    border: '#2E3833',
    title: '#F2EFE9',
    subtitle: '#A9AEA5',
    accent: '#97C4B1',
  },
};

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const sw0 = img.naturalWidth || dw;
  const sh0 = img.naturalHeight || dh;
  const srcAspect = sw0 / sh0;
  const dstAspect = dw / dh;

  let sx = 0;
  let sy = 0;
  let sw = sw0;
  let sh = sh0;

  if (srcAspect > dstAspect) {
    sw = sh0 * dstAspect;
    sx = (sw0 - sw) / 2;
  } else {
    sh = sw0 / dstAspect;
    sy = (sh0 - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export async function renderSocialCollagePng(options: RenderCollageOptions): Promise<string> {
  const preset =
    COLLAGE_SOCIAL_PRESETS.find((p) => p.id === options.presetId) || COLLAGE_SOCIAL_PRESETS[0];

  const selectedPhotos = options.photos.slice(0, 9);
  if (selectedPhotos.length === 0) {
    throw new Error('Pilih minimal 1 foto untuk membuat kolase media sosial.');
  }

  const width = preset.width;
  const height = preset.height;
  const palette = THEME_PALETTES[options.theme] || THEME_PALETTES.ivory;

  const isWide = width > height;
  const padding = isWide ? 36 : 48;
  const headerHeight = options.showHeader ? (isWide ? 78 : 112) : 0;
  const footerHeight = options.showWatermarkFooter ? (isWide ? 44 : 58) : 0;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas tidak tersedia di peramban ini.');
  }

  // Background fill
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative outer hairline
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, width - 36, height - 36);

  // Header typography
  if (options.showHeader) {
    const titleSize = isWide ? 36 : 46;
    const subSize = isWide ? 18 : 21;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = palette.title;
    ctx.font = `600 ${titleSize}px "Cormorant Garamond", Georgia, serif`;
    ctx.fillText(
      options.titleText.trim() || options.coupleNames,
      width / 2,
      padding + 4,
      width - padding * 2
    );

    ctx.fillStyle = palette.subtitle;
    ctx.font = `500 ${subSize}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(
      options.subtitleText.trim() || `${options.eventDate} · Galeri Momen Pernikahan`,
      width / 2,
      padding + titleSize + 12,
      width - padding * 2
    );
  }

  // Load images in parallel
  const loadedImages = await Promise.all(
    selectedPhotos.map(async (photo) => {
      try {
        const img = await loadImageFromUrl(photo.imageUrl);
        return { photo, img };
      } catch {
        return { photo, img: null };
      }
    })
  );

  const cells = computeCollageCells({
    count: loadedImages.length,
    canvasWidth: width,
    canvasHeight: height,
    headerHeight,
    footerHeight,
    padding,
    gap: options.gap,
    layout: options.layout,
  });

  const isPolaroid = options.layout === 'polaroid';
  const cornerRadius = isPolaroid ? 6 : 14;

  cells.forEach((cell, idx) => {
    const item = loadedImages[idx];
    if (!item) return;

    if (isPolaroid) {
      // Polaroid white card around each cell
      ctx.fillStyle = palette.cardBg;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.14)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 4;
      drawRoundedRectPath(ctx, cell.x, cell.y, cell.w, cell.h, 8);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;

      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const innerPad = Math.max(10, Math.round(Math.min(cell.w, cell.h) * 0.04));
      const bottomCaptionH = Math.max(28, Math.round(cell.h * 0.13));
      const imgX = cell.x + innerPad;
      const imgY = cell.y + innerPad;
      const imgW = Math.max(20, cell.w - innerPad * 2);
      const imgH = Math.max(20, cell.h - innerPad - bottomCaptionH);

      if (item.img) {
        ctx.save();
        drawRoundedRectPath(ctx, imgX, imgY, imgW, imgH, 4);
        ctx.clip();
        drawCoverImage(ctx, item.img, imgX, imgY, imgW, imgH);
        ctx.restore();
      }

      ctx.fillStyle = '#333632';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `500 ${Math.max(12, Math.round(bottomCaptionH * 0.42))}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(
        `${item.photo.guestName} · ${item.photo.category}`,
        cell.x + cell.w / 2,
        imgY + imgH + bottomCaptionH / 2,
        imgW - 8
      );
    } else {
      ctx.save();
      drawRoundedRectPath(ctx, cell.x, cell.y, cell.w, cell.h, cornerRadius);
      ctx.clip();

      if (item.img) {
        drawCoverImage(ctx, item.img, cell.x, cell.y, cell.w, cell.h);
      } else {
        ctx.fillStyle = palette.cardBg;
        ctx.fillRect(cell.x, cell.y, cell.w, cell.h);
      }
      ctx.restore();

      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 1.5;
      drawRoundedRectPath(ctx, cell.x, cell.y, cell.w, cell.h, cornerRadius);
      ctx.stroke();
    }
  });

  if (options.showWatermarkFooter) {
    const footerY = height - padding + (isWide ? 4 : 8);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = palette.subtitle;
    ctx.font = `500 ${isWide ? 16 : 19}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(
      `© ${options.coupleNames} · ${options.eventDate} · Dibagikan via Lumina Wedding`,
      width / 2,
      footerY,
      width - padding * 2
    );
  }

  return canvas.toDataURL('image/png');
}
