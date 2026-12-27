import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  HelpCircle,
  Lightbulb,
  Lock,
  Sparkles,
  Unlock,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { DOMAIN_META } from '../data/curriculum';
import { useProgress } from '../store/progressStore';
import type { ChapterDef, LabMode, MissionDef, SimStatus } from '../types/physics';
import { sound } from '../utils/sound';
import { MissionSuccessModal, QuizModal } from './Modals';

interface LabWorkspaceProps {
  chapter: ChapterDef;
  renderSimulation: (props: {
    mode: LabMode;
    activePresetId: string | null;
    presetTrigger: number;
    isDark: boolean;
    completedMissions: number[];
    onMissionComplete: (missionId: 1 | 2 | 3) => void;
    onStatusUpdate: (status: SimStatus) => void;
  }) => React.ReactNode;
}

export const LabWorkspace: React.FC<LabWorkspaceProps> = ({ chapter, renderSimulation }) => {
  const { progress, isMissionUnlocked, isSandboxUnlocked, completeMission } = useProgress();
  const chapterProgress = progress.chapters[chapter.id];
  const sandboxOpen = isSandboxUnlocked(chapter.id);

  // Pick initial mode: first incomplete mission, or sandbox if all 3 cleared
  const getInitialMode = (): LabMode => {
    if (!chapterProgress.completedMissions.includes(1)) return 'mission-1';
    if (!chapterProgress.completedMissions.includes(2)) return 'mission-2';
    if (!chapterProgress.completedMissions.includes(3)) return 'mission-3';
    return 'sandbox';
  };

  const [mode, setMode] = useState<LabMode>(getInitialMode);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [presetTrigger, setPresetTrigger] = useState(0);
  const [status, setStatus] = useState<SimStatus>({
    progressText: '調整控制面板或拖曳畫布開始實驗！',
    progressRatio: 0,
    isGoalMet: false,
  });
  const [successModal, setSuccessModal] = useState<{
    mission: MissionDef;
    unlockedSandboxNow: boolean;
  } | null>(null);
  const [quizOpen, setQuizOpen] = useState(false);
  const [formulaOpen, setFormulaOpen] = useState(false);
  const [lockNotice, setLockNotice] = useState<string | null>(null);

  // Reset local UI when switching chapter
  useEffect(() => {
    setMode(getInitialMode());
    setHintLevel(0);
    setActivePresetId(null);
    setSuccessModal(null);
    setLockNotice(null);
    // Stop continuous wave sound if switching away from waves
    sound.stopWaveTone();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chapter.id]);

  // Reset hint when switching mode
  useEffect(() => {
    setHintLevel(0);
    setLockNotice(null);
  }, [mode]);

  const activeMission: MissionDef | null =
    mode === 'mission-1'
      ? chapter.missions[0]
      : mode === 'mission-2'
        ? chapter.missions[1]
        : mode === 'mission-3'
          ? chapter.missions[2]
          : null;

  const handleMissionComplete = useCallback(
    (missionId: 1 | 2 | 3) => {
      const target = chapter.missions[missionId - 1];
      const { unlockedSandboxNow } = completeMission(chapter.id, missionId);
      if (unlockedSandboxNow) {
        sound.playUnlock();
      } else {
        sound.playSuccess();
      }
      setSuccessModal({ mission: target, unlockedSandboxNow });
    },
    [chapter, completeMission]
  );

  const handleStatusUpdate = useCallback((next: SimStatus) => {
    setStatus((prev) =>
      prev.progressText === next.progressText &&
      Math.abs(prev.progressRatio - next.progressRatio) < 0.001 &&
      prev.isGoalMet === next.isGoalMet
        ? prev
        : next
    );
  }, []);

  const handleSelectMode = (target: LabMode) => {
    if (target === 'sandbox' && !sandboxOpen) {
      sound.playAlert();
      setLockNotice('請依序完成本單元的 關卡 1 → 2 → 3，即可解鎖「自由沙盒與會考經典情境」！');
      return;
    }
    if (target === 'mission-2' && !isMissionUnlocked(chapter.id, 2)) {
      sound.playAlert();
      setLockNotice('先通過「關卡 1」就能解鎖關卡 2 喔！');
      return;
    }
    if (target === 'mission-3' && !isMissionUnlocked(chapter.id, 3)) {
      sound.playAlert();
      setLockNotice('先通過「關卡 2」就能挑戰最終的關卡 3 喔！');
      return;
    }
    sound.playClick();
    setMode(target);
  };

  const domain = DOMAIN_META[chapter.domain];

  return (
    <main className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4">
      {/* Top Stepper & Chapter Info Bar */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 sm:p-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className={`px-2.5 py-1 rounded-full text-xs font-extrabold ${domain.badgeClass}`}>
            {chapter.semesterLabel} · {domain.label}
          </span>
          <h1 className="font-extrabold text-base sm:text-xl text-slate-900 dark:text-white">{chapter.title}</h1>
        </div>

        {/* Mode Stepper */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {([1, 2, 3] as const).map((m) => {
            const mMode = `mission-${m}` as LabMode;
            const unlocked = isMissionUnlocked(chapter.id, m);
            const done = chapterProgress.completedMissions.includes(m);
            const active = mode === mMode;

            return (
              <button
                key={m}
                type="button"
                onClick={() => handleSelectMode(mMode)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold border transition-all cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-cyan-500 dark:text-slate-950 dark:border-cyan-400 shadow-sm'
                    : done
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:border-emerald-400 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                      : unlocked
                        ? 'bg-white text-slate-700 border-slate-200 hover:border-slate-400 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
                        : 'bg-slate-100 text-slate-400 border-slate-200 dark:bg-slate-900 dark:text-slate-600 dark:border-slate-800'
                }`}
              >
                {done ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                ) : !unlocked ? (
                  <Lock className="w-3.5 h-3.5" />
                ) : null}
                關卡 {m}
              </button>
            );
          })}

          {/* Sandbox Tab */}
          <button
            type="button"
            onClick={() => handleSelectMode('sandbox')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold border transition-all cursor-pointer ${
              mode === 'sandbox'
                ? 'bg-gradient-to-r from-cyan-500 to-violet-600 text-white border-transparent shadow-md'
                : sandboxOpen
                  ? 'bg-violet-50 text-violet-700 border-violet-200 hover:border-violet-400 dark:bg-violet-950/40 dark:text-violet-300 dark:border-violet-800'
                  : 'bg-slate-100 text-slate-400 border-slate-200 dark:bg-slate-900 dark:text-slate-500 dark:border-slate-800'
            }`}
          >
            {sandboxOpen ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
            自由沙盒
          </button>

          {/* Optional CAP Quiz button */}
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              setQuizOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-bold border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300 transition-colors cursor-pointer"
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            會考仿題
            {chapterProgress.quizCompleted && (
              <span className="font-mono text-[11px] bg-amber-200/80 dark:bg-amber-900 px-1.5 rounded-md">
                {chapterProgress.quizBestScore}/3
              </span>
            )}
          </button>
        </div>
      </div>

      {lockNotice && (
        <div className="rounded-xl px-4 py-2.5 bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 text-xs sm:text-sm font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-2 animate-pop-in">
          <Lock className="w-4 h-4 shrink-0" />
          {lockNotice}
        </div>
      )}

      {/* Mission Brief OR Sandbox Presets Banner */}
      {activeMission ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 shadow-xs space-y-3">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-cyan-100 text-cyan-800 dark:bg-cyan-900/60 dark:text-cyan-200">
                  {activeMission.stageLabel}
                </span>
                <h2 className="font-extrabold text-base sm:text-lg text-slate-900 dark:text-white">
                  {activeMission.title}
                </h2>
                {chapterProgress.completedMissions.includes(activeMission.id) && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" />
                    已完成
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">{activeMission.objective}</p>
            </div>

            {/* 2-stage Hint Button */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setHintLevel((h) => (h < 2 ? ((h + 1) as 1 | 2) : 0));
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300 transition-colors cursor-pointer"
              >
                <Lightbulb className="w-4 h-4" />
                {hintLevel === 0 ? '需要提示 (1/2)' : hintLevel === 1 ? '再給操作提示 (2/2)' : '收起提示'}
              </button>
              <button
                type="button"
                onClick={() => setFormulaOpen((v) => !v)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                公式小抄
                {formulaOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* Live Goal Progress Strip */}
          <div className="flex items-center gap-3">
            <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  status.isGoalMet ? 'bg-emerald-500' : 'bg-cyan-500'
                }`}
                style={{ width: `${Math.max(4, Math.min(100, Math.round(status.progressRatio * 100)))}%` }}
              />
            </div>
            <span
              className={`text-xs font-bold shrink-0 ${
                status.isGoalMet ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {status.progressText}
            </span>
          </div>

          {/* Expanded 2-stage Hints */}
          {hintLevel >= 1 && (
            <div className="rounded-xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 p-3 text-xs sm:text-sm text-amber-950 dark:text-amber-100 space-y-1.5 animate-pop-in">
              <div className="flex items-start gap-2">
                <HelpCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">提示 1（觀念引導）：</span>
                  {activeMission.hints[0]}
                </div>
              </div>
              {hintLevel >= 2 && (
                <div className="flex items-start gap-2 pt-1.5 border-t border-amber-200/60 dark:border-amber-800/50">
                  <Sparkles className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">提示 2（操作方向）：</span>
                    {activeMission.hints[1]}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* Sandbox Mode Presets Bar */
        <div className="rounded-2xl bg-gradient-to-r from-cyan-50/90 via-white to-violet-50/90 dark:from-slate-900 dark:via-slate-900 dark:to-violet-950/30 border border-cyan-200/80 dark:border-slate-800 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-violet-700 dark:text-violet-300">
                <Sparkles className="w-3.5 h-3.5" />
                自由沙盒模式已解鎖！自由調參或點選下方「會考經典情境」一鍵切換觀察
              </div>
            </div>
            <button
              type="button"
              onClick={() => setFormulaOpen((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              本單元公式整理
              {formulaOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {chapter.presets.map((preset) => {
              const isSelected = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setActivePresetId(preset.id);
                    setPresetTrigger((n) => n + 1);
                  }}
                  className={`text-left p-3 rounded-2xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-cyan-500 dark:text-slate-950 dark:border-cyan-400 shadow-md'
                      : 'bg-white/90 hover:bg-white dark:bg-slate-800/80 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-xs sm:text-sm">{preset.name}</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                        isSelected
                          ? 'bg-white/20 text-white dark:bg-slate-950/20 dark:text-slate-950'
                          : 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/50 dark:text-cyan-200'
                      }`}
                    >
                      {preset.tag}
                    </span>
                  </div>
                  <p
                    className={`text-[11px] mt-1 leading-snug ${
                      isSelected ? 'text-slate-200 dark:text-slate-900' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {preset.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Expandable Formula Cheat Sheet */}
      {formulaOpen && (
        <div className="rounded-2xl bg-slate-900 text-white dark:bg-slate-800/90 p-4 grid grid-cols-1 md:grid-cols-3 gap-3 animate-pop-in">
          {chapter.keyFormulas.map((f, i) => (
            <div key={i} className="rounded-xl bg-white/10 p-3 space-y-1">
              <div className="font-mono font-bold text-sm text-cyan-300">{f.expr}</div>
              <div className="text-xs text-slate-300">{f.note}</div>
            </div>
          ))}
        </div>
      )}

      {/* Interactive Simulation Stage */}
      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-3 sm:p-5 shadow-sm">
        {renderSimulation({
          mode,
          activePresetId,
          presetTrigger,
          isDark: progress.darkMode,
          completedMissions: chapterProgress.completedMissions,
          onMissionComplete: handleMissionComplete,
          onStatusUpdate: handleStatusUpdate,
        })}
      </div>

      {/* Mission Success Modal */}
      {successModal && (
        <MissionSuccessModal
          mission={successModal.mission}
          unlockedSandboxNow={successModal.unlockedSandboxNow}
          hasNextMission={successModal.mission.id < 3}
          onClose={() => setSuccessModal(null)}
          onNext={() => {
            const nextId = (successModal.mission.id + 1) as 2 | 3;
            setSuccessModal(null);
            setMode(`mission-${nextId}` as LabMode);
          }}
          onEnterSandbox={() => {
            setSuccessModal(null);
            setMode('sandbox');
          }}
        />
      )}

      {/* CAP Quiz Modal */}
      {quizOpen && <QuizModal chapter={chapter} onClose={() => setQuizOpen(false)} />}
    </main>
  );
};
