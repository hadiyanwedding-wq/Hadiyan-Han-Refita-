export type FontScaleKey = 'sm' | 'base' | 'lg' | 'xl';

export type PhotoCategory = string;

export const DEFAULT_GALLERY_CATEGORIES: readonly string[] = [
  'Akad',
  'Resepsi',
  'Candid',
  'Keluarga',
];

export type DriveConnectionState = 'disconnected' | 'connected' | 'expired';

export function deriveDriveConnectionStatus(params: {
  hasUser: boolean;
  hasToken: boolean;
  isUnauthorizedError?: boolean;
}): DriveConnectionState {
  if (params.isUnauthorizedError) {
    return 'expired';
  }
  if (params.hasToken) {
    return 'connected';
  }
  if (params.hasUser) {
    return 'expired';
  }
  return 'disconnected';
}

export type PhotoFrameStyle = 'classic-double' | 'polaroid' | 'corner-ornament' | 'custom-png';

export interface PhotoFrameAddon {
  id: string;
  name: string;
  style: PhotoFrameStyle;
  accentColor: string;
  footerText: string;
  overlayImageUrl?: string | null;
  enabled: boolean;
  isDefault: boolean;
  createdAt: string;
}

export interface WeddingSettings {
  coupleNames: string;
  eventDate: string;
  eventDateISO: string;
  eventTime: string;
  venue: string;
  heroHeadline: string;
  heroSubtitle: string;
  perGuestLimit: number;
  globalLimit: number;
  lowQuotaThresholdPercent: number;
  lowQuotaNotifTitle: string;
  lowQuotaNotifMessage: string;
  watermarkEnabled: boolean;
  watermarkTemplate: string;
  autoSyncDrive: boolean;
  driveFolderId: string | null;
  driveFolderName: string;
  guestUploadNotifEnabled: boolean;
  guestUploadNotifTitle: string;
  guestUploadNotifMessage: string;
  galleryCategories: string[];
  qrDefaultCategory?: string;
  qrEnabledCategories?: string[];
  qrAllowCategorySelection?: boolean;
}

export interface UniqueQrCode {
  id: string;
  code: string;
  label: string;
  defaultCategory: PhotoCategory;
  createdAt: string;
  scansCount: number;
  uploadsCount: number;
}

export interface PhotoRecord {
  id: string;
  guestId: string;
  guestName: string;
  caption: string;
  category: PhotoCategory;
  imageUrl: string;
  fileName: string;
  watermarked: boolean;
  createdAt: string;
  driveSynced: boolean;
  driveFileId?: string | null;
  driveWebViewLink?: string | null;
  qrCodeId?: string | null;
  frameId?: string | null;
  frameName?: string | null;
  orientation?: 'portrait' | 'landscape';
  isSeed?: boolean;
}

export interface WeddingEvent {
  id: string;
  title: string;
  description: string;
  startTimeISO: string;
  endTimeISO: string;
  location: string;
  reminderMinutesBefore: number;
}

export interface PushNotificationItem {
  id: string;
  type:
    | 'event_update'
    | 'event_reminder'
    | 'quota_warning'
    | 'drive_sync'
    | 'drive_disconnected'
    | 'guest_upload';
  title: string;
  message: string;
  createdAt: string;
  targetRole: 'all' | 'admin' | 'guest';
  targetGuestId?: string;
}

export interface QuotaStatusResult {
  canUpload: boolean;
  reason: 'ok' | 'guest_limit_reached' | 'global_limit_reached';
  guestRemaining: number;
  globalRemaining: number;
  globalUsagePercent: number;
  isLowQuotaWarning: boolean;
  isGlobalFull: boolean;
}

export interface DailyAnalyticsSummary {
  totalPhotos: number;
  watermarkedCount: number;
  watermarkedPercent: number;
  driveSyncedCount: number;
  driveSyncedPercent: number;
  uniqueUploaders: number;
  avgPhotosPerUploader: number;
  peakHourLabel: string;
  peakHourCount: number;
  hourlyBuckets: { hourLabel: string; count: number }[];
  categoryBreakdown: { category: PhotoCategory; count: number; percent: number }[];
}

export function evaluateQuotaStatus(params: {
  guestUploadCount: number;
  perGuestLimit: number;
  totalPhotos: number;
  globalLimit: number;
  lowQuotaThresholdPercent: number;
}): QuotaStatusResult {
  const safePerGuest = Math.max(1, Math.floor(params.perGuestLimit));
  const safeGlobal = Math.max(1, Math.floor(params.globalLimit));
  const safeGuestCount = Math.max(0, Math.floor(params.guestUploadCount));
  const safeTotal = Math.max(0, Math.floor(params.totalPhotos));
  const safeThreshold = Math.min(99, Math.max(10, Math.floor(params.lowQuotaThresholdPercent)));

  const guestRemaining = Math.max(0, safePerGuest - safeGuestCount);
  const globalRemaining = Math.max(0, safeGlobal - safeTotal);
  const globalUsagePercent = Math.min(100, Math.round((safeTotal / safeGlobal) * 100));
  const isGlobalFull = safeTotal >= safeGlobal;
  const isLowQuotaWarning = globalUsagePercent >= safeThreshold;

  if (isGlobalFull) {
    return {
      canUpload: false,
      reason: 'global_limit_reached',
      guestRemaining,
      globalRemaining: 0,
      globalUsagePercent: 100,
      isLowQuotaWarning: true,
      isGlobalFull: true,
    };
  }

  if (safeGuestCount >= safePerGuest) {
    return {
      canUpload: false,
      reason: 'guest_limit_reached',
      guestRemaining: 0,
      globalRemaining,
      globalUsagePercent,
      isLowQuotaWarning,
      isGlobalFull: false,
    };
  }

  return {
    canUpload: true,
    reason: 'ok',
    guestRemaining,
    globalRemaining,
    globalUsagePercent,
    isLowQuotaWarning,
    isGlobalFull: false,
  };
}

export function formatWatermarkText(
  coupleNames: string,
  eventDate: string,
  guestName: string,
  template?: string
): string {
  const cleanCouple = coupleNames.trim() || 'Hadiyan & Han Refita';
  const cleanDate = eventDate.trim() || '5 Desember 2026';
  const cleanGuest = guestName.trim() || 'Tamu Undangan';

  if (template && template.trim().length > 0) {
    return template
      .replaceAll('{couple}', cleanCouple)
      .replaceAll('{date}', cleanDate)
      .replaceAll('{guest}', cleanGuest);
  }

  return `© ${cleanCouple} · ${cleanDate} · Foto oleh ${cleanGuest}`;
}

export function formatGuestUploadNotification(params: {
  coupleNames: string;
  eventDate: string;
  guestName: string;
  guestRemaining: number;
  titleTemplate?: string;
  messageTemplate?: string;
}): { title: string; message: string } {
  const cleanCouple = params.coupleNames.trim() || 'Hadiyan & Han Refita';
  const cleanDate = params.eventDate.trim() || '5 Desember 2026';
  const cleanGuest = params.guestName.trim() || 'Tamu Undangan';
  const remainingText = String(Math.max(0, params.guestRemaining));

  const applyTokens = (tpl: string) =>
    tpl
      .replaceAll('{couple}', cleanCouple)
      .replaceAll('{date}', cleanDate)
      .replaceAll('{guest}', cleanGuest)
      .replaceAll('{remaining}', remainingText);

  const rawTitle =
    params.titleTemplate && params.titleTemplate.trim().length > 0
      ? params.titleTemplate
      : 'Terima Kasih, {guest}!';
  const rawMessage =
    params.messageTemplate && params.messageTemplate.trim().length > 0
      ? params.messageTemplate
      : 'Foto Anda berhasil diunggah ke galeri {couple}. Sisa kuota unggah Anda: {remaining} foto.';

  return {
    title: applyTokens(rawTitle),
    message: applyTokens(rawMessage),
  };
}

export function formatHeroCopy(
  template: string | undefined,
  fallback: string,
  settings: Pick<WeddingSettings, 'coupleNames' | 'eventDate' | 'eventTime' | 'venue'>
): string {
  const source = template && template.trim().length > 0 ? template : fallback;
  return source
    .replaceAll('{couple}', settings.coupleNames.trim() || 'Hadiyan & Han Refita')
    .replaceAll('{date}', settings.eventDate.trim() || '5 Desember 2026')
    .replaceAll('{time}', settings.eventTime?.trim() || '09:00 – 20:00 WIB')
    .replaceAll('{venue}', settings.venue.trim() || 'Glasshouse Botanical Pavilion, Jakarta');
}

export function formatLowQuotaNotification(params: {
  coupleNames: string;
  eventDate: string;
  used: number;
  limit: number;
  usagePercent: number;
  isGlobalFull: boolean;
  titleTemplate?: string;
  messageTemplate?: string;
}): { title: string; message: string } {
  const remaining = Math.max(0, params.limit - params.used);
  const applyTokens = (tpl: string) =>
    tpl
      .replaceAll('{couple}', params.coupleNames.trim() || 'Hadiyan & Han Refita')
      .replaceAll('{date}', params.eventDate.trim() || '5 Desember 2026')
      .replaceAll('{percent}', String(params.usagePercent))
      .replaceAll('{used}', String(params.used))
      .replaceAll('{limit}', String(params.limit))
      .replaceAll('{remaining}', String(remaining));

  if (params.isGlobalFull) {
    return {
      title: 'Kuota Galeri Penuh',
      message: `Total foto (${params.used}/${params.limit}) telah mencapai batas maksimal. Naikkan kuota di Dasbor Pengelola.`,
    };
  }

  const rawTitle =
    params.titleTemplate && params.titleTemplate.trim().length > 0
      ? params.titleTemplate
      : 'Peringatan: Kuota Hampir Habis';
  const rawMessage =
    params.messageTemplate && params.messageTemplate.trim().length > 0
      ? params.messageTemplate
      : 'Kapasitas galeri telah mencapai {percent}% ({used}/{limit} foto). Segera perluas kuota jika diperlukan.';

  return {
    title: applyTokens(rawTitle),
    message: applyTokens(rawMessage),
  };
}

export function formatFrameFooterText(
  template: string | undefined,
  settings: Pick<WeddingSettings, 'coupleNames' | 'eventDate' | 'eventTime' | 'venue'>
): string {
  const raw =
    template && template.trim().length > 0
      ? template
      : '{couple} · {date}';
  return formatHeroCopy(raw, '{couple} · {date}', settings);
}

export function computeDailyAnalytics(
  photos: PhotoRecord[],
  configuredCategories?: readonly string[]
): DailyAnalyticsSummary {
  const totalPhotos = photos.length;
  const watermarkedCount = photos.filter((p) => p.watermarked).length;
  const driveSyncedCount = photos.filter((p) => p.driveSynced).length;
  const uniqueGuestIds = new Set(photos.map((p) => p.guestId));
  const uniqueUploaders = uniqueGuestIds.size;

  const watermarkedPercent = totalPhotos > 0 ? Math.round((watermarkedCount / totalPhotos) * 100) : 0;
  const driveSyncedPercent = totalPhotos > 0 ? Math.round((driveSyncedCount / totalPhotos) * 100) : 0;
  const avgPhotosPerUploader =
    uniqueUploaders > 0 ? Math.round((totalPhotos / uniqueUploaders) * 10) / 10 : 0;

  // Build 12-slot hourly buckets from 08:00 to 22:00 (covering typical wedding hours + current hour)
  const bucketMap = new Map<number, number>();
  for (let h = 8; h <= 22; h += 1) {
    bucketMap.set(h, 0);
  }

  for (const photo of photos) {
    const dt = new Date(photo.createdAt);
    if (!Number.isNaN(dt.getTime())) {
      const hour = dt.getHours();
      const clampedHour = Math.min(22, Math.max(8, hour));
      bucketMap.set(clampedHour, (bucketMap.get(clampedHour) ?? 0) + 1);
    }
  }

  const hourlyBuckets = Array.from(bucketMap.entries()).map(([hour, count]) => ({
    hourLabel: `${String(hour).padStart(2, '0')}:00`,
    count,
  }));

  let peakHourLabel = '10:00';
  let peakHourCount = 0;
  for (const bucket of hourlyBuckets) {
    if (bucket.count > peakHourCount) {
      peakHourCount = bucket.count;
      peakHourLabel = bucket.hourLabel;
    }
  }

  const baseCategories =
    configuredCategories && configuredCategories.length > 0
      ? [...configuredCategories]
      : [...DEFAULT_GALLERY_CATEGORIES];

  // Include any historical photo categories not in base list so counts always reconcile
  const categories = [...baseCategories];
  for (const photo of photos) {
    if (photo.category && !categories.includes(photo.category)) {
      categories.push(photo.category);
    }
  }

  const categoryBreakdown = categories.map((category) => {
    const count = photos.filter((p) => p.category === category).length;
    const percent = totalPhotos > 0 ? Math.round((count / totalPhotos) * 100) : 0;
    return { category, count, percent };
  });

  return {
    totalPhotos,
    watermarkedCount,
    watermarkedPercent,
    driveSyncedCount,
    driveSyncedPercent,
    uniqueUploaders,
    avgPhotosPerUploader,
    peakHourLabel,
    peakHourCount,
    hourlyBuckets,
    categoryBreakdown,
  };
}

function formatIcsUtcDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return '20261212T030000Z';
  }
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const min = String(date.getUTCMinutes()).padStart(2, '0');
  const ss = String(date.getUTCSeconds()).padStart(2, '0');
  return `${yyyy}${mm}${dd}T${hh}${min}${ss}Z`;
}

function escapeIcsText(value: string): string {
  return value
    .replaceAll('\\', '\\\\')
    .replaceAll(';', '\\;')
    .replaceAll(',', '\\,')
    .replaceAll('\n', '\\n');
}

export function generateIcsCalendar(events: WeddingEvent[], coupleTitle: string): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Lumina Wedding//Wedding Schedule Sync//ID',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(`Pernikahan ${coupleTitle}`)}`,
  ];

  for (const ev of events) {
    const reminder = Math.max(5, Math.min(120, Math.floor(ev.reminderMinutesBefore || 15)));
    lines.push(
      'BEGIN:VEVENT',
      `UID:${ev.id}@luminawedding.app`,
      `DTSTAMP:${formatIcsUtcDate(new Date().toISOString())}`,
      `DTSTART:${formatIcsUtcDate(ev.startTimeISO)}`,
      `DTEND:${formatIcsUtcDate(ev.endTimeISO)}`,
      `SUMMARY:${escapeIcsText(`${ev.title} — ${coupleTitle}`)}`,
      `DESCRIPTION:${escapeIcsText(ev.description)}`,
      `LOCATION:${escapeIcsText(ev.location)}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(`Pengingat: ${ev.title} dimulai dalam ${reminder} menit`)}`,
      `TRIGGER:-PT${reminder}M`,
      'END:VALARM',
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function buildGoogleCalendarLink(event: WeddingEvent, coupleTitle: string): string {
  const start = formatIcsUtcDate(event.startTimeISO);
  const end = formatIcsUtcDate(event.endTimeISO);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `${event.title} — ${coupleTitle}`,
    dates: `${start}/${end}`,
    details: event.description,
    location: event.location,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function getFontScalePercentage(scale: FontScaleKey): string {
  switch (scale) {
    case 'sm':
      return '90%';
    case 'base':
      return '100%';
    case 'lg':
      return '112.5%';
    case 'xl':
      return '125%';
  }
}

export function sanitizeGuestId(rawId: string | undefined | null): string {
  if (!rawId) return 'guest-anonymous';
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return cleaned.length > 0 ? cleaned : 'guest-anonymous';
}

export function validateAdminSettingsPatch(input: Partial<WeddingSettings>): {
  valid: boolean;
  error?: string;
  sanitized: Partial<WeddingSettings>;
} {
  const sanitized: Partial<WeddingSettings> = {};

  if (input.coupleNames !== undefined) {
    const trimmed = String(input.coupleNames).trim();
    if (trimmed.length < 2 || trimmed.length > 80) {
      return { valid: false, error: 'Nama pengantin harus 2–80 karakter.', sanitized: {} };
    }
    sanitized.coupleNames = trimmed;
  }

  if (input.eventDate !== undefined) {
    const trimmed = String(input.eventDate).trim();
    if (trimmed.length < 3 || trimmed.length > 50) {
      return { valid: false, error: 'Tanggal acara tidak valid.', sanitized: {} };
    }
    sanitized.eventDate = trimmed;
  }

  if (input.venue !== undefined) {
    const trimmed = String(input.venue).trim();
    if (trimmed.length < 2 || trimmed.length > 120) {
      return { valid: false, error: 'Lokasi acara harus 2–120 karakter.', sanitized: {} };
    }
    sanitized.venue = trimmed;
  }

  if (input.eventTime !== undefined) {
    const trimmed = String(input.eventTime).trim().slice(0, 60);
    if (trimmed.length < 2) {
      return { valid: false, error: 'Jam acara minimal 2 karakter.', sanitized: {} };
    }
    sanitized.eventTime = trimmed;
  }

  if (input.heroHeadline !== undefined) {
    const trimmed = String(input.heroHeadline).trim().slice(0, 140);
    if (trimmed.length < 4) {
      return { valid: false, error: 'Judul halaman user minimal 4 karakter.', sanitized: {} };
    }
    sanitized.heroHeadline = trimmed;
  }

  if (input.heroSubtitle !== undefined) {
    const trimmed = String(input.heroSubtitle).trim().slice(0, 320);
    if (trimmed.length < 4) {
      return { valid: false, error: 'Teks sambutan halaman user minimal 4 karakter.', sanitized: {} };
    }
    sanitized.heroSubtitle = trimmed;
  }

  if (input.perGuestLimit !== undefined) {
    const num = Number(input.perGuestLimit);
    if (!Number.isFinite(num) || num < 1 || num > 100) {
      return { valid: false, error: 'Batas per tamu harus antara 1 sampai 100 foto.', sanitized: {} };
    }
    sanitized.perGuestLimit = Math.floor(num);
  }

  if (input.globalLimit !== undefined) {
    const num = Number(input.globalLimit);
    if (!Number.isFinite(num) || num < 5 || num > 10000) {
      return { valid: false, error: 'Kuota global harus antara 5 sampai 10.000 foto.', sanitized: {} };
    }
    sanitized.globalLimit = Math.floor(num);
  }

  if (input.lowQuotaThresholdPercent !== undefined) {
    const num = Number(input.lowQuotaThresholdPercent);
    if (!Number.isFinite(num) || num < 10 || num > 99) {
      return { valid: false, error: 'Ambang notifikasi kuota harus 10%–99%.', sanitized: {} };
    }
    sanitized.lowQuotaThresholdPercent = Math.floor(num);
  }

  if (input.lowQuotaNotifTitle !== undefined) {
    const trimmed = String(input.lowQuotaNotifTitle).trim().slice(0, 100);
    if (trimmed.length < 2) {
      return {
        valid: false,
        error: 'Judul notifikasi mendekati limit minimal 2 karakter.',
        sanitized: {},
      };
    }
    sanitized.lowQuotaNotifTitle = trimmed;
  }

  if (input.lowQuotaNotifMessage !== undefined) {
    const trimmed = String(input.lowQuotaNotifMessage).trim().slice(0, 220);
    if (trimmed.length < 2) {
      return {
        valid: false,
        error: 'Pesan notifikasi mendekati limit minimal 2 karakter.',
        sanitized: {},
      };
    }
    sanitized.lowQuotaNotifMessage = trimmed;
  }

  if (input.watermarkEnabled !== undefined) {
    sanitized.watermarkEnabled = Boolean(input.watermarkEnabled);
  }

  if (input.watermarkTemplate !== undefined) {
    sanitized.watermarkTemplate = String(input.watermarkTemplate).trim().slice(0, 120);
  }

  if (input.autoSyncDrive !== undefined) {
    sanitized.autoSyncDrive = Boolean(input.autoSyncDrive);
  }

  if (input.driveFolderName !== undefined) {
    const folder = String(input.driveFolderName).trim().slice(0, 80);
    if (folder.length > 0) {
      sanitized.driveFolderName = folder;
    }
  }

  if (input.driveFolderId !== undefined) {
    sanitized.driveFolderId = input.driveFolderId ? String(input.driveFolderId).trim() : null;
  }

  if (input.guestUploadNotifEnabled !== undefined) {
    sanitized.guestUploadNotifEnabled = Boolean(input.guestUploadNotifEnabled);
  }

  if (input.guestUploadNotifTitle !== undefined) {
    const trimmedTitle = String(input.guestUploadNotifTitle).trim().slice(0, 100);
    if (trimmedTitle.length < 2) {
      return {
        valid: false,
        error: 'Judul notifikasi unggahan tamu minimal 2 karakter.',
        sanitized: {},
      };
    }
    sanitized.guestUploadNotifTitle = trimmedTitle;
  }

  if (input.guestUploadNotifMessage !== undefined) {
    const trimmedMsg = String(input.guestUploadNotifMessage).trim().slice(0, 220);
    if (trimmedMsg.length < 2) {
      return {
        valid: false,
        error: 'Isi pesan notifikasi unggahan tamu minimal 2 karakter.',
        sanitized: {},
      };
    }
    sanitized.guestUploadNotifMessage = trimmedMsg;
  }

  if (input.galleryCategories !== undefined) {
    const catResult = sanitizeGalleryCategories(input.galleryCategories);
    if (!catResult.valid || !catResult.categories) {
      return {
        valid: false,
        error: catResult.error || 'Daftar kategori galeri tidak valid.',
        sanitized: {},
      };
    }
    sanitized.galleryCategories = catResult.categories;
  }

  if (input.qrAllowCategorySelection !== undefined) {
    sanitized.qrAllowCategorySelection = Boolean(input.qrAllowCategorySelection);
  }

  if (input.qrDefaultCategory !== undefined) {
    const cleanDefault = String(input.qrDefaultCategory ?? '').trim().slice(0, 32);
    if (cleanDefault.length >= 2) {
      sanitized.qrDefaultCategory = cleanDefault;
    }
  }

  if (input.qrEnabledCategories !== undefined) {
    if (!Array.isArray(input.qrEnabledCategories)) {
      return { valid: false, error: 'Kategori album QR harus berupa array.', sanitized: {} };
    }
    const cleaned = input.qrEnabledCategories
      .map((c) => String(c ?? '').trim().slice(0, 32))
      .filter((c) => c.length >= 2);
    if (cleaned.length === 0) {
      return {
        valid: false,
        error: 'Pilih minimal 1 kategori album aktif untuk QR.',
        sanitized: {},
      };
    }
    sanitized.qrEnabledCategories = Array.from(new Set(cleaned));
  }

  return { valid: true, sanitized };
}

export const VALID_PHOTO_CATEGORIES: readonly PhotoCategory[] = DEFAULT_GALLERY_CATEGORIES;

export function sanitizeGalleryCategories(raw: unknown): {
  valid: boolean;
  categories?: string[];
  error?: string;
} {
  if (!Array.isArray(raw)) {
    return { valid: false, error: 'Daftar kategori galeri harus berupa array.' };
  }

  const seen = new Set<string>();
  const categories: string[] = [];

  for (const item of raw) {
    const clean = String(item ?? '').trim().slice(0, 32);
    if (clean.length < 2) {
      return { valid: false, error: 'Setiap nama kategori minimal 2 karakter.' };
    }
    const key = clean.toLowerCase();
    if (key === 'semua') {
      return { valid: false, error: 'Nama kategori "Semua" dicadangkan oleh sistem.' };
    }
    if (!seen.has(key)) {
      seen.add(key);
      categories.push(clean);
    }
  }

  if (categories.length === 0) {
    return { valid: false, error: 'Minimal harus terdapat 1 kategori galeri.' };
  }
  if (categories.length > 12) {
    return { valid: false, error: 'Maksimal 12 kategori galeri.' };
  }

  return { valid: true, categories };
}

export function validateWeddingEventInput(
  input: {
    title?: unknown;
    description?: unknown;
    startTimeISO?: unknown;
    endTimeISO?: unknown;
    location?: unknown;
    reminderMinutesBefore?: unknown;
  },
  fallbackVenue = 'Lokasi Acara'
): {
  valid: boolean;
  error?: string;
  sanitized?: {
    title: string;
    description: string;
    startTimeISO: string;
    endTimeISO: string;
    location: string;
    reminderMinutesBefore: number;
  };
} {
  const title = String(input.title ?? '').trim().slice(0, 80);
  if (title.length < 2) {
    return { valid: false, error: 'Nama kegiatan acara minimal 2 karakter.' };
  }

  const startTimeISO = String(input.startTimeISO ?? '').trim();
  const endTimeISO = String(input.endTimeISO ?? '').trim();
  if (!startTimeISO || !endTimeISO) {
    return { valid: false, error: 'Waktu mulai dan waktu selesai wajib diisi.' };
  }

  const startMs = new Date(startTimeISO).getTime();
  const endMs = new Date(endTimeISO).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
    return { valid: false, error: 'Format waktu acara tidak valid.' };
  }
  if (endMs < startMs) {
    return { valid: false, error: 'Waktu selesai tidak boleh lebih awal dari waktu mulai.' };
  }

  const location = String(input.location ?? '').trim().slice(0, 120) || fallbackVenue;
  const description =
    String(input.description ?? '').trim().slice(0, 240) || 'Agenda acara pernikahan';
  const rawReminder = Number(input.reminderMinutesBefore ?? 15);
  const reminderMinutesBefore = Number.isFinite(rawReminder)
    ? Math.max(5, Math.min(120, Math.floor(rawReminder)))
    : 15;

  return {
    valid: true,
    sanitized: {
      title,
      description,
      startTimeISO,
      endTimeISO,
      location,
      reminderMinutesBefore,
    },
  };
}

export function generateUniqueQrId(label: string, randomSuffix?: string): string {
  const slug = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 26);
  const cleanSuffix = (randomSuffix || Math.random().toString(36).slice(2, 7))
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 8) || '01';
  return `qr-${slug || 'poster'}-${cleanSuffix}`;
}

export function generateUniqueQrDisplayCode(label: string, randomSuffix?: string): string {
  const token = label
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '')
    .slice(0, 4) || 'POST';
  const cleanSuffix = (randomSuffix || Math.random().toString(36).slice(2, 6))
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4) || '001A';
  return `QR-${token}-${cleanSuffix}`;
}

export function buildDirectCameraUrl(
  origin: string,
  qrCodeId = 'qr-general',
  category?: PhotoCategory
): string {
  const cleanOrigin = origin.replace(/\/+$/, '');
  const params = new URLSearchParams({
    mode: 'upload',
    camera: '1',
    qr: qrCodeId || 'qr-general',
  });
  if (category && category.trim().length > 0) {
    params.set('category', category.trim());
  }
  return `${cleanOrigin}/?${params.toString()}`;
}

export interface UploadDeepLinkState {
  shouldOpenUpload: boolean;
  autoStartCamera: boolean;
  qrCodeId: string | null;
  presetCategory: PhotoCategory | null;
}

export function parseUploadDeepLinkParams(search: string): UploadDeepLinkState {
  const params = new URLSearchParams(search);
  const mode = params.get('mode');
  const autostart = params.get('autostart');
  const cameraParam = params.get('camera');
  const rawQr = params.get('qr');
  const rawCategory = params.get('category');

  const qrCodeId = rawQr
    ? rawQr.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || null
    : null;

  const shouldOpenUpload = mode === 'upload' || autostart === '1' || Boolean(qrCodeId);
  const autoStartCamera =
    cameraParam === '1' ||
    cameraParam === 'true' ||
    (shouldOpenUpload && Boolean(qrCodeId) && cameraParam !== '0');

  const cleanedCat = rawCategory ? rawCategory.trim().slice(0, 32) : '';
  const presetCategory = cleanedCat.length >= 2 ? cleanedCat : null;

  return {
    shouldOpenUpload,
    autoStartCamera,
    qrCodeId,
    presetCategory,
  };
}

export function validateQrCodeInput(
  input: {
    label?: unknown;
    defaultCategory?: unknown;
  },
  allowedCategories: readonly string[] = DEFAULT_GALLERY_CATEGORIES
): {
  valid: boolean;
  error?: string;
  label?: string;
  defaultCategory?: PhotoCategory;
} {
  const cleanLabel = String(input.label ?? '').trim().slice(0, 60);
  if (cleanLabel.length < 2) {
    return {
      valid: false,
      error: 'Label lokasi atau nama poster QR harus minimal 2 karakter.',
    };
  }

  const rawCategory = String(input.defaultCategory ?? '').trim();
  const matched = allowedCategories.find(
    (c) => c.toLowerCase() === rawCategory.toLowerCase()
  );
  const defaultCategory: PhotoCategory = matched || allowedCategories[0] || 'Candid';

  return {
    valid: true,
    label: cleanLabel,
    defaultCategory,
  };
}

export const VALID_FRAME_STYLES: readonly PhotoFrameStyle[] = [
  'classic-double',
  'polaroid',
  'corner-ornament',
  'custom-png',
];

export function validateFrameInput(input: {
  name?: unknown;
  style?: unknown;
  accentColor?: unknown;
  footerText?: unknown;
  overlayDataUrl?: unknown;
}): {
  valid: boolean;
  error?: string;
  sanitized?: {
    name: string;
    style: PhotoFrameStyle;
    accentColor: string;
    footerText: string;
  };
} {
  const cleanName = String(input.name ?? '').trim().slice(0, 60);
  if (cleanName.length < 2) {
    return { valid: false, error: 'Nama frame minimal 2 karakter.' };
  }

  const rawStyle = String(input.style ?? 'classic-double') as PhotoFrameStyle;
  const style: PhotoFrameStyle = VALID_FRAME_STYLES.includes(rawStyle)
    ? rawStyle
    : 'classic-double';

  if (
    style === 'custom-png' &&
    (typeof input.overlayDataUrl !== 'string' || !input.overlayDataUrl.startsWith('data:image/'))
  ) {
    return {
      valid: false,
      error: 'Unggah gambar PNG transparan untuk gaya Frame Custom PNG.',
    };
  }

  const rawColor = String(input.accentColor ?? '#2F5E4E').trim();
  const accentColor = /^#[0-9a-fA-F]{6}$/.test(rawColor) ? rawColor : '#2F5E4E';

  const footerText =
    String(input.footerText ?? '{couple} · {date}').trim().slice(0, 120) || '{couple} · {date}';

  return {
    valid: true,
    sanitized: {
      name: cleanName,
      style,
      accentColor,
      footerText,
    },
  };
}

export function deriveFrameNameFromFilename(fileName: string): string {
  const base = String(fileName || '')
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!base) return 'Frame Kustom';
  const titled = base
    .split(' ')
    .map((word) => (word ? word.charAt(0).toUpperCase() + word.slice(1) : ''))
    .join(' ')
    .slice(0, 60)
    .trim();
  return titled.length >= 2 ? titled : 'Frame Kustom';
}

export function parseFrameImageDataUrl(dataUrl: unknown): {
  valid: boolean;
  ext?: 'png' | 'webp' | 'jpg';
  base64?: string;
  error?: string;
} {
  if (typeof dataUrl !== 'string') {
    return { valid: false, error: 'Format overlay gambar frame tidak valid.' };
  }
  const match = dataUrl.match(/^data:image\/(png|webp|jpeg|jpg);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    return {
      valid: false,
      error: 'Format desain frame harus berupa PNG, WebP, atau JPG base64 yang valid.',
    };
  }
  const ext = match[1] === 'png' ? 'png' : match[1] === 'webp' ? 'webp' : 'jpg';
  return { valid: true, ext, base64: match[2] };
}

export type CaptureOrientation = 'portrait' | 'landscape';

export interface CaptureOrientationRule {
  orientation: CaptureOrientation;
  shotNumber: number;
  aspectRatio: number;
  label: string;
  hint: string;
}

export function getRequiredCaptureOrientation(guestUploadedCount: number): CaptureOrientationRule {
  const safeCount = Math.max(0, Math.floor(Number(guestUploadedCount) || 0));
  const shotNumber = safeCount + 1;
  if (safeCount === 0) {
    return {
      orientation: 'portrait',
      shotNumber: 1,
      aspectRatio: 3 / 4,
      label: 'Portrait (3:4)',
      hint: 'Pengambilan foto ke-1 otomatis disetel ke ukuran Portrait (tegak 3:4).',
    };
  }
  return {
    orientation: 'landscape',
    shotNumber,
    aspectRatio: 4 / 3,
    label: 'Landscape (4:3)',
    hint: `Pengambilan foto ke-${shotNumber} otomatis disetel ke ukuran Landscape (mendatar 4:3).`,
  };
}

export function resolveQrAlbumCategories(
  settings: Pick<
    WeddingSettings,
    'galleryCategories' | 'qrEnabledCategories' | 'qrDefaultCategory' | 'qrAllowCategorySelection'
  >
): {
  selectableCategories: string[];
  defaultCategory: string;
  allowGuestSelection: boolean;
} {
  const allCategories =
    settings.galleryCategories && settings.galleryCategories.length > 0
      ? settings.galleryCategories
      : [...DEFAULT_GALLERY_CATEGORIES];

  const enabledRaw = Array.isArray(settings.qrEnabledCategories)
    ? settings.qrEnabledCategories.filter((cat) => allCategories.includes(cat))
    : [];
  const selectableCategories = enabledRaw.length > 0 ? enabledRaw : [...allCategories];

  const requestedDefault = settings.qrDefaultCategory?.trim();
  const defaultCategory =
    requestedDefault && selectableCategories.includes(requestedDefault)
      ? requestedDefault
      : selectableCategories[0] || 'Candid';

  const allowGuestSelection = settings.qrAllowCategorySelection !== false;

  return {
    selectableCategories,
    defaultCategory,
    allowGuestSelection,
  };
}

export type CollagePresetId = 'ig-square' | 'ig-story' | 'ig-portrait' | 'fb-landscape';
export type CollageLayoutStyle = 'grid' | 'editorial' | 'polaroid';
export type CollageThemeId = 'ivory' | 'white' | 'sage' | 'charcoal';

export interface CollageSocialPreset {
  id: CollagePresetId;
  label: string;
  platform: string;
  ratioLabel: string;
  width: number;
  height: number;
}

export const COLLAGE_SOCIAL_PRESETS: readonly CollageSocialPreset[] = [
  {
    id: 'ig-square',
    label: 'Instagram Feed (1:1)',
    platform: 'Instagram · WhatsApp',
    ratioLabel: '1:1',
    width: 1080,
    height: 1080,
  },
  {
    id: 'ig-story',
    label: 'IG Story / WA Status (9:16)',
    platform: 'IG Story · WhatsApp Status',
    ratioLabel: '9:16',
    width: 1080,
    height: 1920,
  },
  {
    id: 'ig-portrait',
    label: 'Instagram Portrait (4:5)',
    platform: 'Instagram · Threads',
    ratioLabel: '4:5',
    width: 1080,
    height: 1350,
  },
  {
    id: 'fb-landscape',
    label: 'Facebook / X Post (16:9)',
    platform: 'Facebook · X · LinkedIn',
    ratioLabel: '16:9',
    width: 1280,
    height: 720,
  },
];

export interface CollageCellRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function computeCollageCells(params: {
  count: number;
  canvasWidth: number;
  canvasHeight: number;
  headerHeight: number;
  footerHeight: number;
  padding: number;
  gap: number;
  layout: CollageLayoutStyle;
}): CollageCellRect[] {
  const count = Math.max(0, Math.min(9, Math.floor(params.count)));
  if (count === 0) return [];

  const areaX = params.padding;
  const areaY = params.padding + params.headerHeight;
  const areaW = Math.max(100, params.canvasWidth - params.padding * 2);
  const areaH = Math.max(100, params.canvasHeight - params.padding * 2 - params.headerHeight - params.footerHeight);
  const gap = Math.max(0, params.gap);
  const isTallCanvas = areaH > areaW * 1.15;

  if (count === 1) {
    return [{ x: areaX, y: areaY, w: areaW, h: areaH }];
  }

  if (params.layout === 'editorial' && count >= 3) {
    if (isTallCanvas) {
      // Hero image on top (~54% height), remaining thumbnails in a row/grid below
      const heroH = Math.round((areaH - gap) * 0.56);
      const bottomY = areaY + heroH + gap;
      const bottomH = areaH - heroH - gap;
      const rest = count - 1;
      const cols = rest <= 3 ? rest : Math.ceil(rest / 2);
      const rows = Math.ceil(rest / cols);
      const cells: CollageCellRect[] = [{ x: areaX, y: areaY, w: areaW, h: heroH }];
      const cellH = (bottomH - gap * (rows - 1)) / rows;
      for (let i = 0; i < rest; i += 1) {
        const r = Math.floor(i / cols);
        const c = i % cols;
        const rowCols = r === rows - 1 ? rest - r * cols : cols;
        const cellW = (areaW - gap * (rowCols - 1)) / rowCols;
        cells.push({
          x: Math.round(areaX + c * (cellW + gap)),
          y: Math.round(bottomY + r * (cellH + gap)),
          w: Math.round(cellW),
          h: Math.round(cellH),
        });
      }
      return cells;
    }

    // Wide or square canvas: Hero image on left (~56% width), remaining stacked on right
    const heroW = Math.round((areaW - gap) * 0.56);
    const rightX = areaX + heroW + gap;
    const rightW = areaW - heroW - gap;
    const rest = count - 1;
    const cols = rest <= 3 ? 1 : 2;
    const rows = Math.ceil(rest / cols);
    const cells: CollageCellRect[] = [{ x: areaX, y: areaY, w: heroW, h: areaH }];
    const cellH = (areaH - gap * (rows - 1)) / rows;
    for (let i = 0; i < rest; i += 1) {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const rowCols = r === rows - 1 ? rest - r * cols : cols;
      const cellW = (rightW - gap * (rowCols - 1)) / rowCols;
      cells.push({
        x: Math.round(rightX + c * (cellW + gap)),
        y: Math.round(areaY + r * (cellH + gap)),
        w: Math.round(cellW),
        h: Math.round(cellH),
      });
    }
    return cells;
  }

  // Balanced grid layout
  let cols = 2;
  if (count === 2) {
    cols = isTallCanvas ? 1 : 2;
  } else if (count === 3) {
    cols = isTallCanvas ? 1 : 3;
  } else if (count === 4) {
    cols = 2;
  } else if (count <= 6) {
    cols = isTallCanvas ? 2 : 3;
  } else {
    cols = 3;
  }

  const rows = Math.ceil(count / cols);
  const cellH = (areaH - gap * (rows - 1)) / rows;
  const cells: CollageCellRect[] = [];

  for (let i = 0; i < count; i += 1) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const rowCols = r === rows - 1 ? count - r * cols : cols;
    const cellW = (areaW - gap * (rowCols - 1)) / rowCols;
    cells.push({
      x: Math.round(areaX + c * (cellW + gap)),
      y: Math.round(areaY + r * (cellH + gap)),
      w: Math.round(cellW),
      h: Math.round(cellH),
    });
  }

  return cells;
}



