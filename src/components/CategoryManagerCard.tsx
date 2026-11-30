import React, { useState } from 'react';
import { Check, Pencil, Plus, Tag, Trash2, X } from 'lucide-react';
import type { PhotoRecord } from '../utils/weddingRules';

interface CategoryManagerCardProps {
  categories: string[];
  photos: PhotoRecord[];
  onCategoriesUpdated: () => void;
}

export const CategoryManagerCard: React.FC<CategoryManagerCardProps> = ({
  categories,
  photos,
  onCategoriesUpdated,
}) => {
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCategoryName.trim();
    if (clean.length < 2) {
      setError('Nama kategori minimal 2 karakter.');
      return;
    }

    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: clean }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menambah kategori.');
      }
      setNewCategoryName('');
      setFeedback(`Kategori "${clean}" berhasil ditambahkan ke galeri dan kamera tamu.`);
      onCategoriesUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambah kategori.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartEdit = (cat: string) => {
    setEditingCategory(cat);
    setEditingValue(cat);
    setError(null);
    setFeedback(null);
  };

  const handleSaveRename = async (oldName: string) => {
    const cleanNew = editingValue.trim();
    if (cleanNew.length < 2) {
      setError('Nama kategori baru minimal 2 karakter.');
      return;
    }
    if (cleanNew === oldName) {
      setEditingCategory(null);
      return;
    }

    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch('/api/categories', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oldName, newName: cleanNew }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal mengubah nama kategori.');
      }
      setEditingCategory(null);
      setFeedback(`Kategori "${oldName}" diperbarui menjadi "${cleanNew}".`);
      onCategoriesUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah kategori.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteCategory = async (name: string) => {
    if (categories.length <= 1) return;
    setSubmitting(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/categories/${encodeURIComponent(name)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menghapus kategori.');
      }
      setFeedback(
        `Kategori "${name}" dihapus. Foto terkait dipindahkan ke kategori "${categories.find((c) => c !== name) || 'utama'}".`
      );
      onCategoriesUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus kategori.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      id="admin-categories-manager"
      data-testid="admin-categories-manager"
      className="rounded-2xl border border-[#E2DFD7] bg-[#FDFCF9] p-5 sm:p-6 dark:border-[#2B332F] dark:bg-[#191F1C]"
    >
      <div className="flex items-start justify-between gap-4 border-b border-[#E2DFD7] pb-4 dark:border-[#2B332F]">
        <div>
          <h3 className="text-lg font-semibold text-[#232522] dark:text-[#EAE8E1]">
            Kelola Kategori Galeri
          </h3>
          <p className="mt-0.5 text-xs text-[#5C5F58] dark:text-[#A5A9A0]">
            Atur filter kategori yang tampil di Galeri Tamu, Kamera HP, Poster QR, dan Analitik.
          </p>
        </div>
        <Tag className="h-5 w-5 shrink-0 text-[#2F5E4E] dark:text-emerald-400" aria-hidden="true" />
      </div>

      {error && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
          {error}
        </p>
      )}
      {feedback && (
        <p
          data-testid="category-manager-feedback"
          className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          {feedback}
        </p>
      )}

      {/* Add New Category Form */}
      <form onSubmit={handleAddCategory} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
        <label htmlFor="new-category-input" className="sr-only">
          Nama kategori galeri baru
        </label>
        <input
          id="new-category-input"
          type="text"
          required
          minLength={2}
          maxLength={32}
          value={newCategoryName}
          onChange={(e) => setNewCategoryName(e.target.value)}
          placeholder="Contoh: Photo Booth atau Prewedding"
          className="min-h-[44px] flex-1 rounded-xl border border-[#D6D3CA] bg-white px-3.5 py-2 text-sm text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1]"
        />
        <button
          type="submit"
          disabled={submitting}
          data-testid="add-category-btn"
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#2F5E4E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#254A3E] disabled:opacity-50 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Tambah Kategori</span>
        </button>
      </form>

      {/* Category Registry */}
      <div
        data-testid="admin-categories-list"
        className="mt-5 divide-y divide-[#E2DFD7] border-y border-[#E2DFD7] dark:divide-[#2B332F] dark:border-[#2B332F]"
      >
        {categories.map((cat) => {
          const count = photos.filter((p) => p.category === cat).length;
          const isEditing = editingCategory === cat;

          return (
            <div
              key={cat}
              data-testid="admin-category-row"
              className="flex items-center justify-between gap-3 py-3"
            >
              {isEditing ? (
                <div className="flex flex-1 items-center gap-2">
                  <input
                    type="text"
                    value={editingValue}
                    onChange={(e) => setEditingValue(e.target.value)}
                    aria-label={`Ubah nama kategori ${cat}`}
                    maxLength={32}
                    className="min-h-[38px] flex-1 rounded-lg border border-[#2F5E4E] bg-white px-3 py-1.5 text-sm text-[#232522] focus:outline-none dark:bg-[#121715] dark:text-[#EAE8E1]"
                  />
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleSaveRename(cat)}
                    aria-label={`Simpan nama baru untuk ${cat}`}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-[#2F5E4E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#254A3E]"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Simpan</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingCategory(null)}
                    aria-label={`Batal ubah ${cat}`}
                    className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-[#D6D3CA] text-[#5C5F58] hover:bg-[#F5F3EE] dark:border-[#343E39] dark:text-[#A5A9A0]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#232522] dark:text-[#EAE8E1]">
                      {cat}
                    </p>
                    <p className="font-mono-tabular text-[11px] text-[#5C5F58] dark:text-[#A5A9A0]">
                      {count} foto tersimpan
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleStartEdit(cat)}
                      aria-label={`Ubah kategori ${cat}`}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#D6D3CA] bg-white px-2.5 py-1 text-xs font-medium text-[#232522] hover:bg-[#F5F3EE] dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1]"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Ubah</span>
                    </button>

                    <button
                      type="button"
                      disabled={submitting || categories.length <= 1}
                      onClick={() => handleDeleteCategory(cat)}
                      aria-label={`Hapus kategori ${cat}`}
                      title={
                        categories.length <= 1
                          ? 'Minimal harus ada 1 kategori'
                          : `Hapus kategori ${cat}`
                      }
                      className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[#5C5F58] hover:bg-red-50 hover:text-red-600 disabled:opacity-35 dark:text-[#A5A9A0] dark:hover:bg-red-950/40 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
