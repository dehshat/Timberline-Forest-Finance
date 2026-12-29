# Release guide

How to get Timberline from this repo onto Google Play. Play Console works in a phone browser, so you can do most of this away from a laptop.

## Before you start

- The package id is `io.github.dehshat.timberline.trail`, the same as the 3.x APK. Play fixes it for good on the first upload, so change `applicationId` in `android/app/build.gradle.kts` now if you want another one.
- Version 4.x installs over 3.x and keeps its data only if both are signed with the same key. With a different key, Android refuses the update: export a backup from 3.x first, uninstall it, then import into 4.0.0.

## 1. Try the test APK

1. Download `app-release.apk` on your phone and open it.
2. Android asks whether your browser or Files app may install unknown apps. Allow it for that app only.
3. If Play Protect says the app is from an unknown developer, tap More details, then Install anyway. It shows this for any app that isn't from Play yet.

Before you switch to the Play version later, open Settings in Timberline and tap Export a backup. The Play copy is signed by Google, so Android treats it as a different app: uninstall the test copy, install from Play, then use Import a backup.

In Brazil, Indonesia, Singapore and Thailand, Android now requires developer verification for apps installed outside Play, and the install goes through an extra confirmation flow. Elsewhere the steps above apply.

## 2. Keep the upload key safe

Every bundle you upload must be signed with the same upload key.

- `timberline-upload.jks` is the key. Its password is in `keystore.properties`, which came with it.
- Store both somewhere you won't lose, such as a password manager or a private cloud folder. Never commit them to the repo; `.gitignore` already blocks `*.jks` and `keystore.properties`.
- If you lose the key, the app isn't lost. Google holds the real app signing key, and you can ask for an upload key reset from the app signing page in Play Console.

Before you upload, try these on a real phone: walk around the valley for a few minutes, check a price, select text in another app and choose "Check in Timberline", add the widget, and export then import a backup. The automated tests run in a desktop browser and can't tell you how smooth it is on your phone.

## 3. Create the developer account

1. Sign up at play.google.com/console. There is a one-time US$25 registration fee and an identity check.
2. Personal accounts created after 13 November 2023 must run a closed test with at least 12 testers, opted in for 14 days in a row, before the app can go to production. Line up friends or family with Android phones now.

## 4. Create the app

1. Create app: name "Timberline: Stop Impulse Buys", default language English, App, Free.
2. Fill in everything under Policy and programs > App content using `data-safety.md`.
3. Host the privacy policy and paste its URL. Free options: a Google Sites page, GitHub Pages if the repository is public, or a public link to the policy page shared from Claude.
4. Fill in the store listing from `listing.md` and upload the files in `graphics/` and `screenshots/`.

## 5. Upload the first build

1. Go to Test and release > Testing > Closed testing and create a track.
2. Create a release and upload `app-release.aab`. On this first upload, accept Play App Signing: Google creates and keeps the app signing key, and your file is signed with the upload key.
3. Add testers by email list or Google Group, save, and send for review.
4. Share the opt-in link with your testers. They need to stay opted in for 14 days.
5. After 14 days with 12 or more testers, apply for production access from the Dashboard and answer the questions about your test.

## 6. Ship updates

1. Raise `versionCode` (by one) and `versionName` in `android/app/build.gradle.kts`. Play rejects a bundle whose version code was used before.
2. Build a signed bundle, either on a computer:

   ```sh
   cp timberline-upload.jks keystore.properties android/   # both are gitignored
   cd android && ./gradlew bundleRelease assembleRelease
   ```

   or on GitHub: add these repository secrets under Settings > Secrets and variables > Actions, then run the Release build workflow.

   | Secret | Value |
   |---|---|
   | TIMBERLINE_KEYSTORE_BASE64 | the .jks file encoded with `base64 -w0 timberline-upload.jks` |
   | TIMBERLINE_KEYSTORE_PASSWORD | storePassword from keystore.properties |
   | TIMBERLINE_KEY_ALIAS | upload |
   | TIMBERLINE_KEY_PASSWORD | keyPassword from keystore.properties |

3. Upload `android/app/build/outputs/bundle/release/app-release.aab` to a new release.

## Requirements this build already meets

- Target API level 36 (Android 16), which Google Play has required for new apps and updates since 31 August 2026.
- Android App Bundle format, signed with an upload key.
- 64-bit ready: the app has no native code.
- No INTERNET permission, so the Data safety form can truthfully say no data is collected or shared.
