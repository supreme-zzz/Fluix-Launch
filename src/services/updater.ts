import { UpdaterConfig } from '../types/fluix';
import { getNativeBuildInfo, isRunningInAndroidLauncher } from '../bridge/fluixNative';

export interface ReleaseVersionManifest {
  repo?: string;
  commitSha: string;
  shortSha?: string;
  buildNumber?: number;
  commitMessage?: string;
  builtAt?: string;
  bundleUrl?: string;
  apkUrl?: string;
}

export interface UpdateCheckResult {
  status: 'up-to-date' | 'update-available' | 'error' | 'unconfigured';
  latestTag?: string;
  latestSha?: string;
  buildNumber?: number;
  commitMessage?: string;
  publishedAt?: string;
  bundleUrl?: string;
  apkUrl?: string;
  releaseUrl?: string;
  errorMessage?: string;
}

export function normalizeGitHubRepo(input: string): string | null {
  const trimmed = input.trim().replace(/\.git$/, '').replace(/\/+$/, '');
  if (!trimmed) return null;

  const urlMatch = trimmed.match(/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)/i);
  if (urlMatch) {
    return urlMatch[1];
  }

  if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

export function getBakedBuildContext(): {
  repo: string;
  commitSha: string;
  buildNumber: number;
  hasOtaBundle: boolean;
} {
  const nativeInfo = getNativeBuildInfo();
  const envRepo = (import.meta.env.VITE_FLUIX_REPO as string | undefined) || '';
  const envSha = (import.meta.env.VITE_FLUIX_COMMIT_SHA as string | undefined) || '';
  const envBuild = Number(import.meta.env.VITE_FLUIX_BUILD_NUMBER || 1);

  return {
    repo: nativeInfo?.repo || envRepo,
    commitSha: nativeInfo?.commitSha || envSha,
    buildNumber: nativeInfo?.buildNumber || envBuild,
    hasOtaBundle: Boolean(nativeInfo?.hasOtaBundle),
  };
}

export async function checkGitHubUpdate(
  updater: UpdaterConfig
): Promise<UpdateCheckResult> {
  const baked = getBakedBuildContext();
  const repo = normalizeGitHubRepo(updater.repo || baked.repo);

  if (!repo) {
    return {
      status: 'unconfigured',
      errorMessage: 'Enter a valid GitHub repository (owner/repo).',
    };
  }

  const currentSha = (baked.commitSha || updater.installedCommitSha || '').trim();
  const branch = updater.branch.trim() || 'main';

  try {
    let manifest: ReleaseVersionManifest | null = null;
    let releaseHtmlUrl = `https://github.com/${repo}/releases/tag/latest`;
    let bundleUrl = `https://github.com/${repo}/releases/download/latest/fluix-web-bundle.zip`;
    let apkUrl = `https://github.com/${repo}/releases/download/latest/FluixLauncher-latest.apk`;

    // 1. Inside Android WebView or direct fetch: try rolling latest release API first (no CORS blocks)
    const releaseRes = await fetch(
      `https://api.github.com/repos/${repo}/releases/tags/latest`,
      {
        headers: { Accept: 'application/vnd.github+json' },
        cache: 'no-store',
      }
    );

    if (releaseRes.ok) {
      const releaseData = await releaseRes.json();
      releaseHtmlUrl = releaseData.html_url || releaseHtmlUrl;

      const assets = Array.isArray(releaseData.assets) ? releaseData.assets : [];
      const versionAsset = assets.find(
        (a: { name?: string }) => a.name === 'version.json'
      );
      const bundleAsset = assets.find(
        (a: { name?: string }) =>
          typeof a.name === 'string' && a.name.toLowerCase().endsWith('.zip')
      );
      const apkAsset = assets.find(
        (a: { name?: string }) =>
          typeof a.name === 'string' && a.name.toLowerCase().endsWith('.apk')
      );

      if (bundleAsset?.browser_download_url) {
        bundleUrl = bundleAsset.browser_download_url;
      }
      if (apkAsset?.browser_download_url) {
        apkUrl = apkAsset.browser_download_url;
      }

      if (versionAsset?.browser_download_url) {
        try {
          const vRes = await fetch(versionAsset.browser_download_url, {
            cache: 'no-store',
          });
          if (vRes.ok) {
            manifest = (await vRes.json()) as ReleaseVersionManifest;
          }
        } catch {
          // If browser CORS blocks objects.githubusercontent.com, try direct release download on Android or fallback below
        }
      }

      // Direct version.json fallback inside Android WebView
      if (!manifest && isRunningInAndroidLauncher()) {
        try {
          const directRes = await fetch(
            `https://github.com/${repo}/releases/download/latest/version.json?t=${Date.now()}`,
            { cache: 'no-store' }
          );
          if (directRes.ok) {
            manifest = (await directRes.json()) as ReleaseVersionManifest;
          }
        } catch {
          // Continue to commit fallback
        }
      }

      // Parse SHA from release body/target_commitish if version.json wasn't fetched due to browser CORS
      if (!manifest) {
        const bodyMatch =
          typeof releaseData.body === 'string'
            ? releaseData.body.match(/commit `([0-9a-f]{7,40})`/i)
            : null;
        const sha = bodyMatch?.[1] || releaseData.target_commitish || '';
        if (sha && sha !== branch) {
          manifest = {
            repo,
            commitSha: sha,
            shortSha: sha.slice(0, 7),
            builtAt: releaseData.published_at,
            commitMessage: releaseData.name || 'Latest rolling release',
            bundleUrl,
            apkUrl,
          };
        }
      }
    }

    // 2. Fallback to latest commit on branch if rolling release hasn't finished yet
    if (!manifest) {
      const commitRes = await fetch(
        `https://api.github.com/repos/${repo}/commits/${encodeURIComponent(branch)}`,
        {
          headers: { Accept: 'application/vnd.github+json' },
          cache: 'no-store',
        }
      );

      if (!commitRes.ok) {
        if (commitRes.status === 404) {
          return {
            status: 'error',
            errorMessage: `Repository "${repo}" or branch "${branch}" was not found.`,
          };
        }
        return {
          status: 'error',
          errorMessage: `GitHub API returned status ${commitRes.status}.`,
        };
      }

      const commitData = await commitRes.json();
      const sha = typeof commitData?.sha === 'string' ? commitData.sha : '';
      manifest = {
        repo,
        commitSha: sha,
        shortSha: sha.slice(0, 7),
        commitMessage:
          typeof commitData?.commit?.message === 'string'
            ? commitData.commit.message.split('\n')[0]
            : 'Latest commit',
        builtAt: commitData?.commit?.author?.date,
        bundleUrl,
        apkUrl,
      };
    }

    const latestSha = manifest.commitSha || '';
    const shortLatest = latestSha.slice(0, 7);
    const shortCurrent = currentSha.slice(0, 7);

    const isUpdateAvailable = currentSha
      ? Boolean(shortLatest) && shortLatest !== shortCurrent
      : true;

    return {
      status: isUpdateAvailable ? 'update-available' : 'up-to-date',
      latestTag: manifest.buildNumber
        ? `Build #${manifest.buildNumber} (${shortLatest})`
        : shortLatest || 'latest',
      latestSha,
      buildNumber: manifest.buildNumber,
      commitMessage: manifest.commitMessage,
      publishedAt: manifest.builtAt,
      bundleUrl: manifest.bundleUrl || bundleUrl,
      apkUrl: manifest.apkUrl || apkUrl,
      releaseUrl: releaseHtmlUrl,
    };
  } catch (err) {
    return {
      status: 'error',
      errorMessage:
        err instanceof Error ? err.message : 'Network error checking GitHub.',
    };
  }
}
