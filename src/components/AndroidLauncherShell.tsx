import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, PanInfo } from 'motion/react';
import {
  ChevronUp,
  Delete,
  Lock,
  Pin,
  Search,
  Settings,
  Sparkles,
  Unlock,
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
  getMotionTransition,
  hexToRgba,
} from '../data/fluixDefaults';
import {
  checkIsNativeDefaultLauncher,
  getDeviceApps,
  launchDeviceApp,
  openAndroidDefaultLauncherPicker,
  triggerNativeCamera,
  triggerNativeNotifications,
} from '../bridge/fluixNative';
import { AppTileIcon } from './AppTileIcon';
import { FluixLogo } from './FluixLogo';
import { SettingsStudio, StudioSection } from './SettingsStudio';
import { UpdateCheckResult } from '../services/updater';
import type { OtaProgressState } from '../App';

interface AndroidLauncherShellProps {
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

type ActivePanel = 'home' | 'drawer' | 'quickSettings' | 'privateFolder' | 'settings';

export const AndroidLauncherShell: React.FC<AndroidLauncherShellProps> = ({
  config,
  onUpdateConfig,
  quickSettings,
  onUpdateQuickSettings,
  onResetAll,
  onReplayWelcome,
  updateCheckResult = null,
  isCheckingUpdate = false,
  onCheckForUpdates,
  otaProgress,
}) => {
  const [apps, setApps] = useState<LauncherApp[]>(() => getDeviceApps());
  const [activePanel, setActivePanel] = useState<ActivePanel>('home');
  const [settingsSection, setSettingsSection] = useState<StudioSection>('launcher');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | AppCategory>('All');
  const [floatingExpanded, setFloatingExpanded] = useState(false);
  const [isNativeDefault, setIsNativeDefault] = useState<boolean>(
    () => checkIsNativeDefaultLauncher() ?? true
  );
  const [gestureToast, setGestureToast] = useState<string | null>(null);
  const [pinEntry, setPinEntry] = useState('');
  const [pinError, setPinError] = useState(false);
  const [privateUnlocked, setPrivateUnlocked] = useState(false);

  const [now, setNow] = useState(() => new Date());
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  // Listen for native Android Home button & package updates
  useEffect(() => {
    const handleHome = () => {
      setActivePanel('home');
      setFloatingExpanded(false);
      setIsNativeDefault(checkIsNativeDefaultLauncher() ?? true);
    };
    const handleAppsChanged = () => {
      setApps(getDeviceApps());
    };
    window.addEventListener('fluix:homePressed', handleHome);
    window.addEventListener('fluix:appsChanged', handleAppsChanged);
    return () => {
      window.removeEventListener('fluix:homePressed', handleHome);
      window.removeEventListener('fluix:appsChanged', handleAppsChanged);
    };
  }, []);

  const showToast = (msg: string) => {
    setGestureToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setGestureToast(null), 1600);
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

  const isDarkSurface =
    config.baseTheme === 'dark' || config.baseTheme === 'oled';
  const effectiveBlur = config.highPerformanceMode ? 0 : config.blurRadius;
  const drawerBg = hexToRgba(
    config.elementColors.drawer,
    config.highPerformanceMode
      ? Math.max(0.92, config.drawerOpacity / 100)
      : config.drawerOpacity / 100
  );

  const dockedApps = useMemo(() => apps.slice(0, 4), [apps]);

  const visibleDrawerApps = useMemo(() => {
    const lockedSet = new Set(
      config.privateFolder.enabled ? config.privateFolder.lockedAppIds : []
    );
    return apps.filter((app) => {
      if (lockedSet.has(app.id)) return false;
      if (categoryFilter !== 'All' && app.category !== categoryFilter) return false;
      if (searchQuery.trim()) {
        return app.name.toLowerCase().includes(searchQuery.toLowerCase());
      }
      return true;
    });
  }, [apps, config.privateFolder, categoryFilter, searchQuery]);

  const suggestedApps = useMemo(() => {
    const lockedSet = new Set(
      config.privateFolder.enabled ? config.privateFolder.lockedAppIds : []
    );
    return apps.filter((a) => !lockedSet.has(a.id)).slice(0, 4);
  }, [apps, config.privateFolder]);

  const privateApps = useMemo(() => {
    const lockedSet = new Set(config.privateFolder.lockedAppIds);
    return apps.filter((a) => lockedSet.has(a.id));
  }, [apps, config.privateFolder.lockedAppIds]);

  const floatingApps = useMemo(() => {
    return config.floatingPinnedAppIds
      .map((id) => apps.find((a) => a.id === id))
      .filter((a): a is LauncherApp => Boolean(a));
  }, [apps, config.floatingPinnedAppIds]);

  const executeGestureAction = (trigger: GestureTrigger, action: GestureAction) => {
    showToast(`${GESTURE_TRIGGER_LABELS[trigger].label} · ${GESTURE_ACTION_LABELS[action]}`);
    switch (action) {
      case 'openDrawer':
      case 'appSearch':
        setActivePanel('drawer');
        break;
      case 'quickSettings':
        if (!triggerNativeNotifications()) {
          setActivePanel('quickSettings');
        }
        break;
      case 'privateFolder':
        if (config.privateFolder.enabled) {
          setPinEntry('');
          setPinError(false);
          setActivePanel('privateFolder');
        }
        break;
      case 'toggleFloating':
        onUpdateConfig((p) => ({
          ...p,
          floatingShortcutsEnabled: !p.floatingShortcutsEnabled,
        }));
        break;
      case 'launchCamera':
        triggerNativeCamera();
        break;
      case 'lockScreen':
        setActivePanel('home');
        break;
      case 'none':
      default:
        break;
    }
  };

  const handlePanEnd = (_e: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (activePanel !== 'home') return;
    if (info.offset.y < -52 || info.velocity.y < -300) {
      executeGestureAction('swipeUp', config.gestures.swipeUp);
    } else if (info.offset.y > 52 || info.velocity.y > 300) {
      executeGestureAction('swipeDown', config.gestures.swipeDown);
    } else if (info.offset.x < -56 || info.velocity.x < -300) {
      executeGestureAction('swipeLeft', config.gestures.swipeLeft);
    } else if (info.offset.x > 56 || info.velocity.x > 300) {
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
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  return (
    /* Transparent root so Android system wallpaper shines through untouched */
    <div className="fixed inset-0 bg-transparent select-none overflow-hidden flex flex-col">
      {/* Home Canvas */}
      <motion.div
        className="flex-1 flex flex-col justify-between px-5 pt-12 pb-7"
        onPanEnd={handlePanEnd}
        onDoubleClick={() =>
          executeGestureAction('doubleTap', config.gestures.doubleTap)
        }
      >
        {/* Top Row: Clock + Fluix Settings Trigger */}
        <div className="flex items-start justify-between">
          <div>
            <div
              className="text-5xl font-display font-semibold tracking-tight tabular-nums drop-shadow-[0_2px_12px_rgba(0,0,0,0.55)]"
              style={{ color: config.elementColors.text }}
            >
              {timeString}
            </div>
            <div
              className="mt-1 text-sm font-medium drop-shadow-[0_1px_8px_rgba(0,0,0,0.55)]"
              style={{ color: hexToRgba(config.elementColors.text, 0.85) }}
            >
              {dateString}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActivePanel('settings')}
            aria-label="Open Fluix Settings"
            style={{
              backgroundColor: drawerBg,
              backdropFilter: effectiveBlur ? `blur(${effectiveBlur}px)` : 'none',
              borderColor: config.elementColors.borders,
              color: config.elementColors.text,
            }}
            className="w-11 h-11 rounded-2xl border flex items-center justify-center shadow-lg cursor-pointer"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>

        {/* Prompt banner if Fluix is not yet set as Android Default Home */}
        {!isNativeDefault && (
          <div
            style={{
              backgroundColor: drawerBg,
              backdropFilter: effectiveBlur ? `blur(${effectiveBlur}px)` : 'none',
              borderColor: config.elementColors.borders,
              color: config.elementColors.text,
            }}
            className="my-auto p-4 rounded-2xl border flex items-center justify-between gap-3"
          >
            <div>
              <p className="text-sm font-semibold">Set Fluix as Default Launcher</p>
              <p className="text-xs opacity-75">
                Keep your wallpaper untouched with dynamic drawer &amp; gestures.
              </p>
            </div>
            <button
              type="button"
              onClick={openAndroidDefaultLauncherPicker}
              style={{
                backgroundColor: config.elementColors.accents,
                color: isDarkSurface ? '#09090B' : '#FFFFFF',
              }}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold shrink-0 cursor-pointer"
            >
              Set Default
            </button>
          </div>
        )}

        {/* Gesture toast */}
        <div className="flex items-center justify-center pointer-events-none">
          <AnimatePresence>
            {gestureToast && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8 }}
                transition={transition}
                style={{
                  backgroundColor: drawerBg,
                  backdropFilter: effectiveBlur ? `blur(${effectiveBlur}px)` : 'none',
                  borderColor: config.elementColors.borders,
                  color: config.elementColors.text,
                }}
                className="px-4 py-2 rounded-xl border text-xs font-medium shadow-lg"
              >
                {gestureToast}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Bottom Area: Smart Suggestions + Dock + Drawer Handle */}
        <div className="space-y-3">
          {config.smartSuggestionsEnabled && suggestedApps.length > 0 && (
            <div
              style={{
                backgroundColor: drawerBg,
                backdropFilter: effectiveBlur ? `blur(${effectiveBlur}px)` : 'none',
                borderColor: hexToRgba(config.elementColors.borders, 0.8),
              }}
              className="p-3 rounded-2xl border"
            >
              <div
                className="flex items-center justify-between px-1 mb-2.5 text-[11px] font-medium"
                style={{ color: hexToRgba(config.elementColors.text, 0.72) }}
              >
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" style={{ color: config.elementColors.accents }} />
                  <span>Suggested · {config.smartSuggestionContext}</span>
                </span>
                {config.privateFolder.enabled && (
                  <button
                    type="button"
                    onClick={() => {
                      setPinEntry('');
                      setPinError(false);
                      setActivePanel('privateFolder');
                    }}
                    className="inline-flex items-center gap-1"
                    style={{ color: config.elementColors.accents }}
                  >
                    <Lock className="w-3 h-3" />
                    <span>Vault</span>
                  </button>
                )}
              </div>
              <div className="grid grid-cols-4 gap-2">
                {suggestedApps.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => launchDeviceApp(app)}
                    className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform"
                  >
                    <AppTileIcon
                      app={app}
                      iconPack={config.iconPack}
                      iconShape={config.iconShape}
                      elementColors={config.elementColors}
                      size={48}
                      isDarkSurface={isDarkSurface}
                    />
                    <span
                      className="text-[11px] truncate w-full text-center"
                      style={{ color: config.elementColors.text }}
                    >
                      {app.name}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Dock */}
          <div
            style={{
              backgroundColor: drawerBg,
              backdropFilter: effectiveBlur ? `blur(${effectiveBlur}px)` : 'none',
              borderColor: hexToRgba(config.elementColors.borders, 0.85),
            }}
            className="grid grid-cols-4 gap-2 px-3.5 py-3 rounded-3xl border"
          >
            {dockedApps.map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={() => launchDeviceApp(app)}
                className="flex flex-col items-center justify-center active:scale-90 transition-transform"
              >
                <AppTileIcon
                  app={app}
                  iconPack={config.iconPack}
                  iconShape={config.iconShape}
                  elementColors={config.elementColors}
                  size={50}
                  isDarkSurface={isDarkSurface}
                />
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setActivePanel('drawer')}
            className="w-full flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium"
            style={{ color: config.elementColors.text }}
          >
            <ChevronUp className="w-4 h-4" />
            <span>Dynamic Drawer</span>
          </button>
        </div>
      </motion.div>

      {/* Floating Pinned Shortcuts */}
      {config.floatingShortcutsEnabled && activePanel === 'home' && (
        <div
          className={`fixed z-30 ${
            config.floatingShortcutsSide === 'Left'
              ? 'left-3 top-1/2 -translate-y-1/2'
              : config.floatingShortcutsSide === 'Right'
              ? 'right-3 top-1/2 -translate-y-1/2'
              : 'bottom-32 left-1/2 -translate-x-1/2'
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
            className={`border rounded-2xl p-2 shadow-xl flex ${
              config.floatingShortcutsSide === 'Bottom'
                ? 'flex-row items-center gap-2'
                : 'flex-col items-center gap-2'
            }`}
          >
            <button
              type="button"
              onClick={() => setFloatingExpanded((p) => !p)}
              style={{
                backgroundColor: config.elementColors.accents,
                color: isDarkSurface ? '#09090B' : '#FFFFFF',
              }}
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            >
              <Pin className="w-4 h-4" />
            </button>
            {floatingExpanded &&
              floatingApps.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => {
                    setFloatingExpanded(false);
                    launchDeviceApp(app);
                  }}
                >
                  <AppTileIcon
                    app={app}
                    iconPack={config.iconPack}
                    iconShape={config.iconShape}
                    elementColors={config.elementColors}
                    size={40}
                    isDarkSurface={isDarkSurface}
                  />
                </button>
              ))}
          </motion.div>
        </div>
      )}

      {/* Dynamic App Drawer */}
      <AnimatePresence>
        {activePanel === 'drawer' && (
          <motion.div
            initial={{ y: '100%', opacity: 0.6 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.4 }}
            transition={transition}
            style={{
              backgroundColor: drawerBg,
              backdropFilter: effectiveBlur ? `blur(${effectiveBlur}px)` : 'none',
            }}
            className="fixed inset-0 z-40 pt-12 pb-6 px-5 flex flex-col"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <FluixLogo size={28} withShadow={false} />
                <span
                  className="text-base font-display font-semibold"
                  style={{ color: config.elementColors.text }}
                >
                  Fluix Drawer
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActivePanel('settings')}
                  className="w-10 h-10 rounded-xl flex items-center justify-center"
                  style={{ color: config.elementColors.text }}
                >
                  <Settings className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setActivePanel('home')}
                  className="w-10 h-10 rounded-xl flex items-center justify-center"
                  style={{ color: config.elementColors.text }}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div
              style={{
                borderColor: config.elementColors.borders,
                backgroundColor: hexToRgba(config.elementColors.text, 0.08),
              }}
              className="flex items-center gap-2.5 px-3.5 py-3 rounded-2xl border mb-3"
            >
              <Search
                className="w-4 h-4 shrink-0"
                style={{ color: hexToRgba(config.elementColors.text, 0.65) }}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search installed apps..."
                style={{ color: config.elementColors.text }}
                className="w-full bg-transparent text-sm focus:outline-none placeholder:opacity-50"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-3 mb-2">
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
                              color: hexToRgba(config.elementColors.text, 0.78),
                              borderColor: hexToRgba(config.elementColors.borders, 0.7),
                            }
                      }
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 ${
                        active ? '' : 'border'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                }
              )}
            </div>

            <div className="flex-1 overflow-y-auto grid grid-cols-4 gap-x-2 gap-y-5 content-start pb-6">
              {visibleDrawerApps.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => launchDeviceApp(app)}
                  className="flex flex-col items-center gap-1.5 active:scale-90 transition-transform"
                >
                  <AppTileIcon
                    app={app}
                    iconPack={config.iconPack}
                    iconShape={config.iconShape}
                    elementColors={config.elementColors}
                    size={50}
                    isDarkSurface={isDarkSurface}
                  />
                  <span
                    className="text-[11px] truncate w-full text-center font-medium"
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

      {/* Private Folder */}
      <AnimatePresence>
        {activePanel === 'privateFolder' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={transition}
            style={{
              backgroundColor: drawerBg,
              backdropFilter: effectiveBlur ? `blur(${effectiveBlur}px)` : 'none',
            }}
            className="fixed inset-0 z-40 pt-12 pb-8 px-6 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {privateUnlocked ? (
                  <Unlock className="w-5 h-5" style={{ color: config.elementColors.accents }} />
                ) : (
                  <Lock className="w-5 h-5" style={{ color: config.elementColors.accents }} />
                )}
                <span className="text-base font-display font-semibold" style={{ color: config.elementColors.text }}>
                  Private Folder
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActivePanel('home')}
                className="w-10 h-10 rounded-full flex items-center justify-center"
                style={{ color: config.elementColors.text }}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!privateUnlocked ? (
              <div className="my-auto flex flex-col items-center">
                <p className="text-sm mb-6 font-medium" style={{ color: config.elementColors.text }}>
                  Enter 4-digit PIN
                </p>
                <motion.div
                  animate={pinError ? { x: [-8, 8, -6, 6, 0] } : { x: 0 }}
                  className="flex items-center gap-4 mb-8"
                >
                  {[0, 1, 2, 3].map((idx) => (
                    <span
                      key={idx}
                      style={{
                        borderColor: pinError ? '#EF4444' : config.elementColors.accents,
                        backgroundColor:
                          idx < pinEntry.length
                            ? pinError
                              ? '#EF4444'
                              : config.elementColors.accents
                            : 'transparent',
                      }}
                      className="w-4 h-4 rounded-full border-2"
                    />
                  ))}
                </motion.div>
                <div className="grid grid-cols-3 gap-3.5 w-full max-w-[240px]">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].map((key) =>
                    key === '' ? (
                      <div key="empty" />
                    ) : key === 'del' ? (
                      <button
                        key="del"
                        type="button"
                        onClick={() => setPinEntry((p) => p.slice(0, -1))}
                        style={{ color: config.elementColors.text }}
                        className="h-14 rounded-2xl flex items-center justify-center"
                      >
                        <Delete className="w-5 h-5" />
                      </button>
                    ) : (
                      <button
                        key={key}
                        type="button"
                        onClick={() => handlePinDigit(key)}
                        style={{
                          borderColor: hexToRgba(config.elementColors.borders, 0.8),
                          color: config.elementColors.text,
                          backgroundColor: hexToRgba(config.elementColors.text, 0.08),
                        }}
                        className="h-14 rounded-2xl border font-mono text-lg font-medium"
                      >
                        {key}
                      </button>
                    )
                  )}
                </div>
              </div>
            ) : (
              <div className="flex-1 py-6 flex flex-col justify-between">
                <div className="grid grid-cols-4 gap-3">
                  {privateApps.map((app) => (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => launchDeviceApp(app)}
                      className="flex flex-col items-center gap-1.5"
                    >
                      <AppTileIcon
                        app={app}
                        iconPack={config.iconPack}
                        iconShape={config.iconShape}
                        elementColors={config.elementColors}
                        size={48}
                        isDarkSurface={isDarkSurface}
                      />
                      <span className="text-[11px] truncate w-full text-center" style={{ color: config.elementColors.text }}>
                        {app.name}
                      </span>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPrivateUnlocked(false);
                    setActivePanel('home');
                  }}
                  style={{
                    backgroundColor: config.elementColors.accents,
                    color: isDarkSurface ? '#09090B' : '#FFFFFF',
                  }}
                  className="w-full py-3 rounded-xl text-sm font-semibold"
                >
                  Lock &amp; Close
                </button>
              </div>
            )}
            <div className="h-2" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full Fluix Settings Studio on Device */}
      <AnimatePresence>
        {activePanel === 'settings' && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={transition}
            className="fixed inset-0 z-50 bg-zinc-50 dark:bg-zinc-950 overflow-y-auto pt-10 pb-10 px-4"
          >
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2.5">
                <FluixLogo size={28} withShadow={false} />
                <span className="font-display text-lg font-bold text-zinc-950 dark:text-white">
                  Fluix Settings
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={openAndroidDefaultLauncherPicker}
                  className="px-3 py-2 rounded-xl bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 text-xs font-semibold"
                >
                  System Default
                </button>
                <button
                  type="button"
                  onClick={() => setActivePanel('home')}
                  className="w-10 h-10 rounded-xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-center text-zinc-900 dark:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <SettingsStudio
              activeSection={settingsSection}
              onSelectSection={setSettingsSection}
              config={config}
              onUpdateConfig={onUpdateConfig}
              quickSettings={quickSettings}
              onUpdateQuickSettings={onUpdateQuickSettings}
              onResetAll={onResetAll}
              onReplayWelcome={onReplayWelcome}
              updateCheckResult={updateCheckResult}
              isCheckingUpdate={isCheckingUpdate}
              onCheckForUpdates={onCheckForUpdates}
              otaProgress={otaProgress}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Quick Settings fallback if native shade unavailable */}
      <AnimatePresence>
        {activePanel === 'quickSettings' && (
          <motion.div
            initial={{ y: '-100%' }}
            animate={{ y: 0 }}
            exit={{ y: '-100%' }}
            transition={transition}
            style={{
              backgroundColor: drawerBg,
              backdropFilter: effectiveBlur ? `blur(${effectiveBlur}px)` : 'none',
            }}
            className="fixed inset-0 z-40 pt-12 pb-8 px-6 flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-6">
                <span className="text-base font-display font-semibold" style={{ color: config.elementColors.text }}>
                  Quick Settings
                </span>
                <button
                  type="button"
                  onClick={() => setActivePanel('home')}
                  style={{ color: config.elementColors.text }}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdateConfig((p) => ({
                    ...p,
                    highPerformanceMode: !p.highPerformanceMode,
                  }))
                }
                style={{
                  borderColor: config.elementColors.borders,
                  color: config.elementColors.text,
                }}
                className="w-full p-4 rounded-2xl border flex items-center justify-between"
              >
                <span className="inline-flex items-center gap-2 text-sm font-medium">
                  <Zap className="w-4 h-4" />
                  <span>Lightweight High-Performance Mode</span>
                </span>
                <span className="text-xs font-mono">
                  {config.highPerformanceMode ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => setActivePanel('home')}
              style={{
                borderColor: config.elementColors.borders,
                color: config.elementColors.text,
              }}
              className="w-full py-3 rounded-xl border text-sm font-medium"
            >
              Close
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
