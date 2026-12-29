#!/usr/bin/env bash
# Fetches the language model and the runtime source into android/.pip, and checks both against known checksums.
# Nothing here needs an account. Usage: tools/ai/fetch.sh [model|runtime|all]
set -euo pipefail
cd "$(dirname "$0")/../.."; what=${1:-all}; dir=android/.pip; mkdir -p "$dir/assets/pip" "$dir/src"
ok() { [ -f "$2" ] && echo "$1  $2" | sha256sum -c --status; }
if [ "$what" != runtime ]; then
  sum=$(python3 -Ic 'import json,sys;print(json.load(open(sys.argv[1]))["sha256"])' tools/ai/model.json); out=$dir/assets/pip/model.gguf
  if ! ok "$sum" "$out"; then
    token=$(curl -fsS "https://auth.docker.io/token?service=registry.docker.io&scope=repository:ai/qwen3.5:pull" | python3 -Ic 'import json,sys;print(json.load(sys.stdin)["token"])')
    curl -fsSL --retry 3 -H "Authorization: Bearer $token" "https://registry-1.docker.io/v2/ai/qwen3.5/blobs/sha256:$sum" -o "$out.part"
    ok "$sum" "$out.part" || { echo "The model doesn't match its checksum." >&2; rm -f "$out.part"; exit 1; }; mv "$out.part" "$out"
  fi
  cp tools/ai/model.json "$dir/assets/pip/model.json"; echo "model ready"
fi
if [ "$what" != model ]; then
  sum=0570c9736b5e2a239b651da18687238eeba7fc2369dcdfd8cbb009dc1321e23f; tar=$dir/runtime.tar.gz
  ok "$sum" "$tar" || curl -fsSL --retry 3 -o "$tar" https://files.pythonhosted.org/packages/6c/50/e3eba8a25c3927659da15d80bdc3f5ce8692f4f7cda16eeabde5185e1164/llama_cpp_python-0.3.38.tar.gz
  ok "$sum" "$tar" || { echo "The runtime doesn't match its checksum." >&2; exit 1; }
  [ -f "$dir/src/vendor/llama.cpp/CMakeLists.txt" ] || tar -xzf "$tar" -C "$dir/src" --strip-components=1; echo "runtime ready"
fi
