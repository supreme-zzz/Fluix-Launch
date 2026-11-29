import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Smartphone, Sliders } from 'lucide-react';
import { FluixConfig, QuickSettingsState } from './types/fluix';
import { DEFAULT_FLUIX_CONFIG, getMotionTransition } from './data/fluixDefaults';
import { WelcomeSequence } from './components/WelcomeSequence';
import { SettingsStudio, StudioSection } from './components/SettingsStudio';
import { PhoneSimulator } from './components/PhoneSimulator';
import { FluixLogo } from './components/FluixLogo';
import { AndroidLauncherShell } from './components/AndroidLauncherShell';
import {
  isRunningInAndroidLauncher,
  startNativeWebOtaUpdate,
} from './bridge/fluixNative';
import {
  checkGitHubUpdate,
  getBakedBuildContext,
  UpdateCheckResult,
} from './services/updater';

const STORAGE_KEY = 'fluix_launcher_config_v1';

export interface OtaProgressState {
  progress: number;
  status: 'idle' | 'downloading' | 'unpacking' | 'ready' | 'error';
  commitSha?: string;
  buildNumber?: number;
  error?: string;
}

function loadSavedConfig(): FluixConfig {
  const baked = getBakedBuildContext();
  const baseUpdater = {
    ...DEFAULT_FLUIX_CONFIG.updater,
    repo: baked.repo || DEFAULT_FLUIX_CONFIG.updater.repo,
    installedCommitSha:
      baked.commitSha || DEFAULT_FLUIX_CONFIG.updater.installedCommitSha,
    installedTag: baked.commitSha
      ? `Build #${baked.buildNumber} (${baked.commitSha.slice(0, 7)})`
      : DEFAULT_FLUIX_CONFIG.updater.installedTag,
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_FLUIX_CONFIG, updater: baseUpdater };
    }
    const parsed = JSON.parse(raw) as Partial<FluixConfig>;
    return {
      ...DEFAULT_FLUIX_CONFIG,
      ...parsed,
      elementColors: {
        ...DEFAULT_FLUIX_CONFIG.elementColors,
        ...parsed.elementColors,
      },
      gestures: {
        ...DEFAULT_FLUIX_CONFIG.gestures,
        ...parsed.gestures,
      },
      privateFolder: {
        ...DEFAULT_FLUIX_CONFIG.privateFolder,
        ...parsed.privateFolder,
      },
      wallpaper: {
        ...DEFAULT_FLUIX_CONFIG.wallpaper,
        ...parsed.wallpaper,
      },
      updater: {
        ...baseUpdater,
        ...parsed.updater,
        repo: parsed.updater?.repo || baked.repo || '',
        installedCommitSha:
          baked.commitSha || parsed.updater?.installedCommitSha || '',
      },
    };
  } catch {
    return { ...DEFAULT_FLUIX_CONFIG, updater: baseUpdater };
  }
}

export default function App() {
  const isNativeAndroid = isRunningInAndroidLauncher();
  const [showWelcome, setShowWelcome] = useState(true);
  const [config, setConfig] = useState<FluixConfig>(loadSavedConfig);
  const [activeSection, setActiveSection] = useState<StudioSection>('launcher');
  const [mobileView, setMobileView] = useState<'settings' | 'simulator'>('settings');
  const [quickSettings, setQuickSettings] = useState<QuickSettingsState>({
    wifi: true,
    bluetooth: true,
    dnd: false,
    flashlight: false,
    autoRotate: true,
    brightness: 100,
  });
  const [updateCheckResult, setUpdateCheckResult] =
    useState<UpdateCheckResult | null>(null);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [otaProgress, setOtaProgress] = useState<OtaProgressState>({
    progress: 0,
    status: 'idle',
  });

  useEffect(() => {
    const handleOtaEvent = (e: Event) => {
      const detail = (e as CustomEvent).detail as OtaProgressState;
      if (detail) {
        setOtaProgress(detail);
      }
    };
    window.addEventListener('fluix:otaProgress', handleOtaEvent);
    return () =>
      window.removeEventListener('fluix:otaProgress', handleOtaEvent);
  }, []);

  const handleCheckForUpdates = useCallback(async () => {
    const baked = getBakedBuildContext();
    const targetRepo = config.updater.repo.trim() || baked.repo;
    if (!targetRepo) return;

    setIsCheckingUpdate(true);
    const result = await checkGitHubUpdate({
      ...config.updater,
      repo: targetRepo,
    });
    setUpdateCheckResult(result);
    setConfig((prev) => ({
      ...prev,
      updater: {
        ...prev.updater,
        lastCheckedAt: new Date().toISOString(),
      },
    }));
    setIsCheckingUpdate(false);

    // On Android, automatically download and unpack fluix-web-bundle.zip into web_ota
    if (
      isNativeAndroid &&
      result.status === 'update-available' &&
      result.bundleUrl &&
      result.latestSha
    ) {
      startNativeWebOtaUpdate(
        result.bundleUrl,
        result.latestSha,
        result.buildNumber || 1
      );
    }
  }, [config.updater, isNativeAndroid]);

  // Background check ~2.2 seconds after launch
  useEffect(() => {
    const baked = getBakedBuildContext();
    const hasRepo = Boolean(config.updater.repo.trim() || baked.repo);
    if (!config.updater.autoCheck || !hasRepo) return;

    const timer = window.setTimeout(() => {
      void handleCheckForUpdates();
    }, 2200);

    return () => window.clearTimeout(timer);
    // Run once after initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync theme mode on <html> and keep transparent body on native Android
  useEffect(() => {
    const root = document.documentElement;
    const useDark = config.baseTheme === 'dark' || config.baseTheme === 'oled';
    if (useDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    if (isNativeAndroid) {
      document.documentElement.style.background = 'transparent';
      document.body.style.background = 'transparent';
    }
  }, [config.baseTheme, isNativeAndroid]);

  // Persist config
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore quota errors
    }
  }, [config]);

  const handleUpdateQuickSettings = (patch: Partial<QuickSettingsState>) => {
    setQuickSettings((prev) => ({ ...prev, ...patch }));
  };

  const transition = getMotionTransition(
    config.animationStyle,
    config.animationIntensity,
    config.highPerformanceMode
  );

  if (isNativeAndroid) {
    return (
      <div className="min-h-screen bg-transparent">
        <AnimatePresence>
          {showWelcome && (
            <WelcomeSequence onComplete={() => setShowWelcome(false)} />
          )}
        </AnimatePresence>
        <AndroidLauncherShell
          config={config}
          onUpdateConfig={setConfig}
          quickSettings={quickSettings}
          onUpdateQuickSettings={handleUpdateQuickSettings}
          onResetAll={() => setConfig(DEFAULT_FLUIX_CONFIG)}
          onReplayWelcome={() => setShowWelcome(true)}
          updateCheckResult={updateCheckResult}
          isCheckingUpdate={isCheckingUpdate}
          onCheckForUpdates={handleCheckForUpdates}
          otaProgress={otaProgress}
        />
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen transition-colors duration-200 ${
        config.baseTheme === 'oled'
          ? 'bg-black text-zinc-100'
          : config.baseTheme === 'dark'
          ? 'bg-zinc-950 text-zinc-100'
          : config.baseTheme === 'paper'
          ? 'bg-[#F4F4F0] text-zinc-950'
          : 'bg-zinc-50 text-zinc-950'
      }`}
    >
      {/* First-Launch Dynamic Welcome & Loading Screen */}
      <AnimatePresence>
        {showWelcome && (
          <WelcomeSequence onComplete={() => setShowWelcome(false)} />
        )}
      </AnimatePresence>

      {/* Clean 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-zinc-200 dark:border-zinc-800/90 bg-white/85 dark:bg-zinc-950/85 backdrop-blur-md">
        <div className="max-w-[1380px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Title */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveSection('launcher');
            }}
            className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-zinc-950 dark:text-white whitespace-nowrap shrink-0"
          >
            <FluixLogo size={28} withShadow={false} />
            <span>Fluix</span>
          </a>

          {/* Zone 2: 4 Single-line Nav Links */}
          <nav
            aria-label="Primary sections"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-600 dark:text-zinc-400"
          >
            <button
              type="button"
              onClick={() => setActiveSection('appearance')}
              className="hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Appearance
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('motion')}
              className="hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Gestures
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('icons')}
              className="hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Icons &amp; Blur
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('backup')}
              className="hover:text-zinc-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Backup
            </button>
          </nav>

          {/* Zone 3: Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() =>
                setConfig((prev) => ({
                  ...prev,
                  isDefaultLauncher: !prev.isDefaultLauncher,
                }))
              }
              className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                config.isDefaultLauncher
                  ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                  : 'border border-zinc-300 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-900'
              }`}
            >
              {config.isDefaultLauncher ? 'Default Active' : 'Set as Default'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main id="top" className="max-w-[1380px] mx-auto px-5 sm:px-8 py-6 sm:py-8 pb-24 lg:pb-12">
        {/* Intro Headline */}
        <motion.div
          initial={false}
          animate={{ opacity: 1 }}
          transition={transition}
          className="mb-6 sm:mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4"
        >
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-zinc-950 dark:text-white text-balance">
              Fluix Launcher Studio
            </h1>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400 max-w-2xl">
              Configure themes, color wheel accents, spring animations, gestures, icon geometry, and privacy vault rules while testing everything live on your untouched wallpaper.
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400 whitespace-nowrap shrink-0">
            <span>{config.animationStyle} Motion</span>
            <span aria-hidden="true">·</span>
            <span>{config.iconShape} Icons</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{config.blurRadius}px Blur</span>
          </div>
        </motion.div>

        {/* Two-Column Interactive Split: Studio + Live Phone Simulator */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div
            className={`lg:col-span-7 xl:col-span-8 ${
              mobileView === 'settings' ? 'block' : 'hidden lg:block'
            }`}
          >
            <SettingsStudio
              activeSection={activeSection}
              onSelectSection={setActiveSection}
              config={config}
              onUpdateConfig={setConfig}
              quickSettings={quickSettings}
              onUpdateQuickSettings={handleUpdateQuickSettings}
              onResetAll={() => setConfig(DEFAULT_FLUIX_CONFIG)}
              onReplayWelcome={() => setShowWelcome(true)}
              updateCheckResult={updateCheckResult}
              isCheckingUpdate={isCheckingUpdate}
              onCheckForUpdates={handleCheckForUpdates}
              otaProgress={otaProgress}
            />
          </div>

          <div
            className={`lg:col-span-5 xl:col-span-4 lg:sticky lg:top-24 ${
              mobileView === 'simulator' ? 'block' : 'hidden lg:block'
            }`}
          >
            <PhoneSimulator
              config={config}
              quickSettings={quickSettings}
              onUpdateQuickSettings={handleUpdateQuickSettings}
              onToggleDefaultLauncher={(next) =>
                setConfig((p) => ({ ...p, isDefaultLauncher: next }))
              }
              onToggleHighPerformance={() =>
                setConfig((p) => ({
                  ...p,
                  highPerformanceMode: !p.highPerformanceMode,
                }))
              }
              onToggleFloatingShortcuts={() =>
                setConfig((p) => ({
                  ...p,
                  floatingShortcutsEnabled: !p.floatingShortcutsEnabled,
                }))
              }
            />
          </div>
        </div>
      </main>

      {/* Mobile View Switcher (within 15% sticky height cap) */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 border-t border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md grid grid-cols-2">
        <button
          type="button"
          onClick={() => setMobileView('settings')}
          className={`flex items-center justify-center gap-2 text-xs font-semibold cursor-pointer ${
            mobileView === 'settings'
              ? 'text-zinc-950 dark:text-white'
              : 'text-zinc-500 dark:text-zinc-400'
          }`}
        >
          <Sliders className="w-4 h-4" />
          <span>Settings</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileView('simulator')}
          className={`flex items-center justify-center gap-2 text-xs font-semibold cursor-pointer ${
            mobileView === 'simulator'
              ? 'text-zinc-950 dark:text-white'
              : 'text-zinc-500 dark:text-zinc-400'
          }`}
        >
          <Smartphone className="w-4 h-4" />
          <span>Live Launcher</span>
        </button>
      </div>
    </div>
  );
}
