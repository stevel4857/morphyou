# MorphYou for Android

Standalone MorphYou app. It opens YouTube in a WebView, injects the same MorphYou experience as the Chrome/Edge extension, and stores the library on the device.

- Application ID: `com.steveknowsweb.morphyou`
- App name: **MorphYou**
- Installs alongside MorphX / X Video Tube

## Direct-download signing

Debug certificates change between machines and are not suitable for website downloads. Release APKs must be signed with one private keystore that stays off this public repository.

Create the keystore once, on a machine you control:

```bash
keytool -genkeypair -v \
  -keystore morphyou-release.jks \
  -alias morphyou \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000
```

Keep `morphyou-release.jks` and its passwords private. Then add these GitHub Actions secrets on `stevel4857/morphyou`:

- `MORPHYOU_ANDROID_KEYSTORE_BASE64` — `base64 -w 0 morphyou-release.jks`
- `MORPHYOU_ANDROID_KEYSTORE_PASSWORD` — the keystore password
- `MORPHYOU_ANDROID_KEY_ALIAS` — `morphyou`
- `MORPHYOU_ANDROID_KEY_PASSWORD` — the key password

The Android workflow refuses to publish a debug-signed APK. After those secrets exist, CI builds a consistently signed `MorphYou-1.1.3.apk` that can be offered as a direct download and installed over later builds signed with the same key.

Until those secrets exist, CI still produces a private test APK signed with a temporary keystore created on the runner. That test APK is not the website signing key, so a later consistently signed download will not install over it. Keep the `.jks` file and passwords private; do not commit them.

Local release build:

```bash
export MORPHYOU_KEYSTORE_FILE=/absolute/path/to/morphyou-release.jks
export MORPHYOU_KEYSTORE_PASSWORD=...
export MORPHYOU_KEY_ALIAS=morphyou
export MORPHYOU_KEY_PASSWORD=...
cd android
./gradlew test assembleRelease
```

## Back and fullscreen

Back leaves fullscreen first, then closes the chapters drawer or Saved/My Channels views, then walks WebView history, then leaves the app. YouTube's own fullscreen player uses the whole screen and exits with Back.
