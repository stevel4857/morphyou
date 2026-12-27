# MorphYou for Android

Standalone MorphYou app. It opens YouTube in a WebView, injects the same MorphYou experience as the Chrome/Edge extension, and stores the library on the device.

- Application ID: `com.steveknowsweb.morphyou`
- App name: **MorphYou**
- Installs alongside MorphX / X Video Tube

## Build a private test APK

```bash
cd android
./gradlew test assembleRelease
```

The APK is written to `app/build/outputs/apk/release/MorphYou-1.1.0.apk`.

This version does not include ad blocking, video downloading, or plugins.

## Back and fullscreen

Back leaves fullscreen first, then closes the chapters drawer or Saved/My Channels views, then walks WebView history, then leaves the app. YouTube's own fullscreen player uses the whole screen and exits with Back.
