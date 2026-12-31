/**
 * SUN WUKONG: hoja de personaje 384x512 (3 fotogramas x 4 direcciones, celdas de 128x128).
 *
 * Filas (de arriba abajo): N (de espaldas), E (perfil derecho), S (de frente), O (perfil izquierdo).
 * Columnas: quieto, paso A, paso B.
 *
 * REDIBUJO EN ESCALA PEQUEÑA Y VISTA OBLICUA 3/4 PICADA (cámara a unos 40-50°):
 *   - El cuerpo mide unos 68-70 px desde la planta de los pies (y = 112) hasta lo alto de la
 *     coronilla (y ≈ 43); la cabeza es de unos 25 px (proporción chibi) y los hombros, con sus
 *     hombreras, abarcan unos 40 px. El bastón sube hasta y ≈ 24: la silueta completa mide 91 px.
 *   - Se ve el PLANO SUPERIOR: la coronilla de pelo y la diadema rodeando el cráneo, los hombros
 *     como una elipse iluminada desde arriba con sus hombreras, el tronco acortado y las botas
 *     vistas desde arriba (anillo dorado de la caña y puntera redondeada) pisando sobre una
 *     huella pequeña, con los pies abiertos hacia fuera en la vista de frente.
 *   - La cara (S) queda en la mitad inferior de la cabeza; la vista N enseña el cogote y el broche
 *     trasero de la diadema; los perfiles E/O muestran la coronilla, el hombro y el paso alargado
 *     en profundidad.
 *
 * El Rey Mono es un diseño propio: pelaje castaño anaranjado, cara y hocico claros, ojos grandes,
 * diadema dorada con voluta y cuenta de jade, túnica roja con cenefa y hombreras de oro, camiseta
 * jade en el escote, pantalón jade, botas de cuero con caña dorada, cola de mono y bastón dorado
 * con abrazaderas rojas (en la mano derecha: a la izquierda del espectador de frente, a la derecha
 * de espaldas, y por delante en los dos perfiles).
 *
 * Los pies se apoyan en y = 112 y el cuerpo va centrado en x = 96 (centro de la casilla ancla:
 * el cuadrado 64..127 de abajo a la derecha).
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

const RAMPA_ORO = ['oro0', 'oro1', 'oro2', 'oro2', 'oro3'];
const RAMPA_ORO_OSC = ['oro0', 'oro0', 'oro1', 'oro1', 'oro2'];

// Paleta del aspecto activo. Sun Wukong es el de por defecto; los PNJ mono (Elder, Village,
// Scout) son el mismo muñeco con otro look: pelaje, ropa, barba, bufanda, bolsa o bastón.
let RAMPA_PELO, RAMPA_PIEL, RAMPA_PIEL_CLARA, RAMPA_PIEL_OSC;
let RAMPA_ROJO, RAMPA_ROJO_OSC, RAMPA_JADE, RAMPA_JADE_OSC, RAMPA_BOTA, RAMPA_BOTA_OSC;
let LOOK = null;
let LT = null;

const LOOK_WUKONG = {
    pelo: ['pelo0', 'pelo1', 'pelo1', 'pelo2', 'pelo3'],
    piel: ['piel0', 'piel1', 'piel1', 'piel2'],
    pielClara: ['piel0', 'piel1', 'piel2', 'piel2'],
    pielOsc: ['piel0', 'piel0', 'piel1', 'piel1'],
    tunic: ['rojo0', 'rojo0', 'rojo1', 'rojo1', 'rojo2'],
    tunicOsc: ['rojo0', 'rojo0', 'rojo0', 'rojo1', 'rojo1'],
    pants: ['hoja0', 'jade0', 'jade0', 'jade1', 'jade1', 'hoja4'],
    pantsOsc: ['hoja0', 'hoja0', 'jade0', 'jade0', 'jade1'],
    boots: ['tierra0', 'tierra1', 'tierra1', 'tierra2', 'arena1'],
    bootsOsc: ['tierra0', 'tierra0', 'tierra1', 'tierra1', 'tierra2'],
    escote: ['jade0', 'jade1', 'hoja4'],
    cuello: 'rojo0',
    cejas: ['pelo0', 'pelo1']
};

function ponerLook(look) {
    const L = look || LOOK_WUKONG;
    RAMPA_PELO = L.pelo;
    RAMPA_PIEL = L.piel;
    RAMPA_PIEL_CLARA = L.pielClara;
    RAMPA_PIEL_OSC = L.pielOsc;
    RAMPA_ROJO = L.tunic;
    RAMPA_ROJO_OSC = L.tunicOsc;
    RAMPA_JADE = L.pants;
    RAMPA_JADE_OSC = L.pantsOsc;
    RAMPA_BOTA = L.boots;
    RAMPA_BOTA_OSC = L.bootsOsc;
    LOOK = L;
    LT = {
        tLuz: L.tunic[4], tMed: L.tunic[3], tOsc: L.tunic[0],
        tOscMed: L.tunicOsc[3],
        piel0: L.piel[0], piel1: L.piel[1], piel2: L.piel[2], pielLuz: L.piel[3],
        pelo0: L.pelo[0], pelo1: L.pelo[1], pelo2: L.pelo[3], peloLuz: L.pelo[4],
        escote0: L.escote[0], escote1: L.escote[1], escote2: L.escote[2],
        cuello: L.cuello || L.tunic[0],
        ceja0: L.cejas[0], ceja1: L.cejas[1],
        cejaLargo: L.cejaLargo || 5,
        cejaLargoLat: L.cejaLargoLat || 6,
        cejaAlto: L.cejaAlto || 2,
        diadema: L.diadema === undefined
            ? { rampa: ['oro3', 'oro2', 'oro1', 'oro0'], cresta: true, broche: true }
            : L.diadema,
        emblemaFrente: L.emblemaFrente !== false,
        emblemaEspalda: L.emblemaEspalda !== false,
        baston: L.baston === undefined ? 'oro' : L.baston,
        bastonTop: L.bastonTop || 28,
        barba: L.barba || null,
        bufanda: L.bufanda || null,
        bolsa: !!L.bolsa,
        fase: 0
    };
}
ponerLook(LOOK_WUKONG);

/** Trazo de discos siguiendo una curva de Bézier (máscara de relleno). */
function masa(capa, puntos, radio, pasos = 18) {
    const pts = bezier(puntos, pasos);
    for (let i = 0; i < pts.length; i++) {
        const t = i / (pts.length - 1);
        const r = typeof radio === 'function' ? radio(t) : radio;
        capa.disco(pts[i][0], pts[i][1], r, 'crema');
    }
}

/** Banda horizontal dorada recortada a la silueta de una capa (cenefa). */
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
            if (opciones.rombos && y > y0 && y < y1 && (x - minX) % 4 === 1) {
                col = 'oro1';
            }
            if (opciones.muesca && y > y0 && y < y1 && (x - minX) % 4 === 0) {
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

/** Hebilla dorada pequeña con piedra de jade. */
function hebilla(capa, cx, cy, ancho = 6, alto = 5, jade = true) {
    const x0 = Math.round(cx - (ancho - 1) / 2);
    const y0 = Math.round(cy - (alto - 1) / 2);
    capa.rect(x0, y0, ancho, alto, 'oro1');
    capa.rect(x0, y0, ancho - 1, 1, 'oro3');
    capa.rect(x0, y0, 1, alto - 1, 'oro2');
    capa.rect(x0 + ancho - 1, y0 + 1, 1, alto - 1, 'oro0');
    capa.rect(x0 + 1, y0 + alto - 1, ancho - 2, 1, 'oro0');
    if (jade) {
        capa.px(x0 + 2, y0 + 1, 'jade1');
        capa.px(x0 + 3, y0 + 1, 'jade1');
        capa.px(x0 + 2, y0 + 2, 'hoja4');
        capa.px(x0 + 3, y0 + 2, 'jade0');
        capa.px(x0 + 2, y0 + 3, 'jade0');
    } else {
        capa.px(x0 + 2, y0 + 2, 'oro3');
        capa.px(x0 + 3, y0 + 2, 'oro3');
    }
}

/** Anillo de cuello visto desde arriba (oro) con el interior en sombra. */
function anilloCuello(capa, cx, cy, rx, ry, interior = 'rojo0') {
    const c = nuevo();
    c.elipse(cx, cy, rx, ry, 'crema');
    c.volumen(['oro0', 'oro1', 'oro1', 'oro2', 'oro3'], { radio: 2.4, dither: 0.2 });
    for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) {
        for (let x = Math.floor(cx - rx - 1); x <= Math.ceil(cx + rx + 1); x++) {
            if (!c.hay(x, y)) {
                continue;
            }
            const nx = (x - cx) / Math.max(1, rx - 2.0);
            const ny = (y - cy) / Math.max(0.8, ry - 1.1);
            if (nx * nx + ny * ny <= 1.0) {
                c.px(x, y, ny < -0.1 ? (interior === 'rojo0' ? 'rojo0' : 'pelo1') : interior);
            }
        }
    }
    capa.poner(c);
}

/** Hombrera dorada elíptica vista desde arriba. */
function hombrera(arte, x, y, rx = 4.6, ry = 3.6, sombra = false) {
    const c = nuevo();
    c.elipse(x, y, rx, ry, 'crema');
    c.volumen(sombra ? RAMPA_ORO_OSC : RAMPA_ORO, { radio: 3, dither: 0.18, sesgo: 0.08 });
    if (!sombra) {
        c.px(Math.round(x - 1), Math.round(y - 1), 'oro3');
        c.px(Math.round(x - 1.6), Math.round(y - 0.4), 'crema');
        c.px(Math.round(x + 1), Math.round(y + 1), 'oro1');
    }
    pegar(arte, c, 'rojo0');
}

// ---------------------------------------------------------------------------
// PIEZAS DE LA CABEZA
// ---------------------------------------------------------------------------

/** Cola de mono: trazo que se afina hacia la punta, con volumen y punta clara. */
function cola(arte, puntos, opciones = {}) {
    const capa = nuevo();
    const pts = bezier(puntos, 40);
    const r0 = opciones.base || 2.5;
    const r1 = opciones.punta || 1.4;
    for (let i = 0; i < pts.length; i++) {
        const t = i / (pts.length - 1);
        const r = r0 + (r1 - r0) * t;
        capa.disco(pts[i][0], pts[i][1], r, 'crema');
    }
    const fin = pts[pts.length - 1];
    capa.disco(fin[0], fin[1], r1 + 0.3, 'crema');
    capa.volumen(opciones.rampa || RAMPA_PELO, { radio: 2.6, dither: 0.25 });
    for (let k = Math.max(0, pts.length - 5); k < pts.length; k += 2) {
        capa.px(Math.round(pts[k][0]), Math.round(pts[k][1]), 'pelo3');
        capa.px(Math.round(pts[k][0]) - 1, Math.round(pts[k][1]) - 1, k > pts.length - 3 ? 'piel1' : 'pelo3');
    }
    arte.poner(capa);
}

/** Oreja redonda de mono. */
function oreja(capa, x, y, r = 4.4) {
    capa.disco(x, y, r + 0.85, 'tinta');
    capa.disco(x, y, r, 'piel0');
    capa.disco(x - 0.4, y - 0.4, r - 0.7, 'piel1');
    capa.disco(x - 0.9, y - 0.9, r - 1.8, 'piel2');
    capa.disco(x + 1.2, y + 1.1, r - 1.8, 'piel0');
    capa.disco(x + 1.4, y + 1.3, r - 2.7, 'pelo1');
}

/** Coronilla de pelo: mechones sobre la diadema (siempre con la luz arriba-izquierda). */
function mechon(arte, oy, dir = 0) {
    const c = nuevo();
    const m = dir;
    const forma = [
        [CX - 9.5 + m * 2, 53 + oy], [CX - 8.6 + m * 2, 47.5 + oy], [CX - 6 + m * 1.6, 49.5 + oy],
        [CX - 3.2 + m, 45.2 + oy], [CX - 0.6 + m * 0.6, 43.4 + oy], [CX + 2.2 + m, 46.4 + oy],
        [CX + 5 + m, 44.8 + oy], [CX + 8 + m * 2, 48.4 + oy], [CX + 9.5 + m * 2, 53 + oy]
    ];
    c.poligono(forma, 'crema');
    c.volumen(RAMPA_PELO, { radio: 3.4, dither: 0.28, sesgo: 0.06 });
    // Brillos del pelaje en las puntas.
    c.px(Math.round(CX - 2.6 + m), Math.round(46.4 + oy), 'pelo3');
    c.px(Math.round(CX - 1.6 + m * 0.8), Math.round(45.2 + oy), 'pelo3');
    c.px(Math.round(CX - 0.4 + m * 0.6), Math.round(44.6 + oy), 'pelo3');
    c.px(Math.round(CX - 7.6 + m * 2), Math.round(48.8 + oy), 'pelo3');
    c.px(Math.round(CX + 4.4 + m), Math.round(46 + oy), 'pelo2');
    c.px(Math.round(CX + 6.8 + m * 2), Math.round(49.4 + oy), 'pelo2');
    arte.poner(c);
}

/** Diadema dorada trazada sobre una curva (3 px de grosor, luz arriba). */
function diadema(capa, curva, opciones = {}) {
    const pts = bezier(curva, 52);
    const ancho = opciones.ancho || 3;
    const D = LT.diadema ? LT.diadema.rampa : ['oro3', 'oro2', 'oro1', 'oro0'];
    for (let i = 0; i < pts.length; i++) {
        const x = Math.round(pts[i][0]);
        const y = Math.round(pts[i][1]);
        capa.px(x, y - 1, D[0]);
        capa.px(x, y, D[1]);
        capa.px(x, y + 1, D[2]);
        if (ancho >= 4) {
            capa.px(x, y + 2, D[3]);
        }
        if (i % 8 === 0) {
            capa.px(x, y, D[2]);
            capa.px(x, y - 1, D[1]);
        }
        if (i % 13 === 5) {
            capa.px(x, y - 1, 'crema');
        }
    }
    for (const k of [0, pts.length - 1]) {
        const x = Math.round(pts[k][0]);
        const y = Math.round(pts[k][1]);
        capa.px(x, y - 1, D[0]);
        capa.px(x, y + 1, D[2]);
        capa.px(x, y + 2, D[3]);
    }
}

/** Ornamento de la diadema: nube dorada en voluta con cuenta de jade (cx, cy = cuenta). */
function ornamentoFrente(arte, cx, cy) {
    if (!LT.diadema) {
        return;
    }
    const c = nuevo();
    if (LT.diadema.cresta !== false) {
        const pix = [
            [-1, -5, 'oro3'], [0, -5, 'oro2'],
            [-2, -4, 'oro2'], [-1, -4, 'oro3'], [0, -4, 'oro3'], [1, -4, 'oro2'],
            [-2, -3, 'oro2'], [-1, -3, 'oro2'], [0, -3, 'oro2'], [1, -3, 'oro2'], [2, -3, 'oro1'],
            [-1, -2, 'oro1'], [0, -2, 'oro2'], [1, -2, 'oro1'],
            [0, -1, 'oro1']
        ];
        for (const [dx, dy, col] of pix) {
            c.px(Math.round(cx + dx), Math.round(cy + dy), col);
        }
    }
    // Cuenta de jade.
    c.disco(cx, cy, 2.0, 'oro0');
    c.disco(cx - 0.1, cy - 0.1, 1.5, 'jade1');
    c.px(Math.round(cx - 1), Math.round(cy - 1), 'hoja4');
    c.px(Math.round(cx + 1), Math.round(cy + 1), 'jade0');
    pegar(arte, c, 'tinta');
}

/** Ojo grande y expresivo a la nueva escala. */
function ojo(capa, x, y, mirandoX = 0) {
    capa.elipse(x, y, 3.0, 3.6, LT.pelo0);
    capa.elipse(x, y + 0.1, 2.4, 3.0, 'crema');
    capa.px(Math.round(x + 1.4), Math.round(y + 1.8), 'piedra3');
    capa.px(Math.round(x + 0.4), Math.round(y + 2.4), 'piedra3');
    const ix = x + mirandoX;
    const iy = y + 0.5;
    capa.disco(ix, iy, 1.8, LT.pelo0);
    capa.disco(ix, iy, 1.15, 'tinta');
    capa.px(Math.round(ix - 1.2), Math.round(iy - 1.4), 'crema');
    capa.px(Math.round(ix - 1.7), Math.round(iy - 0.6), 'crema');
}

// ---------------------------------------------------------------------------
// BOTAS Y PIERNAS
// ---------------------------------------------------------------------------

/** Bota de frente/espaldas vista desde arriba: caña dorada elíptica y puntera redonda. */
function botaFrontal(capa, bx, pie, lado, sombra = false) {
    const cy = pie - 12; // centro del anillo de la caña
    const b = nuevo();
    // caña
    b.rectRedondo(bx - 4.3, cy - 1, 8.6, 8.5, 2.4, 'crema');
    // pie (puntera redondeada, ligeramente hacia fuera)
    b.elipse(bx + lado * 1.2, pie - 4.6, 5.4, 4.7, 'crema');
    b.volumen(sombra ? RAMPA_BOTA_OSC : RAMPA_BOTA, { radio: 4, dither: 0.3 });
    // anillo de la caña: oro con el orificio donde entra el pantalón
    for (let y = Math.floor(cy - 3); y <= Math.ceil(cy + 3); y++) {
        for (let x = Math.floor(bx - 6); x <= Math.ceil(bx + 6); x++) {
            if (!b.hay(x, y)) {
                continue;
            }
            const nx = (x - bx) / 4.6, ny = (y - cy) / 2.7;
            const d = nx * nx + ny * ny;
            if (d <= 1.0 && d >= 0.3) {
                b.px(x, y, (y - cy) < -0.6 ? 'oro3' : (y - cy) < 0.6 ? 'oro2' : 'oro1');
            } else if (d < 0.3) {
                b.px(x, y, (y - cy) < 0 ? RAMPA_JADE[3] : RAMPA_JADE[2]);
            }
        }
    }
    // suela (últimas filas de la puntera)
    for (let x = Math.floor(bx - 9); x <= Math.ceil(bx + 10); x++) {
        let maxY = -1;
        for (let y = Math.round(pie); y >= pie - 4; y--) {
            if (b.hay(x, y)) {
                maxY = y;
                break;
            }
        }
        if (maxY >= 0) {
            b.px(x, maxY, 'tierra0');
            if (maxY >= pie - 1 && b.hay(x, maxY - 1)) {
                b.px(x, maxY - 1, 'tierra0');
            }
        }
    }
    // brillo de la puntera (borde alto que mira arriba-izquierda)
    const fcx = bx + lado * 1.2;
    for (let x = Math.floor(fcx - 5); x <= Math.ceil(fcx + 5); x++) {
        for (let y = Math.floor(pie - 9); y <= Math.ceil(pie - 5); y++) {
            if (b.hay(x, y) && !b.hay(x, y - 1)) {
                if (x <= fcx + 1.5) {
                    b.px(x, y, 'arena1');
                    if (x <= fcx - 1 && b.hay(x, y + 1)) {
                        b.px(x, y + 1, 'tierra2');
                    }
                }
                break;
            }
        }
    }
    capa.poner(b);
}

/** Pierna de frente o de espaldas. */
function piernaFrontal(arte, bx, pie, oy, lado, levantada, espalda) {
    const yCadera = 86 + oy;
    const yBota = pie - 13;
    const pant = nuevo();
    pant.rectRedondo(bx - 4.0, yCadera, 8.0, Math.max(3, yBota - yCadera + 3), 2.6, 'crema');
    if (levantada) {
        pant.disco(bx + lado * 0.6, (yCadera + yBota) / 2 + 1.5, 4.2, 'crema');
    }
    pant.volumen(levantada ? RAMPA_JADE : RAMPA_JADE, { radio: 3, dither: 0.25 });
    if (levantada) {
        // pliegue de la rodilla doblada
        for (let k = 0; k < 3; k++) {
            pant.px(Math.round(bx + lado * 1.5 - lado * k * 0.6), Math.round((yCadera + yBota) / 2 + 1.5 + k * 0.4), RAMPA_JADE[0]);
        }
    }
    pegar(arte, pant);
    const b = nuevo();
    botaFrontal(b, bx, pie, lado, espalda);
    pegar(arte, b);
}

/** Bota de perfil vista desde arriba: talón con anillo dorado y puntera alargada. */
function botaLateral(capa, fx, pie, dir, cercana) {
    const b = nuevo();
    const cufX = fx - dir * 1.8;
    const cufY = pie - 9.8;
    const toeX = fx + dir * 1.8;
    const toeY = pie - 4.7;
    b.elipse(toeX, toeY, 5.3, 4.5, 'crema');
    for (let k = 0; k <= 6; k++) {
        const t = k / 6;
        b.disco(cufX + (toeX - cufX) * t, cufY + (toeY - cufY) * t, 3.9 + t * 0.85, 'crema');
    }
    b.elipse(cufX, cufY, 4.2, 3.1, 'crema');
    b.volumen(cercana ? RAMPA_BOTA : RAMPA_BOTA_OSC, { radio: 4, dither: 0.3 });
    // anillo de la caña
    for (let y = Math.floor(cufY - 3); y <= Math.ceil(cufY + 3); y++) {
        for (let x = Math.floor(cufX - 5); x <= Math.ceil(cufX + 5); x++) {
            if (!b.hay(x, y)) {
                continue;
            }
            const nx = (x - cufX) / 4.1, ny = (y - cufY) / 2.9;
            const d = nx * nx + ny * ny;
            if (d <= 1.0 && d >= 0.3) {
                b.px(x, y, (y - cufY) < -0.6 ? 'oro3' : (y - cufY) < 0.6 ? 'oro2' : 'oro1');
            } else if (d < 0.3) {
                b.px(x, y, (y - cufY) < 0 ? RAMPA_JADE[3] : RAMPA_JADE[2]);
            }
        }
    }
    // suela
    for (let x = Math.floor(fx - 9); x <= Math.ceil(fx + 9); x++) {
        let maxY = -1;
        for (let y = Math.round(pie); y >= pie - 4; y--) {
            if (b.hay(x, y)) {
                maxY = y;
                break;
            }
        }
        if (maxY >= 0) {
            b.px(x, maxY, 'tierra0');
            if (maxY >= pie - 1 && b.hay(x, maxY - 1)) {
                b.px(x, maxY - 1, 'tierra0');
            }
        }
    }
    // brillo de la puntera
    for (let x = Math.floor(fx - 4); x <= Math.ceil(fx + 6); x++) {
        for (let y = Math.floor(pie - 9.5); y <= Math.ceil(pie - 5); y++) {
            if (b.hay(x, y) && !b.hay(x, y - 1)) {
                if (x <= toeX + 2) {
                    b.px(x, y, cercana ? 'arena1' : 'tierra2');
                }
                break;
            }
        }
    }
    capa.poner(b);
}

/** Pierna de perfil con zancada vista desde arriba (huella corta en profundidad). */
function piernaLateral(arte, dir, frame, cercana, oy) {
    const X = (v) => CX + dir * v;
    let f, pie;
    if (frame === 0) {
        f = cercana ? 2.6 : -3.2;
        pie = PIES;
    } else if (frame === 1) {
        if (cercana) { f = 4.6; pie = PIES; } else { f = -4.6; pie = PIES - 4; }
    } else {
        if (cercana) { f = -4.2; pie = PIES - 4; } else { f = 4.0; pie = PIES; }
    }
    const caderaX = X(cercana ? 1.0 : -1.0);
    const caderaY = 87 + oy;
    const tobilloX = X(f - 1.2);
    const tobilloY = pie - 10;
    const pant = nuevo();
    const curva = bezier([[caderaX, caderaY - 1], [(caderaX + tobilloX) / 2 + dir * 0.6, (caderaY + tobilloY) / 2 + 0.4], [tobilloX, tobilloY]], 16);
    for (const [x, y] of curva) {
        pant.disco(x, y, 3.7, 'crema');
    }
    pant.volumen(cercana ? RAMPA_JADE : RAMPA_JADE_OSC, { radio: 3, dither: 0.25 });
    pegar(arte, pant);
    const b = nuevo();
    botaLateral(b, X(f), pie, dir, cercana);
    pegar(arte, b);
}

// ---------------------------------------------------------------------------
// TRONCO, BRAZOS Y BASTÓN
// ---------------------------------------------------------------------------

/** Tronco de frente (S) o de espaldas (N): hombros como plano superior, tronco corto. */
function torsoFrontal(arte, oy, espalda) {
    const t = nuevo();
    const forma = [
        [82, 68.5 + oy], [110, 68.5 + oy], [108.5, 77 + oy], [106.5, 84 + oy],
        [110.5, 90 + oy], [81.5, 90 + oy], [85.5, 84 + oy], [83.5, 77 + oy]
    ];
    t.poligono(forma, 'crema');
    t.disco(84.5, 71 + oy, 4.6, 'crema');
    t.disco(107.5, 71 + oy, 4.6, 'crema');
    t.volumen(RAMPA_ROJO, { radio: 7, dither: 0.35, sesgo: 0.05 });

    // Plano superior de los hombros: elipse iluminada desde arriba.
    for (let y = Math.floor(66 + oy); y <= Math.ceil(77 + oy); y++) {
        for (let x = 78; x <= 114; x++) {
            if (!t.hay(x, y)) {
                continue;
            }
            const nx = (x - CX) / 15.2;
            const ny = (y - (71.2 + oy)) / 4.9;
            if (nx * nx + ny * ny <= 1.0) {
                const luz = (CX - x) * 0.035 + (70.6 + oy - y) * 0.13;
                if (ny < 0.12) {
                    t.px(x, y, luz > -0.12 ? LT.tLuz : LT.tMed);
                } else if (ny < 0.45 && luz > 0.12) {
                    t.px(x, y, LT.tLuz);
                }
            }
        }
    }
    // Pliegue que separa el plano de los hombros del pecho.
    for (let x = 84; x <= 108; x++) {
        const y = 76 + oy + (Math.abs(x - CX) > 8 ? 1 : 0);
        if (t.hay(x, y) && ((x + 128) % 3 !== 0 || Math.abs(x - CX) < 4)) {
            t.px(x, y, LT.tOsc);
        } else if (t.hay(x, y)) {
            t.px(x, y, LT.tMed);
        }
    }

    // Anillo del cuello.
    anilloCuello(t, CX, 68.2 + oy, 7.4, 3.2, espalda ? LT.pelo1 : LT.cuello);

    if (!espalda) {
        // Escote en V con camiseta jade (corto por la perspectiva).
        t.poligono([[92.6, 70.6 + oy], [99.4, 70.6 + oy], [CX, 76.6 + oy]], LT.escote0);
        t.poligono([[92.6, 70.6 + oy], [CX, 70.6 + oy], [CX, 76.6 + oy]], LT.escote1);
        for (const [dx, dy] of [[-2.6, 2], [-1.8, 4], [-1, 5.6]]) {
            t.px(Math.round(CX + dx), Math.round(70.6 + oy + dy), LT.escote2);
        }
        // Ribete dorado en V.
        t.linea(93.4, 70.4 + oy, 95.8, 75.6 + oy, 'oro2', 2);
        t.linea(98.6, 70.4 + oy, 96.2, 75.6 + oy, 'oro1', 2);
        t.linea(93.2, 70.4 + oy, 95.2, 74.4 + oy, 'oro3', 1);
    } else {
        // Cuello de la túnica por detrás.
        for (let x = 89; x <= 103; x++) {
            const y = 69 + oy + Math.round(Math.cos((x - CX) / 8.5 * 1.5) * 1.2);
            t.px(x, y, 'oro3');
            t.px(x, y + 1, 'oro2');
            t.px(x, y + 2, 'oro1');
        }
    }

    // Cenefa dorada del bajo.
    bandaOro(t, 86 + oy, 89 + oy, { rombos: !espalda, muesca: espalda });
    // Cinturón de cuero y hebilla.
    bandaCuero(t, 82 + oy, 85 + oy);
    if (!espalda) {
        hebilla(t, CX, 83.5 + oy, 6, 5, true);
    } else {
        t.rect(93, 82 + oy, 6, 4, 'oro1');
        t.rect(93, 82 + oy, 5, 1, 'oro3');
        t.rect(98, 83 + oy, 1, 3, 'oro0');
        t.rect(95, 83 + oy, 2, 2, 'jade1');
        t.px(95, 83 + oy, 'hoja4');
    }

    // Emblema del pecho / de la espalda.
    if (!espalda && LT.emblemaFrente) {
        const cy = 79.2 + oy;
        t.disco(CX, cy, 2.9, 'rojo0');
        t.disco(CX, cy, 2.4, 'oro1');
        t.disco(CX - 0.3, cy - 0.3, 1.9, 'oro2');
        t.px(95, cy - 1, 'oro3');
        t.px(94, cy - 1, 'oro3');
        t.px(CX, cy, 'rojo0');
        t.px(CX + 1, cy + 1, 'oro0');
        t.px(CX - 1, cy + 1, 'oro3');
        for (const s of [-1, 1]) {
            t.px(CX + s * 4, cy, 'oro2');
            t.px(CX + s * 5, cy - 1, 'oro3');
            t.px(CX + s * 5, cy + 1, 'oro1');
        }
    } else if (espalda && LT.emblemaEspalda) {
        const cy = 78.8 + oy;
        t.disco(CX, cy, 2.5, 'rojo0');
        t.disco(CX, cy, 2.0, 'oro1');
        t.disco(CX - 0.3, cy - 0.3, 1.5, 'oro2');
        t.px(95, cy - 1, 'oro3');
        for (const s of [-1, 1]) {
            t.disco(CX + s * 3.8, cy + 0.5, 1.8, 'rojo0');
            t.disco(CX + s * 3.8, cy + 0.3, 1.4, 'oro1');
            t.disco(CX + s * 3.8 - 0.2, cy - 0.1, 0.9, 'oro2');
        }
        for (let k = 0; k < 9; k++) {
            const x = 92 + k;
            const y = cy + 3.2 + Math.round(Math.sin(k * 0.85) * 0.9);
            t.px(x, y, 'oro2');
            if (k % 3 === 0) {
                t.px(x, y, 'oro3');
            }
            t.px(x, y + 1, 'oro0');
        }
    }
    if (LT.bolsa) {
        dibujarBolsa(t, oy, espalda);
    }
    if (LT.bufanda) {
        dibujarBufandaFrontal(t, oy, espalda);
    }
    pegar(arte, t);
}

/** Tronco de perfil: hombro redondeado con plano superior iluminado. */
function torsoLateral(arte, dir, oy) {
    const X = (v) => CX + dir * v;
    const t = nuevo();
    t.poligono([
        [X(-9.4), 68.6 + oy], [X(9.0), 69.6 + oy], [X(8.2), 76 + oy], [X(8.6), 84 + oy],
        [X(11), 90 + oy], [X(-11), 90 + oy], [X(-8.6), 84 + oy], [X(-9.2), 76 + oy]
    ], 'crema');
    t.disco(X(0.6), 72 + oy, 6.0, 'crema');
    t.volumen(RAMPA_ROJO, { radio: 7, dither: 0.35, sesgo: 0.05 });

    // Plano superior del hombro.
    const sx0 = X(0.4), sy0 = 71.2 + oy;
    for (let y = Math.floor(sy0 - 4.4); y <= Math.ceil(sy0 + 4.6); y++) {
        for (let x = Math.floor(sx0 - 9); x <= Math.ceil(sx0 + 9); x++) {
            if (!t.hay(x, y)) {
                continue;
            }
            const nx = (x - sx0) / 8.6, ny = (y - sy0) / 4.1;
            if (nx * nx + ny * ny <= 1.0 && ny < 0.22) {
                const luz = (sx0 - x) * 0.045 + (sy0 - y) * 0.14;
                t.px(x, y, luz > -0.1 ? LT.tLuz : LT.tMed);
            }
        }
    }
    // Pliegue bajo el hombro.
    for (let x = Math.floor(X(-7.6)); x <= Math.ceil(X(7.2)); x++) {
        const y = 76 + oy;
        if (t.hay(x, y) && ((x + 128) % 3 !== 0 || Math.abs(x - X(0)) < 3)) {
            t.px(x, y, LT.tOsc);
        } else if (t.hay(x, y)) {
            t.px(x, y, LT.tMed);
        }
    }

    // Anillo del cuello (se ve la mitad delantera; la cabeza tapa el resto).
    anilloCuello(t, X(2.0), 67.8 + oy, 5.8, 2.8, LT.cuello);

    // Cenefa, cinturón y hebilla.
    bandaOro(t, 86 + oy, 89 + oy, { muesca: true });
    bandaCuero(t, 82 + oy, 85 + oy);
    hebilla(t, X(5.0), 83.5 + oy, 5, 4, false);
    // Voluta dorada en el costado del pecho.
    const ex = Math.round(X(3.0)), ey = Math.round(79.0 + oy);
    t.disco(ex, ey, 2.7, LT.tOsc);
    t.disco(ex, ey, 2.2, 'oro1');
    t.disco(ex - 0.3, ey - 0.3, 1.6, 'oro2');
    t.px(ex - 1, ey - 1, 'oro3');
    t.px(ex + 1, ey + 1, 'oro0');
    t.px(ex, ey, 'jade1');
    if (LT.bolsa) {
        dibujarBolsaLateral(t, dir, oy);
    }
    if (LT.bufanda) {
        dibujarBufandaLateral(t, dir, oy);
    }
    pegar(arte, t);
}

/** Brazo que sujeta el bastón, de frente (S) o de espaldas (N). */
function brazoBastonFrente(arte, oy, lado, sx) {
    const hombroX = CX + lado * 13.2;
    const hombroY = 74.2 + oy;
    const manoX = sx - lado * 3.4 - lado * (lado > 0 ? 0.6 : 0) + lado * 0.2;
    const manoY = 85.0 + oy;
    const codoX = (hombroX + manoX) / 2 + lado * 0.5;
    const codoY = (hombroY + manoY) / 2 + 0.3;
    const munecaX = manoX + lado * 0.25;
    const munecaY = manoY - 2.6;
    const brazo = nuevo();
    masa(brazo, [[hombroX, hombroY], [codoX, codoY], [munecaX, munecaY]], 2.9, 18);
    brazo.volumen(RAMPA_ROJO, { radio: 3, dither: 0.25 });
    const puno = nuevo();
    puno.disco(munecaX, munecaY, 2.9, 'crema');
    puno.volumen(RAMPA_ORO, { radio: 2.3, dither: 0.18 });
    brazo.poner(puno);
    const mano = nuevo();
    mano.disco(manoX, manoY, 2.7, 'crema');
    mano.volumen(RAMPA_PIEL, { radio: 2.2, dither: 0.2 });
    brazo.poner(mano);
    pegar(arte, brazo, LT.tOsc);
    // Dedos por delante del bastón.
    const dedos = nuevo();
    const fx = sx - lado * 0.2;
    dedos.disco(fx, manoY - 1.5, 1.5, LT.piel1);
    dedos.disco(fx, manoY + 1.2, 1.5, LT.piel1);
    dedos.px(Math.round(fx) - 1, Math.round(manoY - 2.1), LT.pielLuz);
    dedos.px(Math.round(fx) - 1, Math.round(manoY + 0.6), LT.pielLuz);
    pegar(arte, dedos, 'tinta');
    return hombroX;
}

/** Brazo libre, de frente (S) o de espaldas (N). */
function brazoLibreFrente(arte, oy, lado, manoX, manoY) {
    const hombroX = CX + lado * 13.2;
    const hombroY = 74.0 + oy;
    const codoX = (hombroX + manoX) / 2 + lado * 1.2;
    const codoY = (hombroY + manoY) / 2 + 0.9;
    const munecaX = manoX + (codoX - manoX) * 0.25;
    const munecaY = manoY + (codoY - manoY) * 0.25;
    const brazo = nuevo();
    masa(brazo, [[hombroX, hombroY], [codoX, codoY], [munecaX, munecaY]], 2.8, 18);
    brazo.volumen(RAMPA_ROJO, { radio: 3, dither: 0.25 });
    const puno = nuevo();
    puno.disco(munecaX, munecaY, 2.8, 'crema');
    puno.volumen(RAMPA_ORO, { radio: 2.3, dither: 0.18 });
    brazo.poner(puno);
    const mano = nuevo();
    mano.disco(manoX, manoY, 2.6, 'crema');
    mano.volumen(RAMPA_PIEL, { radio: 2.2, dither: 0.2 });
    brazo.poner(mano);
    pegar(arte, brazo, LT.tOsc);
    return hombroX;
}

/** Brazo de perfil. Devuelve la posición de la hombrera para dibujarla después del tronco. */
function brazoLateral(arte, dir, oy, tipo, frame, cercano) {
    const X = (v) => CX + dir * v;
    let hombro, codo, muneca, mano;
    if (tipo === 'baston') {
        hombro = [X(cercano ? 1.8 : 0.4), 73.6 + oy];
        codo = [X(8.2), 78.0 + oy];
        muneca = [X(11.8), 82.0 + oy];
        mano = [X(13.8), 84.4 + oy];
    } else {
        hombro = [X(cercano ? -0.6 : 1.0), 73.6 + oy];
        let f = cercano ? -0.4 : 0.2, my = 86.4 + oy;
        if (cercano) {
            // Brazo libre del lado cercano (perfil O): se balancea por delante del tronco.
            if (frame === 1) { f = 5.8; my = 84.2 + oy; }
            else if (frame === 2) { f = -6.0; my = 85.4 + oy; }
        } else {
            // Brazo libre del lado lejano (perfil E): asoma por delante o por detrás del tronco.
            if (frame === 1) { f = 11.6; my = 88.6 + oy; }
            else if (frame === 2) { f = -10.6; my = 88.0 + oy; }
        }
        mano = [X(f), my];
        codo = [(hombro[0] + mano[0]) / 2 + dir * 0.4, (hombro[1] + mano[1]) / 2 + 1.2];
        muneca = [mano[0] + (codo[0] - mano[0]) * 0.25, mano[1] + (codo[1] - mano[1]) * 0.25];
    }
    const brazo = nuevo();
    const curva = bezier([hombro, codo, muneca], 18);
    for (const [x, y] of curva) {
        brazo.disco(x, y, 2.9, 'crema');
    }
    brazo.volumen(cercano ? RAMPA_ROJO : RAMPA_ROJO_OSC, { radio: 3, dither: 0.25 });
    const puno = nuevo();
    puno.disco(muneca[0], muneca[1], 2.8, 'crema');
    puno.volumen(cercano ? RAMPA_ORO : RAMPA_ORO_OSC, { radio: 2.2, dither: 0.18 });
    brazo.poner(puno);
    const capaMano = nuevo();
    capaMano.disco(mano[0], mano[1], 2.6, 'crema');
    capaMano.volumen(cercano ? RAMPA_PIEL : RAMPA_PIEL_OSC, { radio: 2.2, dither: 0.2 });
    brazo.poner(capaMano);
    pegar(arte, brazo, cercano ? LT.tOsc : null);
    if (tipo === 'baston') {
        const dedos = nuevo();
        const gx = X(15.6), gy = 83.6 + oy;
        dedos.disco(gx, gy, 1.5, cercano ? LT.piel1 : LT.piel0);
        dedos.disco(gx + dir * 0.2, gy + 2.6, 1.5, cercano ? LT.piel1 : LT.piel0);
        if (cercano) {
            dedos.px(Math.round(gx) - (dir > 0 ? 1 : 0), Math.round(gy - 1), LT.pielLuz);
        }
        pegar(arte, dedos, 'tinta');
    }
}

/** Bastón dorado con abrazaderas rojas (más corto, proporcionado al cuerpo pequeño). */
function baston(arte, sx) {
    const capa = nuevo();
    const top = 28, bottom = 112;
    capa.rect(sx - 2, top + 2, 4, bottom - top - 4, 'crema');
    capa.disco(sx - 0.5, top + 2.2, 2.8, 'crema');
    capa.disco(sx - 0.5, bottom - 2.2, 2.8, 'crema');
    capa.volumen(['oro0', 'oro1', 'oro2', 'oro2', 'oro3'], { radio: 2.2, dither: 0.18 });
    for (const [y0, y1] of [[top + 5, top + 8], [bottom - 9, bottom - 6]]) {
        for (let y = y0; y <= y1; y++) {
            for (let x = sx - 3; x <= sx + 2; x++) {
                if (!capa.hay(x, y)) {
                    continue;
                }
                const rel = (x - (sx - 3)) / 5;
                capa.px(x, y, rel < 0.25 ? 'rojo2' : rel < 0.62 ? 'rojo1' : 'rojo0');
            }
        }
        for (const y of [y0 - 1, y1 + 1]) {
            for (let x = sx - 2; x <= sx + 1; x++) {
                if (capa.hay(x, y)) {
                    capa.px(x, y, x <= sx - 1 ? 'oro3' : 'oro1');
                }
            }
        }
        capa.px(sx - 1, y0 + 1, 'oro3');
    }
    for (let y = top + 10; y < bottom - 10; y++) {
        if (capa.hay(sx - 1, y)) {
            capa.px(sx - 1, y, 'oro3');
        }
        if (capa.hay(sx, y) && y % 6 === 0) {
            capa.px(sx, y, 'oro1');
        }
    }
    pegar(arte, capa, 'tinta');
}

// ---------------------------------------------------------------------------
// EXTRAS DE LOS PNJ MONO (bastón de madera, barba, bufanda, bolsa)
// ---------------------------------------------------------------------------

/** Bastón de madera corto (bastón de caminante del anciano). */
function bastonMadera(arte, sx) {
    const top = LT.bastonTop, bottom = 113;
    const c = nuevo();
    c.rect(sx - 1, top + 2, 3, bottom - top - 2, 'crema');
    c.disco(sx, top + 2.2, 2.4, 'crema');
    c.disco(sx + 1.6, top + 1.6, 1.6, 'crema');
    c.volumen(['tierra0', 'tierra1', 'tierra1', 'tierra2', 'arena1'], { radio: 2.2, dither: 0.2 });
    for (let y = top + 6; y < bottom - 3; y += 5) {
        c.px(sx, y, 'tierra1');
        c.px(sx - 1, y + 2, 'tierra2');
    }
    pegar(arte, c, 'tinta');
}

/** Barba larga de anciano, de frente. */
function dibujarBarbaFrente(arte, oy) {
    const B = LT.barba;
    const c = nuevo();
    c.elipse(CX, 73.4 + oy, 6.6, 5.2, 'crema');
    c.poligono([[CX - 6.2, 71.5 + oy], [CX + 6.2, 71.5 + oy], [CX + 4.4, 79 + oy], [CX, 86.5 + oy], [CX - 4.4, 79 + oy]], 'crema');
    c.volumen(B, { radio: 5, dither: 0.3 });
    for (const s of [-1, 1]) {
        for (let k = 0; k < 4; k++) {
            c.px(Math.round(CX + s * (3.2 + k)), Math.round(66.4 + oy + k * 0.25), k < 2 ? B[4] : B[3]);
        }
        c.px(Math.round(CX + s * 6), Math.round(67.6 + oy), B[2]);
    }
    for (const [dx, y0, y1, col] of [[-3, 71, 78, B[3]], [-1, 72, 81, B[2]], [1, 72, 82, B[3]], [3, 71, 78, B[2]], [0, 76, 84, B[4]]]) {
        for (let y = y0; y <= y1; y++) {
            c.px(CX + dx, Math.round(y + oy), col);
        }
    }
    pegar(arte, c, null);
}

/** Barba larga de anciano, de perfil. */
function dibujarBarbaLateral(arte, dir, oy) {
    const X = (v) => CX + dir * v;
    const B = LT.barba;
    const c = nuevo();
    c.elipse(X(7.4), 73.6 + oy, 4.8, 5.0, 'crema');
    c.poligono([[X(3.0), 72 + oy], [X(11.8), 72 + oy], [X(11.0), 77.5 + oy], [X(8.6), 83 + oy], [X(6.0), 80 + oy], [X(3.8), 76 + oy]], 'crema');
    c.volumen(B, { radio: 4, dither: 0.3 });
    for (let k = 0; k < 4; k++) {
        c.px(Math.round(X(10.2 + k * 0.85)), Math.round(65.6 + oy + k * 0.22), k < 2 ? B[4] : B[3]);
    }
    for (const [fx, y0, y1, col] of [[4.6, 71, 78, B[3]], [6.8, 71, 81, B[2]], [8.8, 71, 82, B[4]], [10.6, 71, 77, B[3]]]) {
        for (let y = y0; y <= y1; y++) {
            c.px(Math.round(X(fx)), Math.round(y + oy), col);
        }
    }
    pegar(arte, c, null);
}

/** Bufanda anudada al cuello, de frente (S) o de espaldas (N). */
function dibujarBufandaFrontal(capa, oy, espalda) {
    const RB = LT.bufanda;
    const fase = LT.fase;
    const anillo = nuevo();
    anillo.elipse(CX, 69.2 + oy, 9.6, 4.4, 'crema');
    for (let y = Math.floor(64 + oy); y <= Math.ceil(74 + oy); y++) {
        for (let x = CX - 12; x <= CX + 12; x++) {
            if (!anillo.hay(x, y)) {
                continue;
            }
            const nx = (x - CX) / 6.4, ny = (y - (69.0 + oy)) / 2.4;
            if (nx * nx + ny * ny < 1.0) {
                anillo.borrar(x, y);
            }
        }
    }
    anillo.volumen(RB, { radio: 3.2, dither: 0.25, sesgo: 0.05 });
    capa.poner(anillo.contorno(RB[0]));
    capa.poner(anillo);
    const cola = nuevo();
    const sx = [0, 0.9, -0.8][fase] || 0;
    if (!espalda) {
        masa(cola, [[CX - 8.2, 70.6 + oy], [CX - 9.4 + sx, 75.4 + oy], [CX - 8.2 + sx * 1.6, 81.2 + oy]], (t) => 2.3 - t * 0.7, 16);
    } else {
        masa(cola, [[CX + 6.4, 70.2 + oy], [CX + 10 + sx, 73.2 + oy], [CX + 12.8 + sx * 1.6, 78.4 + oy]], (t) => 2.2 - t * 0.6, 16);
        masa(cola, [[CX + 5.2, 70.8 + oy], [CX + 8.8 + sx * 0.6, 75.4 + oy], [CX + 9.2 + sx, 80.0 + oy]], (t) => 1.8 - t * 0.3, 12);
    }
    cola.volumen(RB, { radio: 2.6, dither: 0.2 });
    capa.poner(cola.contorno(RB[0]));
    capa.poner(cola);
}

/** Bufanda de perfil: anillo al cuello y punta ondeando hacia atrás. */
function dibujarBufandaLateral(capa, dir, oy) {
    const X = (v) => CX + dir * v;
    const RB = LT.bufanda;
    const fase = LT.fase;
    const anillo = nuevo();
    anillo.elipse(X(1.4), 69.0 + oy, 7.2, 3.8, 'crema');
    const xs = [X(-7), X(9)];
    for (let y = Math.floor(64 + oy); y <= Math.ceil(74 + oy); y++) {
        for (let x = Math.min(xs[0], xs[1]); x <= Math.max(xs[0], xs[1]); x++) {
            if (!anillo.hay(x, y)) {
                continue;
            }
            const nx = (x - X(1.8)) / 4.2, ny = (y - (68.8 + oy)) / 1.9;
            if (nx * nx + ny * ny < 1.0) {
                anillo.borrar(x, y);
            }
        }
    }
    anillo.volumen(RB, { radio: 3, dither: 0.25, sesgo: 0.05 });
    capa.poner(anillo.contorno(RB[0]));
    capa.poner(anillo);
    const ola = [0, -1.4, 1.2][fase] || 0;
    const cola = nuevo();
    masa(cola, [[X(-2.4), 70.0 + oy], [X(-7.4), 71.2 + oy + ola], [X(-11.8), 68.6 + oy + ola * 1.5]], (t) => 2.2 - t * 0.6, 16);
    cola.volumen(RB, { radio: 2.6, dither: 0.2 });
    capa.poner(cola.contorno(RB[0]));
    capa.poner(cola);
}

/** Bolsa de viaje colgada de una correa cruzada, de frente o de espaldas. */
function dibujarBolsa(capa, oy, espalda) {
    const x0 = espalda ? CX + 9.5 : CX - 9.5, x1 = espalda ? CX - 8.5 : CX + 8.5;
    for (let k = 0; k <= 22; k++) {
        const t = k / 22;
        const x = Math.round(x0 + (x1 - x0) * t);
        const y = Math.round(70.0 + oy + 15.5 * t);
        if (!capa.hay(x, y)) {
            continue;
        }
        capa.px(x, y, 'tierra1');
        capa.px(x, y + 1, 'tierra0');
        if (k % 6 === 2) {
            capa.px(x, y, 'arena1');
        }
    }
    const bx = espalda ? CX - 15.2 : CX + 6.2;
    const by = 79.4 + oy;
    const b = nuevo();
    b.rectRedondo(bx, by, 9, 9, 2.6, 'crema');
    b.volumen(['tierra0', 'tierra1', 'tierra1', 'tierra2', 'arena1'], { radio: 3.2, dither: 0.25 });
    for (let x = Math.round(bx) + 1; x <= Math.round(bx) + 7; x++) {
        b.px(x, Math.round(by + 1), 'arena1');
        b.px(x, Math.round(by + 2), 'tierra2');
        b.px(x, Math.round(by + 3), 'tierra0');
    }
    b.rect(Math.round(bx) + 3, Math.round(by + 4), 3, 2, 'oro2');
    b.px(Math.round(bx) + 3, Math.round(by + 4), 'oro3');
    b.px(Math.round(bx) + 5, Math.round(by + 5), 'oro0');
    pegar(capa, b, 'tinta');
}

/** Bolsa de viaje de perfil. */
function dibujarBolsaLateral(capa, dir, oy) {
    const X = (v) => CX + dir * v;
    for (let k = 0; k <= 16; k++) {
        const t = k / 16;
        const x = Math.round(X(1.0 - 3.4 * t));
        const y = Math.round(72.5 + oy + 11 * t);
        if (!capa.hay(x, y)) {
            continue;
        }
        capa.px(x, y, 'tierra1');
        capa.px(x, y + 1, 'tierra0');
    }
    const bx = Math.round(X(-4.4)) - 4.2, by = 79.6 + oy;
    const b = nuevo();
    b.rectRedondo(bx, by, 8.6, 9, 2.6, 'crema');
    b.volumen(['tierra0', 'tierra1', 'tierra1', 'tierra2', 'arena1'], { radio: 3.2, dither: 0.25 });
    for (let x = Math.round(bx) + 1; x <= Math.round(bx) + 7; x++) {
        b.px(x, Math.round(by + 1), 'arena1');
        b.px(x, Math.round(by + 2), 'tierra2');
        b.px(x, Math.round(by + 3), 'tierra0');
    }
    b.rect(Math.round(bx) + 3, Math.round(by + 4), 3, 2, 'oro2');
    b.px(Math.round(bx) + 3, Math.round(by + 4), 'oro3');
    b.px(Math.round(bx) + 5, Math.round(by + 5), 'oro0');
    pegar(capa, b, 'tinta');
}

// ---------------------------------------------------------------------------
// CABEZAS
// ---------------------------------------------------------------------------

/** Cabeza de frente (S): coronilla y diadema arriba, cara en la mitad inferior. */
function cabezaFrente(arte, oy) {
    const orejas = nuevo();
    oreja(orejas, CX - 13.4, 60.2 + oy, 4.4);
    oreja(orejas, CX + 13.4, 60.2 + oy, 4.4);
    pegar(arte, orejas);

    const pelo = nuevo();
    pelo.elipse(CX, 57.3 + oy, 12.2, 11.7, 'crema');
    pelo.disco(CX - 9.0, 62.2 + oy, 4.3, 'crema');
    pelo.disco(CX + 9.0, 62.2 + oy, 4.3, 'crema');
    pelo.volumen(RAMPA_PELO, { radio: 6.5, dither: 0.32 });
    pegar(arte, pelo);

    mechon(arte, oy);

    // Cara clara en forma de corazón, baja (frente despejada por la vista picada).
    const cara = nuevo();
    cara.elipse(CX - 3.8, 59.7 + oy, 6.8, 6.9, 'crema');
    cara.elipse(CX + 3.8, 59.7 + oy, 6.8, 6.9, 'crema');
    cara.elipse(CX, 63.2 + oy, 7.6, 5.4, 'crema');
    cara.volumen(RAMPA_PIEL, { radio: 3, dither: 0.22 });
    pegar(arte, cara);

    // Hocico.
    const hocico = nuevo();
    hocico.elipse(CX, 64.9 + oy, 5.2, 3.6, 'crema');
    hocico.volumen(RAMPA_PIEL_CLARA, { radio: 2.4, dither: 0.18, sesgo: 0.08 });
    pegar(arte, hocico);

    // Ojos y cejas.
    ojo(arte, CX - 4.6, 59.0 + oy, -0.15);
    ojo(arte, CX + 4.6, 59.0 + oy, 0.15);
    for (const s of [-1, 1]) {
        for (let k = 0; k < LT.cejaLargo; k++) {
            const x = Math.round(CX + s * (2.4 + k));
            const y = Math.round(54.4 + oy - k * 0.12);
            for (let r = 0; r < LT.cejaAlto; r++) {
                arte.px(x, y + r, r === 0 ? LT.ceja0 : LT.ceja1);
            }
        }
    }
    // Nariz y boca.
    arte.px(95, 63 + oy, LT.piel0);
    arte.px(97, 63 + oy, LT.piel0);
    arte.px(95, 64 + oy, LT.pelo0);
    arte.px(97, 64 + oy, LT.pelo0);
    for (const [dx, dy, col] of [[-3, 66.4, 'tierra1'], [-2, 67.0, 'tierra1'], [-1, 67.3, 'tierra1'], [0, 66.9, 'pelo1'], [1, 67.3, 'tierra1'], [2, 67.0, 'tierra1'], [3, 66.4, 'tierra1']]) {
        arte.px(Math.round(CX + dx), Math.round(dy + oy), col === 'pelo1' ? LT.pelo1 : col);
    }
    if (LT.barba) {
        dibujarBarbaFrente(arte, oy);
    }

    // Diadema dorada rodeando la coronilla y voluta con jade.
    if (LT.diadema) {
        diadema(arte, [[CX - 11.6, 53.0 + oy], [CX, 49.6 + oy], [CX + 11.6, 53.0 + oy]], { ancho: 3 });
        ornamentoFrente(arte, CX, 49.6 + oy);
    }
}

/** Cabeza de espaldas (N): coronilla entera, diadema baja y broche trasero. */
function cabezaEspalda(arte, oy) {
    const orejas = nuevo();
    oreja(orejas, CX - 13.4, 60.2 + oy, 4.4);
    oreja(orejas, CX + 13.4, 60.2 + oy, 4.4);
    pegar(arte, orejas);

    const pelo = nuevo();
    pelo.elipse(CX, 57.6 + oy, 12.2, 11.7, 'crema');
    pelo.disco(CX - 9.0, 62.4 + oy, 4.3, 'crema');
    pelo.disco(CX + 9.0, 62.4 + oy, 4.3, 'crema');
    pelo.volumen(RAMPA_PELO, { radio: 7, dither: 0.32 });
    pegar(arte, pelo);

    // Textura de pelaje en la nuca (pequeñas uves).
    for (const [dx, dy] of [[-6, 61], [-2, 63], [2, 63], [6, 61], [-4, 65], [0, 66.5], [4, 65]]) {
        arte.px(Math.round(CX + dx), Math.round(oy + dy), LT.pelo1);
        arte.px(Math.round(CX + dx - 1), Math.round(oy + dy + 1), LT.pelo1);
        arte.px(Math.round(CX + dx + 1), Math.round(oy + dy + 1), LT.pelo1);
        arte.px(Math.round(CX + dx), Math.round(oy + dy + 2), LT.pelo2);
    }

    mechon(arte, oy);

    // Diadema más baja (se ve más coronilla desde arriba) y broche trasero.
    if (LT.diadema) {
        diadema(arte, [[CX - 11.6, 54.4 + oy], [CX, 51.0 + oy], [CX + 11.6, 54.4 + oy]], { ancho: 3 });
    }
    if (LT.diadema && LT.diadema.broche !== false) {
        const b = nuevo();
        const bx = CX, by = 52.2 + oy;
        b.disco(bx, by, 2.9, 'oro0');
        b.disco(bx - 0.2, by - 0.3, 2.4, 'oro1');
        b.disco(bx - 0.5, by - 0.6, 1.7, 'oro2');
        b.px(Math.round(bx - 1), Math.round(by - 1), 'oro3');
        b.px(Math.round(bx + 4), Math.round(by + 0.2), 'oro2');
        b.px(Math.round(bx - 4), Math.round(by + 0.2), 'oro2');
        b.px(Math.round(bx + 4), Math.round(by + 1.2), 'oro0');
        b.px(Math.round(bx - 4), Math.round(by + 1.2), 'oro0');
        b.disco(bx, by, 1.2, 'jade1');
        b.px(Math.round(bx - 1), Math.round(by - 1), 'hoja4');
        b.px(Math.round(bx + 1), Math.round(by + 1), 'jade0');
        pegar(arte, b, 'tinta');
    }
}

/** Cabeza de perfil (E mira a la derecha, O a la izquierda): coronilla, hocico al frente. */
function cabezaLateral(arte, dir, oy) {
    const X = (v) => CX + dir * v;
    // Oreja visible en la parte de atrás.
    const orejas = nuevo();
    oreja(orejas, X(-9.6), 60.0 + oy, 4.4);
    pegar(arte, orejas);

    // Cráneo.
    const pelo = nuevo();
    pelo.elipse(X(0.2), 57.5 + oy, 12.0, 11.4, 'crema');
    pelo.disco(X(-6.2), 61.6 + oy, 4.4, 'crema');
    pelo.volumen(RAMPA_PELO, { radio: 6.5, dither: 0.32 });
    pegar(arte, pelo);

    mechon(arte, oy, dir);

    // Cara y hocico claros, hacia delante.
    const cara = nuevo();
    cara.elipse(X(5.2), 60.0 + oy, 6.2, 6.8, 'crema');
    cara.elipse(X(7.6), 63.6 + oy, 4.9, 4.5, 'crema');
    cara.volumen(RAMPA_PIEL, { radio: 3, dither: 0.22, sesgo: 0.04 });
    pegar(arte, cara);
    const hocico = nuevo();
    hocico.elipse(X(9.4), 64.2 + oy, 4.3, 3.5, 'crema');
    hocico.volumen(RAMPA_PIEL_CLARA, { radio: 2.4, dither: 0.18, sesgo: 0.07 });
    pegar(arte, hocico);
    // Sombra de la mejilla bajo el ojo.
    for (let k = 0; k < 4; k++) {
        arte.px(Math.round(X(5.0 + k * 0.9)), Math.round(67.0 + oy - k * 0.2), LT.piel0);
    }

    // Ojo y ceja.
    ojo(arte, X(6.0), 59.2 + oy, dir * 0.9);
    for (let k = 0; k < LT.cejaLargoLat; k++) {
        const x = Math.round(X(2.4 + k * 0.9));
        const y = Math.round(54.6 + oy + k * 0.16);
        for (let r = 0; r < LT.cejaAlto; r++) {
            arte.px(x, y + r, r === 0 ? LT.ceja0 : LT.ceja1);
        }
    }
    // Nariz y boca.
    arte.px(Math.round(X(12.2)), Math.round(62.6 + oy), LT.piel0);
    arte.px(Math.round(X(12.0)), Math.round(63.4 + oy), LT.pelo0);
    for (const [fx, fy] of [[5.4, 66.6], [7.0, 67.2], [8.6, 67.4], [10.2, 67.2], [11.6, 66.5]]) {
        arte.px(Math.round(X(fx)), Math.round(fy + oy), 'tierra1');
    }
    if (LT.barba) {
        dibujarBarbaLateral(arte, dir, oy);
    }

    // Diadema rodeando la coronilla y voluta en la sien.
    if (LT.diadema) {
        diadema(arte, [[X(-8.6), 54.4 + oy], [X(-2.6), 50.6 + oy], [X(4.2), 49.4 + oy], [X(9.8), 52.0 + oy]], { ancho: 3 });
        ornamentoFrente(arte, Math.round(X(7.6)), Math.round(50.8 + oy));
    }
}

// ---------------------------------------------------------------------------
// FIGURAS COMPLETAS
// ---------------------------------------------------------------------------

/** Figura completa mirando al sur (de frente). */
function wukongSur(frame) {
    const arte = nuevo();
    LT.fase = frame;
    const oy = frame === 0 ? 0 : -2;
    const sx = 73;
    const colas = [
        [[100, 89], [107, 91], [113, 89], [117, 83], [115, 77], [111, 78]],
        [[100, 89], [107, 90], [114, 86], [117, 79], [114, 73], [110, 75]],
        [[100, 89], [108, 92], [114, 91], [117, 86], [115, 80], [111, 81]]
    ];
    cola(arte, colas[frame].map(([x, y]) => [x, y + oy]));

    const izqLev = frame === 1;
    const derLev = frame === 2;
    piernaFrontal(arte, CX - 6.4 - (izqLev ? 1.0 : 0), PIES - (izqLev ? 4.5 : 0), oy, -1, izqLev, false);
    piernaFrontal(arte, CX + 6.4 + (derLev ? 1.0 : 0), PIES - (derLev ? 4.5 : 0), oy, 1, derLev, false);

    torsoFrontal(arte, oy, false);

    if (LT.baston) {
        if (LT.baston === 'madera') {
            bastonMadera(arte, sx);
        } else {
            baston(arte, sx);
        }
    }
    let hb;
    if (LT.baston) {
        hb = brazoBastonFrente(arte, oy, -1, sx);
    } else {
        const izq = frame === 0 ? [78.8, 86.4] : frame === 1 ? [79.6, 83.6] : [77.4, 86.8];
        hb = brazoLibreFrente(arte, oy, -1, izq[0], izq[1] + (frame === 0 ? 0 : -2));
    }
    const libre = frame === 0 ? [113.2, 86.4] : frame === 1 ? [110.0, 83.4] : [114.6, 86.8];
    const hl = brazoLibreFrente(arte, oy, 1, libre[0], libre[1] + (frame === 0 ? 0 : -2));
    hombrera(arte, hb - 0.2, 71.6 + oy, 4.7, 3.7);
    hombrera(arte, hl + 0.2, 71.6 + oy, 4.7, 3.7);

    cabezaFrente(arte, oy);
    return terminar(arte);
}

/** Figura completa de espaldas (mirando al norte). */
function wukongNorte(frame) {
    const arte = nuevo();
    LT.fase = frame;
    const oy = frame === 0 ? 0 : -2;
    const sx = 119;
    const colas = [
        [[93, 87], [85, 92], [76, 93], [70, 89], [67, 82], [71, 78]],
        [[93, 87], [84, 93], [75, 94], [68, 90], [65, 84], [69, 80]],
        [[93, 87], [86, 91], [77, 90], [70, 85], [68, 78], [72, 74]]
    ];
    cola(arte, colas[frame].map(([x, y]) => [x, y + oy]));

    const derLev = frame === 1;
    const izqLev = frame === 2;
    piernaFrontal(arte, CX + 6.4 + (derLev ? 1.0 : 0), PIES - (derLev ? 4.5 : 0), oy, 1, derLev, true);
    piernaFrontal(arte, CX - 6.4 - (izqLev ? 1.0 : 0), PIES - (izqLev ? 4.5 : 0), oy, -1, izqLev, true);

    torsoFrontal(arte, oy, true);

    if (LT.baston) {
        if (LT.baston === 'madera') {
            bastonMadera(arte, sx);
        } else {
            baston(arte, sx);
        }
    }
    let hb;
    if (LT.baston) {
        hb = brazoBastonFrente(arte, oy, 1, sx);
    } else {
        const der = frame === 0 ? [113.2, 86.4] : frame === 1 ? [110.0, 83.4] : [114.6, 86.8];
        hb = brazoLibreFrente(arte, oy, 1, der[0], der[1] + (frame === 0 ? 0 : -2));
    }
    const libre = frame === 0 ? [78.8, 86.4] : frame === 1 ? [82.0, 83.4] : [77.4, 86.8];
    const hl = brazoLibreFrente(arte, oy, -1, libre[0], libre[1] + (frame === 0 ? 0 : -2));
    hombrera(arte, hb + 0.2, 71.6 + oy, 4.7, 3.7);
    hombrera(arte, hl - 0.2, 71.6 + oy, 4.7, 3.7);

    cabezaEspalda(arte, oy);
    return terminar(arte);
}

/** Figura completa de perfil (dir = +1 mira a la derecha; dir = -1 a la izquierda). */
function wukongLateral(frame, dir) {
    const arte = nuevo();
    LT.fase = frame;
    const oy = frame === 0 ? 0 : -2;
    const X = (v) => CX + dir * v;

    // Cola, por detrás.
    const colas = [
        [[-8, 89], [-15, 92], [-21, 90], [-24, 84], [-22, 78], [-18, 79]],
        [[-8, 89], [-14, 93], [-20, 93], [-24, 88], [-24, 82], [-21, 80]],
        [[-8, 88], [-15, 87], [-20, 82], [-22, 75], [-19, 70], [-16, 72]]
    ];
    cola(arte, colas[frame].map(([f, y]) => [X(f), y + oy]));

    // Bastón (o bastón de caminante) por delante.
    const sx = dir > 0 ? 114 : 78;
    if (LT.baston) {
        if (LT.baston === 'madera') {
            bastonMadera(arte, sx);
        } else {
            baston(arte, sx);
        }
    }

    // Brazo del lado lejano (antes del tronco): en E el libre; en O el del bastón.
    if (dir === 1 || !LT.baston) {
        brazoLateral(arte, dir, oy, 'libre', frame, false);
    } else {
        brazoLateral(arte, dir, oy, 'baston', frame, false);
    }

    // Piernas: primero la lejana.
    piernaLateral(arte, dir, frame, false, oy);
    piernaLateral(arte, dir, frame, true, oy);

    torsoLateral(arte, dir, oy);

    // Brazo cercano: en E sujeta el bastón; en O es el libre.
    if (dir === 1 && LT.baston) {
        brazoLateral(arte, dir, oy, 'baston', frame, true);
    } else {
        brazoLateral(arte, dir, oy, 'libre', frame, true);
    }

    // Hombreras elípticas encima de los hombros (la lejana un poco atrás y en sombra).
    hombrera(arte, X(-1.9), 71.0 + oy, 4.2, 3.3, true);
    hombrera(arte, X(1.5), 71.7 + oy, 4.6, 3.6, false);

    cabezaLateral(arte, dir, oy);
    return terminar(arte);
}

/** Contorno exterior de tinta y resultado final. */
function terminar(arte) {
    const l = nuevo();
    l.poner(arte.contorno('tinta'));
    l.poner(arte);
    return l;
}

export const FILAS = ['norte', 'este', 'sur', 'oeste'];

/**
 * Devuelve la hoja 384x512 con las 12 celdas: [dirección][fotograma].
 */
function construirHoja() {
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

export function hojaWukong() {
    ponerLook(LOOK_WUKONG);
    return construirHoja();
}

/** Hoja de un PNJ mono: mismo muñeco que Wukong con otro look (ver monos.mjs). */
export function hojaMono(look) {
    ponerLook(look);
    try {
        return construirHoja();
    } finally {
        ponerLook(LOOK_WUKONG);
    }
}
