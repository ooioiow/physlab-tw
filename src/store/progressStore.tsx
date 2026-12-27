import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { BADGES, CHAPTERS, RANKS } from '../data/curriculum';
import type { ChapterId, ChapterProgress, UserProgress } from '../types/physics';
import { sound } from '../utils/sound';

const STORAGE_KEY = 'physlab_tw_progress_v1';

function createDefaultProgress(): UserProgress {
  const chapters = {} as Record<ChapterId, ChapterProgress>;
  for (const ch of CHAPTERS) {
    chapters[ch.id] = {
      completedMissions: [],
      quizBestScore: 0,
      quizCompleted: false,
    };
  }
  return {
    chapters,
    soundEnabled: true,
    darkMode: false,
    unlockAllSandbox: false,
  };
}

function loadProgress(): UserProgress {
  const base = createDefaultProgress();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<UserProgress>;
    const mergedChapters = { ...base.chapters };
    if (parsed.chapters) {
      for (const ch of CHAPTERS) {
        const saved = parsed.chapters[ch.id];
        if (saved) {
          mergedChapters[ch.id] = {
            completedMissions: Array.isArray(saved.completedMissions)
              ? saved.completedMissions.filter((n) => n === 1 || n === 2 || n === 3)
              : [],
            quizBestScore: typeof saved.quizBestScore === 'number' ? saved.quizBestScore : 0,
            quizCompleted: Boolean(saved.quizCompleted),
          };
        }
      }
    }
    return {
      chapters: mergedChapters,
      soundEnabled: parsed.soundEnabled ?? true,
      darkMode: parsed.darkMode ?? false,
      unlockAllSandbox: parsed.unlockAllSandbox ?? false,
    };
  } catch {
    return base;
  }
}

interface ProgressContextValue {
  progress: UserProgress;
  totalStars: number;
  maxStars: number;
  rank: (typeof RANKS)[number];
  nextRank: (typeof RANKS)[number] | null;
  unlockedBadgeIds: string[];
  isMissionUnlocked: (chapterId: ChapterId, missionId: 1 | 2 | 3) => boolean;
  isSandboxUnlocked: (chapterId: ChapterId) => boolean;
  completeMission: (chapterId: ChapterId, missionId: 1 | 2 | 3) => { newlyCompleted: boolean; unlockedSandboxNow: boolean };
  recordQuizScore: (chapterId: ChapterId, score: number) => void;
  toggleDarkMode: () => void;
  toggleSound: () => void;
  toggleUnlockAllSandbox: () => void;
  resetAllProgress: () => void;
  exportProgressJson: () => string;
  importProgressJson: (json: string) => boolean;
}

const ProgressContext = createContext<ProgressContextValue | null>(null);

export const ProgressProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [progress, setProgress] = useState<UserProgress>(() => loadProgress());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // ignore storage quota issues
    }
  }, [progress]);

  useEffect(() => {
    sound.setEnabled(progress.soundEnabled);
  }, [progress.soundEnabled]);

  useEffect(() => {
    const root = document.documentElement;
    if (progress.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [progress.darkMode]);

  const stats = useMemo(() => {
    let totalStars = 0;
    const maxStars = CHAPTERS.length * 4; // 3 missions + 1 quiz star per chapter = 48
    let totalMissionsDone = 0;
    let sandboxesUnlockedCount = 0;
    let grade8Sandboxes = 0;
    let grade9Sandboxes = 0;
    let perfectQuizzes = 0;

    for (const ch of CHAPTERS) {
      const cp = progress.chapters[ch.id];
      const mCount = cp.completedMissions.length;
      totalMissionsDone += mCount;
      totalStars += mCount;
      if (cp.quizCompleted && cp.quizBestScore >= 2) {
        totalStars += 1;
      }
      if (cp.quizBestScore === 3) {
        perfectQuizzes += 1;
      }
      if (mCount >= 3) {
        sandboxesUnlockedCount += 1;
        if (ch.semester === '8A' || ch.semester === '8B') grade8Sandboxes += 1;
        if (ch.semester === '9A' || ch.semester === '9B') grade9Sandboxes += 1;
      }
    }

    let rank = RANKS[0];
    let nextRank: (typeof RANKS)[number] | null = RANKS[1];
    for (let i = 0; i < RANKS.length; i++) {
      if (totalStars >= RANKS[i].minStars) {
        rank = RANKS[i];
        nextRank = RANKS[i + 1] ?? null;
      }
    }

    const mechIds: ChapterId[] = ['force-friction', 'pressure-buoyancy', 'kinematics', 'newton', 'work-energy'];
    const mechAllDone = mechIds.every((id) => progress.chapters[id].completedMissions.length >= 3);

    const unlockedBadgeIds: string[] = [];
    if (totalMissionsDone >= 1) unlockedBadgeIds.push('first-clear');
    if (sandboxesUnlockedCount >= 1) unlockedBadgeIds.push('first-sandbox');
    if (grade8Sandboxes >= 6) unlockedBadgeIds.push('grade8-master');
    if (grade9Sandboxes >= 6) unlockedBadgeIds.push('grade9-master');
    if (progress.chapters.optics.completedMissions.length >= 3) unlockedBadgeIds.push('optics-wizard');
    if (mechAllDone) unlockedBadgeIds.push('mechanics-pro');
    if (perfectQuizzes >= 3) unlockedBadgeIds.push('quiz-ace');
    if (totalMissionsDone >= CHAPTERS.length * 3) unlockedBadgeIds.push('all-clear');

    return { totalStars, maxStars, rank, nextRank, unlockedBadgeIds };
  }, [progress]);

  const isMissionUnlocked = (chapterId: ChapterId, missionId: 1 | 2 | 3) => {
    if (progress.unlockAllSandbox) return true;
    if (missionId === 1) return true;
    const done = progress.chapters[chapterId].completedMissions;
    return done.includes(missionId - 1);
  };

  const isSandboxUnlocked = (chapterId: ChapterId) => {
    if (progress.unlockAllSandbox) return true;
    const done = progress.chapters[chapterId].completedMissions;
    return done.includes(1) && done.includes(2) && done.includes(3);
  };

  const completeMission = (chapterId: ChapterId, missionId: 1 | 2 | 3) => {
    const existing = progress.chapters[chapterId].completedMissions;
    const newlyCompleted = !existing.includes(missionId);
    const nextList = newlyCompleted ? [...existing, missionId].sort() : existing;
    const wasSandboxOpen = existing.includes(1) && existing.includes(2) && existing.includes(3);
    const isNowSandboxOpen = nextList.includes(1) && nextList.includes(2) && nextList.includes(3);
    const unlockedSandboxNow = !wasSandboxOpen && isNowSandboxOpen;

    if (newlyCompleted) {
      setProgress((prev) => ({
        ...prev,
        chapters: {
          ...prev.chapters,
          [chapterId]: {
            ...prev.chapters[chapterId],
            completedMissions: nextList,
          },
        },
      }));
    }
    return { newlyCompleted, unlockedSandboxNow };
  };

  const recordQuizScore = (chapterId: ChapterId, score: number) => {
    setProgress((prev) => {
      const cur = prev.chapters[chapterId];
      return {
        ...prev,
        chapters: {
          ...prev.chapters,
          [chapterId]: {
            ...cur,
            quizCompleted: true,
            quizBestScore: Math.max(cur.quizBestScore, score),
          },
        },
      };
    });
  };

  const toggleDarkMode = () => {
    sound.playClick();
    setProgress((prev) => ({ ...prev, darkMode: !prev.darkMode }));
  };

  const toggleSound = () => {
    setProgress((prev) => {
      const next = !prev.soundEnabled;
      sound.setEnabled(next);
      if (next) sound.playClick();
      return { ...prev, soundEnabled: next };
    });
  };

  const toggleUnlockAllSandbox = () => {
    sound.playClick();
    setProgress((prev) => ({ ...prev, unlockAllSandbox: !prev.unlockAllSandbox }));
  };

  const resetAllProgress = () => {
    sound.playAlert();
    setProgress((prev) => ({
      ...createDefaultProgress(),
      darkMode: prev.darkMode,
      soundEnabled: prev.soundEnabled,
    }));
  };

  const exportProgressJson = () => JSON.stringify(progress, null, 2);

  const importProgressJson = (json: string): boolean => {
    try {
      const parsed = JSON.parse(json) as UserProgress;
      if (!parsed || typeof parsed !== 'object' || !parsed.chapters) return false;
      const base = createDefaultProgress();
      for (const ch of CHAPTERS) {
        const saved = parsed.chapters[ch.id];
        if (saved) {
          base.chapters[ch.id] = {
            completedMissions: Array.isArray(saved.completedMissions)
              ? saved.completedMissions.filter((n) => n === 1 || n === 2 || n === 3)
              : [],
            quizBestScore: typeof saved.quizBestScore === 'number' ? saved.quizBestScore : 0,
            quizCompleted: Boolean(saved.quizCompleted),
          };
        }
      }
      base.darkMode = Boolean(parsed.darkMode);
      base.soundEnabled = parsed.soundEnabled ?? true;
      base.unlockAllSandbox = Boolean(parsed.unlockAllSandbox);
      setProgress(base);
      sound.playSuccess();
      return true;
    } catch {
      return false;
    }
  };

  return (
    <ProgressContext.Provider
      value={{
        progress,
        totalStars: stats.totalStars,
        maxStars: stats.maxStars,
        rank: stats.rank,
        nextRank: stats.nextRank,
        unlockedBadgeIds: stats.unlockedBadgeIds,
        isMissionUnlocked,
        isSandboxUnlocked,
        completeMission,
        recordQuizScore,
        toggleDarkMode,
        toggleSound,
        toggleUnlockAllSandbox,
        resetAllProgress,
        exportProgressJson,
        importProgressJson,
      }}
    >
      {children}
    </ProgressContext.Provider>
  );
};

export function useProgress() {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress must be used inside ProgressProvider');
  return ctx;
}

export { BADGES };
