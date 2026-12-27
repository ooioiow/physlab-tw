import React, { useEffect, useRef, useState } from 'react';
import { RotateCcw, Zap } from 'lucide-react';
import { HiDPICanvas, MetricCard, OverlayToggle, SliderControl } from '../components/Controls';
import { analyzeTwoBulbCircuit } from '../physics/engines';
import type { SimProps } from '../types/physics';
import { sound } from '../utils/sound';

export const CircuitsSim: React.FC<SimProps> = ({
  mode,
  activePresetId,
  presetTrigger,
  isDark,
  onMissionComplete,
  onStatusUpdate,
}) => {
  const [subMode, setSubMode] = useState<'static' | 'circuit'>('circuit');

  // Static induction state machine
  const [rodNear, setRodNear] = useState(false);
  const [grounded, setGrounded] = useState(false);
  const [sphereCharge, setSphereCharge] = useState<'neutral' | 'positive'>('neutral');

  // Circuit state
  const [topology, setTopology] = useState<'series' | 'parallel'>('series');
  const [voltage, setVoltage] = useState(6);
  const [r1, setR1] = useState(4);
  const [r2, setR2] = useState(2);
  const [bulb1On, setBulb1On] = useState(true);
  const [bulb2On, setBulb2On] = useState(true);
  const [showElectronFlow, setShowElectronFlow] = useState(false);
  const [sawFullParallel, setSawFullParallel] = useState(false);

  const flowPhaseRef = useRef(0);
  const lastFrameRef = useRef(0);
  const triggeredRef = useRef<string | null>(null);

  useEffect(() => {
    triggeredRef.current = null;
    setSawFullParallel(false);
    setRodNear(false);
    setGrounded(false);
    setSphereCharge('neutral');

    if (mode === 'mission-1') {
      setSubMode('static');
    } else if (mode === 'mission-2') {
      setSubMode('circuit');
      setTopology('series');
      setVoltage(6);
      setR1(4);
      setR2(2);
      setBulb1On(true);
      setBulb2On(true);
    } else if (mode === 'mission-3') {
      setSubMode('circuit');
      setTopology('series');
      setVoltage(12);
      setR1(4);
      setR2(6);
      setBulb1On(true);
      setBulb2On(true);
    }
  }, [mode]);

  useEffect(() => {
    if (mode !== 'sandbox' || !activePresetId) return;
    if (activePresetId === 'series-demo') {
      setSubMode('circuit');
      setTopology('series');
      setVoltage(12);
      setR1(4);
      setR2(2);
      setBulb1On(true);
      setBulb2On(true);
    } else if (activePresetId === 'parallel-demo') {
      setSubMode('circuit');
      setTopology('parallel');
      setVoltage(12);
      setR1(4);
      setR2(6);
      setBulb1On(true);
      setBulb2On(true);
    } else if (activePresetId === 'electron-view') {
      setSubMode('circuit');
      setShowElectronFlow(true);
    } else if (activePresetId === 'static-lab') {
      setSubMode('static');
      setRodNear(false);
      setGrounded(false);
      setSphereCharge('neutral');
    }
  }, [mode, activePresetId, presetTrigger]);

  // Handle static induction transitions faithfully
  const toggleRod = () => {
    sound.playClick();
    if (rodNear) {
      // Moving rod away!
      if (grounded) {
        // Common CAP trap! Removing rod while STILL grounded lets electrons rush back -> neutral!
        setSphereCharge('neutral');
      }
      setRodNear(false);
    } else {
      setRodNear(true);
    }
  };

  const toggleGround = () => {
    sound.playClick();
    if (!grounded) {
      setGrounded(true);
      if (rodNear) {
        // Negative rod repels electrons to ground -> net positive!
        setSphereCharge('positive');
      }
    } else {
      setGrounded(false);
    }
  };

  const circuit = analyzeTwoBulbCircuit(voltage, r1, r2, topology, bulb1On, bulb2On);

  // Track mission 3 intermediate step
  useEffect(() => {
    if (mode === 'mission-3' && topology === 'parallel' && voltage === 12 && bulb1On && bulb2On && Math.abs(circuit.totalCurrent - 5.0) < 0.1) {
      setSawFullParallel(true);
    }
  }, [mode, topology, voltage, bulb1On, bulb2On, circuit.totalCurrent]);

  useEffect(() => {
    if (mode === 'mission-1') {
      const ok = !rodNear && !grounded && sphereCharge === 'positive';
      onStatusUpdate({
        progressText: ok
          ? '成功完成感應起電！金屬球最終帶正電！'
          : !rodNear && sphereCharge === 'neutral'
            ? '步驟 1：先讓「負電棒靠近」金屬球'
            : rodNear && !grounded && sphereCharge === 'neutral'
              ? '步驟 2：維持帶電棒在旁，按下「手指接地」導走負電荷'
              : rodNear && grounded
                ? '步驟 3：先「移除接地」（小心！不能先移開帶電棒喔）'
                : '步驟 4：最後「移開帶電棒」，正電荷均勻分布！',
        progressRatio: ok ? 1 : sphereCharge === 'positive' ? (grounded ? 0.55 : 0.8) : rodNear ? 0.3 : 0.1,
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm1') {
        triggeredRef.current = 'm1';
        setTimeout(() => onMissionComplete(1), 500);
      }
    } else if (mode === 'mission-2') {
      const ok = topology === 'series' && bulb1On && bulb2On && Math.abs(circuit.totalCurrent - 2.0) <= 0.05;
      onStatusUpdate({
        progressText: ok
          ? '歐姆定律達成！V = 12 V ÷ (4+2) Ω = 2.00 A！'
          : `目前總電流 I = ${circuit.totalCurrent.toFixed(2)} A（目標：2.00 A）`,
        progressRatio: Math.max(0.1, 1 - Math.abs(circuit.totalCurrent - 2) / 2),
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm2') {
        triggeredRef.current = 'm2';
        setTimeout(() => onMissionComplete(2), 450);
      }
    } else if (mode === 'mission-3') {
      const ok = sawFullParallel && topology === 'parallel' && bulb1On && !bulb2On && Math.abs(circuit.i1 - 3.0) <= 0.1;
      onStatusUpdate({
        progressText: !sawFullParallel
          ? '步驟 1/2：切換成「並聯模式」（V=12V, R1=4Ω, R2=6Ω），觀察總電流 5.0 A！'
          : ok
            ? '驗證成功！拔掉燈泡 2 後，燈泡 1 依然維持 3.0 A 穩定發亮！'
            : '步驟 2/2：點擊「拔掉燈泡 2」，看燈泡 1 亮度有沒有改變！',
        progressRatio: ok ? 1 : sawFullParallel ? 0.65 : 0.25,
        isGoalMet: ok,
      });
      if (ok && triggeredRef.current !== 'm3') {
        triggeredRef.current = 'm3';
        setTimeout(() => onMissionComplete(3), 500);
      }
    } else {
      onStatusUpdate({
        progressText:
          subMode === 'static'
            ? `金屬球目前狀態：${sphereCharge === 'positive' ? '帶正電 (+)' : '電中性'}`
            : `${topology === 'series' ? '串聯' : '並聯'} ｜ I總=${circuit.totalCurrent.toFixed(2)}A ｜ R總=${
                Number.isFinite(circuit.totalResistance) ? `${circuit.totalResistance.toFixed(1)}Ω` : '斷路'
              }`,
        progressRatio: 1,
        isGoalMet: true,
      });
    }
  }, [mode, subMode, rodNear, grounded, sphereCharge, topology, bulb1On, bulb2On, circuit, sawFullParallel, onMissionComplete, onStatusUpdate]);

  const draw = (ctx: CanvasRenderingContext2D, w: number, h: number, timeSec: number) => {
    const dt = lastFrameRef.current ? Math.min(0.05, timeSec - lastFrameRef.current) : 0.016;
    lastFrameRef.current = timeSec;
    flowPhaseRef.current += dt * Math.min(6, circuit.totalCurrent) * 38;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = isDark ? '#0f172a' : '#f8fafc';
    ctx.fillRect(0, 0, w, h);

    if (subMode === 'static') {
      const cx = w * 0.56;
      const cy = h * 0.48;
      const r = 64;

      // Insulating stand
      ctx.fillStyle = '#64748b';
      ctx.fillRect(cx - 10, cy + r, 20, 68);
      ctx.fillRect(cx - 38, cy + r + 64, 76, 12);

      // Metal sphere
      const grad = ctx.createRadialGradient(cx - 20, cy - 20, 10, cx, cy, r);
      grad.addColorStop(0, '#e2e8f0');
      grad.addColorStop(1, '#94a3b8');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isDark ? '#cbd5e1' : '#334155';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Negative charged rod on left
      const rodX = rodNear ? cx - r - 96 : 24;
      ctx.fillStyle = '#3b82f6';
      ctx.beginPath();
      ctx.roundRect(rodX, cy - 16, 82, 32, 8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 14px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('− − − −', rodX + 41, cy + 5);

      // Ground wire on right
      if (grounded) {
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx + r, cy);
        ctx.lineTo(cx + r + 48, cy);
        ctx.lineTo(cx + r + 48, cy + 75);
        ctx.stroke();
        // Ground symbol
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.moveTo(cx + r + 32 + i * 5, cy + 75 + i * 7);
          ctx.lineTo(cx + r + 64 - i * 5, cy + 75 + i * 7);
          ctx.stroke();
        }
        ctx.fillStyle = '#10b981';
        ctx.font = '700 11px "Noto Sans TC", sans-serif';
        ctx.fillText('接地（電子排入地面）', cx + r + 48, cy - 12);
      }

      // Draw + and - charges on sphere
      const drawCharge = (x: number, y: number, sign: '+' | '-') => {
        ctx.fillStyle = sign === '+' ? '#ef4444' : '#2563eb';
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 13px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(sign, x, y + 4.5);
      };

      const plusPos = [
        [cx - 32, cy - 26],
        [cx - 38, cy],
        [cx - 32, cy + 26],
        [cx, cy - 36],
        [cx, cy + 36],
      ];
      if (sphereCharge === 'positive' && !rodNear) {
        // Uniform positive distribution
        const angles = [0, 1.25, 2.5, 3.75, 5.0];
        angles.forEach((a) => drawCharge(cx + Math.cos(a) * 42, cy + Math.sin(a) * 42, '+'));
      } else {
        plusPos.forEach(([px, py]) => drawCharge(px, py, '+'));
        if (sphereCharge === 'neutral') {
          const shiftX = rodNear ? 34 : 0;
          [
            [cx + shiftX - 4, cy - 26],
            [cx + shiftX + 4, cy],
            [cx + shiftX - 4, cy + 26],
            [cx + shiftX - 10, cy - 12],
            [cx + shiftX - 10, cy + 12],
          ].forEach(([nx, ny]) => drawCharge(nx, ny, '-'));
        }
      }

      ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
      ctx.font = '700 13px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        sphereCharge === 'positive' && !rodNear
          ? '✓ 感應起電完成！金屬球均勻帶正電！'
          : rodNear && sphereCharge === 'neutral'
            ? '靜電感應中：近端感應正電、電子被排斥到遠端'
            : rodNear && sphereCharge === 'positive'
              ? '遠端電子已逃入地面！請先「移除接地」再移走帶電棒！'
              : '電中性金屬球（正負電荷數量相等）',
        w / 2,
        34
      );
      return;
    }

    // Circuit board drawing
    const leftX = 68;
    const rightX = w - 68;
    const topY = 74;
    const botY = h - 66;
    const midY = (topY + botY) / 2;

    const drawBulb = (x: number, y: number, label: string, rVal: number, power: number, connected: boolean) => {
      if (connected && power > 0.1) {
        const glowR = Math.min(54, 18 + Math.sqrt(power) * 5.2);
        const grad = ctx.createRadialGradient(x, y, 4, x, y, glowR);
        grad.addColorStop(0, 'rgba(253, 224, 71, 0.95)');
        grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, glowR, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = connected ? (power > 0.1 ? '#fef08a' : '#e2e8f0') : 'rgba(148,163,184,0.25)';
      ctx.strokeStyle = connected ? '#ca8a04' : '#94a3b8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(x, y, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(connected ? `${rVal}Ω` : '斷路', x, y + 4);

      ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
      ctx.font = '700 11px "Noto Sans TC", sans-serif';
      ctx.fillText(`${label}${connected ? ` (${power.toFixed(1)}W)` : ' (已拔除)'}`, x, y - 24);
    };

    const drawFlowDots = (x1: number, y1: number, x2: number, y2: number, current: number) => {
      if (current <= 0.02) return;
      const len = Math.hypot(x2 - x1, y2 - y1);
      const step = 28;
      const dir = showElectronFlow ? -1 : 1;
      const offset = ((flowPhaseRef.current * (current / Math.max(0.5, circuit.totalCurrent)) * dir) % step + step) % step;
      ctx.fillStyle = showElectronFlow ? '#38bdf8' : '#f43f5e';
      for (let d = offset; d < len; d += step) {
        const t = d / len;
        ctx.beginPath();
        ctx.arc(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    // Wires
    ctx.strokeStyle = isDark ? '#64748b' : '#475569';
    ctx.lineWidth = 3.5;
    if (topology === 'series') {
      ctx.strokeRect(leftX, topY, rightX - leftX, botY - topY);
      drawFlowDots(leftX, botY, leftX, topY, circuit.totalCurrent);
      drawFlowDots(leftX, topY, rightX, topY, circuit.totalCurrent);
      drawFlowDots(rightX, topY, rightX, botY, circuit.totalCurrent);
      drawFlowDots(rightX, botY, leftX, botY, circuit.totalCurrent);

      drawBulb(leftX + (rightX - leftX) * 0.35, topY, '燈泡 1', r1, circuit.p1, bulb1On);
      drawBulb(leftX + (rightX - leftX) * 0.72, topY, '燈泡 2', r2, circuit.p2, bulb2On);
    } else {
      // Parallel: two horizontal branches at topY and midY
      const b1Y = topY;
      const b2Y = midY + 12;
      ctx.beginPath();
      ctx.moveTo(leftX, botY);
      ctx.lineTo(leftX, b1Y);
      ctx.lineTo(rightX, b1Y);
      ctx.lineTo(rightX, botY);
      ctx.lineTo(leftX, botY);
      ctx.moveTo(leftX, b2Y);
      ctx.lineTo(rightX, b2Y);
      ctx.stroke();

      drawFlowDots(leftX, botY, leftX, b2Y, circuit.totalCurrent);
      drawFlowDots(leftX, b2Y, leftX, b1Y, circuit.i1);
      drawFlowDots(leftX, b1Y, rightX, b1Y, circuit.i1);
      drawFlowDots(leftX, b2Y, rightX, b2Y, circuit.i2);
      drawFlowDots(rightX, b1Y, rightX, b2Y, circuit.i1);
      drawFlowDots(rightX, b2Y, rightX, botY, circuit.totalCurrent);
      drawFlowDots(rightX, botY, leftX, botY, circuit.totalCurrent);

      drawBulb((leftX + rightX) / 2, b1Y, '燈泡 1', r1, circuit.p1, bulb1On);
      drawBulb((leftX + rightX) / 2, b2Y, '燈泡 2', r2, circuit.p2, bulb2On);
    }

    // Battery on bottom center
    const batX = (leftX + rightX) / 2;
    ctx.fillStyle = isDark ? '#1e293b' : '#ffffff';
    ctx.fillRect(batX - 38, botY - 18, 76, 36);
    ctx.strokeStyle = '#8b5cf6';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(batX - 38, botY - 18, 76, 36);
    ctx.fillStyle = '#8b5cf6';
    ctx.font = '800 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`+ ${voltage}V −`, batX, botY + 5);

    // Flow legend
    ctx.fillStyle = showElectronFlow ? '#38bdf8' : '#f43f5e';
    ctx.font = '700 12px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(
      showElectronFlow ? '● 藍點：真實電子流（負極 → 正極）' : '● 紅點：傳統電流（正極 → 負極）',
      18,
      26
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-7 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {mode === 'sandbox' && (
              <>
                <OverlayToggle label="串並聯電路板" active={subMode === 'circuit'} onClick={() => setSubMode('circuit')} />
                <OverlayToggle label="靜電感應" active={subMode === 'static'} onClick={() => setSubMode('static')} />
              </>
            )}
            {subMode === 'circuit' && (
              <OverlayToggle
                label={showElectronFlow ? '顯示：真實電子流 (負→正)' : '顯示：傳統電流 (正→負)'}
                active={showElectronFlow}
                onClick={() => setShowElectronFlow((v) => !v)}
              />
            )}
          </div>
        </div>

        <HiDPICanvas
          height={355}
          onDraw={draw}
          className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden"
        />

        {subMode === 'circuit' && (
          <div className="grid grid-cols-3 gap-2.5">
            <MetricCard label="安培計（總電流）" value={`${circuit.totalCurrent.toFixed(2)} A`} accent="#8B5CF6" />
            <MetricCard label="燈泡 1 電流 / 電壓" value={`${circuit.i1.toFixed(2)}A / ${circuit.v1.toFixed(1)}V`} accent="#06B6D4" />
            <MetricCard label="燈泡 2 電流 / 電壓" value={`${circuit.i2.toFixed(2)}A / ${circuit.v2.toFixed(1)}V`} accent="#F59E0B" />
          </div>
        )}
      </div>

      <div className="lg:col-span-5 space-y-4 bg-slate-50/80 dark:bg-slate-950/50 rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-slate-800">
        {subMode === 'static' ? (
          <>
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-100">感應起電操作盤</h3>
              <button
                type="button"
                onClick={() => {
                  setRodNear(false);
                  setGrounded(false);
                  setSphereCharge('neutral');
                }}
                className="text-xs font-semibold text-slate-500 inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                重置電中性
              </button>
            </div>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={toggleRod}
                className={`w-full py-3 rounded-xl font-bold text-sm border transition-all cursor-pointer ${
                  rodNear
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border-slate-300 dark:border-slate-700'
                }`}
              >
                {rodNear ? '◀ 移開帶負電塑膠棒' : '▶ 讓帶負電塑膠棒靠近金屬球'}
              </button>
              <button
                type="button"
                onClick={toggleGround}
                className={`w-full py-3 rounded-xl font-bold text-sm border transition-all cursor-pointer ${
                  grounded
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border-slate-300 dark:border-slate-700'
                }`}
              >
                {grounded ? '✋ 移除接地線（斷開接地）' : '⚡ 手指觸碰接地（導走排斥電荷）'}
              </button>
            </div>
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 text-xs text-slate-600 dark:text-slate-300">
              正確順序：<strong>靠近 → 接地 → 移除接地 → 移開棒子</strong>！你可以故意先移開棒子再斷地，看看會發生什麼事！
            </div>
          </>
        ) : (
          <>
            <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-violet-500" />
              電路參數控制盤
            </h3>

            <div className="grid grid-cols-2 gap-2">
              {(['series', 'parallel'] as const).map((top) => (
                <button
                  key={top}
                  type="button"
                  disabled={mode === 'mission-2'}
                  onClick={() => {
                    sound.playClick();
                    setTopology(top);
                  }}
                  className={`py-2.5 rounded-xl font-bold text-sm border cursor-pointer disabled:opacity-55 ${
                    topology === top
                      ? 'bg-violet-600 text-white border-violet-600'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {top === 'series' ? '串聯電路' : '並聯電路'}
                </button>
              ))}
            </div>

            <SliderControl label="電池電壓 V" value={voltage} min={3} max={18} step={1} unit="V" accentColor="#8B5CF6" onChange={setVoltage} />
            <SliderControl
              label="燈泡 1 電阻 R1"
              value={r1}
              min={2}
              max={10}
              step={1}
              unit="Ω"
              accentColor="#06B6D4"
              disabled={mode === 'mission-2' || mode === 'mission-3'}
              onChange={setR1}
            />
            <SliderControl
              label="燈泡 2 電阻 R2"
              value={r2}
              min={2}
              max={10}
              step={1}
              unit="Ω"
              accentColor="#F59E0B"
              disabled={mode === 'mission-2' || mode === 'mission-3'}
              onChange={setR2}
            />

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setBulb1On((v) => !v);
                }}
                className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  bulb1On
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                    : 'bg-slate-200 text-slate-600 border-slate-300 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                燈泡 1：{bulb1On ? '接通中（點此拔除）' : '已拔除（點此裝回）'}
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setBulb2On((v) => !v);
                }}
                className={`py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  bulb2On
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                    : 'bg-slate-200 text-slate-600 border-slate-300 dark:bg-slate-800 dark:text-slate-400'
                }`}
              >
                燈泡 2：{bulb2On ? '接通中（點此拔除）' : '已拔除（點此裝回）'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
