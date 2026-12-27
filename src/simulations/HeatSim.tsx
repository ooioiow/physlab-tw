import React, { useEffect, useRef, useState } from 'react';
import { Flame, Play, RotateCcw, Snowflake } from 'lucide-react';
import { HiDPICanvas, MetricCard, OverlayToggle, SliderControl } from '../components/Controls';
import { calcThermalEquilibrium } from '../physics/engines';
import type { SimProps } from '../types/physics';
import { sound } from '../utils/sound';

const SUBSTANCES = [
  { id: 'sand', name: '沙子', s: 0.2, color: '#f59e0b' },
  { id: 'oil', name: '沙拉油', s: 0.5, color: '#eab308' },
  { id: 'iron', name: '鐵塊', s: 0.11, color: '#64748b' },
];

export const HeatSim: React.FC<SimProps> = ({
  mode,
  activePresetId,
  presetTrigger,
  isDark,
  onMissionComplete,
  onStatusUpdate,
}) => {
  const [subMode, setSubMode] = useState<'specific' | 'mix' | 'phase'>('specific');

  // Specific heat dual burner
  const [massA, setMassA] = useState(100); // water s=1.0
  const [massB, setMassB] = useState(100);
  const [subBIdx, setSubBIdx] = useState(0); // sand
  const [heating, setHeating] = useState(false);
  const [heatTime, setHeatTime] = useState(0); // 0..60 sec

  // Thermal equilibrium mix
  const [coldMass, setColdMass] = useState(200);
  const [coldTemp] = useState(20);
  const [hotMass, setHotMass] = useState(150);
  const [hotTemp] = useState(80);
  const [mixed, setMixed] = useState(false);

  // Phase change heating curve
  const [phaseSpeed, setPhaseSpeed] = useState(1.5);
  const [phaseRunning, setPhaseRunning] = useState(false);
  const [phaseEnergy, setPhaseEnergy] = useState(0); // 0..1000 arbitrary cal units

  const triggeredRef = useRef<string | null>(null);
  const lastFrameRef = useRef(0);

  useEffect(() => {
    triggeredRef.current = null;
    setHeating(false);
    setHeatTime(0);
    setMixed(false);
    setPhaseRunning(false);
    setPhaseEnergy(0);

    if (mode === 'mission-1') {
      setSubMode('specific');
      setMassA(100);
      setMassB(100);
      setSubBIdx(0);
    } else if (mode === 'mission-2') {
      setSubMode('mix');
      setColdMass(200);
      setHotMass(180);
    } else if (mode === 'mission-3') {
      setSubMode('phase');
      setPhaseSpeed(2);
    }
  }, [mode]);

  useEffect(() => {
    if (mode !== 'sandbox' || !activePresetId) return;
    setHeating(false);
    setHeatTime(0);
    setMixed(false);
    if (activePresetId === 'water-vs-oil') {
      setSubMode('specific');
      setSubBIdx(1);
      setMassA(100);
      setMassB(100);
      setHeating(true);
    } else if (activePresetId === 'water-vs-iron') {
      setSubMode('specific');
      setSubBIdx(2);
      setMassA(100);
      setMassB(100);
      setHeating(true);
    } else if (activePresetId === 'mix-equal') {
      setSubMode('mix');
      setColdMass(150);
      setHotMass(150);
      setMixed(true);
    } else if (activePresetId === 'phase-full') {
      setSubMode('phase');
      setPhaseEnergy(0);
      setPhaseSpeed(2.5);
      setPhaseRunning(true);
    }
  }, [mode, activePresetId, presetTrigger]);

  // Physics calculations
  const subB = SUBSTANCES[subBIdx];
  const powerCalPerSec = 200; // 200 cal/s burner
  const tempWater = Math.min(100, 20 + (powerCalPerSec * heatTime) / (massA * 1.0));
  const tempB = Math.min(180, 20 + (powerCalPerSec * heatTime) / (massB * subB.s));

  const eqTemp = calcThermalEquilibrium(coldMass, 1.0, coldTemp, hotMass, 1.0, hotTemp);

  // Piecewise phase curve (energy 0..1000):
  // 0..100: ice -20 -> 0°C
  // 100..260: melting plateau at 0°C (solid+liquid)
  // 260..520: water 0 -> 100°C
  // 520..840: boiling plateau at 100°C (liquid+gas)
  // 840..1000: steam 100 -> 130°C
  const getPhaseState = (e: number): { temp: number; label: string } => {
    if (e < 100) return { temp: -20 + (e / 100) * 20, label: '固態（冰塊升溫中）' };
    if (e < 260) return { temp: 0, label: '0°C 熔點平台（固液共存・吸收熔化熱）' };
    if (e < 520) return { temp: ((e - 260) / 260) * 100, label: '液態（純水升溫中）' };
    if (e < 840) return { temp: 100, label: '100°C 沸點平台（液氣共存・吸收汽化熱）' };
    return { temp: 100 + ((e - 840) / 160) * 30, label: '氣態（水蒸氣升溫中）' };
  };
  const phaseNow = getPhaseState(phaseEnergy);

  // Mission checks
  useEffect(() => {
    if (mode === 'mission-1') {
      const diff = tempB - tempWater;
      const ok = massA === 100 && massB === 100 && diff >= 40;
      onStatusUpdate({
        progressText: ok
          ? `完成！沙子比水高出 ${diff.toFixed(1)}°C，比熱小升溫快超多！`
          : `目前沙子與水溫差 ${diff.toFixed(1)}°C（目標：質量皆 100g 且溫差 ≥ 40°C）`,
        progressRatio: Math.min(1, Math.max(0.08, diff / 40)),
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm1') {
        triggeredRef.current = 'm1';
        setHeating(false);
        setTimeout(() => onMissionComplete(1), 400);
      }
    } else if (mode === 'mission-2') {
      const ok = mixed && Math.abs(eqTemp - 40) <= 1.0;
      onStatusUpdate({
        progressText: !mixed
          ? `調整熱水質量後按下「倒入混合」（目標平衡溫 40°C）`
          : ok
            ? `完美調溫！混合後熱平衡溫度 ${eqTemp.toFixed(1)}°C！`
            : `混合後為 ${eqTemp.toFixed(1)}°C（目標 40°C），點擊重置再試！`,
        progressRatio: mixed ? Math.max(0.2, 1 - Math.abs(eqTemp - 40) / 30) : 0.25,
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm2') {
        triggeredRef.current = 'm2';
        setTimeout(() => onMissionComplete(2), 500);
      }
    } else if (mode === 'mission-3') {
      const ok = phaseNow.temp >= 105;
      onStatusUpdate({
        progressText: ok
          ? '成功走完兩大潛熱水平平台，進入水蒸氣狀態！'
          : `目前：${phaseNow.temp.toFixed(1)}°C — ${phaseNow.label}`,
        progressRatio: Math.min(1, phaseEnergy / 880),
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm3') {
        triggeredRef.current = 'm3';
        setPhaseRunning(false);
        setTimeout(() => onMissionComplete(3), 400);
      }
    } else {
      onStatusUpdate({
        progressText:
          subMode === 'specific'
            ? `水 ${tempWater.toFixed(1)}°C vs ${subB.name} ${tempB.toFixed(1)}°C`
            : subMode === 'mix'
              ? `熱平衡公式計算結果：${eqTemp.toFixed(1)}°C`
              : `${phaseNow.temp.toFixed(1)}°C（${phaseNow.label}）`,
        progressRatio: 1,
        isGoalMet: true,
      });
    }
  }, [mode, subMode, massA, massB, tempWater, tempB, subB.name, mixed, eqTemp, phaseNow, phaseEnergy, onMissionComplete, onStatusUpdate]);

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, timeSec: number) => {
    const dt = lastFrameRef.current ? Math.min(0.05, timeSec - lastFrameRef.current) : 0.016;
    lastFrameRef.current = timeSec;

    if (subMode === 'specific' && heating) {
      setHeatTime((prev) => Math.min(30, prev + dt * 2.2));
    }
    if (subMode === 'phase' && phaseRunning) {
      setPhaseEnergy((prev) => Math.min(980, prev + dt * 95 * phaseSpeed));
    }

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = isDark ? '#0f172a' : '#f8fafc';
    ctx.fillRect(0, 0, w, h);

    if (subMode === 'specific') {
      // Two beakers on left, live T-t curve on right
      const drawBeaker = (bx: number, label: string, temp: number, color: string, mass: number) => {
        const bw = 64;
        const bh = 86;
        const by = 145;
        ctx.fillStyle = `${color}38`;
        ctx.fillRect(bx - bw / 2 + 3, by + 26, bw - 6, bh - 28);
        ctx.strokeStyle = isDark ? '#94a3b8' : '#334155';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(bx - bw / 2, by, bw, bh);

        // Thermometer
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(bx + 14, by - 26, 8, 95);
        const fillH = Math.min(82, Math.max(8, (temp / 150) * 82));
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(bx + 16, by + 67 - fillH, 4, fillH);

        // Flame when heating
        if (heating) {
          const flick = Math.sin(timeSec * 18 + bx) * 4;
          ctx.fillStyle = '#f97316';
          ctx.beginPath();
          ctx.moveTo(bx, by + bh + 6);
          ctx.quadraticCurveTo(bx + 16, by + bh + 28 + flick, bx, by + bh + 44);
          ctx.quadraticCurveTo(bx - 16, by + bh + 28 - flick, bx, by + bh + 6);
          ctx.fill();
        }

        ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
        ctx.font = '700 12px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${label} (${mass}g)`, bx, by - 36);
        ctx.fillStyle = color;
        ctx.font = '700 14px "JetBrains Mono", monospace';
        ctx.fillText(`${temp.toFixed(1)}°C`, bx, by + bh + 62);
      };

      drawBeaker(w * 0.14, '純水 s=1.0', tempWater, '#06b6d4', massA);
      drawBeaker(w * 0.34, `${subB.name} s=${subB.s}`, tempB, subB.color, massB);

      // Right side T-t curve
      const gx = w * 0.5;
      const gy = 36;
      const gw = w - gx - 24;
      const gh = h - 76;
      ctx.fillStyle = isDark ? '#1e293b' : '#ffffff';
      ctx.strokeStyle = isDark ? '#334155' : '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(gx, gy, gw, gh, 14);
      ctx.fill();
      ctx.stroke();

      const px0 = gx + 38;
      const py0 = gy + 28;
      const pw = gw - 52;
      const ph = gh - 58;
      const mapX = (t: number) => px0 + (t / 30) * pw;
      const mapY = (T: number) => py0 + ph - ((Math.min(160, T) - 0) / 160) * ph;

      ctx.strokeStyle = isDark ? '#64748b' : '#475569';
      ctx.beginPath();
      ctx.moveTo(px0, py0);
      ctx.lineTo(px0, py0 + ph);
      ctx.lineTo(px0 + pw, py0 + ph);
      ctx.stroke();

      ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
      ctx.font = '700 11px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('溫度-時間曲線（越陡比熱越小！）', gx + 12, gy + 18);

      // Draw water curve
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(mapX(0), mapY(20));
      ctx.lineTo(mapX(heatTime), mapY(tempWater));
      ctx.stroke();

      // Draw substance B curve
      ctx.strokeStyle = subB.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(mapX(0), mapY(20));
      ctx.lineTo(mapX(heatTime), mapY(tempB));
      ctx.stroke();
      return;
    }

    if (subMode === 'mix') {
      // Cold + Hot tanks -> Mixed tank
      const cx = w / 2;
      const drawCup = (x: number, y: number, title: string, m: number, T: number, color: string) => {
        ctx.fillStyle = `${color}40`;
        ctx.fillRect(x - 42, y + 25, 84, 75);
        ctx.strokeStyle = isDark ? '#94a3b8' : '#334155';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(x - 44, y, 88, 102);
        ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
        ctx.font = '700 13px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(title, x, y - 10);
        ctx.fillStyle = color;
        ctx.font = '700 15px "JetBrains Mono", monospace';
        ctx.fillText(`${T.toFixed(1)}°C`, x, y + 60);
        ctx.fillStyle = isDark ? '#cbd5e1' : '#475569';
        ctx.font = '600 11px "JetBrains Mono", monospace';
        ctx.fillText(`${m} g`, x, y + 82);
      };

      if (!mixed) {
        drawCup(cx - 110, 110, '冷水杯', coldMass, coldTemp, '#0ea5e9');
        drawCup(cx + 110, 110, '熱水杯', hotMass, hotTemp, '#f43f5e');
        ctx.fillStyle = isDark ? '#94a3b8' : '#475569';
        ctx.font = '800 28px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('+', cx, 168);
      } else {
        drawCup(cx, 110, '混合後達成熱平衡！', coldMass + hotMass, eqTemp, '#8b5cf6');
        ctx.fillStyle = '#10b981';
        ctx.font = '700 13px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          `吸熱 ${Math.round(coldMass * (eqTemp - coldTemp))} cal ＝ 放熱 ${Math.round(hotMass * (hotTemp - eqTemp))} cal`,
          cx,
          250
        );
      }
      return;
    }

    // Phase change heating curve
    const padL = 56;
    const padR = 28;
    const padT = 44;
    const padB = 46;
    const pw = w - padL - padR;
    const ph = h - padT - padB;
    const mapX = (e: number) => padL + (e / 1000) * pw;
    const mapY = (T: number) => padT + ph - ((T + 30) / 170) * ph;

    // Plateau highlight bands
    ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.fillRect(mapX(100), padT, mapX(260) - mapX(100), ph);
    ctx.fillStyle = 'rgba(244, 63, 94, 0.12)';
    ctx.fillRect(mapX(520), padT, mapX(840) - mapX(520), ph);

    // Axes
    ctx.strokeStyle = isDark ? '#64748b' : '#475569';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + ph);
    ctx.lineTo(padL + pw, padT + ph);
    ctx.stroke();

    // 0°C and 100°C horizontal reference lines
    [0, 100].forEach((tMark) => {
      const y = mapY(tMark);
      ctx.strokeStyle = isDark ? '#334155' : '#cbd5e1';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + pw, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = isDark ? '#94a3b8' : '#475569';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`${tMark}°C`, padL - 8, y + 4);
    });

    // Ghost full curve
    ctx.strokeStyle = isDark ? '#334155' : '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let e = 0; e <= 1000; e += 10) {
      const pt = getPhaseState(e).temp;
      if (e === 0) ctx.moveTo(mapX(e), mapY(pt));
      else ctx.lineTo(mapX(e), mapY(pt));
    }
    ctx.stroke();

    // Active traced curve
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let e = 0; e <= phaseEnergy; e += 8) {
      const pt = getPhaseState(e).temp;
      if (e === 0) ctx.moveTo(mapX(e), mapY(pt));
      else ctx.lineTo(mapX(e), mapY(pt));
    }
    ctx.lineTo(mapX(phaseEnergy), mapY(phaseNow.temp));
    ctx.stroke();

    // Current dot
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(mapX(phaseEnergy), mapY(phaseNow.temp), 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
    ctx.font = '700 12px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('熔化平台 (0°C)', (mapX(100) + mapX(260)) / 2, padT + 18);
    ctx.fillText('沸騰平台 (100°C)', (mapX(520) + mapX(840)) / 2, padT + 18);
    ctx.fillText(`目前：${phaseNow.temp.toFixed(1)}°C ｜ ${phaseNow.label}`, w / 2, h - 14);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-7 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {mode === 'sandbox' && (
              <>
                <OverlayToggle label="比熱對決" active={subMode === 'specific'} onClick={() => setSubMode('specific')} />
                <OverlayToggle label="熱平衡混合" active={subMode === 'mix'} onClick={() => setSubMode('mix')} />
                <OverlayToggle label="三態加熱曲線" active={subMode === 'phase'} onClick={() => setSubMode('phase')} />
              </>
            )}
          </div>
          {subMode === 'specific' && (
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setHeating((v) => !v);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white cursor-pointer ${
                heating ? 'bg-slate-700' : 'bg-rose-600 hover:bg-rose-500'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              {heating ? '暫停點火' : '開始點火加熱'}
            </button>
          )}
          {subMode === 'phase' && (
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setPhaseRunning((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
            >
              <Flame className="w-3.5 h-3.5" />
              {phaseRunning ? '暫停加熱' : '啟動加熱冰塊'}
            </button>
          )}
        </div>

        <HiDPICanvas
          height={350}
          onDraw={draw}
          className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden"
        />

        {subMode === 'specific' && (
          <div className="grid grid-cols-3 gap-2.5">
            <MetricCard label="純水溫度" value={`${tempWater.toFixed(1)} °C`} accent="#06B6D4" />
            <MetricCard label={`${subB.name}溫度`} value={`${tempB.toFixed(1)} °C`} accent={subB.color} />
            <MetricCard label="溫差 ΔT" value={`${(tempB - tempWater).toFixed(1)} °C`} accent="#F43F5E" />
          </div>
        )}
        {subMode === 'mix' && (
          <div className="grid grid-cols-3 gap-2.5">
            <MetricCard label="冷水" value={`${coldMass}g · ${coldTemp}°C`} accent="#0EA5E9" />
            <MetricCard label="熱水" value={`${hotMass}g · ${hotTemp}°C`} accent="#F43F5E" />
            <MetricCard label="平衡溫度" value={mixed ? `${eqTemp.toFixed(1)} °C` : '待混合'} accent="#8B5CF6" />
          </div>
        )}
        {subMode === 'phase' && (
          <div className="grid grid-cols-2 gap-2.5">
            <MetricCard label="目前溫度" value={`${phaseNow.temp.toFixed(1)} °C`} accent="#F43F5E" />
            <MetricCard label="物質狀態" value={phaseNow.label} accent="#06B6D4" />
          </div>
        )}
      </div>

      <div className="lg:col-span-5 space-y-4 bg-slate-50/80 dark:bg-slate-950/50 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800">
        {subMode === 'specific' && (
          <>
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-100">比熱實驗爐火控制</h3>
              <button
                type="button"
                onClick={() => {
                  setHeating(false);
                  setHeatTime(0);
                }}
                className="text-xs font-semibold text-slate-500 inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                冷卻重置
              </button>
            </div>
            {mode === 'sandbox' && (
              <div className="grid grid-cols-3 gap-2">
                {SUBSTANCES.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setSubBIdx(idx);
                      setHeatTime(0);
                    }}
                    className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                      subBIdx === idx
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {s.name} (s={s.s})
                  </button>
                ))}
              </div>
            )}
            <SliderControl label="純水質量" value={massA} min={50} max={200} step={10} unit="g" accentColor="#06B6D4" onChange={setMassA} />
            <SliderControl label={`${subB.name}質量`} value={massB} min={50} max={200} step={10} unit="g" accentColor="#F59E0B" onChange={setMassB} />
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setHeating((v) => !v);
              }}
              className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md cursor-pointer"
            >
              <Flame className="w-4 h-4" />
              {heating ? '暫停加熱' : '點火加熱觀察斜率'}
            </button>
          </>
        )}

        {subMode === 'mix' && (
          <>
            <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-100">冷熱水混合調溫</h3>
            <SliderControl
              label="冷水質量 (20°C)"
              value={coldMass}
              min={50}
              max={300}
              step={10}
              unit="g"
              accentColor="#0EA5E9"
              disabled={mode === 'mission-2' || mixed}
              onChange={setColdMass}
            />
            <SliderControl
              label="熱水質量 (80°C)"
              value={hotMass}
              min={20}
              max={300}
              step={10}
              unit="g"
              accentColor="#F43F5E"
              disabled={mixed}
              onChange={setHotMass}
            />
            {!mixed ? (
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setMixed(true);
                }}
                className="w-full py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md cursor-pointer"
              >
                <Play className="w-4 h-4" />
                倒入混合測熱平衡！
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setMixed(false)}
                className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                重新調配水量
              </button>
            )}
          </>
        )}

        {subMode === 'phase' && (
          <>
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                <Snowflake className="w-4 h-4 text-cyan-500" />
                三態潛熱加熱台
              </h3>
              <button
                type="button"
                onClick={() => {
                  setPhaseRunning(false);
                  setPhaseEnergy(0);
                }}
                className="text-xs font-semibold text-slate-500 inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                回到 -20°C 冰塊
              </button>
            </div>
            <SliderControl
              label="加熱倍速"
              value={phaseSpeed}
              min={0.5}
              max={4.0}
              step={0.5}
              unit="x"
              accentColor="#F43F5E"
              onChange={setPhaseSpeed}
              formatValue={(v) => v.toFixed(1)}
            />
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setPhaseRunning((v) => !v);
              }}
              className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md cursor-pointer"
            >
              <Flame className="w-4 h-4" />
              {phaseRunning ? '暫停加熱' : '開始加熱（觀察 0°C 與 100°C 平台）'}
            </button>
          </>
        )}
      </div>
    </div>
  );
};
