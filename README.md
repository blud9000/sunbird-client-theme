# sunbird client theme

tints the whole discord client from one colour. a plugin for [sunbird](https://github.com/sunbird-tools/sunbird), adapted from equicord's clienttheme.
<img width="2551" height="1407" alt="image" src="https://github.com/user-attachments/assets/7b30376a-b3ae-41f0-9a17-3de6f02e9714" />
<img width="2559" height="1412" alt="image" src="https://github.com/user-attachments/assets/da5d4f39-cd8d-4d2e-a48e-156f01536085" />


> [!WARNING]
> this plugin works only on **desktop**

## install

rust/wasm version, built from `plugins/client-theme`:

```
https://raw.githubusercontent.com/blud9000/sunbird-client-theme/main/client-theme.wasm
```

legacy javascript version, kept for older installs and as a fallback:

```
https://raw.githubusercontent.com/blud9000/sunbird-client-theme/main/client-theme.js
```

## settings

- **client colour** hex colour for the background. defaults to `#141219`.
- **mode** match colour, dark, or light.
- **accent colour** hex colour for buttons and links. defaults to `#cbb7ff`.
- **corner rounding** scales discord's corner radius. defaults to `1`.

## build

the rust plugin lives in `src/lib.rs` at the repo root.

```sh
rustup target add wasm32-unknown-unknown
./build.sh
```

writes `client-theme.wasm` to the repo root. `wasm-tools` is installed automatically if it is not already on `PATH`.
