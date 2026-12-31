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
const { ScriptRegistry } = require('../engine/scripting/registry.js');
const { EFECTO } = require('../shared/js/efectos.mjs');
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

let nextFakePlayerId = 1000;

/**
 * A self-contained fake player wrapper for content checks: storages, items,
 * health/mana, messages, effects and money all recorded on `_state`.
 */
function createFakePlayer(options) {
    const o = options || {};
    const state = {
        id: o.id === undefined ? nextFakePlayerId++ : Number(o.id),
        name: o.name || 'Sun Wukong',
        health: o.health === undefined ? 100 : Number(o.health),
        maxHealth: o.maxHealth === undefined ? 100 : Number(o.maxHealth),
        mana: o.mana === undefined ? 50 : Number(o.mana),
        maxMana: o.maxMana === undefined ? 50 : Number(o.maxMana),
        position: { x: 48, y: 48, z: 7 },
        storages: new Map(),
        items: new Map(),
        money: 0,
        full: o.full === true,
        failAddIds: new Set(o.failAddIds || []),
        messages: [],
        effects: [],
        said: [],
        cancels: [],
        removed: [],
        added: [],
        teleports: [],
        failedAdds: [],
        moneyAdded: []
    };
    if (o.storages) {
        Object.entries(o.storages).forEach(([key, value]) => state.storages.set(String(key), value));
    }
    if (o.items) {
        Object.entries(o.items).forEach(([key, value]) => state.items.set(Number(key), Number(value)));
    }
    const player = {
        _state: state,
        storages: state.storages,
        getId() { return state.id; },
        getName() { return state.name; },
        isPlayer() { return true; },
        isMonster() { return false; },
        getPosition() { return { x: state.position.x, y: state.position.y, z: state.position.z }; },
        __setPosition(x, y, z) { state.position = { x: x, y: y, z: z === undefined ? state.position.z : z }; return player; },
        teleportTo(dest) {
            const to = {
                x: Number(dest && dest.x),
                y: Number(dest && dest.y),
                z: Number(dest && dest.z)
            };
            state.teleports.push(to);
            if (Number.isFinite(to.x) && Number.isFinite(to.y) && Number.isFinite(to.z)) {
                state.position = { x: to.x, y: to.y, z: to.z };
            }
            return true;
        },
        getHealth() { return state.health; },
        getMaxHealth() { return state.maxHealth; },
        getMana() { return state.mana; },
        getMaxMana() { return state.maxMana; },
        addHealth(amount) {
            const n = Number(amount) || 0;
            state.health = Math.max(0, Math.min(state.maxHealth, state.health + n));
            return state.health;
        },
        addMana(amount) {
            const n = Number(amount) || 0;
            state.mana = Math.max(0, Math.min(state.maxMana, state.mana + n));
            return state.mana;
        },
        getStorageValue(key) {
            const k = String(key);
            return state.storages.has(k) ? state.storages.get(k) : null;
        },
        setStorageValue(key, value) {
            state.storages.set(String(key), value);
            return true;
        },
        getItemCount(typeId) {
            return state.items.get(Number(typeId)) || 0;
        },
        addItem(typeId, count) {
            const id = Number(typeId);
            const n = count === undefined ? 1 : Math.max(1, Number(count) || 1);
            if (state.full || state.failAddIds.has(id)) {
                state.failedAdds.push({ typeId: id, count: n });
                return { ok: false, reason: 'backpackFull' };
            }
            state.items.set(id, (state.items.get(id) || 0) + n);
            state.added.push({ typeId: id, count: n });
            return { ok: true };
        },
        removeItem(typeId, count) {
            const id = Number(typeId);
            const n = count === undefined ? 1 : Math.max(1, Number(count) || 1);
            const current = state.items.get(id) || 0;
            if (current < n) {
                return false;
            }
            if (current === n) {
                state.items.delete(id);
            } else {
                state.items.set(id, current - n);
            }
            state.removed.push({ typeId: id, count: n });
            return true;
        },
        addMoney(amount) {
            const n = Number(amount) || 0;
            state.money += n;
            state.moneyAdded.push(n);
            return true;
        },
        sendTextMessage(message) {
            state.messages.push(String(message));
            return player;
        },
        sendMagicEffect(effect) {
            state.effects.push(effect);
            return player;
        },
        say(message) {
            state.said.push(String(message));
            return player;
        },
        sendCancelMessage(message) {
            state.cancels.push(String(message));
            return player;
        }
    };
    return player;
}

function replyFor(module, word, player) {
    const tokens = tokenize(word);
    const entry = module.keywords.find((k) => matchesWords(k.words, tokens));
    assert(entry, module.name + ' has no keyword matching "' + word + '"');
    let said = '';
    const fakeNpc = { say: (text) => { said += String(text) + ' '; } };
    const who = player || createFakePlayer();
    entry.say(fakeNpc, who, tokens);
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

// ---------------------------------------------------------------------------
// Consumables & signposts
// ---------------------------------------------------------------------------
function fakeItem(id, attributes) {
    const attrs = attributes || {};
    return {
        id: Number(id),
        removed: 0,
        getId() { return this.id; },
        getAttribute(key) { return attrs[key]; },
        remove(count) { this.removed += Number(count) || 0; return true; }
    };
}

check('consumibles: melocotón, plátano y calabaza mágica', () => {
    const consumables = require('../data/scripts/actions/consumables.js');
    eq(consumables.type, 'action', 'consumables type');
    eq(JSON.stringify(consumables.ids), JSON.stringify([40202, 40203, 40307]), 'consumables ids');
    assert(!fs.existsSync(path.join(ROOT, 'data/scripts/actions/comida.js')), 'comida.js must not exist');
    const oldGame = globalThis.Game;
    let now = 10000;
    globalThis.Game = { now: () => now };
    try {
        // Peach
        const p = createFakePlayer({ id: 5001, health: 100, maxHealth: 100 });
        const peachFull = fakeItem(40202);
        assert(consumables.onUse(p, peachFull) === true, 'peach full returns true');
        eq(p._state.cancels[0], 'You are already full of health.', 'peach full cancel');
        eq(peachFull.removed, 0, 'peach full not consumed');
        p._state.health = 50;
        p._state.cancels.length = 0;
        const peach = fakeItem(40202);
        assert(consumables.onUse(p, peach) === true, 'peach damaged returns true');
        eq(p._state.health, 85, 'peach heals 35');
        eq(peach.removed, 1, 'peach consumed');
        eq(p._state.said[0], 'Sweet and restoring.', 'peach say');
        eq(p._state.effects[0], EFECTO.MAGIA_AZUL, 'peach effect');
        p._state.health = 90;
        const peachCap = fakeItem(40202);
        consumables.onUse(p, peachCap);
        eq(p._state.health, 100, 'peach caps at max health');
        eq(peachCap.removed, 1, 'peach cap consumed');

        // Banana
        const b = createFakePlayer({ id: 5002, health: 100, maxHealth: 100, mana: 50, maxMana: 50 });
        const bananaFull = fakeItem(40203);
        assert(consumables.onUse(b, bananaFull) === true, 'banana full returns true');
        eq(bananaFull.removed, 0, 'banana full not consumed');
        assert(b._state.cancels.length === 1, 'banana full cancel message');
        b._state.health = 90;
        b._state.mana = 20;
        b._state.cancels.length = 0;
        const banana = fakeItem(40203);
        assert(consumables.onUse(b, banana) === true, 'banana damaged returns true');
        eq(b._state.health, 100, 'banana heals 20');
        eq(b._state.mana, 30, 'banana restores 10 mana');
        eq(banana.removed, 1, 'banana consumed');
        eq(b._state.said[0], 'A ripe, energizing bite.', 'banana say');
        eq(b._state.effects[0], EFECTO.MAGIA_AZUL, 'banana effect');
        b._state.health = 100;
        b._state.mana = 20;
        const bananaMana = fakeItem(40203);
        consumables.onUse(b, bananaMana);
        eq(b._state.health, 100, 'banana health stays full');
        eq(b._state.mana, 30, 'banana still restores mana when health full');
        eq(bananaMana.removed, 1, 'banana mana-only consumed');

        // Magic gourd
        const g = createFakePlayer({ id: 5003, health: 30, maxHealth: 100 });
        const gourd = fakeItem(40307);
        now = 10000;
        assert(consumables.onUse(g, gourd) === true, 'gourd returns true');
        eq(g._state.health, 70, 'gourd heals 40');
        eq(gourd.removed, 0, 'gourd not consumed');
        eq(g._state.said[0], 'The gourd\'s draught warms you.', 'gourd say');
        eq(g._state.effects[0], EFECTO.MAGIA_AZUL, 'gourd effect');
        g._state.health = 30;
        g._state.cancels.length = 0;
        g._state.said.length = 0;
        assert(consumables.onUse(g, gourd) === true, 'gourd cooldown returns true');
        eq(g._state.health, 30, 'gourd cooldown does not heal');
        eq(g._state.cancels[0], 'The gourd needs a moment to refill.', 'gourd cooldown message');
        now = 70000;
        g._state.cancels.length = 0;
        assert(consumables.onUse(g, gourd) === true, 'gourd after cooldown returns true');
        eq(g._state.health, 70, 'gourd heals after 60s');
        g._state.health = 100;
        g._state.cancels.length = 0;
        now = 200000;
        consumables.onUse(g, gourd);
        eq(g._state.cancels[0], 'You are already full of health.', 'gourd full health cancel');
        const gOther = createFakePlayer({ id: 5004, health: 20, maxHealth: 100 });
        now = 10000;
        consumables.onUse(gOther, fakeItem(40307));
        eq(gOther._state.health, 60, 'gourd cooldown is per player');

        // Minimal mock without optional message/effect methods does not crash.
        const minimal = {
            health: 10, maxHealth: 100,
            getHealth() { return this.health; },
            getMaxHealth() { return this.maxHealth; },
            addHealth(n) { this.health = Math.min(this.maxHealth, this.health + n); }
        };
        const minimalItem = {
            id: 40202,
            getHealth: null,
            getId() { return 40202; },
            remove() { return true; }
        };
        assert(consumables.onUse(minimal, minimalItem) === true, 'minimal peach mock handles');
        eq(minimal.health, 45, 'minimal peach heals');
        return 'peach, banana and 60s gourd OK';
    } finally {
        globalThis.Game = oldGame;
        if (oldGame === undefined) {
            delete globalThis.Game;
        }
    }
});

check('signposts: lee text, description y fallback', () => {
    const signpost = require('../data/scripts/actions/signpost.js');
    eq(signpost.type, 'action', 'signpost type');
    eq(JSON.stringify(signpost.ids), JSON.stringify([40107]), 'signpost ids');
    const p = createFakePlayer({ id: 5100 });
    const sign = fakeItem(40107, { text: 'Wukong Village: north to the beach.' });
    assert(signpost.onUse(p, sign) === true, 'sign use true');
    eq(p._state.messages[0], 'The sign reads: Wukong Village: north to the beach.', 'sign text');
    signpost.onUse(p, fakeItem(40107, { description: 'An old wooden marker.' }));
    eq(p._state.messages[1], 'The sign reads: An old wooden marker.', 'sign description fallback');
    signpost.onUse(p, fakeItem(40107, {}));
    eq(p._state.messages[2], 'The sign reads: The weathered sign is illegible.', 'sign illegible fallback');
    return 'signpost text/description/fallback OK';
});

// ---------------------------------------------------------------------------
// Quest definition, helper, events, NPCs
// ---------------------------------------------------------------------------
check('misión The Tide Pearl: definición, misiones y diario', () => {
    const def = require('../data/scripts/quests/tide_pearl.js');
    eq(def.type, 'quest', 'quest type');
    eq(def.name, 'The Tide Pearl', 'quest name');
    eq(def.storage, 'tide.quest', 'quest storage');
    eq(def.startValue, 1, 'quest startValue');
    eq(def.missions.length, 6, 'mission count');
    const expected = [
        ['Wake the Village', 'tide.village', 3],
        ['Serpents in the Grass', 'tide.snakes', 3],
        ['Stingers in the Dunes', 'tide.scorpions', 2],
        ['Shadows in the Weave', 'tide.spiders', 1],
        ['The Stolen Tide Pearl', 'tide.pearl', 1],
        ['Return to Elder Tamarin', 'tide.done', 1]
    ];
    expected.forEach(([name, storage, end], i) => {
        const m = def.missions[i];
        eq(m.name, name, 'mission ' + i + ' name');
        eq(m.storage, storage, 'mission ' + i + ' storage');
        eq(m.startValue, 0, 'mission ' + i + ' startValue');
        eq(m.endValue, end, 'mission ' + i + ' endValue');
        const text = typeof m.description === 'function' ? m.description(0) : m.description;
        assert(typeof text === 'string' && text.length > 0, 'mission ' + i + ' description');
    });
    const villageText = def.missions[0].description(2);
    assert(villageText.includes('Speak with Elder Tamarin, Keeper Mango and Pip in Wukong Village.'), 'village description');
    assert(villageText.includes('Met 2 of 3'), 'village count in description: ' + villageText);
    eq(def.missions[4].description, 'Recover the Tide Pearl from the naga and crabs on the north beach.', 'pearl description');
    eq(def.missions[5].description, 'Bring the Tide Pearl back to Elder Tamarin in Wukong Village.', 'done description');

    const fakeRegistry = {
        defs: [],
        register(definition) {
            this.defs.push(definition);
            return { kind: definition.type, count: 1 };
        }
    };
    const loaded = loadContent(fakeRegistry, {
        directories: [path.join(ROOT, 'data/scripts')],
        rootDir: ROOT,
        logger: { debug() {}, warning() {}, error() {} },
        onError: 'abort',
        verbose: false
    });
    eq(loaded.byKind.quest, 1, 'loaded quests');
    eq(loaded.byKind.action, 3, 'loaded action modules');
    eq(loaded.byKind.movement, 1, 'loaded movement modules');
    eq(loaded.byKind.event, 2, 'loaded event definitions');
    eq(loaded.byKind.globalevent, 1, 'loaded globalevent definitions');
    assert(fakeRegistry.defs.some((d) => d.type === 'quest' && d.name === 'The Tide Pearl'), 'quest registered');

    const registry = new ScriptRegistry({
        world: { npcTypes: new Map(), monsterTypes: new Map() },
        logger: { debug() {}, warning() {}, error() {} }
    });
    registry.register(def, 'data/scripts/quests/tide_pearl.js');
    const p = createFakePlayer({ storages: { 'tide.quest': 1, 'tide.village': 0 } });
    let log = registry.questLog(p);
    eq(log.length, 1, 'quest appears in diary');
    eq(log[0].name, 'The Tide Pearl', 'diary name');
    eq(log[0].completed, false, 'diary not complete');
    eq(log[0].missions.length, 1, 'only first mission visible');
    eq(log[0].missions[0].name, 'Wake the Village', 'first visible mission');
    assert(log[0].missions[0].description.includes('Met 0 of 3'), 'diary count');
    p._state.storages.set('tide.village', 3);
    p._state.storages.set('tide.snakes', 3);
    p._state.storages.set('tide.scorpions', 2);
    p._state.storages.set('tide.spiders', 1);
    p._state.storages.set('tide.pearl', 1);
    p._state.storages.set('tide.done', 1);
    log = registry.questLog(p);
    eq(log[0].completed, true, 'diary complete when all missions done');
    eq(log[0].missions.length, 6, 'all missions visible');
    return '6 missions + diary OK';
});

check('flujo de la misión: login, aldea, sur, perla, entrega y recompensa', () => {
    const tide = require('../data/quests/tide.js');
    const events = require('../data/scripts/events/tide_pearl.js');
    assert(Array.isArray(events) && events.length === 2, 'event module exports 2 events');
    const login = events.find((e) => e.type === 'event' && e.event === 'login');
    const kill = events.find((e) => e.type === 'event' && e.event === 'kill');
    assert(login && kill, 'login/kill events missing');
    const monster = (name) => ({ getName: () => name });

    const player = createFakePlayer({ id: 5200 });
    assert(login.onLogin(player) === true, 'login returns true');
    eq(player.getStorageValue('tide.quest'), 1, 'quest started on login');
    eq(player.getStorageValue('tide.village'), 0, 'village starts at 0');
    assert(player._state.messages.some((m) => m.includes('New quest: “The Tide Pearl”. Speak with the villagers of Wukong Village.')), 'new quest message');
    login.onLogin(player);
    eq(player._state.messages.filter((m) => m.includes('New quest:')).length, 1, 'login does not re-announce');
    eq(player.getStorageValue('tide.village'), 0, 'login does not reset village');

    // Kills before the village is awake do not count.
    eq(tide.onMonsterKill(player, 'Snake'), false, 'pre-village snake ignored');
    eq(player.getStorageValue('tide.snakes'), null, 'pre-village snakes stay null');

    // Elder greeting meets the elder and points to the remaining villagers.
    let text = tide.elderGreetingText(player, 'fallback');
    eq(player.getStorageValue('tide.met.elder'), 1, 'elder met');
    eq(player.getStorageValue('tide.village'), 1, 'elder counted');
    assert(text.toLowerCase().includes('mango') && text.toLowerCase().includes('pip'), 'elder asks for Mango/Pip: ' + text);
    const again = tide.elderGreetingText(player, 'fallback');
    eq(player.getStorageValue('tide.village'), 1, 'elder counted once');
    assert(again.toLowerCase().includes('mango'), 'repeat greeting still points to Mango');

    let meet = tide.meetVillager(player, 'mango');
    assert(meet.met === true && meet.count === 2 && meet.villageComplete === false, 'mango meet');
    meet = tide.meetVillager(player, 'mango');
    assert(meet.met === false && meet.count === 2, 'mango not double counted');
    meet = tide.meetVillager(player, 'pip');
    assert(meet.met === true && meet.count === 3 && meet.villageComplete === true, 'pip completes village');
    eq(player.getStorageValue('tide.snakes'), 0, 'snakes open at 0');
    eq(player.getStorageValue('tide.scorpions'), 0, 'scorpions open at 0');
    eq(player.getStorageValue('tide.spiders'), 0, 'spiders open at 0');
    assert(player._state.messages.some((m) => m.includes('Elder Tamarin: “The southern wilds have grown bold. Cull the serpents, scorpions and spiders there.”')), 'south unlock message');

    // Southern kills through the kill event.
    [1, 2, 3, 3].forEach((expected) => {
        assert(kill.onKill(player, monster('Snake')) === true, 'snake kill handled');
        eq(player.getStorageValue('tide.snakes'), expected, 'snake count capped');
    });
    [1, 2, 2].forEach((expected) => {
        kill.onKill(player, monster('Scorpion'));
        eq(player.getStorageValue('tide.scorpions'), expected, 'scorpion count capped');
    });
    assert(tide.southProgress(player).done === false, 'south not done before spider');
    kill.onKill(player, monster('Spider'));
    eq(player.getStorageValue('tide.spiders'), 1, 'spider counted');
    const south = tide.southProgress(player);
    assert(south.snakes === 3 && south.scorpions === 2 && south.spiders === 1 && south.done === true, 'south done');
    eq(player.getStorageValue('tide.pearl'), 0, 'pearl objective opens');
    assert(player._state.messages.some((m) => m === 'The southern wilds are quieter. A naga or crab on the north beach may hold the stolen Tide Pearl.'), 'pearl unlock message');
    assert(kill.onKill(player, monster('Pig')) === true, 'irrelevant kill accepted by event');
    eq(player.getStorageValue('tide.pearl'), 0, 'irrelevant kill does not advance pearl');

    // Naga grants the Tide Pearl, once.
    const effectsBefore = player._state.effects.length;
    assert(kill.onKill(player, monster('Naga')) === true, 'naga kill handled');
    eq(player.getItemCount(40309), 1, 'pearl granted');
    eq(player.getStorageValue('tide.pearl'), 1, 'pearl storage set');
    eq(player.getStorageValue('tide.done'), 0, 'done objective opened');
    assert(player._state.effects.length > effectsBefore && player._state.effects.includes(EFECTO.MAGIA_AZUL), 'pearl effect');
    assert(player._state.messages.some((m) => m === 'A luminous Tide Pearl tumbles free! Return it to Elder Tamarin.'), 'pearl message');
    assert(player._state.messages.some((m) => m.includes('The Tide Pearl is not lost') || m.includes('southern wilds')), 'quest messages present');
    kill.onKill(player, monster('Naga'));
    eq(player.getItemCount(40309), 1, 'second naga does not duplicate pearl');

    // Missing pearl reminder.
    player.removeItem(40309, 1);
    eq(player.getItemCount(40309), 0, 'pearl removed for reminder test');
    text = tide.elderGreetingText(player, 'fallback');
    assert(text.includes('Bring the Tide Pearl'), 'missing pearl reminder: ' + text);
    eq(player.getItemCount(40310), 0, 'no reward without pearl');
    eq(player._state.money, 0, 'no money without pearl');

    // Turn in to Elder: pearl consumed, circlet + 15 coins, done=1.
    player.addItem(40309, 1);
    const effectsBeforeTurnIn = player._state.effects.length;
    const thanks = tide.elderGreetingText(player, 'fallback');
    eq(player.getItemCount(40309), 0, 'pearl removed on turn-in');
    eq(player.getItemCount(40310), 1, 'circlet reward received');
    eq(player._state.money, 15, '15 jade coins reward');
    eq(player.getStorageValue('tide.done'), 1, 'done storage set');
    assert(player._state.effects.length > effectsBeforeTurnIn && player._state.effects.includes(EFECTO.MAGIA_AZUL), 'turn-in effect');
    assert(player._state.messages.some((m) => m === 'Quest complete: “The Tide Pearl”. You receive the Sunforged Circlet and 15 jade coins.'), 'completion message');
    assert(/circlet|Tide Pearl/i.test(thanks), 'thank-you text');
    assert(!/undefined|NaN/.test(thanks), 'thank-you has no undefined values');

    // No duplicate reward on repeated greeting / quest questions.
    const repeat = tide.elderGreetingText(player, 'fallback');
    assert(repeat.length > 0, 'repeat greeting text');
    eq(player.getItemCount(40310), 1, 'circlet not duplicated');
    eq(player._state.money, 15, 'money not duplicated');
    eq(player.getItemCount(40309), 0, 'pearl stays consumed');

    // Pack full when the pearl should drop: message asks for room and retries next kill.
    const p2 = createFakePlayer({ id: 5201 });
    login.onLogin(p2);
    tide.meetVillager(p2, 'elder');
    tide.meetVillager(p2, 'mango');
    tide.meetVillager(p2, 'pip');
    for (let i = 0; i < 3; i += 1) tide.onMonsterKill(p2, 'Snake');
    for (let i = 0; i < 2; i += 1) tide.onMonsterKill(p2, 'Scorpion');
    tide.onMonsterKill(p2, 'Spider');
    p2._state.full = true;
    assert(kill.onKill(p2, monster('Crab')) === true, 'pack full crab handled');
    eq(p2.getStorageValue('tide.pearl'), 0, 'pearl stays pending when pack full');
    assert(p2._state.messages.some((m) => /backpack is full/i.test(m) && /room/i.test(m)), 'pack full message asks for room');
    p2._state.full = false;
    kill.onKill(p2, monster('Crab'));
    eq(p2.getItemCount(40309), 1, 'pearl granted on retry');
    eq(p2.getStorageValue('tide.pearl'), 1, 'pearl storage set on retry');

    // Pack full when reward circlet is given: mention it gracefully.
    tide.meetVillager(p2, 'elder');
    p2._state.failAddIds.add(40310);
    const fullRewardText = tide.elderGreetingText(p2, 'fallback');
    assert(/backpack is full|full/i.test(fullRewardText) || p2._state.messages.some((m) => /backpack is full/i.test(m)), 'pack full reward mention');
    eq(p2.getStorageValue('tide.done'), 1, 'quest completed even if circlet packed full');

    // Hint helper covers all stages.
    const p3 = createFakePlayer({ id: 5202 });
    assert(tide.hintFor(p3, 'mango').toLowerCase().includes('tide pearl'), 'inactive hint');
    login.onLogin(p3);
    assert(tide.hintFor(p3, 'pip').toLowerCase().includes('tide pearl'), 'village hint');
    tide.meetVillager(p3, 'elder');
    tide.meetVillager(p3, 'mango');
    tide.meetVillager(p3, 'pip');
    assert(tide.hintFor(p3, 'mango').toLowerCase().includes('southern'), 'south hint');
    for (let i = 0; i < 3; i += 1) tide.onMonsterKill(p3, 'Snake');
    for (let i = 0; i < 2; i += 1) tide.onMonsterKill(p3, 'Scorpion');
    tide.onMonsterKill(p3, 'Spider');
    assert(tide.hintFor(p3, 'pip').toLowerCase().includes('north'), 'north hint');
    p3.addItem(40309, 1);
    p3.setStorageValue('tide.pearl', 1);
    p3.setStorageValue('tide.done', 0);
    assert(tide.hintFor(p3, 'pip').toLowerCase().includes('elder tamarin'), 'return hint');

    return 'login → village → south → pearl → turn-in + retries OK';
});

check('regiones: clasificación z-aware, códigos, aviso inicial y cambios', () => {
    const regions = require('../data/scripts/globalevents/regions.js');
    eq(regions.type, 'globalevent', 'regions type');
    eq(regions.name, 'regions', 'regions name');
    eq(regions.event, 'think', 'regions event');
    eq(regions.interval, 1000, 'regions interval');
    assert(typeof regions.onThink === 'function', 'regions onThink');
    assert(regions.REGION_CODES, 'REGION_CODES exported');
    const expectedCodes = {
        'Wukong Village': 1, 'North Beach': 2, 'Southern Wilds': 3,
        'East Meadow': 4, 'West Woods': 5, 'Island Paths': 6
    };
    Object.entries(expectedCodes).forEach(([name, code]) => {
        eq(regions.REGION_CODES[name], code, 'legacy region code ' + name);
    });
    const newNames = ['Village Cliffs', 'Highland Paths', 'Lion Savanna', 'Lion Peak',
        'Canopy Walk', 'Bear Den', 'Bear Hollow', 'Deep Den', 'Tide Grotto', 'Sunken Reef'];
    const newCodes = newNames.map((name) => regions.REGION_CODES[name]);
    assert(newCodes.every((code) => Number.isInteger(code) && code > 6), 'new region codes are stable integers > 6');
    eq(new Set(newCodes).size, newNames.length, 'new region codes unique');
    const cases = [
        // Surface floor z=7: village cliffs ring, then the four quarters / paths.
        [48, 48, 7, 'Village Cliffs'],
        [58, 38, 7, 'Village Cliffs'],
        [61, 48, 7, 'Village Cliffs'],
        [62, 48, 7, 'Island Paths'],
        [48, 32, 7, 'North Beach'],
        [90, 10, 7, 'North Beach'],
        [10, 64, 7, 'Southern Wilds'],
        [90, 64, 7, 'Southern Wilds'],
        [64, 40, 7, 'East Meadow'],
        [32, 40, 7, 'West Woods'],
        [48, 34, 7, 'Island Paths'],
        // Floor 6: Lion Savanna west, elevated town footprint, highland elsewhere.
        [48, 48, 6, 'Wukong Village'],
        [58, 48, 6, 'Wukong Village'],
        [48, 58, 6, 'Wukong Village'],
        [34, 48, 6, 'Lion Savanna'],
        [20, 40, 6, 'Lion Savanna'],
        [60, 48, 6, 'Highland Paths'],
        [70, 40, 6, 'Highland Paths'],
        // Floor 5: Lion Peak west, Canopy Walk east.
        [20, 48, 5, 'Lion Peak'],
        [34, 48, 5, 'Lion Peak'],
        [35, 48, 5, 'Canopy Walk'],
        [70, 40, 5, 'Canopy Walk'],
        // Underground floors z>=8: western bear caves and eastern tide grotto.
        [20, 48, 8, 'Bear Den'],
        [20, 48, 9, 'Bear Hollow'],
        [20, 48, 10, 'Deep Den'],
        [20, 48, 11, 'Bear Den'],
        [39, 48, 10, 'Deep Den'],
        [40, 48, 10, 'Tide Grotto'],
        [60, 40, 8, 'Tide Grotto'],
        [60, 40, 9, 'Sunken Reef'],
        [60, 40, 10, 'Tide Grotto'],
        [60, 40, 12, 'Tide Grotto'],
        // Lower / unknown floors.
        [48, 48, 4, 'Highland Paths'],
        [48, 48, 0, 'Highland Paths']
    ];
    cases.forEach(([x, y, z, expected]) => {
        eq(regions.regionAt(x, y, z), expected, 'region at ' + x + ',' + y + ',' + z);
    });
    // Two-argument compatibility defaults to the surface floor.
    eq(regions.regionAt(48, 48), 'Village Cliffs', 'two-argument default z=7');
    const oldGame = globalThis.Game;
    const p = createFakePlayer({ id: 5300 });
    p.__setPosition(48, 48, 7);
    globalThis.Game = { getPlayers: () => [p] };
    try {
        regions.onThink();
        eq(p._state.messages.length, 1, 'first tick announces once');
        eq(p._state.messages[0], 'Entering: Village Cliffs', 'first region message');
        eq(p.getStorageValue('region.current'), 'Village Cliffs', 'region.current stored');
        regions.onThink();
        eq(p._state.messages.length, 1, 'same region does not repeat');
        p.__setPosition(70, 20, 7);
        regions.onThink();
        eq(p._state.messages.length, 2, 'region change announces');
        eq(p._state.messages[1], 'Entering: North Beach', 'north message');
        eq(p.getStorageValue('region.current'), 'North Beach', 'region current updated');
        regions.onThink();
        eq(p._state.messages.length, 2, 'north does not repeat');

        const moves = [
            [70, 40, 7, 'East Meadow'],
            [20, 40, 7, 'West Woods'],
            [80, 70, 7, 'Southern Wilds'],
            [48, 34, 7, 'Island Paths'],
            [48, 48, 6, 'Wukong Village'],
            [48, 48, 5, 'Canopy Walk'],
            [20, 48, 6, 'Lion Savanna'],
            [20, 48, 5, 'Lion Peak'],
            [20, 48, 9, 'Bear Hollow'],
            [20, 48, 10, 'Deep Den'],
            [20, 48, 8, 'Bear Den'],
            [60, 48, 8, 'Tide Grotto'],
            [60, 48, 9, 'Sunken Reef'],
            [48, 48, 4, 'Highland Paths']
        ];
        moves.forEach(([x, y, z, expected], index) => {
            p.__setPosition(x, y, z);
            regions.onThink();
            eq(p._state.messages.length, 3 + index, 'announce ' + expected);
            eq(p._state.messages[2 + index], 'Entering: ' + expected, 'message ' + expected);
            eq(p.getStorageValue('region.current'), expected, 'storage ' + expected);
            // same position again is silent
            regions.onThink();
            eq(p._state.messages.length, 3 + index, 'no repeat ' + expected);
        });
        eq(p._state.messages.length, 16, 'all transitions announced once');

        // Missing methods must not crash and must not spam unrelated players.
        const inert = { getId: () => 5301 };
        const inert2 = { getId: () => 5302, getPosition: () => null };
        globalThis.Game = { getPlayers: () => [inert, inert2, p] };
        regions.onThink();
        eq(p._state.messages.length, 16, 'inert players do not spam');
    } finally {
        globalThis.Game = oldGame;
        if (oldGame === undefined) {
            delete globalThis.Game;
        }
    }
    return '16 regions + stable codes + one-shot messages OK';
});

check('NPC: saludo cuenta una vez, usa getName y keywords de misión', () => {
    const tide = require('../data/quests/tide.js');
    const ORDER = [
        ['Elder Tamarin', require('../data/npc/village/elder-tamarin.js'), 'elder'],
        ['Keeper Mango', require('../data/npc/village/keeper-mango.js'), 'mango'],
        ['Pip', require('../data/npc/village/pip.js'), 'pip']
    ];
    const say = (entry, player) => {
        let said = '';
        entry.say({ say: (text) => { said += String(text) + ' '; } }, player, []);
        return said.toLowerCase();
    };
    const player = createFakePlayer({ id: 5400 });
    tide.ensureQuest(player);
    ORDER.forEach(([name, mod, key], index) => {
        const greeting = mod.keywords[0];
        assert(greeting.greeting === true, name + ' greeting flag');
        const first = say(greeting, player);
        assert(first.length > 0, name + ' greeting text');
        eq(player.getStorageValue('tide.village'), index + 1, name + ' increments village once');
        eq(player.getStorageValue('tide.met.' + key), 1, name + ' met flag');
        const second = say(greeting, player);
        assert(second.length > 0, name + ' repeat greeting text');
        eq(player.getStorageValue('tide.village'), index + 1, name + ' repeat greeting does not count');
        assert(first.includes('tide pearl') || first.includes('south') || first.includes('north'), name + ' greeting mentions quest/direction');
    });
    assert(player._state.messages.some((m) => m.includes('Cull the serpents, scorpions and spiders there.')), 'third greeting unlocks south');
    eq(player.getStorageValue('tide.village'), 3, 'village complete after 3 greetings');
    // Quest keywords exist on all three and are state-aware.
    const states = [
        createFakePlayer({ id: 5401, storages: { 'tide.quest': 1, 'tide.village': 0 } }),
        createFakePlayer({
            id: 5402,
            storages: {
                'tide.quest': 1, 'tide.village': 3, 'tide.met.elder': 1, 'tide.met.mango': 1, 'tide.met.pip': 1,
                'tide.snakes': 0, 'tide.scorpions': 0, 'tide.spiders': 0
            }
        }),
        createFakePlayer({
            id: 5403,
            storages: {
                'tide.quest': 1, 'tide.village': 3, 'tide.met.elder': 1, 'tide.met.mango': 1, 'tide.met.pip': 1,
                'tide.snakes': 3, 'tide.scorpions': 2, 'tide.spiders': 1, 'tide.pearl': 0
            }
        })
    ];
    for (const [name, mod] of ORDER) {
        for (const word of ['quest', 'tide', 'pearl', 'elder', 'reward']) {
            const entry = mod.keywords.find((k) => matchesWords(k.words, [word]));
            assert(entry, name + ' missing keyword ' + word);
            for (const st of states) {
                const out = say(entry, st);
                assert(out.length > 0, name + ' empty reply for ' + word);
                assert(out.includes('tide pearl') || out.includes('circlet'), name + ' reply should mention quest: ' + out);
            }
        }
    }
    for (const [name, mod] of ORDER) {
        for (const word of ['canopy', 'cave', 'caves', 'grotto', 'peak', 'stairs', 'climb']) {
            const entry = mod.keywords.find((k) => matchesWords(k.words, [word]));
            assert(entry, name + ' missing vertical keyword ' + word);
            const out = say(entry, createFakePlayer({ id: 5450 }));
            assert(out.length > 0, name + ' empty reply for ' + word);
            assert(/canopy|grotto|cave|peak|stair|vine/.test(out), name + ' vertical reply for ' + word + ': ' + out);
        }
    }
    return 'one-time meetings + quest/vertical keywords OK';
});

// ---------------------------------------------------------------------------
// Vertical traversal: floorchange movement, climb action, Tide Grotto hints
// ---------------------------------------------------------------------------
check('floorchange: stepin teletransporta 40115/40116/40117 y ignora no jugadores', () => {
    const floorchange = require('../data/scripts/movements/floorchange.js');
    eq(floorchange.type, 'movement', 'floorchange type');
    eq(floorchange.event, 'stepin', 'floorchange event');
    eq(JSON.stringify(floorchange.ids), JSON.stringify([40115, 40116, 40117]), 'floorchange ids');
    const messages = {
        40115: 'You take the stone steps.',
        40116: 'You climb the vine.',
        40117: 'You slip into the tidal pool.'
    };
    const travelItem = (id, dest) => ({
        getId: () => id,
        getAttribute: (key) => (key === 'teleportDestination' ? dest : undefined)
    });
    Object.entries(messages).forEach(([idText, expectedMessage], index) => {
        const id = Number(idText);
        const p = createFakePlayer({ id: 5600 + index });
        const dest = { x: 40 + index, y: 50 + index, z: 6 - index };
        const item = travelItem(id, dest);
        assert(floorchange.onStepIn(p, item, { x: 1, y: 2, z: 7 }, { x: 1, y: 2, z: 7 }) === true,
            'stepin returns true for ' + id);
        eq(p._state.teleports.length, 1, 'teleport called for ' + id);
        eq(JSON.stringify(p._state.teleports[0]), JSON.stringify({
            x: Number(dest.x), y: Number(dest.y), z: Number(dest.z)
        }), 'teleport destination for ' + id);
        eq(p._state.messages[0], expectedMessage, 'traversal message for ' + id);
    });

    // Non-players are ignored (no teleport, no message).
    const nonPlayer = {
        isPlayer: () => false,
        teleported: false,
        teleportTo() { this.teleported = true; return true; },
        sendTextMessage() { throw new Error('non-player should not receive messages'); }
    };
    assert(floorchange.onStepIn(nonPlayer, travelItem(40116, { x: 1, y: 2, z: 5 })) === true,
        'non-player stepin still returns true');
    eq(nonPlayer.teleported, false, 'non-player not teleported');
    assert(floorchange.onStepIn(null, travelItem(40116, { x: 1, y: 2, z: 5 })) === true,
        'missing creature does not crash');
    assert(floorchange.onStepIn({}, travelItem(40116, { x: 1, y: 2, z: 5 })) === true,
        'creature without isPlayer does not crash');

    // Missing / malformed destination: graceful generic message, no teleport.
    const pMissing = createFakePlayer({ id: 5610 });
    assert(floorchange.onStepIn(pMissing, travelItem(40116, undefined)) === true, 'missing dest returns true');
    eq(pMissing._state.teleports.length, 0, 'missing dest does not teleport');
    assert(pMissing._state.messages.length === 1 && pMissing._state.messages[0].length > 0,
        'missing dest sends a generic message');
    const pBad = createFakePlayer({ id: 5611 });
    floorchange.onStepIn(pBad, travelItem(40117, { x: 'nope', y: 3, z: 9 }));
    eq(pBad._state.teleports.length, 0, 'malformed dest does not teleport');
    assert(pBad._state.messages[0].length > 0, 'malformed dest sends generic message');
    return '3 traversal ids + ignored non-players + missing dest OK';
});

check('climb: usar 40116 teletransporta y avisa; destino ausente no rompe', () => {
    const climb = require('../data/scripts/actions/climb.js');
    eq(climb.type, 'action', 'climb type');
    eq(JSON.stringify(climb.ids), JSON.stringify([40116]), 'climb ids');
    const item = {
        getId: () => 40116,
        getAttribute: (key) => (key === 'teleportDestination' ? { x: 44, y: 33, z: 5 } : undefined)
    };
    const p = createFakePlayer({ id: 5620 });
    assert(climb.onUse(p, item, null, null, null, false) === true, 'climb returns true');
    eq(p._state.teleports.length, 1, 'climb teleports');
    eq(JSON.stringify(p._state.teleports[0]), JSON.stringify({ x: 44, y: 33, z: 5 }), 'climb destination');
    eq(p._state.messages[0], 'You climb the vine.', 'climb message');
    assert(climb.onUse(p, { getId: () => 40116, getAttribute: () => undefined }) === true,
        'climb missing dest returns true');
    eq(p._state.teleports.length, 1, 'climb missing dest does not teleport');
    assert(p._state.messages.length === 2 && p._state.messages[1].length > 0, 'climb missing dest message');
    assert(climb.onUse(null, item) === true, 'climb null player safe');
    return 'climb valid/missing dest OK';
});

check('Tide Pearl: pistas tras el sur mencionan el Tide Grotto y cangrejos', () => {
    const tide = require('../data/quests/tide.js');
    const p = createFakePlayer({
        id: 5630,
        storages: {
            'tide.quest': 1, 'tide.village': 3,
            'tide.met.elder': 1, 'tide.met.mango': 1, 'tide.met.pip': 1,
            'tide.snakes': 3, 'tide.scorpions': 2, 'tide.spiders': 1,
            'tide.pearl': 0
        }
    });
    const hint = tide.hintFor(p, 'mango').toLowerCase();
    assert(hint.includes('tidal pool'), 'hint mentions tidal pool: ' + hint);
    assert(hint.includes('naga shrine'), 'hint mentions naga shrine: ' + hint);
    assert(hint.includes('tide grotto'), 'hint mentions Tide Grotto: ' + hint);
    assert(hint.includes('crab') || hint.includes('crabs'), 'hint mentions crabs: ' + hint);
    const elder = tide.elderGreetingText(p, 'fallback').toLowerCase();
    assert(elder.includes('tidal pool'), 'elder mentions tidal pool: ' + elder);
    assert(elder.includes('naga shrine'), 'elder mentions naga shrine: ' + elder);
    assert(elder.includes('tide grotto'), 'elder mentions Tide Grotto: ' + elder);
    assert(elder.includes('crab') || elder.includes('crabs'), 'elder mentions crabs: ' + elder);
    // A Crab killed in the Tide Grotto (same monster name) grants the pearl.
    const pCrab = createFakePlayer({
        id: 5631,
        storages: {
            'tide.quest': 1, 'tide.village': 3,
            'tide.met.elder': 1, 'tide.met.mango': 1, 'tide.met.pip': 1,
            'tide.snakes': 3, 'tide.scorpions': 2, 'tide.spiders': 1,
            'tide.pearl': 0
        }
    });
    assert(tide.onMonsterKill(pCrab, 'Crab') === true, 'grotto crab kill handled');
    eq(pCrab.getItemCount(40309), 1, 'grotto crab grants pearl');
    eq(pCrab.getStorageValue('tide.pearl'), 1, 'grotto crab sets pearl storage');
    eq(pCrab.getStorageValue('tide.done'), 0, 'grotto crab opens return stage');
    return 'Tide Grotto hints + crab pearl OK';
});

console.log('');
console.log('Resultado: ' + passed.length + ' PASS, ' + failed.length + ' FAIL');
if (failed.length > 0) {
    failed.forEach((f) => console.log('  - ' + f));
    process.exit(1);
}
console.log('WUKONG CONTENT VERIFY: PASS');
