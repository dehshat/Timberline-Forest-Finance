#!/usr/bin/env bash
# Builds libpip for Android into android/.pip/jniLibs. Needs the NDK (ANDROID_NDK_HOME) and tools/ai/fetch.sh runtime.
# 64-bit ARM gets two: one any phone can run, and a much faster one for processors with dot product instructions (most since 2018).
set -euo pipefail
cd "$(dirname "$0")/../.."; ndk=${ANDROID_NDK_HOME:?set ANDROID_NDK_HOME}; root=$PWD/android/.pip; src=$root/src/vendor/llama.cpp
one() { # abi, library name, extra flags
  cmake -S android/app/src/main/cpp -B "$root/build/$2-$1" -DCMAKE_TOOLCHAIN_FILE="$ndk/build/cmake/android.toolchain.cmake" -DANDROID_ABI="$1" -DANDROID_PLATFORM=android-26 -DANDROID_STL=c++_static -DCMAKE_BUILD_TYPE=Release -DLLAMA_DIR="$src" -DPIP_NAME="$2" "${@:3}" > "$root/$2-$1.log"
  cmake --build "$root/build/$2-$1" --target "$2" -j "$(nproc)" >> "$root/$2-$1.log" 2>&1 || { tail -40 "$root/$2-$1.log"; return 1; }
  mkdir -p "$root/jniLibs/$1"; cp "$root/build/$2-$1/lib$2.so" "$root/jniLibs/$1/"
}
for abi in ${ABIS:-arm64-v8a x86_64}; do
  if [ "$abi" = arm64-v8a ]; then one "$abi" pip -DGGML_CPU_ARM_ARCH=armv8-a; one "$abi" pipfast -DGGML_CPU_ARM_ARCH=armv8.2-a+dotprod+fp16; else one "$abi" pip -DGGML_SSE42=ON -DGGML_AVX=OFF -DGGML_AVX2=OFF -DGGML_FMA=OFF -DGGML_F16C=OFF -DGGML_BMI2=OFF; fi
done
ls -l "$root"/jniLibs/*/
