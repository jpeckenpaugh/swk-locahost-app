# Wukong Isle

**Wukong Isle** is a small, original, single-player island world that runs in the browser. You play
as **Sun Wukong**, a monkey, who wakes at a stone temple clearing on an island surrounded by water.
There are paths to the shore, a grove, ancient ruins, pickups (peaches, bananas and jade coins),
trees, flowers and rocks — all drawn with original art created for this project.

The game is built on the **Jetyum** engine (a Node.js game server, a browser client and its map /
sprite tooling). Wukong Isle contains no upstream artwork, maps, monsters, NPCs or story content:
only the engine code and tools are reused. The engine is distributed under the Apache-2.0 / MPL-2.0
licences recorded in this repository (`LICENSE` and the engine's package metadata).

**Play online:** <https://swk.locahost.app/> — the public GitHub Pages demo boots a Linux VM
and the Wukong Isle server entirely inside the browser tab via
[unkernel](https://unkernel.dev/). No Docker or remote server is needed there. See
[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for how the root static bundle (`app.js`, `vendor/`,
`distros/`, `coi-serviceworker.js`) is built and refreshed.

**Play locally:** use the Docker instructions below.

---

## Documentation

- [`AGENTS.md`](AGENTS.md) — working guide for future agents: commands, guardrails, workflows, handoff checklist.
- [`docs/STATUS.md`](docs/STATUS.md) — what has been built, design decisions, engine patches, verification, caveats.
- [`docs/ARTE-HD.md`](docs/ARTE-HD.md), [`docs/SPRITES.md`](docs/SPRITES.md), [`docs/MAPAS.md`](docs/MAPAS.md) — engine format references for HD art, sprites and maps.

## Run with Docker

Requirements: Docker with the Compose plugin. No Node.js installation is needed on the host.

```sh
docker compose up -d --build
```

Then open:

**http://localhost:8000/wukong/**

The page logs **Sun Wukong** in automatically — there is no account form or character creation to
fill in. The game server listens on WebSocket port `8081`; the web client is served on port `8000`.
Both ports are bound to `127.0.0.1` because the world is local and single-player.

On startup the container runs the idempotent seeder (`tools/seed-wukong.mjs`): it creates the
account `wukong`, the character `Sun Wukong` (vocation `Monkey`, lookType `500`) at the temple and
equips his traveler's backpack (`40201`) if they are missing. The SQLite database is kept in
`data/wukong.db` on the host.

### File ownership (uid/gid)

The container runs as uid/gid `1000:1000` by default so files written to `./data` stay usable by
the host user. This checkout ships a `.env` that pins `WUKONG_UID=501` / `WUKONG_GID=20` for this
host, so `docker compose up -d --build` works as shown. On another machine, override them:

```sh
WUKONG_UID=$(id -u) WUKONG_GID=$(id -g) docker compose up -d --build
```

### Stop

```sh
docker compose down
```

---

## Controls

- **Arrow keys / W A S D** — walk (hold two directions to walk diagonally).
- **Left click** on the map — walk to that tile; on a creature, attack it.
- **Right click** on something — use it, pick it up, open a container, or attack a creature.
  Right-click yourself to open your character sheet.
- **Both mouse buttons** — look at a tile or object.
- **Enter** — focus the chat bar; type to talk, cast a spell or enter a command.
- **Ctrl + right click** — context menu on objects.

There are no hostile monsters on the island: it is a quiet place to explore, collect fruit and
jade coins, and watch the water.

---

## Project layout

| Path | Purpose |
|---|---|
| `config.js` | World settings: ports, map `island`, currency `40204`, starter look `500`, single-player mode. |
| `data/XML/` | Vocations (`None`, `Monkey`), outfit `500` (Sun Wukong), mounts (none), groups. |
| `data/items/items.xml` | Original item definitions (ids `40001`–`40204`). |
| `data/world/island.map.json` | Generated 96×96 island map (`jetyum-map` v1): central monkey village and four themed regions. |
| `data/arte-hd/` | Original art sources and manifest for the island. |
| `client/jetyum/` | Browser client shell (served at `/wukong/`), with Wukong branding and single-player auto-login. |
| `engine/` | Jetyum engine (minimal Wukong patches: configurable currency and `/wukong/` web mount). |
| `tools/generar-isla.mjs` | Deterministic island generator. |
| `tools/seed-wukong.mjs` | Idempotent database seeder for Sun Wukong. |
| `tools/test-wukong.mjs` | End-to-end validation of config, definitions, map and assets. |
| `tools/generar-arte-wukong.mjs` | Generates the original Wukong art sheets. |
| `tools/arte-hd.mjs`, `tools/generar-banderas.mjs` | Existing Jetyum importers that turn the art sheets into game assets. |

---

## Regenerate the island or the art

The island map is deterministic: running the generator again produces the same map.

```sh
# Regenerate data/world/island.map.json
docker compose run --rm wukong node tools/generar-isla.mjs
# (equivalently, inside a running container: docker compose exec wukong node tools/generar-isla.mjs)
```

Regenerate the original art and import it into the client assets / `items.xml`:

```sh
docker compose run --rm wukong sh -c "node tools/generar-arte-wukong.mjs && node tools/arte-hd.mjs importar && node tools/generar-banderas.mjs"
```

With the project mounted and a temporary Node container (no npm install on the host):

```sh
docker run --rm -v "$PWD":/app -w /app node:26-alpine node tools/generar-isla.mjs
```

The npm scripts mirror these commands: `npm run mundo:isla`, `npm run arte:generar`,
`npm run arte:importar`, `npm run banderas:generar`, `npm run seed`, `npm run start`, and
`npm run test:isla`.

---

## Test

```sh
docker compose run --rm wukong node tools/test-wukong.mjs
```

Or, without building the image and using a temporary dependency volume:

```sh
docker run --rm -v "$PWD":/app --mount type=tmpfs,destination=/app/node_modules -w /app node:26-alpine \
  sh -c "npm ci --omit=dev --silent && node tools/test-wukong.mjs"
```

The test checks the configuration contract, the XML definitions (`Monkey`, outfit `500`, empty
mounts/NPCs), the item range and contract ids, `things.json` graphics, the map's water border,
walkability and connectivity from the temple, reachable pickups/waypoints, the absence of legacy
ids, and that `tools/seed-wukong.mjs` is idempotent and repairs the backpack. It prints `PASS` /
`FAIL` per check and exits non-zero on failure.
