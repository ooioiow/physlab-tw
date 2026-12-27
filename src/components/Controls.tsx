import React, { useEffect, useRef } from 'react';

interface HiDPICanvasProps {
  height?: number;
  className?: string;
  onDraw: (ctx: CanvasRenderingContext2D, width: number, height: number, timeSec: number) => void;
  animate?: boolean;
  onPointerDown?: (x: number, y: number, width: number, height: number) => void;
  onPointerMove?: (x: number, y: number, width: number, height: number) => void;
  onPointerUp?: () => void;
}

export const HiDPICanvas: React.FC<HiDPICanvasProps> = ({
  height = 380,
  className = '',
  onDraw,
  animate = true,
  onPointerDown,
  onPointerMove,
  onPointerUp,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef(onDraw);
  drawRef.current = onDraw;

  const sizeRef = useRef({ w: 640, h: height });

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const updateSize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(280, Math.floor(rect.width));
      const h = height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      sizeRef.current = { w, h };
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (!animate) {
          drawRef.current(ctx, w, h, performance.now() / 1000);
        }
      }
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(container);

    let rafId = 0;
    const start = performance.now();

    const loop = (now: number) => {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const { w, h } = sizeRef.current;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawRef.current(ctx, w, h, (now - start) / 1000);
      }
      if (animate) {
        rafId = requestAnimationFrame(loop);
      }
    };

    if (animate) {
      rafId = requestAnimationFrame(loop);
    }

    return () => {
      ro.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [height, animate]);

  // Redraw when non-animated draw callback updates
  useEffect(() => {
    if (!animate) {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        drawRef.current(ctx, sizeRef.current.w, sizeRef.current.h, performance.now() / 1000);
      }
    }
  });

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      w: sizeRef.current.w,
      h: sizeRef.current.h,
    };
  };

  return (
    <div ref={containerRef} className={`w-full relative select-none ${className}`}>
      <canvas
        ref={canvasRef}
        className="block rounded-2xl touch-none"
        onPointerDown={(e) => {
          if (!onPointerDown) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          const { x, y, w, h } = getCoords(e);
          onPointerDown(x, y, w, h);
        }}
        onPointerMove={(e) => {
          if (!onPointerMove) return;
          const { x, y, w, h } = getCoords(e);
          onPointerMove(x, y, w, h);
        }}
        onPointerUp={() => {
          onPointerUp?.();
        }}
        onPointerCancel={() => {
          onPointerUp?.();
        }}
      />
    </div>
  );
};

interface SliderControlProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  accentColor?: string;
  disabled?: boolean;
  onChange: (value: number) => void;
  formatValue?: (value: number) => string;
  helperText?: string;
}

export const SliderControl: React.FC<SliderControlProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  accentColor = '#06B6D4',
  disabled = false,
  onChange,
  formatValue,
  helperText,
}) => {
  const display = formatValue ? formatValue(value) : `${Number.isInteger(step) ? Math.round(value) : value.toFixed(1)}`;
  return (
    <div className={`space-y-1.5 ${disabled ? 'opacity-50 pointer-events-none' : ''}`}>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="font-semibold text-slate-700 dark:text-slate-200">{label}</span>
        <span
          className="font-mono font-bold text-xs px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 tabular-nums"
          style={{ color: accentColor }}
        >
          {display} {unit}
        </span>
      </div>
      <input
        type="range"
        className="w-full phys-slider"
        style={{ color: accentColor }}
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(parseFloat(e.target.value))}
      />
      {helperText && <p className="text-xs text-slate-500 dark:text-slate-400">{helperText}</p>}
    </div>
  );
};

interface MetricCardProps {
  label: string;
  value: string;
  sub?: string;
  accent?: string;
  highlight?: boolean;
}

export const MetricCard: React.FC<MetricCardProps> = ({ label, value, sub, accent, highlight = false }) => (
  <div
    className={`rounded-xl px-3 py-2.5 border transition-colors ${
      highlight
        ? 'bg-emerald-50/90 border-emerald-300 dark:bg-emerald-950/40 dark:border-emerald-700'
        : 'bg-slate-50/90 border-slate-200/80 dark:bg-slate-800/70 dark:border-slate-700/80'
    }`}
  >
    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{label}</div>
    <div
      className="font-mono font-bold text-base sm:text-lg leading-tight mt-0.5 tabular-nums text-slate-900 dark:text-white"
      style={accent ? { color: accent } : undefined}
    >
      {value}
    </div>
    {sub && <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{sub}</div>}
  </div>
);

interface OverlayToggleProps {
  label: string;
  active: boolean;
  onClick: () => void;
}

export const OverlayToggle: React.FC<OverlayToggleProps> = ({ label, active, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
      active
        ? 'bg-slate-900 text-white border-slate-900 dark:bg-cyan-500 dark:text-slate-950 dark:border-cyan-400 shadow-sm'
        : 'bg-white/90 text-slate-600 border-slate-200 hover:border-slate-400 dark:bg-slate-900/80 dark:text-slate-300 dark:border-slate-700'
    }`}
  >
    {active ? '✓ ' : ''}
    {label}
  </button>
);

export function drawArrow(
  ctx: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  color: string,
  lineWidth = 3,
  label?: string
) {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const len = Math.hypot(dx, dy);
  if (len < 3) return;
  const angle = Math.atan2(dy, dx);
  const head = Math.min(11, Math.max(7, len * 0.28));

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.lineTo(toX, toY);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(toX, toY);
  ctx.lineTo(toX - head * Math.cos(angle - Math.PI / 6), toY - head * Math.sin(angle - Math.PI / 6));
  ctx.lineTo(toX - head * Math.cos(angle + Math.PI / 6), toY - head * Math.sin(angle + Math.PI / 6));
  ctx.closePath();
  ctx.fill();

  if (label) {
    ctx.font = '700 12px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'left';
    const mx = (fromX + toX) / 2;
    const my = (fromY + toY) / 2;
    ctx.fillText(label, mx + (dy === 0 ? -18 : 10), my + (dx === 0 ? 4 : -8));
  }
  ctx.restore();
}
