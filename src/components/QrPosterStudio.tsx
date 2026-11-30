import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Camera,
  Check,
  Copy,
  Download,
  FolderOpen,
  Plus,
  QrCode,
  Trash2,
} from 'lucide-react';
import {
  buildDirectCameraUrl,
  resolveQrAlbumCategories,
  type PhotoCategory,
  type UniqueQrCode,
  type WeddingSettings,
} from '../utils/weddingRules';
import { renderWeddingPosterPng } from '../utils/posterCanvas';

export const COUPLE_POSTER_IMAGE_URL = '/assets/aistudio/foto_hadiyan_d9310500.png';

interface QrPosterStudioProps {
  settings: WeddingSettings;
  qrCodes: UniqueQrCode[];
  onQrCodesUpdated: () => void;
}

export const QrPosterStudio: React.FC<QrPosterStudioProps> = ({
  settings,
  qrCodes,
  onQrCodesUpdated,
}) => {
  const categories = useMemo(
    () =>
      settings.galleryCategories && settings.galleryCategories.length > 0
        ? settings.galleryCategories
        : ['Akad', 'Resepsi', 'Candid', 'Keluarga'],
    [settings.galleryCategories]
  );

  const albumConfig = useMemo(
    () => resolveQrAlbumCategories(settings),
    [settings]
  );

  // Admin General QR Album Category Selection Settings
  const [qrEnabledCategories, setQrEnabledCategories] = useState<string[]>(
    albumConfig.selectableCategories
  );
  const [qrDefaultCategory, setQrDefaultCategory] = useState<string>(
    albumConfig.defaultCategory
  );
  const [qrAllowCategorySelection, setQrAllowCategorySelection] = useState<boolean>(
    albumConfig.allowGuestSelection
  );
  const [savingAlbumConfig, setSavingAlbumConfig] = useState(false);
  const [albumConfigFeedback, setAlbumConfigFeedback] = useState<string | null>(null);
  const [albumConfigError, setAlbumConfigError] = useState<string | null>(null);

  // Optional station QR creator
  const [label, setLabel] = useState('');
  const [defaultCategory, setDefaultCategory] = useState<PhotoCategory>(
    albumConfig.defaultCategory || categories[0]
  );
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createSuccess, setCreateSuccess] = useState<string | null>(null);

  // Selected QR preview: defaults to General QR ('qr-general')
  const [selectedQrId, setSelectedQrId] = useState<string>('qr-general');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [downloadingPoster, setDownloadingPoster] = useState(false);
  const [posterError, setPosterError] = useState<string | null>(null);
  const [posterImgFailed, setPosterImgFailed] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  useEffect(() => {
    setQrEnabledCategories(albumConfig.selectableCategories);
    setQrDefaultCategory(albumConfig.defaultCategory);
    setQrAllowCategorySelection(albumConfig.allowGuestSelection);
  }, [albumConfig]);

  useEffect(() => {
    if (!categories.includes(defaultCategory) && categories.length > 0) {
      setDefaultCategory(categories[0]);
    }
  }, [categories, defaultCategory]);

  const generalQrItem: UniqueQrCode = useMemo(
    () => ({
      id: 'qr-general',
      code: 'QR-GENERAL',
      label: 'Kode QR General (Semua Tamu)',
      defaultCategory: qrAllowCategorySelection ? '' : qrDefaultCategory,
      createdAt: '',
      scansCount: qrCodes.reduce((acc, q) => acc + (q.scansCount || 0), 0),
      uploadsCount: qrCodes.reduce((acc, q) => acc + (q.uploadsCount || 0), 0),
    }),
    [qrCodes, qrAllowCategorySelection, qrDefaultCategory]
  );

  const selectedQr =
    selectedQrId === 'qr-general'
      ? generalQrItem
      : qrCodes.find((q) => q.id === selectedQrId) || generalQrItem;

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://lumina-wedding.app';

  const getDirectCameraUrl = (qr: UniqueQrCode) =>
    qr.id === 'qr-general'
      ? buildDirectCameraUrl(
          origin,
          'qr-general',
          qrAllowCategorySelection ? undefined : qrDefaultCategory
        )
      : buildDirectCameraUrl(origin, qr.id, qr.defaultCategory);

  const selectedDirectUrl = getDirectCameraUrl(selectedQr);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(selectedDirectUrl, {
      width: 360,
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
        // Fallback handled in UI
      });
    return () => {
      cancelled = true;
    };
  }, [selectedDirectUrl]);

  const handleToggleAlbumCategory = (cat: string) => {
    setAlbumConfigError(null);
    setAlbumConfigFeedback(null);
    setQrEnabledCategories((prev) => {
      const exists = prev.includes(cat);
      if (exists) {
        if (prev.length <= 1) {
          setAlbumConfigError('Minimal harus ada 1 kategori album aktif untuk QR General.');
          return prev;
        }
        const next = prev.filter((item) => item !== cat);
        if (qrDefaultCategory === cat) {
          setQrDefaultCategory(next[0]);
        }
        return next;
      }
      return [...prev, cat];
    });
  };

  const handleSaveAlbumSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAlbumConfig(true);
    setAlbumConfigError(null);
    setAlbumConfigFeedback(null);
    try {
      const resolvedDefault = qrEnabledCategories.includes(qrDefaultCategory)
        ? qrDefaultCategory
        : qrEnabledCategories[0];
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          qrEnabledCategories,
          qrDefaultCategory: resolvedDefault,
          qrAllowCategorySelection,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan pengaturan album QR.');
      }
      setAlbumConfigFeedback(
        qrAllowCategorySelection
          ? `Tersimpan! Saat scan QR General, tamu memilih dari ${qrEnabledCategories.length} album aktif (default: ${resolvedDefault}).`
          : `Tersimpan! Foto dari QR General otomatis masuk ke album "${resolvedDefault}".`
      );
      onQrCodesUpdated();
    } catch (err) {
      setAlbumConfigError(
        err instanceof Error ? err.message : 'Gagal menyimpan pengaturan album QR.'
      );
    } finally {
      setSavingAlbumConfig(false);
    }
  };

  const handleCreateQr = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setCreateError(null);
    setCreateSuccess(null);

    try {
      const res = await fetch('/api/qr-codes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          label: label.trim(),
          defaultCategory,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal membuat kode QR poster.');
      }

      setLabel('');
      if (data.qrCode?.id) {
        setSelectedQrId(data.qrCode.id);
      }
      setCreateSuccess(
        `QR "${data.qrCode?.label}" berhasil dibuat dan terhubung ke studio kamera.`
      );
      onQrCodesUpdated();
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Gagal membuat QR.');
    } finally {
      setCreating(false);
    }
  };

  const handleCopyUrl = async (qr: UniqueQrCode) => {
    try {
      await navigator.clipboard.writeText(getDirectCameraUrl(qr));
      setCopiedId(qr.id);
      setTimeout(() => setCopiedId((curr) => (curr === qr.id ? null : curr)), 2000);
    } catch {
      // Clipboard blocked in headless browser
    }
  };

  const handleDeleteQr = async (id: string) => {
    try {
      const res = await fetch(`/api/qr-codes/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setPendingDeleteId(null);
        if (selectedQrId === id) setSelectedQrId('qr-general');
        onQrCodesUpdated();
      }
    } catch {
      // Ignore network glitch
    }
  };

  const handleDownloadPosterPng = async () => {
    if (!qrDataUrl) return;
    setDownloadingPoster(true);
    setPosterError(null);
    try {
      const pngDataUrl = await renderWeddingPosterPng({
        photoUrl: COUPLE_POSTER_IMAGE_URL,
        qrDataUrl,
        coupleNames: settings.coupleNames,
        eventDate: settings.eventDate,
        venue: settings.venue,
        stationLabel: selectedQr.label,
        qrDisplayCode: selectedQr.code,
        directUrl: selectedDirectUrl,
      });

      const link = document.createElement('a');
      link.href = pngDataUrl;
      link.download = `poster-pernikahan-${selectedQr.id}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      setPosterError(
        err instanceof Error ? err.message : 'Gagal membuat file poster PNG.'
      );
    } finally {
      setDownloadingPoster(false);
    }
  };

  return (
    <div
      id="qr-poster-studio"
      data-testid="qr-poster-studio"
      className="mt-8 rounded-2xl border border-[#E2DFD7] bg-[#FDFCF9] p-5 sm:p-6 dark:border-[#2B332F] dark:bg-[#191F1C]"
    >
      <div className="flex flex-col gap-2 border-b border-[#E2DFD7] pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#2B332F]">
        <div>
          <h3 className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">
            Generator Kode QR General &amp; Pemilihan Kategori Album
          </h3>
          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
            Satu kode QR General untuk seluruh tamu agar langsung membuka kamera HP, dengan pilihan kategori album yang diatur oleh admin.
          </p>
        </div>
        <QrCode className="h-5 w-5 text-[#2F5E4E] dark:text-emerald-400" aria-hidden="true" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: General QR Album Config + Optional Station QRs */}
        <div className="space-y-6 lg:col-span-7">
          {/* Primary General QR Card + Admin Album Category Configuration */}
          <form
            onSubmit={handleSaveAlbumSettings}
            data-testid="qr-album-settings-form"
            className="rounded-xl border border-[#C9DBD3] bg-[#F5F3EE] p-4 sm:p-5 dark:border-[#2F473E] dark:bg-[#141917]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE4DE] pb-3 dark:border-[#2B332F]">
              <div className="flex items-center gap-2">
                <FolderOpen className="h-4 w-4 text-[#2F5E4E] dark:text-emerald-400" aria-hidden="true" />
                <div>
                  <h4 className="text-sm font-semibold text-[#232522] dark:text-[#EAE8E1]">
                    Pengaturan Album untuk Kode QR General
                  </h4>
                  <p className="text-[11px] text-[#5C5F58] dark:text-[#A5A9A0]">
                    Tentukan pilihan kategori album saat tamu memindai QR General.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedQrId('qr-general')}
                className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  selectedQrId === 'qr-general'
                    ? 'bg-[#2F5E4E] text-white'
                    : 'border border-[#D6D3CA] bg-white text-[#232522] dark:border-[#343E39] dark:bg-[#191F1C] dark:text-[#EAE8E1]'
                }`}
              >
                <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pratinjau QR General</span>
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <p className="text-xs font-medium text-[#3F423D] dark:text-[#C9CBC3]">
                  Kategori Album yang Tersedia saat Scan QR General
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {categories.map((cat) => {
                    const checked = qrEnabledCategories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => handleToggleAlbumCategory(cat)}
                        aria-pressed={checked}
                        data-testid={`qr-album-toggle-${cat}`}
                        className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                          checked
                            ? 'border-[#2F5E4E] bg-[#2F5E4E] text-white'
                            : 'border-[#D6D3CA] bg-white text-[#464A45] hover:bg-stone-50 dark:border-[#343E39] dark:bg-[#191F1C] dark:text-[#A5A9A0]'
                        }`}
                      >
                        {checked && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                        <span>{cat}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="qr-general-default-album"
                    className="block text-xs font-medium text-[#3F423D] dark:text-[#C9CBC3]"
                  >
                    Album Utama / Default Awal
                  </label>
                  <select
                    id="qr-general-default-album"
                    value={qrDefaultCategory}
                    onChange={(e) => setQrDefaultCategory(e.target.value)}
                    className="mt-1.5 min-h-[40px] w-full rounded-lg border border-[#D8D3C8] bg-white px-3 py-2 text-sm text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#2B332F] dark:bg-[#191F1C] dark:text-[#EAE8E1]"
                  >
                    {qrEnabledCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-end pb-1">
                  <label className="flex items-start gap-2.5 cursor-pointer text-xs text-[#232522] dark:text-[#EAE8E1]">
                    <input
                      id="qr-allow-guest-pick"
                      type="checkbox"
                      checked={qrAllowCategorySelection}
                      onChange={(e) => setQrAllowCategorySelection(e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-[#2F5E4E]"
                    />
                    <span>
                      <span className="font-semibold">Izinkan tamu memilih kategori album</span>
                      <span className="block text-[11px] text-[#5C5F58] dark:text-[#A5A9A0]">
                        Nonaktifkan jika semua scan QR General otomatis masuk ke Album Utama.
                      </span>
                    </span>
                  </label>
                </div>
              </div>

              {albumConfigError && (
                <p className="text-xs font-medium text-red-700 dark:text-red-400">
                  {albumConfigError}
                </p>
              )}
              {albumConfigFeedback && (
                <p
                  data-testid="qr-album-config-feedback"
                  className="text-xs font-medium text-[#2F5E4E] dark:text-emerald-400"
                >
                  {albumConfigFeedback}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyUrl(generalQrItem)}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D6D3CA] bg-white px-3 py-1.5 text-xs font-medium text-[#232522] hover:bg-stone-50 dark:border-[#343E39] dark:bg-[#191F1C] dark:text-[#EAE8E1]"
                  >
                    {copiedId === 'qr-general' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                        <span>Link Disalin</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Salin Link QR General</span>
                      </>
                    )}
                  </button>
                  <a
                    href={`/?mode=upload&camera=1&qr=qr-general`}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#D6D3CA] bg-white px-3 py-1.5 text-xs font-medium text-[#232522] hover:bg-stone-50 dark:border-[#343E39] dark:bg-[#191F1C] dark:text-[#EAE8E1]"
                  >
                    <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Uji QR General</span>
                  </a>
                </div>

                <button
                  type="submit"
                  disabled={savingAlbumConfig}
                  data-testid="save-qr-album-settings-btn"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#2F5E4E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#254A3E] disabled:opacity-50 whitespace-nowrap"
                >
                  {savingAlbumConfig ? 'Menyimpan...' : 'Simpan Pengaturan Album QR'}
                </button>
              </div>
            </div>
          </form>

          {/* Optional Additional Named Station QRs */}
          <form onSubmit={handleCreateQr} className="space-y-4 border-t border-[#E2DFD7] pt-5 dark:border-[#2B332F]">
            <p className="text-xs font-semibold text-[#232522] dark:text-[#EAE8E1]">
              Tambah Poster QR per Titik / Meja (Opsional)
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
              <div className="sm:col-span-7">
                <label
                  htmlFor="qr-station-label"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Lokasi / Nama Poster QR
                </label>
                <input
                  id="qr-station-label"
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Contoh: Meja VIP 01 atau Pintu Masuk Taman"
                  className="mt-1.5 w-full rounded-lg border border-[#D8D3C8] bg-[#FDFCF9] px-3.5 py-2.5 text-sm text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#2B332F] dark:bg-[#141917] dark:text-[#EAE8E1]"
                />
              </div>

              <div className="sm:col-span-5">
                <label
                  htmlFor="qr-default-category"
                  className="block text-xs font-medium text-[#464A45] dark:text-[#C4C8BE]"
                >
                  Album Default Titik Ini
                </label>
                <select
                  id="qr-default-category"
                  value={defaultCategory}
                  onChange={(e) => setDefaultCategory(e.target.value as PhotoCategory)}
                  className="mt-1.5 w-full rounded-lg border border-[#D8D3C8] bg-[#FDFCF9] px-3.5 py-2.5 text-sm text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#2B332F] dark:bg-[#141917] dark:text-[#EAE8E1]"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {createError && (
              <p className="text-xs font-medium text-red-700 dark:text-red-400">
                {createError}
              </p>
            )}

            {createSuccess && (
              <p className="text-xs font-medium text-[#2F5E4E] dark:text-emerald-400">
                {createSuccess}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Tautan kamera otomatis (<span className="font-mono-tabular">?mode=upload&amp;camera=1</span>).
              </p>
              <button
                type="submit"
                disabled={creating}
                data-testid="create-unique-qr-btn"
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#2F5E4E] bg-white px-4 py-2 text-xs font-semibold text-[#2F5E4E] hover:bg-[#2F5E4E]/10 disabled:opacity-50 dark:bg-[#141917] dark:text-emerald-300 whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{creating ? 'Membuat QR...' : 'Tambah Poster Titik'}</span>
              </button>
            </div>
          </form>

          {/* List of Unique QR Codes separated by hairline dividers */}
          {qrCodes.length > 0 && (
            <div className="border-t border-stone-200 pt-4 dark:border-zinc-800">
              <div className="mb-3 flex items-center justify-between">
                <h4 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Daftar Poster QR Titik Acara ({qrCodes.length})
                </h4>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">
                  Klik item untuk pratinjau poster
                </span>
              </div>

              <div
                data-testid="unique-qr-list"
                className="divide-y divide-[#E2DFD7] border-y border-[#E2DFD7] dark:divide-[#2B332F] dark:border-[#2B332F]"
              >
                {qrCodes.map((qr) => {
                  const isSelected = qr.id === selectedQr.id;
                  const directUrl = getDirectCameraUrl(qr);
                  return (
                    <div
                      key={qr.id}
                      className={`flex flex-col gap-3 py-3.5 transition-colors sm:flex-row sm:items-center sm:justify-between ${
                        isSelected ? 'bg-stone-50/90 px-3 -mx-3 rounded-lg dark:bg-zinc-900/60' : ''
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedQrId(qr.id)}
                            className="text-left text-sm font-semibold text-zinc-950 hover:text-[#2F5E4E] dark:text-zinc-50 dark:hover:text-emerald-400"
                          >
                            {qr.label}
                          </button>
                          {isSelected && (
                            <span className="text-xs font-medium text-[#2F5E4E] dark:text-emerald-400">
                              · Sedang Dipratinjau
                            </span>
                          )}
                        </div>
                        <p className="mt-1 font-mono-tabular text-xs text-zinc-500 dark:text-zinc-400">
                          {qr.code} <span aria-hidden="true">·</span> Album: {qr.defaultCategory}{' '}
                          <span aria-hidden="true">·</span> {qr.scansCount} pindai{' '}
                          <span aria-hidden="true">·</span> {qr.uploadsCount} unggahan
                        </p>
                        <p className="mt-1 truncate font-mono-tabular text-[11px] text-zinc-400 dark:text-zinc-500">
                          {directUrl}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setSelectedQrId(qr.id)}
                          className="inline-flex min-h-[36px] items-center rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-stone-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 whitespace-nowrap"
                        >
                          Pratinjau
                        </button>

                        <button
                          type="button"
                          onClick={() => handleCopyUrl(qr)}
                          aria-label={`Salin tautan kamera untuk ${qr.label}`}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-stone-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 whitespace-nowrap"
                        >
                          {copiedId === qr.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                              <span>Disalin</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Salin</span>
                            </>
                          )}
                        </button>

                        {qr.id !== 'qr-poster-utama' &&
                          (pendingDeleteId === qr.id ? (
                            <button
                              type="button"
                              onClick={() => handleDeleteQr(qr.id)}
                              className="inline-flex min-h-[36px] items-center rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700 whitespace-nowrap"
                            >
                              Konfirmasi Hapus
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setPendingDeleteId(qr.id)}
                              aria-label={`Hapus QR ${qr.label}`}
                              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-zinc-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right: Live Printable Wedding Poster Preview */}
        <div className="lg:col-span-5">
          <div
            data-testid="wedding-poster-preview"
            className="mx-auto max-w-sm rounded-xl border border-stone-300 bg-[#FAF9F7] p-5 text-center text-zinc-950 shadow-sm dark:border-zinc-700"
          >
            <div className="border border-stone-300/90 p-4">
              <p className="text-[11px] font-semibold tracking-widest text-zinc-500">
                GALERI MOMEN PERNIKAHAN
              </p>
              <h4 className="mt-1 font-display text-3xl font-semibold tracking-tight text-zinc-950">
                {settings.coupleNames}
              </h4>
              <p className="mt-1 text-xs text-zinc-600">
                {settings.eventDate} {settings.eventTime ? `· ${settings.eventTime}` : ''}{' '}
                <span aria-hidden="true">·</span> {settings.venue}
              </p>

              {/* Attached Couple Portrait */}
              <div className="mt-4 overflow-hidden rounded-lg border border-stone-300 bg-stone-200 aspect-[3/4] max-h-64 mx-auto">
                {!posterImgFailed ? (
                  <img
                    src={COUPLE_POSTER_IMAGE_URL}
                    alt={`Poster pernikahan ${settings.coupleNames}`}
                    referrerPolicy="no-referrer"
                    onError={() => setPosterImgFailed(true)}
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center p-6 text-zinc-600">
                    <Camera className="mb-2 h-8 w-8" aria-hidden="true" />
                    <span className="font-display text-lg font-semibold">
                      {settings.coupleNames}
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-4 space-y-2 border-t border-stone-200 pt-3">
                <p className="font-display text-lg font-semibold leading-snug text-zinc-950">
                  Pindai QR untuk Langsung Unggah Foto
                </p>
                <p className="text-[11px] text-zinc-600">
                  {selectedQr.id === 'qr-general' && qrAllowCategorySelection
                    ? `Pilihan Album: ${qrEnabledCategories.join(', ')}`
                    : `Album: ${selectedQr.defaultCategory || qrDefaultCategory}`}
                </p>

                <div className="mx-auto mt-2 flex h-36 w-36 items-center justify-center rounded-lg border border-stone-300 bg-white p-2">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={`Kode QR untuk ${selectedQr.label}`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <span className="text-xs text-zinc-500">Memuat QR...</span>
                  )}
                </div>

                <p className="pt-1 text-xs font-semibold text-[#2F5E4E]">
                  {selectedQr.label}
                </p>
                <p className="font-mono-tabular text-[11px] text-zinc-500">
                  {selectedQr.code} <span aria-hidden="true">·</span> Mode Kamera Langsung
                </p>
              </div>
            </div>
          </div>

          {posterError && (
            <p className="mt-2 text-center text-xs text-red-600 dark:text-red-400">
              {posterError}
            </p>
          )}

          <div className="mx-auto mt-4 flex max-w-sm flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              data-testid="download-poster-png-btn"
              disabled={!qrDataUrl || downloadingPoster}
              onClick={handleDownloadPosterPng}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-lg bg-[#2F5E4E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#254A3E] disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>
                {downloadingPoster ? 'Memproses Poster...' : 'Unduh Poster PNG'}
              </span>
            </button>

            {qrDataUrl && (
              <a
                href={qrDataUrl}
                download={`qr-kamera-${selectedQr.id}.png`}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 hover:bg-stone-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 whitespace-nowrap"
              >
                <QrCode className="h-4 w-4" aria-hidden="true" />
                <span>QR Saja</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
