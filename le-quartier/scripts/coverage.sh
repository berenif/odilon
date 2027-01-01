#!/usr/bin/env bash
# Build the optional CPU geometry stage. No standard library or imports.
set -euo pipefail
source env.sh
export ZIG_GLOBAL_CACHE_DIR="$PWD/work/cache/zig"
export ZIG_LOCAL_CACHE_DIR="$PWD/work/cache/zig-local"
zigbin="${ZIG:-$PWD/.tools/zig/ziglang/zig}"
"$zigbin" cc -target wasm32-freestanding -O3 -msimd128 -flto -nostdlib -fno-stack-protector \
  -mbulk-memory -mnontrapping-fptoint -Wl,--no-entry -Wl,--export-memory -Wl,--strip-all \
  engine/coverage.c -o "$QUARTIER_ASSETS/coverage.wasm"
node --input-type=module -e 'import fs from "node:fs"
let v=fs.readFileSync(process.env.QUARTIER_ASSETS+"/coverage.wasm")
let m=new WebAssembly.Module(v)
if(WebAssembly.Module.imports(m).length)throw Error("Non-portable imports")
console.log(v.length,WebAssembly.Module.exports(m).map(x=>x.name))'
