import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Droplets, RotateCcw } from 'lucide-react';
import { HiDPICanvas, MetricCard, OverlayToggle, SliderControl } from '../components/Controls';
import { calcDensity, getBuoyancyState } from '../physics/engines';
import type { SimProps } from '../types/physics';
import { sound } from '../utils/sound';

export const DensitySim: React.FC<SimProps> = ({
  mode,
  activePresetId,
  presetTrigger,
  isDark,
  onMissionComplete,
  onStatusUpdate,
}) => {
  const [mass, setMass] = useState(40);
  const [volume, setVolume] = useState(20);
  const [liquidDensity, setLiquidDensity] = useState(1.0);
  const [submerged, setSubmerged] = useState(true);
  const [showMVGraph, setShowMVGraph] = useState(true);
  const [showLabels, setShowLabels] = useState(true);

  const triggeredRef = useRef<string | null>(null);
  const animYRef = useRef(180);

  // Configure initial state per mission
  useEffect(() => {
    triggeredRef.current = null;
    if (mode === 'mission-1') {
      setMass(40);
      setVolume(20);
      setLiquidDensity(1.0);
      setSubmerged(false);
    } else if (mode === 'mission-2') {
      setMass(25);
      setVolume(20); // D = 1.25 fixed target
      setLiquidDensity(1.0);
      setSubmerged(true);
    } else if (mode === 'mission-3') {
      setMass(100);
      setVolume(20);
      setLiquidDensity(1.0);
      setSubmerged(true);
      setShowMVGraph(true);
    }
  }, [mode]);

  // Apply sandbox presets
  useEffect(() => {
    if (mode !== 'sandbox' || !activePresetId) return;
    setSubmerged(true);
    if (activePresetId === 'ice-water') {
      setMass(18.4);
      setVolume(20);
      setLiquidDensity(1.0);
    } else if (activePresetId === 'iron-mercury') {
      setMass(158);
      setVolume(20);
      setLiquidDensity(13.6);
    } else if (activePresetId === 'salt-egg') {
      setMass(21.6);
      setVolume(20);
      setLiquidDensity(1.18);
    } else if (activePresetId === 'gold-sink') {
      setMass(193);
      setVolume(10);
      setLiquidDensity(1.0);
    }
  }, [mode, activePresetId, presetTrigger]);

  const density = calcDensity(mass, volume);
  const state = getBuoyancyState(density, liquidDensity);
  const submergedFraction = !submerged ? 0 : state === 'float' ? Math.min(1, density / liquidDensity) : 1;
  const baseWaterVol = 50;
  const displacedVol = volume * submergedFraction;
  const waterLevelVol = baseWaterVol + displacedVol;

  // Evaluate mission status
  useEffect(() => {
    if (mode === 'mission-1') {
      const dist = Math.abs(density - 2.7);
      const ok = submerged && dist <= 0.06;
      const ratio = submerged ? Math.max(0.2, 1 - Math.min(1, dist / 2.5)) : 0.1;
      onStatusUpdate({
        progressText: !submerged
          ? '先點擊「投入量筒」測量體積，再將密度調為 2.7 g/cm³'
          : ok
            ? '密度已達 2.7 g/cm³（鋁塊）！點擊「提交鑑定」過關！'
            : `目前密度 ${density.toFixed(2)} g/cm³（目標：2.70 g/cm³）`,
        progressRatio: ratio,
        isGoalMet: ok,
      });
    } else if (mode === 'mission-2') {
      const dist = Math.abs(liquidDensity - 1.25);
      const ok = dist <= 0.03;
      onStatusUpdate({
        progressText: ok
          ? '完美懸浮！D物 = D液 = 1.25 g/cm³'
          : `目前狀態：${state === 'sink' ? '沉底（液體密度太小）' : '浮起（液體密度太大）'}`,
        progressRatio: Math.max(0.1, 1 - dist / 0.8),
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm2') {
        triggeredRef.current = 'm2';
        setTimeout(() => onMissionComplete(2), 450);
      }
    } else if (mode === 'mission-3') {
      const dist = Math.abs(density - 8.9);
      const massOk = mass >= 150;
      const ok = dist <= 0.18 && massOk;
      onStatusUpdate({
        progressText: !massOk
          ? `質量需 ≥ 150 g（目前 ${mass.toFixed(0)} g），且斜率須達 8.9 g/cm³`
          : ok
            ? '精準落在純銅 M-V 斜線上！'
            : `目前斜率 ${density.toFixed(2)} g/cm³（目標純銅：8.90 g/cm³）`,
        progressRatio: massOk ? Math.max(0.2, 1 - dist / 6) : Math.min(0.5, mass / 300),
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm3') {
        triggeredRef.current = 'm3';
        setTimeout(() => onMissionComplete(3), 450);
      }
    } else {
      onStatusUpdate({
        progressText: `自由沙盒：D物 = ${density.toFixed(2)} vs D液 = ${liquidDensity.toFixed(2)} → ${
          state === 'float' ? '浮體' : state === 'suspend' ? '懸浮' : '沉體'
        }`,
        progressRatio: 1,
        isGoalMet: true,
      });
    }
  }, [mode, density, liquidDensity, mass, submerged, state, onMissionComplete, onStatusUpdate]);

  const handleSubmitM1 = () => {
    if (submerged && Math.abs(density - 2.7) <= 0.06) {
      if (triggeredRef.current !== 'm1') {
        triggeredRef.current = 'm1';
        onMissionComplete(1);
      }
    } else {
      sound.playAlert();
    }
  };

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, timeSec: number) => {
    ctx.clearRect(0, 0, w, h);

    // Background
    ctx.fillStyle = isDark ? '#0f172a' : '#f8fafc';
    ctx.fillRect(0, 0, w, h);

    const cylX = showMVGraph ? w * 0.25 : w * 0.5;
    const cylW = Math.min(150, w * 0.28);
    const cylH = h - 90;
    const cylTop = 48;
    const cylBottom = cylTop + cylH;

    // Liquid color based on liquidDensity
    const isMercury = liquidDensity >= 10;
    const liqColor = isMercury
      ? isDark
        ? 'rgba(148, 163, 184, 0.72)'
        : 'rgba(148, 163, 184, 0.58)'
      : liquidDensity > 1.1
        ? 'rgba(14, 165, 233, 0.42)'
        : 'rgba(56, 189, 248, 0.34)';

    // Water height (0..100 mL mapped to cylH)
    const volToY = (ml: number) => cylBottom - (Math.min(100, ml) / 100) * (cylH - 18);
    const waterY = volToY(waterLevelVol);

    // Draw liquid body
    ctx.save();
    ctx.fillStyle = liqColor;
    ctx.beginPath();
    ctx.roundRect(cylX - cylW / 2 + 4, waterY, cylW - 8, cylBottom - waterY - 4, [0, 0, 10, 10]);
    ctx.fill();

    // Water surface wave
    ctx.strokeStyle = isMercury ? '#94a3b8' : '#0284c7';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let x = cylX - cylW / 2 + 4; x <= cylX + cylW / 2 - 4; x += 4) {
      const wave = Math.sin(x * 0.08 + timeSec * 3.5) * 1.8;
      if (x === cylX - cylW / 2 + 4) ctx.moveTo(x, waterY + wave);
      else ctx.lineTo(x, waterY + wave);
    }
    ctx.stroke();
    ctx.restore();

    // Object radius scaled softly by volume
    const objR = 16 + Math.sqrt(volume) * 2.2;
    let targetY = cylTop - 16;
    if (submerged) {
      if (state === 'float') {
        const subRatio = Math.min(1, density / liquidDensity);
        targetY = waterY + (subRatio - 0.5) * objR * 1.6 + Math.sin(timeSec * 3) * 2.5;
      } else if (state === 'suspend') {
        targetY = (waterY + cylBottom) / 2 + Math.sin(timeSec * 2) * 3;
      } else {
        targetY = cylBottom - objR - 6;
      }
    }
    animYRef.current += (targetY - animYRef.current) * 0.14;

    // Draw object sphere/block
    const objY = animYRef.current;
    const grad = ctx.createRadialGradient(cylX - objR * 0.3, objY - objR * 0.3, 3, cylX, objY, objR);
    if (density >= 15) {
      grad.addColorStop(0, '#fef08a');
      grad.addColorStop(1, '#ca8a04');
    } else if (density >= 7) {
      grad.addColorStop(0, '#fdba74');
      grad.addColorStop(1, '#c2410c');
    } else if (density <= 0.96) {
      grad.addColorStop(0, '#e0f2fe');
      grad.addColorStop(1, '#7dd3fc');
    } else {
      grad.addColorStop(0, '#cbd5e1');
      grad.addColorStop(1, '#475569');
    }
    ctx.save();
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cylX, objY, objR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isDark ? '#f8fafc' : '#1e293b';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = density <= 0.96 ? '#0f172a' : '#ffffff';
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`D=${density.toFixed(2)}`, cylX, objY + 4);
    ctx.restore();

    // Draw glass cylinder outline & graduation ticks
    ctx.save();
    ctx.strokeStyle = isDark ? '#94a3b8' : '#334155';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cylX - cylW / 2, cylTop);
    ctx.lineTo(cylX - cylW / 2, cylBottom - 10);
    ctx.quadraticCurveTo(cylX - cylW / 2, cylBottom, cylX - cylW / 2 + 10, cylBottom);
    ctx.lineTo(cylX + cylW / 2 - 10, cylBottom);
    ctx.quadraticCurveTo(cylX + cylW / 2, cylBottom, cylX + cylW / 2, cylBottom - 10);
    ctx.lineTo(cylX + cylW / 2, cylTop);
    ctx.stroke();

    // Graduation marks every 10 mL
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.fillStyle = isDark ? '#94a3b8' : '#475569';
    ctx.textAlign = 'right';
    for (let ml = 10; ml <= 100; ml += 10) {
      const y = volToY(ml);
      const major = ml % 20 === 0;
      ctx.beginPath();
      ctx.moveTo(cylX - cylW / 2, y);
      ctx.lineTo(cylX - cylW / 2 + (major ? 14 : 8), y);
      ctx.lineWidth = major ? 1.8 : 1;
      ctx.stroke();
      if (major) {
        ctx.fillText(`${ml}`, cylX - cylW / 2 - 6, y + 3);
      }
    }

    // Highlight V1 and V2
    if (showLabels) {
      const yV1 = volToY(baseWaterVol);
      ctx.strokeStyle = '#94a3b8';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(cylX - cylW / 2, yV1);
      ctx.lineTo(cylX + cylW / 2 + 12, yV1);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.textAlign = 'left';
      ctx.fillStyle = isDark ? '#cbd5e1' : '#475569';
      ctx.fillText(`原水位 ${baseWaterVol} mL`, cylX + cylW / 2 + 14, yV1 + 3);

      if (submerged && displacedVol > 0.5) {
        ctx.fillStyle = '#0284c7';
        ctx.font = '700 11px "Noto Sans TC", sans-serif';
        ctx.fillText(`水位 ${waterLevelVol.toFixed(1)} mL (+${displacedVol.toFixed(1)})`, cylX + cylW / 2 + 14, waterY + 3);
      }

      // Target suspension band in Mission 2
      if (mode === 'mission-2') {
        ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
        ctx.fillRect(cylX - cylW / 2 + 4, (waterY + cylBottom) / 2 - 22, cylW - 8, 44);
        ctx.fillStyle = '#10b981';
        ctx.font = '700 11px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('懸浮目標區', cylX, (waterY + cylBottom) / 2 - 26);
      }
    }
    ctx.restore();

    // Right side: Live M-V Slope Graph
    if (showMVGraph) {
      const gx = w * 0.56;
      const gy = 48;
      const gw = w - gx - 28;
      const gh = h - 98;

      ctx.save();
      ctx.fillStyle = isDark ? '#1e293b' : '#ffffff';
      ctx.strokeStyle = isDark ? '#334155' : '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(gx, gy, gw, gh, 14);
      ctx.fill();
      ctx.stroke();

      const padL = 42;
      const padB = 34;
      const padT = 24;
      const padR = 16;
      const plotX = gx + padL;
      const plotY = gy + padT;
      const plotW = gw - padL - padR;
      const plotH = gh - padT - padB;

      const maxV = 40;
      const maxM = 280;
      const mapV = (v: number) => plotX + (Math.min(maxV, v) / maxV) * plotW;
      const mapM = (m: number) => plotY + plotH - (Math.min(maxM, m) / maxM) * plotH;

      // Axes
      ctx.strokeStyle = isDark ? '#64748b' : '#475569';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(plotX, plotY);
      ctx.lineTo(plotX, plotY + plotH);
      ctx.lineTo(plotX + plotW, plotY + plotH);
      ctx.stroke();

      ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
      ctx.font = '700 11px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('M-V 關係圖（斜率 = 密度 D）', gx + 14, gy + 17);
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.fillText('M(g)', plotX - 34, plotY + 6);
      ctx.textAlign = 'right';
      ctx.fillText('V(cm³)', plotX + plotW, plotY + plotH + 22);

      // Reference density slope lines
      const refs = [
        { d: 1.0, label: '水 1.0', color: '#38bdf8' },
        { d: 2.7, label: '鋁 2.7', color: '#94a3b8' },
        { d: 8.9, label: '銅 8.9', color: '#f59e0b' },
      ];
      refs.forEach((r) => {
        const vEnd = Math.min(maxV, maxM / r.d);
        const mEnd = vEnd * r.d;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = mode === 'mission-3' && r.d === 8.9 ? 2.5 : 1.5;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(mapV(0), mapM(0));
        ctx.lineTo(mapV(vEnd), mapM(mEnd));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = r.color;
        ctx.font = '700 10px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(r.label, Math.min(plotX + plotW - 36, mapV(vEnd) - 18), Math.max(plotY + 12, mapM(mEnd) - 5));
      });

      // Current sample line + dot
      const px = mapV(volume);
      const py = mapM(mass);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(mapV(0), mapM(0));
      ctx.lineTo(px, py);
      ctx.stroke();

      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`(${volume}, ${mass.toFixed(0)})`, px, py - 10);
      ctx.restore();
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left Canvas */}
      <div className="lg:col-span-7 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            <OverlayToggle label="M-V 斜率圖" active={showMVGraph} onClick={() => setShowMVGraph((v) => !v)} />
            <OverlayToggle label="水位標示" active={showLabels} onClick={() => setShowLabels((v) => !v)} />
          </div>
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              setSubmerged((s) => !s);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-cyan-600 hover:bg-cyan-500 text-white shadow-xs cursor-pointer"
          >
            <Droplets className="w-3.5 h-3.5" />
            {submerged ? '拉出量筒' : '投入量筒測量'}
          </button>
        </div>

        <HiDPICanvas
          height={370}
          onDraw={draw}
          className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden"
        />

        <div className="grid grid-cols-3 gap-2.5">
          <MetricCard
            label="物體密度 D = M/V"
            value={`${density.toFixed(2)} g/cm³`}
            accent="#F59E0B"
            highlight={
              (mode === 'mission-1' && Math.abs(density - 2.7) <= 0.06) ||
              (mode === 'mission-3' && Math.abs(density - 8.9) <= 0.18 && mass >= 150)
            }
          />
          <MetricCard
            label="量筒讀數 V2"
            value={`${waterLevelVol.toFixed(1)} mL`}
            sub={`排開液體 ${displacedVol.toFixed(1)} cm³`}
            accent="#06B6D4"
          />
          <MetricCard
            label="浮沉狀態"
            value={!submerged ? '尚未投入' : state === 'float' ? '浮體' : state === 'suspend' ? '懸浮' : '沉體'}
            sub={`液體 D = ${liquidDensity.toFixed(2)}`}
            accent={state === 'suspend' ? '#10B981' : '#64748B'}
          />
        </div>
      </div>

      {/* Right Control Panel */}
      <div className="lg:col-span-5 space-y-4 bg-slate-50/80 dark:bg-slate-950/50 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800">
        <div className="flex items-center justify-between">
          <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-100">實驗參數控制台</h3>
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              setMass(mode === 'mission-2' ? 25 : 40);
              setVolume(20);
              setLiquidDensity(1.0);
              setSubmerged(mode !== 'mission-1');
            }}
            className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            重置
          </button>
        </div>

        <SliderControl
          label="物體質量 M"
          value={mass}
          min={5}
          max={260}
          step={1}
          unit="g"
          accentColor="#F59E0B"
          disabled={mode === 'mission-2'}
          onChange={setMass}
          helperText={mode === 'mission-2' ? '本關目標球體質量固定 25 g' : '調整天平秤得的物體質量'}
        />

        <SliderControl
          label="物體體積 V"
          value={volume}
          min={5}
          max={35}
          step={1}
          unit="cm³"
          accentColor="#0EA5E9"
          disabled={mode === 'mission-2'}
          onChange={setVolume}
          helperText={mode === 'mission-2' ? '本關目標球體體積固定 20 cm³ (D = 1.25)' : '完全浸入時量筒上升的體積'}
        />

        <SliderControl
          label="液體密度 D液"
          value={liquidDensity}
          min={0.6}
          max={mode === 'sandbox' ? 14.0 : 2.5}
          step={0.05}
          unit="g/cm³"
          accentColor="#06B6D4"
          disabled={mode === 'mission-1' || mode === 'mission-3'}
          onChange={setLiquidDensity}
          formatValue={(v) => v.toFixed(2)}
          helperText="酒精 0.8 ｜ 純水 1.0 ｜ 濃鹽水 1.2 ｜ 水銀 13.6"
        />

        {mode === 'mission-1' && (
          <button
            type="button"
            onClick={handleSubmitM1}
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            提交鑑定：確認為鋁塊 (2.7 g/cm³)
          </button>
        )}

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 text-xs text-slate-600 dark:text-slate-300 space-y-1">
          <div className="font-bold text-slate-800 dark:text-white">常見物質密度參考</div>
          <div className="grid grid-cols-2 gap-1 font-mono text-[11px]">
            <span>冰：0.92 g/cm³</span>
            <span>純水：1.00 g/cm³</span>
            <span>鋁：2.70 g/cm³</span>
            <span>鐵：7.90 g/cm³</span>
            <span>銅：8.90 g/cm³</span>
            <span>水銀：13.6 g/cm³</span>
          </div>
        </div>
      </div>
    </div>
  );
};
