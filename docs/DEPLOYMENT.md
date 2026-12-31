# Deployment — https://swk.locahost.app/

The GitHub repository `jpeckenpaugh/swk-locahost-app` publishes `main` through GitHub Pages
at the custom domain `swk.locahost.app` (see `CNAME`, `.nojekyll`).

## Production layout (Rust WASM engine)

| Root path / file | Purpose |
|---|---|
| `index.html` | Redirects to `/wukong/` (the game client). |
| `wukong/` | The original Wukong browser client (`index.html`, `js/`, `assets/` including sprites/things/objetos), `engine-shim.js`, `wukong_engine.wasm`, `motor.json`, `vocaciones.json`. |
| `shared/` | Shared protocol/i18n ES modules imported by the client (`/shared/...`). |
| `CNAME`, `.nojekyll` | Custom domain and GitHub Pages no-Jekyll marker. |

The game runs entirely client-side: `wukong/engine-shim.js` loads the `no_std` Rust engine
`wukong_engine.wasm` (zero imports), replaces `WebSocket` with an in-process protocol-v3 bridge,
and autosaves the world snapshot to `localStorage` (`wukong-rust-save-v4`). `?reset=1` clears the
saved world and `?seed=N` changes the deterministic seed.

No COOP/COEP headers, service worker, Linux VM, EROFS distro or Node server are required at play
time. The `engine/`, `data/`, `client/`, `tools/` tree in this repository remains the original
Node/Jetyum source for local Docker play and oracle tests; it is not served by GitHub Pages.

## Updating production

1. Build the Rust engine in `../lokarta-rust`:
   ```sh
   cargo build --release -p wukong-engine --target wasm32-unknown-unknown
   cp target/wasm32-unknown-unknown/release/wukong_engine.wasm ../lokarta-rust/swk-web/wukong/wukong_engine.wasm
   ```
2. Copy `../lokarta-rust/swk-web/index.html`, `wukong/`, and `shared/` to this repository root
   (or run the equivalent deploy script).
3. Commit and push `main`; GitHub Pages publishes the static root automatically.
4. Verify with a fresh browser profile at <https://swk.locahost.app/>. Root HTML is cached by the
   CDN with `max-age=600`, so allow up to ~10 minutes or purge the cache if stale content appears.

## Local test of the production root

```sh
python3 -m http.server 8015 --bind 127.0.0.1
# open http://127.0.0.1:8015/wukong/?reset=1
```
