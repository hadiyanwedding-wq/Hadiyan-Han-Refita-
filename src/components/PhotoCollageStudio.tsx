import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Download,
  ImagePlus,
  LayoutGrid,
  Search,
  Share2,
  Trash2,
} from 'lucide-react';
import {
  COLLAGE_SOCIAL_PRESETS,
  type CollageLayoutStyle,
  type CollagePresetId,
  type CollageThemeId,
  type PhotoRecord,
  type WeddingSettings,
} from '../utils/weddingRules';
import { renderSocialCollagePng } from '../utils/collageCanvas';

interface PhotoCollageStudioProps {
  photos: PhotoRecord[];
  settings: WeddingSettings;
  onRequestDeletePhoto: (photo: PhotoRecord) => void;
  onPhotoArchived?: () => void;
}

export const PhotoCollageStudio: React.FC<PhotoCollageStudioProps> = ({
  photos,
  settings,
  onRequestDeletePhoto,
  onPhotoArchived,
}) => {
  const [filterCategory, setFilterCategory] = useState<string>('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    photos.slice(0, 4).map((p) => p.id)
  );

  const [presetId, setPresetId] = useState<CollagePresetId>('ig-square');
  const [layout, setLayout] = useState<CollageLayoutStyle>('grid');
  const [theme, setTheme] = useState<CollageThemeId>('ivory');
  const [gap, setGap] = useState<number>(18);
  const [showHeader, setShowHeader] = useState(true);
  const [showWatermarkFooter, setShowWatermarkFooter] = useState(true);
  const [titleText, setTitleText] = useState(settings.coupleNames);
  const [subtitleText, setSubtitleText] = useState(
    `${settings.eventDate} · Galeri Momen Pernikahan`
  );

  const [collagePreviewUrl, setCollagePreviewUrl] = useState<string>('');
  const [isRendering, setIsRendering] = useState(false);
  const [isSavingToGallery, setIsSavingToGallery] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTitleText(settings.coupleNames);
    setSubtitleText(`${settings.eventDate} · Galeri Momen Pernikahan`);
  }, [settings.coupleNames, settings.eventDate]);

  // Keep selectedIds pruned of deleted photos & auto-select initial up to 4 when none left
  useEffect(() => {
    const validSet = new Set(photos.map((p) => p.id));
    setSelectedIds((prev) => {
      const pruned = prev.filter((id) => validSet.has(id));
      if (pruned.length === 0 && photos.length > 0 && prev.length === 0) {
        return photos.slice(0, 4).map((p) => p.id);
      }
      return pruned;
    });
  }, [photos]);

  const filterTabs = useMemo(
    () => ['Semua', ...(settings.galleryCategories || [])],
    [settings.galleryCategories]
  );

  const filteredPhotos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return photos.filter((p) => {
      const catOk = filterCategory === 'Semua' || p.category === filterCategory;
      const textOk =
        !q ||
        p.guestName.toLowerCase().includes(q) ||
        p.caption.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return catOk && textOk;
    });
  }, [photos, filterCategory, searchQuery]);

  const selectedPhotos = useMemo(() => {
    const photoById = new Map(photos.map((p) => [p.id, p]));
    return selectedIds.map((id) => photoById.get(id)).filter((p): p is PhotoRecord => Boolean(p));
  }, [photos, selectedIds]);

  const activePreset = useMemo(
    () => COLLAGE_SOCIAL_PRESETS.find((p) => p.id === presetId) || COLLAGE_SOCIAL_PRESETS[0],
    [presetId]
  );

  // Live render social collage preview
  useEffect(() => {
    if (selectedPhotos.length === 0) {
      setCollagePreviewUrl('');
      return;
    }
    let cancelled = false;
    setIsRendering(true);
    setError(null);

    renderSocialCollagePng({
      photos: selectedPhotos,
      presetId,
      layout,
      theme,
      gap,
      titleText,
      subtitleText,
      showHeader,
      showWatermarkFooter,
      coupleNames: settings.coupleNames,
      eventDate: settings.eventDate,
    })
      .then((url) => {
        if (!cancelled) setCollagePreviewUrl(url);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Gagal membuat pratinjau kolase.');
        }
      })
      .finally(() => {
        if (!cancelled) setIsRendering(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    selectedPhotos,
    presetId,
    layout,
    theme,
    gap,
    titleText,
    subtitleText,
    showHeader,
    showWatermarkFooter,
    settings.coupleNames,
    settings.eventDate,
  ]);

  const toggleSelectPhoto = (id: string) => {
    setFeedback(null);
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 9) {
        setError('Maksimal 9 foto dalam satu kolase media sosial.');
        return prev;
      }
      setError(null);
      return [...prev, id];
    });
  };

  const handleSelectLatest4 = () => {
    setError(null);
    setSelectedIds(filteredPhotos.slice(0, 4).map((p) => p.id));
  };

  const handleSelectUpTo9 = () => {
    setError(null);
    setSelectedIds(filteredPhotos.slice(0, 9).map((p) => p.id));
  };

  const coupleSlug =
    settings.coupleNames
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'pernikahan';

  const handleDownloadCollage = () => {
    if (!collagePreviewUrl) return;
    const link = document.createElement('a');
    link.href = collagePreviewUrl;
    link.download = `kolase-${presetId}-${coupleSlug}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setFeedback(
      `File kolase ${activePreset.label} (${activePreset.width}×${activePreset.height}px) siap diunggah ke media sosial.`
    );
  };

  const handleShareCollageSocial = async () => {
    if (!collagePreviewUrl) return;
    try {
      const blobRes = await fetch(collagePreviewUrl);
      const blob = await blobRes.blob();
      const file = new File([blob], `kolase-${presetId}-${coupleSlug}.png`, {
        type: 'image/png',
      });
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        const shareData: ShareData = {
          title: `Kolase Momen Pernikahan ${settings.coupleNames}`,
          text: `Momen indah pernikahan ${settings.coupleNames} (${settings.eventDate})`,
          files: [file],
        };
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share(shareData);
          return;
        }
      }
    } catch {
      // Fallback to download + notification
    }
    handleDownloadCollage();
  };

  const handleSaveCollageToGallery = async () => {
    if (!collagePreviewUrl) return;
    setIsSavingToGallery(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch('/api/photos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageDataUrl: collagePreviewUrl,
          guestId: 'admin-collage-studio',
          guestName: 'Pengelola Acara',
          caption: `Kolase ${activePreset.platform} — ${titleText || settings.coupleNames}`,
          category: settings.galleryCategories[0] || 'Resepsi',
          watermarked: showWatermarkFooter,
          orientation: activePreset.height > activePreset.width ? 'portrait' : 'landscape',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan kolase ke galeri.');
      }
      setFeedback('Kolase berhasil disimpan ke Galeri & antrean sinkronisasi Google Drive.');
      onPhotoArchived?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan kolase.');
    } finally {
      setIsSavingToGallery(false);
    }
  };

  return (
    <div
      id="photo-collage-studio"
      data-testid="photo-collage-studio"
      className="mt-8 rounded-2xl border border-[#E2DFD7] bg-[#FDFCF9] p-5 sm:p-6 dark:border-[#2B332F] dark:bg-[#191F1C]"
    >
      <div className="flex flex-col gap-2 border-b border-[#E2DFD7] pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#2B332F]">
        <div>
          <h3 className="text-lg font-semibold text-[#232522] dark:text-[#EAE8E1]">
            Kelola File Foto Masuk &amp; Export Kolase Media Sosial
          </h3>
          <p className="mt-0.5 text-xs text-[#5C5F58] dark:text-[#A5A9A0]">
            Pilih foto yang sudah masuk (1–9 foto), kelola arsip, dan ekspor menjadi kolase siap unggah untuk Instagram, Story, WhatsApp Status, dan Facebook.
          </p>
        </div>
        <LayoutGrid className="h-5 w-5 shrink-0 text-[#2F5E4E] dark:text-emerald-400" aria-hidden="true" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Manage Incoming Photos + Multi-Select */}
        <div className="space-y-4 lg:col-span-6">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1 rounded-lg bg-[#EAE6DC] p-1 dark:bg-[#141917]">
              {filterTabs.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilterCategory(tab)}
                  className={`min-h-[32px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    filterCategory === tab
                      ? 'bg-[#FDFCF9] text-[#232522] shadow-sm dark:bg-[#232B27] dark:text-[#EAE8E1]'
                      : 'text-[#5E635C] hover:text-[#232522] dark:text-[#A4A99E] dark:hover:text-[#EAE8E1]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#737870]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari foto masuk..."
                aria-label="Cari file foto masuk"
                className="min-h-[36px] w-full rounded-lg border border-[#D8D3C8] bg-white pl-8 pr-3 text-xs text-[#232522] focus:border-[#2F5E4E] focus:outline-none sm:w-44 dark:border-[#2B332F] dark:bg-[#141917] dark:text-[#EAE8E1]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2DFD7] bg-[#F5F3EE] px-3.5 py-2.5 text-xs dark:border-[#2B332F] dark:bg-[#141917]">
            <span className="font-mono-tabular font-semibold text-[#232522] dark:text-[#EAE8E1]">
              {selectedIds.length} / 9 foto dipilih untuk kolase
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSelectLatest4}
                className="rounded-md border border-[#D6D3CA] bg-white px-2.5 py-1 text-[11px] font-medium text-[#232522] hover:bg-stone-50 dark:border-[#343E39] dark:bg-[#191F1C] dark:text-[#EAE8E1]"
              >
                Pilih 4 Terbaru
              </button>
              <button
                type="button"
                onClick={handleSelectUpTo9}
                className="rounded-md border border-[#D6D3CA] bg-white px-2.5 py-1 text-[11px] font-medium text-[#232522] hover:bg-stone-50 dark:border-[#343E39] dark:bg-[#191F1C] dark:text-[#EAE8E1]"
              >
                Pilih Hingga 9
              </button>
              {selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="rounded-md px-2 py-1 text-[11px] font-medium text-[#5C5F58] hover:text-red-600 dark:text-[#A5A9A0]"
                >
                  Kosongkan
                </button>
              )}
            </div>
          </div>

          {/* Incoming Photo File Grid */}
          <div
            data-testid="collage-photo-picker"
            className="grid max-h-[540px] grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2"
          >
            {filteredPhotos.length === 0 ? (
              <p className="col-span-full py-10 text-center text-xs text-[#5C5F58] dark:text-[#A5A9A0]">
                Tidak ada foto masuk pada filter ini.
              </p>
            ) : (
              filteredPhotos.map((photo) => {
                const selectedIndex = selectedIds.indexOf(photo.id);
                const isSelected = selectedIndex !== -1;

                return (
                  <div
                    key={photo.id}
                    data-testid="manage-photo-item"
                    className={`flex items-center gap-3 rounded-xl border p-2.5 transition-colors ${
                      isSelected
                        ? 'border-[#2F5E4E] bg-[#2F5E4E]/8 dark:border-emerald-500/70 dark:bg-emerald-950/25'
                        : 'border-[#E2DFD7] bg-white hover:bg-[#F5F3EE]/60 dark:border-[#2B332F] dark:bg-[#141917]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSelectPhoto(photo.id)}
                      aria-pressed={isSelected}
                      aria-label={`Pilih foto ${photo.caption} untuk kolase`}
                      className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-stone-200 dark:bg-zinc-800"
                    >
                      <img
                        src={photo.imageUrl}
                        alt={photo.caption}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                      <span
                        className={`absolute top-1 left-1 flex h-5 w-5 items-center justify-center rounded-md text-[10px] font-bold shadow ${
                          isSelected
                            ? 'bg-[#2F5E4E] text-white'
                            : 'bg-black/55 text-white/90'
                        }`}
                      >
                        {isSelected ? selectedIndex + 1 : <Check className="h-3 w-3 opacity-70" />}
                      </span>
                    </button>

                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => toggleSelectPhoto(photo.id)}
                        className="block w-full truncate text-left text-xs font-semibold text-[#232522] dark:text-[#EAE8E1]"
                      >
                        {photo.caption}
                      </button>
                      <p className="mt-0.5 truncate text-[11px] text-[#5C5F58] dark:text-[#A5A9A0]">
                        {photo.guestName} · {photo.category}
                      </p>
                      <p className="mt-0.5 font-mono-tabular text-[10px] text-[#737870] dark:text-[#90968C]">
                        {photo.orientation === 'portrait'
                          ? 'Portrait'
                          : photo.orientation === 'landscape'
                          ? 'Landscape'
                          : 'Standar'}{' '}
                        · {photo.driveSynced ? 'Drive OK' : 'Lokal'}
                      </p>
                    </div>

                    <div className="flex flex-col gap-1 shrink-0">
                      <a
                        href={photo.imageUrl}
                        download={photo.fileName}
                        aria-label={`Unduh file ${photo.fileName}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#D6D3CA] bg-white text-[#232522] hover:bg-[#F5F3EE] dark:border-[#343E39] dark:bg-[#191F1C] dark:text-[#EAE8E1]"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                      <button
                        type="button"
                        onClick={() => onRequestDeletePhoto(photo)}
                        aria-label={`Hapus foto ${photo.caption}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#5C5F58] hover:bg-red-50 hover:text-red-600 dark:text-[#A5A9A0] dark:hover:bg-red-950/40 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Social Media Collage Controls & Live Export Preview */}
        <div className="space-y-4 lg:col-span-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="collage-preset-select"
                className="block text-xs font-medium text-[#3F423D] dark:text-[#C9CBC3]"
              >
                Format Media Sosial
              </label>
              <select
                id="collage-preset-select"
                value={presetId}
                onChange={(e) => setPresetId(e.target.value as CollagePresetId)}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D6D3CA] bg-white px-3 py-1.5 text-xs font-medium text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1]"
              >
                {COLLAGE_SOCIAL_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.label} ({preset.width}×{preset.height})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="collage-layout-select"
                className="block text-xs font-medium text-[#3F423D] dark:text-[#C9CBC3]"
              >
                Gaya Susunan Kolase
              </label>
              <select
                id="collage-layout-select"
                value={layout}
                onChange={(e) => setLayout(e.target.value as CollageLayoutStyle)}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D6D3CA] bg-white px-3 py-1.5 text-xs font-medium text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1]"
              >
                <option value="grid">Grid Simetris</option>
                <option value="editorial">Editorial (1 Utama Besar)</option>
                <option value="polaroid">Polaroid Strip dengan Nama</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="collage-theme-select"
                className="block text-xs font-medium text-[#3F423D] dark:text-[#C9CBC3]"
              >
                Tema Warna Latar
              </label>
              <select
                id="collage-theme-select"
                value={theme}
                onChange={(e) => setTheme(e.target.value as CollageThemeId)}
                className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D6D3CA] bg-white px-3 py-1.5 text-xs font-medium text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1]"
              >
                <option value="ivory">Ivory Hangat</option>
                <option value="white">Putih Minimalis</option>
                <option value="sage">Botanical Sage</option>
                <option value="charcoal">Gelap Elegan</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="collage-gap-range"
                className="flex items-center justify-between text-xs font-medium text-[#3F423D] dark:text-[#C9CBC3]"
              >
                <span>Jarak Antar Foto</span>
                <span className="font-mono-tabular">{gap}px</span>
              </label>
              <input
                id="collage-gap-range"
                type="range"
                min={0}
                max={36}
                step={2}
                value={gap}
                onChange={(e) => setGap(Number(e.target.value))}
                className="mt-3 w-full accent-[#2F5E4E]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="collage-title-input"
                className="block text-xs font-medium text-[#3F423D] dark:text-[#C9CBC3]"
              >
                Judul Header Kolase
              </label>
              <input
                id="collage-title-input"
                type="text"
                value={titleText}
                onChange={(e) => setTitleText(e.target.value)}
                maxLength={80}
                className="mt-1 min-h-[38px] w-full rounded-lg border border-[#D6D3CA] bg-white px-3 py-1.5 text-xs text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1]"
              />
            </div>
            <div className="flex flex-col justify-end gap-1.5 pb-1 text-xs text-[#3F423D] dark:text-[#C9CBC3]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showHeader}
                  onChange={(e) => setShowHeader(e.target.checked)}
                  className="h-4 w-4 accent-[#2F5E4E]"
                />
                <span>Tampilkan Judul Acara di Atas</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showWatermarkFooter}
                  onChange={(e) => setShowWatermarkFooter(e.target.checked)}
                  className="h-4 w-4 accent-[#2F5E4E]"
                />
                <span>Sertakan Watermark Footer</span>
              </label>
            </div>
          </div>

          {error && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
              {error}
            </p>
          )}
          {feedback && (
            <p
              data-testid="collage-feedback"
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
            >
              {feedback}
            </p>
          )}

          {/* Live Collage Preview Box */}
          <div className="flex min-h-[260px] flex-col items-center justify-center rounded-xl border border-[#E2DFD7] bg-[#EAE6DC]/60 p-4 dark:border-[#2B332F] dark:bg-[#121715]">
            {selectedPhotos.length === 0 ? (
              <p className="text-center text-xs text-[#5C5F58] dark:text-[#A5A9A0]">
                Pilih minimal 1 foto di sebelah kiri untuk melihat pratinjau kolase media sosial.
              </p>
            ) : collagePreviewUrl ? (
              <img
                data-testid="collage-preview-img"
                src={collagePreviewUrl}
                alt={`Pratinjau kolase ${activePreset.label}`}
                className="max-h-[340px] w-auto rounded-lg object-contain shadow-md"
              />
            ) : (
              <p className="text-xs text-[#5C5F58] dark:text-[#A5A9A0]">
                {isRendering ? 'Merender pratinjau kolase...' : 'Menyiapkan pratinjau...'}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              data-testid="download-collage-btn"
              disabled={!collagePreviewUrl || isRendering}
              onClick={handleDownloadCollage}
              className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#2F5E4E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#254A3E] disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Unduh Kolase PNG ({activePreset.ratioLabel})</span>
            </button>

            <button
              type="button"
              disabled={!collagePreviewUrl || isRendering}
              onClick={handleShareCollageSocial}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#D6D3CA] bg-white px-3.5 py-2 text-xs font-medium text-[#232522] hover:bg-[#F5F3EE] disabled:opacity-50 dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1] whitespace-nowrap"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              <span>Bagikan Sosmed</span>
            </button>

            <button
              type="button"
              disabled={!collagePreviewUrl || isRendering || isSavingToGallery}
              onClick={handleSaveCollageToGallery}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#D6D3CA] bg-white px-3.5 py-2 text-xs font-medium text-[#232522] hover:bg-[#F5F3EE] disabled:opacity-50 dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1] whitespace-nowrap"
            >
              <ImagePlus className="h-4 w-4 text-[#2F5E4E] dark:text-emerald-400" aria-hidden="true" />
              <span>{isSavingToGallery ? 'Menyimpan...' : 'Simpan ke Galeri'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
