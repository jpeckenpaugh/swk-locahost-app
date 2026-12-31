# Deployment — public demo at https://swk.locahost.app/

The GitHub repository `jpeckenpaugh/swk-locahost-app` publishes `main` through GitHub Pages at
the custom domain `swk.locahost.app` (see `CNAME`). Because GitHub Pages is static hosting, the
public demo uses the same in-browser VM approach as `../locahost-app`:

| Root path / file | Purpose |
|---|---|
| `index.html`, `app.js` | Landing/loading UI and unkernel boot + relay logic (Wukong branding/paths). |
| `vm-sw.js`, `vm-ws.js`, `wsrelay.js` | Guest preview HTTP/WebSocket relays (vendored unkernel MIT helpers, unchanged from locahost-app). |
| `coi-serviceworker.js` | Adds COOP/COEP headers via a service worker when the static host cannot set them (GitHub Pages). Skipped automatically if the host already sends the headers. |
| `vendor/unkernel/` | unkernel SDK (`web.mjs`, `core.mjs`, `unkernel.wasm`) vendored from locahost-app. |
| `distros/wukong-<sha16>.erofs.zip` + `manifest.json` | EROFS disk image containing Alpine + Node + the Wukong app at `/home/user/lokarta`. `manifest.json` names the current image. |
| `CNAME`, `.nojekyll` | GitHub Pages domain and bypass-Jekyll marker. |

The guest container's rootfs is read-only; unkernel overlays a writable data disk per browser
profile in IndexedDB (`kwdisk:wukong-data-v1`), so saves stay local and clearing site data resets
the public world. The guest start command in `app.js` runs:

```sh
cd /home/user/lokarta
mkdir -p saves
WUKONG_DB=saves/wukong.db node tools/seed-wukong.mjs >> /tmp/wukong.log 2>&1
nohup node engine/serve.js --config local.js >> /tmp/wukong.log 2>&1 &
```

`local.js` (inside the image) is a small wrapper around `config.js` that enables
`localPlayerMode`, points SQLite at `saves/wukong.db` (tmpfs live DB + snapshot), and keeps the
same web/engine ports (8000/8081). The wrapper iframe loads `/vm/<vmId>/8000/wukong/` and the
page relays WebSocket 8081 back into the guest.

## Rebuilding the public distro after game changes

The public site serves the **prebuilt distro image**, not the source tree live. After changing
engine/content/art you must rebuild `distros/wukong-*.erofs.zip` and commit it (plus the updated
`manifest.json`) with your changes.

The distro is a raw EROFS image (1024-byte boot padding; extension is `.erofs.zip` by convention,
not an actual ZIP). It can be rebuilt from the existing image as the rootfs base (Node + Alpine +
the previous `node_modules` are reused) with Docker:

```sh
cd ~/git/wukong
BASE=$(ls distros/wukong-*.erofs.zip | head -1)   # or ../locahost-app/distros/lokarta-*.erofs.zip
TMP=$(mktemp -d)
mkdir -p "$TMP/app"
for p in config.js engine shared client data tools editor package.json package-lock.json; do cp -a "$p" "$TMP/app/"; done
rm -f "$TMP/app/data/"*.db*
cat > "$TMP/app/local.js" <<'EOF'
'use strict';
const config = require('./config');
module.exports = {
    ...config,
    localPlayerMode: true,
    localWebPort: Number(process.env.WEB_PORT || 8000),
    databaseFile: 'saves/wukong.db',
    databaseTmpfs: process.env.DB_TMPFS !== '0',
    databaseTmpfsDir: process.env.DB_TMPFS_DIR || '/dev/shm/wukong',
    databaseSnapshotIntervalMs: Number(process.env.DB_SNAPSHOT_MS ?? 60000),
    enginePort: Number(process.env.GAME_PORT || config.enginePort),
    tickIntervalMs: Number(process.env.TICK_MS || config.tickIntervalMs),
    sessionAutomationIntervalMs: Number(process.env.SESSION_AUTO_MS ?? 500),
    viewUpdateIntervalMs: Number(process.env.VIEW_UPDATE_MS ?? 500),
    sessionAutomationSplit: Number(process.env.SESSION_AUTO_SPLIT ?? 2)
};
EOF
mkdir -p "$TMP/app/saves"
docker run --rm --platform linux/amd64 \
  -v "$TMP/app":/work/app:ro \
  -v "$PWD/$BASE":/work/base.erofs:ro \
  -v "$TMP":/out \
  alpine:3.24 sh -c '
set -e
apk add --no-cache erofs-utils >/dev/null
mkdir -p /rootfs
fsck.erofs --extract=/rootfs /work/base.erofs >/dev/null
cp -a /rootfs/home/user/lokarta/node_modules /tmp/old_node_modules
rm -rf /rootfs/home/user/lokarta
cp -a /work/app /rootfs/home/user/lokarta
cp -a /tmp/old_node_modules /rootfs/home/user/lokarta/node_modules
echo "Welcome to Wukong Isle (in-browser). The server lives in /home/user/lokarta." > /rootfs/home/user/README
chown -R 1000:1000 /rootfs/home/user
chmod 700 /rootfs/home/user
mkfs.erofs -L kwroot -zlz4hc,level=12 -C131072 /out/wukong.erofs /rootfs >/dev/null
'
HASH=$(shasum -a 256 "$TMP/wukong.erofs" | cut -c1-16)
rm -f distros/wukong-*.erofs.zip
cp "$TMP/wukong.erofs" "distros/wukong-$HASH.erofs.zip"
printf '{"distro":"wukong-%s.erofs.zip"}\n' "$HASH" > distros/manifest.json
rm -rf "$TMP"
```

Then commit/push the updated root static bundle plus source. Locally you can smoke-test the exact
static bundle with any Range-capable static server (no COOP/COEP headers needed thanks to
`coi-serviceworker.js`), e.g. open `http://localhost:8091/` with a small Range server; the first
load may reload once while the COI service worker activates, then the VM boots in ~20–60 s and
shows the game inside `/vm/<id>/8000/wukong/`.

## Cloudflare notes

`locahost.app` sits behind a Cloudflare Worker (`../locahost-app/cloudflare/headers`) that adds
COOP/COEP and handles Range/ETag. `swk.locahost.app` currently serves GitHub Pages directly; the
COI service worker handles cross-origin isolation there. If a Worker is later attached to
`swk.locahost.app` with the same headers, the page detects `crossOriginIsolated` immediately and
skips the COI reload; no code change is needed. Range requests for `distros/*.erofs.zip` must
remain supported (GitHub Pages/CDN does this; the wrapper requires HTTP 206).
