import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Bell,
  Camera,
  Check,
  Copy,
  Download,
  Moon,
  QrCode,
  Sun,
  Type,
  Users,
} from 'lucide-react';
import {
  buildDirectCameraUrl,
  formatHeroCopy,
  type FontScaleKey,
  type QuotaStatusResult,
  type WeddingSettings,
} from '../utils/weddingRules';
import { COUPLE_POSTER_IMAGE_URL } from './QrPosterStudio';

interface HeroAndQrSectionProps {
  settings: WeddingSettings;
  activeGuestsCount: number;
  guestUsage: QuotaStatusResult & { uploadedCount: number };
  totalPhotos: number;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  fontScale: FontScaleKey;
  onChangeFontScale: (scale: FontScaleKey) => void;
  pushPermission: NotificationPermission | 'unsupported';
  unreadNotificationsCount: number;
  onEnablePush: () => void;
  onOpenNotificationsPanel: () => void;
  onOpenCamera: () => void;
  onOpenQrStudio: () => void;
}

export const HeroAndQrSection: React.FC<HeroAndQrSectionProps> = ({
  settings,
  activeGuestsCount,
  guestUsage,
  totalPhotos,
  darkMode,
  onToggleDarkMode,
  fontScale,
  onChangeFontScale,
  pushPermission,
  unreadNotificationsCount,
  onEnablePush,
  onOpenNotificationsPanel,
  onOpenCamera,
  onOpenQrStudio,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedQrLink, setCopiedQrLink] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://lumina-wedding.app';
  const uploadUrl = buildDirectCameraUrl(
    origin,
    'qr-general',
    settings.qrAllowCategorySelection === false ? settings.qrDefaultCategory : undefined
  );
  const coupleSlug =
    settings.coupleNames
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'pernikahan';

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(uploadUrl, {
      width: 240,
      margin: 1,
      color: {
        dark: '#18181B',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        // Fallback handled gracefully
      });
    return () => {
      cancelled = true;
    };
  }, [uploadUrl]);

  const handleCopyUploadLink = async () => {
    try {
      await navigator.clipboard.writeText(uploadUrl);
      setCopiedQrLink(true);
      setTimeout(() => setCopiedQrLink(false), 2000);
    } catch {
      // Clipboard blocked in some headless contexts
    }
  };

  return (
    <section aria-labelledby="hero-heading" className="border-b border-[#E2DFD7] dark:border-[#2B332F]">
      <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-12 lg:px-8 lg:py-14">
        {/* 2-Column Split Hero */}
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Left Column: Editorial Headline + QR Barcode Card */}
          <div className="flex flex-col justify-between gap-7 lg:col-span-7">
            <div className="space-y-4">
              <p className="text-sm font-medium text-[#5E635C] dark:text-[#A4A99E]">
                {settings.eventDate}
                {settings.eventTime ? (
                  <>
                    {' '}
                    <span aria-hidden="true">·</span> {settings.eventTime}
                  </>
                ) : null}{' '}
                <span aria-hidden="true">·</span> {settings.venue}
              </p>

              <h1
                id="hero-heading"
                className="font-display text-4xl font-semibold leading-[1.08] tracking-tight text-[#232522] sm:text-5xl lg:text-6xl dark:text-[#EAE8E1] [text-wrap:balance]"
              >
                {formatHeroCopy(
                  settings.heroHeadline,
                  'Abadikan Setiap Momen Pernikahan {couple}',
                  settings
                )}
              </h1>

              <p className="max-w-2xl text-base leading-relaxed text-[#5E635C] dark:text-[#B9BEB4] dark:tracking-[0.01em]">
                {formatHeroCopy(
                  settings.heroSubtitle,
                  'Bagikan foto langsung dari kamera ponsel Anda tanpa perlu mendaftar atau masuk akun. Setiap jepretan dilindungi watermark otomatis dan tersinkron ke Google Drive pengelola secara real-time.',
                  settings
                )}
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={onOpenCamera}
                  className="inline-flex min-h-[44px] items-center gap-2.5 rounded-lg bg-[#2F5E4E] px-6 py-2.5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#254A3E] active:scale-[0.98] whitespace-nowrap shrink-0"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <span>Ambil Foto dengan Kamera HP</span>
                </button>
              </div>
            </div>

            {/* QR Barcode Module for Instant Guest Upload */}
            <div className="flex flex-col gap-5 rounded-2xl border border-[#E2DFD7] bg-[#FDFCF9] p-5 sm:flex-row sm:items-center dark:border-[#2B332F] dark:bg-[#191F1C]">
              <div className="flex h-36 w-36 shrink-0 items-center justify-center rounded-xl border border-[#E2DFD7] bg-white p-2 dark:border-[#2B332F]">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="QR Code untuk mulai unggah foto pernikahan langsung via web"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <span className="text-xs text-zinc-500">Memuat QR...</span>
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-2.5">
                <div>
                  <h2 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
                    Pindai QR untuk Mulai Unggah Foto
                  </h2>
                  <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                    Arahkan kamera ponsel ke kode QR ini untuk langsung membuka studio unggah tamu tanpa aplikasi tambahan.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-600 dark:text-zinc-400">
                  <span className="font-mono-tabular">
                    Sisa kuota Anda: {guestUsage.guestRemaining} / {settings.perGuestLimit} foto
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {settings.watermarkEnabled ? 'Watermark otomatis aktif' : 'Watermark nonaktif'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleCopyUploadLink}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-stone-300 bg-stone-50 px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 whitespace-nowrap"
                  >
                    {copiedQrLink ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                        <span>Tautan Disalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Salin Tautan QR</span>
                      </>
                    )}
                  </button>

                  {qrDataUrl && (
                    <a
                      href={qrDataUrl}
                      download={`qr-unggah-foto-${coupleSlug}.png`}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#D8D3C8] bg-[#F5F3EE] px-3 py-1.5 text-xs font-medium text-[#232522] hover:bg-[#EAE6DC] dark:border-[#2B332F] dark:bg-[#141917] dark:text-[#EAE8E1] dark:hover:bg-[#1F2723] whitespace-nowrap"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Unduh QR Cetak</span>
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={onOpenQrStudio}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#2F5E4E]/40 bg-[#2F5E4E]/10 px-3 py-1.5 text-xs font-semibold text-[#2F5E4E] hover:bg-[#2F5E4E]/15 dark:border-emerald-500/40 dark:bg-emerald-950/40 dark:text-emerald-300 whitespace-nowrap"
                  >
                    <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Buat QR Poster Unik</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Bride & Groom Portrait */}
          <div className="order-first lg:order-last lg:col-span-5">
            <div className="relative h-72 overflow-hidden rounded-2xl border border-stone-200 bg-stone-100 sm:h-96 lg:h-full lg:min-h-[420px] dark:border-zinc-800 dark:bg-zinc-900">
              {!heroImgFailed ? (
                <img
                  src={COUPLE_POSTER_IMAGE_URL}
                  alt={`Potret pengantin ${settings.coupleNames}`}
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <div className="flex h-full min-h-[280px] flex-col items-center justify-center bg-gradient-to-br from-stone-200 to-stone-300 p-8 text-center dark:from-zinc-800 dark:to-zinc-900">
                  <Camera className="mb-3 h-10 w-10 text-zinc-500" aria-hidden="true" />
                  <p className="font-display text-2xl font-semibold text-zinc-800 dark:text-zinc-100">
                    {settings.coupleNames}
                  </p>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">{settings.eventDate}</p>
                </div>
              )}

              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent p-6 text-white">
                <p className="font-display text-2xl font-semibold tracking-tight">
                  {settings.coupleNames}
                </p>
                <p className="mt-1 text-xs text-white/85">
                  Galeri Resmi Mempelai <span aria-hidden="true">·</span> {totalPhotos} Momen Terabadikan
                </p>
              </div>
            </div>
          </div>
        </div>

        <UtilityControlBar
          activeGuestsCount={activeGuestsCount}
          darkMode={darkMode}
          onToggleDarkMode={onToggleDarkMode}
          fontScale={fontScale}
          onChangeFontScale={onChangeFontScale}
          pushPermission={pushPermission}
          unreadNotificationsCount={unreadNotificationsCount}
          onEnablePush={onEnablePush}
          onOpenNotificationsPanel={onOpenNotificationsPanel}
        />
      </div>
    </section>
  );
};

interface UtilityControlBarProps {
  activeGuestsCount: number;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  fontScale: FontScaleKey;
  onChangeFontScale: (scale: FontScaleKey) => void;
  pushPermission: NotificationPermission | 'unsupported';
  unreadNotificationsCount: number;
  onEnablePush: () => void;
  onOpenNotificationsPanel: () => void;
  standalone?: boolean;
}

export const UtilityControlBar: React.FC<UtilityControlBarProps> = ({
  activeGuestsCount,
  darkMode,
  onToggleDarkMode,
  fontScale,
  onChangeFontScale,
  pushPermission,
  unreadNotificationsCount,
  onEnablePush,
  onOpenNotificationsPanel,
  standalone = false,
}) => {
  const inner = (
    <div className="grid grid-cols-1 gap-4 rounded-2xl border border-[#E2DFD7] bg-[#FDFCF9] p-4 sm:grid-cols-2 lg:grid-cols-4 dark:border-[#2B332F] dark:bg-[#191F1C]">
      {/* Real-time Active Guests */}
      <div className="flex items-center justify-between gap-3 border-b border-[#EAE6DC] pb-3 sm:border-b-0 sm:border-r sm:pb-0 sm:pr-4 dark:border-[#2B332F]">
        <div>
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Pengguna Aktif Real-Time
          </p>
          <div className="mt-1 flex items-center gap-2">
            <span
              className="inline-block h-2 w-2 rounded-full bg-emerald-600"
              aria-hidden="true"
            />
            <span
              data-testid="active-guests-count"
              className="font-mono-tabular text-lg font-semibold text-zinc-950 dark:text-zinc-50"
            >
              {activeGuestsCount} Online
            </span>
          </div>
        </div>
        <Users className="h-5 w-5 text-zinc-400" aria-hidden="true" />
      </div>

      {/* Font Scale Accessibility */}
      <div className="flex flex-col justify-center border-b border-stone-100 pb-3 lg:border-b-0 lg:border-r lg:pb-0 lg:pr-4 dark:border-zinc-800">
        <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
          <Type className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Ukuran Font Aksesibilitas</span>
        </div>
        <div
          role="group"
          aria-label="Penyesuaian ukuran font"
          className="mt-1.5 grid grid-cols-4 gap-1 rounded-lg bg-stone-100 p-1 dark:bg-zinc-900"
        >
          {(
            [
              { key: 'sm', label: 'Kecil' },
              { key: 'base', label: 'Normal' },
              { key: 'lg', label: 'Besar' },
              { key: 'xl', label: 'Ekstra' },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => onChangeFontScale(item.key)}
              aria-pressed={fontScale === item.key}
              className={`min-h-[32px] rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                fontScale === item.key
                  ? 'bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-white'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Dark Mode Switch */}
      <div className="flex items-center justify-between gap-3 border-b border-stone-100 pb-3 sm:border-b-0 sm:border-r sm:pb-0 sm:pr-4 dark:border-zinc-800">
        <div>
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Tampilan Visual</p>
          <p className="mt-0.5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {darkMode ? 'Mode Gelap Aktif' : 'Mode Terang Aktif'}
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleDarkMode}
          aria-pressed={darkMode}
          aria-label={darkMode ? 'Beralih ke mode terang' : 'Beralih ke mode gelap'}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-stone-300 bg-stone-50 px-3.5 py-2 text-xs font-medium text-zinc-800 transition-colors hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap"
        >
          {darkMode ? (
            <>
              <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <span>Mode Terang</span>
            </>
          ) : (
            <>
              <Moon className="h-4 w-4 text-zinc-700" aria-hidden="true" />
              <span>Mode Gelap</span>
            </>
          )}
        </button>
      </div>

      {/* Push Notifications Controls */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Notifikasi &amp; Pengingat
          </p>
          <p className="mt-0.5 font-mono-tabular text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {unreadNotificationsCount} Pembaruan Acara
          </p>
        </div>
        <div className="flex items-center gap-2">
          {pushPermission !== 'granted' && pushPermission !== 'unsupported' && (
            <button
              type="button"
              onClick={onEnablePush}
              className="inline-flex min-h-[40px] items-center rounded-lg border border-[#2F5E4E] px-3 py-2 text-xs font-medium text-[#2F5E4E] hover:bg-[#2F5E4E]/10 dark:border-emerald-500 dark:text-emerald-400 whitespace-nowrap"
            >
              Izinkan Push
            </button>
          )}
          <button
            type="button"
            onClick={onOpenNotificationsPanel}
            aria-label="Buka daftar notifikasi acara"
            className="relative inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-stone-300 bg-stone-50 text-zinc-800 hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800"
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            {unreadNotificationsCount > 0 && (
              <span className="ml-1 font-mono-tabular text-xs font-semibold text-[#2F5E4E] dark:text-emerald-400">
                {unreadNotificationsCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  );

  if (standalone) {
    return (
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        {inner}
      </div>
    );
  }

  return <div className="mt-8">{inner}</div>;
};
