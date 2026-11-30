function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Gagal memuat gambar poster: ${src}`));
    img.src = src;
  });
}

export interface RenderPosterOptions {
  photoUrl: string;
  qrDataUrl: string;
  coupleNames: string;
  eventDate: string;
  venue: string;
  stationLabel: string;
  qrDisplayCode: string;
  directUrl: string;
}

export async function renderWeddingPosterPng(options: RenderPosterOptions): Promise<string> {
  const width = 1200;
  const height = 1800;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas tidak didukung pada perangkat ini.');
  }

  // Background Ivory Paper
  ctx.fillStyle = '#FAF9F7';
  ctx.fillRect(0, 0, width, height);

  // Subtle double editorial frame
  ctx.strokeStyle = '#D6D3CD';
  ctx.lineWidth = 3;
  ctx.strokeRect(48, 48, width - 96, height - 96);
  ctx.strokeStyle = '#E7E4DF';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(64, 64, width - 128, height - 128);

  // Header Typography
  ctx.textAlign = 'center';
  ctx.fillStyle = '#52525B';
  ctx.font = '600 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('GALERI MOMEN PERNIKAHAN', width / 2, 140);

  ctx.fillStyle = '#18181B';
  ctx.font = '600 76px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(options.coupleNames, width / 2, 224);

  ctx.fillStyle = '#52525B';
  ctx.font = '500 24px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`${options.eventDate}  ·  ${options.venue}`, width / 2, 276);

  // Couple Portrait Frame
  const frameX = 140;
  const frameY = 328;
  const frameW = width - 280;
  const frameH = 820;

  ctx.save();
  ctx.fillStyle = '#EDEAE4';
  ctx.fillRect(frameX, frameY, frameW, frameH);

  try {
    const coupleImg = await loadImage(options.photoUrl);
    const imgRatio = coupleImg.width / coupleImg.height;
    const boxRatio = frameW / frameH;
    let drawW = frameW;
    let drawH = frameH;
    let drawX = frameX;
    let drawY = frameY;

    if (imgRatio > boxRatio) {
      drawH = frameH;
      drawW = frameH * imgRatio;
      drawX = frameX - (drawW - frameW) / 2;
    } else {
      drawW = frameW;
      drawH = frameW / imgRatio;
      // Keep top-focused framing so heads/crowns remain cleanly visible
      drawY = frameY - Math.max(0, (drawH - frameH) * 0.12);
    }

    ctx.beginPath();
    ctx.rect(frameX, frameY, frameW, frameH);
    ctx.clip();
    ctx.drawImage(coupleImg, drawX, drawY, drawW, drawH);
  } catch {
    ctx.fillStyle = '#2F5E4E';
    ctx.font = '600 36px "Cormorant Garamond", Georgia, serif';
    ctx.fillText(options.coupleNames, width / 2, frameY + frameH / 2);
  }
  ctx.restore();

  ctx.strokeStyle = '#D6D3CD';
  ctx.lineWidth = 2;
  ctx.strokeRect(frameX, frameY, frameW, frameH);

  // Lower Callout + QR Card Strip
  const footerTop = 1196;
  ctx.fillStyle = '#18181B';
  ctx.font = '600 38px "Cormorant Garamond", Georgia, serif';
  ctx.fillText('Pindai QR untuk Langsung Mengunggah Foto', width / 2, footerTop + 44);

  ctx.fillStyle = '#52525B';
  ctx.font = '400 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    'Kamera HP terbuka otomatis tanpa daftar · Dilindungi watermark hak cipta',
    width / 2,
    footerTop + 88
  );

  // QR Box
  const qrSize = 310;
  const qrX = width / 2 - qrSize / 2;
  const qrY = footerTop + 124;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(qrX - 18, qrY - 18, qrSize + 36, qrSize + 36);
  ctx.strokeStyle = '#D4D4D8';
  ctx.lineWidth = 2;
  ctx.strokeRect(qrX - 18, qrY - 18, qrSize + 36, qrSize + 36);

  const qrImg = await loadImage(options.qrDataUrl);
  ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

  // Station Label & Code
  ctx.fillStyle = '#2F5E4E';
  ctx.font = '700 26px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(options.stationLabel, width / 2, qrY + qrSize + 68);

  ctx.fillStyle = '#71717A';
  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.fillText(
    `${options.qrDisplayCode}  ·  ${options.directUrl.replace(/^https?:\/\//, '').slice(0, 62)}`,
    width / 2,
    qrY + qrSize + 104
  );

  return canvas.toDataURL('image/png');
}
