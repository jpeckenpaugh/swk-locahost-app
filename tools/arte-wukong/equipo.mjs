/**
 * ICONOS DEL EQUIPO Y DESPOJOS DE WUKONG (64x64, estilo pixel art a mano, fondo transparente).
 *
 *  40205 beast remains        — montón de huesos y hojas (marcador de cuerpo, no se coge)
 *  40301 golden fillet        — diadema dorada con voluta de nube y cuenta de jade
 *  40302 golden chain vest    — cota de escamas doradas sobre túnica roja
 *  40303 tiger-skin kilt      — falda de piel de tigre con rayas negras
 *  40304 cloud-walking boots  — botas oscuras con nubes blancas en la caña y la suela
 *  40305 jade prayer beads    — sarta de cuentas de jade con borla roja
 *  40306 ruyi staff           — bastón dorado con abrazaderas rojas en diagonal
 *  40307 magic gourd          — calabaza mágica verde con ribete dorado y cinta roja
 *  40308 river pebbles        — puñado de guijarros lisos gris azulados
 *
 * Paleta cerrada de 48 colores; el borde exterior se añade al final en tinta.
 */

import { Lienzo, rng, bezier } from './lienzo.mjs';

function contornear(arte, color = 'tinta') {
    const l = new Lienzo(arte.w, arte.h);
    l.poner(arte.contorno(color));
    l.poner(arte);
    return l;
}

function conCerco(destino, capa, color = 'tinta') {
    destino.poner(capa.contorno(color));
    destino.poner(capa);
}

function vol(capa, rampa, opciones = {}) {
    capa.volumen(rampa, { radio: opciones.radio || 4, dither: opciones.dither === undefined ? 0.3 : opciones.dither, sesgo: opciones.sesgo || 0 });
    return capa;
}

function nueva() {
    return new Lienzo(64, 64);
}

/** Trazo de discos a lo largo de una curva (máscara). */
function trazo(capa, pts, r0, r1, color = 'crema', pasos = 8) {
    const b = bezier(pts, 22 * pasos);
    for (let i = 0; i < b.length; i++) {
        const t = i / (b.length - 1);
        capa.disco(b[i][0], b[i][1], r0 + (r1 - r0) * t, color);
    }
}

/** Hueso con dos nudillos en cada extremo. */
function hueso(arte, x0, y0, x1, y1, grosor) {
    const c = nueva();
    const dx = x1 - x0, dy = y1 - y0;
    const largo = Math.hypot(dx, dy) || 1;
    const ux = dx / largo, uy = dy / largo;
    const px = -uy, py = ux;
    const r = grosor / 2;
    trazo(c, [[x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2], [x1, y1]], r, r, 'crema', 4);
    for (const [bx, by] of [[x0, y0], [x1, y1]]) {
        c.disco(bx + px * r * 0.78, by + py * r * 0.78, r * 0.82, 'crema');
        c.disco(bx - px * r * 0.78, by - py * r * 0.78, r * 0.82, 'crema');
    }
    vol(c, ['piedra2', 'piedra3', 'piedra3', 'piedra4', 'crema'], { radio: 3, dither: 0.25, sesgo: 0.06 });
    conCerco(arte, c, 'tinta');
}

/** Hoja de ejemplo para los despojos. */
function hojaSuelta(arte, x, y, ang, largo, ancho) {
    const rad = (ang * Math.PI) / 180;
    const dx = (Math.cos(rad) * largo) / 2, dy = (Math.sin(rad) * largo) / 2;
    const c = nueva();
    c.trazo([[x - dx, y - dy], [x + dx, y + dy]], 'crema', ancho);
    c.trazo([[x - dx * 0.7 + 0.8, y - dy * 0.7 + 0.9], [x + dx * 0.8 + 0.8, y + dy * 0.8 + 0.9]], 'crema', Math.max(1, ancho - 1.2));
    vol(c, ['hoja0', 'hoja1', 'hoja2', 'hoja3', 'hoja4'], { radio: 2.4, dither: 0.25, sesgo: 0.08 });
    c.linea(x - dx * 0.8, y - dy * 0.8, x + dx * 0.8, y + dy * 0.8, 'hoja1', 1);
    conCerco(arte, c, 'tinta');
}

// ---------------------------------------------------------------------------
// 40205 · RESTOS DE BESTIA
// ---------------------------------------------------------------------------

export function restosBestia() {
    const arte = nueva();
    const r = rng(40205);
    // Montoncito de tierra
    const tierra = nueva();
    tierra.elipse(32, 51, 19, 5.2, 'crema');
    tierra.disco(24, 49, 4.5, 'crema');
    tierra.disco(41, 48.6, 4, 'crema');
    vol(tierra, ['tierra0', 'tierra0', 'tierra1', 'tierra1', 'tierra2'], { radio: 4, dither: 0.45, sesgo: 0.05 });
    for (let i = 0; i < 16; i++) {
        const x = 14 + Math.floor(r() * 36), y = 46 + Math.floor(r() * 9);
        if (tierra.hay(x, y)) {
            tierra.px(x, y, r() > 0.5 ? 'tierra0' : 'arena1');
        }
    }
    arte.poner(tierra.contorno('tierra0'));
    arte.poner(tierra);
    // Hojas del suelo
    hojaSuelta(arte, 15, 47, 25, 9, 3.6);
    hojaSuelta(arte, 49, 44, 155, 8, 3.2);
    hojaSuelta(arte, 43, 54, -15, 7, 3);
    // Huesos cruzados
    hueso(arte, 15, 37, 27, 40, 3.6);
    hueso(arte, 20, 47, 44, 26, 4.8);
    hueso(arte, 20, 28, 45, 48, 4.6);
    // Huesecillo suelto y hoja encima
    const huesecillo = nueva();
    huesecillo.disco(48, 33, 2.6, 'crema');
    vol(huesecillo, ['piedra3', 'piedra4', 'crema', 'crema', 'crema'], { radio: 2, dither: 0.2 });
    conCerco(arte, huesecillo, 'tinta');
    hojaSuelta(arte, 25, 36, -35, 7, 3);
    hojaSuelta(arte, 41, 50, 35, 6, 2.6);
    // Brizna de hierba asomando
    for (const [x, y, col] of [[12, 40, 'hoja3'], [13, 39, 'hoja4'], [14, 38, 'hoja3'], [52, 50, 'hoja2'], [53, 49, 'hoja3'], [54, 48, 'hoja2']]) {
        arte.px(x, y, col);
    }
    return contornear(arte);
}

// ---------------------------------------------------------------------------
// 40301 · FILO DORADO (diadema con nube y jade)
// ---------------------------------------------------------------------------

export function filoDorado() {
    const arte = nueva();
    // Aro: elipse exterior e interior desplazada para que la banda delantera sea más ancha.
    const aro = nueva();
    aro.elipse(32, 32.5, 19.5, 12.2, 'crema');
    for (let y = 14; y <= 50; y++) {
        for (let x = 8; x <= 56; x++) {
            const nx = (x - 32) / 13.6, ny = (y - 30.2) / 5.0;
            if (nx * nx + ny * ny <= 1 && aro.hay(x, y)) {
                aro.borrar(x, y);
            }
        }
    }
    vol(aro, ['oro0', 'oro1', 'oro2', 'oro2', 'oro3'], { radio: 4.2, dither: 0.25, sesgo: 0.04 });
    // Grabado de la banda: puntos y rayitas
    for (const [x, y, col] of [[13, 32, 'oro0'], [16, 36, 'oro1'], [20, 39, 'oro0'], [44, 39, 'oro0'], [48, 36, 'oro1'], [51, 32, 'oro0'], [24, 26, 'oro3'], [40, 26, 'oro3'], [27, 22, 'oro2'], [37, 22, 'oro2']]) {
        if (aro.hay(x, y)) {
            aro.px(x, y, col);
        }
    }
    conCerco(arte, aro, 'tinta');

    // Volutas de nube a los lados del jade frontal
    for (const s of [-1, 1]) {
        const c = nueva();
        const cx = 32 + s * 10.4, cy = 37.2;
        const espiral = [];
        for (let k = 0; k < 26; k++) {
            const a = (k / 25) * Math.PI * 2.4;
            const rr = 0.4 + (k / 25) * 4.2;
            espiral.push([cx + s * (Math.cos(a) * rr * 0.9 + 1.2), cy + Math.sin(a) * rr * 0.8 - 0.6]);
        }
        for (let i = 0; i < espiral.length; i++) {
            const [x, y] = espiral[i];
            c.disco(x, y, 1.7, 'crema');
        }
        vol(c, ['oro0', 'oro1', 'oro2', 'oro2', 'oro3'], { radio: 2.6, dither: 0.22, sesgo: 0.08 });
        // brillo interior de la voluta
        for (let i = 6; i < espiral.length - 6; i += 3) {
            const [x, y] = espiral[i];
            if (c.hay(Math.round(x) - 1, Math.round(y) - 1)) {
                c.px(Math.round(x) - 1, Math.round(y) - 1, 'oro3');
            }
        }
        conCerco(arte, c, 'tinta');
    }

    // Engaste central con cuenta de jade
    const jade = nueva();
    jade.disco(32, 38.5, 5.4, 'crema');
    vol(jade, ['oro0', 'oro1', 'oro2', 'oro3', 'oro3'], { radio: 3, dither: 0.2, sesgo: 0.08 });
    jade.disco(32, 38.5, 3.6, 'hoja0');
    jade.disco(32, 38.4, 3.1, 'jade0');
    jade.disco(31.6, 38.0, 2.5, 'jade1');
    jade.px(30, 36, 'hoja4');
    jade.px(31, 36, 'crema');
    jade.px(30, 37, 'hoja4');
    jade.px(34, 41, 'hoja0');
    jade.px(33, 41, 'jade0');
    conCerco(arte, jade, 'tinta');

    // Pequeño destello en el aro
    for (const [x, y, col] of [[15, 28, 'crema'], [16, 28, 'crema'], [15, 29, 'crema']]) {
        arte.px(x, y, col);
    }
    return contornear(arte);
}

// ---------------------------------------------------------------------------
// 40302 · COTA DE ESCAMAS DORADA
// ---------------------------------------------------------------------------

export function cotaDorada() {
    const arte = nueva();
    const cuerpo = nueva();
    cuerpo.poligono([
        [20, 13], [27, 11.5], [32, 17.5], [37, 11.5], [44, 13], [49, 18], [47, 24], [43, 24.5],
        [46, 36], [48, 46], [44, 48], [40, 45], [36, 49], [32, 46], [28, 49], [24, 45],
        [20, 48], [16, 46], [18, 36], [21, 24.5], [17, 24], [15, 18]
    ], 'crema');
    vol(cuerpo, ['rojo0', 'rojo0', 'rojo1', 'rojo1', 'rojo2'], { radio: 8, dither: 0.35, sesgo: 0.04 });

    // Escamas doradas en filas (tejas de arriba abajo)
    const escama = (cx, cy, r, luz) => {
        for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) {
            for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) {
                const x = Math.round(cx + dx), y = Math.round(cy + dy);
                if (!cuerpo.hay(x, y)) {
                    continue;
                }
                const d = Math.hypot(dx, dy + 1.2);
                if (d <= r) {
                    let col;
                    if (d > r - 1.0) {
                        col = dy > 0.4 ? 'oro0' : 'oro1';
                    } else if (dy <= -r * 0.25) {
                        col = luz ? 'oro3' : 'oro2';
                    } else if (dy >= r * 0.3) {
                        col = 'oro1';
                    } else {
                        col = luz ? 'oro2' : 'oro2';
                    }
                    if (dx <= -r * 0.45 && dy <= 0.4 && d < r - 1.0) {
                        col = 'oro3';
                    }
                    cuerpo.px(x, y, col);
                }
            }
        }
    };
    const filas = [
        { y: 22.5, xs: [20.5, 27, 33.5, 40, 45.5], r: 3.7 },
        { y: 28.5, xs: [18.5, 25, 31.5, 38, 44.5], r: 3.8 },
        { y: 34.5, xs: [17.5, 24, 30.5, 37.5, 44.5], r: 3.9 },
        { y: 40.5, xs: [17.5, 24.5, 31.5, 38.5, 45.5], r: 4.0 },
        { y: 46, xs: [19, 26, 32.5, 39, 45.5], r: 3.6 }
    ];
    for (const f of filas) {
        f.xs.forEach((x, i) => escama(x, f.y, f.r, (i + Math.round(f.y)) % 2 === 0));
    }
    // Ribete del escote y sisa (oro claro)
    for (const [x, y, col] of [[26.5, 12.5, 'oro3'], [27.6, 15, 'oro2'], [29, 17.6, 'oro3'], [32, 19.5, 'oro3'], [35, 17.6, 'oro3'], [36.4, 15, 'oro2'], [37.5, 12.5, 'oro3'],
        [19.4, 13.4, 'oro3'], [45, 13.4, 'oro3'], [16.2, 18, 'oro2'], [48.4, 18, 'oro2'],
        [21, 24.2, 'oro3'], [43.6, 24.4, 'oro3'], [17, 24.2, 'oro0'], [47.4, 24.2, 'oro0']]) {
        if (cuerpo.hay(Math.round(x), Math.round(y))) {
            cuerpo.px(Math.round(x), Math.round(y), col);
        }
    }
    // Sombra del cuello
    cuerpo.px(32, 18, 'rojo0');
    cuerpo.px(31, 17, 'rojo0');
    cuerpo.px(33, 17, 'rojo0');
    conCerco(arte, cuerpo, 'tinta');
    return contornear(arte);
}

// ---------------------------------------------------------------------------
// 40303 · FALDA DE PIEL DE TIGRE
// ---------------------------------------------------------------------------

export function faldaTigre() {
    const arte = nueva();
    // Cola de tigre asomando por detrás a la derecha
    const cola = nueva();
    trazo(cola, [[44, 26], [52, 30], [54, 38], [49, 43]], 3.2, 2.0, 'crema', 3);
    vol(cola, ['rojo0', 'rojo1', 'rojo2', 'oro2', 'oro3'], { radio: 2.6, dither: 0.3, sesgo: 0.06 });
    // rayas de la cola
    for (const [x, y] of [[48, 28], [52, 31], [54, 35], [52, 39], [49, 42]]) {
        for (let k = -1; k <= 1; k++) {
            if (cola.hay(x + k, y)) {
                cola.px(x + k, y, (k === 0 && y < 38) ? 'tinta' : 'tierra0');
            }
        }
    }
    conCerco(arte, cola, 'tinta');

    // Falda
    const falda = nueva();
    falda.poligono([
        [23, 19], [41, 19], [45, 31], [49, 43], [46, 49], [42, 45], [39, 50], [35, 46],
        [32, 50], [28, 46], [24, 50], [20, 45], [16, 49], [14, 43], [18, 31]
    ], 'crema');
    vol(falda, ['rojo0', 'rojo1', 'rojo2', 'oro2', 'oro2'], { radio: 8, dither: 0.35, sesgo: 0.06 });
    // Brillo cálido en la parte alta izquierda
    for (let y = 20; y <= 34; y++) {
        for (let x = 17; x <= 40; x++) {
            if (falda.hay(x, y) && ((x + y) % 3 === 0) && x < 30) {
                const c = falda.colorEn(x, y);
                if (c && c[0] > 220 && c[1] > 70 && c[1] < 150) {
                    falda.px(x, y, 'oro3');
                }
            }
        }
    }
    // Rayas negras de tigre (cuñas que van de la cintura al bajo)
    const rayas = [
        { pts: [[24, 20.5], [22.5, 28], [20.5, 36], [19, 45]], r: 2.2, fina: true },
        { pts: [[29, 20.5], [28.5, 28], [27, 36], [25, 46]], r: 2.4 },
        { pts: [[34.5, 20.5], [35.5, 27], [36.5, 35], [35, 45]], r: 2.3 },
        { pts: [[40, 20.5], [42.5, 27], [45, 35], [46.5, 44]], r: 2.3, fina: true }
    ];
    for (const raya of rayas) {
        const capa = nueva();
        const b = bezier(raya.pts, 36);
        for (let i = 0; i < b.length; i++) {
            const t = i / (b.length - 1);
            const r = raya.r * (1 - t * 0.45);
            // borde tierra0
            capa.disco(b[i][0] + 0.8, b[i][1], r, 'crema');
        }
        for (let y = 0; y < 64; y++) {
            for (let x = 0; x < 64; x++) {
                if (capa.hay(x, y) && falda.hay(x, y)) {
                    const c = capa.colorEn(x, y);
                    // pintar según distancia aproximada al eje: usamos el patrón de dos capas
                    falda.px(x, y, 'tierra0');
                    void c;
                }
            }
        }
        // núcleo negro más estrecho
        for (let i = 0; i < b.length; i++) {
            const t = i / (b.length - 1);
            const r = Math.max(0.8, raya.r * (1 - t * 0.5) - 1.0);
            const disco = nueva();
            disco.disco(b[i][0] + 0.2, b[i][1], r, 'crema');
            for (let y = Math.max(0, Math.floor(b[i][1] - r - 1)); y <= Math.min(63, Math.ceil(b[i][1] + r + 1)); y++) {
                for (let x = Math.max(0, Math.floor(b[i][0] - r - 2)); x <= Math.min(63, Math.ceil(b[i][0] + r + 2)); x++) {
                    if (disco.hay(x, y) && falda.hay(x, y)) {
                        falda.px(x, y, 'tinta');
                    }
                }
            }
            if (i % 5 === 0) {
                const px = Math.round(b[i][0] - r - 0.4), py = Math.round(b[i][1] - 0.4);
                if (falda.hay(px, py)) {
                    falda.px(px, py, 'tierra0');
                }
            }
        }
    }
    conCerco(arte, falda, 'tinta');

    // Cinturón de cuerda con hebilla dorada
    const cinto = nueva();
    cinto.rectRedondo(22, 12.5, 20, 7, 2.6, 'crema');
    vol(cinto, ['tierra0', 'tierra1', 'tierra1', 'tierra2', 'arena1'], { radio: 3, dither: 0.25, sesgo: 0.05 });
    for (let x = 24; x <= 41; x += 3) {
        cinto.px(x, 15, 'arena1');
        cinto.px(x + 1, 17, 'tierra0');
    }
    cinto.rect(29, 13.5, 6, 5, 'oro1');
    cinto.rect(29, 13.5, 5, 1, 'oro3');
    cinto.rect(29, 13.5, 1, 4, 'oro2');
    cinto.rect(34, 14.5, 1, 4, 'oro0');
    cinto.rect(29, 18, 5, 1, 'oro0');
    cinto.rect(31, 15, 2, 2, 'oro3');
    conCerco(arte, cinto, 'tinta');
    return contornear(arte);
}

// ---------------------------------------------------------------------------
// 40304 · BOTAS DE ANDAR SOBRE NUBES
// ---------------------------------------------------------------------------

/** Nube blanca esponjosa con voluta. */
function nube(arte, cx, cy, rx, ry, opciones = {}) {
    const c = nueva();
    c.elipse(cx, cy, rx, ry, 'crema');
    const n = opciones.puffs || 3;
    for (let i = 0; i < n; i++) {
        const t = n === 1 ? 0.5 : i / (n - 1);
        c.disco(cx - rx + t * rx * 2, cy - ry * 0.25 + Math.sin(t * Math.PI) * -ry * 0.45, ry * 0.95, 'crema');
    }
    c.disco(cx + rx * 0.5, cy + ry * 0.1, ry * 0.8, 'crema');
    vol(c, ['piedra2', 'piedra3', 'piedra3', 'piedra4', 'crema'], { radio: Math.max(2.4, ry * 0.8), dither: 0.25, sesgo: 0.08 });
    // voluta gris azulada
    const giro = opciones.giro || 1;
    for (let k = 0; k < 16; k++) {
        const a = (k / 15) * Math.PI * 2.1 * giro;
        const rr = 0.5 + (k / 15) * (ry * 0.62);
        const x = Math.round(cx + Math.cos(a) * rr), y = Math.round(cy + Math.sin(a) * rr * 0.8);
        if (c.hay(x, y)) {
            c.px(x, y, k > 8 ? 'piedra4' : 'piedra3');
        }
    }
    conCerco(arte, c, 'tinta');
}

function botaNube(arte, bx, dir) {
    // Nube suela (detrás del pie)
    nube(arte, bx + dir * 2, 48.5, 11, 4.6, { puffs: 3, giro: dir });
    // Bota oscura
    const b = nueva();
    b.rectRedondo(bx - 6.2, 20, 12.4, 19, 3.4, 'crema');
    b.elipse(bx + dir * 2.6, 40.5, 8.8, 6.2, 'crema');
    b.disco(bx, 36, 6.6, 'crema');
    vol(b, ['tinta', 'tinta', 'pelo0', 'tierra0', 'tierra1'], { radio: 5.2, dither: 0.3, sesgo: 0.06 });
    // caña con vuelta de cuero
    for (let x = Math.round(bx - 6); x <= Math.round(bx + 6); x++) {
        for (const y of [22, 23]) {
            if (b.hay(x, y)) {
                b.px(x, y, y === 22 ? 'tierra1' : 'tierra0');
            }
        }
    }
    // brillo de la puntera
    for (let x = Math.round(bx + dir * 2.6 - 5); x <= Math.round(bx + dir * 2.6 + 5); x++) {
        for (let y = 35; y <= 40; y++) {
            if (b.hay(x, y) && !b.hay(x, y - 1)) {
                if ((dir > 0 && x < bx + 5) || (dir < 0 && x > bx - 5)) {
                    b.px(x, y, 'tierra2');
                    b.px(x, y + 1, 'tierra1');
                }
                break;
            }
        }
    }
    // correa roja con hebilla dorada
    for (let y = 29; y <= 31; y++) {
        let minX = 99, maxX = -99;
        for (let x = Math.round(bx - 8); x <= Math.round(bx + 8); x++) {
            if (b.hay(x, y)) {
                minX = Math.min(minX, x);
                maxX = Math.max(maxX, x);
            }
        }
        for (let x = minX; x <= maxX; x++) {
            if (b.hay(x, y)) {
                b.px(x, y, y === 29 ? 'rojo2' : y === 31 ? 'rojo0' : 'rojo1');
            }
        }
    }
    b.rect(Math.round(bx) - 1, 28, 3, 4, 'oro2');
    b.px(Math.round(bx) - 1, 28, 'oro3');
    b.px(Math.round(bx) + 1, 31, 'oro0');
    conCerco(arte, b, 'tinta');
    // Nube de la caña (encima de la bota)
    nube(arte, bx - 3.4, 19, 4.6, 3.6, { puffs: 2, giro: -dir });
    nube(arte, bx + 3.6, 18.2, 4.8, 3.7, { puffs: 2, giro: dir });
    nube(arte, bx, 15.4, 3.8, 3.2, { puffs: 1, giro: dir });
}

export function botasNube() {
    const arte = nueva();
    botaNube(arte, 21.5, -1);
    botaNube(arte, 42.5, 1);
    // destellos
    for (const [x, y, col] of [[11, 46, 'crema'], [53, 46, 'crema'], [32, 24, 'piedra4']]) {
        arte.px(x, y, col);
    }
    return contornear(arte);
}

// ---------------------------------------------------------------------------
// 40305 · CUENTAS DE ORACIÓN DE JADE
// ---------------------------------------------------------------------------

export function cuentasJade() {
    const arte = nueva();
    const cx = 32, cy = 25.5, rx = 14.6, ry = 13.2;
    // cordón
    for (let a = 0; a < 360; a += 2) {
        const ang = (a * Math.PI) / 180;
        arte.px(Math.round(cx + Math.cos(ang) * rx), Math.round(cy + Math.sin(ang) * ry), 'tierra1');
    }
    const beads = [];
    const n = 13;
    for (let i = 0; i < n; i++) {
        const ang = (-90 + (i / n) * 360) * Math.PI / 180;
        if (i === 0 || i === n - 1) {
            continue;
        }
        // saltamos la cuenta inferior (i = 6.5 -> usamos un hueco abajo para el nudo)
        const deg = -90 + (i / n) * 360;
        if (deg > 72 && deg < 108) {
            continue;
        }
        beads.push([cx + Math.cos(ang) * rx, cy + Math.sin(ang) * ry]);
    }
    // Cuentas de jade
    for (const [x, y] of beads) {
        const b = nueva();
        b.disco(x, y, 3.5, 'crema');
        vol(b, ['hoja0', 'hoja0', 'jade0', 'jade1', 'hoja4'], { radio: 2.6, dither: 0.25, sesgo: 0.08 });
        b.px(Math.round(x - 1.2), Math.round(y - 1.4), 'crema');
        b.px(Math.round(x - 1.8), Math.round(y - 0.6), 'hoja4');
        b.px(Math.round(x + 1.2), Math.round(y + 1.2), 'hoja0');
        conCerco(arte, b, 'tinta');
    }
    // Cuenta maestra (guru) abajo, más grande, y borla roja
    const guru = nueva();
    guru.disco(32, 40.8, 4.9, 'crema');
    vol(guru, ['hoja0', 'hoja0', 'jade0', 'jade1', 'hoja4'], { radio: 3.4, dither: 0.25, sesgo: 0.08 });
    guru.px(30, 39, 'crema');
    guru.px(29, 40, 'hoja4');
    guru.px(34, 43, 'hoja0');
    conCerco(arte, guru, 'tinta');
    // Capuchón dorado
    const cap = nueva();
    cap.rectRedondo(29.4, 44.6, 5.4, 3.4, 1.2, 'crema');
    vol(cap, ['oro0', 'oro1', 'oro2', 'oro2', 'oro3'], { radio: 2, dither: 0.2 });
    conCerco(arte, cap, 'tinta');
    // Borla: hilos rojos
    const borla = nueva();
    for (const [dx, largo] of [[-3.2, 9.5], [-1.6, 11.5], [0, 12.5], [1.6, 11.5], [3.2, 9.5]]) {
        for (let k = 0; k <= largo; k++) {
            const x = 31.8 + dx * (0.45 + k / largo * 0.75);
            const y = 47.6 + k;
            borla.disco(x, y, k < 2 ? 1.5 : 1.0, 'crema');
        }
    }
    vol(borla, ['rojo0', 'rojo0', 'rojo1', 'rojo1', 'rojo2'], { radio: 2.2, dither: 0.2, sesgo: 0.05 });
    // hebras más oscuras
    for (const dx of [-2.4, -0.2, 2.0]) {
        for (let k = 2; k < 11; k++) {
            const x = Math.round(31.8 + dx * (0.45 + k / 12 * 0.75));
            const y = Math.round(47.6 + k);
            if (borla.hay(x, y) && (k % 2 === 0)) {
                borla.px(x, y, 'rojo0');
            }
        }
    }
    conCerco(arte, borla, 'tinta');
    // nudo rojo sobre el capuchón
    const nudo = nueva();
    nudo.disco(32, 47.2, 2.4, 'crema');
    vol(nudo, ['rojo0', 'rojo0', 'rojo1', 'rojo1', 'rojo2'], { radio: 1.8, dither: 0.2 });
    conCerco(arte, nudo, 'tinta');
    return contornear(arte);
}

// ---------------------------------------------------------------------------
// 40306 · BASTÓN RUYI
// ---------------------------------------------------------------------------

export function bastonRuyi() {
    const arte = nueva();
    const A = [12, 52], B = [52, 12];
    const dx = B[0] - A[0], dy = B[1] - A[1];
    const len = Math.hypot(dx, dy);
    const ux = dx / len, uy = dy / len;
    const px = -uy, py = ux;
    const P = (t, off = 0) => [A[0] + dx * t + px * off, A[1] + dy * t + py * off];

    // Fuste dorado
    const fuste = nueva();
    trazo(fuste, [[A[0], A[1]], [32, 32], [B[0], B[1]]], 2.9, 2.9, 'crema', 4);
    fuste.disco(A[0], A[1], 4.0, 'crema');
    fuste.disco(B[0], B[1], 4.0, 'crema');
    vol(fuste, ['oro0', 'oro1', 'oro2', 'oro2', 'oro3'], { radio: 3.6, dither: 0.2, sesgo: 0.05 });
    // luz longitudinal en el lado alto-izquierdo del fuste
    for (let k = 5; k < len - 5; k++) {
        const t = k / len;
        const [x, y] = P(t, -1.4);
        const xi = Math.round(x), yi = Math.round(y);
        if (fuste.hay(xi, yi)) {
            fuste.px(xi, yi, 'oro3');
        }
        const [x2, y2] = P(t, 1.9);
        const xj = Math.round(x2), yj = Math.round(y2);
        if (fuste.hay(xj, yj) && k % 3 !== 0) {
            fuste.px(xj, yj, 'oro1');
        }
    }
    // Abrazaderas rojas con filetes dorados
    for (const [t0, t1] of [[0.13, 0.215], [0.785, 0.87]]) {
        const banda = nueva();
        for (let t = t0; t <= t1; t += 0.008) {
            const [x, y] = P(t);
            banda.disco(x, y, 3.5, 'crema');
        }
        vol(banda, ['rojo0', 'rojo0', 'rojo1', 'rojo1', 'rojo2'], { radio: 3.4, dither: 0.22, sesgo: 0.05 });
        for (let y = 0; y < 64; y++) {
            for (let x = 0; x < 64; x++) {
                if (banda.hay(x, y) && (Math.round(x + y) % 4 === 0) && x + y < 64) {
                    banda.px(x, y, 'rojo2');
                }
            }
        }
        // se pinta la banda sobre el fuste respetando su silueta
        for (let y = 0; y < 64; y++) {
            for (let x = 0; x < 64; x++) {
                if (banda.hay(x, y) && fuste.hay(x, y)) {
                    const c = banda.colorEn(x, y);
                    fuste.px(x, y, c ? [c[0], c[1], c[2]] : 'rojo1');
                }
            }
        }
        // filetes claros a ambos lados
        for (const tt of [t0 - 0.022, t1 + 0.022]) {
            for (let k = -3; k <= 3; k++) {
                const [x, y] = P(tt, k * 0.9);
                const xi = Math.round(x), yi = Math.round(y);
                if (fuste.hay(xi, yi)) {
                    fuste.px(xi, yi, k <= 0 ? 'oro3' : 'oro1');
                }
            }
        }
    }
    // Volutas en los remates
    for (const [cx, cy, s] of [[A[0], A[1], 1], [B[0], B[1], -1]]) {
        for (let k = 0; k < 9; k++) {
            const ang = (k / 8) * Math.PI * 2.2 * s;
            const rr = 0.6 + (k / 8) * 2.2;
            const x = Math.round(cx + Math.cos(ang) * rr - s * 0.4), y = Math.round(cy + Math.sin(ang) * rr - 0.4);
            if (fuste.hay(x, y)) {
                fuste.px(x, y, k > 4 ? 'oro1' : 'oro3');
            }
        }
    }
    conCerco(arte, fuste, 'tinta');
    // Destellos
    for (const [x, y, col] of [[44, 18, 'crema'], [45, 19, 'crema'], [44, 20, 'crema'], [45, 18, 'oro3'], [19, 43, 'crema'], [20, 44, 'oro3']]) {
        arte.px(x, y, col);
    }
    return contornear(arte);
}

// ---------------------------------------------------------------------------
// 40307 · CALABAZA MÁGICA
// ---------------------------------------------------------------------------

export function calabazaMagica() {
    const arte = nueva();
    const verde = ['hoja0', 'hoja0', 'jade0', 'jade1', 'hoja4', 'crema'];
    // Cinta roja ondeando a la derecha (detrás)
    const cinta = nueva();
    trazo(cinta, [[39, 32], [46, 33], [51, 39], [50, 46], [47, 50]], 2.4, 1.4, 'crema', 5);
    trazo(cinta, [[40, 32], [46, 36], [48, 42], [45, 47]], 2.0, 1.1, 'crema', 5);
    vol(cinta, ['rojo0', 'rojo0', 'rojo1', 'rojo1', 'rojo2'], { radio: 2.2, dither: 0.2, sesgo: 0.05 });
    conCerco(arte, cinta, 'tinta');
    // Calabaza: bombilla inferior
    const abajo = nueva();
    abajo.elipse(32, 41.5, 13.6, 12.2, 'crema');
    vol(abajo, verde, { radio: 10, dither: 0.35, sesgo: 0.03 });
    // galladuras (surcos)
    for (const s of [-1, 1]) {
        for (let k = 0; k <= 10; k++) {
            const y = 33 + k * 1.55;
            const x = Math.round(32 + s * (4.6 + Math.sin(k / 10 * Math.PI) * 4.2));
            if (abajo.hay(x, y)) {
                abajo.px(x, y, 'hoja0');
                if (abajo.hay(x + s, y)) {
                    abajo.px(x + s, y, 'hoja1');
                }
            }
        }
    }
    // brillo
    abajo.elipse(25.6, 34.4, 2.2, 3.4, 'hoja4');
    abajo.px(24, 33, 'crema');
    abajo.px(25, 32, 'crema');
    abajo.px(24, 34, 'crema');
    conCerco(arte, abajo, 'tinta');
    // Bombilla superior más pequeña
    const arriba = nueva();
    arriba.elipse(32, 23.6, 9.4, 8.8, 'crema');
    vol(arriba, verde, { radio: 7, dither: 0.35, sesgo: 0.03 });
    for (const s of [-1, 1]) {
        for (let k = 0; k <= 7; k++) {
            const y = 17 + k * 1.8;
            const x = Math.round(32 + s * (3.1 + Math.sin(k / 7 * Math.PI) * 2.6));
            if (arriba.hay(x, y)) {
                arriba.px(x, y, 'hoja0');
            }
        }
    }
    arriba.elipse(27.8, 19.6, 1.8, 2.5, 'hoja4');
    arriba.px(26.4, 18.4, 'crema');
    arriba.px(27, 17.6, 'crema');
    conCerco(arte, arriba, 'tinta');
    //atadura dorada entre las dos bombillas
    const atadura = nueva();
    atadura.elipse(32, 31.4, 8.4, 3.4, 'crema');
    vol(atadura, ['oro0', 'oro0', 'oro1', 'oro2', 'oro3'], { radio: 2.6, dither: 0.2, sesgo: 0.06 });
    for (let x = 25; x <= 39; x += 3) {
        atadura.px(x, 31, 'oro0');
        atadura.px(x + 1, 29, 'oro3');
    }
    conCerco(arte, atadura, 'tinta');
    // Lazo rojo delante
    const lazo = nueva();
    lazo.disco(40.4, 32.2, 3.0, 'crema');
    lazo.disco(45.2, 30.4, 2.6, 'crema');
    lazo.disco(45.6, 34.4, 2.4, 'crema');
    vol(lazo, ['rojo0', 'rojo0', 'rojo1', 'rojo1', 'rojo2'], { radio: 2, dither: 0.2, sesgo: 0.06 });
    lazo.px(44, 29, 'rojo2');
    lazo.disco(41.4, 32.4, 1.6, 'oro2');
    lazo.px(41, 32, 'oro3');
    conCerco(arte, lazo, 'tinta');
    // Ramillete de hojas y tapón en la boca
    const boca = nueva();
    boca.elipse(32, 15.2, 5.2, 2.6, 'crema');
    vol(boca, ['oro0', 'oro1', 'oro2', 'oro2', 'oro3'], { radio: 2.2, dither: 0.2, sesgo: 0.05 });
    boca.rect(30, 9.6, 4, 4.4, 'tierra1');
    boca.px(30, 9.6, 'arena1');
    boca.px(33, 9.6, 'tierra0');
    boca.rect(29, 12.4, 6, 1.6, 'oro2');
    boca.px(29, 12.4, 'oro3');
    conCerco(arte, boca, 'tinta');
    // hoja verde junto al tapón
    const hoja = nueva();
    hoja.trazo([[35, 12], [39, 8.6], [42, 8]], 'crema', 2.4);
    vol(hoja, ['hoja0', 'hoja1', 'hoja2', 'hoja3', 'hoja4'], { radio: 2.2, dither: 0.25, sesgo: 0.08 });
    hoja.linea(35, 12, 42, 8, 'hoja1', 1);
    conCerco(arte, hoja, 'tinta');
    // Brillo mágico en el vientre
    for (const [x, y, col] of [[36, 44, 'oro2'], [37, 44, 'oro2'], [38, 43, 'oro2'], [37, 43, 'oro3'], [36, 43, 'oro3'], [38, 44, 'oro1'], [39, 42, 'oro1'], [39, 43, 'oro2'], [35, 45, 'oro1']]) {
        if (abajo.hay(x, y)) {
            abajo.px(x, y, col);
        }
    }
    return contornear(arte);
}

// ---------------------------------------------------------------------------
// 40308 · GUIJARROS DE RÍO
// ---------------------------------------------------------------------------

function guijarro(arte, cx, cy, rx, ry, giro = 0, brillo = true) {
    const c = nueva();
    c.elipse(cx, cy, rx, ry, 'crema');
    vol(c, ['gris0', 'gris1', 'gris2', 'gris3', 'gris4'], { radio: Math.max(3, ry), dither: 0.35, sesgo: 0.05 });
    // tinte azulado del agua en la sombra
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
        for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
            if (!c.hay(x, y)) {
                continue;
            }
            const nx = (x - cx) / rx, ny = (y - cy) / ry;
            if (nx + ny > 0.55 && ((x + y) & 1) === 0) {
                c.px(x, y, nx + ny > 1.0 ? 'agua1' : 'agua2');
            } else if (nx + ny > 0.15 && nx + ny <= 0.55 && ((x + y) & 1) === 0) {
                c.px(x, y, 'gris2');
            }
        }
    }
    // reflejo claro arriba-izquierda
    if (brillo) {
        const hx = cx - rx * 0.36, hy = cy - ry * 0.42;
        c.elipse(hx, hy, rx * 0.3, ry * 0.26, 'gris4');
        c.elipse(hx - 0.6, hy - 0.4, rx * 0.14, ry * 0.12, 'crema');
    }
    // ondulación del agua (destello)
    for (const [dx, dy] of [[0.1, 0.42], [0.26, 0.34]]) {
        const x = Math.round(cx + rx * dx), y = Math.round(cy + ry * dy);
        if (c.hay(x, y)) {
            c.px(x, y, 'crema');
            if (c.hay(x + 1, y)) {
                c.px(x + 1, y, 'agua4');
            }
        }
    }
    void giro;
    conCerco(arte, c, 'tinta');
}

export function guijarrosRio() {
    const arte = nueva();
    // Guijarros del fondo primero
    guijarro(arte, 23, 27.5, 6.8, 4.8, 0);
    guijarro(arte, 41.5, 28.5, 5.8, 4.2, 0);
    // Guijarro grande central
    guijarro(arte, 32.5, 39.5, 12.2, 8.6, 0);
    // Guijarros delanteros
    guijarro(arte, 17.5, 46, 7.6, 5.6, 0);
    guijarro(arte, 46.5, 45, 8.2, 6.2, 0);
    // Chispitas de agua
    for (const [x, y, col] of [[52, 36, 'agua4'], [53, 35, 'crema'], [11, 37, 'agua4'], [12, 36, 'crema'], [35, 52, 'agua3']]) {
        arte.px(x, y, col);
    }
    return contornear(arte);
}

// ---------------------------------------------------------------------------
// 40309 · PERLA DE MAREA
// ---------------------------------------------------------------------------

export function perlaMarea() {
    const arte = nueva();
    // Remolino de agua detrás
    const ola = nueva();
    trazo(ola, [[11, 46], [17, 54], [31, 58], [46, 55], [54, 47], [52, 40]], 4.2, 2.4, 'crema', 5);
    trazo(ola, [[45, 52], [36, 56], [24, 55], [16, 51]], 3.2, 2.2, 'crema', 4);
    vol(ola, ['agua0', 'agua1', 'agua2', 'agua3', 'agua4'], { radio: 4.2, dither: 0.3, sesgo: 0.06 });
    for (const [x, y] of [[14, 44], [18, 48], [24, 51], [33, 53], [43, 51], [50, 46], [54, 42]]) {
        if (ola.hay(x, y)) {
            ola.px(x, y, 'crema');
            if (ola.hay(x + 1, y + 1)) ola.px(x + 1, y + 1, 'agua4');
        }
    }
    conCerco(arte, ola, 'tinta');

    // Concha en abanico (rosa-crema) que sostiene la perla
    const concha = nueva();
    concha.elipse(32, 40, 17, 15.5, 'crema');
    for (let y = 0; y < 36; y++) {
        for (let x = 0; x < 64; x++) {
            if (concha.hay(x, y)) concha.borrar(x, y);
        }
    }
    concha.elipse(32, 40, 17, 15.5, 'crema');
    // festón inferior
    for (let k = -3; k <= 3; k++) {
        concha.disco(32 + k * 4.6, 51.5 + Math.abs(k) * -0.9 + 1.4, 3.4, 'crema');
    }
    vol(concha, ['rojo0', 'rojo1', 'rosa', 'piel2', 'crema'], { radio: 8, dither: 0.32, sesgo: 0.05 });
    // costillas radiales
    for (let k = -3; k <= 3; k++) {
        const ang = Math.PI / 2 + k * 0.34;
        for (let d = 3; d <= 18; d++) {
            const x = Math.round(32 + Math.cos(ang) * d * 0.95), y = Math.round(41 + Math.sin(ang) * d * 0.82);
            if (concha.hay(x, y)) {
                concha.px(x, y, k % 2 === 0 ? 'rojo1' : 'crema');
                if (k % 2 === 0 && concha.hay(x + 1, y)) concha.px(x + 1, y, 'piel2');
            }
        }
    }
    // charnela
    concha.rectRedondo(28, 38, 8, 5, 2, 'rojo1');
    concha.px(29, 39, 'rosa');
    conCerco(arte, concha, 'tinta');

    // Perla luminosa
    const perla = nueva();
    perla.disco(32, 27, 10.6, 'crema');
    vol(perla, ['agua1', 'agua2', 'agua2', 'agua3', 'agua4', 'crema'], { radio: 9, dither: 0.3, sesgo: 0.08 });
    // iridiscencias: reflejo verde-jade abajo-izquierda, rosa tenue abajo-derecha
    for (const [x, y, c] of [[24, 33, 'jade1'], [25, 34, 'jade1'], [26, 35, 'hoja4'], [27, 35, 'jade1'], [24, 34, 'hoja4'], [38, 33, 'rosa'], [39, 32, 'rosa'], [37, 34, 'piel2'], [33, 36, 'agua4'], [37, 29, 'agua4'], [23, 29, 'hoja4']]) {
        if (perla.hay(x, y)) perla.px(x, y, c);
    }
    // brillo especular
    perla.elipse(27.5, 22.6, 2.8, 2.1, 'crema');
    perla.disco(26, 22, 1.2, 'crema');
    perla.px(33, 19, 'crema');
    perla.px(34, 20, 'crema');
    conCerco(arte, perla, 'tinta');

    // Ola delantera abrazando la base de la perla
    const ola2 = nueva();
    trazo(ola2, [[20, 39], [24, 43], [33, 44.5], [41, 42.6], [46, 38]], 3.0, 2.2, 'crema', 4);
    vol(ola2, ['agua1', 'agua2', 'agua3', 'agua4', 'crema'], { radio: 3.2, dither: 0.28, sesgo: 0.08 });
    for (const [x, y] of [[23, 40], [27, 42], [31, 42], [36, 42], [40, 40]]) {
        if (ola2.hay(x, y)) ola2.px(x, y, 'crema');
    }
    conCerco(arte, ola2, 'tinta');

    // Destellos y gotitas
    for (const [x, y, c] of [[14, 26, 'crema'], [15, 26, 'crema'], [14, 27, 'crema'], [15, 27, 'agua4'], [49, 22, 'crema'], [50, 22, 'crema'], [49, 23, 'agua4'], [16, 36, 'agua4'], [48, 34, 'crema'], [44, 12, 'agua4'], [45, 13, 'crema']]) {
        arte.px(x, y, c);
    }
    return contornear(arte);
}

// ---------------------------------------------------------------------------
// 40310 · DIADEMA FORJADA AL SOL
// ---------------------------------------------------------------------------

export function diademaSolar() {
    const arte = nueva();
    // Rayos del sol detrás del aro (abanico superior)
    const rayos = nueva();
    const cx = 32, cy = 34;
    for (let i = 0; i < 11; i++) {
        const ang = -Math.PI * 0.92 + (i / 10) * Math.PI * 0.84;
        const largo = i % 2 === 0 ? 13.5 : 8.5;
        const r0 = 9.5;
        const ax = cx + Math.cos(ang - 0.1) * r0, ay = cy + Math.sin(ang - 0.1) * r0;
        const bx = cx + Math.cos(ang + 0.1) * r0, by = cy + Math.sin(ang + 0.1) * r0;
        const tx = cx + Math.cos(ang) * (r0 + largo), ty = cy + Math.sin(ang) * (r0 + largo);
        const rayo = nueva();
        rayo.poligono([[ax, ay], [bx, by], [tx, ty]], 'crema');
        vol(rayo, i % 2 === 0 ? ['oro0', 'oro1', 'oro2', 'oro2', 'oro3'] : ['oro1', 'oro2', 'oro2', 'oro3', 'crema'], { radio: 3, dither: 0.22, sesgo: 0.06 });
        rayos.poner(rayo);
    }
    conCerco(arte, rayos, 'tinta');

    // Aro: elipse exterior y hueco interior desplazado
    const aro = nueva();
    aro.elipse(32, 34.5, 19.5, 11.6, 'crema');
    for (let y = 16; y <= 50; y++) {
        for (let x = 8; x <= 56; x++) {
            const nx = (x - 32) / 13.8, ny = (y - 32.4) / 4.8;
            if (nx * nx + ny * ny <= 1 && aro.hay(x, y)) {
                aro.borrar(x, y);
            }
        }
    }
    vol(aro, ['oro0', 'oro1', 'oro2', 'oro2', 'oro3'], { radio: 4.2, dither: 0.25, sesgo: 0.05 });
    // calados y brillos blanco-dorados
    for (const [x, y] of [[14, 36], [20, 40], [44, 40], [50, 36], [26, 24], [38, 24]]) {
        if (aro.hay(x, y)) aro.px(x, y, 'oro0');
    }
    for (const [x, y, c] of [[16, 30, 'crema'], [17, 30, 'crema'], [18, 31, 'crema'], [47, 31, 'crema'], [48, 30, 'crema'], [24, 23, 'crema'], [40, 23, 'crema'], [12, 35, 'oro3'], [51, 35, 'oro3']]) {
        if (aro.hay(x, y)) aro.px(x, y, c);
    }
    conCerco(arte, aro, 'tinta');

    // Remate solar frontal
    const sol = nueva();
    for (let a = 0; a < 16; a++) {
        const ang = (a / 16) * Math.PI * 2 + 0.196;
        const r0 = 8.2, r1 = a % 2 === 0 ? 12.2 : 9.8;
        for (let k = Math.ceil(r0); k <= Math.round(r1); k++) {
            sol.disco(32 + Math.cos(ang) * k, 39.4 + Math.sin(ang) * k * 0.9, 1.3, 'crema');
        }
    }
    vol(sol, ['oro1', 'oro2', 'oro2', 'oro3', 'crema'], { radio: 4, dither: 0.22, sesgo: 0.08 });
    sol.disco(32, 39.4, 6.6, 'oro1');
    sol.disco(32, 39.4, 5.8, 'oro2');
    sol.disco(31.6, 39.0, 4.8, 'oro3');
    sol.disco(31.2, 38.5, 3.2, 'crema');
    sol.px(30, 37, 'crema');
    sol.px(29, 38, 'crema');
    sol.px(34, 42, 'oro1');
    sol.px(35, 41, 'oro1');
    sol.px(26, 39, 'oro3');
    sol.px(38, 39, 'oro2');
    // pequeñas volutas laterales
    for (const s of [-1, 1]) {
        sol.disco(32 + s * 9.4, 39.6, 2.6, 'crema');
    }
    const solVol = nueva();
    solVol.poner(sol);
    solVol.volumen(['oro0', 'oro1', 'oro2', 'oro2', 'oro3'], { radio: 2.4, dither: 0.2, sesgo: 0.1 });
    // repintar el núcleo blanco encima del volumen
    solVol.disco(31.6, 39.0, 4.2, 'oro3');
    solVol.disco(31.2, 38.5, 2.8, 'crema');
    solVol.px(30, 37, 'crema');
    solVol.px(29, 38, 'crema');
    solVol.px(32, 39, 'crema');
    conCerco(arte, solVol, 'tinta');

    // Destellos
    for (const [x, y, c] of [[10, 22, 'crema'], [11, 22, 'crema'], [10, 23, 'crema'], [9, 22, 'oro3'], [52, 24, 'crema'], [53, 24, 'crema'], [52, 25, 'crema'], [54, 24, 'oro3'], [32, 7, 'crema'], [31, 8, 'oro3'], [33, 8, 'oro3'], [32, 6, 'oro3'], [14, 14, 'crema'], [49, 13, 'crema'], [13, 15, 'oro3'], [48, 14, 'oro3']]) {
        arte.px(x, y, c);
    }
    return contornear(arte);
}

export const EQUIPO = {
    restos: { id: 40205, nombre: 'beast remains', dibujo: restosBestia },
    filoDorado: { id: 40301, nombre: 'golden fillet', dibujo: filoDorado },
    cotaDorada: { id: 40302, nombre: 'golden chain vest', dibujo: cotaDorada },
    faldaTigre: { id: 40303, nombre: 'tiger-skin kilt', dibujo: faldaTigre },
    botasNube: { id: 40304, nombre: 'cloud-walking boots', dibujo: botasNube },
    cuentasJade: { id: 40305, nombre: 'jade prayer beads', dibujo: cuentasJade },
    bastonRuyi: { id: 40306, nombre: 'ruyi staff', dibujo: bastonRuyi },
    calabaza: { id: 40307, nombre: 'magic gourd', dibujo: calabazaMagica },
    guijarros: { id: 40308, nombre: 'river pebbles', dibujo: guijarrosRio },
    perlaMarea: { id: 40309, nombre: 'tide pearl', dibujo: perlaMarea },
    diademaSolar: { id: 40310, nombre: 'sunforged circlet', dibujo: diademaSolar }
};
