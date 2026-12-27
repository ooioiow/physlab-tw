import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Download,
  Lock,
  RotateCcw,
  Sparkles,
  Unlock,
  Upload,
  X,
  ArrowRight,
  BookOpen,
} from 'lucide-react';
import { BADGES, RANKS } from '../data/curriculum';
import { useProgress } from '../store/progressStore';
import type { ChapterDef, MissionDef } from '../types/physics';
import { sound } from '../utils/sound';

// 1. Mission Success + Plain Explanation + CAP Trap Modal
interface MissionSuccessModalProps {
  mission: MissionDef;
  unlockedSandboxNow: boolean;
  hasNextMission: boolean;
  onClose: () => void;
  onNext: () => void;
  onEnterSandbox: () => void;
}

export const MissionSuccessModal: React.FC<MissionSuccessModalProps> = ({
  mission,
  unlockedSandboxNow,
  hasNextMission,
  onClose,
  onNext,
  onEnterSandbox,
}) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
    <div className="animate-pop-in w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
      <div className="bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 px-6 py-5 text-white relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-full bg-white/20 hover:bg-white/30 cursor-pointer"
          aria-label="關閉"
        >
          <X className="w-4 h-4" />
        </button>
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider bg-white/20 px-3 py-1 rounded-full">
          <Sparkles className="w-3.5 h-3.5" />
          關卡挑戰成功！
        </div>
        <h3 className="text-xl sm:text-2xl font-extrabold mt-2">{mission.title}</h3>
        {unlockedSandboxNow && (
          <div className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-bold bg-amber-300 text-slate-950 px-3 py-1 rounded-full shadow-sm">
            <Unlock className="w-3.5 h-3.5" />
            恭喜全破 3 關！已解鎖本單元「自由沙盒與會考情境預設」！
          </div>
        )}
      </div>

      <div className="p-6 space-y-4">
        <div className="rounded-2xl bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200 dark:border-cyan-800/60 p-4">
          <div className="text-xs font-bold text-cyan-700 dark:text-cyan-300 flex items-center gap-1.5 mb-1">
            <BookOpen className="w-4 h-4" />
            白話原理解密
          </div>
          <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">{mission.explanation}</p>
          <div className="mt-2.5 font-mono text-xs sm:text-sm font-bold text-cyan-800 dark:text-cyan-200 bg-white/80 dark:bg-slate-900/80 px-3 py-1.5 rounded-xl border border-cyan-200/70 dark:border-cyan-800 inline-block">
            {mission.formula}
          </div>
        </div>

        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 p-4">
          <div className="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5 mb-1">
            <AlertTriangle className="w-4 h-4" />
            會考高頻陷阱提醒
          </div>
          <p className="text-sm text-amber-950 dark:text-amber-100 leading-relaxed">{mission.examTrap}</p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            留在這關繼續看
          </button>
          {hasNextMission ? (
            <button
              type="button"
              onClick={onNext}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-bold bg-slate-900 hover:bg-slate-800 dark:bg-cyan-500 dark:hover:bg-cyan-400 text-white dark:text-slate-950 shadow-md cursor-pointer"
            >
              挑戰下一關
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onEnterSandbox}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-bold bg-gradient-to-r from-cyan-500 to-violet-600 hover:opacity-95 text-white shadow-md cursor-pointer"
            >
              <Unlock className="w-4 h-4" />
              進入自由沙盒玩情境！
            </button>
          )}
        </div>
      </div>
    </div>
  </div>
);

// 2. CAP-style Mini Quiz Modal
interface QuizModalProps {
  chapter: ChapterDef;
  onClose: () => void;
}

export const QuizModal: React.FC<QuizModalProps> = ({ chapter, onClose }) => {
  const { recordQuizScore } = useProgress();
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const q = chapter.quiz[idx];

  const handleSelect = (optionIndex: number) => {
    if (selected !== null) return;
    setSelected(optionIndex);
    const correct = optionIndex === q.answerIndex;
    if (correct) {
      sound.playSuccess();
      setScore((s) => s + 1);
    } else {
      sound.playAlert();
    }
  };

  const handleNext = () => {
    if (idx + 1 < chapter.quiz.length) {
      setIdx(idx + 1);
      setSelected(null);
    } else {
      const finalScore = score;
      recordQuizScore(chapter.id, finalScore);
      setFinished(true);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="animate-pop-in w-full max-w-xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-violet-600 dark:text-violet-400">會考仿題小測驗（選用驗證）</div>
            <h3 className="font-extrabold text-base sm:text-lg text-slate-900 dark:text-white">{chapter.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {!finished ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
                <span>
                  第 {idx + 1} / {chapter.quiz.length} 題
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-violet-100 dark:bg-violet-900/50 text-violet-700 dark:text-violet-300">
                  考點：{q.examTag}
                </span>
              </div>

              <p className="text-base font-bold text-slate-900 dark:text-white leading-relaxed">{q.question}</p>

              <div className="space-y-2.5">
                {q.options.map((opt, oIdx) => {
                  const isChosen = selected === oIdx;
                  const isRight = oIdx === q.answerIndex;
                  let style =
                    'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800 dark:bg-slate-800/70 dark:hover:bg-slate-800 dark:border-slate-700 dark:text-slate-100';
                  if (selected !== null) {
                    if (isRight) {
                      style =
                        'bg-emerald-50 border-emerald-400 text-emerald-900 dark:bg-emerald-950/50 dark:border-emerald-600 dark:text-emerald-200';
                    } else if (isChosen && !isRight) {
                      style =
                        'bg-rose-50 border-rose-400 text-rose-900 dark:bg-rose-950/50 dark:border-rose-600 dark:text-rose-200';
                    } else {
                      style = 'opacity-55 bg-slate-50 border-slate-200 dark:bg-slate-800/40 dark:border-slate-800';
                    }
                  }
                  return (
                    <button
                      key={oIdx}
                      type="button"
                      disabled={selected !== null}
                      onClick={() => handleSelect(oIdx)}
                      className={`w-full text-left px-4 py-3 rounded-2xl border-2 font-semibold text-sm transition-all flex items-center gap-3 cursor-pointer ${style}`}
                    >
                      <span className="w-6 h-6 rounded-full bg-white dark:bg-slate-900 border border-current flex items-center justify-center text-xs font-mono font-bold shrink-0">
                        {String.fromCharCode(65 + oIdx)}
                      </span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>

              {selected !== null && (
                <div className="rounded-2xl bg-slate-100 dark:bg-slate-800/80 p-4 text-sm text-slate-700 dark:text-slate-200 space-y-1.5">
                  <div className="font-bold flex items-center gap-1.5">
                    {selected === q.answerIndex ? (
                      <span className="text-emerald-600 dark:text-emerald-400">✓ 答對了！觀念超清楚！</span>
                    ) : (
                      <span className="text-rose-600 dark:text-rose-400">
                        ✗ 正確答案是 ({String.fromCharCode(65 + q.answerIndex)})
                      </span>
                    )}
                  </div>
                  <p className="leading-relaxed">{q.explanation}</p>
                </div>
              )}

              <div className="flex justify-end pt-2">
                {selected !== null && (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-cyan-500 text-white dark:text-slate-950 font-bold text-sm cursor-pointer"
                  >
                    {idx + 1 < chapter.quiz.length ? '下一題' : '查看測驗結果'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="text-center py-4 space-y-4">
              <div className="text-5xl">{score === 3 ? '🏆' : score >= 2 ? '🌟' : '💪'}</div>
              <h4 className="text-2xl font-extrabold text-slate-900 dark:text-white">
                答對 {score} / {chapter.quiz.length} 題！
              </h4>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {score === 3
                  ? '太神啦！這個單元的會考重點已經完全被你掌握，獲得測驗星星！'
                  : score >= 2
                    ? '表現很棒！已獲得本單元測驗星星，可以再回實驗室玩一下剛剛錯的那題概念。'
                    : '沒關係！回到實驗室親手拖拉參數看一次動畫，再來挑戰一定輕鬆拿高分！'}
              </p>
              <div className="flex justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIdx(0);
                    setSelected(null);
                    setScore(0);
                    setFinished(false);
                  }}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  再測一次
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-bold cursor-pointer"
                >
                  返回實驗室
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// 3. Badges & Rank Modal
export const BadgesModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { totalStars, maxStars, rank, nextRank, unlockedBadgeIds } = useProgress();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="animate-pop-in w-full max-w-2xl max-h-[88vh] flex flex-col rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-violet-500" />
            <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">實驗室頭銜與成就徽章</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          <div className="rounded-2xl bg-gradient-to-r from-cyan-50 via-blue-50 to-violet-50 dark:from-slate-800 dark:to-slate-800/80 p-5 border border-cyan-200/70 dark:border-slate-700">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="text-4xl">{rank.emoji}</span>
                <div>
                  <div className="text-xs font-bold text-cyan-700 dark:text-cyan-400">目前實驗室頭銜</div>
                  <div className="text-xl font-extrabold text-slate-900 dark:text-white">{rank.title}</div>
                </div>
              </div>
              <div className="text-right">
                <div className="font-mono text-2xl font-extrabold text-amber-500">
                  {totalStars} / {maxStars} ★
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {nextRank ? `再拿 ${nextRank.minStars - totalStars} 顆星升級「${nextRank.title}」` : '已達最高傳奇頭銜！'}
                </div>
              </div>
            </div>
            <div className="mt-4 flex gap-1.5">
              {RANKS.map((r) => (
                <div
                  key={r.title}
                  className={`flex-1 text-center py-1.5 px-1 rounded-lg text-[11px] font-bold border ${
                    totalStars >= r.minStars
                      ? 'bg-white dark:bg-slate-900 border-cyan-300 dark:border-cyan-700 text-slate-800 dark:text-cyan-200'
                      : 'bg-slate-100/60 dark:bg-slate-900/40 border-transparent text-slate-400'
                  }`}
                >
                  {r.emoji} {r.minStars}★
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {BADGES.map((b) => {
              const unlocked = unlockedBadgeIds.includes(b.id);
              return (
                <div
                  key={b.id}
                  className={`rounded-2xl p-4 border flex items-start gap-3 transition-all ${
                    unlocked
                      ? 'bg-white dark:bg-slate-800/80 border-emerald-300 dark:border-emerald-700/70 shadow-sm'
                      : 'bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 opacity-60'
                  }`}
                >
                  <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-2xl shrink-0">
                    {unlocked ? b.icon : <Lock className="w-4 h-4 text-slate-400" />}
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                      {b.title}
                      {unlocked && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">{b.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

// 4. Settings & Export/Import Modal
export const SettingsModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { progress, toggleUnlockAllSandbox, resetAllProgress, exportProgressJson, importProgressJson } = useProgress();
  const [importText, setImportText] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleDownload = () => {
    const json = exportProgressJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `physlab-tw-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('已下載進度備份檔 (.json)！');
  };

  const handleImport = () => {
    const ok = importProgressJson(importText);
    setStatusMsg(ok ? '進度匯入成功！' : 'JSON 格式無效，請確認貼上的備份內容。');
    if (ok) setImportText('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="animate-pop-in w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">實驗室設定與進度備份</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Quick review unlock toggle */}
          <div className="rounded-2xl p-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex items-center justify-between gap-4">
            <div>
              <div className="font-bold text-sm text-slate-900 dark:text-white">考前速覽／教師展示模式</div>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                開啟後可暫時免破關直接進入所有單元的「自由沙盒與情境預設」（不影響原本星等紀錄）。
              </p>
            </div>
            <button
              type="button"
              onClick={toggleUnlockAllSandbox}
              className={`w-12 h-7 rounded-full transition-colors p-1 shrink-0 cursor-pointer ${
                progress.unlockAllSandbox ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-700'
              }`}
              aria-label="切換全部解鎖"
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  progress.unlockAllSandbox ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Export / Import */}
          <div className="space-y-2.5">
            <div className="font-bold text-sm text-slate-800 dark:text-slate-100">本機進度匯出／匯入（換裝置用）</div>
            <button
              type="button"
              onClick={handleDownload}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-cyan-500 dark:hover:bg-cyan-400 text-white dark:text-slate-950 font-bold text-sm cursor-pointer"
            >
              <Download className="w-4 h-4" />
              匯出我的進度檔 (.json)
            </button>
            <textarea
              rows={3}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder="若要還原進度，請將備份檔的 JSON 內容貼在這裡..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3 text-xs font-mono text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
            <button
              type="button"
              disabled={!importText.trim()}
              onClick={handleImport}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 text-sm font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              從貼上的 JSON 匯入進度
            </button>
            {statusMsg && <p className="text-xs font-semibold text-cyan-600 dark:text-cyan-400">{statusMsg}</p>}
          </div>

          {/* Reset */}
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs text-slate-500 dark:text-slate-400">想從頭重新闖關挑戰？</span>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                清除所有進度
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-500 cursor-pointer"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetAllProgress();
                    setConfirmReset(false);
                    setStatusMsg('已清除全部闖關紀錄！');
                  }}
                  className="px-3 py-1 rounded-lg text-xs font-bold bg-rose-600 text-white cursor-pointer"
                >
                  確定清除
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
