import React from 'react';
import { AlertTriangle, Bell, CalendarClock, CheckCircle2, HardDrive, X } from 'lucide-react';
import type { PushNotificationItem } from '../utils/weddingRules';

interface NotificationsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: PushNotificationItem[];
  pushPermission: NotificationPermission | 'unsupported';
  onEnablePush: () => void;
}

export const NotificationsDrawer: React.FC<NotificationsDrawerProps> = ({
  isOpen,
  onClose,
  notifications,
  pushPermission,
  onEnablePush,
}) => {
  if (!isOpen) return null;

  const formatTime = (iso: string) => {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return '';
    return dt.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pusat notifikasi dan pengingat acara"
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-[#E2DFD7] bg-[#FDFCF9] dark:border-[#2B332F] dark:bg-[#191F1C]">
        <div className="flex items-center justify-between border-b border-[#E2DFD7] px-6 py-4 dark:border-[#2B332F]">
          <div>
            <h2 className="text-base font-semibold text-[#232522] dark:text-[#EAE8E1]">
              Notifikasi &amp; Pembaruan Acara
            </h2>
            <p className="text-xs text-[#5C5F58] dark:text-[#A5A9A0]">
              Sinkronisasi push real-time lintas perangkat
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel notifikasi"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#D6D3CA] text-[#5C5F58] hover:bg-[#F5F3EE] dark:border-[#343E39] dark:text-[#C9CBC3] dark:hover:bg-[#141917]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {pushPermission !== 'granted' && pushPermission !== 'unsupported' && (
          <div className="border-b border-[#E2DFD7] bg-[#F5F3EE] px-6 py-3 dark:border-[#2B332F] dark:bg-[#141917]">
            <p className="text-xs text-[#3F423D] dark:text-[#C9CBC3]">
              Aktifkan notifikasi peramban agar pengingat kegiatan dan update acara muncul tepat waktu.
            </p>
            <button
              type="button"
              onClick={onEnablePush}
              className="mt-2 inline-flex min-h-[40px] items-center rounded-xl bg-[#2F5E4E] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#254A3E]"
            >
              Izinkan Notifikasi Push
            </button>
          </div>
        )}

        <div className="flex-1 divide-y divide-[#E2DFD7] overflow-y-auto dark:divide-[#2B332F]">
          {notifications.map((n) => (
            <div key={n.id} className="flex items-start gap-3 px-6 py-4">
              <div className="mt-0.5 shrink-0">
                {n.type === 'quota_warning' ? (
                  <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
                ) : n.type === 'guest_upload' ? (
                  <CheckCircle2 className="h-4 w-4 text-[#2F5E4E] dark:text-emerald-400" aria-hidden="true" />
                ) : n.type === 'event_reminder' ? (
                  <CalendarClock className="h-4 w-4 text-[#2F5E4E] dark:text-emerald-400" aria-hidden="true" />
                ) : n.type === 'drive_sync' ? (
                  <HardDrive className="h-4 w-4 text-[#2F5E4E] dark:text-emerald-400" aria-hidden="true" />
                ) : (
                  <Bell className="h-4 w-4 text-[#5C5F58] dark:text-[#A5A9A0]" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{n.title}</p>
                  <span className="font-mono-tabular text-[11px] text-zinc-400 shrink-0">
                    {formatTime(n.createdAt)}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {n.message}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
