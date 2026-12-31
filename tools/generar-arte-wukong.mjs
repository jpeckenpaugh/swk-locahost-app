/**
 * GENERADOR DEL ARTE ORIGINAL DE WUKONG (todo el pixel art es nuevo, hecho aquí por código).
 *
 *     node tools/generar-arte-wukong.mjs            # dibuja las hojas y escribe el manifiesto
 *     node tools/generar-arte-wukong.mjs --vistas   # además deja vistas previas en .tmp-preview/
 *
 * Escribe:
 *   data/arte-hd/suelos.png              384x448  (6x7 celdas de 64x64): suelos de la isla.
 *   data/arte-hd/objetos.png             512x896  (4x7 celdas de 128x128): 19 objetos y lugares.
 *   data/arte-hd/inventario.png          256x256  (4x4 celdas de 64x64): 15 iconos.
 *   data/arte-hd/personajes/*.png        384x512  (3 fotogramas x 4 direcciones de 128x128):
 *       Wukong (500), tres PNJ mono (501-503), serpiente (510), escorpión (511), araña (512),
 *       naga (513), cangrejo (514), cerdo (515), toro (516), león (517) y oso (518).
 *   data/arte-hd/manifiesto.json         qué hay en cada celda y a qué id del juego corresponde.
 *   client/jetyum/assets/favicon.png     64x64    emblema redondo con la cara de Wukong.
 *
 * Es determinista: los mismos datos de siempre producen exactamente los mismos PNG. Después de
 * generarlo se importan las hojas al cliente con `node tools/arte-hd.mjs importar`.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Lienzo, PALETA, NOMBRES_PALETA } from './arte-wukong/lienzo.mjs';
import { SUELOS } from './arte-wukong/suelos.mjs';
import { OBJETOS } from './arte-wukong/objetos.mjs';
import { ESTRUCTURAS } from './arte-wukong/estructuras.mjs';
import { VERTICAL } from './arte-wukong/vertical.mjs';
import { INVENTARIO, favicon } from './arte-wukong/inventario.mjs';
import { EQUIPO } from './arte-wukong/equipo.mjs';
import { hojaWukong } from './arte-wukong/wukong.mjs';
import { hojaMonoNPC } from './arte-wukong/monos.mjs';
import { hojaSerpiente, hojaEscorpion, hojaArana, hojaNaga, hojaCangrejo } from './arte-wukong/bichos.mjs';
import { hojaCerdo, hojaToro, hojaLeon, hojaOso } from './arte-wukong/cuadrupedos.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR_ARTE = path.join(RAIZ, 'data', 'arte-hd');
const ASSETS = path.join(RAIZ, 'client', 'jetyum', 'assets');
const VISTAS = path.join(RAIZ, '.tmp-preview');
const CON_VISTAS = process.argv.includes('--vistas');

// ---------------------------------------------------------------------------
// 1) Suelos (celdas de 64x64; hoja de 6x7 = 384x448)
// ---------------------------------------------------------------------------

const CELDA_SUELO = 64;
const COLS_SUELO = 6;
const FILAS_SUELO = 7;

function construirSuelos() {
    const hoja = new Lienzo(COLS_SUELO * CELDA_SUELO, FILAS_SUELO * CELDA_SUELO);
    const poner = (img, fila, col) => {
        hoja.poner(img, col * CELDA_SUELO, fila * CELDA_SUELO);
        return [fila, col];
    };
    const piezas = [];
    const anotar = (pieza, imgs, celdas) => {
        piezas.push({ ...pieza, celdas });
        imgs.forEach((img, k) => poner(img, celdas[k][0], celdas[k][1]));
    };

    // Agua profunda: 4 fotogramas en la fila 0, columnas 0..3.
    const agua = [0, 1, 2, 3].map((f) => SUELOS.agua(f));
    anotar({
        id: 40001, nombre: 'deep water', articulo: '', como: 'fotogramas',
        flags: { ground: { speed: 500 }, fullGround: true, minimap: 52, notWalkable: true, animateAlways: true },
        xml: { isGround: 1, groundSpeed: 500, blocksSolid: 1 }
    }, agua, agua.map((_, f) => [0, f]));

    // Arena: 4 variantes en bloque 2x2 (filas 1-2, columnas 0-1).
    const arena = [0, 1, 2, 3].map((v) => SUELOS.arena(v));
    anotar({
        id: 40002, nombre: 'sand', articulo: '',
        flags: { ground: { speed: 160 }, fullGround: true, minimap: 43 },
        xml: { isGround: 1, groundSpeed: 160 }
    }, arena, [[1, 0], [1, 1], [2, 0], [2, 1]]);

    // Pasto isleño: 4 variantes en bloque 2x2 (filas 1-2, columnas 2-3).
    const pasto = [0, 1, 2, 3].map((v) => SUELOS.pasto(v));
    anotar({
        id: 40003, nombre: 'island grass', articulo: '',
        flags: { ground: { speed: 150 }, fullGround: true, minimap: 18 },
        xml: { isGround: 1, groundSpeed: 150 }
    }, pasto, [[1, 2], [1, 3], [2, 2], [2, 3]]);

    // Pasto florido: 2 variantes (fila 0, columnas 4-5).
    const florido = [0, 1].map((v) => SUELOS.pastoFlorido(v));
    anotar({
        id: 40004, nombre: 'flowering grass', articulo: '',
        flags: { ground: { speed: 150 }, fullGround: true, minimap: 18 },
        xml: { isGround: 1, groundSpeed: 150 }
    }, florido, [[0, 4], [0, 5]]);

    // Camino de tierra: 2 variantes (fila 2, columnas 4-5).
    const camino = [0, 1].map((v) => SUELOS.camino(v));
    anotar({
        id: 40005, nombre: 'dirt path', articulo: '',
        flags: { ground: { speed: 140 }, fullGround: true, minimap: 29 },
        xml: { isGround: 1, groundSpeed: 140 }
    }, camino, [[2, 4], [2, 5]]);

    // Losa de templo: 2 variantes (fila 1, columnas 4-5).
    const losa = [0, 1].map((v) => SUELOS.losaTemplo(v));
    anotar({
        id: 40006, nombre: 'temple stone', articulo: '',
        flags: { ground: { speed: 130 }, fullGround: true, minimap: 86 },
        xml: { isGround: 1, groundSpeed: 130 }
    }, losa, [[1, 4], [1, 5]]);

    // Fila 3: biomas nuevos (2 variantes cada uno).
    const musgo = [0, 1].map((v) => SUELOS.musgoJungla(v));
    anotar({
        id: 40007, nombre: 'jungle moss', articulo: '',
        flags: { ground: { speed: 150 }, fullGround: true, minimap: 28 },
        xml: { isGround: 1, groundSpeed: 150 }
    }, musgo, [[3, 0], [3, 1]]);
    const sabana = [0, 1].map((v) => SUELOS.sabana(v));
    anotar({
        id: 40008, nombre: 'savanna grass', articulo: '',
        flags: { ground: { speed: 140 }, fullGround: true, minimap: 43 },
        xml: { isGround: 1, groundSpeed: 140 }
    }, sabana, [[3, 2], [3, 3]]);
    const ambar = [0, 1].map((v) => SUELOS.bosqueAmbar(v));
    anotar({
        id: 40009, nombre: 'amber woodland', articulo: '',
        flags: { ground: { speed: 150 }, fullGround: true, minimap: 29 },
        xml: { isGround: 1, groundSpeed: 150 }
    }, ambar, [[3, 4], [3, 5]]);

    // Filas 4-6: isla vertical (cueva, fondo marino, canopia y acantilado).
    const cueva = [0, 1].map((v) => SUELOS.sueloCueva(v));
    anotar({
        id: 40010, nombre: 'cave floor', articulo: '',
        flags: { ground: { speed: 170 }, fullGround: true, minimap: 86 },
        xml: { isGround: 1, groundSpeed: 170 }
    }, cueva, [[4, 0], [4, 1]]);
    const rocaCueva = [0, 1].map((v) => SUELOS.rocaCueva(v));
    anotar({
        id: 40011, nombre: 'cave rock', articulo: '',
        flags: { ground: { speed: 200 }, fullGround: true, minimap: 86, notWalkable: true },
        xml: { isGround: 1, groundSpeed: 200, blocksSolid: 1 }
    }, rocaCueva, [[4, 2], [4, 3]]);
    const fondoMarino = [0, 1].map((v) => SUELOS.arenaFondoMarino(v));
    anotar({
        id: 40012, nombre: 'seabed sand', articulo: '',
        flags: { ground: { speed: 180 }, fullGround: true, minimap: 43 },
        xml: { isGround: 1, groundSpeed: 180 }
    }, fondoMarino, [[4, 4], [4, 5]]);
    const musgoMarea = [0, 1].map((v) => SUELOS.musgoMarea(v));
    anotar({
        id: 40013, nombre: 'tide moss', articulo: '',
        flags: { ground: { speed: 160 }, fullGround: true, minimap: 28 },
        xml: { isGround: 1, groundSpeed: 160 }
    }, musgoMarea, [[5, 0], [5, 1]]);
    const tablones = [0, 1].map((v) => SUELOS.tablonesCanopia(v));
    anotar({
        id: 40014, nombre: 'canopy planks', articulo: '',
        flags: { ground: { speed: 140 }, fullGround: true, minimap: 29 },
        xml: { isGround: 1, groundSpeed: 140 }
    }, tablones, [[5, 2], [5, 3]]);
    const puente = [SUELOS.puenteCuerda()];
    anotar({
        id: 40015, nombre: 'rope bridge', articulo: '',
        flags: { ground: { speed: 130 }, fullGround: true, minimap: 29 },
        xml: { isGround: 1, groundSpeed: 130 }
    }, puente, [[6, 0]]);
    const acantilado = [0, 1].map((v) => SUELOS.rocaAcantilado(v));
    anotar({
        id: 40016, nombre: 'cliff rock', articulo: '',
        flags: { ground: { speed: 200 }, fullGround: true, minimap: 86, notWalkable: true },
        xml: { isGround: 1, groundSpeed: 200, blocksSolid: 1 }
    }, acantilado, [[5, 4], [5, 5]]);

    return {
        hoja,
        piezas,
        celdas: {
            agua: agua.map((_, f) => [0, f]),
            arena: [[1, 0], [1, 1], [2, 0], [2, 1]],
            pasto: [[1, 2], [1, 3], [2, 2], [2, 3]],
            florido: [[0, 4], [0, 5]],
            camino: [[2, 4], [2, 5]],
            losa: [[1, 4], [1, 5]],
            musgo: [[3, 0], [3, 1]],
            sabana: [[3, 2], [3, 3]],
            ambar: [[3, 4], [3, 5]],
            cueva: [[4, 0], [4, 1]],
            rocaCueva: [[4, 2], [4, 3]],
            fondoMarino: [[4, 4], [4, 5]],
            musgoMarea: [[5, 0], [5, 1]],
            tablones: [[5, 2], [5, 3]],
            acantilado: [[5, 4], [5, 5]],
            puente: [[6, 0]]
        }
    };
}

// ---------------------------------------------------------------------------
// 2) Objetos y lugares (celdas de 128x128; hoja de 4x7 = 512x896)
// ---------------------------------------------------------------------------

const CELDA_OBJ = 128;
const COLS_OBJ = 4;
const FILAS_OBJ = 7;

function construirObjetos() {
    const hoja = new Lienzo(COLS_OBJ * CELDA_OBJ, FILAS_OBJ * CELDA_OBJ);
    const piezas = [];
    const anotar = (id, nombre, articulo, fila, col, img, flags, xml) => {
        hoja.poner(img, col * CELDA_OBJ, fila * CELDA_OBJ);
        piezas.push({ id, nombre, articulo, celdas: [[fila, col]], flags, xml });
    };
    const anotarCeldas = (id, nombre, articulo, celdas, imgs, flags, xml, como) => {
        imgs.forEach((img, k) => hoja.poner(img, celdas[k][1] * CELDA_OBJ, celdas[k][0] * CELDA_OBJ));
        const pieza = { id, nombre, articulo, celdas, flags, xml };
        if (como) pieza.como = como;
        piezas.push(pieza);
    };
    const bloquea = { notWalkable: true, blockProjectile: true };
    anotar(40101, 'palm tree', 'a', 0, 0, OBJETOS.palma(),
        { ...bloquea, minimap: 12 }, { blocksSolid: 1, blocksProjectile: 1 });
    anotar(40102, 'banana tree', 'a', 0, 1, OBJETOS.bananero(),
        { ...bloquea, minimap: 12 }, { blocksSolid: 1, blocksProjectile: 1 });
    anotar(40103, 'flowering bush', 'a', 0, 2, OBJETOS.arbusto(),
        { notWalkable: true, minimap: 12 }, { blocksSolid: 1 });
    anotar(40104, 'mossy boulder', 'a', 0, 3, OBJETOS.roca(),
        { ...bloquea, minimap: 12 }, { blocksSolid: 1, blocksProjectile: 1 });
    anotar(40105, 'wildflowers', '', 1, 0, OBJETOS.floresSilvestres(), {}, {});
    anotar(40106, 'ancient stone pillar', 'an', 1, 1, OBJETOS.pilar(),
        { ...bloquea, minimap: 86 }, { blocksSolid: 1, blocksProjectile: 1 });
    anotar(40107, 'weathered signpost', 'a', 1, 2, OBJETOS.cartel(),
        { ...bloquea, minimap: 29, forceUse: true }, { blocksSolid: 1, blocksProjectile: 1, useable: 1 });
    // Fila 2: lugares de la isla (día 5).
    anotar(40108, 'thatched hut', 'a', 2, 0, ESTRUCTURAS.cabana(),
        { ...bloquea, minimap: 86 }, { blocksSolid: 1, blocksProjectile: 1 });
    anotar(40109, 'village campfire', 'a', 2, 1, ESTRUCTURAS.hoguera(),
        { notWalkable: true, light: { level: 5, color: 215 }, minimap: 29 }, { blocksSolid: 1 });
    anotar(40110, 'naga shrine', 'a', 2, 2, ESTRUCTURAS.santuarioNaga(),
        { ...bloquea, minimap: 86 }, { blocksSolid: 1, blocksProjectile: 1 });
    anotar(40111, 'webbed nest', 'a', 2, 3, ESTRUCTURAS.nidoTelarana(),
        { ...bloquea, minimap: 52 }, { blocksSolid: 1, blocksProjectile: 1 });
    anotar(40112, 'great beast den', 'a', 3, 0, ESTRUCTURAS.guaridaBestia(),
        { ...bloquea, minimap: 86 }, { blocksSolid: 1, blocksProjectile: 1 });
    anotar(40113, 'pasture arch', 'a', 3, 1, ESTRUCTURAS.arcoPrado(),
        { ...bloquea, minimap: 29 }, { blocksSolid: 1, blocksProjectile: 1 });
    // Filas 4-6: isla vertical (acantilado, pasos, enredadera, poza de marea, hongos y coral).
    anotar(40114, 'cliff outcrop', 'a', 4, 0, VERTICAL.crestaAcantilado(),
        { notWalkable: true, blockProjectile: true, minimap: 86 }, { blocksSolid: 1, blocksProjectile: 1 });
    anotar(40115, 'stone steps', '', 4, 1, VERTICAL.escaleraPiedra(), {}, {});
    anotar(40116, 'climbing vine', 'a', 4, 2, VERTICAL.enredadera(),
        { forceUse: true }, { useable: 1 });
    const pozaCeldas = [[5, 0], [5, 1], [5, 2], [5, 3]];
    const pozaImgs = [0, 1, 2, 3].map((f) => VERTICAL.pozaMarea(f));
    anotarCeldas(40117, 'tidal pool', 'a', pozaCeldas, pozaImgs,
        { animateAlways: true, minimap: 52 }, {}, 'fotogramas');
    anotar(40118, 'glowing mushroom', 'a', 4, 3, VERTICAL.hongosLuminosos(),
        { light: { level: 4, color: 215 }, minimap: 29 }, {});
    anotar(40119, 'coral spire', 'a', 6, 0, VERTICAL.coralSpire(),
        { notWalkable: true, minimap: 52 }, { blocksSolid: 1 });
    return { hoja, piezas, celdas: piezas.map((p) => p.celdas[0]) };
}

// ---------------------------------------------------------------------------
// 3) Inventario (celdas de 64x64; hoja de 4x4 = 256x256)
// ---------------------------------------------------------------------------

const CELDA_INV = 64;
const COLS_INV = 4;
const FILAS_INV = 4;

// Descripciones originales del equipo y los objetos recogibles (atributo `description` de items.xml).
const DESCRIPCIONES = {
    40201: "A sturdy traveler's pack with a jade clasp; it holds the treasures of the road.",
    40202: 'A sweet island peach. Right-click to eat; restores health.',
    40203: 'A ripe banana from the grove. Right-click to eat; restores a little health and mana.',
    40204: 'A square-holed jade coin, the everyday currency of Wukong Isle.',
    40205: 'What remains of a fallen creature. Right-click to search it for jade coins.',
    40301: 'A slender golden band chased with cloud-scrolls. Grants +2 Armor.',
    40302: 'Interlocked golden scales over crimson cloth, light enough for a monkey on the move. Grants +6 Armor.',
    40303: 'A bold tiger-pelt kilt whose striped hide turns claws and thorns aside. Grants +3 Armor.',
    40304: 'Soft boots stitched with cloud-white soles; every step feels a little lighter. Grants +2 Armor.',
    40305: 'A loop of river jade with a red tassel, warm to the touch and steadying in danger. Grants +1 Armor.',
    40306: 'The Ruyi staff: a red-gold banded rod that strikes hard and guards its bearer. Attack +20, Defense +10.',
    40307: 'A green-and-gold calabash that turns blows aside. Right-click to sip a restoring draught (once per minute). Defense +10.',
    40308: 'Smooth river pebbles for the ammunition slot. Their weight adds a little sting to each strike. Attack +3.',
    40309: 'A luminous pearl wrested from the northern shallows. Its pale blue glow hums like the tide; Elder Tamarin will know its worth.',
    40310: 'A circlet warmed in golden sunlight, its openwork halo steadying the mind. Grants +5 Armor.'
};

function conDescripcion(id, xml) {
    return DESCRIPCIONES[id] ? { ...xml, description: DESCRIPCIONES[id] } : xml;
}

function construirInventario() {
    const hoja = new Lienzo(COLS_INV * CELDA_INV, FILAS_INV * CELDA_INV);
    const piezas = [];
    const anotar = (def, fila, col, articulo, flags, xml) => {
        const img = def.dibujo();
        hoja.poner(img, col * CELDA_INV, fila * CELDA_INV);
        piezas.push({ id: def.id, nombre: def.nombre, articulo, celdas: [[fila, col]], flags, xml: conDescripcion(def.id, xml) });
    };
    // Fila 0: los cuatro iconos originales (mismo dibujo de siempre).
    anotar(INVENTARIO.mochila, 0, 0, 'a',
        { pickupable: true, container: true },
        { weight: 1800, slotType: 'backpack', isContainer: 1, containerSize: 100, pickupable: 1 });
    anotar(INVENTARIO.melocoton, 0, 1, 'a',
        { pickupable: true, stackable: true },
        { weight: 100, pickupable: 1, stackable: 1 });
    anotar(INVENTARIO.platano, 0, 2, 'a',
        { pickupable: true, stackable: true },
        { weight: 100, pickupable: 1, stackable: 1 });
    anotar(INVENTARIO.monedaJade, 0, 3, 'a',
        { pickupable: true, stackable: true },
        { weight: 10, pickupable: 1, stackable: 1 });
    // Fila 1: despojos (ahora cadáver-contenedor) y equipo de cabeza / cuerpo / piernas.
    anotar(EQUIPO.restos, 1, 0, '',
        { container: true },
        { isContainer: 1, containerSize: 8 });
    anotar(EQUIPO.filoDorado, 1, 1, 'a',
        { pickupable: true },
        { weight: 800, armor: 2, slotType: 'head', pickupable: 1 });
    anotar(EQUIPO.cotaDorada, 1, 2, 'a',
        { pickupable: true },
        { weight: 5000, armor: 6, slotType: 'body', pickupable: 1 });
    anotar(EQUIPO.faldaTigre, 1, 3, 'a',
        { pickupable: true },
        { weight: 2500, armor: 3, slotType: 'legs', pickupable: 1 });
    // Fila 2: pies, collar, arma y escudo.
    anotar(EQUIPO.botasNube, 2, 0, '',
        { pickupable: true },
        { weight: 1200, armor: 2, slotType: 'feet', pickupable: 1 });
    anotar(EQUIPO.cuentasJade, 2, 1, '',
        { pickupable: true },
        { weight: 150, armor: 1, slotType: 'necklace', pickupable: 1 });
    anotar(EQUIPO.bastonRuyi, 2, 2, 'a',
        { pickupable: true },
        { weight: 2500, attack: 20, defense: 10, weaponType: 'club', slotType: 'hand', pickupable: 1 });
    anotar(EQUIPO.calabaza, 2, 3, 'a',
        { pickupable: true },
        { weight: 1500, defense: 10, weaponType: 'shield', pickupable: 1 });
    // Fila 3: munición y piezas de misión / recompensa.
    anotar(EQUIPO.guijarros, 3, 0, '',
        { pickupable: true, stackable: true },
        { weight: 10, attack: 3, pickupable: 1, stackable: 1, slotType: 'ammo' });
    anotar(EQUIPO.perlaMarea, 3, 1, 'a',
        { pickupable: true },
        { weight: 50, pickupable: 1 });
    anotar(EQUIPO.diademaSolar, 3, 2, 'a',
        { pickupable: true },
        { weight: 900, armor: 5, slotType: 'head', pickupable: 1 });
    return { hoja, piezas };
}

// ---------------------------------------------------------------------------
// 4) Personajes (hojas de 384x512: 3 fotogramas x 4 direcciones)
// ---------------------------------------------------------------------------

function construirPersonajes() {
    return [
        { clave: 'wukong', archivo: 'personajes/wukong.png', aspecto: 500, nameLift: 24, hoja: hojaWukong },
        { clave: 'elder', archivo: 'personajes/elder_monkey.png', aspecto: 501, nameLift: 24, hoja: () => hojaMonoNPC('elder') },
        { clave: 'village', archivo: 'personajes/village_monkey.png', aspecto: 502, nameLift: 24, hoja: () => hojaMonoNPC('village') },
        { clave: 'scout', archivo: 'personajes/scout_monkey.png', aspecto: 503, nameLift: 24, hoja: () => hojaMonoNPC('scout') },
        { clave: 'serpiente', archivo: 'personajes/snake.png', aspecto: 510, nameLift: 10, hoja: hojaSerpiente },
        { clave: 'escorpion', archivo: 'personajes/scorpion.png', aspecto: 511, nameLift: 8, hoja: hojaEscorpion },
        { clave: 'arana', archivo: 'personajes/spider.png', aspecto: 512, nameLift: 8, hoja: hojaArana },
        { clave: 'naga', archivo: 'personajes/naga.png', aspecto: 513, nameLift: 26, hoja: hojaNaga },
        { clave: 'cangrejo', archivo: 'personajes/crab.png', aspecto: 514, nameLift: 6, hoja: hojaCangrejo },
        { clave: 'cerdo', archivo: 'personajes/pig.png', aspecto: 515, nameLift: 12, hoja: hojaCerdo },
        { clave: 'toro', archivo: 'personajes/bull.png', aspecto: 516, nameLift: 20, hoja: hojaToro },
        { clave: 'leon', archivo: 'personajes/lion.png', aspecto: 517, nameLift: 20, hoja: hojaLeon },
        { clave: 'oso', archivo: 'personajes/bear.png', aspecto: 518, nameLift: 22, hoja: hojaOso }
    ].map((p) => ({ ...p, datos: p.hoja() }));
}

// ---------------------------------------------------------------------------
// 5) Manifiesto
// ---------------------------------------------------------------------------

function construirManifiesto(suelos, objetos, inventario, personajes) {
    return {
        _comment: [
            'EL ARTE HD ORIGINAL DE WUKONG: qué hay en cada celda de cada hoja de data/arte-hd/ y a qué cosa del juego corresponde.',
            'Todo el arte es original y se genera con código propio: `node tools/generar-arte-wukong.mjs` (ver tools/arte-wukong/).',
            'No se copia ni se amplía ninguna imagen de fuera. Después, `node tools/arte-hd.mjs importar` lo mete en el cliente y en items.xml.',
            'Cada pieza nueva lleva `id`, `nombre`, `articulo` (artículo para items.xml), `celdas` ([fila, col] dentro de su hoja),',
            '`flags` (las del cliente, things.json) y `xml` (atributos de items.xml). `como: "fotogramas"` = animación en bucle;',
            'sin `como` = variantes (2 -> 2x1, 4 -> 2x2 patrones). Todas las celdas miden 64x64 (suelos e inventario) o 128x128 (objetos y personajes).',
            'Los personajes llevan `flags.nameLift` para subir el nombre por encima de la cabeza (el importador lo copia a things.json).'
        ],
        hojas: [
            {
                archivo: 'suelos.png',
                tipo: 'suelo',
                celda: [CELDA_SUELO, CELDA_SUELO],
                tamano: [suelos.hoja.w, suelos.hoja.h],
                piezas: suelos.piezas
            },
            {
                archivo: 'objetos.png',
                tipo: 'objeto',
                celda: [CELDA_OBJ, CELDA_OBJ],
                tamano: [objetos.hoja.w, objetos.hoja.h],
                piezas: objetos.piezas
            },
            {
                archivo: 'inventario.png',
                tipo: 'inventario',
                celda: [CELDA_INV, CELDA_INV],
                tamano: [inventario.hoja.w, inventario.hoja.h],
                piezas: inventario.piezas
            }
        ],
        personajes: personajes.map((p) => ({
            archivo: p.archivo,
            aspecto: p.aspecto,
            nuevo: true,
            flags: { nameLift: p.nameLift }
        }))
    };
}

// ---------------------------------------------------------------------------
// Vistas previas (solo con --vistas; van a .tmp-preview/, ignorada por git)
// ---------------------------------------------------------------------------

function vistasPrevias(suelos, objetos, inventario, personajes, fav) {
    fs.mkdirSync(VISTAS, { recursive: true });
    const guardar = (l, nombre, zoom = 1) => (zoom === 1 ? l : l.ampliar(zoom)).guardar(path.join(VISTAS, nombre));
    const suelo = (f, c) => suelos.hoja.recortar(c * 64, f * 64, 64, 64);
    const cs = suelos.celdas;

    // Suelos: cada pieza repetida 2x2 para ver que enlaza sin costuras.
    {
        const bloques = [];
        cs.agua.forEach(([f, c], k) => bloques.push([`agua${k}`, suelo(f, c)]));
        cs.arena.forEach(([f, c]) => bloques.push(['arena', suelo(f, c)]));
        cs.pasto.forEach(([f, c]) => bloques.push(['pasto', suelo(f, c)]));
        cs.florido.forEach(([f, c]) => bloques.push(['florido', suelo(f, c)]));
        cs.camino.forEach(([f, c]) => bloques.push(['camino', suelo(f, c)]));
        cs.losa.forEach(([f, c]) => bloques.push(['losa', suelo(f, c)]));
        cs.musgo.forEach(([f, c]) => bloques.push(['musgo', suelo(f, c)]));
        cs.sabana.forEach(([f, c]) => bloques.push(['sabana', suelo(f, c)]));
        cs.ambar.forEach(([f, c]) => bloques.push(['ambar', suelo(f, c)]));
        cs.cueva.forEach(([f, c]) => bloques.push(['cueva', suelo(f, c)]));
        cs.rocaCueva.forEach(([f, c]) => bloques.push(['rocaCueva', suelo(f, c)]));
        cs.fondoMarino.forEach(([f, c]) => bloques.push(['fondoMarino', suelo(f, c)]));
        cs.musgoMarea.forEach(([f, c]) => bloques.push(['musgoMarea', suelo(f, c)]));
        cs.tablones.forEach(([f, c]) => bloques.push(['tablones', suelo(f, c)]));
        cs.puente.forEach(([f, c]) => bloques.push(['puente', suelo(f, c)]));
        cs.acantilado.forEach(([f, c]) => bloques.push(['acantilado', suelo(f, c)]));
        const cols = 6, filas = Math.ceil(bloques.length / cols);
        const out = new Lienzo(cols * 132 + 4, filas * 132 + 4);
        out.rect(0, 0, out.w, out.h, 'tinta');
        bloques.forEach(([, img], k) => {
            const x = 4 + (k % cols) * 132, y = 4 + Math.floor(k / cols) * 132;
            for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) out.poner(img, x + tx * 64, y + ty * 64);
        });
        guardar(out, 'vista-suelos.png', 2);
    }

    // Objetos: cada uno en su celda de 128 sobre un suelo acorde y con la casilla ancla marcada.
    {
        const fondos = {
            palma: suelo(...cs.pasto[1]), bananero: suelo(...cs.pasto[1]), arbusto: suelo(...cs.pasto[1]),
            roca: suelo(...cs.pasto[1]), floresSilvestres: suelo(...cs.pasto[1]), pilar: suelo(...cs.losa[0]),
            cartel: suelo(...cs.camino[0]), cabana: suelo(...cs.pasto[2]), hoguera: suelo(...cs.pasto[3]),
            santuarioNaga: suelo(...cs.arena[1]), nidoTelarana: suelo(...cs.musgo[0]), guaridaBestia: suelo(...cs.ambar[0]),
            arcoPrado: suelo(...cs.florido[0]),
            cresta: suelo(...cs.acantilado[0]), escalera: suelo(...cs.cueva[0]), enredadera: suelo(...cs.musgo[0]),
            pozaMarea: suelo(...cs.fondoMarino[0]), hongos: suelo(...cs.cueva[1]), coral: suelo(...cs.fondoMarino[1])
        };
        const nombres = ['palma', 'bananero', 'arbusto', 'roca', 'floresSilvestres', 'pilar', 'cartel', 'cabana', 'hoguera', 'santuarioNaga', 'nidoTelarana', 'guaridaBestia', 'arcoPrado', 'cresta', 'escalera', 'enredadera', 'pozaMarea', 'hongos', 'coral'];
        const out = new Lienzo(4 * 128, 5 * 128);
        nombres.forEach((n, k) => {
            const def = objetos.piezas[k];
            const [fila, col] = def.celdas[0];
            const img = objetos.hoja.recortar(col * 128, fila * 128, 128, 128);
            const x = (k % 4) * 128, y = Math.floor(k / 4) * 128;
            for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) out.poner(fondos[n], x + tx * 64, y + ty * 64);
            out.poner(img, x, y);
            for (const [mx, my] of [[64, 64], [127, 64], [64, 127], [127, 127]]) out.px(x + mx, y + my, 'rojo1');
        });
        guardar(out, 'vista-objetos.png', 2);
    }

    // Inventario completo (15 iconos + favicono) sobre tablero.
    {
        const out = Lienzo.tablero(5 * 64, 4 * 64, 'piedra3', 'piedra4', 8);
        inventario.piezas.forEach((def, k) => {
            const [fila, col] = def.celdas[0];
            out.poner(inventario.hoja.recortar(col * 64, fila * 64, 64, 64), (k % 5) * 64, Math.floor(k / 5) * 64);
        });
        out.poner(fav, 3 * 64, 3 * 64);
        guardar(out, 'vista-inventario.png', 3);
    }

    // Personajes: montaje con todas las hojas (4 direcciones en el fotograma 0).
    {
        const cols = 4;
        const filas = personajes.length;
        const fondo = [suelo(...cs.pasto[0]), suelo(...cs.pasto[1])];
        const out = new Lienzo(cols * 128, filas * 128);
        for (let y = 0; y < out.h; y += 64) for (let x = 0; x < out.w; x += 64) out.poner(fondo[((x / 64) + (y / 64)) % 2], x, y);
        personajes.forEach((p, r) => {
            for (let d = 0; d < 4; d++) out.poner(p.datos.hoja.recortar(0, d * 128, 128, 128), d * 128, r * 128);
        });
        guardar(out, 'vista-personajes.png', 1);
    }

    // Escena de la isla (12x9 casillas): biomas nuevos, aldea con cabaña y hoguera, hitos y habitantes.
    {
        const CW = 12, CH = 9, Z = 2;
        const escena = new Lienzo(CW * 64, CH * 64);
        const mapa = [
            'J J J J J J J A A A A A',
            'J J J J G G G G A A A A',
            'J J J J G G G G G A A A',
            'J J G G G D D G G G A A',
            'J G G G G D D G G G G A',
            'B B G G G D D G G G G G',
            'B B B G G F G G G B B B',
            'B B B B G G G G B B B B',
            'B B B B B G G B B B B B'
        ];
        const celdasSuelo = {
            J: cs.musgo.map((c) => suelo(...c)),
            A: cs.sabana.map((c) => suelo(...c)),
            B: cs.ambar.map((c) => suelo(...c)),
            G: cs.pasto.map((c) => suelo(...c)),
            F: cs.florido.map((c) => suelo(...c)),
            D: cs.camino.map((c) => suelo(...c)),
            T: cs.losa.map((c) => suelo(...c))
        };
        for (let y = 0; y < CH; y++) {
            const fila = mapa[y].split(' ').filter(Boolean);
            for (let x = 0; x < CW; x++) {
                const lista = celdasSuelo[fila[x] || 'G'];
                escena.poner(lista[(x * 3 + y * 5) % lista.length], x * 64, y * 64);
            }
        }
        const nombres = ['palma', 'bananero', 'arbusto', 'roca', 'floresSilvestres', 'pilar', 'cartel', 'cabana', 'hoguera', 'santuarioNaga', 'nidoTelarana', 'guaridaBestia', 'arcoPrado'];
        const actores = [];
        const prop = (clave, tx, ty) => {
            const def = objetos.piezas[nombres.indexOf(clave)];
            actores.push({ img: objetos.hoja.recortar(def.celdas[0][1] * 128, def.celdas[0][0] * 128, 128, 128), x: tx * 64 - 64, y: ty * 64 - 64, ty, orden: 0 });
        };
        const personaje = (clave, dir, frame, tx, ty) => {
            const p = personajes.find((q) => q.clave === clave);
            actores.push({ img: p.datos.hoja.recortar(frame * 128, dir * 128, 128, 128), x: tx * 64 - 64, y: ty * 64 - 64, ty, orden: 1 });
        };
        // Aldea (centro)
        prop('cabana', 6, 3);
        prop('hoguera', 8, 5);
        prop('arcoPrado', 4, 7);
        personaje('wukong', 2, 0, 7, 5);
        personaje('village', 2, 0, 8, 2);
        personaje('elder', 2, 0, 5, 5);
        personaje('scout', 3, 0, 9, 5);
        // Jungla (arriba-izquierda)
        prop('nidoTelarana', 2, 2);
        prop('bananero', 5, 1);
        personaje('serpiente', 1, 0, 3, 4);
        // Sabana (derecha)
        prop('santuarioNaga', 10, 2);
        prop('palma', 11, 5);
        personaje('cerdo', 2, 0, 9, 3);
        personaje('cangrejo', 2, 0, 11, 4);
        // Bosque ámbar (abajo-izquierda)
        prop('guaridaBestia', 2, 7);
        prop('roca', 4, 8);
        personaje('oso', 1, 0, 4, 5);
        actores.sort((a, b) => (a.ty - b.ty) || (a.orden - b.orden));
        for (const a of actores) {
            escena.poner(a.img, a.x, a.y);
        }
        guardar(escena, 'vista-escena.png', Z);
    }

    // Escena vertical (día 6): cinco paneles de 8x5 casillas con los suelos y lugares nuevos.
    {
        const PW = 8, PH = 5;
        const imgProp = (id) => {
            const def = objetos.piezas.find((p) => p.id === id);
            const [f, c] = def.celdas[0];
            return objetos.hoja.recortar(c * 128, f * 128, 128, 128);
        };
        const imgChar = (clave, dir, frame) => {
            const p = personajes.find((q) => q.clave === clave);
            return p.datos.hoja.recortar(frame * 128, dir * 128, 128, 128);
        };
        const componerPanel = (mapa, paleta, props, actores) => {
            const panel = new Lienzo(PW * 64, PH * 64);
            for (let y = 0; y < PH; y++) {
                const fila = mapa[y].split(' ').filter(Boolean);
                for (let x = 0; x < PW; x++) {
                    const lista = cs[paleta[fila[x]]];
                    const variedad = ((x * 37 + y * 91 + x * y * 17 + 11) % 97) % lista.length;
                    const [f, c] = lista[variedad];
                    panel.poner(suelo(f, c), x * 64, y * 64);
                }
            }
            const listaActores = [];
            props.forEach(([id, tx, ty, orden]) => listaActores.push({
                img: imgProp(id), x: tx * 64 - 64, y: ty * 64 - 64, ty, orden: orden || 0
            }));
            actores.forEach(([clave, dir, frame, tx, ty]) => listaActores.push({
                img: imgChar(clave, dir, frame), x: tx * 64 - 64, y: ty * 64 - 64, ty, orden: 1
            }));
            listaActores.sort((a, b) => (a.ty - b.ty) || (a.orden - b.orden));
            for (const a of listaActores) panel.poner(a.img, a.x, a.y);
            return panel;
        };
        // 1) Aldea elevada sobre el acantilado (roca de acantilado, cresta, escalera, cabaña, hoguera, arco).
        const p1 = componerPanel([
            'C C C C C C C C',
            'C C C C C C C C',
            'C C C C C C C C',
            'C C C C P P P P',
            'P P P P P P P P'
        ], { C: 'acantilado', P: 'pasto' }, [
            [40114, 7, 2],
            [40108, 2, 2],
            [40115, 4, 3],
            [40113, 2, 4],
            [40109, 6, 3]
        ], [
            ['wukong', 2, 0, 3, 4],
            ['elder', 2, 0, 3, 2],
            ['village', 2, 0, 6, 4]
        ]);
        // 2) Pasarela de la canopia y puente de cuerda sobre el musgo.
        const p2 = componerPanel([
            'P P P P P P P P',
            'P P P P P P P P',
            'J J J B J J J J',
            'J J J B J J J J',
            'P P P P P P P P'
        ], { P: 'tablones', B: 'puente', J: 'musgo' }, [
            [40101, 1, 1],
            [40102, 6, 1],
            [40107, 3, 4],
            [40103, 5, 4]
        ], [
            ['scout', 3, 0, 3, 3],
            ['village', 2, 0, 4, 4]
        ]);
        // 3) Cueva: suelo y roca de cueva con racimos de hongos luminosos.
        const p3 = componerPanel([
            'R R R R R R R R',
            'R F F F F F F R',
            'R F R F F F F R',
            'R F F F F R F R',
            'R R R F F R R R'
        ], { R: 'rocaCueva', F: 'cueva' }, [
            [40118, 3, 2],
            [40118, 6, 3],
            [40118, 4, 4],
            [40104, 5, 2]
        ], [
            ['wukong', 2, 0, 4, 3]
        ]);
        // 4) Fondo marino: arena, musgo de marea, surtidores de coral y poza de marea.
        const p4 = componerPanel([
            'S S S S S S S S',
            'S S M M S S S S',
            'S M M M M S S S',
            'S S M M S S S S',
            'S S S S S S S S'
        ], { S: 'fondoMarino', M: 'musgoMarea' }, [
            [40119, 1, 2],
            [40119, 6, 1],
            [40117, 5, 3]
        ], [
            ['naga', 2, 0, 4, 2],
            ['cangrejo', 2, 0, 2, 4]
        ]);
        // 5) Desnivel vertical: acantilado, escalera, enredadera, poza de marea y coral.
        const p5 = componerPanel([
            'C C C C C C C C',
            'C C C C C C C C',
            'C C C C C C C C',
            'S S S S M M S S',
            'S S M M M M S S'
        ], { C: 'acantilado', S: 'fondoMarino', M: 'musgoMarea' }, [
            [40114, 7, 1],
            [40115, 4, 2],
            [40116, 2, 3],
            [40117, 5, 4],
            [40119, 1, 4]
        ], [
            ['wukong', 2, 0, 5, 3],
            ['cangrejo', 2, 0, 6, 4]
        ]);
        const paneles = [p1, p2, p3, p4, p5];
        const out = new Lienzo(2 * (PW * 64 + 4) + 4, 3 * (PH * 64 + 4) + 4);
        out.rect(0, 0, out.w, out.h, 'tinta');
        paneles.forEach((p, k) => {
            const x = 4 + (k % 2) * (PW * 64 + 4);
            const y = 4 + Math.floor(k / 2) * (PH * 64 + 4);
            out.poner(p, x, y);
        });
        guardar(out, 'vista-showcase.png', 2);
    }
}

// ---------------------------------------------------------------------------
// Programa
// ---------------------------------------------------------------------------

function main() {
    const t0 = Date.now();
    const suelos = construirSuelos();
    const objetos = construirObjetos();
    const inventario = construirInventario();
    const personajes = construirPersonajes();
    const fav = favicon();
    const manifiesto = construirManifiesto(suelos, objetos, inventario, personajes);

    // Comprobaciones de la paleta antes de escribir nada.
    const usados = new Set();
    const hojas = [suelos.hoja, objetos.hoja, inventario.hoja, fav, ...personajes.map((p) => p.datos.hoja)];
    for (const l of hojas) {
        for (const c of l.colores()) {
            usados.add(c);
        }
    }
    const hexPaleta = new Set(Object.values(PALETA).map((h) => h.toLowerCase()));
    const fuera = [...usados].filter((c) => !hexPaleta.has(c));
    if (fuera.length > 0) {
        throw new Error('colores fuera de la paleta: ' + fuera.join(', '));
    }
    if (usados.size > NOMBRES_PALETA.length) {
        throw new Error('la paleta se ha desbordado (' + usados.size + ' > ' + NOMBRES_PALETA.length + ')');
    }
    for (const p of personajes) {
        if (p.datos.hoja.w !== 384 || p.datos.hoja.h !== 512) {
            throw new Error(p.archivo + ': la hoja mide ' + p.datos.hoja.w + 'x' + p.datos.hoja.h);
        }
    }

    // Escritura de las hojas.
    fs.mkdirSync(DIR_ARTE, { recursive: true });
    suelos.hoja.guardar(path.join(DIR_ARTE, 'suelos.png'));
    objetos.hoja.guardar(path.join(DIR_ARTE, 'objetos.png'));
    inventario.hoja.guardar(path.join(DIR_ARTE, 'inventario.png'));
    for (const p of personajes) {
        p.datos.hoja.guardar(path.join(DIR_ARTE, p.archivo));
    }
    fs.writeFileSync(path.join(DIR_ARTE, 'manifiesto.json'), JSON.stringify(manifiesto, null, 2) + '\n');
    fs.mkdirSync(ASSETS, { recursive: true });
    fav.guardar(path.join(ASSETS, 'favicon.png'));

    if (CON_VISTAS) {
        vistasPrevias(suelos, objetos, inventario, personajes, fav);
    }

    console.log('arte original de Wukong generado en ' + (Date.now() - t0) + ' ms');
    console.log('  data/arte-hd/suelos.png            ' + suelos.hoja.w + 'x' + suelos.hoja.h + '  (' + suelos.piezas.length + ' suelos)');
    console.log('  data/arte-hd/objetos.png           ' + objetos.hoja.w + 'x' + objetos.hoja.h + '  (' + objetos.piezas.length + ' objetos)');
    console.log('  data/arte-hd/inventario.png        ' + inventario.hoja.w + 'x' + inventario.hoja.h + '  (' + inventario.piezas.length + ' iconos)');
    for (const p of personajes) {
        console.log('  data/arte-hd/' + p.archivo.padEnd(30) + ' ' + p.datos.hoja.w + 'x' + p.datos.hoja.h + '  (aspecto ' + p.aspecto + ', nameLift ' + p.nameLift + ')');
    }
    console.log('  data/arte-hd/manifiesto.json');
    console.log('  client/jetyum/assets/favicon.png   ' + fav.w + 'x' + fav.h);
    console.log('  colores usados: ' + usados.size + ' / ' + NOMBRES_PALETA.length + ' de la paleta');
    if (CON_VISTAS) {
        console.log('  vistas previas en .tmp-preview/');
    }
}

main();
