#!/usr/bin/env bash
# Opens the minified release build on whatever device adb sees, with the network off, and checks that it draws its first question
# again after a restart. Then runs the model tests in the testing build.
set -u
cd "$(dirname "$0")/.."; id=io.github.dehshat.timberline.trail; apk=$(ls release/*-release*.apk | head -1); bad=0
adb install -r "$apk" || exit 1
adb shell cmd connectivity airplane-mode enable; sleep 2; adb logcat -c
look() { # text, seconds
  for _ in $(seq "$2"); do adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb shell cat /sdcard/ui.xml 2>/dev/null | grep -q "$1" && return 0; sleep 2; done; return 1
}
for n in 1 2; do
  adb shell am force-stop $id; adb shell am start -W -n $id/io.github.dehshat.timberline.MainActivity | grep -E "Status|TotalTime|LaunchState"
  if look "looking forward to" 30; then echo "release build, airplane mode, start $n: first question on screen"; else echo "release build, start $n: NOT drawn"; bad=1; fi
done
adb shell dumpsys package $id | grep -E "versionName|versionCode" | head -2
adb logcat -d | grep -E "FATAL|AndroidRuntime.*Exception|chromium.*Uncaught" | head -20 && [ -z "$(adb logcat -d | grep FATAL)" ] || true
adb logcat -d | grep -q "FATAL EXCEPTION" && bad=1
adb shell cmd connectivity airplane-mode disable; adb uninstall $id >/dev/null
(cd android && bash ../tools/pip-device-test.sh) || bad=1
exit $bad
