import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, X } from 'lucide-react';
import { TopBar, type ActiveTab } from './components/TopBar';
import { HeroAndQrSection, UtilityControlBar } from './components/HeroAndQrSection';
import { PhotoGallerySection } from './components/PhotoGallerySection';
import {
  AdminDashboardSection,
  type ServerDriveSessionSummary,
} from './components/AdminDashboardSection';
import { CameraUploadModal } from './components/CameraUploadModal';
import { NotificationsDrawer } from './components/NotificationsDrawer';
import {
  computeDailyAnalytics,
  evaluateQuotaStatus,
  getFontScalePercentage,
  parseUploadDeepLinkParams,
  sanitizeGuestId,
  type DailyAnalyticsSummary,
  type FontScaleKey,
  type PhotoCategory,
  type PhotoFrameAddon,
  type PhotoRecord,
  type PushNotificationItem,
  type QuotaStatusResult,
  type UniqueQrCode,
  type WeddingEvent,
  type WeddingSettings,
} from './utils/weddingRules';
import {
  dispatchSystemNotification,
  registerNotificationServiceWorker,
  requestBrowserPushPermission,
} from './utils/pushNotifications';

interface AppStatePayload {
  settings: WeddingSettings;
  photos: PhotoRecord[];
  events: WeddingEvent[];
  notifications: PushNotificationItem[];
  qrCodes?: UniqueQrCode[];
  frames?: PhotoFrameAddon[];
  presence: {
    activeGuestsCount: number;
    activeAdminsCount: number;
    totalActiveConnections: number;
  };
  analytics: DailyAnalyticsSummary;
  driveSession?: ServerDriveSessionSummary;
  guestUsage: QuotaStatusResult & {
    guestId: string;
    uploadedCount: number;
  };
}

function getOrCreateGuestId(): string {
  if (typeof window === 'undefined') return 'guest-ssr';
  const stored = localStorage.getItem('lumina_guest_id');
  if (stored && stored.trim().length > 0) {
    return sanitizeGuestId(stored);
  }
  const generated = `guest-${Math.random().toString(36).slice(2, 10)}`;
  localStorage.setItem('lumina_guest_id', generated);
  return generated;
}

export default function App() {
  const [guestId] = useState<string>(() => getOrCreateGuestId());
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    if (typeof window !== 'undefined') {
      const tabParam = new URLSearchParams(window.location.search).get('tab');
      if (tabParam === 'admin' || tabParam === 'gallery') {
        return tabParam;
      }
    }
    return 'gallery';
  });

  const [initialDeepLink] = useState(() =>
    typeof window !== 'undefined'
      ? parseUploadDeepLinkParams(window.location.search)
      : { shouldOpenUpload: false, autoStartCamera: false, qrCodeId: null, presetCategory: null }
  );

  const [cameraModalOpen, setCameraModalOpen] = useState<boolean>(initialDeepLink.shouldOpenUpload);
  const [autoStartCamera, setAutoStartCamera] = useState<boolean>(initialDeepLink.autoStartCamera);
  const [activeQrId, setActiveQrId] = useState<string | null>(initialDeepLink.qrCodeId);
  const [presetCategory] = useState<PhotoCategory | null>(initialDeepLink.presetCategory);

  const [notificationsOpen, setNotificationsOpen] = useState(false);

  // Dark Mode & Accessibility Font Scale
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('lumina_dark_mode') === 'true';
    }
    return false;
  });

  const [fontScale, setFontScale] = useState<FontScaleKey>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('lumina_font_scale') as FontScaleKey | null;
      if (saved === 'sm' || saved === 'base' || saved === 'lg' || saved === 'xl') {
        return saved;
      }
    }
    return 'base';
  });

  const [pushPermission, setPushPermission] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'unsupported';
  });

  const [appState, setAppState] = useState<AppStatePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [liveToast, setLiveToast] = useState<{ title: string; message: string } | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const remindedEventsRef = useRef<Set<string>>(new Set());
  const scanTrackedRef = useRef<boolean>(false);

  // Track unique QR poster scan once when arriving via deep link
  useEffect(() => {
    if (!initialDeepLink.qrCodeId || scanTrackedRef.current) return;
    scanTrackedRef.current = true;
    fetch(`/api/qr-codes/${encodeURIComponent(initialDeepLink.qrCodeId)}/scan`, {
      method: 'POST',
    }).catch(() => {
      // Non-critical telemetry
    });
  }, [initialDeepLink.qrCodeId]);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('lumina_dark_mode', String(darkMode));
  }, [darkMode]);

  // Sync accessibility font size scale on <html>
  useEffect(() => {
    document.documentElement.style.fontSize = getFontScalePercentage(fontScale);
    localStorage.setItem('lumina_font_scale', fontScale);
  }, [fontScale]);

  // Register Push Notification Service Worker
  useEffect(() => {
    registerNotificationServiceWorker();
  }, []);

  const fetchAppState = useCallback(async () => {
    try {
      const res = await fetch(`/api/state?guestId=${encodeURIComponent(guestId)}`, {
        headers: { 'x-guest-id': guestId },
      });
      if (!res.ok) {
        throw new Error('Gagal memuat data galeri pernikahan.');
      }
      const data = (await res.json()) as AppStatePayload;
      setAppState(data);
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Gagal terhubung ke server.');
    } finally {
      setLoading(false);
    }
  }, [guestId]);

  useEffect(() => {
    fetchAppState();
  }, [fetchAppState]);

  // Keep browser tab title synced with admin-configured couple names
  useEffect(() => {
    if (appState?.settings?.coupleNames) {
      document.title = `Lumina Wedding — ${appState.settings.coupleNames}`;
    }
  }, [appState?.settings?.coupleNames]);

  const showToast = useCallback((title: string, message: string) => {
    setLiveToast({ title, message });
    setTimeout(() => {
      setLiveToast((curr) => (curr && curr.title === title ? null : curr));
    }, 6000);
  }, []);

  const handleGuestUploadNotification = useCallback(
    (notif: PushNotificationItem) => {
      setAppState((prev) => {
        if (!prev) return prev;
        if (prev.notifications.some((n) => n.id === notif.id)) return prev;
        return { ...prev, notifications: [notif, ...prev.notifications] };
      });
      showToast(notif.title, notif.message);
      dispatchSystemNotification(notif.title, notif.message);
    },
    [showToast]
  );

  // Real-time WebSocket connection for cross-device sync & active guest presence
  useEffect(() => {
    let reconnectTimer: number | null = null;
    let disposed = false;

    const connectWs = () => {
      if (disposed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const role = activeTab === 'admin' ? 'admin' : 'guest';
      const ws = new WebSocket(
        `${protocol}//${window.location.host}/ws?guestId=${encodeURIComponent(guestId)}&role=${role}`
      );
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'presence:update') {
            setAppState((prev) =>
              prev
                ? {
                    ...prev,
                    presence: {
                      activeGuestsCount: msg.activeGuestsCount ?? prev.presence.activeGuestsCount,
                      activeAdminsCount: msg.activeAdminsCount ?? prev.presence.activeAdminsCount,
                      totalActiveConnections:
                        msg.totalActiveConnections ?? prev.presence.totalActiveConnections,
                    },
                  }
                : prev
            );
          } else if (msg.type === 'photo:created') {
            setAppState((prev) => {
              if (!prev) return prev;
              if (prev.photos.some((p) => p.id === msg.photo.id)) return prev;
              const nextPhotos = [msg.photo as PhotoRecord, ...prev.photos];
              const uploadedCount = nextPhotos.filter((p) => p.guestId === guestId).length;
              const quota = evaluateQuotaStatus({
                guestUploadCount: uploadedCount,
                perGuestLimit: prev.settings.perGuestLimit,
                totalPhotos: nextPhotos.length,
                globalLimit: prev.settings.globalLimit,
                lowQuotaThresholdPercent: prev.settings.lowQuotaThresholdPercent,
              });
              return {
                ...prev,
                photos: nextPhotos,
                qrCodes: msg.qrCodes || prev.qrCodes,
                analytics:
                  msg.analytics ||
                  computeDailyAnalytics(nextPhotos, prev.settings.galleryCategories),
                guestUsage: { guestId, uploadedCount, ...quota },
              };
            });
          } else if (msg.type === 'photo:deleted') {
            setAppState((prev) => {
              if (!prev) return prev;
              const nextPhotos = prev.photos.filter((p) => p.id !== msg.photoId);
              const uploadedCount = nextPhotos.filter((p) => p.guestId === guestId).length;
              const quota = evaluateQuotaStatus({
                guestUploadCount: uploadedCount,
                perGuestLimit: prev.settings.perGuestLimit,
                totalPhotos: nextPhotos.length,
                globalLimit: prev.settings.globalLimit,
                lowQuotaThresholdPercent: prev.settings.lowQuotaThresholdPercent,
              });
              return {
                ...prev,
                photos: nextPhotos,
                analytics:
                  msg.analytics ||
                  computeDailyAnalytics(nextPhotos, prev.settings.galleryCategories),
                guestUsage: { guestId, uploadedCount, ...quota },
              };
            });
          } else if (msg.type === 'photos:bulk_synced') {
            setAppState((prev) =>
              prev
                ? {
                    ...prev,
                    photos: msg.photos || prev.photos,
                    analytics: msg.analytics || prev.analytics,
                    settings: {
                      ...prev.settings,
                      driveFolderId: msg.driveFolderId ?? prev.settings.driveFolderId,
                    },
                  }
                : prev
            );
          } else if (msg.type === 'settings:updated') {
            setAppState((prev) => {
              if (!prev) return prev;
              const nextSettings = msg.settings as WeddingSettings;
              const uploadedCount = prev.photos.filter((p) => p.guestId === guestId).length;
              const quota = evaluateQuotaStatus({
                guestUploadCount: uploadedCount,
                perGuestLimit: nextSettings.perGuestLimit,
                totalPhotos: prev.photos.length,
                globalLimit: nextSettings.globalLimit,
                lowQuotaThresholdPercent: nextSettings.lowQuotaThresholdPercent,
              });
              return {
                ...prev,
                settings: nextSettings,
                guestUsage: { guestId, uploadedCount, ...quota },
              };
            });
          } else if (msg.type === 'categories:updated') {
            setAppState((prev) => {
              if (!prev) return prev;
              const nextSettings = (msg.settings as WeddingSettings) || prev.settings;
              const nextPhotos = (msg.photos as PhotoRecord[]) || prev.photos;
              const uploadedCount = nextPhotos.filter((p) => p.guestId === guestId).length;
              const quota = evaluateQuotaStatus({
                guestUploadCount: uploadedCount,
                perGuestLimit: nextSettings.perGuestLimit,
                totalPhotos: nextPhotos.length,
                globalLimit: nextSettings.globalLimit,
                lowQuotaThresholdPercent: nextSettings.lowQuotaThresholdPercent,
              });
              return {
                ...prev,
                settings: nextSettings,
                photos: nextPhotos,
                qrCodes: msg.qrCodes || prev.qrCodes,
                analytics:
                  msg.analytics ||
                  computeDailyAnalytics(nextPhotos, nextSettings.galleryCategories),
                guestUsage: { guestId, uploadedCount, ...quota },
              };
            });
          } else if (msg.type === 'schedule:updated') {
            setAppState((prev) =>
              prev ? { ...prev, events: msg.events || prev.events } : prev
            );
          } else if (msg.type === 'qrcodes:updated') {
            setAppState((prev) =>
              prev ? { ...prev, qrCodes: msg.qrCodes || prev.qrCodes } : prev
            );
          } else if (msg.type === 'frames:updated') {
            setAppState((prev) =>
              prev ? { ...prev, frames: msg.frames || prev.frames } : prev
            );
          } else if (msg.type === 'drive:status') {
            setAppState((prev) =>
              prev
                ? {
                    ...prev,
                    driveSession: {
                      connected: msg.status === 'connected',
                      email: msg.email ?? null,
                      displayName: msg.displayName ?? null,
                      status: msg.status || 'disconnected',
                    },
                  }
                : prev
            );
          } else if (msg.type === 'notification:push') {
            const notif = msg.notification as PushNotificationItem;
            setAppState((prev) => {
              if (!prev) return prev;
              if (prev.notifications.some((n) => n.id === notif.id)) return prev;
              return { ...prev, notifications: [notif, ...prev.notifications] };
            });
            showToast(notif.title, notif.message);
            dispatchSystemNotification(notif.title, notif.message);
          }
        } catch {
          // Ignore invalid socket JSON
        }
      };

      ws.onclose = () => {
        if (!disposed) {
          reconnectTimer = window.setTimeout(connectWs, 2500);
        }
      };
    };

    connectWs();
    return () => {
      disposed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [guestId, showToast]);

  // Notify WebSocket when user switches between guest & admin tab
  useEffect(() => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'presence:role',
          guestId,
          role: activeTab === 'admin' ? 'admin' : 'guest',
        })
      );
    }
  }, [activeTab, guestId]);

  // Timely accurate activity reminder monitor
  useEffect(() => {
    if (!appState?.events) return;
    const checkReminders = () => {
      const nowMs = Date.now();
      for (const ev of appState.events) {
        if (remindedEventsRef.current.has(ev.id)) continue;
        const startMs = new Date(ev.startTimeISO).getTime();
        if (Number.isNaN(startMs)) continue;
        const reminderWindowMs = (ev.reminderMinutesBefore || 15) * 60 * 1000;
        const diff = startMs - nowMs;
        if (diff > 0 && diff <= reminderWindowMs) {
          remindedEventsRef.current.add(ev.id);
          const minsLeft = Math.max(1, Math.round(diff / 60000));
          const title = `Pengingat Acara: ${ev.title}`;
          const message = `Dimulai dalam ${minsLeft} menit di ${ev.location}.`;
          showToast(title, message);
          dispatchSystemNotification(title, message);
        }
      }
    };
    checkReminders();
    const timer = window.setInterval(checkReminders, 30000);
    return () => window.clearInterval(timer);
  }, [appState?.events, showToast]);

  const handleEnablePush = async () => {
    const result = await requestBrowserPushPermission();
    setPushPermission(result);
    if (result === 'granted') {
      showToast('Notifikasi Push Aktif', 'Anda akan menerima update acara dan pengingat tepat waktu.');
      dispatchSystemNotification(
        'Notifikasi Acara Aktif',
        'Pengingat kegiatan dan pembaruan galeri akan dikirim otomatis.'
      );
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F3EE] dark:bg-[#111513]">
        <div className="text-center">
          <p className="font-display text-2xl font-semibold text-[#232522] dark:text-[#EAE8E1]">
            Hadiyan &amp; Han Refita
          </p>
          <p className="mt-2 text-sm text-[#5C5F58] dark:text-[#A5A9A0]">
            Menyiapkan galeri pernikahan...
          </p>
        </div>
      </div>
    );
  }

  if (loadError || !appState) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5F3EE] p-6 dark:bg-[#111513]">
        <div className="max-w-md rounded-2xl border border-[#E2DFD7] bg-[#FDFCF9] p-6 text-center dark:border-[#2B332F] dark:bg-[#191F1C]">
          <p className="text-base font-semibold text-[#232522] dark:text-[#EAE8E1]">
            Tidak Dapat Memuat Portal
          </p>
          <p className="mt-2 text-sm text-[#5C5F58] dark:text-[#A5A9A0]">
            {loadError || 'Koneksi terputus.'}
          </p>
          <button
            type="button"
            onClick={fetchAppState}
            className="mt-4 inline-flex min-h-[44px] items-center rounded-xl bg-[#2F5E4E] px-4 py-2 text-sm font-medium text-white hover:bg-[#254A3E]"
          >
            Coba Lagi
          </button>
        </div>
      </div>
    );
  }

  const handleSelectTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenQrStudio = () => {
    setActiveTab('admin');
    window.setTimeout(() => {
      const el = document.getElementById('qr-poster-studio');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 100);
  };

  const qrCodes = appState.qrCodes || [];
  const frames = appState.frames || [];
  const activeQrCode = activeQrId ? qrCodes.find((q) => q.id === activeQrId) || null : null;

  return (
    <div className="min-h-screen pb-20 md:pb-12">
      <TopBar
        coupleNames={appState.settings.coupleNames}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onOpenCamera={() => setCameraModalOpen(true)}
      />

      <main>
        {activeTab === 'gallery' ? (
          <HeroAndQrSection
            settings={appState.settings}
            activeGuestsCount={appState.presence.activeGuestsCount}
            guestUsage={appState.guestUsage}
            totalPhotos={appState.photos.length}
            darkMode={darkMode}
            onToggleDarkMode={() => setDarkMode((d) => !d)}
            fontScale={fontScale}
            onChangeFontScale={setFontScale}
            pushPermission={pushPermission}
            unreadNotificationsCount={appState.notifications.length}
            onEnablePush={handleEnablePush}
            onOpenNotificationsPanel={() => setNotificationsOpen(true)}
            onOpenCamera={() => setCameraModalOpen(true)}
            onOpenQrStudio={handleOpenQrStudio}
          />
        ) : (
          <UtilityControlBar
            standalone
            activeGuestsCount={appState.presence.activeGuestsCount}
            darkMode={darkMode}
            onToggleDarkMode={() => setDarkMode((d) => !d)}
            fontScale={fontScale}
            onChangeFontScale={setFontScale}
            pushPermission={pushPermission}
            unreadNotificationsCount={appState.notifications.length}
            onEnablePush={handleEnablePush}
            onOpenNotificationsPanel={() => setNotificationsOpen(true)}
          />
        )}

        {activeTab === 'gallery' && (
          <PhotoGallerySection
            photos={appState.photos}
            categories={appState.settings.galleryCategories}
            coupleNames={appState.settings.coupleNames}
            onOpenCamera={() => setCameraModalOpen(true)}
          />
        )}

        {activeTab === 'admin' && (
          <AdminDashboardSection
            settings={appState.settings}
            photos={appState.photos}
            events={appState.events}
            qrCodes={qrCodes}
            frames={frames}
            analytics={appState.analytics}
            activeGuestsCount={appState.presence.activeGuestsCount}
            driveSession={appState.driveSession}
            onStateChanged={fetchAppState}
          />
        )}
      </main>

      <footer className="mt-12 border-t border-[#E2DFD7] py-8 dark:border-[#2B332F]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-xs text-[#5C5F58] sm:flex-row sm:px-6 lg:px-8 dark:text-[#A5A9A0]">
          <p>
            © 2026 {appState.settings.coupleNames} <span aria-hidden="true">·</span>{' '}
            {appState.settings.venue}
          </p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => handleSelectTab('gallery')}
              className="hover:text-[#232522] dark:hover:text-[#EAE8E1]"
            >
              Galeri
            </button>
            <button
              type="button"
              onClick={() => setCameraModalOpen(true)}
              className="hover:text-[#232522] dark:hover:text-[#EAE8E1]"
            >
              Kamera
            </button>
            <button
              type="button"
              onClick={() => handleSelectTab('admin')}
              className="hover:text-[#232522] dark:hover:text-[#EAE8E1]"
            >
              Pengelola Acara
            </button>
          </div>
        </div>
      </footer>

      <CameraUploadModal
        isOpen={cameraModalOpen}
        onClose={() => {
          setCameraModalOpen(false);
          setAutoStartCamera(false);
          setActiveQrId(null);
        }}
        guestId={guestId}
        settings={appState.settings}
        categories={appState.settings.galleryCategories}
        frames={frames}
        guestUsage={appState.guestUsage}
        onUploadComplete={fetchAppState}
        onGuestNotification={handleGuestUploadNotification}
        autoStartCamera={autoStartCamera}
        activeQrCode={activeQrCode}
        activeQrId={activeQrId}
        presetCategory={presetCategory}
      />

      <NotificationsDrawer
        isOpen={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        notifications={appState.notifications}
        pushPermission={pushPermission}
        onEnablePush={handleEnablePush}
      />

      {/* Live Push Notification Toast */}
      {liveToast && (
        <div
          role="status"
          aria-live="polite"
          data-testid="live-notification-toast"
          className="fixed top-20 right-4 left-4 z-50 flex items-start gap-3 rounded-2xl border border-[#C9DBD3] bg-[#FDFCF9] p-4 shadow-lg sm:top-auto sm:right-4 sm:bottom-6 sm:left-auto sm:max-w-sm dark:border-[#2F473E] dark:bg-[#191F1C]"
        >
          <Bell className="mt-0.5 h-4 w-4 shrink-0 text-[#2F5E4E] dark:text-emerald-400" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#232522] dark:text-[#EAE8E1]">{liveToast.title}</p>
            <p className="mt-0.5 text-xs text-[#5C5F58] dark:text-[#A5A9A0]">{liveToast.message}</p>
          </div>
          <button
            type="button"
            onClick={() => setLiveToast(null)}
            aria-label="Tutup notifikasi"
            className="text-[#5C5F58] hover:text-[#232522] dark:text-[#A5A9A0] dark:hover:text-[#EAE8E1]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
