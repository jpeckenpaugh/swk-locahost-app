#!/usr/bin/env node
/**
 * Comprobaciones de contenido de Wukong Isle (monstruos, NPC, aspectos,
 * fauna pasiva y sembrador). Se ejecuta con Node y sin red:
 *
 *     node tools/verify-wukong-content.mjs
 *
 * No sustituye a `tools/test-wukong.mjs`: es una verificación enfocada en los
 * módulos de contenido y en el equipo sembrado de Sun Wukong.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const { Database } = require('../engine/persistence/database.js');
const Xml = require('../engine/data/xml.js');
const Definiciones = require('../engine/data/definiciones.js');
const { loadContent } = require('../engine/scripting/loader.js');
const { MonsterAI } = require('../engine/world/ai.js');
const { Monster } = require('../engine/world/creature.js');
const { Combat } = require('../engine/world/combat.js');
const { reglas } = require('../engine/world/reglas.js');
const config = require('../config.js');

const passed = [];
const failed = [];

function check(name, fn) {
    try {
        const detail = fn();
        passed.push(name);
        console.log('PASS  ' + name + (detail ? ' — ' + detail : ''));
    } catch (error) {
        failed.push(name + ': ' + (error && error.message ? error.message : String(error)));
        console.log('FAIL  ' + name + ' — ' + (error && error.message ? error.message : String(error)));
    }
}

function assert(cond, msg) {
    if (!cond) {
        throw new Error(msg);
    }
}

function eq(actual, expected, name) {
    assert(actual === expected, name + ': expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual));
}

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------
check('config.js usa 40205 como cuerpo genérico y conserva el resto', () => {
    eq(config.corpseFallbackId, 40205, 'corpseFallbackId');
    eq(config.playerCorpseId, 40205, 'playerCorpseId');
    eq(config.depotItemId, 40203, 'depotItemId');
    eq(config.newPlayerContainerId, 40201, 'newPlayerContainerId');
    eq(config.moneyItemId, 40204, 'moneyItemId');
    return 'corpse 40205, depot 40203';
});

// ---------------------------------------------------------------------------
// Outfits
// ---------------------------------------------------------------------------
check('outfits.js carga 13 aspectos (500, 501-503, 510-518)', () => {
    const raw = require('../data/XML/outfits.js');
    assert(Array.isArray(raw), 'outfits.js must export an array');
    eq(raw.length, 13, 'outfits count');
    const ids = raw.map((o) => Number(o.id));
    const expected = [500, 501, 502, 503, 510, 511, 512, 513, 514, 515, 516, 517, 518];
    eq(JSON.stringify(ids), JSON.stringify(expected), 'outfit ids');
    const sun = raw.find((o) => Number(o.id) === 500);
    eq(sun.name, 'Sun Wukong', '500 name');
    eq(sun.player, true, '500 player');
    eq(Array.isArray(sun.addons) && sun.addons.length, 0, '500 addons');
    raw.filter((o) => Number(o.id) !== 500).forEach((o) => {
        eq(o.player, false, o.id + ' player');
        eq(Array.isArray(o.addons) && o.addons.length, 0, o.id + ' addons');
    });
    const map = Definiciones.loadOutfits(path.join(ROOT, config.outfitsXml));
    eq(map.size, 13, 'loaded outfits');
    eq(map.get(500).player, true, '500 loaded player');
    eq(map.get(501).player, false, '501 loaded player');
    eq(map.get(518).player, false, '518 loaded player');
    return '13 outfits';
});

// ---------------------------------------------------------------------------
// NPCs
// ---------------------------------------------------------------------------
const NPC_EXPECTED = {
    'Elder Tamarin': { look: 501, module: 'village/elder-tamarin' },
    'Keeper Mango': { look: 502, module: 'village/keeper-mango' },
    Pip: { look: 503, module: 'village/pip' }
};

const TOPICS = {
    hello: ['hello'],
    village: ['village'],
    regions: ['regions'],
    north: ['north'],
    south: ['south'],
    east: ['east'],
    west: ['west'],
    monsters: ['monsters'],
    gear: ['gear'],
    help: ['help'],
    farewell: ['farewell'],
    staff: ['staff'],
    gourd: ['gourd'],
    pebbles: ['pebbles'],
    peaches: ['peaches'],
    bananas: ['bananas'],
    jade: ['jade']
};

function tokenize(text) {
    return String(text || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
}

function matchesWords(keywordWords, words) {
    return keywordWords.some((word) => {
        const clean = String(word).toLowerCase();
        return clean.indexOf(' ') !== -1 ? words.join(' ').indexOf(clean) !== -1 : words.indexOf(clean) !== -1;
    });
}

function replyFor(module, word) {
    const tokens = tokenize(word);
    const entry = module.keywords.find((k) => matchesWords(k.words, tokens));
    assert(entry, module.name + ' has no keyword matching "' + word + '"');
    let said = '';
    const fakeNpc = { say: (text) => { said += String(text) + ' '; } };
    const fakePlayer = { name: 'Sun Wukong', getName: () => 'Sun Wukong' };
    entry.say(fakeNpc, fakePlayer, tokens);
    assert(said.trim().length > 0, module.name + ' gave empty reply for "' + word + '"');
    return said.toLowerCase();
}

check('npcs.xml define los 3 NPC con aspecto, salud y paseo correctos', () => {
    const npcs = Xml.loadNpcs(path.join(ROOT, 'data/npc/npcs.xml'));
    eq(npcs.size, 3, 'npc count');
    for (const [name, meta] of Object.entries(NPC_EXPECTED)) {
        const def = npcs.get(name);
        assert(def, 'missing npc ' + name);
        eq(def.module, meta.module, name + ' module');
        eq(def.outfit.lookType, meta.look, name + ' lookType');
        eq(def.maxHealth, 100, name + ' maxHealth');
        eq(def.health, 100, name + ' health');
        assert(def.speed >= 90 && def.speed <= 100, name + ' speed ' + def.speed);
        assert(def.walkInterval >= 4000 && def.walkInterval <= 6000, name + ' walkInterval');
        assert(def.walkRadius >= 0 && def.walkRadius <= 1, name + ' walkRadius');
        const moduleFile = path.join(ROOT, 'data/npc', def.module + '.js');
        assert(fs.existsSync(moduleFile), 'missing dialogue module ' + moduleFile);
    }
    return '3 NPCs';
});

check('diálogo de los 3 NPC: módulos, temas y regiones originales', () => {
    for (const [name, meta] of Object.entries(NPC_EXPECTED)) {
        const mod = require(path.join(ROOT, 'data/npc', meta.module + '.js'));
        eq(mod.type, 'npc', name + ' type');
        eq(mod.name, name, name + ' module name');
        assert(Array.isArray(mod.keywords) && mod.keywords.length >= 10, name + ' keywords');
        assert(mod.keywords[0].greeting === true, name + ' first keyword greeting');
        assert(mod.keywords[mod.keywords.length - 1].farewell === true, name + ' last keyword farewell');
        assert(typeof mod.default === 'function', name + ' default handler');
        for (const [topic, words] of Object.entries(TOPICS)) {
            const text = replyFor(mod, topic);
            if (topic === 'south') {
                assert(/snake/.test(text) && /scorpion/.test(text) && /spider/.test(text), name + ' south reply mentions snakes/scorpions/spiders: ' + text);
            }
            if (topic === 'north') {
                assert(/naga/.test(text) && /crab/.test(text), name + ' north reply mentions nagas/crabs: ' + text);
            }
            if (topic === 'east') {
                assert(/pig/.test(text) && /bull/.test(text), name + ' east reply mentions pigs/bulls: ' + text);
            }
            if (topic === 'west') {
                assert(/lion/.test(text) && /bear/.test(text), name + ' west reply mentions lions/bears: ' + text);
            }
        }
        const gearText = replyFor(mod, 'gear');
        for (const word of ['staff', 'gourd', 'pebbles']) {
            assert(gearText.includes(word), name + ' gear reply mentions ' + word);
        }
    }
    return '3 dialogues with all topics';
});

// ---------------------------------------------------------------------------
// Monsters
// ---------------------------------------------------------------------------
const HOSTILE_STATS = {
    Snake: { hp: 24, exp: 8, speed: 70, max: -5, def: 1, armor: 0, look: 510, chance: 35000, maxCount: 1 },
    Scorpion: { hp: 32, exp: 12, speed: 78, max: -7, def: 2, armor: 1, look: 511, chance: 40000, maxCount: 1 },
    Spider: { hp: 20, exp: 8, speed: 88, max: -4, def: 1, armor: 0, look: 512, chance: 30000, maxCount: 1 },
    Naga: { hp: 50, exp: 22, speed: 90, max: -9, def: 3, armor: 2, look: 513, chance: 60000, maxCount: 2 },
    Crab: { hp: 36, exp: 14, speed: 65, max: -6, def: 4, armor: 2, look: 514, chance: 40000, maxCount: 1 }
};
const FRIENDLY_STATS = {
    Pig: { hp: 40, speed: 55, look: 515 },
    Bull: { hp: 80, speed: 50, look: 516 },
    Lion: { hp: 90, speed: 62, look: 517 },
    Bear: { hp: 100, speed: 48, look: 518 }
};

check('9 módulos de monstruo cargan por el cargador del motor', () => {
    const fakeRegistry = {
        defs: [],
        register(definition) {
            this.defs.push(definition);
            return { kind: definition.type, count: 1 };
        }
    };
    const result = loadContent(fakeRegistry, {
        directories: [path.join(ROOT, 'data/monsters')],
        rootDir: ROOT,
        logger: { debug() {}, warning() {}, error() {} },
        onError: 'abort',
        verbose: false
    });
    eq(result.byKind.monster, 9, 'monster definitions');
    const names = fakeRegistry.defs.map((d) => d.name).sort();
    const expected = [...Object.keys(HOSTILE_STATS), ...Object.keys(FRIENDLY_STATS)].sort();
    eq(JSON.stringify(names), JSON.stringify(expected), 'monster names');
    return '9 monsters';
});

check('monstruos hostiles: estadísticas, flags, ataques, voces y botín', () => {
    for (const [name, st] of Object.entries(HOSTILE_STATS)) {
        const def = require(path.join(ROOT, 'data/monsters/isle', name.toLowerCase() + '.js'));
        eq(def.type, 'monster', name + ' type');
        eq(def.name, name, name + ' name');
        eq(def.health, st.hp, name + ' health');
        eq(def.maxHealth, st.hp, name + ' maxHealth');
        eq(def.experience, st.exp, name + ' experience');
        eq(def.speed, st.speed, name + ' speed');
        eq(def.corpse, 40205, name + ' corpse');
        eq(def.outfit.lookType, st.look, name + ' lookType');
        assert(def.outfit.head >= 0 && def.outfit.head <= 132, name + ' outfit color range');
        eq(def.flags.hostile, true, name + ' hostile');
        eq(def.flags.attackable, true, name + ' attackable');
        eq(def.flags.summonable, true, name + ' summonable');
        eq(def.flags.pushable, true, name + ' pushable');
        eq(def.flags.targetDistance, 1, name + ' targetDistance');
        eq(def.flags.runHealth, 0, name + ' runHealth');
        assert(Array.isArray(def.attacks) && def.attacks.length >= 1, name + ' attacks');
        eq(def.attacks[0].name, 'melee', name + ' melee');
        eq(def.attacks[0].interval, 2000, name + ' attack interval');
        eq(def.attacks[0].chance, 80, name + ' attack chance');
        eq(def.attacks[0].maxDamage, st.max, name + ' maxDamage');
        eq(def.defenses.defense, st.def, name + ' defense');
        eq(def.defenses.armor, st.armor, name + ' armor');
        assert(Array.isArray(def.elements), name + ' elements');
        assert(Array.isArray(def.immunities), name + ' immunities');
        assert(def.voices && Array.isArray(def.voices.lines) && def.voices.lines.length > 0, name + ' voices');
        assert(Array.isArray(def.loot) && def.loot.length >= 1, name + ' loot');
        eq(def.loot[0].id, 40204, name + ' loot id');
        eq(def.loot[0].chance, st.chance, name + ' loot chance');
        eq(def.loot[0].maxCount, st.maxCount, name + ' loot maxCount');
        assert(def.changeTarget && def.strategiesTarget, name + ' target config');
    }
    return '5 hostiles';
});

check('fauna amistosa: pasiva, no atacable, sin ataques ni botín', () => {
    for (const [name, st] of Object.entries(FRIENDLY_STATS)) {
        const def = require(path.join(ROOT, 'data/monsters/isle', name.toLowerCase() + '.js'));
        eq(def.type, 'monster', name + ' type');
        eq(def.name, name, name + ' name');
        eq(def.health, st.hp, name + ' health');
        eq(def.experience, 0, name + ' experience');
        eq(def.speed, st.speed, name + ' speed');
        eq(def.corpse, 40205, name + ' corpse');
        eq(def.outfit.lookType, st.look, name + ' lookType');
        eq(def.flags.hostile, false, name + ' hostile');
        eq(def.flags.attackable, false, name + ' attackable');
        eq(def.flags.summonable, false, name + ' summonable');
        eq(typeof def.flags.pushable, 'boolean', name + ' pushable');
        assert(Array.isArray(def.attacks) && def.attacks.length === 0, name + ' attacks empty');
        assert(Array.isArray(def.loot) && def.loot.length === 0, name + ' loot empty');
        assert(Array.isArray(def.elements), name + ' elements');
        assert(Array.isArray(def.immunities), name + ' immunities');
        assert(def.voices && Array.isArray(def.voices.lines) && def.voices.lines.length > 0, name + ' voices');
        assert(def.defenses && def.defenses.defense > 0, name + ' defenses');
        assert(def.changeTarget && def.strategiesTarget, name + ' target config');
    }
    return '4 friendly';
});

// ---------------------------------------------------------------------------
// Reglas / combate / IA pasiva
// ---------------------------------------------------------------------------
function fakeMonster(def, position, spawn) {
    return new Monster({
        name: def.name,
        position: position || { x: 10, y: 10, z: 7 },
        speed: def.speed,
        maxHealth: def.health,
        monsterType: def,
        spawn: spawn || { x: 10, y: 10, z: 7 }
    });
}

check('combatBlocked bloquea atacar fauna amistosa con motivo friendly', () => {
    const pig = require('../data/monsters/isle/pig.js');
    const snake = require('../data/monsters/isle/snake.js');
    const ctx = {
        worldType: 'no-pvp', utopia: true, map: null,
        areFriendly: reglas.areFriendly,
        _casillaDe: reglas._casillaDe,
        inProtectionZone: reglas.inProtectionZone,
        inNoPvpZone: reglas.inNoPvpZone
    };
    const player = { id: 9001, kind: 'player', isPlayer: () => true, position: { x: 10, y: 10, z: 7 } };
    const passive = fakeMonster(pig, { x: 10, y: 10, z: 7 });
    const hostile = fakeMonster(snake, { x: 10, y: 10, z: 7 });
    const blocked = reglas.combatBlocked.call(ctx, player, passive);
    assert(blocked && blocked.reason === 'friendly', 'passive attack not blocked friendly');
    eq(reglas.combatBlocked.call(ctx, player, hostile), null, 'hostile should be attackable');
    return 'friendly returned';
});

check('Combat._isFriendlyAttack protege fauna amistosa en cualquier vía', () => {
    const pig = require('../data/monsters/isle/pig.js');
    const snake = require('../data/monsters/isle/snake.js');
    const combat = new Combat({ world: {} });
    const player = { id: 9002, kind: 'player', isPlayer: () => true };
    const passive = fakeMonster(pig);
    const hostile = fakeMonster(snake);
    eq(combat._isFriendlyAttack(player, passive, {}), true, 'passive friendly');
    eq(combat._isFriendlyAttack(player, hostile, {}), false, 'hostile not friendly');
    return 'passive invulnerable';
});

check('IA: fauna pasiva no elige objetivo y pasea dentro de su radio', () => {
    const pig = require('../data/monsters/isle/pig.js');
    const snake = require('../data/monsters/isle/snake.js');
    const map = {
        isWalkable: (x, y, z) => x >= 0 && x < 30 && y >= 0 && y < 30 && z === 7,
        getTile: () => null,
        canWalk: (from, to) => {
            if (to.z !== from.z) return { allowed: false, reason: 'floorChange' };
            if (Math.abs(to.x - from.x) > 1 || Math.abs(to.y - from.y) > 1) return { allowed: false, reason: 'notAdjacent' };
            if (!map.isWalkable(to.x, to.y, to.z)) return { allowed: false, reason: 'blocked' };
            return { allowed: true, reason: null };
        },
        canSee: () => true
    };
    const player = {
        id: 9003, name: 'Sun Wukong', kind: 'player', isPlayer: () => true, isDead: () => false,
        softDeathUntil: 0, position: { x: 11, y: 10, z: 7 }
    };
    let combatCalls = 0;
    const combat = {
        canAttack: () => { combatCalls += 1; return { allowed: true, reason: null }; },
        attack: () => { combatCalls += 1; return { hit: true }; }
    };
    const scheduler = { schedule: () => 1 };
    const world = {
        map: map,
        players: new Map([[player.id, player]]),
        monsters: new Map(),
        now: () => 1000,
        inProtectionZone: () => false,
        getMonster(id) { return this.monsters.get(id) || null; },
        getCreature(id) { return this.players.get(id) || this.monsters.get(id) || null; },
        hasCreatureAt: () => false,
        monsterAvoidsTile: () => false,
        creatureSay: () => {},
        moveCreature(monster, offset) {
            const nx = monster.position.x + offset.x;
            const ny = monster.position.y + offset.y;
            if (!map.isWalkable(nx, ny, monster.position.z)) {
                return { moved: false, reason: 'blocked' };
            }
            monster.position = { x: nx, y: ny, z: monster.position.z };
            return { moved: true };
        }
    };
    const randomValues = [0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01, 0.01];
    let ri = 0;
    const random = () => randomValues[ri++ % randomValues.length];
    const ai = new MonsterAI({ world, combat, scheduler, random });
    const pigM = fakeMonster(pig, { x: 10, y: 10, z: 7 }, { x: 10, y: 10, z: 7 });
    world.monsters.set(pigM.id, pigM);
    eq(ai._pickTarget(pigM), null, 'passive target');
    const res = ai.think(pigM);
    eq(res.target, undefined, 'passive think target');
    eq(combatCalls, 0, 'passive combat calls');
    eq(pigM.target, null, 'passive monster.target');
    assert(pigM.position.x >= 7 && pigM.position.x <= 13 && pigM.position.y >= 7 && pigM.position.y <= 13,
        'passive wandered too far: ' + JSON.stringify(pigM.position));
    for (let i = 0; i < 20; i += 1) {
        ai.think(pigM);
        assert(pigM.position.x >= 7 && pigM.position.x <= 13 && pigM.position.y >= 7 && pigM.position.y <= 13,
            'passive left leash: ' + JSON.stringify(pigM.position));
        eq(pigM.target, null, 'passive target after think');
    }
    eq(combatCalls, 0, 'passive combat calls after wander');
    const snakeM = fakeMonster(snake, { x: 10, y: 10, z: 7 }, { x: 10, y: 10, z: 7 });
    world.monsters.set(snakeM.id, snakeM);
    const target = ai._pickTarget(snakeM);
    assert(target && target.id === player.id, 'hostile should pick player');
    return 'passive idle/wander, hostile targets';
});

// ---------------------------------------------------------------------------
// Seed
// ---------------------------------------------------------------------------
const EXPECTED_SLOTS = [
    ['backpack', 40201, 1],
    ['head', 40301, 1],
    ['body', 40302, 1],
    ['legs', 40303, 1],
    ['feet', 40304, 1],
    ['necklace', 40305, 1],
    ['hand', 40306, 1],
    ['shield', 40307, 1],
    ['ammo', 40308, 100]
];

function runSeed(dbFile) {
    const r = spawnSync(process.execPath, [path.join(ROOT, 'tools/seed-wukong.mjs'), '--db=' + dbFile], {
        encoding: 'utf8'
    });
    if (r.status !== 0) {
        throw new Error('seed failed: ' + String(r.stderr || r.stdout || '').trim());
    }
    return r.stdout.trim();
}

function readSeedState(dbFile) {
    const db = new Database({ file: dbFile }).open();
    try {
        const account = db.findAccount('wukong');
        const row = db.findCharacterByName('Sun Wukong');
        assert(account && row, 'account/character missing');
        const items = db.db.prepare(
            'SELECT id, slot, position, item_type, count FROM player_items WHERE player_id = ? ORDER BY id'
        ).all(Number(row.id));
        return { account, row, items };
    } finally {
        db.close();
    }
}

check('seed-wukong: equipo completo, idempotente y repara base antigua', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wukong-verify-'));
    const dbFile = path.join(tmp, 'test.db');
    try {
        const firstOut = runSeed(dbFile);
        const first = readSeedState(dbFile);
        eq(first.account.name, 'wukong', 'account');
        eq(first.row.name, 'Sun Wukong', 'character');
        eq(first.row.vocation, 'Monkey', 'vocation');
        eq(Number(first.row.level), 1, 'level');
        eq(first.row.sex, 'male', 'sex');
        eq(Number(first.row.looktype), 500, 'looktype');
        eq(first.items.length, 9, 'inventory row count');
        for (const [slot, item, count] of EXPECTED_SLOTS) {
            const rows = first.items.filter((r) => r.slot === slot);
            eq(rows.length, 1, 'slot ' + slot + ' count');
            eq(Number(rows[0].item_type), item, 'slot ' + slot + ' item');
            eq(Number(rows[0].count), count, 'slot ' + slot + ' stack');
        }

        const secondOut = runSeed(dbFile);
        const second = readSeedState(dbFile);
        eq(JSON.stringify(second.items), JSON.stringify(first.items), 'second seed changes rows');
        assert(/ya completo/.test(secondOut), 'second seed output should say complete: ' + secondOut);

        // Old DB scenario: only backpack equipped, custom progress/position/item inside.
        const db = new Database({ file: dbFile }).open();
        try {
            const row = db.findCharacterByName('Sun Wukong');
            const pid = Number(row.id);
            db.db.prepare("DELETE FROM player_items WHERE player_id = ? AND slot != 'backpack'").run(pid);
            db.db.prepare(
                "INSERT INTO player_items (player_id, slot, position, item_type, count) VALUES (?, 'inside', 0, 40202, 3)"
            ).run(pid);
            db.db.prepare('UPDATE players SET pos_x = 5, pos_y = 6, level = 3, experience = 999 WHERE id = ?').run(pid);
        } finally {
            db.close();
        }
        const repairedOut = runSeed(dbFile);
        const repaired = readSeedState(dbFile);
        eq(repaired.items.filter((r) => r.slot === 'inside' && Number(r.item_type) === 40202 && Number(r.count) === 3).length, 1,
            'custom inside item preserved');
        for (const [slot, item, count] of EXPECTED_SLOTS) {
            const rows = repaired.items.filter((r) => r.slot === slot);
            eq(rows.length, 1, 'repaired slot ' + slot);
            eq(Number(rows[0].item_type), item, 'repaired slot ' + slot + ' item');
            eq(Number(rows[0].count), count, 'repaired slot ' + slot + ' stack');
        }
        eq(Number(repaired.row.pos_x), 5, 'position x preserved');
        eq(Number(repaired.row.pos_y), 6, 'position y preserved');
        eq(Number(repaired.row.level), 3, 'level preserved');
        eq(Number(repaired.row.experience), 999, 'experience preserved');
        assert(/equipo|reparado|añadido/.test(repairedOut), 'repair output should mention gear: ' + repairedOut);

        // Wrong item in a required slot and wrong ammo stack: repair without losing user item.
        const db2 = new Database({ file: dbFile }).open();
        try {
            const row = db2.findCharacterByName('Sun Wukong');
            const pid = Number(row.id);
            db2.db.prepare("UPDATE player_items SET item_type = 40203, count = 1 WHERE player_id = ? AND slot = 'head'").run(pid);
            db2.db.prepare("UPDATE player_items SET count = 5 WHERE player_id = ? AND slot = 'ammo'").run(pid);
        } finally {
            db2.close();
        }
        runSeed(dbFile);
        const fixed = readSeedState(dbFile);
        const head = fixed.items.filter((r) => r.slot === 'head');
        eq(head.length, 1, 'one head row');
        eq(Number(head[0].item_type), 40301, 'head restored');
        const ammo = fixed.items.find((r) => r.slot === 'ammo');
        eq(Number(ammo.count), 100, 'ammo stack restored');
        assert(fixed.items.some((r) => r.slot === 'inside' && Number(r.item_type) === 40203), 'displaced user item kept inside');

        return '9 rows, idempotent, old-DB and slot repair OK';
    } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
    }
});

console.log('');
console.log('Resultado: ' + passed.length + ' PASS, ' + failed.length + ' FAIL');
if (failed.length > 0) {
    failed.forEach((f) => console.log('  - ' + f));
    process.exit(1);
}
console.log('WUKONG CONTENT VERIFY: PASS');
