/**
 * GENERADOR DEL ARTE ORIGINAL DE WUKONG (todo el pixel art es nuevo, hecho aquí por código).
 *
 *     node tools/generar-arte-wukong.mjs            # dibuja las hojas y escribe el manifiesto
 *     node tools/generar-arte-wukong.mjs --vistas   # además deja vistas previas en .tmp-preview/
 *
 * Escribe:
 *   data/arte-hd/suelos.png              384x192  (6x3 celdas de 64x64): suelos de la isla.
 *   data/arte-hd/objetos.png             512x256  (4x2 celdas de 128x128): 7 objetos de isla.
 *   data/arte-hd/inventario.png          256x256  (4x4 celdas de 64x64): 4 iconos base + 9 de equipo.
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
// 1) Suelos (celdas de 64x64; hoja de 6x3 = 384x192)
// ---------------------------------------------------------------------------

const CELDA_SUELO = 64;
const COLS_SUELO = 6;
const FILAS_SUELO = 3;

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

    return {
        hoja,
        piezas,
        celdas: {
            agua: agua.map((_, f) => [0, f]),
            arena: [[1, 0], [1, 1], [2, 0], [2, 1]],
            pasto: [[1, 2], [1, 3], [2, 2], [2, 3]],
            florido: [[0, 4], [0, 5]],
            camino: [[2, 4], [2, 5]],
            losa: [[1, 4], [1, 5]]
        }
    };
}

// ---------------------------------------------------------------------------
// 2) Objetos (celdas de 128x128; hoja de 4x2 = 512x256)
// ---------------------------------------------------------------------------

const CELDA_OBJ = 128;
const COLS_OBJ = 4;
const FILAS_OBJ = 2;

function construirObjetos() {
    const hoja = new Lienzo(COLS_OBJ * CELDA_OBJ, FILAS_OBJ * CELDA_OBJ);
    const piezas = [];
    const anotar = (id, nombre, articulo, fila, col, img, flags, xml) => {
        hoja.poner(img, col * CELDA_OBJ, fila * CELDA_OBJ);
        piezas.push({ id, nombre, articulo, celdas: [[fila, col]], flags, xml });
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
        { ...bloquea, minimap: 29 }, { blocksSolid: 1, blocksProjectile: 1 });
    return { hoja, piezas, celdas: piezas.map((p) => p.celdas[0]) };
}

// ---------------------------------------------------------------------------
// 3) Inventario (celdas de 64x64; hoja de 4x4 = 256x256)
// ---------------------------------------------------------------------------

const CELDA_INV = 64;
const COLS_INV = 4;
const FILAS_INV = 4;

function construirInventario() {
    const hoja = new Lienzo(COLS_INV * CELDA_INV, FILAS_INV * CELDA_INV);
    const piezas = [];
    const anotar = (def, fila, col, articulo, flags, xml) => {
        const img = def.dibujo();
        hoja.poner(img, col * CELDA_INV, fila * CELDA_INV);
        piezas.push({ id: def.id, nombre: def.nombre, articulo, celdas: [[fila, col]], flags, xml });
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
    // Fila 1: despojos y equipo de cabeza / cuerpo / piernas.
    anotar(EQUIPO.restos, 1, 0, '', {}, {});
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
    // Fila 3: munición.
    anotar(EQUIPO.guijarros, 3, 0, '',
        { pickupable: true, stackable: true },
        { weight: 10, attack: 3, pickupable: 1, stackable: 1, slotType: 'ammo' });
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

    // Suelos: cada pieza repetida 2x2 para ver que enlaza sin costuras.
    {
        const bloques = [];
        const cs = suelos.celdas;
        cs.agua.forEach(([f, c], k) => bloques.push([`agua${k}`, suelos.hoja.recortar(c * 64, f * 64, 64, 64)]));
        cs.arena.forEach(([f, c]) => bloques.push(['arena', suelos.hoja.recortar(c * 64, f * 64, 64, 64)]));
        cs.pasto.forEach(([f, c]) => bloques.push(['pasto', suelos.hoja.recortar(c * 64, f * 64, 64, 64)]));
        cs.florido.forEach(([f, c]) => bloques.push(['florido', suelos.hoja.recortar(c * 64, f * 64, 64, 64)]));
        cs.camino.forEach(([f, c]) => bloques.push(['camino', suelos.hoja.recortar(c * 64, f * 64, 64, 64)]));
        cs.losa.forEach(([f, c]) => bloques.push(['losa', suelos.hoja.recortar(c * 64, f * 64, 64, 64)]));
        const cols = 6, filas = Math.ceil(bloques.length / cols);
        const out = new Lienzo(cols * 132 + 4, filas * 132 + 4);
        out.rect(0, 0, out.w, out.h, 'tinta');
        bloques.forEach(([, img], k) => {
            const x = 4 + (k % cols) * 132, y = 4 + Math.floor(k / cols) * 132;
            for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) out.poner(img, x + tx * 64, y + ty * 64);
        });
        guardar(out, 'vista-suelos.png', 2);
    }

    // Objetos: cada uno en su celda de 128 sobre un suelo y con la casilla ancla marcada.
    {
        const fondos = [SUELOS.pasto(1), SUELOS.losaTemplo(0), SUELOS.camino(0)];
        const nombres = ['palma', 'bananero', 'arbusto', 'roca', 'floresSilvestres', 'pilar', 'cartel'];
        const out = new Lienzo(4 * 128, 2 * 128);
        nombres.forEach((n, k) => {
            const def = objetos.piezas[k];
            const [fila, col] = def.celdas[0];
            const img = objetos.hoja.recortar(col * 128, fila * 128, 128, 128);
            const x = (k % 4) * 128, y = Math.floor(k / 4) * 128;
            const fondo = nombres[k] === 'pilar' ? fondos[1] : nombres[k] === 'cartel' ? fondos[2] : fondos[0];
            for (let ty = 0; ty < 2; ty++) for (let tx = 0; tx < 2; tx++) out.poner(fondo, x + tx * 64, y + ty * 64);
            out.poner(img, x, y);
            for (const [mx, my] of [[64, 64], [127, 64], [64, 127], [127, 127]]) out.px(x + mx, y + my, 'rojo1');
        });
        guardar(out, 'vista-objetos.png', 2);
    }

    // Inventario completo (13 iconos + favicono) sobre tablero.
    {
        const out = Lienzo.tablero(5 * 64, 3 * 64, 'piedra3', 'piedra4', 8);
        inventario.piezas.forEach((def, k) => {
            const [fila, col] = def.celdas[0];
            out.poner(inventario.hoja.recortar(col * 64, fila * 64, 64, 64), (k % 5) * 64, Math.floor(k / 5) * 64);
        });
        out.poner(fav, 3 * 64, 2 * 64);
        guardar(out, 'vista-inventario.png', 3);
    }

    // Personajes: montaje con todas las hojas (4 direcciones en el fotograma 0) y patio de juego.
    {
        const cols = 4;
        const filas = personajes.length;
        const fondo = [SUELOS.pasto(0), SUELOS.pasto(1)];
        const out = new Lienzo(cols * 128, filas * 128);
        for (let y = 0; y < out.h; y += 64) for (let x = 0; x < out.w; x += 64) out.poner(fondo[((x / 64) + (y / 64)) % 2], x, y);
        personajes.forEach((p, r) => {
            for (let d = 0; d < 4; d++) out.poner(p.datos.hoja.recortar(0, d * 128, 128, 128), d * 128, r * 128);
        });
        guardar(out, 'vista-personajes.png', 1);

        // Escena de prueba (9x7 casillas) con suelos, props, Wukong y algunos habitantes.
        const CW = 9, CH = 7, Z = 2;
        const escena = new Lienzo(CW * 64, CH * 64);
        const cs = suelos.celdas;
        const suelo = (f, c) => suelos.hoja.recortar(c * 64, f * 64, 64, 64);
        const mapa = [
            'W W W S S G G G G',
            'W W S S F G G G G',
            'W S S F F G G G G',
            'S S F G G D G G G',
            'S F G G G D D G G',
            'S G G G G D D F G',
            'G G G G G T T F G'
        ];
        const celdasSuelo = {
            W: [suelo(...cs.agua[0]), suelo(...cs.agua[1]), suelo(...cs.agua[2]), suelo(...cs.agua[3])],
            S: cs.arena.map((c) => suelo(...c)),
            G: cs.pasto.map((c) => suelo(...c)),
            F: cs.florido.map((c) => suelo(...c)),
            D: cs.camino.map((c) => suelo(...c)),
            T: cs.losa.map((c) => suelo(...c))
        };
        for (let y = 0; y < CH; y++) {
            const fila = mapa[y].split(' ').filter(Boolean);
            for (let x = 0; x < CW; x++) {
                const t = fila[x] || 'G';
                const lista = celdasSuelo[t];
                escena.poner(lista[(x * 3 + y * 5) % lista.length], x * 64, y * 64);
            }
        }
        const nombres = ['palma', 'bananero', 'arbusto', 'roca', 'floresSilvestres', 'pilar', 'cartel'];
        const actores = [];
        const prop = (clave, tx, ty) => {
            const def = objetos.piezas[nombres.indexOf(clave)];
            actores.push({ img: objetos.hoja.recortar(def.celdas[0][1] * 128, def.celdas[0][0] * 128, 128, 128), x: tx * 64 - 64, y: ty * 64 - 64, ty, orden: 0 });
        };
        const personaje = (clave, dir, frame, tx, ty) => {
            const p = personajes.find((q) => q.clave === clave);
            actores.push({ img: p.datos.hoja.recortar(frame * 128, dir * 128, 128, 128), x: tx * 64 - 64, y: ty * 64 - 64, ty, orden: 1 });
        };
        prop('palma', 5, 4);
        prop('bananero', 7, 2);
        prop('arbusto', 5, 3);
        prop('roca', 4, 5);
        prop('floresSilvestres', 6, 5);
        prop('pilar', 7, 6);
        prop('cartel', 2, 5);
        personaje('wukong', 2, 0, 4, 2);
        personaje('elder', 2, 0, 2, 3);
        personaje('village', 2, 0, 6, 1);
        personaje('scout', 1, 0, 3, 6);
        personaje('serpiente', 3, 0, 6, 4);
        personaje('cerdo', 2, 0, 3, 4);
        personaje('cangrejo', 2, 0, 8, 5);
        actores.sort((a, b) => (a.ty - b.ty) || (a.orden - b.orden));
        for (const a of actores) {
            escena.poner(a.img, a.x, a.y);
        }
        guardar(escena, 'vista-escena.png', Z);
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
