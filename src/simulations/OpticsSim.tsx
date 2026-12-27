import React, { useEffect, useRef, useState } from 'react';
import { Eye, Sparkles } from 'lucide-react';
import { HiDPICanvas, MetricCard, OverlayToggle, SliderControl } from '../components/Controls';
import { calcThinLens } from '../physics/engines';
import type { SimProps } from '../types/physics';
import { sound } from '../utils/sound';

export const OpticsSim: React.FC<SimProps> = ({
  mode,
  activePresetId,
  presetTrigger,
  isDark,
  onMissionComplete,
  onStatusUpdate,
}) => {
  const [subMode, setSubMode] = useState<'lens' | 'eye'>('lens');
  const [lensType, setLensType] = useState<'convex' | 'concave'>('convex');
  const [focalLength, setFocalLength] = useState(10); // cm
  const [objectDist, setObjectDist] = useState(28); // cm
  const [showRays, setShowRays] = useState(true);
  const [showZones, setShowZones] = useState(true);

  // Eye correction mode (myopia)
  const [eyeGlassType, setEyeGlassType] = useState<'none' | 'convex' | 'concave'>('none');
  const [eyeGlassPower, setEyeGlassPower] = useState(0); // 0..10

  const draggingRef = useRef(false);
  const triggeredRef = useRef<string | null>(null);

  useEffect(() => {
    triggeredRef.current = null;
    if (mode === 'mission-1') {
      setSubMode('lens');
      setLensType('convex');
      setFocalLength(10);
      setObjectDist(28);
    } else if (mode === 'mission-2') {
      setSubMode('lens');
      setLensType('convex');
      setFocalLength(10);
      setObjectDist(16);
    } else if (mode === 'mission-3') {
      setSubMode('eye');
      setEyeGlassType('none');
      setEyeGlassPower(3);
    }
  }, [mode]);

  useEffect(() => {
    if (mode !== 'sandbox' || !activePresetId) return;
    setSubMode('lens');
    if (activePresetId === 'camera-2f') {
      setLensType('convex');
      setFocalLength(10);
      setObjectDist(28);
    } else if (activePresetId === 'projector') {
      setLensType('convex');
      setFocalLength(10);
      setObjectDist(15);
    } else if (activePresetId === 'at-focus') {
      setLensType('convex');
      setFocalLength(10);
      setObjectDist(10);
    } else if (activePresetId === 'concave-always') {
      setLensType('concave');
      setFocalLength(10);
      setObjectDist(18);
    }
  }, [mode, activePresetId, presetTrigger]);

  const lensResult = calcThinLens(objectDist, focalLength, lensType);

  // Eye focal shift model: myopic eye focuses 28 px in front of retina; concave lens pushes focus back (+4.5 px per unit)
  const eyeFocusErrorPx =
    eyeGlassType === 'concave'
      ? -28 + eyeGlassPower * 4.5
      : eyeGlassType === 'convex'
        ? -28 - eyeGlassPower * 4.5
        : -28;

  const lensDesc = lensResult.description;
  const lensIsReal = lensResult.isReal;
  const lensIsInverted = lensResult.isInverted;
  const lensMag = lensResult.magnification ?? 0;

  useEffect(() => {
    if (mode === 'mission-1') {
      const ok = lensType === 'convex' && Math.abs(objectDist - 2 * focalLength) <= 0.6;
      onStatusUpdate({
        progressText: ok
          ? '完美！p = 2F = 20 cm，形成倒立等大實像！'
          : `目前成像：${lensDesc}（試著拉到 2F 處）`,
        progressRatio: Math.max(0.1, 1 - Math.abs(objectDist - 2 * focalLength) / 18),
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm1') {
        triggeredRef.current = 'm1';
        setTimeout(() => onMissionComplete(1), 500);
      }
    } else if (mode === 'mission-2') {
      const ok = lensType === 'convex' && !lensIsReal && !lensIsInverted && lensMag >= 2.0;
      onStatusUpdate({
        progressText: ok
          ? `放大鏡成功！正立放大 ${lensMag.toFixed(1)} 倍虛像！`
          : objectDist >= focalLength
            ? '請把蠟燭移到焦點 F (10 cm) 以內！'
            : `目前倍率 ${lensMag.toFixed(2)}x（目標 ≥ 2.0x）`,
        progressRatio: !lensIsReal && lensMag > 0 ? Math.min(1, lensMag / 2.0) : Math.max(0.1, 1 - (objectDist - focalLength) / 20),
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm2') {
        triggeredRef.current = 'm2';
        setTimeout(() => onMissionComplete(2), 500);
      }
    } else if (mode === 'mission-3') {
      const ok = eyeGlassType === 'concave' && Math.abs(eyeFocusErrorPx) <= 2.5;
      onStatusUpdate({
        progressText: ok
          ? '焦點精準落回視網膜！近視眼看清楚啦！'
          : eyeGlassType !== 'concave'
            ? '請先選擇能「發散光線」的鏡片種類！'
            : `焦點距離視網膜還有 ${Math.abs(eyeFocusErrorPx).toFixed(1)} px，微調鏡片度數！`,
        progressRatio: eyeGlassType === 'concave' ? Math.max(0.2, 1 - Math.abs(eyeFocusErrorPx) / 30) : 0.15,
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm3') {
        triggeredRef.current = 'm3';
        setTimeout(() => onMissionComplete(3), 500);
      }
    } else {
      onStatusUpdate({
        progressText: `自由沙盒：${subMode === 'eye' ? '視力矯正模擬' : lensDesc}`,
        progressRatio: 1,
        isGoalMet: true,
      });
    }
  }, [mode, subMode, lensType, objectDist, focalLength, lensDesc, lensIsReal, lensIsInverted, lensMag, eyeGlassType, eyeFocusErrorPx, onMissionComplete, onStatusUpdate]);

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = isDark ? '#0b1120' : '#f8fafc';
    ctx.fillRect(0, 0, w, h);

    if (subMode === 'eye') {
      const midY = h / 2;
      const glassX = w * 0.3;
      const eyeCenterX = w * 0.64;
      const eyeR = Math.min(105, h * 0.34);
      const corneaX = eyeCenterX - eyeR + 14;
      const retinaX = eyeCenterX + eyeR - 8;
      const focalX = Math.min(retinaX + 45, Math.max(corneaX + 40, retinaX + eyeFocusErrorPx * 1.4));

      // Incoming parallel light rays from far away
      const rayOffsets = [-38, 0, 38];
      ctx.save();
      // Eyeball outer shell
      ctx.fillStyle = isDark ? '#1e293b' : '#ffffff';
      ctx.strokeStyle = isDark ? '#64748b' : '#334155';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(eyeCenterX, midY, eyeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Retina arc (red/green when focused)
      const focused = Math.abs(eyeFocusErrorPx) <= 2.5;
      ctx.strokeStyle = focused ? '#10b981' : '#f43f5e';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(eyeCenterX, midY, eyeR - 4, -0.65, 0.65);
      ctx.stroke();

      // Crystalline lens inside eye
      ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(corneaX + 12, midY, 12, 46, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Corrective glasses lens
      if (eyeGlassType !== 'none') {
        ctx.fillStyle = 'rgba(139, 92, 246, 0.25)';
        ctx.strokeStyle = '#8b5cf6';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        if (eyeGlassType === 'convex') {
          ctx.ellipse(glassX, midY, 10, 56, 0, 0, Math.PI * 2);
        } else {
          ctx.moveTo(glassX - 10, midY - 56);
          ctx.quadraticCurveTo(glassX - 2, midY, glassX - 10, midY + 56);
          ctx.lineTo(glassX + 10, midY + 56);
          ctx.quadraticCurveTo(glassX + 2, midY, glassX + 10, midY - 56);
          ctx.closePath();
        }
        ctx.fill();
        ctx.stroke();
      }

      // Draw light rays
      rayOffsets.forEach((off) => {
        const y0 = midY + off;
        const spread =
          eyeGlassType === 'concave' ? off * (1 + eyeGlassPower * 0.045) : eyeGlassType === 'convex' ? off * (1 - eyeGlassPower * 0.04) : off;
        const yAtEye = midY + spread;

        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(20, y0);
        ctx.lineTo(glassX, y0);
        ctx.lineTo(corneaX + 12, yAtEye);
        ctx.lineTo(focalX, midY);
        ctx.stroke();
      });

      // Focal point dot
      ctx.fillStyle = focused ? '#10b981' : '#ef4444';
      ctx.beginPath();
      ctx.arc(focalX, midY, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isDark ? '#e2e8f0' : '#0f172a';
      ctx.font = '700 12px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('遠處平行光', 66, midY - 52);
      ctx.fillText(eyeGlassType === 'none' ? '未戴眼鏡' : eyeGlassType === 'concave' ? '凹透鏡（發散）' : '凸透鏡（會聚）', glassX, midY - 68);
      ctx.fillText('水晶體', corneaX + 12, midY - 56);
      ctx.fillStyle = focused ? '#10b981' : '#f43f5e';
      ctx.fillText(focused ? '✓ 清晰成像於視網膜！' : '視網膜（目前模糊）', retinaX - 16, midY + eyeR + 22);
      ctx.restore();
      return;
    }

    // Optical bench mode
    const cx = w / 2;
    const cy = h * 0.56;
    const pxPerCm = Math.min(8.5, (w - 80) / 72);
    const fPx = focalLength * pxPerCm;
    const objX = cx - objectDist * pxPerCm;
    const objH = 54;

    // Optional zone shading
    if (showZones && lensType === 'convex') {
      ctx.save();
      ctx.fillStyle = isDark ? 'rgba(6, 182, 212, 0.07)' : 'rgba(6, 182, 212, 0.08)';
      ctx.fillRect(cx - fPx, 20, fPx, h - 40);
      ctx.fillStyle = isDark ? 'rgba(139, 92, 246, 0.07)' : 'rgba(139, 92, 246, 0.07)';
      ctx.fillRect(cx - 2 * fPx, 20, fPx, h - 40);
      ctx.restore();
    }

    // Principal axis
    ctx.strokeStyle = isDark ? '#475569' : '#94a3b8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(16, cy);
    ctx.lineTo(w - 16, cy);
    ctx.stroke();

    // F and 2F markers
    const markers = [
      { x: cx - 2 * fPx, label: '2F' },
      { x: cx - fPx, label: 'F' },
      { x: cx + fPx, label: 'F' },
      { x: cx + 2 * fPx, label: '2F' },
    ];
    markers.forEach((m) => {
      if (m.x < 12 || m.x > w - 12) return;
      ctx.fillStyle = '#06b6d4';
      ctx.beginPath();
      ctx.arc(m.x, cy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isDark ? '#94a3b8' : '#475569';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(m.label, m.x, cy + 18);
    });

    // Draw Lens
    const lensH = 110;
    ctx.save();
    ctx.fillStyle = isDark ? 'rgba(56, 189, 248, 0.2)' : 'rgba(14, 165, 233, 0.16)';
    ctx.strokeStyle = '#06b6d4';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    if (lensType === 'convex') {
      ctx.ellipse(cx, cy, 11, lensH, 0, 0, Math.PI * 2);
    } else {
      ctx.moveTo(cx - 12, cy - lensH);
      ctx.quadraticCurveTo(cx - 2, cy, cx - 12, cy + lensH);
      ctx.lineTo(cx + 12, cy + lensH);
      ctx.quadraticCurveTo(cx + 2, cy, cx + 12, cy - lensH);
      ctx.closePath();
    }
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#06b6d4';
    ctx.font = '700 12px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(lensType === 'convex' ? '凸透鏡' : '凹透鏡', cx, cy - lensH - 10);
    ctx.restore();

    // Draw Candle (Object) - draggable!
    const topObjY = cy - objH;
    ctx.save();
    // Candle body
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(objX - 6, topObjY + 14, 12, objH - 14);
    // Flame
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(objX, topObjY);
    ctx.quadraticCurveTo(objX + 8, topObjY + 10, objX, topObjY + 16);
    ctx.quadraticCurveTo(objX - 8, topObjY + 10, objX, topObjY);
    ctx.fill();
    // Drag hint ring
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(objX, cy + 28, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#f59e0b';
    ctx.font = '700 11px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('◀ 拖曳蠟燭 ▶', objX, cy + 48);
    ctx.restore();

    // Draw Rays & Image
    const q = lensResult.imageDistance;
    const m = lensResult.magnification;

    if (showRays) {
      ctx.save();
      ctx.lineWidth = 2;

      // Ray 1: Parallel to axis -> refracts through right F (convex) or away from left F (concave)
      ctx.strokeStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(objX, topObjY);
      ctx.lineTo(cx, topObjY);
      if (lensType === 'convex') {
        // Line from (cx, topObjY) through (cx + fPx, cy)
        const slope1 = (cy - topObjY) / fPx;
        ctx.lineTo(w - 10, topObjY + slope1 * (w - 10 - cx));
      } else {
        // Diverges as if from left F (cx - fPx, cy)
        const slope1 = (topObjY - cy) / fPx;
        ctx.lineTo(w - 10, topObjY + slope1 * (w - 10 - cx));
      }
      ctx.stroke();

      // Ray 2: Through optical center (straight)
      ctx.strokeStyle = '#10b981';
      const slope2 = (cy - topObjY) / (cx - objX);
      ctx.beginPath();
      ctx.moveTo(objX, topObjY);
      ctx.lineTo(w - 10, topObjY + slope2 * (w - 10 - objX));
      ctx.stroke();

      // Virtual dashed extensions when image is virtual
      if (q !== null && q < 0 && m !== null) {
        const imgX = cx + q * pxPerCm;
        const imgTopY = cy - objH * m;
        ctx.strokeStyle = isDark ? 'rgba(251, 191, 36, 0.55)' : 'rgba(217, 119, 6, 0.55)';
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(cx, topObjY);
        ctx.lineTo(imgX, imgTopY);
        ctx.stroke();

        ctx.strokeStyle = isDark ? 'rgba(16, 185, 129, 0.55)' : 'rgba(5, 150, 105, 0.55)';
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(imgX, imgTopY);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    // Draw Formed Image
    if (q !== null && m !== null) {
      const imgX = cx + q * pxPerCm;
      const imgH = Math.max(-135, Math.min(135, objH * m));
      const imgTopY = cy - imgH;
      const isVirtual = !lensResult.isReal;

      if (imgX > 12 && imgX < w - 12) {
        ctx.save();
        if (isVirtual) {
          ctx.globalAlpha = 0.6;
          ctx.setLineDash([4, 3]);
        }
        // Image arrow/candle
        ctx.strokeStyle = isVirtual ? '#8b5cf6' : '#10b981';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(imgX, cy);
        ctx.lineTo(imgX, imgTopY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Tip dot
        ctx.fillStyle = isVirtual ? '#a78bfa' : '#34d399';
        ctx.beginPath();
        ctx.arc(imgX, imgTopY, 6, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = isVirtual ? '#8b5cf6' : '#10b981';
        ctx.font = '700 12px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(isVirtual ? '虛像（眼睛直視）' : '實像（可投影紙屏）', imgX, imgH > 0 ? imgTopY - 12 : imgTopY + 20);
        ctx.restore();
      }
    } else {
      ctx.fillStyle = '#f43f5e';
      ctx.font = '700 13px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('折射光平行射出 → 不成像！（探照燈原理）', cx + 120, 40);
    }
  };

  const handlePointer = (x: number, _y: number, w: number) => {
    if (subMode !== 'lens') return;
    const cx = w / 2;
    const pxPerCm = Math.min(8.5, (w - 80) / 72);
    const dist = (cx - x) / pxPerCm;
    const clamped = Math.max(3, Math.min(34, Math.round(dist * 2) / 2));
    setObjectDist(clamped);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-7 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {mode === 'sandbox' && (
              <>
                <OverlayToggle label="透鏡光學台" active={subMode === 'lens'} onClick={() => setSubMode('lens')} />
                <OverlayToggle label="近視眼矯正" active={subMode === 'eye'} onClick={() => setSubMode('eye')} />
              </>
            )}
            {subMode === 'lens' && (
              <>
                <OverlayToggle label="特殊光線" active={showRays} onClick={() => setShowRays((v) => !v)} />
                <OverlayToggle label="F/2F 區域色塊" active={showZones} onClick={() => setShowZones((v) => !v)} />
              </>
            )}
          </div>
          {subMode === 'lens' && (
            <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
              👆 可直接在畫布上左右拖曳蠟燭！
            </span>
          )}
        </div>

        <HiDPICanvas
          height={370}
          onDraw={draw}
          animate={false}
          onPointerDown={(x, y, w) => {
            draggingRef.current = true;
            handlePointer(x, y, w);
          }}
          onPointerMove={(x, y, w) => {
            if (draggingRef.current) handlePointer(x, y, w);
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden cursor-ew-resize"
        />

        {subMode === 'lens' ? (
          <div className="grid grid-cols-3 gap-2.5">
            <MetricCard label="物距 p / 焦距 F" value={`${objectDist.toFixed(1)} / ${focalLength} cm`} accent="#F59E0B" />
            <MetricCard
              label="成像性質"
              value={lensResult.sizeRelation === 'none' ? '不成像' : lensResult.description}
              accent={lensResult.isReal ? '#10B981' : '#8B5CF6'}
            />
            <MetricCard
              label="放大倍率 |m|"
              value={lensResult.magnification ? `${Math.abs(lensResult.magnification).toFixed(2)}×` : '∞'}
              sub={lensResult.imageDistance ? `像距 q = ${Math.abs(lensResult.imageDistance).toFixed(1)} cm` : '平行光'}
              accent="#06B6D4"
            />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            <MetricCard
              label="焦點偏差"
              value={Math.abs(eyeFocusErrorPx) <= 2.5 ? '精準聚焦 ✓' : `${eyeFocusErrorPx < 0 ? '偏前' : '偏後'} ${Math.abs(eyeFocusErrorPx).toFixed(1)} px`}
              accent={Math.abs(eyeFocusErrorPx) <= 2.5 ? '#10B981' : '#F43F5E'}
            />
            <MetricCard
              label="配戴鏡片"
              value={eyeGlassType === 'none' ? '未配戴' : eyeGlassType === 'concave' ? '凹透鏡（發散）' : '凸透鏡（會聚）'}
              accent="#8B5CF6"
            />
          </div>
        )}
      </div>

      <div className="lg:col-span-5 space-y-4 bg-slate-50/80 dark:bg-slate-950/50 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800">
        {subMode === 'lens' ? (
          <>
            <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-cyan-500" />
              光學台控制台
            </h3>

            <div className="grid grid-cols-2 gap-2">
              {(['convex', 'concave'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  disabled={mode === 'mission-1' || mode === 'mission-2'}
                  onClick={() => {
                    sound.playClick();
                    setLensType(t);
                  }}
                  className={`py-2.5 rounded-xl font-bold text-sm border transition-all cursor-pointer disabled:opacity-60 ${
                    lensType === t
                      ? 'bg-cyan-600 text-white border-cyan-600'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {t === 'convex' ? '凸透鏡（會聚）' : '凹透鏡（發散）'}
                </button>
              ))}
            </div>

            <SliderControl
              label="蠟燭物距 p"
              value={objectDist}
              min={3}
              max={34}
              step={0.5}
              unit="cm"
              accentColor="#F59E0B"
              onChange={setObjectDist}
              formatValue={(v) => v.toFixed(1)}
              helperText={`目前 F = ${focalLength} cm、2F = ${focalLength * 2} cm`}
            />

            <SliderControl
              label="透鏡焦距 F"
              value={focalLength}
              min={6}
              max={14}
              step={1}
              unit="cm"
              accentColor="#06B6D4"
              disabled={mode === 'mission-1' || mode === 'mission-2'}
              onChange={setFocalLength}
            />

            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 text-xs text-slate-600 dark:text-slate-300 space-y-1">
              <div className="font-bold text-slate-800 dark:text-white">凸透鏡口訣速記</div>
              <div>• 物在 2F 外 → 倒立縮小實像（照相機）</div>
              <div>• 物在 2F 上 → 倒立等大實像（影印機）</div>
              <div>• 物在 F~2F → 倒立放大實像（投影機）</div>
              <div>• 物在 F 內 → 正立放大虛像（放大鏡）</div>
            </div>
          </>
        ) : (
          <>
            <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <Eye className="w-4 h-4 text-violet-500" />
              近視眼配鏡矯正台
            </h3>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'none', label: '不戴眼鏡' },
                  { id: 'convex', label: '凸透鏡' },
                  { id: 'concave', label: '凹透鏡' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setEyeGlassType(opt.id);
                  }}
                  className={`py-2.5 rounded-xl font-bold text-xs sm:text-sm border transition-all cursor-pointer ${
                    eyeGlassType === opt.id
                      ? 'bg-violet-600 text-white border-violet-600'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <SliderControl
              label="鏡片度數強度"
              value={eyeGlassPower}
              min={1}
              max={10}
              step={0.2}
              unit="度階"
              accentColor="#8B5CF6"
              disabled={eyeGlassType === 'none'}
              onChange={setEyeGlassPower}
              formatValue={(v) => v.toFixed(1)}
              helperText="調整鏡片折光強度，讓焦點剛好落在紅色視網膜線上！"
            />
          </>
        )}
      </div>
    </div>
  );
};
