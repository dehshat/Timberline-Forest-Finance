# Pip's language model

The model ships inside the app. Nobody downloads it, signs in or adds a key, and there is no cloud fallback. If a build has no model, or the phone has too little memory, Pip says so and offers the sums as buttons.

| | |
|---|---|
| Model | Qwen3.5 0.8B, instruction tuned, used without its thinking mode |
| Exact file | `Qwen3.5-0.8B-Q4_K_M.gguf`, Unsloth conversion, revision `6ab461498e2023f6e3c1baea90a8f0fe38ab64d0` |
| Source | https://huggingface.co/Qwen/Qwen3.5-0.8B, fetched as a public blob from Docker Hub `ai/qwen3.5` |
| Licence | Apache-2.0, stated in the model card and in the file's own metadata. It allows redistribution inside an app. |
| SHA-256 | `bd258782e35f7f458f8aced1adc053e6e92e89bc735ba3be89d38a06121dc517` |
| Size | 532,517,120 bytes |
| Quantisation | GGUF Q4_K_M (4-bit) |
| Runtime | llama.cpp as vendored in `llama_cpp_python` 0.3.38 (MIT), sha256 `0570c9736b5e2a239b651da18687238eeba7fc2369dcdfd8cbb009dc1321e23f` |
| Architectures | arm64-v8a (one library for any phone, one for chips with dot product), x86_64 for emulators |
| Memory | At least 3,500 MB in the phone. About 700 MB in use while answering. |

`tools/ai/model.json` is the record the app shows under About.

## Build with the model

```sh
tools/ai/fetch.sh                                      # model and runtime, both checked against their checksums
ANDROID_NDK_HOME=/path/to/ndk/28.2.13676358 tools/ai/native.sh
cd android
./gradlew assembleStandardDebug -Ppip=apk              # model inside the APK
./gradlew bundleStandardRelease -Ppip=pack             # model as an install-time AI pack for Google Play
```

`tools/release.sh` does all of this. Without `-Ppip` the app builds in a minute or two and has no model.

In an APK made by `tools/release.sh` the file starts on a 32-byte boundary and is read in place. Where Android or Google Play places it otherwise, `Brain.kt` makes one copy in the app's private folder, checks its checksum and uses that, which costs another 533 MB of storage.

## Measurements

On a 4-thread x86 server, not a phone:

| Measure | Result |
|---|---|
| Right tool, 37 questions used while tuning | 35 |
| Right tool, 26 questions kept back | 22 |
| Every choice right, same sets | 35 of 37, 21 of 26 |
| Same answer twice | 12 of 12 |
| Loading | 0.5 to 0.95 s |
| Reading | 270 to 307 tokens/s |
| Writing | 22 to 24 tokens/s |
| Picking a tool, median | 0.3 s |
| Peak memory | 1,285 MB with repacking, which phones with less than 7 GB leave off |

On an Android 15 emulator on a GitHub runner: first answer 36.8 s including the first copy and load, then 40 tokens in 7.3 s, 703 MB in use.

**No physical phone has been measured.** Expect a middle-range phone to be slower than the server.

Compared on the 37 tuning questions with the final two-step method: Qwen3.5 0.8B 33, Qwen3 0.6B 32, and SmolLM2 360M 14 with an earlier version of it. The 26 kept-back questions have now been seen, so use new ones for the next comparison.

```sh
c++ ...                       # tools/ai/host.cpp has the build line at its top
node tools/ai/bench.mjs       # questions in tools/ai/questions.mjs
PIP_ENGINE=/path/pip-host PIP_MODEL=/path/model.gguf node --test tests/ai/
```

## What it gets wrong

It is a very small model. In open conversation it states false things with confidence: asked about red pandas in the emulator test, it placed them in the Andes. Money answers don't depend on it, because the figures and the sentences around them come from code. The chat says "can be wrong" and each reply has a report button, which keeps the report on the phone and can share it if the person chooses.
