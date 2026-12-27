#!/usr/bin/env bash
# Kullanım: JSBSIM=/yol/jsbsim ./wasm/build.sh   (emsdk ortamı açık olmalı)
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; b="${BUILD:-$JSBSIM/build-wasm}"
emcmake cmake -S "$JSBSIM" -B "$b" -G Ninja -DCMAKE_BUILD_TYPE=Release -DBUILD_SHARED_LIBS=OFF \
  -DBUILD_DOCS=OFF -DBUILD_PYTHON_MODULE=OFF -DCMAKE_CXX_FLAGS="-fexceptions"
ninja -C "$b" libJSBSim
em++ -O2 -fexceptions -std=c++17 -I"$JSBSIM/src" "$here/bridge.cpp" "$b/src/libJSBSim.a" -lembind \
  -sMODULARIZE -sEXPORT_ES6 -sEXPORTED_RUNTIME_METHODS=FS -sFORCE_FILESYSTEM -sALLOW_MEMORY_GROWTH \
  -sENVIRONMENT=web,worker,node -o "$here/../src/jsbsim.js"
