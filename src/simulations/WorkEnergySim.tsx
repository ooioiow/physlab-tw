import React, { useEffect, useRef, useState } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import { drawArrow, HiDPICanvas, MetricCard, OverlayToggle, SliderControl } from '../components/Controls';
import { calcWork } from '../physics/engines';
import type { SimProps } from '../types/physics';
import { sound } from '../utils/sound';

export const WorkEnergySim: React.FC<SimProps> = ({
  mode,
  activePresetId,
  presetTrigger,
  isDark,
  onMissionComplete,
  onStatusUpdate,
}) => {
  const [subMode, setSubMode] = useState<'work' | 'coaster' | 'lever'>('coaster');

  // Work W = F s cos(theta)
  const [workForce, setWorkForce] = useState(20);
  const [workDist, setWorkDist] = useState(5);
  const [workAngle, setWorkAngle] = useState(90);
  const [sawZeroWork, setSawZeroWork] = useState(false);
  const [workExecuted, setWorkExecuted] = useState(false);

  // Rollercoaster energy conservation
  const [startH, setStartH] = useState(6.0); // meters (right hill = 8.0m)
  const [hasFriction, setHasFriction] = useState(false);
  const [coasterRunning, setCoasterRunning] = useState(false);
  const [passedHill, setPassedHill] = useState(false);
  const coasterRef = useRef({ s: 0, dir: 1, thermal: 0, maxH: 6.0 });

  // Lever torque
  const [effortArm, setEffortArm] = useState(2); // 1..5 m
  const [effortForce, setEffortForce] = useState(40); // N
  const loadForce = 60;
  const loadArm = 2;

  const lastFrameRef = useRef(0);
  const triggeredRef = useRef<string | null>(null);

  useEffect(() => {
    triggeredRef.current = null;
    setSawZeroWork(false);
    setWorkExecuted(false);
    setCoasterRunning(false);
    setPassedHill(false);
    coasterRef.current = { s: 0, dir: 1, thermal: 0, maxH: 6 };

    if (mode === 'mission-1') {
      setSubMode('work');
      setWorkForce(20);
      setWorkDist(5);
      setWorkAngle(90);
    } else if (mode === 'mission-2') {
      setSubMode('coaster');
      setStartH(6.0);
      setHasFriction(false);
    } else if (mode === 'mission-3') {
      setSubMode('lever');
      setEffortArm(2);
      setEffortForce(40);
    }
  }, [mode]);

  useEffect(() => {
    if (mode !== 'sandbox' || !activePresetId) return;
    if (activePresetId === 'coaster-no-fric') {
      setSubMode('coaster');
      setStartH(9.5);
      setHasFriction(false);
      coasterRef.current = { s: 0, dir: 1, thermal: 0, maxH: 9.5 };
      setCoasterRunning(true);
    } else if (activePresetId === 'coaster-fric') {
      setSubMode('coaster');
      setStartH(9.5);
      setHasFriction(true);
      coasterRef.current = { s: 0, dir: 1, thermal: 0, maxH: 9.5 };
      setCoasterRunning(true);
    } else if (activePresetId === 'lever-4x') {
      setSubMode('lever');
      setEffortArm(4);
      setEffortForce(15);
    } else if (activePresetId === 'work-zero') {
      setSubMode('work');
      setWorkAngle(90);
      setWorkForce(30);
      setWorkDist(5);
    }
  }, [mode, activePresetId, presetTrigger]);

  const workJ = calcWork(workForce, workDist, workAngle);
  const ccwTorque = effortForce * effortArm;
  const cwTorque = loadForce * loadArm; // 120 N·m
  const leverBalanced = Math.abs(ccwTorque - cwTorque) <= 2;

  // Track height function y(s) for s in [0, 1] (returns meters 0..10)
  const trackHeightAt = (s: number) => {
    // Left hill (startH) -> valley 0 at s=0.45 -> right hill peak 8.0m at s=0.82 -> down
    if (s <= 0.45) {
      const u = s / 0.45;
      return startH * 0.5 * (1 + Math.cos(u * Math.PI));
    }
    const u = (s - 0.45) / 0.37;
    if (s <= 0.82) {
      return 8.0 * 0.5 * (1 - Math.cos(u * Math.PI));
    }
    const u2 = (s - 0.82) / 0.18;
    return 8.0 * (1 - 0.45 * u2);
  };

  useEffect(() => {
    if (mode === 'mission-1') {
      const ok = sawZeroWork && workExecuted && Math.abs(workJ - 100) <= 1;
      onStatusUpdate({
        progressText: !sawZeroWork
          ? '步驟 1/2：先在夾角 90° 按下「執行搬運」驗證 W = 0 J！'
          : ok
            ? '完成！垂直方向不做功，同方向 W = 20 × 5 = 100 J！'
            : '步驟 2/2：把夾角調成 0°、力 20 N、位移 5 m 後按「執行搬運」！',
        progressRatio: ok ? 1 : sawZeroWork ? 0.55 : 0.2,
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm1') {
        triggeredRef.current = 'm1';
        setTimeout(() => onMissionComplete(1), 450);
      }
    } else if (mode === 'mission-2') {
      const ok = !hasFriction && passedHill;
      onStatusUpdate({
        progressText: ok
          ? '衝頂成功！出發高度 ≥ 8.5 m，重力位能轉動能順利越過 8 m 山丘！'
          : hasFriction
            ? '請先關閉軌道摩擦力！'
            : `目前出發高度 ${startH.toFixed(1)} m（右山丘 8.0 m），調高後按「發車」！`,
        progressRatio: passedHill ? 1 : Math.min(0.85, startH / 9),
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm2') {
        triggeredRef.current = 'm2';
        setTimeout(() => onMissionComplete(2), 450);
      }
    } else if (mode === 'mission-3') {
      const ok = leverBalanced && effortForce <= 30;
      onStatusUpdate({
        progressText: ok
          ? `完美省力平衡！${effortForce} N × ${effortArm} m ＝ 60 N × 2 m = 120 N·m！`
          : `左側力矩 ${ccwTorque} vs 右側 ${cwTorque} N·m（且施力須 ≤ 30 N）`,
        progressRatio: Math.max(0.15, 1 - Math.abs(ccwTorque - cwTorque) / 120),
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm3') {
        triggeredRef.current = 'm3';
        setTimeout(() => onMissionComplete(3), 450);
      }
    } else {
      onStatusUpdate({
        progressText:
          subMode === 'work'
            ? `作功 W = ${workJ.toFixed(1)} J`
            : subMode === 'coaster'
              ? `力學能 E = ${Math.round(startH * 20)} J（${hasFriction ? '含摩擦生熱' : '力學能守恆'}）`
              : `左力矩 ${ccwTorque} N·m vs 右力矩 ${cwTorque} N·m`,
        progressRatio: 1,
        isGoalMet: true,
      });
    }
  }, [mode, subMode, sawZeroWork, workExecuted, workJ, hasFriction, passedHill, startH, leverBalanced, effortForce, effortArm, ccwTorque, cwTorque, onMissionComplete, onStatusUpdate]);

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, timeSec: number) => {
    const dt = lastFrameRef.current ? Math.min(0.04, timeSec - lastFrameRef.current) : 0.016;
    lastFrameRef.current = timeSec;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = isDark ? '#0f172a' : '#f8fafc';
    ctx.fillRect(0, 0, w, h);

    if (subMode === 'work') {
      const groundY = h * 0.72;
      ctx.fillStyle = isDark ? '#1e293b' : '#e2e8f0';
      ctx.fillRect(20, groundY, w - 40, 12);

      const bx = w * 0.36;
      const by = groundY - 56;
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.roundRect(bx - 34, by, 68, 56, 8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 13px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('重物', bx, by + 33);

      // Displacement arrow
      drawArrow(ctx, bx + 40, groundY - 12, bx + 40 + workDist * 22, groundY - 12, '#06b6d4', 3.5, `位移 s=${workDist}m`);
      // Applied force arrow at workAngle
      const rad = (workAngle * Math.PI) / 180;
      const fx = Math.cos(rad) * (40 + workForce * 2.2);
      const fy = -Math.sin(rad) * (40 + workForce * 2.2);
      drawArrow(ctx, bx, by + 20, bx + fx, by + 20 + fy, '#f43f5e', 4, `F=${workForce}N (${workAngle}°)`);

      ctx.fillStyle = workJ === 0 ? '#8b5cf6' : '#10b981';
      ctx.font = '800 20px "JetBrains Mono", monospace';
      ctx.fillText(`W = F·s·cos(${workAngle}°) = ${workJ.toFixed(1)} J`, w / 2, 56);
      if (workAngle === 90) {
        ctx.fillStyle = '#f43f5e';
        ctx.font = '700 13px "Noto Sans TC", sans-serif';
        ctx.fillText('力與位移垂直 (90°) ⇒ 作功永遠是 0 J！', w / 2, 86);
      }
      return;
    }

    if (subMode === 'coaster') {
      const c = coasterRef.current;
      const totalE = startH * 20; // m=2, g=10 -> mgh = 20*h
      if (coasterRunning) {
        const curH = trackHeightAt(c.s);
        const usableE = Math.max(0, totalE - c.thermal);
        const curK = Math.max(0, usableE - curH * 20);
        const speed = Math.sqrt(curK) * 0.032 + 0.025;
        c.s += c.dir * speed * dt * 2.1;
        if (hasFriction) {
          c.thermal = Math.min(totalE * 0.85, c.thermal + dt * 16);
        }
        const nextH = trackHeightAt(Math.max(0, Math.min(1, c.s)));
        if (nextH * 20 >= usableE && c.s > 0.45 && c.s < 0.82 && c.dir > 0) {
          c.dir = -1; // Couldn't climb over hill! Roll back!
        }
        if (c.s >= 0.84) {
          setPassedHill(true);
        }
        if (c.s >= 0.98) {
          setCoasterRunning(false);
        }
        if (c.s <= 0.01 && c.dir < 0) {
          c.dir = 1;
          if (hasFriction && usableE < 15) setCoasterRunning(false);
        }
      }

      const trackLeft = 36;
      const trackW = w * 0.65;
      const baseY = h - 42;
      const maxHpx = h - 100;
      const mapX = (s: number) => trackLeft + s * trackW;
      const mapY = (hm: number) => baseY - (hm / 11) * maxHpx;

      // Track curve
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (let i = 0; i <= 80; i++) {
        const si = i / 80;
        const x = mapX(si);
        const y = mapY(trackHeightAt(si));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Right 8m hill marker
      const hillX = mapX(0.82);
      const hillY = mapY(8.0);
      ctx.fillStyle = '#10b981';
      ctx.font = '700 11px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('目標山頂 8.0m', hillX, hillY - 14);

      // Cart
      const curH = trackHeightAt(c.s);
      const cx = mapX(c.s);
      const cy = mapY(curH);
      ctx.fillStyle = '#06b6d4';
      ctx.beginPath();
      ctx.arc(cx, cy - 10, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Live Energy Bar Chart on right!
      const bx = w * 0.74;
      const by = 44;
      const bw = w - bx - 18;
      const bh = h - 84;
      ctx.fillStyle = isDark ? '#1e293b' : '#ffffff';
      ctx.strokeStyle = isDark ? '#334155' : '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 12);
      ctx.fill();
      ctx.stroke();

      const uVal = curH * 20;
      const thVal = c.thermal;
      const kVal = Math.max(0, totalE - uVal - thVal);
      const maxE = 240;

      const bars = [
        { label: '位能 U', val: uVal, color: '#f59e0b' },
        { label: '動能 Ek', val: kVal, color: '#06b6d4' },
        { label: '熱能 Q', val: thVal, color: '#f43f5e' },
      ];
      bars.forEach((bar, i) => {
        const barW = Math.max(18, (bw - 44) / 3);
        const x = bx + 14 + i * (barW + 8);
        const barH = (Math.min(maxE, bar.val) / maxE) * (bh - 66);
        ctx.fillStyle = bar.color;
        ctx.beginPath();
        ctx.roundRect(x, by + bh - 30 - barH, barW, barH, [6, 6, 0, 0]);
        ctx.fill();
        ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
        ctx.font = '700 10px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(bar.label, x + barW / 2, by + bh - 12);
      });
      ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
      ctx.font = '700 11px "Noto Sans TC", sans-serif';
      ctx.fillText('即時能量長條圖', bx + bw / 2, by + 20);
      return;
    }

    // Lever balance beam
    const cx = w / 2;
    const pivotY = h * 0.64;
    const tilt = Math.max(-0.26, Math.min(0.26, (cwTorque - ccwTorque) / 260));

    // Fulcrum triangle
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.moveTo(cx, pivotY);
    ctx.lineTo(cx - 24, pivotY + 46);
    ctx.lineTo(cx + 24, pivotY + 46);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.translate(cx, pivotY);
    ctx.rotate(tilt);

    const pxPerM = Math.min(44, (w - 110) / 10);
    // Beam
    ctx.fillStyle = leverBalanced ? '#10b981' : '#f59e0b';
    ctx.beginPath();
    ctx.roundRect(-5 * pxPerM, -7, 10 * pxPerM, 14, 6);
    ctx.fill();

    // Ticks
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (let m = -4; m <= 4; m++) {
      if (m === 0) continue;
      ctx.fillRect(m * pxPerM - 1, -7, 2, 14);
      ctx.fillText(`${Math.abs(m)}m`, m * pxPerM, 24);
    }

    // Left effort weight
    const lx = -effortArm * pxPerM;
    ctx.fillStyle = '#06b6d4';
    ctx.beginPath();
    ctx.roundRect(lx - 22, -46, 44, 38, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${effortForce}N`, lx, -22);

    // Right load rock (60N at 2m)
    const rx = loadArm * pxPerM;
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.roundRect(rx - 26, -54, 52, 46, 10);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText('60N', rx, -26);

    ctx.restore();

    ctx.fillStyle = leverBalanced ? '#10b981' : isDark ? '#e2e8f0' : '#0f172a';
    ctx.font = '800 15px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      leverBalanced ? '✓ 靜力平衡達成！逆時針力矩 ＝ 順時針力矩' : `逆時針 ${ccwTorque} N·m vs 順時針 ${cwTorque} N·m`,
      cx,
      46
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-7 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {mode === 'sandbox' && (
              <>
                <OverlayToggle label="作功 W=Fs" active={subMode === 'work'} onClick={() => setSubMode('work')} />
                <OverlayToggle label="雲霄飛車能量" active={subMode === 'coaster'} onClick={() => setSubMode('coaster')} />
                <OverlayToggle label="槓桿力矩" active={subMode === 'lever'} onClick={() => setSubMode('lever')} />
              </>
            )}
            {subMode === 'coaster' && (
              <OverlayToggle label="軌道摩擦生熱" active={hasFriction} onClick={() => setHasFriction((v) => !v)} />
            )}
          </div>
        </div>

        <HiDPICanvas
          height={355}
          onDraw={draw}
          className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden"
        />

        {subMode === 'work' && (
          <div className="grid grid-cols-3 gap-2.5">
            <MetricCard label="施力 F" value={`${workForce} N`} accent="#F43F5E" />
            <MetricCard label="水平位移 s" value={`${workDist} m`} accent="#06B6D4" />
            <MetricCard label="作功 W" value={`${workJ.toFixed(1)} J`} accent="#10B981" />
          </div>
        )}
        {subMode === 'coaster' && (
          <div className="grid grid-cols-3 gap-2.5">
            <MetricCard label="出發高度 h" value={`${startH.toFixed(1)} m`} accent="#F59E0B" />
            <MetricCard label="目標山丘高" value="8.0 m" accent="#10B981" />
            <MetricCard label="總初始能量" value={`${Math.round(startH * 20)} J`} sub="m=2kg, g=10" accent="#06B6D4" />
          </div>
        )}
        {subMode === 'lever' && (
          <div className="grid grid-cols-3 gap-2.5">
            <MetricCard label="左逆時針力矩" value={`${ccwTorque} N·m`} accent="#06B6D4" />
            <MetricCard label="右順時針力矩" value={`${cwTorque} N·m`} accent="#F43F5E" />
            <MetricCard label="狀態" value={leverBalanced ? '完美平衡' : ccwTorque > cwTorque ? '左傾' : '右傾'} accent="#10B981" />
          </div>
        )}
      </div>

      <div className="lg:col-span-5 space-y-4 bg-slate-50/80 dark:bg-slate-950/50 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800">
        {subMode === 'work' && (
          <>
            <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-100">作功條件實驗台</h3>
            <SliderControl label="施力與位移夾角 θ" value={workAngle} min={0} max={90} step={15} unit="°" accentColor="#8B5CF6" onChange={setWorkAngle} />
            <SliderControl label="施力大小 F" value={workForce} min={10} max={50} step={5} unit="N" accentColor="#F43F5E" onChange={setWorkForce} />
            <SliderControl label="水平移動距離 s" value={workDist} min={1} max={10} step={1} unit="m" accentColor="#06B6D4" onChange={setWorkDist} />
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                if (workAngle === 90) setSawZeroWork(true);
                setWorkExecuted(true);
              }}
              className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              執行搬運並記錄作功（{workJ.toFixed(0)} J）
            </button>
          </>
        )}

        {subMode === 'coaster' && (
          <>
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-100">雲霄飛車設計台</h3>
              <button
                type="button"
                onClick={() => {
                  setCoasterRunning(false);
                  setPassedHill(false);
                  coasterRef.current = { s: 0, dir: 1, thermal: 0, maxH: startH };
                }}
                className="text-xs font-semibold text-slate-500 inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                回起點
              </button>
            </div>
            <SliderControl
              label="出發台高度 h"
              value={startH}
              min={3}
              max={10.5}
              step={0.5}
              unit="m"
              accentColor="#F59E0B"
              onChange={(v) => {
                setStartH(v);
                setCoasterRunning(false);
                setPassedHill(false);
                coasterRef.current = { s: 0, dir: 1, thermal: 0, maxH: v };
              }}
              formatValue={(v) => v.toFixed(1)}
            />
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setPassedHill(false);
                coasterRef.current = { s: 0, dir: 1, thermal: 0, maxH: startH };
                setCoasterRunning(true);
              }}
              className="w-full py-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              釋放滑車衝刺！
            </button>
          </>
        )}

        {subMode === 'lever' && (
          <>
            <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-100">槓桿力矩平衡台</h3>
            <SliderControl label="左側施力臂 d1" value={effortArm} min={1} max={5} step={0.5} unit="m" accentColor="#06B6D4" onChange={setEffortArm} formatValue={(v) => v.toFixed(1)} />
            <SliderControl label="左側施力 F1" value={effortForce} min={10} max={80} step={5} unit="N" accentColor="#F59E0B" onChange={setEffortForce} />
          </>
        )}
      </div>
    </div>
  );
};
