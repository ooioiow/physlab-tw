import React, { useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, Scissors } from 'lucide-react';
import { drawArrow, HiDPICanvas, MetricCard, OverlayToggle, SliderControl } from '../components/Controls';
import { calcAcceleration, calcCentripetalForce } from '../physics/engines';
import type { SimProps } from '../types/physics';
import { sound } from '../utils/sound';

export const NewtonSim: React.FC<SimProps> = ({
  mode,
  activePresetId,
  presetTrigger,
  isDark,
  onMissionComplete,
  onStatusUpdate,
}) => {
  const [subMode, setSubMode] = useState<'fma' | 'action' | 'circular'>('fma');

  // F = ma rocket
  const [thrustF, setThrustF] = useState(8);
  const [rocketM, setRocketM] = useState(4);
  const [rocketRunning, setRocketRunning] = useState(false);
  const rocketStateRef = useRef({ x: 60, v: 0 });

  // Action-reaction astronauts
  const [massBlue, setMassBlue] = useState(80);
  const [massRed, setMassRed] = useState(40);
  const [pushForce, setPushForce] = useState(60);
  const [pushed, setPushed] = useState(false);
  const astroRef = useRef({ x1: -26, x2: 26, v1: 0, v2: 0 });

  // Circular motion tangent release
  const [omega, setOmega] = useState(2.2); // rad/s
  const [released, setReleased] = useState(false);
  const [hitTarget, setHitTarget] = useState(false);
  const circRef = useRef({ angle: 0, x: 0, y: 0, vx: 0, vy: 0 });

  const lastFrameRef = useRef(0);
  const triggeredRef = useRef<string | null>(null);

  useEffect(() => {
    triggeredRef.current = null;
    setRocketRunning(false);
    rocketStateRef.current = { x: 60, v: 0 };
    setPushed(false);
    astroRef.current = { x1: -26, x2: 26, v1: 0, v2: 0 };
    setReleased(false);
    setHitTarget(false);

    if (mode === 'mission-1') {
      setSubMode('fma');
      setRocketM(4);
      setThrustF(6);
    } else if (mode === 'mission-2') {
      setSubMode('action');
      setMassBlue(80);
      setMassRed(40);
      setPushForce(50);
    } else if (mode === 'mission-3') {
      setSubMode('circular');
      setOmega(1.8);
    }
  }, [mode]);

  useEffect(() => {
    if (mode !== 'sandbox' || !activePresetId) return;
    setRocketRunning(false);
    setPushed(false);
    setReleased(false);
    if (activePresetId === 'heavy-inertia') {
      setSubMode('fma');
      setRocketM(10);
      setThrustF(20);
      setRocketRunning(true);
    } else if (activePresetId === 'space-push') {
      setSubMode('action');
      setMassBlue(60);
      setMassRed(60);
      setPushForce(90);
    } else if (activePresetId === 'circular-fast') {
      setSubMode('circular');
      setOmega(3.6);
    } else if (activePresetId === 'friction-coast') {
      setSubMode('fma');
      setRocketM(4);
      setThrustF(0);
      rocketStateRef.current = { x: 60, v: 80 };
      setRocketRunning(true);
    }
  }, [mode, activePresetId, presetTrigger]);

  const accel = calcAcceleration(thrustF, rocketM);
  const aBlue = calcAcceleration(pushForce, massBlue);
  const aRed = calcAcceleration(pushForce, massRed);
  const fc = calcCentripetalForce(2, omega * 3, 3);

  useEffect(() => {
    if (mode === 'mission-1') {
      const ok = rocketRunning && Math.abs(accel - 3.0) <= 0.05;
      onStatusUpdate({
        progressText: ok
          ? '起飛成功！F = 12 N、m = 4 kg ⇒ a = 3.0 m/s²！'
          : `目前加速度 a = ${accel.toFixed(2)} m/s²（目標 3.0 m/s²，調好點啟動推進器！）`,
        progressRatio: Math.max(0.1, 1 - Math.abs(accel - 3) / 4),
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm1') {
        triggeredRef.current = 'm1';
        setTimeout(() => onMissionComplete(1), 650);
      }
    } else if (mode === 'mission-2') {
      const ok = pushed && massBlue === 80 && massRed === 40 && Math.abs(pushForce - 80) <= 1;
      onStatusUpdate({
        progressText: ok
          ? '互推成功！兩人受力皆 80 N，加速度比 1 : 2（輕者飛超快）！'
          : '設定藍衣 80kg、紅衣 40kg、互推力 80N 後按下「執行互推」！',
        progressRatio: pushed ? 1 : Math.max(0.2, 1 - Math.abs(pushForce - 80) / 80),
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm2') {
        triggeredRef.current = 'm2';
        setTimeout(() => onMissionComplete(2), 700);
      }
    } else if (mode === 'mission-3') {
      onStatusUpdate({
        progressText: hitTarget
          ? '正中紅心！向心力消失後，物體沿切線方向做等速直線飛出！'
          : released
            ? '偏掉啦！點「重新繞圈」：試著在球轉到「正下方 6 點鐘」時切斷繩索！'
            : '觀察逆時針旋轉的小球，抓準切線方向按下「切斷繩索」！',
        progressRatio: hitTarget ? 1 : 0.35,
        isGoalMet: hitTarget,
      });
      if (hitTarget && triggeredRef.current !== 'm3') {
        triggeredRef.current = 'm3';
        setTimeout(() => onMissionComplete(3), 500);
      }
    } else {
      onStatusUpdate({
        progressText:
          subMode === 'fma'
            ? `a = F/m = ${accel.toFixed(2)} m/s²`
            : subMode === 'action'
              ? `受力對稱 ${pushForce} N ｜ 加速度比 ${aBlue.toFixed(2)} : ${aRed.toFixed(2)}`
              : `向心力 Fc = ${fc.toFixed(1)} N`,
        progressRatio: 1,
        isGoalMet: true,
      });
    }
  }, [mode, subMode, rocketRunning, accel, pushed, massBlue, massRed, pushForce, aBlue, aRed, hitTarget, released, fc, onMissionComplete, onStatusUpdate]);

  const handleCutString = () => {
    if (released) {
      setReleased(false);
      setHitTarget(false);
      return;
    }
    sound.playClick();
    const { angle } = circRef.current;
    // Counter-clockwise motion in screen coords (x = cx + R cos a, y = cy - R sin a)
    // Velocity tangent: vx = -R*w*sin(a), vy = -R*w*cos(a)
    // Wait: at bottom (a = -PI/2 = 3PI/2), sin(a) = -1 -> vx = +R*w (right!), cos(a) = 0 -> vy = 0!
    const speed = 220;
    circRef.current.vx = -Math.sin(angle) * speed;
    circRef.current.vy = -Math.cos(angle) * speed;
    setReleased(true);
  };

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, timeSec: number) => {
    const dt = lastFrameRef.current ? Math.min(0.04, timeSec - lastFrameRef.current) : 0.016;
    lastFrameRef.current = timeSec;

    // Deep space background
    ctx.fillStyle = isDark ? '#090d1a' : '#0f172a';
    ctx.fillRect(0, 0, w, h);

    // Subtle stars
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    for (let i = 0; i < 28; i++) {
      const sx = ((i * 97) % w);
      const sy = ((i * 53) % h);
      ctx.fillRect(sx, sy, 2, 2);
    }

    if (subMode === 'fma') {
      const st = rocketStateRef.current;
      if (rocketRunning) {
        st.v += accel * 28 * dt;
        st.x += st.v * dt;
        if (st.x > w + 40) {
          st.x = 50;
          st.v = thrustF === 0 ? 80 : 0;
        }
      }
      const cy = h * 0.54;
      // Track line
      ctx.strokeStyle = 'rgba(148,163,184,0.35)';
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(20, cy + 28);
      ctx.lineTo(w - 20, cy + 28);
      ctx.stroke();
      ctx.setLineDash([]);

      // Rocket flame
      if (rocketRunning && thrustF > 0) {
        const flen = 16 + thrustF * 2.4 + Math.sin(timeSec * 30) * 5;
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(st.x - 28, cy - 10);
        ctx.lineTo(st.x - 28 - flen, cy);
        ctx.lineTo(st.x - 28, cy + 10);
        ctx.closePath();
        ctx.fill();
      }

      // Rocket hull
      ctx.fillStyle = '#06b6d4';
      ctx.beginPath();
      ctx.roundRect(st.x - 28, cy - 18, 56, 36, 10);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${rocketM}kg`, st.x, cy + 4);

      if (thrustF > 0) {
        drawArrow(ctx, st.x + 30, cy, st.x + 30 + thrustF * 4.5, cy, '#f59e0b', 3.5, `F=${thrustF}N`);
      }

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 13px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`無摩擦太空軌道 ｜ a = F/m = ${accel.toFixed(2)} m/s²`, 20, 32);
      return;
    }

    if (subMode === 'action') {
      const a = astroRef.current;
      if (pushed) {
        a.x1 += a.v1 * dt;
        a.x2 += a.v2 * dt;
        if (Math.abs(a.x1) > w * 0.44 || Math.abs(a.x2) > w * 0.44) {
          a.v1 = 0;
          a.v2 = 0;
        }
      }
      const cx = w / 2;
      const cy = h * 0.55;

      // Center origin marker
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(cx, 50);
      ctx.lineTo(cx, h - 40);
      ctx.stroke();
      ctx.setLineDash([]);

      // Blue astronaut (left)
      const bx = cx + a.x1;
      ctx.fillStyle = '#3b82f6';
      ctx.beginPath();
      ctx.arc(bx, cy, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${massBlue}kg`, bx, cy + 4);

      // Red astronaut (right)
      const rx = cx + a.x2;
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(rx, cy, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(`${massRed}kg`, rx, cy + 4);

      // Symmetric equal-length force arrows!
      const arrowLen = Math.min(95, pushForce * 0.9);
      drawArrow(ctx, bx - 26, cy, bx - 26 - arrowLen, cy, '#38bdf8', 3.5, `${pushForce}N`);
      drawArrow(ctx, rx + 22, cy, rx + 22 + arrowLen, cy, '#fb7185', 3.5, `${pushForce}N`);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '700 12px "Noto Sans TC", sans-serif';
      ctx.fillText(`藍衣 a1 = ${aBlue.toFixed(2)} m/s²`, w * 0.25, 36);
      ctx.fillText(`紅衣 a2 = ${aRed.toFixed(2)} m/s²`, w * 0.75, 36);
      return;
    }

    // Circular motion & tangent shooter
    const cx = w * 0.34;
    const cy = h * 0.48;
    const R = Math.min(82, h * 0.26);
    const targetX = w * 0.84;
    const targetY = cy + R; // Right in line with the 6-o'clock bottom tangent!

    // Orbit circle
    ctx.strokeStyle = 'rgba(148,163,184,0.35)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Center hub
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
    ctx.fill();

    // Target bullseye on right at bottom tangent line
    ctx.strokeStyle = hitTarget ? '#10b981' : '#f43f5e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(targetX, targetY, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = hitTarget ? 'rgba(16,185,129,0.4)' : 'rgba(244,63,94,0.3)';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 11px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(hitTarget ? '🎯 命中！' : '🎯 靶心', targetX, targetY - 28);

    const c = circRef.current;
    if (!released) {
      c.angle += omega * dt;
      c.x = cx + R * Math.cos(c.angle);
      c.y = cy - R * Math.sin(c.angle);

      // String & Centripetal force arrow
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(c.x, c.y);
      ctx.stroke();

      // Tangent velocity indicator
      const tx = -Math.sin(c.angle) * 44;
      const ty = -Math.cos(c.angle) * 44;
      drawArrow(ctx, c.x, c.y, c.x + tx, c.y + ty, '#10b981', 2.5);
    } else {
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      if (!hitTarget && Math.hypot(c.x - targetX, c.y - targetY) <= 28) {
        setHitTarget(true);
      }
    }

    // Ball
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(c.x, c.y, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 12px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('綠色箭頭 = 切線速度方向（斷繩後就沿這條線直飛！）', 18, 28);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-7 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {mode === 'sandbox' && (
              <>
                <OverlayToggle label="F=ma 太空船" active={subMode === 'fma'} onClick={() => setSubMode('fma')} />
                <OverlayToggle label="第三定律互推" active={subMode === 'action'} onClick={() => setSubMode('action')} />
                <OverlayToggle label="圓周切線飛出" active={subMode === 'circular'} onClick={() => setSubMode('circular')} />
              </>
            )}
          </div>
        </div>

        <HiDPICanvas
          height={350}
          onDraw={draw}
          className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden"
        />

        {subMode === 'fma' && (
          <div className="grid grid-cols-3 gap-2.5">
            <MetricCard label="淨推力 F" value={`${thrustF} N`} accent="#F59E0B" />
            <MetricCard label="質量 m" value={`${rocketM} kg`} accent="#06B6D4" />
            <MetricCard label="加速度 a = F/m" value={`${accel.toFixed(2)} m/s²`} accent="#10B981" />
          </div>
        )}
        {subMode === 'action' && (
          <div className="grid grid-cols-3 gap-2.5">
            <MetricCard label="互推力（相等！）" value={`${pushForce} N`} accent="#F59E0B" />
            <MetricCard label="藍衣加速度" value={`${aBlue.toFixed(2)} m/s²`} accent="#3B82F6" />
            <MetricCard label="紅衣加速度" value={`${aRed.toFixed(2)} m/s²`} accent="#F43F5E" />
          </div>
        )}
        {subMode === 'circular' && (
          <div className="grid grid-cols-2 gap-2.5">
            <MetricCard label="轉動角速度" value={`${omega.toFixed(1)} rad/s`} accent="#06B6D4" />
            <MetricCard label="所需向心力 Fc" value={`${fc.toFixed(1)} N`} accent="#F59E0B" />
          </div>
        )}
      </div>

      <div className="lg:col-span-5 space-y-4 bg-slate-50/80 dark:bg-slate-950/50 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800">
        {subMode === 'fma' && (
          <>
            <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-100">推進器控制台（F = ma）</h3>
            <SliderControl label="淨推力 F" value={thrustF} min={0} max={24} step={1} unit="N" accentColor="#F59E0B" onChange={setThrustF} />
            <SliderControl
              label="太空船質量 m"
              value={rocketM}
              min={2}
              max={12}
              step={1}
              unit="kg"
              accentColor="#06B6D4"
              disabled={mode === 'mission-1'}
              onChange={setRocketM}
            />
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                rocketStateRef.current = { x: 60, v: 0 };
                setRocketRunning(true);
              }}
              className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              啟動推進器！
            </button>
          </>
        )}

        {subMode === 'action' && (
          <>
            <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-100">太空人互推（牛頓第三定律）</h3>
            <SliderControl
              label="互推力大小 F"
              value={pushForce}
              min={20}
              max={120}
              step={10}
              unit="N"
              accentColor="#F59E0B"
              onChange={(v) => {
                setPushForce(v);
                setPushed(false);
                astroRef.current = { x1: -26, x2: 26, v1: 0, v2: 0 };
              }}
            />
            <SliderControl
              label="藍衣質量"
              value={massBlue}
              min={40}
              max={100}
              step={10}
              unit="kg"
              accentColor="#3B82F6"
              disabled={mode === 'mission-2'}
              onChange={setMassBlue}
            />
            <SliderControl
              label="紅衣質量"
              value={massRed}
              min={40}
              max={100}
              step={10}
              unit="kg"
              accentColor="#F43F5E"
              disabled={mode === 'mission-2'}
              onChange={setMassRed}
            />
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                astroRef.current = { x1: -26, x2: 26, v1: -aBlue * 55, v2: aRed * 55 };
                setPushed(true);
              }}
              className="w-full py-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              執行雙手互推！
            </button>
          </>
        )}

        {subMode === 'circular' && (
          <>
            <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-100">圓周運動與慣性切線射擊</h3>
            <SliderControl
              label="旋轉角速度"
              value={omega}
              min={0.8}
              max={4.0}
              step={0.2}
              unit="rad/s"
              accentColor="#06B6D4"
              onChange={setOmega}
              formatValue={(v) => v.toFixed(1)}
              helperText="調慢一點更容易抓準 6 點鐘位置切斷繩索！"
            />
            <button
              type="button"
              onClick={handleCutString}
              className={`w-full py-3.5 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 shadow-md cursor-pointer ${
                released ? 'bg-slate-800 text-white' : 'bg-rose-600 hover:bg-rose-500 text-white'
              }`}
            >
              {released ? <RotateCcw className="w-4 h-4" /> : <Scissors className="w-4 h-4" />}
              {released ? '重新綁上繩子繞圈' : '✂️ 切斷繩索發射！'}
            </button>
          </>
        )}
      </div>
    </div>
  );
};
