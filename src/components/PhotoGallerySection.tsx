import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Download,
  ExternalLink,
  Search,
  Share2,
  X,
} from 'lucide-react';
import type { PhotoCategory, PhotoRecord } from '../utils/weddingRules';

interface PhotoGallerySectionProps {
  photos: PhotoRecord[];
  categories: string[];
  coupleNames: string;
  onOpenCamera: () => void;
}

export const PhotoGallerySection: React.FC<PhotoGallerySectionProps> = ({
  photos,
  categories,
  coupleNames,
  onOpenCamera,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'Semua' | PhotoCategory>('Semua');
  const filterOptions = useMemo(() => ['Semua', ...categories], [categories]);

  useEffect(() => {
    if (selectedCategory !== 'Semua' && !categories.includes(selectedCategory)) {
      setSelectedCategory('Semua');
    }
  }, [categories, selectedCategory]);
  const [searchQuery, setSearchQuery] = useState('');
  const [lightboxPhoto, setLightboxPhoto] = useState<PhotoRecord | null>(null);
  const [copiedPhotoId, setCopiedPhotoId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const filteredPhotos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return photos.filter((photo) => {
      const catMatch = selectedCategory === 'Semua' || photo.category === selectedCategory;
      const textMatch =
        q.length === 0 ||
        photo.guestName.toLowerCase().includes(q) ||
        photo.caption.toLowerCase().includes(q) ||
        photo.category.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [photos, selectedCategory, searchQuery]);

  const buildSharePayload = (photo: PhotoRecord) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const shareUrl = `${origin}/?photo=${encodeURIComponent(photo.id)}`;
    const text = `Lihat momen "${photo.caption}" oleh ${photo.guestName} di pernikahan ${coupleNames}!`;
    return { shareUrl, text };
  };

  const handleInstantSocialShare = async (photo: PhotoRecord) => {
    const { shareUrl, text } = buildSharePayload(photo);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Galeri Pernikahan ${coupleNames}`,
          text,
          url: shareUrl,
        });
        return;
      } catch {
        // Fall through to clipboard copy if user dismissed Web Share sheet
      }
    }
    try {
      await navigator.clipboard.writeText(`${text} ${shareUrl}`);
      setCopiedPhotoId(photo.id);
      setTimeout(() => setCopiedPhotoId(null), 2000);
    } catch {
      // Ignore clipboard errors in restricted browsers
    }
  };

  const handleCopyPhotoLink = async (photo: PhotoRecord) => {
    const { shareUrl } = buildSharePayload(photo);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedPhotoId(photo.id);
      setTimeout(() => setCopiedPhotoId(null), 2000);
    } catch {
      // Ignore
    }
  };

  const formatTimeLabel = (iso: string) => {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <section aria-labelledby="gallery-heading" className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header & Filter Controls */}
      <div className="flex flex-col gap-5 border-b border-[#E2DFD7] pb-6 md:flex-row md:items-end md:justify-between dark:border-[#2B332F]">
        <div>
          <h2
            id="gallery-heading"
            className="font-display text-3xl font-semibold tracking-tight text-[#232522] dark:text-[#EAE8E1]"
          >
            Galeri Momen Tamu
          </h2>
          <p className="mt-1 text-sm text-[#5E635C] dark:text-[#A4A99E]">
            Diperbarui secara real-time lintas perangkat <span aria-hidden="true">·</span>{' '}
            <span className="font-mono-tabular">{filteredPhotos.length}</span> foto ditampilkan
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          {/* Category Segmented Filter */}
          <div
            role="tablist"
            aria-label="Filter kategori foto"
            className="flex flex-wrap items-center gap-1 rounded-lg bg-[#EAE6DC] p-1 dark:bg-[#141917]"
          >
            {filterOptions.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={selectedCategory === cat}
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  selectedCategory === cat
                    ? 'bg-[#FDFCF9] text-[#232522] shadow-sm dark:bg-[#232B27] dark:text-[#EAE8E1]'
                    : 'text-[#5E635C] hover:text-[#232522] dark:text-[#A4A99E] dark:hover:text-[#EAE8E1]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737870]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama tamu atau momen..."
              aria-label="Cari foto berdasarkan nama tamu atau keterangan"
              className="min-h-[42px] w-full rounded-lg border border-[#D8D3C8] bg-[#FDFCF9] pl-9 pr-3 text-sm text-[#232522] focus:border-[#2F5E4E] focus:outline-none sm:w-64 dark:border-[#2B332F] dark:bg-[#191F1C] dark:text-[#EAE8E1]"
            />
          </div>
        </div>
      </div>

      {/* Gallery Grid or Empty State */}
      {filteredPhotos.length === 0 ? (
        <div className="mt-10 flex flex-col items-center justify-center rounded-2xl border border-[#E2DFD7] bg-[#FDFCF9] p-12 text-center dark:border-[#2B332F] dark:bg-[#191F1C]">
          <Camera className="h-10 w-10 text-zinc-400" aria-hidden="true" />
          <h3 className="mt-4 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
            Belum ada foto yang cocok
          </h3>
          <p className="mt-1 max-w-md text-sm text-zinc-600 dark:text-zinc-400">
            Jadilah yang pertama membagikan momen terbaik di kategori ini langsung dari kamera ponsel Anda.
          </p>
          <button
            type="button"
            onClick={onOpenCamera}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#2F5E4E] px-5 py-2 text-sm font-medium text-white hover:bg-[#254A3E]"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            <span>Ambil Foto Pertama</span>
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {filteredPhotos.map((photo, index) => {
            const isHeroTile = index === 0 && filteredPhotos.length >= 4 && selectedCategory === 'Semua' && !searchQuery;
            const { shareUrl, text } = buildSharePayload(photo);
            const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${text} ${shareUrl}`)}`;
            const xHref = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(shareUrl)}`;

            return (
              <article
                key={photo.id}
                data-testid="gallery-photo-card"
                className={`group flex flex-col overflow-hidden rounded-2xl border border-[#E2DFD7] bg-[#FDFCF9] dark:border-[#2B332F] dark:bg-[#191F1C] ${
                  isHeroTile ? 'sm:col-span-2 lg:col-span-2' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => setLightboxPhoto(photo)}
                  aria-label={`Perbesar foto ${photo.caption} oleh ${photo.guestName}`}
                  className={`relative block w-full overflow-hidden bg-stone-100 text-left dark:bg-zinc-900 ${
                    isHeroTile ? 'aspect-[16/10]' : 'aspect-[4/3]'
                  }`}
                >
                  {!failedImages[photo.id] ? (
                    <img
                      src={photo.imageUrl}
                      alt={`${photo.caption} — foto oleh ${photo.guestName}`}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      onError={() => setFailedImages((prev) => ({ ...prev, [photo.id]: true }))}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center text-zinc-500">
                      <Camera className="mb-2 h-8 w-8" aria-hidden="true" />
                      <span className="text-sm font-medium">{photo.caption}</span>
                    </div>
                  )}
                </button>

                <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                  <div>
                    <h3 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
                      {photo.caption}
                    </h3>
                    {/* Unboxed clean metadata line (zero pills!) */}
                    <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                      <span>Oleh {photo.guestName}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{photo.category}</span>
                      {photo.createdAt && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono-tabular">{formatTimeLabel(photo.createdAt)}</span>
                        </>
                      )}
                      {photo.frameName && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span>Frame: {photo.frameName}</span>
                        </>
                      )}
                      {photo.watermarked && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span>Watermark</span>
                        </>
                      )}
                      {photo.driveSynced && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="text-[#2F5E4E] dark:text-emerald-400">Drive Tersinkron</span>
                        </>
                      )}
                    </p>
                  </div>

                  {/* Instant Social Media Share Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3 dark:border-zinc-800">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleInstantSocialShare(photo)}
                        aria-label={`Bagikan foto ${photo.caption}`}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-stone-200 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-stone-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                      >
                        <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Bagikan</span>
                      </button>
                      <a
                        href={whatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Bagikan foto ${photo.caption} ke WhatsApp`}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-stone-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                      >
                        <span>WhatsApp</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                      <a
                        href={xHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Bagikan foto ${photo.caption} ke X`}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-stone-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                      >
                        <span>X</span>
                      </a>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCopyPhotoLink(photo)}
                      aria-label={`Salin tautan foto ${photo.caption}`}
                      className="inline-flex min-h-[36px] items-center gap-1 px-2 py-1 text-xs font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white"
                    >
                      {copiedPhotoId === photo.id ? (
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
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Fullscreen Lightbox */}
      {lightboxPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Pratinjau foto ${lightboxPhoto.caption}`}
          className="fixed inset-0 z-50 flex flex-col justify-between bg-black/90 p-4 sm:p-8"
        >
          <div className="flex items-center justify-between gap-4 text-white">
            <div className="min-w-0">
              <p className="truncate text-base font-semibold">{lightboxPhoto.caption}</p>
              <p className="text-xs text-zinc-300">
                Oleh {lightboxPhoto.guestName} · {lightboxPhoto.category} ·{' '}
                {lightboxPhoto.watermarked ? 'Dilindungi Watermark Hak Cipta' : 'Tanpa Watermark'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLightboxPhoto(null)}
              aria-label="Tutup pratinjau layar penuh"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white hover:bg-white/20"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="my-4 flex flex-1 items-center justify-center overflow-hidden">
            <img
              src={lightboxPhoto.imageUrl}
              alt={lightboxPhoto.caption}
              referrerPolicy="no-referrer"
              className="max-h-[75vh] max-w-full rounded-lg object-contain"
            />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => handleInstantSocialShare(lightboxPhoto)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#2F5E4E] px-4 py-2 text-sm font-medium text-white hover:bg-[#254A3E]"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              <span>Bagikan ke Media Sosial</span>
            </button>
            <a
              href={lightboxPhoto.imageUrl}
              download={lightboxPhoto.fileName}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-4 py-2 text-sm font-medium text-white hover:bg-white/20"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Unduh Foto</span>
            </a>
          </div>
        </div>
      )}
    </section>
  );
};
