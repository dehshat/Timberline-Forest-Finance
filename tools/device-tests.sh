#!/usr/bin/env bash
# Runs the Android tests on whatever device adb sees, and keeps the screens they took.
set -u
./gradlew installStandardDebug installStandardDebugAndroidTest installSmsDebug installSmsDebugAndroidTest -q || exit 1
id=io.github.dehshat.timberline.trail.debug; bad=0; mkdir -p screens
for f in standard sms; do
  ./gradlew -q "install${f^}Debug" "install${f^}DebugAndroidTest" || exit 1
  adb shell pm clear "$id" >/dev/null   # both builds share an id, so the second must not inherit the first one's settings
  adb logcat -c
  out=$(adb shell am instrument -w -r "$id.test/androidx.test.runner.AndroidJUnitRunner")
  echo "== $f"; echo "$out" | grep -E "^(OK|FAILURES|Tests run)|^INSTRUMENTATION_STATUS: (test|stack)=|Error|shortMsg" | awk '!s[$0]++'
  echo "$out" | grep -q "^OK (" || bad=1
  adb logcat -d | grep -E "TimberlineTest|AndroidRuntime|chromium.*(ERROR|Uncaught)" | tail -40
  for s in first world small-first small-world; do adb pull -q "/sdcard/Android/data/$id/files/$s.jpg" "screens/$f-$s.jpg" 2>/dev/null; done
done
ls -l screens
# A small copy in the log, for looking at a run without downloading it.
for f in screens/standard-small-*.jpg; do [ -f "$f" ] && echo "IMG $(basename "$f") $(base64 -w0 "$f")"; done
exit $bad
