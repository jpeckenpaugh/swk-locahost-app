# Wukong Isle — build status and decisions

> Current state as of 2026-12-31. This file records what exists, why it exists, and the
> non-obvious choices behind it. For day-to-day commands and agent rules, read `AGENTS.md` first.

## What this project is

**Wukong Isle** is a small, original, single-player browser world built on the **Jetyum engine**.
One character — **Sun Wukong**, a monkey — wakes in a village plaza on a 96×96 island surrounded
by water. The island has four themed quarters around the central monkey village: a northern beach,
dangerous southern wilds, eastern meadow and western woods. It includes original NPCs, passive and
hostile creatures, pickups (peaches, bananas, jade coins) and a full starting equipment loadout for
Sun Wukong.

The repository was created fresh from a copy of the Jetyum engine and client shell. **No upstream
game content is included**: no Jetyum/Lokarta maps, items, sprites, monsters, NPCs, dialogue,
quests or story. All artwork and world content were authored specifically for Wukong Isle.

## Repository history

| Commit | What it contains |
|---|---|
| `1b1cab5` | Base copy of the Jetyum engine, client shell, shared protocol/i18n modules, and the minimal PNG/asset-store helpers needed by the HD art importer. Old content and assets were deliberately left out. |
| `bccd6d0` | Wukong runtime and content: config, original island generator and map, `Monkey` vocation, outfit `500`, seeder, auto-login single-player UX, Docker setup, README, `test-wukong.mjs`. |
| `c27c153` | Original procedural art pack (tiles, props, pickups, Wukong sprite sheet, favicon) and fresh client asset store; i18n import cleanup; single-player party-bar polish. |
| `ff91fab` | Redrew Wukong from ~100 px flat/front-facing art to a **68 px body in 3/4 overhead oblique style**; added `nameLift: 24` so the nameplate clears his head. |

## Vertical island (multi-floor)

The map now uses floors **z5–z10** of the 16 available (z7 surface, z6/z5 elevated, z8–z10
underground):
- **z6 Wukong Village** elevated central plateau (temple/spawn `[48,48,6]`, NPCs, huts, campfire,
  notice board, protection zone); **z7 cliff base** under it with 4 cardinal stone-stair links.
- **z6 Lion Savanna** (west, lions) + **z5 Lion Peak** (summit with jade pickups), linked by stairs.
- **z5 Canopy Walk** over the village: 3 plank platforms + rope bridges, reached via climbing-vine
  pairs from z6; hidden from z6/z7 view so it doesn't cover the village.
- **z8–z10 Bear Caves** (west): carved cave floors surrounded by default cave rock, bear spawns
  (2/1/1), glowing mushrooms, treasure jade on z10, stone-step links z7→z8→z9→z10.
- **z8–z9 Tide Grotto / Sunken Reef** (north, under beach): seabed sand/tide moss, coral spires,
  crabs (2/2), entered via tidal pool from north beach, stone steps z8↔z9.
- New traversal items: `40115 stone steps`, `40116 climbing vine`, `40117 tidal pool`; map items
  carry `teleportDestination`. Tile attributes now include `40114 cliff outcrop`, `40118 glowing
  mushroom`, `40119 coral spire`. New grounds `40010`–`40016` (cave floor/rock, seabed sand, tide
  moss, canopy planks, rope bridge, cliff rock). 50 items, 1138 sprites, 34 pickups, 36 monsters.
- New scripts: `data/scripts/movements/floorchange.js` (stepin for 40115/40116/40117),
  `data/scripts/actions/climb.js` (use vine). Region labels are z-aware (16 regions, codes 1–16).
  Client `firstVisibleFloor` treats open-air z6/z5 as visible from below but hides canopy (z5)
  from z6/z7 and keeps cave ceilings; renderer adds subtle underground ambient tint for z8+.
- Config: `viewFloorsAbove: 2` (so canopy z5 can see ground z7).

## Day 1–5 gameplay pass (local demo)

- **Consumables:** `data/scripts/actions/consumables.js` — peach heals 35 HP, banana restores 20 HP +
  10 mana, magic gourd sips 40 HP with a 60s cooldown. All have item descriptions.
- **Readable signs:** `data/scripts/actions/signpost.js` reads `attributes.text` on the 10 map
  signposts/notice board.
- **Quest “The Tide Pearl”:** `data/scripts/quests/tide_pearl.js` + `data/scripts/events/tide_pearl.js`
  + `data/quests/tide.js` helper. Flow: meet Elder Tamarin, Keeper Mango and Pip in the village →
  cull 3 snakes, 2 scorpions and 1 spider in the southern wilds → defeat a naga/crab on the north
  beach to recover `40309 tide pearl` → return to Elder Tamarin for `40310 sunforged circlet`
  (head, armor 5) + 15 jade coins. NPC greetings and quest keywords are state-aware.
- **Region announcements:** `data/scripts/globalevents/regions.js` announces Wukong Village, North
  Beach, Southern Wilds, East Meadow, West Woods and Island Paths on entry.
- **Loot/corpse UX:** `40205 beast remains` is now a container (`containerSize: 8`) so right-clicking
  a corpse opens its loot (jade coins).
- **Art/world pass:** new grounds `40007 jungle moss` (south), `40008 savanna grass` (east),
  `40009 amber woodland` (west); village huts `40108`, campfire `40109`; landmarks `40110 naga
  shrine` (north), `40111 webbed nest` (south), `40112 great beast den` (west), `40113 pasture
  arch` (east); all 10 signposts have original text. Total items: **37** (two sprite sheets, 1029
  sprites). The map generator now uses regional grounds, 2 designated village huts, campfire,
  notice board and landmarks while keeping connectivity and path rules.
- **Client UX:** `objetos.json` now carries `descripcion` and `valores`; inventory/container items
  get hover tooltips with stats and descriptions; a live quest tracker HUD (top-right) is driven
  by periodic `QUEST_LOG` refresh and the journal window is still available. Local Docker demo
  tested in browser with no console errors.

## Current map and content

- **Map:** `data/world/island.map.json`, generated by `tools/generar-isla.mjs` (deterministic).
  - **96×96** (4× the original 48×48), 16 floors, playable floor 7, center `(48,48)`.
  - 4,065 explicit tiles; 3,827 connected walkable tiles; water margin well over 4 tiles on
    every border.
  - Waypoints: `temple` `[48,48,7]`, `northBeach`, `southWilds`, `eastMeadow`, `westWoods`,
    `grove`, `ruins`.
  - Town 1 `Wukong Isle`, temple `[48,48,7]`; 441-tile protection zone around the village
    (Chebyshev radius 10), circular stone plaza and four main dirt paths.
  - 7 NPC placements / 3 unique monkey NPCs: `Elder Tamarin` (look 501), `Keeper Mango` (502),
    `Pip` (503), all on the village plaza inside the protection zone.
  - 9 spawn areas / 36 monsters (radius 2):
    - North beach: `Naga` ×4, `Crab` ×4.
    - South wilds: `Snake` ×4, `Scorpion` ×4, `Spider` ×4.
    - East meadow: `Pig` ×4, `Bull` ×4 (friendly, passive).
    - West woods: `Lion` ×4, `Bear` ×4 (friendly, passive).
  - Pickups: 28 total — 10 peaches, 10 bananas, 8 jade coins; all reachable.
  - Props: 105 palms, 52 banana trees, 31 flowering bushes, 30 boulders, 128 wildflower clusters,
    12 ancient pillars, 8 signposts. No props blocking paths/village/spawns/NPCs/pickups.
  - No houses yet.
- **Character:** account `wukong` / password `wukong`, character `Sun Wukong`, level 1, sex male,
  vocation `Monkey`, lookType `500`, position at the `temple` waypoint. Seed equips backpack
  `40201` plus all 8 equipment pieces: `head`=40301 golden fillet, `body`=40302 golden chain
  vest, `legs`=40303 tiger-skin kilt, `feet`=40304 cloud-walking boots, `necklace`=40305 jade
  prayer beads, `hand`=40306 ruyi staff, `shield`=40307 magic gourd, `ammo`=40308 river pebbles
  (count 100). Seeded idempotently by `tools/seed-wukong.mjs`; repairs missing/wrong gear on
  existing saves.
- **NPCs:** `data/npc/npcs.xml` + dialogue modules in `data/npc/village/` (`elder-tamarin.js`,
  `keeper-mango.js`, `pip.js`). Original English dialogue covers greetings/farewell, village,
  regions/quarters, monsters, Wukong's gear/staff/gourd/pebbles, peaches/bananas/jade coins.
  Dialogue uses `player.getName()` (the scripting wrapper does not expose a `.name` property).
- **Monsters** (`data/monsters/isle/`):
  - Hostile: Snake (HP 24), Scorpion (32), Spider (20), Naga (50), Crab (36); flags
    `hostile/attackable/summonable/pushable: true`, melee attacks, jade-coin loot, `corpse: 40205`.
  - Friendly: Pig (HP 40), Bull (80), Lion (90), Bear (100); flags `hostile:false`,
    `attackable:false`, `attacks: []`, `loot: []`; passive-aware AI lets them wander near spawn
    and ignores players; players cannot attack them.
  - All nine point at corpse `40205` (`beast remains`), and config fallbacks also use `40205`.
- **Items** (`data/items/items.xml`, generated into the `ARTE-HD` marker block; 26 items):

  | IDs | Role |
  |---|---|
  | `40001`–`40006` | Grounds: deep water (animated, blocking), sand, island grass, flowering grass, dirt path, temple stone |
  | `40101`–`40107` | Props: palm tree, banana tree, flowering bush, mossy boulder, wildflowers (decor only), ancient stone pillar, weathered signpost |
  | `40201`–`40204` | Pickups/container: traveler's backpack, peach, banana, jade coin (currency; replaces inherited currency IDs) |
  | `40205` | `beast remains` — generic non-pickupable corpse marker for creatures |
  | `40301`–`40308` | Wukong gear: golden fillet (head, armor 2), golden chain vest (body, armor 6), tiger-skin kilt (legs, armor 3), cloud-walking boots (feet, armor 2), jade prayer beads (necklace, armor 1), ruyi staff (hand, attack 20, defense 10, club), magic gourd (shield, defense 10), river pebbles (ammo, stackable, attack 3) |

- **Outfits** (`data/XML/outfits.js`, 13 total, all with HD sheets): `500 Sun Wukong` (player),
  `501 Elder Monkey`, `502 Village Monkey`, `503 Scout Monkey` (NPCs), `510 Snake`,
  `511 Scorpion`, `512 Spider`, `513 Naga`, `514 Crab`, `515 Pig`, `516 Bull`, `517 Lion`,
  `518 Bear` (creatures).
- **Art** (`data/arte-hd/`):
  - Source of truth is `tools/generar-arte-wukong.mjs` plus modules in `tools/arte-wukong/`.
  - Sheets: `suelos.png` (384×192, 64 px cells), `objetos.png` (512×256, 128 px cells),
    `inventario.png` (256×256, 4×4 cells of 64 px), 13 character sheets under
    `personajes/*.png` (each 384×512; 3 frames × 4 directions of 128 px cells), plus
    `client/jetyum/assets/favicon.png`.
  - All drawing is deterministic procedural pixel art using a closed 48-color palette and hard
    alpha only. No pixel from any external or upstream image is read, scaled, or traced.
  - Wukong sheet measurements: feet baseline y=112, crown top y≈42–44, **body height ≈68 px**
    (1.05 tiles of 64 px), full silhouette with staff ≈89 px, shoulders ≈37–39 px wide. Drawn
    with 3/4 overhead oblique perspective. NPC monkeys share the same body scale; creatures range
    from small snakes/scorpions/spiders/crabs to an ~80 px naga and 65–72 px quadrupeds.
  - `nameLift` flags keep every nameplate above its creature (24 for monkeys, 26 naga, 20–22 for
    bull/lion/bear, 6–12 for small creatures).
  - `things.json` contains 26 items and 13 outfits, backed by one 1024×1024 sprite sheet with 942
    sprites. `objetos.json` is regenerated from `items.xml`.

## Runtime and single-player UX

- Served at `http://localhost:8000/wukong/` (WebSocket `127.0.0.1:8081`), bound to localhost.
- `localPlayerMode: true` and a single seeded character: the picker auto-plays Sun Wukong on first
  load. After an explicit logout the picker lists him again.
- The picker hides "Create Player" and the split-screen link; the party bar hides its Add
  player / Regroup / three-dot controls when only one character is present.
- If another tab is already playing Sun Wukong, a new tab shows him as `Playing` (disabled)
  until the first tab closes. This is the engine's single-active-session rule.
- Docker image runs `node tools/seed-wukong.mjs` then `node engine/serve.js` on start. Only
  `./data` is bind-mounted; the SQLite database lives at `data/wukong.db` (ignored by Git).
- 3 NPC dialogue modules (`data/npc/village/*.js`) and 9 monster definitions (`data/monsters/isle/*.js`)
  load as content (12 modules total). No spells, quests, item-use/eating scripts or combat abilities
  beyond basic melee exist yet; `attributes` are disabled. The engine handles movement, inventory,
  containers, combat, friendly/passive targeting, chat channels and pickup rules.

## Engine deviations from upstream Jetyum

The engine is reused nearly verbatim. These are the deliberate patches; keep them small and
update this list if more are made:

1. `engine/core/config.js` — default `serverName` is `Wukong Isle`.
2. `engine/core/engine.js` — reads optional `moneyItemId` / `coinTypes` from config into the world
   (so no inherited currency item IDs are needed); avoids an "npcs.xml missing" warning when the
   file exists but is empty.
3. `engine/net/session.js` — wraps the optional `data/scripts/actions/comida.js` require in
   try/catch so a datapack with no scripts can boot.
4. `engine/net/web.js` — serves the client under `/wukong/` (instead of `/jetyum/`), redirects
   `/` there, serves `/wukong/motor.json` and `/wukong/vocaciones.json`, and serves our
   `assets/favicon.png` with a graceful 204 fallback.
5. `engine/serve.js` — log/help URLs point to `/wukong/`.
6. `shared/js/assets.mjs` — added the client flag `nameLift` (number) to the flag catalogue.
   The renderer already consumed `thing.flags.nameLift`; validation now accepts it too.
7. `tools/arte-hd.mjs` — `importar` merges optional `flags` from a `personajes[]` manifest entry
   into the imported outfit thing (used for `nameLift: 24` on Sun Wukong).
8. `shared/i18n/juego.mjs` and `shared/i18n/herramientas.mjs` — removed imports/registration of
   the deleted old content dictionaries (`en/contenido.mjs`, `en/continente.mjs`). Those files
   were intentionally not copied into the clean repo; leaving the imports caused a 404 and
   prevented the client module graph from loading at all.
9. Client shell (`client/jetyum/**`) — rebranding, `/wukong/` URLs, Wukong copy, single-player
   auto-login in `js/local-picker.js`, solo party-bar CSS/class in `js/local-party.js` and
   `local-picker.css`, and neutral chat placeholder/hints in `index.html` and `js/main.js`.
   The `client/jetyum/` directory name and `jetyum-*` storage keys remain internal identifiers.
10. `engine/world/ai.js` — passive-friendly support: non-hostile monsters
    (`monsterType.flags.hostile !== true`) never target/attack players and instead wander gently
    near their spawn; hostile AI path is unchanged.
11. `engine/world/reglas.js` — `combatBlocked` blocks attacks on monsters with
    `flags.attackable === false` as `friendly`.
12. `engine/world/combat.js` — `_isFriendlyAttack` additionally protects `attackable:false`
    monsters on any damage path that bypasses `canAttack`.

## Verification already performed

- `docker compose exec wukong node tools/test-wukong.mjs` → **30 PASS / 0 FAIL**.
  Covers config contract, definitions, 37 items/asset coherence, 13 outfits + `nameLift`, 3 NPCs and
  dialogue modules, 9 monster definitions (hostile/friendly flags), 96×96 map load/validation with
  real monster/NPC types, water border and margin, village/temple safety, connectivity, waypoints,
  NPC placement, spawn species per region, pickup counts/reachability, village structures/landmarks
  and sign text, prop rules, legacy-ID absence, and seeder idempotence/equipment repair.
- `docker compose exec wukong node tools/verify-wukong-content.mjs` → **20 PASS / 0 FAIL**.
  Covers config, outfits, NPC XML/dialogue topic coverage, all monster modules/stats/flags,
  friendly combat blocking, passive wander/leash AI, hostile targeting, seed repair of old saves,
  consumables, signposts, The Tide Pearl quest definition/flow/rewards, regions and NPC quest
  greetings.
- Browser smoke tests: page loads at `/wukong/`, auto-login works, movement works, no console
  errors, central village screenshot with all 3 monkey NPCs and full gear icons verified; NPC
  greeting after the `player.getName()` fix shows `Sun Wukong` correctly; maps/creatures confirmed
  loading (36 spawns live, 3 NPCs placed).
- Regeneration determinism: island and art generator re-runs produce byte-identical outputs, and
  re-running the importer leaves `things.json`, `items.xml`, `index.json` and `objetos.json`
  unchanged.

## Known caveats

- The engine logs one harmless warning at boot: `mapa: en la planta 0 no hay ninguna celda
  transitable`. The world lives on floor 7; do not "fix" it by adding floor-0 tiles.
- `.env` pins `WUKONG_UID=501` / `WUKONG_GID=20` for this host so the container can write
  `./data`. On a machine with a different UID/GID, override them (see README).
- Node is not installed on this host; run Node commands through Docker.
- `tools/test-wukong.mjs` asserts the current seed/ID contract tightly (e.g. config values,
  map dimensions, waypoint names, item IDs 40001–40308, outfits 500/501–503/510–518, monster
  names, seed loadout). When intentionally changing the design contract, update both tests in the
  same commit.
- `client/jetyum/assets/**`, `data/items/items.xml`, and `data/world/island.map.json` are
  generated/machine-maintained. Edit their generators, not the outputs by hand.
- NPC dialogue receives a scripting wrapper: use `player.getName()` (not `player.name`, which is
  undefined on the wrapper). Verified after fixing all three village modules.

## Possible next steps

Keep any additions original and in the `40xxx` item / `5xx` lookType namespace:

- Add a short island quest or gift/dialogue hooks using Jetyum's `data/scripts` modules.
- Add simple item-use scripts (eat peach/banana) and maybe a campfire/rest spot.
- Add more regions/landmarks or village huts while keeping the connectivity/water tests green.
- Add original spells/abilities or ranged ammo behavior (river pebbles currently occupy the ammo
  slot and grant a small attack bonus, but no ranged weapon uses them yet).
- Only if the scope grows: 8-direction character sheets or additional outfits; keep the 3/4
  overhead-scale conventions documented in `AGENTS.md`.
