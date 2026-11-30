import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  BarChart3,
  Bell,
  CheckCircle2,
  CloudUpload,
  HardDrive,
  Link2Off,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  deriveDriveConnectionStatus,
  evaluateQuotaStatus,
  type DailyAnalyticsSummary,
  type PhotoFrameAddon,
  type PhotoRecord,
  type UniqueQrCode,
  type WeddingEvent,
  type WeddingSettings,
} from '../utils/weddingRules';
import {
  clearWorkspaceAccessToken,
  getWorkspaceAccessToken,
  initGoogleWorkspaceAuth,
  signInWithGoogleWorkspace,
  signOutGoogleWorkspace,
} from '../services/googleWorkspace';
import { QrPosterStudio } from './QrPosterStudio';
import { FrameAddonStudio } from './FrameAddonStudio';
import { CategoryManagerCard } from './CategoryManagerCard';
import { AdminScheduleManager } from './AdminScheduleManager';
import { PhotoCollageStudio } from './PhotoCollageStudio';

export interface ServerDriveSessionSummary {
  connected: boolean;
  email: string | null;
  displayName: string | null;
  status: 'connected' | 'disconnected' | 'expired';
}

interface AdminDashboardSectionProps {
  settings: WeddingSettings;
  photos: PhotoRecord[];
  events: WeddingEvent[];
  qrCodes: UniqueQrCode[];
  frames: PhotoFrameAddon[];
  analytics: DailyAnalyticsSummary;
  activeGuestsCount: number;
  driveSession?: ServerDriveSessionSummary;
  onStateChanged: () => void;
}

export const AdminDashboardSection: React.FC<AdminDashboardSectionProps> = ({
  settings,
  photos,
  events,
  qrCodes,
  frames,
  analytics,
  activeGuestsCount,
  driveSession,
  onStateChanged,
}) => {
  // Wedding Identity, Hero Copy, Quota, Near-Limit Alert, Watermark & Guest Upload Notification Form State
  const [coupleNames, setCoupleNames] = useState(settings.coupleNames);
  const [eventDate, setEventDate] = useState(settings.eventDate);
  const [eventTime, setEventTime] = useState(settings.eventTime || '09:00 – 20:00 WIB');
  const [venue, setVenue] = useState(settings.venue);
  const [heroHeadline, setHeroHeadline] = useState(
    settings.heroHeadline || 'Abadikan Setiap Momen Pernikahan {couple}'
  );
  const [heroSubtitle, setHeroSubtitle] = useState(
    settings.heroSubtitle ||
      'Bagikan foto langsung dari kamera ponsel Anda tanpa perlu mendaftar atau masuk akun. Setiap jepretan dilindungi watermark otomatis dan tersinkron ke Google Drive pengelola secara real-time.'
  );
  const [perGuestLimit, setPerGuestLimit] = useState(settings.perGuestLimit);
  const [globalLimit, setGlobalLimit] = useState(settings.globalLimit);
  const [lowQuotaThreshold, setLowQuotaThreshold] = useState(settings.lowQuotaThresholdPercent);
  const [lowQuotaNotifTitle, setLowQuotaNotifTitle] = useState(
    settings.lowQuotaNotifTitle || 'Peringatan: Kuota Mendekati Limit'
  );
  const [lowQuotaNotifMessage, setLowQuotaNotifMessage] = useState(
    settings.lowQuotaNotifMessage ||
      'Kapasitas galeri telah mencapai {percent}% ({used}/{limit} foto). Segera perluas kuota di dasbor pengelola.'
  );
  const [watermarkEnabled, setWatermarkEnabled] = useState(settings.watermarkEnabled);
  const [watermarkTemplate, setWatermarkTemplate] = useState(settings.watermarkTemplate);
  const [driveFolderName, setDriveFolderName] = useState(settings.driveFolderName);
  const [autoSyncDrive, setAutoSyncDrive] = useState(settings.autoSyncDrive);
  const [guestUploadNotifEnabled, setGuestUploadNotifEnabled] = useState(
    settings.guestUploadNotifEnabled ?? true
  );
  const [guestUploadNotifTitle, setGuestUploadNotifTitle] = useState(
    settings.guestUploadNotifTitle || 'Terima Kasih, {guest}!'
  );
  const [guestUploadNotifMessage, setGuestUploadNotifMessage] = useState(
    settings.guestUploadNotifMessage ||
      'Foto Anda berhasil diunggah ke galeri {couple}. Sisa kuota unggah Anda: {remaining} foto.'
  );

  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsFeedback, setSettingsFeedback] = useState<string | null>(null);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  // Google Drive Auth & Sync State
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [driveToken, setDriveToken] = useState<string | null>(getWorkspaceAccessToken());
  const [driveUnauthorized, setDriveUnauthorized] = useState(false);
  const [isCheckingDrive, setIsCheckingDrive] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isSyncingDrive, setIsSyncingDrive] = useState(false);
  const [driveMessage, setDriveMessage] = useState<string | null>(null);
  const [driveError, setDriveError] = useState<string | null>(null);

  // Push Broadcast State
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [broadcastFeedback, setBroadcastFeedback] = useState<string | null>(null);

  // Delete confirmation modal state (no window.confirm)
  const [photoToDelete, setPhotoToDelete] = useState<PhotoRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const serverConnected = Boolean(driveSession?.connected && driveSession?.status === 'connected');
  const driveConnectionState =
    driveSession?.status === 'expired'
      ? 'expired'
      : deriveDriveConnectionStatus({
          hasUser: Boolean(googleUser) || Boolean(driveSession?.email),
          hasToken: Boolean(driveToken) || serverConnected,
          isUnauthorizedError: driveUnauthorized,
        });

  useEffect(() => {
    setCoupleNames(settings.coupleNames);
    setEventDate(settings.eventDate);
    setEventTime(settings.eventTime || '09:00 – 20:00 WIB');
    setVenue(settings.venue);
    setHeroHeadline(settings.heroHeadline || 'Abadikan Setiap Momen Pernikahan {couple}');
    setHeroSubtitle(
      settings.heroSubtitle ||
        'Bagikan foto langsung dari kamera ponsel Anda tanpa perlu mendaftar atau masuk akun. Setiap jepretan dilindungi watermark otomatis dan tersinkron ke Google Drive pengelola secara real-time.'
    );
    setPerGuestLimit(settings.perGuestLimit);
    setGlobalLimit(settings.globalLimit);
    setLowQuotaThreshold(settings.lowQuotaThresholdPercent);
    setLowQuotaNotifTitle(settings.lowQuotaNotifTitle || 'Peringatan: Kuota Mendekati Limit');
    setLowQuotaNotifMessage(
      settings.lowQuotaNotifMessage ||
        'Kapasitas galeri telah mencapai {percent}% ({used}/{limit} foto). Segera perluas kuota di dasbor pengelola.'
    );
    setWatermarkEnabled(settings.watermarkEnabled);
    setWatermarkTemplate(settings.watermarkTemplate);
    setDriveFolderName(settings.driveFolderName);
    setAutoSyncDrive(settings.autoSyncDrive);
    setGuestUploadNotifEnabled(settings.guestUploadNotifEnabled ?? true);
    setGuestUploadNotifTitle(settings.guestUploadNotifTitle || 'Terima Kasih, {guest}!');
    setGuestUploadNotifMessage(
      settings.guestUploadNotifMessage ||
        'Foto Anda berhasil diunggah ke galeri {couple}. Sisa kuota unggah Anda: {remaining} foto.'
    );
  }, [settings]);

  const verifyDriveTokenStatus = useCallback(async (tokenToCheck?: string | null) => {
    setIsCheckingDrive(true);
    try {
      const headers: Record<string, string> = {};
      if (tokenToCheck) {
        headers.Authorization = `Bearer ${tokenToCheck}`;
      }
      const res = await fetch('/api/drive/status', { headers });
      if (res.status === 401 || res.status === 403) {
        clearWorkspaceAccessToken();
        setDriveToken(null);
        setDriveUnauthorized(true);
        const body = await res.json().catch(() => ({}));
        setDriveError(
          body.error || 'Koneksi Google Drive terputus atau token kedaluwarsa. Hubungkan ulang agar sinkronisasi real-time kembali berjalan.'
        );
        return false;
      }
      if (res.ok) {
        setDriveUnauthorized(false);
        setDriveError(null);
        return true;
      }
      return false;
    } catch {
      setDriveUnauthorized(true);
      setDriveError('Koneksi Google Drive terputus karena gangguan jaringan.');
      return false;
    } finally {
      setIsCheckingDrive(false);
    }
  }, []);

  useEffect(() => {
    const unsub = initGoogleWorkspaceAuth(
      (user, token) => {
        setGoogleUser(user);
        setDriveToken(token);
        setDriveUnauthorized(false);
        verifyDriveTokenStatus(token);
      },
      () => {
        setGoogleUser(null);
        setDriveToken(null);
        setDriveUnauthorized(false);
      },
      async (userWithoutToken) => {
        setGoogleUser(userWithoutToken);
        setDriveToken(null);
        // Check if server still holds a valid real-time Drive session in RAM before flagging expired
        const stillHealthyOnServer = await verifyDriveTokenStatus(null);
        if (!stillHealthyOnServer) {
          setDriveUnauthorized(true);
        }
      }
    );
    return () => unsub();
  }, [verifyDriveTokenStatus]);

  // Background Drive health monitor & real-time auto-sync fallback while connected
  useEffect(() => {
    if (driveConnectionState !== 'connected') return;
    const timer = window.setInterval(() => {
      verifyDriveTokenStatus(driveToken || getWorkspaceAccessToken());
    }, 45000);
    return () => window.clearInterval(timer);
  }, [driveConnectionState, driveToken, verifyDriveTokenStatus]);

  const quotaOverview = evaluateQuotaStatus({
    guestUploadCount: 0,
    perGuestLimit: settings.perGuestLimit,
    totalPhotos: photos.length,
    globalLimit: settings.globalLimit,
    lowQuotaThresholdPercent: settings.lowQuotaThresholdPercent,
  });

  const unsyncedCount = photos.filter((p) => !p.driveSynced).length;
  const maxHourlyCount = Math.max(1, ...analytics.hourlyBuckets.map((b) => b.count));

  useEffect(() => {
    if (
      driveConnectionState === 'connected' &&
      settings.autoSyncDrive &&
      unsyncedCount > 0 &&
      !isSyncingDrive
    ) {
      const token = driveToken || getWorkspaceAccessToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      fetch('/api/drive/sync', { method: 'POST', headers })
        .then(async (res) => {
          if (res.status === 401 || res.status === 403) {
            clearWorkspaceAccessToken();
            setDriveToken(null);
            setDriveUnauthorized(true);
            setDriveError('Koneksi Google Drive terputus saat sinkronisasi real-time. Silakan hubungkan ulang.');
          } else if (res.ok) {
            onStateChanged();
          }
        })
        .catch(() => {
          // Handled on next health check
        });
    }
  }, [driveConnectionState, settings.autoSyncDrive, unsyncedCount, isSyncingDrive, driveToken, onStateChanged]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsFeedback(null);
    setSettingsError(null);

    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          coupleNames,
          eventDate,
          eventTime,
          venue,
          heroHeadline,
          heroSubtitle,
          perGuestLimit: Number(perGuestLimit),
          globalLimit: Number(globalLimit),
          lowQuotaThresholdPercent: Number(lowQuotaThreshold),
          lowQuotaNotifTitle,
          lowQuotaNotifMessage,
          watermarkEnabled,
          watermarkTemplate,
          driveFolderName,
          autoSyncDrive,
          guestUploadNotifEnabled,
          guestUploadNotifTitle,
          guestUploadNotifMessage,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan pengaturan acara & kuota.');
      }
      setSettingsFeedback(
        'Seluruh pengaturan acara, kuota unggah, watermark, dan notifikasi tamu berhasil diperbarui.'
      );
      onStateChanged();
    } catch (err) {
      setSettingsError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setDriveError(null);
    setDriveMessage(null);
    try {
      const { user, accessToken } = await signInWithGoogleWorkspace();
      setGoogleUser(user);
      setDriveToken(accessToken);
      setDriveUnauthorized(false);

      // Register Drive session in server memory so real-time auto-sync runs continuously without Reconnect
      await fetch('/api/drive/session', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: user.email,
          displayName: user.displayName,
        }),
      });

      setDriveMessage(
        `Terhubung sebagai ${user.email || user.displayName}. Sinkronisasi real-time Google Drive aktif otomatis.`
      );
      onStateChanged();
    } catch (err) {
      setDriveError(err instanceof Error ? err.message : 'Gagal masuk dengan Google.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await fetch('/api/drive/session', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reason: 'Koneksi Google Drive diputuskan oleh pengelola acara.',
      }),
    }).catch(() => {});
    await signOutGoogleWorkspace();
    setGoogleUser(null);
    setDriveToken(null);
    setDriveUnauthorized(false);
    setDriveMessage(null);
    setDriveError('Koneksi Google Drive terputus. Aktifkan kembali agar sinkronisasi real-time berjalan.');
    onStateChanged();
  };

  const handleSyncToDrive = async () => {
    const token = driveToken || getWorkspaceAccessToken();
    setIsSyncingDrive(true);
    setDriveError(null);
    setDriveMessage(null);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      const res = await fetch('/api/drive/sync', {
        method: 'POST',
        headers,
      });
      const data = await res.json();
      if (res.status === 401 || res.status === 403 || data.code === 'DRIVE_TOKEN_EXPIRED') {
        clearWorkspaceAccessToken();
        setDriveToken(null);
        setDriveUnauthorized(true);
        throw new Error(
          data.error || 'Koneksi Google Drive terputus atau kedaluwarsa. Klik Reconnect untuk menghubungkan ulang.'
        );
      }
      if (!res.ok) {
        throw new Error(data.error || 'Sinkronisasi Google Drive gagal.');
      }
      setDriveUnauthorized(false);
      setDriveMessage(
        data.syncedCount > 0
          ? `${data.syncedCount} foto berhasil diunggah ke folder Google Drive "${data.driveFolderName}".`
          : `Semua foto sudah tersinkron real-time di folder Google Drive "${data.driveFolderName}".`
      );
      onStateChanged();
    } catch (err) {
      setDriveError(err instanceof Error ? err.message : 'Terjadi kesalahan sinkronisasi Drive.');
    } finally {
      setIsSyncingDrive(false);
    }
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingBroadcast(true);
    setBroadcastFeedback(null);
    try {
      const res = await fetch('/api/notifications/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: broadcastTitle.trim(),
          message: broadcastMsg.trim(),
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Gagal mengirim pengumuman.');
      }
      setBroadcastTitle('');
      setBroadcastMsg('');
      setBroadcastFeedback('Notifikasi push berhasil disiarkan ke seluruh tamu aktif.');
      onStateChanged();
    } catch (err) {
      setBroadcastFeedback(err instanceof Error ? err.message : 'Gagal mengirim.');
    } finally {
      setSendingBroadcast(false);
    }
  };

  const confirmDeletePhoto = async () => {
    if (!photoToDelete) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/photos/${encodeURIComponent(photoToDelete.id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setPhotoToDelete(null);
        onStateChanged();
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const zipSlug =
    settings.coupleNames
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'pernikahan';

  return (
    <section aria-labelledby="admin-heading" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      {/* Header + ZIP Export Action */}
      <div className="flex flex-col gap-4 border-b border-[#E2DFD7] pb-6 sm:flex-row sm:items-end sm:justify-between dark:border-[#2B332F]">
        <div>
          <h2
            id="admin-heading"
            className="font-display text-3xl font-semibold tracking-tight text-[#232522] dark:text-[#EAE8E1]"
          >
            Dasbor Pengelola Acara
          </h2>
          <p className="mt-1 text-sm text-[#5C5F58] dark:text-[#A5A9A0]">
            Atur identitas pengantin, batas kuota unggah tamu, notifikasi otomatis, Google Drive, dan poster QR dalam satu halaman.
          </p>
        </div>

        <a
          href="/api/photos/download-zip"
          download={`galeri-pernikahan-${zipSlug}.zip`}
          data-testid="download-zip-btn"
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#2F5E4E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#254A3E] sm:w-auto whitespace-nowrap shrink-0"
        >
          <Archive className="h-4 w-4" aria-hidden="true" />
          <span>Unduh Seluruh Galeri (.ZIP)</span>
        </a>
      </div>

      {/* Google Drive Disconnected Alert */}
      {driveConnectionState === 'expired' && (
        <div
          role="alert"
          data-testid="drive-disconnected-alert"
          className="mt-6 flex flex-col justify-between gap-3 rounded-2xl border border-red-300 bg-red-50/90 p-4 text-red-950 sm:flex-row sm:items-center dark:border-red-900 dark:bg-red-950/40 dark:text-red-100"
        >
          <div className="flex items-start gap-3">
            <Link2Off className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold">Notifikasi Pengelola: Google Drive Terputus</p>
              <p className="mt-0.5 text-xs">
                {driveError ||
                  'Koneksi Google Drive terputus atau token kedaluwarsa. Foto tamu tetap tersimpan lokal dan akan otomatis tersinkron ke Drive setelah dihubungkan kembali.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isSigningIn}
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg bg-red-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isSigningIn ? 'Menghubungkan...' : 'Hubungkan Ulang'}</span>
          </button>
        </div>
      )}

      {/* Low Quota Warning Alert System */}
      {quotaOverview.isLowQuotaWarning && (
        <div
          role="alert"
          data-testid="low-quota-alert"
          className={`mt-6 flex items-start gap-3 rounded-2xl border p-4 ${
            quotaOverview.isGlobalFull
              ? 'border-red-300 bg-red-50/90 text-red-950 dark:border-red-900 dark:bg-red-950/40 dark:text-red-100'
              : 'border-amber-300 bg-amber-50/90 text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100'
          }`}
        >
          <AlertTriangle
            className={`mt-0.5 h-5 w-5 shrink-0 ${
              quotaOverview.isGlobalFull
                ? 'text-red-600 dark:text-red-400'
                : 'text-amber-600 dark:text-amber-400'
            }`}
            aria-hidden="true"
          />
          <div>
            <p className="text-sm font-semibold">
              {quotaOverview.isGlobalFull
                ? 'Peringatan Kritis: Kuota Galeri Telah Penuh'
                : 'Notifikasi Pengelola: Kuota Upload Hampir Habis'}
            </p>
            <p className="mt-0.5 text-xs">
              Penggunaan kuota saat ini{' '}
              <span className="font-mono-tabular font-semibold">
                {photos.length} / {settings.globalLimit} foto ({quotaOverview.globalUsagePercent}%)
              </span>
              . Ambang batas peringatan diatur pada {settings.lowQuotaThresholdPercent}%. Tambahkan kuota global di bawah agar tamu tetap dapat mengunggah foto.
            </p>
          </div>
        </div>
      )}

      {/* 4-Column KPI Summary Strip (2x2 compact grid on mobile) */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E2DFD7] bg-[#FDFCF9] p-4 sm:p-5 dark:border-[#2B332F] dark:bg-[#191F1C]">
          <p className="text-xs font-medium text-[#5C5F58] dark:text-[#A5A9A0]">Tamu Aktif</p>
          <p className="mt-1.5 font-mono-tabular text-2xl font-semibold text-[#232522] sm:text-3xl dark:text-[#EAE8E1]">
            {activeGuestsCount}
          </p>
          <p className="mt-1 text-[11px] text-[#5C5F58] sm:text-xs dark:text-[#A5A9A0]">
            Perangkat online real-time
          </p>
        </div>

        <div className="rounded-2xl border border-[#E2DFD7] bg-[#FDFCF9] p-4 sm:p-5 dark:border-[#2B332F] dark:bg-[#191F1C]">
          <p className="text-xs font-medium text-[#5C5F58] dark:text-[#A5A9A0]">Kuota Galeri</p>
          <p className="mt-1.5 font-mono-tabular text-2xl font-semibold text-[#232522] sm:text-3xl dark:text-[#EAE8E1]">
            {photos.length} <span className="text-base font-normal text-[#7A7E75] sm:text-lg">/ {settings.globalLimit}</span>
          </p>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#EAE7DF] dark:bg-[#262E2A]">
            <div
              className={`h-full transition-all ${
                quotaOverview.isGlobalFull
                  ? 'bg-red-600'
                  : quotaOverview.isLowQuotaWarning
                  ? 'bg-amber-500'
                  : 'bg-[#2F5E4E]'
              }`}
              style={{ width: `${quotaOverview.globalUsagePercent}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-[#E2DFD7] bg-[#FDFCF9] p-4 sm:p-5 dark:border-[#2B332F] dark:bg-[#191F1C]">
          <p className="text-xs font-medium text-[#5C5F58] dark:text-[#A5A9A0]">Google Drive</p>
          <p className="mt-1.5 font-mono-tabular text-2xl font-semibold text-[#232522] sm:text-3xl dark:text-[#EAE8E1]">
            {analytics.driveSyncedCount}{' '}
            <span className="text-base font-normal text-[#7A7E75] sm:text-lg">/ {analytics.totalPhotos}</span>
          </p>
          <p className="mt-1 font-mono-tabular text-[11px] text-[#5C5F58] sm:text-xs dark:text-[#A5A9A0]">
            {unsyncedCount} menunggu sinkron
          </p>
        </div>

        <div className="rounded-2xl border border-[#E2DFD7] bg-[#FDFCF9] p-4 sm:p-5 dark:border-[#2B332F] dark:bg-[#191F1C]">
          <p className="text-xs font-medium text-[#5C5F58] dark:text-[#A5A9A0]">Watermark</p>
          <p className="mt-1.5 font-mono-tabular text-2xl font-semibold text-[#232522] sm:text-3xl dark:text-[#EAE8E1]">
            {analytics.watermarkedPercent}%
          </p>
          <p className="mt-1 font-mono-tabular text-[11px] text-[#5C5F58] sm:text-xs dark:text-[#A5A9A0]">
            {analytics.watermarkedCount} foto terproteksi
          </p>
        </div>
      </div>

      {/* Main 2-Column Admin Panels: Unified Admin Settings Form & Google Drive Sync */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
        {/* Left: All-in-One Wedding Identity, Quota, Watermark & Guest Upload Notification Configuration */}
        <form
          onSubmit={handleSaveSettings}
          data-testid="admin-settings-form"
          className="rounded-2xl border border-[#E2DFD7] bg-[#FDFCF9] p-5 sm:p-6 lg:col-span-7 dark:border-[#2B332F] dark:bg-[#191F1C]"
        >
          <div className="flex items-center justify-between gap-4 border-b border-[#E2DFD7] pb-4 dark:border-[#2B332F]">
            <div>
              <h3 className="text-lg font-semibold text-[#232522] dark:text-[#EAE8E1]">
                Pengaturan Acara, Kuota &amp; Notifikasi Tamu
              </h3>
              <p className="mt-0.5 text-xs text-[#5C5F58] dark:text-[#A5A9A0]">
                Kelola nama pengantin, tanggal acara, limit unggah, watermark, dan pesan notifikasi setelah tamu mengunggah foto.
              </p>
            </div>
            <ShieldCheck className="h-5 w-5 shrink-0 text-[#2F5E4E] dark:text-emerald-400" aria-hidden="true" />
          </div>

          {settingsFeedback && (
            <div
              data-testid="admin-settings-feedback"
              className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-xs font-medium text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{settingsFeedback}</span>
            </div>
          )}

          {settingsError && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
              {settingsError}
            </div>
          )}

          {/* Section 1: Wedding Couple, Date, Time, Venue & User Page Copy */}
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="couple-names-input"
                className="block text-xs font-medium text-[#3F423D] dark:text-[#C9CBC3]"
              >
                Nama Pengantin
              </label>
              <input
                id="couple-names-input"
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={coupleNames}
                onChange={(e) => setCoupleNames(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6D3CA] bg-white px-3.5 py-2 text-sm text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1]"
              />
            </div>

            <div>
              <label
                htmlFor="event-date-input"
                className="block text-xs font-medium text-[#3F423D] dark:text-[#C9CBC3]"
              >
                Tanggal Acara
              </label>
              <input
                id="event-date-input"
                type="text"
                required
                minLength={3}
                maxLength={50}
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6D3CA] bg-white px-3.5 py-2 text-sm text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1]"
              />
            </div>

            <div>
              <label
                htmlFor="event-time-input"
                className="block text-xs font-medium text-[#3F423D] dark:text-[#C9CBC3]"
              >
                Jam Acara
              </label>
              <input
                id="event-time-input"
                type="text"
                required
                minLength={2}
                maxLength={60}
                value={eventTime}
                onChange={(e) => setEventTime(e.target.value)}
                placeholder="Contoh: 09:00 – 20:00 WIB"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6D3CA] bg-white px-3.5 py-2 text-sm text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1]"
              />
            </div>

            <div>
              <label
                htmlFor="venue-input"
                className="block text-xs font-medium text-[#3F423D] dark:text-[#C9CBC3]"
              >
                Lokasi Acara
              </label>
              <input
                id="venue-input"
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6D3CA] bg-white px-3.5 py-2 text-sm text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1]"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="hero-headline-input"
                className="block text-xs font-medium text-[#3F423D] dark:text-[#C9CBC3]"
              >
                Judul Utama Halaman Tamu ({'{couple}'}, {'{date}'}, {'{time}'})
              </label>
              <input
                id="hero-headline-input"
                type="text"
                required
                minLength={4}
                maxLength={140}
                value={heroHeadline}
                onChange={(e) => setHeroHeadline(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6D3CA] bg-white px-3.5 py-2 text-sm text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1]"
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="hero-subtitle-input"
                className="block text-xs font-medium text-[#3F423D] dark:text-[#C9CBC3]"
              >
                Deskripsi Sambutan Halaman Tamu
              </label>
              <textarea
                id="hero-subtitle-input"
                rows={2}
                required
                minLength={4}
                maxLength={320}
                value={heroSubtitle}
                onChange={(e) => setHeroSubtitle(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-[#D6D3CA] bg-white px-3.5 py-2 text-sm text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1]"
              />
            </div>
          </div>

          {/* Section 2: Capacity Limits & Near-Limit Upload Notification */}
          <div className="mt-5 space-y-4 border-t border-[#E2DFD7] pt-5 dark:border-[#2B332F]">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="per-guest-limit-input"
                  className="block text-xs font-medium text-[#3F423D] dark:text-[#C9CBC3]"
                >
                  Kapasitas Foto Per Tamu
                </label>
                <input
                  id="per-guest-limit-input"
                  type="number"
                  min={1}
                  max={100}
                  value={perGuestLimit}
                  onChange={(e) => setPerGuestLimit(Number(e.target.value))}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6D3CA] bg-white px-3.5 py-2 font-mono-tabular text-sm text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1]"
                />
              </div>

              <div>
                <label
                  htmlFor="global-limit-input"
                  className="block text-xs font-medium text-[#3F423D] dark:text-[#C9CBC3]"
                >
                  Kapasitas Total Galeri
                </label>
                <input
                  id="global-limit-input"
                  type="number"
                  min={5}
                  max={10000}
                  value={globalLimit}
                  onChange={(e) => setGlobalLimit(Number(e.target.value))}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6D3CA] bg-white px-3.5 py-2 font-mono-tabular text-sm text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1]"
                />
              </div>

              <div>
                <label
                  htmlFor="threshold-input"
                  className="block text-xs font-medium text-[#3F423D] dark:text-[#C9CBC3]"
                >
                  Ambang Notif Mendekati Limit (%)
                </label>
                <input
                  id="threshold-input"
                  type="number"
                  min={10}
                  max={99}
                  value={lowQuotaThreshold}
                  onChange={(e) => setLowQuotaThreshold(Number(e.target.value))}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6D3CA] bg-white px-3.5 py-2 font-mono-tabular text-sm text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="low-quota-title-input"
                  className="block text-xs font-medium text-[#3F423D] dark:text-[#C9CBC3]"
                >
                  Judul Notif Mendekati Limit ({'{percent}'}, {'{couple}'})
                </label>
                <input
                  id="low-quota-title-input"
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={lowQuotaNotifTitle}
                  onChange={(e) => setLowQuotaNotifTitle(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6D3CA] bg-white px-3.5 py-2 text-sm text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1]"
                />
              </div>

              <div>
                <label
                  htmlFor="low-quota-message-input"
                  className="block text-xs font-medium text-[#3F423D] dark:text-[#C9CBC3]"
                >
                  Pesan Notif Mendekati Limit ({'{used}'}, {'{limit}'}, {'{remaining}'})
                </label>
                <input
                  id="low-quota-message-input"
                  type="text"
                  required
                  minLength={2}
                  maxLength={220}
                  value={lowQuotaNotifMessage}
                  onChange={(e) => setLowQuotaNotifMessage(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6D3CA] bg-white px-3.5 py-2 text-sm text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1]"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Watermark & Google Drive Folder */}
          <div className="mt-5 space-y-4">
            <div className="flex items-center justify-between gap-4 border-y border-[#E2DFD7] py-3.5 dark:border-[#2B332F]">
              <div>
                <label
                  htmlFor="admin-watermark-toggle"
                  className="text-sm font-medium text-[#232522] dark:text-[#EAE8E1]"
                >
                  Wajibkan Watermark Otomatis Default
                </label>
                <p className="text-xs text-[#5C5F58] dark:text-[#A5A9A0]">
                  Menjaga hak cipta setiap foto yang dibagikan tamu
                </p>
              </div>
              <input
                id="admin-watermark-toggle"
                type="checkbox"
                checked={watermarkEnabled}
                onChange={(e) => setWatermarkEnabled(e.target.checked)}
                className="h-5 w-5 shrink-0 accent-[#2F5E4E]"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="watermark-template-input"
                  className="block text-xs font-medium text-[#3F423D] dark:text-[#C9CBC3]"
                >
                  Format Watermark ({'{couple}'}, {'{date}'}, {'{guest}'})
                </label>
                <input
                  id="watermark-template-input"
                  type="text"
                  value={watermarkTemplate}
                  onChange={(e) => setWatermarkTemplate(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6D3CA] bg-white px-3.5 py-2 text-sm text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1]"
                />
              </div>

              <div>
                <label
                  htmlFor="drive-folder-input"
                  className="block text-xs font-medium text-[#3F423D] dark:text-[#C9CBC3]"
                >
                  Nama Folder Target Google Drive
                </label>
                <input
                  id="drive-folder-input"
                  type="text"
                  value={driveFolderName}
                  onChange={(e) => setDriveFolderName(e.target.value)}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6D3CA] bg-white px-3.5 py-2 text-sm text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1]"
                />
              </div>
            </div>
          </div>

          {/* Section 4: Guest Upload Confirmation Notification */}
          <div className="mt-5 space-y-4 border-t border-[#E2DFD7] pt-5 dark:border-[#2B332F]">
            <div className="flex items-center justify-between gap-4">
              <div>
                <label
                  htmlFor="guest-upload-notif-toggle"
                  className="text-sm font-medium text-[#232522] dark:text-[#EAE8E1]"
                >
                  Notifikasi Otomatis Setelah Tamu Unggah Foto
                </label>
                <p className="text-xs text-[#5C5F58] dark:text-[#A5A9A0]">
                  Mengirim ucapan terima kasih &amp; sisa kuota ke tamu yang berhasil mengunggah foto
                </p>
              </div>
              <input
                id="guest-upload-notif-toggle"
                type="checkbox"
                checked={guestUploadNotifEnabled}
                onChange={(e) => setGuestUploadNotifEnabled(e.target.checked)}
                className="h-5 w-5 shrink-0 accent-[#2F5E4E]"
              />
            </div>

            {guestUploadNotifEnabled && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="guest-notif-title-input"
                    className="block text-xs font-medium text-[#3F423D] dark:text-[#C9CBC3]"
                  >
                    Judul Notifikasi Tamu ({'{guest}'}, {'{couple}'})
                  </label>
                  <input
                    id="guest-notif-title-input"
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={guestUploadNotifTitle}
                    onChange={(e) => setGuestUploadNotifTitle(e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6D3CA] bg-white px-3.5 py-2 text-sm text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="guest-notif-message-input"
                    className="block text-xs font-medium text-[#3F423D] dark:text-[#C9CBC3]"
                  >
                    Isi Pesan ({'{remaining}'}, {'{couple}'}, {'{date}'})
                  </label>
                  <input
                    id="guest-notif-message-input"
                    type="text"
                    required
                    minLength={2}
                    maxLength={220}
                    value={guestUploadNotifMessage}
                    onChange={(e) => setGuestUploadNotifMessage(e.target.value)}
                    className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6D3CA] bg-white px-3.5 py-2 text-sm text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1]"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 flex justify-end">
            <button
              type="submit"
              disabled={savingSettings}
              data-testid="save-admin-settings-btn"
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#2F5E4E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#254A3E] disabled:opacity-50 sm:w-auto"
            >
              {savingSettings ? 'Menyimpan...' : 'Simpan Semua Pengaturan'}
            </button>
          </div>
        </form>

        {/* Right: Google Drive Workspace Integration + Push Broadcast */}
        <div className="space-y-6 lg:col-span-5">
          {/* Google Drive Connection Card */}
          <div className="rounded-2xl border border-stone-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#141715]">
            <div className="flex items-center justify-between gap-4 border-b border-stone-200 pb-4 dark:border-zinc-800">
              <div>
                <h3 className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                  Integrasi Google Drive
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Cadangkan foto tamu langsung ke Google Drive Anda
                </p>
              </div>
              <HardDrive className="h-5 w-5 text-zinc-400" aria-hidden="true" />
            </div>

            {/* Visual Connection Status Indicator */}
            <div
              data-testid="drive-connection-status"
              data-status={driveConnectionState}
              className={`mt-4 flex flex-col gap-3 rounded-xl border p-3.5 ${
                driveConnectionState === 'connected'
                  ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-100'
                  : driveConnectionState === 'expired'
                  ? 'border-amber-300 bg-amber-50/80 text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100'
                  : 'border-stone-200 bg-stone-50 text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-200'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  {driveConnectionState === 'connected' ? (
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                  ) : driveConnectionState === 'expired' ? (
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                      aria-hidden="true"
                    />
                  ) : (
                    <Link2Off
                      className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500 dark:text-zinc-400"
                      aria-hidden="true"
                    />
                  )}
                  <div>
                    <p className="text-xs font-semibold">
                      {driveConnectionState === 'connected'
                        ? 'Status: Terhubung · Sinkronisasi Real-Time Aktif'
                        : driveConnectionState === 'expired'
                        ? 'Status: Koneksi Google Drive Terputus'
                        : 'Status: Belum Terhubung (Disconnected)'}
                    </p>
                    <p className="mt-0.5 text-xs opacity-85">
                      {driveConnectionState === 'connected'
                        ? `Terhubung sebagai ${googleUser?.email || driveSession?.email || 'Akun Pengelola'} · Foto otomatis terkirim tanpa perlu reconnect.`
                        : driveConnectionState === 'expired'
                        ? `Sesi ${googleUser?.email || driveSession?.email ? `(${googleUser?.email || driveSession?.email}) ` : ''}terputus. Hubungkan kembali untuk melanjutkan sinkronisasi real-time.`
                        : 'Masuk dengan akun Google pengelola sekali untuk mengaktifkan sinkronisasi real-time otomatis.'}
                    </p>
                  </div>
                </div>

                {driveConnectionState === 'connected' && (
                  <button
                    type="button"
                    onClick={() => verifyDriveTokenStatus(driveToken)}
                    disabled={isCheckingDrive}
                    aria-label="Periksa status koneksi Google Drive"
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-medium text-emerald-900 hover:bg-emerald-50 disabled:opacity-60 dark:border-emerald-800 dark:bg-zinc-900 dark:text-emerald-200 whitespace-nowrap shrink-0"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${isCheckingDrive ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{isCheckingDrive ? 'Memeriksa...' : 'Cek Status'}</span>
                  </button>
                )}
              </div>

              {driveConnectionState === 'expired' && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200/80 pt-2.5 dark:border-amber-800/60">
                  <span className="text-[11px] font-medium">
                    Hubungkan ulang sesi Google Anda untuk melanjutkan sinkronisasi.
                  </span>
                  <button
                    type="button"
                    data-testid="drive-reconnect-btn"
                    onClick={handleGoogleSignIn}
                    disabled={isSigningIn}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60 whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isSigningIn ? 'Menghubungkan...' : 'Reconnect'}</span>
                  </button>
                </div>
              )}
            </div>

            {driveMessage && (
              <p className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
                {driveMessage}
              </p>
            )}

            {driveError && (
              <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
                {driveError}
              </p>
            )}

            <div className="mt-4 space-y-4">
              {driveConnectionState === 'disconnected' ? (
                <div className="space-y-3">
                  <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                    Hubungkan akun Google pengelola untuk membuat folder &ldquo;{settings.driveFolderName}&rdquo; dan mengunggah seluruh foto tamu ke Drive.
                  </p>
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={isSigningIn}
                    className="gsi-material-button w-full"
                  >
                    <div className="gsi-material-button-content-wrapper">
                      <div className="gsi-material-button-icon">
                        <svg
                          version="1.1"
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 48 48"
                          style={{ display: 'block' }}
                        >
                          <path
                            fill="#EA4335"
                            d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                          />
                          <path
                            fill="#4285F4"
                            d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                          />
                          <path
                            fill="#34A853"
                            d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                          />
                          <path fill="none" d="M0 0h48v48H0z" />
                        </svg>
                      </div>
                      <span className="gsi-material-button-contents">
                        {isSigningIn ? 'Menghubungkan...' : 'Sign in with Google'}
                      </span>
                    </div>
                  </button>
                </div>
              ) : driveConnectionState === 'expired' ? (
                <div className="flex items-center justify-between gap-2 pt-1">
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Atau putuskan akun saat ini untuk mengganti akun Google Drive.
                  </p>
                  <button
                    type="button"
                    onClick={handleGoogleSignOut}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-stone-100 dark:border-zinc-700 dark:text-zinc-300 whitespace-nowrap shrink-0"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Keluar Akun</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 border-y border-stone-200 py-3 dark:border-zinc-800">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {googleUser?.displayName || 'Akun Pengelola'}
                      </p>
                      <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                        {googleUser?.email}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleGoogleSignOut}
                      aria-label="Putuskan koneksi Google Drive"
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-stone-300 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-stone-100 dark:border-zinc-700 dark:text-zinc-300"
                    >
                      <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Keluar</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleSyncToDrive}
                    disabled={isSyncingDrive}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#2F5E4E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#254A3E] disabled:opacity-50"
                  >
                    <CloudUpload className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {isSyncingDrive
                        ? 'Menyinkronkan Foto...'
                        : `Sinkronkan ${unsyncedCount} Foto ke Google Drive`}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Real-Time Push Broadcast Form */}
          <form
            onSubmit={handleSendBroadcast}
            className="rounded-2xl border border-stone-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#141715]"
          >
            <div className="flex items-center justify-between gap-4 border-b border-stone-200 pb-3 dark:border-zinc-800">
              <h3 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
                Siarkan Notifikasi Push ke Tamu
              </h3>
              <Bell className="h-4 w-4 text-zinc-400" aria-hidden="true" />
            </div>

            {broadcastFeedback && (
              <p className="mt-3 text-xs font-medium text-[#2F5E4E] dark:text-emerald-400">
                {broadcastFeedback}
              </p>
            )}

            <div className="mt-4 space-y-3">
              <div>
                <label
                  htmlFor="broadcast-title"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Judul Pengumuman
                </label>
                <input
                  id="broadcast-title"
                  type="text"
                  required
                  value={broadcastTitle}
                  onChange={(e) => setBroadcastTitle(e.target.value)}
                  placeholder="Contoh: Sesi Foto Bersama Dimulai"
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>

              <div>
                <label
                  htmlFor="broadcast-message"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Pesan Notifikasi
                </label>
                <input
                  id="broadcast-message"
                  type="text"
                  required
                  value={broadcastMsg}
                  onChange={(e) => setBroadcastMsg(e.target.value)}
                  placeholder="Seluruh sahabat dipersilakan menuju panggung utama."
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>

              <button
                type="submit"
                disabled={sendingBroadcast}
                className="inline-flex min-h-[42px] w-full items-center justify-center rounded-lg border border-stone-300 bg-stone-50 px-4 py-2 text-xs font-semibold text-zinc-900 hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
              >
                {sendingBroadcast ? 'Mengirim...' : 'Kirim Notifikasi Push Sekarang'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Daily Performance Analytics Panel */}
      <div className="mt-8 rounded-2xl border border-stone-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#141715]">
        <div className="flex flex-col gap-2 border-b border-stone-200 pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
          <div>
            <h3 className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">
              Analisis Performa Harian
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Tren unggahan per jam, kontribusi tamu unik, dan distribusi momen acara
            </p>
          </div>
          <div className="flex items-center gap-4 font-mono-tabular text-xs text-zinc-600 dark:text-zinc-300">
            <span>Jam Puncak: {analytics.peakHourLabel} ({analytics.peakHourCount} foto)</span>
            <span aria-hidden="true">·</span>
            <span>Rata-rata: {analytics.avgPhotosPerUploader} foto/tamu</span>
            <BarChart3 className="h-4 w-4 text-zinc-400" aria-hidden="true" />
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Hourly Upload Bar Chart */}
          <div className="lg:col-span-8">
            <p className="mb-3 text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Aktivitas Unggahan Foto Per Jam (08:00 – 22:00)
            </p>
            <div className="flex h-44 items-end gap-1.5 rounded-xl border border-stone-100 bg-stone-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
              {analytics.hourlyBuckets.map((bucket) => {
                const heightPct = Math.max(6, Math.round((bucket.count / maxHourlyCount) * 100));
                return (
                  <div
                    key={bucket.hourLabel}
                    className="flex flex-1 flex-col items-center justify-end gap-1.5 h-full"
                  >
                    <span className="font-mono-tabular text-[10px] text-zinc-500 dark:text-zinc-400">
                      {bucket.count > 0 ? bucket.count : ''}
                    </span>
                    <div
                      title={`${bucket.hourLabel}: ${bucket.count} foto`}
                      className={`w-full max-w-[26px] rounded-t transition-all ${
                        bucket.count > 0
                          ? 'bg-[#2F5E4E] dark:bg-emerald-500'
                          : 'bg-stone-200 dark:bg-zinc-800'
                      }`}
                      style={{ height: `${bucket.count > 0 ? heightPct : 6}%` }}
                    />
                    <span className="font-mono-tabular text-[10px] text-zinc-500 dark:text-zinc-400">
                      {bucket.hourLabel.slice(0, 2)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Category Progress Breakdown */}
          <div className="space-y-3 lg:col-span-4">
            <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
              Distribusi Kategori &amp; Partisipasi ({analytics.uniqueUploaders} Kontributor)
            </p>
            {analytics.categoryBreakdown.map((item) => (
              <div key={item.category} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-800 dark:text-zinc-200">{item.category}</span>
                  <span className="font-mono-tabular text-zinc-500 dark:text-zinc-400">
                    {item.count} foto ({item.percent}%)
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-zinc-800">
                  <div
                    className="h-full bg-[#2F5E4E] dark:bg-emerald-500"
                    style={{ width: `${item.percent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Gallery Category Management & Event Schedule Management */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-5">
          <CategoryManagerCard
            categories={settings.galleryCategories}
            photos={photos}
            onCategoriesUpdated={onStateChanged}
          />
        </div>
        <div className="lg:col-span-7">
          <AdminScheduleManager
            events={events}
            settings={settings}
            onScheduleUpdated={onStateChanged}
          />
        </div>
      </div>

      {/* Add-On Photo Frame Studio */}
      <FrameAddonStudio
        settings={settings}
        frames={frames}
        onFramesUpdated={onStateChanged}
      />

      {/* Unique QR Code & Printable Wedding Poster Studio */}
      <QrPosterStudio
        settings={settings}
        qrCodes={qrCodes}
        onQrCodesUpdated={onStateChanged}
      />

      {/* Manage Incoming Photo Files & Social Media Collage Export Studio */}
      <PhotoCollageStudio
        photos={photos}
        settings={settings}
        onRequestDeletePhoto={setPhotoToDelete}
        onPhotoArchived={onStateChanged}
      />

      {/* Photo Management Table (Desktop) + Tap Cards (Mobile) */}
      <div className="mt-8 overflow-hidden rounded-2xl border border-[#E2DFD7] bg-[#FDFCF9] dark:border-[#2B332F] dark:bg-[#191F1C]">
        <div className="border-b border-[#E2DFD7] px-5 py-4 sm:px-6 dark:border-[#2B332F]">
          <h3 className="text-base font-semibold text-[#232522] dark:text-[#EAE8E1]">
            Moderasi &amp; Status Arsip Foto
          </h3>
        </div>

        {/* Mobile Card List (< md) */}
        <div className="divide-y divide-[#E2DFD7] md:hidden dark:divide-[#2B332F]">
          {photos.map((photo) => (
            <div key={photo.id} className="flex items-start gap-3 p-4">
              <img
                src={photo.imageUrl}
                alt={photo.caption}
                referrerPolicy="no-referrer"
                className="h-14 w-16 shrink-0 rounded-lg object-cover bg-stone-200"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-[#232522] dark:text-[#EAE8E1]">
                  {photo.caption}
                </p>
                <p className="mt-0.5 text-xs text-[#5C5F58] dark:text-[#A5A9A0]">
                  {photo.guestName} <span aria-hidden="true">·</span> {photo.category}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#5C5F58] dark:text-[#A5A9A0]">
                  <span>Watermark: {photo.watermarked ? 'Aktif' : 'Tidak'}</span>
                  <span aria-hidden="true">·</span>
                  {photo.driveSynced ? (
                    <a
                      href={photo.driveWebViewLink || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-[#2F5E4E] underline dark:text-emerald-400"
                    >
                      Drive Tersinkron
                    </a>
                  ) : (
                    <span>Drive Menunggu</span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPhotoToDelete(photo)}
                aria-label={`Hapus foto ${photo.caption}`}
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[#5C5F58] hover:bg-red-50 hover:text-red-600 dark:text-[#A5A9A0] dark:hover:bg-red-950/40 dark:hover:text-red-400"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>

        {/* Desktop Table (>= md) */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E2DFD7] bg-[#F5F3EE] text-xs text-[#5C5F58] dark:border-[#2B332F] dark:bg-[#141917] dark:text-[#A5A9A0]">
              <tr>
                <th className="px-6 py-3 font-medium">Foto &amp; Keterangan</th>
                <th className="px-4 py-3 font-medium">Pengunggah</th>
                <th className="px-4 py-3 font-medium">Kategori</th>
                <th className="px-4 py-3 font-medium">Watermark</th>
                <th className="px-4 py-3 font-medium">Google Drive</th>
                <th className="px-6 py-3 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2DFD7] dark:divide-[#2B332F]">
              {photos.map((photo) => (
                <tr key={photo.id} className="hover:bg-[#F5F3EE]/60 dark:hover:bg-[#141917]/50">
                  <td className="px-6 py-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={photo.imageUrl}
                        alt={photo.caption}
                        referrerPolicy="no-referrer"
                        className="h-10 w-12 shrink-0 rounded object-cover bg-stone-200"
                      />
                      <span className="max-w-xs truncate font-medium text-[#232522] dark:text-[#EAE8E1]">
                        {photo.caption}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[#5C5F58] dark:text-[#C9CBC3]">{photo.guestName}</td>
                  <td className="px-4 py-3 text-[#5C5F58] dark:text-[#C9CBC3]">{photo.category}</td>
                  <td className="px-4 py-3 text-xs text-[#5C5F58] dark:text-[#C9CBC3]">
                    {photo.watermarked ? 'Aktif' : 'Tidak'}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {photo.driveSynced ? (
                      <a
                        href={photo.driveWebViewLink || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-[#2F5E4E] underline dark:text-emerald-400"
                      >
                        Tersinkron
                      </a>
                    ) : (
                      <span className="text-[#5C5F58] dark:text-[#A5A9A0]">Menunggu</span>
                    )}
                  </td>
                  <td className="px-6 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setPhotoToDelete(photo)}
                      aria-label={`Hapus foto ${photo.caption}`}
                      className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[#5C5F58] hover:bg-red-50 hover:text-red-600 dark:text-[#A5A9A0] dark:hover:bg-red-950/40 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Explicit Delete Confirmation Modal (Required instead of window.confirm) */}
      {photoToDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-[#141715]">
            <h4
              id="delete-confirm-title"
              className="text-base font-semibold text-zinc-950 dark:text-zinc-50"
            >
              Hapus Foto dari Galeri?
            </h4>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              Foto &ldquo;{photoToDelete.caption}&rdquo; oleh {photoToDelete.guestName} akan dihapus permanen dari galeri web.
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setPhotoToDelete(null)}
                className="min-h-[40px] rounded-lg border border-stone-300 px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-stone-100 dark:border-zinc-700 dark:text-zinc-300"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={confirmDeletePhoto}
                className="min-h-[40px] rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {isDeleting ? 'Menghapus...' : 'Hapus Permanen'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
