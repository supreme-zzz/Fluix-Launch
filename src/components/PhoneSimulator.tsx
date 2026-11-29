import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, PanInfo } from 'motion/react';
import {
  Bluetooth,
  ChevronUp,
  Delete,
  Flashlight,
  Hand,
  Lock,
  Moon,
  Pin,
  RotateCw,
  Search,
  Sparkles,
  Sun,
  Unlock,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import {
  AppCategory,
  FluixConfig,
  GestureAction,
  GestureTrigger,
  LauncherApp,
  QuickSettingsState,
} from '../types/fluix';
import {
  GESTURE_ACTION_LABELS,
  GESTURE_TRIGGER_LABELS,
  LAUNCHER_APPS,
  WALLPAPERS,
  getMotionTransition,
  hexToRgba,
} from '../data/fluixDefaults';
import { AppTileIcon } from './AppTileIcon';
import { FluixLogo } from './FluixLogo';

interface PhoneSimulatorProps {
  config: FluixConfig;
  quickSettings: QuickSettingsState;
  onUpdateQuickSettings: (patch: Partial<QuickSettingsState>) => void;
  onToggleDefaultLauncher: (next: boolean) => void;
  onToggleHighPerformance: () => void;
  onToggleFloatingShortcuts: () => void;
  onOpenSettingsSection?: (section: string) => void;
}

type OverlayView = 'none' | 'drawer' | 'quickSettings' | 'privateFolder' | 'lockedDisplay';

export const PhoneSimulator: React.FC<PhoneSimulatorProps> = ({
  config,
  quickSettings,
  onUpdateQuickSettings,
  onToggleDefaultLauncher,
  onToggleHighPerformance,
  onToggleFloatingShortcuts,
}) => {
  const [activeOverlay, setActiveOverlay] = useState<OverlayView>('none');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | AppCategory>('All');
  const [floatingExpanded, setFloatingExpanded] = useState(false);
  const [launchedApp, setLaunchedApp] = useState<LauncherApp | null>(null);
  const [gestureToast, setGestureToast] = useState<string | null>(null);

  // Private folder unlock state
  const [pinEntry, setPinEntry] = useState('');
  const [pinError, setPinError] = useState(false);
  const [privateUnlocked, setPrivateUnlocked] = useState(false);

  // Live clock
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  const toastTimerRef = useRef<number | null>(null);
  const showGestureToast = (label: string) => {
    setGestureToast(label);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setGestureToast(null), 1700);
  };

  const transition = useMemo(
    () =>
      getMotionTransition(
        config.animationStyle,
        config.animationIntensity,
        config.highPerformanceMode
      ),
    [config.animationStyle, config.animationIntensity, config.highPerformanceMode]
  );

  const wallpaperSrc = useMemo(() => {
    if (config.wallpaper.customDataUrl) return config.wallpaper.customDataUrl;
    return (
      WALLPAPERS.find((w) => w.id === config.wallpaper.id)?.src || WALLPAPERS[0].src
    );
  }, [config.wallpaper]);

  const isDarkSurface =
    config.baseTheme === 'dark' || config.baseTheme === 'oled';

  const effectiveBlur = config.highPerformanceMode ? 0 : config.blurRadius;
  const drawerBg = hexToRgba(
    config.elementColors.drawer,
    config.highPerformanceMode
      ? Math.max(0.92, config.drawerOpacity / 100)
      : config.drawerOpacity / 100
  );

  const dockedApps = useMemo(
    () => LAUNCHER_APPS.filter((a) => a.docked),
    []
  );

  const visibleDrawerApps = useMemo(() => {
    const lockedSet = new Set(
      config.privateFolder.enabled ? config.privateFolder.lockedAppIds : []
    );
    return LAUNCHER_APPS.filter((app) => {
      if (lockedSet.has(app.id)) return false;
      if (categoryFilter !== 'All' && app.category !== categoryFilter) return false;
      if (searchQuery.trim()) {
        return app.name.toLowerCase().includes(searchQuery.toLowerCase());
      }
      return true;
    });
  }, [config.privateFolder, categoryFilter, searchQuery]);

  const suggestedApps = useMemo(() => {
    const lockedSet = new Set(
      config.privateFolder.enabled ? config.privateFolder.lockedAppIds : []
    );
    return LAUNCHER_APPS.filter(
      (app) =>
        !lockedSet.has(app.id) &&
        app.contexts.includes(config.smartSuggestionContext)
    ).slice(0, 4);
  }, [config.privateFolder, config.smartSuggestionContext]);

  const privateApps = useMemo(() => {
    const lockedSet = new Set(config.privateFolder.lockedAppIds);
    return LAUNCHER_APPS.filter((app) => lockedSet.has(app.id));
  }, [config.privateFolder.lockedAppIds]);

  const floatingApps = useMemo(() => {
    return config.floatingPinnedAppIds
      .map((id) => LAUNCHER_APPS.find((a) => a.id === id))
      .filter((a): a is LauncherApp => Boolean(a));
  }, [config.floatingPinnedAppIds]);

  const executeGestureAction = (trigger: GestureTrigger, action: GestureAction) => {
    if (!config.isDefaultLauncher) {
      showGestureToast('Enable Fluix as Default Launcher to use gestures');
      return;
    }

    const triggerName = GESTURE_TRIGGER_LABELS[trigger].label;
    const actionName = GESTURE_ACTION_LABELS[action];
    showGestureToast(`${triggerName} · ${actionName}`);

    switch (action) {
      case 'openDrawer':
        setLaunchedApp(null);
        setActiveOverlay('drawer');
        break;
      case 'quickSettings':
        setLaunchedApp(null);
        setActiveOverlay('quickSettings');
        break;
      case 'privateFolder':
        if (config.privateFolder.enabled) {
          setLaunchedApp(null);
          setPinEntry('');
          setPinError(false);
          setActiveOverlay('privateFolder');
        }
        break;
      case 'appSearch':
        setLaunchedApp(null);
        setActiveOverlay('drawer');
        break;
      case 'toggleFloating':
        onToggleFloatingShortcuts();
        break;
      case 'lockScreen':
        setLaunchedApp(null);
        setActiveOverlay('lockedDisplay');
        break;
      case 'launchCamera': {
        const cam = LAUNCHER_APPS.find((a) => a.id === 'camera');
        if (cam) setLaunchedApp(cam);
        break;
      }
      case 'none':
      default:
        break;
    }
  };

  const handleHomePanEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (!config.isDefaultLauncher) return;
    const { offset, velocity } = info;
    if (offset.y < -48 || velocity.y < -300) {
      executeGestureAction('swipeUp', config.gestures.swipeUp);
    } else if (offset.y > 48 || velocity.y > 300) {
      executeGestureAction('swipeDown', config.gestures.swipeDown);
    } else if (offset.x < -52 || velocity.x < -300) {
      executeGestureAction('swipeLeft', config.gestures.swipeLeft);
    } else if (offset.x > 52 || velocity.x > 300) {
      executeGestureAction('swipeRight', config.gestures.swipeRight);
    }
  };

  const handlePinDigit = (digit: string) => {
    if (pinEntry.length >= 4) return;
    const next = pinEntry + digit;
    setPinEntry(next);
    setPinError(false);

    if (next.length === 4) {
      if (next === config.privateFolder.pin) {
        setPrivateUnlocked(true);
        setPinEntry('');
      } else {
        setPinError(true);
        window.setTimeout(() => {
          setPinEntry('');
          setPinError(false);
        }, 420);
      }
    }
  };

  const timeString = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const dateString = now.toLocaleDateString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  const motionScale = config.highPerformanceMode
    ? 0.2
    : Math.max(0.25, config.animationIntensity / 100);

  return (
    <div className="flex flex-col items-center w-full">
      {/* Device Bezel */}
      <div className="relative w-[332px] sm:w-[348px] h-[680px] rounded-[46px] p-[10px] bg-zinc-900 dark:bg-zinc-900 border border-zinc-700/80 shadow-[0_24px_70px_rgba(0,0,0,0.45)] select-none">
        {/* Inner Display */}
        <div
          className="relative w-full h-full rounded-[38px] overflow-hidden bg-zinc-950"
          style={{
            filter: `brightness(${Math.max(0.42, quickSettings.brightness / 100)})`,
          }}
        >
          {/* User's Wallpaper — Kept 100% Untouched */}
          <img
            src={wallpaperSrc}
            alt="User wallpaper"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
          />

          {/* Subtle flashlight beam indicator if enabled */}
          {quickSettings.flashlight && (
            <div className="pointer-events-none absolute top-0 inset-x-0 h-28 bg-gradient-to-b from-white/40 via-white/10 to-transparent z-10" />
          )}

          {/* Top Status Bar */}
          <div className="relative z-30 flex items-center justify-between px-6 pt-3.5 pb-2 text-[11px] font-medium text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]">
            <span className="font-mono tabular-nums tracking-tight">{timeString}</span>

            {/* Dynamic Camera Cutout */}
            <div className="w-20 h-5 rounded-full bg-black/95 border border-white/10 flex items-center justify-center gap-2">
              {config.isDefaultLauncher && (
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ backgroundColor: config.elementColors.accents }}
                />
              )}
            </div>

            <div className="flex items-center gap-1.5 font-mono tabular-nums">
              {quickSettings.wifi && <Wifi className="w-3 h-3" />}
              <span>94%</span>
            </div>
          </div>

          {/* Interactive Home Canvas */}
          {config.isDefaultLauncher ? (
            <motion.div
              className="relative z-20 flex flex-col justify-between h-[calc(100%-42px)] px-4 pb-5 pt-2"
              onPanEnd={handleHomePanEnd}
              onDoubleClick={() =>
                executeGestureAction('doubleTap', config.gestures.doubleTap)
              }
            >
              {/* Quick Settings Pull Strip */}
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => setActiveOverlay('quickSettings')}
                  aria-label="Open Quick Settings"
                  className="px-4 py-1 rounded-full hover:bg-black/20 transition-colors cursor-pointer"
                >
                  <span className="block w-8 h-1 rounded-full bg-white/75 shadow" />
                </button>
              </div>

              {/* Minimalist Fluix Home Clock & Date Widget */}
              <div className="px-2 mt-2">
                <motion.div
                  layout={!config.highPerformanceMode}
                  transition={transition}
                  className="inline-block"
                >
                  <div
                    className="text-5xl font-display font-semibold tracking-tight tabular-nums drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]"
                    style={{ color: config.elementColors.text }}
                  >
                    {timeString}
                  </div>
                  <div
                    className="mt-1 flex items-center gap-2 text-xs font-medium drop-shadow-[0_1px_6px_rgba(0,0,0,0.5)]"
                    style={{ color: hexToRgba(config.elementColors.text, 0.85) }}
                  >
                    <span>{dateString}</span>
                    <span aria-hidden="true">·</span>
                    <span>Fluix Active</span>
                  </div>
                </motion.div>
              </div>

              {/* Middle Open Wallpaper Space (shows untouched wallpaper clearly) */}
              <div className="flex-1 flex items-center justify-center">
                <AnimatePresence>
                  {gestureToast && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 * motionScale, scale: 0.94 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -6 * motionScale, scale: 0.96 }}
                      transition={transition}
                      style={{
                        backgroundColor: drawerBg,
                        backdropFilter: effectiveBlur ? `blur(${effectiveBlur}px)` : 'none',
                        borderColor: config.elementColors.borders,
                        color: config.elementColors.text,
                      }}
                      className="px-3.5 py-2 rounded-xl border text-xs font-medium shadow-lg"
                    >
                      {gestureToast}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Smart Suggestions Bar (Home Quick Access) */}
              <AnimatePresence>
                {config.smartSuggestionsEnabled && (
                  <motion.div
                    initial={{ opacity: 0, y: 12 * motionScale }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 12 * motionScale }}
                    transition={transition}
                    style={{
                      backgroundColor: drawerBg,
                      backdropFilter: effectiveBlur ? `blur(${effectiveBlur}px)` : 'none',
                      borderColor: hexToRgba(config.elementColors.borders, 0.8),
                    }}
                    className="mb-3 p-2.5 rounded-2xl border"
                  >
                    <div
                      className="flex items-center justify-between px-1 mb-2 text-[10px] font-medium"
                      style={{ color: hexToRgba(config.elementColors.text, 0.7) }}
                    >
                      <span className="inline-flex items-center gap-1">
                        <Sparkles className="w-3 h-3" style={{ color: config.elementColors.accents }} />
                        <span>Suggested · {config.smartSuggestionContext}</span>
                      </span>
                      {config.privateFolder.enabled && (
                        <button
                          type="button"
                          onClick={() => {
                            setPinEntry('');
                            setPinError(false);
                            setActiveOverlay('privateFolder');
                          }}
                          className="inline-flex items-center gap-1 hover:opacity-100 opacity-85 cursor-pointer"
                          style={{ color: config.elementColors.accents }}
                        >
                          <Lock className="w-2.5 h-2.5" />
                          <span>Vault</span>
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {suggestedApps.map((app) => (
                        <button
                          key={app.id}
                          type="button"
                          onClick={() => setLaunchedApp(app)}
                          className="flex flex-col items-center gap-1 group cursor-pointer active:scale-95 transition-transform"
                        >
                          <AppTileIcon
                            app={app}
                            iconPack={config.iconPack}
                            iconShape={config.iconShape}
                            elementColors={config.elementColors}
                            size={40}
                            isDarkSurface={isDarkSurface}
                          />
                          <span
                            className="text-[10px] truncate w-full text-center"
                            style={{ color: config.elementColors.text }}
                          >
                            {app.name}
                          </span>
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Bottom Dock + Dynamic Drawer Trigger */}
              <div className="space-y-2.5">
                <div
                  style={{
                    backgroundColor: drawerBg,
                    backdropFilter: effectiveBlur ? `blur(${effectiveBlur}px)` : 'none',
                    borderColor: hexToRgba(config.elementColors.borders, 0.85),
                  }}
                  className="grid grid-cols-4 gap-2 px-3 py-2.5 rounded-3xl border"
                >
                  {dockedApps.map((app) => (
                    <motion.button
                      key={app.id}
                      type="button"
                      whileTap={
                        config.highPerformanceMode
                          ? undefined
                          : { scale: 0.9 }
                      }
                      whileHover={
                        config.highPerformanceMode
                          ? undefined
                          : { y: -2 * motionScale }
                      }
                      transition={transition}
                      onClick={() => setLaunchedApp(app)}
                      className="flex flex-col items-center justify-center cursor-pointer"
                    >
                      <AppTileIcon
                        app={app}
                        iconPack={config.iconPack}
                        iconShape={config.iconShape}
                        elementColors={config.elementColors}
                        size={44}
                        isDarkSurface={isDarkSurface}
                      />
                    </motion.button>
                  ))}
                </div>

                {/* Swipe-up Drawer Pill Indicator */}
                <button
                  type="button"
                  onClick={() => setActiveOverlay('drawer')}
                  className="w-full flex items-center justify-center gap-1.5 py-1 text-[11px] font-medium cursor-pointer group"
                  style={{ color: hexToRgba(config.elementColors.text, 0.85) }}
                >
                  <ChevronUp className="w-3.5 h-3.5 transition-transform group-hover:-translate-y-0.5" />
                  <span>Dynamic Drawer</span>
                </button>
              </div>
            </motion.div>
          ) : (
            /* Non-default static launcher fallback */
            <div className="relative z-20 flex flex-col justify-between h-[calc(100%-42px)] px-5 pb-6 pt-6">
              <div className="bg-black/65 border border-white/15 rounded-2xl p-4 text-white">
                <div className="flex items-center gap-3 mb-2">
                  <FluixLogo size={32} withShadow={false} />
                  <div>
                    <p className="text-xs font-semibold">Standard System Grid</p>
                    <p className="text-[11px] text-zinc-400">
                      Static layout · Dynamic Fluix features paused
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleDefaultLauncher(true)}
                  className="mt-2 w-full py-2 rounded-xl bg-white text-zinc-950 text-xs font-semibold hover:bg-zinc-200 transition-colors cursor-pointer"
                >
                  Set Fluix as Default Launcher
                </button>
              </div>

              <div className="grid grid-cols-4 gap-4 mb-2">
                {LAUNCHER_APPS.slice(0, 8).map((app) => (
                  <div key={app.id} className="flex flex-col items-center gap-1.5 opacity-90">
                    <AppTileIcon
                      app={app}
                      iconPack="Adaptive"
                      iconShape="Circle"
                      elementColors={config.elementColors}
                      size={44}
                      isDarkSurface={true}
                    />
                    <span className="text-[10px] text-white drop-shadow truncate w-full text-center">
                      {app.name}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Floating Pinned Shortcuts Overlay */}
          <AnimatePresence>
            {config.isDefaultLauncher &&
              config.floatingShortcutsEnabled &&
              activeOverlay === 'none' &&
              !launchedApp && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.85 }}
                  transition={transition}
                  className={`absolute z-30 ${
                    config.floatingShortcutsSide === 'Left'
                      ? 'left-3 top-1/2 -translate-y-1/2'
                      : config.floatingShortcutsSide === 'Right'
                      ? 'right-3 top-1/2 -translate-y-1/2'
                      : 'bottom-28 left-1/2 -translate-x-1/2'
                  }`}
                >
                  <motion.div
                    layout={!config.highPerformanceMode}
                    transition={transition}
                    style={{
                      backgroundColor: drawerBg,
                      backdropFilter: effectiveBlur ? `blur(${effectiveBlur}px)` : 'none',
                      borderColor: config.elementColors.borders,
                    }}
                    className={`border rounded-2xl p-1.5 shadow-xl flex ${
                      config.floatingShortcutsSide === 'Bottom'
                        ? 'flex-row items-center gap-1.5'
                        : 'flex-col items-center gap-1.5'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setFloatingExpanded((prev) => !prev)}
                      aria-label="Toggle Floating Pinned Shortcuts"
                      style={{
                        backgroundColor: config.elementColors.accents,
                        color: isDarkSurface ? '#09090B' : '#FFFFFF',
                      }}
                      className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>

                    <AnimatePresence>
                      {floatingExpanded &&
                        floatingApps.map((app) => (
                          <motion.button
                            key={app.id}
                            type="button"
                            initial={{ opacity: 0, scale: 0.6 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.6 }}
                            transition={transition}
                            onClick={() => {
                              setFloatingExpanded(false);
                              setLaunchedApp(app);
                            }}
                            title={app.name}
                            className="cursor-pointer hover:scale-105 transition-transform"
                          >
                            <AppTileIcon
                              app={app}
                              iconPack={config.iconPack}
                              iconShape={config.iconShape}
                              elementColors={config.elementColors}
                              size={34}
                              isDarkSurface={isDarkSurface}
                            />
                          </motion.button>
                        ))}
                    </AnimatePresence>
                  </motion.div>
                </motion.div>
              )}
          </AnimatePresence>

          {/* Dynamic App Drawer Overlay */}
          <AnimatePresence>
            {activeOverlay === 'drawer' && config.isDefaultLauncher && (
              <motion.div
                initial={{ y: '100%', opacity: 0.6 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: '100%', opacity: 0.4 }}
                transition={transition}
                drag="y"
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={0.18}
                onDragEnd={(_e, info) => {
                  if (info.offset.y > 70 || info.velocity.y > 350) {
                    setActiveOverlay('none');
                  }
                }}
                style={{
                  backgroundColor: drawerBg,
                  backdropFilter: effectiveBlur ? `blur(${effectiveBlur}px)` : 'none',
                }}
                className="absolute inset-0 z-40 pt-10 pb-5 px-4 flex flex-col"
              >
                {/* Grab handle & close */}
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <FluixLogo size={22} withShadow={false} />
                    <span
                      className="text-xs font-semibold font-display"
                      style={{ color: config.elementColors.text }}
                    >
                      App Drawer
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveOverlay('none')}
                    aria-label="Close Drawer"
                    className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/10 cursor-pointer"
                    style={{ color: config.elementColors.text }}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Search Bar */}
                <div
                  style={{
                    borderColor: config.elementColors.borders,
                    backgroundColor: hexToRgba(config.elementColors.text, 0.06),
                  }}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl border mb-3"
                >
                  <Search
                    className="w-3.5 h-3.5 shrink-0"
                    style={{ color: hexToRgba(config.elementColors.text, 0.6) }}
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search apps..."
                    style={{ color: config.elementColors.text }}
                    className="w-full bg-transparent text-xs focus:outline-none placeholder:opacity-50"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="text-xs opacity-60 hover:opacity-100 cursor-pointer"
                      style={{ color: config.elementColors.text }}
                    >
                      Clear
                    </button>
                  )}
                </div>

                {/* Category Tabs */}
                <div className="flex items-center gap-1 overflow-x-auto pb-2 mb-2 no-scrollbar">
                  {(['All', 'Communication', 'Productivity', 'Media', 'System'] as const).map(
                    (cat) => {
                      const active = categoryFilter === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setCategoryFilter(cat)}
                          style={
                            active
                              ? {
                                  backgroundColor: config.elementColors.accents,
                                  color: isDarkSurface ? '#09090B' : '#FFFFFF',
                                }
                              : {
                                  color: hexToRgba(config.elementColors.text, 0.72),
                                  borderColor: hexToRgba(config.elementColors.borders, 0.7),
                                }
                          }
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                            active ? '' : 'border'
                          }`}
                        >
                          {cat}
                        </button>
                      );
                    }
                  )}
                </div>

                {/* Scrollable App Grid */}
                <div className="flex-1 overflow-y-auto pr-1 space-y-4">
                  {/* Private Folder Tile inside Drawer */}
                  {config.privateFolder.enabled && !searchQuery && categoryFilter === 'All' && (
                    <button
                      type="button"
                      onClick={() => {
                        setPinEntry('');
                        setPinError(false);
                        setActiveOverlay('privateFolder');
                      }}
                      style={{
                        borderColor: config.elementColors.borders,
                        backgroundColor: hexToRgba(config.elementColors.highlights, 0.08),
                      }}
                      className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl border cursor-pointer hover:opacity-90 transition-opacity"
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className="w-8 h-8 rounded-lg flex items-center justify-center"
                          style={{
                            backgroundColor: hexToRgba(config.elementColors.accents, 0.16),
                            color: config.elementColors.accents,
                          }}
                        >
                          <Lock className="w-4 h-4" />
                        </div>
                        <div className="text-left">
                          <div
                            className="text-xs font-medium"
                            style={{ color: config.elementColors.text }}
                          >
                            Private Folder
                          </div>
                          <div
                            className="text-[10px] opacity-65"
                            style={{ color: config.elementColors.text }}
                          >
                            {privateApps.length} locked apps · PIN protected
                          </div>
                        </div>
                      </div>
                      <span
                        className="text-[10px] font-medium"
                        style={{ color: config.elementColors.accents }}
                      >
                        Unlock
                      </span>
                    </button>
                  )}

                  {visibleDrawerApps.length === 0 ? (
                    <div
                      className="py-12 text-center text-xs opacity-60"
                      style={{ color: config.elementColors.text }}
                    >
                      No matching apps
                    </div>
                  ) : (
                    <div className="grid grid-cols-4 gap-x-2 gap-y-4 pb-4">
                      {visibleDrawerApps.map((app, index) => (
                        <motion.button
                          key={app.id}
                          type="button"
                          initial={
                            config.highPerformanceMode
                              ? false
                              : { opacity: 0, y: 12 * motionScale, scale: 0.92 }
                          }
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          transition={{
                            ...transition,
                            delay: config.highPerformanceMode
                              ? 0
                              : Math.min(0.18, index * 0.014 * motionScale),
                          }}
                          whileTap={config.highPerformanceMode ? undefined : { scale: 0.9 }}
                          onClick={() => setLaunchedApp(app)}
                          className="flex flex-col items-center gap-1.5 cursor-pointer"
                        >
                          <AppTileIcon
                            app={app}
                            iconPack={config.iconPack}
                            iconShape={config.iconShape}
                            elementColors={config.elementColors}
                            size={44}
                            isDarkSurface={isDarkSurface}
                          />
                          <span
                            className="text-[10px] truncate w-full text-center font-medium"
                            style={{ color: config.elementColors.text }}
                          >
                            {app.name}
                          </span>
                        </motion.button>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Quick Settings Panel Overlay */}
          <AnimatePresence>
            {activeOverlay === 'quickSettings' && config.isDefaultLauncher && (
              <motion.div
                initial={{ y: '-100%', opacity: 0.6 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: '-100%', opacity: 0.4 }}
                transition={transition}
                style={{
                  backgroundColor: drawerBg,
                  backdropFilter: effectiveBlur ? `blur(${effectiveBlur}px)` : 'none',
                }}
                className="absolute inset-0 z-40 pt-10 pb-6 px-4 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <div>
                      <h4
                        className="text-sm font-display font-semibold"
                        style={{ color: config.elementColors.text }}
                      >
                        Quick Settings
                      </h4>
                      <p
                        className="text-[11px] opacity-65"
                        style={{ color: config.elementColors.text }}
                      >
                        {dateString} · {timeString}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveOverlay('none')}
                      className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/10 cursor-pointer"
                      style={{ color: config.elementColors.text }}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Quick Tiles Grid */}
                  <div className="grid grid-cols-2 gap-2.5 mb-5">
                    {[
                      {
                        key: 'wifi',
                        label: 'Wi-Fi',
                        sub: quickSettings.wifi ? 'Connected' : 'Off',
                        active: quickSettings.wifi,
                        icon: Wifi,
                        onClick: () =>
                          onUpdateQuickSettings({ wifi: !quickSettings.wifi }),
                      },
                      {
                        key: 'bt',
                        label: 'Bluetooth',
                        sub: quickSettings.bluetooth ? 'Ready' : 'Off',
                        active: quickSettings.bluetooth,
                        icon: Bluetooth,
                        onClick: () =>
                          onUpdateQuickSettings({
                            bluetooth: !quickSettings.bluetooth,
                          }),
                      },
                      {
                        key: 'dnd',
                        label: 'Focus Mode',
                        sub: quickSettings.dnd ? 'Silenced' : 'Off',
                        active: quickSettings.dnd,
                        icon: Moon,
                        onClick: () =>
                          onUpdateQuickSettings({ dnd: !quickSettings.dnd }),
                      },
                      {
                        key: 'torch',
                        label: 'Flashlight',
                        sub: quickSettings.flashlight ? 'On' : 'Off',
                        active: quickSettings.flashlight,
                        icon: Flashlight,
                        onClick: () =>
                          onUpdateQuickSettings({
                            flashlight: !quickSettings.flashlight,
                          }),
                      },
                      {
                        key: 'rotate',
                        label: 'Auto-Rotate',
                        sub: quickSettings.autoRotate ? 'Enabled' : 'Locked',
                        active: quickSettings.autoRotate,
                        icon: RotateCw,
                        onClick: () =>
                          onUpdateQuickSettings({
                            autoRotate: !quickSettings.autoRotate,
                          }),
                      },
                      {
                        key: 'perf',
                        label: 'Performance',
                        sub: config.highPerformanceMode ? 'Lightweight' : 'Full FX',
                        active: config.highPerformanceMode,
                        icon: Zap,
                        onClick: onToggleHighPerformance,
                      },
                    ].map((tile) => {
                      const TileIcon = tile.icon;
                      return (
                        <button
                          key={tile.key}
                          type="button"
                          onClick={tile.onClick}
                          style={{
                            backgroundColor: tile.active
                              ? config.elementColors.accents
                              : hexToRgba(config.elementColors.text, 0.08),
                            color: tile.active
                              ? isDarkSurface
                                ? '#09090B'
                                : '#FFFFFF'
                              : config.elementColors.text,
                            borderColor: hexToRgba(config.elementColors.borders, 0.6),
                          }}
                          className="flex items-center gap-2.5 p-3 rounded-2xl border text-left transition-colors cursor-pointer"
                        >
                          <TileIcon className="w-4 h-4 shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">
                              {tile.label}
                            </div>
                            <div className="text-[10px] opacity-70 truncate">
                              {tile.sub}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Brightness Slider */}
                  <div
                    style={{
                      borderColor: hexToRgba(config.elementColors.borders, 0.7),
                      backgroundColor: hexToRgba(config.elementColors.text, 0.06),
                    }}
                    className="p-3.5 rounded-2xl border"
                  >
                    <div
                      className="flex items-center justify-between text-xs mb-2"
                      style={{ color: config.elementColors.text }}
                    >
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <Sun className="w-3.5 h-3.5" />
                        <span>Display Brightness</span>
                      </span>
                      <span className="font-mono tabular-nums">
                        {quickSettings.brightness}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={35}
                      max={100}
                      value={quickSettings.brightness}
                      onChange={(e) =>
                        onUpdateQuickSettings({ brightness: Number(e.target.value) })
                      }
                      className="w-full accent-white cursor-pointer"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveOverlay('none')}
                  style={{
                    borderColor: config.elementColors.borders,
                    color: config.elementColors.text,
                  }}
                  className="w-full py-2.5 rounded-xl border text-xs font-medium hover:opacity-80 transition-opacity cursor-pointer"
                >
                  Close Quick Settings
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Private / Locked Folder Overlay */}
          <AnimatePresence>
            {activeOverlay === 'privateFolder' && config.isDefaultLauncher && (
              <motion.div
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                transition={transition}
                style={{
                  backgroundColor: drawerBg,
                  backdropFilter: effectiveBlur ? `blur(${effectiveBlur}px)` : 'none',
                }}
                className="absolute inset-0 z-40 pt-10 pb-6 px-5 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {privateUnlocked ? (
                      <Unlock
                        className="w-4 h-4"
                        style={{ color: config.elementColors.accents }}
                      />
                    ) : (
                      <Lock
                        className="w-4 h-4"
                        style={{ color: config.elementColors.accents }}
                      />
                    )}
                    <span
                      className="text-sm font-display font-semibold"
                      style={{ color: config.elementColors.text }}
                    >
                      Private Folder
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveOverlay('none')}
                    className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/10 cursor-pointer"
                    style={{ color: config.elementColors.text }}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {!privateUnlocked ? (
                  <div className="my-auto flex flex-col items-center">
                    <p
                      className="text-xs mb-1 font-medium"
                      style={{ color: config.elementColors.text }}
                    >
                      Enter 4-digit PIN
                    </p>
                    <p
                      className="text-[11px] opacity-60 mb-5 font-mono"
                      style={{ color: config.elementColors.text }}
                    >
                      Default PIN: {config.privateFolder.pin}
                    </p>

                    {/* PIN Dots */}
                    <motion.div
                      animate={pinError ? { x: [-8, 8, -6, 6, 0] } : { x: 0 }}
                      transition={{ duration: 0.3 }}
                      className="flex items-center gap-3 mb-7"
                    >
                      {[0, 1, 2, 3].map((idx) => (
                        <span
                          key={idx}
                          style={{
                            borderColor: pinError
                              ? '#EF4444'
                              : config.elementColors.accents,
                            backgroundColor:
                              idx < pinEntry.length
                                ? pinError
                                  ? '#EF4444'
                                  : config.elementColors.accents
                                : 'transparent',
                          }}
                          className="w-3.5 h-3.5 rounded-full border-2 transition-colors"
                        />
                      ))}
                    </motion.div>

                    {/* Keypad */}
                    <div className="grid grid-cols-3 gap-3 w-full max-w-[216px]">
                      {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                        <button
                          key={digit}
                          type="button"
                          onClick={() => handlePinDigit(digit)}
                          style={{
                            borderColor: hexToRgba(config.elementColors.borders, 0.8),
                            color: config.elementColors.text,
                            backgroundColor: hexToRgba(config.elementColors.text, 0.06),
                          }}
                          className="h-12 rounded-2xl border font-mono text-base font-medium hover:opacity-80 active:scale-95 transition-all cursor-pointer"
                        >
                          {digit}
                        </button>
                      ))}
                      <div />
                      <button
                        type="button"
                        onClick={() => handlePinDigit('0')}
                        style={{
                          borderColor: hexToRgba(config.elementColors.borders, 0.8),
                          color: config.elementColors.text,
                          backgroundColor: hexToRgba(config.elementColors.text, 0.06),
                        }}
                        className="h-12 rounded-2xl border font-mono text-base font-medium hover:opacity-80 active:scale-95 transition-all cursor-pointer"
                      >
                        0
                      </button>
                      <button
                        type="button"
                        onClick={() => setPinEntry((p) => p.slice(0, -1))}
                        aria-label="Backspace"
                        style={{ color: config.elementColors.text }}
                        className="h-12 rounded-2xl flex items-center justify-center hover:opacity-75 cursor-pointer"
                      >
                        <Delete className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex-1 py-6 flex flex-col justify-between">
                    <div>
                      <p
                        className="text-xs opacity-70 mb-4"
                        style={{ color: config.elementColors.text }}
                      >
                        Vault unlocked. Tap any app to launch in isolation.
                      </p>
                      <div className="grid grid-cols-4 gap-3">
                        {privateApps.map((app) => (
                          <button
                            key={app.id}
                            type="button"
                            onClick={() => setLaunchedApp(app)}
                            className="flex flex-col items-center gap-1.5 cursor-pointer active:scale-95 transition-transform"
                          >
                            <AppTileIcon
                              app={app}
                              iconPack={config.iconPack}
                              iconShape={config.iconShape}
                              elementColors={config.elementColors}
                              size={44}
                              isDarkSurface={isDarkSurface}
                            />
                            <span
                              className="text-[10px] truncate w-full text-center"
                              style={{ color: config.elementColors.text }}
                            >
                              {app.name}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setPrivateUnlocked(false);
                        setActiveOverlay('none');
                      }}
                      style={{
                        backgroundColor: config.elementColors.accents,
                        color: isDarkSurface ? '#09090B' : '#FFFFFF',
                      }}
                      className="w-full py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      Lock Folder &amp; Exit
                    </button>
                  </div>
                )}

                <div className="h-2" />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Simulated Locked Display */}
          <AnimatePresence>
            {activeOverlay === 'lockedDisplay' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={transition}
                onClick={() => setActiveOverlay('none')}
                className="absolute inset-0 z-50 bg-black flex flex-col items-center justify-center text-white cursor-pointer"
              >
                <span className="font-mono text-4xl font-semibold tabular-nums mb-2">
                  {timeString}
                </span>
                <span className="text-xs text-zinc-400">
                  Display Locked · Tap to wake
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Dynamic App Launch Sheet */}
          <AnimatePresence>
            {launchedApp && (
              <motion.div
                initial={{ opacity: 0, scale: 0.72, borderRadius: '28px' }}
                animate={{ opacity: 1, scale: 1, borderRadius: '0px' }}
                exit={{ opacity: 0, scale: 0.8, borderRadius: '28px' }}
                transition={transition}
                style={{
                  backgroundColor: isDarkSurface ? '#09090B' : '#FAFAFA',
                  color: isDarkSurface ? '#FAFAFA' : '#09090B',
                }}
                className="absolute inset-0 z-50 pt-12 pb-6 px-5 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <AppTileIcon
                      app={launchedApp}
                      iconPack={config.iconPack}
                      iconShape={config.iconShape}
                      elementColors={config.elementColors}
                      size={40}
                      isDarkSurface={isDarkSurface}
                    />
                    <div>
                      <h4 className="text-sm font-display font-semibold">
                        {launchedApp.name}
                      </h4>
                      <p className="text-[11px] opacity-60">
                        {launchedApp.category} · {config.animationStyle} motion
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLaunchedApp(null)}
                    className="w-8 h-8 rounded-full flex items-center justify-center border border-zinc-500/25 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="my-auto border border-zinc-500/20 rounded-2xl p-5 text-center space-y-2">
                  <FluixLogo size={36} className="mx-auto mb-2" withShadow={false} />
                  <p className="text-sm font-medium">
                    {launchedApp.name} running in Fluix
                  </p>
                  <p className="text-xs opacity-65">
                    Transitioned with {config.animationStyle} physics at{' '}
                    {config.highPerformanceMode
                      ? 'Lightweight Performance'
                      : `${config.animationIntensity}% intensity`}
                    .
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setLaunchedApp(null)}
                  className="w-full py-2.5 rounded-xl bg-zinc-500/15 hover:bg-zinc-500/25 text-xs font-medium transition-colors cursor-pointer"
                >
                  Return Home
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Interactive Gesture Test Bar under the phone */}
      <div className="mt-4 w-full max-w-[348px]">
        <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400 mb-2 px-1">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Hand className="w-3.5 h-3.5" />
            <span>Test Gestures Live</span>
          </span>
          <span className="font-mono">Drag or click</span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              'swipeUp',
              'swipeDown',
              'doubleTap',
              'swipeLeft',
              'swipeRight',
              'pinchIn',
            ] as GestureTrigger[]
          ).map((trigger) => (
            <button
              key={trigger}
              type="button"
              onClick={() =>
                executeGestureAction(trigger, config.gestures[trigger])
              }
              className="px-2 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 hover:border-zinc-400 dark:hover:border-zinc-600 text-[11px] font-medium text-zinc-700 dark:text-zinc-300 transition-colors truncate cursor-pointer"
            >
              {GESTURE_TRIGGER_LABELS[trigger].label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
