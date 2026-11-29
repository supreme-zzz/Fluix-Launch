import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { ColorElementTarget, ElementColors } from '../types/fluix';
import { COLOR_ELEMENT_LABELS } from '../data/fluixDefaults';

interface ColorWheelProps {
  elementColors: ElementColors;
  selectedTarget: ColorElementTarget;
  onSelectTarget: (target: ColorElementTarget) => void;
  onChangeColor: (target: ColorElementTarget, hex: string) => void;
  onResetElement: (target: ColorElementTarget) => void;
  onResetAll: () => void;
}

function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const f = (n: number, k = (n + h / 60) % 6) =>
    v - v * s * Math.max(Math.min(k, 4 - k, 1), 0);
  return [Math.round(f(5) * 255), Math.round(f(3) * 255), Math.round(f(1) * 255)];
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((x) => Math.max(0, Math.min(255, x)).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  const v = max;
  return { h, s, v };
}

const MONO_SWATCHES = ['#FFFFFF', '#E4E4E7', '#A1A1AA', '#52525B', '#18181B', '#000000'];

export const ColorWheel: React.FC<ColorWheelProps> = ({
  elementColors,
  selectedTarget,
  onSelectTarget,
  onChangeColor,
  onResetElement,
  onResetAll,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const currentHex = elementColors[selectedTarget];
  const { h, s, v } = hexToHsv(currentHex);
  const [brightness, setBrightness] = useState(Math.round(v * 100));
  const [hexInput, setHexInput] = useState(currentHex);

  useEffect(() => {
    const parsed = hexToHsv(currentHex);
    setBrightness(Math.round(parsed.v * 100));
    setHexInput(currentHex);
  }, [currentHex, selectedTarget]);

  const wheelSize = 188;
  const radius = wheelSize / 2;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = wheelSize * dpr;
    canvas.height = wheelSize * dpr;
    ctx.scale(dpr, dpr);

    const img = ctx.createImageData(wheelSize, wheelSize);
    const data = img.data;
    const val = Math.max(0.15, brightness / 100);

    for (let y = 0; y < wheelSize; y++) {
      for (let x = 0; x < wheelSize; x++) {
        const dx = x - radius;
        const dy = y - radius;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const idx = (y * wheelSize + x) * 4;

        if (dist <= radius) {
          let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
          if (angle < 0) angle += 360;
          const sat = Math.min(1, dist / radius);
          const [r, g, b] = hsvToRgb(angle, sat, val);
          data[idx] = r;
          data[idx + 1] = g;
          data[idx + 2] = b;
          data[idx + 3] = dist > radius - 1.2 ? Math.round((radius - dist) * 212) : 255;
        } else {
          data[idx + 3] = 0;
        }
      }
    }

    ctx.putImageData(img, 0, 0);
  }, [brightness, radius]);

  const pickAtClientPoint = useCallback(
    (clientX: number, clientY: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left - rect.width / 2;
      const y = clientY - rect.top - rect.height / 2;
      const maxR = rect.width / 2;
      const dist = Math.min(maxR, Math.sqrt(x * x + y * y));
      let angle = (Math.atan2(y, x) * 180) / Math.PI;
      if (angle < 0) angle += 360;
      const sat = dist / maxR;
      const val = Math.max(0.08, brightness / 100);
      const [r, g, b] = hsvToRgb(angle, sat, val);
      const nextHex = rgbToHex(r, g, b);
      onChangeColor(selectedTarget, nextHex);
    },
    [brightness, onChangeColor, selectedTarget]
  );

  useEffect(() => {
    if (!isDragging) return;
    const onMove = (e: PointerEvent) => {
      pickAtClientPoint(e.clientX, e.clientY);
    };
    const onUp = () => setIsDragging(false);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [isDragging, pickAtClientPoint]);

  const handleBrightnessChange = (nextPct: number) => {
    setBrightness(nextPct);
    const [r, g, b] = hsvToRgb(h, s, nextPct / 100);
    onChangeColor(selectedTarget, rgbToHex(r, g, b));
  };

  const handleHexCommit = (val: string) => {
    setHexInput(val);
    if (/^#[0-9A-Fa-f]{6}$/.test(val)) {
      onChangeColor(selectedTarget, val.toUpperCase());
    }
  };

  // Marker position
  const rad = (h * Math.PI) / 180;
  const markerDist = s * (radius - 6);
  const markerX = radius + Math.cos(rad) * markerDist;
  const markerY = radius + Math.sin(rad) * markerDist;

  return (
    <div className="space-y-5">
      {/* Element Target Selector */}
      <div>
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Target Element
          </span>
          <button
            type="button"
            onClick={onResetAll}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset All to B&amp;W</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {(Object.keys(COLOR_ELEMENT_LABELS) as ColorElementTarget[]).map((targetKey) => {
            const active = selectedTarget === targetKey;
            const swatch = elementColors[targetKey];
            return (
              <button
                key={targetKey}
                type="button"
                onClick={() => onSelectTarget(targetKey)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                  active
                    ? 'border-zinc-900 dark:border-white bg-zinc-900 text-white dark:bg-white dark:text-zinc-950'
                    : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 text-zinc-800 dark:text-zinc-200 hover:border-zinc-400 dark:hover:border-zinc-600'
                }`}
              >
                <span
                  className="w-4 h-4 rounded-full shrink-0 border border-zinc-400/50"
                  style={{ backgroundColor: swatch }}
                />
                <span className="text-xs font-medium truncate">
                  {COLOR_ELEMENT_LABELS[targetKey].label}
                </span>
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
          {COLOR_ELEMENT_LABELS[selectedTarget].hint}
        </p>
      </div>

      {/* Wheel + Controls */}
      <div className="flex flex-col sm:flex-row items-center gap-6 pt-2">
        <div className="relative shrink-0" style={{ width: wheelSize, height: wheelSize }}>
          <canvas
            ref={canvasRef}
            onPointerDown={(e) => {
              setIsDragging(true);
              pickAtClientPoint(e.clientX, e.clientY);
            }}
            style={{ width: wheelSize, height: wheelSize }}
            className="rounded-full cursor-crosshair touch-none shadow-inner ring-1 ring-zinc-300 dark:ring-zinc-700"
          />
          <div
            className="pointer-events-none absolute w-4 h-4 -ml-2 -mt-2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.65)]"
            style={{
              left: markerX,
              top: markerY,
              backgroundColor: currentHex,
            }}
          />
        </div>

        <div className="flex-1 w-full space-y-4">
          {/* Brightness slider */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-medium text-zinc-700 dark:text-zinc-300">Luminance</span>
              <span className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                {brightness}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={brightness}
              onChange={(e) => handleBrightnessChange(Number(e.target.value))}
              className="w-full accent-zinc-900 dark:accent-white cursor-pointer"
            />
          </div>

          {/* Hex & Reset */}
          <div className="flex items-center gap-2">
            <div
              className="w-9 h-9 rounded-lg border border-zinc-300 dark:border-zinc-700 shrink-0"
              style={{ backgroundColor: currentHex }}
            />
            <input
              type="text"
              value={hexInput}
              onChange={(e) => handleHexCommit(e.target.value)}
              maxLength={7}
              aria-label="Hex Color Value"
              className="flex-1 h-9 px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-xs font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-900 dark:focus:ring-white"
            />
            <button
              type="button"
              onClick={() => onResetElement(selectedTarget)}
              className="h-9 px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Reset
            </button>
          </div>

          {/* Pure Monochrome Quick Swatches */}
          <div>
            <span className="block text-xs text-zinc-500 dark:text-zinc-400 mb-2">
              Monochrome Base Swatches
            </span>
            <div className="flex items-center gap-2">
              {MONO_SWATCHES.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => onChangeColor(selectedTarget, swatch)}
                  aria-label={`Set ${selectedTarget} to ${swatch}`}
                  className={`w-7 h-7 rounded-lg border transition-transform hover:scale-105 cursor-pointer ${
                    currentHex.toUpperCase() === swatch
                      ? 'ring-2 ring-offset-2 ring-zinc-900 dark:ring-white dark:ring-offset-zinc-950 border-transparent'
                      : 'border-zinc-300 dark:border-zinc-700'
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
