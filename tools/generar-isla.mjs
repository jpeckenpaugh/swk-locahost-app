/**
 * LA ISLA DE WUKONG: generador determinista de `data/world/island.map.json`.
 *
 *     node tools/generar-isla.mjs      (o npm run mundo:isla)
 *
 * Un mapa de 48×48 (planta 7) con una isla en el centro, rodeada de agua por
 * los cuatro lados. Usa sólo los ids propios de Wukong:
 *
 *   Suelo:   40001 agua, 40002 arena, 40003 hierba, 40004 hierba con flores,
 *            40005 camino de tierra, 40006 piedra de templo.
 *   Props:   40101 palmera, 40102 platanero, 40103 arbusto florido,
 *            40104 roca con musgo, 40105 flores silvestres (decorativa, no
 *            bloquea), 40106 pilar de piedra antiguo, 40107 poste indicador.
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
    templo: 40006
};

export const PROPS = {
    palmera: 40101,
    platanero: 40102,
    arbusto: 40103,
    roca: 40104,
    floresSilvestres: 40105,
    pilar: 40106,
    poste: 40107
};

export const RECOGIBLES = {
    mochila: 40201,
    melocoton: 40202,
    platano: 40203,
    monedaJade: 40204
};

/** Los props que bloquean el paso (todos menos las flores silvestres). */
export const PROPS_BLOQUEANTES = new Set([
    PROPS.palmera, PROPS.platanero, PROPS.arbusto, PROPS.roca, PROPS.pilar, PROPS.poste
]);

const ANCHO = 48;
const ALTO = 48;
const PLANTAS = 16;
const Z = 7;
const CENTRO = 24;
const SEMILLA = 0x57756b6f; // "Wuko"
const RADIO_ISLA = 16.8;
const BORDE_ARENA = 2.6;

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

function distanciaAlCentro(x, y) {
    return Math.hypot(x - CENTRO, y - CENTRO);
}

/**
 * Genera el mapa. `semilla` es opcional (por defecto SEMILLA).
 * @returns {Object} mapa con formato jetyum-map v1
 */
export function generarIsla(semilla = SEMILLA) {
    /** x,y -> { ground, items: [], flags: [] } sólo para casillas de tierra. */
    const casillas = new Map();
    const existen = (x, y) => casillas.has(clave(x, y));
    const casilla = (x, y) => casillas.get(clave(x, y));
    const sueloDe = (x, y) => {
        const c = casilla(x, y);
        return c ? c.ground : SUELO.agua;
    };
    const ponerSuelo = (x, y, id) => {
        if (x >= 0 && y >= 0 && x < ANCHO && y < ALTO) {
            casillas.set(clave(x, y), { x, y, ground: id, items: [], flags: [] });
        }
    };
    const ponerItem = (x, y, id) => {
        const c = casilla(x, y);
        if (!c) {
            return false;
        }
        if (c.items.length > 0) {
            return false; // una sola pieza de decoración/recogible por casilla
        }
        c.items.push(id);
        return true;
    };
    const tieneBloqueante = (x, y) => {
        for (let dy = -1; dy <= 1; dy += 1) {
            for (let dx = -1; dx <= 1; dx += 1) {
                const c = casilla(x + dx, y + dy);
                if (c && c.items.some((id) => PROPS_BLOQUEANTES.has(id))) {
                    return true;
                }
            }
        }
        return false;
    };

    // ------------------------------------------------------------------
    // 1. Terreno: caída radial + ruido determinista.
    //    RADIO_ISLA 16.8 y ruido ±2.5: ninguna tierra alcanza x=4 ni y=4,
    //    así que los cuatro bordes quedan con al menos 4 casillas de agua.
    // ------------------------------------------------------------------
    for (let y = 0; y < ALTO; y += 1) {
        for (let x = 0; x < ANCHO; x += 1) {
            const dist = distanciaAlCentro(x, y);
            const ruido = fbm(x * 0.16, y * 0.16, semilla);
            const altura = RADIO_ISLA - dist + (ruido - 0.5) * 5.0;
            if (altura <= 0) {
                continue;
            }
            if (altura < BORDE_ARENA) {
                ponerSuelo(x, y, SUELO.arena);
            } else if (hash2(x, y, semilla ^ 0x9e3779b9) < 0.16) {
                ponerSuelo(x, y, SUELO.flores);
            } else {
                ponerSuelo(x, y, SUELO.hierba);
            }
        }
    }

    // 1b. Si el ruido dejara algún islote de tierra suelto, se hunde en el agua:
    //     toda la tierra debe ser alcanzable desde el templo.
    const SPWN = [CENTRO, CENTRO, Z];
    const alcanzablesTerreno = new Set();
    const colaTerreno = [[CENTRO, CENTRO]];
    alcanzablesTerreno.add(clave(CENTRO, CENTRO));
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
        if (!alcanzablesTerreno.has(k)) {
            casillas.delete(k);
        }
    });

    // 2. Claro del templo: piedra en el centro y zona de protección a su alrededor.
    for (let dy = -6; dy <= 6; dy += 1) {
        for (let dx = -6; dx <= 6; dx += 1) {
            const x = CENTRO + dx;
            const y = CENTRO + dy;
            if (!existen(x, y)) continue;
            if (Math.max(Math.abs(dx), Math.abs(dy)) <= 3) {
                casilla(x, y).ground = SUELO.templo;
            }
            casilla(x, y).flags.push('protectionZone');
        }
    }

    // 3. Caminos de tierra desde el claro hacia las cuatro costas.
    const salidas = [
        { dx: 0, dy: -1, inicio: [CENTRO, CENTRO - 4] }, // norte
        { dx: 0, dy: 1, inicio: [CENTRO, CENTRO + 4] },  // sur
        { dx: 1, dy: 0, inicio: [CENTRO + 4, CENTRO] },  // este
        { dx: -1, dy: 0, inicio: [CENTRO - 4, CENTRO] }  // oeste
    ];
    const ultimosCaminos = new Map();
    salidas.forEach((salida, indice) => {
        let x = salida.inicio[0];
        let y = salida.inicio[1];
        let ultimo = null;
        while (x >= 0 && y >= 0 && x < ANCHO && y < ALTO && existen(x, y)) {
            const c = casilla(x, y);
            if (!c.flags.includes('protectionZone') || Math.max(Math.abs(x - CENTRO), Math.abs(y - CENTRO)) > 3) {
                c.ground = SUELO.camino;
            }
            ultimo = [x, y];
            x += salida.dx;
            y += salida.dy;
        }
        ultimosCaminos.set(indice, ultimo);
    });

    // 4. Lugares con nombre: templo, costa sur, arboleda (noroeste) y ruinas (sureste).
    const buscarTierra = (cx, cy, predicado, radioMax = 6) => {
        for (let r = 0; r <= radioMax; r += 1) {
            for (let dy = -r; dy <= r; dy += 1) {
                for (let dx = -r; dx <= r; dx += 1) {
                    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
                    const x = cx + dx;
                    const y = cy + dy;
                    if (!existen(x, y)) continue;
                    const c = casilla(x, y);
                    if (predicado(c, x, y)) return [x, y];
                }
            }
        }
        return null;
    };
    const esPradera = (c) => c.ground === SUELO.hierba || c.ground === SUELO.flores;
    const esPradoOLimpio = (c) => esPradera(c) && c.ground !== SUELO.camino && c.ground !== SUELO.templo;

    const grovePos = buscarTierra(16, 16, esPradoOLimpio) || [16, 16];
    const ruinsPos = buscarTierra(32, 32, esPradoOLimpio) || [32, 32];
    const shorePos = ultimosCaminos.get(1) || [CENTRO, CENTRO + 10];

    // Las ruinas tienen un pequeño pavimento de piedra de 3×3.
    for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
            const x = ruinsPos[0] + dx;
            const y = ruinsPos[1] + dy;
            if (!existen(x, y)) continue;
            const c = casilla(x, y);
            if (c.ground !== SUELO.camino) {
                c.ground = SUELO.templo;
            }
        }
    }

    const waypoints = {
        temple: SPWN,
        shore: [shorePos[0], shorePos[1], Z],
        grove: [grovePos[0], grovePos[1], Z],
        ruins: [ruinsPos[0], ruinsPos[1], Z]
    };

    // Casillas que nunca llevan props que bloqueen: templo, caminos, piedra,
    // zona protegida, waypoints (y sus vecinos) y casillas ya ocupadas.
    const destinos = [
        SPWN,
        waypoints.shore,
        waypoints.grove,
        waypoints.ruins
    ];
    const esWaypoint = (x, y) => destinos.some(([wx, wy]) => wx === x && wy === y);
    const cercaDeWaypoint = (x, y) => destinos.some(([wx, wy]) =>
        Math.max(Math.abs(wx - x), Math.abs(wy - y)) <= 1);
    const reservadaParaBloqueante = (x, y) => {
        const c = casilla(x, y);
        if (!c) return true;
        if (c.ground === SUELO.camino || c.ground === SUELO.templo) return true;
        if (c.flags.includes('protectionZone')) return true;
        if (cercaDeWaypoint(x, y)) return true;
        if (c.items.length > 0) return true;
        if (tieneBloqueante(x, y)) return true;
        return false;
    };

    // 5. Ruinas: cuatro pilares alrededor del centro (dejan paso libre al medio).
    const pilares = [
        [ruinsPos[0] - 2, ruinsPos[1]],
        [ruinsPos[0] + 2, ruinsPos[1]],
        [ruinsPos[0], ruinsPos[1] - 2],
        [ruinsPos[0], ruinsPos[1] + 2]
    ];
    pilares.forEach(([x, y]) => {
        if (reservadaParaBloqueante(x, y)) return;
        ponerItem(x, y, PROPS.pilar);
    });

    // 6. Postes indicadores junto a los caminos, fuera de la zona protegida.
    const postes = [
        [CENTRO - 1, 17],
        [CENTRO + 1, 31],
        [31, CENTRO - 1],
        [17, CENTRO + 1]
    ];
    postes.forEach(([x, y]) => {
        if (reservadaParaBloqueante(x, y)) return;
        ponerItem(x, y, PROPS.poste);
    });

    // 7. Vegetación y rocas, en orden determinista. La separación mínima de
    //    una casilla entre props bloqueantes (Chebyshev <= 1) evita que se
    //    forme una barrera o un rincón que encierre una casilla.
    let palmeras = 0;
    let plataneros = 0;
    let arbustos = 0;
    let rocas = 0;
    const posPlataneros = [];
    const posPalmeras = [];
    for (let y = 0; y < ALTO; y += 1) {
        for (let x = 0; x < ANCHO; x += 1) {
            const c = casilla(x, y);
            if (!c || reservadaParaBloqueante(x, y)) continue;
            const dist = distanciaAlCentro(x, y);
            const enArena = c.ground === SUELO.arena;
            const enPrado = esPradera(c);
            if (!enArena && !enPrado) continue;

            const hPalma = hash2(x, y, semilla + 0x1111);
            const hPlatano = hash2(x, y, semilla + 0x2222);
            const hArbusto = hash2(x, y, semilla + 0x3333);
            const hRoca = hash2(x, y, semilla + 0x4444);
            const distRuinas = Math.max(Math.abs(x - ruinsPos[0]), Math.abs(y - ruinsPos[1]));

            if ((enArena && hPalma < 0.09) || (enPrado && dist >= 9 && hPalma < 0.05)) {
                if (ponerItem(x, y, PROPS.palmera)) {
                    palmeras += 1;
                    posPalmeras.push([x, y]);
                }
            } else if (enPrado && dist < 13 && hPlatano < 0.055) {
                if (ponerItem(x, y, PROPS.platanero)) {
                    plataneros += 1;
                    posPlataneros.push([x, y]);
                }
            } else if (enPrado && hArbusto < 0.035) {
                if (ponerItem(x, y, PROPS.arbusto)) {
                    arbustos += 1;
                }
            } else if ((enPrado || enArena) && (distRuinas <= 6 ? hRoca < 0.10 : hRoca < 0.012)) {
                if (ponerItem(x, y, PROPS.roca)) {
                    rocas += 1;
                }
            }
        }
    }

    // 8. Recogibles sobre casillas libres y transitables, cerca de la arboleda,
    //    de los plataneros, de las palmeras y de las ruinas.
    const recogibles = [];
    const buscarHueco = (cx, cy, radioMax, filtro) => {
        for (let r = 1; r <= radioMax; r += 1) {
            for (let dy = -r; dy <= r; dy += 1) {
                for (let dx = -r; dx <= r; dx += 1) {
                    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
                    const x = cx + dx;
                    const y = cy + dy;
                    const c = casilla(x, y);
                    if (!c || c.items.length > 0) continue;
                    if (c.ground === SUELO.camino) continue;
                    if (esWaypoint(x, y)) continue;
                    if (filtro && !filtro(c, x, y)) continue;
                    return [x, y];
                }
            }
        }
        return null;
    };
    const colocarRecogible = (id, candidatos) => {
        for (const candidato of candidatos) {
            const hueco = candidato();
            if (hueco && ponerItem(hueco[0], hueco[1], id)) {
                recogibles.push({ id, x: hueco[0], y: hueco[1] });
                return true;
            }
        }
        return false;
    };
    const anclas = (lista, radioMax, filtro) => lista.map(([ax, ay]) => () => buscarHueco(ax, ay, radioMax, filtro));

    // 3 melocotones cerca de la arboleda (y de alguna palmera si hace falta).
    const candidatosMelocoton = [
        ...anclas([grovePos], 5, (c) => c.ground !== SUELO.templo),
        ...anclas(posPalmeras.slice(0, 12), 2, (c) => c.ground !== SUELO.templo),
        () => buscarHueco(CENTRO, CENTRO, 12, (c) => esPradera(c))
    ];
    for (let n = 0; n < 3; n += 1) {
        colocarRecogible(RECOGIBLES.melocoton, candidatosMelocoton);
    }

    // 3 plátanos junto a los plataneros (y si faltan, cerca de la arboleda).
    const candidatosPlatano = [
        ...anclas(posPlataneros, 2, (c) => c.ground !== SUELO.templo),
        ...anclas([grovePos], 5, (c) => c.ground !== SUELO.templo),
        () => buscarHueco(CENTRO, CENTRO, 12, (c) => esPradera(c))
    ];
    for (let n = 0; n < 3; n += 1) {
        colocarRecogible(RECOGIBLES.platano, candidatosPlatano);
    }

    // 2 monedas de jade entre las ruinas y el claro.
    const candidatosJade = [
        ...anclas([ruinsPos], 4, null),
        ...anclas([[CENTRO, CENTRO]], 7, null),
        ...anclas([shorePos], 5, null)
    ];
    for (let n = 0; n < 2; n += 1) {
        colocarRecogible(RECOGIBLES.monedaJade, candidatosJade);
    }

    // 9. Flores silvestres: decoración no bloqueante, sin solaparse con nada.
    let floresSilvestres = 0;
    for (let y = 0; y < ALTO; y += 1) {
        for (let x = 0; x < ANCHO; x += 1) {
            const c = casilla(x, y);
            if (!c || !esPradera(c)) continue;
            if (c.items.length > 0) continue;
            if (c.ground === SUELO.camino || c.ground === SUELO.templo) continue;
            if (Math.max(Math.abs(x - CENTRO), Math.abs(y - CENTRO)) <= 4) continue;
            if (esWaypoint(x, y) || cercaDeWaypoint(x, y)) continue;
            if (hash2(x, y, semilla + 0x9999) < 0.055) {
                if (ponerItem(x, y, PROPS.floresSilvestres)) {
                    floresSilvestres += 1;
                }
            }
        }
    }

    // 10. Comprobación de conectividad con los props bloqueantes ya puestos:
    //     desde el templo se llega a todos los waypoints, a todos los recogibles
    //     y a cualquier casilla transitable de tierra.
    const transitable = (x, y) => {
        const c = casilla(x, y);
        if (!c) return false;
        return !c.items.some((id) => PROPS_BLOQUEANTES.has(id));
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
                if (visitado.has(k)) continue;
                if (!transitable(nx, ny)) continue;
                visitado.add(k);
                cola.push([nx, ny]);
            }
        }
    }
    const problemas = [];
    Object.keys(waypoints).forEach((nombre) => {
        const [x, y] = waypoints[nombre];
        if (!visitado.has(clave(x, y))) {
            problemas.push('waypoint "' + nombre + '" no es alcanzable');
        }
    });
    recogibles.forEach((r) => {
        if (!visitado.has(clave(r.x, r.y))) {
            problemas.push('recogible ' + r.id + ' en (' + r.x + ',' + r.y + ') no es alcanzable');
        }
    });
    for (const [k, c] of casillas) {
        const transitableCasilla = transitable(c.x, c.y);
        if (transitableCasilla && !visitado.has(k)) {
            problemas.push('casilla de tierra aislada en (' + c.x + ',' + c.y + ')');
            break;
        }
    }
    if (problemas.length > 0) {
        throw new Error('isla inválida: ' + problemas.join('; '));
    }

    // 11. Serializar sólo las casillas de tierra (el agua es el suelo por defecto).
    const tiles = [...casillas.values()].map((c) => {
        const tile = { x: c.x, y: c.y, z: Z, ground: c.ground };
        if (c.items.length > 0) {
            tile.items = c.items.slice();
        }
        if (c.flags.length > 0) {
            tile.flags = [...new Set(c.flags)];
        }
        return tile;
    }).sort((a, b) => a.y - b.y || a.x - b.x);

    return {
        format: 'jetyum-map',
        version: 1,
        name: 'Wukong Isle',
        description: 'Original island of Sun Wukong: temple clearing, four paths to the shore, a grove and ancient ruins. Generated by tools/generar-isla.mjs.',
        width: ANCHO,
        height: ALTO,
        floors: PLANTAS,
        defaultGround: { [Z]: SUELO.agua },
        fallbackGround: SUELO.agua,
        tiles,
        waypoints,
        towns: [{ id: 1, name: 'Wukong Isle', temple: SPWN }],
        houses: [],
        spawns: [],
        npcs: [],
        _stats: {
            semilla: semilla >>> 0,
            tierra: tiles.length,
            palmeras,
            plataneros,
            arbustos,
            rocas,
            floresSilvestres,
            recogibles: recogibles.map((r) => ({ id: r.id, x: r.x, y: r.y }))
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
    console.log('isla: ' + mapa.tiles.length + ' casillas de tierra, ' + s.palmeras + ' palmeras, ' +
        s.plataneros + ' plataneros, ' + s.arbustos + ' arbustos, ' + s.rocas + ' rocas, ' +
        s.floresSilvestres + ' flores silvestres, ' + s.recogibles.length + ' recogibles -> ' +
        path.relative(RAIZ, salida));
}
