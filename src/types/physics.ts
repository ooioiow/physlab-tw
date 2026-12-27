export type ChapterId =
  | 'density'
  | 'waves'
  | 'optics'
  | 'heat'
  | 'force-friction'
  | 'pressure-buoyancy'
  | 'kinematics'
  | 'newton'
  | 'work-energy'
  | 'circuits'
  | 'power-home'
  | 'electromagnetism';

export type SemesterId = '8A' | '8B' | '9A' | '9B';
export type DomainId = 'mechanics' | 'waves-optics' | 'heat' | 'electromagnetism';
export type LabMode = 'mission-1' | 'mission-2' | 'mission-3' | 'sandbox';

export interface MissionDef {
  id: 1 | 2 | 3;
  title: string;
  stageLabel: string;
  objective: string;
  hints: [string, string];
  explanation: string;
  formula: string;
  examTrap: string;
}

export interface SandboxPreset {
  id: string;
  name: string;
  description: string;
  tag: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: [string, string, string, string];
  answerIndex: number;
  explanation: string;
  examTag: string;
}

export interface ChapterDef {
  id: ChapterId;
  number: number;
  title: string;
  shortTitle: string;
  semester: SemesterId;
  semesterLabel: string;
  domain: DomainId;
  examStars: 1 | 2 | 3;
  examTags: string[];
  summary: string;
  keyFormulas: { expr: string; note: string }[];
  missions: [MissionDef, MissionDef, MissionDef];
  presets: SandboxPreset[];
  quiz: QuizQuestion[];
}

export interface BadgeDef {
  id: string;
  title: string;
  description: string;
  icon: string;
  color: string;
}

export interface ChapterProgress {
  completedMissions: number[]; // [1, 2, 3]
  quizBestScore: number; // 0..3
  quizCompleted: boolean;
}

export interface UserProgress {
  chapters: Record<ChapterId, ChapterProgress>;
  soundEnabled: boolean;
  darkMode: boolean;
  unlockAllSandbox: boolean; // Optional teacher/quick-review toggle
}

export interface SimStatus {
  progressText: string;
  progressRatio: number; // 0..1
  isGoalMet: boolean;
}

export interface SimProps {
  mode: LabMode;
  activePresetId: string | null;
  presetTrigger: number;
  isDark: boolean;
  completedMissions: number[];
  onMissionComplete: (missionId: 1 | 2 | 3) => void;
  onStatusUpdate: (status: SimStatus) => void;
}
