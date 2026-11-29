export type BaseThemeMode = 'dark' | 'oled' | 'light' | 'paper';

export type AnimationStyle = 'Fluid' | 'Soft' | 'Sharp' | 'Bounce';

export type IconPackStyle = 'Fluix Mono' | 'Outline Minimal' | 'Solid Contrast' | 'Adaptive';

export type IconShape = 'Squircle' | 'Circle' | 'Sharp' | 'Teardrop' | 'Hexagon';

export type ColorElementTarget =
  | 'accents'
  | 'icons'
  | 'text'
  | 'highlights'
  | 'drawer'
  | 'borders';

export type GestureTrigger =
  | 'swipeUp'
  | 'swipeDown'
  | 'doubleTap'
  | 'swipeLeft'
  | 'swipeRight'
  | 'pinchIn'
  | 'longPress';

export type GestureAction =
  | 'openDrawer'
  | 'quickSettings'
  | 'privateFolder'
  | 'appSearch'
  | 'toggleFloating'
  | 'lockScreen'
  | 'launchCamera'
  | 'none';

export type SmartContext = 'Adaptive' | 'Morning' | 'Work' | 'Evening';

export type FloatingSide = 'Left' | 'Right' | 'Bottom';

export interface ElementColors {
  accents: string;
  icons: string;
  text: string;
  highlights: string;
  drawer: string;
  borders: string;
}

export interface QuickSettingsState {
  wifi: boolean;
  bluetooth: boolean;
  dnd: boolean;
  flashlight: boolean;
  autoRotate: boolean;
  brightness: number;
}

export interface UpdaterConfig {
  repo: string; // e.g. "owner/fluix-launcher"
  branch: string;
  autoCheck: boolean;
  installedTag: string;
  installedCommitSha: string;
  lastCheckedAt?: string;
}

export interface FluixConfig {
  version: number;
  isDefaultLauncher: boolean;
  baseTheme: BaseThemeMode;
  elementColors: ElementColors;
  animationStyle: AnimationStyle;
  animationIntensity: number; // 0 to 150
  highPerformanceMode: boolean;
  blurRadius: number; // 0 to 40
  drawerOpacity: number; // 20 to 96
  iconPack: IconPackStyle;
  iconShape: IconShape;
  smartSuggestionsEnabled: boolean;
  smartSuggestionContext: SmartContext;
  floatingShortcutsEnabled: boolean;
  floatingShortcutsSide: FloatingSide;
  floatingPinnedAppIds: string[];
  gestures: Record<GestureTrigger, GestureAction>;
  privateFolder: {
    enabled: boolean;
    pin: string;
    lockedAppIds: string[];
  };
  wallpaper: {
    id: string;
    customDataUrl?: string;
    keepUntouched: boolean;
  };
  updater: UpdaterConfig;
}

export type AppCategory = 'Communication' | 'Productivity' | 'Media' | 'System' | 'Privacy';

export interface LauncherApp {
  id: string;
  name: string;
  category: AppCategory;
  iconName: string;
  adaptiveColor: string;
  docked?: boolean;
  contexts: SmartContext[];
  packageName?: string;
  nativeIconUrl?: string;
}

export interface WallpaperOption {
  id: string;
  label: string;
  src: string;
  tone: 'light' | 'dark';
}
