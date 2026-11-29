import {
  AnimationStyle,
  BaseThemeMode,
  ColorElementTarget,
  ElementColors,
  FluixConfig,
  GestureAction,
  GestureTrigger,
  LauncherApp,
  WallpaperOption,
} from '../types/fluix';

export const WALLPAPERS: WallpaperOption[] = [
  {
    id: 'peaks',
    label: 'Alpine Mist',
    src: '/src/assets/images/wallpaper_monochrome_peaks_1795953850255.jpg',
    tone: 'light',
  },
  {
    id: 'concrete',
    label: 'Sunlit Concrete',
    src: '/src/assets/images/wallpaper_architectural_shadow_1795953849589.jpg',
    tone: 'light',
  },
  {
    id: 'horizon',
    label: 'Twilight Horizon',
    src: '/src/assets/images/wallpaper_twilight_horizon_1795953851250.jpg',
    tone: 'dark',
  },
];

export const LAUNCHER_APPS: LauncherApp[] = [
  {
    id: 'phone',
    name: 'Phone',
    category: 'Communication',
    iconName: 'Phone',
    adaptiveColor: '#22C55E',
    docked: true,
    contexts: ['Adaptive', 'Morning', 'Work'],
  },
  {
    id: 'messages',
    name: 'Messages',
    category: 'Communication',
    iconName: 'MessageSquare',
    adaptiveColor: '#3B82F6',
    docked: true,
    contexts: ['Adaptive', 'Morning', 'Work', 'Evening'],
  },
  {
    id: 'browser',
    name: 'Browser',
    category: 'Productivity',
    iconName: 'Compass',
    adaptiveColor: '#0EA5E9',
    docked: true,
    contexts: ['Adaptive', 'Work'],
  },
  {
    id: 'camera',
    name: 'Camera',
    category: 'Media',
    iconName: 'Camera',
    adaptiveColor: '#71717A',
    docked: true,
    contexts: ['Adaptive', 'Evening'],
  },
  {
    id: 'mail',
    name: 'Mail',
    category: 'Communication',
    iconName: 'Mail',
    adaptiveColor: '#EF4444',
    contexts: ['Morning', 'Work'],
  },
  {
    id: 'calendar',
    name: 'Calendar',
    category: 'Productivity',
    iconName: 'Calendar',
    adaptiveColor: '#F97316',
    contexts: ['Morning', 'Work'],
  },
  {
    id: 'notes',
    name: 'Notes',
    category: 'Productivity',
    iconName: 'FileText',
    adaptiveColor: '#EAB308',
    contexts: ['Work', 'Adaptive'],
  },
  {
    id: 'music',
    name: 'Sound',
    category: 'Media',
    iconName: 'Music',
    adaptiveColor: '#EC4899',
    contexts: ['Evening', 'Morning', 'Adaptive'],
  },
  {
    id: 'photos',
    name: 'Gallery',
    category: 'Media',
    iconName: 'Image',
    adaptiveColor: '#8B5CF6',
    contexts: ['Evening'],
  },
  {
    id: 'maps',
    name: 'Maps',
    category: 'System',
    iconName: 'MapPin',
    adaptiveColor: '#10B981',
    contexts: ['Adaptive', 'Morning'],
  },
  {
    id: 'clock',
    name: 'Clock',
    category: 'System',
    iconName: 'Clock',
    adaptiveColor: '#6366F1',
    contexts: ['Morning', 'Evening'],
  },
  {
    id: 'weather',
    name: 'Weather',
    category: 'System',
    iconName: 'CloudSun',
    adaptiveColor: '#06B6D4',
    contexts: ['Morning'],
  },
  {
    id: 'terminal',
    name: 'Terminal',
    category: 'Productivity',
    iconName: 'Terminal',
    adaptiveColor: '#18181B',
    contexts: ['Work'],
  },
  {
    id: 'reader',
    name: 'Reader',
    category: 'Media',
    iconName: 'BookOpen',
    adaptiveColor: '#D97706',
    contexts: ['Evening'],
  },
  {
    id: 'files',
    name: 'Files',
    category: 'System',
    iconName: 'Folder',
    adaptiveColor: '#64748B',
    contexts: ['Work'],
  },
  {
    id: 'calculator',
    name: 'Calc',
    category: 'Productivity',
    iconName: 'Calculator',
    adaptiveColor: '#52525B',
    contexts: ['Work'],
  },
  // Privacy / Sensitive apps commonly moved to Private Folder
  {
    id: 'vault',
    name: 'Vault',
    category: 'Privacy',
    iconName: 'Shield',
    adaptiveColor: '#18181B',
    contexts: [],
  },
  {
    id: 'wallet',
    name: 'Finance',
    category: 'Privacy',
    iconName: 'Wallet',
    adaptiveColor: '#059669',
    contexts: [],
  },
  {
    id: 'ledger',
    name: 'Journal',
    category: 'Privacy',
    iconName: 'KeyRound',
    adaptiveColor: '#4F46E5',
    contexts: [],
  },
  {
    id: 'cipher',
    name: 'Whisper',
    category: 'Privacy',
    iconName: 'Lock',
    adaptiveColor: '#3F3F46',
    contexts: [],
  },
];

export const DEFAULT_ELEMENT_COLORS_BY_THEME: Record<BaseThemeMode, ElementColors> = {
  dark: {
    accents: '#FFFFFF',
    icons: '#FAFAFA',
    text: '#F4F4F5',
    highlights: '#E4E4E7',
    drawer: '#09090B',
    borders: '#27272A',
  },
  oled: {
    accents: '#FFFFFF',
    icons: '#FFFFFF',
    text: '#FAFAFA',
    highlights: '#D4D4D8',
    drawer: '#000000',
    borders: '#18181B',
  },
  light: {
    accents: '#09090B',
    icons: '#18181B',
    text: '#09090B',
    highlights: '#27272A',
    drawer: '#FAFAFA',
    borders: '#E4E4E7',
  },
  paper: {
    accents: '#18181B',
    icons: '#18181B',
    text: '#18181B',
    highlights: '#3F3F46',
    drawer: '#F4F4F0',
    borders: '#DFDFDA',
  },
};

export const DEFAULT_FLUIX_CONFIG: FluixConfig = {
  version: 1,
  isDefaultLauncher: true,
  baseTheme: 'dark',
  elementColors: { ...DEFAULT_ELEMENT_COLORS_BY_THEME.dark },
  animationStyle: 'Fluid',
  animationIntensity: 100,
  highPerformanceMode: false,
  blurRadius: 22,
  drawerOpacity: 78,
  iconPack: 'Fluix Mono',
  iconShape: 'Squircle',
  smartSuggestionsEnabled: true,
  smartSuggestionContext: 'Adaptive',
  floatingShortcutsEnabled: true,
  floatingShortcutsSide: 'Right',
  floatingPinnedAppIds: ['notes', 'music', 'camera', 'terminal'],
  gestures: {
    swipeUp: 'openDrawer',
    swipeDown: 'quickSettings',
    doubleTap: 'lockScreen',
    swipeLeft: 'launchCamera',
    swipeRight: 'appSearch',
    pinchIn: 'privateFolder',
    longPress: 'toggleFloating',
  },
  privateFolder: {
    enabled: true,
    pin: '0000',
    lockedAppIds: ['vault', 'wallet', 'ledger', 'cipher'],
  },
  wallpaper: {
    id: 'peaks',
    keepUntouched: true,
  },
  updater: {
    repo: '',
    branch: 'main',
    autoCheck: true,
    installedTag: 'v1.0.0',
    installedCommitSha: '',
  },
};

export const COLOR_ELEMENT_LABELS: Record<
  ColorElementTarget,
  { label: string; hint: string }
> = {
  accents: { label: 'Accents', hint: 'Active indicators, sliders, and primary focus rings' },
  icons: { label: 'Icons', hint: 'Launcher glyph strokes and monochrome icon plates' },
  text: { label: 'Text', hint: 'App labels, clock typography, and drawer headings' },
  highlights: { label: 'Highlights', hint: 'Selection rings, hover states, and badges' },
  drawer: { label: 'Drawer', hint: 'Dynamic drawer and quick settings backdrop tint' },
  borders: { label: 'Borders', hint: 'Hairline container dividers and icon outlines' },
};

export const GESTURE_TRIGGER_LABELS: Record<
  GestureTrigger,
  { label: string; description: string }
> = {
  swipeUp: { label: 'Swipe Up', description: 'Pull upward from the home screen or dock' },
  swipeDown: { label: 'Swipe Down', description: 'Pull downward from anywhere on the canvas' },
  doubleTap: { label: 'Double Tap', description: 'Quick double tap on open wallpaper space' },
  swipeLeft: { label: 'Swipe Left', description: 'Horizontal flick from the right edge' },
  swipeRight: { label: 'Swipe Right', description: 'Horizontal flick from the left edge' },
  pinchIn: { label: 'Pinch In', description: 'Two-finger inward pinch on home canvas' },
  longPress: { label: 'Long Press', description: 'Hold empty area on home screen' },
};

export const GESTURE_ACTION_LABELS: Record<GestureAction, string> = {
  openDrawer: 'Open Dynamic Drawer',
  quickSettings: 'Open Quick Settings',
  privateFolder: 'Open Private Folder',
  appSearch: 'Instant App Search',
  toggleFloating: 'Toggle Floating Shortcuts',
  lockScreen: 'Lock / Sleep Display',
  launchCamera: 'Quick Launch Camera',
  none: 'Disabled',
};

export function getMotionTransition(
  style: AnimationStyle,
  intensity: number,
  highPerformanceMode: boolean
) {
  if (highPerformanceMode || intensity <= 5) {
    return {
      type: 'tween' as const,
      duration: 0.12,
      ease: [0.2, 0, 0, 1] as [number, number, number, number],
    };
  }

  const scale = Math.max(0.25, intensity / 100);

  switch (style) {
    case 'Fluid':
      return {
        type: 'spring' as const,
        stiffness: Math.round(320 / Math.pow(scale, 0.35)),
        damping: 30,
        mass: 0.9,
      };
    case 'Soft':
      return {
        type: 'spring' as const,
        stiffness: Math.round(210 / Math.pow(scale, 0.35)),
        damping: 28,
        mass: 1.15,
      };
    case 'Sharp':
      return {
        type: 'spring' as const,
        stiffness: Math.round(520 / Math.pow(scale, 0.25)),
        damping: 38,
        mass: 0.75,
      };
    case 'Bounce':
      return {
        type: 'spring' as const,
        stiffness: Math.round(360 / Math.pow(scale, 0.25)),
        damping: Math.max(12, Math.round(22 / Math.pow(scale, 0.45))),
        mass: 0.85,
      };
  }
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
