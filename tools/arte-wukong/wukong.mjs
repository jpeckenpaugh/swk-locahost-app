/**
 * SUN WUKONG: hoja de personaje 384x512 (3 fotogramas x 4 direcciones, celdas de 128x128).
 *
 * Filas (de arriba abajo): N (de espaldas), E (perfil derecho), S (de frente), O (perfil izquierdo).
 * Columnas: quieto, paso A, paso B.
 *
 * El Rey Mono es un diseño propio: pelaje castaño anaranjado, cara y hocico claros, ojos grandes y
 * expresivos, diadema dorada con una voluta en la frente, túnica roja con cenefa y hombreras de oro,
 * camiseta jade en el escote, pantalón jade, botas de cuero con caña dorada, cola de mono y su
 * bastón dorado con abrazaderas rojas (el bastón va en la mano derecha: a la izquierda del
 * espectador de frente, a la derecha de espaldas, y por delante en los dos perfiles).
 *
 * Todo se dibuja por masas: una silueta de relleno se sombrea con `volumen` (luz fija arriba-
 * izquierda) y encima se ponen los detalles (ojos, diadema, cenefas, correas). Los pies se apoyan
 * en y = 112 (16 px por encima del borde inferior) y el cuerpo va centrado en x = 96, que es el
 * centro de la casilla ancla (el cuadrado 64..127 de abajo a la derecha).
 */

import { Lienzo, bezier } from './lienzo.mjs';

const PIES = 112;
const CX = 96;

function nuevo() {
    return new Lienzo(128, 128);
}

function pegar(arte, capa, cerco = null) {
    if (cerco) {
        arte.poner(capa.contorno(cerco));
    }
    arte.poner(capa);
}

const RAMPA_PELO = ['pelo0', 'pelo1', 'pelo1', 'pelo2', 'pelo3'];
const RAMPA_PELO_OSC = ['pelo0', 'pelo0', 'pelo1', 'pelo1', 'pelo2'];
const RAMPA_PIEL = ['piel0', 'piel1', 'piel1', 'piel2'];
const RAMPA_PIEL_CLARA = ['piel0', 'piel1', 'piel2', 'piel2'];
const RAMPA_ROJO = ['rojo0', 'rojo0', 'rojo1', 'rojo1', 'rojo2'];
const RAMPA_ROJO_OSC = ['rojo0', 'rojo0', 'rojo0', 'rojo1', 'rojo1'];
const RAMPA_ORO = ['oro0', 'oro1', 'oro2', 'oro2', 'oro3'];
const RAMPA_ORO_CLARA = ['oro0', 'oro1', 'oro2', 'oro3', 'oro3'];
const RAMPA_JADE = ['hoja0', 'jade0', 'jade0', 'jade1', 'jade1', 'hoja4'];
const RAMPA_JADE_OSC = ['hoja0', 'hoja0', 'jade0', 'jade0', 'jade1'];
const RAMPA_BOTA = ['tierra0', 'tierra1', 'tierra1', 'tierra2', 'arena1'];
const RAMPA_BOTA_OSC = ['tierra0', 'tierra0', 'tierra1', 'tierra1', 'tierra2'];

/** Trazo de discos siguiendo una curva de Bézier (máscara de relleno). */
function masa(capa, puntos, radio, pasos = 20) {
    const pts = bezier(puntos, pasos);
    for (let i = 0; i < pts.length; i++) {
        const t = i / (pts.length - 1);
        const r = typeof radio === 'function' ? radio(t) : radio;
        capa.disco(pts[i][0], pts[i][1], r, 'crema');
    }
}

/** Banda horizontal dorada recortada a la silueta de una capa (cenefa, caña de bota...). */
function bandaOro(capa, y0, y1, opciones = {}) {
    for (let y = y0; y <= y1; y++) {
        let minX = 999, maxX = -999;
        for (let x = 0; x < 128; x++) {
            if (capa.hay(x, y)) {
                minX = Math.min(minX, x);
                maxX = Math.max(maxX, x);
            }
        }
        if (minX > maxX) {
            continue;
        }
        for (let x = minX; x <= maxX; x++) {
            if (!capa.hay(x, y)) {
                continue;
            }
            const rel = (x - minX) / Math.max(1, maxX - minX);
            let col;
            if (y === y0) {
                col = rel < 0.66 ? 'oro3' : 'oro2';
            } else if (y === y1) {
                col = rel < 0.4 ? 'oro1' : 'oro0';
            } else {
                col = rel < 0.3 ? 'oro3' : rel < 0.7 ? 'oro2' : 'oro1';
            }
            if (opciones.rombos && y > y0 && y < y1 && (x - minX) % 5 === 2) {
                col = 'oro1';
            }
            if (opciones.muesca && y > y0 && y < y1 && (x - minX) % 5 === 0) {
                col = 'oro3';
            }
            capa.px(x, y, col);
        }
    }
}

/** Banda de cuero (cinturón) recortada a la silueta. */
function bandaCuero(capa, y0, y1) {
    for (let y = y0; y <= y1; y++) {
        let minX = 999, maxX = -999;
        for (let x = 0; x < 128; x++) {
            if (capa.hay(x, y)) {
                minX = Math.min(minX, x);
                maxX = Math.max(maxX, x);
            }
        }
        if (minX > maxX) {
            continue;
        }
        for (let x = minX; x <= maxX; x++) {
            if (!capa.hay(x, y)) {
                continue;
            }
            const rel = (x - minX) / Math.max(1, maxX - minX);
            let col;
            if (y === y0) col = rel < 0.5 ? 'arena1' : 'tierra2';
            else if (y === y1) col = 'tierra0';
            else col = rel < 0.35 ? 'tierra2' : rel < 0.75 ? 'tierra1' : 'tierra0';
            capa.px(x, y, col);
        }
    }
}

/** Hebilla dorada con piedra de jade. */
function hebilla(capa, cx, cy, ancho = 7, alto = 6, jade = true) {
    capa.rect(Math.round(cx - ancho / 2), Math.round(cy - alto / 2), ancho, alto, 'oro1');
    capa.rect(Math.round(cx - ancho / 2), Math.round(cy - alto / 2), ancho - 1, 1, 'oro3');
    capa.rect(Math.round(cx - ancho / 2), Math.round(cy - alto / 2), 1, alto - 1, 'oro2');
    capa.rect(Math.round(cx + ancho / 2) - 1, Math.round(cy - alto / 2) + 1, 1, alto - 1, 'oro0');
    capa.rect(Math.round(cx - ancho / 2) + 1, Math.round(cy + alto / 2) - 1, ancho - 2, 1, 'oro0');
    if (jade) {
        capa.rect(Math.round(cx - 1), Math.round(cy - 1), 3, 2, 'jade1');
        capa.px(Math.round(cx - 1), Math.round(cy - 1), 'hoja4');
        capa.px(Math.round(cx + 1), Math.round(cy), 'jade0');
    } else {
        capa.rect(Math.round(cx - 1), Math.round(cy - 1), 2, 2, 'oro3');
    }
}

// ---------------------------------------------------------------------------
// PIEZAS COMUNES
// ---------------------------------------------------------------------------

/** Cola de mono: trazo que se afina hacia la punta, con volumen y punta clara. */
function cola(arte, puntos, opciones = {}) {
    const capa = nuevo();
    const pts = bezier(puntos, 42);
    const r0 = opciones.base || 3.0;
    const r1 = opciones.punta || 1.7;
    for (let i = 0; i < pts.length; i++) {
        const t = i / (pts.length - 1);
        const r = r0 + (r1 - r0) * t;
        capa.disco(pts[i][0], pts[i][1], r, 'crema');
    }
    // Rizón en la punta.
    const fin = pts[pts.length - 1];
    capa.disco(fin[0], fin[1], r1 + 0.3, 'crema');
    capa.volumen(opciones.rampa || RAMPA_PELO, { radio: 3, dither: 0.3 });
    // Pelillo claro en la punta.
    for (let k = Math.max(0, pts.length - 6); k < pts.length; k += 2) {
        capa.px(Math.round(pts[k][0]), Math.round(pts[k][1]), 'pelo3');
        capa.px(Math.round(pts[k][0]) - 1, Math.round(pts[k][1]) - 1, k > pts.length - 4 ? 'piel1' : 'pelo3');
    }
    arte.poner(capa);
}

/** Oreja redonda de mono. */
function oreja(capa, x, y, r = 5.7) {
    capa.disco(x, y, r + 0.9, 'tinta');
    capa.disco(x, y, r, 'piel0');
    capa.disco(x - 0.5, y - 0.5, r - 0.9, 'piel1');
    capa.disco(x - 1.2, y - 1.2, r - 2.6, 'piel2');
    capa.disco(x + 1.6, y + 1.4, r - 2.6, 'piel0');
    capa.disco(x + 1.8, y + 1.5, r - 3.9, 'pelo1');
}

/** Mechón de pelo sobre la diadema (siempre con la luz arriba-izquierda). */
function mechon(arte, oy, dir = 0) {
    const c = nuevo();
    const m = dir;
    // Puntas del mechón: [x, y] alrededor del centro de la cabeza.
    const forma = [
        [CX - 11 + m * 3, 32 + oy], [CX - 10 + m * 2, 26 + oy], [CX - 7 + m * 2, 28 + oy],
        [CX - 4 + m * 1.5, 23 + oy], [CX + m * 1, 19.5 + oy], [CX + 2.5 + m, 24.5 + oy],
        [CX + 5.5 + m, 22 + oy], [CX + 8 + m * 2, 26 + oy], [CX + 11 + m * 2, 32 + oy]
    ];
    c.poligono(forma, 'crema');
    c.volumen(RAMPA_PELO, { radio: 4, dither: 0.3, sesgo: 0.06 });
    // Brillos del pelaje.
    c.px(Math.round(CX - 3 + m * 2), Math.round(24 + oy), 'pelo3');
    c.px(Math.round(CX - 2 + m * 2), Math.round(25 + oy), 'pelo3');
    c.px(Math.round(CX + m), Math.round(20.5 + oy), 'pelo3');
    c.px(Math.round(CX - 9 + m * 2), Math.round(27 + oy), 'pelo3');
    c.px(Math.round(CX + 7 + m * 2), Math.round(25 + oy), 'pelo2');
    arte.poner(c);
}

/** Diadema dorada trazada sobre una curva, con 3 px de grosor (luz arriba). */
function diadema(capa, curva, opciones = {}) {
    const pts = bezier(curva, 56);
    const ancho = opciones.ancho || 3;
    for (let i = 0; i < pts.length; i++) {
        const x = Math.round(pts[i][0]);
        const y = Math.round(pts[i][1]);
        capa.px(x, y - 1, 'oro3');
        capa.px(x, y, 'oro2');
        capa.px(x, y + 1, 'oro1');
        if (ancho >= 4) {
            capa.px(x, y + 2, 'oro0');
        }
        if (i % 9 === 0) {
            capa.px(x, y, 'oro1');
            capa.px(x, y - 1, 'oro2');
        }
        if (i % 14 === 4) {
            capa.px(x, y - 1, 'crema');
        }
    }
    // Remate de los extremos con una gota de oro.
    for (const k of [0, pts.length - 1]) {
        const x = Math.round(pts[k][0]);
        const y = Math.round(pts[k][1]);
        capa.px(x, y - 2, 'oro3');
        capa.px(x, y + 2, 'oro1');
        capa.px(x, y + 3, 'oro0');
    }
}

/** Ornamento frontal de la diadema: nube dorada en voluta con cuenta de jade, apoyada en la banda. */
function ornamentoFrente(arte, cx, cy) {
    const c = nuevo();
    // Voluta: base estrecha sobre la diadema y copete de nube arriba (luz arriba-izquierda).
    const pix = [
        [-1, -5, 'oro3'], [0, -5, 'oro2'],
        [-2, -4, 'oro2'], [-1, -4, 'oro3'], [0, -4, 'oro2'], [1, -4, 'oro1'],
        [-3, -3, 'oro2'], [-2, -3, 'oro3'], [-1, -3, 'oro3'], [0, -3, 'oro2'], [1, -3, 'oro2'], [2, -3, 'oro1'],
        [-3, -2, 'oro2'], [-2, -2, 'oro3'], [-1, -2, 'oro2'], [0, -2, 'oro2'], [1, -2, 'oro2'], [2, -2, 'oro1'], [3, -2, 'oro1'],
        [-2, -1, 'oro1'], [-1, -1, 'oro2'], [0, -1, 'oro2'], [1, -1, 'oro2'], [2, -1, 'oro1'], [3, -1, 'oro0'],
        [-1, 0, 'oro1'], [0, 0, 'oro2'], [1, 0, 'oro1'], [2, 0, 'oro1'],
        [-1, 1, 'oro1'], [0, 1, 'oro2'], [1, 1, 'oro1'],
        [0, 2, 'oro1'], [-1, 2, 'oro0'], [1, 2, 'oro0'],
        [0, 3, 'oro0']
    ];
    for (const [dx, dy, col] of pix) {
        c.px(Math.round(cx + dx), Math.round(cy + dy), col);
    }
    // Cuenta de jade engastada en el centro de la diadema.
    c.disco(cx, cy + 4.2, 2.3, 'oro0');
    c.disco(cx, cy + 4.2, 1.7, 'jade1');
    c.px(Math.round(cx - 1), Math.round(cy + 3.2), 'hoja4');
    c.px(Math.round(cx + 1), Math.round(cy + 5.2), 'jade0');
    pegar(arte, c, 'tinta');
}

/** Ojo grande y expresivo (de frente o de perfil). */
function ojo(capa, x, y, mirandoX = 0) {
    capa.elipse(x, y, 3.8, 4.4, 'pelo0');
    capa.elipse(x, y + 0.1, 3.1, 3.8, 'crema');
    // sombra suave en la esclerótica
    capa.px(Math.round(x + 1.8), Math.round(y + 2.4), 'piedra3');
    capa.px(Math.round(x + 1), Math.round(y + 3.0), 'piedra3');
    const ix = x + 0.4 + mirandoX;
    const iy = y + 0.6;
    capa.disco(ix, iy, 2.25, 'pelo0');
    capa.disco(ix, iy, 1.5, 'tinta');
    capa.px(Math.round(ix - 1.5), Math.round(iy - 1.6), 'crema');
    capa.px(Math.round(ix - 2.1), Math.round(iy - 0.7), 'crema');
}

// ---------------------------------------------------------------------------
// VISTA DE FRENTE (S) Y DE ESPALDAS (N)
// ---------------------------------------------------------------------------

/** Pierna vista de frente o de espaldas. */
function piernaFrontal(arte, cx, pie, oy, lado, espalda, levantada) {
    const yCadera = 84 + oy;
    const altoBota = 13;
    const yBota = pie - altoBota;
    const desvio = levantada ? lado * 1.4 : lado * 0.25;
    const xc = cx + desvio;

    // Pantalón jade.
    const pant = nuevo();
    pant.rectRedondo(xc - 5.2, yCadera - 3, 10.4, yBota - yCadera + 6, 3, 'crema');
    if (levantada) {
        // Rodilla doblada hacia fuera.
        pant.disco(xc + lado * 1.6, (yCadera + yBota) / 2 + 1, 5.6, 'crema');
    }
    pant.volumen(levantada ? RAMPA_JADE : RAMPA_JADE, { radio: 4, dither: 0.3 });
    // Pliegue de la rodilla.
    if (levantada) {
        for (let k = 0; k < 4; k++) {
            const x = Math.round(xc + lado * 2.2 - lado * k * 0.6);
            const y = Math.round((yCadera + yBota) / 2 + 2 + k * 0.3);
            pant.px(x, y, 'hoja0');
        }
    }
    pegar(arte, pant);

    // Bota de cuero.
    const bota = nuevo();
    const ancho = 6.0;
    bota.rectRedondo(xc - ancho, yBota, ancho * 2, altoBota, 3, 'crema');
    bota.rectRedondo(xc - ancho - 0.8, pie - 5.5, ancho * 2 + 1.6, 5.5, 2.6, 'crema');
    if (!levantada || !espalda) {
        bota.disco(xc + lado * 5.4, pie - 2.8, 2.8, 'crema');
    }
    bota.volumen(espalda ? RAMPA_BOTA : RAMPA_BOTA, { radio: 4, dither: 0.3 });
    // Caña dorada.
    for (let y = yBota; y <= yBota + 2; y++) {
        let minX = 999, maxX = -999;
        for (let x = xc - 9; x <= xc + 9; x++) {
            if (bota.hay(x, y)) {
                minX = Math.min(minX, x);
                maxX = Math.max(maxX, x);
            }
        }
        for (let x = minX; x <= maxX; x++) {
            if (!bota.hay(x, y)) {
                continue;
            }
            bota.px(x, y, y === yBota ? 'oro3' : y === yBota + 2 ? 'oro1' : x <= minX + 1 ? 'oro3' : x >= maxX - 1 ? 'oro1' : 'oro2');
        }
    }
    // Suela.
    for (let x = xc - 10; x <= xc + 11; x++) {
        if (bota.hay(x, pie)) {
            bota.px(x, pie, 'tierra0');
        }
        if (bota.hay(x, pie - 1)) {
            bota.px(x, pie - 1, 'tierra0');
        }
    }
    // Puntera con brillo.
    for (let x = xc - 10; x <= xc + 11; x++) {
        for (let y = pie - 8; y < pie - 2; y++) {
            if (bota.hay(x, y) && !bota.hay(x, y - 1)) {
                bota.px(x, y, x < xc ? 'arena1' : 'tierra2');
            }
        }
    }
    if (espalda && levantada) {
        // Desde atrás, la suela del pie levantado se ve.
        for (let x = Math.round(xc - 6); x <= xc + 6; x++) {
            if (bota.hay(x, pie - 1)) {
                bota.px(x, pie - 1, 'tierra1');
            }
        }
    }
    pegar(arte, bota);
}

/** Tronco visto de frente o de espaldas. */
function torsoFrontal(arte, oy, espalda) {
    const t = nuevo();
    t.poligono([
        [82, 56 + oy], [110, 56 + oy], [108, 68 + oy], [106, 80 + oy],
        [111, 89 + oy], [81, 89 + oy], [86, 80 + oy], [84, 68 + oy]
    ], 'crema');
    t.disco(84.5, 59 + oy, 5.4, 'crema');
    t.disco(107.5, 59 + oy, 5.4, 'crema');
    t.volumen(RAMPA_ROJO, { radio: 9, dither: 0.35, sesgo: 0.03 });

    // Escote en V con camiseta jade (solo delante).
    if (!espalda) {
        t.poligono([[89, 54 + oy], [103, 54 + oy], [96, 66 + oy]], 'jade0');
        t.poligono([[89, 54 + oy], [96, 54 + oy], [96, 66 + oy]], 'jade1');
        for (const [dx, dy] of [[-5, 2], [-4, 4], [-3, 6], [-2, 8]]) {
            t.px(CX + dx, 54 + oy + dy, 'hoja4');
        }
        // Ribete dorado en V.
        t.linea(93.5, 54 + oy, 96.5, 65 + oy, 'oro1', 3);
        t.linea(98.5, 54 + oy, 95.5, 65 + oy, 'oro1', 3);
        t.linea(93.5, 54 + oy, 96.5, 64 + oy, 'oro3', 2);
        t.linea(98.5, 54 + oy, 95.5, 64 + oy, 'oro2', 2);
    } else {
        // Cuello de la túnica por detrás.
        for (let x = 88; x <= 104; x++) {
            const y = 55 + oy + Math.round(Math.cos((x - 96) / 9) * 1.6);
            t.px(x, y, 'oro3');
            t.px(x, y + 1, 'oro2');
            t.px(x, y + 2, 'oro1');
        }
    }

    // Cenefa dorada del bajo.
    bandaOro(t, 84 + oy, 88 + oy, { rombos: !espalda, muesca: espalda });
    // Cinturón de cuero y hebilla.
    bandaCuero(t, 77 + oy, 81 + oy);
    if (!espalda) {
        hebilla(t, 96, 79.5 + oy, 8, 6, true);
    } else {
        // Lazo trasero del cinturón.
        t.rect(93, 77 + oy, 6, 5, 'oro1');
        t.rect(93, 77 + oy, 5, 1, 'oro3');
        t.rect(98, 78 + oy, 1, 4, 'oro0');
        t.rect(95, 79 + oy, 2, 2, 'jade1');
        t.px(95, 79 + oy, 'hoja4');
    }

    // Emblema del pecho / de la espalda.
    if (!espalda) {
        // Medallón circular con volutas.
        const cy = 69 + oy;
        t.disco(96, cy, 4.0, 'rojo0');
        t.disco(96, cy, 3.4, 'oro0');
        t.disco(95.7, cy - 0.3, 2.9, 'oro1');
        t.disco(95.4, cy - 0.6, 2.2, 'oro2');
        t.disco(95.0, cy - 1.0, 1.1, 'oro3');
        t.disco(96.3, cy + 0.3, 1.5, 'jade0');
        t.disco(96.2, cy + 0.2, 1.1, 'jade1');
        t.px(95, cy - 0.4 | 0, 'hoja4');
        for (const s of [-1, 1]) {
            t.px(96 + s * 6, cy, 'oro2');
            t.px(96 + s * 7, cy - 1, 'oro3');
            t.px(96 + s * 8, cy, 'oro1');
            t.px(96 + s * 7, cy + 1, 'oro0');
        }
    } else {
        // Sol y olas bordados en la espalda.
        const cy = 68 + oy;
        t.disco(96, cy, 3.6, 'rojo0');
        t.disco(96, cy, 3.0, 'oro0');
        t.disco(95.7, cy - 0.3, 2.5, 'oro1');
        t.disco(95.4, cy - 0.6, 1.8, 'oro2');
        t.px(95, cy - 1, 'oro3');
        for (const s of [-1, 1]) {
            t.disco(96 + s * 5.4, cy + 0.8, 2.8, 'rojo0');
            t.disco(96 + s * 5.4, cy + 0.5, 2.2, 'oro1');
            t.disco(96 + s * 5.4 - 0.3, cy + 0.1, 1.5, 'oro2');
            t.px(Math.round(96 + s * 5.4 - 1), Math.round(cy - 0.4), 'oro3');
        }
        // Tres olas doradas debajo.
        for (let k = 0; k < 12; k++) {
            const x = 90 + k;
            const y = cy + 5 + Math.round(Math.sin(k * 0.8) * 1.1);
            t.px(x, y, 'oro2');
            t.px(x, y + 1, 'oro0');
            if (k % 3 === 0) {
                t.px(x, y, 'oro3');
            }
        }
    }
    pegar(arte, t);
}

/** Brazo que sujeta el bastón (vista frontal o trasera). */
function brazoBaston(arte, oy, lado, sx) {
    // lado = -1: brazo a la izquierda del espectador; +1: a la derecha.
    const hombroX = CX + lado * 12;
    const manoX = sx - lado * 3;
    const codoY = 67 + oy;
    const munecaY = 74 + oy;
    const hombroY = 59 + oy;
    const brazo = nuevo();
    masa(brazo, [[hombroX, hombroY], [manoX + lado * 0.6, codoY], [manoX, munecaY]], 3.4, 20);
    brazo.volumen(RAMPA_ROJO, { radio: 4, dither: 0.3 });
    // Hombrera dorada.
    const hombrera = nuevo();
    hombrera.disco(hombroX + lado * 0.2, 58.5 + oy, 4.0, 'crema');
    hombrera.volumen(RAMPA_ORO, { radio: 3, dither: 0.25 });
    brazo.poner(hombrera);
    // Puño dorado.
    const puno = nuevo();
    puno.disco(manoX, munecaY, 3.4, 'crema');
    puno.volumen(RAMPA_ORO, { radio: 3, dither: 0.2 });
    brazo.poner(puno);
    // Mano.
    const mano = nuevo();
    mano.disco(manoX, munecaY + 3.4, 3.3, 'crema');
    mano.volumen(RAMPA_PIEL, { radio: 3, dither: 0.2 });
    brazo.poner(mano);
    pegar(arte, brazo, 'rojo0');
    // Dedos por delante del bastón.
    const dedos = nuevo();
    dedos.disco(sx - lado * 0.4, munecaY + 0.5, 1.7, 'piel1');
    dedos.disco(sx - lado * 0.4, munecaY + 3.6, 1.7, 'piel1');
    dedos.px(Math.round(sx - lado * 0.4), Math.round(munecaY - 0.4), 'piel2');
    dedos.px(Math.round(sx - lado * 0.4), Math.round(munecaY + 2.6), 'piel2');
    pegar(arte, dedos, 'tinta');
}

/** Brazo libre (vista frontal o trasera). */
function brazoLibre(arte, oy, lado, manoX, manoY) {
    const hombroX = CX + lado * 12;
    const hombroY = 58.5 + oy;
    const codoX = (hombroX + manoX) / 2 + lado * 1.6;
    const codoY = (hombroY + manoY) / 2 + 1.2;
    const munecaX = manoX + (codoX - manoX) * 0.22;
    const munecaY = manoY + (codoY - manoY) * 0.22;
    const brazo = nuevo();
    masa(brazo, [[hombroX, hombroY], [codoX, codoY], [munecaX, munecaY]], 3.3, 20);
    brazo.volumen(RAMPA_ROJO, { radio: 4, dither: 0.3 });
    // Hombrera.
    const hombrera = nuevo();
    hombrera.disco(hombroX + lado * 0.1, 58.5 + oy, 4.0, 'crema');
    hombrera.volumen(RAMPA_ORO, { radio: 3, dither: 0.25 });
    brazo.poner(hombrera);
    // Puño.
    const puno = nuevo();
    puno.disco(munecaX, munecaY, 3.35, 'crema');
    puno.volumen(RAMPA_ORO, { radio: 3, dither: 0.2 });
    brazo.poner(puno);
    // Mano.
    const mano = nuevo();
    mano.disco(manoX, manoY, 3.2, 'crema');
    mano.volumen(RAMPA_PIEL, { radio: 3, dither: 0.2 });
    brazo.poner(mano);
    pegar(arte, brazo, 'rojo0');
}

/** Cabeza de frente. */
function cabezaFrente(arte, oy) {
    // Orejas.
    const orejas = nuevo();
    oreja(orejas, CX - 17, 43 + oy);
    oreja(orejas, CX + 17, 43 + oy);
    pegar(arte, orejas);

    // Pelaje de la cabeza.
    const pelo = nuevo();
    pelo.elipse(CX, 40 + oy, 15.5, 14.5, 'crema');
    // Mejillas peludas.
    pelo.disco(CX - 11.5, 46 + oy, 5.2, 'crema');
    pelo.disco(CX + 11.5, 46 + oy, 5.2, 'crema');
    pelo.volumen(RAMPA_PELO, { radio: 8, dither: 0.35 });
    pegar(arte, pelo);

    // Mechón sobre la diadema.
    mechon(arte, oy);

    // Cara clara en forma de corazón.
    const cara = nuevo();
    cara.elipse(CX - 4.6, 41.5 + oy, 8.8, 8.8, 'crema');
    cara.elipse(CX + 4.6, 41.5 + oy, 8.8, 8.8, 'crema');
    cara.elipse(CX, 46.2 + oy, 10.0, 7.6, 'crema');
    cara.volumen(RAMPA_PIEL, { radio: 4, dither: 0.25 });
    pegar(arte, cara);

    // Hocico.
    const hocico = nuevo();
    hocico.elipse(CX, 48.2 + oy, 7.0, 5.0, 'crema');
    hocico.volumen(RAMPA_PIEL_CLARA, { radio: 3, dither: 0.2, sesgo: 0.08 });
    pegar(arte, hocico);

    // Ojos y cejas.
    ojo(arte, CX - 5.6, 41.0 + oy, -0.2);
    ojo(arte, CX + 5.6, 41.0 + oy, 0.2);
    for (const s of [-1, 1]) {
        for (let k = 0; k < 7; k++) {
            const x = Math.round(CX + s * (3.2 + k));
            const y = Math.round(35.0 + oy - k * 0.14);
            arte.px(x, y, 'pelo0');
            arte.px(x, y + 1, 'pelo1');
        }
    }
    // Nariz y boca.
    arte.px(94, 46 + oy, 'pelo0');
    arte.px(98, 46 + oy, 'pelo0');
    arte.px(94, 47 + oy, 'piel0');
    arte.px(98, 47 + oy, 'piel0');
    arte.px(95, 48 + oy, 'piel0');
    arte.px(97, 48 + oy, 'piel0');
    for (const [dx, dy, col] of [[-3, 10.0, 'tierra1'], [-2, 10.7, 'tierra1'], [-1, 11.0, 'tierra1'], [0, 10.6, 'pelo1'], [1, 11.0, 'tierra1'], [2, 10.7, 'tierra1'], [3, 10.0, 'tierra1']]) {
        arte.px(Math.round(CX + dx), Math.round(40 + oy + dy), col);
    }

    // Diadema dorada.
    diadema(arte, [[CX - 15, 33 + oy], [CX, 27.6 + oy], [CX + 15, 33 + oy]], { ancho: 4 });
    ornamentoFrente(arte, CX, 25.2 + oy);
}

/** Cabeza de espaldas. */
function cabezaEspalda(arte, oy) {
    const orejas = nuevo();
    oreja(orejas, CX - 17, 43 + oy);
    oreja(orejas, CX + 17, 43 + oy);
    pegar(arte, orejas);

    const pelo = nuevo();
    pelo.elipse(CX, 40 + oy, 15.5, 14.5, 'crema');
    pelo.disco(CX - 11.5, 46 + oy, 5.2, 'crema');
    pelo.disco(CX + 11.5, 46 + oy, 5.2, 'crema');
    pelo.volumen(RAMPA_PELO, { radio: 8, dither: 0.35 });
    pegar(arte, pelo);

    // Textura de pelaje en la nuca (pequeñas uves).
    for (const [dx, dy] of [[-8, 44], [-3, 47], [3, 47], [8, 44], [-6, 49], [0, 51], [6, 49]]) {
        arte.px(Math.round(CX + dx), Math.round(oy + dy), 'pelo1');
        arte.px(Math.round(CX + dx - 1), Math.round(oy + dy + 1), 'pelo1');
        arte.px(Math.round(CX + dx + 1), Math.round(oy + dy + 1), 'pelo1');
        arte.px(Math.round(CX + dx), Math.round(oy + dy + 2), 'pelo2');
    }

    mechon(arte, oy);

    // Diadema por detrás, con broche y cuenta de jade.
    diadema(arte, [[CX - 15, 33 + oy], [CX, 28.6 + oy], [CX + 15, 33 + oy]], { ancho: 4 });
    ornamentoFrente(arte, CX, 26.2 + oy);
}

/** Figura completa mirando al sur (de frente). */
function wukongSur(frame) {
    const arte = nuevo();
    const oy = frame === 0 ? 0 : -2;
    const sx = 78; // bastón a la izquierda del espectador
    // Cola (asoma por la derecha, detrás del cuerpo).
    const colas = [
        [[101, 87], [110, 89], [117, 86], [121, 78], [119, 70], [114, 72]],
        [[101, 87], [110, 88], [118, 82], [121, 73], [118, 66], [113, 68]],
        [[101, 87], [110, 91], [118, 89], [122, 82], [120, 75], [115, 77]]
    ];
    cola(arte, colas[frame].map(([x, y]) => [x, y + oy]));

    // Piernas: frame 0 las dos firmes; frame 1 se levanta la izquierda del espectador; frame 2 la derecha.
    const izqLev = frame === 1;
    const derLev = frame === 2;
    piernaFrontal(arte, 90, PIES - (izqLev ? 5 : 0), oy, -1, false, izqLev);
    piernaFrontal(arte, 102, PIES - (derLev ? 5 : 0), oy, 1, false, derLev);

    torsoFrontal(arte, oy, false);

    // Bastón y brazos.
    baston(arte, sx);
    brazoBaston(arte, oy, -1, sx);
    const manoLibre = frame === 0 ? [112.5, 80] : frame === 1 ? [109.5, 76.5] : [114.5, 81];
    brazoLibre(arte, oy, 1, manoLibre[0], manoLibre[1] + (frame === 0 ? 0 : -2));

    cabezaFrente(arte, oy);
    return terminar(arte);
}

/** Figura completa de espaldas (mirando al norte). */
function wukongNorte(frame) {
    const arte = nuevo();
    const oy = frame === 0 ? 0 : -2;
    const sx = 114; // bastón a la derecha del espectador (mano derecha del mono)
    const colas = [
        [[91, 87], [82, 89], [75, 86], [71, 78], [73, 70], [78, 72]],
        [[91, 87], [82, 88], [74, 82], [71, 73], [74, 66], [79, 68]],
        [[91, 87], [82, 91], [74, 89], [70, 82], [72, 75], [77, 77]]
    ];
    cola(arte, colas[frame].map(([x, y]) => [x, y + oy]));

    const derLev = frame === 1;
    const izqLev = frame === 2;
    piernaFrontal(arte, 102, PIES - (derLev ? 5 : 0), oy, 1, true, derLev);
    piernaFrontal(arte, 90, PIES - (izqLev ? 5 : 0), oy, -1, true, izqLev);

    torsoFrontal(arte, oy, true);

    baston(arte, sx);
    brazoBaston(arte, oy, 1, sx);
    const manoLibre = frame === 0 ? [79.5, 80] : frame === 1 ? [82.5, 76.5] : [77.5, 81];
    brazoLibre(arte, oy, -1, manoLibre[0], manoLibre[1] + (frame === 0 ? 0 : -2));

    cabezaEspalda(arte, oy);
    return terminar(arte);
}

// ---------------------------------------------------------------------------
// VISTA DE PERFIL (E = mira a la derecha, O = mira a la izquierda)
// ---------------------------------------------------------------------------

/** Pierna de perfil. */
function piernaLateral(arte, dir, frame, cercana, oy) {
    let f, pie;
    if (frame === 0) {
        f = cercana ? 1.2 : -1.4;
        pie = PIES;
    } else if (frame === 1) {
        if (cercana) { f = 6.2; pie = PIES; } else { f = -6.4; pie = PIES - 4; }
    } else {
        if (cercana) { f = -6.0; pie = PIES - 4; } else { f = 5.2; pie = PIES; }
    }
    const X = (v) => CX + dir * v;
    const fx = X(f);
    const caderaX = X(cercana ? 1.5 : -1.5);
    const caderaY = 84 + oy;
    const tobilloY = pie - 9;
    const rodillaX = (caderaX + fx) / 2 + dir * 1.4;
    const rodillaY = (caderaY + tobilloY) / 2 + 1;

    // Pantalón jade.
    const pant = nuevo();
    const curva = bezier([[caderaX, caderaY - 2], [rodillaX, rodillaY], [fx, tobilloY]], 22);
    for (let i = 0; i < curva.length; i++) {
        const t = i / (curva.length - 1);
        const r = 5.1 + 0.5 * Math.sin(Math.PI * t);
        pant.disco(curva[i][0], curva[i][1], r, 'crema');
    }
    pant.volumen(cercana ? RAMPA_JADE : RAMPA_JADE_OSC, { radio: 4, dither: 0.3 });
    pegar(arte, pant);

    // Bota con puntera hacia delante.
    const bota = nuevo();
    const yB = pie - 12;
    bota.poligono([
        [fx - dir * 5.0, yB], [fx + dir * 3.2, yB], [fx + dir * 4.2, pie - 7],
        [fx + dir * 8.2, pie - 5.6], [fx + dir * 8.8, pie - 2.2], [fx + dir * 6.2, pie],
        [fx - dir * 5.4, pie], [fx - dir * 5.6, pie - 5]
    ], 'crema');
    bota.disco(fx + dir * 6.4, pie - 2.6, 2.5, 'crema');
    bota.disco(fx - dir * 4.4, pie - 2.8, 2.6, 'crema');
    bota.volumen(cercana ? RAMPA_BOTA : RAMPA_BOTA_OSC, { radio: 4, dither: 0.3 });
    // Caña dorada.
    for (let y = yB; y <= yB + 2; y++) {
        let minX = 999, maxX = -999;
        for (let x = Math.round(fx) - 9; x <= Math.round(fx) + 9; x++) {
            if (bota.hay(x, y)) {
                minX = Math.min(minX, x);
                maxX = Math.max(maxX, x);
            }
        }
        for (let x = minX; x <= maxX; x++) {
            if (!bota.hay(x, y)) {
                continue;
            }
            bota.px(x, y, y === yB ? 'oro3' : y === yB + 2 ? 'oro1' : x <= minX + 1 ? 'oro3' : x >= maxX - 1 ? 'oro1' : 'oro2');
        }
    }
    // Suela.
    for (let x = Math.round(fx) - 8; x <= Math.round(fx) + 11; x++) {
        for (const y of [pie - 1, pie]) {
            if (bota.hay(x, y)) {
                bota.px(x, y, 'tierra0');
            }
        }
    }
    // Brillo en el empeine.
    for (let x = Math.round(fx) - 8; x <= Math.round(fx) + 10; x++) {
        for (let y = pie - 9; y < pie - 2; y++) {
            if (bota.hay(x, y) && !bota.hay(x, y - 1)) {
                bota.px(x, y, 'arena1');
            }
        }
    }
    pegar(arte, bota);
}

/** Tronco de perfil. */
function torsoLateral(arte, dir, oy) {
    const X = (v) => CX + dir * v;
    const t = nuevo();
    t.poligono([
        [X(-10), 56 + oy], [X(10.5), 57 + oy], [X(9.5), 68 + oy], [X(9), 80 + oy],
        [X(12), 89 + oy], [X(-12), 89 + oy], [X(-8.5), 80 + oy], [X(-9), 68 + oy]
    ], 'crema');
    t.disco(X(0.5), 59 + oy, 7.8, 'crema');
    t.volumen(RAMPA_ROJO, { radio: 9, dither: 0.35, sesgo: 0.03 });

    // Cuello de la túnica.
    for (let x = Math.round(X(-7)); x <= Math.round(X(8)); x++) {
        const y = Math.round(55.5 + oy + Math.abs(x - X(1)) * 0.15);
        t.px(x, y, 'oro3');
        t.px(x, y + 1, 'oro2');
        t.px(x, y + 2, 'oro1');
    }
    // Cenefa del bajo.
    bandaOro(t, 84 + oy, 88 + oy, { muesca: true });
    // Cinturón y hebilla ligeramente al frente.
    bandaCuero(t, 77 + oy, 81 + oy);
    hebilla(t, X(5.2), 79.5 + oy, 7, 6, false);
    // Voluta dorada en el costado del pecho.
    const ex = Math.round(X(4.5)), ey = Math.round(69 + oy);
    t.disco(ex, ey, 3.4, 'rojo0');
    t.disco(ex, ey, 2.8, 'oro1');
    t.disco(ex - 0.3, ey - 0.4, 2.0, 'oro2');
    t.px(ex - 1, ey - 1, 'oro3');
    t.px(ex + 1, ey + 1, 'oro0');
    t.px(ex, ey, 'jade1');
    pegar(arte, t);
}

/** Brazo de perfil. */
function brazoLateral(arte, dir, oy, tipo, frame, cercano) {
    const X = (v) => CX + dir * v;
    let hombro, codo, muneca, mano;
    if (tipo === 'baston') {
        hombro = [X(cercano ? 2.0 : 0.8), 59 + oy];
        codo = [X(9.6), 67.2 + oy];
        muneca = [X(13.8), 74.2 + oy];
        mano = [X(15.4), 77 + oy];
    } else {
        hombro = [X(cercano ? -1.0 : 1.2), 59 + oy];
        let f = -0.6, my = 80 + oy;
        if (frame === 1) { f = 7.6; my = 77 + oy; }
        else if (frame === 2) { f = -8.2; my = 78 + oy; }
        mano = [X(f), my];
        codo = [(hombro[0] + mano[0]) / 2 + dir * 0.4, (hombro[1] + mano[1]) / 2 + 1.4];
        muneca = [mano[0] + (codo[0] - mano[0]) * 0.24, mano[1] + (codo[1] - mano[1]) * 0.24];
    }
    const brazo = nuevo();
    const curva = bezier([hombro, codo, muneca], 22);
    for (const [x, y] of curva) {
        brazo.disco(x, y, 3.3, 'crema');
    }
    brazo.volumen(cercano ? RAMPA_ROJO : RAMPA_ROJO_OSC, { radio: 4, dither: 0.3 });
    // Hombrera.
    const hombrera = nuevo();
    hombrera.disco(hombro[0] - dir * 0.2, hombro[1] - 0.5, 4.0, 'crema');
    hombrera.volumen(RAMPA_ORO, { radio: 3, dither: 0.25 });
    brazo.poner(hombrera);
    // Puño.
    const puno = nuevo();
    puno.disco(muneca[0], muneca[1], 3.3, 'crema');
    puno.volumen(RAMPA_ORO, { radio: 3, dither: 0.2 });
    brazo.poner(puno);
    // Mano.
    const capaMano = nuevo();
    capaMano.disco(mano[0], mano[1], 3.2, 'crema');
    capaMano.volumen(cercano ? RAMPA_PIEL : ['piel0', 'piel0', 'piel1', 'piel1'], { radio: 3, dither: 0.2 });
    brazo.poner(capaMano);
    pegar(arte, brazo, cercano ? 'rojo0' : null);
    if (tipo === 'baston') {
        // Dedos sobre el bastón.
        const dedos = nuevo();
        const gx = X(16.2), gy = 76.4 + oy;
        dedos.disco(gx, gy, 1.6, 'piel1');
        dedos.disco(gx + dir * 0.3, gy + 3.2, 1.6, 'piel1');
        dedos.px(Math.round(gx - 0.6), Math.round(gy - 0.6), 'piel2');
        pegar(arte, dedos, 'tinta');
    }
}

/** Cabeza de perfil. */
function cabezaLateral(arte, dir, oy) {
    const X = (v) => CX + dir * v;

    // Oreja visible en la parte de atrás.
    const orejas = nuevo();
    oreja(orejas, X(-15.5), 43.5 + oy, 5.6);
    pegar(arte, orejas);

    // Pelaje craneal.
    const pelo = nuevo();
    pelo.elipse(X(1), 40 + oy, 14.5, 14.2, 'crema');
    pelo.disco(X(-7), 46 + oy, 6.5, 'crema');
    pelo.volumen(RAMPA_PELO, { radio: 8, dither: 0.35 });
    pegar(arte, pelo);

    mechon(arte, oy, dir);

    // Cara y hocico claros, hacia delante.
    const cara = nuevo();
    cara.elipse(X(7.4), 42.4 + oy, 8.6, 9.6, 'crema');
    cara.elipse(X(12.4), 48.0 + oy, 6.2, 5.2, 'crema');
    cara.volumen(RAMPA_PIEL, { radio: 4, dither: 0.25, sesgo: 0.04 });
    pegar(arte, cara);
    // Hocico más claro.
    const hocico = nuevo();
    hocico.elipse(X(12.6), 48.4 + oy, 5.6, 4.6, 'crema');
    hocico.volumen(RAMPA_PIEL_CLARA, { radio: 3, dither: 0.2, sesgo: 0.06 });
    pegar(arte, hocico);
    // Sombra bajo la mejilla para marcar el morro.
    for (let k = 0; k < 5; k++) {
        arte.px(Math.round(X(7.4 + k * 0.9)), Math.round(52.2 + oy - k * 0.25), 'piel0');
    }

    // Ojo de perfil.
    ojo(arte, X(9.0), 40.6 + oy, dir * 1.0);
    // Ceja.
    for (let k = 0; k < 8; k++) {
        const x = Math.round(X(4.8 + k * 0.92));
        const y = Math.round(34.9 + oy + k * 0.17);
        arte.px(x, y, 'pelo0');
        arte.px(x, y + 1, 'pelo1');
    }
    // Nariz y boca.
    arte.px(Math.round(X(15.6)), Math.round(46.2 + oy), 'pelo0');
    arte.px(Math.round(X(15.2)), Math.round(47.2 + oy), 'piel0');
    for (const [fx, fy] of [[7.6, 10.4], [9.2, 11.1], [11, 11.3], [12.8, 11.1], [14.4, 10.3]]) {
        arte.px(Math.round(X(fx)), Math.round(40 + fy + oy), 'tierra1');
    }

    // Diadema rodeando la cabeza.
    diadema(arte, [[X(-12.5), 34.4 + oy], [X(-3), 29.2 + oy], [X(5.5), 28.6 + oy], [X(13.2), 32.6 + oy]], { ancho: 4 });
    // Ornamento en la sien (lado frontal).
    ornamentoFrente(arte, Math.round(X(11.6)), Math.round(25.6 + oy));
}

/** Figura completa de perfil. */
function wukongLateral(frame, dir) {
    const arte = nuevo();
    const oy = frame === 0 ? 0 : -2;
    const X = (v) => CX + dir * v;

    // Cola, por detrás.
    const colas = [
        [[-9, 87], [-17, 91], [-24, 89], [-28, 80], [-26, 71], [-22, 73]],
        [[-9, 87], [-16, 92], [-22, 93], [-26, 86], [-27, 79], [-24, 76]],
        [[-9, 86], [-17, 84], [-23, 77], [-26, 68], [-23, 62], [-19, 65]]
    ];
    cola(arte, colas[frame].map(([f, y]) => [X(f), y + oy]));

    // Brazo del lado lejano que no sujeta el bastón (va antes del tronco).
    // En E (dir=1) el brazo lejano es el libre; en O (dir=-1) el lejano es el del bastón.
    if (dir === 1) {
        brazoLateral(arte, dir, oy, 'libre', frame, false);
    } else {
        brazoLateral(arte, dir, oy, 'baston', frame, false);
    }

    // Pierna lejana y cercana.
    piernaLateral(arte, dir, frame, false, oy);
    piernaLateral(arte, dir, frame, true, oy);

    torsoLateral(arte, dir, oy);

    // Bastón por delante.
    const sx = X(17);
    baston(arte, sx);
    // Brazo cercano: en E sujeta el bastón; en O es el brazo libre que se balancea.
    if (dir === 1) {
        brazoLateral(arte, dir, oy, 'baston', frame, true);
    } else {
        brazoLateral(arte, dir, oy, 'libre', frame, true);
    }

    cabezaLateral(arte, dir, oy);
    return terminar(arte);
}

// ---------------------------------------------------------------------------
// BASTÓN DORADO
// ---------------------------------------------------------------------------

/** El bastón mágico de Wukong: fuste dorado, abrazaderas rojas y remates redondos. */
function baston(arte, sx) {
    const capa = nuevo();
    const top = 8, bottom = 113;
    // Fuste.
    capa.rect(sx - 2, top + 2, 4, bottom - top - 4, 'crema');
    // Remates (pomo arriba y contera abajo).
    capa.disco(sx - 0.5, top + 2.4, 3.1, 'crema');
    capa.disco(sx - 0.5, bottom - 2.4, 3.1, 'crema');
    capa.volumen(['oro0', 'oro1', 'oro2', 'oro2', 'oro3'], { radio: 2.4, dither: 0.2 });
    // Abrazaderas rojas cerca de los extremos.
    for (const [y0, y1] of [[top + 6, top + 11], [bottom - 12, bottom - 7]]) {
        for (let y = y0; y <= y1; y++) {
            for (let x = sx - 3; x <= sx + 2; x++) {
                if (!capa.hay(x, y)) {
                    continue;
                }
                const rel = (x - (sx - 3)) / 5;
                capa.px(x, y, rel < 0.25 ? 'rojo2' : rel < 0.62 ? 'rojo1' : 'rojo0');
            }
        }
        // Filetes dorados que enmarcan cada abrazadera y un remache.
        for (const y of [y0 - 1, y1 + 1]) {
            for (let x = sx - 2; x <= sx + 1; x++) {
                if (capa.hay(x, y)) {
                    capa.px(x, y, x <= sx - 1 ? 'oro3' : 'oro1');
                }
            }
        }
        capa.px(sx - 1, y0 + 2, 'oro3');
        capa.px(sx - 1, y1 - 2, 'oro1');
    }
    // Línea de luz continua en el lado izquierdo del fuste.
    for (let y = top + 13; y < bottom - 12; y++) {
        if (capa.hay(sx - 1, y)) {
            capa.px(sx - 1, y, 'oro3');
        }
        if (capa.hay(sx, y) && y % 7 === 0) {
            capa.px(sx, y, 'oro1');
        }
    }
    pegar(arte, capa, 'tinta');
}

/** Contorno exterior de tinta y resultado final. */
function terminar(arte) {
    const l = nuevo();
    l.poner(arte.contorno('tinta'));
    l.poner(arte);
    return l;
}

/** Comprueba que la celda respeta el ancla: nada fuera de 128x128 y pies en su sitio. */
export const FILAS = ['norte', 'este', 'sur', 'oeste'];

/**
 * Devuelve la hoja 384x512 con las 12 celdas: [dirección][fotograma].
 */
export function hojaWukong() {
    const hoja = new Lienzo(384, 512);
    const celdas = [];
    const constructores = [
        (f) => wukongNorte(f),
        (f) => wukongLateral(f, 1),
        (f) => wukongSur(f),
        (f) => wukongLateral(f, -1)
    ];
    for (let d = 0; d < 4; d++) {
        for (let f = 0; f < 3; f++) {
            const celda = constructores[d](f);
            hoja.poner(celda, f * 128, d * 128);
            celdas.push(celda);
        }
    }
    return { hoja, celdas };
}
