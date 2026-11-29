# Fluix Launcher

Dynamic monochrome Android launcher and live customization studio.

## Icon & Aesthetic
- **Icon**: White background with a sharp black 4-point star (`ic_launcher_foreground.xml` / `FluixLogo.tsx`)
- **Behavior**: Preserves the user's existing wallpaper completely untouched (`FLAG_SHOW_WALLPAPER` + transparent window) while making the app drawer, gestures, shortcuts, and transitions fully dynamic.

## Run Web Studio Locally
```bash
npm install
npm run dev
```

## Build Real Android Launcher APK & Rolling OTA Updates
1. Bundle the Fluix UI into the Android project assets:
   ```bash
   npm install
   npm run build:android
   ```
2. Push to `main` (or `master`) on GitHub. The workflow in `.github/workflows/android-apk.yml` automatically:
   - Bakes your `repo` and `commitSha` into the APK (`BuildConfig`) and Vite bundle.
   - Packages `fluix-web-bundle.zip`, `version.json`, and `FluixLauncher-latest.apk`.
   - Uploads all three to a rolling `latest` GitHub Release.
3. On your Android phone, the launcher checks `filesDir/web_ota/` first and falls back to the APK's built-in bundle. Whenever you push new UI/feature changes, open **Backup & Restore** (or let the background check run after launch) to unpack the latest `fluix-web-bundle.zip` and tap **Reload to apply update**—or tap **Get latest APK** if native Kotlin code changed.
