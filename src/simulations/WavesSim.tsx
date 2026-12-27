import React, { useEffect, useRef, useState } from 'react';
import { Radio, Volume2, VolumeX } from 'lucide-react';
import { HiDPICanvas, MetricCard, OverlayToggle, SliderControl } from '../components/Controls';
import { calcAirSoundSpeed } from '../physics/engines';
import type { SimProps } from '../types/physics';
import { sound } from '../utils/sound';

export const WavesSim: React.FC<SimProps> = ({
  mode,
  activePresetId,
  presetTrigger,
  isDark,
  onMissionComplete,
  onStatusUpdate,
}) => {
  const [subMode, setSubMode] = useState<'transverse' | 'longitudinal' | 'echo'>('transverse');
  const [frequency, setFrequency] = useState(2.0); // Hz visual (mapped to 220..880 Hz audio)
  const [amplitude, setAmplitude] = useState(42); // px
  const [waveSpeed] = useState(120); // m/s fixed in same medium
  const [tempC, setTempC] = useState(15);
  const [cliffDist, setCliffDist] = useState(250);
  const [audioOn, setAudioOn] = useState(false);
  const [showOverlay, setShowOverlay] = useState(true);
  const [paused, setPaused] = useState(false);

  // Echo pulse animation state
  const echoPulseRef = useRef<{ active: boolean; elapsed: number; roundTrip: number }>({
    active: false,
    elapsed: 0,
    roundTrip: 0,
  });
  const [lastEchoTime, setLastEchoTime] = useState<number | null>(null);
  const triggeredRef = useRef<string | null>(null);
  const phaseRef = useRef(0);
  const lastFrameRef = useRef(0);

  // Clean up audio on unmount
  useEffect(() => {
    return () => {
      sound.stopWaveTone();
    };
  }, []);

  // Sync live Web Audio tone
  useEffect(() => {
    if (audioOn && subMode !== 'echo') {
      const audibleHz = 180 + frequency * 90; // 270 Hz .. 900 Hz
      const volRatio = amplitude / 70;
      sound.startOrUpdateWaveTone(audibleHz, volRatio, 'sine');
    } else {
      sound.stopWaveTone();
    }
  }, [audioOn, frequency, amplitude, subMode]);

  useEffect(() => {
    triggeredRef.current = null;
    setLastEchoTime(null);
    echoPulseRef.current.active = false;
    if (mode === 'mission-1') {
      setSubMode('transverse');
      setFrequency(2.0);
      setAmplitude(42);
    } else if (mode === 'mission-2') {
      setSubMode('transverse');
      setFrequency(2.5);
      setAmplitude(50);
    } else if (mode === 'mission-3') {
      setSubMode('echo');
      setTempC(15);
      setCliffDist(250);
      setAudioOn(false);
    }
  }, [mode]);

  useEffect(() => {
    if (mode !== 'sandbox' || !activePresetId) return;
    if (activePresetId === 'low-loud') {
      setSubMode('transverse');
      setFrequency(1.8);
      setAmplitude(64);
    } else if (activePresetId === 'high-soft') {
      setSubMode('transverse');
      setFrequency(7.0);
      setAmplitude(14);
    } else if (activePresetId === 'longitudinal') {
      setSubMode('longitudinal');
      setFrequency(3.0);
      setAmplitude(36);
    } else if (activePresetId === 'echo-hot') {
      setSubMode('echo');
      setTempC(30);
      setCliffDist(349);
    }
  }, [mode, activePresetId, presetTrigger]);

  const wavelength = waveSpeed / frequency;
  const airSpeed = calcAirSoundSpeed(tempC);
  const expectedEchoTime = (2 * cliffDist) / airSpeed;

  useEffect(() => {
    if (mode === 'mission-1') {
      const ok = Math.abs(wavelength - 40) <= 1.2;
      onStatusUpdate({
        progressText: ok ? '完美！v = 120 m/s、f = 3.0 Hz ⇒ λ = 40 m' : `目前波長 λ = ${wavelength.toFixed(1)} m（目標：40.0 m）`,
        progressRatio: Math.max(0.1, 1 - Math.abs(wavelength - 40) / 40),
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm1') {
        triggeredRef.current = 'm1';
        setTimeout(() => onMissionComplete(1), 450);
      }
    } else if (mode === 'mission-2') {
      const freqOk = frequency >= 6.0;
      const ampOk = amplitude <= 18;
      const ok = freqOk && ampOk;
      onStatusUpdate({
        progressText: ok
          ? '成功做出「高音（高頻）＋小聲（小振幅）」聲波！'
          : `頻率 ${frequency.toFixed(1)} Hz (需 ≥ 6.0) ｜ 振幅 ${amplitude} px (需 ≤ 18)`,
        progressRatio: (freqOk ? 0.5 : (frequency / 6) * 0.5) + (ampOk ? 0.5 : Math.max(0, (1 - (amplitude - 18) / 50) * 0.5)),
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm2') {
        triggeredRef.current = 'm2';
        setTimeout(() => onMissionComplete(2), 450);
      }
    } else if (mode === 'mission-3') {
      const ok = lastEchoTime !== null && Math.abs(lastEchoTime - 2.0) <= 0.05 && tempC === 15;
      onStatusUpdate({
        progressText:
          lastEchoTime === null
            ? '調好山壁距離後點擊「發射聲波脈衝」測量回聲時間！'
            : ok
              ? '精準回聲 2.00 秒！山壁距離 340 m！'
              : `上次測得回聲 ${lastEchoTime.toFixed(2)} 秒（目標：2.00 秒）`,
        progressRatio: lastEchoTime === null ? 0.15 : Math.max(0.2, 1 - Math.abs(lastEchoTime - 2.0) / 2),
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm3') {
        triggeredRef.current = 'm3';
        setTimeout(() => onMissionComplete(3), 500);
      }
    } else {
      onStatusUpdate({
        progressText:
          subMode === 'echo'
            ? `氣溫 ${tempC}°C → 聲速 ${airSpeed.toFixed(1)} m/s，來回時間 ${expectedEchoTime.toFixed(2)} s`
            : `波速固定 ${waveSpeed} m/s ｜ f = ${frequency.toFixed(1)} Hz ｜ λ = ${wavelength.toFixed(1)} m`,
        progressRatio: 1,
        isGoalMet: true,
      });
    }
  }, [mode, subMode, frequency, amplitude, wavelength, tempC, airSpeed, expectedEchoTime, lastEchoTime, waveSpeed, onMissionComplete, onStatusUpdate]);

  const fireEchoPulse = () => {
    sound.playClick();
    echoPulseRef.current = {
      active: true,
      elapsed: 0,
      roundTrip: expectedEchoTime,
    };
    setLastEchoTime(null);
  };

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, timeSec: number) => {
    const dt = lastFrameRef.current ? Math.min(0.05, timeSec - lastFrameRef.current) : 0.016;
    lastFrameRef.current = timeSec;
    if (!paused) {
      phaseRef.current += dt * frequency * 2.2;
    }

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = isDark ? '#0f172a' : '#f8fafc';
    ctx.fillRect(0, 0, w, h);

    if (subMode === 'echo') {
      // Echo canyon simulation
      const pulse = echoPulseRef.current;
      if (pulse.active) {
        pulse.elapsed += dt;
        if (pulse.elapsed >= pulse.roundTrip) {
          pulse.active = false;
          setLastEchoTime(pulse.roundTrip);
          sound.playClick();
        }
      }

      const startX = 76;
      const maxCliffX = w - 64;
      const cliffX = startX + ((cliffDist - 100) / 500) * (maxCliffX - startX - 40) + 60;
      const midY = h * 0.56;

      // Ground
      ctx.fillStyle = isDark ? '#1e293b' : '#e2e8f0';
      ctx.fillRect(0, midY + 42, w, h - midY - 42);

      // Cliff rock
      ctx.fillStyle = isDark ? '#475569' : '#64748b';
      ctx.beginPath();
      ctx.moveTo(cliffX, midY + 42);
      ctx.lineTo(cliffX, 54);
      ctx.lineTo(w, 40);
      ctx.lineTo(w, midY + 42);
      ctx.closePath();
      ctx.fill();

      // Speaker / Person at startX
      ctx.fillStyle = '#06b6d4';
      ctx.beginPath();
      ctx.arc(startX - 18, midY, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 12px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('聲源', startX - 18, midY + 4);

      // Distance arrow
      ctx.strokeStyle = isDark ? '#94a3b8' : '#475569';
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(startX, midY + 64);
      ctx.lineTo(cliffX, midY + 64);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = isDark ? '#e2e8f0' : '#0f172a';
      ctx.font = '700 13px "JetBrains Mono", monospace';
      ctx.fillText(`距離 d = ${cliffDist} m（來回 2d = ${cliffDist * 2} m）`, (startX + cliffX) / 2, midY + 84);

      // Sound wave pulse arcs
      if (pulse.active) {
        const progress = pulse.elapsed / pulse.roundTrip;
        const goingOut = progress <= 0.5;
        const frac = goingOut ? progress * 2 : (1 - progress) * 2;
        const px = startX + frac * (cliffX - startX);
        const waveColor = goingOut ? '#06b6d4' : '#f59e0b';

        for (let i = 0; i < 3; i++) {
          const offset = (goingOut ? -1 : 1) * i * 10;
          ctx.strokeStyle = waveColor;
          ctx.lineWidth = 3 - i * 0.7;
          ctx.beginPath();
          ctx.arc(px + offset, midY, 22 + i * 6, goingOut ? -0.65 : Math.PI - 0.65, goingOut ? 0.65 : Math.PI + 0.65);
          ctx.stroke();
        }
        ctx.fillStyle = waveColor;
        ctx.font = '700 12px "Noto Sans TC", sans-serif';
        ctx.fillText(goingOut ? '去程聲波 →' : '← 回聲反射中', px, midY - 36);
      }

      // Live stopwatch
      ctx.fillStyle = isDark ? '#1e293b' : '#ffffff';
      ctx.strokeStyle = isDark ? '#334155' : '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(20, 18, 220, 56, 12);
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = 'left';
      ctx.fillStyle = isDark ? '#94a3b8' : '#64748b';
      ctx.font = '600 11px "Noto Sans TC", sans-serif';
      ctx.fillText(`氣溫 ${tempC}°C｜聲速 v = ${airSpeed.toFixed(1)} m/s`, 32, 37);
      ctx.fillStyle = '#06b6d4';
      ctx.font = '700 16px "JetBrains Mono", monospace';
      const showT = pulse.active ? pulse.elapsed : lastEchoTime ?? 0;
      ctx.fillText(`計時：${showT.toFixed(2)} 秒`, 32, 60);
      return;
    }

    const midY = h / 2;
    const pxPerMeter = 4.2;
    const lambdaPx = wavelength * pxPerMeter;
    const k = (2 * Math.PI) / lambdaPx;

    // Equilibrium dashed axis
    ctx.strokeStyle = isDark ? '#334155' : '#cbd5e1';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(20, midY);
    ctx.lineTo(w - 20, midY);
    ctx.stroke();
    ctx.setLineDash([]);

    if (subMode === 'transverse') {
      // Transverse wave curve
      ctx.save();
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = 3.5;
      if (isDark) {
        ctx.shadowColor = '#06b6d4';
        ctx.shadowBlur = 10;
      }
      ctx.beginPath();
      for (let x = 24; x <= w - 24; x += 2) {
        const y = midY - Math.sin(k * (x - 24) - phaseRef.current) * amplitude;
        if (x === 24) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();

      // Tracked red medium particle (only moves vertically!)
      const trackX = w * 0.38;
      const trackY = midY - Math.sin(k * (trackX - 24) - phaseRef.current) * amplitude;
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(trackX, midY - amplitude - 10);
      ctx.lineTo(trackX, midY + amplitude + 10);
      ctx.stroke();

      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(trackX, trackY, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (showOverlay) {
        ctx.fillStyle = '#f43f5e';
        ctx.font = '700 11px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('介質質點（只原地上下振動）', trackX, midY - amplitude - 18);

        // Wavelength bracket
        const startLambdaX = 64;
        const endLambdaX = Math.min(w - 30, startLambdaX + lambdaPx);
        const brY = h - 42;
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(startLambdaX, brY - 6);
        ctx.lineTo(startLambdaX, brY);
        ctx.lineTo(endLambdaX, brY);
        ctx.lineTo(endLambdaX, brY - 6);
        ctx.stroke();
        ctx.fillStyle = '#f59e0b';
        ctx.font = '700 12px "JetBrains Mono", monospace';
        ctx.fillText(`λ = ${wavelength.toFixed(1)} m`, (startLambdaX + endLambdaX) / 2, brY + 18);

        // Amplitude arrow
        ctx.strokeStyle = '#8b5cf6';
        ctx.beginPath();
        ctx.moveTo(w - 54, midY);
        ctx.lineTo(w - 54, midY - amplitude);
        ctx.stroke();
        ctx.fillStyle = '#8b5cf6';
        ctx.textAlign = 'right';
        ctx.fillText(`振幅 A=${amplitude}`, w - 62, midY - amplitude / 2 + 4);
      }
    } else {
      // Longitudinal sound wave (compression & rarefaction particles)
      const cols = 42;
      const rows = 5;
      const spacingX = (w - 60) / cols;
      for (let r = 0; r < rows; r++) {
        const y = midY - 60 + r * 30;
        for (let c = 0; c <= cols; c++) {
          const baseX = 30 + c * spacingX;
          const disp = Math.sin(k * baseX - phaseRef.current) * (amplitude * 0.32);
          const px = baseX + disp;
          const isHighlight = r === 2 && c === 16;
          ctx.fillStyle = isHighlight ? '#f43f5e' : isDark ? '#38bdf8' : '#0284c7';
          ctx.beginPath();
          ctx.arc(px, y, isHighlight ? 6.5 : 3.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
      ctx.font = '700 12px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('縱波（疏密波）：紅點只在原地「左右」往復振動，形成疏部與密部向前傳遞', w / 2, 34);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-7 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {mode === 'sandbox' && (
              <>
                <OverlayToggle label="橫波（繩波）" active={subMode === 'transverse'} onClick={() => setSubMode('transverse')} />
                <OverlayToggle label="縱波（聲波）" active={subMode === 'longitudinal'} onClick={() => setSubMode('longitudinal')} />
                <OverlayToggle label="回聲測距" active={subMode === 'echo'} onClick={() => setSubMode('echo')} />
              </>
            )}
            {subMode !== 'echo' && (
              <>
                <OverlayToggle label="波長/振幅標註" active={showOverlay} onClick={() => setShowOverlay((v) => !v)} />
                <OverlayToggle label={paused ? '已暫停' : '播放中'} active={paused} onClick={() => setPaused((v) => !v)} />
              </>
            )}
          </div>

          {subMode !== 'echo' ? (
            <button
              type="button"
              onClick={() => setAudioOn((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                audioOn
                  ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-sm'
                  : 'bg-cyan-600 hover:bg-cyan-500 text-white shadow-sm'
              }`}
            >
              {audioOn ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              {audioOn ? '停止真實發聲' : '🔊 聽聽看這個聲波！'}
            </button>
          ) : (
            <button
              type="button"
              onClick={fireEchoPulse}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-cyan-600 hover:bg-cyan-500 text-white shadow-sm cursor-pointer"
            >
              <Radio className="w-3.5 h-3.5" />
              發射聲波脈衝
            </button>
          )}
        </div>

        <HiDPICanvas
          height={350}
          onDraw={draw}
          className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden"
        />

        {subMode !== 'echo' ? (
          <div className="grid grid-cols-3 gap-2.5">
            <MetricCard label="波速 v（同介質固定）" value={`${waveSpeed} m/s`} accent="#06B6D4" />
            <MetricCard
              label="頻率 f（決定音調）"
              value={`${frequency.toFixed(1)} Hz`}
              sub={frequency >= 6 ? '高音' : frequency <= 2.5 ? '低音' : '中音'}
              accent="#F59E0B"
            />
            <MetricCard
              label="波長 λ = v / f"
              value={`${wavelength.toFixed(1)} m`}
              sub={`週期 T = ${(1 / frequency).toFixed(2)} s`}
              accent="#8B5CF6"
            />
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2.5">
            <MetricCard label="空氣聲速" value={`${airSpeed.toFixed(1)} m/s`} sub={`331 + 0.6 × ${tempC}°C`} accent="#06B6D4" />
            <MetricCard label="山壁距離 d" value={`${cliffDist} m`} sub={`總路程 ${cliffDist * 2} m`} accent="#F59E0B" />
            <MetricCard
              label="回聲來回時間"
              value={lastEchoTime ? `${lastEchoTime.toFixed(2)} s` : `預期 ${expectedEchoTime.toFixed(2)} s`}
              accent="#10B981"
            />
          </div>
        )}
      </div>

      <div className="lg:col-span-5 space-y-4 bg-slate-50/80 dark:bg-slate-950/50 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800">
        <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-100">
          {subMode === 'echo' ? '回聲測距控制台' : '波形與聲音參數'}
        </h3>

        {subMode !== 'echo' ? (
          <>
            <SliderControl
              label="頻率 f（音調高低）"
              value={frequency}
              min={1.0}
              max={8.0}
              step={0.1}
              unit="Hz"
              accentColor="#06B6D4"
              onChange={setFrequency}
              formatValue={(v) => v.toFixed(1)}
              helperText="頻率越高 → 波形越密、波長越短、聽起來音調越高！"
            />
            <SliderControl
              label="振幅 A（響度大小）"
              value={amplitude}
              min={8}
              max={70}
              step={1}
              unit="px"
              accentColor="#8B5CF6"
              onChange={setAmplitude}
              helperText="振幅越大 → 波形越高、聲音越大聲，但不會改變波速！"
            />
          </>
        ) : (
          <>
            <SliderControl
              label="空氣溫度 T"
              value={tempC}
              min={0}
              max={40}
              step={1}
              unit="°C"
              accentColor="#F43F5E"
              disabled={mode === 'mission-3'}
              onChange={setTempC}
              helperText="氣溫每升高 1°C，空氣聲速加快 0.6 m/s"
            />
            <SliderControl
              label="人與山壁距離 d"
              value={cliffDist}
              min={100}
              max={600}
              step={10}
              unit="m"
              accentColor="#06B6D4"
              onChange={setCliffDist}
              helperText="調整距離後按下「發射聲波脈衝」計時！"
            />
            <button
              type="button"
              onClick={fireEchoPulse}
              className="w-full py-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md cursor-pointer"
            >
              <Radio className="w-4 h-4" />
              發射聲波並計時回聲
            </button>
          </>
        )}

        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          <div className="font-bold text-slate-800 dark:text-white mb-1">💡 動手試聽小秘訣</div>
          點擊畫布右上方的「🔊 聽聽看這個聲波！」，一邊拖動「頻率」與「振幅」滑桿，立刻就能用耳朵記住音調與響度的差別！
        </div>
      </div>
    </div>
  );
};
