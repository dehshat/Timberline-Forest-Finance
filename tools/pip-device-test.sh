#!/usr/bin/env bash
# Installs the app with the model inside and runs only the tests that use it.
set -u
out=app/build/outputs/apk; id=io.github.dehshat.timberline.trail.debug
apk=$(ls ../release/*-testing.apk 2>/dev/null || echo $out/standard/debug/app-standard-debug.apk); adb install -r "$apk" || exit 1
adb install -r "$(ls $out/androidTest/standard/debug/*.apk | head -1)" || exit 1
adb logcat -c
r=$(adb shell am instrument -w -r -e class io.github.dehshat.timberline.BrainTest "$id.test/androidx.test.runner.AndroidJUnitRunner")
echo "$r" | grep -E "^(OK|FAILURES|Tests run)|^INSTRUMENTATION_STATUS: (test|stack)=|Error|shortMsg" | awk '!s[$0]++'
adb logcat -d | grep -E "TimberlineTest|AndroidRuntime.*(FATAL|Exception)|libpip" | tail -20
echo "$r" | grep -q "^OK ("
