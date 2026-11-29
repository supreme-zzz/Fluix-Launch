import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowUpCircle,
  Check,
  Copy,
  Download,
  ExternalLink,
  FolderLock,
  GitBranch,
  Hand,
  Image as ImageIcon,
  Layers,
  Palette,
  Pin,
  RefreshCw,
  RotateCcw,
  Sliders,
  Sparkles,
  Upload,
  Zap,
} from 'lucide-react';
import {
  AnimationStyle,
  BaseThemeMode,
  ColorElementTarget,
  FloatingSide,
  FluixConfig,
  GestureAction,
  GestureTrigger,
  IconPackStyle,
  IconShape,
  QuickSettingsState,
  SmartContext,
} from '../types/fluix';
import {
  DEFAULT_ELEMENT_COLORS_BY_THEME,
  GESTURE_ACTION_LABELS,
  GESTURE_TRIGGER_LABELS,
  LAUNCHER_APPS,
  WALLPAPERS,
  getMotionTransition,
} from '../data/fluixDefaults';
import { ColorWheel } from './ColorWheel';
import { AppTileIcon } from './AppTileIcon';
import { getBakedBuildContext, UpdateCheckResult } from '../services/updater';
import {
  isRunningInAndroidLauncher,
  openUrlInBrowser,
  reloadNativeLauncher,
  resetNativeWebOta,
  startNativeWebOtaUpdate,
} from '../bridge/fluixNative';
import type { OtaProgressState } from '../App';

export type StudioSection =
  | 'launcher'
  | 'appearance'
  | 'motion'
  | 'icons'
  | 'smart'
  | 'privacy'
  | 'backup';

interface SettingsStudioProps {
  activeSection: StudioSection;
  onSelectSection: (section: StudioSection) => void;
  config: FluixConfig;
  onUpdateConfig: (updater: (prev: FluixConfig) => FluixConfig) => void;
  quickSettings: QuickSettingsState;
  onUpdateQuickSettings: (patch: Partial<QuickSettingsState>) => void;
  onResetAll: () => void;
  onReplayWelcome: () => void;
  updateCheckResult?: UpdateCheckResult | null;
  isCheckingUpdate?: boolean;
  onCheckForUpdates?: () => void;
  otaProgress?: OtaProgressState;
}

const SECTION_NAV: {
  id: StudioSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'launcher', label: 'Default & Wallpaper', icon: ImageIcon },
  { id: 'appearance', label: 'Theme & Color Wheel', icon: Palette },
  { id: 'motion', label: 'Motion & Gestures', icon: Hand },
  { id: 'icons', label: 'Icons & Blur', icon: Layers },
  { id: 'smart', label: 'Smart & Floating', icon: Sparkles },
  { id: 'privacy', label: 'Private Folder', icon: FolderLock },
  { id: 'backup', label: 'Backup & Restore', icon: Sliders },
];

export const SettingsStudio: React.FC<SettingsStudioProps> = ({
  activeSection,
  onSelectSection,
  config,
  onUpdateConfig,
  quickSettings,
  onUpdateQuickSettings,
  onResetAll,
  onReplayWelcome,
  updateCheckResult = null,
  isCheckingUpdate = false,
  onCheckForUpdates,
  otaProgress = { progress: 0, status: 'idle' },
}) => {
  const [selectedColorTarget, setSelectedColorTarget] =
    useState<ColorElementTarget>('accents');
  const [copyStatus, setCopyStatus] = useState(false);
  const [restoreText, setRestoreText] = useState('');
  const [restoreFeedback, setRestoreFeedback] = useState<{
    type: 'ok' | 'err';
    msg: string;
  } | null>(null);
  const [motionTestFlip, setMotionTestFlip] = useState(false);

  const wallpaperFileRef = useRef<HTMLInputElement | null>(null);
  const backupFileRef = useRef<HTMLInputElement | null>(null);
  const bakedBuild = getBakedBuildContext();

  const isDarkSurface =
    config.baseTheme === 'dark' || config.baseTheme === 'oled';

  const handleThemeChange = (nextTheme: BaseThemeMode) => {
    onUpdateConfig((prev) => ({
      ...prev,
      baseTheme: nextTheme,
      elementColors: { ...DEFAULT_ELEMENT_COLORS_BY_THEME[nextTheme] },
    }));
  };

  const handleWallpaperUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateConfig((prev) => ({
          ...prev,
          wallpaper: {
            ...prev.wallpaper,
            id: 'custom',
            customDataUrl: reader.result as string,
          },
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(config, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fluix-launcher-backup.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(config, null, 2));
      setCopyStatus(true);
      window.setTimeout(() => setCopyStatus(false), 1800);
    } catch {
      setRestoreFeedback({
        type: 'err',
        msg: 'Clipboard permission unavailable; use Download JSON instead.',
      });
    }
  };

  const applyImportedJson = (raw: string) => {
    try {
      const parsed = JSON.parse(raw) as Partial<FluixConfig>;
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        !parsed.elementColors ||
        !parsed.gestures
      ) {
        setRestoreFeedback({
          type: 'err',
          msg: 'Invalid Fluix backup structure.',
        });
        return;
      }
      onUpdateConfig((prev) => ({
        ...prev,
        ...parsed,
        elementColors: { ...prev.elementColors, ...parsed.elementColors },
        gestures: { ...prev.gestures, ...parsed.gestures },
        privateFolder: { ...prev.privateFolder, ...parsed.privateFolder },
        wallpaper: { ...prev.wallpaper, ...parsed.wallpaper },
      }));
      setRestoreFeedback({
        type: 'ok',
        msg: 'Backup restored cleanly across launcher & simulator.',
      });
      setRestoreText('');
    } catch {
      setRestoreFeedback({
        type: 'err',
        msg: 'Could not parse JSON. Verify the backup content.',
      });
    }
  };

  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        applyImportedJson(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const sectionTransition = getMotionTransition(
    config.animationStyle,
    config.animationIntensity,
    config.highPerformanceMode
  );

  return (
    <div className="flex flex-col lg:flex-row gap-6 w-full">
      {/* Left Section Navigation */}
      <aside className="lg:w-56 shrink-0">
        <nav
          aria-label="Fluix configuration sections"
          className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible pb-2 lg:pb-0"
        >
          {SECTION_NAV.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px] ${
                  active
                    ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-950'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Active Settings Pane */}
      <div className="flex-1 min-w-0">
        <motion.div
          key={activeSection}
          initial={config.highPerformanceMode ? false : { opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={sectionTransition}
          className="border border-zinc-200 dark:border-zinc-800 rounded-2xl bg-white dark:bg-zinc-900/50 p-6 sm:p-7 space-y-7"
        >
          {/* 1. DEFAULT LAUNCHER & WALLPAPER */}
          {activeSection === 'launcher' && (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800">
                <div>
                  <h2 className="text-lg font-display font-semibold text-zinc-950 dark:text-white">
                    Default Launcher Behavior
                  </h2>
                  <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                    When set as default, Fluix preserves your existing wallpaper while making the app drawer, gestures, and transitions dynamic.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateConfig((p) => ({
                      ...p,
                      isDefaultLauncher: !p.isDefaultLauncher,
                    }))
                  }
                  className={`px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px] ${
                    config.isDefaultLauncher
                      ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                      : 'border border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  {config.isDefaultLauncher
                    ? 'Fluix Default: Active'
                    : 'Set as Default Launcher'}
                </button>
              </div>

              {/* Wallpaper Selection */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                      Your Wallpaper (Untouched)
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Fluix never crops, tints, or alters your wallpaper photograph.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => wallpaperFileRef.current?.click()}
                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Photo</span>
                  </button>
                  <input
                    ref={wallpaperFileRef}
                    type="file"
                    accept="image/*"
                    onChange={handleWallpaperUpload}
                    className="hidden"
                  />
                </div>

                <div className="grid grid-cols-3 gap-3">
                  {WALLPAPERS.map((wp) => {
                    const selected =
                      !config.wallpaper.customDataUrl &&
                      config.wallpaper.id === wp.id;
                    return (
                      <button
                        key={wp.id}
                        type="button"
                        onClick={() =>
                          onUpdateConfig((p) => ({
                            ...p,
                            wallpaper: {
                              id: wp.id,
                              customDataUrl: undefined,
                              keepUntouched: true,
                            },
                          }))
                        }
                        className={`group relative rounded-xl overflow-hidden border transition-all text-left cursor-pointer ${
                          selected
                            ? 'border-zinc-950 dark:border-white ring-2 ring-zinc-950/20 dark:ring-white/25'
                            : 'border-zinc-200 dark:border-zinc-800 opacity-80 hover:opacity-100'
                        }`}
                      >
                        <div className="aspect-[9/14] w-full bg-zinc-200 dark:bg-zinc-800">
                          <img
                            src={wp.src}
                            alt={wp.label}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="p-2 bg-white dark:bg-zinc-900 flex items-center justify-between">
                          <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200 truncate">
                            {wp.label}
                          </span>
                          {selected && (
                            <Check className="w-3.5 h-3.5 text-zinc-950 dark:text-white shrink-0" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quick Settings Mirror */}
              <div className="pt-5 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                    Quick Settings Panel Controls
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Swipe down on the phone screen or toggle tiles directly below.
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {[
                    {
                      label: 'Wi-Fi',
                      active: quickSettings.wifi,
                      toggle: () =>
                        onUpdateQuickSettings({ wifi: !quickSettings.wifi }),
                    },
                    {
                      label: 'Bluetooth',
                      active: quickSettings.bluetooth,
                      toggle: () =>
                        onUpdateQuickSettings({
                          bluetooth: !quickSettings.bluetooth,
                        }),
                    },
                    {
                      label: 'Focus Mode',
                      active: quickSettings.dnd,
                      toggle: () =>
                        onUpdateQuickSettings({ dnd: !quickSettings.dnd }),
                    },
                    {
                      label: 'Flashlight',
                      active: quickSettings.flashlight,
                      toggle: () =>
                        onUpdateQuickSettings({
                          flashlight: !quickSettings.flashlight,
                        }),
                    },
                    {
                      label: 'Auto-Rotate',
                      active: quickSettings.autoRotate,
                      toggle: () =>
                        onUpdateQuickSettings({
                          autoRotate: !quickSettings.autoRotate,
                        }),
                    },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={item.toggle}
                      className={`px-3.5 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-between transition-colors cursor-pointer min-h-[44px] ${
                        item.active
                          ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-950 dark:border-white'
                          : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      <span>{item.label}</span>
                      <span className="opacity-75">
                        {item.active ? 'On' : 'Off'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* 2. THEME COLOR CHANGER & COLOR WHEEL */}
          {activeSection === 'appearance' && (
            <>
              <div className="pb-5 border-b border-zinc-200 dark:border-zinc-800">
                <h2 className="text-lg font-display font-semibold text-zinc-950 dark:text-white mb-1">
                  Theme Base &amp; Color Wheel
                </h2>
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  Keep clean black &amp; white as your foundation, then customize individual launcher elements using the interactive color wheel.
                </p>

                <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(
                    [
                      { id: 'dark', label: 'Monochrome Dark', bg: '#18181B', fg: '#FFFFFF' },
                      { id: 'oled', label: 'Pure OLED Black', bg: '#000000', fg: '#FFFFFF' },
                      { id: 'light', label: 'Clean Light', bg: '#FFFFFF', fg: '#09090B' },
                      { id: 'paper', label: 'Paper White', bg: '#F4F4F0', fg: '#18181B' },
                    ] as const
                  ).map((mode) => {
                    const active = config.baseTheme === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => handleThemeChange(mode.id)}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          active
                            ? 'border-zinc-950 dark:border-white ring-2 ring-zinc-950/15 dark:ring-white/20'
                            : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span
                            className="w-6 h-6 rounded-md border border-zinc-400/40"
                            style={{ backgroundColor: mode.bg }}
                          />
                          {active && (
                            <Check className="w-3.5 h-3.5 text-zinc-950 dark:text-white" />
                          )}
                        </div>
                        <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100 block">
                          {mode.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <ColorWheel
                elementColors={config.elementColors}
                selectedTarget={selectedColorTarget}
                onSelectTarget={setSelectedColorTarget}
                onChangeColor={(target, hex) =>
                  onUpdateConfig((prev) => ({
                    ...prev,
                    elementColors: { ...prev.elementColors, [target]: hex },
                  }))
                }
                onResetElement={(target) =>
                  onUpdateConfig((prev) => ({
                    ...prev,
                    elementColors: {
                      ...prev.elementColors,
                      [target]:
                        DEFAULT_ELEMENT_COLORS_BY_THEME[prev.baseTheme][target],
                    },
                  }))
                }
                onResetAll={() =>
                  onUpdateConfig((prev) => ({
                    ...prev,
                    elementColors: {
                      ...DEFAULT_ELEMENT_COLORS_BY_THEME[prev.baseTheme],
                    },
                  }))
                }
              />
            </>
          )}

          {/* 3. MOTION, ANIMATION STYLES & GESTURES */}
          {activeSection === 'motion' && (
            <>
              <div className="space-y-5 pb-6 border-b border-zinc-200 dark:border-zinc-800">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-display font-semibold text-zinc-950 dark:text-white">
                      Animation Style &amp; Intensity
                    </h2>
                    <p className="text-sm text-zinc-600 dark:text-zinc-400">
                      Tune spring physics across the drawer, icon launches, and overlays.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMotionTestFlip((v) => !v)}
                    className="px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
                  >
                    Preview Curve
                  </button>
                </div>

                {/* Live Curve Sandbox Strip */}
                <div className="p-3 rounded-xl bg-zinc-100 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between overflow-hidden">
                  <motion.div
                    animate={{ x: motionTestFlip ? 180 : 0 }}
                    transition={sectionTransition}
                    className="w-10 h-10 rounded-xl bg-zinc-950 dark:bg-white flex items-center justify-center text-white dark:text-zinc-950 text-xs font-semibold"
                  >
                    {config.animationStyle[0]}
                  </motion.div>
                  <span className="text-xs text-zinc-500 dark:text-zinc-400 font-mono">
                    {config.highPerformanceMode
                      ? 'Lightweight Mode'
                      : `${config.animationStyle} · ${config.animationIntensity}%`}
                  </span>
                </div>

                {/* Animation Style Options */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(
                    [
                      { id: 'Fluid', desc: 'Balanced spring flow' },
                      { id: 'Soft', desc: 'Cushioned slow settle' },
                      { id: 'Sharp', desc: 'Crisp direct snap' },
                      { id: 'Bounce', desc: 'Elastic overshoot' },
                    ] as { id: AnimationStyle; desc: string }[]
                  ).map((style) => {
                    const active = config.animationStyle === style.id;
                    return (
                      <button
                        key={style.id}
                        type="button"
                        onClick={() => {
                          onUpdateConfig((p) => ({
                            ...p,
                            animationStyle: style.id,
                          }));
                          setMotionTestFlip((v) => !v);
                        }}
                        className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-950 dark:border-white'
                            : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600'
                        }`}
                      >
                        <div className="text-xs font-semibold">{style.id}</div>
                        <div className="text-[11px] opacity-70 mt-0.5">
                          {style.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Intensity Slider */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-medium text-zinc-700 dark:text-zinc-300">
                      Animation Intensity
                    </span>
                    <span className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                      {config.animationIntensity}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={150}
                    step={5}
                    value={config.animationIntensity}
                    onChange={(e) =>
                      onUpdateConfig((p) => ({
                        ...p,
                        animationIntensity: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-zinc-950 dark:accent-white cursor-pointer"
                  />
                </div>

                {/* High Performance Mode */}
                <div className="flex items-center justify-between gap-4 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800">
                  <div className="flex items-start gap-3">
                    <Zap className="w-4 h-4 mt-0.5 text-zinc-900 dark:text-white shrink-0" />
                    <div>
                      <div className="text-sm font-medium text-zinc-950 dark:text-white">
                        Lightweight High-Performance Mode
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Disables heavy real-time blur passes and shortens animations for instant zero-overhead response.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={config.highPerformanceMode}
                    onClick={() =>
                      onUpdateConfig((p) => ({
                        ...p,
                        highPerformanceMode: !p.highPerformanceMode,
                      }))
                    }
                    className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
                      config.highPerformanceMode
                        ? 'bg-zinc-950 dark:bg-white'
                        : 'bg-zinc-300 dark:bg-zinc-700'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full transition-transform ${
                        config.highPerformanceMode
                          ? 'translate-x-5 bg-white dark:bg-zinc-950'
                          : 'translate-x-0 bg-white'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Customizable Gesture Controls */}
              <div className="space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                    Customizable Gesture Controls
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Assign any home screen gesture to a dynamic Fluix action and test it live on the phone preview.
                  </p>
                </div>

                <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
                  {(Object.keys(GESTURE_TRIGGER_LABELS) as GestureTrigger[]).map(
                    (trigger) => (
                      <div
                        key={trigger}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 bg-white dark:bg-zinc-900/40"
                      >
                        <div>
                          <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                            {GESTURE_TRIGGER_LABELS[trigger].label}
                          </div>
                          <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                            {GESTURE_TRIGGER_LABELS[trigger].description}
                          </div>
                        </div>

                        <select
                          value={config.gestures[trigger]}
                          onChange={(e) => {
                            const action = e.target.value as GestureAction;
                            onUpdateConfig((p) => ({
                              ...p,
                              gestures: { ...p.gestures, [trigger]: action },
                            }));
                          }}
                          aria-label={`Action for ${GESTURE_TRIGGER_LABELS[trigger].label}`}
                          className="h-9 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-xs font-medium text-zinc-800 dark:text-zinc-200 focus:outline-none cursor-pointer"
                        >
                          {(
                            Object.keys(GESTURE_ACTION_LABELS) as GestureAction[]
                          ).map((actionKey) => (
                            <option key={actionKey} value={actionKey}>
                              {GESTURE_ACTION_LABELS[actionKey]}
                            </option>
                          ))}
                        </select>
                      </div>
                    )
                  )}
                </div>
              </div>
            </>
          )}

          {/* 4. ICON PACKS, CUSTOM SHAPES, BLUR & TRANSPARENCY */}
          {activeSection === 'icons' && (
            <>
              <div className="space-y-5 pb-6 border-b border-zinc-200 dark:border-zinc-800">
                <div>
                  <h2 className="text-lg font-display font-semibold text-zinc-950 dark:text-white">
                    Icon Pack &amp; Custom Shapes
                  </h2>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    Switch icon styling and geometry across the dock, drawer, and floating shortcuts.
                  </p>
                </div>

                {/* Icon Pack */}
                <div>
                  <span className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-2">
                    Icon Pack Style
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {(
                      [
                        'Fluix Mono',
                        'Outline Minimal',
                        'Solid Contrast',
                        'Adaptive',
                      ] as IconPackStyle[]
                    ).map((pack) => {
                      const active = config.iconPack === pack;
                      return (
                        <button
                          key={pack}
                          type="button"
                          onClick={() =>
                            onUpdateConfig((p) => ({ ...p, iconPack: pack }))
                          }
                          className={`p-3 rounded-xl border flex flex-col items-center gap-2.5 transition-colors cursor-pointer ${
                            active
                              ? 'border-zinc-950 dark:border-white bg-zinc-100 dark:bg-zinc-800'
                              : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600'
                          }`}
                        >
                          <AppTileIcon
                            app={LAUNCHER_APPS[2]}
                            iconPack={pack}
                            iconShape={config.iconShape}
                            elementColors={config.elementColors}
                            size={40}
                            isDarkSurface={isDarkSurface}
                          />
                          <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                            {pack}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Icon Shape */}
                <div>
                  <span className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-2">
                    Custom Icon Shape
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                    {(
                      [
                        'Squircle',
                        'Circle',
                        'Sharp',
                        'Teardrop',
                        'Hexagon',
                      ] as IconShape[]
                    ).map((shape) => {
                      const active = config.iconShape === shape;
                      return (
                        <button
                          key={shape}
                          type="button"
                          onClick={() =>
                            onUpdateConfig((p) => ({ ...p, iconShape: shape }))
                          }
                          className={`p-3 rounded-xl border flex flex-col items-center gap-2 transition-colors cursor-pointer ${
                            active
                              ? 'border-zinc-950 dark:border-white bg-zinc-100 dark:bg-zinc-800'
                              : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600'
                          }`}
                        >
                          <AppTileIcon
                            app={LAUNCHER_APPS[3]}
                            iconPack={config.iconPack}
                            iconShape={shape}
                            elementColors={config.elementColors}
                            size={38}
                            isDarkSurface={isDarkSurface}
                          />
                          <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                            {shape}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Adjustable Blur & Transparency */}
              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                    Surface Blur &amp; Transparency
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Controls the glass backdrop on the App Drawer, Quick Settings, and Floating Dock.
                    {config.highPerformanceMode &&
                      ' (Blur is paused while High-Performance Mode is active.)'}
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-zinc-700 dark:text-zinc-300">
                      Backdrop Blur Radius
                    </span>
                    <span className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                      {config.blurRadius}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={40}
                    value={config.blurRadius}
                    onChange={(e) =>
                      onUpdateConfig((p) => ({
                        ...p,
                        blurRadius: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-zinc-950 dark:accent-white cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-zinc-700 dark:text-zinc-300">
                      Drawer &amp; Panel Opacity
                    </span>
                    <span className="font-mono tabular-nums text-zinc-500 dark:text-zinc-400">
                      {config.drawerOpacity}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={96}
                    value={config.drawerOpacity}
                    onChange={(e) =>
                      onUpdateConfig((p) => ({
                        ...p,
                        drawerOpacity: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-zinc-950 dark:accent-white cursor-pointer"
                  />
                </div>
              </div>
            </>
          )}

          {/* 5. SMART SUGGESTIONS & FLOATING PINNED SHORTCUTS */}
          {activeSection === 'smart' && (
            <>
              <div className="space-y-4 pb-6 border-b border-zinc-200 dark:border-zinc-800">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-display font-semibold text-zinc-950 dark:text-white">
                      Smart App Suggestions
                    </h2>
                    <p className="text-sm text-zinc-600 dark:text-zinc-400">
                      Surface contextual apps based on time of day and routine patterns.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={config.smartSuggestionsEnabled}
                    onClick={() =>
                      onUpdateConfig((p) => ({
                        ...p,
                        smartSuggestionsEnabled: !p.smartSuggestionsEnabled,
                      }))
                    }
                    className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
                      config.smartSuggestionsEnabled
                        ? 'bg-zinc-950 dark:bg-white'
                        : 'bg-zinc-300 dark:bg-zinc-700'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full transition-transform ${
                        config.smartSuggestionsEnabled
                          ? 'translate-x-5 bg-white dark:bg-zinc-950'
                          : 'translate-x-0 bg-white'
                      }`}
                    />
                  </button>
                </div>

                <div>
                  <span className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-2">
                    Active Suggestion Context
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(['Adaptive', 'Morning', 'Work', 'Evening'] as SmartContext[]).map(
                      (ctx) => {
                        const active = config.smartSuggestionContext === ctx;
                        return (
                          <button
                            key={ctx}
                            type="button"
                            onClick={() =>
                              onUpdateConfig((p) => ({
                                ...p,
                                smartSuggestionContext: ctx,
                              }))
                            }
                            className={`px-3 py-2.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                              active
                                ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-950 dark:border-white'
                                : 'border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                            }`}
                          >
                            {ctx}
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>
              </div>

              {/* Floating Pinned Shortcuts */}
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <Pin className="w-4 h-4 mt-1 text-zinc-900 dark:text-white shrink-0" />
                    <div>
                      <h3 className="text-sm font-semibold text-zinc-950 dark:text-white">
                        Floating Pinned Shortcuts
                      </h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        An expandable quick-launch rail anchored to your preferred screen edge.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={config.floatingShortcutsEnabled}
                    onClick={() =>
                      onUpdateConfig((p) => ({
                        ...p,
                        floatingShortcutsEnabled: !p.floatingShortcutsEnabled,
                      }))
                    }
                    className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
                      config.floatingShortcutsEnabled
                        ? 'bg-zinc-950 dark:bg-white'
                        : 'bg-zinc-300 dark:bg-zinc-700'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full transition-transform ${
                        config.floatingShortcutsEnabled
                          ? 'translate-x-5 bg-white dark:bg-zinc-950'
                          : 'translate-x-0 bg-white'
                      }`}
                    />
                  </button>
                </div>

                {/* Anchor Edge */}
                <div>
                  <span className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-2">
                    Anchor Position
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(['Left', 'Right', 'Bottom'] as FloatingSide[]).map(
                      (side) => {
                        const active = config.floatingShortcutsSide === side;
                        return (
                          <button
                            key={side}
                            type="button"
                            onClick={() =>
                              onUpdateConfig((p) => ({
                                ...p,
                                floatingShortcutsSide: side,
                              }))
                            }
                            className={`px-3 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                              active
                                ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-950 dark:border-white'
                                : 'border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                            }`}
                          >
                            {side} Edge
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>

                {/* Choose Pinned Apps */}
                <div>
                  <span className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-2">
                    Pinned Apps ({config.floatingPinnedAppIds.length}/5 max)
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {LAUNCHER_APPS.filter((a) => a.category !== 'Privacy').map(
                      (app) => {
                        const pinned = config.floatingPinnedAppIds.includes(app.id);
                        return (
                          <button
                            key={app.id}
                            type="button"
                            onClick={() =>
                              onUpdateConfig((p) => {
                                const exists = p.floatingPinnedAppIds.includes(
                                  app.id
                                );
                                if (exists) {
                                  return {
                                    ...p,
                                    floatingPinnedAppIds:
                                      p.floatingPinnedAppIds.filter(
                                        (id) => id !== app.id
                                      ),
                                  };
                                }
                                if (p.floatingPinnedAppIds.length >= 5) return p;
                                return {
                                  ...p,
                                  floatingPinnedAppIds: [
                                    ...p.floatingPinnedAppIds,
                                    app.id,
                                  ],
                                };
                              })
                            }
                            className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                              pinned
                                ? 'border-zinc-950 dark:border-white bg-zinc-100 dark:bg-zinc-800 text-zinc-950 dark:text-white'
                                : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
                            }`}
                          >
                            <span
                              className={`w-3.5 h-3.5 rounded flex items-center justify-center border ${
                                pinned
                                  ? 'bg-zinc-950 border-zinc-950 text-white dark:bg-white dark:border-white dark:text-zinc-950'
                                  : 'border-zinc-400'
                              }`}
                            >
                              {pinned && <Check className="w-2.5 h-2.5" />}
                            </span>
                            <span className="truncate">{app.name}</span>
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>
              </div>
            </>
          )}

          {/* 6. PRIVATE / LOCKED FOLDER */}
          {activeSection === 'privacy' && (
            <>
              <div className="flex items-center justify-between gap-4 pb-5 border-b border-zinc-200 dark:border-zinc-800">
                <div>
                  <h2 className="text-lg font-display font-semibold text-zinc-950 dark:text-white">
                    Private / Locked Folder
                  </h2>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    Hide sensitive apps from the main drawer behind a 4-digit PIN vault.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={config.privateFolder.enabled}
                  onClick={() =>
                    onUpdateConfig((p) => ({
                      ...p,
                      privateFolder: {
                        ...p.privateFolder,
                        enabled: !p.privateFolder.enabled,
                      },
                    }))
                  }
                  className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
                    config.privateFolder.enabled
                      ? 'bg-zinc-950 dark:bg-white'
                      : 'bg-zinc-300 dark:bg-zinc-700'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full transition-transform ${
                      config.privateFolder.enabled
                        ? 'translate-x-5 bg-white dark:bg-zinc-950'
                        : 'translate-x-0 bg-white'
                    }`}
                  />
                </button>
              </div>

              {/* Vault PIN */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <label
                    htmlFor="fluix-pin-input"
                    className="text-sm font-medium text-zinc-900 dark:text-zinc-100 block"
                  >
                    4-Digit Vault PIN
                  </label>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Test unlocking in the live phone drawer or via Pinch In gesture.
                  </p>
                </div>
                <input
                  id="fluix-pin-input"
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={config.privateFolder.pin}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                    onUpdateConfig((p) => ({
                      ...p,
                      privateFolder: { ...p.privateFolder, pin: digits },
                    }));
                  }}
                  className="w-28 h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-center font-mono text-sm tracking-[0.3em] text-zinc-950 dark:text-white focus:outline-none focus:ring-2 focus:ring-zinc-950 dark:focus:ring-white"
                />
              </div>

              {/* Select Apps in Private Folder */}
              <div>
                <span className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-2.5">
                  Apps Hidden in Private Folder ({config.privateFolder.lockedAppIds.length})
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {LAUNCHER_APPS.map((app) => {
                    const isLocked = config.privateFolder.lockedAppIds.includes(
                      app.id
                    );
                    return (
                      <button
                        key={app.id}
                        type="button"
                        onClick={() =>
                          onUpdateConfig((p) => {
                            const exists =
                              p.privateFolder.lockedAppIds.includes(app.id);
                            return {
                              ...p,
                              privateFolder: {
                                ...p.privateFolder,
                                lockedAppIds: exists
                                  ? p.privateFolder.lockedAppIds.filter(
                                      (id) => id !== app.id
                                    )
                                  : [...p.privateFolder.lockedAppIds, app.id],
                              },
                            };
                          })
                        }
                        className={`flex items-center gap-2 px-2.5 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                          isLocked
                            ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-white dark:text-zinc-950 dark:border-white'
                            : 'border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        <span className="truncate flex-1 text-left">
                          {app.name}
                        </span>
                        <span className="text-[10px] opacity-70">
                          {isLocked ? 'Locked' : 'Visible'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* 7. BACKUP & RESTORE + GITHUB UPDATER */}
          {activeSection === 'backup' && (
            <>
              {/* GitHub In-App Updater */}
              <div className="pb-6 border-b border-zinc-200 dark:border-zinc-800 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-display font-semibold text-zinc-950 dark:text-white">
                        GitHub In-App Updater
                      </h2>
                      {updateCheckResult?.status === 'update-available' && (
                        <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                          · Update Ready
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-0.5">
                      Connect your GitHub repository so every push automatically notifies Fluix and lets you install updates without re-downloading files manually.
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isCheckingUpdate || !config.updater.repo.trim()}
                    onClick={() => onCheckForUpdates?.()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 disabled:opacity-40 text-xs font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${isCheckingUpdate ? 'animate-spin' : ''}`}
                    />
                    <span>
                      {isCheckingUpdate ? 'Checking GitHub...' : 'Check for Updates'}
                    </span>
                  </button>
                </div>

                {/* Repo + Branch Configuration */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="updater-repo-input"
                      className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
                    >
                      GitHub Repository (owner/repo or URL)
                    </label>
                    <input
                      id="updater-repo-input"
                      type="text"
                      value={config.updater.repo}
                      onChange={(e) =>
                        onUpdateConfig((p) => ({
                          ...p,
                          updater: { ...p.updater, repo: e.target.value },
                        }))
                      }
                      placeholder="username/fluix-launcher"
                      className="w-full h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-xs font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-950 dark:focus:ring-white"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="updater-branch-input"
                      className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5"
                    >
                      Branch
                    </label>
                    <div className="relative">
                      <GitBranch className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="updater-branch-input"
                        type="text"
                        value={config.updater.branch}
                        onChange={(e) =>
                          onUpdateConfig((p) => ({
                            ...p,
                            updater: { ...p.updater, branch: e.target.value },
                          }))
                        }
                        placeholder="main"
                        className="w-full h-10 pl-8 pr-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-xs font-mono text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-950 dark:focus:ring-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Auto-Check Toggle + Installed Baseline */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800">
                  <div>
                    <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      Auto-check on launch
                    </div>
                    <div className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono mt-0.5">
                      Active: {bakedBuild.commitSha ? bakedBuild.commitSha.slice(0, 7) : config.updater.installedCommitSha ? config.updater.installedCommitSha.slice(0, 7) : config.updater.installedTag || 'local'}
                      {bakedBuild.hasOtaBundle ? ' · web_ota active' : ' · APK bundled'}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {bakedBuild.hasOtaBundle && isRunningInAndroidLauncher() && (
                      <button
                        type="button"
                        onClick={() => resetNativeWebOta()}
                        className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-[11px] font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        Revert to APK
                      </button>
                    )}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={config.updater.autoCheck}
                      onClick={() =>
                        onUpdateConfig((p) => ({
                          ...p,
                          updater: {
                            ...p.updater,
                            autoCheck: !p.updater.autoCheck,
                          },
                        }))
                      }
                      className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0 ${
                        config.updater.autoCheck
                          ? 'bg-zinc-950 dark:bg-white'
                          : 'bg-zinc-300 dark:bg-zinc-700'
                      }`}
                    >
                      <span
                        className={`block w-5 h-5 rounded-full transition-transform ${
                          config.updater.autoCheck
                            ? 'translate-x-5 bg-white dark:bg-zinc-950'
                            : 'translate-x-0 bg-white'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Live Update Result Card */}
                {updateCheckResult && updateCheckResult.status !== 'unconfigured' && (
                  <div className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 space-y-3">
                    {updateCheckResult.status === 'error' ? (
                      <p className="text-xs text-red-600 dark:text-red-400">
                        {updateCheckResult.errorMessage}
                      </p>
                    ) : updateCheckResult.status === 'up-to-date' ? (
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-zinc-900 dark:text-zinc-100 inline-flex items-center gap-2">
                          <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          <span>
                            Fluix is up to date ({updateCheckResult.latestTag})
                          </span>
                        </span>
                        <span className="font-mono text-zinc-500">
                          {updateCheckResult.latestSha?.slice(0, 7)}
                        </span>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="text-xs font-semibold text-zinc-950 dark:text-white flex items-center gap-1.5">
                              <ArrowUpCircle className="w-4 h-4" />
                              <span>
                                New build available: {updateCheckResult.latestTag}
                              </span>
                            </div>
                            {updateCheckResult.commitMessage && (
                              <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
                                {updateCheckResult.commitMessage}
                              </p>
                            )}
                          </div>
                          {updateCheckResult.latestSha && (
                            <span className="text-[11px] font-mono text-zinc-500 shrink-0">
                              {updateCheckResult.latestSha.slice(0, 7)}
                            </span>
                          )}
                        </div>

                        {otaProgress.status !== 'idle' && (
                          <div className="space-y-1.5">
                            <div className="h-1.5 w-full bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-zinc-950 dark:bg-white transition-all duration-150"
                                style={{ width: `${otaProgress.progress}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500">
                              <span>
                                {otaProgress.error
                                  ? otaProgress.error
                                  : otaProgress.status === 'ready'
                                  ? 'Unpacked to web_ota · Ready'
                                  : `${otaProgress.status} web bundle...`}
                              </span>
                              <span>{otaProgress.progress}%</span>
                            </div>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2">
                          {isRunningInAndroidLauncher() ? (
                            otaProgress.status === 'ready' ? (
                              <button
                                type="button"
                                onClick={() => reloadNativeLauncher()}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 text-xs font-semibold cursor-pointer"
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                                <span>Reload to apply update</span>
                              </button>
                            ) : (
                              updateCheckResult.bundleUrl &&
                              updateCheckResult.latestSha && (
                                <button
                                  type="button"
                                  disabled={
                                    otaProgress.status === 'downloading' ||
                                    otaProgress.status === 'unpacking'
                                  }
                                  onClick={() => {
                                    if (
                                      updateCheckResult.bundleUrl &&
                                      updateCheckResult.latestSha
                                    ) {
                                      startNativeWebOtaUpdate(
                                        updateCheckResult.bundleUrl,
                                        updateCheckResult.latestSha,
                                        updateCheckResult.buildNumber || 1
                                      );
                                    }
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 disabled:opacity-50 text-xs font-semibold cursor-pointer"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  <span>Download Web Update</span>
                                </button>
                              )
                            )
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateConfig((p) => ({
                                  ...p,
                                  updater: {
                                    ...p.updater,
                                    installedTag:
                                      updateCheckResult.latestTag ||
                                      p.updater.installedTag,
                                    installedCommitSha:
                                      updateCheckResult.latestSha ||
                                      p.updater.installedCommitSha,
                                  },
                                }));
                              }}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 text-xs font-semibold cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Mark as Current</span>
                            </button>
                          )}

                          {updateCheckResult.apkUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                updateCheckResult.apkUrl &&
                                openUrlInBrowser(updateCheckResult.apkUrl)
                              }
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>Get latest APK</span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="pb-5 border-b border-zinc-200 dark:border-zinc-800">
                <h3 className="text-base font-display font-semibold text-zinc-950 dark:text-white mb-1">
                  Backup &amp; Restore Settings
                </h3>
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  Export your complete Fluix configuration (themes, color wheel, gestures, icon shapes, and folder rules) as JSON or restore a saved profile.
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer min-h-[44px]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Backup (.json)</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyJson}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer min-h-[44px]"
                  >
                    {copyStatus ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copyStatus ? 'Copied JSON' : 'Copy JSON'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => backupFileRef.current?.click()}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer min-h-[44px]"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Import File</span>
                  </button>
                  <input
                    ref={backupFileRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleRestoreFile}
                    className="hidden"
                  />
                </div>
              </div>

              {/* Paste JSON to restore */}
              <div className="space-y-3">
                <label
                  htmlFor="restore-json-box"
                  className="block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Paste Backup JSON to Restore
                </label>
                <textarea
                  id="restore-json-box"
                  rows={4}
                  value={restoreText}
                  onChange={(e) => setRestoreText(e.target.value)}
                  placeholder='{"version": 1, "baseTheme": "dark", ...}'
                  className="w-full p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 font-mono text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-zinc-950 dark:focus:ring-white"
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={!restoreText.trim()}
                    onClick={() => applyImportedJson(restoreText)}
                    className="px-4 py-2 rounded-xl bg-zinc-900 text-white dark:bg-white dark:text-zinc-950 disabled:opacity-40 text-xs font-semibold cursor-pointer"
                  >
                    Restore Pasted JSON
                  </button>

                  {restoreFeedback && (
                    <span
                      className={`text-xs font-medium ${
                        restoreFeedback.type === 'ok'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {restoreFeedback.msg}
                    </span>
                  )}
                </div>
              </div>

              {/* System Reset & Replay Welcome */}
              <div className="pt-5 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={onReplayWelcome}
                  className="px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  Replay First-Launch Sequence
                </button>
                <button
                  type="button"
                  onClick={onResetAll}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-red-500/30 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset All to Defaults</span>
                </button>
              </div>
            </>
          )}
        </motion.div>
      </div>
    </div>
  );
};
