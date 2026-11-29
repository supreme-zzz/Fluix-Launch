import { LauncherApp } from '../types/fluix';
import { LAUNCHER_APPS } from '../data/fluixDefaults';

export interface FluixNativeBuildInfo {
  versionName: string;
  versionCode: number;
  repo: string;
  apkCommitSha: string;
  commitSha: string;
  buildNumber: number;
  hasOtaBundle: boolean;
}

export interface FluixAndroidBridge {
  getInstalledApps(): string;
  launchApp(packageName: string): boolean;
  openAppInfo(packageName: string): void;
  openDefaultLauncherSettings(): void;
  isDefaultLauncher(): boolean;
  expandNotifications(): void;
  launchCamera(): void;
  getAppVersionInfo(): string;
  downloadAndApplyWebOta(zipUrl: string, commitSha: string, buildNumber: number): boolean;
  reloadWebView(): void;
  clearWebOta(): void;
  openExternalUrl(url: string): void;
}

declare global {
  interface Window {
    FluixAndroid?: FluixAndroidBridge;
  }
}

export function isRunningInAndroidLauncher(): boolean {
  return typeof window !== 'undefined' && Boolean(window.FluixAndroid);
}

interface RawAndroidApp {
  packageName: string;
  name: string;
  iconBase64?: string;
  category?: string;
}

function guessCategory(name: string, pkg: string): LauncherApp['category'] {
  const hay = `${name} ${pkg}`.toLowerCase();
  if (
    hay.includes('phone') ||
    hay.includes('dialer') ||
    hay.includes('message') ||
    hay.includes('sms') ||
    hay.includes('mail') ||
    hay.includes('whatsapp') ||
    hay.includes('telegram') ||
    hay.includes('chat')
  ) {
    return 'Communication';
  }
  if (
    hay.includes('camera') ||
    hay.includes('music') ||
    hay.includes('spotify') ||
    hay.includes('youtube') ||
    hay.includes('gallery') ||
    hay.includes('photos') ||
    hay.includes('video')
  ) {
    return 'Media';
  }
  if (
    hay.includes('note') ||
    hay.includes('calendar') ||
    hay.includes('docs') ||
    hay.includes('chrome') ||
    hay.includes('browser') ||
    hay.includes('calc') ||
    hay.includes('clock')
  ) {
    return 'Productivity';
  }
  if (
    hay.includes('vault') ||
    hay.includes('wallet') ||
    hay.includes('bank') ||
    hay.includes('auth')
  ) {
    return 'Privacy';
  }
  return 'System';
}

export function getDeviceApps(): LauncherApp[] {
  if (!isRunningInAndroidLauncher() || !window.FluixAndroid) {
    return LAUNCHER_APPS;
  }

  try {
    const rawJson = window.FluixAndroid.getInstalledApps();
    const parsed = JSON.parse(rawJson) as RawAndroidApp[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return LAUNCHER_APPS;
    }

    return parsed.map((item, idx) => ({
      id: item.packageName,
      name: item.name,
      packageName: item.packageName,
      nativeIconUrl: item.iconBase64
        ? `data:image/png;base64,${item.iconBase64}`
        : undefined,
      category: guessCategory(item.name, item.packageName),
      iconName: 'Compass',
      adaptiveColor: '#27272A',
      docked: idx < 4,
      contexts: idx < 6 ? ['Adaptive', 'Morning', 'Work', 'Evening'] : [],
    }));
  } catch {
    return LAUNCHER_APPS;
  }
}

export function launchDeviceApp(app: LauncherApp): boolean {
  if (isRunningInAndroidLauncher() && window.FluixAndroid && app.packageName) {
    return window.FluixAndroid.launchApp(app.packageName);
  }
  return false;
}

export function openAndroidDefaultLauncherPicker(): void {
  if (isRunningInAndroidLauncher() && window.FluixAndroid) {
    window.FluixAndroid.openDefaultLauncherSettings();
  }
}

export function checkIsNativeDefaultLauncher(): boolean | null {
  if (isRunningInAndroidLauncher() && window.FluixAndroid) {
    return window.FluixAndroid.isDefaultLauncher();
  }
  return null;
}

export function triggerNativeCamera(): boolean {
  if (isRunningInAndroidLauncher() && window.FluixAndroid) {
    window.FluixAndroid.launchCamera();
    return true;
  }
  return false;
}

export function triggerNativeNotifications(): boolean {
  if (isRunningInAndroidLauncher() && window.FluixAndroid) {
    window.FluixAndroid.expandNotifications();
    return true;
  }
  return false;
}

export function getNativeBuildInfo(): FluixNativeBuildInfo | null {
  if (isRunningInAndroidLauncher() && window.FluixAndroid) {
    try {
      return JSON.parse(window.FluixAndroid.getAppVersionInfo()) as FluixNativeBuildInfo;
    } catch {
      return null;
    }
  }
  return null;
}

export function startNativeWebOtaUpdate(
  zipUrl: string,
  commitSha: string,
  buildNumber: number
): boolean {
  if (isRunningInAndroidLauncher() && window.FluixAndroid) {
    return window.FluixAndroid.downloadAndApplyWebOta(zipUrl, commitSha, buildNumber);
  }
  return false;
}

export function reloadNativeLauncher(): void {
  if (isRunningInAndroidLauncher() && window.FluixAndroid) {
    window.FluixAndroid.reloadWebView();
  } else {
    window.location.reload();
  }
}

export function resetNativeWebOta(): void {
  if (isRunningInAndroidLauncher() && window.FluixAndroid) {
    window.FluixAndroid.clearWebOta();
  }
}

export function openUrlInBrowser(url: string): void {
  if (isRunningInAndroidLauncher() && window.FluixAndroid) {
    window.FluixAndroid.openExternalUrl(url);
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}
