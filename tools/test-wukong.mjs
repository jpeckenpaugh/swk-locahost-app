#!/usr/bin/env node
/**
 * Validación integral de Wukong Isle.
 *
 *     node tools/test-wukong.mjs      (o npm run test:isla)
 *
 * Comprueba, con los módulos del propio motor y sólo dependencias de Node:
 *   - config.js (claves y valores del contrato de Wukong);
 *   - definiciones de data/XML (vocación Monkey, aspectos 500/501-503/510-518,
 *     monturas vacías y grupos);
 *   - data/items/items.xml (rango 40001–49999, ids del contrato, cadáver 40205 y
 *     equipo 40301–40308 con sus ranuras);
 *   - client/jetyum/assets/things.json (dibujo de todos los objetos y aspectos;
 *     nameLift > 0 en los aspectos);
 *   - data/monsters/** (9 especies, hostiles/amistosas) y data/npc/** (3 NPC y
 *     sus módulos de diálogo);
 *   - data/world/island.map.json (96×96, carga con los tipos reales del motor,
 *     borde de agua, tierra conexa, templo, waypoints por comarca, NPCs en la
 *     aldea, spawns por especie/comarca, recogibles, reglas de props y que el
 *     mapa coincide con el generador determinista);
 *   - que no queden ids heredados en config ni en el mapa;
 *   - que tools/seed-wukong.mjs sea idempotente, siembre las 8 piezas de equipo
 *     más la mochila y las repare.
 *
 * Imprime PASS/FAIL y termina con código distinto de cero si algo falla.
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
const MapLoader = require('../engine/world/loader.js');
const { listModules, normalizeExports } = require('../engine/scripting/loader.js');
const config = require('../config.js');
const { generarIsla } = await import('../tools/generar-isla.mjs');

const AGUA = 40001;
const IDS_CONTRATO_SUELO = [40001, 40002, 40003, 40004, 40005, 40006, 40007, 40008, 40009,
    40010, 40011, 40012, 40013, 40014, 40015, 40016];
const IDS_CONTRATO_PROPS = [40101, 40102, 40103, 40104, 40105, 40106, 40107, 40108, 40109, 40110,
    40111, 40112, 40113, 40114, 40115, 40116, 40117, 40118, 40119];
const IDS_CONTRATO_RECOGIBLES = [40201, 40202, 40203, 40204];
const IDS_CONTRATO_CADAVER = [40205];
const IDS_CONTRATO_EQUIPO = [40301, 40302, 40303, 40304, 40305, 40306, 40307, 40308];
const IDS_CONTRATO_EXTRA = [40309, 40310];
const IDS_CONTRATO = [
    ...IDS_CONTRATO_SUELO, ...IDS_CONTRATO_PROPS, ...IDS_CONTRATO_RECOGIBLES,
    ...IDS_CONTRATO_CADAVER, ...IDS_CONTRATO_EQUIPO, ...IDS_CONTRATO_EXTRA
];
const RANGO_MIN = 40001;
const RANGO_MAX = 49999;

const PROPS_BLOQUEANTES = new Set([
    40101, 40102, 40103, 40104, 40106, 40107,
    40108, 40109, 40110, 40111, 40112, 40113, 40114, 40119
]);
const OBJETOS_RECORRIDO = new Set([40115, 40116, 40117]);
const RECOGIBLES = new Set([40202, 40203, 40204]);

const Z_SUPERFICIE = 7;
const Z_ALDEA = 6;
const Z_PICO = 5;
const SUELO_AGUA = 40001;
const SUELO_CUEVA_ROCA = 40011;
const SUELO_ROCA_ACANTILADO = 40016;
const SUELOS_NO_CAMINABLES = new Set([SUELO_AGUA, SUELO_CUEVA_ROCA, SUELO_ROCA_ACANTILADO]);
const SUELOS_PRADERA = new Set([40003, 40004, 40007, 40008, 40009]);

const SUELO_MUSGO = 40007;
const SUELO_SABANA = 40008;
const SUELO_ARBOLADO = 40009;
const PROPS_SUELO_PRADERA = new Set([40003, 40004, SUELO_MUSGO, SUELO_SABANA, SUELO_ARBOLADO]);
const HITOS_REGION = {
    north: { id: 40110, waypoint: 'northBeach', suelo: 40002, suelos: [40002, 40003, 40004] },
    south: { id: 40111, waypoint: 'southWilds', suelo: SUELO_MUSGO, suelos: [SUELO_MUSGO, 40004] },
    east: { id: 40113, waypoint: 'eastMeadow', suelo: SUELO_SABANA, suelos: [SUELO_SABANA, 40004] },
    west: { id: 40112, waypoint: 'westWoods', suelo: SUELO_ARBOLADO, suelos: [SUELO_ARBOLADO, 40003, 40004] }
};

const MONSTRUOS_HOSTILES = ['Snake', 'Scorpion', 'Spider', 'Naga', 'Crab'];
const MONSTRUOS_AMISTOSOS = ['Pig', 'Bull', 'Lion', 'Bear'];
const MONSTRUOS_ESPERADOS = [...MONSTRUOS_HOSTILES, ...MONSTRUOS_AMISTOSOS];
const REGION_POR_ESPECIE = {
    Naga: 'north', Crab: 'north',
    Snake: 'south', Scorpion: 'south', Spider: 'south',
    Pig: 'east', Bull: 'east',
    Lion: 'west', Bear: 'west'
};
const NPC_ESPERADOS = ['Elder Tamarin', 'Keeper Mango', 'Pip'];
const OUTFITS_REQUERIDOS = [500, 501, 502, 503, 510, 511, 512, 513, 514, 515, 516, 517, 518];
const RANURAS_EQUIPO = [
    ['head', 40301], ['body', 40302], ['legs', 40303], ['feet', 40304],
    ['necklace', 40305], ['hand', 40306], ['shield', 40307], ['ammo', 40308]
];

const resultado = { pass: 0, fail: 0, fallos: [] };

function check(nombre, fn) {
    try {
        const detalle = fn();
        resultado.pass += 1;
        console.log('PASS  ' + nombre + (detalle ? ' — ' + detalle : ''));
    } catch (error) {
        resultado.fail += 1;
        resultado.fallos.push(nombre + ': ' + (error && error.message ? error.message : String(error)));
        console.log('FAIL  ' + nombre + ' — ' + (error && error.message ? error.message : String(error)));
    }
}

function assert(condicion, mensaje) {
    if (!condicion) {
        throw new Error(mensaje);
    }
}

function igual(actual, esperado, nombre) {
    assert(actual === esperado, nombre + ': se esperaba ' + JSON.stringify(esperado) +
        ' y se obtuvo ' + JSON.stringify(actual));
}

function ruta(relativa) {
    return path.resolve(ROOT, relativa);
}

function idDeItem(it) {
    return Number(typeof it === 'object' && it !== null ? it.id : it);
}

function itemsDeTile(crudo) {
    return (crudo.items || []).map(idDeItem);
}

function attrsDeItem(it) {
    return (typeof it === 'object' && it !== null && it.attributes && typeof it.attributes === 'object')
        ? it.attributes : {};
}

function textoDeItem(it) {
    const text = attrsDeItem(it).text;
    return typeof text === 'string' ? text : '';
}

function entradasDeTile(crudo) {
    return (crudo.items || []).map((it) => ({ id: idDeItem(it), attributes: attrsDeItem(it), raw: it }));
}

function regionDe(x, y) {
    if (y <= 32) return 'north';
    if (y >= 64) return 'south';
    if (x >= 64) return 'east';
    if (x <= 32) return 'west';
    return 'center';
}

function regionCumple(x, y, region) {
    if (region === 'north') return y <= 32;
    if (region === 'south') return y >= 64;
    if (region === 'east') return x >= 64 && y > 32 && y < 64;
    if (region === 'west') return x <= 32 && y > 32 && y < 64;
    return false;
}

// ---------------------------------------------------------------------------
// 1. Configuración
// ---------------------------------------------------------------------------
check('config.js carga y declara la identidad de Wukong', () => {
    assert(config && typeof config === 'object', 'config.js no exporta un objeto');
    igual(config.serverName, 'Wukong Isle', 'serverName');
    igual(config.defaultLanguage, 'en', 'defaultLanguage');
    igual(config.worldType, 'no-pvp', 'worldType');
    igual(config.utopia, true, 'utopia');
    igual(config.softDeath, true, 'softDeath');
    igual(config.mapName, 'island', 'mapName');
    igual(config.mapFile, null, 'mapFile');
    igual(config.dataDirectory, 'data', 'dataDirectory');
    igual(config.clientDirectory, 'client', 'clientDirectory');
    igual(config.itemsXml, 'data/items/items.xml', 'itemsXml');
    igual(config.vocationsXml, 'data/XML/vocations.js', 'vocationsXml');
    igual(config.outfitsXml, 'data/XML/outfits.js', 'outfitsXml');
    igual(config.mountsXml, 'data/XML/mounts.js', 'mountsXml');
    igual(config.groupsXml, 'data/XML/groups.js', 'groupsXml');
    igual(config.npcDirectory, 'data/npc', 'npcDirectory');
    igual(config.scriptsDirectory, 'data/scripts', 'scriptsDirectory');
    igual(config.monstersDirectory, 'data/monsters', 'monstersDirectory');
    igual(config.worldDirectory, 'data/world', 'worldDirectory');
    igual(config.visibleTilesX, 21, 'visibleTilesX');
    igual(config.visibleTilesY, 11, 'visibleTilesY');
    igual(config.viewFloorsBelow, 2, 'viewFloorsBelow');
    igual(config.viewFloorsAbove, 2, 'viewFloorsAbove');
    igual(config.enginePort, 8081, 'enginePort');
    igual(config.webPort, 8000, 'webPort');
    igual(config.localWebPort, 8000, 'localWebPort');
    igual(config.maxPlayers, 10, 'maxPlayers');
    igual(config.localPlayerMode, true, 'localPlayerMode');
    igual(config.useDatabase, true, 'useDatabase');
    igual(config.databaseFile, 'data/wukong.db', 'databaseFile');
    igual(config.autoCreateAccounts, false, 'autoCreateAccounts');
    igual(config.autoCreateCharacters, false, 'autoCreateCharacters');
    igual(config.autosaveIntervalMs, 60000, 'autosaveIntervalMs');
    igual(config.newPlayerLevel, 1, 'newPlayerLevel');
    igual(config.newPlayerTownId, 1, 'newPlayerTownId');
    igual(config.newPlayerContainerId, 40201, 'newPlayerContainerId');
    igual(JSON.stringify(config.starterLooks), JSON.stringify({ '1/male': 500, '1/female': 500 }), 'starterLooks');
    igual(config.deathDropInventory, false, 'deathDropInventory');
    igual(config.deathItemLoss, false, 'deathItemLoss');
    igual(Array.isArray(config.commonLootItems) && config.commonLootItems.length, 0, 'commonLootItems vacío');
    igual(Array.isArray(config.bedItems) && config.bedItems.length, 0, 'bedItems vacío');
    igual(config.corpseFallbackId, 40205, 'corpseFallbackId');
    igual(config.playerCorpseId, 40205, 'playerCorpseId');
    igual(config.depotItemId, 40203, 'depotItemId');
    igual(config.attributes && config.attributes.enabled, false, 'attributes.enabled');
    igual(config.scriptingEnabled, true, 'scriptingEnabled');
    igual(config.moneyItemId, 40204, 'moneyItemId');
    assert(Array.isArray(config.coinTypes) && config.coinTypes.length === 1 &&
        Number(config.coinTypes[0].id) === 40204 && Number(config.coinTypes[0].value) === 1,
        'coinTypes debe ser [{ id: 40204, value: 1 }]');
    return 'claves del contrato OK';
});

// ---------------------------------------------------------------------------
// 2. Definiciones de data/XML
// ---------------------------------------------------------------------------
let vocacionesMap = null;
let aspectosMap = null;
check('vocations.js: None (0) y una única vocación jugable Monkey (1)', () => {
    const bruto = require('../data/XML/vocations.js');
    assert(Array.isArray(bruto), 'vocations.js debe exportar un array');
    igual(bruto.length, 2, 'número de vocaciones');
    igual(bruto[0].id, 0, 'id de None');
    igual(bruto[0].name, 'None', 'nombre de None');
    igual(bruto[1].id, 1, 'id de Monkey');
    igual(bruto[1].name, 'Monkey', 'nombre de Monkey');
    igual(bruto[1].description, 'a monkey', 'descripción de Monkey');
    igual(Number(bruto[1].clientId), 1, 'clientId de Monkey');
    igual(Number(bruto[1].fromVoc), 1, 'fromVoc de Monkey (base, no promoción)');
    vocacionesMap = Definiciones.loadVocations(ruta(config.vocationsXml));
    assert(vocacionesMap.has(0) && vocacionesMap.has(1), 'loadVocations debe tener las vocaciones 0 y 1');
    igual(vocacionesMap.size, 2, 'tamaño de vocaciones cargadas');
    const jugables = [...vocacionesMap.values()].filter((v) => v.id !== 0 &&
        (v.fromVoc === undefined || Number(v.fromVoc) === Number(v.id)));
    igual(jugables.length, 1, 'vocaciones base jugables');
    igual(jugables[0].name, 'Monkey', 'nombre de la vocación jugable');
    assert(![...vocacionesMap.values()].some((v) => v.needPremium === true), 'no debe haber vocaciones premium');
    return 'vocaciones cargadas: ' + vocacionesMap.size;
});

check('outfits.js: Sun Wukong (500) y aspectos de criatura/NPC 501–503 y 510–518', () => {
    const bruto = require('../data/XML/outfits.js');
    assert(Array.isArray(bruto), 'outfits.js debe exportar un array');
    const porId = new Map(bruto.map((o) => [Number(o.id), o]));
    const faltan = OUTFITS_REQUERIDOS.filter((id) => !porId.has(id));
    assert(faltan.length === 0, 'faltan aspectos en outfits.js: ' + faltan.join(', '));
    const sun = porId.get(500);
    igual(sun.name, 'Sun Wukong', 'nombre del aspecto 500');
    igual(sun.sex, 'any', 'sex de 500');
    igual(sun.player, true, 'player de 500');
    igual(sun.premium, false, 'premium de 500');
    igual(sun.unlocked, true, 'unlocked de 500');
    igual(sun.enabled, true, 'enabled de 500');
    assert(Array.isArray(sun.addons) && sun.addons.length === 0, 'addons de 500 debe estar vacío');
    OUTFITS_REQUERIDOS.filter((id) => id !== 500).forEach((id) => {
        const o = porId.get(id);
        igual(o.player, false, 'player de ' + id);
        assert(Array.isArray(o.addons) && o.addons.length === 0, 'addons de ' + id + ' debe estar vacío');
    });
    aspectosMap = Definiciones.loadOutfits(ruta(config.outfitsXml));
    OUTFITS_REQUERIDOS.forEach((id) => {
        assert(aspectosMap.has(id), 'el aspecto ' + id + ' no está cargado');
    });
    igual(aspectosMap.get(500).name, 'Sun Wukong', 'nombre cargado de 500');
    igual(aspectosMap.get(500).player, true, 'player cargado de 500');
    return OUTFITS_REQUERIDOS.length + ' aspectos requeridos';
});

check('mounts.js vacío, grupos válidos y carpetas de contenido presentes', () => {
    const monturasBruto = require('../data/XML/mounts.js');
    assert(Array.isArray(monturasBruto) && monturasBruto.length === 0, 'mounts.js debe exportar []');
    const monturas = Definiciones.loadMounts(ruta(config.mountsXml));
    igual(monturas.size, 0, 'monturas cargadas');
    const grupos = Definiciones.loadGroups(ruta(config.groupsXml));
    assert(grupos.has(1) && grupos.get(1).name === 'player' && grupos.get(1).access === false,
        'el grupo 1 debe ser player sin acceso');
    assert(grupos.has(6), 'debe existir el grupo 6 (god)');
    for (const dir of ['scriptsDirectory', 'monstersDirectory', 'npcDirectory']) {
        assert(fs.existsSync(ruta(config[dir])), 'no existe la carpeta ' + config[dir]);
    }
    const npcsRuta = ruta(path.join(config.npcDirectory, 'npcs.xml'));
    assert(fs.existsSync(npcsRuta), 'falta data/npc/npcs.xml');
    return grupos.size + ' grupos, 0 monturas';
});

// ---------------------------------------------------------------------------
// 3. NPCs (npcs.xml + módulos de diálogo)
// ---------------------------------------------------------------------------
let npcsXml = null;
let npcDialogue = new Map();
let npcTypes = new Map();
check('npcs.xml define los 3 NPC de la aldea y sus módulos de diálogo existen', () => {
    const npcsRuta = ruta(path.join(config.npcDirectory, 'npcs.xml'));
    npcsXml = Xml.loadNpcs(npcsRuta);
    assert(npcsXml.size >= NPC_ESPERADOS.length,
        'npcs.xml debe definir al menos ' + NPC_ESPERADOS.length + ' NPCs (tiene ' + npcsXml.size + ')');
    npcDialogue = new Map();
    NPC_ESPERADOS.forEach((name) => {
        const def = npcsXml.get(name);
        assert(def, 'npcs.xml no define al NPC "' + name + '"');
        assert(def.module, 'el NPC "' + name + '" no declara module');
        const moduloRel = String(def.module).replace(/\.js$/, '');
        const archivo = ruta(path.join(config.npcDirectory, moduloRel + '.js'));
        assert(fs.existsSync(archivo), 'falta el módulo de diálogo de ' + name + ': ' +
            path.relative(ROOT, archivo));
        delete require.cache[require.resolve(archivo)];
        const mod = require(archivo);
        assert(mod && mod.type === 'npc', 'el módulo de ' + name + ' debe exportar type: "npc"');
        igual(mod.name, name, 'nombre del módulo de ' + name);
        assert(Array.isArray(mod.keywords) && mod.keywords.length > 0,
            'el NPC ' + name + ' no tiene keywords');
        npcDialogue.set(name, mod);
        npcTypes.set(name, { ...def, dialogue: mod });
    });
    return npcTypes.size + ' NPCs con diálogo';
});

// ---------------------------------------------------------------------------
// 4. Monstruos (data/monsters/**)
// ---------------------------------------------------------------------------
let monsterTypes = new Map();
check('data/monsters define las 9 especies con hostilidad y atacabilidad correctas', () => {
    const dir = ruta(config.monstersDirectory);
    monsterTypes = new Map();
    if (fs.existsSync(dir)) {
        listModules(dir).forEach((archivo) => {
            delete require.cache[require.resolve(archivo)];
            const exported = require(archivo);
            normalizeExports(exported).forEach((def) => {
                if (def && def.type === 'monster' && typeof def.name === 'string' && def.name) {
                    monsterTypes.set(def.name, def);
                }
            });
        });
    }
    const faltan = MONSTRUOS_ESPERADOS.filter((name) => !monsterTypes.has(name));
    assert(faltan.length === 0, 'faltan definiciones de monstruo en data/monsters: ' + faltan.join(', '));
    MONSTRUOS_HOSTILES.forEach((name) => {
        const def = monsterTypes.get(name);
        assert(def.flags && def.flags.hostile === true, name + ' debe tener flags.hostile === true');
        assert(def.flags.attackable !== false, name + ' debe ser atacable (flags.attackable !== false)');
    });
    MONSTRUOS_AMISTOSOS.forEach((name) => {
        const def = monsterTypes.get(name);
        assert(def.flags && def.flags.hostile === false, name + ' debe tener flags.hostile === false');
        assert(def.flags.attackable === false, name + ' debe tener flags.attackable === false');
    });
    return [...monsterTypes.keys()].join(', ');
});

// ---------------------------------------------------------------------------
// 5. items.xml
// ---------------------------------------------------------------------------
let itemTypes = null;
check('items.xml carga, ids en 40001–49999 y contiene los ids del contrato', () => {
    const itemsRuta = ruta(config.itemsXml);
    assert(fs.existsSync(itemsRuta),
        'falta ' + config.itemsXml + ' (lo genera el agente de arte; ejecuta npm run arte:importar)');
    itemTypes = Xml.loadItems(itemsRuta);
    assert(itemTypes.size > 0, 'items.xml no define ningún objeto');
    const fuera = [...itemTypes.keys()].filter((id) => id < RANGO_MIN || id > RANGO_MAX);
    assert(fuera.length === 0, 'ids de items.xml fuera de 40001–49999: ' + fuera.slice(0, 10).join(', '));
    const faltan = IDS_CONTRATO.filter((id) => !itemTypes.has(id));
    assert(faltan.length === 0, 'faltan ids del contrato en items.xml: ' + faltan.join(', '));
    assert(itemTypes.size >= IDS_CONTRATO.length,
        'items.xml debería tener al menos ' + IDS_CONTRATO.length + ' objetos (tiene ' + itemTypes.size + ')');
    // El cadáver genérico (40205), el equipamiento (40301–40308) y los extras
    // 40309–40310 deben estar.
    assert(itemTypes.has(40205), 'falta el cadáver genérico 40205 en items.xml');
    IDS_CONTRATO_EQUIPO.forEach((id) => assert(itemTypes.has(id), 'falta el equipo ' + id + ' en items.xml'));
    IDS_CONTRATO_EXTRA.forEach((id) => assert(itemTypes.has(id), 'falta el objeto extra ' + id + ' en items.xml'));
    return itemTypes.size + ' objetos';
});

function ranuraDe(definicion) {
    const attrs = (definicion && definicion.attributes) || {};
    const weaponType = attrs.weaponType ? String(attrs.weaponType) : null;
    if (weaponType === 'shield') return 'shield';
    if (attrs.slotType) return String(attrs.slotType);
    if (weaponType === 'ammunition') return 'ammo';
    return weaponType ? 'hand' : null;
}
check('equipo 40301–40308 ocupa las ranuras esperadas y 40205 es el cadáver', () => {
    assert(itemTypes, 'items.xml no cargado');
    RANURAS_EQUIPO.forEach(([slot, id]) => {
        const def = itemTypes.get(id);
        assert(def, 'falta el objeto de equipo ' + id);
        igual(ranuraDe(def), slot, 'ranura de ' + id + ' (' + def.name + ')');
    });
    const equipo = new Set(IDS_CONTRATO_EQUIPO);
    assert(equipo.size === 8, 'deben ser 8 piezas de equipo');
    assert(itemTypes.has(40205), 'falta el cadáver 40205');
    return RANURAS_EQUIPO.map(([slot, id]) => slot + '=' + id).join(', ') + ', cadáver=40205';
});

// ---------------------------------------------------------------------------
// 6. things.json (arte del cliente)
// ---------------------------------------------------------------------------
let things = null;
function listaDeThings(categoria) {
    if (!things) return [];
    const valor = things[categoria];
    if (Array.isArray(valor)) return valor;
    if (valor && typeof valor === 'object') {
        return Object.keys(valor).map((k) => (valor[k] && valor[k].id === undefined
            ? { id: Number(k), ...valor[k] } : valor[k]));
    }
    return [];
}
check('things.json existe con dibujo para todos los objetos y aspectos con nameLift', () => {
    const rutaThings = ruta(path.join(config.clientDirectory, 'jetyum', 'assets', 'things.json'));
    assert(fs.existsSync(rutaThings),
        'falta client/jetyum/assets/things.json (lo genera el arte de Wukong; ejecuta npm run arte:importar)');
    things = JSON.parse(fs.readFileSync(rutaThings, 'utf8'));
    if (things.format !== undefined) {
        igual(things.format, 'jetyum-things', 'formato de things.json');
    }
    const cosas = listaDeThings('items');
    const idsCosas = new Set(cosas.map((c) => Number(c.id)));
    assert(idsCosas.size > 0, 'things.json no tiene objetos');
    if (itemTypes) {
        const faltan = [...itemTypes.keys()].filter((id) => !idsCosas.has(id));
        assert(faltan.length === 0, 'things.json no tiene dibujo para los objetos: ' +
            faltan.slice(0, 12).join(', ') + (faltan.length > 12 ? '…' : ''));
    }
    [40205, ...IDS_CONTRATO_EQUIPO, ...IDS_CONTRATO_EXTRA].forEach((id) => {
        assert(idsCosas.has(id), 'things.json no tiene dibujo para el objeto ' + id);
    });

    const aspectos = listaDeThings('outfits');
    const porId = new Map(aspectos.map((o) => [Number(o.id), o]));
    OUTFITS_REQUERIDOS.forEach((id) => {
        const o = porId.get(id);
        assert(o, 'things.json no tiene el aspecto (outfit) ' + id);
        const lift = Number(o.flags && o.flags.nameLift);
        assert(Number.isFinite(lift) && lift > 0, 'el aspecto ' + id + ' necesita flags.nameLift > 0');
    });
    const wukong = porId.get(500);
    assert(wukong.flags && wukong.flags.hd === true, 'el aspecto 500 debe llevar la bandera hd');
    return idsCosas.size + ' objetos, ' + aspectos.length + ' aspectos, 13 con nameLift';
});

// ---------------------------------------------------------------------------
// 7. Mapa de la isla
// ---------------------------------------------------------------------------
let mapa = null;
let mapaRuta = null;
let mapaJson = null;
let porClave = null;
let vistosGrafo = null;

function clave3(x, y, z) {
    return x + ',' + y + ',' + z;
}

function rawTile(x, y, z) {
    return porClave ? (porClave.get(clave3(x, y, z)) || null) : null;
}

function entradasEn(x, y, z) {
    const t = rawTile(x, y, z);
    return t ? entradasDeTile(t) : [];
}

function groundEn(x, y, z) {
    const t = rawTile(x, y, z);
    return t ? Number(t.ground) : null;
}

function esCaminable3(x, y, z) {
    if (!mapa || !mapa.inBounds(x, y, z)) return false;
    if (!mapa.isWalkable(x, y, z)) return false;
    const g = mapa.getGround(x, y, z);
    return !!(g && !SUELOS_NO_CAMINABLES.has(g.typeId));
}

function esPZ3(x, y, z) {
    const t = mapa ? mapa.getTile(x, y, z) : null;
    return !!(t && t.isProtectionZone());
}

function esTrigger3(x, y, z) {
    return entradasEn(x, y, z).some((e) => OBJETOS_RECORRIDO.has(e.id));
}

function destinosDeTrigger(x, y, z) {
    return entradasEn(x, y, z)
        .filter((e) => OBJETOS_RECORRIDO.has(e.id))
        .map((e) => e.attributes && e.attributes.teleportDestination)
        .filter((d) => d && Number.isFinite(Number(d.x)) && Number.isFinite(Number(d.y)) && Number.isFinite(Number(d.z)))
        .map((d) => ({ x: Number(d.x), y: Number(d.y), z: Number(d.z) }));
}

function calcularVistos() {
    if (vistosGrafo) return vistosGrafo;
    assert(mapa, 'mapa no cargado');
    const inicio = mapa.getWaypoint('temple');
    assert(inicio && esCaminable3(inicio.x, inicio.y, inicio.z), 'el templo no es transitable');
    const vistos = new Set([clave3(inicio.x, inicio.y, inicio.z)]);
    const cola = [[inicio.x, inicio.y, inicio.z]];
    while (cola.length) {
        const [x, y, z] = cola.shift();
        const destinos = [];
        destinosDeTrigger(x, y, z).forEach((d) => destinos.push([d.x, d.y, d.z]));
        for (let dy = -1; dy <= 1; dy += 1) {
            for (let dx = -1; dx <= 1; dx += 1) {
                if (!dx && !dy) continue;
                const nx = x + dx;
                const ny = y + dy;
                if (!mapa.inBounds(nx, ny, z)) continue;
                if (!esCaminable3(nx, ny, z)) continue;
                if (!mapa.canWalk({ x, y, z }, { x: nx, y: ny, z }).allowed) continue;
                destinos.push([nx, ny, z]);
            }
        }
        for (const [nx, ny, nz] of destinos) {
            if (!esCaminable3(nx, ny, nz)) continue;
            const k = clave3(nx, ny, nz);
            if (vistos.has(k)) continue;
            vistos.add(k);
            cola.push([nx, ny, nz]);
        }
    }
    vistosGrafo = vistos;
    return vistos;
}

function adyacenteVisitado(x, y, z) {
    const vistos = calcularVistos();
    return [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .some(([dx, dy]) => vistos.has(clave3(x + dx, y + dy, z)));
}

function esCeldaRecogible(e) {
    return RECOGIBLES.has(e.id);
}

check('island.map.json multi-planta (96×96) carga y valida con loader, monstruos y NPCs reales', () => {
    mapaRuta = config.mapFile
        ? ruta(config.mapFile)
        : ruta(path.join(config.worldDirectory, (config.mapName || 'island') + '.map.json'));
    assert(fs.existsSync(mapaRuta), 'falta el mapa ' + path.relative(ROOT, mapaRuta));
    assert(itemTypes, 'no se pudo cargar items.xml; el mapa no se puede validar');
    assert(monsterTypes.size > 0, 'no se pudieron cargar los monstruos; el mapa no se puede validar');
    assert(npcTypes.size > 0, 'no se pudieron cargar los NPCs; el mapa no se puede validar');
    mapaJson = JSON.parse(fs.readFileSync(mapaRuta, 'utf8'));
    porClave = new Map(mapaJson.tiles.map((t) => [clave3(Number(t.x), Number(t.y), Number(t.z)), t]));
    const cargado = MapLoader.loadMap(mapaRuta, {
        itemTypes: itemTypes,
        monsterTypes: monsterTypes,
        npcTypes: npcTypes
    });
    if (!cargado.report.ok) {
        throw new Error('el mapa tiene errores:\n' + cargado.report.format());
    }
    mapa = cargado.map;
    assert(mapa, 'loadMap no devolvió mapa');
    igual(Number(mapaJson.width), 96, 'ancho');
    igual(Number(mapaJson.height), 96, 'alto');
    igual(Number(mapaJson.floors), 16, 'plantas');
    const def = mapaJson.defaultGround || {};
    igual(Number(def['7']), SUELO_AGUA, 'defaultGround z7');
    igual(Number(def['8']), SUELO_CUEVA_ROCA, 'defaultGround z8');
    igual(Number(def['9']), SUELO_CUEVA_ROCA, 'defaultGround z9');
    igual(Number(def['10']), SUELO_CUEVA_ROCA, 'defaultGround z10');
    assert(def['5'] === undefined && def['6'] === undefined,
        'z5 y z6 no deben declarar suelo por defecto (aire)');
    igual(Number(mapaJson.fallbackGround), SUELO_AGUA, 'fallbackGround');
    const plantas = [...new Set(mapaJson.tiles.map((t) => Number(t.z)))].sort((a, b) => a - b);
    for (const z of [5, 6, 7, 8, 9, 10]) {
        assert(plantas.includes(z), 'el mapa no tiene casillas explícitas en z' + z);
    }
    const ajenas = plantas.filter((z) => ![5, 6, 7, 8, 9, 10].includes(z));
    assert(ajenas.length === 0, 'plantas inesperadas con casillas: ' + ajenas.join(', '));
    igual(mapaJson.name, 'Wukong Isle', 'nombre del mapa');
    return mapaJson.name + ' ' + mapa.width + 'x' + mapa.height + ', z=' + plantas.join(',') +
        ', ' + mapaJson.tiles.length + ' casillas';
});

check('el mapa coincide con el generador determinista tools/generar-isla.mjs', () => {
    assert(mapaJson, 'mapa no cargado');
    const generado = generarIsla();
    delete generado._stats;
    igual(JSON.stringify(generado), JSON.stringify(mapaJson),
        'island.map.json está desactualizado respecto a tools/generar-isla.mjs; vuelve a ejecutar el generador');
    return 'mapa reproducible byte a byte';
});

check('superficie z7: perímetro y margen de 4 casillas de agua; isla y acantilados', () => {
    assert(mapa, 'mapa no cargado');
    const margen = 4;
    for (let y = 0; y < mapa.height; y += 1) {
        for (let x = 0; x < mapa.width; x += 1) {
            if (x >= margen && y >= margen && x < mapa.width - margen && y < mapa.height - margen) continue;
            const g = mapa.getGround(x, y, 7);
            igual(g && g.typeId, SUELO_AGUA, 'borde z7 en (' + x + ',' + y + ')');
        }
    }
    const z7 = mapaJson.tiles.filter((t) => t.z === 7);
    let maxRadio = 0;
    z7.forEach((t) => { maxRadio = Math.max(maxRadio, Math.hypot(t.x - 48, t.y - 48)); });
    assert(z7.length >= 3500, 'z7 debería tener al menos 3500 casillas explícitas, tiene ' + z7.length);
    assert(maxRadio <= 40, 'tierra z7 demasiado lejos del centro (radio ' + maxRadio.toFixed(2) + ')');
    const cliff = z7.filter((t) => t.ground === SUELO_ROCA_ACANTILADO).length;
    assert(cliff > 0, 'z7 debe tener roca de acantilado 40016 bajo las mesetas');
    return z7.length + ' casillas z7, radio máx. ' + maxRadio.toFixed(1) + ', acantilado×' + cliff;
});

check('suelos z7 por comarca: musgo 40007 sur, sabana 40008 este, ámbar 40009 oeste', () => {
    assert(mapaJson, 'mapa no cargado');
    const cuenta = {};
    mapaJson.tiles.filter((t) => t.z === 7).forEach((t) => {
        const r = regionDe(t.x, t.y);
        cuenta[r] = cuenta[r] || {};
        cuenta[r][t.ground] = (cuenta[r][t.ground] || 0) + 1;
    });
    const n = (region, ground) => (cuenta[region] && cuenta[region][ground]) || 0;

    assert(n('south', SUELO_MUSGO) > 0, 'el sur z7 no usa musgo 40007');
    assert(n('south', SUELO_MUSGO) > n('south', 40004),
        'el sur z7 debe tener más musgo 40007 que flores 40004');
    assert(n('south', 40003) === 0, 'el sur z7 no debe usar hierba antigua 40003');

    assert(n('east', SUELO_SABANA) > 0, 'el este z7 no usa sabana 40008');
    assert(n('east', SUELO_SABANA) > n('east', 40004),
        'el este z7 debe tener más sabana 40008 que flores 40004');
    assert(n('east', 40003) === 0, 'el este z7 no debe usar hierba antigua 40003');

    assert(n('west', SUELO_ARBOLADO) > 0, 'el oeste z7 no usa bosque ámbar 40009');
    assert(n('west', SUELO_ARBOLADO) > n('west', 40004),
        'el oeste z7 debe tener más bosque ámbar 40009 que flores 40004');
    assert(n('west', 40003) === 0, 'el oeste z7 no debe usar hierba antigua 40003');

    assert(n('north', 40002) > n('north', 40003) + n('north', 40004),
        'el norte z7 debe seguir siendo playa de arena 40002');
    assert(n('center', 40003) > 0 && n('center', 40004) > 0,
        'el centro z7 debe seguir usando hierba 40003 y flores 40004');
    const nuevosNorteCentro = ['north', 'center'].reduce((total, r) =>
        total + n(r, SUELO_MUSGO) + n(r, SUELO_SABANA) + n(r, SUELO_ARBOLADO), 0);
    assert(nuevosNorteCentro === 0, 'los suelos nuevos no deben aparecer en norte/centro z7');
    return 'sur 40007×' + n('south', SUELO_MUSGO) + '/40004×' + n('south', 40004) +
        '; este 40008×' + n('east', SUELO_SABANA) + '/40004×' + n('east', 40004) +
        '; oeste 40009×' + n('west', SUELO_ARBOLADO) + '/40004×' + n('west', 40004) +
        '; centro 40003×' + n('center', 40003) + '/40004×' + n('center', 40004) +
        '; norte arena×' + n('north', 40002);
});

check('templo z6: [48,48,6], PZ de aldea en z6 y roca de acantilado bajo la aldea en z7', () => {
    assert(mapa && mapaJson, 'mapa no cargado');
    const templo = mapa.getWaypoint('temple');
    assert(templo, 'falta waypoint temple');
    igual(templo.x, 48, 'templo x');
    igual(templo.y, 48, 'templo y');
    igual(templo.z, Z_ALDEA, 'templo z');
    const ciudad = (mapaJson.towns || []).find((t) => Number(t.id) === 1);
    assert(ciudad && Array.isArray(ciudad.temple), 'falta ciudad 1 con templo');
    igual(Number(ciudad.temple[0]), 48, 'templo ciudad x');
    igual(Number(ciudad.temple[1]), 48, 'templo ciudad y');
    igual(Number(ciudad.temple[2]), Z_ALDEA, 'templo ciudad z');
    const tile = mapa.getTile(48, 48, Z_ALDEA);
    assert(tile, 'el templo z6 no tiene tile explícito');
    assert(mapa.isWalkable(48, 48, Z_ALDEA), 'el templo z6 no es transitable');
    assert(!tile.hasBlockingItem(), 'el templo z6 tiene un prop bloqueante');
    assert(tile.isProtectionZone(), 'el templo z6 no está en zona de protección');
    igual(tile.ground.typeId, 40006, 'suelo del templo z6');

    const pz = mapaJson.tiles.filter((t) => Array.isArray(t.flags) && t.flags.includes('protectionZone'));
    assert(pz.length >= 350, 'la PZ de la aldea z6 parece demasiado pequeña (' + pz.length + ')');
    pz.forEach((t) => igual(t.z, Z_ALDEA, 'tile con protectionZone fuera de z6 en (' + t.x + ',' + t.y + ',' + t.z + ')'));
    // La huella de la aldea debe incluir piedra, caminos y hierba/flores.
    const z6pz = pz.map((t) => rawTile(t.x, t.y, Z_ALDEA));
    const suelos = new Set(z6pz.map((t) => t.ground));
    for (const g of [40006, 40005, 40003, 40004]) {
        assert(suelos.has(g), 'la aldea z6 no usa el suelo ' + g);
    }
    // Roca de acantilado en z7 bajo la huella de la aldea, salvo 4 escaleras.
    let excepciones = 0;
    z6pz.forEach((t) => {
        const c7 = rawTile(t.x, t.y, 7);
        assert(c7, 'falta casilla z7 bajo la aldea en (' + t.x + ',' + t.y + ')');
        if (c7.ground === SUELO_ROCA_ACANTILADO) return;
        const esEscalera = entradasDeTile(c7).some((e) => e.id === 40115);
        assert(esEscalera, 'z7 bajo la aldea no es acantilado ni escalera en (' + t.x + ',' + t.y + ')');
        excepciones += 1;
    });
    igual(excepciones, 4, 'casillas de escalera z7 bajo la aldea');
    return 'PZ z6×' + pz.length + ', acantilado z7 con 4 escaleras';
});

check('sabana de los leones z6 y cima z5: suelos, límites x<=34 y acantilado inferior', () => {
    assert(mapa && mapaJson, 'mapa no cargado');
    const z6 = mapaJson.tiles.filter((t) => t.z === Z_ALDEA);
    const sabana = z6.filter((t) => !(Array.isArray(t.flags) && t.flags.includes('protectionZone')));
    assert(sabana.length >= 100, 'la sabana z6 parece vacía (' + sabana.length + ')');
    sabana.forEach((t) => {
        assert(t.x <= 34, 'la sabana z6 debe quedarse en x<=34, hay casilla en x=' + t.x);
        assert([40008, 40004, 40003].includes(t.ground),
            'suelo inesperado en sabana z6 (' + t.x + ',' + t.y + '): ' + t.ground);
    });
    const cuentaSabana = (g) => sabana.filter((t) => t.ground === g).length;
    assert(cuentaSabana(40008) > cuentaSabana(40004) + cuentaSabana(40003),
        'la sabana 40008 debe dominar la meseta z6');
    const wpSab = mapa.getWaypoint('lionSavanna');
    assert(wpSab && wpSab.z === Z_ALDEA && wpSab.x <= 34 && esCaminable3(wpSab.x, wpSab.y, wpSab.z),
        'waypoint lionSavanna inválido');
    let excSabana = 0;
    sabana.forEach((t) => {
        const c7 = rawTile(t.x, t.y, 7);
        assert(c7, 'falta casilla z7 bajo la sabana en (' + t.x + ',' + t.y + ')');
        if (c7.ground === SUELO_ROCA_ACANTILADO) return;
        assert(entradasDeTile(c7).some((e) => e.id === 40115),
            'z7 bajo la sabana no es acantilado ni escalera en (' + t.x + ',' + t.y + ')');
        excSabana += 1;
    });
    igual(excSabana, 1, 'casilla de escalera z7 bajo la sabana');

    const z5 = mapaJson.tiles.filter((t) => t.z === Z_PICO);
    const pico = z5.filter((t) => [40008, 40016].includes(t.ground));
    assert(pico.length > 0, 'la cima z5 no tiene casillas');
    assert(pico.every((t) => t.x <= 34), 'la cima z5 debe quedar al oeste (x<=34)');
    assert(pico.some((t) => t.ground === 40008), 'la cima z5 no tiene sabana transitable');
    assert(pico.some((t) => t.ground === 40016), 'la cima z5 no tiene borde de roca 40016');
    const wpPico = mapa.getWaypoint('lionPeak');
    assert(wpPico && wpPico.z === Z_PICO && esCaminable3(wpPico.x, wpPico.y, wpPico.z),
        'waypoint lionPeak inválido');
    return 'sabana z6×' + sabana.length + ' (40008×' + cuentaSabana(40008) + '), cima z5×' + pico.length;
});

check('paseo de las copas z5: plataformas 40014, puentes 40015, 2 enredaderas y 2 jades', () => {
    assert(mapa && mapaJson, 'mapa no cargado');
    const z5 = mapaJson.tiles.filter((t) => t.z === Z_PICO);
    const tablas = z5.filter((t) => t.ground === 40014);
    const puentes = z5.filter((t) => t.ground === 40015);
    assert(tablas.length >= 30, 'faltan tablas de plataforma 40014 en z5 (' + tablas.length + ')');
    assert(puentes.length >= 15, 'faltan puentes de cuerda 40015 en z5 (' + puentes.length + ')');
    [...tablas, ...puentes].forEach((t) => {
        assert(esCaminable3(t.x, t.y, Z_PICO),
            'casilla de copas no transitable en (' + t.x + ',' + t.y + ')');
        assert(!entradasDeTile(t).some((e) => PROPS_BLOQUEANTES.has(e.id)),
            'prop bloqueante sobre las copas en (' + t.x + ',' + t.y + ')');
    });
    const wpc = mapa.getWaypoint('canopy');
    assert(wpc && wpc.z === Z_PICO && esCaminable3(wpc.x, wpc.y, wpc.z), 'waypoint canopy inválido');
    const vistos = calcularVistos();
    assert(vistos.has(clave3(wpc.x, wpc.y, wpc.z)), 'waypoint canopy no alcanzable');
    let jadesCopas = 0;
    z5.forEach((t) => {
        entradasDeTile(t).forEach((e) => {
            if (e.id === 40204 && t.ground === 40014) jadesCopas += 1;
        });
    });
    assert(jadesCopas >= 2, 'deben existir al menos 2 monedas de jade en las plataformas de las copas');
    const enredaderas = mapaJson.tiles.flatMap((t) => entradasDeTile(t))
        .filter((e) => e.id === 40116);
    igual(enredaderas.length, 4, 'enredaderas 40116 (dos pares)');
    return 'tablas×' + tablas.length + ', puentes×' + puentes.length + ', jades copas×' + jadesCopas;
});

check('cuevas de los osos z8–z10: suelos, límites x<40, setas, jade y waypoint', () => {
    assert(mapa && mapaJson, 'mapa no cargado');
    const porZ = { 8: [], 9: [], 10: [] };
    mapaJson.tiles.forEach((t) => {
        if ([8, 9, 10].includes(t.z) && t.x < 40) porZ[t.z].push(t);
    });
    [8, 9, 10].forEach((z) => {
        assert(porZ[z].length >= 20, 'la cueva de los osos z' + z + ' parece vacía (' + porZ[z].length + ')');
        porZ[z].forEach((t) => {
            assert([40010, 40007].includes(t.ground),
                'suelo inesperado en cueva z' + z + ' (' + t.x + ',' + t.y + '): ' + t.ground);
        });
        const cueva = porZ[z].filter((t) => t.ground === 40010).length;
        const musgo = porZ[z].filter((t) => t.ground === 40007).length;
        assert(cueva > musgo, '40010 cueva debe dominar z' + z);
    });
    const wp = mapa.getWaypoint('bearCaves');
    assert(wp && wp.z === 8 && wp.x < 40 && esCaminable3(wp.x, wp.y, wp.z), 'waypoint bearCaves inválido');
    const vistos = calcularVistos();
    assert(vistos.has(clave3(wp.x, wp.y, wp.z)), 'waypoint bearCaves no alcanzable');
    const z10jade = porZ[10].some((t) => entradasDeTile(t).some((e) => e.id === 40204));
    assert(z10jade, 'debe haber una moneda de jade de tesoro en z10');
    const setas = [8, 9, 10].reduce((n, z) => n + porZ[z].reduce((m, t) =>
        m + entradasDeTile(t).filter((e) => e.id === 40118).length, 0), 0);
    assert(setas >= 4, 'faltan setas luminosas 40118 en las cuevas (' + setas + ')');
    const decoracion = [8, 9, 10].reduce((n, z) => n + porZ[z].reduce((m, t) =>
        m + entradasDeTile(t).filter((e) => e.id === 40104 || e.id === 40106).length, 0), 0);
    assert(decoracion >= 1, 'faltan rocas/pilares de decoración en las cuevas');
    return 'z8×' + porZ[8].length + ', z9×' + porZ[9].length + ', z10×' + porZ[10].length +
        ', setas×' + setas + ', decoración×' + decoracion;
});

check('gruta de las mareas z8–z9: fondo marino/musgo de marea, coral, pilares y crabos', () => {
    assert(mapa && mapaJson, 'mapa no cargado');
    const porZ = { 8: [], 9: [] };
    mapaJson.tiles.forEach((t) => {
        if ([8, 9].includes(t.z) && t.x >= 40) porZ[t.z].push(t);
    });
    [8, 9].forEach((z) => {
        assert(porZ[z].length >= 100, 'la gruta z' + z + ' parece vacía (' + porZ[z].length + ')');
        porZ[z].forEach((t) => {
            assert(t.x >= 40, 'la gruta z' + z + ' debe quedar en x>=40');
            assert(t.y <= 32, 'la gruta z' + z + ' debe quedar al norte (y<=32)');
            assert([40012, 40013].includes(t.ground),
                'suelo inesperado en gruta z' + z + ' (' + t.x + ',' + t.y + '): ' + t.ground);
        });
    });
    const todas = [...porZ[8], ...porZ[9]];
    const arena = todas.filter((t) => t.ground === 40012).length;
    const musgo = todas.filter((t) => t.ground === 40013).length;
    assert(arena > 0 && musgo > 0, 'la gruta debe mezclar 40012 y 40013');
    assert(arena >= todas.length * 0.25 && musgo >= todas.length * 0.25,
        'mezcla 60/40 de arena/musgo fuera de rango: ' + arena + '/' + musgo);
    const wp = mapa.getWaypoint('tideGrotto');
    assert(wp && wp.z === 8 && wp.x >= 40 && esCaminable3(wp.x, wp.y, wp.z), 'waypoint tideGrotto inválido');
    const vistos = calcularVistos();
    assert(vistos.has(clave3(wp.x, wp.y, wp.z)), 'waypoint tideGrotto no alcanzable');
    const corales = todas.reduce((n, t) => n + entradasDeTile(t).filter((e) => e.id === 40119).length, 0);
    assert(corales >= 1, 'faltan corales 40119 en la gruta');
    const pilares = todas.reduce((n, t) => n + entradasDeTile(t).filter((e) => e.id === 40106).length, 0);
    assert(pilares >= 4, 'faltan pilares hundidos 40106 en la gruta (' + pilares + ')');
    const jadeZ9 = porZ[9].some((t) => entradasDeTile(t).some((e) => e.id === 40204));
    assert(jadeZ9, 'debe haber una moneda de jade en el arrecife z9');
    const charcas = mapaJson.tiles.flatMap((t) => entradasDeTile(t)).filter((e) => e.id === 40117);
    igual(charcas.length, 2, 'charcas de marea 40117 (un par)');
    return 'z8×' + porZ[8].length + ', z9×' + porZ[9].length +
        ', arena×' + arena + ', musgo×' + musgo + ', corales×' + corales + ', pilares×' + pilares;
});

check('recorrido vertical: 13 pares ida/vuelta, destinos transitables y sin rebotes', () => {
    assert(mapa && mapaJson, 'mapa no cargado');
    const triggers = [];
    mapaJson.tiles.forEach((t) => {
        entradasDeTile(t).forEach((e) => {
            if (!OBJETOS_RECORRIDO.has(e.id)) return;
            triggers.push({ x: t.x, y: t.y, z: t.z, id: e.id, attrs: e.attributes });
        });
    });
    const cuenta = { 40115: 0, 40116: 0, 40117: 0 };
    const celdasTrigger = new Set();
    const destinos = new Set();
    const balance = new Map();
    const problemas = [];

    triggers.forEach((tr) => {
        cuenta[tr.id] = (cuenta[tr.id] || 0) + 1;
        const k = clave3(tr.x, tr.y, tr.z);
        if (celdasTrigger.has(k)) problemas.push('dos disparadores en ' + k);
        celdasTrigger.add(k);
        if (!esCaminable3(tr.x, tr.y, tr.z)) problemas.push('disparador no transitable en ' + k);
        const dest = tr.attrs && tr.attrs.teleportDestination;
        if (!dest || !Number.isInteger(dest.x) || !Number.isInteger(dest.y) || !Number.isInteger(dest.z)) {
            problemas.push('teleportDestination inválido en ' + k);
            return;
        }
        if (!mapa.inBounds(dest.x, dest.y, dest.z)) {
            problemas.push('destino fuera del mapa desde ' + k);
            return;
        }
        if (dest.z === tr.z) problemas.push('destino en la misma planta desde ' + k);
        const kd = clave3(dest.x, dest.y, dest.z);
        if (!esCaminable3(dest.x, dest.y, dest.z)) {
            problemas.push('destino no transitable ' + kd + ' desde ' + k);
        }
        if (rawTile(dest.x, dest.y, dest.z) === null) {
            problemas.push('destino sin casilla explícita ' + kd + ' desde ' + k);
        }
        if (destinos.has(kd)) problemas.push('destino repetido ' + kd);
        destinos.add(kd);
        if (entradasEn(dest.x, dest.y, dest.z).some((e) => OBJETOS_RECORRIDO.has(e.id))) {
            problemas.push('destino cae sobre otro disparador: ' + kd);
        }
        if (entradasEn(dest.x, dest.y, dest.z).some((e) => PROPS_BLOQUEANTES.has(e.id))) {
            problemas.push('destino con prop bloqueante: ' + kd);
        }
        if (waypointSet().has(kd)) problemas.push('destino sobre waypoint: ' + kd);
        const par = tr.z + '->' + dest.z;
        balance.set(par, (balance.get(par) || 0) + 1);
    });

    // Ningún destino puede ser a su vez desencadenante.
    destinos.forEach((kd) => {
        if (celdasTrigger.has(kd)) problemas.push('destino y desencadenante comparten casilla: ' + kd);
    });
    // Cada par de plantas debe estar equilibrado en ambos sentidos.
    [...balance.keys()].forEach((par) => {
        const [a, b] = par.split('->');
        const inverso = balance.get(b + '->' + a) || 0;
        if (inverso === 0) problemas.push('no hay retorno para ' + par);
        if (inverso !== balance.get(par)) {
            problemas.push('enlaces desequilibrados ' + par + ' (' + balance.get(par) + ' vs ' + inverso + ')');
        }
    });

    assert(problemas.length === 0, problemas.slice(0, 12).join('; ') +
        (problemas.length > 12 ? ' … (' + problemas.length + ' problemas)' : ''));
    igual(cuenta[40116], 4, 'enredaderas 40116 (dos pares)');
    igual(cuenta[40117], 2, 'charcas de marea 40117 (un par)');
    igual(cuenta[40115], 20, 'escaleras de piedra 40115 (diez pares)');
    assert(triggers.length === 26, 'deben existir 26 desencadenantes de recorrido, hay ' + triggers.length);
    return 'disparadores 26 (40115×' + cuenta[40115] + ', 40116×' + cuenta[40116] +
        ', 40117×' + cuenta[40117] + '), ' + [...balance.entries()].sort().map(([k, v]) => k + '×' + v).join(', ');
});

function waypointSet() {
    return new Set([...mapa.waypoints.values()].map((p) => clave3(p.x, p.y, p.z)));
}

check('conectividad multi-planta: desde el templo z6 se alcanza toda casilla transitable', () => {
    assert(mapa && mapaJson, 'mapa no cargado');
    calcularVistos();
    const sueltas = [];
    const porPlanta = {};
    mapaJson.tiles.forEach((t) => {
        if (!esCaminable3(t.x, t.y, t.z)) return;
        porPlanta[t.z] = (porPlanta[t.z] || 0) + 1;
        if (!vistosGrafo.has(clave3(t.x, t.y, t.z))) {
            sueltas.push('(' + t.x + ',' + t.y + ',' + t.z + ')');
        }
    });
    assert(sueltas.length === 0, 'casillas transitables no alcanzables desde el templo: ' +
        sueltas.slice(0, 12).join(', ') + (sueltas.length > 12 ? '…' : ''));
    return Object.keys(porPlanta).sort((a, b) => a - b).map((z) => 'z' + z + ':' + porPlanta[z]).join(' ') +
        ' (' + vistosGrafo.size + ' alcanzadas)';
});

check('waypoints multi-planta: temple z6, comarcas z7, sabana z6, cima/copas z5, cuevas/gruta z8', () => {
    assert(mapa && mapaJson, 'mapa no cargado');
    const vistos = calcularVistos();
    const nombres = [...mapa.waypoints.keys()];
    for (const req of ['temple', 'northBeach', 'southWilds', 'eastMeadow', 'westWoods',
        'lionSavanna', 'lionPeak', 'canopy', 'bearCaves', 'tideGrotto']) {
        assert(nombres.includes(req), 'falta waypoint ' + req);
    }
    for (const nombre of nombres) {
        const p = mapa.getWaypoint(nombre);
        assert(esCaminable3(p.x, p.y, p.z), 'waypoint ' + nombre + ' no transitable');
        assert(vistos.has(clave3(p.x, p.y, p.z)), 'waypoint ' + nombre + ' no alcanzable');
    }
    const w = (n) => mapa.getWaypoint(n);
    igual(w('temple').z, Z_ALDEA, 'temple z');
    assert(w('northBeach').z === 7 && w('northBeach').y <= 32, 'northBeach debe estar en z7 norte');
    assert(w('southWilds').z === 7 && w('southWilds').y >= 64, 'southWilds debe estar en z7 sur');
    assert(w('eastMeadow').z === 7 && w('eastMeadow').x >= 64, 'eastMeadow debe estar en z7 este');
    assert(w('westWoods').z === 7 && w('westWoods').x <= 32, 'westWoods debe estar en z7 oeste');
    assert(w('lionSavanna').z === Z_ALDEA && w('lionSavanna').x <= 34, 'lionSavanna debe estar en z6 oeste');
    assert(w('lionPeak').z === Z_PICO && w('lionPeak').x <= 34, 'lionPeak debe estar en z5 oeste');
    assert(w('canopy').z === Z_PICO, 'canopy debe estar en z5');
    assert(w('bearCaves').z === 8 && w('bearCaves').x < 40, 'bearCaves debe estar en z8 oeste');
    assert(w('tideGrotto').z === 8 && w('tideGrotto').x >= 40, 'tideGrotto debe estar en z8 norte');
    return nombres.length + ' waypoints: ' + nombres.join(', ');
});

check('aldea z6: 2 chozas, 1 fogata, tablón y postes con texto; NPCs en la PZ', () => {
    assert(mapa && mapaJson, 'mapa no cargado');
    const vistos = calcularVistos();
    const templo = mapa.getWaypoint('temple');
    const entradas = [];
    const pickupCeldas = new Set();
    mapaJson.tiles.forEach((tile) => {
        entradasDeTile(tile).forEach((e) => {
            entradas.push({ ...e, x: tile.x, y: tile.y, z: tile.z, ground: tile.ground,
                pz: Array.isArray(tile.flags) && tile.flags.includes('protectionZone') });
            if (RECOGIBLES.has(e.id)) pickupCeldas.add(clave3(tile.x, tile.y, tile.z));
        });
    });
    const waypointCeldas = waypointSet();
    const npcCeldas = new Set((mapaJson.npcs || []).map((n) => clave3(n.x, n.y, n.z)));
    const spawnCeldas = new Set();
    (mapaJson.spawns || []).forEach((a) => {
        for (let dy = -a.radius; dy <= a.radius; dy += 1) {
            for (let dx = -a.radius; dx <= a.radius; dx += 1) {
                spawnCeldas.add(clave3(a.x + dx, a.y + dy, a.z));
            }
        }
    });
    const trigger = new Set(entradas.filter((e) => OBJETOS_RECORRIDO.has(e.id))
        .map((e) => clave3(e.x, e.y, e.z)));
    const destinos = new Set();
    entradas.filter((e) => OBJETOS_RECORRIDO.has(e.id)).forEach((e) => {
        const d = e.attributes && e.attributes.teleportDestination;
        if (d) destinos.add(clave3(Number(d.x), Number(d.y), Number(d.z)));
    });

    const comprobarCeldaVilla = (e, etiqueta) => {
        const k = clave3(e.x, e.y, e.z);
        igual(e.z, Z_ALDEA, etiqueta + ' debe estar en z6');
        assert(e.pz, etiqueta + ' debe estar en la PZ de la aldea');
        assert(e.ground !== 40005, etiqueta + ' no puede estar sobre camino');
        assert(!(e.x === templo.x && e.y === templo.y), etiqueta + ' en el spawn');
        assert(!waypointCeldas.has(k), etiqueta + ' sobre waypoint');
        assert(!npcCeldas.has(k), etiqueta + ' sobre NPC');
        assert(!spawnCeldas.has(k), etiqueta + ' en zona de spawn');
        assert(!pickupCeldas.has(k), etiqueta + ' sobre recogible');
        assert(!trigger.has(k) && !destinos.has(k), etiqueta + ' sobre enlace');
        assert(adyacenteVisitado(e.x, e.y, e.z), etiqueta + ' sin acceso transitable adyacente');
    };

    const huts = entradas.filter((e) => e.id === 40108);
    igual(huts.length, 2, 'número de chozas 40108');
    huts.forEach((h) => {
        comprobarCeldaVilla(h, 'choza (' + h.x + ',' + h.y + ')');
        assert(h.ground !== 40006 && SUELOS_PRADERA.has(h.ground),
            'la choza debe estar sobre hierba/prado en z6');
        const cheb = Math.max(Math.abs(h.x - templo.x), Math.abs(h.y - templo.y));
        assert(cheb >= 5 && cheb <= 10, 'la choza debe estar cerca del borde de la plaza');
    });
    const fogatas = entradas.filter((e) => e.id === 40109);
    igual(fogatas.length, 1, 'número de fogatas 40109');
    const fogata = fogatas[0];
    comprobarCeldaVilla(fogata, 'fogata (' + fogata.x + ',' + fogata.y + ')');
    igual(fogata.ground, 40006, 'la fogata debe estar sobre piedra de la plaza');
    assert(fogata.x !== 48 && fogata.y !== 48, 'la fogata no debe bloquear el eje central');

    const postes = entradas.filter((e) => e.id === 40107);
    assert(postes.length >= 5, 'deben existir al menos 5 postes indicadores');
    const textos = [];
    postes.forEach((p) => {
        const texto = textoDeItem(p.raw);
        assert(typeof texto === 'string' && texto.trim().length > 0,
            'poste sin texto en (' + p.x + ',' + p.y + ',' + p.z + ')');
        textos.push(texto);
    });
    assert(new Set(textos).size === textos.length, 'textos de poste duplicados');
    const todos = textos.join(' ').toLowerCase();
    for (const palabra of ['north', 'beach', 'naga', 'crab', 'south', 'wilds', 'snake', 'scorpion',
        'spider', 'moss', 'east', 'meadow', 'pig', 'bull', 'west', 'woods', 'lion', 'bear', 'jade']) {
        assert(todos.includes(palabra), 'los postes deberían mencionar "' + palabra + '"');
    }
    const avisos = postes.filter((p) => textoDeItem(p.raw).startsWith('Wukong Village'));
    igual(avisos.length, 1, 'tablones de aviso "Wukong Village"');
    const aviso = avisos[0];
    comprobarCeldaVilla(aviso, 'tablón de avisos');
    assert(aviso.ground !== 40006 && SUELOS_PRADERA.has(aviso.ground),
        'el tablón debe estar sobre hierba/prado en z6');
    const textoAviso = textoDeItem(aviso.raw).toLowerCase();
    assert(textoAviso.includes('elders') && textoAviso.includes('paths'),
        'el tablón debe hablar de los ancianos y de los cuatro caminos');
    assert(Math.max(Math.abs(aviso.x - templo.x), Math.abs(aviso.y - templo.y)) <= 8,
        'el tablón de avisos debe estar cerca del templo');

    // NPCs en la aldea z6.
    const crudos = mapaJson.npcs || [];
    assert(crudos.length >= NPC_ESPERADOS.length, 'faltan NPCs en el mapa');
    const porNombre = new Map(crudos.map((n) => [n.name, n]));
    const celdasNpc = new Set();
    NPC_ESPERADOS.forEach((name) => {
        const n = porNombre.get(name);
        assert(n, 'el mapa no coloca al NPC "' + name + '"');
        igual(Number(n.z), Z_ALDEA, 'z del NPC ' + name);
        assert(Number(n.radius) === 0 || Number(n.radius) === 1, 'radio de NPC ' + name);
        const x = Number(n.x);
        const y = Number(n.y);
        const k = clave3(x, y, Z_ALDEA);
        assert(!celdasNpc.has(k), 'dos NPCs comparten casilla en ' + k);
        celdasNpc.add(k);
        assert(esCaminable3(x, y, Z_ALDEA), 'NPC ' + name + ' no está en casilla transitable z6');
        assert(vistos.has(k), 'NPC ' + name + ' no es alcanzable');
        assert(esPZ3(x, y, Z_ALDEA), 'NPC ' + name + ' debe estar en la PZ de la aldea z6');
        assert(!(x === templo.x && y === templo.y), 'NPC ' + name + ' en el spawn del templo');
        assert(!waypointCeldas.has(k), 'NPC ' + name + ' sobre waypoint');
        assert(!spawnCeldas.has(k), 'NPC ' + name + ' en zona de spawn');
        assert(!pickupCeldas.has(k), 'NPC ' + name + ' sobre recogible');
        assert(!trigger.has(k) && !destinos.has(k), 'NPC ' + name + ' sobre enlace');
        assert(!entradasEn(x, y, Z_ALDEA).some((e) => PROPS_BLOQUEANTES.has(e.id)),
            'NPC ' + name + ' sobre prop bloqueante');
    });
    return 'chozas ' + huts.map((h) => '(' + h.x + ',' + h.y + ')').join(' ') +
        ', fogata (' + fogata.x + ',' + fogata.y + '), aviso (' + aviso.x + ',' + aviso.y + '), ' +
        postes.length + ' postes, 3 NPCs z6';
});

check('hitos de superficie: santuario naga, nido tejido, arco de pastoreo y guarida de bestias', () => {
    assert(mapa && mapaJson, 'mapa no cargado');
    const vistos = calcularVistos();
    const waypointCeldas = waypointSet();
    const npcCeldas = new Set((mapaJson.npcs || []).map((n) => clave3(n.x, n.y, n.z)));
    const spawnCeldas = new Set();
    (mapaJson.spawns || []).forEach((a) => {
        for (let dy = -a.radius; dy <= a.radius; dy += 1) {
            for (let dx = -a.radius; dx <= a.radius; dx += 1) {
                spawnCeldas.add(clave3(a.x + dx, a.y + dy, a.z));
            }
        }
    });
    const entradas = [];
    mapaJson.tiles.forEach((tile) => {
        entradasDeTile(tile).forEach((e) => entradas.push({ ...e, x: tile.x, y: tile.y, z: tile.z }));
    });
    const resumen = [];
    Object.keys(HITOS_REGION).forEach((region) => {
        const meta = HITOS_REGION[region];
        const encontrados = entradas.filter((e) => e.id === meta.id);
        igual(encontrados.length, 1, 'número de hitos ' + meta.id + ' (' + region + ')');
        const h = encontrados[0];
        const wp = mapa.getWaypoint(meta.waypoint);
        assert(wp, 'falta waypoint ' + meta.waypoint);
        igual(h.z, 7, 'el hito ' + meta.id + ' debe estar en z7');
        assert(wp.z === 7, 'el waypoint ' + meta.waypoint + ' debe estar en z7');
        const cheb = Math.max(Math.abs(h.x - wp.x), Math.abs(h.y - wp.y));
        assert(cheb >= 3 && cheb <= 5, 'hito ' + meta.id + ' debe estar a 3–5 de ' + meta.waypoint + ' (está a ' + cheb + ')');
        assert(!(h.x === wp.x && h.y === wp.y), 'hito ' + meta.id + ' sobre waypoint');
        assert(!(rawTile(h.x, h.y, 7).flags || []).includes('protectionZone'),
            'hito ' + meta.id + ' no debe estar en PZ');
        assert(!waypointCeldas.has(clave3(h.x, h.y, 7)) && !npcCeldas.has(clave3(h.x, h.y, 7)) &&
            !spawnCeldas.has(clave3(h.x, h.y, 7)), 'hito ' + meta.id + ' sobre casilla reservada');
        assert(meta.suelos.includes(h.z === 7 ? groundEn(h.x, h.y, 7) : -1),
            'hito ' + meta.id + ' (' + region + ') sobre suelo inesperado ' + groundEn(h.x, h.y, 7));
        assert(adyacenteVisitado(h.x, h.y, 7), 'hito ' + meta.id + ' sin acceso transitable adyacente');
        resumen.push(region + ':' + meta.id + '@' + h.x + ',' + h.y);
    });
    return resumen.join(', ');
});

check('spawns multi-planta: 9 especies exactas (36), por planta/comarca, fuera de PZ y transitables', () => {
    assert(mapa && mapaJson, 'mapa no cargado');
    const vistos = calcularVistos();
    const crudos = mapaJson.spawns || [];
    const conteo = new Map(MONSTRUOS_ESPERADOS.map((n) => [n, 0]));
    const porEspeciePlanta = {};
    const waypointCeldas = waypointSet();
    const npcCeldas = new Set((mapaJson.npcs || []).map((n) => clave3(n.x, n.y, n.z)));
    const pickupCeldas = new Set();
    const triggerCeldas = new Set();
    const destinoCeldas = new Set();
    mapaJson.tiles.forEach((tile) => {
        entradasDeTile(tile).forEach((e) => {
            const k = clave3(tile.x, tile.y, tile.z);
            if (RECOGIBLES.has(e.id)) pickupCeldas.add(k);
            if (OBJETOS_RECORRIDO.has(e.id)) {
                triggerCeldas.add(k);
                const d = e.attributes && e.attributes.teleportDestination;
                if (d) destinoCeldas.add(clave3(Number(d.x), Number(d.y), Number(d.z)));
            }
        });
    });
    const problemas = [];
    const dentroZona = (plan, x, y, z) => {
        if (plan.name === 'Naga') return z === 7 && y <= 32;
        if (plan.name === 'Crab') return (z === 8 || z === 9) && x >= 40 && y <= 32;
        if (['Snake', 'Scorpion', 'Spider'].includes(plan.name)) return z === 7 && y >= 64;
        if (['Pig', 'Bull'].includes(plan.name)) return z === 7 && x >= 64 && y > 32 && y < 64;
        if (plan.name === 'Lion') return z === 6 && x <= 34;
        if (plan.name === 'Bear') return (z === 8 || z === 9 || z === 10) && x < 40;
        return false;
    };
    crudos.forEach((area, idx) => {
        const x = Number(area.x);
        const y = Number(area.y);
        const z = Number(area.z);
        const radio = Number(area.radius);
        const intervalo = Number(area.interval);
        const donde = 'spawn #' + idx + ' (' + x + ',' + y + ',z' + z + ')';
        if (!(radio >= 2 && radio <= 3)) problemas.push(donde + ': radio fuera de 2–3 (' + radio + ')');
        if (!(intervalo >= 45000 && intervalo <= 90000)) problemas.push(donde + ': intervalo fuera de rango');
        if (!Array.isArray(area.monsters) || area.monsters.length === 0) {
            problemas.push(donde + ': sin monstruos');
            return;
        }
        area.monsters.forEach((m) => {
            const name = m && m.name;
            if (!MONSTRUOS_ESPERADOS.includes(name)) {
                problemas.push(donde + ': especie desconocida ' + name);
                return;
            }
            conteo.set(name, conteo.get(name) + 1);
            const claveEsp = name + ':z' + z;
            porEspeciePlanta[claveEsp] = (porEspeciePlanta[claveEsp] || 0) + 1;
            if (!dentroZona({ name }, x, y, z)) {
                problemas.push(donde + ': ' + name + ' fuera de su planta/comarca');
            }
        });
        for (let dy = -radio; dy <= radio; dy += 1) {
            for (let dx = -radio; dx <= radio; dx += 1) {
                const cx = x + dx;
                const cy = y + dy;
                const k = clave3(cx, cy, z);
                if (!mapa.inBounds(cx, cy, z)) {
                    problemas.push(donde + ': fuera del mapa');
                    continue;
                }
                if (!esCaminable3(cx, cy, z)) problemas.push(donde + ': casilla no transitable (' + cx + ',' + cy + ',' + z + ')');
                const t = mapa.getTile(cx, cy, z);
                if (t && t.isProtectionZone()) problemas.push(donde + ': casilla en PZ');
                if (entradasEn(cx, cy, z).some((e) => PROPS_BLOQUEANTES.has(e.id))) {
                    problemas.push(donde + ': prop bloqueante en (' + cx + ',' + cy + ')');
                }
                if (pickupCeldas.has(k)) problemas.push(donde + ': recogible en (' + cx + ',' + cy + ')');
                if (triggerCeldas.has(k) || destinoCeldas.has(k)) {
                    problemas.push(donde + ': enlace en (' + cx + ',' + cy + ')');
                }
                if (waypointCeldas.has(k) || npcCeldas.has(k)) {
                    problemas.push(donde + ': waypoint/NPC en (' + cx + ',' + cy + ')');
                }
                if (!vistos.has(k)) problemas.push(donde + ': casilla no alcanzable (' + cx + ',' + cy + ',' + z + ')');
            }
        }
    });
    MONSTRUOS_ESPERADOS.forEach((name) => {
        if (conteo.get(name) !== 4) problemas.push(name + ': se esperaban 4 apariciones, hay ' + conteo.get(name));
    });
    const total = [...conteo.values()].reduce((a, b) => a + b, 0);
    if (total !== 36) problemas.push('total de monstruos esperado 36, hay ' + total);
    // Distribución exacta por planta de las especies que cambian de piso.
    const req = [
        ['Crab:z8', 2], ['Crab:z9', 2],
        ['Bear:z8', 2], ['Bear:z9', 1], ['Bear:z10', 1],
        ['Lion:z6', 4]
    ];
    req.forEach(([k, n]) => {
        if ((porEspeciePlanta[k] || 0) !== n) {
            problemas.push('distribución ' + k + ': se esperaba ' + n + ', hay ' + (porEspeciePlanta[k] || 0));
        }
    });
    if (porEspeciePlanta['Crab:z7'] || porEspeciePlanta['Lion:z7'] || porEspeciePlanta['Bear:z7']) {
        problemas.push('Crab/Lion/Bear no deben aparecer en superficie z7');
    }
    assert(problemas.length === 0, problemas.slice(0, 12).join('; ') +
        (problemas.length > 12 ? ' … (' + problemas.length + ' problemas)' : ''));
    return crudos.length + ' zonas / ' + total + ' monstruos; ' +
        Object.keys(porEspeciePlanta).sort().map((k) => k + '×' + porEspeciePlanta[k]).join(', ');
});

check('recogibles multi-planta: superficie + cima + copas + foso + arrecife, alcanzables', () => {
    assert(mapa && mapaJson, 'mapa no cargado');
    const vistos = calcularVistos();
    const waypointCeldas = waypointSet();
    const npcCeldas = new Set((mapaJson.npcs || []).map((n) => clave3(n.x, n.y, n.z)));
    const spawnCeldas = new Set();
    (mapaJson.spawns || []).forEach((a) => {
        for (let dy = -a.radius; dy <= a.radius; dy += 1) {
            for (let dx = -a.radius; dx <= a.radius; dx += 1) {
                spawnCeldas.add(clave3(a.x + dx, a.y + dy, a.z));
            }
        }
    });
    const triggerCeldas = new Set();
    const destinoCeldas = new Set();
    mapaJson.tiles.forEach((tile) => {
        entradasDeTile(tile).forEach((e) => {
            if (!OBJETOS_RECORRIDO.has(e.id)) return;
            triggerCeldas.add(clave3(tile.x, tile.y, tile.z));
            const d = e.attributes && e.attributes.teleportDestination;
            if (d) destinoCeldas.add(clave3(Number(d.x), Number(d.y), Number(d.z)));
        });
    });
    const cuentas = { 40202: 0, 40203: 0, 40204: 0 };
    const porPlanta = { 5: { 40204: 0, pico: 0, copas: 0 }, 7: {}, 9: {}, 10: {} };
    let total = 0;
    for (const tile of mapaJson.tiles) {
        const entradas = entradasDeTile(tile);
        const ids = entradas.map((e) => e.id);
        assert(new Set(ids).size === ids.length, 'items duplicados en (' + tile.x + ',' + tile.y + ',' + tile.z + ')');
        const picks = entradas.filter(esCeldaRecogible);
        assert(picks.length <= 1, 'dos recogibles en (' + tile.x + ',' + tile.y + ',' + tile.z + ')');
        assert(!(picks.length > 0 && entradas.some((e) => PROPS_BLOQUEANTES.has(e.id))),
            'recogible bajo prop bloqueante en (' + tile.x + ',' + tile.y + ',' + tile.z + ')');
        for (const e of picks) {
            const k = clave3(tile.x, tile.y, tile.z);
            cuentas[e.id] += 1;
            total += 1;
            porPlanta[tile.z] = porPlanta[tile.z] || {};
            porPlanta[tile.z][e.id] = (porPlanta[tile.z][e.id] || 0) + 1;
            assert(!waypointCeldas.has(k), 'recogible sobre waypoint en ' + k);
            assert(!npcCeldas.has(k), 'recogible sobre NPC en ' + k);
            assert(!spawnCeldas.has(k), 'recogible en zona de spawn en ' + k);
            assert(!triggerCeldas.has(k) && !destinoCeldas.has(k), 'recogible sobre enlace en ' + k);
            assert(esCaminable3(tile.x, tile.y, tile.z),
                'recogible ' + e.id + ' en casilla no transitable (' + k + ')');
            assert(vistos.has(k), 'recogible ' + e.id + ' en (' + k + ') no alcanzable');
            if (tile.z === 5 && tile.ground === 40014) porPlanta[5].copas += 1;
            if (tile.z === 5 && tile.ground === 40008) porPlanta[5].pico += 1;
        }
    }
    assert(cuentas[40202] >= 8, 'se esperaban al menos 8 melocotones, hay ' + cuentas[40202]);
    assert(cuentas[40203] >= 8, 'se esperaban al menos 8 plátanos, hay ' + cuentas[40203]);
    assert(cuentas[40204] >= 12, 'se esperaban al menos 12 monedas de jade, hay ' + cuentas[40204]);
    assert((porPlanta[7][40202] || 0) >= 8 && (porPlanta[7][40203] || 0) >= 8 && (porPlanta[7][40204] || 0) >= 8,
        'la superficie z7 debe conservar al menos 8/8/8 recogibles');
    assert((porPlanta[5].copas || 0) >= 2, 'deben existir al menos 2 jades en las copas z5');
    assert((porPlanta[5].pico || 0) >= 1, 'debe existir al menos 1 jade en la cima z5');
    assert((porPlanta[9][40204] || 0) >= 1, 'debe existir al menos 1 jade en el arrecife z9');
    assert((porPlanta[10][40204] || 0) >= 1, 'debe existir al menos 1 jade en el foso z10');
    return total + ' recogibles: m' + cuentas[40202] + '/p' + cuentas[40203] + '/j' + cuentas[40204] +
        ' (z7 m' + (porPlanta[7][40202] || 0) + ' p' + (porPlanta[7][40203] || 0) + ' j' + (porPlanta[7][40204] || 0) +
        '; z5 copas j' + (porPlanta[5].copas || 0) + ' pico j' + (porPlanta[5].pico || 0) +
        '; z9 j' + (porPlanta[9][40204] || 0) + '; z10 j' + (porPlanta[10][40204] || 0) + ')';
});

check('props bloqueantes: celdas permitidas, PZ sólo estructuras, sin pegados, recuentos nuevos', () => {
    assert(mapa && mapaJson, 'mapa no cargado');
    const waypointCeldas = waypointSet();
    const npcCeldas = new Set((mapaJson.npcs || []).map((n) => clave3(n.x, n.y, n.z)));
    const spawnCeldas = new Set();
    (mapaJson.spawns || []).forEach((a) => {
        for (let dy = -a.radius; dy <= a.radius; dy += 1) {
            for (let dx = -a.radius; dx <= a.radius; dx += 1) {
                spawnCeldas.add(clave3(a.x + dx, a.y + dy, a.z));
            }
        }
    });
    const pickupCeldas = new Set();
    const triggerCeldas = new Set();
    const destinoCeldas = new Set();
    mapaJson.tiles.forEach((tile) => {
        entradasDeTile(tile).forEach((e) => {
            const k = clave3(tile.x, tile.y, tile.z);
            if (RECOGIBLES.has(e.id)) pickupCeldas.add(k);
            if (OBJETOS_RECORRIDO.has(e.id)) {
                triggerCeldas.add(k);
                const d = e.attributes && e.attributes.teleportDestination;
                if (d) destinoCeldas.add(clave3(Number(d.x), Number(d.y), Number(d.z)));
            }
        });
    });
    const bloqueantesPorCelda = new Set();
    mapaJson.tiles.forEach((tile) => {
        if (entradasDeTile(tile).some((e) => PROPS_BLOQUEANTES.has(e.id))) {
            bloqueantesPorCelda.add(clave3(tile.x, tile.y, tile.z));
        }
    });
    const problemas = [];
    const propsVistos = new Map();
    const pzEstructuras = new Set();
    let setasTotales = 0;
    for (const tile of mapaJson.tiles) {
        const entradas = entradasDeTile(tile);
        const ids = entradas.map((e) => e.id);
        assert(new Set(ids).size === ids.length, 'entradas duplicadas en (' + tile.x + ',' + tile.y + ',' + tile.z + ')');
        setasTotales += entradas.filter((e) => e.id === 40118).length;
        const bloq = entradas.filter((e) => PROPS_BLOQUEANTES.has(e.id));
        if (bloq.length === 0) continue;
        const k = clave3(tile.x, tile.y, tile.z);
        const primer = bloq[0];
        if (bloq.length > 1) problemas.push('varios props bloqueantes en ' + k);
        bloq.forEach((e) => propsVistos.set(e.id, (propsVistos.get(e.id) || 0) + 1));
        const t = mapa.getTile(tile.x, tile.y, tile.z);
        const esFogata = primer.id === 40109;
        const esAviso = primer.id === 40107 && textoDeItem(primer.raw).startsWith('Wukong Village');
        const esEstructura = primer.id === 40108 || esFogata || esAviso;
        if (tile.ground === 40005) problemas.push('prop bloqueante sobre camino en ' + k);
        if (tile.ground === 40006 && !esFogata) problemas.push('prop bloqueante sobre piedra en ' + k);
        if (t && t.isProtectionZone()) {
            if (!esEstructura) problemas.push('prop bloqueante no designado en PZ en ' + k);
            else if (tile.z === Z_ALDEA) pzEstructuras.add(primer.id === 40107 ? 'aviso' : String(primer.id));
        }
        if (primer.id === 40107 && textoDeItem(primer.raw).trim().length === 0) {
            problemas.push('poste sin texto en ' + k);
        }
        if (waypointCeldas.has(k)) problemas.push('prop bloqueante sobre waypoint en ' + k);
        if (npcCeldas.has(k)) problemas.push('prop bloqueante sobre NPC en ' + k);
        if (spawnCeldas.has(k)) problemas.push('prop bloqueante en zona de spawn en ' + k);
        if (pickupCeldas.has(k)) problemas.push('prop bloqueante sobre recogible en ' + k);
        if (triggerCeldas.has(k) || destinoCeldas.has(k)) problemas.push('prop bloqueante sobre enlace en ' + k);
        if (tile.ground === 40014 || tile.ground === 40015) problemas.push('prop bloqueante sobre las copas en ' + k);
        for (let dy = -1; dy <= 1; dy += 1) {
            for (let dx = -1; dx <= 1; dx += 1) {
                if (!dx && !dy) continue;
                if (bloqueantesPorCelda.has(clave3(tile.x + dx, tile.y + dy, tile.z))) {
                    problemas.push('props bloqueantes pegados en ' + k + ' y (' +
                        (tile.x + dx) + ',' + (tile.y + dy) + ',' + tile.z + ')');
                }
            }
        }
    }
    assert(problemas.length === 0, problemas.slice(0, 12).join('; ') +
        (problemas.length > 12 ? ' … (' + problemas.length + ' problemas)' : ''));
    igual([...pzEstructuras].sort().join(','), ['40108', '40109', 'aviso'].sort().join(','),
        'estructuras designadas en la PZ');
    const esperados = { 40108: 2, 40109: 1, 40110: 1, 40111: 1, 40112: 1, 40113: 1 };
    Object.keys(esperados).forEach((id) => {
        igual(propsVistos.get(Number(id)) || 0, esperados[id], 'recuento del prop ' + id);
    });
    assert((propsVistos.get(40114) || 0) >= 1, 'faltan salientes de acantilado 40114');
    assert(setasTotales >= 5, 'faltan setas luminosas 40118 (' + setasTotales + ')');
    assert((propsVistos.get(40119) || 0) >= 1, 'faltan corales 40119');
    assert((propsVistos.get(40107) || 0) >= 5, 'faltan postes indicadores 40107');
    assert((propsVistos.get(40106) || 0) >= 8, 'faltan pilares 40106');
    return [...propsVistos.entries()].sort((a, b) => a[0] - b[0]).map(([id, n]) => id + '×' + n).join(', ');
});

check('todos los ids de objeto usados en el mapa existen en items.xml y en el contrato', () => {
    assert(mapaJson, 'mapa no cargado');
    assert(itemTypes, 'items.xml no cargado');
    const usados = new Set();
    for (const tile of mapaJson.tiles) {
        if (tile.ground !== undefined) usados.add(idDeItem(tile.ground));
        for (const it of tile.items || []) usados.add(idDeItem(it));
    }
    const faltan = [...usados].filter((id) => !itemTypes.has(id));
    assert(faltan.length === 0, 'ids usados en el mapa que no existen en items.xml: ' + faltan.join(', '));
    const permitidos = new Set([...IDS_CONTRATO_SUELO, ...IDS_CONTRATO_PROPS, ...IDS_CONTRATO_RECOGIBLES]);
    const ajenos = [...usados].filter((id) => !permitidos.has(id));
    assert(ajenos.length === 0, 'ids usados en el mapa fuera del contrato de la isla: ' + ajenos.join(', '));
    return usados.size + ' ids usados';
});

check('configuración: ids referenciados existen y el aspecto inicial es 500', () => {
    assert(itemTypes, 'items.xml no cargado');
    assert(aspectosMap, 'outfits.js no cargado');
    const refs = ['newPlayerContainerId', 'moneyItemId', 'corpseFallbackId', 'playerCorpseId', 'depotItemId'];
    for (const clave of refs) {
        const id = Number(config[clave]);
        assert(itemTypes.has(id), config[clave] + '=' + id + ' no existe en items.xml');
    }
    for (const coin of config.coinTypes || []) {
        const id = Number(coin.id);
        assert(itemTypes.has(id), 'coinTypes apunta a ' + id + ', que no existe en items.xml');
    }
    assert((config.coinTypes || []).some((c) => Number(c.id) === Number(config.moneyItemId)),
        'moneyItemId debe estar en coinTypes');
    for (const [clave, look] of Object.entries(config.starterLooks || {})) {
        assert(aspectosMap.has(Number(look)), 'starterLooks[' + clave + '] apunta al aspecto ' + look + ' inexistente');
    }
    assert(mapa, 'mapa no cargado');
    assert(mapa.towns.some((t) => Number(t.id) === Number(config.newPlayerTownId)),
        'newPlayerTownId no existe en las ciudades del mapa');
    npcsXml.forEach((def, name) => {
        if (NPC_ESPERADOS.includes(name)) {
            assert(aspectosMap.has(Number(def.outfit.lookType)),
                'el NPC ' + name + ' usa el aspecto inexistente ' + def.outfit.lookType);
        }
    });
    return 'referencias coherentes';
});

check('sin ids heredados en config ni en el mapa', () => {
    const prohibidos = new Set([
        3031, 2152, 2160, 2412, 12246, 11109, 11112,
        21050, 21051, 21052, 21053,
        2417, 2415, 2416, 12181, 12183, 12177, 12174
    ]);
    for (let id = 20001; id <= 20216; id += 1) prohibidos.add(id);
    const encontrados = [];
    const recorrer = (valor, rutaActual) => {
        if (typeof valor === 'number') {
            if (prohibidos.has(valor)) encontrados.push(rutaActual + '=' + valor);
        } else if (Array.isArray(valor)) {
            valor.forEach((v, i) => recorrer(v, rutaActual + '[' + i + ']'));
        } else if (valor && typeof valor === 'object') {
            for (const [k, v] of Object.entries(valor)) recorrer(v, rutaActual + '.' + k);
        }
    };
    recorrer(config, 'config');
    assert(mapaJson, 'mapa no cargado');
    recorrer(mapaJson, 'mapa');
    assert(encontrados.length === 0, 'ids heredados encontrados: ' + encontrados.slice(0, 10).join(', '));
    return 'ninguno';
});

// ---------------------------------------------------------------------------
// 8. Semilla de Sun Wukong (idempotencia, equipo completo y reparación)
// ---------------------------------------------------------------------------
const EQUIPO_SEMILLA = [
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

function comprobarEquipo(db, playerId, contexto) {
    const filas = db.db.prepare(
        'SELECT slot, item_type, count FROM player_items WHERE player_id = ? ORDER BY slot, id'
    ).all(Number(playerId));
    EQUIPO_SEMILLA.forEach(([slot, item, count]) => {
        const enRanura = filas.filter((f) => f.slot === slot);
        igual(enRanura.length, 1, contexto + ': filas en ranura ' + slot);
        igual(Number(enRanura[0].item_type), item, contexto + ': objeto en ranura ' + slot);
        igual(Number(enRanura[0].count), count, contexto + ': cantidad en ranura ' + slot);
    });
    return filas.length;
}

check('seed-wukong.mjs crea a Sun Wukong con mochila + 8 piezas, es idempotente y repara', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wukong-test-'));
    const dbFile = path.join(tmp, 'wukong.db');
    const seed = path.join(ROOT, 'tools', 'seed-wukong.mjs');
    const ejecutar = () => {
        const r = spawnSync(process.execPath, [seed, '--db=' + dbFile], {
            cwd: ROOT, encoding: 'utf8'
        });
        if (r.status !== 0) {
            throw new Error('seed falló: ' + String(r.stderr || r.stdout || '').trim());
        }
        return r.stdout;
    };
    try {
        ejecutar();
        ejecutar();
        let db = new Database({ file: dbFile }).open();
        try {
            const cuenta = db.findAccount('wukong');
            assert(cuenta, 'no se creó la cuenta wukong');
            assert(db.authenticate('wukong', 'wukong'), 'la contraseña de wukong no es wukong');
            const fila = db.findCharacterByName('Sun Wukong');
            assert(fila, 'no se creó el personaje Sun Wukong');
            igual(fila.vocation, 'Monkey', 'vocación');
            igual(Number(fila.level), 1, 'nivel');
            igual(fila.sex, 'male', 'sexo');
            igual(Number(fila.group_id), 1, 'grupo');
            igual(Number(fila.town_id), 1, 'ciudad');
            igual(Number(fila.looktype), 500, 'looktype');
            const templo = mapa ? mapa.getWaypoint('temple') : null;
            if (templo) {
                igual(Number(fila.pos_x), templo.x, 'pos_x del templo');
                igual(Number(fila.pos_y), templo.y, 'pos_y del templo');
                igual(Number(fila.pos_z), templo.z, 'pos_z del templo');
            }
            comprobarEquipo(db, fila.id, 'tras sembrar dos veces');
            igual(Number(db.db.prepare('SELECT COUNT(*) AS n FROM players').get().n), 1,
                'número de personajes tras sembrar dos veces');
            igual(Number(db.db.prepare('SELECT COUNT(*) AS n FROM accounts').get().n), 1,
                'número de cuentas tras sembrar dos veces');
            // Se rompe TODO el equipo y se vuelve a sembrar: debe restaurarlo sin duplicar.
            db.db.prepare('DELETE FROM player_items WHERE player_id = ?').run(Number(fila.id));
        } finally {
            db.close();
        }
        ejecutar();
        db = new Database({ file: dbFile }).open();
        try {
            const fila = db.findCharacterByName('Sun Wukong');
            comprobarEquipo(db, fila.id, 'tras reparar');
            igual(Number(db.db.prepare('SELECT COUNT(*) AS n FROM players').get().n), 1,
                'número de personajes tras reparar');
        } finally {
            db.close();
        }
        return 'cuenta wukong / Sun Wukong / mochila + 8 piezas de equipo OK';
    } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
    }
});

// ---------------------------------------------------------------------------
// Resumen
// ---------------------------------------------------------------------------
console.log('');
console.log('Resultado: ' + resultado.pass + ' PASS, ' + resultado.fail + ' FAIL');
if (resultado.fail > 0) {
    resultado.fallos.forEach((f) => console.log('  - ' + f));
    process.exit(1);
}
console.log('WUKONG TEST: PASS');
