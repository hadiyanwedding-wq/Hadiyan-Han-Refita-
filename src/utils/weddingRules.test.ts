import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDirectCameraUrl,
  buildGoogleCalendarLink,
  computeDailyAnalytics,
  deriveDriveConnectionStatus,
  evaluateQuotaStatus,
  formatGuestUploadNotification,
  formatWatermarkText,
  generateIcsCalendar,
  generateUniqueQrDisplayCode,
  generateUniqueQrId,
  getFontScalePercentage,
  parseUploadDeepLinkParams,
  sanitizeGuestId,
  validateAdminSettingsPatch,
  validateQrCodeInput,
  type PhotoRecord,
  type WeddingEvent,
} from './weddingRules';

test('evaluateQuotaStatus enforces per-guest and global limits and triggers low-quota warning', () => {
  const normal = evaluateQuotaStatus({
    guestUploadCount: 2,
    perGuestLimit: 5,
    totalPhotos: 10,
    globalLimit: 50,
    lowQuotaThresholdPercent: 80,
  });
  assert.equal(normal.canUpload, true);
  assert.equal(normal.guestRemaining, 3);
  assert.equal(normal.globalRemaining, 40);
  assert.equal(normal.isLowQuotaWarning, false);

  const guestBlocked = evaluateQuotaStatus({
    guestUploadCount: 5,
    perGuestLimit: 5,
    totalPhotos: 15,
    globalLimit: 50,
    lowQuotaThresholdPercent: 80,
  });
  assert.equal(guestBlocked.canUpload, false);
  assert.equal(guestBlocked.reason, 'guest_limit_reached');
  assert.equal(guestBlocked.guestRemaining, 0);

  const lowQuota = evaluateQuotaStatus({
    guestUploadCount: 1,
    perGuestLimit: 5,
    totalPhotos: 42,
    globalLimit: 50,
    lowQuotaThresholdPercent: 80,
  });
  assert.equal(lowQuota.canUpload, true);
  assert.equal(lowQuota.globalUsagePercent, 84);
  assert.equal(lowQuota.isLowQuotaWarning, true);

  const globalFull = evaluateQuotaStatus({
    guestUploadCount: 0,
    perGuestLimit: 5,
    totalPhotos: 50,
    globalLimit: 50,
    lowQuotaThresholdPercent: 80,
  });
  assert.equal(globalFull.canUpload, false);
  assert.equal(globalFull.reason, 'global_limit_reached');
  assert.equal(globalFull.isGlobalFull, true);
});

test('formatWatermarkText injects couple names, date, and guest credit', () => {
  const text = formatWatermarkText('Hadiyan & Han Refita', '5 Desember 2026', 'Dimas');
  assert.equal(text, '© Hadiyan & Han Refita · 5 Desember 2026 · Foto oleh Dimas');

  const custom = formatWatermarkText('Hadiyan & Han Refita', '5 Desember 2026', 'Ayu', '{couple} ({date}) — {guest}');
  assert.equal(custom, 'Hadiyan & Han Refita (5 Desember 2026) — Ayu');
});

test('formatGuestUploadNotification replaces couple, date, guest, and remaining tokens', () => {
  const res = formatGuestUploadNotification({
    coupleNames: 'Hadiyan & Han Refita',
    eventDate: '5 Desember 2026',
    guestName: 'Siti',
    guestRemaining: 4,
    titleTemplate: 'Terima Kasih, {guest}!',
    messageTemplate: 'Momen untuk {couple} ({date}) tersimpan. Sisa kuota Anda: {remaining} foto.',
  });
  assert.equal(res.title, 'Terima Kasih, Siti!');
  assert.equal(
    res.message,
    'Momen untuk Hadiyan & Han Refita (5 Desember 2026) tersimpan. Sisa kuota Anda: 4 foto.'
  );
});

test('computeDailyAnalytics aggregates watermark, drive sync, unique uploaders, and peak hour', () => {
  const samplePhotos: PhotoRecord[] = [
    {
      id: '1',
      guestId: 'g1',
      guestName: 'Ayu',
      caption: 'Akad',
      category: 'Akad',
      imageUrl: '/a.jpg',
      fileName: 'a.jpg',
      watermarked: true,
      createdAt: '2026-12-05T09:15:00',
      driveSynced: true,
    },
    {
      id: '2',
      guestId: 'g1',
      guestName: 'Ayu',
      caption: 'Cincin',
      category: 'Akad',
      imageUrl: '/b.jpg',
      fileName: 'b.jpg',
      watermarked: true,
      createdAt: '2026-12-05T09:40:00',
      driveSynced: false,
    },
    {
      id: '3',
      guestId: 'g2',
      guestName: 'Budi',
      caption: 'Toast',
      category: 'Resepsi',
      imageUrl: '/c.jpg',
      fileName: 'c.jpg',
      watermarked: false,
      createdAt: '2026-12-05T19:10:00',
      driveSynced: true,
    },
  ];

  const stats = computeDailyAnalytics(samplePhotos);
  assert.equal(stats.totalPhotos, 3);
  assert.equal(stats.uniqueUploaders, 2);
  assert.equal(stats.avgPhotosPerUploader, 1.5);
  assert.equal(stats.watermarkedCount, 2);
  assert.equal(stats.watermarkedPercent, 67);
  assert.equal(stats.driveSyncedCount, 2);
  assert.equal(stats.peakHourLabel, '09:00');
  assert.equal(stats.peakHourCount, 2);
});

test('generateIcsCalendar and buildGoogleCalendarLink produce valid calendar payloads', () => {
  const events: WeddingEvent[] = [
    {
      id: 'ev1',
      title: 'Akad Nikah',
      description: 'Prosesi sakral akad nikah',
      startTimeISO: '2026-12-05T09:00:00.000Z',
      endTimeISO: '2026-12-05T10:30:00.000Z',
      location: 'Glasshouse Conservatory, Jakarta',
      reminderMinutesBefore: 15,
    },
  ];

  const ics = generateIcsCalendar(events, 'Hadiyan & Han Refita');
  assert.ok(ics.includes('BEGIN:VCALENDAR'));
  assert.ok(ics.includes('SUMMARY:Akad Nikah — Hadiyan & Han Refita'));
  assert.ok(ics.includes('TRIGGER:-PT15M'));
  assert.ok(ics.includes('END:VCALENDAR'));

  const link = buildGoogleCalendarLink(events[0], 'Hadiyan & Han Refita');
  assert.ok(link.startsWith('https://calendar.google.com/calendar/render?'));
  assert.ok(link.includes('Akad+Nikah'));
});

test('validateAdminSettingsPatch and helpers reject invalid ranges and sanitize IDs', () => {
  assert.equal(getFontScalePercentage('xl'), '125%');
  assert.equal(sanitizeGuestId('guest_123!@#'), 'guest_123');

  const bad = validateAdminSettingsPatch({ perGuestLimit: 0 });
  assert.equal(bad.valid, false);

  const badNotif = validateAdminSettingsPatch({ guestUploadNotifTitle: 'A' });
  assert.equal(badNotif.valid, false);

  const ok = validateAdminSettingsPatch({
    coupleNames: 'Hadiyan & Han Refita',
    eventDate: '5 Desember 2026',
    perGuestLimit: 8,
    globalLimit: 200,
    watermarkEnabled: true,
    guestUploadNotifEnabled: true,
    guestUploadNotifTitle: 'Terima kasih {guest}!',
    guestUploadNotifMessage: 'Foto tersimpan untuk {couple}.',
  });
  assert.equal(ok.valid, true);
  assert.equal(ok.sanitized.coupleNames, 'Hadiyan & Han Refita');
  assert.equal(ok.sanitized.eventDate, '5 Desember 2026');
  assert.equal(ok.sanitized.perGuestLimit, 8);
  assert.equal(ok.sanitized.globalLimit, 200);
  assert.equal(ok.sanitized.guestUploadNotifEnabled, true);
});

test('deriveDriveConnectionStatus distinguishes disconnected, connected, and expired/unauthorized states', () => {
  assert.equal(
    deriveDriveConnectionStatus({ hasUser: false, hasToken: false }),
    'disconnected'
  );
  assert.equal(
    deriveDriveConnectionStatus({ hasUser: true, hasToken: true }),
    'connected'
  );
  assert.equal(
    deriveDriveConnectionStatus({ hasUser: true, hasToken: false }),
    'expired'
  );
  assert.equal(
    deriveDriveConnectionStatus({ hasUser: true, hasToken: true, isUnauthorizedError: true }),
    'expired'
  );
});

test('unique QR code generation, direct camera URL builder, and deep-link parser work cleanly', () => {
  const qrId = generateUniqueQrId('Meja VIP 01', '7k2p');
  assert.equal(qrId, 'qr-meja-vip-01-7k2p');

  const displayCode = generateUniqueQrDisplayCode('Meja VIP 01', '7k2p');
  assert.equal(displayCode, 'QR-MEJA-7K2P');

  const cameraUrl = buildDirectCameraUrl('https://wedding.example.com/', qrId, 'Resepsi');
  assert.equal(
    cameraUrl,
    'https://wedding.example.com/?mode=upload&camera=1&qr=qr-meja-vip-01-7k2p&category=Resepsi'
  );

  const parsed = parseUploadDeepLinkParams('?mode=upload&camera=1&qr=qr-meja-vip-01-7k2p&category=Resepsi');
  assert.deepEqual(parsed, {
    shouldOpenUpload: true,
    autoStartCamera: true,
    qrCodeId: 'qr-meja-vip-01-7k2p',
    presetCategory: 'Resepsi',
  });

  const parsedFallback = parseUploadDeepLinkParams('?qr=qr-pintu-masuk');
  assert.deepEqual(parsedFallback, {
    shouldOpenUpload: true,
    autoStartCamera: true,
    qrCodeId: 'qr-pintu-masuk',
    presetCategory: null,
  });

  const invalidQr = validateQrCodeInput({ label: 'A', defaultCategory: 'Akad' });
  assert.equal(invalidQr.valid, false);

  const validQr = validateQrCodeInput({ label: '  Poster Pintu Masuk  ', defaultCategory: 'Akad' });
  assert.equal(validQr.valid, true);
  assert.equal(validQr.label, 'Poster Pintu Masuk');
  assert.equal(validQr.defaultCategory, 'Akad');
});

import {
  deriveFrameNameFromFilename,
  formatFrameFooterText,
  formatHeroCopy,
  formatLowQuotaNotification,
  parseFrameImageDataUrl,
  validateFrameInput,
} from './weddingRules';

test('formatHeroCopy, formatLowQuotaNotification, and validateFrameInput work cleanly', () => {
  const hero = formatHeroCopy(
    'Pernikahan {couple} ({time})',
    'Default',
    {
      coupleNames: 'Hadiyan & Han Refita',
      eventDate: '5 Desember 2026',
      eventTime: '09:00 – 20:00 WIB',
      venue: 'Pendopo Botanical',
    }
  );
  assert.equal(hero, 'Pernikahan Hadiyan & Han Refita (09:00 – 20:00 WIB)');

  const footer = formatFrameFooterText('{couple} · {date} · {time}', {
    coupleNames: 'Hadiyan & Han Refita',
    eventDate: '5 Desember 2026',
    eventTime: '09:00 – 20:00 WIB',
    venue: 'Pendopo Botanical',
  });
  assert.equal(footer, 'Hadiyan & Han Refita · 5 Desember 2026 · 09:00 – 20:00 WIB');

  const lowQuota = formatLowQuotaNotification({
    coupleNames: 'Hadiyan & Han Refita',
    eventDate: '5 Desember 2026',
    used: 85,
    limit: 100,
    usagePercent: 85,
    isGlobalFull: false,
    titleTemplate: 'Limit {percent}% untuk {couple}',
    messageTemplate: 'Terpakai {used} dari {limit} foto (sisa {remaining}).',
  });
  assert.equal(lowQuota.title, 'Limit 85% untuk Hadiyan & Han Refita');
  assert.equal(lowQuota.message, 'Terpakai 85 dari 100 foto (sisa 15).');

  const settingsOk = validateAdminSettingsPatch({
    eventTime: '08:00 – 17:00 WIB',
    heroHeadline: 'Selamat Datang di {couple}',
    heroSubtitle: 'Silakan bagikan foto terbaik Anda.',
    lowQuotaNotifTitle: 'Kuota Hampir Penuh ({percent}%)',
    lowQuotaNotifMessage: 'Tersisa {remaining} slot foto lagi.',
  });
  assert.equal(settingsOk.valid, true);
  assert.equal(settingsOk.sanitized.eventTime, '08:00 – 17:00 WIB');

  const badFrame = validateFrameInput({ name: 'A', style: 'classic-double' });
  assert.equal(badFrame.valid, false);

  const badCustomPng = validateFrameInput({ name: 'Custom Bingkai', style: 'custom-png' });
  assert.equal(badCustomPng.valid, false);

  const goodFrame = validateFrameInput({
    name: 'Klasik Emas',
    style: 'polaroid',
    accentColor: '#B68D40',
    footerText: '{couple} · {date}',
  });
  assert.equal(goodFrame.valid, true);
  assert.equal(goodFrame.sanitized?.accentColor, '#B68D40');

  assert.equal(deriveFrameNameFromFilename('bingkai-emas_resepsi.png'), 'Bingkai Emas Resepsi');
  assert.equal(deriveFrameNameFromFilename('a.png'), 'Frame Kustom');

  const parsedValid = parseFrameImageDataUrl('data:image/png;base64,iVBORw0KGgo=');
  assert.equal(parsedValid.valid, true);
  assert.equal(parsedValid.ext, 'png');

  const parsedInvalid = parseFrameImageDataUrl('data:image/svg+xml;base64,PHN2Zz4=');
  assert.equal(parsedInvalid.valid, false);
});

import {
  sanitizeGalleryCategories,
  validateWeddingEventInput,
} from './weddingRules';

test('sanitizeGalleryCategories, dynamic analytics breakdown, and validateWeddingEventInput work cleanly', () => {
  const catBadEmpty = sanitizeGalleryCategories([]);
  assert.equal(catBadEmpty.valid, false);

  const catBadReserved = sanitizeGalleryCategories(['Semua', 'Akad']);
  assert.equal(catBadReserved.valid, false);

  const catGood = sanitizeGalleryCategories([' Akad ', 'Resepsi', 'akad', 'Photo Booth']);
  assert.equal(catGood.valid, true);
  assert.deepEqual(catGood.categories, ['Akad', 'Resepsi', 'Photo Booth']);

  const customAnalytics = computeDailyAnalytics(
    [
      {
        id: 'p1',
        guestId: 'g1',
        guestName: 'A',
        caption: 'B',
        category: 'Photo Booth',
        imageUrl: '/1.jpg',
        fileName: '1.jpg',
        watermarked: true,
        createdAt: '2026-12-05T10:00:00.000Z',
        driveSynced: false,
      },
    ],
    ['Akad', 'Photo Booth']
  );
  assert.equal(customAnalytics.categoryBreakdown.length, 2);
  assert.equal(customAnalytics.categoryBreakdown[1].category, 'Photo Booth');
  assert.equal(customAnalytics.categoryBreakdown[1].count, 1);

  const badEv = validateWeddingEventInput({
    title: 'X',
    startTimeISO: '2026-12-05T12:00',
    endTimeISO: '2026-12-05T11:00',
  });
  assert.equal(badEv.valid, false);

  const badOrder = validateWeddingEventInput({
    title: 'Resepsi Malam',
    startTimeISO: '2026-12-05T19:00',
    endTimeISO: '2026-12-05T18:00',
  });
  assert.equal(badOrder.valid, false);

  const goodEv = validateWeddingEventInput(
    {
      title: 'Resepsi Malam',
      startTimeISO: '2026-12-05T18:30',
      endTimeISO: '2026-12-05T20:30',
      reminderMinutesBefore: 20,
    },
    'Pendopo Utama'
  );
  assert.equal(goodEv.valid, true);
  assert.equal(goodEv.sanitized?.location, 'Pendopo Utama');
  assert.equal(goodEv.sanitized?.reminderMinutesBefore, 20);
});

import {
  COLLAGE_SOCIAL_PRESETS,
  computeCollageCells,
  getRequiredCaptureOrientation,
  resolveQrAlbumCategories,
} from './weddingRules';

test('getRequiredCaptureOrientation enforces portrait on 1st shot and landscape on 2nd+ shots', () => {
  const shot1 = getRequiredCaptureOrientation(0);
  assert.equal(shot1.orientation, 'portrait');
  assert.equal(shot1.shotNumber, 1);
  assert.ok(shot1.aspectRatio < 1);

  const shot2 = getRequiredCaptureOrientation(1);
  assert.equal(shot2.orientation, 'landscape');
  assert.equal(shot2.shotNumber, 2);
  assert.ok(shot2.aspectRatio > 1);

  const shot5 = getRequiredCaptureOrientation(4);
  assert.equal(shot5.orientation, 'landscape');
  assert.equal(shot5.shotNumber, 5);
});

test('resolveQrAlbumCategories resolves admin-configured album choices cleanly', () => {
  const res1 = resolveQrAlbumCategories({
    galleryCategories: ['Akad', 'Resepsi', 'Candid', 'Photo Booth'],
    qrEnabledCategories: ['Resepsi', 'Photo Booth', 'DeletedCat'],
    qrDefaultCategory: 'Photo Booth',
    qrAllowCategorySelection: true,
  });
  assert.deepEqual(res1.selectableCategories, ['Resepsi', 'Photo Booth']);
  assert.equal(res1.defaultCategory, 'Photo Booth');
  assert.equal(res1.allowGuestSelection, true);

  const resFallback = resolveQrAlbumCategories({
    galleryCategories: ['Akad', 'Resepsi'],
    qrEnabledCategories: ['NonExistent'],
    qrDefaultCategory: 'NonExistent',
    qrAllowCategorySelection: false,
  });
  assert.deepEqual(resFallback.selectableCategories, ['Akad', 'Resepsi']);
  assert.equal(resFallback.defaultCategory, 'Akad');
  assert.equal(resFallback.allowGuestSelection, false);

  const qrSettingsPatch = validateAdminSettingsPatch({
    qrDefaultCategory: 'Candid',
    qrEnabledCategories: ['Akad', 'Candid'],
    qrAllowCategorySelection: false,
  });
  assert.equal(qrSettingsPatch.valid, true);
  assert.deepEqual(qrSettingsPatch.sanitized.qrEnabledCategories, ['Akad', 'Candid']);
  assert.equal(qrSettingsPatch.sanitized.qrAllowCategorySelection, false);
});

test('computeCollageCells lays out 1 to 6 photos within social media canvas bounds without negative sizes', () => {
  assert.equal(COLLAGE_SOCIAL_PRESETS.length >= 4, true);
  for (const preset of COLLAGE_SOCIAL_PRESETS) {
    for (const count of [1, 2, 3, 4, 6]) {
      for (const layout of ['grid', 'editorial'] as const) {
        const cells = computeCollageCells({
          count,
          canvasWidth: preset.width,
          canvasHeight: preset.height,
          headerHeight: 100,
          footerHeight: 60,
          padding: 36,
          gap: 16,
          layout,
        });
        assert.equal(cells.length, count);
        for (const cell of cells) {
          assert.ok(cell.w > 40, `Expected cell width > 40, got ${cell.w}`);
          assert.ok(cell.h > 40, `Expected cell height > 40, got ${cell.h}`);
          assert.ok(cell.x >= 36);
          assert.ok(cell.x + cell.w <= preset.width - 34);
          assert.ok(cell.y + cell.h <= preset.height - 94);
        }
      }
    }
  }
});





