import React, { useState } from 'react';
import {
  BellRing,
  CalendarCheck,
  CalendarPlus,
  Clock,
  Download,
  ExternalLink,
  MapPin,
  Plus,
} from 'lucide-react';
import { buildGoogleCalendarLink, type WeddingEvent } from '../utils/weddingRules';

interface ScheduleSectionProps {
  events: WeddingEvent[];
  coupleNames: string;
  pushPermission: NotificationPermission | 'unsupported';
  onEnablePush: () => void;
  onTriggerTestReminder: (event: WeddingEvent) => void;
  onEventsUpdated: () => void;
}

export const ScheduleSection: React.FC<ScheduleSectionProps> = ({
  events,
  coupleNames,
  pushPermission,
  onEnablePush,
  onTriggerTestReminder,
  onEventsUpdated,
}) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [startTime, setStartTime] = useState('2026-12-05T16:00');
  const [endTime, setEndTime] = useState('2026-12-05T17:30');
  const [reminderMinutes, setReminderMinutes] = useState(15);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formNotice, setFormNotice] = useState<string | null>(null);
  const coupleSlug =
    coupleNames
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'pernikahan';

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

  const handleAddEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormNotice(null);

    if (title.trim().length < 2) {
      setFormError('Judul kegiatan minimal 2 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          location: location.trim(),
          startTimeISO: startTime,
          endTimeISO: endTime,
          reminderMinutesBefore: reminderMinutes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menambahkan kegiatan.');
      }

      setTitle('');
      setDescription('');
      setLocation('');
      setShowAddForm(false);
      setFormNotice('Agenda baru ditambahkan dan notifikasi push langsung dikirim ke semua tamu.');
      onEventsUpdated();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan agenda.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section aria-labelledby="schedule-heading" className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 border-b border-[#E2DFD7] pb-6 lg:flex-row lg:items-end lg:justify-between dark:border-[#2B332F]">
        <div>
          <h2
            id="schedule-heading"
            className="font-display text-3xl font-semibold tracking-tight text-[#232522] dark:text-[#EAE8E1]"
          >
            Jadwal Acara &amp; Sinkronisasi Kalender
          </h2>
          <p className="mt-1 text-sm text-[#5E635C] dark:text-[#A4A99E]">
            Sinkronkan seluruh rangkaian acara ke Google Calendar atau Apple Calendar dengan pengingat push tepat waktu.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href="/api/calendar/wedding.ics"
            download={`jadwal-pernikahan-${coupleSlug}.ics`}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#2F5E4E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#254A3E] whitespace-nowrap"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Sinkron Semua ke Kalender (.ICS)</span>
          </a>

          {pushPermission !== 'granted' && pushPermission !== 'unsupported' ? (
            <button
              type="button"
              onClick={onEnablePush}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-medium text-zinc-800 hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 whitespace-nowrap"
            >
              <BellRing className="h-4 w-4 text-[#2F5E4E] dark:text-emerald-400" aria-hidden="true" />
              <span>Aktifkan Pengingat Push</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2F5E4E] dark:text-emerald-400">
              <CalendarCheck className="h-4 w-4" aria-hidden="true" />
              <span>Pengingat Tepat Waktu Aktif</span>
            </span>
          )}

          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>{showAddForm ? 'Batal' : 'Tambah Agenda'}</span>
          </button>
        </div>
      </div>

      {formNotice && (
        <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
          {formNotice}
        </p>
      )}

      {showAddForm && (
        <form
          onSubmit={handleAddEvent}
          className="mt-6 rounded-2xl border border-[#E2DFD7] bg-[#FDFCF9] p-6 dark:border-[#2B332F] dark:bg-[#191F1C]"
        >
          <h3 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
            Tambah Agenda &amp; Kirim Update ke Semua Tamu
          </h3>
          {formError && (
            <p className="mt-2 text-sm text-red-600 dark:text-red-400">{formError}</p>
          )}
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ev-title" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Nama Kegiatan
              </label>
              <input
                id="ev-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Lempar Buket Pengantin"
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div>
              <label htmlFor="ev-loc" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Lokasi
              </label>
              <input
                id="ev-loc"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Garden Terrace"
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div>
              <label htmlFor="ev-start" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Waktu Mulai
              </label>
              <input
                id="ev-start"
                type="datetime-local"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div>
              <label htmlFor="ev-end" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Waktu Selesai
              </label>
              <input
                id="ev-end"
                type="datetime-local"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="ev-desc" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Deskripsi Singkat
              </label>
              <input
                id="ev-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Detail momen atau arahan untuk tamu undangan"
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div>
              <label htmlFor="ev-reminder" className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Pengingat Sebelum Acara (Menit)
              </label>
              <input
                id="ev-reminder"
                type="number"
                min={5}
                max={120}
                value={reminderMinutes}
                onChange={(e) => setReminderMinutes(Number(e.target.value))}
                className="mt-1 w-32 rounded-lg border border-stone-300 bg-white px-3.5 py-2 font-mono-tabular text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
              />
            </div>
          </div>

          <div className="mt-5 flex justify-end gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[42px] items-center rounded-lg bg-[#2F5E4E] px-5 py-2 text-sm font-semibold text-white hover:bg-[#254A3E] disabled:opacity-50"
            >
              {submitting ? 'Menyimpan...' : 'Simpan & Kirim Notifikasi'}
            </button>
          </div>
        </form>
      )}

      {/* Timeline Cards */}
      <div className="mt-8 divide-y divide-[#E2DFD7] rounded-2xl border border-[#E2DFD7] bg-[#FDFCF9] dark:divide-[#2B332F] dark:border-[#2B332F] dark:bg-[#191F1C]">
        {events.map((ev, index) => {
          const gcalUrl = buildGoogleCalendarLink(ev, coupleNames);
          return (
            <div
              key={ev.id}
              data-testid="schedule-event-row"
              className="flex flex-col justify-between gap-4 p-6 md:flex-row md:items-center"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                  <span className="font-mono-tabular font-semibold text-zinc-700 dark:text-zinc-300">
                    {String(index + 1).padStart(2, '0')}.
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono-tabular">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    {formatTimeRange(ev.startTimeISO, ev.endTimeISO)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    {ev.location}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Pengingat {ev.reminderMinutesBefore} mnt sebelumnya</span>
                </div>

                <h3 className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">{ev.title}</h3>
                <p className="text-sm text-zinc-600 dark:text-zinc-300">{ev.description}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href={gcalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-stone-300 bg-stone-50 px-3.5 py-2 text-xs font-medium text-zinc-800 hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap"
                >
                  <CalendarPlus className="h-3.5 w-3.5 text-[#2F5E4E] dark:text-emerald-400" aria-hidden="true" />
                  <span>Google Calendar</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>

                <button
                  type="button"
                  onClick={() => onTriggerTestReminder(ev)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap"
                >
                  <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Kirim Pengingat</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
