/**
 * GENERADOR DEL ARTE ORIGINAL DE WUKONG (todo el pixel art es nuevo, hecho aquí por código).
 *
 *     node tools/generar-arte-wukong.mjs            # dibuja las hojas y escribe el manifiesto
 *     node tools/generar-arte-wukong.mjs --vistas   # además deja vistas previas en .tmp-preview/
 *
 * Escribe:
 *   data/arte-hd/suelos.png            384x192  (6x3 celdas de 64x64): agua animada, arenas, pastos,
 *                                                pasto florido, camino de tierra y losa de templo.
 *   data/arte-hd/objetos.png           512x256  (4x2 celdas de 128x128): 7 objetos de isla.
 *   data/arte-hd/inventario.png        128x128  (2x2 celdas de 64x64): mochila, melocotón, plátano, jade.
 *   data/arte-hd/personajes/wukong.png 384x512  (3 fotogramas x 4 direcciones de 128x128).
 *   data/arte-hd/manifiesto.json       qué hay en cada celda y a qué id del juego corresponde.
 *   client/jetyum/assets/favicon.png   64x64    emblema redondo con la cara de Wukong.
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
import { hojaWukong } from './arte-wukong/wukong.mjs';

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
// 3) Inventario (celdas de 64x64; hoja de 2x2 = 128x128)
// ---------------------------------------------------------------------------

const CELDA_INV = 64;

function construirInventario() {
    const hoja = new Lienzo(2 * CELDA_INV, 2 * CELDA_INV);
    const piezas = [];
    const anotar = (clave, fila, col, articulo, flags, xml) => {
        const def = INVENTARIO[clave];
        const img = def.dibujo();
        hoja.poner(img, col * CELDA_INV, fila * CELDA_INV);
        piezas.push({ id: def.id, nombre: def.nombre, articulo, celdas: [[fila, col]], flags, xml });
    };
    anotar('mochila', 0, 0, 'a',
        { pickupable: true, container: true },
        { weight: 1800, slotType: 'backpack', isContainer: 1, containerSize: 100, pickupable: 1 });
    anotar('melocoton', 0, 1, 'a',
        { pickupable: true, stackable: true },
        { weight: 100, pickupable: 1, stackable: 1 });
    anotar('platano', 1, 0, 'a',
        { pickupable: true, stackable: true },
        { weight: 100, pickupable: 1, stackable: 1 });
    anotar('monedaJade', 1, 1, 'a',
        { pickupable: true, stackable: true },
        { weight: 10, pickupable: 1, stackable: 1 });
    return { hoja, piezas };
}

// ---------------------------------------------------------------------------
// 4) Manifiesto
// ---------------------------------------------------------------------------

function construirManifiesto(suelos, objetos, inventario) {
    return {
        _comment: [
            'EL ARTE HD ORIGINAL DE WUKONG: qué hay en cada celda de cada hoja de data/arte-hd/ y a qué cosa del juego corresponde.',
            'Todo el arte es original y se genera con código propio: `node tools/generar-arte-wukong.mjs` (ver tools/arte-wukong/).',
            'No se copia ni se amplía ninguna imagen de fuera. Después, `node tools/arte-hd.mjs importar` lo mete en el cliente y en items.xml.',
            'Cada pieza nueva lleva `id`, `nombre`, `articulo` (artículo para items.xml), `celdas` ([fila, col] dentro de su hoja),',
            '`flags` (las del cliente, things.json) y `xml` (atributos de items.xml). `como: "fotogramas"` = animación en bucle;',
            'sin `como` = variantes (2 -> 2x1, 4 -> 2x2 patrones). Todas las celdas miden 64x64 (suelos e inventario) o 128x128 (objetos y personajes).'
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
        personajes: [
            { archivo: 'personajes/wukong.png', aspecto: 500, nuevo: true, flags: { nameLift: 24 } }
        ]
    };
}

// ---------------------------------------------------------------------------
// Vistas previas (solo con --vistas; van a .tmp-preview/, ignorada por git)
// ---------------------------------------------------------------------------

function vistasPrevias(suelos, objetos, inventario, wukong, fav) {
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

    // Inventario + favicono sobre tablero.
    {
        const out = Lienzo.tablero(6 * 64, 72, 'piedra3', 'piedra4', 8);
        for (let k = 0; k < 4; k++) {
            const def = inventario.piezas[k];
            const [fila, col] = def.celdas[0];
            out.poner(inventario.hoja.recortar(col * 64, fila * 64, 64, 64), k * 64, 4);
        }
        out.poner(fav, 4 * 64, 4);
        guardar(out, 'vista-inventario.png', 4);
    }

    // Personaje: hoja completa sobre pasto y una escena de isla con Wukong en su casilla.
    {
        const out = new Lienzo(384, 512);
        const g = [SUELOS.pasto(0), SUELOS.pasto(1)];
        for (let y = 0; y < 512; y += 64) for (let x = 0; x < 384; x += 64) out.poner(g[((x / 64) + (y / 64)) % 2], x, y);
        out.poner(wukong.hoja, 0, 0);
        guardar(out, 'vista-personaje.png', 2);

        // Escena de prueba (9x7 casillas).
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
        const ordenProps = [
            ['palma', 5, 4], ['bananero', 7, 2], ['arbusto', 4, 3], ['roca', 4, 5],
            ['floresSilvestres', 6, 5], ['pilar', 7, 6], ['cartel', 2, 4]
        ];
        // Los objetos se colocan según su fila del mapa (los de más abajo tapan a los de arriba).
        const colocados = ordenProps.map(([clave, tx, ty]) => {
            const idx = nombres.indexOf(clave);
            const def = objetos.piezas[idx];
            return { img: objetos.hoja.recortar(def.celdas[0][1] * 128, def.celdas[0][0] * 128, 128, 128), x: tx * 64 - 64, y: ty * 64 - 64, ty };
        }).sort((a, b) => a.ty - b.ty);
        // Wukong de pie en (4, 2) mirando al sur: lo que queda por encima va detrás y lo demás delante.
        const wukCell = wukong.hoja.recortar(0, 2 * 128, 128, 128);
        for (const p of colocados) {
            if (p.ty < 2 || (p.ty === 2 && p.x < 4 * 64 - 40)) escena.poner(p.img, p.x, p.y);
        }
        escena.poner(wukCell, 4 * 64 - 64, 2 * 64 - 64);
        for (const p of colocados) {
            if (p.ty > 2 || (p.ty === 2 && p.x >= 4 * 64 - 40)) escena.poner(p.img, p.x, p.y);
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
    const wukong = hojaWukong();
    const fav = favicon();
    const manifiesto = construirManifiesto(suelos, objetos, inventario);

    // Comprobaciones de la paleta y de las cajas antes de escribir nada.
    const usados = new Set();
    for (const l of [suelos.hoja, objetos.hoja, inventario.hoja, wukong.hoja, fav]) {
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

    // Escritura de las hojas.
    fs.mkdirSync(DIR_ARTE, { recursive: true });
    suelos.hoja.guardar(path.join(DIR_ARTE, 'suelos.png'));
    objetos.hoja.guardar(path.join(DIR_ARTE, 'objetos.png'));
    inventario.hoja.guardar(path.join(DIR_ARTE, 'inventario.png'));
    wukong.hoja.guardar(path.join(DIR_ARTE, 'personajes', 'wukong.png'));
    fs.writeFileSync(path.join(DIR_ARTE, 'manifiesto.json'), JSON.stringify(manifiesto, null, 2) + '\n');
    fs.mkdirSync(ASSETS, { recursive: true });
    fav.guardar(path.join(ASSETS, 'favicon.png'));

    if (CON_VISTAS) {
        vistasPrevias(suelos, objetos, inventario, wukong, fav);
    }

    console.log('arte original de Wukong generado en ' + (Date.now() - t0) + ' ms');
    console.log('  data/arte-hd/suelos.png            ' + suelos.hoja.w + 'x' + suelos.hoja.h + '  (' + suelos.piezas.length + ' suelos)');
    console.log('  data/arte-hd/objetos.png           ' + objetos.hoja.w + 'x' + objetos.hoja.h + '  (' + objetos.piezas.length + ' objetos)');
    console.log('  data/arte-hd/inventario.png        ' + inventario.hoja.w + 'x' + inventario.hoja.h + '  (' + inventario.piezas.length + ' iconos)');
    console.log('  data/arte-hd/personajes/wukong.png ' + wukong.hoja.w + 'x' + wukong.hoja.h + '  (3 fotogramas x 4 direcciones)');
    console.log('  data/arte-hd/manifiesto.json');
    console.log('  client/jetyum/assets/favicon.png   ' + fav.w + 'x' + fav.h);
    console.log('  colores usados: ' + usados.size + ' / ' + NOMBRES_PALETA.length + ' de la paleta');
    if (CON_VISTAS) {
        console.log('  vistas previas en .tmp-preview/');
    }
}

main();
