import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, RotateCcw, Zap } from 'lucide-react';
import { HiDPICanvas, MetricCard, OverlayToggle, SliderControl } from '../components/Controls';
import { analyzeTwoBulbCircuit, calcHouseholdCircuit } from '../physics/engines';
import type { SimProps } from '../types/physics';
import { sound } from '../utils/sound';

const APPLIANCES = [
  { id: 'dryer', name: '吹風機', watts: 1000, icon: '💨' },
  { id: 'microwave', name: '微波爐', watts: 1100, icon: '🍲' },
  { id: 'cooker', name: '大同電鍋', watts: 500, icon: '🍚' },
  { id: 'tv', name: '液晶電視', watts: 250, icon: '📺' },
  { id: 'fan', name: '電風扇', watts: 80, icon: '🌀' },
  { id: 'led', name: 'LED 檯燈', watts: 20, icon: '💡' },
];

export const PowerHomeSim: React.FC<SimProps> = ({
  mode,
  activePresetId,
  presetTrigger,
  isDark,
  onMissionComplete,
  onStatusUpdate,
}) => {
  const [subMode, setSubMode] = useState<'bulbs' | 'home'>('bulbs');
  const [topology, setTopology] = useState<'series' | 'parallel'>('series');
  const [rA, setRA] = useState(2);
  const [rB, setRB] = useState(6);
  const [voltage] = useState(12);

  // Home 110V circuit
  const [activeApps, setActiveApps] = useState<string[]>(['led', 'fan']);
  const [hoursPerDay, setHoursPerDay] = useState(2);

  const triggeredRef = useRef<string | null>(null);

  useEffect(() => {
    triggeredRef.current = null;
    if (mode === 'mission-1') {
      setSubMode('bulbs');
      setTopology('series');
      setRA(2);
      setRB(6);
    } else if (mode === 'mission-2') {
      setSubMode('bulbs');
      setTopology('series');
      setRA(2);
      setRB(6);
    } else if (mode === 'mission-3') {
      setSubMode('home');
      setActiveApps(['led']);
    }
  }, [mode]);

  useEffect(() => {
    if (mode !== 'sandbox' || !activePresetId) return;
    if (activePresetId === 'series-battle') {
      setSubMode('bulbs');
      setTopology('series');
      setRA(2);
      setRB(6);
    } else if (activePresetId === 'parallel-battle') {
      setSubMode('bulbs');
      setTopology('parallel');
      setRA(2);
      setRB(6);
    } else if (activePresetId === 'overload-trip') {
      setSubMode('home');
      setActiveApps(['dryer', 'microwave']);
      sound.playAlert();
    } else if (activePresetId === 'eco-home') {
      setSubMode('home');
      setActiveApps(['led', 'fan', 'tv']);
    }
  }, [mode, activePresetId, presetTrigger]);

  const bulbs = analyzeTwoBulbCircuit(voltage, rA, rB, topology, true, true);
  const activeWattsList = APPLIANCES.filter((a) => activeApps.includes(a.id)).map((a) => a.watts);
  const home = calcHouseholdCircuit(activeWattsList, 110, 15);
  const monthlyKwh = home.monthlyKwh(hoursPerDay, 30);

  useEffect(() => {
    if (mode === 'mission-1') {
      onStatusUpdate({
        progressText: `串聯模式：A 功率 ${bulbs.p1.toFixed(1)} W vs B 功率 ${bulbs.p2.toFixed(1)} W，點擊右方判定誰比較亮！`,
        progressRatio: 0.5,
        isGoalMet: false,
      });
    } else if (mode === 'mission-2') {
      onStatusUpdate({
        progressText:
          topology !== 'parallel'
            ? '請先將電路切換為「並聯模式」，觀察燈泡亮度大逆轉！'
            : `並聯逆轉！A 功率 ${bulbs.p1.toFixed(1)} W vs B 功率 ${bulbs.p2.toFixed(1)} W，點擊右方判定誰更亮！`,
        progressRatio: topology === 'parallel' ? 0.65 : 0.2,
        isGoalMet: false,
      });
    } else if (mode === 'mission-3') {
      const ok = !home.isTripped && home.totalWatts >= 1300;
      onStatusUpdate({
        progressText: home.isTripped
          ? `⚠️ 總電流 ${home.totalCurrentA.toFixed(1)} A 超過 15 A！保險絲跳電啦，快關掉一台高功率電器！`
          : ok
            ? `安全達標！總功率 ${home.totalWatts} W（${home.totalCurrentA.toFixed(1)} A ≤ 15 A）！`
            : `目前總功率 ${home.totalWatts} W / ${home.totalCurrentA.toFixed(1)} A（目標 ≥ 1300 W 且不跳電）`,
        progressRatio: home.isTripped ? 0.4 : Math.min(1, home.totalWatts / 1300),
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm3') {
        triggeredRef.current = 'm3';
        setTimeout(() => onMissionComplete(3), 500);
      }
    } else {
      onStatusUpdate({
        progressText:
          subMode === 'bulbs'
            ? `${topology === 'series' ? '串聯' : '並聯'}：PA=${bulbs.p1.toFixed(1)}W vs PB=${bulbs.p2.toFixed(1)}W`
            : `家用 110V：${home.totalWatts}W (${home.totalCurrentA.toFixed(1)}A) ｜ 30天約 ${monthlyKwh.toFixed(1)} 度電`,
        progressRatio: 1,
        isGoalMet: true,
      });
    }
  }, [mode, subMode, topology, bulbs, home, monthlyKwh, onMissionComplete, onStatusUpdate]);

  const handleJudgeBulb = (choice: 'A' | 'B') => {
    if (mode === 'mission-1') {
      if (topology === 'series' && choice === 'B') {
        if (triggeredRef.current !== 'm1') {
          triggeredRef.current = 'm1';
          onMissionComplete(1);
        }
      } else {
        sound.playAlert();
      }
    } else if (mode === 'mission-2') {
      if (topology === 'parallel' && choice === 'A') {
        if (triggeredRef.current !== 'm2') {
          triggeredRef.current = 'm2';
          onMissionComplete(2);
        }
      } else {
        sound.playAlert();
      }
    }
  };

  const toggleApp = (id: string) => {
    setActiveApps((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      const watts = APPLIANCES.filter((a) => next.includes(a.id)).reduce((s, a) => s + a.watts, 0);
      if (watts / 110 > 15) {
        sound.playAlert();
      } else {
        sound.playClick();
      }
      return next;
    });
  };

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = isDark ? '#0b1120' : '#f8fafc';
    ctx.fillRect(0, 0, w, h);

    if (subMode === 'bulbs') {
      const cxA = w * 0.3;
      const cxB = w * 0.7;
      const cy = h * 0.5;

      const drawBigBulb = (x: number, label: string, r: number, power: number, iVal: number, vVal: number) => {
        // Luminous glow proportional to power!
        const glowR = Math.min(115, 28 + Math.sqrt(power) * 10.5);
        const grad = ctx.createRadialGradient(x, cy, 8, x, cy, glowR);
        grad.addColorStop(0, 'rgba(253, 224, 71, 0.95)');
        grad.addColorStop(0.5, 'rgba(250, 204, 21, 0.4)');
        grad.addColorStop(1, 'rgba(250, 204, 21, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, cy, glowR, 0, Math.PI * 2);
        ctx.fill();

        // Bulb glass
        ctx.fillStyle = '#fef9c3';
        ctx.strokeStyle = '#ca8a04';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, cy, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Screw base
        ctx.fillStyle = '#64748b';
        ctx.fillRect(x - 14, cy + 32, 28, 16);

        ctx.fillStyle = '#0f172a';
        ctx.font = '800 16px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${power.toFixed(1)}W`, x, cy + 6);

        ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
        ctx.font = '800 14px "Noto Sans TC", sans-serif';
        ctx.fillText(`${label}（R = ${r} Ω）`, x, cy - 52);

        ctx.fillStyle = isDark ? '#94a3b8' : '#475569';
        ctx.font = '600 12px "JetBrains Mono", monospace';
        ctx.fillText(`I = ${iVal.toFixed(2)}A ｜ V = ${vVal.toFixed(1)}V`, x, cy + 70);
      };

      drawBigBulb(cxA, '燈泡 A', rA, bulbs.p1, bulbs.i1, bulbs.v1);
      drawBigBulb(cxB, '燈泡 B', rB, bulbs.p2, bulbs.i2, bulbs.v2);

      // Center badge
      ctx.fillStyle = '#8b5cf6';
      ctx.font = '800 14px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(topology === 'series' ? '目前：串聯（I 相同 → 比 I²R）' : '目前：並聯（V 相同 → 比 V²/R）', w / 2, 34);
      return;
    }

    // Household 110V Breaker Panel Visual
    const cx = w * 0.5;
    // Breaker Gauge Arc at top
    const gaugeY = 148;
    const gaugeR = 88;
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.strokeStyle = isDark ? '#1e293b' : '#e2e8f0';
    ctx.beginPath();
    ctx.arc(cx, gaugeY, gaugeR, Math.PI, Math.PI * 2);
    ctx.stroke();

    // Active current arc (0..20A)
    const frac = Math.min(1, home.totalCurrentA / 20);
    ctx.strokeStyle = home.isTripped ? '#ef4444' : home.totalCurrentA >= 12 ? '#f59e0b' : '#10b981';
    ctx.beginPath();
    ctx.arc(cx, gaugeY, gaugeR, Math.PI, Math.PI + frac * Math.PI);
    ctx.stroke();

    // 15A danger red tick mark (75% of 20A)
    const dangerAng = Math.PI + 0.75 * Math.PI;
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(dangerAng) * (gaugeR - 14), gaugeY + Math.sin(dangerAng) * (gaugeR - 14));
    ctx.lineTo(cx + Math.cos(dangerAng) * (gaugeR + 14), gaugeY + Math.sin(dangerAng) * (gaugeR + 14));
    ctx.stroke();

    ctx.fillStyle = home.isTripped ? '#ef4444' : isDark ? '#f8fafc' : '#0f172a';
    ctx.font = '800 28px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${home.totalCurrentA.toFixed(1)} A`, cx, gaugeY - 12);
    ctx.font = '700 13px "Noto Sans TC", sans-serif';
    ctx.fillStyle = home.isTripped ? '#ef4444' : '#10b981';
    ctx.fillText(home.isTripped ? '🔥 超過 15A 保險絲跳脫斷電！' : '✓ 家庭 110V 並聯電路安全供電中', cx, gaugeY + 18);

    // Parallel outlet bar showing active appliances
    const barY = 235;
    ctx.strokeStyle = home.isTripped ? '#ef4444' : '#8b5cf6';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(36, barY);
    ctx.lineTo(w - 36, barY);
    ctx.stroke();

    const activeObjs = APPLIANCES.filter((a) => activeApps.includes(a.id));
    if (activeObjs.length === 0) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 13px "Noto Sans TC", sans-serif';
      ctx.fillText('尚未開啟任何家電，請從右側配電盤開啟電器', cx, barY + 46);
    } else {
      const gap = Math.min(100, (w - 80) / activeObjs.length);
      const startX = cx - ((activeObjs.length - 1) * gap) / 2;
      activeObjs.forEach((app, i) => {
        const ax = startX + i * gap;
        ctx.fillStyle = home.isTripped ? '#fee2e2' : isDark ? '#1e293b' : '#ffffff';
        ctx.strokeStyle = home.isTripped ? '#ef4444' : '#8b5cf6';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(ax - 36, barY + 16, 72, 62, 12);
        ctx.fill();
        ctx.stroke();
        ctx.font = '20px sans-serif';
        ctx.fillText(app.icon, ax, barY + 42);
        ctx.fillStyle = isDark && !home.isTripped ? '#e2e8f0' : '#0f172a';
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.fillText(`${app.watts}W`, ax, barY + 62);
      });
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-7 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {mode === 'sandbox' && (
              <>
                <OverlayToggle label="串並聯亮度對決" active={subMode === 'bulbs'} onClick={() => setSubMode('bulbs')} />
                <OverlayToggle label="家庭 110V 配電箱" active={subMode === 'home'} onClick={() => setSubMode('home')} />
              </>
            )}
          </div>
        </div>

        <HiDPICanvas
          height={350}
          onDraw={draw}
          className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden"
        />

        {subMode === 'bulbs' ? (
          <div className="grid grid-cols-3 gap-2.5">
            <MetricCard label="燈泡 A 功率" value={`${bulbs.p1.toFixed(1)} W`} accent="#06B6D4" />
            <MetricCard label="燈泡 B 功率" value={`${bulbs.p2.toFixed(1)} W`} accent="#F59E0B" />
            <MetricCard label="總耗電功率" value={`${bulbs.totalPower.toFixed(1)} W`} accent="#8B5CF6" />
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2.5">
            <MetricCard label="總功率 P" value={`${home.totalWatts} W`} accent="#8B5CF6" />
            <MetricCard
              label="總電流 I（上限15A）"
              value={`${home.totalCurrentA.toFixed(1)} A`}
              accent={home.isTripped ? '#EF4444' : '#10B981'}
            />
            <MetricCard label={`30天用電 (${hoursPerDay}h/日)`} value={`${monthlyKwh.toFixed(1)} 度`} sub={`約 NT$ ${Math.round(monthlyKwh * 3.5)}`} accent="#F59E0B" />
          </div>
        )}
      </div>

      <div className="lg:col-span-5 space-y-4 bg-slate-50/80 dark:bg-slate-950/50 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800">
        {subMode === 'bulbs' ? (
          <>
            <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-violet-500" />
              串聯 vs 並聯亮度對決台
            </h3>

            <div className="grid grid-cols-2 gap-2">
              {(['series', 'parallel'] as const).map((top) => (
                <button
                  key={top}
                  type="button"
                  disabled={mode === 'mission-1'}
                  onClick={() => {
                    sound.playClick();
                    setTopology(top);
                  }}
                  className={`py-2.5 rounded-xl font-bold text-sm border cursor-pointer disabled:opacity-55 ${
                    topology === top
                      ? 'bg-violet-600 text-white border-violet-600'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {top === 'series' ? '串聯 (I 相同)' : '並聯 (V 相同)'}
                </button>
              ))}
            </div>

            <SliderControl label="燈泡 A 電阻" value={rA} min={1} max={10} step={1} unit="Ω" accentColor="#06B6D4" disabled={mode !== 'sandbox'} onChange={setRA} />
            <SliderControl label="燈泡 B 電阻" value={rB} min={1} max={10} step={1} unit="Ω" accentColor="#F59E0B" disabled={mode !== 'sandbox'} onChange={setRB} />

            {(mode === 'mission-1' || mode === 'mission-2') && (
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="text-xs font-bold text-slate-700 dark:text-slate-200">觀察畫布上的發光強度，判定誰比較亮：</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleJudgeBulb('A')}
                    className="py-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-extrabold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    燈泡 A (2Ω) 較亮
                  </button>
                  <button
                    type="button"
                    onClick={() => handleJudgeBulb('B')}
                    className="py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-extrabold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    燈泡 B (6Ω) 較亮
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-100">110V 家庭並聯配電盤</h3>
              <button
                type="button"
                onClick={() => setActiveApps([])}
                className="text-xs font-semibold text-slate-500 inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                全關復歸
              </button>
            </div>

            {home.isTripped && (
              <div className="rounded-xl p-3 bg-rose-100 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-xs font-bold text-rose-800 dark:text-rose-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                無熔絲開關已跳脫！請關閉部分高瓦數電器使總電流 ≤ 15 A！
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              {APPLIANCES.map((app) => {
                const on = activeApps.includes(app.id);
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => toggleApp(app.id)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      on
                        ? 'bg-violet-600 text-white border-violet-600 shadow-sm'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-lg">{app.icon}</span>
                      <span className={`font-mono text-xs font-bold ${on ? 'text-violet-100' : 'text-slate-500'}`}>
                        {app.watts}W
                      </span>
                    </div>
                    <div className="font-bold text-xs mt-1">{app.name}</div>
                  </button>
                );
              })}
            </div>

            <SliderControl
              label="每日使用時數（計算電費）"
              value={hoursPerDay}
              min={0.5}
              max={8}
              step={0.5}
              unit="小時/日"
              accentColor="#F59E0B"
              onChange={setHoursPerDay}
              formatValue={(v) => v.toFixed(1)}
            />
          </>
        )}
      </div>
    </div>
  );
};
