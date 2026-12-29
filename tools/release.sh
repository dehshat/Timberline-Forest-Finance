#!/usr/bin/env bash
# Builds every file a release needs into release/, on a computer or in CI. Nothing is published.
#
#   tools/release.sh            needs JDK 21, Node 22, the Android SDK and NDK 28.2.13676358
#
# With signing keys (android/keystore.properties or the TIMBERLINE_* variables) the APK and bundles are signed for release.
# Without them the bundles stay unsigned and are named so, and only the testing APK, signed with the debug key, installs.
set -euo pipefail
cd "$(dirname "$0")/.."; root=$PWD; out=$root/release; sdk=${ANDROID_HOME:?set ANDROID_HOME}; bt=$sdk/build-tools/37.0.0
export ANDROID_NDK_HOME=${ANDROID_NDK_HOME:-$sdk/ndk/28.2.13676358}
ver=$(sed -n 's/.*versionName = "\([^"]*\)".*/\1/p' android/app/build.gradle.kts | head -1); apks=android/app/build/outputs/apk; aabs=android/app/build/outputs/bundle
rm -rf "$out"; mkdir -p "$out"

tools/ai/fetch.sh model
[ -d android/.pip/jniLibs/arm64-v8a ] && [ -d android/.pip/jniLibs/x86_64 ] || { tools/ai/fetch.sh runtime; tools/ai/native.sh; }

signed=no; { [ -f android/keystore.properties ] || [ -n "${TIMBERLINE_KEYSTORE:-}" ]; } && signed=yes
g() { (cd android && ./gradlew --no-configuration-cache "$@"); }
g assembleStandardDebug assembleStandardRelease -Ppip=apk
mkdir -p android/pip_pack/src/main/assets/pip; for f in model.gguf model.json; do ln -f android/.pip/assets/pip/$f android/pip_pack/src/main/assets/pip/$f 2>/dev/null || cp -f android/.pip/assets/pip/$f android/pip_pack/src/main/assets/pip/$f; done
g bundleStandardRelease bundleSmsRelease -Ppip=pack

# The model is read straight from the APK when it starts on a 32-byte boundary. Android's own tools only promise 4, so the APK is
# lined up again and signed again. Page alignment of the native libraries is kept at 16 KB.
finish() { # input, output, apksigner key options
  local in=$1 to=$2; shift 2
  python3 -I tools/align.py "$in" "$to.tmp" 32; "$bt/apksigner" sign --alignment-preserved true --min-sdk-version 26 "$@" --out "$to" "$to.tmp"; rm -f "$to.tmp" "$to.idsig"
  "$bt/apksigner" verify --min-sdk-version 26 "$to"; "$bt/zipalign" -c -P 16 4 "$to"; python3 -I tools/align.py --check "$to" 32
}
dk=${TIMBERLINE_DEBUG_KEYSTORE:-$HOME/.android/debug.keystore}
finish $apks/standard/debug/app-standard-debug.apk "$out/timberline-$ver-testing.apk" --ks "$dk" --ks-pass pass:android --ks-key-alias androiddebugkey
if [ $signed = yes ]; then
  prop() { sed -n "s/^$1=//p" android/keystore.properties 2>/dev/null; }
  ks=${TIMBERLINE_KEYSTORE:-android/$(prop storeFile)}; export KS_PASS=${TIMBERLINE_KEYSTORE_PASSWORD:-$(prop storePassword)} KEY_PASS=${TIMBERLINE_KEY_PASSWORD:-$(prop keyPassword)}
  finish $apks/standard/release/app-standard-release.apk "$out/timberline-$ver-release.apk" --ks "$ks" --ks-pass env:KS_PASS --key-pass env:KEY_PASS --ks-key-alias "${TIMBERLINE_KEY_ALIAS:-$(prop keyAlias)}"
else
  # The shipping code, signed with the debug key only so that it can be tested on a device.
  finish $apks/standard/release/app-standard-release-unsigned.apk "$out/timberline-$ver-release-DEBUG-KEY.apk" --ks "$dk" --ks-pass pass:android --ks-key-alias androiddebugkey
fi
tag=$([ $signed = yes ] || echo -unsigned)
cp $aabs/standardRelease/app-standard-release.aab "$out/timberline-$ver-standard$tag.aab"
cp $aabs/smsRelease/app-sms-release.aab "$out/timberline-$ver-sms-candidate$tag.aab"

# Check what was made.
tool=android/.pip/bundletool.jar; sum=$(cat tools/bundletool.sha256)
echo "$sum  $tool" | sha256sum -c --status 2>/dev/null || curl -fsSL --retry 3 -o $tool https://github.com/google/bundletool/releases/download/1.18.3/bundletool-all-1.18.3.jar
echo "$sum  $tool" | sha256sum -c
for a in "$out"/*.aab; do java -jar $tool validate --bundle="$a" >/dev/null; echo "valid bundle: $(basename "$a")"; done
# What Google Play would send to one ordinary phone, and whether the model reaches it uncompressed.
echo '{"supportedAbis":["arm64-v8a"],"supportedLocales":["en"],"screenDensity":420,"sdkVersion":35}' > android/.pip/phone.json
java -jar $tool build-apks --overwrite --bundle="$(ls "$out"/*-standard*.aab)" --output=android/.pip/phone.apks --device-spec=android/.pip/phone.json --ks="$dk" --ks-pass=pass:android --ks-key-alias=androiddebugkey --key-pass=pass:android >/dev/null
echo "download from Google Play for a 64-bit phone, bytes (smallest, largest):"; java -jar $tool get-size total --apks=android/.pip/phone.apks | tail -1
rm -rf android/.pip/phone; mkdir android/.pip/phone; unzip -q android/.pip/phone.apks -d android/.pip/phone
found=no; for a in android/.pip/phone/*/*.apk; do unzip -v "$a" | grep "model.gguf" && found=yes && unzip -v "$a" | grep "model.gguf" | grep -q Stored || true; done; rm -rf android/.pip/phone android/.pip/phone.apks
[ $found = yes ] || { echo "The bundle has no model in it." >&2; exit 1; }
perms() { "$bt/aapt2" dump permissions "$1"; }
if perms "$out/timberline-$ver-testing.apk" | grep -i sms; then echo "The standard build asks for messages." >&2; exit 1; fi
if java -jar $tool dump manifest --bundle="$(ls "$out"/*-standard*.aab)" | grep -i "permission.*SMS"; then echo "The standard bundle asks for messages." >&2; exit 1; fi
(cd "$out" && zip -q -0 "timberline-$ver-testing.zip" "timberline-$ver-testing.apk" && sha256sum ./*.apk ./*.aab ./*.zip | tee SHA256SUMS.txt)
ls -l "$out"
