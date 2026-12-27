import React, { useEffect, useRef, useState } from 'react';
import { drawArrow, HiDPICanvas, MetricCard, OverlayToggle, SliderControl } from '../components/Controls';
import { calcBuoyancyForce, calcLiquidPressure, calcPascalOutputForce } from '../physics/engines';
import type { SimProps } from '../types/physics';

export const PressureBuoyancySim: React.FC<SimProps> = ({
  mode,
  activePresetId,
  presetTrigger,
  isDark,
  onMissionComplete,
  onStatusUpdate,
}) => {
  const [subMode, setSubMode] = useState<'pascal' | 'archimedes' | 'submarine'>('archimedes');

  // Pascal hydraulic lift
  const [area1, setArea1] = useState(25); // cm^2
  const [inputForce, setInputForce] = useState(80); // kgw
  const area2 = 100;
  const carWeight = 1000;

  // Archimedes spring scale
  const [depthPct, setDepthPct] = useState(0); // 0..160%
  const [liqDensity, setLiqDensity] = useState(1.0);
  const objWeight = 200; // gw
  const objVol = 80; // cm^3

  // Submarine ballast
  const [ballastWater, setBallastWater] = useState(200); // 0..600 gw
  const subEmptyWeight = 630;
  const subVol = 1000;
  const seaDensity = 1.03;

  const [showVectors, setShowVectors] = useState(true);
  const subYRef = useRef(120);
  const triggeredRef = useRef<string | null>(null);

  useEffect(() => {
    triggeredRef.current = null;
    if (mode === 'mission-1') {
      setSubMode('pascal');
      setArea1(25);
      setInputForce(80);
    } else if (mode === 'mission-2') {
      setSubMode('archimedes');
      setDepthPct(0);
      setLiqDensity(1.0);
    } else if (mode === 'mission-3') {
      setSubMode('submarine');
      setBallastWater(220);
      subYRef.current = 90;
    }
  }, [mode]);

  useEffect(() => {
    if (mode !== 'sandbox' || !activePresetId) return;
    if (activePresetId === 'river-to-sea') {
      setSubMode('archimedes');
      setDepthPct(80);
      setLiqDensity(1.03);
    } else if (activePresetId === 'full-submerge') {
      setSubMode('archimedes');
      setDepthPct(150);
      setLiqDensity(1.0);
    } else if (activePresetId === 'pascal-lift') {
      setSubMode('pascal');
      setArea1(10);
      setInputForce(110);
    } else if (activePresetId === 'sub-dive') {
      setSubMode('submarine');
      setBallastWater(550);
    }
  }, [mode, activePresetId, presetTrigger]);

  // Physics computations
  const pascalOut = calcPascalOutputForce(inputForce, area1, area2);
  const carLifted = pascalOut >= carWeight;

  const subFraction = Math.min(1, depthPct / 100);
  const vSub = objVol * subFraction;
  const buoyancy = calcBuoyancyForce(vSub, liqDensity);
  const scaleReading = Math.max(0, objWeight - buoyancy);
  const waterDepthCm = Math.max(0, (depthPct - 10) * 0.4);
  const liquidPressure = calcLiquidPressure(waterDepthCm, liqDensity);

  const subTotalWeight = subEmptyWeight + ballastWater;
  const subMaxBuoyancy = calcBuoyancyForce(subVol, seaDensity); // 1030 gw
  const subNet = subTotalWeight - subMaxBuoyancy; // + sinks, - floats, ~0 suspends

  useEffect(() => {
    if (mode === 'mission-1') {
      onStatusUpdate({
        progressText: carLifted
          ? `成功舉起 1000 kgw 跑車！輸出推力 ${pascalOut.toFixed(0)} kgw！`
          : `目前大活塞推力 ${pascalOut.toFixed(0)} kgw（需要 ≥ 1000 kgw）`,
        progressRatio: Math.min(1, pascalOut / carWeight),
        isGoalMet: carLifted,
      });
      if (carLifted && triggeredRef.current !== 'm1') {
        triggeredRef.current = 'm1';
        setTimeout(() => onMissionComplete(1), 500);
      }
    } else if (mode === 'mission-2') {
      const ok = depthPct >= 120 && Math.abs(buoyancy - 80) <= 0.5;
      onStatusUpdate({
        progressText: ok
          ? '完全沒入後繼續下潛，浮力固定 80 gw 不再增加（但水壓持續升高）！'
          : `浸入程度 ${depthPct}% ｜ 浮力 ${buoyancy.toFixed(0)} gw（拉到 120% 以上觀察深潛！）`,
        progressRatio: Math.min(1, depthPct / 120),
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm2') {
        triggeredRef.current = 'm2';
        setTimeout(() => onMissionComplete(2), 550);
      }
    } else if (mode === 'mission-3') {
      const ok = Math.abs(subNet) <= 15;
      onStatusUpdate({
        progressText: ok
          ? `完美深海懸浮！總重 ${subTotalWeight} gw ≈ 浮力 ${subMaxBuoyancy} gw！`
          : subNet > 0
            ? `太重正在下沉（總重 ${subTotalWeight} > 浮力 ${subMaxBuoyancy} gw）`
            : `太輕浮在水面（總重 ${subTotalWeight} < 浮力 ${subMaxBuoyancy} gw）`,
        progressRatio: Math.max(0.1, 1 - Math.abs(subNet) / 300),
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm3') {
        triggeredRef.current = 'm3';
        setTimeout(() => onMissionComplete(3), 650);
      }
    } else {
      onStatusUpdate({
        progressText:
          subMode === 'pascal'
            ? `帕斯卡推力放大 ${(area2 / area1).toFixed(1)} 倍`
            : subMode === 'archimedes'
              ? `彈簧秤 ${scaleReading.toFixed(0)} gw ｜ 浮力 ${buoyancy.toFixed(1)} gw ｜ 水壓 ${liquidPressure.toFixed(1)}`
              : `潛水艇總重 ${subTotalWeight} gw vs 浮力 ${subMaxBuoyancy} gw`,
        progressRatio: 1,
        isGoalMet: true,
      });
    }
  }, [mode, subMode, carLifted, pascalOut, depthPct, buoyancy, scaleReading, liquidPressure, subNet, subTotalWeight, subMaxBuoyancy, area1, onMissionComplete, onStatusUpdate]);

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, timeSec: number) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = isDark ? '#0f172a' : '#f8fafc';
    ctx.fillRect(0, 0, w, h);

    if (subMode === 'pascal') {
      const liftOffset = carLifted ? Math.min(48, (pascalOut - carWeight) * 0.08 + 26) : 0;
      const leftX = w * 0.25;
      const rightX = w * 0.68;
      const w1 = 26 + area1 * 1.1;
      const w2 = 136;
      const baseY = h - 46;

      // Hydraulic oil U-tube
      ctx.fillStyle = 'rgba(245, 158, 11, 0.35)';
      ctx.fillRect(leftX - w1 / 2, 165 + liftOffset * 0.4, w1, baseY - 165 - liftOffset * 0.4);
      ctx.fillRect(rightX - w2 / 2, 195 - liftOffset, w2, baseY - 195 + liftOffset);
      ctx.fillRect(leftX - w1 / 2, baseY - 40, rightX - leftX + w2 / 2 + w1 / 2, 40);

      // Pistons
      ctx.fillStyle = '#475569';
      ctx.fillRect(leftX - w1 / 2, 150 + liftOffset * 0.4, w1, 16);
      ctx.fillRect(rightX - w2 / 2, 180 - liftOffset, w2, 16);

      // Car on big piston
      const carY = 180 - liftOffset - 44;
      ctx.fillStyle = '#06b6d4';
      ctx.beginPath();
      ctx.roundRect(rightX - 54, carY + 14, 108, 28, 8);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(rightX - 32, carY, 64, 18, 6);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(rightX - 32, carY + 42, 9, 0, Math.PI * 2);
      ctx.arc(rightX + 32, carY + 42, 9, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('1000 kgw', rightX, carY + 32);

      drawArrow(ctx, leftX, 95, leftX, 146 + liftOffset * 0.4, '#f59e0b', 3.5, `F1=${inputForce}`);
      drawArrow(ctx, rightX, 245 - liftOffset, rightX, 198 - liftOffset, '#10b981', 3.5, `F2=${pascalOut.toFixed(0)}`);

      ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
      ctx.font = '700 12px "Noto Sans TC", sans-serif';
      ctx.fillText(`小活塞 A1 = ${area1} cm²`, leftX, baseY + 24);
      ctx.fillText(`大活塞 A2 = ${area2} cm²`, rightX, baseY + 24);
      return;
    }

    if (subMode === 'archimedes') {
      const cx = w * 0.45;
      const tankTop = 148;
      const tankH = 190;
      const tankW = 200;
      const waterLevel = tankTop + 36 - subFraction * 18;

      // Water tank
      ctx.fillStyle = 'rgba(14, 165, 233, 0.3)';
      ctx.fillRect(cx - tankW / 2 + 4, waterLevel, tankW - 8, tankTop + tankH - waterLevel - 4);
      ctx.strokeStyle = isDark ? '#94a3b8' : '#334155';
      ctx.lineWidth = 3;
      ctx.strokeRect(cx - tankW / 2, tankTop, tankW, tankH);

      // Spring scale at top
      const objTopY = 92 + (depthPct / 160) * 168;
      const objH = 56;
      const objW = 54;

      // Scale housing
      ctx.fillStyle = isDark ? '#1e293b' : '#ffffff';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(cx - 32, 16, 64, 54, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0ea5e9';
      ctx.font = '700 15px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${scaleReading.toFixed(0)}gw`, cx, 49);

      // String
      ctx.strokeStyle = isDark ? '#cbd5e1' : '#334155';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, 70);
      ctx.lineTo(cx, objTopY);
      ctx.stroke();

      // Metal block
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(cx - objW / 2, objTopY, objW, objH, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.fillText('200gw', cx, objTopY + 32);

      if (showVectors) {
        drawArrow(ctx, cx, objTopY + objH, cx, objTopY + objH + 46, '#f43f5e', 3, '重力 200');
        if (buoyancy > 1) {
          drawArrow(ctx, cx + 44, objTopY + objH / 2, cx + 44, objTopY + objH / 2 - buoyancy * 0.75, '#10b981', 3.5, `浮力 ${buoyancy.toFixed(0)}`);
        }
      }

      // Side pressure depth gauge
      ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
      ctx.font = '700 12px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`液壓 P = h·d = ${liquidPressure.toFixed(1)} gw/cm²`, cx + tankW / 2 + 16, waterLevel + 24);
      ctx.fillStyle = '#10b981';
      ctx.fillText(`排開液體 V排 = ${vSub.toFixed(0)} cm³`, cx + tankW / 2 + 16, waterLevel + 48);
      ctx.fillText(`浮力 B = ${buoyancy.toFixed(1)} gw`, cx + tankW / 2 + 16, waterLevel + 72);
      return;
    }

    // Submarine deep sea cabin
    const waterTop = 58;
    const seaGrad = ctx.createLinearGradient(0, waterTop, 0, h);
    seaGrad.addColorStop(0, isDark ? '#0369a1' : '#38bdf8');
    seaGrad.addColorStop(1, isDark ? '#082f49' : '#0369a1');
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, waterTop, w, h - waterTop);

    // Target suspension depth band
    const bandY = h * 0.52;
    ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
    ctx.fillRect(0, bandY - 28, w, 56);
    ctx.strokeStyle = '#facc15';
    ctx.setLineDash([6, 6]);
    ctx.strokeRect(2, bandY - 28, w - 4, 56);
    ctx.setLineDash([]);
    ctx.fillStyle = '#fef08a';
    ctx.font = '700 12px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('🎯 目標深海懸浮帶（W ≈ B = 1030 gw）', 18, bandY - 34);

    // Smoothly animate submarine Y position
    const targetSubY = Math.abs(subNet) <= 15 ? bandY : subNet < 0 ? waterTop + 18 : h - 48;
    subYRef.current += (targetSubY - subYRef.current) * 0.06;
    const sy = subYRef.current + Math.sin(timeSec * 2.5) * 3;
    const sx = w / 2;

    // Submarine hull
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.ellipse(sx, sy, 62, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(sx - 12, sy - 38, 24, 18);

    // Internal ballast water fill indicator
    const waterFill = Math.min(1, ballastWater / 600);
    ctx.fillStyle = '#0284c7';
    ctx.beginPath();
    ctx.roundRect(sx - 34, sy + 12 - waterFill * 24, 68, waterFill * 24, 6);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`總重 ${subTotalWeight}gw`, sx, sy + 4);

    if (showVectors) {
      drawArrow(ctx, sx - 78, sy, sx - 78, sy - 54, '#34d399', 3.5, `浮力 ${subMaxBuoyancy}`);
      drawArrow(ctx, sx + 78, sy, sx + 78, sy + (subTotalWeight / 1030) * 54, '#fb7185', 3.5, `總重 ${subTotalWeight}`);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-7 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {mode === 'sandbox' && (
              <>
                <OverlayToggle label="帕斯卡液壓機" active={subMode === 'pascal'} onClick={() => setSubMode('pascal')} />
                <OverlayToggle label="阿基米德彈簧秤" active={subMode === 'archimedes'} onClick={() => setSubMode('archimedes')} />
                <OverlayToggle label="深海潛水艇" active={subMode === 'submarine'} onClick={() => setSubMode('submarine')} />
              </>
            )}
            <OverlayToggle label="受力箭頭" active={showVectors} onClick={() => setShowVectors((v) => !v)} />
          </div>
        </div>

        <HiDPICanvas
          height={360}
          onDraw={draw}
          className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden"
        />

        {subMode === 'pascal' && (
          <div className="grid grid-cols-3 gap-2.5">
            <MetricCard label="施力 F1" value={`${inputForce} kgw`} accent="#F59E0B" />
            <MetricCard label="面積倍數 A2/A1" value={`${(area2 / area1).toFixed(1)}×`} accent="#06B6D4" />
            <MetricCard label="大活塞推力 F2" value={`${pascalOut.toFixed(0)} kgw`} accent={carLifted ? '#10B981' : '#F43F5E'} />
          </div>
        )}
        {subMode === 'archimedes' && (
          <div className="grid grid-cols-3 gap-2.5">
            <MetricCard label="彈簧秤讀數" value={`${scaleReading.toFixed(0)} gw`} accent="#0EA5E9" />
            <MetricCard label="阿基米德浮力 B" value={`${buoyancy.toFixed(1)} gw`} accent="#10B981" />
            <MetricCard label="液體壓力 P=hd" value={`${liquidPressure.toFixed(1)}`} sub="gw/cm²（隨深度增加）" accent="#F59E0B" />
          </div>
        )}
        {subMode === 'submarine' && (
          <div className="grid grid-cols-3 gap-2.5">
            <MetricCard label="潛水艇總重" value={`${subTotalWeight} gw`} sub={`空重630 + 水${ballastWater}`} accent="#F43F5E" />
            <MetricCard label="滿載海水中浮力" value={`${subMaxBuoyancy} gw`} accent="#10B981" />
            <MetricCard label="淨力狀態" value={Math.abs(subNet) <= 15 ? '完美懸浮' : subNet > 0 ? '下潛中' : '上浮中'} accent="#06B6D4" />
          </div>
        )}
      </div>

      <div className="lg:col-span-5 space-y-4 bg-slate-50/80 dark:bg-slate-950/50 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800">
        {subMode === 'pascal' && (
          <>
            <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-100">帕斯卡液壓千斤頂</h3>
            <SliderControl label="小活塞面積 A1" value={area1} min={5} max={50} step={1} unit="cm²" accentColor="#06B6D4" onChange={setArea1} />
            <SliderControl label="小活塞下壓力 F1" value={inputForce} min={20} max={250} step={5} unit="kgw" accentColor="#F59E0B" onChange={setInputForce} />
          </>
        )}
        {subMode === 'archimedes' && (
          <>
            <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-100">彈簧秤測浮力實驗</h3>
            <SliderControl
              label="重物浸入深度"
              value={depthPct}
              min={0}
              max={160}
              step={5}
              unit="%"
              accentColor="#0EA5E9"
              onChange={setDepthPct}
              helperText="0% 在空中 ｜ 100% 剛好完全沒入 ｜ >100% 繼續深潛"
            />
            <SliderControl
              label="液體密度 D液"
              value={liqDensity}
              min={0.8}
              max={1.4}
              step={0.01}
              unit="g/cm³"
              accentColor="#10B981"
              disabled={mode === 'mission-2'}
              onChange={setLiqDensity}
              formatValue={(v) => v.toFixed(2)}
            />
          </>
        )}
        {subMode === 'submarine' && (
          <>
            <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-100">潛水艇壓載水艙控制</h3>
            <SliderControl
              label="抽入壓載水重量"
              value={ballastWater}
              min={0}
              max={600}
              step={10}
              unit="gw"
              accentColor="#0284C7"
              onChange={setBallastWater}
              helperText="空重 630 gw，滿載浮力 1030 gw（海水 D = 1.03）"
            />
          </>
        )}
      </div>
    </div>
  );
};
