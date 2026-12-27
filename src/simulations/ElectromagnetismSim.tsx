import React, { useEffect, useRef, useState } from 'react';
import { Magnet, Play, RotateCcw } from 'lucide-react';
import { drawArrow, HiDPICanvas, MetricCard, OverlayToggle, SliderControl } from '../components/Controls';
import { calcElectromagnetStrength, calcInducedEmf } from '../physics/engines';
import type { SimProps } from '../types/physics';
import { sound } from '../utils/sound';

export const ElectromagnetismSim: React.FC<SimProps> = ({
  mode,
  activePresetId,
  presetTrigger,
  isDark,
  onMissionComplete,
  onStatusUpdate,
}) => {
  const [subMode, setSubMode] = useState<'ampere' | 'solenoid' | 'faraday'>('ampere');

  // Ampere straight wire + compass below wire
  const [wireDir, setWireDir] = useState<'N-to-S' | 'S-to-N'>('S-to-N'); // S-to-N means upward on screen, N-to-S means downward
  const [wireCurrent, setWireCurrent] = useState(2.0); // A

  // Solenoid electromagnet
  const [coilCurrent, setCoilCurrent] = useState(2.0);
  const [coilTurns, setCoilTurns] = useState(20);
  const [ironCore, setIronCore] = useState(false);

  // Faraday induction (draggable magnet!)
  const [indTurns, setIndTurns] = useState(40);
  const [autoOscillate, setAutoOscillate] = useState(false);
  const [ledCharge, setLedCharge] = useState(0); // 0..100
  const [galvReadout, setGalvReadout] = useState(0);

  const magnetXRef = useRef(130);
  const prevMagnetXRef = useRef(130);
  const lastGalvRef = useRef(0);
  const draggingMagnetRef = useRef(false);
  const triggeredRef = useRef<string | null>(null);

  useEffect(() => {
    triggeredRef.current = null;
    setAutoOscillate(false);
    setLedCharge(0);
    setGalvReadout(0);
    magnetXRef.current = 130;
    prevMagnetXRef.current = 130;

    if (mode === 'mission-1') {
      setSubMode('ampere');
      setWireDir('S-to-N');
      setWireCurrent(2.0);
    } else if (mode === 'mission-2') {
      setSubMode('solenoid');
      setCoilCurrent(2.0);
      setCoilTurns(20);
      setIronCore(false);
    } else if (mode === 'mission-3') {
      setSubMode('faraday');
      setIndTurns(40);
    }
  }, [mode]);

  useEffect(() => {
    if (mode !== 'sandbox' || !activePresetId) return;
    if (activePresetId === 'ampere-wire') {
      setSubMode('ampere');
      setWireDir('N-to-S');
      setWireCurrent(4.5);
    } else if (activePresetId === 'super-magnet') {
      setSubMode('solenoid');
      setCoilCurrent(5.0);
      setCoilTurns(60);
      setIronCore(true);
    } else if (activePresetId === 'lorentz-motor') {
      setSubMode('ampere');
      setWireDir('S-to-N');
      setWireCurrent(5.0);
    } else if (activePresetId === 'faraday-auto') {
      setSubMode('faraday');
      setIndTurns(50);
      setAutoOscillate(true);
    }
  }, [mode, activePresetId, presetTrigger]);

  // Physics models
  // Right-hand rule: wire runs vertical (N at top, S at bottom).
  // Compass is BELOW the wire (behind wire into screen).
  // Thumb South (down): fingers curl clockwise from top -> ABOVE wire points West (left), BELOW wire points East (right)!
  const compassAngleDeg = (() => {
    const magRatio = wireCurrent / 3.2; // B_wire / B_earth
    const deg = (Math.atan(magRatio) * 180) / Math.PI;
    return wireDir === 'N-to-S' ? deg : -deg; // + = East (right), - = West (left)
  })();

  const emStrength = calcElectromagnetStrength(coilCurrent, coilTurns, ironCore);
  const liftedClips = Math.min(24, Math.floor(emStrength / 30));

  useEffect(() => {
    if (mode === 'mission-1') {
      const ok = compassAngleDeg >= 35;
      onStatusUpdate({
        progressText: ok
          ? `安培右手定則驗證成功！導線下方磁針向東偏轉 ${compassAngleDeg.toFixed(1)}°！`
          : `目前磁針偏向：${compassAngleDeg >= 0 ? `向東 ${compassAngleDeg.toFixed(1)}°` : `向西 ${Math.abs(compassAngleDeg).toFixed(1)}°`}（目標：向東 ≥ 35°）`,
        progressRatio: compassAngleDeg > 0 ? Math.min(1, compassAngleDeg / 35) : 0.15,
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm1') {
        triggeredRef.current = 'm1';
        setTimeout(() => onMissionComplete(1), 500);
      }
    } else if (mode === 'mission-2') {
      const ok = liftedClips >= 12;
      onStatusUpdate({
        progressText: ok
          ? `超強電磁鐵完成！一次吸起 ${liftedClips} 根迴紋針！`
          : `目前已吸起 ${liftedClips} / 12 根迴紋針（試試插入軟鐵棒並提高匝數電流！）`,
        progressRatio: Math.min(1, liftedClips / 12),
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm2') {
        triggeredRef.current = 'm2';
        setTimeout(() => onMissionComplete(2), 500);
      }
    } else if (mode === 'mission-3') {
      const ok = ledCharge >= 100;
      onStatusUpdate({
        progressText: ok
          ? '發電成功！磁場持續變化產生感應電流，成功充滿 LED！'
          : `LED 充能進度：${Math.round(ledCharge)}%（在畫布左右快速拖曳磁鐵進出線圈！）`,
        progressRatio: Math.min(1, ledCharge / 100),
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm3') {
        triggeredRef.current = 'm3';
        setTimeout(() => onMissionComplete(3), 450);
      }
    } else {
      onStatusUpdate({
        progressText:
          subMode === 'ampere'
            ? `磁針偏轉 ${compassAngleDeg.toFixed(1)}° (${compassAngleDeg >= 0 ? '東' : '西'})`
            : subMode === 'solenoid'
              ? `電磁鐵吸起 ${liftedClips} 根迴紋針`
              : `感應電流讀數 ${galvReadout.toFixed(1)} mA`,
        progressRatio: 1,
        isGoalMet: true,
      });
    }
  }, [mode, subMode, compassAngleDeg, liftedClips, ledCharge, galvReadout, onMissionComplete, onStatusUpdate]);

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, timeSec: number) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = isDark ? '#0f172a' : '#f8fafc';
    ctx.fillRect(0, 0, w, h);

    if (subMode === 'ampere') {
      const cx = w / 2;
      const cy = h * 0.52;

      // Compass rose below the wire
      ctx.fillStyle = isDark ? '#1e293b' : '#ffffff';
      ctx.strokeStyle = isDark ? '#64748b' : '#334155';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 86, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // N/S/E/W labels
      ctx.fillStyle = isDark ? '#94a3b8' : '#475569';
      ctx.font = '800 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('北 N', cx, cy - 94);
      ctx.fillText('南 S', cx, cy + 106);
      ctx.fillText('東 E', cx + 108, cy + 5);
      ctx.fillText('西 W', cx - 108, cy + 5);

      // Rotating compass needle
      const rad = (compassAngleDeg * Math.PI) / 180;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rad);
      // Red North half
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(0, -68);
      ctx.lineTo(10, 0);
      ctx.lineTo(-10, 0);
      ctx.closePath();
      ctx.fill();
      // Blue South half
      ctx.fillStyle = '#3b82f6';
      ctx.beginPath();
      ctx.moveTo(0, 68);
      ctx.lineTo(10, 0);
      ctx.lineTo(-10, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Straight copper wire ABOVE the compass
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(cx, 24);
      ctx.lineTo(cx, h - 24);
      ctx.stroke();

      // Current direction arrows on wire
      const down = wireDir === 'N-to-S';
      drawArrow(ctx, cx + 44, down ? 56 : 126, cx + 44, down ? 126 : 56, '#8b5cf6', 3.5, `I=${wireCurrent.toFixed(1)}A`);

      ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
      ctx.font = '700 12px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('導線位於磁針正上方（請用安培右手定則比比看！）', 18, 28);
      return;
    }

    if (subMode === 'solenoid') {
      const cx = w / 2;
      const coilY = 128;

      // Soft iron core inside coil
      if (ironCore) {
        ctx.fillStyle = '#64748b';
        ctx.beginPath();
        ctx.roundRect(cx - 108, coilY - 22, 216, 44, 6);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 11px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('軟鐵芯（大幅集中磁場！）', cx, coilY + 4);
      }

      // Coil turns
      const visibleTurns = Math.max(6, Math.round(coilTurns / 4));
      const span = 160;
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 4;
      for (let i = 0; i < visibleTurns; i++) {
        const tx = cx - span / 2 + (i / (visibleTurns - 1)) * span;
        ctx.beginPath();
        ctx.ellipse(tx, coilY, 6, 30, 0, -Math.PI / 2, Math.PI / 2);
        ctx.stroke();
      }

      // Magnetic field aura proportional to strength
      const auraR = Math.min(130, 35 + liftedClips * 4);
      const grad = ctx.createRadialGradient(cx, coilY, 15, cx, coilY, auraR);
      grad.addColorStop(0, 'rgba(139, 92, 246, 0.25)');
      grad.addColorStop(1, 'rgba(139, 92, 246, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, coilY, auraR, 0, Math.PI * 2);
      ctx.fill();

      // Paperclips attracted below!
      const trayY = h - 42;
      ctx.fillStyle = isDark ? '#1e293b' : '#e2e8f0';
      ctx.fillRect(cx - 120, trayY, 240, 12);

      for (let i = 0; i < 20; i++) {
        const isLifted = i < liftedClips;
        const px = cx - 95 + (i % 10) * 21;
        const py = isLifted ? coilY + 44 + Math.floor(i / 10) * 20 : trayY - 8 - Math.floor(i / 10) * 8;
        ctx.strokeStyle = isLifted ? '#8b5cf6' : '#94a3b8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(px - 4, py - 8, 8, 16, 4);
        ctx.stroke();
      }

      ctx.fillStyle = '#8b5cf6';
      ctx.font = '800 15px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`吸起迴紋針：${liftedClips} 根`, cx, 42);
      return;
    }

    // Faraday Electromagnetic Induction (draggable magnet!)
    const coilX = w * 0.62;
    const midY = h * 0.62;

    if (autoOscillate) {
      magnetXRef.current = w * 0.42 + Math.sin(timeSec * 5.2) * (w * 0.2);
    }

    const vel = (magnetXRef.current - prevMagnetXRef.current) * 2.4;
    prevMagnetXRef.current = magnetXRef.current;

    // Only induce EMF when magnet is near or inside the coil
    const proximity = Math.max(0, 1 - Math.abs(magnetXRef.current - coilX) / 180);
    const emf = calcInducedEmf(vel * proximity, indTurns, 1);
    const absEmf = Math.abs(emf);
    if (Math.abs(emf - lastGalvRef.current) > 0.25) {
      lastGalvRef.current = emf;
      setGalvReadout(emf);
    }
    if (absEmf > 3) {
      setLedCharge((prev) => Math.min(100, prev + absEmf * 0.09));
    }

    // Top Galvanometer & LED
    const gX = w * 0.34;
    const gY = 74;
    ctx.fillStyle = isDark ? '#1e293b' : '#ffffff';
    ctx.strokeStyle = isDark ? '#475569' : '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(gX, gY, 44, Math.PI, Math.PI * 2);
    ctx.lineTo(gX + 44, gY + 12);
    ctx.lineTo(gX - 44, gY + 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Galvanometer needle
    const needleAng = Math.max(-1.2, Math.min(1.2, emf * 0.035));
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(gX, gY);
    ctx.lineTo(gX + Math.sin(needleAng) * 36, gY - Math.cos(needleAng) * 36);
    ctx.stroke();
    ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
    ctx.font = '700 11px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('檢流計 (G)', gX, gY + 28);

    // LED Bulb at top right
    const ledX = w * 0.68;
    const ledY = 66;
    if (absEmf > 2 || ledCharge > 20) {
      const glow = Math.min(60, 14 + absEmf * 1.4 + ledCharge * 0.35);
      const grad = ctx.createRadialGradient(ledX, ledY, 4, ledX, ledY, glow);
      grad.addColorStop(0, 'rgba(52, 211, 153, 0.9)');
      grad.addColorStop(1, 'rgba(52, 211, 153, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ledX, ledY, glow, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = ledCharge >= 100 ? '#10b981' : '#cbd5e1';
    ctx.beginPath();
    ctx.arc(ledX, ledY, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isDark ? '#e2e8f0' : '#0f172a';
    ctx.fillText(`LED 充能 ${Math.round(ledCharge)}%`, ledX, ledY + 34);

    // Solenoid coil (back half)
    const turnsVis = Math.max(5, Math.round(indTurns / 8));
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 4;
    for (let i = 0; i < turnsVis; i++) {
      const tx = coilX - 55 + (i / (turnsVis - 1)) * 110;
      ctx.beginPath();
      ctx.ellipse(tx, midY, 8, 42, 0, Math.PI / 2, (Math.PI * 3) / 2);
      ctx.stroke();
    }

    // Draggable Bar Magnet
    const mx = magnetXRef.current;
    ctx.fillStyle = '#3b82f6';
    ctx.beginPath();
    ctx.roundRect(mx - 58, midY - 18, 58, 36, [6, 0, 0, 6]);
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.roundRect(mx, midY - 18, 58, 36, [0, 6, 6, 0]);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 14px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('S', mx - 28, midY + 5);
    ctx.fillText('N', mx + 28, midY + 5);

    // Solenoid coil (front half so magnet visibly slides INSIDE the coil!)
    for (let i = 0; i < turnsVis; i++) {
      const tx = coilX - 55 + (i / (turnsVis - 1)) * 110;
      ctx.beginPath();
      ctx.ellipse(tx, midY, 8, 42, 0, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
    }

    ctx.fillStyle = '#f59e0b';
    ctx.font = '700 12px "Noto Sans TC", sans-serif';
    ctx.fillText('👆 左右快速拖曳磁鐵進出線圈（靜止不動時感應電流為 0！）', w / 2, h - 18);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-7 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {mode === 'sandbox' && (
              <>
                <OverlayToggle label="安培右手定則" active={subMode === 'ampere'} onClick={() => setSubMode('ampere')} />
                <OverlayToggle label="螺旋管電磁鐵" active={subMode === 'solenoid'} onClick={() => setSubMode('solenoid')} />
                <OverlayToggle label="法拉第電磁感應" active={subMode === 'faraday'} onClick={() => setSubMode('faraday')} />
              </>
            )}
          </div>
          {subMode === 'faraday' && (
            <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
              👆 直接拖曳畫布上的磁鐵進出線圈！
            </span>
          )}
        </div>

        <HiDPICanvas
          height={355}
          onDraw={draw}
          onPointerDown={(x) => {
            if (subMode !== 'faraday') return;
            draggingMagnetRef.current = true;
            setAutoOscillate(false);
            magnetXRef.current = Math.max(70, Math.min(540, x));
          }}
          onPointerMove={(x, _y, w) => {
            if (!draggingMagnetRef.current || subMode !== 'faraday') return;
            magnetXRef.current = Math.max(66, Math.min(w - 66, x));
          }}
          onPointerUp={() => {
            draggingMagnetRef.current = false;
          }}
          className={`border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden ${
            subMode === 'faraday' ? 'cursor-grab active:cursor-grabbing' : ''
          }`}
        />

        {subMode === 'ampere' && (
          <div className="grid grid-cols-3 gap-2.5">
            <MetricCard label="電流方向" value={wireDir === 'N-to-S' ? '北 → 南 (向下)' : '南 → 北 (向上)'} accent="#8B5CF6" />
            <MetricCard label="電流大小 I" value={`${wireCurrent.toFixed(1)} A`} accent="#F59E0B" />
            <MetricCard label="下方磁針偏轉" value={`${Math.abs(compassAngleDeg).toFixed(1)}° ${compassAngleDeg >= 0 ? '偏東' : '偏西'}`} accent="#10B981" />
          </div>
        )}
        {subMode === 'solenoid' && (
          <div className="grid grid-cols-3 gap-2.5">
            <MetricCard label="線圈電流 / 匝數" value={`${coilCurrent.toFixed(1)}A / ${coilTurns}匝`} accent="#8B5CF6" />
            <MetricCard label="軟鐵棒" value={ironCore ? '已插入 (×3.2倍)' : '未插入'} accent={ironCore ? '#10B981' : '#64748B'} />
            <MetricCard label="吸起迴紋針" value={`${liftedClips} 根`} accent="#F59E0B" />
          </div>
        )}
        {subMode === 'faraday' && (
          <div className="grid grid-cols-2 gap-2.5">
            <MetricCard label="檢流計感應電流" value={`${galvReadout.toFixed(1)} mA`} sub={Math.abs(galvReadout) < 0.5 ? '靜止無感應！' : '磁通量變化中！'} accent="#EF4444" />
            <MetricCard label="LED 累積充能" value={`${Math.round(ledCharge)}%`} accent="#10B981" />
          </div>
        )}
      </div>

      <div className="lg:col-span-5 space-y-4 bg-slate-50/80 dark:bg-slate-950/50 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800">
        {subMode === 'ampere' && (
          <>
            <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-100">長直導線電流控制</h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setWireDir('S-to-N');
                }}
                className={`py-2.5 rounded-xl text-xs font-bold border cursor-pointer ${
                  wireDir === 'S-to-N'
                    ? 'bg-violet-600 text-white border-violet-600'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                }`}
              >
                ↑ 由南向北（向上）
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setWireDir('N-to-S');
                }}
                className={`py-2.5 rounded-xl text-xs font-bold border cursor-pointer ${
                  wireDir === 'N-to-S'
                    ? 'bg-violet-600 text-white border-violet-600'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                }`}
              >
                ↓ 由北向南（向下）
              </button>
            </div>
            <SliderControl
              label="導線電流大小 I"
              value={wireCurrent}
              min={0}
              max={6}
              step={0.5}
              unit="A"
              accentColor="#8B5CF6"
              onChange={setWireCurrent}
              formatValue={(v) => v.toFixed(1)}
            />
          </>
        )}

        {subMode === 'solenoid' && (
          <>
            <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <Magnet className="w-4 h-4 text-violet-500" />
              電磁鐵磁力控制台
            </h3>
            <SliderControl label="線圈電流 I" value={coilCurrent} min={0.5} max={5.0} step={0.5} unit="A" accentColor="#8B5CF6" onChange={setCoilCurrent} formatValue={(v) => v.toFixed(1)} />
            <SliderControl label="線圈匝數 N" value={coilTurns} min={10} max={60} step={5} unit="匝" accentColor="#F59E0B" onChange={setCoilTurns} />
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setIronCore((v) => !v);
              }}
              className={`w-full py-3 rounded-xl font-extrabold text-sm border transition-all cursor-pointer ${
                ironCore
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                  : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border-slate-300 dark:border-slate-700'
              }`}
            >
              {ironCore ? '✓ 已插入軟鐵棒（點此抽離）' : '＋ 在線圈中央插入「軟鐵棒」'}
            </button>
          </>
        )}

        {subMode === 'faraday' && (
          <>
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-100">法拉第發電機控制</h3>
              <button
                type="button"
                onClick={() => {
                  setAutoOscillate(false);
                  setLedCharge(0);
                }}
                className="text-xs font-semibold text-slate-500 inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                歸零電量
              </button>
            </div>
            <SliderControl label="線圈匝數 N" value={indTurns} min={10} max={80} step={10} unit="匝" accentColor="#8B5CF6" onChange={setIndTurns} />
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setAutoOscillate((v) => !v);
              }}
              className={`w-full py-3 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 shadow-md cursor-pointer ${
                autoOscillate ? 'bg-slate-800 text-white' : 'bg-violet-600 hover:bg-violet-500 text-white'
              }`}
            >
              <Play className="w-4 h-4 fill-current" />
              {autoOscillate ? '停止自動抽拉（靜止看歸零）' : '啟動快速往復抽拉發電！'}
            </button>
          </>
        )}
      </div>
    </div>
  );
};
