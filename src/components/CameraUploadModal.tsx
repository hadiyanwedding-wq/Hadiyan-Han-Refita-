import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Frame,
  ImagePlus,
  RefreshCw,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import {
  formatFrameFooterText,
  formatWatermarkText,
  getRequiredCaptureOrientation,
  resolveQrAlbumCategories,
  type PhotoCategory,
  type PhotoFrameAddon,
  type PushNotificationItem,
  type QuotaStatusResult,
  type UniqueQrCode,
  type WeddingSettings,
} from '../utils/weddingRules';
import {
  applyWatermarkToImageSource,
  loadImageFile,
  loadImageFromUrl,
} from '../utils/watermarkCanvas';

interface CameraUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  guestId: string;
  settings: WeddingSettings;
  categories: string[];
  frames: PhotoFrameAddon[];
  guestUsage: QuotaStatusResult & { uploadedCount: number };
  onUploadComplete: () => void;
  onGuestNotification?: (notification: PushNotificationItem) => void;
  autoStartCamera?: boolean;
  activeQrCode?: UniqueQrCode | null;
  activeQrId?: string | null;
  presetCategory?: PhotoCategory | null;
}

export const CameraUploadModal: React.FC<CameraUploadModalProps> = ({
  isOpen,
  onClose,
  guestId,
  settings,
  categories,
  frames,
  guestUsage,
  onUploadComplete,
  onGuestNotification,
  autoStartCamera = false,
  activeQrCode = null,
  activeQrId = null,
  presetCategory = null,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const rawImageRef = useRef<HTMLImageElement | null>(null);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [guestName, setGuestName] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('lumina_guest_name') || '';
    }
    return '';
  });
  const [caption, setCaption] = useState('');
  const orientationRule = useMemo(
    () => getRequiredCaptureOrientation(guestUsage.uploadedCount),
    [guestUsage.uploadedCount]
  );

  const qrAlbumConfig = useMemo(
    () => resolveQrAlbumCategories({ ...settings, galleryCategories: categories }),
    [settings, categories]
  );

  const effectiveSelectableCategories = qrAlbumConfig.selectableCategories;

  const [category, setCategory] = useState<PhotoCategory>(
    presetCategory && effectiveSelectableCategories.includes(presetCategory)
      ? presetCategory
      : activeQrCode?.defaultCategory && effectiveSelectableCategories.includes(activeQrCode.defaultCategory)
      ? activeQrCode.defaultCategory
      : qrAlbumConfig.defaultCategory || categories[0] || 'Candid'
  );
  const [watermarkEnabled, setWatermarkEnabled] = useState(settings.watermarkEnabled);
  const enabledFrames = useMemo(() => frames.filter((f) => f.enabled), [frames]);
  const [selectedFrameId, setSelectedFrameId] = useState<string | null>(() => {
    const def = frames.find((f) => f.enabled && f.isDefault);
    return def ? def.id : null;
  });
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    setWatermarkEnabled(settings.watermarkEnabled);
  }, [settings.watermarkEnabled]);

  useEffect(() => {
    if (selectedFrameId && !enabledFrames.some((f) => f.id === selectedFrameId)) {
      const fallbackDefault = enabledFrames.find((f) => f.isDefault);
      setSelectedFrameId(fallbackDefault ? fallbackDefault.id : null);
    } else if (selectedFrameId === null && isOpen && !rawImageRef.current) {
      const def = enabledFrames.find((f) => f.isDefault);
      if (def) setSelectedFrameId(def.id);
    }
  }, [enabledFrames, selectedFrameId, isOpen]);

  useEffect(() => {
    if (!qrAlbumConfig.allowGuestSelection) {
      setCategory(qrAlbumConfig.defaultCategory);
      return;
    }
    const resolvedCategory = presetCategory || activeQrCode?.defaultCategory;
    if (isOpen && resolvedCategory && effectiveSelectableCategories.includes(resolvedCategory)) {
      setCategory(resolvedCategory);
    } else if (
      !effectiveSelectableCategories.includes(category) &&
      effectiveSelectableCategories.length > 0
    ) {
      setCategory(qrAlbumConfig.defaultCategory || effectiveSelectableCategories[0]);
    }
  }, [
    isOpen,
    presetCategory,
    activeQrCode?.defaultCategory,
    effectiveSelectableCategories,
    qrAlbumConfig.allowGuestSelection,
    qrAlbumConfig.defaultCategory,
    category,
  ]);

  const stopCamera = () => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      rawImageRef.current = null;
      setPreviewDataUrl(null);
      setErrorMsg(null);
      setSuccessMsg(null);
      setCameraError(null);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const startCamera = async (mode: 'environment' | 'user' = facingMode) => {
    setCameraError(null);
    setErrorMsg(null);
    stopCamera();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Kamera langsung tidak tersedia di peramban ini. Gunakan tombol Pilih / Ambil Foto HP di bawah.');
      return;
    }

    try {
      const isPortrait = orientationRule.orientation === 'portrait';
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: mode,
          width: { ideal: isPortrait ? 960 : 1280 },
          height: { ideal: isPortrait ? 1280 : 960 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch {
      setCameraError(
        'Izin kamera tidak diberikan atau perangkat tidak memiliki kamera aktif. Gunakan tombol Ambil Foto / Galeri di bawah.'
      );
    }
  };

  useEffect(() => {
    if (isOpen && autoStartCamera && guestUsage.canUpload && !previewDataUrl) {
      startCamera('environment');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, autoStartCamera]);

  const handleToggleCameraFacing = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    if (cameraActive) {
      startCamera(next);
    }
  };

  const effectiveWatermarkText = formatWatermarkText(
    settings.coupleNames,
    settings.eventDate,
    guestName || 'Tamu Undangan',
    settings.watermarkTemplate
  );

  const selectedFrame = useMemo(
    () => enabledFrames.find((f) => f.id === selectedFrameId) || null,
    [enabledFrames, selectedFrameId]
  );

  const renderCompositedImage = useCallback(
    async (source: HTMLImageElement | HTMLVideoElement): Promise<string> => {
      let overlayImage: HTMLImageElement | null = null;
      if (selectedFrame && selectedFrame.style === 'custom-png' && selectedFrame.overlayImageUrl) {
        try {
          overlayImage = await loadImageFromUrl(selectedFrame.overlayImageUrl);
        } catch {
          overlayImage = null;
        }
      }

      return applyWatermarkToImageSource(source, {
        watermarkEnabled,
        watermarkText: effectiveWatermarkText,
        targetOrientation: orientationRule.orientation,
        frame: selectedFrame
          ? {
              style: selectedFrame.style,
              accentColor: selectedFrame.accentColor,
              footerText: formatFrameFooterText(selectedFrame.footerText, settings),
              overlayImage,
            }
          : null,
      });
    },
    [selectedFrame, watermarkEnabled, effectiveWatermarkText, settings, orientationRule.orientation]
  );

  // Live re-render whenever user switches Add-On Frame or toggles watermark on an already captured photo
  useEffect(() => {
    if (!rawImageRef.current) return;
    let cancelled = false;
    renderCompositedImage(rawImageRef.current)
      .then((url) => {
        if (!cancelled) setPreviewDataUrl(url);
      })
      .catch(() => {
        // Ignore transient recomposition issues
      });
    return () => {
      cancelled = true;
    };
  }, [renderCompositedImage]);

  const handleCaptureFrame = async () => {
    if (!videoRef.current) return;
    setIsProcessing(true);
    setErrorMsg(null);
    try {
      // Snapshot raw video frame cleanly first so frame selection can re-render dynamically
      const rawUrl = await applyWatermarkToImageSource(videoRef.current, {
        watermarkEnabled: false,
        watermarkText: '',
      });
      const rawImg = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Gagal memproses tangkapan kamera.'));
        img.src = rawUrl;
      });
      rawImageRef.current = rawImg;
      const dataUrl = await renderCompositedImage(rawImg);
      setPreviewDataUrl(dataUrl);
      stopCamera();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengambil gambar dari kamera.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsProcessing(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const img = await loadImageFile(file);
      rawImageRef.current = img;
      const dataUrl = await renderCompositedImage(img);
      setPreviewDataUrl(dataUrl);
      stopCamera();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses foto.');
    } finally {
      setIsProcessing(false);
      e.target.value = '';
    }
  };

  const handleSubmitUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewDataUrl) {
      setErrorMsg('Ambil atau pilih foto terlebih dahulu sebelum mengunggah.');
      return;
    }
    if (!guestUsage.canUpload) {
      setErrorMsg('Kuota unggah Anda telah mencapai batas.');
      return;
    }

    setIsUploading(true);
    setErrorMsg(null);
    try {
      if (guestName.trim()) {
        localStorage.setItem('lumina_guest_name', guestName.trim());
      }

      const res = await fetch('/api/photos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageDataUrl: previewDataUrl,
          guestId,
          guestName: guestName.trim() || 'Tamu Undangan',
          caption: caption.trim() || 'Momen Bahagia Bersama Mempelai',
          category,
          watermarked: watermarkEnabled,
          qrCodeId: activeQrCode?.id || activeQrId || null,
          frameId: selectedFrame?.id || null,
          frameName: selectedFrame?.name || null,
          orientation: orientationRule.orientation,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mengunggah foto.');
      }

      setSuccessMsg(
        data.guestNotification?.message ||
          'Foto berhasil diunggah ke galeri pernikahan dan disinkronkan secara real-time.'
      );
      if (data.guestNotification && onGuestNotification) {
        onGuestNotification(data.guestNotification as PushNotificationItem);
      }
      rawImageRef.current = null;
      setPreviewDataUrl(null);
      setCaption('');
      onUploadComplete();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Terjadi kesalahan saat mengunggah.');
    } finally {
      setIsUploading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="camera-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-[#E2DFD7] bg-[#FDFCF9] p-5 shadow-xl sm:rounded-2xl sm:p-6 dark:border-[#2B332F] dark:bg-[#191F1C]">
        <div className="flex items-start justify-between gap-4 border-b border-stone-200 pb-4 dark:border-zinc-800">
          <div>
            <h2
              id="camera-modal-title"
              className="font-display text-2xl font-semibold text-zinc-950 dark:text-zinc-50"
            >
              Unggah Foto Langsung Tanpa Daftar
            </h2>
            <p className="mt-1 font-mono-tabular text-xs text-zinc-600 dark:text-zinc-400">
              Kuota Anda: {guestUsage.guestRemaining} tersisa dari {settings.perGuestLimit} foto{' '}
              <span aria-hidden="true">·</span> Kapasitas galeri: {guestUsage.globalRemaining} tersisa
            </p>
            <p
              data-testid="capture-orientation-badge"
              data-orientation={orientationRule.orientation}
              className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg border border-[#D6D3CA] bg-[#F5F3EE] px-2.5 py-1 font-mono-tabular text-[11px] font-semibold text-[#2F5E4E] dark:border-[#2B332F] dark:bg-[#141917] dark:text-emerald-300"
            >
              <span>Pengambilan Ke-{orientationRule.shotNumber}</span>
              <span aria-hidden="true">·</span>
              <span>Ukuran {orientationRule.label}</span>
            </p>
            {(activeQrCode || autoStartCamera) && (
              <p
                data-testid="camera-qr-context"
                className="mt-1 text-xs font-medium text-[#2F5E4E] dark:text-emerald-400"
              >
                {activeQrCode
                  ? `Poster QR: ${activeQrCode.label} (${activeQrCode.code}) · Mode Kamera Langsung`
                  : 'Mode Kamera Langsung Aktif via Poster QR General'}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup studio kamera"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-stone-200 text-zinc-600 hover:bg-stone-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {!guestUsage.canUpload && (
          <div className="mt-4 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
            <div>
              <p className="font-semibold">Batas Unggah Tercapai</p>
              <p className="mt-0.5">
                {guestUsage.reason === 'global_limit_reached'
                  ? 'Kuota total galeri pernikahan sudah penuh. Pengelola acara dapat memperluas kuota dari dasbor.'
                  : `Anda telah mencapai batas maksimal ${settings.perGuestLimit} foto per tamu.`}
              </p>
            </div>
          </div>
        )}

        {guestUsage.canUpload &&
          (guestUsage.guestRemaining <= 1 || guestUsage.isLowQuotaWarning) && (
            <div
              data-testid="camera-near-limit-banner"
              className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <span>
                {guestUsage.guestRemaining <= 1
                  ? `Mendekati batas unggah: Anda memiliki sisa ${guestUsage.guestRemaining} kuota foto lagi.`
                  : `Kapasitas galeri mendekati batas (${guestUsage.globalUsagePercent}% terisi, tersisa ${guestUsage.globalRemaining} slot).`}
              </span>
            </div>
          )}

        {errorMsg && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmitUpload} className="mt-5 space-y-5">
          {/* Camera / Image Preview Stage */}
          <div className="overflow-hidden rounded-xl border border-stone-200 bg-stone-100 dark:border-zinc-800 dark:bg-zinc-900">
            {previewDataUrl ? (
              <div className="relative flex flex-col items-center bg-black/5 dark:bg-black/40">
                <img
                  src={previewDataUrl}
                  alt="Pratinjau foto dengan frame dan watermark"
                  className="max-h-80 w-full object-contain"
                />
                <div className="flex w-full items-center justify-between px-3 py-2">
                  <span className="font-mono-tabular text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
                    Hasil: {orientationRule.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      rawImageRef.current = null;
                      setPreviewDataUrl(null);
                    }}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-stone-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ganti Foto</span>
                  </button>
                </div>
              </div>
            ) : cameraActive ? (
              <div className="relative bg-black">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className={`mx-auto object-cover ${
                    orientationRule.orientation === 'portrait'
                      ? 'aspect-[3/4] max-h-80 w-auto'
                      : 'aspect-[4/3] max-h-80 w-full'
                  }`}
                />
                <div className="flex items-center justify-between gap-3 bg-zinc-950/90 px-4 py-3">
                  <button
                    type="button"
                    onClick={handleToggleCameraFacing}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Putar Kamera</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCaptureFrame}
                    disabled={isProcessing}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#2F5E4E] px-5 py-2 text-sm font-semibold text-white hover:bg-[#254A3E]"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    <span>{isProcessing ? 'Memproses...' : 'Jepret Foto'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center gap-4 p-8 text-center">
                <Camera className="h-10 w-10 text-zinc-400" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                    Ambil momen langsung dari kamera ponsel atau pilih dari galeri
                  </p>
                  {cameraError && (
                    <p className="text-xs text-amber-700 dark:text-amber-400">{cameraError}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    disabled={!guestUsage.canUpload}
                    onClick={() => startCamera('environment')}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#2F5E4E] px-4 py-2 text-sm font-medium text-white hover:bg-[#254A3E] disabled:opacity-50"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    <span>Aktifkan Kamera Live</span>
                  </button>

                  <button
                    type="button"
                    disabled={!guestUsage.canUpload}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-stone-50 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                  >
                    <ImagePlus className="h-4 w-4" aria-hidden="true" />
                    <span>Kamera HP / Pilih File</span>
                  </button>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileSelected}
                  aria-label="Pilih atau ambil foto dari kamera ponsel"
                  className="sr-only"
                />
              </div>
            )}
          </div>

          {/* Add-On Frame Selector */}
          {enabledFrames.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#3F423D] dark:text-[#C9CBC3]">
                <Frame className="h-3.5 w-3.5 text-[#2F5E4E] dark:text-emerald-400" aria-hidden="true" />
                <span>Add-On Frame Foto</span>
              </div>
              <div
                data-testid="camera-frame-selector"
                className="flex items-center gap-2 overflow-x-auto pb-1"
              >
                <button
                  type="button"
                  onClick={() => setSelectedFrameId(null)}
                  aria-pressed={selectedFrameId === null}
                  className={`inline-flex min-h-[38px] shrink-0 items-center rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    selectedFrameId === null
                      ? 'border-[#2F5E4E] bg-[#2F5E4E] text-white'
                      : 'border-[#D6D3CA] bg-white text-[#232522] hover:bg-[#F5F3EE] dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1]'
                  }`}
                >
                  Tanpa Frame
                </button>
                {enabledFrames.map((frame) => {
                  const active = selectedFrameId === frame.id;
                  return (
                    <button
                      key={frame.id}
                      type="button"
                      onClick={() => setSelectedFrameId(frame.id)}
                      aria-pressed={active}
                      className={`inline-flex min-h-[38px] shrink-0 items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'border-[#2F5E4E] bg-[#2F5E4E] text-white'
                          : 'border-[#D6D3CA] bg-white text-[#232522] hover:bg-[#F5F3EE] dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1]'
                      }`}
                    >
                      {frame.overlayImageUrl ? (
                        <img
                          src={frame.overlayImageUrl}
                          alt=""
                          aria-hidden="true"
                          className="h-5 w-5 rounded border border-white/40 bg-white/80 object-fill"
                        />
                      ) : (
                        <span
                          className="inline-block h-2.5 w-2.5 rounded-full border border-white/50"
                          style={{ backgroundColor: frame.accentColor }}
                          aria-hidden="true"
                        />
                      )}
                      <span>{frame.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Guest Metadata & Watermark Option */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="guest-name-input"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Nama Anda (Opsional)
              </label>
              <input
                id="guest-name-input"
                type="text"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                maxLength={60}
                placeholder="Contoh: Dimas Pratama"
                className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 focus:border-[#2F5E4E] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div>
              <label
                htmlFor="photo-category-select"
                className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Pilih Kategori Album
              </label>
              <select
                id="photo-category-select"
                value={category}
                disabled={!qrAlbumConfig.allowGuestSelection}
                onChange={(e) => setCategory(e.target.value as PhotoCategory)}
                className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 focus:border-[#2F5E4E] focus:outline-none disabled:cursor-not-allowed disabled:opacity-75 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              >
                {effectiveSelectableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              {!qrAlbumConfig.allowGuestSelection && (
                <p className="mt-1 text-[11px] text-[#5C5F58] dark:text-[#A5A9A0]">
                  Album ditetapkan ke &ldquo;{qrAlbumConfig.defaultCategory}&rdquo; oleh pengelola.
                </p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="photo-caption-input"
              className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
            >
              Ucapan atau Keterangan Foto
            </label>
            <input
              id="photo-caption-input"
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              maxLength={140}
              placeholder={`Selamat menempuh hidup baru ${settings.coupleNames}!`}
              className="mt-1.5 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 focus:border-[#2F5E4E] focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
            />
          </div>

          {/* Automatic Watermark Toggle */}
          <div className="flex items-start justify-between gap-4 border-y border-stone-200 py-3.5 dark:border-zinc-800">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#2F5E4E] dark:text-emerald-400" aria-hidden="true" />
              <div>
                <label
                  htmlFor="watermark-toggle"
                  className="text-sm font-medium text-zinc-900 dark:text-zinc-100"
                >
                  Watermark Hak Cipta Otomatis
                </label>
                <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                  {watermarkEnabled ? effectiveWatermarkText : 'Watermark dinonaktifkan untuk foto ini'}
                </p>
              </div>
            </div>
            <input
              id="watermark-toggle"
              type="checkbox"
              checked={watermarkEnabled}
              onChange={(e) => setWatermarkEnabled(e.target.checked)}
              className="mt-1 h-5 w-5 accent-[#2F5E4E]"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-stone-200 pt-4 dark:border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-stone-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              Tutup
            </button>
            <button
              type="submit"
              disabled={!previewDataUrl || !guestUsage.canUpload || isUploading}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#2F5E4E] px-5 py-2 text-sm font-semibold text-white hover:bg-[#254A3E] disabled:opacity-50"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>{isUploading ? 'Mengunggah...' : 'Unggah ke Galeri'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
