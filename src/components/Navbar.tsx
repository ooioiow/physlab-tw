import React from 'react';
import { Award, Home, Moon, Settings, Star, Sun, Volume2, VolumeX, Atom } from 'lucide-react';
import { useProgress } from '../store/progressStore';

interface NavbarProps {
  inLab: boolean;
  labTitle?: string;
  onGoHome: () => void;
  onOpenBadges: () => void;
  onOpenSettings: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  inLab,
  labTitle,
  onGoHome,
  onOpenBadges,
  onOpenSettings,
}) => {
  const { progress, totalStars, maxStars, rank, unlockedBadgeIds, toggleDarkMode, toggleSound } = useProgress();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/90 bg-white/85 dark:bg-slate-950/85 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-15 flex items-center justify-between gap-2">
        {/* Left: Brand or Back */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onGoHome}
            className="flex items-center gap-2 group cursor-pointer focus:outline-none"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 via-blue-600 to-violet-600 flex items-center justify-center text-white shadow-md shadow-cyan-500/20 group-hover:scale-105 transition-transform">
              <Atom className="w-5 h-5" />
            </div>
            <div className="text-left leading-tight">
              <div className="font-extrabold text-sm sm:text-base tracking-tight text-slate-900 dark:text-white flex items-center gap-1.5">
                PhysLab <span className="text-cyan-600 dark:text-cyan-400">TW</span>
              </div>
              <div className="text-[10px] sm:text-[11px] font-medium text-slate-500 dark:text-slate-400 hidden sm:block">
                台灣國中會考物理實驗室
              </div>
            </div>
          </button>

          {inLab && (
            <>
              <span className="text-slate-300 dark:text-slate-700 mx-1">/</span>
              <button
                type="button"
                onClick={onGoHome}
                className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" />
                <span className="hidden md:inline">世界地圖</span>
              </button>
              {labTitle && (
                <span className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 truncate max-w-[140px] sm:max-w-xs">
                  {labTitle}
                </span>
              )}
            </>
          )}
        </div>

        {/* Right: Rank, Stars, Quick Toggles */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
            <span className="text-sm">{rank.emoji}</span>
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{rank.title}</span>
          </div>

          <div
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60"
            title="已獲得總星星數"
          >
            <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
            <span className="font-mono font-bold text-xs sm:text-sm text-amber-800 dark:text-amber-200 tabular-nums">
              {totalStars}/{maxStars}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenBadges}
            className="relative p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/90 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
            title="成就徽章牆"
            aria-label="成就徽章牆"
          >
            <Award className="w-4 h-4" />
            {unlockedBadgeIds.length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-violet-600 text-white text-[10px] font-bold flex items-center justify-center">
                {unlockedBadgeIds.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={toggleSound}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/90 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
            title={progress.soundEnabled ? '關閉互動音效' : '開啟互動音效'}
            aria-label="切換音效"
          >
            {progress.soundEnabled ? <Volume2 className="w-4 h-4 text-cyan-600 dark:text-cyan-400" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
          </button>

          <button
            type="button"
            onClick={toggleDarkMode}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/90 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
            title={progress.darkMode ? '切換淺色實驗手札' : '切換深色科技實驗室'}
            aria-label="切換深淺色主題"
          >
            {progress.darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/90 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
            title="設定與進度備份"
            aria-label="設定與進度備份"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
