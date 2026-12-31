/**
 * LA ISLA DE WUKONG: generador determinista de `data/world/island.map.json`.
 *
 *     node tools/generar-isla.mjs      (o npm run mundo:isla)
 *
 * Un mapa de 96×96 (planta 7, 16 plantas) con una isla grande centrada en
 * (48,48) y rodeada de agua por los cuatro lados. Alrededor de la aldea central
 * de los monos hay cuatro comarcas temáticas:
 *
 *   - Norte:  playa de arena con palmeras y santuario naga (Naga y Crab).
 *   - Sur:    tierras salvajes de musgo de selva (Snake, Scorpion, Spider).
 *   - Este:   pradera de sabana con menos árboles (Pig y Bull, fauna amistosa).
 *   - Oeste:  bosque denso de árboles ámbar (Lion y Bear).
 *
 * La aldea central tiene plaza de piedra, dos chozas de paja, una fogata, un
 * tablón de avisos y postes indicadores con texto legible. Cada comarca tiene
 * además su hito propio cerca del waypoint correspondiente.
 *
 * Usa sólo los ids propios de Wukong:
 *
 *   Suelo:   40001 agua, 40002 arena, 40003 hierba, 40004 hierba con flores,
 *            40005 camino de tierra, 40006 piedra de templo, 40007 musgo de
 *            selva (sur), 40008 sabana (este), 40009 bosque ámbar (oeste).
 *   Props:   40101 palmera, 40102 platanero, 40103 arbusto florido,
 *            40104 roca con musgo, 40105 flores silvestres (decorativa, no
 *            bloquea), 40106 pilar de piedra antiguo, 40107 poste indicador
 *            (con texto legible), 40108 choza de paja, 40109 fogata de aldea,
 *            40110 santuario naga, 40111 nido tejido, 40112 guarida de bestias,
 *            40113 arco de pastoreo.
 *   Recogibles: 40202 melocotón, 40203 plátano, 40204 moneda de jade.
 *
 * El formato de salida es `jetyum-map` v1 (docs/MAPAS.md). La generación es
 * determinista: la misma semilla produce siempre el mismo mapa.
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
    arbolado: 40009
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
    arcoPastoreo: 40113
};

export const RECOGIBLES = {
    mochila: 40201,
    melocoton: 40202,
    platano: 40203,
    monedaJade: 40204
};

/** Los props que bloquean el paso (todos menos las flores silvestres). */
export const PROPS_BLOQUEANTES = new Set([
    PROPS.palmera, PROPS.platanero, PROPS.arbusto, PROPS.roca, PROPS.pilar, PROPS.poste,
    PROPS.cabana, PROPS.fogata, PROPS.santuarioNaga, PROPS.nidoTejido, PROPS.guaridaBestias,
    PROPS.arcoPastoreo
]);

/** Textos de los postes indicadores y del tablón de avisos de la aldea. */
export const TEXTOS_POSTES = {
    norte: 'North: the beach. Nagas and crabs guard the shore.',
    sur: 'South: the wilds. Snakes, scorpions and spiders lurk in the moss.',
    este: 'East: the meadow. Pigs and bulls roam; walk gently.',
    oeste: 'West: the old woods. Lions and bears keep their own counsel.',
    norte2: 'North beach ahead. Palms line the sand; nagas and crabs guard the shore.',
    sur2: 'Southern wilds ahead. Snakes, scorpions and spiders lurk in the moss.',
    este2: 'East meadow ahead. Pigs and bulls roam the savanna; walk gently.',
    oeste2: 'West woods ahead. Lions and bears keep their own counsel in the amber trees.',
    aviso: 'Wukong Village. Elders keep the old stories, and four paths lead out from the temple.',
    equipo: 'Travellers: check your gear before the wilds. Jade coins from the village and ruins are worth collecting.'
};

/** Estructuras de aldea permitidas dentro de la zona protegida (bloqueantes). */
export const ESTRUCTURAS_VILLA = {
    cabanas: [[42, 44], [54, 52]],
    fogata: [45, 53],
    aviso: [45, 42]
};

/** Un hito bloqueante por comarca, cerca de su waypoint (3–5 casillas). */
export const HITOS_REGION = {
    north: { id: 40110, x: 44, y: 13, waypoint: 'northBeach' },
    south: { id: 40111, x: 52, y: 78, waypoint: 'southWilds' },
    east: { id: 40113, x: 78, y: 45, waypoint: 'eastMeadow' },
    west: { id: 40112, x: 17, y: 45, waypoint: 'westWoods' }
};

export const ANCHO = 96;
export const ALTO = 96;
export const PLANTAS = 16;
export const Z = 7;
export const CENTRO = 48;
export const SEMILLA = 0x57756b6f; // "Wuko"
export const RADIO_ISLA = 36.0;     // con ruido ±2.5: radio de tierra 33.5–38.5
export const BORDE_ARENA = 3.0;
export const RADIO_PZ = 10;         // zona de protección: Chebyshev <= 10 (21×21)
export const RADIO_PLAZA = 6.0;     // plaza de piedra circular del templo

/** Especies y zonas de aparición (el nombre debe existir en data/monsters/). */
export const PLAN_SPAWNS = [
    { name: 'Naga',     region: 'north', target: [34, 22], radius: 2, interval: 50000, count: 4 },
    { name: 'Crab',     region: 'north', target: [62, 22], radius: 2, interval: 60000, count: 4 },
    { name: 'Snake',    region: 'south', target: [36, 72], radius: 2, interval: 55000, count: 4 },
    { name: 'Scorpion', region: 'south', target: [60, 72], radius: 2, interval: 65000, count: 4 },
    { name: 'Spider',   region: 'south', target: [44, 76], radius: 2, interval: 70000, count: 4 },
    { name: 'Pig',      region: 'east',  target: [74, 42], radius: 2, interval: 75000, count: 4 },
    { name: 'Bull',     region: 'east',  target: [74, 54], radius: 2, interval: 80000, count: 4 },
    { name: 'Lion',     region: 'west',  target: [22, 42], radius: 2, interval: 85000, count: 4 },
    { name: 'Bear',     region: 'west',  target: [22, 54], radius: 2, interval: 90000, count: 4 }
];

/** Los tres NPC de la aldea, siempre dentro de la plaza protegida. */
export const PLAN_NPCS = [
    { name: 'Elder Tamarin', x: CENTRO - 3, y: CENTRO - 3, radius: 1 },
    { name: 'Keeper Mango',  x: CENTRO + 3, y: CENTRO - 3, radius: 1 },
    { name: 'Pip',           x: CENTRO + 3, y: CENTRO + 3, radius: 1 }
];

export const OBJETIVOS_RECOGIBLES = {
    melocoton: 10,
    platano: 10,
    monedaJade: 8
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

function clave(x, y) {
    return x + ',' + y;
}

/** Comarca de una casilla: norte/sur son franjas, este/oeste el tercio medio. */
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

/**
 * Genera el mapa. `semilla` es opcional (por defecto SEMILLA).
 * @returns {Object} mapa con formato jetyum-map v1
 */
export function generarIsla(semilla = SEMILLA) {
    /** x,y -> { x, y, ground, items: [], flags: [] } sólo para casillas de tierra. */
    const casillas = new Map();
    const existen = (x, y) => casillas.has(clave(x, y));
    const casilla = (x, y) => casillas.get(clave(x, y));
    const dentro = (x, y) => x >= 0 && y >= 0 && x < ANCHO && y < ALTO;
    const ponerSuelo = (x, y, id) => {
        if (dentro(x, y)) {
            casillas.set(clave(x, y), { x, y, ground: id, items: [], flags: [] });
        }
    };
    const idDeItem = (it) => Number(typeof it === 'object' && it !== null ? it.id : it);
    const ponerItem = (x, y, id, attributes) => {
        const c = casilla(x, y);
        if (!c) return false;
        if (c.items.length > 0) return false; // una sola pieza de decoración/recogible por casilla
        c.items.push(attributes ? { id, attributes: { ...attributes } } : id);
        return true;
    };
    const esPZ = (x, y) => {
        const c = casilla(x, y);
        return !!(c && c.flags.includes('protectionZone'));
    };
    const SUELOS_PRADERA = new Set([
        SUELO.hierba, SUELO.flores, SUELO.musgo, SUELO.sabana, SUELO.arbolado
    ]);
    const esPradera = (c) => c && SUELOS_PRADERA.has(c.ground);
    const esArena = (c) => c && c.ground === SUELO.arena;
    const tieneBloqueante = (x, y) => {
        for (let dy = -1; dy <= 1; dy += 1) {
            for (let dx = -1; dx <= 1; dx += 1) {
                const c = casilla(x + dx, y + dy);
                if (c && c.items.some((it) => PROPS_BLOQUEANTES.has(idDeItem(it)))) return true;
            }
        }
        return false;
    };
    const bloqueantesEn = (c) => c.items.filter((it) => PROPS_BLOQUEANTES.has(idDeItem(it)));

    // ------------------------------------------------------------------
    // 1. Terreno: caída radial + ruido determinista. Con RADIO_ISLA 36 y
    //    ruido ±2.5, el punto de tierra más lejano está a 38.5 del centro:
    //    los bordes (a 48) quedan siempre a más de 9 casillas de agua.
    // ------------------------------------------------------------------
    for (let y = 0; y < ALTO; y += 1) {
        for (let x = 0; x < ANCHO; x += 1) {
            const dist = Math.hypot(x - CENTRO, y - CENTRO);
            const ruido = fbm(x * 0.12, y * 0.12, semilla);
            const altura = RADIO_ISLA - dist + (ruido - 0.5) * 5.0;
            if (altura <= 0) continue;

            // Costa de arena alrededor de toda la isla.
            if (altura < BORDE_ARENA) {
                ponerSuelo(x, y, SUELO.arena);
                continue;
            }

            // Tercio norte: playa de arena (frontera ligeramente ondulada).
            const bordeNorte = 32 + (fbm(x * 0.10, 0.37, semilla + 55) - 0.5) * 5.0;
            if (y <= bordeNorte) {
                ponerSuelo(x, y, SUELO.arena);
                continue;
            }

            // Suelos por comarca: musgo de selva al sur, sabana al este,
            // bosque ámbar al oeste; norte y centro conservan hierba/flores.
            const region = regionDe(x, y);
            const hFlor = hash2(x, y, semilla ^ 0x9e3779b9);
            if (region === 'south') {
                // Musgo de selva en el interior; flores sobre todo cerca del
                // borde de la aldea (y <= 68), de la costa o de los claros.
                const borde = y <= 68 || y >= 82 || dist <= 22;
                ponerSuelo(x, y, hFlor < (borde ? 0.10 : 0.05) ? SUELO.flores : SUELO.musgo);
            } else if (region === 'east') {
                // Sabana abierta con algunos macizos de flores como acento.
                ponerSuelo(x, y, hFlor < 0.20 ? SUELO.flores : SUELO.sabana);
            } else if (region === 'west') {
                // Bosque ámbar con contadas flores.
                ponerSuelo(x, y, hFlor < 0.06 ? SUELO.flores : SUELO.arbolado);
            } else {
                ponerSuelo(x, y, hFlor < 0.18 ? SUELO.flores : SUELO.hierba);
            }
        }
    }

    // 1b. Hundir cualquier islote de tierra que no se alcance desde el centro.
    const alcanzablesTerreno = new Set([clave(CENTRO, CENTRO)]);
    const colaTerreno = [[CENTRO, CENTRO]];
    while (colaTerreno.length) {
        const [x, y] = colaTerreno.shift();
        for (let dy = -1; dy <= 1; dy += 1) {
            for (let dx = -1; dx <= 1; dx += 1) {
                if (!dx && !dy) continue;
                const nx = x + dx;
                const ny = y + dy;
                const k = clave(nx, ny);
                if (existen(nx, ny) && !alcanzablesTerreno.has(k)) {
                    alcanzablesTerreno.add(k);
                    colaTerreno.push([nx, ny]);
                }
            }
        }
    }
    [...casillas.keys()].forEach((k) => {
        if (!alcanzablesTerreno.has(k)) casillas.delete(k);
    });

    // ------------------------------------------------------------------
    // 2. Aldea central: zona de protección (Chebyshev <= 10) y plaza de
    //    piedra circular de radio 6.
    // ------------------------------------------------------------------
    for (let dy = -RADIO_PZ; dy <= RADIO_PZ; dy += 1) {
        for (let dx = -RADIO_PZ; dx <= RADIO_PZ; dx += 1) {
            const x = CENTRO + dx;
            const y = CENTRO + dy;
            const c = casilla(x, y);
            if (!c) continue;
            c.flags.push('protectionZone');
            if (Math.hypot(dx, dy) <= RADIO_PLAZA) {
                c.ground = SUELO.templo;
            }
        }
    }

    // ------------------------------------------------------------------
    // 3. Caminos: anillo de tierra alrededor de la plaza (radio 8–9) y
    //    cuatro caminos principales hacia el norte, sur, este y oeste.
    // ------------------------------------------------------------------
    for (let dy = -10; dy <= 10; dy += 1) {
        for (let dx = -10; dx <= 10; dx += 1) {
            const radio = Math.hypot(dx, dy);
            if (radio < 8 || radio >= 9.05) continue;
            const c = casilla(CENTRO + dx, CENTRO + dy);
            if (c && c.ground !== SUELO.templo) {
                c.ground = SUELO.camino;
            }
        }
    }

    const salidas = [
        { id: 'north', dx: 0, dy: -1, sx: CENTRO, sy: CENTRO - 7 },
        { id: 'south', dx: 0, dy: 1, sx: CENTRO, sy: CENTRO + 7 },
        { id: 'east', dx: 1, dy: 0, sx: CENTRO + 7, sy: CENTRO },
        { id: 'west', dx: -1, dy: 0, sx: CENTRO - 7, sy: CENTRO }
    ];
    const finalesCamino = {};
    salidas.forEach((salida) => {
        let x = salida.sx;
        let y = salida.sy;
        let ultimo = null;
        while (dentro(x, y) && existen(x, y)) {
            const c = casilla(x, y);
            if (c.ground !== SUELO.templo) {
                c.ground = SUELO.camino;
            }
            ultimo = [x, y];
            x += salida.dx;
            y += salida.dy;
        }
        finalesCamino[salida.id] = ultimo || [salida.sx, salida.sy];
    });

    // ------------------------------------------------------------------
    // 4. Lugares con nombre y hitos: templo, costa/playa norte, tierras
    //    del sur, pradera del este, bosque del oeste, arboleda y ruinas.
    // ------------------------------------------------------------------
    const buscarTierra = (cx, cy, predicado, radioMax = 6) => {
        for (let r = 0; r <= radioMax; r += 1) {
            for (let dy = -r; dy <= r; dy += 1) {
                for (let dx = -r; dx <= r; dx += 1) {
                    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
                    const x = cx + dx;
                    const y = cy + dy;
                    const c = casilla(x, y);
                    if (c && predicado(c, x, y)) return [x, y];
                }
            }
        }
        return [cx, cy];
    };
    const esPradoOLimpio = (c) => esPradera(c);
    const SPWN = [CENTRO, CENTRO, Z];
    const northBeach = [finalesCamino.north[0], finalesCamino.north[1], Z];
    const southWilds = [finalesCamino.south[0], finalesCamino.south[1], Z];
    const eastMeadow = [finalesCamino.east[0], finalesCamino.east[1], Z];
    const westWoods = [finalesCamino.west[0], finalesCamino.west[1], Z];

    const grovePos = buscarTierra(24, 60, esPradoOLimpio);
    const ruinsSW = buscarTierra(30, 68, esPradoOLimpio);
    const ruinsSE = buscarTierra(66, 68, esPradoOLimpio);

    // Pavimento de piedra 3×3 en cada ruina (respetando caminos).
    [ruinsSW, ruinsSE].forEach(([rx, ry]) => {
        for (let dy = -1; dy <= 1; dy += 1) {
            for (let dx = -1; dx <= 1; dx += 1) {
                const c = casilla(rx + dx, ry + dy);
                if (c && c.ground !== SUELO.camino) {
                    c.ground = SUELO.templo;
                }
            }
        }
    });

    const waypoints = {
        temple: SPWN,
        northBeach,
        southWilds,
        eastMeadow,
        westWoods,
        grove: [grovePos[0], grovePos[1], Z],
        ruins: [ruinsSW[0], ruinsSW[1], Z]
    };
    const destinos = Object.values(waypoints).map(([x, y]) => [x, y]);
    const waypointCells = new Set(destinos.map(([x, y]) => clave(x, y)));
    const esWaypoint = (x, y) => waypointCells.has(clave(x, y));
    const cercaDeWaypoint = (x, y) => destinos.some(([wx, wy]) =>
        Math.max(Math.abs(wx - x), Math.abs(wy - y)) <= 1);

    // NPCs de la aldea (sobre la plaza de piedra, dentro de la zona protegida).
    const npcs = PLAN_NPCS.map((n) => ({ x: n.x, y: n.y, z: Z, name: n.name, radius: n.radius }));
    const npcCells = new Set(npcs.map((n) => clave(n.x, n.y)));

    // ------------------------------------------------------------------
    // 5. Zonas de aparición: se elige un centro válido cerca del objetivo
    //    de cada especie. Toda la cuadrícula del spawn (radio 2) debe ser
    //    tierra transitable, fuera de la zona protegida y sin caminos.
    //    Además se reserva un anillo extra para que no la pisen props ni
    //    recogibles.
    // ------------------------------------------------------------------
    const reservadoSpawn = new Set();
    const spawns = [];
    const spawnAreas = [];
    const ocupadoSpawn = new Set();
    PLAN_SPAWNS.forEach((plan) => {
        const r = plan.radius;
        const valida = (cx, cy) => {
            for (let dy = -r - 1; dy <= r + 1; dy += 1) {
                for (let dx = -r - 1; dx <= r + 1; dx += 1) {
                    const x = cx + dx;
                    const y = cy + dy;
                    if (!dentro(x, y)) return false;
                    const c = casilla(x, y);
                    if (!c) return false;
                    if (c.ground === SUELO.camino || c.ground === SUELO.templo) return false;
                    if (c.ground === SUELO.agua) return false;
                    if (c.flags.includes('protectionZone')) return false;
                    if (waypointCells.has(clave(x, y)) || npcCells.has(clave(x, y))) return false;
                    if (ocupadoSpawn.has(clave(x, y))) return false;
                }
            }
            // El área propia del spawn (radio r) debe caer entera en su comarca.
            for (let dy = -r; dy <= r; dy += 1) {
                for (let dx = -r; dx <= r; dx += 1) {
                    if (!regionCumple(cx + dx, cy + dy, plan.region)) return false;
                }
            }
            return true;
        };
        let centro = null;
        for (let radio = 0; radio <= 12 && !centro; radio += 1) {
            for (let dy = -radio; dy <= radio && !centro; dy += 1) {
                for (let dx = -radio; dx <= radio && !centro; dx += 1) {
                    if (Math.max(Math.abs(dx), Math.abs(dy)) !== radio) continue;
                    const cx = plan.target[0] + dx;
                    const cy = plan.target[1] + dy;
                    if (valida(cx, cy)) centro = [cx, cy];
                }
            }
        }
        if (!centro) {
            throw new Error('no se encontró zona de spawn para ' + plan.name + ' (' + plan.region + ')');
        }
        const [cx, cy] = centro;
        for (let dy = -r - 1; dy <= r + 1; dy += 1) {
            for (let dx = -r - 1; dx <= r + 1; dx += 1) {
                const k = clave(cx + dx, cy + dy);
                reservadoSpawn.add(k);
                ocupadoSpawn.add(k);
            }
        }
        const monsters = [];
        for (let i = 0; i < plan.count; i += 1) {
            monsters.push({ name: plan.name });
        }
        spawns.push({ x: cx, y: cy, z: Z, radius: r, interval: plan.interval, monsters });
        spawnAreas.push({ name: plan.name, region: plan.region, x: cx, y: cy, radius: r });
    });

    // ------------------------------------------------------------------
    // 6. Reserva de casillas para props bloqueantes: nunca sobre caminos,
    //    piedra, zona protegida, waypoints (ni sus vecinos), NPCs, spawns,
    //    objetos ya presentes ni pegados a otro prop bloqueante.
    // ------------------------------------------------------------------
    const reservadaParaBloqueante = (x, y) => {
        const c = casilla(x, y);
        if (!c) return true;
        if (c.ground === SUELO.camino || c.ground === SUELO.templo) return true;
        if (c.flags.includes('protectionZone')) return true;
        if (cercaDeWaypoint(x, y)) return true;
        if (npcCells.has(clave(x, y))) return true;
        if (reservadoSpawn.has(clave(x, y))) return true;
        if (c.items.length > 0) return true;
        if (tieneBloqueante(x, y)) return true;
        return false;
    };
    const ponerBloqueante = (x, y, id, attributes) => {
        if (reservadaParaBloqueante(x, y)) return false;
        return ponerItem(x, y, id, attributes);
    };

    let pilares = 0;
    let postes = 0;
    let palmeras = 0;
    let plataneros = 0;
    let arbustos = 0;
    let rocas = 0;
    let cabanas = 0;
    let fogatas = 0;
    let avisos = 0;
    const posPalmeras = [];
    const posPlataneros = [];
    const estructurasVilla = new Map();

    // 7. Estructuras de la aldea: dos chozas de paja en el borde de la plaza,
    //    una fogata sobre la piedra (fuera del eje central) y el tablón de
    //    avisos junto al templo. Son los únicos props bloqueantes permitidos
    //    dentro de la zona protegida.
    const reservadaEstructuraVilla = (x, y, sobrePiedra) => {
        const c = casilla(x, y);
        if (!c) return false;
        if (!c.flags.includes('protectionZone')) return false;
        if (c.ground === SUELO.camino) return false;
        if (sobrePiedra ? c.ground !== SUELO.templo : !esPradera(c)) return false;
        const k = clave(x, y);
        if (cercaDeWaypoint(x, y) || npcCells.has(k) || waypointCells.has(k)) return false;
        if (reservadoSpawn.has(k)) return false;
        if (c.items.length > 0 || tieneBloqueante(x, y)) return false;
        return true;
    };
    const ponerEstructuraVilla = (x, y, id, attributes, sobrePiedra) => {
        if (!reservadaEstructuraVilla(x, y, sobrePiedra)) return false;
        if (!ponerItem(x, y, id, attributes)) return false;
        estructurasVilla.set(clave(x, y), id);
        return true;
    };
    ESTRUCTURAS_VILLA.cabanas.forEach(([x, y]) => {
        if (!ponerEstructuraVilla(x, y, PROPS.cabana, undefined, false)) {
            throw new Error('no se pudo colocar una choza de la aldea en (' + x + ',' + y + ')');
        }
        cabanas += 1;
    });
    if (!ponerEstructuraVilla(ESTRUCTURAS_VILLA.fogata[0], ESTRUCTURAS_VILLA.fogata[1],
        PROPS.fogata, undefined, true)) {
        throw new Error('no se pudo colocar la fogata de la aldea');
    }
    fogatas += 1;
    if (!ponerEstructuraVilla(ESTRUCTURAS_VILLA.aviso[0], ESTRUCTURAS_VILLA.aviso[1],
        PROPS.poste, { text: TEXTOS_POSTES.aviso }, false)) {
        throw new Error('no se pudo colocar el tablón de avisos de la aldea');
    }
    avisos += 1;
    postes += 1;

    // 8. Hitos de comarca: un prop bloqueante propio cerca del waypoint de
    //    cada comarca (a 3–5 casillas, nunca encima del waypoint).
    const hitosColocados = [];
    Object.keys(HITOS_REGION).forEach((region) => {
        const hito = HITOS_REGION[region];
        const c = casilla(hito.x, hito.y);
        const wp = waypoints[hito.waypoint];
        const dist = Math.max(Math.abs(hito.x - wp[0]), Math.abs(hito.y - wp[1]));
        const sueloValido = region === 'north' ? (esArena(c) || esPradera(c)) : esPradera(c);
        if (!c || !sueloValido || dist < 3 || dist > 5 ||
            !ponerBloqueante(hito.x, hito.y, hito.id)) {
            throw new Error('no se pudo colocar el hito ' + hito.id + ' (' + region + ') en (' +
                hito.x + ',' + hito.y + ')');
        }
        hitosColocados.push({ region, id: hito.id, x: hito.x, y: hito.y, waypoint: hito.waypoint, dist });
    });

    // 9. Pilares de piedra: cuatro alrededor de la aldea (fuera de la PZ, en
    //    las esquinas) y cuatro en cada ruina (dejando libre el centro).
    const pilaresVilla = [
        [CENTRO - 11, CENTRO - 11],
        [CENTRO + 11, CENTRO - 11],
        [CENTRO - 11, CENTRO + 11],
        [CENTRO + 11, CENTRO + 11]
    ];
    pilaresVilla.forEach(([x, y]) => {
        if (ponerBloqueante(x, y, PROPS.pilar)) pilares += 1;
    });
    [ruinsSW, ruinsSE].forEach(([rx, ry]) => {
        [[-2, 0], [2, 0], [0, -2], [0, 2]].forEach(([dx, dy]) => {
            if (ponerBloqueante(rx + dx, ry + dy, PROPS.pilar)) pilares += 1;
        });
    });

    // 10. Postes indicadores con texto legible: junto a los accesos de la
    //     aldea (fuera de la PZ), en los límites de las comarcas y uno junto
    //     al camino del sur con un consejo sobre equipo y monedas de jade.
    const postesPlano = [
        [CENTRO - 1, CENTRO - 11, TEXTOS_POSTES.norte],   // 47,37 acceso norte
        [CENTRO + 1, CENTRO + 11, TEXTOS_POSTES.sur],     // 49,59 acceso sur
        [CENTRO + 11, CENTRO + 1, TEXTOS_POSTES.este],    // 59,49 acceso este
        [CENTRO - 11, CENTRO - 1, TEXTOS_POSTES.oeste],   // 37,47 acceso oeste
        [CENTRO - 1, 34, TEXTOS_POSTES.norte2],           // 47,34 rumbo a la playa
        [CENTRO + 1, 62, TEXTOS_POSTES.sur2],             // 49,62 rumbo al sur
        [62, CENTRO - 1, TEXTOS_POSTES.este2],            // 62,47 rumbo a la pradera
        [34, CENTRO + 1, TEXTOS_POSTES.oeste2],           // 34,49 rumbo al bosque
        [49, 66, TEXTOS_POSTES.equipo]                    // 49,66 junto al camino del sur
    ];
    postesPlano.forEach(([x, y, texto]) => {
        if (ponerBloqueante(x, y, PROPS.poste, { text: texto })) postes += 1;
    });

    // 11. Palmas y plataneros emblemáticos alrededor de la aldea (fuera de la
    //     PZ), para que el borde del claro se vea poblado sí o sí.
    const palmasVilla = [
        [44, 35], [52, 35], [61, 44], [61, 52],
        [44, 61], [52, 61], [35, 44], [35, 52]
    ];
    palmasVilla.forEach(([x, y]) => {
        if (ponerBloqueante(x, y, PROPS.palmera)) {
            palmeras += 1;
            posPalmeras.push([x, y]);
        }
    });
    const platanerosVilla = [
        [46, 60], [53, 59], [36, 50], [35, 42]
    ];
    platanerosVilla.forEach(([x, y]) => {
        if (ponerBloqueante(x, y, PROPS.platanero)) {
            plataneros += 1;
            posPlataneros.push([x, y]);
        }
    });

    // 10. Vegetación y rocas por comarcas, en orden determinista y con
    //     separación mínima de una casilla entre props bloqueantes.
    for (let y = 0; y < ALTO; y += 1) {
        for (let x = 0; x < ANCHO; x += 1) {
            const c = casilla(x, y);
            if (!c || reservadaParaBloqueante(x, y)) continue;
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

            // Palmeras: densas en la playa norte, la costa sur y el bosque oeste.
            let pPalma;
            if (region === 'north') pPalma = enArena ? 0.075 : 0.04;
            else if (region === 'south') pPalma = enArena ? 0.085 : 0.025;
            else if (region === 'west') pPalma = enArena ? 0.06 : 0.06;
            else if (region === 'east') pPalma = enArena ? 0.04 : 0.018;
            else pPalma = enArena ? 0.04 : (distCentro <= 16 ? 0.035 : 0.02);
            if (hPalma < pPalma) id = PROPS.palmera;

            // Plataneros: bosque oeste y alrededores sur/oeste de la aldea.
            if (!id && enPrado) {
                let pPlatano;
                if (region === 'west') pPlatano = 0.07;
                else if (region === 'south') pPlatano = 0.035;
                else if (region === 'east') pPlatano = 0.018;
                else if (region === 'north') pPlatano = 0;
                else pPlatano = (distCentro <= 20 && (x < CENTRO || y > CENTRO)) ? 0.065 : 0.022;
                if (hPlatano < pPlatano) id = PROPS.platanero;
            }

            // Arbustos floridos: repartidos por el interior, más en el oeste.
            if (!id && enPrado) {
                let pArbusto;
                if (region === 'west') pArbusto = 0.045;
                else if (region === 'south') pArbusto = 0.032;
                else if (region === 'east') pArbusto = 0.018;
                else if (region === 'center') pArbusto = distCentro <= 20 ? 0.03 : 0.022;
                else pArbusto = 0;
                if (hArbusto < pArbusto) id = PROPS.arbusto;
            }

            // Rocas con musgo: más frecuentes junto a las ruinas.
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
            if (!ponerItem(x, y, id)) continue;
            if (id === PROPS.palmera) { palmeras += 1; posPalmeras.push([x, y]); }
            else if (id === PROPS.platanero) { plataneros += 1; posPlataneros.push([x, y]); }
            else if (id === PROPS.arbusto) arbustos += 1;
            else if (id === PROPS.roca) rocas += 1;
        }
    }

    // ------------------------------------------------------------------
    // 11. Recogibles: melocotones, plátanos y monedas de jade repartidos
    //     por la isla, siempre en casillas libres, transitables y fuera de
    //     waypoints, NPCs y zonas de spawn.
    // ------------------------------------------------------------------
    const recogibles = [];
    const buscarHueco = (cx, cy, radioMax, filtro) => {
        for (let r = 1; r <= radioMax; r += 1) {
            for (let dy = -r; dy <= r; dy += 1) {
                for (let dx = -r; dx <= r; dx += 1) {
                    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
                    const x = cx + dx;
                    const y = cy + dy;
                    if (!dentro(x, y)) continue;
                    const c = casilla(x, y);
                    if (!c || c.items.length > 0) continue;
                    if (c.ground === SUELO.camino) continue;
                    const k = clave(x, y);
                    if (waypointCells.has(k) || npcCells.has(k) || reservadoSpawn.has(k)) continue;
                    if (filtro && !filtro(c, x, y)) continue;
                    return [x, y];
                }
            }
        }
        return null;
    };
    const intentarRecogible = (id, cx, cy, radioMax, filtro) => {
        const hueco = buscarHueco(cx, cy, radioMax, filtro);
        if (hueco && ponerItem(hueco[0], hueco[1], id)) {
            recogibles.push({ id, x: hueco[0], y: hueco[1] });
            return true;
        }
        return false;
    };
    const colocarLista = (id, candidatos, cantidad, filtroGlobal) => {
        let puestas = 0;
        for (const [ax, ay, radio, filtro] of candidatos) {
            if (puestas >= cantidad) break;
            if (intentarRecogible(id, ax, ay, radio, filtro)) puestas += 1;
        }
        // Red de seguridad determinista: recorre el mapa si faltara alguno.
        if (puestas < cantidad) {
            for (let y = 0; y < ALTO && puestas < cantidad; y += 1) {
                for (let x = 0; x < ANCHO && puestas < cantidad; x += 1) {
                    const c = casilla(x, y);
                    if (!c || c.items.length > 0) continue;
                    if (c.ground === SUELO.camino) continue;
                    const k = clave(x, y);
                    if (waypointCells.has(k) || npcCells.has(k) || reservadoSpawn.has(k)) continue;
                    if (filtroGlobal && !filtroGlobal(c, x, y)) continue;
                    if (ponerItem(x, y, id)) {
                        recogibles.push({ id, x, y });
                        puestas += 1;
                    }
                }
            }
        }
        return puestas;
    };

    const filtroPrado = (c) => esPradera(c);
    const filtroPradoArena = (c) => esPradera(c) || esArena(c);
    const filtroPradoFueraPZ = (c, x, y) => esPradera(c) && !esPZ(x, y);
    const filtroTemploLejos = (c, x, y) => c.ground === SUELO.templo &&
        Math.hypot(x - CENTRO, y - CENTRO) >= 3;

    const palmerasNorte = posPalmeras.filter(([x, y]) => regionDe(x, y) === 'north');
    const palmerasSur = posPalmeras.filter(([x, y]) => regionDe(x, y) === 'south');
    const palmerasOeste = posPalmeras.filter(([x, y]) => regionDe(x, y) === 'west');
    const palmerasEste = posPalmeras.filter(([x, y]) => regionDe(x, y) === 'east');
    const platanerosOeste = posPlataneros.filter(([x, y]) => regionDe(x, y) === 'west');
    const platanerosCentro = posPlataneros.filter(([x, y]) => regionDe(x, y) === 'center');
    const platanerosSur = posPlataneros.filter(([x, y]) => regionDe(x, y) === 'south');

    const ancla = (pos, radio, filtro, respaldo) => pos
        ? [pos[0], pos[1], radio, filtro]
        : [respaldo[0], respaldo[1], radio, respaldo[2]];

    // 10 melocotones: 3 en la arboleda, y el resto junto a palmeras de cada
    // comarca y en el borde del claro de la aldea.
    const candMelocoton = [
        [grovePos[0], grovePos[1], 4, filtroPrado],
        [grovePos[0], grovePos[1], 4, filtroPrado],
        [grovePos[0], grovePos[1], 4, filtroPrado],
        ancla(palmerasNorte[0], 2, filtroPradoArena, [CENTRO, CENTRO, filtroPradoFueraPZ]),
        ancla(palmerasNorte[Math.floor(palmerasNorte.length / 2)], 2, filtroPradoArena, [CENTRO, CENTRO, filtroPradoFueraPZ]),
        ancla(palmerasSur[0], 2, filtroPradoArena, [grovePos[0], grovePos[1], filtroPrado]),
        ancla(palmerasSur[Math.floor(palmerasSur.length / 2)], 2, filtroPradoArena, [grovePos[0], grovePos[1], filtroPrado]),
        ancla(palmerasOeste[0], 2, filtroPradoArena, [grovePos[0], grovePos[1], filtroPrado]),
        ancla(palmerasEste[0], 2, filtroPradoArena, [CENTRO, CENTRO, filtroPradoFueraPZ]),
        [CENTRO, CENTRO, 15, filtroPradoFueraPZ]
    ];

    // 10 plátanos: junto a plataneros del oeste, la arboleda, el sur de la
    // aldea y las tierras del sur.
    const candPlatano = [
        ancla(platanerosOeste[0], 2, filtroPradoArena, [grovePos[0], grovePos[1], filtroPrado]),
        ancla(platanerosOeste[Math.floor(platanerosOeste.length / 4)], 2, filtroPradoArena, [grovePos[0], grovePos[1], filtroPrado]),
        ancla(platanerosOeste[Math.floor(platanerosOeste.length / 2)], 2, filtroPradoArena, [grovePos[0], grovePos[1], filtroPrado]),
        ancla(platanerosOeste[Math.floor(platanerosOeste.length * 3 / 4)], 2, filtroPradoArena, [grovePos[0], grovePos[1], filtroPrado]),
        [grovePos[0], grovePos[1], 4, filtroPrado],
        [grovePos[0], grovePos[1], 4, filtroPrado],
        ancla(platanerosCentro[0], 2, filtroPradoArena, [CENTRO, CENTRO, filtroPradoFueraPZ]),
        ancla(platanerosCentro[1], 2, filtroPradoArena, [CENTRO, CENTRO, filtroPradoFueraPZ]),
        ancla(platanerosSur[0], 2, filtroPradoArena, [CENTRO, CENTRO, filtroPradoFueraPZ]),
        [CENTRO, CENTRO, 15, filtroPradoFueraPZ]
    ];

    // 8 monedas de jade: dos en cada ruina, dos en la plaza de la aldea, una
    // junto a la playa norte y otra en la pradera del este.
    const candJade = [
        [ruinsSW[0], ruinsSW[1], 4, null],
        [ruinsSW[0], ruinsSW[1], 4, null],
        [ruinsSE[0], ruinsSE[1], 4, null],
        [ruinsSE[0], ruinsSE[1], 4, null],
        [CENTRO, CENTRO, 6, filtroTemploLejos],
        [CENTRO, CENTRO, 6, filtroTemploLejos],
        [finalesCamino.north[0], finalesCamino.north[1], 5, null],
        [finalesCamino.east[0], finalesCamino.east[1], 5, null]
    ];

    const puestasMelocoton = colocarLista(RECOGIBLES.melocoton, candMelocoton,
        OBJETIVOS_RECOGIBLES.melocoton, filtroPradoArena);
    const puestasPlatano = colocarLista(RECOGIBLES.platano, candPlatano,
        OBJETIVOS_RECOGIBLES.platano, filtroPradoArena);
    const puestasJade = colocarLista(RECOGIBLES.monedaJade, candJade,
        OBJETIVOS_RECOGIBLES.monedaJade, null);

    // ------------------------------------------------------------------
    // 12. Flores silvestres (decoración no bloqueante): alfombran la
    //     corona de hierba de la aldea y las comarcas.
    // ------------------------------------------------------------------
    let floresSilvestres = 0;
    for (let y = 0; y < ALTO; y += 1) {
        for (let x = 0; x < ANCHO; x += 1) {
            const c = casilla(x, y);
            if (!c || !esPradera(c)) continue;
            if (c.items.length > 0) continue;
            const k = clave(x, y);
            if (waypointCells.has(k) || npcCells.has(k) || reservadoSpawn.has(k)) continue;
            const region = regionDe(x, y);
            const distCentro = Math.hypot(x - CENTRO, y - CENTRO);
            let prob;
            if (esPZ(x, y)) prob = 0.16;
            else if (region === 'east') prob = 0.075;
            else if (region === 'south') prob = 0.05;
            else if (region === 'west') prob = 0.04;
            else if (region === 'north') prob = 0.04;
            else prob = distCentro <= 16 ? 0.07 : 0.04;
            if (hash2(x, y, semilla + 0x9999) < prob) {
                if (ponerItem(x, y, PROPS.floresSilvestres)) floresSilvestres += 1;
            }
        }
    }

    // ------------------------------------------------------------------
    // 13. Verificación final del generador: conectividad, props, spawns,
    //     NPCs, recogibles y waypoints.
    // ------------------------------------------------------------------
    const transitable = (x, y) => {
        const c = casilla(x, y);
        if (!c) return false;
        return bloqueantesEn(c).length === 0;
    };
    const visitado = new Set([clave(SPWN[0], SPWN[1])]);
    const cola = [[SPWN[0], SPWN[1]]];
    while (cola.length) {
        const [x, y] = cola.shift();
        for (let dy = -1; dy <= 1; dy += 1) {
            for (let dx = -1; dx <= 1; dx += 1) {
                if (!dx && !dy) continue;
                const nx = x + dx;
                const ny = y + dy;
                const k = clave(nx, ny);
                if (visitado.has(k) || !transitable(nx, ny)) continue;
                visitado.add(k);
                cola.push([nx, ny]);
            }
        }
    }

    const problemas = [];
    const exigir = (cond, mensaje) => { if (!cond) problemas.push(mensaje); };

    // Waypoints: transitables, alcanzables y en su comarca.
    Object.keys(waypoints).forEach((nombre) => {
        const [x, y] = waypoints[nombre];
        exigir(transitable(x, y), 'waypoint "' + nombre + '" no es transitable');
        exigir(visitado.has(clave(x, y)), 'waypoint "' + nombre + '" no es alcanzable');
    });
    exigir(northBeach[1] <= 32, 'waypoint northBeach fuera del norte');
    exigir(southWilds[1] >= 64, 'waypoint southWilds fuera del sur');
    exigir(eastMeadow[0] >= 64, 'waypoint eastMeadow fuera del este');
    exigir(westWoods[0] <= 32, 'waypoint westWoods fuera del oeste');

    // Recogibles: recuentos, transitables y alcanzables.
    recogibles.forEach((r) => {
        exigir(transitable(r.x, r.y), 'recogible ' + r.id + ' en (' + r.x + ',' + r.y + ') no es transitable');
        exigir(visitado.has(clave(r.x, r.y)), 'recogible ' + r.id + ' en (' + r.x + ',' + r.y + ') no es alcanzable');
    });
    exigir(puestasMelocoton >= OBJETIVOS_RECOGIBLES.melocoton,
        'faltan melocotones: ' + puestasMelocoton + '/' + OBJETIVOS_RECOGIBLES.melocoton);
    exigir(puestasPlatano >= OBJETIVOS_RECOGIBLES.platano,
        'faltan plátanos: ' + puestasPlatano + '/' + OBJETIVOS_RECOGIBLES.platano);
    exigir(puestasJade >= OBJETIVOS_RECOGIBLES.monedaJade,
        'faltan monedas de jade: ' + puestasJade + '/' + OBJETIVOS_RECOGIBLES.monedaJade);

    // NPCs: transitables, alcanzables y en la aldea protegida.
    npcs.forEach((n) => {
        exigir(transitable(n.x, n.y), 'NPC ' + n.name + ' no está en casilla transitable');
        exigir(visitado.has(clave(n.x, n.y)), 'NPC ' + n.name + ' no es alcanzable');
        exigir(esPZ(n.x, n.y), 'NPC ' + n.name + ' fuera de la zona protegida de la aldea');
    });

    // Spawns: cada casilla del área es tierra transitable, fuera de PZ, sin
    // props bloqueantes ni recogibles; y se llega desde el templo.
    PLAN_SPAWNS.forEach((plan, idx) => {
        const area = spawns[idx];
        exigir(regionCumple(area.x, area.y, plan.region),
            'spawn de ' + plan.name + ' fuera de su comarca ' + plan.region);
        for (let dy = -area.radius; dy <= area.radius; dy += 1) {
            for (let dx = -area.radius; dx <= area.radius; dx += 1) {
                const x = area.x + dx;
                const y = area.y + dy;
                const c = casilla(x, y);
                const k = clave(x, y);
                if (!c) {
                    problemas.push('spawn de ' + plan.name + ': casilla (' + x + ',' + y + ') es agua');
                    continue;
                }
                exigir(c.ground !== SUELO.agua, 'spawn de ' + plan.name + ': agua en (' + x + ',' + y + ')');
                exigir(bloqueantesEn(c).length === 0,
                    'spawn de ' + plan.name + ': prop bloqueante en (' + x + ',' + y + ')');
                exigir(!c.flags.includes('protectionZone'),
                    'spawn de ' + plan.name + ': zona protegida en (' + x + ',' + y + ')');
                exigir(!c.items.some((it) => [RECOGIBLES.melocoton, RECOGIBLES.platano, RECOGIBLES.monedaJade].includes(idDeItem(it))),
                    'spawn de ' + plan.name + ': recogible en (' + x + ',' + y + ')');
                exigir(transitable(x, y), 'spawn de ' + plan.name + ': casilla no transitable en (' + x + ',' + y + ')');
                exigir(visitado.has(k), 'spawn de ' + plan.name + ': casilla no alcanzable en (' + x + ',' + y + ')');
            }
        }
    });

    // Estructuras de aldea e hitos: recuentos, textos y adyacencia transitable.
    const adyacenteTransitable = (x, y) => {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            if (visitado.has(clave(x + dx, y + dy))) return true;
        }
        return false;
    };
    exigir(cabanas === 2, 'deben existir exactamente 2 chozas de aldea (hay ' + cabanas + ')');
    exigir(fogatas === 1, 'debe existir exactamente 1 fogata de aldea (hay ' + fogatas + ')');
    exigir(avisos === 1, 'debe existir exactamente 1 tablón de avisos (hay ' + avisos + ')');
    Object.keys(HITOS_REGION).forEach((region) => {
        const hito = HITOS_REGION[region];
        exigir(adyacenteTransitable(hito.x, hito.y),
            'el hito ' + hito.id + ' de ' + region + ' no tiene acceso transitable adyacente');
    });
    estructurasVilla.forEach((id, k) => {
        const [x, y] = k.split(',').map(Number);
        exigir(adyacenteTransitable(x, y),
            'la estructura de aldea ' + id + ' en (' + k + ') no tiene acceso transitable adyacente');
    });
    let postesConTexto = 0;
    for (const [, c] of casillas) {
        c.items.forEach((it) => {
            if (idDeItem(it) !== PROPS.poste) return;
            const texto = typeof it === 'object' && it && it.attributes ? it.attributes.text : '';
            exigir(typeof texto === 'string' && texto.trim().length > 0,
                'poste indicador sin texto en (' + c.x + ',' + c.y + ')');
            if (typeof texto === 'string' && texto.trim().length > 0) postesConTexto += 1;
        });
    }
    exigir(postesConTexto === postes, 'todos los postes deben llevar texto (' +
        postesConTexto + '/' + postes + ')');

    // Props bloqueantes: nunca en caminos; la piedra sólo admite la fogata de
    // la aldea; dentro de la PZ sólo se admiten las estructuras designadas de
    // la aldea; fuera de eso rigen las reglas de siempre.
    const celdasRecogibles = new Set(recogibles.map((r) => clave(r.x, r.y)));
    for (const [k, c] of casillas) {
        const bloques = bloqueantesEn(c);
        if (bloques.length === 0) continue;
        const [x, y] = [c.x, c.y];
        const idBloq = idDeItem(bloques[0]);
        const enPZ = c.flags.includes('protectionZone');
        const esEstructura = estructurasVilla.has(k);
        exigir(bloques.length === 1, 'más de un prop bloqueante en (' + x + ',' + y + ')');
        exigir(c.ground !== SUELO.camino,
            'prop bloqueante sobre camino en (' + x + ',' + y + ')');
        exigir(c.ground !== SUELO.templo || idBloq === PROPS.fogata,
            'prop bloqueante sobre piedra en (' + x + ',' + y + ')');
        exigir(!enPZ || esEstructura,
            'prop bloqueante no designado en zona protegida (' + x + ',' + y + ')');
        exigir(!esWaypoint(x, y), 'prop bloqueante sobre waypoint (' + x + ',' + y + ')');
        exigir(!npcCells.has(k), 'prop bloqueante sobre NPC (' + x + ',' + y + ')');
        exigir(!reservadoSpawn.has(k), 'prop bloqueante sobre zona de spawn (' + x + ',' + y + ')');
        exigir(!celdasRecogibles.has(k), 'prop bloqueante sobre recogible (' + x + ',' + y + ')');
        for (let dy = -1; dy <= 1; dy += 1) {
            for (let dx = -1; dx <= 1; dx += 1) {
                if (!dx && !dy) continue;
                const vecino = casilla(x + dx, y + dy);
                if (vecino && bloqueantesEn(vecino).length > 0) {
                    problemas.push('props bloqueantes pegados en (' + x + ',' + y + ') y (' +
                        (x + dx) + ',' + (y + dy) + ')');
                }
            }
        }
    }

    // Recogible y NPC/prop no pueden compartir casilla.
    recogibles.forEach((r) => {
        const c = casilla(r.x, r.y);
        exigir(c && c.items.length === 1, 'casilla de recogible con más de un objeto en (' + r.x + ',' + r.y + ')');
    });

    // Toda la tierra transitable debe estar conectada desde el templo.
    for (const [k, c] of casillas) {
        if (transitable(c.x, c.y) && !visitado.has(k)) {
            problemas.push('casilla de tierra aislada en (' + c.x + ',' + c.y + ')');
            break;
        }
    }

    if (problemas.length > 0) {
        throw new Error('isla inválida: ' + problemas.slice(0, 12).join('; ') +
            (problemas.length > 12 ? ' … (' + problemas.length + ' problemas)' : ''));
    }

    // ------------------------------------------------------------------
    // 14. Serializar sólo las casillas de tierra (el agua es el suelo por
    //     defecto de todas las plantas).
    // ------------------------------------------------------------------
    const tiles = [...casillas.values()].map((c) => {
        const tile = { x: c.x, y: c.y, z: Z, ground: c.ground };
        if (c.items.length > 0) {
            tile.items = c.items.map((it) => (typeof it === 'object' && it !== null
                ? { id: it.id, attributes: { ...it.attributes } }
                : it));
        }
        if (c.flags.length > 0) tile.flags = [...new Set(c.flags)];
        return tile;
    }).sort((a, b) => a.y - b.y || a.x - b.x);

    const cuentaRecogibles = (id) => recogibles.filter((r) => r.id === id).length;
    const cuentaSuelos = {};
    tiles.forEach((t) => { cuentaSuelos[t.ground] = (cuentaSuelos[t.ground] || 0) + 1; });

    return {
        format: 'jetyum-map',
        version: 1,
        name: 'Wukong Isle',
        description: 'Original island of Sun Wukong: central monkey village with thatched huts, campfire and notice board, four paths to the northern beach, southern jungle-moss wilds, eastern savanna meadow and western amber woods, each with its own landmark, plus ancient ruins and groves. Generated by tools/generar-isla.mjs.',
        width: ANCHO,
        height: ALTO,
        floors: PLANTAS,
        defaultGround: { [Z]: SUELO.agua },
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
            palmeras,
            plataneros,
            arbustos,
            rocas,
            floresSilvestres,
            pilares,
            postes,
            cabanas,
            fogatas,
            avisos,
            hitos: hitosColocados,
            suelos: cuentaSuelos,
            recogibles: {
                melocoton: cuentaRecogibles(RECOGIBLES.melocoton),
                platano: cuentaRecogibles(RECOGIBLES.platano),
                monedaJade: cuentaRecogibles(RECOGIBLES.monedaJade)
            },
            spawns: spawnAreas,
            npcs: npcs.map((n) => n.name),
            waypoints: Object.keys(waypoints)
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
    console.log('isla 96×96: ' + mapa.tiles.length + ' casillas de tierra, ' +
        s.palmeras + ' palmeras, ' + s.plataneros + ' plataneros, ' +
        s.arbustos + ' arbustos, ' + s.rocas + ' rocas, ' +
        s.floresSilvestres + ' flores silvestres, ' + s.pilares + ' pilares, ' +
        s.postes + ' postes, ' + s.cabanas + ' chozas, ' + s.fogatas + ' fogata, ' +
        s.avisos + ' tablón, recogibles ' + JSON.stringify(s.recogibles) + ', ' +
        mapa.spawns.length + ' zonas de spawn (' +
        mapa.spawns.reduce((n, a) => n + a.monsters.length, 0) + ' monstruos), ' +
        mapa.npcs.length + ' NPCs -> ' + path.relative(RAIZ, salida));
    console.log('  suelos: ' + JSON.stringify(s.suelos));
    s.hitos.forEach((h) => {
        console.log('  hito ' + h.region + ': ' + h.id + ' en (' + h.x + ',' + h.y + '), a ' +
            h.dist + ' de ' + h.waypoint);
    });
    s.spawns.forEach((sp) => {
        console.log('  spawn ' + sp.name + ' [' + sp.region + ']: centro (' + sp.x + ',' + sp.y +
            ') radio ' + sp.radius + ' (' + mapa.spawns.find((a) => a.x === sp.x && a.y === sp.y).interval + ' ms)');
    });
}
