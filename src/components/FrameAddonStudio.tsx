import React, { useRef, useState } from 'react';
import { Check, Frame, ImagePlus, Plus, Star, Trash2, Upload, X } from 'lucide-react';
import {
  deriveFrameNameFromFilename,
  formatFrameFooterText,
  type PhotoFrameAddon,
  type PhotoFrameStyle,
  type WeddingSettings,
} from '../utils/weddingRules';
import { readUploadedFrameDesignAsDataUrl } from '../utils/watermarkCanvas';

interface FrameAddonStudioProps {
  settings: WeddingSettings;
  frames: PhotoFrameAddon[];
  onFramesUpdated: () => void;
}

const STYLE_LABELS: Record<PhotoFrameStyle, string> = {
  'classic-double': 'Klasik Ganda',
  polaroid: 'Polaroid Mempelai',
  'corner-ornament': 'Ornamen Sudut',
  'custom-png': 'Desain Upload (Custom)',
};

const COLOR_PRESETS = ['#2F5E4E', '#B68D40', '#7D5A50', '#334155', '#884A58'];
const SAMPLE_BACKDROP_URL = '/assets/aistudio/foto_hadiyan_d9310500.png';

export const FrameAddonStudio: React.FC<FrameAddonStudioProps> = ({
  settings,
  frames,
  onFramesUpdated,
}) => {
  const [name, setName] = useState('');
  const [style, setStyle] = useState<PhotoFrameStyle>('classic-double');
  const [accentColor, setAccentColor] = useState('#2F5E4E');
  const [footerText, setFooterText] = useState('{couple} · {date} · {time}');
  const [overlayDataUrl, setOverlayDataUrl] = useState<string | null>(null);
  const [overlayFileName, setOverlayFileName] = useState<string>('');
  const [isDragging, setIsDragging] = useState(false);
  const [isDefault, setIsDefault] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [uploadingFrameId, setUploadingFrameId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const newDesignInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const replaceTargetFrameRef = useRef<PhotoFrameAddon | null>(null);

  const processNewOverlayFile = async (file: File) => {
    setError(null);
    setNotice(null);
    try {
      const dataUrl = await readUploadedFrameDesignAsDataUrl(file);
      setOverlayDataUrl(dataUrl);
      setOverlayFileName(file.name);
      setStyle('custom-png');
      setName((prev) => (prev.trim().length >= 2 ? prev : deriveFrameNameFromFilename(file.name)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membaca file desain frame.');
    }
  };

  const handleOverlayFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processNewOverlayFile(file);
  };

  const handleDropOverlay = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processNewOverlayFile(file);
    }
  };

  const handleClearUploadedDesign = () => {
    setOverlayDataUrl(null);
    setOverlayFileName('');
    if (style === 'custom-png') {
      setStyle('classic-double');
    }
  };

  const handleAddFrame = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);

    try {
      const resolvedStyle: PhotoFrameStyle = overlayDataUrl ? 'custom-png' : style;
      const res = await fetch('/api/frames', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          style: resolvedStyle,
          accentColor,
          footerText: footerText.trim() || '{couple} · {date}',
          overlayDataUrl: resolvedStyle === 'custom-png' ? overlayDataUrl : null,
          isDefault,
          enabled: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menambahkan frame.');
      }

      setName('');
      setOverlayDataUrl(null);
      setOverlayFileName('');
      setStyle('classic-double');
      setIsDefault(false);
      setNotice(`Add-on frame "${data.frame?.name}" berhasil ditambahkan ke kamera tamu.`);
      onFramesUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambahkan frame.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTriggerReplaceDesign = (frame: PhotoFrameAddon) => {
    replaceTargetFrameRef.current = frame;
    replaceInputRef.current?.click();
  };

  const handleReplaceDesignFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const targetFrame = replaceTargetFrameRef.current;
    replaceTargetFrameRef.current = null;
    if (!file || !targetFrame) return;

    setUploadingFrameId(targetFrame.id);
    setError(null);
    setNotice(null);

    try {
      const dataUrl = await readUploadedFrameDesignAsDataUrl(file);
      const res = await fetch(`/api/frames/${encodeURIComponent(targetFrame.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          overlayDataUrl: dataUrl,
          enabled: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mengunggah desain frame.');
      }
      setNotice(`Desain frame "${targetFrame.name}" berhasil diperbarui dari file Anda.`);
      onFramesUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengganti desain frame.');
    } finally {
      setUploadingFrameId(null);
    }
  };

  const handleToggleEnabled = async (frame: PhotoFrameAddon) => {
    try {
      const res = await fetch(`/api/frames/${encodeURIComponent(frame.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !frame.enabled }),
      });
      if (res.ok) onFramesUpdated();
    } catch {
      // Ignore network hiccup
    }
  };

  const handleSetDefault = async (frame: PhotoFrameAddon) => {
    try {
      const res = await fetch(`/api/frames/${encodeURIComponent(frame.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isDefault: true, enabled: true }),
      });
      if (res.ok) onFramesUpdated();
    } catch {
      // Ignore network hiccup
    }
  };

  const handleDeleteFrame = async (id: string) => {
    try {
      const res = await fetch(`/api/frames/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (res.ok) onFramesUpdated();
    } catch {
      // Ignore
    }
  };

  return (
    <div
      id="admin-frames-studio"
      data-testid="admin-frames-studio"
      className="mt-8 rounded-2xl border border-[#E2DFD7] bg-[#FDFCF9] p-5 sm:p-6 dark:border-[#2B332F] dark:bg-[#191F1C]"
    >
      <div className="flex flex-col gap-2 border-b border-[#E2DFD7] pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#2B332F]">
        <div>
          <h3 className="text-lg font-semibold text-[#232522] dark:text-[#EAE8E1]">
            Add-On Frame Foto Kamera Tamu
          </h3>
          <p className="mt-0.5 text-xs text-[#5C5F58] dark:text-[#A5A9A0]">
            Upload desain frame yang sudah ada (PNG transparan, WebP, SVG) atau pilih gaya bingkai siap pakai agar tampil di kamera tamu.
          </p>
        </div>
        <Frame className="h-5 w-5 shrink-0 text-[#2F5E4E] dark:text-emerald-400" aria-hidden="true" />
      </div>

      {/* Shared hidden file input for uploading/replacing design on an existing frame */}
      <input
        ref={replaceInputRef}
        type="file"
        accept="image/png,image/webp,image/jpeg,image/svg+xml,.png,.webp,.jpg,.jpeg,.svg"
        onChange={handleReplaceDesignFileChange}
        aria-label="Upload file desain untuk mengganti frame yang sudah ada"
        className="sr-only"
      />

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: Create Frame Form (with prominent Pre-made Design Uploader) */}
        <form
          onSubmit={handleAddFrame}
          data-testid="add-frame-form"
          className="space-y-4 lg:col-span-5"
        >
          {error && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
              {error}
            </p>
          )}
          {notice && (
            <p
              data-testid="add-frame-notice"
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
            >
              {notice}
            </p>
          )}

          {/* Direct Upload Pre-Made Frame Design Dropzone */}
          <div
            data-testid="frame-design-dropzone"
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDropOverlay}
            className={`rounded-xl border-2 border-dashed p-4 transition-colors ${
              isDragging
                ? 'border-[#2F5E4E] bg-[#2F5E4E]/10 dark:border-emerald-400 dark:bg-emerald-950/30'
                : 'border-[#C7C2B6] bg-[#F5F3EE] dark:border-[#343E39] dark:bg-[#141917]'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#2F5E4E]/10 text-[#2F5E4E] dark:bg-emerald-950/60 dark:text-emerald-300">
                  <Upload className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#232522] dark:text-[#EAE8E1]">
                    Upload Desain Frame yang Sudah Ada
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[#5C5F58] dark:text-[#A5A9A0]">
                    Unggah file bingkai Canva/Photoshop/desainer Anda (PNG transparan, WebP, atau SVG, maks. 5 MB).
                  </p>
                </div>
              </div>

              {overlayDataUrl && (
                <button
                  type="button"
                  onClick={handleClearUploadedDesign}
                  aria-label="Hapus file desain frame terpilih"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#5C5F58] hover:bg-black/5 dark:text-[#A5A9A0] dark:hover:bg-white/10"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => newDesignInputRef.current?.click()}
                data-testid="upload-frame-design-btn"
                className="inline-flex min-h-[38px] items-center gap-2 rounded-lg border border-[#2F5E4E] bg-white px-3 py-1.5 text-xs font-semibold text-[#2F5E4E] hover:bg-[#2F5E4E] hover:text-white transition-colors dark:border-emerald-500/60 dark:bg-[#191F1C] dark:text-emerald-300 dark:hover:bg-emerald-800 dark:hover:text-white"
              >
                <ImagePlus className="h-4 w-4" aria-hidden="true" />
                <span>{overlayDataUrl ? 'Ganti File Desain' : 'Pilih File Desain Frame'}</span>
              </button>
              {overlayFileName && (
                <span className="truncate text-[11px] font-medium text-[#2F5E4E] dark:text-emerald-300">
                  Terpilih: {overlayFileName}
                </span>
              )}
            </div>

            <input
              ref={newDesignInputRef}
              id="frame-overlay-upload"
              type="file"
              accept="image/png,image/webp,image/jpeg,image/svg+xml,.png,.webp,.jpg,.jpeg,.svg"
              onChange={handleOverlayFileChange}
              aria-label="Pilih file desain frame dari perangkat"
              className="sr-only"
            />

            {overlayDataUrl && (
              <div
                data-testid="frame-design-preview"
                className="mt-3 flex items-center gap-3 rounded-lg border border-[#D6D3CA] bg-white p-2.5 dark:border-[#2B332F] dark:bg-[#191F1C]"
              >
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded border border-[#E2DFD7] bg-[#EAE7DF] dark:border-[#2B332F]">
                  <img
                    src={SAMPLE_BACKDROP_URL}
                    alt="Sampel foto mempelai"
                    className="h-full w-full object-cover object-top"
                  />
                  <img
                    src={overlayDataUrl}
                    alt="Pratinjau overlay desain frame"
                    className="absolute inset-0 h-full w-full object-fill"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#232522] dark:text-[#EAE8E1]">
                    Pratinjau Bingkai Terpasang
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#5C5F58] dark:text-[#A5A9A0]">
                    Desain Anda otomatis melapisi foto jepretan kamera tamu.
                  </p>
                </div>
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="frame-name-input"
              className="block text-xs font-medium text-[#3F423D] dark:text-[#C9CBC3]"
            >
              Nama Add-On Frame
            </label>
            <input
              id="frame-name-input"
              type="text"
              required
              minLength={2}
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Klasik Emas Resepsi"
              className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6D3CA] bg-white px-3.5 py-2 text-sm text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="frame-style-select"
                className="block text-xs font-medium text-[#3F423D] dark:text-[#C9CBC3]"
              >
                Sumber / Gaya Bingkai
              </label>
              <select
                id="frame-style-select"
                value={style}
                onChange={(e) => {
                  const next = e.target.value as PhotoFrameStyle;
                  setStyle(next);
                  if (next !== 'custom-png') {
                    setOverlayDataUrl(null);
                    setOverlayFileName('');
                  }
                }}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6D3CA] bg-white px-3.5 py-2 text-sm text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1]"
              >
                <option value="classic-double">Preset: Klasik Ganda</option>
                <option value="polaroid">Preset: Polaroid Mempelai</option>
                <option value="corner-ornament">Preset: Ornamen Sudut</option>
                <option value="custom-png">Desain Upload (Custom)</option>
              </select>
            </div>

            <div>
              <span className="block text-xs font-medium text-[#3F423D] dark:text-[#C9CBC3]">
                Warna Aksen Bingkai
              </span>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {COLOR_PRESETS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Pilih warna aksen ${hex}`}
                    onClick={() => setAccentColor(hex)}
                    className={`h-8 w-8 rounded-full border-2 transition-transform ${
                      accentColor.toLowerCase() === hex.toLowerCase()
                        ? 'scale-110 border-[#232522] dark:border-white'
                        : 'border-transparent'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>
          </div>

          {style !== 'custom-png' && (
            <div>
              <label
                htmlFor="frame-footer-input"
                className="block text-xs font-medium text-[#3F423D] dark:text-[#C9CBC3]"
              >
                Teks Frame ({'{couple}'}, {'{date}'}, {'{time}'}, {'{venue}'})
              </label>
              <input
                id="frame-footer-input"
                type="text"
                maxLength={120}
                value={footerText}
                onChange={(e) => setFooterText(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#D6D3CA] bg-white px-3.5 py-2 text-sm text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1]"
              />
              <p className="mt-1 text-[11px] text-[#5C5F58] dark:text-[#A5A9A0]">
                Pratinjau teks: {formatFrameFooterText(footerText, settings)}
              </p>
            </div>
          )}

          <label className="flex items-center gap-2.5 text-xs font-medium text-[#3F423D] dark:text-[#C9CBC3]">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="h-4 w-4 accent-[#2F5E4E]"
            />
            <span>Jadikan frame default saat tamu membuka kamera</span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            data-testid="add-frame-submit-btn"
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#2F5E4E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#254A3E] disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>
              {submitting
                ? 'Menyimpan Frame...'
                : overlayDataUrl
                ? 'Simpan Desain Frame Upload'
                : 'Tambahkan Frame'}
            </span>
          </button>
        </form>

        {/* Right: Existing Add-On Frames List */}
        <div className="lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h4 className="text-sm font-semibold text-[#232522] dark:text-[#EAE8E1]">
              Daftar Add-On Frame ({frames.length})
            </h4>
            <span className="text-xs text-[#5C5F58] dark:text-[#A5A9A0]">
              Tampil otomatis di kamera tamu
            </span>
          </div>

          <div
            data-testid="admin-frames-list"
            className="divide-y divide-[#E2DFD7] border-y border-[#E2DFD7] dark:divide-[#2B332F] dark:border-[#2B332F]"
          >
            {frames.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#5C5F58] dark:text-[#A5A9A0]">
                Belum ada add-on frame. Upload desain frame atau buat preset baru di sebelah kiri.
              </p>
            ) : (
              frames.map((frame) => {
                const isReplacing = uploadingFrameId === frame.id;
                return (
                  <div
                    key={frame.id}
                    data-testid="admin-frame-item"
                    className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      {/* Visual Mini Swatch / Uploaded Design Preview */}
                      <div
                        className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border-2 bg-[#FAF8F3] dark:bg-[#121715]"
                        style={{ borderColor: frame.accentColor }}
                      >
                        {frame.overlayImageUrl ? (
                          <>
                            <img
                              src={SAMPLE_BACKDROP_URL}
                              alt=""
                              aria-hidden="true"
                              className="h-full w-full object-cover object-top opacity-65"
                            />
                            <img
                              src={frame.overlayImageUrl}
                              alt={frame.name}
                              className="absolute inset-0 h-full w-full object-fill"
                            />
                          </>
                        ) : (
                          <div
                            className="h-7 w-7 border"
                            style={{ borderColor: frame.accentColor }}
                          />
                        )}
                      </div>

                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#232522] dark:text-[#EAE8E1]">
                          {frame.name}
                        </p>
                        <p className="mt-0.5 text-xs text-[#5C5F58] dark:text-[#A5A9A0]">
                          {STYLE_LABELS[frame.style]} <span aria-hidden="true">·</span>{' '}
                          {frame.enabled ? 'Aktif' : 'Nonaktif'}
                          {frame.isDefault ? ' · Default Kamera' : ''}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-[#7A7E75] dark:text-[#8E9389]">
                          {frame.style === 'custom-png'
                            ? 'Menggunakan desain frame yang diunggah pengelola'
                            : formatFrameFooterText(frame.footerText, settings)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isReplacing}
                        onClick={() => handleTriggerReplaceDesign(frame)}
                        aria-label={`Upload desain frame untuk ${frame.name}`}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D6D3CA] bg-white px-2.5 py-1 text-xs font-medium text-[#232522] hover:bg-[#F5F3EE] disabled:opacity-50 dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1] dark:hover:bg-[#1F2723] whitespace-nowrap"
                      >
                        <Upload className="h-3.5 w-3.5 text-[#2F5E4E] dark:text-emerald-400" aria-hidden="true" />
                        <span>
                          {isReplacing
                            ? 'Mengunggah...'
                            : frame.overlayImageUrl
                            ? 'Ganti Desain'
                            : 'Upload Desain'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleEnabled(frame)}
                        className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                          frame.enabled
                            ? 'border-[#2F5E4E]/40 bg-[#2F5E4E]/10 text-[#2F5E4E] dark:border-emerald-500/40 dark:bg-emerald-950/40 dark:text-emerald-300'
                            : 'border-[#D6D3CA] bg-white text-[#5C5F58] dark:border-[#343E39] dark:bg-[#121715] dark:text-[#A5A9A0]'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{frame.enabled ? 'Aktif' : 'Aktifkan'}</span>
                      </button>

                      {!frame.isDefault && (
                        <button
                          type="button"
                          onClick={() => handleSetDefault(frame)}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#D6D3CA] bg-white px-2.5 py-1 text-xs font-medium text-[#232522] hover:bg-[#F5F3EE] dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1] whitespace-nowrap"
                        >
                          <Star className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Default</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleDeleteFrame(frame.id)}
                        aria-label={`Hapus frame ${frame.name}`}
                        className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[#5C5F58] hover:bg-red-50 hover:text-red-600 dark:text-[#A5A9A0] dark:hover:bg-red-950/40 dark:hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
