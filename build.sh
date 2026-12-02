#!/usr/bin/env sh
set -eu

cargo build --release -p client-theme

module=target/wasm32-unknown-unknown/release/client_theme.wasm
component=client-theme.wasm

if command -v wasm-opt >/dev/null 2>&1; then
   wasm-opt -Oz \
      --enable-bulk-memory --enable-bulk-memory-opt --enable-multivalue \
      --enable-mutable-globals --enable-nontrapping-float-to-int \
      --enable-reference-types --enable-sign-ext \
      "$module" -o target/client_theme.opt.wasm
   module=target/client_theme.opt.wasm
fi

if ! command -v wasm-tools >/dev/null 2>&1; then
   cargo install wasm-tools --locked
fi

wasm-tools component new "$module" -o "$component"
printf 'built %s\n' "$component"
