#!/usr/bin/env bash
# Runs the Android tests on whatever device adb sees, and keeps the screens they took.
set -u
./gradlew installStandardDebug installStandardDebugAndroidTest installSmsDebug installSmsDebugAndroidTest -q || exit 1
id=io.github.dehshat.timberline.trail.debug; bad=0; mkdir -p screens
for f in standard sms; do
  ./gradlew -q "install${f^}Debug" "install${f^}DebugAndroidTest" || exit 1
  adb logcat -c
  out=$(adb shell am instrument -w -r "$id.test/androidx.test.runner.AndroidJUnitRunner")
  echo "== $f"; echo "$out" | grep -E "^(OK|FAILURES|Tests run)|^INSTRUMENTATION_STATUS: (test|stack)=|Error|shortMsg" | awk '!s[$0]++'
  echo "$out" | grep -q "^OK (" || bad=1
  adb logcat -d | grep -E "TimberlineTest|AndroidRuntime|chromium.*(ERROR|Uncaught)" | tail -40
  for s in first world; do adb pull -q "/sdcard/Android/data/$id/files/$s.jpg" "screens/$f-$s.jpg" 2>/dev/null; done
done
ls -l screens
exit $bad
