import React from 'react';
import { Camera, Images, LayoutDashboard } from 'lucide-react';

export type ActiveTab = 'gallery' | 'admin';

interface TopBarProps {
  coupleNames: string;
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenCamera: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  coupleNames,
  activeTab,
  onSelectTab,
  onOpenCamera,
}) => {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-[#E2DFD7] bg-[#F5F3EE]/92 backdrop-blur-md dark:border-[#2B332F] dark:bg-[#111513]/92">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:gap-8 sm:px-6 sm:py-3.5 lg:px-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('gallery')}
            className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#232522] dark:text-[#EAE8E1] truncate max-w-[195px] sm:max-w-none whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2F5E4E]"
          >
            {coupleNames}
          </button>

          {/* Zone 2: Clean single-line text navigation links */}
          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-600 dark:text-zinc-400"
          >
            <button
              type="button"
              onClick={() => onSelectTab('gallery')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors duration-150 ${
                activeTab === 'gallery'
                  ? 'border-[#2F5E4E] text-[#232522] dark:border-emerald-400 dark:text-white'
                  : 'border-transparent hover:text-[#232522] dark:hover:text-[#EAE8E1]'
              }`}
            >
              Galeri
            </button>
            <button
              type="button"
              onClick={onOpenCamera}
              className="whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:text-[#232522] dark:hover:text-[#EAE8E1] transition-colors duration-150"
            >
              Kamera
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('admin')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors duration-150 ${
                activeTab === 'admin'
                  ? 'border-[#2F5E4E] text-[#232522] dark:border-emerald-400 dark:text-white'
                  : 'border-transparent hover:text-[#232522] dark:hover:text-[#EAE8E1]'
              }`}
            >
              Dasbor Pengelola
            </button>
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onOpenCamera}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#2F5E4E] px-4 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#254A3E] active:scale-[0.98] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2F5E4E]"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              <span>Mulai Unggah</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Tab Bar (3 destinations: Galeri, Kamera, Pengelola) */}
      <nav
        aria-label="Navigasi seluler"
        className="fixed bottom-0 left-0 right-0 z-40 grid h-16 grid-cols-3 border-t border-[#E2DFD7] bg-[#FDFCF9]/95 backdrop-blur-md md:hidden dark:border-[#2B332F] dark:bg-[#161B19]/95"
      >
        <button
          type="button"
          onClick={() => onSelectTab('gallery')}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-1 text-[11px] font-medium ${
            activeTab === 'gallery'
              ? 'text-[#2F5E4E] dark:text-emerald-400'
              : 'text-[#5C5F58] dark:text-[#A5A9A0]'
          }`}
        >
          <Images className="h-5 w-5" aria-hidden="true" />
          <span>Galeri</span>
        </button>

        <button
          type="button"
          onClick={onOpenCamera}
          className="flex min-h-[44px] flex-col items-center justify-center gap-1 text-[11px] font-medium text-[#2F5E4E] dark:text-emerald-400"
        >
          <Camera className="h-5 w-5" aria-hidden="true" />
          <span>Kamera</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('admin')}
          className={`flex min-h-[44px] flex-col items-center justify-center gap-1 text-[11px] font-medium ${
            activeTab === 'admin'
              ? 'text-[#2F5E4E] dark:text-emerald-400'
              : 'text-[#5C5F58] dark:text-[#A5A9A0]'
          }`}
        >
          <LayoutDashboard className="h-5 w-5" aria-hidden="true" />
          <span>Pengelola</span>
        </button>
      </nav>
    </>
  );
};
