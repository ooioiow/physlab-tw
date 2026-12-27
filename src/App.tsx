import React, { useState } from 'react';
import { LabWorkspace } from './components/LabWorkspace';
import { BadgesModal, SettingsModal } from './components/Modals';
import { Navbar } from './components/Navbar';
import { WorldMap } from './components/WorldMap';
import { getChapterById } from './data/curriculum';
import { SIMULATION_MAP } from './simulations/SimulationRegistry';
import { ProgressProvider } from './store/progressStore';
import type { ChapterId } from './types/physics';
import { sound } from './utils/sound';

const AppShell: React.FC = () => {
  const [activeChapterId, setActiveChapterId] = useState<ChapterId | null>(null);
  const [badgesOpen, setBadgesOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const activeChapter = activeChapterId ? getChapterById(activeChapterId) : undefined;

  const handleGoHome = () => {
    sound.stopWaveTone();
    sound.playClick();
    setActiveChapterId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectChapter = (id: ChapterId) => {
    setActiveChapterId(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        inLab={Boolean(activeChapter)}
        labTitle={activeChapter?.title}
        onGoHome={handleGoHome}
        onOpenBadges={() => {
          sound.playClick();
          setBadgesOpen(true);
        }}
        onOpenSettings={() => {
          sound.playClick();
          setSettingsOpen(true);
        }}
      />

      <div className="flex-1">
        {activeChapter ? (
          <LabWorkspace
            chapter={activeChapter}
            renderSimulation={(simProps) => {
              const SimComp = SIMULATION_MAP[activeChapter.id];
              return <SimComp {...simProps} />;
            }}
          />
        ) : (
          <WorldMap onSelectChapter={handleSelectChapter} />
        )}
      </div>

      <footer className="border-t border-slate-200/80 dark:border-slate-800/80 py-5 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
        PhysLab TW｜台灣 108 課綱國中教育會考物理互動實驗室 · 全 12 大單元 36 道關卡免費自由探索
      </footer>

      {badgesOpen && <BadgesModal onClose={() => setBadgesOpen(false)} />}
      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
    </div>
  );
};

export function App() {
  return (
    <ProgressProvider>
      <AppShell />
    </ProgressProvider>
  );
}

export default App;
