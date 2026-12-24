# Android app (TWA)

The Android app is a thin shell around https://zugazuni.vercel.app. New features need no new version of it: the shell shows the live site.

Play Store: a developer account costs 25 USD once. A new personal account must first run a closed test with real testers. Check the current rules at https://support.google.com/googleplay/android-developer/answer/14151465.

## What must stay the same

| What | Value |
|---|---|
| Package name | `app.vercel.zugazuni.twa` |
| Fingerprint of the signing key | the one in `public/.well-known/assetlinks.json` |

Android opens the site without the address bar only when both match. The signing key (`*.keystore`) and its passwords are not in this repository. Keep a copy of them: without the key an installed app cannot be updated.

## Build with Bubblewrap

Needs Node.js 18 or newer. Bubblewrap offers to install the right JDK and Android SDK itself.

```bash
npm install -g @bubblewrap/cli
cd twa
bubblewrap update      # makes the Android project from twa-manifest.json
bubblewrap build       # app-release-bundle.aab for the Play Store, app-release-signed.apk for a phone
```

Put the old key at `twa/android.keystore` first. With a new key, or with a new name of its alias, put the new fingerprint into `assetlinks.json` and deploy the site:

```bash
keytool -list -v -keystore android.keystore -alias sidequest
```

Before every upload to the store raise `appVersionCode` in `twa-manifest.json`.

## Without a terminal

1. Open https://www.pwabuilder.com and enter `https://zugazuni.vercel.app`.
2. Choose Android. Package ID: `app.vercel.zugazuni.twa`. Under signing key choose your own key.
3. Download the package.

## After the first upload to the Play Store

Google signs the app again with its own key. Copy the SHA-256 from Play Console (Setup, App signing), add it to `sha256_cert_fingerprints` in `public/.well-known/assetlinks.json` next to the old one, and deploy the site. Otherwise the app from the store shows an address bar.
