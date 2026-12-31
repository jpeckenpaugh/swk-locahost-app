#!/usr/bin/env node
/**
 * Validación integral de Wukong Isle.
 *
 *     node tools/test-wukong.mjs      (o npm run test:isla)
 *
 * Comprueba, con los módulos del propio motor y sólo dependencias de Node:
 *   - config.js (claves y valores del contrato de Wukong);
 *   - definiciones de data/XML (vocaciones, aspecto 500, monturas, grupos, NPC vacío);
 *   - data/items/items.xml (rango 40001–49999, ids del contrato);
 *   - data/world/island.map.json (carga y valida, borde de agua, tierra conexa,
 *     templo transitable y en zona de protección, waypoints y recogibles alcanzables);
 *   - coherencia con client/jetyum/assets/things.json (objetos y aspecto 500);
 *   - que no queden ids heredados en config ni en el mapa;
 *   - que tools/seed-wukong.mjs sea idempotente y repare la mochila.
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
const config = require('../config.js');

const AGUA = 40001;
const IDS_CONTRATO_SUELO = [40001, 40002, 40003, 40004, 40005, 40006];
const IDS_CONTRATO_PROPS = [40101, 40102, 40103, 40104, 40105, 40106, 40107];
const IDS_CONTRATO_RECOGIBLES = [40201, 40202, 40203, 40204];
const IDS_CONTRATO = [...IDS_CONTRATO_SUELO, ...IDS_CONTRATO_PROPS, ...IDS_CONTRATO_RECOGIBLES];
const RANGO_MIN = 40001;
const RANGO_MAX = 49999;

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
    igual(config.corpseFallbackId, 40203, 'corpseFallbackId');
    igual(config.playerCorpseId, 40203, 'playerCorpseId');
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

check('outfits.js: único aspecto lookType 500 Sun Wukong', () => {
    const bruto = require('../data/XML/outfits.js');
    assert(Array.isArray(bruto), 'outfits.js debe exportar un array');
    igual(bruto.length, 1, 'número de aspectos');
    igual(Number(bruto[0].id), 500, 'id del aspecto');
    igual(bruto[0].name, 'Sun Wukong', 'nombre del aspecto');
    assertEquals(bruto[0].sex, 'any', 'sex');
    igual(bruto[0].player, true, 'player');
    assert(Array.isArray(bruto[0].addons) && bruto[0].addons.length === 0, 'addons debe estar vacío');
    aspectosMap = Definiciones.loadOutfits(ruta(config.outfitsXml));
    assert(aspectosMap.has(500), 'el aspecto 500 no está cargado');
    igual(aspectosMap.get(500).name, 'Sun Wukong', 'nombre cargado');
    igual(aspectosMap.get(500).player, true, 'player cargado');
    igual(aspectosMap.get(500).addons.size, 0, 'addons cargados');
    return 'lookType 500';
});

function assertEquals(a, b, nombre) {
    igual(a, b, nombre);
}

check('mounts.js vacío, grupos válidos y npcs.xml vacío', () => {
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
    const npcs = Xml.loadNpcs(npcsRuta);
    igual(npcs.size, 0, 'npcs.xml debe estar vacío');
    return grupos.size + ' grupos, 0 monturas, 0 NPC';
});

// ---------------------------------------------------------------------------
// 3. items.xml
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
    return itemTypes.size + ' objetos';
});

// ---------------------------------------------------------------------------
// 4. things.json (arte del cliente)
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
check('client/jetyum/assets/things.json existe con objetos y aspecto 500', () => {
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
            faltan.slice(0, 10).join(', ') + (faltan.length > 10 ? '…' : ''));
    }
    const aspectos = listaDeThings('outfits');
    const wukong = aspectos.find((o) => Number(o.id) === 500);
    assert(wukong, 'things.json no tiene el aspecto (outfit) 500 de Sun Wukong');
    assert(wukong.flags && wukong.flags.hd === true, 'el aspecto 500 debe llevar la bandera hd');
    assert(Number(wukong.flags && wukong.flags.nameLift) > 0,
        'el aspecto 500 necesita nameLift para que el nombre no tape la cara');
    return idsCosas.size + ' objetos, ' + aspectos.length + ' aspectos, nameLift ' + wukong.flags.nameLift;
});

// ---------------------------------------------------------------------------
// 5. Mapa de la isla
// ---------------------------------------------------------------------------
let mapa = null;
let mapaRuta = null;
let mapaJson = null;
check('island.map.json carga y valida con el loader del motor', () => {
    mapaRuta = config.mapFile
        ? ruta(config.mapFile)
        : ruta(path.join(config.worldDirectory, (config.mapName || 'island') + '.map.json'));
    assert(fs.existsSync(mapaRuta), 'falta el mapa ' + path.relative(ROOT, mapaRuta));
    assert(itemTypes, 'no se pudo cargar items.xml; el mapa no se puede validar');
    mapaJson = JSON.parse(fs.readFileSync(mapaRuta, 'utf8'));
    const cargado = MapLoader.loadMap(mapaRuta, {
        itemTypes: itemTypes,
        monsterTypes: new Map(),
        npcTypes: new Map()
    });
    if (!cargado.report.ok) {
        throw new Error('el mapa tiene errores:\n' + cargado.report.format());
    }
    mapa = cargado.map;
    assert(mapa, 'loadMap no devolvió mapa');
    igual(Number(mapaJson.width), 48, 'ancho');
    igual(Number(mapaJson.height), 48, 'alto');
    igual(Number(mapaJson.floors), 16, 'plantas');
    igual(Number(mapaJson.defaultGround && mapaJson.defaultGround['7']), AGUA, 'defaultGround de la planta 7');
    igual(Number(mapaJson.fallbackGround), AGUA, 'fallbackGround');
    return mapaJson.name + ' ' + mapa.width + 'x' + mapa.height + ', ' + mapaJson.tiles.length + ' tiles';
});

check('borde de agua: las cuatro orillas del mapa son agua (40001)', () => {
    assert(mapa, 'mapa no cargado');
    for (let y = 0; y < mapa.height; y += 1) {
        for (let x = 0; x < mapa.width; x += 1) {
            if (x !== 0 && y !== 0 && x !== mapa.width - 1 && y !== mapa.height - 1) continue;
            const g = mapa.getGround(x, y, 7);
            igual(g && g.typeId, AGUA, 'borde en (' + x + ',' + y + ')');
        }
    }
    return 'perímetro completo de agua';
});

check('templo/spawn: transitable, sin bloqueo y en zona de protección', () => {
    assert(mapa, 'mapa no cargado');
    const templo = mapa.getWaypoint('temple');
    assert(templo, 'falta el waypoint temple');
    const ciudad = (mapaJson.towns || []).find((t) => Number(t.id) === 1);
    assert(ciudad && Array.isArray(ciudad.temple), 'falta la ciudad 1 con su templo');
    igual(Number(ciudad.temple[0]), templo.x, 'templo ciudad x');
    igual(Number(ciudad.temple[1]), templo.y, 'templo ciudad y');
    const tile = mapa.getTile(templo.x, templo.y, templo.z);
    assert(tile, 'el templo no tiene tile explícito');
    assert(!tile.ground.blocksSolid, 'el suelo del templo bloquea');
    assert(!tile.hasBlockingItem(), 'el templo tiene un objeto que bloquea');
    assert(mapa.isWalkable(templo.x, templo.y, templo.z), 'el templo no es transitable');
    assert(tile.isProtectionZone(), 'el templo no está en zona de protección');
    return 'templo en (' + templo.x + ',' + templo.y + ',' + templo.z + ')';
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

check('la tierra transitable está conectada desde el templo', () => {
    assert(mapa, 'mapa no cargado');
    const templo = mapa.getWaypoint('temple');
    const vistos = floodDesde(mapa, templo, templo.z);
    const sueltas = [];
    for (let y = 0; y < mapa.height; y += 1) {
        for (let x = 0; x < mapa.width; x += 1) {
            if (esAgua(mapa, x, y, 7)) continue;
            if (!mapa.isWalkable(x, y, 7)) continue;
            if (!vistos.has(x + ',' + y)) {
                sueltas.push('(' + x + ',' + y + ')');
            }
        }
    }
    assert(sueltas.length === 0, 'casillas de tierra transitables no alcanzables desde el templo: ' +
        sueltas.slice(0, 10).join(', ') + (sueltas.length > 10 ? '…' : ''));
    return vistos.size + ' casillas transitables conectadas';
});

check('waypoints, recogibles y props: alcanzables y sin solaparse', () => {
    assert(mapa, 'mapa no cargado');
    const templo = mapa.getWaypoint('temple');
    const vistos = floodDesde(mapa, templo, templo.z);
    const nombres = [...mapa.waypoints.keys()];
    assert(nombres.includes('temple') && nombres.length >= 3, 'debe haber temple y al menos dos lugares más');
    for (const nombre of nombres) {
        const p = mapa.getWaypoint(nombre);
        assert(mapa.isWalkable(p.x, p.y, p.z), 'el waypoint "' + nombre + '" no es transitable');
        assert(vistos.has(p.x + ',' + p.y), 'el waypoint "' + nombre + '" no es alcanzable');
    }
    const recogibles = new Set([40202, 40203, 40204]);
    let totalRecogibles = 0;
    for (const tile of mapaJson.tiles) {
        const items = tile.items || [];
        const ids = items.map((it) => Number(typeof it === 'object' && it !== null ? it.id : it));
        assert(new Set(ids).size === ids.length, 'items duplicados en (' + tile.x + ',' + tile.y + ')');
        assert(ids.filter((id) => recogibles.has(id)).length <= 1,
            'dos recogibles en la misma casilla (' + tile.x + ',' + tile.y + ')');
        for (const id of ids) {
            if (!recogibles.has(id)) continue;
            totalRecogibles += 1;
            assert(vistos.has(tile.x + ',' + tile.y),
                'recogible ' + id + ' en (' + tile.x + ',' + tile.y + ') no es alcanzable');
        }
    }
    assert(totalRecogibles >= 4, 'debe haber varios recogibles en la isla');
    for (const id of recogibles) {
        assert(mapaJson.tiles.some((t) => (t.items || []).some((it) =>
            Number(typeof it === 'object' && it !== null ? it.id : it) === id)),
            'no hay ningún recogible ' + id + ' en el mapa');
    }
    return nombres.length + ' waypoints, ' + totalRecogibles + ' recogibles';
});

check('todos los ids de objeto usados en el mapa existen en items.xml', () => {
    assert(mapaJson, 'mapa no cargado');
    assert(itemTypes, 'items.xml no cargado');
    const usados = new Set();
    for (const tile of mapaJson.tiles) {
        if (tile.ground !== undefined) {
            usados.add(Number(typeof tile.ground === 'object' ? tile.ground.id : tile.ground));
        }
        for (const it of tile.items || []) {
            usados.add(Number(typeof it === 'object' && it !== null ? it.id : it));
        }
    }
    const faltan = [...usados].filter((id) => !itemTypes.has(id));
    assert(faltan.length === 0, 'ids usados en el mapa que no existen en items.xml: ' + faltan.join(', '));
    return usados.size + ' ids usados';
});

check('configuración: ids referenciados existen y el aspecto inicial es 500', () => {
    assert(itemTypes, 'items.xml no cargado');
    assert(aspectosMap, 'outfits.js no cargado');
    const refs = ['newPlayerContainerId', 'moneyItemId', 'corpseFallbackId', 'playerCorpseId', 'depotItemId'];
    for (const clave of refs) {
        const id = Number(config[clave]);
        assert(itemTypes.has(id), config[clave] + '=' + config[clave] + ' no existe en items.xml');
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
    return 'referencias coherentes';
});

check('sin ids heredados en config ni en el mapa', () => {
    const prohibidos = new Set([
        3031, 2152, 2160, 2412, 12246, 11109, 11112,
        21050, 21051, 21052, 21053,
        2417, 2415, 2416, 12181, 12183, 12177, 12174
    ]);
    for (let id = 20001; id <= 20216; id += 1) {
        prohibidos.add(id);
    }
    const encontrados = [];
    const recorrer = (valor, rutaActual) => {
        if (typeof valor === 'number') {
            if (prohibidos.has(valor)) encontrados.push(rutaActual + '=' + valor);
        } else if (Array.isArray(valor)) {
            valor.forEach((v, i) => recorrer(v, rutaActual + '[' + i + ']'));
        } else if (valor && typeof valor === 'object') {
            for (const [k, v] of Object.entries(valor)) {
                recorrer(v, rutaActual + '.' + k);
            }
        }
    };
    recorrer(config, 'config');
    assert(mapaJson, 'mapa no cargado');
    recorrer(mapaJson, 'mapa');
    assert(encontrados.length === 0, 'ids heredados encontrados: ' + encontrados.slice(0, 10).join(', '));
    return 'ninguno';
});

// ---------------------------------------------------------------------------
// 6. Semilla de Sun Wukong (idempotencia y reparación de mochila)
// ---------------------------------------------------------------------------
check('seed-wukong.mjs crea a Sun Wukong, es idempotente y repara la mochila', () => {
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
            const mochilas = db.db.prepare(
                "SELECT * FROM player_items WHERE player_id = ? AND slot = 'backpack' AND item_type = 40201"
            ).all(Number(fila.id));
            igual(mochilas.length, 1, 'mochilas 40201 equipadas');
            const total = db.db.prepare('SELECT COUNT(*) AS n FROM players').get().n;
            igual(Number(total), 1, 'número de personajes tras sembrar dos veces');
            const totalCuentas = db.db.prepare('SELECT COUNT(*) AS n FROM accounts').get().n;
            igual(Number(totalCuentas), 1, 'número de cuentas tras sembrar dos veces');
            // Se rompe la mochila y se vuelve a sembrar: debe repararla sin duplicar.
            db.db.prepare('DELETE FROM player_items WHERE player_id = ?').run(Number(fila.id));
        } finally {
            db.close();
        }
        ejecutar();
        db = new Database({ file: dbFile }).open();
        try {
            const fila = db.findCharacterByName('Sun Wukong');
            const mochilas = db.db.prepare(
                "SELECT * FROM player_items WHERE player_id = ? AND slot = 'backpack' AND item_type = 40201"
            ).all(Number(fila.id));
            igual(mochilas.length, 1, 'mochila reparada');
        } finally {
            db.close();
        }
        return 'cuenta wukong / Sun Wukong / mochila 40201 OK';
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
