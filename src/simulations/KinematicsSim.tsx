import React, { useEffect, useRef, useState } from 'react';
import { Play, RotateCcw } from 'lucide-react';
import { HiDPICanvas, MetricCard, OverlayToggle, SliderControl } from '../components/Controls';
import { calcKinematicsAt } from '../physics/engines';
import type { SimProps } from '../types/physics';
import { sound } from '../utils/sound';

export const KinematicsSim: React.FC<SimProps> = ({
  mode,
  activePresetId,
  presetTrigger,
  isDark,
  onMissionComplete,
  onStatusUpdate,
}) => {
  const [v0, setV0] = useState(6); // m/s
  const [accel, setAccel] = useState(0); // m/s^2
  const [maxTime, setMaxTime] = useState(5); // s
  const [running, setRunning] = useState(false);
  const [tNow, setTNow] = useState(0);
  const [showArea, setShowArea] = useState(true);

  const lastFrameRef = useRef(0);
  const triggeredRef = useRef<string | null>(null);

  useEffect(() => {
    triggeredRef.current = null;
    setRunning(false);
    setTNow(0);
    if (mode === 'mission-1') {
      setV0(4);
      setAccel(0);
      setMaxTime(5);
    } else if (mode === 'mission-2') {
      setV0(16);
      setAccel(-2);
      setMaxTime(5);
    } else if (mode === 'mission-3') {
      setV0(10);
      setAccel(-2);
      setMaxTime(6);
    }
  }, [mode]);

  useEffect(() => {
    if (mode !== 'sandbox' || !activePresetId) return;
    setTNow(0);
    setRunning(true);
    if (activePresetId === 'const-v') {
      setV0(10);
      setAccel(0);
      setMaxTime(5);
    } else if (activePresetId === 'free-fall') {
      setV0(0);
      setAccel(9.8);
      setMaxTime(4);
    } else if (activePresetId === 'brake-stop') {
      setV0(18);
      setAccel(-3);
      setMaxTime(6);
    } else if (activePresetId === 'turnaround') {
      setV0(12);
      setAccel(-4);
      setMaxTime(6);
    }
  }, [mode, activePresetId, presetTrigger]);

  const kin = calcKinematicsAt(v0, accel, tNow);
  const endKin = calcKinematicsAt(v0, accel, maxTime);

  // Mission checks when car finishes run (or brake stop)
  useEffect(() => {
    if (mode === 'mission-1') {
      const ok = !running && tNow >= 4.95 && accel === 0 && Math.abs(kin.position - 40) <= 0.8;
      onStatusUpdate({
        progressText: ok
          ? '完美！等速度 v = 8 m/s，t = 5 s 精準抵達 x = 40 m！'
          : `t = ${tNow.toFixed(1)} s ｜ x = ${kin.position.toFixed(1)} m（設定好 v0、a 後按「發車測試」！）`,
        progressRatio: Math.min(1, Math.max(0.1, kin.position / 40)),
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm1') {
        triggeredRef.current = 'm1';
        setTimeout(() => onMissionComplete(1), 400);
      }
    } else if (mode === 'mission-2') {
      const stopT = accel < 0 ? -v0 / accel : 99;
      const stopX = accel < 0 ? (v0 * stopT) / 2 : 999;
      const reachedStop = !running && tNow >= Math.min(maxTime, stopT) - 0.05;
      const ok = reachedStop && accel < 0 && Math.abs(stopX - 32) <= 1.2;
      onStatusUpdate({
        progressText: ok
          ? `神準急煞！車子剛好在 x = ${stopX.toFixed(1)} m 斑馬線前速度歸零！`
          : `預期煞停距離：${stopX > 200 ? '煞不住' : `${stopX.toFixed(1)} m`}（目標 32 m，調好按發車！）`,
        progressRatio: accel < 0 ? Math.max(0.1, 1 - Math.abs(stopX - 32) / 40) : 0.1,
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm2') {
        triggeredRef.current = 'm2';
        setTimeout(() => onMissionComplete(2), 400);
      }
    } else if (mode === 'mission-3') {
      const ok = !running && tNow >= 5.95 && v0 > 0 && accel < 0 && Math.abs(kin.position) <= 1.0 && kin.distanceTraveled > 10;
      onStatusUpdate({
        progressText: ok
          ? `完美折返歸零！位移 0 m，但總路徑長走了 ${kin.distanceTraveled.toFixed(1)} m！`
          : `t = ${tNow.toFixed(1)} s ｜ 位移 ${kin.position.toFixed(1)} m ｜ 路徑長 ${kin.distanceTraveled.toFixed(1)} m`,
        progressRatio: tNow > 0 ? Math.max(0.2, 1 - Math.abs(endKin.position) / 30) : 0.15,
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm3') {
        triggeredRef.current = 'm3';
        setTimeout(() => onMissionComplete(3), 400);
      }
    } else {
      onStatusUpdate({
        progressText: `t=${tNow.toFixed(1)}s ｜ 位移 ${kin.position.toFixed(1)}m ｜ 路徑長 ${kin.distanceTraveled.toFixed(1)}m ｜ v=${kin.velocity.toFixed(1)}m/s`,
        progressRatio: 1,
        isGoalMet: true,
      });
    }
  }, [mode, running, tNow, v0, accel, maxTime, kin, endKin, onMissionComplete, onStatusUpdate]);

  const startRun = () => {
    sound.playClick();
    setTNow(0);
    setRunning(true);
  };

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, timeSec: number) => {
    const dt = lastFrameRef.current ? Math.min(0.04, timeSec - lastFrameRef.current) : 0.016;
    lastFrameRef.current = timeSec;

    if (running) {
      setTNow((prev) => {
        const next = prev + dt;
        // In mission 2 (braking), auto-stop when velocity reaches 0
        if (mode === 'mission-2' && accel < 0) {
          const stopT = -v0 / accel;
          if (next >= stopT) {
            setRunning(false);
            return stopT;
          }
        }
        if (next >= maxTime) {
          setRunning(false);
          return maxTime;
        }
        return next;
      });
    }

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = isDark ? '#0f172a' : '#f8fafc';
    ctx.fillRect(0, 0, w, h);

    // 1. Top Road Track
    const trackY = 74;
    const trackLeft = 36;
    const trackW = w - 72;
    const maxTrackM = 60;
    const mapTrackX = (m: number) => trackLeft + (Math.max(-5, Math.min(maxTrackM, m)) / maxTrackM) * trackW;

    ctx.fillStyle = isDark ? '#1e293b' : '#e2e8f0';
    ctx.beginPath();
    ctx.roundRect(trackLeft - 10, trackY - 14, trackW + 20, 34, 10);
    ctx.fill();

    // Ticks every 10 m
    ctx.fillStyle = isDark ? '#94a3b8' : '#475569';
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (let m = 0; m <= maxTrackM; m += 10) {
      const x = mapTrackX(m);
      ctx.fillRect(x, trackY + 14, 1.5, 6);
      ctx.fillText(`${m}m`, x, trackY + 32);
    }

    // Target flag / crosswalk
    if (mode === 'mission-1') {
      const fx = mapTrackX(40);
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(fx, trackY - 36);
      ctx.lineTo(fx, trackY + 18);
      ctx.stroke();
      ctx.fillStyle = '#10b981';
      ctx.fillText('🏁 終點 40m', fx, trackY - 40);
    } else if (mode === 'mission-2') {
      const cx = mapTrackX(32);
      ctx.fillStyle = '#f43f5e';
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(cx, trackY - 12 + i * 8, 12, 4);
      }
      ctx.font = '700 11px "Noto Sans TC", sans-serif';
      ctx.fillText('🚸 斑馬線 32m', cx + 6, trackY - 22);
    } else if (mode === 'mission-3') {
      const ox = mapTrackX(0);
      ctx.fillStyle = '#8b5cf6';
      ctx.fillText('原點 x=0', ox + 10, trackY - 22);
    }

    // Car
    const carX = mapTrackX(kin.position);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.roundRect(carX - 18, trackY - 10, 36, 18, 6);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(carX - 10, trackY + 10, 4.5, 0, Math.PI * 2);
    ctx.arc(carX + 10, trackY + 10, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // 2. Bottom Dual Graphs: Left = x-t, Right = v-t
    const gTop = 128;
    const gH = h - gTop - 16;
    const gW = (w - 44) / 2;

    const drawGraphFrame = (gx: number, title: string, yMin: number, yMax: number, color: string, isVT: boolean) => {
      ctx.fillStyle = isDark ? '#1e293b' : '#ffffff';
      ctx.strokeStyle = isDark ? '#334155' : '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(gx, gTop, gW, gH, 12);
      ctx.fill();
      ctx.stroke();

      const px0 = gx + 38;
      const py0 = gTop + 26;
      const pw = gW - 50;
      const ph = gH - 48;
      const mapX = (t: number) => px0 + (t / maxTime) * pw;
      const mapY = (val: number) => py0 + ph - ((Math.max(yMin, Math.min(yMax, val)) - yMin) / (yMax - yMin)) * ph;

      // Zero axis
      const zeroY = mapY(0);
      ctx.strokeStyle = isDark ? '#475569' : '#94a3b8';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(px0, zeroY);
      ctx.lineTo(px0 + pw, zeroY);
      ctx.moveTo(px0, py0);
      ctx.lineTo(px0, py0 + ph);
      ctx.stroke();

      ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
      ctx.font = '700 11px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(title, gx + 12, gTop + 17);

      // Shaded area under v-t curve!
      if (isVT && showArea && tNow > 0.02) {
        const steps = 60;
        for (let i = 0; i < steps; i++) {
          const t1 = (i / steps) * tNow;
          const t2 = ((i + 1) / steps) * tNow;
          const v1 = v0 + accel * t1;
          const v2 = v0 + accel * t2;
          ctx.fillStyle = (v1 + v2) / 2 >= 0 ? 'rgba(16, 185, 129, 0.28)' : 'rgba(244, 63, 94, 0.28)';
          ctx.beginPath();
          ctx.moveTo(mapX(t1), zeroY);
          ctx.lineTo(mapX(t1), mapY(v1));
          ctx.lineTo(mapX(t2), mapY(v2));
          ctx.lineTo(mapX(t2), zeroY);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Curve up to tNow
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      const samples = 50;
      for (let i = 0; i <= samples; i++) {
        const ti = (i / samples) * tNow;
        const val = isVT ? v0 + accel * ti : v0 * ti + 0.5 * accel * ti * ti;
        if (i === 0) ctx.moveTo(mapX(ti), mapY(val));
        else ctx.lineTo(mapX(ti), mapY(val));
      }
      ctx.stroke();

      // Current dot
      const curVal = isVT ? kin.velocity : kin.position;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(mapX(tNow), mapY(curVal), 5, 0, Math.PI * 2);
      ctx.fill();
    };

    drawGraphFrame(16, 'x-t 圖（斜率 = 速度 v）', -10, 60, '#06b6d4', false);
    drawGraphFrame(28 + gW, 'v-t 圖（面積 = 位移｜斜率 = a）', -20, 25, '#f59e0b', true);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-7 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <OverlayToggle label="v-t 面積著色（綠正/紅負位移）" active={showArea} onClick={() => setShowArea((v) => !v)} />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setTNow(0);
              }}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              歸零
            </button>
            <button
              type="button"
              onClick={startRun}
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              發車測試
            </button>
          </div>
        </div>

        <HiDPICanvas
          height={365}
          onDraw={draw}
          className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden"
        />

        <div className="grid grid-cols-4 gap-2">
          <MetricCard label="時間 t" value={`${tNow.toFixed(1)} s`} accent="#64748B" />
          <MetricCard label="瞬時速度 v" value={`${kin.velocity.toFixed(1)} m/s`} accent="#F59E0B" />
          <MetricCard label="總位移 Δx" value={`${kin.position.toFixed(1)} m`} accent="#06B6D4" />
          <MetricCard label="總路徑長" value={`${kin.distanceTraveled.toFixed(1)} m`} accent="#8B5CF6" />
        </div>
      </div>

      <div className="lg:col-span-5 space-y-4 bg-slate-50/80 dark:bg-slate-950/50 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800">
        <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-100">跑車運動學參數</h3>

        <SliderControl
          label="初速度 v0"
          value={v0}
          min={0}
          max={20}
          step={1}
          unit="m/s"
          accentColor="#06B6D4"
          disabled={mode === 'mission-2'}
          onChange={(v) => {
            setV0(v);
            setRunning(false);
            setTNow(0);
          }}
        />

        <SliderControl
          label="加速度 a"
          value={accel}
          min={-8}
          max={10}
          step={0.5}
          unit="m/s²"
          accentColor="#F59E0B"
          disabled={mode === 'mission-1'}
          onChange={(v) => {
            setAccel(v);
            setRunning(false);
            setTNow(0);
          }}
          formatValue={(v) => v.toFixed(1)}
          helperText="a > 0 加速 ｜ a = 0 等速 ｜ a < 0 減速或折返"
        />

        <button
          type="button"
          onClick={startRun}
          className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" />
          發車！同步繪製 x-t 與 v-t 圖
        </button>

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 text-xs text-slate-600 dark:text-slate-300 space-y-1">
          <div className="font-bold text-slate-800 dark:text-white">圖表速讀口訣</div>
          <div>• 綠色面積＝正方向前進距離</div>
          <div>• 紅色面積＝速度變負後的倒退（折返）距離</div>
          <div>• 總位移＝綠面積 − 紅面積；總路徑長＝綠面積 ＋ 紅面積</div>
        </div>
      </div>
    </div>
  );
};
