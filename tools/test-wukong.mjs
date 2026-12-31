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
const IDS_CONTRATO_SUELO = [40001, 40002, 40003, 40004, 40005, 40006];
const IDS_CONTRATO_PROPS = [40101, 40102, 40103, 40104, 40105, 40106, 40107];
const IDS_CONTRATO_RECOGIBLES = [40201, 40202, 40203, 40204];
const IDS_CONTRATO_CADAVER = [40205];
const IDS_CONTRATO_EQUIPO = [40301, 40302, 40303, 40304, 40305, 40306, 40307, 40308];
const IDS_CONTRATO = [
    ...IDS_CONTRATO_SUELO, ...IDS_CONTRATO_PROPS, ...IDS_CONTRATO_RECOGIBLES,
    ...IDS_CONTRATO_CADAVER, ...IDS_CONTRATO_EQUIPO
];
const RANGO_MIN = 40001;
const RANGO_MAX = 49999;

const PROPS_BLOQUEANTES = new Set([40101, 40102, 40103, 40104, 40106, 40107]);
const RECOGIBLES = new Set([40202, 40203, 40204]);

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
    igual(config.viewFloorsAbove, 1, 'viewFloorsAbove');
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
    // El cadáver genérico (40205) y el equipamiento (40301–40308) deben estar.
    assert(itemTypes.has(40205), 'falta el cadáver genérico 40205 en items.xml');
    IDS_CONTRATO_EQUIPO.forEach((id) => assert(itemTypes.has(id), 'falta el equipo ' + id + ' en items.xml'));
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
    [40205, ...IDS_CONTRATO_EQUIPO].forEach((id) => {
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
check('island.map.json (96×96) carga y valida con loader, monstruos y NPCs reales', () => {
    mapaRuta = config.mapFile
        ? ruta(config.mapFile)
        : ruta(path.join(config.worldDirectory, (config.mapName || 'island') + '.map.json'));
    assert(fs.existsSync(mapaRuta), 'falta el mapa ' + path.relative(ROOT, mapaRuta));
    assert(itemTypes, 'no se pudo cargar items.xml; el mapa no se puede validar');
    assert(monsterTypes.size > 0, 'no se pudieron cargar los monstruos; el mapa no se puede validar');
    assert(npcTypes.size > 0, 'no se pudieron cargar los NPCs; el mapa no se puede validar');
    mapaJson = JSON.parse(fs.readFileSync(mapaRuta, 'utf8'));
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
    igual(Number(mapaJson.defaultGround && mapaJson.defaultGround['7']), AGUA, 'defaultGround de la planta 7');
    igual(Number(mapaJson.fallbackGround), AGUA, 'fallbackGround');
    igual(mapaJson.name, 'Wukong Isle', 'nombre del mapa');
    return mapaJson.name + ' ' + mapa.width + 'x' + mapa.height + ', ' + mapaJson.tiles.length + ' tiles';
});

check('el mapa coincide con el generador determinista tools/generar-isla.mjs', () => {
    assert(mapaJson, 'mapa no cargado');
    const generado = generarIsla();
    delete generado._stats;
    igual(JSON.stringify(generado), JSON.stringify(mapaJson),
        'island.map.json está desactualizado respecto a tools/generar-isla.mjs; vuelve a ejecutar el generador');
    return 'mapa reproducible byte a byte';
});

check('borde de agua: perímetro y margen de 4 casillas son agua (40001)', () => {
    assert(mapa, 'mapa no cargado');
    const margen = 4;
    for (let y = 0; y < mapa.height; y += 1) {
        for (let x = 0; x < mapa.width; x += 1) {
            if (x >= margen && y >= margen && x < mapa.width - margen && y < mapa.height - margen) continue;
            const g = mapa.getGround(x, y, 7);
            igual(g && g.typeId, AGUA, 'borde en (' + x + ',' + y + ')');
        }
    }
    let maxRadio = 0;
    mapaJson.tiles.forEach((t) => {
        maxRadio = Math.max(maxRadio, Math.hypot(t.x - 48, t.y - 48));
    });
    assert(mapaJson.tiles.length >= 3000, 'la isla de 96×96 debería tener al menos 3000 casillas de tierra, tiene ' +
        mapaJson.tiles.length);
    assert(maxRadio <= 40, 'hay tierra demasiado lejos del centro (radio ' + maxRadio.toFixed(2) + ')');
    return mapaJson.tiles.length + ' casillas de tierra, radio máx. ' + maxRadio.toFixed(1) +
        ', perímetro + margen de ' + margen + ' de agua';
});

check('templo/spawn: [48,48,7], transitable, sin bloqueo y en zona de protección', () => {
    assert(mapa, 'mapa no cargado');
    const templo = mapa.getWaypoint('temple');
    assert(templo, 'falta el waypoint temple');
    igual(templo.x, 48, 'templo x');
    igual(templo.y, 48, 'templo y');
    igual(templo.z, 7, 'templo z');
    const ciudad = (mapaJson.towns || []).find((t) => Number(t.id) === 1);
    assert(ciudad && Array.isArray(ciudad.temple), 'falta la ciudad 1 con su templo');
    igual(Number(ciudad.temple[0]), templo.x, 'templo ciudad x');
    igual(Number(ciudad.temple[1]), templo.y, 'templo ciudad y');
    igual(Number(ciudad.temple[2]), templo.z, 'templo ciudad z');
    const tile = mapa.getTile(templo.x, templo.y, templo.z);
    assert(tile, 'el templo no tiene tile explícito');
    assert(!tile.ground.blocksSolid, 'el suelo del templo bloquea');
    assert(!tile.hasBlockingItem(), 'el templo tiene un objeto que bloquea');
    assert(mapa.isWalkable(templo.x, templo.y, templo.z), 'el templo no es transitable');
    assert(tile.isProtectionZone(), 'el templo no está en zona de protección');
    // La aldea protegida debe ser más grande que el claro antiguo (al menos radio 9).
    for (const [dx, dy] of [[9, 0], [-9, 0], [0, 9], [0, -9]]) {
        const t = mapa.getTile(templo.x + dx, templo.y + dy, templo.z);
        assert(t && t.isProtectionZone(), 'la zona de protección no llega a (' +
            (templo.x + dx) + ',' + (templo.y + dy) + ')');
    }
    return 'templo en (' + templo.x + ',' + templo.y + ',' + templo.z + '), PZ ≥ radio 9';
});

function esAgua(m, x, y, z) {
    const g = m.getGround(x, y, z);
    return !g || g.typeId === AGUA;
}

function vecinos(m, x, y, z) {
    const salida = [];
    for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
            if (!dx && !dy) continue;
            const nx = x + dx;
            const ny = y + dy;
            if (!m.inBounds(nx, ny, z)) continue;
            if (esAgua(m, nx, ny, z)) continue;
            if (!m.isWalkable(nx, ny, z)) continue;
            if (!m.canWalk({ x, y, z }, { x: nx, y: ny, z }).allowed) continue;
            salida.push([nx, ny]);
        }
    }
    return salida;
}

function floodDesde(m, inicio, z) {
    const vistos = new Set([inicio.x + ',' + inicio.y]);
    const cola = [[inicio.x, inicio.y]];
    while (cola.length) {
        const [x, y] = cola.shift();
        for (const [nx, ny] of vecinos(m, x, y, z)) {
            const k = nx + ',' + ny;
            if (vistos.has(k)) continue;
            vistos.add(k);
            cola.push([nx, ny]);
        }
    }
    return vistos;
}

function tileDe(m, x, y, z) {
    return m.getTile(x, y, z);
}

function itemsDeMapaTile(m, x, y, z) {
    const t = m.getTile(x, y, z);
    return t ? t.getItems().filter((it) => !it.isGround) : [];
}

check('la tierra transitable está conectada desde el templo', () => {
    assert(mapa, 'mapa no cargado');
    const templo = mapa.getWaypoint('temple');
    const vistos = floodDesde(mapa, templo, templo.z);
    const sueltas = [];
    for (let y = 0; y < mapa.height; y += 1) {
        for (let x = 0; x < mapa.width; x += 1) {
            if (esAgua(mapa, x, y, 7)) continue;
            if (!mapa.isWalkable(x, y, 7)) continue;
            if (!vistos.has(x + ',' + y)) sueltas.push('(' + x + ',' + y + ')');
        }
    }
    assert(sueltas.length === 0, 'casillas de tierra transitables no alcanzables desde el templo: ' +
        sueltas.slice(0, 10).join(', ') + (sueltas.length > 10 ? '…' : ''));
    return vistos.size + ' casillas transitables conectadas';
});

check('waypoints: temple + norte/sur/este/oeste (+ hitos), transitables y en su comarca', () => {
    assert(mapa, 'mapa no cargado');
    const vistos = floodDesde(mapa, mapa.getWaypoint('temple'), 7);
    const nombres = [...mapa.waypoints.keys()];
    for (const requerido of ['temple', 'northBeach', 'southWilds', 'eastMeadow', 'westWoods']) {
        assert(nombres.includes(requerido), 'falta el waypoint "' + requerido + '"');
    }
    for (const nombre of nombres) {
        const p = mapa.getWaypoint(nombre);
        igual(p.z, 7, 'planta del waypoint ' + nombre);
        assert(mapa.isWalkable(p.x, p.y, p.z), 'el waypoint "' + nombre + '" no es transitable');
        assert(vistos.has(p.x + ',' + p.y), 'el waypoint "' + nombre + '" no es alcanzable');
    }
    const norte = mapa.getWaypoint('northBeach');
    const sur = mapa.getWaypoint('southWilds');
    const este = mapa.getWaypoint('eastMeadow');
    const oeste = mapa.getWaypoint('westWoods');
    assert(norte.y <= 32, 'northBeach debe estar en el norte (y <= 32), está en y=' + norte.y);
    assert(sur.y >= 64, 'southWilds debe estar en el sur (y >= 64), está en y=' + sur.y);
    assert(este.x >= 64, 'eastMeadow debe estar en el este (x >= 64), está en x=' + este.x);
    assert(oeste.x <= 32, 'westWoods debe estar en el oeste (x <= 32), está en x=' + oeste.x);
    return nombres.length + ' waypoints: ' + nombres.join(', ');
});

check('NPCs: los 3 de la aldea colocados en el pueblo, transitables y sin solapes', () => {
    assert(mapa, 'mapa no cargado');
    const vistos = floodDesde(mapa, mapa.getWaypoint('temple'), 7);
    const templo = mapa.getWaypoint('temple');
    const crudos = mapaJson.npcs || [];
    assert(Array.isArray(crudos) && crudos.length >= NPC_ESPERADOS.length,
        'el mapa debe colocar al menos ' + NPC_ESPERADOS.length + ' NPCs');
    const porNombre = new Map(crudos.map((n) => [n.name, n]));
    const celdas = new Set();
    const recogiblesCeldas = new Set();
    for (const tile of mapaJson.tiles) {
        for (const id of itemsDeTile(tile)) {
            if (RECOGIBLES.has(id)) recogiblesCeldas.add(tile.x + ',' + tile.y);
        }
    }
    NPC_ESPERADOS.forEach((name) => {
        const n = porNombre.get(name);
        assert(n, 'el mapa no coloca al NPC "' + name + '"');
        igual(Number(n.z), 7, 'z de NPC ' + name);
        assert(Number(n.radius) === 0 || Number(n.radius) === 1, 'radio de NPC ' + name + ' debe ser 0 o 1');
        const x = Number(n.x);
        const y = Number(n.y);
        const k = x + ',' + y;
        assert(!celdas.has(k), 'dos NPCs comparten casilla en ' + k);
        celdas.add(k);
        const c = mapa.getTile(x, y, 7);
        assert(c, 'el NPC ' + name + ' está en una casilla sin tile explícito');
        assert(mapa.isWalkable(x, y, 7), 'el NPC ' + name + ' no está en casilla transitable');
        assert(!c.hasBlockingItem(), 'el NPC ' + name + ' comparte casilla con un prop bloqueante');
        assert(vistos.has(k), 'el NPC ' + name + ' no es alcanzable desde el templo');
        assert(c.isProtectionZone(), 'el NPC ' + name + ' debe estar en la aldea protegida');
        assert(!(x === templo.x && y === templo.y),
            'el NPC ' + name + ' no puede estar en el spawn del templo');
        assert(![...mapa.waypoints.values()].some((p) => p.x === x && p.y === y),
            'el NPC ' + name + ' no puede estar sobre un waypoint');
        assert(!recogiblesCeldas.has(k), 'el NPC ' + name + ' no puede estar sobre un recogible');
        assert(!itemsDeMapaTile(mapa, x, y, 7).some((it) => RECOGIBLES.has(it.typeId)),
            'el NPC ' + name + ' comparte casilla con un recogible');
        assert(Math.max(Math.abs(x - templo.x), Math.abs(y - templo.y)) <= 12,
            'el NPC ' + name + ' debe estar en/alrededor de la aldea central');
    });
    return NPC_ESPERADOS.join(', ');
});

check('spawns: 9 especies por comarca, celdas transitables, fuera de PZ y sin props/recogibles', () => {
    assert(mapa, 'mapa no cargado');
    const templo = mapa.getWaypoint('temple');
    const vistos = floodDesde(mapa, templo, 7);
    const crudos = mapaJson.spawns || [];
    assert(Array.isArray(crudos) && crudos.length > 0, 'el mapa no tiene spawns');
    const conteo = new Map(MONSTRUOS_ESPERADOS.map((n) => [n, 0]));
    const recogiblesCeldas = new Set();
    for (const tile of mapaJson.tiles) {
        for (const id of itemsDeTile(tile)) {
            if (RECOGIBLES.has(id)) recogiblesCeldas.add(tile.x + ',' + tile.y);
        }
    }
    const celdasSpawn = new Set();
    const problemas = [];

    crudos.forEach((area, idx) => {
        const x = Number(area.x);
        const y = Number(area.y);
        const z = Number(area.z);
        const radio = Number(area.radius);
        const intervalo = Number(area.interval);
        const donde = 'spawn #' + idx + ' en (' + x + ',' + y + ')';
        if (z !== 7) problemas.push(donde + ': planta distinta de 7');
        if (!(radio >= 2 && radio <= 3)) problemas.push(donde + ': radio fuera de 2–3 (' + radio + ')');
        if (!(intervalo >= 45000 && intervalo <= 90000)) {
            problemas.push(donde + ': intervalo fuera de 45000–90000 (' + intervalo + ')');
        }
        if (!Array.isArray(area.monsters) || area.monsters.length === 0) {
            problemas.push(donde + ': sin monstruos');
            return;
        }
        const especies = area.monsters.map((m) => m && m.name);
        especies.forEach((name) => {
            if (!MONSTRUOS_ESPERADOS.includes(name)) {
                problemas.push(donde + ': especie desconocida "' + name + '"');
                return;
            }
            conteo.set(name, conteo.get(name) + 1);
            const region = REGION_POR_ESPECIE[name];
            if (!regionCumple(x, y, region)) {
                problemas.push(donde + ': ' + name + ' no está en la comarca ' + region);
            }
        });
        if (Math.max(Math.abs(x - templo.x), Math.abs(y - templo.y)) < 12) {
            problemas.push(donde + ': demasiado cerca del templo');
        }
        for (let dy = -radio; dy <= radio; dy += 1) {
            for (let dx = -radio; dx <= radio; dx += 1) {
                const cx = x + dx;
                const cy = y + dy;
                const k = cx + ',' + cy;
                if (celdasSpawn.has(k)) problemas.push(donde + ': solapa otra zona de spawn en ' + k);
                celdasSpawn.add(k);
                if (!mapa.inBounds(cx, cy, 7)) {
                    problemas.push(donde + ': casilla fuera del mapa (' + cx + ',' + cy + ')');
                    continue;
                }
                if (esAgua(mapa, cx, cy, 7)) {
                    problemas.push(donde + ': agua en (' + cx + ',' + cy + ')');
                    continue;
                }
                const t = mapa.getTile(cx, cy, 7);
                if (!mapa.isWalkable(cx, cy, 7)) {
                    problemas.push(donde + ': casilla no transitable en (' + cx + ',' + cy + ')');
                }
                if (t && t.hasBlockingItem()) {
                    problemas.push(donde + ': prop bloqueante en (' + cx + ',' + cy + ')');
                }
                if (t && t.isProtectionZone()) {
                    problemas.push(donde + ': casilla en zona protegida (' + cx + ',' + cy + ')');
                }
                const items = itemsDeMapaTile(mapa, cx, cy, 7);
                if (items.some((it) => RECOGIBLES.has(it.typeId))) {
                    problemas.push(donde + ': recogible en (' + cx + ',' + cy + ')');
                }
                if (!vistos.has(k)) {
                    problemas.push(donde + ': casilla no alcanzable en (' + cx + ',' + cy + ')');
                }
                if (recogiblesCeldas.has(k)) {
                    problemas.push(donde + ': recogible en la casilla (' + cx + ',' + cy + ')');
                }
            }
        }
    });

    MONSTRUOS_ESPERADOS.forEach((name) => {
        if (conteo.get(name) < 4) {
            problemas.push('se esperaban al menos 4 apariciones de ' + name + ', hay ' + conteo.get(name));
        }
    });
    assert(problemas.length === 0, problemas.slice(0, 12).join('; ') +
        (problemas.length > 12 ? ' … (' + problemas.length + ' problemas)' : ''));

    // Comprobaciones por comarca (además de la validación por área).
    const porRegion = { north: [], south: [], east: [], west: [] };
    crudos.forEach((area) => {
        area.monsters.forEach((m) => {
            const region = REGION_POR_ESPECIE[m.name];
            if (region && !porRegion[region].includes(m.name)) porRegion[region].push(m.name);
        });
    });
    assert(porRegion.north.includes('Naga') && porRegion.north.includes('Crab'),
        'el norte debe tener Naga y Crab');
    assert(['Snake', 'Scorpion', 'Spider'].every((n) => porRegion.south.includes(n)),
        'el sur debe tener Snake, Scorpion y Spider');
    assert(porRegion.east.includes('Pig') && porRegion.east.includes('Bull'),
        'el este debe tener Pig y Bull');
    assert(porRegion.west.includes('Lion') && porRegion.west.includes('Bear'),
        'el oeste debe tener Lion y Bear');
    return crudos.length + ' zonas, ' + [...conteo.entries()].map(([n, c]) => n + '×' + c).join(', ');
});

check('recogibles: al menos 8 melocotones, 8 plátanos y 6 monedas; alcanzables y sin solapes', () => {
    assert(mapa, 'mapa no cargado');
    const templo = mapa.getWaypoint('temple');
    const vistos = floodDesde(mapa, templo, 7);
    const crudos = mapaJson.spawns || [];
    const celdasSpawn = new Set();
    crudos.forEach((area) => {
        for (let dy = -area.radius; dy <= area.radius; dy += 1) {
            for (let dx = -area.radius; dx <= area.radius; dx += 1) {
                celdasSpawn.add((area.x + dx) + ',' + (area.y + dy));
            }
        }
    });
    const waypointCeldas = new Set([...mapa.waypoints.values()].map((p) => p.x + ',' + p.y));
    const npcCeldas = new Set((mapaJson.npcs || []).map((n) => n.x + ',' + n.y));
    const cuentas = { 40202: 0, 40203: 0, 40204: 0 };
    let total = 0;

    for (const tile of mapaJson.tiles) {
        const items = itemsDeTile(tile);
        const k = tile.x + ',' + tile.y;
        assert(new Set(items).size === items.length, 'items duplicados en (' + tile.x + ',' + tile.y + ')');
        const picks = items.filter((id) => RECOGIBLES.has(id));
        assert(picks.length <= 1, 'dos recogibles en la misma casilla (' + tile.x + ',' + tile.y + ')');
        assert(!(picks.length > 0 && items.some((id) => PROPS_BLOQUEANTES.has(id))),
            'recogible bajo prop bloqueante en (' + tile.x + ',' + tile.y + ')');
        for (const id of picks) {
            assert(id in cuentas, 'recogible con id inesperado ' + id);
            cuentas[id] += 1;
            total += 1;
            assert(!waypointCeldas.has(k), 'recogible ' + id + ' sobre waypoint en (' + k + ')');
            assert(!npcCeldas.has(k), 'recogible ' + id + ' sobre NPC en (' + k + ')');
            assert(!celdasSpawn.has(k), 'recogible ' + id + ' dentro de zona de spawn en (' + k + ')');
            const t = mapa.getTile(tile.x, tile.y, 7);
            assert(t && !t.hasBlockingItem(), 'recogible ' + id + ' en casilla bloqueada (' + k + ')');
            assert(mapa.isWalkable(tile.x, tile.y, 7), 'recogible ' + id + ' en casilla no transitable (' + k + ')');
            assert(vistos.has(k), 'recogible ' + id + ' en (' + k + ') no es alcanzable');
        }
    }
    assert(cuentas[40202] >= 8, 'se esperaban al menos 8 melocotones, hay ' + cuentas[40202]);
    assert(cuentas[40203] >= 8, 'se esperaban al menos 8 plátanos, hay ' + cuentas[40203]);
    assert(cuentas[40204] >= 6, 'se esperaban al menos 6 monedas de jade, hay ' + cuentas[40204]);
    return total + ' recogibles: ' + cuentas[40202] + ' melocotones, ' +
        cuentas[40203] + ' plátanos, ' + cuentas[40204] + ' monedas';
});

check('props: sin bloqueantes en caminos, PZ, waypoints, NPCs, spawns, recogibles ni pegados', () => {
    assert(mapa, 'mapa no cargado');
    const waypointCeldas = new Set([...mapa.waypoints.values()].map((p) => p.x + ',' + p.y));
    const npcCeldas = new Set((mapaJson.npcs || []).map((n) => n.x + ',' + n.y));
    const spawnCeldas = new Set();
    (mapaJson.spawns || []).forEach((area) => {
        for (let dy = -area.radius; dy <= area.radius; dy += 1) {
            for (let dx = -area.radius; dx <= area.radius; dx += 1) {
                spawnCeldas.add((area.x + dx) + ',' + (area.y + dy));
            }
        }
    });
    const problemas = [];
    const propsVistos = new Map();
    for (const tile of mapaJson.tiles) {
        const items = itemsDeTile(tile);
        const bloques = items.filter((id) => PROPS_BLOQUEANTES.has(id));
        if (bloques.length === 0) continue;
        const k = tile.x + ',' + tile.y;
        if (bloques.length > 1) problemas.push('varios props bloqueantes en (' + k + ')');
        bloques.forEach((id) => propsVistos.set(id, (propsVistos.get(id) || 0) + 1));
        const t = mapa.getTile(tile.x, tile.y, 7);
        if (tile.ground === 40005 || tile.ground === 40006) {
            problemas.push('prop bloqueante sobre camino/piedra en (' + k + ')');
        }
        if (t && t.isProtectionZone()) problemas.push('prop bloqueante en zona protegida (' + k + ')');
        if (waypointCeldas.has(k)) problemas.push('prop bloqueante sobre waypoint (' + k + ')');
        if (npcCeldas.has(k)) problemas.push('prop bloqueante sobre NPC (' + k + ')');
        if (spawnCeldas.has(k)) problemas.push('prop bloqueante en zona de spawn (' + k + ')');
        if (items.some((id) => RECOGIBLES.has(id))) {
            problemas.push('prop bloqueante sobre recogible (' + k + ')');
        }
        for (let dy = -1; dy <= 1; dy += 1) {
            for (let dx = -1; dx <= 1; dx += 1) {
                if (!dx && !dy) continue;
                const vecino = mapaJson.tiles.find((tt) => tt.x === tile.x + dx && tt.y === tile.y + dy);
                if (vecino && itemsDeTile(vecino).some((id) => PROPS_BLOQUEANTES.has(id))) {
                    problemas.push('props bloqueantes pegados en (' + k + ') y (' +
                        (tile.x + dx) + ',' + (tile.y + dy) + ')');
                }
            }
        }
    }
    assert(problemas.length === 0, problemas.slice(0, 12).join('; ') +
        (problemas.length > 12 ? ' … (' + problemas.length + ' problemas)' : ''));
    assert((propsVistos.get(40106) || 0) >= 8, 'deben existir al menos 8 pilares de ruinas/aldea');
    assert((propsVistos.get(40107) || 0) >= 4, 'deben existir al menos 4 postes indicadores');
    return [...propsVistos.entries()].map(([id, n]) => id + '×' + n).join(', ');
});

check('todos los ids de objeto usados en el mapa existen en items.xml', () => {
    assert(mapaJson, 'mapa no cargado');
    assert(itemTypes, 'items.xml no cargado');
    const usados = new Set();
    for (const tile of mapaJson.tiles) {
        if (tile.ground !== undefined) usados.add(idDeItem(tile.ground));
        for (const it of tile.items || []) usados.add(idDeItem(it));
    }
    const faltan = [...usados].filter((id) => !itemTypes.has(id));
    assert(faltan.length === 0, 'ids usados en el mapa que no existen en items.xml: ' + faltan.join(', '));
    const permitidos = new Set([
        ...IDS_CONTRATO_SUELO, ...IDS_CONTRATO_PROPS, ...IDS_CONTRATO_RECOGIBLES
    ]);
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
    // Los aspectos de los 3 NPCs deben existir en outfits/things.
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
