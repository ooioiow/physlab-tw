import React, { useEffect, useRef, useState } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import { drawArrow, HiDPICanvas, MetricCard, OverlayToggle, SliderControl } from '../components/Controls';
import { calcFriction, calcSpringExtension } from '../physics/engines';
import type { SimProps } from '../types/physics';
import { sound } from '../utils/sound';

const SURFACES = [
  { id: 'ice', name: '光滑冰面', muS: 0.15, muK: 0.1, color: '#38bdf8' },
  { id: 'wood', name: '木板桌面', muS: 0.5, muK: 0.35, color: '#d97706' },
  { id: 'sand', name: '粗砂紙', muS: 0.75, muK: 0.6, color: '#9a3412' },
];

export const ForceFrictionSim: React.FC<SimProps> = ({
  mode,
  activePresetId,
  presetTrigger,
  isDark,
  onMissionComplete,
  onStatusUpdate,
}) => {
  const [subMode, setSubMode] = useState<'hooke' | 'friction'>('friction');

  // Hooke's law
  const [weightGw, setWeightGw] = useState(20);
  const baseLength = 10; // cm
  const springK = 10; // 10 gw per cm

  // Friction
  const [surfaceIdx, setSurfaceIdx] = useState(1); // wood
  const [normalForce, setNormalForce] = useState(100);
  const [appliedForce, setAppliedForce] = useState(20);
  const [alreadySliding, setAlreadySliding] = useState(false);
  const [showVectors, setShowVectors] = useState(true);
  const [showGraph, setShowGraph] = useState(true);

  const blockXRef = useRef(0);
  const triggeredRef = useRef<string | null>(null);

  useEffect(() => {
    triggeredRef.current = null;
    blockXRef.current = 0;
    setAlreadySliding(false);
    if (mode === 'mission-1') {
      setSubMode('hooke');
      setWeightGw(20);
    } else if (mode === 'mission-2') {
      setSubMode('friction');
      setSurfaceIdx(1);
      setNormalForce(100);
      setAppliedForce(20);
    } else if (mode === 'mission-3') {
      setSubMode('friction');
      setSurfaceIdx(1);
      setNormalForce(100);
      setAppliedForce(30);
    }
  }, [mode]);

  useEffect(() => {
    if (mode !== 'sandbox' || !activePresetId) return;
    if (activePresetId === 'static-half') {
      setSubMode('friction');
      setSurfaceIdx(1);
      setNormalForce(100);
      setAppliedForce(30);
      setAlreadySliding(false);
    } else if (activePresetId === 'ice-surface') {
      setSubMode('friction');
      setSurfaceIdx(0);
      setNormalForce(100);
      setAppliedForce(25);
    } else if (activePresetId === 'sandpaper') {
      setSubMode('friction');
      setSurfaceIdx(2);
      setNormalForce(100);
      setAppliedForce(60);
    } else if (activePresetId === 'hooke-break') {
      setSubMode('hooke');
      setWeightGw(150);
    }
  }, [mode, activePresetId, presetTrigger]);

  const spring = calcSpringExtension(weightGw, springK, 120);
  const totalSpringLen = baseLength + spring.extensionCm;

  const surface = SURFACES[surfaceIdx];
  const rawFric = calcFriction(appliedForce, normalForce, surface.muS, surface.muK);

  // If user nudged block into sliding state (for Mission 3 constant velocity demo), use kinetic friction!
  const isMoving = rawFric.state === 'moving' || (alreadySliding && appliedForce >= rawFric.kineticFriction - 1);
  const effectiveFriction = isMoving ? rawFric.kineticFriction : rawFric.actualFriction;
  const effectiveNet = isMoving ? appliedForce - rawFric.kineticFriction : 0;

  useEffect(() => {
    if (mode === 'mission-1') {
      const ok = !spring.exceededLimit && Math.abs(totalSpringLen - 18) <= 0.1;
      onStatusUpdate({
        progressText: ok
          ? '精準校準！原長 10 cm + 伸長 8 cm = 18.0 cm！'
          : `目前彈簧全長 ${totalSpringLen.toFixed(1)} cm（目標：18.0 cm）`,
        progressRatio: Math.max(0.1, 1 - Math.abs(totalSpringLen - 18) / 10),
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm1') {
        triggeredRef.current = 'm1';
        setTimeout(() => onMissionComplete(1), 450);
      }
    } else if (mode === 'mission-2') {
      const ok = rawFric.state === 'moving' && appliedForce > rawFric.maxStaticFriction;
      onStatusUpdate({
        progressText: ok
          ? '突破最大靜摩擦力 50 gw！摩擦力瞬間降為動摩擦力 35 gw！'
          : `目前靜止中（推力 ${appliedForce} gw ＝ 靜摩擦力 ${effectiveFriction.toFixed(0)} gw，需超過 50 gw）`,
        progressRatio: Math.min(1, appliedForce / 52),
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm2') {
        triggeredRef.current = 'm2';
        setTimeout(() => onMissionComplete(2), 550);
      }
    } else if (mode === 'mission-3') {
      const weightOk = normalForce === 120;
      const netZero = isMoving && Math.abs(effectiveNet) <= 1.0;
      const ok = weightOk && netZero;
      onStatusUpdate({
        progressText: !weightOk
          ? `請先將木塊總重（正向力）調至 120 gw（目前 ${normalForce} gw）`
          : !isMoving
            ? '請先點「輕推啟動滑動」，再調整推力剛好等於動摩擦力 42 gw！'
            : ok
              ? '完美等速滑行！推力 42 gw ＝ 動摩擦力 42 gw，合力為 0！'
              : `滑動中：推力 ${appliedForce} gw vs 動摩擦 ${rawFric.kineticFriction.toFixed(0)} gw（調整推力讓合力 = 0）`,
        progressRatio: weightOk ? (isMoving ? Math.max(0.5, 1 - Math.abs(effectiveNet) / 40) : 0.45) : 0.2,
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm3') {
        triggeredRef.current = 'm3';
        setTimeout(() => onMissionComplete(3), 500);
      }
    } else {
      onStatusUpdate({
        progressText:
          subMode === 'hooke'
            ? `原長 10 cm + 伸長 ${spring.extensionCm.toFixed(1)} cm = ${totalSpringLen.toFixed(1)} cm`
            : `${isMoving ? '滑動中（動摩擦）' : '靜止中（靜摩擦 = 推力）'}｜f = ${effectiveFriction.toFixed(1)} gw`,
        progressRatio: 1,
        isGoalMet: true,
      });
    }
  }, [mode, subMode, spring, totalSpringLen, rawFric, appliedForce, normalForce, isMoving, effectiveFriction, effectiveNet, onMissionComplete, onStatusUpdate]);

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = isDark ? '#0f172a' : '#f8fafc';
    ctx.fillRect(0, 0, w, h);

    if (subMode === 'hooke') {
      const cx = w * 0.35;
      const topY = 36;
      const springPx = 60 + spring.extensionCm * 10;

      // Ceiling bar
      ctx.fillStyle = isDark ? '#334155' : '#475569';
      ctx.fillRect(cx - 50, topY - 10, 100, 10);

      // Coil spring
      ctx.strokeStyle = spring.exceededLimit ? '#ef4444' : '#f59e0b';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, topY);
      const coils = 12;
      for (let i = 1; i <= coils; i++) {
        const y = topY + (i / coils) * springPx;
        const x = cx + (i % 2 === 0 ? -14 : 14);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(cx, topY + springPx + 10);
      ctx.stroke();

      // Weight block
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.roundRect(cx - 26, topY + springPx + 10, 52, 40, 8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${weightGw} gw`, cx, topY + springPx + 35);

      // Ruler on the right
      const rx = cx + 76;
      ctx.strokeStyle = isDark ? '#64748b' : '#475569';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(rx, topY);
      ctx.lineTo(rx, h - 24);
      ctx.stroke();

      // Target 18 cm line
      const y18 = topY + 60 + 8 * 10;
      ctx.strokeStyle = '#10b981';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(cx + 28, y18);
      ctx.lineTo(rx + 60, y18);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#10b981';
      ctx.font = '700 11px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('目標全長 18 cm (Δx=8)', rx + 8, y18 + 4);

      // Current pointer
      const curY = topY + springPx;
      ctx.fillStyle = '#f59e0b';
      ctx.fillText(`← 目前 ${totalSpringLen.toFixed(1)} cm`, rx + 8, curY + 4);
      if (spring.exceededLimit) {
        ctx.fillStyle = '#ef4444';
        ctx.font = '700 13px "Noto Sans TC", sans-serif';
        ctx.fillText('⚠ 已超過彈性限度（永久變形）！', w * 0.56, 80);
      }
      return;
    }

    // Friction lab
    if (isMoving) {
      const speed = effectiveNet === 0 ? 1.8 : 1.8 + effectiveNet * 0.08;
      blockXRef.current = (blockXRef.current + speed) % 240;
    }

    const groundY = showGraph ? 172 : 250;
    // Surface strip
    ctx.fillStyle = `${surface.color}30`;
    ctx.fillRect(16, groundY, w - 32, 16);
    ctx.strokeStyle = surface.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(16, groundY);
    ctx.lineTo(w - 16, groundY);
    ctx.stroke();

    // Moving surface texture markers to show motion cleanly
    ctx.fillStyle = surface.color;
    for (let x = 28; x < w - 28; x += 28) {
      const mx = ((x - blockXRef.current) % (w - 56) + (w - 56)) % (w - 56) + 28;
      ctx.fillRect(mx, groundY + 5, 10, 3);
    }

    // Wood block
    const bx = w * 0.45;
    const bw = 90;
    const bh = 54;
    const by = groundY - bh;
    ctx.fillStyle = isDark ? '#b45309' : '#f59e0b';
    ctx.strokeStyle = isDark ? '#fde68a' : '#78350f';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(bx - bw / 2, by, bw, bh, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`N=${normalForce}gw`, bx, by + 32);

    // Force vectors
    if (showVectors) {
      const scale = 1.65;
      if (appliedForce > 0) {
        drawArrow(ctx, bx + bw / 2, by + bh / 2, bx + bw / 2 + appliedForce * scale, by + bh / 2, '#10b981', 3.5, `推力 ${appliedForce}`);
      }
      if (effectiveFriction > 0) {
        drawArrow(
          ctx,
          bx - bw / 2,
          groundY - 10,
          bx - bw / 2 - effectiveFriction * scale,
          groundY - 10,
          '#f43f5e',
          3.5,
          `摩擦 ${effectiveFriction.toFixed(0)}`
        );
      }
    }

    // Status pill inside canvas
    ctx.fillStyle = isMoving ? '#10b981' : '#f59e0b';
    ctx.font = '700 13px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(
      isMoving
        ? Math.abs(effectiveNet) <= 1
          ? '狀態：等速滑行中（合力 = 0）'
          : `狀態：加速滑行中（合力 = ${effectiveNet.toFixed(0)} gw）`
        : '狀態：靜止不動（靜摩擦力 = 推力）',
      24,
      32
    );

    // Bottom live Applied-Force vs Friction piecewise graph!
    if (showGraph) {
      const gx = 24;
      const gy = 204;
      const gw = w - 48;
      const gh = h - gy - 16;

      ctx.fillStyle = isDark ? '#1e293b' : '#ffffff';
      ctx.strokeStyle = isDark ? '#334155' : '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(gx, gy, gw, gh, 12);
      ctx.fill();
      ctx.stroke();

      const px0 = gx + 48;
      const py0 = gy + 24;
      const pw = gw - 66;
      const ph = gh - 44;
      const maxF = 120;
      const mapX = (f: number) => px0 + (Math.min(maxF, f) / maxF) * pw;
      const mapY = (f: number) => py0 + ph - (Math.min(100, f) / 100) * ph;

      ctx.strokeStyle = isDark ? '#64748b' : '#475569';
      ctx.beginPath();
      ctx.moveTo(px0, py0);
      ctx.lineTo(px0, py0 + ph);
      ctx.lineTo(px0 + pw, py0 + ph);
      ctx.stroke();

      ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
      ctx.font = '700 11px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('會考必考：施力 F － 摩擦力 f 折線圖', gx + 12, gy + 16);

      // Draw ideal curve: 45 deg up to f_max, then vertical drop to f_k, then flat!
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(mapX(0), mapY(0));
      ctx.lineTo(mapX(rawFric.maxStaticFriction), mapY(rawFric.maxStaticFriction));
      ctx.lineTo(mapX(rawFric.maxStaticFriction), mapY(rawFric.kineticFriction));
      ctx.lineTo(mapX(maxF), mapY(rawFric.kineticFriction));
      ctx.stroke();

      // Label peak & plateau
      ctx.fillStyle = '#f59e0b';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.fillText(`fmax=${rawFric.maxStaticFriction.toFixed(0)}`, mapX(rawFric.maxStaticFriction) - 18, mapY(rawFric.maxStaticFriction) - 6);
      ctx.fillStyle = '#06b6d4';
      ctx.fillText(`f動=${rawFric.kineticFriction.toFixed(0)}`, mapX(maxF) - 46, mapY(rawFric.kineticFriction) - 6);

      // Current red operating dot
      const dotX = mapX(appliedForce);
      const dotY = mapY(effectiveFriction);
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(dotX, dotY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-7 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {mode === 'sandbox' && (
              <>
                <OverlayToggle label="摩擦力滑台" active={subMode === 'friction'} onClick={() => setSubMode('friction')} />
                <OverlayToggle label="虎克彈簧秤" active={subMode === 'hooke'} onClick={() => setSubMode('hooke')} />
              </>
            )}
            {subMode === 'friction' && (
              <>
                <OverlayToggle label="受力向量箭頭" active={showVectors} onClick={() => setShowVectors((v) => !v)} />
                <OverlayToggle label="施力-摩擦折線圖" active={showGraph} onClick={() => setShowGraph((v) => !v)} />
              </>
            )}
          </div>
        </div>

        <HiDPICanvas
          height={370}
          onDraw={draw}
          className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden"
        />

        {subMode === 'friction' ? (
          <div className="grid grid-cols-3 gap-2.5">
            <MetricCard label="目前推力 F" value={`${appliedForce} gw`} accent="#10B981" />
            <MetricCard
              label="目前摩擦力 f"
              value={`${effectiveFriction.toFixed(0)} gw`}
              sub={`fmax=${rawFric.maxStaticFriction.toFixed(0)} / f動=${rawFric.kineticFriction.toFixed(0)}`}
              accent="#F43F5E"
            />
            <MetricCard label="水平合力 F合" value={`${effectiveNet.toFixed(0)} gw`} accent="#F59E0B" />
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2.5">
            <MetricCard label="懸掛砝碼" value={`${weightGw} gw`} accent="#0EA5E9" />
            <MetricCard label="伸長量 Δx" value={`${spring.extensionCm.toFixed(1)} cm`} accent="#F59E0B" />
            <MetricCard label="彈簧全長" value={`${totalSpringLen.toFixed(1)} cm`} sub="原長 10 cm" accent="#10B981" />
          </div>
        )}
      </div>

      <div className="lg:col-span-5 space-y-4 bg-slate-50/80 dark:bg-slate-950/50 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800">
        {subMode === 'hooke' ? (
          <>
            <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-100">虎克定律彈簧實驗</h3>
            <SliderControl
              label="懸掛砝碼重量 F"
              value={weightGw}
              min={0}
              max={160}
              step={5}
              unit="gw"
              accentColor="#F59E0B"
              onChange={setWeightGw}
              helperText="原長 10 cm，每 20 gw 伸長 2 cm（彈性限度 120 gw）"
            />
          </>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-100">摩擦力滑台控制台</h3>
              <button
                type="button"
                onClick={() => {
                  setAlreadySliding(false);
                  setAppliedForce(20);
                }}
                className="text-xs font-semibold text-slate-500 inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                停下重置
              </button>
            </div>

            {mode === 'sandbox' && (
              <div className="grid grid-cols-3 gap-2">
                {SURFACES.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setSurfaceIdx(idx);
                      setAlreadySliding(false);
                    }}
                    className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                      surfaceIdx === idx
                        ? 'bg-amber-600 text-white border-amber-600'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            )}

            <SliderControl
              label="水平推力 F"
              value={appliedForce}
              min={0}
              max={110}
              step={1}
              unit="gw"
              accentColor="#10B981"
              onChange={(v) => {
                setAppliedForce(v);
                if (v < rawFric.kineticFriction - 2) setAlreadySliding(false);
              }}
            />

            <SliderControl
              label="木塊總重（正向力 N）"
              value={normalForce}
              min={60}
              max={160}
              step={10}
              unit="gw"
              accentColor="#F59E0B"
              disabled={mode === 'mission-2'}
              onChange={setNormalForce}
            />

            {(mode === 'mission-3' || mode === 'sandbox') && (
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setAlreadySliding((v) => !v);
                }}
                className="w-full py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4" />
                {alreadySliding ? '讓木塊先停下來' : '輕推一下啟動滑動（進入動摩擦區）'}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
};
