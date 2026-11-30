import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { WebSocketServer, WebSocket } from 'ws';
import JSZip from 'jszip';
import {
  computeDailyAnalytics,
  DEFAULT_GALLERY_CATEGORIES,
  evaluateQuotaStatus,
  formatGuestUploadNotification,
  formatLowQuotaNotification,
  generateIcsCalendar,
  generateUniqueQrDisplayCode,
  generateUniqueQrId,
  parseFrameImageDataUrl,
  sanitizeGalleryCategories,
  sanitizeGuestId,
  VALID_FRAME_STYLES,
  validateAdminSettingsPatch,
  validateFrameInput,
  validateQrCodeInput,
  validateWeddingEventInput,
  type PhotoCategory,
  type PhotoFrameAddon,
  type PhotoFrameStyle,
  type PhotoRecord,
  type PushNotificationItem,
  type UniqueQrCode,
  type WeddingEvent,
  type WeddingSettings,
} from './src/utils/weddingRules.ts';

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const FRAME_UPLOADS_DIR = path.join(DATA_DIR, 'frames');
const STORE_PATH = path.join(DATA_DIR, 'wedding-store.json');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });
fs.mkdirSync(FRAME_UPLOADS_DIR, { recursive: true });

interface WeddingStore {
  settings: WeddingSettings;
  photos: PhotoRecord[];
  events: WeddingEvent[];
  notifications: PushNotificationItem[];
  qrCodes: UniqueQrCode[];
  frames: PhotoFrameAddon[];
}

function createDefaultQrCode(): UniqueQrCode {
  return {
    id: 'qr-poster-utama',
    code: 'QR-UTAMA-01',
    label: 'Poster Utama Pelaminan',
    defaultCategory: 'Resepsi',
    createdAt: new Date().toISOString(),
    scansCount: 0,
    uploadsCount: 0,
  };
}

function createDefaultFrames(): PhotoFrameAddon[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'frame-botanical-sage',
      name: 'Botanical Sage Klasik',
      style: 'classic-double',
      accentColor: '#2F5E4E',
      footerText: '{couple} · {date}',
      overlayImageUrl: null,
      enabled: true,
      isDefault: true,
      createdAt: now,
    },
    {
      id: 'frame-polaroid-ivory',
      name: 'Polaroid Ivory Mempelai',
      style: 'polaroid',
      accentColor: '#B68D40',
      footerText: '{couple} · {date} · {time}',
      overlayImageUrl: null,
      enabled: true,
      isDefault: false,
      createdAt: now,
    },
  ];
}

function createInitialStore(): WeddingStore {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const todayStr = `${yyyy}-${mm}-${dd}`;

  return {
    settings: {
      coupleNames: 'Hadiyan & Han Refita',
      eventDate: '5 Desember 2026',
      eventDateISO: '2026-12-05',
      eventTime: '09:00 – 20:00 WIB',
      venue: 'Glasshouse Botanical Pavilion, Jakarta',
      heroHeadline: 'Abadikan Setiap Momen Pernikahan {couple}',
      heroSubtitle:
        'Bagikan foto langsung dari kamera ponsel Anda tanpa perlu mendaftar atau masuk akun. Setiap jepretan dilindungi watermark otomatis dan tersinkron ke Google Drive pengelola secara real-time.',
      perGuestLimit: 5,
      globalLimit: 60,
      lowQuotaThresholdPercent: 80,
      lowQuotaNotifTitle: 'Peringatan: Kuota Mendekati Limit',
      lowQuotaNotifMessage:
        'Kapasitas galeri telah mencapai {percent}% ({used}/{limit} foto). Segera perluas kuota di dasbor pengelola.',
      watermarkEnabled: true,
      watermarkTemplate: '© {couple} · {date} · Foto oleh {guest}',
      autoSyncDrive: true,
      driveFolderId: null,
      driveFolderName: 'Galeri Pernikahan Hadiyan & Han Refita',
      guestUploadNotifEnabled: true,
      guestUploadNotifTitle: 'Terima Kasih, {guest}!',
      guestUploadNotifMessage:
        'Foto Anda berhasil diunggah ke galeri {couple}. Sisa kuota unggah Anda: {remaining} foto.',
      galleryCategories: [...DEFAULT_GALLERY_CATEGORIES],
      qrDefaultCategory: 'Resepsi',
      qrEnabledCategories: [...DEFAULT_GALLERY_CATEGORIES],
      qrAllowCategorySelection: true,
    },
    photos: [
      {
        id: 'seed-photo-1',
        guestId: 'seed-guest-nadia',
        guestName: 'Nadia Kusuma',
        caption: 'Prosesi sakral di taman anggrek putih',
        category: 'Akad',
        imageUrl: '/src/assets/images/wedding_ceremony_moment_1796025891522.jpg',
        fileName: '01-prosesi-akad-nadia.jpg',
        watermarked: true,
        createdAt: `${todayStr}T09:18:00.000Z`,
        driveSynced: false,
        isSeed: true,
      },
      {
        id: 'seed-photo-2',
        guestId: 'seed-guest-bagas',
        guestName: 'Bagas Prakoso',
        caption: 'Cincin dan janji suci pagi hari',
        category: 'Akad',
        imageUrl: '/src/assets/images/wedding_rings_detail_1796025892102.jpg',
        fileName: '02-cincin-janji-bagas.jpg',
        watermarked: true,
        createdAt: `${todayStr}T10:05:00.000Z`,
        driveSynced: false,
        isSeed: true,
      },
      {
        id: 'seed-photo-3',
        guestId: 'seed-guest-clara',
        guestName: 'Clara Wijaya',
        caption: 'Buket anggrek putih menjelang resepsi',
        category: 'Candid',
        imageUrl: '/src/assets/images/wedding_bouquet_portrait_1796025892911.jpg',
        fileName: '03-buket-anggrek-clara.jpg',
        watermarked: true,
        createdAt: `${todayStr}T13:20:00.000Z`,
        driveSynced: false,
        isSeed: true,
      },
      {
        id: 'seed-photo-4',
        guestId: 'seed-guest-farhan',
        guestName: 'Farhan Ramadhan',
        caption: 'Bersulang hangat di bawah lampu taman',
        category: 'Resepsi',
        imageUrl: '/src/assets/images/wedding_reception_toast_1796025892038.jpg',
        fileName: '04-toast-resepsi-farhan.jpg',
        watermarked: true,
        createdAt: `${todayStr}T19:15:00.000Z`,
        driveSynced: false,
        isSeed: true,
      },
    ],
    events: [
      {
        id: 'evt-akad',
        title: 'Akad Nikah & Ijab Qabul',
        description: 'Prosesi sakral pengucapan janji suci di pendopo kaca utama.',
        startTimeISO: `${todayStr}T09:00:00`,
        endTimeISO: `${todayStr}T10:30:00`,
        location: 'Glasshouse Conservatory Utama',
        reminderMinutesBefore: 15,
      },
      {
        id: 'evt-foto-keluarga',
        title: 'Sesi Foto Keluarga & Sahabat',
        description: 'Abadikan momen bersama kedua mempelai di taman anggrek.',
        startTimeISO: `${todayStr}T11:00:00`,
        endTimeISO: `${todayStr}T12:15:00`,
        location: 'Taman Anggrek Timur',
        reminderMinutesBefore: 10,
      },
      {
        id: 'evt-resepsi',
        title: 'Resepsi & Jamuan Siang',
        description: 'Jamuan makan siang bersama iringan musik akustik.',
        startTimeISO: `${todayStr}T12:30:00`,
        endTimeISO: `${todayStr}T15:00:00`,
        location: 'Pavilion Garden Terrace',
        reminderMinutesBefore: 15,
      },
      {
        id: 'evt-toast',
        title: 'Pemotongan Kue & Malam Bersulang',
        description: 'Sambutan hangat keluarga dan momen bersulang di bawah lampu taman.',
        startTimeISO: `${todayStr}T18:30:00`,
        endTimeISO: `${todayStr}T20:00:00`,
        location: 'Outdoor Courtyard',
        reminderMinutesBefore: 15,
      },
    ],
    notifications: [
      {
        id: 'notif-welcome',
        type: 'event_update',
        title: 'Selamat Datang di Galeri Hadiyan & Han Refita',
        message: 'Pindai QR atau ketuk Mulai Unggah untuk membagikan foto langsung dari kamera HP tanpa mendaftar.',
        createdAt: new Date().toISOString(),
        targetRole: 'all',
      },
    ],
    qrCodes: [createDefaultQrCode()],
    frames: createDefaultFrames(),
  };
}

function loadStore(): WeddingStore {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<WeddingStore>;
      if (parsed && parsed.settings && Array.isArray(parsed.photos) && Array.isArray(parsed.events)) {
        const hasQrCodes = Array.isArray(parsed.qrCodes) && parsed.qrCodes.length > 0;
        const hasFrames = Array.isArray(parsed.frames) && parsed.frames.length > 0;
        const missingFields =
          parsed.settings.guestUploadNotifEnabled === undefined ||
          parsed.settings.eventTime === undefined ||
          parsed.settings.heroHeadline === undefined ||
          parsed.settings.lowQuotaNotifTitle === undefined ||
          !Array.isArray(parsed.settings.galleryCategories) ||
          parsed.settings.galleryCategories.length === 0;

        const normalized: WeddingStore = {
          settings: {
            ...parsed.settings,
            eventTime: parsed.settings.eventTime || '09:00 – 20:00 WIB',
            heroHeadline:
              parsed.settings.heroHeadline || 'Abadikan Setiap Momen Pernikahan {couple}',
            heroSubtitle:
              parsed.settings.heroSubtitle ||
              'Bagikan foto langsung dari kamera ponsel Anda tanpa perlu mendaftar atau masuk akun. Setiap jepretan dilindungi watermark otomatis dan tersinkron ke Google Drive pengelola secara real-time.',
            lowQuotaNotifTitle:
              parsed.settings.lowQuotaNotifTitle || 'Peringatan: Kuota Mendekati Limit',
            lowQuotaNotifMessage:
              parsed.settings.lowQuotaNotifMessage ||
              'Kapasitas galeri telah mencapai {percent}% ({used}/{limit} foto). Segera perluas kuota di dasbor pengelola.',
            guestUploadNotifEnabled: parsed.settings.guestUploadNotifEnabled ?? true,
            guestUploadNotifTitle:
              parsed.settings.guestUploadNotifTitle || 'Terima Kasih, {guest}!',
            guestUploadNotifMessage:
              parsed.settings.guestUploadNotifMessage ||
              'Foto Anda berhasil diunggah ke galeri {couple}. Sisa kuota unggah Anda: {remaining} foto.',
            galleryCategories:
              Array.isArray(parsed.settings.galleryCategories) &&
              parsed.settings.galleryCategories.length > 0
                ? parsed.settings.galleryCategories
                : [...DEFAULT_GALLERY_CATEGORIES],
            qrDefaultCategory: parsed.settings.qrDefaultCategory || 'Resepsi',
            qrEnabledCategories:
              Array.isArray(parsed.settings.qrEnabledCategories) &&
              parsed.settings.qrEnabledCategories.length > 0
                ? parsed.settings.qrEnabledCategories
                : [...(parsed.settings.galleryCategories || DEFAULT_GALLERY_CATEGORIES)],
            qrAllowCategorySelection: parsed.settings.qrAllowCategorySelection ?? true,
          },
          photos: parsed.photos,
          events: parsed.events,
          notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
          qrCodes: hasQrCodes ? (parsed.qrCodes as UniqueQrCode[]) : [createDefaultQrCode()],
          frames: hasFrames ? (parsed.frames as PhotoFrameAddon[]) : createDefaultFrames(),
        };
        if (!hasQrCodes || !hasFrames || missingFields) {
          saveStore(normalized);
        }
        return normalized;
      }
    }
  } catch (err) {
    console.error('Failed to read wedding-store.json, resetting initial store:', err);
  }
  const initial = createInitialStore();
  saveStore(initial);
  return initial;
}

function saveStore(store: WeddingStore): void {
  const tempPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tempPath, STORE_PATH);
}

let store: WeddingStore = loadStore();

function resolvePhotoDiskPath(photo: PhotoRecord): string | null {
  if (photo.imageUrl.startsWith('/uploads/')) {
    const candidate = path.resolve(UPLOADS_DIR, path.basename(photo.imageUrl));
    if (fs.existsSync(candidate)) return candidate;
  }
  if (photo.imageUrl.startsWith('/src/assets/')) {
    const devCandidate = path.resolve(process.cwd(), photo.imageUrl.slice(1));
    if (fs.existsSync(devCandidate)) return devCandidate;
    const distCandidate = path.resolve(process.cwd(), 'dist', photo.imageUrl.slice(1));
    if (fs.existsSync(distCandidate)) return distCandidate;
  }
  return null;
}

const app = express();
app.use(express.json({ limit: '25mb' }));
app.use('/uploads/frames', express.static(FRAME_UPLOADS_DIR));
app.use('/uploads', express.static(UPLOADS_DIR));

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

interface ClientMeta {
  clientId: string;
  guestId: string;
  role: 'guest' | 'admin';
  connectedAt: string;
}

const activeClients = new Map<WebSocket, ClientMeta>();

function getPresenceSummary() {
  const uniqueGuests = new Set<string>();
  const uniqueAll = new Set<string>();
  let adminCount = 0;
  for (const meta of activeClients.values()) {
    uniqueAll.add(meta.guestId);
    if (meta.role === 'admin') {
      adminCount += 1;
    } else {
      uniqueGuests.add(meta.guestId);
    }
  }
  return {
    activeGuestsCount: Math.max(uniqueGuests.size, uniqueAll.size),
    pureGuestsCount: uniqueGuests.size,
    activeAdminsCount: adminCount,
    totalActiveConnections: activeClients.size,
  };
}

function broadcastEvent(payload: Record<string, unknown>) {
  const serialized = JSON.stringify(payload);
  for (const [client] of activeClients.entries()) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(serialized);
    }
  }
}

wss.on('connection', (ws, req) => {
  const url = new URL(req.url || '/ws', `http://${req.headers.host || 'localhost'}`);
  const guestId = sanitizeGuestId(url.searchParams.get('guestId'));
  const role = url.searchParams.get('role') === 'admin' ? 'admin' : 'guest';
  const clientId = crypto.randomUUID();

  activeClients.set(ws, {
    clientId,
    guestId,
    role,
    connectedAt: new Date().toISOString(),
  });

  const presence = getPresenceSummary();
  broadcastEvent({ type: 'presence:update', ...presence });

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(String(raw));
      if (msg && msg.type === 'presence:role') {
        const meta = activeClients.get(ws);
        if (meta) {
          meta.role = msg.role === 'admin' ? 'admin' : 'guest';
          if (msg.guestId) meta.guestId = sanitizeGuestId(String(msg.guestId));
          broadcastEvent({ type: 'presence:update', ...getPresenceSummary() });
        }
      }
    } catch {
      // Ignore malformed client heartbeat messages
    }
  });

  ws.on('close', () => {
    activeClients.delete(ws);
    broadcastEvent({ type: 'presence:update', ...getPresenceSummary() });
  });
});

function buildStatePayload(guestId: string) {
  const cleanGuestId = sanitizeGuestId(guestId);
  const guestUploadCount = store.photos.filter((p) => p.guestId === cleanGuestId).length;
  const quotaStatus = evaluateQuotaStatus({
    guestUploadCount,
    perGuestLimit: store.settings.perGuestLimit,
    totalPhotos: store.photos.length,
    globalLimit: store.settings.globalLimit,
    lowQuotaThresholdPercent: store.settings.lowQuotaThresholdPercent,
  });

  const visibleNotifications = store.notifications
    .filter((n) => !n.targetGuestId || n.targetGuestId === cleanGuestId)
    .slice(0, 30);

  return {
    settings: store.settings,
    photos: store.photos,
    events: store.events,
    notifications: visibleNotifications,
    qrCodes: store.qrCodes,
    frames: store.frames,
    presence: getPresenceSummary(),
    analytics: computeDailyAnalytics(store.photos, store.settings.galleryCategories),
    driveSession: {
      connected: Boolean(activeDriveSession),
      email: activeDriveSession?.email || null,
      displayName: activeDriveSession?.displayName || null,
      status: activeDriveSession ? ('connected' as const) : ('disconnected' as const),
    },
    guestUsage: {
      guestId: cleanGuestId,
      uploadedCount: guestUploadCount,
      ...quotaStatus,
    },
  };
}

interface ActiveDriveSession {
  accessToken: string;
  email: string | null;
  displayName: string | null;
  connectedAt: string;
}

let activeDriveSession: ActiveDriveSession | null = null;
let driveSyncInFlight = false;
let lastDisconnectAlertAt = 0;

function emitDriveDisconnectedAlert(reasonMessage: string, status: 'expired' | 'disconnected' = 'expired') {
  activeDriveSession = null;
  broadcastEvent({
    type: 'drive:status',
    status,
    email: null,
    displayName: null,
    error: reasonMessage,
  });

  const nowMs = Date.now();
  if (nowMs - lastDisconnectAlertAt < 5000) {
    return null;
  }
  lastDisconnectAlertAt = nowMs;

  const notif: PushNotificationItem = {
    id: `notif-drive-disconnect-${nowMs}`,
    type: 'drive_disconnected',
    title: 'Koneksi Google Drive Terputus',
    message: reasonMessage,
    createdAt: new Date().toISOString(),
    targetRole: 'admin',
  };
  store.notifications = [notif, ...store.notifications].slice(0, 50);
  saveStore(store);
  broadcastEvent({ type: 'notification:push', notification: notif });
  return notif;
}

async function syncPendingPhotosToDrive(accessToken: string): Promise<{
  ok: boolean;
  expired?: boolean;
  statusCode?: number;
  error?: string;
  syncedCount: number;
  driveFolderId: string | null;
  driveFolderName: string;
}> {
  const folderName =
    store.settings.driveFolderName || `Galeri Pernikahan ${store.settings.coupleNames}`;
  if (driveSyncInFlight) {
    return {
      ok: true,
      syncedCount: 0,
      driveFolderId: store.settings.driveFolderId,
      driveFolderName: folderName,
    };
  }
  driveSyncInFlight = true;

  try {
    let folderId = store.settings.driveFolderId;

    if (folderId) {
      const checkRes = await fetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(folderId)}?fields=id,name,trashed`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (checkRes.status === 401 || checkRes.status === 403) {
        const msg = 'Koneksi Google Drive terputus atau token kedaluwarsa. Hubungkan ulang akun Google pengelola.';
        emitDriveDisconnectedAlert(msg, 'expired');
        return { ok: false, expired: true, statusCode: 401, error: msg, syncedCount: 0, driveFolderId: null, driveFolderName: folderName };
      }
      if (!checkRes.ok) {
        folderId = null;
      } else {
        const checkData = (await checkRes.json()) as { trashed?: boolean };
        if (checkData.trashed) folderId = null;
      }
    }

    if (!folderId) {
      const query = `name='${folderName.replace(/'/g, "\\'")}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
      const searchRes = await fetch(
        `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name)`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );

      if (searchRes.status === 401 || searchRes.status === 403) {
        const msg = 'Koneksi Google Drive terputus atau token kedaluwarsa. Hubungkan ulang akun Google pengelola.';
        emitDriveDisconnectedAlert(msg, 'expired');
        return { ok: false, expired: true, statusCode: 401, error: msg, syncedCount: 0, driveFolderId: null, driveFolderName: folderName };
      }

      if (!searchRes.ok) {
        const errText = await searchRes.text();
        return { ok: false, statusCode: searchRes.status, error: `Gagal mengakses Google Drive: ${errText}`, syncedCount: 0, driveFolderId: null, driveFolderName: folderName };
      }

      const searchJson = (await searchRes.json()) as { files?: { id: string; name: string }[] };
      if (searchJson.files && searchJson.files.length > 0) {
        folderId = searchJson.files[0].id;
      } else {
        const createFolderRes = await fetch('https://www.googleapis.com/drive/v3/files?fields=id,name', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: folderName,
            mimeType: 'application/vnd.google-apps.folder',
          }),
        });
        if (createFolderRes.status === 401 || createFolderRes.status === 403) {
          const msg = 'Sesi Google Drive terputus saat membuat folder.';
          emitDriveDisconnectedAlert(msg, 'expired');
          return { ok: false, expired: true, statusCode: 401, error: msg, syncedCount: 0, driveFolderId: null, driveFolderName: folderName };
        }
        if (!createFolderRes.ok) {
          const errText = await createFolderRes.text();
          return { ok: false, statusCode: createFolderRes.status, error: `Gagal membuat folder Google Drive: ${errText}`, syncedCount: 0, driveFolderId: null, driveFolderName: folderName };
        }
        const createdFolder = (await createFolderRes.json()) as { id: string };
        folderId = createdFolder.id;
      }

      store.settings.driveFolderId = folderId;
      saveStore(store);
    }

    const pendingPhotos = store.photos.filter((p) => !p.driveSynced);
    const syncedResults: { id: string; driveFileId: string; driveWebViewLink: string }[] = [];

    for (const photo of pendingPhotos) {
      const diskPath = resolvePhotoDiskPath(photo);
      if (!diskPath) continue;

      const fileBytes = fs.readFileSync(diskPath);
      const mimeType = photo.fileName.endsWith('.png') ? 'image/png' : 'image/jpeg';
      const boundary = `lumina_${crypto.randomBytes(8).toString('hex')}`;

      const metadataPart = JSON.stringify({
        name: photo.fileName,
        parents: [folderId],
        description: `${photo.caption} — Foto oleh ${photo.guestName} (${photo.category})`,
      });

      const head = Buffer.from(
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadataPart}\r\n--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`,
        'utf-8'
      );
      const tail = Buffer.from(`\r\n--${boundary}--`, 'utf-8');
      const multipartBody = Buffer.concat([head, fileBytes, tail]);

      const uploadRes = await fetch(
        'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': `multipart/related; boundary=${boundary}`,
          },
          body: multipartBody,
        }
      );

      if (uploadRes.status === 401 || uploadRes.status === 403) {
        const msg = 'Koneksi Google Drive terputus saat menyinkronkan foto secara real-time.';
        emitDriveDisconnectedAlert(msg, 'expired');
        return {
          ok: false,
          expired: true,
          statusCode: 401,
          error: msg,
          syncedCount: syncedResults.length,
          driveFolderId: folderId,
          driveFolderName: folderName,
        };
      }

      if (uploadRes.ok) {
        const uploaded = (await uploadRes.json()) as { id: string; webViewLink?: string };
        photo.driveSynced = true;
        photo.driveFileId = uploaded.id;
        photo.driveWebViewLink =
          uploaded.webViewLink || `https://drive.google.com/file/d/${uploaded.id}/view`;
        syncedResults.push({
          id: photo.id,
          driveFileId: uploaded.id,
          driveWebViewLink: photo.driveWebViewLink,
        });
      }
    }

    if (syncedResults.length > 0) {
      const notif: PushNotificationItem = {
        id: `notif-drive-${Date.now()}`,
        type: 'drive_sync',
        title: 'Sinkronisasi Google Drive Selesai',
        message: `${syncedResults.length} foto berhasil dicadangkan real-time ke folder "${folderName}".`,
        createdAt: new Date().toISOString(),
        targetRole: 'admin',
      };
      store.notifications = [notif, ...store.notifications].slice(0, 50);
      saveStore(store);

      broadcastEvent({
        type: 'photos:bulk_synced',
        syncedIds: syncedResults.map((s) => s.id),
        driveFolderId: folderId,
        photos: store.photos,
        analytics: computeDailyAnalytics(store.photos, store.settings.galleryCategories),
      });
      broadcastEvent({ type: 'notification:push', notification: notif });
    }

    return {
      ok: true,
      syncedCount: syncedResults.length,
      driveFolderId: folderId,
      driveFolderName: folderName,
    };
  } catch (err) {
    console.error('Drive sync error:', err);
    const msg = 'Koneksi ke layanan Google Drive terputus atau tidak dapat dijangkau.';
    emitDriveDisconnectedAlert(msg, 'expired');
    return {
      ok: false,
      statusCode: 502,
      error: msg,
      syncedCount: 0,
      driveFolderId: store.settings.driveFolderId,
      driveFolderName: folderName,
    };
  } finally {
    driveSyncInFlight = false;
  }
}

function maybeEmitLowQuotaWarning() {
  const status = evaluateQuotaStatus({
    guestUploadCount: 0,
    perGuestLimit: store.settings.perGuestLimit,
    totalPhotos: store.photos.length,
    globalLimit: store.settings.globalLimit,
    lowQuotaThresholdPercent: store.settings.lowQuotaThresholdPercent,
  });

  if (status.isLowQuotaWarning) {
    const { title, message } = formatLowQuotaNotification({
      coupleNames: store.settings.coupleNames,
      eventDate: store.settings.eventDate,
      used: store.photos.length,
      limit: store.settings.globalLimit,
      usagePercent: status.globalUsagePercent,
      isGlobalFull: status.isGlobalFull,
      titleTemplate: store.settings.lowQuotaNotifTitle,
      messageTemplate: store.settings.lowQuotaNotifMessage,
    });

    const notif: PushNotificationItem = {
      id: `notif-quota-${Date.now()}`,
      type: 'quota_warning',
      title,
      message,
      createdAt: new Date().toISOString(),
      targetRole: 'admin',
    };
    store.notifications = [notif, ...store.notifications].slice(0, 50);
    saveStore(store);
    broadcastEvent({ type: 'notification:push', notification: notif });
  }
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, photos: store.photos.length, presence: getPresenceSummary() });
});

app.get('/api/state', (req, res) => {
  const guestId = String(req.headers['x-guest-id'] || req.query.guestId || 'guest-anonymous');
  res.json(buildStatePayload(guestId));
});

app.post('/api/photos', (req, res) => {
  const { imageDataUrl, guestId, guestName, caption, category, watermarked, qrCodeId, frameId, frameName } =
    req.body ?? {};
  const cleanGuestId = sanitizeGuestId(guestId);

  if (typeof imageDataUrl !== 'string' || !imageDataUrl.startsWith('data:image/')) {
    return res.status(400).json({ error: 'Format gambar tidak valid. Gunakan kamera atau file gambar.' });
  }

  const guestUploadCount = store.photos.filter((p) => p.guestId === cleanGuestId).length;
  const quotaCheck = evaluateQuotaStatus({
    guestUploadCount,
    perGuestLimit: store.settings.perGuestLimit,
    totalPhotos: store.photos.length,
    globalLimit: store.settings.globalLimit,
    lowQuotaThresholdPercent: store.settings.lowQuotaThresholdPercent,
  });

  if (!quotaCheck.canUpload) {
    const errMsg =
      quotaCheck.reason === 'global_limit_reached'
        ? 'Kuota galeri pernikahan sudah penuh. Hubungi pengelola acara untuk menambah kuota.'
        : `Batas unggah Anda (${store.settings.perGuestLimit} foto per tamu) telah tercapai.`;
    return res.status(403).json({ error: errMsg, reason: quotaCheck.reason });
  }

  const match = imageDataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/);
  if (!match) {
    return res.status(400).json({ error: 'Data gambar base64 tidak valid.' });
  }

  const ext = match[1] === 'png' ? 'png' : 'jpg';
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 15 * 1024 * 1024) {
    return res.status(413).json({ error: 'Ukuran foto maksimal 15 MB.' });
  }

  const safeGuestName = String(guestName || 'Tamu Undangan').trim().slice(0, 60) || 'Tamu Undangan';
  const safeCaption = String(caption || 'Momen Bahagia').trim().slice(0, 140) || 'Momen Bahagia';
  const validCategories =
    store.settings.galleryCategories.length > 0
      ? store.settings.galleryCategories
      : [...DEFAULT_GALLERY_CATEGORIES];
  const matchedCategory = validCategories.find(
    (c) => c.toLowerCase() === String(category || '').trim().toLowerCase()
  );
  const safeCategory: PhotoCategory = matchedCategory || validCategories[0] || 'Candid';
  const cleanQrId =
    typeof qrCodeId === 'string' && qrCodeId.trim().length > 0
      ? qrCodeId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
      : null;

  const id = `photo-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const slugName = safeGuestName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 20) || 'tamu';
  const fileName = `${id}-${slugName}.${ext}`;
  const diskPath = path.join(UPLOADS_DIR, fileName);

  fs.writeFileSync(diskPath, buffer);

  const resolvedOrientation: 'portrait' | 'landscape' =
    req.body?.orientation === 'portrait' || req.body?.orientation === 'landscape'
      ? req.body.orientation
      : guestUploadCount === 0
      ? 'portrait'
      : 'landscape';

  const newPhoto: PhotoRecord = {
    id,
    guestId: cleanGuestId,
    guestName: safeGuestName,
    caption: safeCaption,
    category: safeCategory,
    imageUrl: `/uploads/${fileName}`,
    fileName,
    watermarked: Boolean(watermarked),
    createdAt: new Date().toISOString(),
    driveSynced: false,
    driveFileId: null,
    driveWebViewLink: null,
    qrCodeId: cleanQrId,
    frameId: typeof frameId === 'string' && frameId.trim() ? frameId.trim().slice(0, 64) : null,
    frameName:
      typeof frameName === 'string' && frameName.trim() ? frameName.trim().slice(0, 60) : null,
    orientation: resolvedOrientation,
    isSeed: false,
  };

  store.photos = [newPhoto, ...store.photos];

  if (cleanQrId) {
    const matchedQr = store.qrCodes.find((q) => q.id === cleanQrId);
    if (matchedQr) {
      matchedQr.uploadsCount += 1;
    }
  }

  saveStore(store);

  broadcastEvent({
    type: 'photo:created',
    photo: newPhoto,
    analytics: computeDailyAnalytics(store.photos, store.settings.galleryCategories),
    qrCodes: store.qrCodes,
  });

  maybeEmitLowQuotaWarning();

  // Real-time background Google Drive sync right when a photo arrives (no reconnect needed)
  if (store.settings.autoSyncDrive && activeDriveSession?.accessToken) {
    void syncPendingPhotosToDrive(activeDriveSession.accessToken);
  }

  const updatedQuota = evaluateQuotaStatus({
    guestUploadCount: guestUploadCount + 1,
    perGuestLimit: store.settings.perGuestLimit,
    totalPhotos: store.photos.length,
    globalLimit: store.settings.globalLimit,
    lowQuotaThresholdPercent: store.settings.lowQuotaThresholdPercent,
  });

  let guestNotification: PushNotificationItem | null = null;
  if (store.settings.guestUploadNotifEnabled) {
    const formatted = formatGuestUploadNotification({
      coupleNames: store.settings.coupleNames,
      eventDate: store.settings.eventDate,
      guestName: safeGuestName,
      guestRemaining: updatedQuota.guestRemaining,
      titleTemplate: store.settings.guestUploadNotifTitle,
      messageTemplate: store.settings.guestUploadNotifMessage,
    });
    guestNotification = {
      id: `notif-upload-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      type: 'guest_upload',
      title: formatted.title,
      message: formatted.message,
      createdAt: new Date().toISOString(),
      targetRole: 'guest',
      targetGuestId: cleanGuestId,
    };
    store.notifications = [guestNotification, ...store.notifications].slice(0, 60);
    saveStore(store);
  }

  return res.status(201).json({
    photo: newPhoto,
    qrCodes: store.qrCodes,
    guestNotification,
    guestUsage: {
      guestId: cleanGuestId,
      uploadedCount: guestUploadCount + 1,
      ...updatedQuota,
    },
  });
});

app.delete('/api/photos/:id', (req, res) => {
  const { id } = req.params;
  const target = store.photos.find((p) => p.id === id);
  if (!target) {
    return res.status(404).json({ error: 'Foto tidak ditemukan.' });
  }

  if (!target.isSeed && target.imageUrl.startsWith('/uploads/')) {
    const diskPath = path.resolve(UPLOADS_DIR, path.basename(target.imageUrl));
    if (fs.existsSync(diskPath)) {
      fs.unlinkSync(diskPath);
    }
  }

  store.photos = store.photos.filter((p) => p.id !== id);
  saveStore(store);

  broadcastEvent({
    type: 'photo:deleted',
    photoId: id,
    analytics: computeDailyAnalytics(store.photos, store.settings.galleryCategories),
  });

  return res.json({ deletedId: id });
});

app.patch('/api/settings', (req, res) => {
  const validation = validateAdminSettingsPatch(req.body ?? {});
  if (!validation.valid) {
    return res.status(400).json({ error: validation.error });
  }

  store.settings = {
    ...store.settings,
    ...validation.sanitized,
  };
  saveStore(store);

  broadcastEvent({
    type: 'settings:updated',
    settings: store.settings,
  });

  maybeEmitLowQuotaWarning();

  return res.json({ settings: store.settings });
});

app.post('/api/drive/session', async (req, res) => {
  const authHeader = req.headers.authorization;
  const accessToken =
    authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice('Bearer '.length).trim() : '';
  if (!accessToken) {
    return res.status(401).json({
      status: 'expired',
      code: 'DRIVE_TOKEN_EXPIRED',
      error: 'Token Google Drive diperlukan.',
    });
  }

  try {
    const aboutRes = await fetch(
      'https://www.googleapis.com/drive/v3/about?fields=user(emailAddress,displayName)',
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (aboutRes.status === 401 || aboutRes.status === 403) {
      emitDriveDisconnectedAlert('Token Google Drive tidak sah atau sudah kedaluwarsa.', 'expired');
      return res.status(401).json({
        status: 'expired',
        code: 'DRIVE_TOKEN_EXPIRED',
        error: 'Token Google Drive kedaluwarsa.',
      });
    }
    const aboutData = aboutRes.ok
      ? ((await aboutRes.json()) as { user?: { emailAddress?: string; displayName?: string } })
      : {};
    const email = aboutData.user?.emailAddress || (req.body?.email ? String(req.body.email) : null);
    const displayName =
      aboutData.user?.displayName || (req.body?.displayName ? String(req.body.displayName) : null);

    activeDriveSession = {
      accessToken,
      email,
      displayName,
      connectedAt: new Date().toISOString(),
    };

    broadcastEvent({
      type: 'drive:status',
      status: 'connected',
      email,
      displayName,
    });

    if (store.settings.autoSyncDrive) {
      void syncPendingPhotosToDrive(accessToken);
    }

    return res.json({
      status: 'connected',
      email,
      displayName,
    });
  } catch {
    return res.status(502).json({
      status: 'expired',
      error: 'Tidak dapat memverifikasi koneksi Google Drive.',
    });
  }
});

app.delete('/api/drive/session', (req, res) => {
  const wasConnected = Boolean(activeDriveSession);
  const explicitReason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
  if (explicitReason && wasConnected) {
    emitDriveDisconnectedAlert(explicitReason, 'disconnected');
  } else {
    activeDriveSession = null;
    broadcastEvent({
      type: 'drive:status',
      status: 'disconnected',
      email: null,
      displayName: null,
    });
  }
  return res.json({ status: 'disconnected' });
});

app.get('/api/drive/status', async (req, res) => {
  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice('Bearer '.length).trim() : '';
  const accessToken = bearerToken || activeDriveSession?.accessToken || '';

  if (!accessToken) {
    if (activeDriveSession) {
      emitDriveDisconnectedAlert(
        'Sesi Google Drive terputus atau token kedaluwarsa.',
        'expired'
      );
    }
    return res.status(401).json({
      status: 'expired',
      code: 'DRIVE_TOKEN_EXPIRED',
      error: 'Token Google Drive tidak tersedia atau sudah kedaluwarsa.',
    });
  }

  try {
    const aboutRes = await fetch(
      'https://www.googleapis.com/drive/v3/about?fields=user(emailAddress,displayName)',
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    if (aboutRes.status === 401 || aboutRes.status === 403) {
      const msg = 'Koneksi Google Drive terputus atau token kedaluwarsa. Silakan hubungkan ulang.';
      emitDriveDisconnectedAlert(msg, 'expired');
      return res.status(401).json({
        status: 'expired',
        code: 'DRIVE_TOKEN_EXPIRED',
        error: msg,
      });
    }

    if (!aboutRes.ok) {
      return res.status(aboutRes.status).json({
        status: 'expired',
        error: 'Gagal memverifikasi status koneksi Google Drive.',
      });
    }

    const aboutData = (await aboutRes.json()) as {
      user?: { emailAddress?: string; displayName?: string };
    };
    activeDriveSession = {
      accessToken,
      email: aboutData.user?.emailAddress || activeDriveSession?.email || null,
      displayName: aboutData.user?.displayName || activeDriveSession?.displayName || null,
      connectedAt: activeDriveSession?.connectedAt || new Date().toISOString(),
    };
    return res.json({
      status: 'connected',
      driveUser: aboutData.user || null,
    });
  } catch {
    const msg = 'Koneksi Google Drive terputus karena jaringan tidak dapat menjangkau Drive API.';
    emitDriveDisconnectedAlert(msg, 'expired');
    return res.status(502).json({
      status: 'expired',
      error: msg,
    });
  }
});

app.post('/api/drive/sync', async (req, res) => {
  const authHeader = req.headers.authorization;
  const bearerToken =
    authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice('Bearer '.length).trim() : '';
  const accessToken = bearerToken || activeDriveSession?.accessToken || '';

  if (!accessToken) {
    const msg = 'Koneksi Google Drive terputus atau token belum tersedia. Hubungkan akun Google terlebih dahulu.';
    if (activeDriveSession) {
      emitDriveDisconnectedAlert(msg, 'expired');
    }
    return res.status(401).json({
      code: 'DRIVE_TOKEN_EXPIRED',
      error: msg,
    });
  }

  const syncResult = await syncPendingPhotosToDrive(accessToken);
  if (!syncResult.ok) {
    return res.status(syncResult.statusCode || 500).json({
      code: syncResult.expired ? 'DRIVE_TOKEN_EXPIRED' : undefined,
      error: syncResult.error || 'Sinkronisasi Google Drive gagal.',
    });
  }

  return res.json({
    syncedCount: syncResult.syncedCount,
    driveFolderId: syncResult.driveFolderId,
    driveFolderName: syncResult.driveFolderName,
    photos: store.photos,
    settings: store.settings,
  });
});

app.get('/api/photos/download-zip', async (_req, res) => {
  try {
    const zip = new JSZip();
    const coupleSlug =
      store.settings.coupleNames
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'pernikahan';
    const folder = zip.folder(`galeri-pernikahan-${coupleSlug}`);
    if (!folder) {
      return res.status(500).json({ error: 'Gagal membuat arsip ZIP.' });
    }

    let addedCount = 0;
    for (let i = 0; i < store.photos.length; i += 1) {
      const photo = store.photos[i];
      const diskPath = resolvePhotoDiskPath(photo);
      if (!diskPath) continue;
      const bytes = fs.readFileSync(diskPath);
      const safeIndex = String(i + 1).padStart(2, '0');
      folder.file(`${safeIndex}-${photo.fileName}`, bytes);
      addedCount += 1;
    }

    folder.file(
      'daftar-foto.txt',
      store.photos
        .map(
          (p, idx) =>
            `${idx + 1}. ${p.fileName} | Tamu: ${p.guestName} | Kategori: ${p.category} | Watermark: ${p.watermarked ? 'Ya' : 'Tidak'} | Waktu: ${p.createdAt}`
        )
        .join('\n')
    );

    const zipBuffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="galeri-pernikahan-${coupleSlug}.zip"`
    );
    res.setHeader('X-Photo-Count', String(addedCount));
    return res.send(zipBuffer);
  } catch (err) {
    console.error('ZIP export error:', err);
    return res.status(500).json({ error: 'Gagal mengunduh arsip ZIP.' });
  }
});

app.post('/api/categories', (req, res) => {
  const rawName = String(req.body?.name ?? '').trim().slice(0, 32);
  if (rawName.length < 2) {
    return res.status(400).json({ error: 'Nama kategori minimal 2 karakter.' });
  }
  const current = store.settings.galleryCategories || [...DEFAULT_GALLERY_CATEGORIES];
  if (current.some((c) => c.toLowerCase() === rawName.toLowerCase())) {
    return res.status(400).json({ error: `Kategori "${rawName}" sudah ada.` });
  }
  const check = sanitizeGalleryCategories([...current, rawName]);
  if (!check.valid || !check.categories) {
    return res.status(400).json({ error: check.error || 'Kategori tidak valid.' });
  }

  store.settings.galleryCategories = check.categories;
  saveStore(store);

  const analytics = computeDailyAnalytics(store.photos, store.settings.galleryCategories);
  broadcastEvent({
    type: 'categories:updated',
    settings: store.settings,
    photos: store.photos,
    qrCodes: store.qrCodes,
    analytics,
  });
  return res.status(201).json({ categories: store.settings.galleryCategories, analytics });
});

app.patch('/api/categories', (req, res) => {
  const oldName = String(req.body?.oldName ?? '').trim();
  const newName = String(req.body?.newName ?? '').trim().slice(0, 32);
  if (!oldName || newName.length < 2) {
    return res.status(400).json({ error: 'Nama kategori baru minimal 2 karakter.' });
  }
  if (newName.toLowerCase() === 'semua') {
    return res.status(400).json({ error: 'Nama kategori "Semua" dicadangkan oleh sistem.' });
  }

  const current = store.settings.galleryCategories || [...DEFAULT_GALLERY_CATEGORIES];
  const idx = current.findIndex((c) => c.toLowerCase() === oldName.toLowerCase());
  if (idx === -1) {
    return res.status(404).json({ error: 'Kategori tidak ditemukan.' });
  }

  const duplicate = current.some(
    (c, i) => i !== idx && c.toLowerCase() === newName.toLowerCase()
  );
  if (duplicate) {
    return res.status(400).json({ error: `Kategori "${newName}" sudah digunakan.` });
  }

  const targetOld = current[idx];
  const nextCategories = current.map((c, i) => (i === idx ? newName : c));
  const check = sanitizeGalleryCategories(nextCategories);
  if (!check.valid || !check.categories) {
    return res.status(400).json({ error: check.error || 'Kategori tidak valid.' });
  }

  store.settings.galleryCategories = check.categories;
  store.photos = store.photos.map((p) =>
    p.category === targetOld ? { ...p, category: newName } : p
  );
  store.qrCodes = store.qrCodes.map((q) =>
    q.defaultCategory === targetOld ? { ...q, defaultCategory: newName } : q
  );
  saveStore(store);

  const analytics = computeDailyAnalytics(store.photos, store.settings.galleryCategories);
  broadcastEvent({
    type: 'categories:updated',
    settings: store.settings,
    photos: store.photos,
    qrCodes: store.qrCodes,
    analytics,
  });
  return res.json({ categories: store.settings.galleryCategories, analytics });
});

app.delete('/api/categories/:name', (req, res) => {
  const targetName = decodeURIComponent(req.params.name || '').trim();
  const current = store.settings.galleryCategories || [...DEFAULT_GALLERY_CATEGORIES];
  if (current.length <= 1) {
    return res.status(400).json({ error: 'Minimal harus tersisa 1 kategori galeri.' });
  }

  const idx = current.findIndex((c) => c.toLowerCase() === targetName.toLowerCase());
  if (idx === -1) {
    return res.status(404).json({ error: 'Kategori tidak ditemukan.' });
  }

  const removed = current[idx];
  const nextCategories = current.filter((_, i) => i !== idx);
  const fallbackCategory = nextCategories[0];

  store.settings.galleryCategories = nextCategories;
  store.photos = store.photos.map((p) =>
    p.category === removed ? { ...p, category: fallbackCategory } : p
  );
  store.qrCodes = store.qrCodes.map((q) =>
    q.defaultCategory === removed ? { ...q, defaultCategory: fallbackCategory } : q
  );
  saveStore(store);

  const analytics = computeDailyAnalytics(store.photos, store.settings.galleryCategories);
  broadcastEvent({
    type: 'categories:updated',
    settings: store.settings,
    photos: store.photos,
    qrCodes: store.qrCodes,
    analytics,
  });
  return res.json({ categories: store.settings.galleryCategories, analytics });
});

app.post('/api/events', (req, res) => {
  const validation = validateWeddingEventInput(req.body ?? {}, store.settings.venue);
  if (!validation.valid || !validation.sanitized) {
    return res.status(400).json({ error: validation.error || 'Input jadwal acara tidak valid.' });
  }

  const newEvent: WeddingEvent = {
    id: `evt-${Date.now()}`,
    ...validation.sanitized,
  };

  store.events = [...store.events, newEvent].sort(
    (a, b) => new Date(a.startTimeISO).getTime() - new Date(b.startTimeISO).getTime()
  );

  const notif: PushNotificationItem = {
    id: `notif-event-${Date.now()}`,
    type: 'event_update',
    title: `Update Acara Baru: ${newEvent.title}`,
    message: `${newEvent.location} · Pengingat otomatis ${newEvent.reminderMinutesBefore} menit sebelum dimulai.`,
    createdAt: new Date().toISOString(),
    targetRole: 'all',
  };

  store.notifications = [notif, ...store.notifications].slice(0, 50);
  saveStore(store);

  broadcastEvent({ type: 'schedule:updated', events: store.events });
  broadcastEvent({ type: 'notification:push', notification: notif });

  return res.status(201).json({ event: newEvent, events: store.events });
});

app.patch('/api/events/:id', (req, res) => {
  const { id } = req.params;
  const target = store.events.find((e) => e.id === id);
  if (!target) {
    return res.status(404).json({ error: 'Agenda tidak ditemukan.' });
  }

  const merged = {
    title: req.body?.title ?? target.title,
    description: req.body?.description ?? target.description,
    startTimeISO: req.body?.startTimeISO ?? target.startTimeISO,
    endTimeISO: req.body?.endTimeISO ?? target.endTimeISO,
    location: req.body?.location ?? target.location,
    reminderMinutesBefore: req.body?.reminderMinutesBefore ?? target.reminderMinutesBefore,
  };

  const validation = validateWeddingEventInput(merged, store.settings.venue);
  if (!validation.valid || !validation.sanitized) {
    return res.status(400).json({ error: validation.error || 'Perubahan jadwal tidak valid.' });
  }

  const updatedEvent: WeddingEvent = {
    id: target.id,
    ...validation.sanitized,
  };

  store.events = store.events
    .map((e) => (e.id === id ? updatedEvent : e))
    .sort((a, b) => new Date(a.startTimeISO).getTime() - new Date(b.startTimeISO).getTime());

  saveStore(store);
  broadcastEvent({ type: 'schedule:updated', events: store.events });
  return res.json({ event: updatedEvent, events: store.events });
});

app.post('/api/events/:id/remind', (req, res) => {
  const { id } = req.params;
  const ev = store.events.find((e) => e.id === id);
  if (!ev) {
    return res.status(404).json({ error: 'Agenda tidak ditemukan.' });
  }

  const notif: PushNotificationItem = {
    id: `notif-reminder-${Date.now()}`,
    type: 'event_reminder',
    title: `Pengingat Acara: ${ev.title}`,
    message: `Bertempat di ${ev.location}. ${ev.description}`,
    createdAt: new Date().toISOString(),
    targetRole: 'all',
  };

  store.notifications = [notif, ...store.notifications].slice(0, 50);
  saveStore(store);
  broadcastEvent({ type: 'notification:push', notification: notif });
  return res.status(201).json({ notification: notif });
});

app.delete('/api/events/:id', (req, res) => {
  const { id } = req.params;
  const exists = store.events.some((e) => e.id === id);
  if (!exists) {
    return res.status(404).json({ error: 'Agenda tidak ditemukan.' });
  }

  store.events = store.events.filter((e) => e.id !== id);
  saveStore(store);
  broadcastEvent({ type: 'schedule:updated', events: store.events });
  return res.json({ events: store.events });
});

app.post('/api/notifications/broadcast', (req, res) => {
  const { title, message } = req.body ?? {};
  const cleanTitle = String(title || '').trim();
  const cleanMessage = String(message || '').trim();

  if (cleanTitle.length < 2 || cleanMessage.length < 2) {
    return res.status(400).json({ error: 'Judul dan isi pengumuman wajib diisi.' });
  }

  const notif: PushNotificationItem = {
    id: `notif-broadcast-${Date.now()}`,
    type: 'event_update',
    title: cleanTitle.slice(0, 80),
    message: cleanMessage.slice(0, 220),
    createdAt: new Date().toISOString(),
    targetRole: 'all',
  };

  store.notifications = [notif, ...store.notifications].slice(0, 50);
  saveStore(store);
  broadcastEvent({ type: 'notification:push', notification: notif });

  return res.status(201).json({ notification: notif });
});

app.post('/api/qr-codes', (req, res) => {
  const validation = validateQrCodeInput(req.body ?? {}, store.settings.galleryCategories);
  if (!validation.valid || !validation.label || !validation.defaultCategory) {
    return res.status(400).json({ error: validation.error || 'Input QR tidak valid.' });
  }

  const suffix = crypto.randomBytes(2).toString('hex');
  const id = generateUniqueQrId(validation.label, suffix);
  const code = generateUniqueQrDisplayCode(validation.label, suffix);

  const newQr: UniqueQrCode = {
    id,
    code,
    label: validation.label,
    defaultCategory: validation.defaultCategory,
    createdAt: new Date().toISOString(),
    scansCount: 0,
    uploadsCount: 0,
  };

  store.qrCodes = [newQr, ...store.qrCodes];
  saveStore(store);

  broadcastEvent({ type: 'qrcodes:updated', qrCodes: store.qrCodes });
  return res.status(201).json({ qrCode: newQr, qrCodes: store.qrCodes });
});

app.post('/api/qr-codes/:id/scan', (req, res) => {
  const { id } = req.params;
  if (id === 'qr-general') {
    const primary = store.qrCodes.find((q) => q.id === 'qr-poster-utama');
    if (primary) {
      primary.scansCount += 1;
      saveStore(store);
      broadcastEvent({ type: 'qrcodes:updated', qrCodes: store.qrCodes });
    }
    return res.json({ qrCode: primary || { id: 'qr-general' }, qrCodes: store.qrCodes });
  }
  const target = store.qrCodes.find((q) => q.id === id);
  if (!target) {
    return res.status(404).json({ error: 'Kode QR tidak ditemukan.' });
  }

  target.scansCount += 1;
  saveStore(store);
  broadcastEvent({ type: 'qrcodes:updated', qrCodes: store.qrCodes });
  return res.json({ qrCode: target, qrCodes: store.qrCodes });
});

app.delete('/api/qr-codes/:id', (req, res) => {
  const { id } = req.params;
  if (id === 'qr-poster-utama') {
    return res.status(400).json({ error: 'Poster QR utama tidak dapat dihapus.' });
  }
  const exists = store.qrCodes.some((q) => q.id === id);
  if (!exists) {
    return res.status(404).json({ error: 'Kode QR tidak ditemukan.' });
  }

  store.qrCodes = store.qrCodes.filter((q) => q.id !== id);
  saveStore(store);
  broadcastEvent({ type: 'qrcodes:updated', qrCodes: store.qrCodes });
  return res.json({ deletedId: id, qrCodes: store.qrCodes });
});

function saveUploadedFrameDesign(dataUrl: unknown): {
  valid: boolean;
  overlayImageUrl?: string;
  error?: string;
  statusCode?: number;
} {
  const parsed = parseFrameImageDataUrl(dataUrl);
  if (!parsed.valid || !parsed.ext || !parsed.base64) {
    return { valid: false, error: parsed.error || 'Format overlay gambar frame tidak valid.', statusCode: 400 };
  }
  const buf = Buffer.from(parsed.base64, 'base64');
  if (buf.length > 6 * 1024 * 1024) {
    return { valid: false, error: 'Ukuran overlay frame maksimal 6 MB.', statusCode: 413 };
  }
  const frameFileName = `frame-${Date.now()}-${crypto.randomBytes(3).toString('hex')}.${parsed.ext}`;
  fs.writeFileSync(path.join(FRAME_UPLOADS_DIR, frameFileName), buf);
  return { valid: true, overlayImageUrl: `/uploads/frames/${frameFileName}` };
}

function removeStoredFrameFile(overlayImageUrl: string | null | undefined) {
  if (overlayImageUrl && overlayImageUrl.startsWith('/uploads/frames/')) {
    const filePath = path.resolve(FRAME_UPLOADS_DIR, path.basename(overlayImageUrl));
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }
}

app.post('/api/frames', (req, res) => {
  const validation = validateFrameInput(req.body ?? {});
  if (!validation.valid || !validation.sanitized) {
    return res.status(400).json({ error: validation.error || 'Input frame tidak valid.' });
  }

  let overlayImageUrl: string | null = null;
  if (validation.sanitized.style === 'custom-png' && typeof req.body?.overlayDataUrl === 'string') {
    const saved = saveUploadedFrameDesign(req.body.overlayDataUrl);
    if (!saved.valid || !saved.overlayImageUrl) {
      return res.status(saved.statusCode || 400).json({ error: saved.error || 'Gagal menyimpan desain frame.' });
    }
    overlayImageUrl = saved.overlayImageUrl;
  }

  const makeDefault = Boolean(req.body?.isDefault);
  if (makeDefault) {
    store.frames = store.frames.map((f) => ({ ...f, isDefault: false }));
  }

  const newFrame: PhotoFrameAddon = {
    id: `frame-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    name: validation.sanitized.name,
    style: validation.sanitized.style,
    accentColor: validation.sanitized.accentColor,
    footerText: validation.sanitized.footerText,
    overlayImageUrl,
    enabled: req.body?.enabled !== false,
    isDefault: makeDefault,
    createdAt: new Date().toISOString(),
  };

  store.frames = [newFrame, ...store.frames];
  saveStore(store);
  broadcastEvent({ type: 'frames:updated', frames: store.frames });
  return res.status(201).json({ frame: newFrame, frames: store.frames });
});

app.patch('/api/frames/:id', (req, res) => {
  const { id } = req.params;
  const target = store.frames.find((f) => f.id === id);
  if (!target) {
    return res.status(404).json({ error: 'Frame tidak ditemukan.' });
  }

  const body = req.body ?? {};

  if (typeof body.overlayDataUrl === 'string' && body.overlayDataUrl.length > 0) {
    const saved = saveUploadedFrameDesign(body.overlayDataUrl);
    if (!saved.valid || !saved.overlayImageUrl) {
      return res.status(saved.statusCode || 400).json({ error: saved.error || 'Gagal menyimpan desain frame.' });
    }
    removeStoredFrameFile(target.overlayImageUrl);
    target.overlayImageUrl = saved.overlayImageUrl;
    target.style = 'custom-png';
  } else if (typeof body.style === 'string' && VALID_FRAME_STYLES.includes(body.style as PhotoFrameStyle)) {
    const nextStyle = body.style as PhotoFrameStyle;
    if (nextStyle === 'custom-png' && !target.overlayImageUrl) {
      return res.status(400).json({ error: 'Unggah file desain frame terlebih dahulu untuk gaya Custom Upload.' });
    }
    target.style = nextStyle;
  }

  if (body.isDefault === true) {
    store.frames = store.frames.map((f) => ({ ...f, isDefault: f.id === id }));
  } else if (body.isDefault === false) {
    target.isDefault = false;
  }

  if (typeof body.enabled === 'boolean') {
    target.enabled = body.enabled;
  }
  if (typeof body.name === 'string' && body.name.trim().length >= 2) {
    target.name = body.name.trim().slice(0, 60);
  }
  if (typeof body.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(body.accentColor.trim())) {
    target.accentColor = body.accentColor.trim();
  }
  if (typeof body.footerText === 'string' && body.footerText.trim().length >= 1) {
    target.footerText = body.footerText.trim().slice(0, 120);
  }

  saveStore(store);
  broadcastEvent({ type: 'frames:updated', frames: store.frames });
  return res.json({ frame: target, frames: store.frames });
});

app.delete('/api/frames/:id', (req, res) => {
  const { id } = req.params;
  const target = store.frames.find((f) => f.id === id);
  if (!target) {
    return res.status(404).json({ error: 'Frame tidak ditemukan.' });
  }

  if (target.overlayImageUrl && target.overlayImageUrl.startsWith('/uploads/frames/')) {
    const filePath = path.resolve(FRAME_UPLOADS_DIR, path.basename(target.overlayImageUrl));
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }

  store.frames = store.frames.filter((f) => f.id !== id);
  saveStore(store);
  broadcastEvent({ type: 'frames:updated', frames: store.frames });
  return res.json({ deletedId: id, frames: store.frames });
});

app.get('/api/calendar/wedding.ics', (_req, res) => {
  const icsContent = generateIcsCalendar(store.events, store.settings.coupleNames);
  const coupleSlug =
    store.settings.coupleNames
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'pernikahan';
  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="jadwal-pernikahan-${coupleSlug}.ics"`
  );
  return res.send(icsContent);
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Lumina Wedding server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
