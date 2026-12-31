/**
 * LA ISLA DE WUKONG: generador determinista de `data/world/island.map.json`.
 *
 *     node tools/generar-isla.mjs      (o npm run mundo:isla)
 *
 * Isla vertical de 96×96 con 16 plantas; se usan las plantas z5–z10:
 *
 *   z7  Superficie: playa norte, tierras de musgo del sur, pradera de sabana
 *       del este, bosque ámbar del oeste, ruinas y caminos hacia el pie de las
 *       mesetas. Bajo las mesetas hay roca de acantilado 40016.
 *   z6  Aldea de Wukong en una meseta central (templo, plaza, chozas, fogata,
 *       tablón de avisos, 3 NPCs, zona protegida) y sabana de los leones en una
 *       meseta al oeste.
 *   z5  Cima de los leones (oeste) y paseo de las copas (plataformas y puentes
 *       de cuerda sobre la aldea).
 *   z8  Cuevas de los osos (oeste) y gruta de las mareas (norte, x>=40).
 *   z9  Caverna profunda de los osos y arrecife hundido de la gruta.
 *   z10 Foso profundo de los osos.
 *
 * Las conexiones entre plantas son objetos de recorrido (40115 escaleras de
 * piedra, 40116 enredadera, 40117 charca de marea) sobre casillas transitables
 * con atributo `teleportDestination`. Cada enlace tiene ida y vuelta, y ningún
 * destino cae sobre otro desencadenante.
 *
 * Usa sólo ids propios de Wukong. El formato de salida es `jetyum-map` v1
 * (docs/MAPAS.md). La generación es determinista.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const SUELO = {
    agua: 40001,
    arena: 40002,
    hierba: 40003,
    flores: 40004,
    camino: 40005,
    templo: 40006,
    musgo: 40007,
    sabana: 40008,
    arbolado: 40009,
    cueva: 40010,
    rocaCueva: 40011,
    fondoMarino: 40012,
    musgoMarea: 40013,
    tablas: 40014,
    puente: 40015,
    rocaAcantilado: 40016
};

export const PROPS = {
    palmera: 40101,
    platanero: 40102,
    arbusto: 40103,
    roca: 40104,
    floresSilvestres: 40105,
    pilar: 40106,
    poste: 40107,
    cabana: 40108,
    fogata: 40109,
    santuarioNaga: 40110,
    nidoTejido: 40111,
    guaridaBestias: 40112,
    arcoPastoreo: 40113,
    saliente: 40114,
    escaleras: 40115,
    enredadera: 40116,
    charcaMarea: 40117,
    seta: 40118,
    coral: 40119
};

export const RECOGIBLES = {
    mochila: 40201,
    melocoton: 40202,
    platano: 40203,
    monedaJade: 40204
};

/** Props que bloquean el paso. Los de recorrido/luz (40115–40118) no bloquean. */
export const PROPS_BLOQUEANTES = new Set([
    PROPS.palmera, PROPS.platanero, PROPS.arbusto, PROPS.roca, PROPS.pilar, PROPS.poste,
    PROPS.cabana, PROPS.fogata, PROPS.santuarioNaga, PROPS.nidoTejido, PROPS.guaridaBestias,
    PROPS.arcoPastoreo, PROPS.saliente, PROPS.coral
]);

/** Objetos que llevan `teleportDestination` y conectan plantas. */
export const OBJETOS_RECORRIDO = new Set([
    PROPS.escaleras, PROPS.enredadera, PROPS.charcaMarea
]);

export const TEXTOS_POSTES = {
    norte: 'North: the beach. Nagas and crabs guard the shore.',
    sur: 'South: the wilds. Snakes, scorpions and spiders lurk in the moss.',
    este: 'East: the meadow. Pigs and bulls roam; walk gently.',
    oeste: 'West: the old woods. Lions and bears keep their own counsel.',
    aviso: 'Wukong Village. Elders keep the old stories, and four paths lead out from the temple through four stone stairs (north, south, east, west); vines climb to the Canopy Walk.',
    equipo: 'Travellers: check your gear before the wilds. Jade coins from the village and ruins are worth collecting.'
};

/** Estructuras de la aldea (z6), únicas bloqueantes permitidas en la PZ. */
export const ESTRUCTURAS_VILLA = {
    cabanas: [[42, 44], [54, 52]],
    fogata: [45, 53],
    aviso: [45, 42]
};

/** Hitos de la superficie (z7): uno por comarca, a 3–5 casillas del waypoint. */
export const HITOS_REGION = {
    north: { id: 40110, x: 44, y: 13, z: 7, waypoint: 'northBeach' },
    south: { id: 40111, x: 52, y: 78, z: 7, waypoint: 'southWilds' },
    east: { id: 40113, x: 78, y: 45, z: 7, waypoint: 'eastMeadow' },
    west: { id: 40112, x: 21, y: 63, z: 7, waypoint: 'westWoods' }
};

export const ANCHO = 96;
export const ALTO = 96;
export const PLANTAS = 16;
export const Z_SUPERFICIE = 7;
export const Z_ALDEA = 6;
export const Z_PICO = 5;
export const Z_CUEVA_OSA_MIN = 8;
export const Z_CUEVA_OSA_MAX = 10;
export const CENTRO = 48;
export const CENTRO_SABANA = [22, 50];
export const CENTRO_PICO = [22, 50];
export const CENTRO_OSA = [22, 54];
export const CENTRO_GRUTA = [49, 22];
export const SEMILLA = 0x57756b6f; // "Wuko"
export const RADIO_ISLA = 36.0;
export const BORDE_ARENA = 3.0;
/** Plantas usadas y su suelo por defecto. z5/z6 no tienen suelo por defecto (aire). */
export const SUELO_POR_DEFECTO = { 7: 40001, 8: 40011, 9: 40011, 10: 40011 };

/** Especies, plantas y comarcas de aparición. Total: 36 monstruos. */
export const PLAN_SPAWNS = [
    // Superficie z7
    { name: 'Naga',     zone: 'northBeach',   z: 7, target: [34, 22], radius: 2, interval: 50000, count: 4 },
    { name: 'Snake',    zone: 'southWilds',   z: 7, target: [36, 72], radius: 2, interval: 55000, count: 4 },
    { name: 'Scorpion', zone: 'southWilds',   z: 7, target: [60, 72], radius: 2, interval: 65000, count: 4 },
    { name: 'Spider',   zone: 'southWilds',   z: 7, target: [44, 76], radius: 2, interval: 70000, count: 4 },
    { name: 'Pig',      zone: 'eastMeadow',   z: 7, target: [74, 42], radius: 2, interval: 75000, count: 4 },
    { name: 'Bull',     zone: 'eastMeadow',   z: 7, target: [74, 54], radius: 2, interval: 80000, count: 4 },
    // Sabana de los leones z6 (oeste)
    { name: 'Lion',     zone: 'lionSavanna',  z: 6, target: [18, 48], radius: 2, interval: 85000, count: 2 },
    { name: 'Lion',     zone: 'lionSavanna',  z: 6, target: [20, 54], radius: 2, interval: 86000, count: 2 },
    // Gruta de las mareas z8/z9 (norte, x>=40)
    { name: 'Crab',     zone: 'tideGrotto',   z: 8, target: [46, 20], radius: 2, interval: 60000, count: 2 },
    { name: 'Crab',     zone: 'sunkenReef',   z: 9, target: [56, 27], radius: 2, interval: 70000, count: 2 },
    // Cuevas de los osos z8/z9/z10 (oeste, x<40)
    { name: 'Bear',     zone: 'bearCaves',    z: 8, target: [17, 55], radius: 2, interval: 90000, count: 2 },
    { name: 'Bear',     zone: 'bearHollow',   z: 9, target: [21, 62], radius: 2, interval: 88000, count: 1 },
    { name: 'Bear',     zone: 'deepDen',      z: 10, target: [19, 60], radius: 2, interval: 90000, count: 1 }
];

export const PLAN_NPCS = [
    { name: 'Elder Tamarin', x: CENTRO - 3, y: CENTRO - 3, z: Z_ALDEA, radius: 1 },
    { name: 'Keeper Mango',  x: CENTRO + 3, y: CENTRO - 3, z: Z_ALDEA, radius: 1 },
    { name: 'Pip',           x: CENTRO + 3, y: CENTRO + 3, z: Z_ALDEA, radius: 1 }
];

export const OBJETIVOS_RECOGIBLES = {
    melocoton: 10,
    platano: 10,
    monedaJade: 14 // 8 en superficie + 2 cima + 2 copas + 1 foso + 1 arrecife
};

function hash2(x, y, semilla) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(semilla | 0, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
}

function ruidoValor(x, y, semilla) {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = hash2(x0, y0, semilla);
    const b = hash2(x0 + 1, y0, semilla);
    const c = hash2(x0, y0 + 1, semilla);
    const d = hash2(x0 + 1, y0 + 1, semilla);
    return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
}

function fbm(x, y, semilla) {
    return ruidoValor(x, y, semilla) * 0.65 +
        ruidoValor(x * 2.13 + 7.1, y * 2.13 - 3.7, semilla + 101) * 0.35;
}

function clave(x, y, z) {
    return x + ',' + y + ',' + z;
}

function enCirculo(x, y, cx, cy, r) {
    return Math.hypot(x - cx, y - cy) <= r;
}

/** Comarca de la superficie (sin mirar la planta). */
export function regionDe(x, y) {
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

/** Huella de la meseta de la aldea (z6), centrada en (48,48), radio ~11–12. */
export function esCeldaVilla(x, y) {
    return Math.hypot(x - CENTRO, y - CENTRO) <= 12.0 + (hash2(x, y, SEMILLA + 0x5151) - 0.5) * 1.2;
}

/** Huella de la meseta de la sabana de los leones (z6), centro (22,50), x<=34. */
export function esCeldaSabana(x, y) {
    return Math.hypot(x - CENTRO_SABANA[0], y - CENTRO_SABANA[1]) <=
        8.2 + (hash2(x, y, SEMILLA + 0x5252) - 0.5) * 1.2;
}

/** Huella de la cima de los leones (z5), centro (22,50), radio ~4–5. */
export function esCeldaPico(x, y) {
    return Math.hypot(x - CENTRO_PICO[0], y - CENTRO_PICO[1]) <=
        5.0 + (hash2(x, y, SEMILLA + 0x5353) - 0.5) * 0.8;
}

/** Cuevas de los osos (z8–z10), oeste, x<40. */
export function esCeldaCuevaOsa(z, x, y) {
    if (x >= 40) return false;
    if (z === 8) {
        return enCirculo(x, y, 22, 54, 8.5) || enCirculo(x, y, 28, 48, 4.2) ||
            enCirculo(x, y, 16, 59, 4.2) || enCirculo(x, y, 27, 57, 4.0);
    }
    if (z === 9) {
        return enCirculo(x, y, 24, 58, 7.0) || enCirculo(x, y, 29, 53, 3.8) ||
            enCirculo(x, y, 19, 62, 3.8);
    }
    if (z === 10) {
        return enCirculo(x, y, 20, 60, 4.8) || enCirculo(x, y, 24, 56, 3.5) ||
            enCirculo(x, y, 17, 63, 3.0);
    }
    return false;
}

/** Gruta de las mareas (z8–z9), norte, x>=40. */
export function esCeldaGrutaMarea(z, x, y) {
    if (x < 40) return false;
    if (z === 8) {
        return enCirculo(x, y, 49, 22, 9.5) || enCirculo(x, y, 57, 20, 4.0) ||
            enCirculo(x, y, 44, 27, 4.0) || enCirculo(x, y, 56, 28, 3.5);
    }
    if (z === 9) {
        return enCirculo(x, y, 50, 24, 7.2) || enCirculo(x, y, 56, 28, 3.8) ||
            enCirculo(x, y, 44, 28, 3.2);
    }
    return false;
}

/** Plataformas y puentes del paseo de las copas (z5). */
function construirCanopy() {
    const celdas = new Map(); // "x,y" -> 40014 | 40015
    const plataformas = [
        { cx: 41, cy: 40, r: 2.7 },
        { cx: 55, cy: 40, r: 2.7 },
        { cx: 48, cy: 54, r: 2.6 }
    ];
    for (let y = 30; y <= 62; y += 1) {
        for (let x = 30; x <= 62; x += 1) {
            for (const p of plataformas) {
                if (enCirculo(x, y, p.cx, p.cy, p.r)) {
                    celdas.set(x + ',' + y, SUELO.tablas);
                    break;
                }
            }
        }
    }
    const puente = (x, y) => {
        const k = x + ',' + y;
        if (!celdas.has(k)) celdas.set(k, SUELO.puente);
    };
    // A <-> B: puente horizontal por y=40.
    for (let x = 44; x <= 52; x += 1) puente(x, 40);
    // B <-> C: baja por x=55 hasta y=52 y cruza a la izquierda.
    for (let y = 43; y <= 52; y += 1) puente(55, y);
    for (let x = 50; x <= 54; x += 1) puente(x, 52);
    // C <-> A: sube por x=41 hasta y=54 y cruza a la derecha.
    for (let y = 43; y <= 54; y += 1) puente(41, y);
    for (let x = 42; x <= 45; x += 1) puente(x, 54);
    return celdas;
}

/** Ejes de la huella de la aldea en la planta z6. */
function ejesVilla(villaCells) {
    let n = Infinity;
    let s = -Infinity;
    let e = -Infinity;
    let w = Infinity;
    villaCells.forEach((k) => {
        const [x, y] = k.split(',').map(Number);
        if (x === CENTRO) {
            if (y < n) n = y;
            if (y > s) s = y;
        }
        if (y === CENTRO) {
            if (x > e) e = x;
            if (x < w) w = x;
        }
    });
    return { n, s, e, w };
}

/**
 * Genera el mapa multi-planta. `semilla` es opcional (por defecto SEMILLA).
 * @returns {Object} mapa con formato jetyum-map v1
 */
export function generarIsla(semilla = SEMILLA) {
    /** clave x,y,z -> { x, y, z, ground, items: [], flags: [] } */
    const casillas = new Map();
    const dentro = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < ANCHO && y < ALTO && z < PLANTAS;
    const existe = (x, y, z) => casillas.has(clave(x, y, z));
    const casilla = (x, y, z) => casillas.get(clave(x, y, z));
    const ponerSuelo = (x, y, z, id) => {
        if (!dentro(x, y, z)) return null;
        const c = casilla(x, y, z);
        if (c) {
            c.ground = id;
            return c;
        }
        const nueva = { x, y, z, ground: id, items: [], flags: [] };
        casillas.set(clave(x, y, z), nueva);
        return nueva;
    };
    const idDeItem = (it) => Number(typeof it === 'object' && it !== null ? it.id : it);
    const attrsDeItem = (it) => (typeof it === 'object' && it !== null && it.attributes
        ? it.attributes : null);
    const ponerItem = (x, y, z, id, attributes) => {
        const c = casilla(x, y, z);
        if (!c) return false;
        if (c.items.length > 0) return false;
        c.items.push(attributes ? { id, attributes: { ...attributes } } : id);
        return true;
    };
    const SUELOS_BLOQUEANTES = new Set([SUELO.agua, SUELO.rocaCueva, SUELO.rocaAcantilado]);
    const SUELOS_PRADERA = new Set([
        SUELO.hierba, SUELO.flores, SUELO.musgo, SUELO.sabana, SUELO.arbolado
    ]);
    const esPradera = (c) => !!(c && SUELOS_PRADERA.has(c.ground));
    const esArena = (c) => !!(c && c.ground === SUELO.arena);
    const esPZ = (x, y, z) => {
        const c = casilla(x, y, z);
        return !!(c && c.flags.includes('protectionZone'));
    };
    const bloqueantesEn = (c) => c.items.filter((it) => PROPS_BLOQUEANTES.has(idDeItem(it)));
    const tieneBloqueante = (x, y, z) => {
        for (let dy = -1; dy <= 1; dy += 1) {
            for (let dx = -1; dx <= 1; dx += 1) {
                const c = casilla(x + dx, y + dy, z);
                if (c && c.items.some((it) => PROPS_BLOQUEANTES.has(idDeItem(it)))) return true;
            }
        }
        return false;
    };
    const esCaminable = (x, y, z) => {
        const c = casilla(x, y, z);
        if (!c) return false;
        if (SUELOS_BLOQUEANTES.has(c.ground)) return false;
        return bloqueantesEn(c).length === 0;
    };

    // ------------------------------------------------------------------
    // 1. Superficie z7: relieve, biomas y limpieza de islotes.
    // ------------------------------------------------------------------
    for (let y = 0; y < ALTO; y += 1) {
        for (let x = 0; x < ANCHO; x += 1) {
            const dist = Math.hypot(x - CENTRO, y - CENTRO);
            const ruido = fbm(x * 0.12, y * 0.12, semilla);
            const altura = RADIO_ISLA - dist + (ruido - 0.5) * 5.0;
            if (altura <= 0) continue;

            if (altura < BORDE_ARENA) {
                ponerSuelo(x, y, 7, SUELO.arena);
                continue;
            }
            const bordeNorte = 32 + (fbm(x * 0.10, 0.37, semilla + 55) - 0.5) * 5.0;
            if (y <= bordeNorte) {
                ponerSuelo(x, y, 7, SUELO.arena);
                continue;
            }
            const region = regionDe(x, y);
            const hFlor = hash2(x, y, semilla ^ 0x9e3779b9);
            if (region === 'south') {
                ponerSuelo(x, y, 7, hFlor < 0.06 ? SUELO.flores : SUELO.musgo);
            } else if (region === 'east') {
                ponerSuelo(x, y, 7, hFlor < 0.20 ? SUELO.flores : SUELO.sabana);
            } else if (region === 'west') {
                ponerSuelo(x, y, 7, hFlor < 0.06 ? SUELO.flores : SUELO.arbolado);
            } else {
                ponerSuelo(x, y, 7, hFlor < 0.18 ? SUELO.flores : SUELO.hierba);
            }
        }
    }

    // Hundir islotes de tierra suelta no alcanzables desde el centro con
    // conectividad 4-directional (sin cornisas diagonales).
    {
        const vistos = new Set([clave(CENTRO, CENTRO, 7)]);
        const cola = [[CENTRO, CENTRO]];
        while (cola.length) {
            const [x, y] = cola.shift();
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const nx = x + dx;
                const ny = y + dy;
                const k = clave(nx, ny, 7);
                if (existe(nx, ny, 7) && !vistos.has(k)) {
                    vistos.add(k);
                    cola.push([nx, ny]);
                }
            }
        }
        [...casillas.keys()].forEach((k) => {
            if (!k.endsWith(',7')) return;
            const [x, y] = k.split(',').map(Number);
            if (!vistos.has(clave(x, y, 7))) casillas.delete(k);
        });
    }

    // ------------------------------------------------------------------
    // 2. Huellas de mesetas, cuevas y copas (deterministas).
    // ------------------------------------------------------------------
    const villaCells = new Set();
    const sabanaCells = new Set();
    const picoCells = new Set();
    for (let y = 0; y < ALTO; y += 1) {
        for (let x = 0; x < ANCHO; x += 1) {
            if (!existe(x, y, 7)) continue;
            if (esCeldaVilla(x, y)) villaCells.add(x + ',' + y);
            if (esCeldaSabana(x, y)) sabanaCells.add(x + ',' + y);
        }
    }
    const limpiar4 = (set, sx, sy) => {
        const inicio = sx + ',' + sy;
        if (!set.has(inicio)) return;
        const vis = new Set([inicio]);
        const cola4 = [[sx, sy]];
        while (cola4.length) {
            const [x, y] = cola4.shift();
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const k = (x + dx) + ',' + (y + dy);
                if (set.has(k) && !vis.has(k)) {
                    vis.add(k);
                    cola4.push([x + dx, y + dy]);
                }
            }
        }
        [...set].forEach((k) => { if (!vis.has(k)) set.delete(k); });
    };
    limpiar4(villaCells, CENTRO, CENTRO);
    limpiar4(sabanaCells, CENTRO_SABANA[0], CENTRO_SABANA[1]);
    for (let y = 0; y < ALTO; y += 1) {
        for (let x = 0; x < ANCHO; x += 1) {
            if (!esCeldaPico(x, y)) continue;
            // La cima sólo existe sobre la meseta de la sabana.
            if (sabanaCells.has(x + ',' + y)) picoCells.add(x + ',' + y);
        }
    }
    limpiar4(picoCells, CENTRO_PICO[0], CENTRO_PICO[1]);
    const cuevaOsa = { 8: new Set(), 9: new Set(), 10: new Set() };
    const grutaMarea = { 8: new Set(), 9: new Set() };
    for (const z of [8, 9, 10]) {
        for (let y = 0; y < ALTO; y += 1) {
            for (let x = 0; x < ANCHO; x += 1) {
                if (esCeldaCuevaOsa(z, x, y)) cuevaOsa[z].add(x + ',' + y);
                if (esCeldaGrutaMarea(z, x, y)) grutaMarea[z].add(x + ',' + y);
            }
        }
    }
    limpiar4(cuevaOsa[8], 22, 54);
    limpiar4(cuevaOsa[9], 24, 58);
    limpiar4(cuevaOsa[10], 20, 60);
    limpiar4(grutaMarea[8], 49, 22);
    limpiar4(grutaMarea[9], 50, 24);
    const canopyCeldas = construirCanopy();

    const ejes = ejesVilla(villaCells);
    const villaN = ejes.n;
    const villaS = ejes.s;
    const villaE = ejes.e;
    const villaW = ejes.w;
    if (!Number.isFinite(villaN) || !Number.isFinite(villaS) || !Number.isFinite(villaE) || !Number.isFinite(villaW)) {
        throw new Error('la huella de la aldea no cruza los ejes centrales');
    }
    let savE = -Infinity;
    let savMaxX = -Infinity;
    sabanaCells.forEach((k) => {
        const [x, y] = k.split(',').map(Number);
        if (x > savMaxX) savMaxX = x;
        if (y === CENTRO && x > savE) savE = x;
    });
    if (!Number.isFinite(savE)) throw new Error('la sabana no cruza y=48');
    const detourX = savMaxX + 1;

    // ------------------------------------------------------------------
    // 3. Rocade acantilado 40016 en z7 bajo las mesetas (salvo escaleras).
    // ------------------------------------------------------------------
    villaCells.forEach((k) => {
        const [x, y] = k.split(',').map(Number);
        ponerSuelo(x, y, 7, SUELO.rocaAcantilado);
    });
    sabanaCells.forEach((k) => {
        const [x, y] = k.split(',').map(Number);
        ponerSuelo(x, y, 7, SUELO.rocaAcantilado);
    });
    const excepcionesAcantilado = new Set([
        clave(CENTRO, villaN, 7), clave(CENTRO, villaS, 7),
        clave(villaE, CENTRO, 7), clave(villaW, CENTRO, 7),
        clave(savE, CENTRO, 7)
    ]);
    excepcionesAcantilado.forEach((k) => {
        const [x, y, z] = k.split(',').map(Number);
        ponerSuelo(x, y, z, SUELO.templo);
    });
    // Convertir en roca de acantilado cualquier bolsa de tierra z7 que haya
    // quedado aislada entre el acantilado y el agua (sin conexión 4-dir).
    {
        const vistos = new Set();
        let mejor = null;
        for (const [k, c] of casillas) {
            if (c.z !== 7 || c.ground === SUELO.rocaAcantilado) continue;
            if (vistos.has(k)) continue;
            const comp = [k];
            const vis = new Set([k]);
            const colaC = [[c.x, c.y]];
            while (colaC.length) {
                const [x, y] = colaC.shift();
                for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                    const nk = clave(x + dx, y + dy, 7);
                    const nc = casillas.get(nk);
                    if (!nc || nc.ground === SUELO.rocaAcantilado || vis.has(nk)) continue;
                    vis.add(nk);
                    comp.push(nk);
                    colaC.push([x + dx, y + dy]);
                }
            }
            comp.forEach((ck) => vistos.add(ck));
            if (!mejor || comp.length > mejor.length) mejor = comp;
        }
        if (mejor) {
            const setMejor = new Set(mejor);
            for (const [k, c] of casillas) {
                if (c.z !== 7 || c.ground === SUELO.rocaAcantilado) continue;
                if (!setMejor.has(k)) {
                    c.ground = SUELO.rocaAcantilado;
                    c.items = [];
                    c.flags = [];
                }
            }
        }
    }

    // ------------------------------------------------------------------
    // 4. Caminos de superficie z7 desde el pie de las mesetas hacia la costa
    //    (y rodeo por el sur de la sabana para llegar al bosque oeste).
    // ------------------------------------------------------------------
    const trazarCamino7 = (x, y) => {
        const c = casilla(x, y, 7);
        if (!c) return false;
        if (c.ground === SUELO.rocaAcantilado || c.ground === SUELO.templo) return false;
        c.ground = SUELO.camino;
        return true;
    };
    const finalesCamino = { north: null, south: null, east: null, west: null };
    {
        let x = CENTRO;
        let y = villaN - 1;
        while (existe(x, y, 7)) {
            if (!trazarCamino7(x, y)) break;
            finalesCamino.north = [x, y];
            y -= 1;
        }
        x = CENTRO;
        y = villaS + 1;
        while (existe(x, y, 7)) {
            if (!trazarCamino7(x, y)) break;
            finalesCamino.south = [x, y];
            y += 1;
        }
        x = villaE + 1;
        y = CENTRO;
        while (existe(x, y, 7)) {
            if (!trazarCamino7(x, y)) break;
            finalesCamino.east = [x, y];
            x += 1;
        }
        // Hueco entre la aldea y la sabana por y=48.
        for (let cx = villaW - 1; cx >= savE + 1; cx -= 1) {
            if (!trazarCamino7(cx, CENTRO)) break;
        }
        // Rodeo por el sur de la sabana: vertical por detourX hasta y=61.
        for (let cy = CENTRO; cy <= 61; cy += 1) {
            if (!existe(detourX, cy, 7)) break;
            trazarCamino7(detourX, cy);
        }
        // Tramo horizontal y=61 hacia el oeste hasta la costa.
        let westLast = null;
        for (let cx = detourX; cx >= 0; cx -= 1) {
            if (!existe(cx, 61, 7)) break;
            if (!trazarCamino7(cx, 61)) break;
            westLast = [cx, 61];
        }
        finalesCamino.west = westLast || [detourX, 61];
    }

    const buscarTierra7 = (cx, cy, predicado, radioMax = 8) => {
        for (let r = 0; r <= radioMax; r += 1) {
            for (let dy = -r; dy <= r; dy += 1) {
                for (let dx = -r; dx <= r; dx += 1) {
                    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
                    const c = casilla(cx + dx, cy + dy, 7);
                    if (c && predicado(c, cx + dx, cy + dy)) return [cx + dx, cy + dy];
                }
            }
        }
        return [cx, cy];
    };
    const esPradoOLimpio7 = (c) => esPradera(c) && c.ground !== SUELO.camino;
    const grovePos = buscarTierra7(24, 60, esPradoOLimpio7);
    const ruinsSW = buscarTierra7(30, 68, esPradoOLimpio7);
    const ruinsSE = buscarTierra7(66, 68, esPradoOLimpio7);
    [ruinsSW, ruinsSE].forEach(([rx, ry]) => {
        for (let dy = -1; dy <= 1; dy += 1) {
            for (let dx = -1; dx <= 1; dx += 1) {
                const c = casilla(rx + dx, ry + dy, 7);
                if (c && c.ground !== SUELO.camino && c.ground !== SUELO.rocaAcantilado) {
                    c.ground = SUELO.templo;
                }
            }
        }
    });

    const northEnd = finalesCamino.north || [CENTRO, villaN - 1];
    const southEnd = finalesCamino.south || [CENTRO, villaS + 1];
    const eastEnd = finalesCamino.east || [villaE + 1, CENTRO];
    const westWp = existe(25, 61, 7) && casilla(25, 61, 7).ground === SUELO.camino
        ? [25, 61] : finalesCamino.west;

    const waypoints = {
        temple: [CENTRO, CENTRO, Z_ALDEA],
        northBeach: [northEnd[0], northEnd[1], 7],
        southWilds: [southEnd[0], southEnd[1], 7],
        eastMeadow: [eastEnd[0], eastEnd[1], 7],
        westWoods: [westWp[0], westWp[1], 7],
        grove: [grovePos[0], grovePos[1], 7],
        ruins: [ruinsSW[0], ruinsSW[1], 7],
        lionSavanna: [CENTRO_SABANA[0], CENTRO_SABANA[1], Z_ALDEA],
        lionPeak: [CENTRO_PICO[0], CENTRO_PICO[1], Z_PICO],
        canopy: [48, 54, Z_PICO],
        bearCaves: [22, 54, 8],
        tideGrotto: [49, 22, 8]
    };
    const SPWN = waypoints.temple;

    // ------------------------------------------------------------------
    // 5. Aldea z6: plaza de piedra, anillo y caminos cardinales, hierba/flores
    //    y zona de protección en toda la huella.
    // ------------------------------------------------------------------
    villaCells.forEach((k) => {
        const [x, y] = k.split(',').map(Number);
        const distC = Math.hypot(x - CENTRO, y - CENTRO);
        let ground;
        if (distC <= 6.0) ground = SUELO.templo;
        else if (x === CENTRO || y === CENTRO) ground = SUELO.camino;
        else if (distC >= 8.0 && distC < 9.05) ground = SUELO.camino;
        else ground = hash2(x, y, semilla + 0x6161) < 0.16 ? SUELO.flores : SUELO.hierba;
        const c = ponerSuelo(x, y, Z_ALDEA, ground);
        c.flags.push('protectionZone');
    });

    // Sabana de los leones z6.
    sabanaCells.forEach((k) => {
        const [x, y] = k.split(',').map(Number);
        const h = hash2(x, y, semilla + 0x6262);
        const ground = h < 0.16 ? SUELO.flores : (h < 0.22 ? SUELO.hierba : SUELO.sabana);
        ponerSuelo(x, y, Z_ALDEA, ground);
    });

    // Cima de los leones z5: núcleo de sabana transitable y borde de roca.
    picoCells.forEach((k) => {
        const [x, y] = k.split(',').map(Number);
        const d = Math.hypot(x - CENTRO_PICO[0], y - CENTRO_PICO[1]);
        ponerSuelo(x, y, Z_PICO, d > 3.8 ? SUELO.rocaAcantilado : SUELO.sabana);
    });

    // Paseo de las copas z5: tablas y puentes de cuerda.
    canopyCeldas.forEach((ground, k) => {
        const [x, y] = k.split(',').map(Number);
        ponerSuelo(x, y, Z_PICO, ground);
    });

    // Cuevas de los osos z8–z10 (roca de cueva 40011 es el suelo por defecto).
    for (const z of [8, 9, 10]) {
        cuevaOsa[z].forEach((k) => {
            const [x, y] = k.split(',').map(Number);
            const h = hash2(x, y, semilla + 0x7000 + z * 37);
            ponerSuelo(x, y, z, h < 0.12 ? SUELO.musgo : SUELO.cueva);
        });
    }

    // Gruta de las mareas z8–z9: fondo marino 40012 y musgo de marea 40013.
    for (const z of [8, 9]) {
        grutaMarea[z].forEach((k) => {
            const [x, y] = k.split(',').map(Number);
            const h = hash2(x, y, semilla + 0x8000 + z * 53);
            ponerSuelo(x, y, z, h < 0.40 ? SUELO.musgoMarea : SUELO.fondoMarino);
        });
    }

    // NPCs en la aldea z6.
    const npcs = PLAN_NPCS.map((n) => ({ x: n.x, y: n.y, z: n.z, name: n.name, radius: n.radius }));

    // Conjuntos de reserva globales.
    const waypointCells = new Set(Object.values(waypoints).map(([x, y, z]) => clave(x, y, z)));
    const npcCells = new Set(npcs.map((n) => clave(n.x, n.y, n.z)));
    const triggerCells = new Set();
    const destCells = new Set();
    const reservadoAcceso = new Set();
    const reservarAcceso = (x, y, z) => {
        for (let dy = -1; dy <= 1; dy += 1) {
            for (let dx = -1; dx <= 1; dx += 1) {
                reservadoAcceso.add(clave(x + dx, y + dy, z));
            }
        }
    };
    Object.values(waypoints).forEach(([x, y, z]) => reservarAcceso(x, y, z));
    npcs.forEach((n) => reservarAcceso(n.x, n.y, n.z));

    // ------------------------------------------------------------------
    // 6. Enlaces de recorrido entre plantas (ida y vuelta, destinos normales).
    // ------------------------------------------------------------------
    const enlaces = [];
    const linkPair = (name, aZ, aTrigger, aLanding, bZ, bTrigger, bLanding, itemA, itemB) => {
        const kAT = clave(aTrigger[0], aTrigger[1], aZ);
        const kBT = clave(bTrigger[0], bTrigger[1], bZ);
        const kAL = clave(aLanding[0], aLanding[1], aZ);
        const kBL = clave(bLanding[0], bLanding[1], bZ);
        for (const [x, y, z, etiqueta] of [
            [aTrigger[0], aTrigger[1], aZ, name + ': disparador A'],
            [bTrigger[0], bTrigger[1], bZ, name + ': disparador B'],
            [aLanding[0], aLanding[1], aZ, name + ': destino A'],
            [bLanding[0], bLanding[1], bZ, name + ': destino B']
        ]) {
            if (!esCaminable(x, y, z)) {
                throw new Error(etiqueta + ' no es transitable en (' + x + ',' + y + ',' + z + ')');
            }
        }
        for (const [k, etiqueta] of [[kAT, name + ' triggerA'], [kBT, name + ' triggerB'],
            [kAL, name + ' landingA'], [kBL, name + ' landingB']]) {
            if (waypointCells.has(k) || npcCells.has(k)) {
                throw new Error(etiqueta + ' cae sobre waypoint/NPC: ' + k);
            }
        }
        for (const [k, etiqueta] of [[kAT, 'A'], [kBT, 'B'], [kAL, 'A'], [kBL, 'B']]) {
            if (triggerCells.has(k) || destCells.has(k)) {
                throw new Error(name + ': la casilla ' + etiqueta + ' ya está usada por otro enlace: ' + k);
            }
        }
        if (kAT === kBT || kAL === kBL || kAT === kAL || kBT === kBL) {
            throw new Error(name + ': casillas repetidas en el enlace');
        }
        const tA = casilla(aTrigger[0], aTrigger[1], aZ);
        const tB = casilla(bTrigger[0], bTrigger[1], bZ);
        const lA = casilla(aLanding[0], aLanding[1], aZ);
        const lB = casilla(bLanding[0], bLanding[1], bZ);
        if (!tA || !tB || !lA || !lB || tA.items.length || tB.items.length ||
            lA.items.length || lB.items.length) {
            throw new Error(name + ': casilla ocupada o inexistente');
        }
        if (!ponerItem(aTrigger[0], aTrigger[1], aZ, itemA, {
            teleportDestination: { x: bLanding[0], y: bLanding[1], z: bZ }
        })) throw new Error(name + ': no se pudo poner el disparador A');
        if (!ponerItem(bTrigger[0], bTrigger[1], bZ, itemB, {
            teleportDestination: { x: aLanding[0], y: aLanding[1], z: aZ }
        })) throw new Error(name + ': no se pudo poner el disparador B');
        triggerCells.add(kAT);
        triggerCells.add(kBT);
        destCells.add(kAL);
        destCells.add(kBL);
        reservarAcceso(aTrigger[0], aTrigger[1], aZ);
        reservarAcceso(bTrigger[0], bTrigger[1], bZ);
        reservarAcceso(aLanding[0], aLanding[1], aZ);
        reservarAcceso(bLanding[0], bLanding[1], bZ);
        enlaces.push({ name, aZ, aTrigger, aLanding, bZ, bTrigger, bLanding, itemA, itemB });
    };

    // Escaleras de la aldea: 4 pares cardinales z7 <-> z6. Los peldaños de la aldea
    // están a 5 casillas del templo (visibles desde el spawn); al volver de z7 se
    // aparece en la casilla interior contigua, mirando al centro.
    const PASO_ESCALERA = 5;
    linkPair('stairs_town_north', 7, [CENTRO, villaN], [CENTRO, villaN - 1],
        6, [CENTRO, CENTRO - PASO_ESCALERA], [CENTRO, CENTRO - PASO_ESCALERA + 1], PROPS.escaleras, PROPS.escaleras);
    linkPair('stairs_town_south', 7, [CENTRO, villaS], [CENTRO, villaS + 1],
        6, [CENTRO, CENTRO + PASO_ESCALERA], [CENTRO, CENTRO + PASO_ESCALERA - 1], PROPS.escaleras, PROPS.escaleras);
    linkPair('stairs_town_east', 7, [villaE, CENTRO], [villaE + 1, CENTRO],
        6, [CENTRO + PASO_ESCALERA, CENTRO], [CENTRO + PASO_ESCALERA - 1, CENTRO], PROPS.escaleras, PROPS.escaleras);
    linkPair('stairs_town_west', 7, [villaW, CENTRO], [villaW - 1, CENTRO],
        6, [CENTRO - PASO_ESCALERA, CENTRO], [CENTRO - PASO_ESCALERA + 1, CENTRO], PROPS.escaleras, PROPS.escaleras);

    // Escaleras superficie -> sabana de los leones z6.
    linkPair('stairs_savanna', 7, [savE, CENTRO], [savE + 1, CENTRO],
        6, [savE - 2, CENTRO], [savE - 1, CENTRO], PROPS.escaleras, PROPS.escaleras);

    // Escaleras sabana z6 -> cima de los leones z5.
    linkPair('stairs_lion_peak', 6, [25, 54], [26, 54],
        5, [24, 52], [23, 52], PROPS.escaleras, PROPS.escaleras);

    // Enredaderas aldea z6 <-> paseo de las copas z5 (dos pares).
    linkPair('vine_canopy_nw', 6, [42, 41], [43, 42],
        5, [42, 40], [41, 40], PROPS.enredadera, PROPS.enredadera);
    linkPair('vine_canopy_s', 6, [45, 55], [47, 53],
        5, [48, 53], [47, 54], PROPS.enredadera, PROPS.enredadera);

    // Escaleras superficie -> cuevas de los osos z8, y z8 <-> z9 <-> z10.
    linkPair('stairs_bear_entrance', 7, [24, 62], [23, 62],
        8, [21, 48], [20, 48], PROPS.escaleras, PROPS.escaleras);
    linkPair('stairs_bear_z8_z9', 8, [25, 55], [26, 55],
        9, [26, 56], [25, 56], PROPS.escaleras, PROPS.escaleras);
    linkPair('stairs_bear_z9_z10', 9, [27, 59], [26, 59],
        10, [23, 58], [23, 59], PROPS.escaleras, PROPS.escaleras);

    // Charcas de marea superficie z7 -> gruta z8, y escaleras gruta z8 <-> arrecife z9.
    linkPair('pool_tide_grotto', 7, [46, 15], [47, 15],
        8, [50, 20], [49, 20], PROPS.charcaMarea, PROPS.charcaMarea);
    linkPair('stairs_tide_reef', 8, [54, 24], [55, 24],
        9, [53, 26], [52, 26], PROPS.escaleras, PROPS.escaleras);

    // ------------------------------------------------------------------
    // 7. Estructuras de aldea (z6) y postes con texto / hitos de superficie.
    // ------------------------------------------------------------------
    const estructurasVilla = new Map();
    const reservadaEstructuraVilla = (x, y, sobrePiedra) => {
        const c = casilla(x, y, Z_ALDEA);
        if (!c) return false;
        if (!c.flags.includes('protectionZone')) return false;
        if (c.ground === SUELO.camino) return false;
        if (sobrePiedra ? c.ground !== SUELO.templo : !esPradera(c)) return false;
        const k = clave(x, y, Z_ALDEA);
        if (waypointCells.has(k) || npcCells.has(k) || triggerCells.has(k) || destCells.has(k)) return false;
        if (c.items.length > 0 || tieneBloqueante(x, y, Z_ALDEA)) return false;
        return true;
    };
    const ponerEstructuraVilla = (x, y, id, attributes, sobrePiedra) => {
        if (!reservadaEstructuraVilla(x, y, sobrePiedra)) return false;
        if (!ponerItem(x, y, Z_ALDEA, id, attributes)) return false;
        estructurasVilla.set(clave(x, y, Z_ALDEA), id);
        return true;
    };
    let cabanas = 0;
    let fogatas = 0;
    let avisos = 0;
    let postes = 0;
    ESTRUCTURAS_VILLA.cabanas.forEach(([x, y]) => {
        if (!ponerEstructuraVilla(x, y, PROPS.cabana, undefined, false)) {
            throw new Error('no se pudo colocar choza en (' + x + ',' + y + ',6)');
        }
        cabanas += 1;
    });
    if (!ponerEstructuraVilla(ESTRUCTURAS_VILLA.fogata[0], ESTRUCTURAS_VILLA.fogata[1],
        PROPS.fogata, undefined, true)) throw new Error('no se pudo colocar la fogata');
    fogatas += 1;
    if (!ponerEstructuraVilla(ESTRUCTURAS_VILLA.aviso[0], ESTRUCTURAS_VILLA.aviso[1],
        PROPS.poste, { text: TEXTOS_POSTES.aviso }, false)) throw new Error('no se pudo colocar el tablón de avisos');
    avisos += 1;
    postes += 1;

    // Reserva general para props bloqueantes fuera de estructuras de aldea.
    const reservadoSpawn = new Set();
    const reservadaParaBloqueante = (x, y, z) => {
        const c = casilla(x, y, z);
        if (!c) return true;
        if (c.ground === SUELO.camino || c.ground === SUELO.templo) return true;
        if (SUELOS_BLOQUEANTES.has(c.ground)) return true;
        if (c.flags.includes('protectionZone')) return true;
        if (reservadoAcceso.has(clave(x, y, z))) return true;
        if (reservadoSpawn.has(clave(x, y, z))) return true;
        if (c.items.length > 0) return true;
        if (tieneBloqueante(x, y, z)) return true;
        return false;
    };
    const ponerBloqueante = (x, y, z, id, attributes) => {
        if (reservadaParaBloqueante(x, y, z)) return false;
        return ponerItem(x, y, z, id, attributes);
    };

    let pilares = 0;
    let palmeras = 0;
    let plataneros = 0;
    let arbustos = 0;
    let rocas = 0;
    let setas = 0;
    let corales = 0;

    // Hitos de superficie (uno por comarca).
    const hitosColocados = [];
    Object.keys(HITOS_REGION).forEach((region) => {
        const h = HITOS_REGION[region];
        const c = casilla(h.x, h.y, h.z);
        const wp = waypoints[h.waypoint];
        const dist = Math.max(Math.abs(h.x - wp[0]), Math.abs(h.y - wp[1]));
        const sueloValido = region === 'north' ? (esArena(c) || esPradera(c)) : esPradera(c);
        if (!c || !sueloValido || dist < 3 || dist > 5 ||
            !ponerBloqueante(h.x, h.y, h.z, h.id)) {
            throw new Error('no se pudo colocar el hito ' + h.id + ' de ' + region +
                ' en (' + h.x + ',' + h.y + ',' + h.z + ')');
        }
        hitosColocados.push({ region, id: h.id, x: h.x, y: h.y, z: h.z, waypoint: h.waypoint, dist });
    });

    // Pilares de las ruinas de superficie y postes indicadores con texto.
    const pilaresRuinas = [];
    [ruinsSW, ruinsSE].forEach(([rx, ry]) => {
        [[-2, 0], [2, 0], [0, -2], [0, 2]].forEach(([dx, dy]) => {
            if (ponerBloqueante(rx + dx, ry + dy, 7, PROPS.pilar)) pilares += 1;
            pilaresRuinas.push([rx + dx, ry + dy]);
        });
    });
    const postesPlano = [
        [47, 30, 7, TEXTOS_POSTES.norte],
        [49, 64, 7, TEXTOS_POSTES.sur],
        [64, 47, 7, TEXTOS_POSTES.este],
        [30, 62, 7, TEXTOS_POSTES.oeste],
        [49, 67, 7, TEXTOS_POSTES.equipo]
    ];
    postesPlano.forEach(([x, y, z, texto]) => {
        if (ponerBloqueante(x, y, z, PROPS.poste, { text: texto })) postes += 1;
    });

    // ------------------------------------------------------------------
    // 8. Planificación de spawns por planta/comarca y reserva de sus celdas.
    // ------------------------------------------------------------------
    const spawns = [];
    const spawnAreas = [];
    const spawnPorEspecie = {};
    const cumpleZonaSpawn = (plan, x, y) => {
        if (plan.z !== 7 && plan.z !== 6 && plan.z !== 8 && plan.z !== 9 && plan.z !== 10) return false;
        if (plan.name === 'Naga') return plan.z === 7 && y <= 32;
        if (plan.name === 'Crab') return (plan.z === 8 || plan.z === 9) && x >= 40 && x < 70 && y <= 32;
        if (['Snake', 'Scorpion', 'Spider'].includes(plan.name)) return plan.z === 7 && y >= 64;
        if (['Pig', 'Bull'].includes(plan.name)) return plan.z === 7 && x >= 64 && y > 32 && y < 64;
        if (plan.name === 'Lion') return plan.z === 6 && x <= 34;
        if (plan.name === 'Bear') return (plan.z === 8 || plan.z === 9 || plan.z === 10) && x < 40;
        return false;
    };
    PLAN_SPAWNS.forEach((plan) => {
        let centro = null;
        const valida = (cx, cy) => {
            if (!cumpleZonaSpawn(plan, cx, cy)) return false;
            for (let dy = -plan.radius; dy <= plan.radius; dy += 1) {
                for (let dx = -plan.radius; dx <= plan.radius; dx += 1) {
                    const x = cx + dx;
                    const y = cy + dy;
                    const c = casilla(x, y, plan.z);
                    if (!c) return false;
                    if (SUELOS_BLOQUEANTES.has(c.ground)) return false;
                    if (c.flags.includes('protectionZone')) return false;
                    const k = clave(x, y, plan.z);
                    if (waypointCells.has(k) || npcCells.has(k) || triggerCells.has(k) || destCells.has(k)) return false;
                    if (c.items.length > 0) return false;
                    if (bloqueantesEn(c).length > 0) return false;
                    if (reservadoAcceso.has(k)) return false;
                    if (reservadoSpawn.has(k)) return false;
                }
            }
            // El anillo extra sólo se usa para apartar props/recogibles; no
            // invalida el centro si toca agua, roca o una casilla ya reservada.
            for (let dy = -plan.radius - 1; dy <= plan.radius + 1; dy += 1) {
                for (let dx = -plan.radius - 1; dx <= plan.radius + 1; dx += 1) {
                    if (reservadoSpawn.has(clave(cx + dx, cy + dy, plan.z))) return false;
                }
            }
            return true;
        };
        for (let radio = 0; radio <= 14 && !centro; radio += 1) {
            for (let dy = -radio; dy <= radio && !centro; dy += 1) {
                for (let dx = -radio; dx <= radio && !centro; dx += 1) {
                    if (Math.max(Math.abs(dx), Math.abs(dy)) !== radio) continue;
                    const cx = plan.target[0] + dx;
                    const cy = plan.target[1] + dy;
                    if (!dentro(cx, cy, plan.z)) continue;
                    if (valida(cx, cy)) centro = [cx, cy];
                }
            }
        }
        if (!centro) {
            throw new Error('no se encontró zona de spawn para ' + plan.name + ' z' + plan.z +
                ' cerca de (' + plan.target + ')');
        }
        const [cx, cy] = centro;
        for (let dy = -plan.radius - 1; dy <= plan.radius + 1; dy += 1) {
            for (let dx = -plan.radius - 1; dx <= plan.radius + 1; dx += 1) {
                reservadoSpawn.add(clave(cx + dx, cy + dy, plan.z));
            }
        }
        const monsters = [];
        for (let i = 0; i < plan.count; i += 1) monsters.push({ name: plan.name });
        spawns.push({ x: cx, y: cy, z: plan.z, radius: plan.radius, interval: plan.interval, monsters });
        spawnAreas.push({ name: plan.name, zone: plan.zone, x: cx, y: cy, z: plan.z,
            radius: plan.radius, interval: plan.interval, count: plan.count });
        spawnPorEspecie[plan.name] = (spawnPorEspecie[plan.name] || 0) + plan.count;
    });

    // ------------------------------------------------------------------
    // 9. Decoración y props regionales (dispersos y algunos fijos).
    // ------------------------------------------------------------------
    const posPalmeras7 = [];
    const posPlataneros7 = [];
    // Superficie z7: palmeras, plataneros, arbustos y rocas por comarcas.
    for (let y = 0; y < ALTO; y += 1) {
        for (let x = 0; x < ANCHO; x += 1) {
            const c = casilla(x, y, 7);
            if (!c || reservadaParaBloqueante(x, y, 7)) continue;
            const enArena = esArena(c);
            const enPrado = esPradera(c);
            if (!enArena && !enPrado) continue;
            const region = regionDe(x, y);
            const distCentro = Math.hypot(x - CENTRO, y - CENTRO);
            const distRuinas = Math.min(
                Math.max(Math.abs(x - ruinsSW[0]), Math.abs(y - ruinsSW[1])),
                Math.max(Math.abs(x - ruinsSE[0]), Math.abs(y - ruinsSE[1]))
            );
            const hPalma = hash2(x, y, semilla + 0x1111);
            const hPlatano = hash2(x, y, semilla + 0x2222);
            const hArbusto = hash2(x, y, semilla + 0x3333);
            const hRoca = hash2(x, y, semilla + 0x4444);
            let id = null;
            let pPalma;
            if (region === 'north') pPalma = enArena ? 0.075 : 0.04;
            else if (region === 'south') pPalma = enArena ? 0.085 : 0.025;
            else if (region === 'west') pPalma = enArena ? 0.06 : 0.06;
            else if (region === 'east') pPalma = enArena ? 0.04 : 0.018;
            else pPalma = enArena ? 0.04 : (distCentro <= 20 ? 0.03 : 0.02);
            if (hPalma < pPalma) id = PROPS.palmera;

            if (!id && enPrado) {
                let pPlatano;
                if (region === 'west') pPlatano = 0.07;
                else if (region === 'south') pPlatano = 0.035;
                else if (region === 'east') pPlatano = 0.018;
                else if (region === 'north') pPlatano = 0;
                else pPlatano = (distCentro <= 22 && (x < CENTRO || y > CENTRO)) ? 0.06 : 0.022;
                if (hPlatano < pPlatano) id = PROPS.platanero;
            }
            if (!id && enPrado) {
                let pArbusto;
                if (region === 'west') pArbusto = 0.045;
                else if (region === 'south') pArbusto = 0.032;
                else if (region === 'east') pArbusto = 0.018;
                else if (region === 'center') pArbusto = distCentro <= 22 ? 0.028 : 0.022;
                else pArbusto = 0;
                if (hArbusto < pArbusto) id = PROPS.arbusto;
            }
            if (!id && (enPrado || enArena)) {
                let pRoca;
                if (distRuinas <= 5) pRoca = 0.10;
                else if (region === 'south') pRoca = 0.015;
                else if (region === 'west') pRoca = 0.012;
                else if (region === 'east') pRoca = 0.006;
                else if (region === 'center') pRoca = 0.008;
                else pRoca = 0.005;
                if (hRoca < pRoca) id = PROPS.roca;
            }
            if (!id) continue;
            if (!ponerItem(x, y, 7, id)) continue;
            if (id === PROPS.palmera) { palmeras += 1; posPalmeras7.push([x, y]); }
            else if (id === PROPS.platanero) { plataneros += 1; posPlataneros7.push([x, y]); }
            else if (id === PROPS.arbusto) arbustos += 1;
            else if (id === PROPS.roca) rocas += 1;
        }
    }

    // Superficie z7: salientes de acantilado en el borde de las mesetas.
    const salientes7 = [
        [46, 34], [50, 34], [62, 46], [62, 50],
        [46, 62], [50, 62], [34, 46], [34, 50],
        [30, 60], [32, 42], [13, 46], [29, 41]
    ];
    salientes7.forEach(([x, y]) => {
        if (!existe(x, y, 7)) return;
        const c = casilla(x, y, 7);
        if (c.ground === SUELO.rocaAcantilado) return;
        if (reservadaParaBloqueante(x, y, 7)) return;
        ponerItem(x, y, 7, PROPS.saliente);
    });

    // Sabana z6: rocas, arbustos y algunos pilares (dispersión ligera).
    for (let y = 0; y < ALTO; y += 1) {
        for (let x = 0; x < ANCHO; x += 1) {
            const c = casilla(x, y, Z_ALDEA);
            if (!c || c.flags.includes('protectionZone')) continue;
            if (!esPradera(c)) continue;
            if (reservadaParaBloqueante(x, y, Z_ALDEA)) continue;
            const h1 = hash2(x, y, semilla + 0x6a11);
            const h2 = hash2(x, y, semilla + 0x6a22);
            const h3 = hash2(x, y, semilla + 0x6a33);
            let id = null;
            if (h1 < 0.03) id = PROPS.roca;
            else if (h2 < 0.02) id = PROPS.arbusto;
            else if (h3 < 0.012) id = PROPS.pilar;
            if (!id) continue;
            if (!ponerItem(x, y, Z_ALDEA, id)) continue;
            if (id === PROPS.roca) rocas += 1;
            else if (id === PROPS.arbusto) arbustos += 1;
            else if (id === PROPS.pilar) pilares += 1;
        }
    }

    // Cima z5: dos salientes y dos rocas en el núcleo transitable.
    [[20, 50, PROPS.saliente], [24, 50, PROPS.roca], [22, 52, PROPS.roca], [21, 48, PROPS.saliente]]
        .forEach(([x, y, id]) => {
            if (reservadaParaBloqueante(x, y, Z_PICO)) return;
            if (ponerItem(x, y, Z_PICO, id)) {
                if (id !== PROPS.saliente) rocas += 1;
            }
        });

    // Cuevas de los osos z8–z10: setas luminosas y qualche roca/pilar.
    for (const z of [8, 9, 10]) {
        cuevaOsa[z].forEach((k) => {
            const [x, y] = k.split(',').map(Number);
            const c = casilla(x, y, z);
            if (!c || c.items.length > 0) return;
            if (reservadoAcceso.has(k) || reservadoSpawn.has(k)) return;
            const h = hash2(x, y, semilla + 0x7a00 + z * 17);
            if (h < 0.012) {
                if (ponerItem(x, y, z, PROPS.seta)) setas += 1;
            } else if (!reservadaParaBloqueante(x, y, z)) {
                const h2 = hash2(x, y, semilla + 0x7b00 + z * 19);
                if (h2 < 0.022) {
                    if (ponerItem(x, y, z, PROPS.roca)) rocas += 1;
                } else if (h2 < 0.032) {
                    if (ponerItem(x, y, z, PROPS.pilar)) pilares += 1;
                }
            }
        });
    }
    // Setas fijas de seguridad si la dispersión no dejó ninguna en una planta.
    const setasPorPlanta = {};
    for (const [k, c] of casillas) {
        if (c.z >= 8 && c.z <= 10 && c.items.some((it) => idDeItem(it) === PROPS.seta)) {
            setasPorPlanta[c.z] = (setasPorPlanta[c.z] || 0) + 1;
        }
    }
    const setasFijas = [
        [8, 23, 55], [8, 19, 51], [9, 25, 59], [9, 21, 63], [10, 20, 62], [10, 22, 58],
        [8, 47, 23], [8, 52, 21], [9, 51, 26], [9, 49, 22]
    ];
    setasFijas.forEach(([z, x, y]) => {
        const c = casilla(x, y, z);
        if (!c || c.items.length > 0) return;
        if (reservadoAcceso.has(clave(x, y, z)) || reservadoSpawn.has(clave(x, y, z))) return;
        if (ponerItem(x, y, z, PROPS.seta)) setas += 1;
    });

    // Gruta de las mareas z8–z9: pilares hundidos fijos, coral disperso y luces.
    const pilaresHundidos = [
        [8, 52, 17], [8, 54, 17], [8, 52, 19], [8, 54, 19]
    ];
    pilaresHundidos.forEach(([z, x, y]) => {
        const k = clave(x, y, z);
        const c = casilla(x, y, z);
        if (!c || c.items.length > 0 || reservadoAcceso.has(k) || reservadoSpawn.has(k)) return;
        if (ponerItem(x, y, z, PROPS.pilar)) pilares += 1;
    });
    for (const z of [8, 9]) {
        grutaMarea[z].forEach((k) => {
            const [x, y] = k.split(',').map(Number);
            const c = casilla(x, y, z);
            if (!c || c.items.length > 0) return;
            if (reservadoAcceso.has(k) || reservadoSpawn.has(k)) return;
            const h = hash2(x, y, semilla + 0x8c00 + z * 11);
            if (h < 0.035) {
                if (!reservadaParaBloqueante(x, y, z) && ponerItem(x, y, z, PROPS.coral)) {
                    corales += 1;
                }
            } else if (h > 0.992) {
                if (ponerItem(x, y, z, PROPS.seta)) setas += 1;
            }
        });
    }

    // ------------------------------------------------------------------
    // 10. Recogibles por plantas y zonas.
    // ------------------------------------------------------------------
    const recogibles = [];
    const buscarHueco = (z, cx, cy, radioMax, filtro) => {
        for (let r = 1; r <= radioMax; r += 1) {
            for (let dy = -r; dy <= r; dy += 1) {
                for (let dx = -r; dx <= r; dx += 1) {
                    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
                    const x = cx + dx;
                    const y = cy + dy;
                    if (!dentro(x, y, z)) continue;
                    const c = casilla(x, y, z);
                    if (!c || c.items.length > 0) continue;
                    if (!esCaminable(x, y, z)) continue;
                    if (z === 7 && c.ground === SUELO.camino) continue;
                    const k = clave(x, y, z);
                    if (waypointCells.has(k) || npcCells.has(k) || triggerCells.has(k) ||
                        destCells.has(k) || reservadoAcceso.has(k) || reservadoSpawn.has(k)) continue;
                    if (filtro && !filtro(c, x, y)) continue;
                    return [x, y];
                }
            }
        }
        return null;
    };
    const intentarRecogible = (id, z, cx, cy, radioMax, filtro) => {
        const hueco = buscarHueco(z, cx, cy, radioMax, filtro);
        if (hueco && ponerItem(hueco[0], hueco[1], z, id)) {
            recogibles.push({ id, x: hueco[0], y: hueco[1], z });
            return true;
        }
        return false;
    };
    const colocarLista = (id, z, candidatos, cantidad, filtroGlobal) => {
        let puestas = 0;
        for (const [ax, ay, radio, filtro] of candidatos) {
            if (puestas >= cantidad) break;
            if (intentarRecogible(id, z, ax, ay, radio, filtro)) puestas += 1;
        }
        if (puestas < cantidad) {
            const orden = [...casillas.values()]
                .filter((c) => c.z === z)
                .sort((a, b) => a.y - b.y || a.x - b.x);
            for (const c of orden) {
                if (puestas >= cantidad) break;
                const k = clave(c.x, c.y, z);
                if (c.items.length > 0 || !esCaminable(c.x, c.y, z)) continue;
                if (z === 7 && c.ground === SUELO.camino) continue;
                if (waypointCells.has(k) || npcCells.has(k) || triggerCells.has(k) ||
                    destCells.has(k) || reservadoAcceso.has(k) || reservadoSpawn.has(k)) continue;
                if (filtroGlobal && !filtroGlobal(c, c.x, c.y)) continue;
                if (ponerItem(c.x, c.y, z, id)) {
                    recogibles.push({ id, x: c.x, y: c.y, z });
                    puestas += 1;
                }
            }
        }
        return puestas;
    };

    const filtroPrado = (c) => esPradera(c);
    const filtroPradoArena = (c) => esPradera(c) || esArena(c);

    const palmerasNorte = posPalmeras7.filter(([x, y]) => regionDe(x, y) === 'north');
    const palmerasSur = posPalmeras7.filter(([x, y]) => regionDe(x, y) === 'south');
    const palmerasOeste = posPalmeras7.filter(([x, y]) => regionDe(x, y) === 'west');
    const palmerasEste = posPalmeras7.filter(([x, y]) => regionDe(x, y) === 'east');
    const platanerosOeste = posPlataneros7.filter(([x, y]) => regionDe(x, y) === 'west');
    const platanerosCentro = posPlataneros7.filter(([x, y]) => regionDe(x, y) === 'center');
    const platanerosSur = posPlataneros7.filter(([x, y]) => regionDe(x, y) === 'south');
    const ancla7 = (pos, radio, filtro, respaldo) => pos
        ? [pos[0], pos[1], radio, filtro]
        : [respaldo[0], respaldo[1], radio, respaldo[2]];

    const candMelocoton = [
        [grovePos[0], grovePos[1], 4, filtroPrado],
        [grovePos[0], grovePos[1], 4, filtroPrado],
        [grovePos[0], grovePos[1], 4, filtroPrado],
        ancla7(palmerasNorte[0], 2, filtroPradoArena, [CENTRO, CENTRO, filtroPrado]),
        ancla7(palmerasNorte[Math.floor(palmerasNorte.length / 2)], 2, filtroPradoArena, [CENTRO, CENTRO, filtroPrado]),
        ancla7(palmerasSur[0], 2, filtroPradoArena, [grovePos[0], grovePos[1], filtroPrado]),
        ancla7(palmerasSur[Math.floor(palmerasSur.length / 2)], 2, filtroPradoArena, [grovePos[0], grovePos[1], filtroPrado]),
        ancla7(palmerasOeste[0], 2, filtroPradoArena, [grovePos[0], grovePos[1], filtroPrado]),
        ancla7(palmerasEste[0], 2, filtroPradoArena, [CENTRO, CENTRO, filtroPrado]),
        [CENTRO, CENTRO, 20, filtroPrado]
    ];
    const candPlatano = [
        ancla7(platanerosOeste[0], 2, filtroPradoArena, [grovePos[0], grovePos[1], filtroPrado]),
        ancla7(platanerosOeste[Math.floor(platanerosOeste.length / 4)], 2, filtroPradoArena, [grovePos[0], grovePos[1], filtroPrado]),
        ancla7(platanerosOeste[Math.floor(platanerosOeste.length / 2)], 2, filtroPradoArena, [grovePos[0], grovePos[1], filtroPrado]),
        ancla7(platanerosOeste[Math.floor(platanerosOeste.length * 3 / 4)], 2, filtroPradoArena, [grovePos[0], grovePos[1], filtroPrado]),
        [grovePos[0], grovePos[1], 4, filtroPrado],
        [grovePos[0], grovePos[1], 4, filtroPrado],
        ancla7(platanerosCentro[0], 2, filtroPradoArena, [CENTRO, CENTRO, filtroPrado]),
        ancla7(platanerosCentro[1], 2, filtroPradoArena, [CENTRO, CENTRO, filtroPrado]),
        ancla7(platanerosSur[0], 2, filtroPradoArena, [CENTRO, CENTRO, filtroPrado]),
        [CENTRO, CENTRO, 20, filtroPrado]
    ];
    const candJade7 = [
        [ruinsSW[0], ruinsSW[1], 4, null],
        [ruinsSW[0], ruinsSW[1], 4, null],
        [ruinsSE[0], ruinsSE[1], 4, null],
        [ruinsSE[0], ruinsSE[1], 4, null],
        [finalesCamino.north[0], finalesCamino.north[1], 5, null],
        [finalesCamino.south[0], finalesCamino.south[1], 5, null],
        [finalesCamino.east[0], finalesCamino.east[1], 5, null],
        [grovePos[0], grovePos[1], 4, null]
    ];

    const puestasMelocoton = colocarLista(RECOGIBLES.melocoton, 7, candMelocoton, 10, filtroPradoArena);
    const puestasPlatano = colocarLista(RECOGIBLES.platano, 7, candPlatano, 10, filtroPradoArena);
    const puestasJade7 = colocarLista(RECOGIBLES.monedaJade, 7, candJade7, 8, null);

    // Extras de jade: 2 en la cima z5, 2 en las copas z5, 1 en foso z10, 1 en arrecife z9.
    let puestasJadeExtra = 0;
    puestasJadeExtra += intentarRecogible(RECOGIBLES.monedaJade, Z_PICO, CENTRO_PICO[0], CENTRO_PICO[1],
        3, (c) => c.ground === SUELO.sabana) ? 1 : 0;
    puestasJadeExtra += intentarRecogible(RECOGIBLES.monedaJade, Z_PICO, CENTRO_PICO[0], CENTRO_PICO[1],
        3, (c) => c.ground === SUELO.sabana) ? 1 : 0;
    puestasJadeExtra += intentarRecogible(RECOGIBLES.monedaJade, Z_PICO, 41, 40, 2,
        (c) => c.ground === SUELO.tablas) ? 1 : 0;
    puestasJadeExtra += intentarRecogible(RECOGIBLES.monedaJade, Z_PICO, 55, 40, 2,
        (c) => c.ground === SUELO.tablas) ? 1 : 0;
    puestasJadeExtra += intentarRecogible(RECOGIBLES.monedaJade, 10, 20, 60, 3,
        (c) => c.ground === SUELO.cueva || c.ground === SUELO.musgo) ? 1 : 0;
    puestasJadeExtra += intentarRecogible(RECOGIBLES.monedaJade, 9, 50, 24, 5,
        (c) => c.ground === SUELO.fondoMarino || c.ground === SUELO.musgoMarea) ? 1 : 0;
    // Relleno determinista si faltara alguno de los extras.
    if (puestasJadeExtra < 6) {
        const orden = [...casillas.values()].filter((c) => [5, 9, 10].includes(c.z))
            .sort((a, b) => a.z - b.z || a.y - b.y || a.x - b.x);
        for (const c of orden) {
            if (puestasJadeExtra >= 6) break;
            const k = clave(c.x, c.y, c.z);
            if (c.items.length > 0 || !esCaminable(c.x, c.y, c.z)) continue;
            if (waypointCells.has(k) || npcCells.has(k) || triggerCells.has(k) ||
                destCells.has(k) || reservadoAcceso.has(k) || reservadoSpawn.has(k)) continue;
            if (c.ground === SUELO.rocaAcantilado) continue;
            if (ponerItem(c.x, c.y, c.z, RECOGIBLES.monedaJade)) {
                recogibles.push({ id: RECOGIBLES.monedaJade, x: c.x, y: c.y, z: c.z });
                puestasJadeExtra += 1;
            }
        }
    }

    // Flores silvestres: superficie z7 y sabana z6 (no bloqueantes).
    let floresSilvestres = 0;
    for (let y = 0; y < ALTO; y += 1) {
        for (let x = 0; x < ANCHO; x += 1) {
            const c = casilla(x, y, 7);
            if (!c || !esPradera(c) || c.items.length > 0) continue;
            const k = clave(x, y, 7);
            if (reservadoAcceso.has(k) || reservadoSpawn.has(k)) continue;
            const region = regionDe(x, y);
            const distCentro = Math.hypot(x - CENTRO, y - CENTRO);
            let prob;
            if (region === 'east') prob = 0.075;
            else if (region === 'south') prob = 0.05;
            else if (region === 'west') prob = 0.04;
            else if (region === 'north') prob = 0.04;
            else prob = distCentro <= 22 ? 0.07 : 0.04;
            if (hash2(x, y, semilla + 0x9999) < prob) {
                if (ponerItem(x, y, 7, PROPS.floresSilvestres)) floresSilvestres += 1;
            }
            const c6 = casilla(x, y, Z_ALDEA);
            if (!c6 || c6.flags.includes('protectionZone') || !esPradera(c6) || c6.items.length > 0) continue;
            const k6 = clave(x, y, Z_ALDEA);
            if (reservadoAcceso.has(k6) || reservadoSpawn.has(k6)) continue;
            if (hash2(x, y, semilla + 0x9a9a) < 0.025) {
                if (ponerItem(x, y, Z_ALDEA, PROPS.floresSilvestres)) floresSilvestres += 1;
            }
        }
    }

    // ------------------------------------------------------------------
    // 11. Verificación final multi-planta.
    // ------------------------------------------------------------------
    const problemas = [];
    const exigir = (cond, mensaje) => { if (!cond) problemas.push(mensaje); };

    // Todas las casillas únicas tienen suelo y como mucho un objeto.
    for (const [k, c] of casillas) {
        exigir(!!c.ground, 'casilla sin suelo ' + k);
        exigir(c.items.length <= 1, 'varias piezas en ' + k);
    }

    // Grafo de alcanzabilidad con aristas de recorrido y regla de esquinas
    // como map.canWalk (un paso diagonal necesita una ortogonal libre).
    const recorrerGrafo = () => {
        const vistos = new Set();
        const cola = [[SPWN[0], SPWN[1], SPWN[2]]];
        if (!esCaminable(SPWN[0], SPWN[1], SPWN[2])) return vistos;
        vistos.add(clave(SPWN[0], SPWN[1], SPWN[2]));
        while (cola.length) {
            const [x, y, z] = cola.shift();
            const c = casilla(x, y, z);
            const destinosPaso = [];
            if (c) {
                for (const it of c.items) {
                    if (!OBJETOS_RECORRIDO.has(idDeItem(it))) continue;
                    const attrs = attrsDeItem(it);
                    const dest = attrs && attrs.teleportDestination;
                    if (dest && Number.isFinite(Number(dest.x)) && Number.isFinite(Number(dest.y)) &&
                        Number.isFinite(Number(dest.z))) {
                        destinosPaso.push([Number(dest.x), Number(dest.y), Number(dest.z)]);
                    }
                }
            }
            for (let dy = -1; dy <= 1; dy += 1) {
                for (let dx = -1; dx <= 1; dx += 1) {
                    if (!dx && !dy) continue;
                    const nx = x + dx;
                    const ny = y + dy;
                    if (!esCaminable(nx, ny, z)) continue;
                    if (dx !== 0 && dy !== 0) {
                        const libreA = esCaminable(x + dx, y, z);
                        const libreB = esCaminable(x, y + dy, z);
                        if (!libreA && !libreB) continue;
                    }
                    destinosPaso.push([nx, ny, z]);
                }
            }
            for (const [nx, ny, nz] of destinosPaso) {
                if (!esCaminable(nx, ny, nz)) continue;
                const k = clave(nx, ny, nz);
                if (vistos.has(k)) continue;
                vistos.add(k);
                cola.push([nx, ny, nz]);
            }
        }
        return vistos;
    };
    if (!esCaminable(SPWN[0], SPWN[1], SPWN[2])) {
        problemas.push('el templo/spawn no es transitable');
    }

    // Reparación determinista: si un prop bloqueante disperso dejó una casilla
    // transitable aislada, se retira ese prop (nunca estructuras/hitos/postes
    // designados). Se repite hasta que todo lo transitable sea alcanzable.
    {
        const protegidos = new Set();
        estructurasVilla.forEach((id, k) => protegidos.add(k));
        Object.values(HITOS_REGION).forEach((h) => protegidos.add(clave(h.x, h.y, h.z)));
        const pilaresFijos = new Set();
        pilaresRuinas.forEach(([x, y]) => pilaresFijos.add(clave(x, y, 7)));
        pilaresHundidos.forEach(([z, x, y]) => pilaresFijos.add(clave(x, y, z)));
        let vis = recorrerGrafo();
        for (let intento = 0; intento < 300; intento += 1) {
            const sueltas = [];
            for (const [k, c] of casillas) {
                if (esCaminable(c.x, c.y, c.z) && !vis.has(k)) sueltas.push(c);
            }
            if (sueltas.length === 0) break;
            let quitado = false;
            for (const sc of sueltas) {
                for (let dy = -1; dy <= 1 && !quitado; dy += 1) {
                    for (let dx = -1; dx <= 1 && !quitado; dx += 1) {
                        if (!dx && !dy) continue;
                        const vec = casilla(sc.x + dx, sc.y + dy, sc.z);
                        if (!vec) continue;
                        const idx = vec.items.findIndex((it) => {
                            const id = idDeItem(it);
                            if (!PROPS_BLOQUEANTES.has(id)) return false;
                            if (id === PROPS.poste) return false;
                            const k = clave(vec.x, vec.y, vec.z);
                            if (protegidos.has(k) || pilaresFijos.has(k)) return false;
                            const esHito = Object.values(HITOS_REGION).some((h) =>
                                h.id === id && h.x === vec.x && h.y === vec.y && h.z === vec.z);
                            return !esHito;
                        });
                        if (idx >= 0) {
                            vec.items.splice(idx, 1);
                            quitado = true;
                        }
                    }
                }
                if (quitado) break;
            }
            if (!quitado) break;
            vis = recorrerGrafo();
        }
    }
    const visitado = recorrerGrafo();

    // Toda casilla transitable explícita debe ser alcanzable desde el templo.
    for (const [k, c] of casillas) {
        if (esCaminable(c.x, c.y, c.z) && !visitado.has(k)) {
            problemas.push('casilla transitable aislada en (' + c.x + ',' + c.y + ',' + c.z + ')');
            if (problemas.length > 6) break;
        }
    }

    // Waypoints.
    Object.keys(waypoints).forEach((nombre) => {
        const [x, y, z] = waypoints[nombre];
        exigir(esCaminable(x, y, z), 'waypoint "' + nombre + '" no es transitable');
        exigir(visitado.has(clave(x, y, z)), 'waypoint "' + nombre + '" no es alcanzable');
    });
    exigir(waypoints.temple[2] === Z_ALDEA, 'temple debe estar en z6');
    exigir(waypoints.northBeach[2] === 7 && waypoints.northBeach[1] <= 32, 'northBeach en z7 norte');
    exigir(waypoints.southWilds[2] === 7 && waypoints.southWilds[1] >= 64, 'southWilds en z7 sur');
    exigir(waypoints.eastMeadow[2] === 7 && waypoints.eastMeadow[0] >= 64, 'eastMeadow en z7 este');
    exigir(waypoints.westWoods[2] === 7 && waypoints.westWoods[0] <= 32, 'westWoods en z7 oeste');
    exigir(waypoints.lionSavanna[2] === Z_ALDEA && waypoints.lionSavanna[0] <= 34, 'lionSavanna z6 oeste');
    exigir(waypoints.lionPeak[2] === Z_PICO, 'lionPeak z5');
    exigir(waypoints.canopy[2] === Z_PICO, 'canopy z5');
    exigir(waypoints.bearCaves[2] === 8, 'bearCaves z8');
    exigir(waypoints.tideGrotto[2] === 8, 'tideGrotto z8');

    // Recogibles.
    recogibles.forEach((r) => {
        exigir(esCaminable(r.x, r.y, r.z), 'recogible ' + r.id + ' no transitable en (' + r.x + ',' + r.y + ',' + r.z + ')');
        exigir(visitado.has(clave(r.x, r.y, r.z)), 'recogible ' + r.id + ' no alcanzable en (' + r.x + ',' + r.y + ',' + r.z + ')');
    });
    const cuenta = (id) => recogibles.filter((r) => r.id === id).length;
    exigir(cuenta(RECOGIBLES.melocoton) >= 10, 'melocotones insuficientes: ' + cuenta(RECOGIBLES.melocoton));
    exigir(cuenta(RECOGIBLES.platano) >= 10, 'plátanos insuficientes: ' + cuenta(RECOGIBLES.platano));
    exigir(cuenta(RECOGIBLES.monedaJade) >= OBJETIVOS_RECOGIBLES.monedaJade,
        'monedas de jade insuficientes: ' + cuenta(RECOGIBLES.monedaJade));

    // NPCs.
    npcs.forEach((n) => {
        const k = clave(n.x, n.y, n.z);
        exigir(n.z === Z_ALDEA, 'NPC ' + n.name + ' debe estar en z6');
        exigir(esCaminable(n.x, n.y, n.z), 'NPC ' + n.name + ' no transitable');
        exigir(visitado.has(k), 'NPC ' + n.name + ' no alcanzable');
        exigir(esPZ(n.x, n.y, n.z), 'NPC ' + n.name + ' fuera de la PZ de la aldea');
        exigir(!triggerCells.has(k) && !destCells.has(k), 'NPC ' + n.name + ' sobre enlace');
    });

    // Spawns: todas las casillas del área transitables, fuera de PZ, sin props
    // bloqueantes ni recogibles/desencadenantes, alcanzables.
    const celdasRecogibles = new Set(recogibles.map((r) => clave(r.x, r.y, r.z)));
    spawns.forEach((area, idx) => {
        const plan = PLAN_SPAWNS[idx];
        exigir(cumpleZonaSpawn(plan, area.x, area.y),
            'spawn ' + plan.name + ' fuera de su zona/planta (' + area.x + ',' + area.y + ',' + area.z + ')');
        for (let dy = -area.radius; dy <= area.radius; dy += 1) {
            for (let dx = -area.radius; dx <= area.radius; dx += 1) {
                const x = area.x + dx;
                const y = area.y + dy;
                const z = area.z;
                const c = casilla(x, y, z);
                const k = clave(x, y, z);
                if (!c) {
                    problemas.push('spawn ' + plan.name + ': casilla inexistente (' + x + ',' + y + ',' + z + ')');
                    continue;
                }
                exigir(esCaminable(x, y, z), 'spawn ' + plan.name + ': casilla no transitable (' + x + ',' + y + ',' + z + ')');
                exigir(!c.flags.includes('protectionZone'), 'spawn ' + plan.name + ': casilla en PZ');
                exigir(bloqueantesEn(c).length === 0, 'spawn ' + plan.name + ': prop bloqueante');
                exigir(!celdasRecogibles.has(k), 'spawn ' + plan.name + ': recogible');
                exigir(!triggerCells.has(k) && !destCells.has(k), 'spawn ' + plan.name + ': enlace');
                exigir(visitado.has(k), 'spawn ' + plan.name + ': casilla no alcanzable (' + x + ',' + y + ',' + z + ')');
            }
        }
    });

    // Enlaces de recorrido: destinos válidos, transitables, no desencadenantes.
    for (const [k, c] of casillas) {
        for (const it of c.items) {
            const id = idDeItem(it);
            if (!OBJETOS_RECORRIDO.has(id)) continue;
            const attrs = attrsDeItem(it);
            const dest = attrs && attrs.teleportDestination;
            if (!dest) {
                problemas.push('objeto de recorrido ' + id + ' sin teleportDestination en ' + k);
                continue;
            }
            const { x, y, z } = dest;
            if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(z) ||
                !dentro(x, y, z)) {
                problemas.push('destino inválido en ' + k + ': ' + JSON.stringify(dest));
                continue;
            }
            const kd = clave(x, y, z);
            const cd = casilla(x, y, z);
            if (!cd || !esCaminable(x, y, z)) {
                problemas.push('destino no transitable en ' + kd + ' desde ' + k);
            }
            if (triggerCells.has(kd)) {
                problemas.push('destino cae sobre otro desencadenante: ' + kd);
            }
            if (cd && cd.items.some((o) => PROPS_BLOQUEANTES.has(idDeItem(o)))) {
                problemas.push('destino con prop bloqueante: ' + kd);
            }
            exigir(visitado.has(kd), 'destino no alcanzable: ' + kd);
        }
    }
    triggerCells.forEach((k) => {
        const [x, y, z] = k.split(',').map(Number);
        const c = casilla(x, y, z);
        exigir(!!c && c.items.some((it) => OBJETOS_RECORRIDO.has(idDeItem(it))),
            'desencadenante sin objeto de recorrido en ' + k);
        exigir(esCaminable(x, y, z), 'desencadenante no transitable en ' + k);
    });
    destCells.forEach((k) => {
        const [x, y, z] = k.split(',').map(Number);
        const c = casilla(x, y, z);
        exigir(!!c && !c.items.some((it) => OBJETOS_RECORRIDO.has(idDeItem(it))),
            'destino con objeto de recorrido en ' + k);
        exigir(esCaminable(x, y, z), 'destino no transitable en ' + k);
    });

    // Estructuras de aldea, hitos y textos de postes.
    exigir(cabanas === 2, 'deben existir 2 chozas (hay ' + cabanas + ')');
    exigir(fogatas === 1, 'debe existir 1 fogata (hay ' + fogatas + ')');
    exigir(avisos === 1, 'debe existir 1 tablón de avisos (hay ' + avisos + ')');
    exigir(estructurasVilla.size === 4, 'deben existir 4 estructuras de aldea');
    Object.keys(HITOS_REGION).forEach((region) => {
        const h = HITOS_REGION[region];
        const c = casilla(h.x, h.y, h.z);
        exigir(!!c && bloqueantesEn(c).some((it) => idDeItem(it) === h.id),
            'falta el hito ' + h.id + ' de ' + region);
    });
    let postesConTexto = 0;
    for (const [, c] of casillas) {
        for (const it of c.items) {
            if (idDeItem(it) !== PROPS.poste) continue;
            const attrs = attrsDeItem(it);
            const texto = attrs && typeof attrs.text === 'string' ? attrs.text.trim() : '';
            exigir(texto.length > 0, 'poste sin texto en (' + c.x + ',' + c.y + ',' + c.z + ')');
            if (texto.length > 0) postesConTexto += 1;
        }
    }
    exigir(postesConTexto === postes, 'todos los postes deben llevar texto (' + postesConTexto + '/' + postes + ')');
    exigir(postes >= 5, 'faltan postes indicadores');

    // Rocas de acantilado bajo las mesetas (salvo las escaleras).
    let excepcionesVilla = 0;
    villaCells.forEach((k) => {
        const [x, y] = k.split(',').map(Number);
        const c7 = casilla(x, y, 7);
        if (!c7) {
            problemas.push('meseta de aldea sobre agua en (' + x + ',' + y + ')');
            return;
        }
        if (c7.ground === SUELO.rocaAcantilado) return;
        if (triggerCells.has(clave(x, y, 7))) { excepcionesVilla += 1; return; }
        problemas.push('z7 bajo la aldea no es roca de acantilado en (' + x + ',' + y + ')');
    });
    exigir(excepcionesVilla === 4, 'deben ser 4 las casillas de escalera en z7 bajo la aldea (hay ' + excepcionesVilla + ')');
    let excepcionesSabana = 0;
    sabanaCells.forEach((k) => {
        const [x, y] = k.split(',').map(Number);
        const c7 = casilla(x, y, 7);
        if (!c7) {
            problemas.push('meseta de sabana sobre agua en (' + x + ',' + y + ')');
            return;
        }
        if (c7.ground === SUELO.rocaAcantilado) return;
        if (triggerCells.has(clave(x, y, 7))) { excepcionesSabana += 1; return; }
        problemas.push('z7 bajo la sabana no es roca de acantilado en (' + x + ',' + y + ')');
    });
    exigir(excepcionesSabana === 1, 'debe ser 1 la casilla de escalera en z7 bajo la sabana (hay ' + excepcionesSabana + ')');

    // PZ sólo en z6 y cubriendo la huella de la aldea.
    for (const [k, c] of casillas) {
        if (c.flags.includes('protectionZone')) {
            exigir(c.z === Z_ALDEA && villaCells.has(c.x + ',' + c.y),
                'protectionZone fuera de la aldea z6 en (' + c.x + ',' + c.y + ',' + c.z + ')');
        }
    }
    villaCells.forEach((k) => {
        const [x, y] = k.split(',').map(Number);
        exigir(esPZ(x, y, Z_ALDEA), 'falta protectionZone en la aldea (' + x + ',' + y + ')');
    });

    // Props bloqueantes: reglas por planta.
    for (const [k, c] of casillas) {
        const bloques = bloqueantesEn(c);
        if (bloques.length === 0) continue;
        const idBloq = idDeItem(bloques[0]);
        exigir(bloques.length === 1, 'varios props bloqueantes en (' + c.x + ',' + c.y + ',' + c.z + ')');
        exigir(c.ground !== SUELO.camino, 'prop bloqueante sobre camino en (' + c.x + ',' + c.y + ',' + c.z + ')');
        exigir(c.ground !== SUELO.templo || idBloq === PROPS.fogata,
            'prop bloqueante sobre piedra no permitido en (' + c.x + ',' + c.y + ',' + c.z + ')');
        if (c.flags.includes('protectionZone')) {
            exigir(estructurasVilla.has(k), 'prop bloqueante no designado en PZ (' + c.x + ',' + c.y + ',' + c.z + ')');
        }
        exigir(!waypointCells.has(k), 'prop bloqueante sobre waypoint en ' + k);
        exigir(!npcCells.has(k), 'prop bloqueante sobre NPC en ' + k);
        exigir(!reservadoSpawn.has(k), 'prop bloqueante sobre zona de spawn en ' + k);
        exigir(!triggerCells.has(k) && !destCells.has(k), 'prop bloqueante sobre enlace en ' + k);
        exigir(!celdasRecogibles.has(k), 'prop bloqueante sobre recogible en ' + k);
        for (let dy = -1; dy <= 1; dy += 1) {
            for (let dx = -1; dx <= 1; dx += 1) {
                if (!dx && !dy) continue;
                const vecino = casilla(c.x + dx, c.y + dy, c.z);
                if (vecino && bloqueantesEn(vecino).length > 0) {
                    problemas.push('props bloqueantes pegados en (' + c.x + ',' + c.y + ',' + c.z + ') y (' +
                        (c.x + dx) + ',' + (c.y + dy) + ',' + c.z + ')');
                }
            }
        }
    }

    if (problemas.length > 0) {
        throw new Error('isla inválida: ' + problemas.slice(0, 15).join('; ') +
            (problemas.length > 15 ? ' … (' + problemas.length + ' problemas)' : ''));
    }

    // ------------------------------------------------------------------
    // 12. Serialización.
    // ------------------------------------------------------------------
    const tiles = [...casillas.values()].map((c) => {
        const tile = { x: c.x, y: c.y, z: c.z, ground: c.ground };
        if (c.items.length > 0) {
            tile.items = c.items.map((it) => (typeof it === 'object' && it !== null
                ? { id: it.id, attributes: { ...it.attributes } }
                : it));
        }
        if (c.flags.length > 0) tile.flags = [...new Set(c.flags)];
        return tile;
    }).sort((a, b) => a.z - b.z || a.y - b.y || a.x - b.x);

    const cuentaSuelos = {};
    tiles.forEach((t) => { cuentaSuelos[t.ground] = (cuentaSuelos[t.ground] || 0) + 1; });
    const cuentaPorPlanta = {};
    tiles.forEach((t) => { cuentaPorPlanta[t.z] = (cuentaPorPlanta[t.z] || 0) + 1; });

    return {
        format: 'jetyum-map',
        version: 1,
        name: 'Wukong Isle',
        description: 'Vertical island of Sun Wukong: surface with north beach, jungle-moss south, savanna east and amber west; Wukong Village on a raised central plateau; lion savanna and peak in the west; canopy walk above the village; bear caves and a northern tide grotto below. Generated deterministically by tools/generar-isla.mjs.',
        width: ANCHO,
        height: ALTO,
        floors: PLANTAS,
        defaultGround: { ...SUELO_POR_DEFECTO },
        fallbackGround: SUELO.agua,
        tiles,
        waypoints,
        towns: [{ id: 1, name: 'Wukong Isle', temple: SPWN }],
        houses: [],
        spawns,
        npcs,
        _stats: {
            semilla: semilla >>> 0,
            tierra: tiles.length,
            porPlanta: cuentaPorPlanta,
            suelos: cuentaSuelos,
            palmeras, plataneros, arbustos, rocas, floresSilvestres,
            pilares, postes, cabanas, fogatas, avisos, setas, corales,
            hitos: hitosColocados,
            recogibles: {
                melocoton: cuenta(RECOGIBLES.melocoton),
                platano: cuenta(RECOGIBLES.platano),
                monedaJade: cuenta(RECOGIBLES.monedaJade)
            },
            spawns: spawnAreas,
            npcs: npcs.map((n) => n.name),
            waypoints: Object.keys(waypoints),
            enlaces: enlaces.map((e) => ({
                name: e.name, itemA: e.itemA, itemB: e.itemB,
                a: [e.aTrigger[0], e.aTrigger[1], e.aZ],
                aDest: [e.bLanding[0], e.bLanding[1], e.bZ],
                b: [e.bTrigger[0], e.bTrigger[1], e.bZ],
                bDest: [e.aLanding[0], e.aLanding[1], e.aZ]
            }))
        }
    };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const salida = path.join(RAIZ, 'data/world/island.map.json');
    const mapa = generarIsla();
    const s = mapa._stats;
    const limpio = { ...mapa };
    delete limpio._stats;
    fs.mkdirSync(path.dirname(salida), { recursive: true });
    fs.writeFileSync(salida, JSON.stringify(limpio, null, 1) + '\n');
    console.log('isla vertical 96×96: ' + mapa.tiles.length + ' casillas explícitas; ' +
        JSON.stringify(s.porPlanta));
    console.log('  suelos: ' + JSON.stringify(s.suelos));
    console.log('  props: ' + s.palmeras + ' palmeras, ' + s.plataneros + ' plataneros, ' +
        s.arbustos + ' arbustos, ' + s.rocas + ' rocas, ' + s.floresSilvestres + ' flores, ' +
        s.pilares + ' pilares, ' + s.postes + ' postes, ' + s.cabanas + ' chozas, ' +
        s.fogatas + ' fogata, ' + s.avisos + ' tablón, ' + s.setas + ' setas, ' + s.corales + ' corales');
    console.log('  recogibles: ' + JSON.stringify(s.recogibles));
    console.log('  waypoints: ' + s.waypoints.join(', '));
    console.log('  enlaces (' + s.enlaces.length + '):');
    s.enlaces.forEach((e) => {
        console.log('    ' + e.name + ': ' + e.itemA + ' [' + e.a.join(',') + '] -> [' + e.aDest.join(',') +
            '] | ' + e.itemB + ' [' + e.b.join(',') + '] -> [' + e.bDest.join(',') + ']');
    });
    s.spawns.forEach((sp) => {
        console.log('  spawn ' + sp.name + ' [' + sp.zone + ' z' + sp.z + ']: (' + sp.x + ',' + sp.y +
            ') r' + sp.radius + ' x' + sp.count + ' @' + sp.interval + 'ms');
    });
}
