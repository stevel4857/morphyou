# MorphYou desktop

Standalone MorphYou apps for Windows, macOS, and Linux. The app opens YouTube in its own window, injects the same MorphYou experience as the Chrome/Edge extension, and stores the library on this computer.

App ID: `com.steveknowsweb.morphyou`  
App name: **MorphYou**

This is a separate product from MorphX / X Video Tube.

## Develop

```bash
cd desktop
npm install
npm test
npm start
```

## Package

```bash
cd desktop
npm install
npm run dist
```

Private test builds are produced by GitHub Actions. They are unsigned.

## Sign-in

Use **Sign in** to open Google/YouTube in the same window. MorphYou also works signed out. The library stays local unless you export it.
