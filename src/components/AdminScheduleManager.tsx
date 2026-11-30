import React, { useState } from 'react';
import {
  BellRing,
  Calendar,
  Clock,
  Download,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { WeddingEvent, WeddingSettings } from '../utils/weddingRules';

interface AdminScheduleManagerProps {
  events: WeddingEvent[];
  settings: WeddingSettings;
  onScheduleUpdated: () => void;
}

export const AdminScheduleManager: React.FC<AdminScheduleManagerProps> = ({
  events,
  settings,
  onScheduleUpdated,
}) => {
  const defaultDatePrefix = settings.eventDateISO || '2026-12-05';
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [startTimeISO, setStartTimeISO] = useState(`${defaultDatePrefix}T15:30`);
  const [endTimeISO, setEndTimeISO] = useState(`${defaultDatePrefix}T17:00`);
  const [description, setDescription] = useState('');
  const [reminderMinutesBefore, setReminderMinutesBefore] = useState(15);

  const [submitting, setSubmitting] = useState(false);
  const [sendingReminderId, setSendingReminderId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setLocation('');
    setStartTimeISO(`${defaultDatePrefix}T15:30`);
    setEndTimeISO(`${defaultDatePrefix}T17:00`);
    setDescription('');
    setReminderMinutesBefore(15);
  };

  const toDatetimeLocal = (iso: string) => {
    if (!iso) return `${defaultDatePrefix}T09:00`;
    return iso.slice(0, 16);
  };

  const handleStartEdit = (ev: WeddingEvent) => {
    setEditingId(ev.id);
    setTitle(ev.title);
    setLocation(ev.location);
    setStartTimeISO(toDatetimeLocal(ev.startTimeISO));
    setEndTimeISO(toDatetimeLocal(ev.endTimeISO));
    setDescription(ev.description);
    setReminderMinutesBefore(ev.reminderMinutesBefore || 15);
    setError(null);
    setFeedback(null);
  };

  const handleSubmitEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setFeedback(null);

    try {
      const payload = {
        title: title.trim(),
        location: location.trim() || settings.venue,
        startTimeISO,
        endTimeISO,
        description: description.trim(),
        reminderMinutesBefore: Number(reminderMinutesBefore) || 15,
      };

      const url = editingId ? `/api/events/${encodeURIComponent(editingId)}` : '/api/events';
      const method = editingId ? 'PATCH' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan jadwal acara.');
      }

      const savedTitle = data.event?.title || payload.title;
      setFeedback(
        editingId
          ? `Jadwal "${savedTitle}" berhasil diperbarui.`
          : `Agenda "${savedTitle}" ditambahkan dan notifikasi push disiarkan ke tamu.`
      );
      resetForm();
      onScheduleUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan jadwal.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteEvent = async (ev: WeddingEvent) => {
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/events/${encodeURIComponent(ev.id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Gagal menghapus agenda.');
      }
      if (editingId === ev.id) resetForm();
      setFeedback(`Agenda "${ev.title}" berhasil dihapus.`);
      onScheduleUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus agenda.');
    }
  };

  const handleSendReminder = async (ev: WeddingEvent) => {
    setSendingReminderId(ev.id);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/events/${encodeURIComponent(ev.id)}/remind`, {
        method: 'POST',
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Gagal mengirim pengingat acara.');
      }
      setFeedback(`Pengingat push untuk "${ev.title}" berhasil dikirim ke semua perangkat.`);
      onScheduleUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim pengingat.');
    } finally {
      setSendingReminderId(null);
    }
  };

  const formatTimeRange = (startISO: string, endISO: string) => {
    const start = new Date(startISO);
    const end = new Date(endISO);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return `${startISO} – ${endISO}`;
    }
    const fmt = (d: Date) =>
      d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    return `${fmt(start)} – ${fmt(end)} WIB`;
  };

  const coupleSlug =
    settings.coupleNames
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'pernikahan';

  return (
    <div
      id="admin-schedule-manager"
      data-testid="admin-schedule-manager"
      className="rounded-2xl border border-[#E2DFD7] bg-[#FDFCF9] p-5 sm:p-6 dark:border-[#2B332F] dark:bg-[#191F1C]"
    >
      <div className="flex flex-col gap-3 border-b border-[#E2DFD7] pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-[#2B332F]">
        <div>
          <h3 className="text-lg font-semibold text-[#232522] dark:text-[#EAE8E1]">
            Pengaturan Jadwal Acara &amp; Pengingat
          </h3>
          <p className="mt-0.5 text-xs text-[#5C5F58] dark:text-[#A5A9A0]">
            Kelola rangkaian acara pernikahan untuk pengingat push otomatis &amp; sinkronisasi kalender (.ICS).
          </p>
        </div>

        <a
          href="/api/calendar/wedding.ics"
          download={`jadwal-pernikahan-${coupleSlug}.ics`}
          className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-[#D6D3CA] bg-white px-3 py-1.5 text-xs font-medium text-[#232522] hover:bg-[#F5F3EE] dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1] whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5 text-[#2F5E4E] dark:text-emerald-400" aria-hidden="true" />
          <span>Unduh Kalender (.ICS)</span>
        </a>
      </div>

      {error && (
        <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200">
          {error}
        </p>
      )}
      {feedback && (
        <p
          data-testid="schedule-manager-feedback"
          className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          {feedback}
        </p>
      )}

      {/* Add / Edit Event Form */}
      <form
        onSubmit={handleSubmitEvent}
        data-testid="admin-schedule-form"
        className="mt-4 rounded-xl border border-[#E2DFD7] bg-[#F5F3EE] p-4 dark:border-[#2B332F] dark:bg-[#141917]"
      >
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[#232522] dark:text-[#EAE8E1]">
            <Calendar className="h-4 w-4 text-[#2F5E4E] dark:text-emerald-400" aria-hidden="true" />
            <span>{editingId ? 'Ubah Agenda Acara' : 'Tambah Agenda Acara Baru'}</span>
          </p>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#5C5F58] hover:text-[#232522] dark:text-[#A5A9A0]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Batal Edit</span>
            </button>
          )}
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="admin-ev-title"
              className="block text-[11px] font-medium text-[#3F423D] dark:text-[#C9CBC3]"
            >
              Nama Kegiatan
            </label>
            <input
              id="admin-ev-title"
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Lempar Buket Pengantin"
              className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D6D3CA] bg-white px-3 py-1.5 text-sm text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#343E39] dark:bg-[#191F1C] dark:text-[#EAE8E1]"
            />
          </div>

          <div>
            <label
              htmlFor="admin-ev-location"
              className="block text-[11px] font-medium text-[#3F423D] dark:text-[#C9CBC3]"
            >
              Lokasi Sesi
            </label>
            <input
              id="admin-ev-location"
              type="text"
              maxLength={120}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder={settings.venue}
              className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D6D3CA] bg-white px-3 py-1.5 text-sm text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#343E39] dark:bg-[#191F1C] dark:text-[#EAE8E1]"
            />
          </div>

          <div>
            <label
              htmlFor="admin-ev-start"
              className="block text-[11px] font-medium text-[#3F423D] dark:text-[#C9CBC3]"
            >
              Waktu Mulai
            </label>
            <input
              id="admin-ev-start"
              type="datetime-local"
              required
              value={startTimeISO}
              onChange={(e) => setStartTimeISO(e.target.value)}
              className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D6D3CA] bg-white px-3 py-1.5 font-mono-tabular text-xs text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#343E39] dark:bg-[#191F1C] dark:text-[#EAE8E1]"
            />
          </div>

          <div>
            <label
              htmlFor="admin-ev-end"
              className="block text-[11px] font-medium text-[#3F423D] dark:text-[#C9CBC3]"
            >
              Waktu Selesai
            </label>
            <input
              id="admin-ev-end"
              type="datetime-local"
              required
              value={endTimeISO}
              onChange={(e) => setEndTimeISO(e.target.value)}
              className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D6D3CA] bg-white px-3 py-1.5 font-mono-tabular text-xs text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#343E39] dark:bg-[#191F1C] dark:text-[#EAE8E1]"
            />
          </div>

          <div>
            <label
              htmlFor="admin-ev-desc"
              className="block text-[11px] font-medium text-[#3F423D] dark:text-[#C9CBC3]"
            >
              Keterangan Singkat
            </label>
            <input
              id="admin-ev-desc"
              type="text"
              maxLength={240}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Arahan untuk tamu undangan"
              className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D6D3CA] bg-white px-3 py-1.5 text-sm text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#343E39] dark:bg-[#191F1C] dark:text-[#EAE8E1]"
            />
          </div>

          <div>
            <label
              htmlFor="admin-ev-reminder"
              className="block text-[11px] font-medium text-[#3F423D] dark:text-[#C9CBC3]"
            >
              Pengingat Otomatis (Menit Sebelum)
            </label>
            <input
              id="admin-ev-reminder"
              type="number"
              min={5}
              max={120}
              value={reminderMinutesBefore}
              onChange={(e) => setReminderMinutesBefore(Number(e.target.value))}
              className="mt-1 min-h-[40px] w-full rounded-lg border border-[#D6D3CA] bg-white px-3 py-1.5 font-mono-tabular text-sm text-[#232522] focus:border-[#2F5E4E] focus:outline-none dark:border-[#343E39] dark:bg-[#191F1C] dark:text-[#EAE8E1]"
            />
          </div>
        </div>

        <div className="mt-3 flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            data-testid="save-event-btn"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#2F5E4E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#254A3E] disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {submitting
                ? 'Menyimpan...'
                : editingId
                ? 'Simpan Perubahan Jadwal'
                : 'Tambah Jadwal Acara'}
            </span>
          </button>
        </div>
      </form>

      {/* Schedule Event List */}
      <div
        data-testid="admin-schedule-list"
        className="mt-5 divide-y divide-[#E2DFD7] border-y border-[#E2DFD7] dark:divide-[#2B332F] dark:border-[#2B332F]"
      >
        {events.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#5C5F58] dark:text-[#A5A9A0]">
            Belum ada agenda acara terjadwal. Tambahkan jadwal di atas.
          </p>
        ) : (
          events.map((ev, idx) => (
            <div
              key={ev.id}
              data-testid="admin-schedule-row"
              className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#5C5F58] dark:text-[#A5A9A0]">
                  <span className="font-mono-tabular font-semibold text-[#232522] dark:text-[#EAE8E1]">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono-tabular">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    {formatTimeRange(ev.startTimeISO, ev.endTimeISO)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" aria-hidden="true" />
                    {ev.location}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Pengingat {ev.reminderMinutesBefore} mnt</span>
                </div>
                <p className="text-sm font-semibold text-[#232522] dark:text-[#EAE8E1]">
                  {ev.title}
                </p>
                <p className="text-xs text-[#5C5F58] dark:text-[#A5A9A0]">{ev.description}</p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleStartEdit(ev)}
                  aria-label={`Ubah jadwal ${ev.title}`}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#D6D3CA] bg-white px-2.5 py-1 text-xs font-medium text-[#232522] hover:bg-[#F5F3EE] dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1]"
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ubah</span>
                </button>

                <button
                  type="button"
                  disabled={sendingReminderId === ev.id}
                  onClick={() => handleSendReminder(ev)}
                  aria-label={`Kirim pengingat untuk ${ev.title}`}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[#D6D3CA] bg-white px-2.5 py-1 text-xs font-medium text-[#232522] hover:bg-[#F5F3EE] disabled:opacity-50 dark:border-[#343E39] dark:bg-[#121715] dark:text-[#EAE8E1]"
                >
                  <BellRing className="h-3.5 w-3.5 text-[#2F5E4E] dark:text-emerald-400" aria-hidden="true" />
                  <span>{sendingReminderId === ev.id ? 'Mengirim...' : 'Ingatkan'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDeleteEvent(ev)}
                  aria-label={`Hapus jadwal ${ev.title}`}
                  className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[#5C5F58] hover:bg-red-50 hover:text-red-600 dark:text-[#A5A9A0] dark:hover:bg-red-950/40 dark:hover:text-red-400"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
