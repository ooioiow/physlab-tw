import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Compass,
  Filter,
  Flame,
  Lock,
  Play,
  Search,
  Sparkles,
  Star,
  Unlock,
  CheckCircle2,
} from 'lucide-react';
import { CHAPTERS, DOMAIN_META, SEMESTER_META } from '../data/curriculum';
import { useProgress } from '../store/progressStore';
import type { ChapterDef, ChapterId, DomainId, SemesterId } from '../types/physics';
import { sound } from '../utils/sound';

// Custom crisp vector mini-illustration per physics lab
const LabThumbnail: React.FC<{ id: ChapterId; color: string }> = ({ id, color }) => {
  switch (id) {
    case 'density':
      return (
        <svg viewBox="0 0 120 72" className="w-full h-full">
          <rect x="24" y="14" width="34" height="48" rx="6" fill="none" stroke={color} strokeWidth="2.5" />
          <rect x="26" y="34" width="30" height="26" rx="4" fill={color} opacity="0.22" />
          <circle cx="41" cy="46" r="7" fill={color} />
          <line x1="70" y1="54" x2="106" y2="16" stroke={color} strokeWidth="2.5" strokeDasharray="4 3" />
          <circle cx="88" cy="35" r="4" fill={color} />
          <line x1="68" y1="56" x2="108" y2="56" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1.5" />
          <line x1="70" y1="14" x2="70" y2="58" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1.5" />
        </svg>
      );
    case 'waves':
      return (
        <svg viewBox="0 0 120 72" className="w-full h-full">
          <line x1="10" y1="36" x2="110" y2="36" stroke="currentColor" strokeOpacity="0.2" strokeDasharray="3 3" />
          <path
            d="M 10 36 Q 22 10, 35 36 T 60 36 T 85 36 T 110 36"
            fill="none"
            stroke={color}
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx="35" cy="36" r="4" fill="#F43F5E" />
          <circle cx="60" cy="36" r="4" fill={color} />
          <circle cx="85" cy="36" r="4" fill={color} />
        </svg>
      );
    case 'optics':
      return (
        <svg viewBox="0 0 120 72" className="w-full h-full">
          <line x1="10" y1="36" x2="110" y2="36" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.5" />
          <ellipse cx="60" cy="36" rx="7" ry="26" fill={color} fillOpacity="0.2" stroke={color} strokeWidth="2.5" />
          <line x1="24" y1="36" x2="24" y2="18" stroke="#F59E0B" strokeWidth="3" />
          <polyline points="24,18 60,18 96,52" fill="none" stroke="#F59E0B" strokeWidth="2" />
          <line x1="24" y1="18" x2="96" y2="52" stroke={color} strokeWidth="2" strokeDasharray="3 2" />
          <line x1="96" y1="36" x2="96" y2="52" stroke="#10B981" strokeWidth="3" />
        </svg>
      );
    case 'heat':
      return (
        <svg viewBox="0 0 120 72" className="w-full h-full">
          <rect x="20" y="16" width="26" height="36" rx="4" fill={color} fillOpacity="0.18" stroke={color} strokeWidth="2.5" />
          <path d="M 33 64 Q 26 56, 33 50 Q 40 56, 33 64" fill="#F97316" />
          <polyline
            points="58,56 72,40 84,40 98,22 110,22"
            fill="none"
            stroke={color}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'force-friction':
      return (
        <svg viewBox="0 0 120 72" className="w-full h-full">
          <line x1="12" y1="54" x2="108" y2="54" stroke="currentColor" strokeOpacity="0.3" strokeWidth="2.5" />
          <rect x="40" y="28" width="34" height="26" rx="4" fill={color} fillOpacity="0.25" stroke={color} strokeWidth="2.5" />
          <line x1="74" y1="41" x2="104" y2="41" stroke="#10B981" strokeWidth="3" />
          <polygon points="106,41 98,36 98,46" fill="#10B981" />
          <line x1="40" y1="48" x2="16" y2="48" stroke="#F43F5E" strokeWidth="3" />
          <polygon points="14,48 22,43 22,53" fill="#F43F5E" />
        </svg>
      );
    case 'pressure-buoyancy':
      return (
        <svg viewBox="0 0 120 72" className="w-full h-full">
          <rect x="18" y="24" width="84" height="40" rx="8" fill="#06B6D4" fillOpacity="0.18" stroke="#06B6D4" strokeWidth="2" />
          <ellipse cx="60" cy="44" rx="22" ry="11" fill={color} fillOpacity="0.85" />
          <rect x="54" y="28" width="12" height="8" rx="2" fill={color} />
          <line x1="60" y1="30" x2="60" y2="12" stroke="#10B981" strokeWidth="2.5" />
          <polygon points="60,8 55,16 65,16" fill="#10B981" />
        </svg>
      );
    case 'kinematics':
      return (
        <svg viewBox="0 0 120 72" className="w-full h-full">
          <polygon points="18,54 58,18 96,54" fill={color} fillOpacity="0.22" />
          <polyline points="18,54 58,18 96,54" fill="none" stroke={color} strokeWidth="3" strokeLinejoin="round" />
          <line x1="14" y1="54" x2="108" y2="54" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2" />
          <line x1="18" y1="12" x2="18" y2="58" stroke="currentColor" strokeOpacity="0.35" strokeWidth="2" />
        </svg>
      );
    case 'newton':
      return (
        <svg viewBox="0 0 120 72" className="w-full h-full">
          <circle cx="52" cy="38" r="22" fill="none" stroke={color} strokeWidth="2" strokeDasharray="4 4" />
          <circle cx="52" cy="38" r="4" fill={color} />
          <circle cx="52" cy="60" r="6" fill={color} />
          <line x1="58" y1="60" x2="102" y2="60" stroke="#10B981" strokeWidth="3" />
          <polygon points="106,60 97,55 97,65" fill="#10B981" />
        </svg>
      );
    case 'work-energy':
      return (
        <svg viewBox="0 0 120 72" className="w-full h-full">
          <path d="M 12 18 Q 42 66, 68 42 T 108 26" fill="none" stroke={color} strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="34" cy="40" r="6" fill="#06B6D4" />
          <rect x="86" y="44" width="8" height="20" rx="2" fill="#10B981" />
          <rect x="98" y="34" width="8" height="30" rx="2" fill={color} />
        </svg>
      );
    case 'circuits':
      return (
        <svg viewBox="0 0 120 72" className="w-full h-full">
          <rect x="22" y="16" width="76" height="40" rx="8" fill="none" stroke={color} strokeWidth="2.5" />
          <circle cx="60" cy="16" r="9" fill="#FDE047" stroke="#EAB308" strokeWidth="2" />
          <circle cx="40" cy="56" r="3" fill="#06B6D4" />
          <circle cx="60" cy="56" r="3" fill="#06B6D4" />
          <circle cx="80" cy="56" r="3" fill="#06B6D4" />
        </svg>
      );
    case 'power-home':
      return (
        <svg viewBox="0 0 120 72" className="w-full h-full">
          <circle cx="40" cy="36" r="14" fill="#FDE047" fillOpacity="0.9" stroke="#F59E0B" strokeWidth="2.5" />
          <circle cx="82" cy="36" r="10" fill="#FDE047" fillOpacity="0.35" stroke={color} strokeWidth="2" />
          <path d="M 60 12 L 54 26 L 62 26 L 56 40" fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'electromagnetism':
      return (
        <svg viewBox="0 0 120 72" className="w-full h-full">
          <rect x="14" y="28" width="22" height="16" rx="3" fill="#EF4444" />
          <rect x="36" y="28" width="22" height="16" rx="3" fill="#3B82F6" />
          <path d="M 70 20 C 78 20, 78 52, 70 52 M 82 20 C 90 20, 90 52, 82 52 M 94 20 C 102 20, 102 52, 94 52" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
  }
};

interface WorldMapProps {
  onSelectChapter: (id: ChapterId) => void;
}

export const WorldMap: React.FC<WorldMapProps> = ({ onSelectChapter }) => {
  const { progress, totalStars, maxStars, rank, nextRank, isSandboxUnlocked } = useProgress();
  const [viewMode, setViewMode] = useState<'grade' | 'domain'>('grade');
  const [selectedSemester, setSelectedSemester] = useState<SemesterId | 'ALL'>('ALL');
  const [selectedDomain, setSelectedDomain] = useState<DomainId | 'ALL'>('ALL');
  const [query, setQuery] = useState('');

  const filteredChapters = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CHAPTERS.filter((ch) => {
      if (viewMode === 'grade' && selectedSemester !== 'ALL' && ch.semester !== selectedSemester) return false;
      if (viewMode === 'domain' && selectedDomain !== 'ALL' && ch.domain !== selectedDomain) return false;
      if (!q) return true;
      return (
        ch.title.toLowerCase().includes(q) ||
        ch.shortTitle.toLowerCase().includes(q) ||
        ch.summary.toLowerCase().includes(q) ||
        ch.examTags.some((t) => t.toLowerCase().includes(q)) ||
        ch.semesterLabel.includes(q)
      );
    });
  }, [viewMode, selectedSemester, selectedDomain, query]);

  // Recommend next incomplete chapter for quick-continue button
  const recommendedChapter = useMemo(() => {
    return CHAPTERS.find((ch) => progress.chapters[ch.id].completedMissions.length < 3) ?? CHAPTERS[0];
  }, [progress]);

  const progressPct = Math.round((totalStars / maxStars) * 100);

  const renderCard = (ch: ChapterDef) => {
    const cp = progress.chapters[ch.id];
    const doneCount = cp.completedMissions.length;
    const sandboxOpen = isSandboxUnlocked(ch.id);
    const domain = DOMAIN_META[ch.domain];

    return (
      <button
        key={ch.id}
        type="button"
        onClick={() => {
          sound.playClick();
          onSelectChapter(ch.id);
        }}
        className="group text-left rounded-3xl bg-white dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800 hover:border-cyan-400 dark:hover:border-cyan-500 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-200 overflow-hidden flex flex-col cursor-pointer"
      >
        {/* Top Thumbnail Header */}
        <div
          className="h-28 px-4 pt-3 pb-2 relative border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between overflow-hidden"
          style={{
            background: `linear-gradient(135deg, ${domain.color}16 0%, transparent 75%)`,
          }}
        >
          <div className="absolute top-3 left-3 flex items-center gap-1.5 z-10">
            <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-white/90 dark:bg-slate-900/90 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 shadow-xs">
              {ch.semesterLabel} · CH {String(ch.number).padStart(2, '0')}
            </span>
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${domain.badgeClass}`}>{domain.label}</span>
          </div>

          <div className="w-32 h-20 ml-auto mt-5 group-hover:scale-105 transition-transform duration-300">
            <LabThumbnail id={ch.id} color={domain.color} />
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-extrabold text-base sm:text-lg text-slate-900 dark:text-white group-hover:text-cyan-600 dark:group-hover:text-cyan-400 transition-colors">
                {ch.title}
              </h3>
              <span
                className="inline-flex items-center gap-0.5 text-[11px] font-bold text-amber-600 dark:text-amber-400 shrink-0 mt-1"
                title="會考高頻程度"
              >
                <Flame className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                會考必考
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed line-clamp-2">
              {ch.summary}
            </p>
            <div className="flex flex-wrap gap-1.5 mt-3">
              {ch.examTags.map((tag) => (
                <span
                  key={tag}
                  className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                >
                  #{tag}
                </span>
              ))}
            </div>
          </div>

          {/* Footer Status */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {[1, 2, 3].map((m) => {
                const cleared = cp.completedMissions.includes(m);
                return (
                  <Star
                    key={m}
                    className={`w-4 h-4 ${
                      cleared ? 'text-amber-400 fill-amber-400' : 'text-slate-200 dark:text-slate-700'
                    }`}
                  />
                );
              })}
              <span className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400 ml-1">
                {doneCount}/3 關
              </span>
            </div>

            {sandboxOpen ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
                <Unlock className="w-3 h-3" />
                沙盒已解鎖
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                <Lock className="w-3 h-3" />
                破 3 關解鎖沙盒
              </span>
            )}
          </div>
        </div>
      </button>
    );
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
      {/* Hero Banner */}
      <section className="relative rounded-3xl overflow-hidden border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm lab-grid-bg">
        <div className="absolute -right-20 -top-20 w-72 h-72 rounded-full bg-cyan-400/15 blur-3xl pointer-events-none" />
        <div className="absolute -left-16 -bottom-24 w-72 h-72 rounded-full bg-violet-500/10 blur-3xl pointer-events-none" />

        <div className="relative p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-50 dark:bg-cyan-950/60 border border-cyan-200 dark:border-cyan-800 text-cyan-700 dark:text-cyan-300 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              台灣 108 課綱完整 12 大會考物理主題 · 36 道闖關實驗 ＋ 自由沙盒
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
              把抽象物理變成<span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-500 via-blue-600 to-violet-600">親手玩出來的動畫實驗室</span>
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              從八上密度透鏡到九下電磁感應，全 12 個實驗室自由挑選！完成每單元 3 道漸進解謎任務，即可解鎖「自由沙盒與會考經典情境一鍵切換」，看懂受力、光路與圖表變化！
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  onSelectChapter(recommendedChapter.id);
                }}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 dark:bg-cyan-500 dark:hover:bg-cyan-400 text-white dark:text-slate-950 font-extrabold text-sm shadow-lg shadow-slate-900/15 dark:shadow-cyan-500/20 transition-all cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                {totalStars === 0 ? `從第 1 站「${recommendedChapter.shortTitle}」開始` : `繼續挑戰：${recommendedChapter.shortTitle}`}
              </button>
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                免登入 · 自動存檔 · 支援電腦與 iPad 觸控拖曳
              </div>
            </div>
          </div>

          {/* Right Progress Card */}
          <div className="w-full lg:w-80 rounded-2xl bg-slate-50/90 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-5 space-y-3 shrink-0">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="text-3xl">{rank.emoji}</span>
                <div>
                  <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">實驗室通行證</div>
                  <div className="font-extrabold text-base text-slate-900 dark:text-white">{rank.title}</div>
                </div>
              </div>
              <div className="text-right font-mono font-extrabold text-lg text-amber-500">{progressPct}%</div>
            </div>

            <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-500 via-blue-500 to-violet-500 transition-all duration-500"
                style={{ width: `${Math.max(4, progressPct)}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium">
              <span>已收集 {totalStars} / {maxStars} ★</span>
              <span>{nextRank ? `距下一階還差 ${nextRank.minStars - totalStars} ★` : '已制霸全島！'}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Dual Mode Switcher & Search */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="inline-flex p-1.5 rounded-2xl bg-slate-200/70 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 self-start">
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              setViewMode('grade');
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer ${
              viewMode === 'grade'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <BookOpen className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            依年級分區（八上～九下）
          </button>
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              setViewMode('domain');
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer ${
              viewMode === 'domain'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Compass className="w-4 h-4 text-violet-600 dark:text-violet-400" />
            依會考考點＆物理領域
          </button>
        </div>

        {/* Search input */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜尋：透鏡、浮力、v-t圖、歐姆定律..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
        </div>
      </section>

      {/* Sub-filter Pills */}
      <section className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 dark:text-slate-400 mr-1">
          <Filter className="w-3.5 h-3.5" />
          快速篩選：
        </span>
        {viewMode === 'grade' ? (
          <>
            {(['ALL', '8A', '8B', '9A', '9B'] as const).map((sem) => (
              <button
                key={sem}
                type="button"
                onClick={() => {
                  sound.playClick();
                  setSelectedSemester(sem);
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                  selectedSemester === sem
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-cyan-500 dark:text-slate-950 dark:border-cyan-400'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-400'
                }`}
              >
                {sem === 'ALL' ? '全部 4 冊 (12 單元)' : SEMESTER_META[sem].badge}
              </button>
            ))}
          </>
        ) : (
          <>
            {(['ALL', 'mechanics', 'waves-optics', 'heat', 'electromagnetism'] as const).map((dom) => (
              <button
                key={dom}
                type="button"
                onClick={() => {
                  sound.playClick();
                  setSelectedDomain(dom);
                }}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                  selectedDomain === dom
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-cyan-500 dark:text-slate-950 dark:border-cyan-400'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-400'
                }`}
              >
                {dom === 'ALL' ? '全部四大領域' : DOMAIN_META[dom].label}
              </button>
            ))}
          </>
        )}
      </section>

      {/* Grouped World Map Grid */}
      {filteredChapters.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 p-12 text-center space-y-2">
          <div className="text-3xl">🔍</div>
          <div className="font-bold text-slate-700 dark:text-slate-200">找不到符合「{query}」的物理實驗室</div>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSelectedSemester('ALL');
              setSelectedDomain('ALL');
            }}
            className="text-sm font-bold text-cyan-600 dark:text-cyan-400 hover:underline cursor-pointer"
          >
            清除篩選條件
          </button>
        </div>
      ) : viewMode === 'grade' && !query && selectedSemester === 'ALL' ? (
        <div className="space-y-10">
          {(['8A', '8B', '9A', '9B'] as SemesterId[]).map((sem) => {
            const list = CHAPTERS.filter((c) => c.semester === sem);
            const cleared = list.reduce((sum, c) => sum + progress.chapters[c.id].completedMissions.length, 0);
            const total = list.length * 3;
            return (
              <div key={sem} className="space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
                  <div>
                    <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-cyan-100 dark:bg-cyan-900/50 text-cyan-800 dark:text-cyan-300 text-sm">
                        {SEMESTER_META[sem].badge}
                      </span>
                      {SEMESTER_META[sem].label}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">{SEMESTER_META[sem].sub}</p>
                  </div>
                  <div className="text-xs font-mono font-bold text-slate-500 dark:text-slate-400">
                    冊別進度：{cleared} / {total} 關
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">{list.map(renderCard)}</div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">{filteredChapters.map(renderCard)}</div>
      )}
    </main>
  );
};
