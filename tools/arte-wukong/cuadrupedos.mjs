/**
 * CUADRÚPEDOS DE LA ISLA (cerdos, toros, leones y osos): hojas 384x512 (3 fotogramas x 4
 * direcciones, celdas de 128x128), vista oblicua 3/4 picada, planta en y≈112.
 *
 * Todos comparten la misma construcción: patas traseras y delanteras por pares (las lejanas
 * primero y en tono más oscuro), cuerpo ovalado con volumen y manchas, cola, y cabeza con
 * hocico y ojos. Los fotogramas 1 y 2 son un trote pesado en diagonal (pata delantera con la
 * trasera opuesta) con un pequeño balanceo del cuerpo.
 */

import { Lienzo, bezier } from './lienzo.mjs';

const PIES = 112;
const CX = 96;

export function nuevo() {
    return new Lienzo(128, 128);
}

export function pegar(arte, capa, cerco = null) {
    if (cerco) {
        arte.poner(capa.contorno(cerco));
    }
    arte.poner(capa);
}

export function contornear(arte) {
    const l = nuevo();
    l.poner(arte.contorno('tinta'));
    l.poner(arte);
    return l;
}

/** Hoja 384x512 a partir de una función (dir, frame) -> Lienzo sin contorno final. */
export function hojaDe(fn) {
    const hoja = new Lienzo(384, 512);
    const celdas = [];
    for (let d = 0; d < 4; d++) {
        for (let f = 0; f < 3; f++) {
            const celda = contornear(fn(d, f));
            hoja.poner(celda, f * 128, d * 128);
            celdas.push(celda);
        }
    }
    return { hoja, celdas };
}

/** Capa con una silueta sombreada por volumen (NO se pega sola: se retoca y luego se pega). */
export function parte(dibujar, ramp, opciones = {}) {
    const c = nuevo();
    dibujar(c);
    c.volumen(ramp, {
        radio: opciones.radio || 5,
        dither: opciones.dither === undefined ? 0.3 : opciones.dither,
        sesgo: opciones.sesgo || 0,
        luz: opciones.luz
    });
    return c;
}

/** Copia en `cuerpo` los píxeles opacos de `mancha` (manchas recortadas a una silueta). */
export function calcar(cuerpo, mancha) {
    for (let y = 0; y < 128; y++) {
        for (let x = 0; x < 128; x++) {
            if (cuerpo.hay(x, y) && mancha.hay(x, y)) {
                const c = mancha.colorEn(x, y);
                cuerpo.px(x, y, c ? [c[0], c[1], c[2]] : 'crema');
            }
        }
    }
    return cuerpo;
}

/** Pinta una mancha de color plano (sin volumen) recortada a una silueta. */
export function pintarDentro(capa, x0, y0, x1, y1, color, test) {
    for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(127, Math.ceil(y1)); y++) {
        for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(127, Math.ceil(x1)); x++) {
            if (capa.hay(x, y) && (!test || test(x, y))) {
                capa.px(x, y, color);
            }
        }
    }
}

/** Trazo grueso con volumen (colas, cuernos, cuellos). */
export function trazoVol(destino, puntos, radios, ramp, opciones = {}) {
    const c = nuevo();
    const pts = bezier(puntos, opciones.pasos || 24);
    for (let i = 0; i < pts.length; i++) {
        const t = i / (pts.length - 1);
        let r;
        if (typeof radios === 'function') {
            r = radios(t);
        } else if (Array.isArray(radios)) {
            r = radios[0] + (radios[1] - radios[0]) * t;
        } else {
            r = radios;
        }
        c.disco(pts[i][0], pts[i][1], r, 'crema');
    }
    c.volumen(ramp, { radio: opciones.radio || 3, dither: opciones.dither === undefined ? 0.25 : opciones.dither, sesgo: opciones.sesgo || 0 });
    if (opciones.cerco === null) {
        destino.poner(c);
    } else {
        pegar(destino, c, opciones.cerco === undefined ? 'tinta' : opciones.cerco);
    }
    return c;
}

/** Pata vertical (vistas S/N) con casco hendido o zarpa. */
export function pataVertical(destino, x, yTop, yBot, ancho, ramp, opciones = {}) {
    const c = nuevo();
    c.rectRedondo(x - ancho / 2, yTop, ancho, Math.max(4, yBot - yTop - 3), Math.min(3, ancho / 2.2), 'crema');
    for (let k = -2; k <= 2; k++) {
        c.disco(x + (k * ancho) / 5, yTop, ancho / 2, 'crema');
    }
    c.volumen(ramp, { radio: Math.max(2.6, ancho * 0.62), dither: 0.25 });
    if (opciones.casco) {
        c.rectRedondo(x - ancho / 2 - 0.7, yBot - 5, ancho + 1.4, 5.6, 1.6, opciones.casco);
        for (let k = -2; k <= 2; k++) {
            c.px(Math.round(x + k), yBot, 'tierra0');
        }
        c.px(Math.round(x), Math.round(yBot - 4), opciones.cascoLuz || 'piedra0');
        c.px(Math.round(x), Math.round(yBot - 3), opciones.cascoLuz || 'piedra0');
        c.px(Math.round(x), Math.round(yBot - 2), opciones.cascoLuz || 'piedra0');
    } else {
        const pw = ancho / 2 + 1.5;
        c.elipse(x, yBot - 3.4, pw, 4.2, 'crema');
        c.volumen(opciones.pawRamp || ramp, { radio: 3, dither: 0.25 });
        if (opciones.garras) {
            for (const k of [-1, 0, 1]) {
                c.px(Math.round(x + k * (ancho * 0.3)), yBot - 1, opciones.garras);
                c.px(Math.round(x + k * (ancho * 0.3)), yBot, opciones.garras);
            }
        }
        c.px(Math.round(x - 2), yBot - 1, 'tinta');
        c.px(Math.round(x + 2), yBot - 1, 'tinta');
    }
    pegar(destino, c, 'tinta');
    return c;
}

/** Pata de perfil (vista E/W). */
export function pataLateral(destino, x, yTop, yBot, ancho, ramp, dir, opciones = {}) {
    const c = nuevo();
    const pie = x + dir * (opciones.avance === undefined ? 1.6 : opciones.avance);
    const curva = bezier([[x, yTop], [x + (pie - x) * 0.5, (yTop + yBot) / 2 + 0.5], [pie, yBot - 4.5]], 14);
    for (let i = 0; i < curva.length; i++) {
        const t = i / (curva.length - 1);
        c.disco(curva[i][0], curva[i][1], ancho / 2 + 0.5 - t * 0.7, 'crema');
    }
    const pw = ancho / 2 + (opciones.pieAncho === undefined ? 1.8 : opciones.pieAncho);
    c.elipse(pie + dir * 1.0, yBot - 3.4, pw, 4.2, 'crema');
    c.volumen(ramp, { radio: Math.max(2.8, ancho * 0.62), dither: 0.25 });
    if (opciones.casco) {
        for (let y = Math.round(yBot - 4); y <= yBot; y++) {
            for (let xx = Math.round(pie - pw + dir * 1.0 - 1); xx <= Math.ceil(pie + pw + dir * 1.0 + 1); xx++) {
                if (c.hay(xx, y)) {
                    c.px(xx, y, y <= yBot - 3 ? (opciones.cascoLuz || 'piedra0') : opciones.casco);
                }
            }
        }
        c.px(Math.round(pie + dir * 1.6), Math.round(yBot - 1), 'tierra0');
        c.px(Math.round(pie + dir * 1.6), yBot, 'tierra0');
    } else if (opciones.garras) {
        for (const k of [-1, 0, 1]) {
            c.px(Math.round(pie + dir * (pw - 0.2) + k * 0.2), Math.round(yBot - 3 + k), opciones.garras);
            c.px(Math.round(pie + dir * (pw - 0.2) + k * 0.2) + dir, Math.round(yBot - 3 + k), opciones.garras);
        }
        c.px(Math.round(pie - dir * 0.6), yBot - 1, 'tinta');
        c.px(Math.round(pie + dir * 1.6), yBot - 1, 'tinta');
    }
    pegar(destino, c, 'tinta');
    return c;
}

/** Ojo pequeño de animal (punto oscuro con brillo) o grande con esclerótica. */
export function ojoAnimal(capa, x, y, opciones = {}) {
    const blanco = opciones.blanco || 'crema';
    const pupila = opciones.pupila || 'tinta';
    if (opciones.grande) {
        capa.disco(x, y, 2.4, pupila);
        capa.disco(x - 0.1, y - 0.1, 1.8, blanco);
        capa.disco(x + 0.4, y + 0.4, 1.2, pupila);
        capa.px(Math.round(x - 0.9), Math.round(y - 1), 'crema');
    } else {
        capa.disco(x, y, 1.8, pupila);
        capa.px(Math.round(x - 0.6), Math.round(y - 0.8), 'crema');
    }
}

/** Patrón de trote: devuelve [dx, levanta] para un par de patas en el fotograma dado. */
function paso(frame, faseA) {
    if (frame === 0) {
        return [0, 0];
    }
    const mueve = (frame === 1) === faseA;
    return mueve ? [2.8, 2.8] : [-2.4, 0];
}

function balanceo(frame) {
    return frame === 0 ? 0 : -1;
}

// ---------------------------------------------------------------------------
// 515 · CERDO
// ---------------------------------------------------------------------------

const CERDO = ['piel0', 'piel1', 'piel1', 'piel2', 'crema'];
const CERDO_OSC = ['piel0', 'piel0', 'piel1', 'piel1', 'piel2'];
const CERDO_ROSA = ['rojo0', 'rojo1', 'rosa', 'rosa', 'piel2'];

function pintarManchaRosa(capa, x, y, rx, ry) {
    for (let yy = Math.floor(y - ry); yy <= Math.ceil(y + ry); yy++) {
        for (let xx = Math.floor(x - rx); xx <= Math.ceil(x + rx); xx++) {
            const dx = (xx - x) / rx, dy = (yy - y) / ry;
            if (dx * dx + dy * dy <= 1 && capa.hay(xx, yy)) {
                capa.px(xx, yy, (dx - dy) > 0.4 ? 'piel1' : 'rosa');
            }
        }
    }
}

function colaCerdo(destino, x, y, dir, fase, escala = 1) {
    const s = [0, 1.2, -1.1][fase] || 0;
    const d = dir === undefined ? 1 : dir;
    const pts = [
        [x, y], [x + d * 5 * escala, y - 2 * escala], [x + d * 7 * escala + s, y - 8 * escala],
        [x + d * 2 * escala + s, y - 10 * escala], [x + d * -1 * escala, y - 5 * escala], [x + d * 3 * escala + s, y - 4 * escala]
    ];
    const c = nuevo();
    const b = bezier(pts, 30);
    for (let i = 0; i < b.length; i++) {
        const t = i / (b.length - 1);
        c.disco(b[i][0], b[i][1], (2.2 - t * 0.8) * escala, 'crema');
    }
    c.volumen(CERDO_ROSA, { radio: 2, dither: 0.2 });
    pegar(destino, c, 'tinta');
}

function cerdoS(frame) {
    const arte = nuevo();
    const oy = balanceo(frame);
    const levA = frame === 1, levB = frame === 2;
    pataVertical(arte, 79, 99, PIES - (levB ? 0 : levA ? 2.5 : 0), 7, CERDO_OSC, { casco: 'tierra0', cascoLuz: 'tierra2' });
    pataVertical(arte, 113, 99, PIES - (levA ? 0 : levB ? 2.5 : 0), 7, CERDO_OSC, { casco: 'tierra0', cascoLuz: 'tierra2' });
    // Cuerpo con manchas rosas
    const cuerpo = parte((c) => c.elipse(CX, 95 + oy, 19.5, 13.5, 'crema'), CERDO, { radio: 10, dither: 0.3 });
    pintarManchaRosa(cuerpo, 85, 92 + oy, 5.4, 3.6);
    pintarManchaRosa(cuerpo, 108, 98 + oy, 4.4, 3);
    pegar(arte, cuerpo);
    pataVertical(arte, 86, 101, PIES - (levA ? 2.8 : 0), 7.5, CERDO, { casco: 'tierra0', cascoLuz: 'tierra2' });
    pataVertical(arte, 106, 101, PIES - (levB ? 2.8 : 0), 7.5, CERDO, { casco: 'tierra0', cascoLuz: 'tierra2' });
    // Orejas colgantes
    for (const s of [-1, 1]) {
        const oreja = parte((c) => c.poligono([[CX + s * 10, 75 + oy], [CX + s * 16.5, 66.5 + oy], [CX + s * 15, 75.5 + oy], [CX + s * 8.5, 79 + oy]], 'crema'), CERDO, { radio: 4, dither: 0.25 });
        oreja.poligono([[CX + s * 11.6, 75 + oy], [CX + s * 14.6, 70.2 + oy], [CX + s * 13.4, 76 + oy]], 'rosa');
        pegar(arte, oreja, 'tinta');
    }
    // Cabeza
    const cabeza = parte((c) => c.elipse(CX, 83 + oy, 13, 11, 'crema'), CERDO, { radio: 8, dither: 0.3 });
    for (const [x, y] of [[86, 86 + oy], [106, 86 + oy]]) {
        cabeza.px(x, y, 'rosa');
        cabeza.px(x + 1, y, 'rosa');
        cabeza.px(x, y + 1, 'rosa');
    }
    pegar(arte, cabeza);
    // Hocico
    const hocico = parte((c) => c.elipse(CX, 89 + oy, 6.8, 5.2, 'crema'), CERDO_ROSA, { radio: 3, dither: 0.25, sesgo: 0.06 });
    hocico.rect(94, 87 + oy, 2, 3, 'tierra1');
    hocico.rect(98, 87 + oy, 2, 3, 'tierra1');
    hocico.px(94, 87 + oy, 'rojo0');
    hocico.px(98, 87 + oy, 'rojo0');
    pegar(arte, hocico, 'tinta');
    ojoAnimal(arte, 89.5, 80.5 + oy);
    ojoAnimal(arte, 102.5, 80.5 + oy);
    for (const [dx, dy] of [[-2, 0], [-1, 1], [0, 1.3], [1, 1], [2, 0]]) {
        arte.px(Math.round(CX + dx), Math.round(95.2 + oy + dy), 'tierra1');
    }
    return arte;
}

function cerdoN(frame) {
    const arte = nuevo();
    const oy = balanceo(frame);
    const levA = frame === 1, levB = frame === 2;
    pataVertical(arte, 82, 100, PIES - (levA ? 2.8 : 0), 8, CERDO, { casco: 'tierra0', cascoLuz: 'tierra2' });
    pataVertical(arte, 110, 100, PIES - (levB ? 2.8 : 0), 8, CERDO, { casco: 'tierra0', cascoLuz: 'tierra2' });
    const cuerpo = parte((c) => c.elipse(CX, 95 + oy, 20.5, 14, 'crema'), CERDO, { radio: 10, dither: 0.3 });
    pintarManchaRosa(cuerpo, 86, 98 + oy, 5.2, 3.4);
    pintarManchaRosa(cuerpo, 109, 93 + oy, 4.6, 3.2);
    pegar(arte, cuerpo);
    for (const s of [-1, 1]) {
        const oreja = parte((c) => c.poligono([[CX + s * 9, 72 + oy], [CX + s * 15.5, 63.5 + oy], [CX + s * 14.5, 73 + oy], [CX + s * 7.5, 76 + oy]], 'crema'), CERDO, { radio: 4, dither: 0.25 });
        oreja.poligono([[CX + s * 10.5, 72 + oy], [CX + s * 13.8, 67 + oy], [CX + s * 12.6, 73 + oy]], 'rosa');
        pegar(arte, oreja, 'tinta');
    }
    const cabeza = parte((c) => c.elipse(CX, 80 + oy, 11.5, 9.5, 'crema'), CERDO, { radio: 7, dither: 0.3 });
    pegar(arte, cabeza);
    colaCerdo(arte, CX, 90 + oy, 1, frame, 0.95);
    return arte;
}

function cerdoLateral(frame, dir) {
    const arte = nuevo();
    const X = (v) => CX + dir * v;
    const oy = balanceo(frame);
    colaCerdo(arte, X(-22), 85 + oy, -dir, frame, 0.8);
    const [dxFH, levFH] = paso(frame, true);
    const [dxFF, levFF] = paso(frame, false);
    const [dxNH, levNH] = paso(frame, true);
    const [dxNF, levNF] = paso(frame, false);
    pataLateral(arte, X(-13) + dir * dxFH, 91, PIES - levFH, 7, CERDO_OSC, dir, { casco: 'tierra0', cascoLuz: 'tierra2' });
    pataLateral(arte, X(8) + dir * dxFF, 91, PIES - levFF, 7, CERDO_OSC, dir, { casco: 'tierra0', cascoLuz: 'tierra2' });
    const cuerpo = parte((c) => c.elipse(X(-3), 89 + oy, 20.5, 13.5, 'crema'), CERDO, { radio: 10, dither: 0.3 });
    pintarManchaRosa(cuerpo, X(-10), 86 + oy, 5.6, 4);
    pintarManchaRosa(cuerpo, X(3), 92 + oy, 4.4, 3);
    pegar(arte, cuerpo);
    pataLateral(arte, X(-9) + dir * dxNH, 92, PIES - levNH, 7.5, CERDO, dir, { casco: 'tierra0', cascoLuz: 'tierra2' });
    pataLateral(arte, X(12) + dir * dxNF, 92, PIES - levNF, 7.5, CERDO, dir, { casco: 'tierra0', cascoLuz: 'tierra2' });
    const oreja = parte((c) => c.poligono([[X(12), 73 + oy], [X(8), 65 + oy], [X(10), 73 + oy], [X(15), 77 + oy]], 'crema'), CERDO, { radio: 4, dither: 0.25 });
    oreja.poligono([[X(11.4), 73 + oy], [X(9.2), 68.5 + oy], [X(10.8), 73.5 + oy]], 'rosa');
    pegar(arte, oreja, 'tinta');
    const cabeza = parte((c) => c.elipse(X(16), 81 + oy, 10.8, 9.8, 'crema'), CERDO, { radio: 7, dither: 0.3 });
    cabeza.px(Math.round(X(12)), Math.round(85 + oy), 'rosa');
    cabeza.px(Math.round(X(13)), Math.round(85 + oy), 'rosa');
    pegar(arte, cabeza);
    const hocico = parte((c) => c.elipse(X(25.2), 84 + oy, 4.8, 5.4, 'crema'), CERDO_ROSA, { radio: 3, dither: 0.25, sesgo: 0.06 });
    hocico.rect(Math.round(X(26)) - (dir > 0 ? 0 : 1), 83 + oy, 2, 3, 'tierra1');
    hocico.px(Math.round(X(26)) - (dir > 0 ? 0 : 1), 83 + oy, 'rojo0');
    pegar(arte, hocico, 'tinta');
    ojoAnimal(arte, X(19), 79 + oy);
    for (const [fx, fy] of [[21, 10.8], [22.2, 11.1], [23.4, 10.8]]) {
        arte.px(Math.round(X(fx)), Math.round(78 + fy + oy), 'tierra1');
    }
    return arte;
}

export function hojaCerdo() {
    return hojaDe((d, f) => (d === 2 ? cerdoS(f) : d === 0 ? cerdoN(f) : cerdoLateral(f, d === 1 ? 1 : -1)));
}

// ---------------------------------------------------------------------------
// 516 · TORO
// ---------------------------------------------------------------------------

const TORO = ['tierra0', 'tierra0', 'tierra1', 'tierra1', 'tierra2'];
const TORO_OSC = ['tinta', 'tierra0', 'tierra0', 'tierra0', 'tierra1'];
const TORO_BLANCO = ['piedra1', 'piedra2', 'piedra3', 'piedra4', 'crema'];
const TORO_HOCICO = ['tierra0', 'piel0', 'piel0', 'arena1', 'arena2'];
const CUERNO = ['tierra1', 'arena1', 'piedra4', 'crema', 'crema'];
const TORO_BORLA = ['tinta', 'tinta', 'pelo0', 'tierra0', 'tierra1'];

function cuerno(destino, puntos, dir) {
    const c = nuevo();
    const pts = bezier(puntos, 22);
    for (let i = 0; i < pts.length; i++) {
        const t = i / (pts.length - 1);
        c.disco(pts[i][0], pts[i][1], 2.9 - t * 1.5, 'crema');
    }
    c.volumen(CUERNO, { radio: 3, dither: 0.22 });
    const fin = pts[pts.length - 1];
    c.px(Math.round(fin[0]), Math.round(fin[1]), 'tierra1');
    c.px(Math.round(fin[0] - dir * 0.6), Math.round(fin[1] + 0.4), 'tierra1');
    pegar(destino, c, 'tinta');
}

function anilloOro(capa, x, y, rx, ry) {
    const c = nuevo();
    for (let a = 0; a < 48; a++) {
        const ang = (a / 48) * Math.PI * 2;
        c.px(Math.round(x + Math.cos(ang) * rx), Math.round(y + Math.sin(ang) * ry), (Math.sin(ang) < -0.2) ? 'oro3' : Math.sin(ang) > 0.4 ? 'oro0' : 'oro2');
    }
    pegar(capa, c, 'tinta');
}

function toroS(frame) {
    const arte = nuevo();
    const oy = balanceo(frame);
    const levA = frame === 1, levB = frame === 2;
    pataVertical(arte, 78, 97, PIES - (levB ? 0 : levA ? 2.8 : 0), 9.5, TORO_OSC, { casco: 'tinta', cascoLuz: 'piedra0' });
    pataVertical(arte, 114, 97, PIES - (levA ? 0 : levB ? 2.8 : 0), 9.5, TORO_OSC, { casco: 'tinta', cascoLuz: 'piedra0' });
    const cuerpo = parte((c) => {
        c.elipse(CX, 94 + oy, 22.5, 15, 'crema');
        c.disco(CX, 87 + oy, 15, 'crema');
    }, TORO, { radio: 11, dither: 0.32 });
    const mancha = parte((c) => {
        c.elipse(103, 100 + oy, 10, 7, 'crema');
        c.elipse(84, 91 + oy, 5.5, 4.4, 'crema');
    }, TORO_BLANCO, { radio: 6, dither: 0.25 });
    calcar(cuerpo, mancha);
    pegar(arte, cuerpo);
    pataVertical(arte, 84, 100, PIES - (levA ? 2.8 : 0), 10.5, TORO, { casco: 'tinta', cascoLuz: 'piedra0' });
    pataVertical(arte, 108, 100, PIES - (levB ? 2.8 : 0), 10.5, TORO, { casco: 'tinta', cascoLuz: 'piedra0' });
    cuerno(arte, [[83, 69 + oy], [75, 64 + oy], [70, 56 + oy], [72, 50 + oy]], -1);
    cuerno(arte, [[109, 69 + oy], [117, 64 + oy], [122, 56 + oy], [120, 50 + oy]], 1);
    for (const s of [-1, 1]) {
        const oreja = parte((c) => c.elipse(CX + s * 16.5, 73 + oy, 4.4, 2.8, 'crema'), TORO, { radio: 3, dither: 0.25 });
        oreja.px(Math.round(CX + s * 17), Math.round(73 + oy), 'tierra0');
        pegar(arte, oreja, 'tinta');
    }
    const cabeza = parte((c) => c.elipse(CX, 75 + oy, 13.2, 11.4, 'crema'), TORO, { radio: 8, dither: 0.32 });
    const blanca = parte((c) => c.elipse(90.5, 71 + oy, 5.4, 6.8, 'crema'), TORO_BLANCO, { radio: 5, dither: 0.25 });
    calcar(cabeza, blanca);
    pegar(arte, cabeza);
    const hocico = parte((c) => c.elipse(CX, 83 + oy, 9.6, 6.8, 'crema'), TORO_HOCICO, { radio: 5, dither: 0.28, sesgo: 0.04 });
    hocico.rect(92, 82 + oy, 2, 2, 'tinta');
    hocico.rect(98, 82 + oy, 2, 2, 'tinta');
    hocico.px(93, 81 + oy, 'arena2');
    hocico.px(99, 81 + oy, 'arena2');
    for (let x = 93; x <= 99; x++) {
        hocico.px(x, 86 + oy, 'tierra0');
    }
    anilloOro(hocico, CX, 88 + oy, 2.6, 2.4);
    pegar(arte, hocico, 'tinta');
    for (const s of [-1, 1]) {
        ojoAnimal(arte, CX + s * 7.6, 76 + oy);
        for (let k = 0; k < 4; k++) {
            arte.px(Math.round(CX + s * (4.6 + k)), Math.round(73.6 + oy - k * 0.3), 'tierra0');
        }
    }
    arte.px(Math.round(CX - 9), Math.round(80 + oy), 'tierra0');
    arte.px(Math.round(CX + 9), Math.round(80 + oy), 'tierra0');
    return arte;
}

function toroN(frame) {
    const arte = nuevo();
    const oy = balanceo(frame);
    const levA = frame === 1, levB = frame === 2;
    // Cola
    const sway = frame === 1 ? -2 : frame === 2 ? 2 : 0;
    trazoVol(arte, [[CX, 85 + oy], [CX + 1 + sway * 0.4, 93 + oy], [CX + sway, 101]], [2.2, 1.6], TORO, { radio: 2.2 });
    const borla = parte((c) => c.elipse(CX + sway, 103.5 + oy, 2.8, 3.6, 'crema'), TORO_BORLA, { radio: 2.2, dither: 0.25 });
    pegar(arte, borla, 'tinta');
    pataVertical(arte, 80, 100, PIES - (levA ? 2.8 : 0), 10.5, TORO, { casco: 'tinta', cascoLuz: 'piedra0' });
    pataVertical(arte, 112, 100, PIES - (levB ? 2.8 : 0), 10.5, TORO, { casco: 'tinta', cascoLuz: 'piedra0' });
    const cuerpo = parte((c) => {
        c.elipse(CX, 93 + oy, 23, 15.5, 'crema');
        c.disco(CX, 86 + oy, 16, 'crema');
    }, TORO, { radio: 11, dither: 0.32 });
    const mancha = parte((c) => {
        c.elipse(85, 92 + oy, 9, 6.8, 'crema');
        c.elipse(108, 102 + oy, 6.4, 4.8, 'crema');
    }, TORO_BLANCO, { radio: 6, dither: 0.25 });
    calcar(cuerpo, mancha);
    pegar(arte, cuerpo);
    cuerno(arte, [[80, 68 + oy], [72, 63 + oy], [67, 55 + oy], [69, 49 + oy]], -1);
    cuerno(arte, [[112, 68 + oy], [120, 63 + oy], [125, 55 + oy], [123, 49 + oy]], 1);
    for (const s of [-1, 1]) {
        const oreja = parte((c) => c.elipse(CX + s * 15, 72 + oy, 4.4, 2.8, 'crema'), TORO, { radio: 3, dither: 0.25 });
        pegar(arte, oreja, 'tinta');
    }
    const cabeza = parte((c) => c.elipse(CX, 74 + oy, 12.5, 9.5, 'crema'), TORO, { radio: 7, dither: 0.32 });
    const blanca = parte((c) => c.elipse(101, 72 + oy, 5.2, 5.8, 'crema'), TORO_BLANCO, { radio: 4, dither: 0.25 });
    calcar(cabeza, blanca);
    pegar(arte, cabeza);
    return arte;
}

function toroLateral(frame, dir) {
    const arte = nuevo();
    const X = (v) => CX + dir * v;
    const oy = balanceo(frame);
    const [dxFH, levFH] = paso(frame, true);
    const [dxFF, levFF] = paso(frame, false);
    const [dxNH, levNH] = paso(frame, true);
    const [dxNF, levNF] = paso(frame, false);
    const sway = frame === 1 ? -2 : frame === 2 ? 2 : 0;
    trazoVol(arte, [[X(-24), 81 + oy], [X(-28), 88 + oy + sway * 0.4], [X(-27), 99 + oy + sway]], [2.4, 1.6], TORO, { radio: 2.4 });
    const borla = parte((c) => c.elipse(X(-27), 102.5 + oy + sway, 2.8, 3.8, 'crema'), TORO_BORLA, { radio: 2.2, dither: 0.25 });
    pegar(arte, borla, 'tinta');
    pataLateral(arte, X(-16) + dir * dxFH, 94, PIES - levFH, 9.5, TORO_OSC, dir, { casco: 'tinta', cascoLuz: 'piedra0' });
    pataLateral(arte, X(8) + dir * dxFF, 94, PIES - levFF, 9.5, TORO_OSC, dir, { casco: 'tinta', cascoLuz: 'piedra0' });
    const cuerpo = parte((c) => {
        c.elipse(X(-3), 88 + oy, 24, 14.5, 'crema');
        c.disco(X(5), 82 + oy, 12.5, 'crema');
    }, TORO, { radio: 11, dither: 0.32 });
    const mancha = parte((c) => {
        c.elipse(X(-9), 89 + oy, 9.5, 7, 'crema');
        c.elipse(X(3), 79 + oy, 6.5, 5, 'crema');
    }, TORO_BLANCO, { radio: 6, dither: 0.25 });
    calcar(cuerpo, mancha);
    pegar(arte, cuerpo);
    pataLateral(arte, X(-11) + dir * dxNH, 95, PIES - levNH, 10.5, TORO, dir, { casco: 'tinta', cascoLuz: 'piedra0' });
    pataLateral(arte, X(13) + dir * dxNF, 95, PIES - levNF, 10.5, TORO, dir, { casco: 'tinta', cascoLuz: 'piedra0' });
    cuerno(arte, [[X(11), 68 + oy], [X(17), 62 + oy], [X(22), 55 + oy], [X(20), 49 + oy]], dir);
    const oreja = parte((c) => c.elipse(X(12), 72 + oy, 4.6, 2.8, 'crema'), TORO, { radio: 3, dither: 0.25 });
    pegar(arte, oreja, 'tinta');
    cuerno(arte, [[X(8), 68 + oy], [X(12), 60 + oy], [X(16), 54 + oy], [X(13), 48 + oy]], dir);
    const cabeza = parte((c) => c.elipse(X(15), 77 + oy, 12, 11, 'crema'), TORO, { radio: 8, dither: 0.32 });
    const blanca = parte((c) => c.elipse(X(19), 72 + oy, 4.8, 6.6, 'crema'), TORO_BLANCO, { radio: 5, dither: 0.25 });
    calcar(cabeza, blanca);
    pegar(arte, cabeza);
    const hocico = parte((c) => c.elipse(X(23.6), 84 + oy, 6.2, 5.6, 'crema'), TORO_HOCICO, { radio: 4, dither: 0.28 });
    hocico.rect(Math.round(X(26)) - 1, 82 + oy, 2, 2, 'tinta');
    hocico.px(Math.round(X(25)), 81 + oy, 'arena2');
    for (let k = 0; k < 4; k++) {
        hocico.px(Math.round(X(20 + k)), Math.round(87 + oy + (k === 0 || k === 3 ? -0.5 : 0.3)), 'tierra0');
    }
    anilloOro(hocico, X(27.5), 86 + oy, 2.4, 2.6);
    pegar(arte, hocico, 'tinta');
    ojoAnimal(arte, X(19), 78 + oy);
    for (let k = 0; k < 4; k++) {
        arte.px(Math.round(X(15.6 + k)), Math.round(74.8 + oy - k * 0.2), 'tierra0');
    }
    return arte;
}

export function hojaToro() {
    return hojaDe((d, f) => (d === 2 ? toroS(f) : d === 0 ? toroN(f) : toroLateral(f, d === 1 ? 1 : -1)));
}

// ---------------------------------------------------------------------------
// 517 · LEÓN
// ---------------------------------------------------------------------------

const MELENA = ['oro0', 'oro1', 'oro2', 'oro2', 'oro3'];
const LEON = ['tierra0', 'tierra1', 'tierra2', 'oro2', 'arena1'];
const LEON_OSC = ['tierra0', 'tierra0', 'tierra1', 'tierra1', 'tierra2'];
const LEON_CREMA = ['piedra2', 'piedra3', 'piedra4', 'crema', 'crema'];

function melena(cx, cy, rx, ry, opciones = {}) {
    const c = nuevo();
    c.elipse(cx, cy, rx, ry, 'crema');
    const n = opciones.tufts || 14;
    for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + (opciones.fase || 0);
        const k = 0.8 + 0.2 * Math.sin(i * 2.3);
        c.disco(cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k, opciones.tam || 4.6, 'crema');
    }
    c.volumen(opciones.ramp || MELENA, { radio: opciones.radio || 8, dither: 0.35, sesgo: opciones.sesgo || 0 });
    for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + 0.35;
        const col = (Math.cos(a) + Math.sin(a)) > 0.2 ? 'oro0' : 'oro1';
        for (let k = 0.4; k <= 0.94; k += 0.09) {
            const aa = a + k * 0.5;
            const x = Math.round(cx + Math.cos(aa) * rx * k);
            const y = Math.round(cy + Math.sin(aa) * ry * k);
            if (c.hay(x, y)) {
                c.px(x, y, col);
            }
        }
    }
    return c;
}

function leonS(frame) {
    const arte = nuevo();
    const oy = balanceo(frame);
    const levA = frame === 1, levB = frame === 2;
    // Patas traseras
    pataVertical(arte, 78, 97, PIES - (levB ? 0 : levA ? 2.8 : 0), 8.5, LEON_OSC, { garras: 'crema' });
    pataVertical(arte, 114, 97, PIES - (levA ? 0 : levB ? 2.8 : 0), 8.5, LEON_OSC, { garras: 'crema' });
    // Cuerpo
    const cuerpo = parte((c) => c.elipse(CX, 96 + oy, 20, 13, 'crema'), LEON, { radio: 9, dither: 0.32 });
    pegar(arte, cuerpo);
    // Patas delanteras
    pataVertical(arte, 84, 100, PIES - (levA ? 2.8 : 0), 9, LEON, { garras: 'crema', pawRamp: LEON });
    pataVertical(arte, 108, 100, PIES - (levB ? 2.8 : 0), 9, LEON, { garras: 'crema', pawRamp: LEON });
    // Melena
    pegar(arte, melena(CX, 75 + oy, 20.5, 19, { fase: frame * 0.15, radio: 10, tam: 4.8 }), 'tinta');
    // Orejas dentro de la melena
    for (const s of [-1, 1]) {
        const e = parte((c) => c.disco(CX + s * 14.5, 62 + oy, 4.2, 'crema'), LEON, { radio: 3, dither: 0.25 });
        e.disco(CX + s * 14.5, 62.5 + oy, 2.1, 'oro2');
        pegar(arte, e, 'tinta');
    }
    // Cara
    const cara = parte((c) => c.elipse(CX, 77 + oy, 11.2, 10.2, 'crema'), LEON, { radio: 7, dither: 0.3 });
    pegar(arte, cara);
    // Hocico
    const hocico = parte((c) => {
        c.elipse(CX - 3.8, 82.6 + oy, 4.6, 4.2, 'crema');
        c.elipse(CX + 3.8, 82.6 + oy, 4.6, 4.2, 'crema');
        c.elipse(CX, 85.4 + oy, 4.8, 3.4, 'crema');
    }, LEON_CREMA, { radio: 3.4, dither: 0.25 });
    hocico.poligono([[CX - 2.4, 79.6 + oy], [CX + 2.4, 79.6 + oy], [CX, 82 + oy]], 'tierra0');
    hocico.px(Math.round(CX - 1), Math.round(79.2 + oy), 'pelo0');
    hocico.px(CX, Math.round(82.4 + oy), 'tierra0');
    for (const [dx, dy] of [[-1, 1], [-2, 1.4], [-3, 1], [1, 1], [2, 1.4], [3, 1]]) {
        hocico.px(Math.round(CX + dx), Math.round(82.8 + oy + dy), 'tierra0');
    }
    pegar(arte, hocico, 'tierra0');
    // Ojos y cejas
    for (const s of [-1, 1]) {
        arte.disco(CX + s * 5.8, 75.4 + oy, 2.7, 'tierra0');
        ojoAnimal(arte, CX + s * 5.8, 75.4 + oy, { grande: true });
        for (let k = 0; k < 4; k++) {
            arte.px(Math.round(CX + s * (3.4 + k)), Math.round(71.8 + oy - k * 0.35), 'oro0');
        }
    }
    return arte;
}

function leonN(frame) {
    const arte = nuevo();
    const oy = balanceo(frame);
    const levA = frame === 1, levB = frame === 2;
    pataVertical(arte, 80, 98, PIES - (levA ? 2.8 : 0), 9.5, LEON, { garras: 'crema', pawRamp: LEON });
    pataVertical(arte, 112, 98, PIES - (levB ? 2.8 : 0), 9.5, LEON, { garras: 'crema', pawRamp: LEON });
    const cuerpo = parte((c) => c.elipse(CX, 95 + oy, 19.5, 13, 'crema'), LEON, { radio: 9, dither: 0.32 });
    pegar(arte, cuerpo);
    // Cola con borlón dorado
    const s = frame === 1 ? -2 : frame === 2 ? 2 : 0;
    trazoVol(arte, [[CX, 88 + oy], [CX + 8, 91 + oy], [CX + 15 + s * 0.4, 86 + oy], [CX + 18 + s, 77 + oy]], [2.7, 1.8], LEON, { radio: 2.6 });
    const punta = parte((c) => c.elipse(CX + 18.5 + s, 73.5 + oy, 4.6, 5.0, 'crema'), MELENA, { radio: 3.2, dither: 0.3 });
    pegar(arte, punta, 'tinta');
    for (const sg of [-1, 1]) {
        const e = parte((c) => c.disco(CX + sg * 14.5, 61 + oy, 4.2, 'crema'), LEON, { radio: 3, dither: 0.25 });
        e.disco(CX + sg * 14.5, 61.4 + oy, 1.9, 'oro1');
        pegar(arte, e, 'tinta');
    }
    pegar(arte, melena(CX, 76 + oy, 20.5, 19, { fase: frame * 0.15, radio: 10, tam: 4.8 }), 'tinta');
    return arte;
}

function leonLateral(frame, dir) {
    const arte = nuevo();
    const X = (v) => CX + dir * v;
    const oy = balanceo(frame);
    const [dxFH, levFH] = paso(frame, true);
    const [dxFF, levFF] = paso(frame, false);
    const [dxNH, levNH] = paso(frame, true);
    const [dxNF, levNF] = paso(frame, false);
    // Cola arqueada con borlón
    const s = frame === 1 ? -2 : frame === 2 ? 2 : 0;
    trazoVol(arte, [[X(-19), 84 + oy], [X(-23), 82 + oy], [X(-24.5), 76 + oy + s * 0.4]], [2.7, 1.8], LEON, { radio: 2.6 });
    const punta = parte((c) => c.elipse(X(-24.5), 70.5 + oy + s, 4.2, 4.8, 'crema'), MELENA, { radio: 3.2, dither: 0.3 });
    pegar(arte, punta, 'tinta');
    // Patas lejanas
    pataLateral(arte, X(-14) + dir * dxFH, 93, PIES - levFH, 8.5, LEON_OSC, dir, { garras: 'crema' });
    pataLateral(arte, X(7) + dir * dxFF, 93, PIES - levFF, 8.5, LEON_OSC, dir, { garras: 'crema' });
    // Cuerpo
    const cuerpo = parte((c) => {
        c.elipse(X(-1), 86 + oy, 22.5, 13.5, 'crema');
        c.disco(X(7), 82 + oy, 11.5, 'crema');
    }, LEON, { radio: 10, dither: 0.32 });
    // Pecho claro
    for (let x = Math.round(X(3)); x <= Math.round(X(16)); x++) {
        for (let y = Math.round(93 + oy); y <= Math.round(99 + oy); y++) {
            if (cuerpo.hay(x, y) && !cuerpo.hay(x, y + 1)) {
                cuerpo.px(x, y, 'crema');
                if (cuerpo.hay(x, y - 1)) {
                    cuerpo.px(x, y - 1, 'arena1');
                }
            }
        }
    }
    pegar(arte, cuerpo);
    // Patas cercanas
    pataLateral(arte, X(-10) + dir * dxNH, 94, PIES - levNH, 9, LEON, dir, { garras: 'crema' });
    pataLateral(arte, X(12) + dir * dxNF, 94, PIES - levNF, 9, LEON, dir, { garras: 'crema' });
    // Melena
    pegar(arte, melena(X(10), 73 + oy, 13.2, 17.5, { tufts: 14, tam: 4.2, radio: 9, fase: frame * 0.15 }), 'tinta');
    // Oreja
    const oreja = parte((c) => c.disco(X(12.5), 59.5 + oy, 4, 'crema'), LEON, { radio: 3, dither: 0.25 });
    oreja.disco(X(12.5), 60 + oy, 1.9, 'oro2');
    pegar(arte, oreja, 'tinta');
    // Cabeza
    const cabeza = parte((c) => c.elipse(X(17.5), 75 + oy, 9.4, 9.2, 'crema'), LEON, { radio: 6, dither: 0.3 });
    pegar(arte, cabeza);
    const hocico = parte((c) => {
        c.elipse(X(22.2), 80 + oy, 5.2, 4.6, 'crema');
        c.elipse(X(18.8), 82.6 + oy, 3.8, 3.2, 'crema');
    }, LEON_CREMA, { radio: 3.2, dither: 0.25 });
    hocico.poligono([[X(23.2), 76.8 + oy], [X(26.8), 77.6 + oy], [X(24.0), 79.8 + oy]], 'tierra0');
    hocico.px(Math.round(X(24.8)), Math.round(77.2 + oy), 'pelo0');
    for (const [fx, fy] of [[24.4, 82.2], [23.0, 82.8], [21.6, 82.6], [20.2, 82.2]]) {
        hocico.px(Math.round(X(fx)), Math.round(fy + oy), 'tierra0');
    }
    pegar(arte, hocico, 'tierra0');
    arte.disco(X(19.4), 73.4 + oy, 2.6, 'tierra0');
    ojoAnimal(arte, X(19.4), 73.4 + oy, { grande: true });
    for (let k = 0; k < 4; k++) {
        arte.px(Math.round(X(15.8 + k * 0.9)), Math.round(69.6 + oy + k * 0.2), 'oro0');
    }
    return arte;
}

export function hojaLeon() {
    return hojaDe((d, f) => (d === 2 ? leonS(f) : d === 0 ? leonN(f) : leonLateral(f, d === 1 ? 1 : -1)));
}

// ---------------------------------------------------------------------------
// 518 · OSO
// ---------------------------------------------------------------------------

const OSO = ['tinta', 'tinta', 'pelo0', 'tierra0', 'tierra1'];
const OSO_OSC = ['tinta', 'tinta', 'tinta', 'pelo0', 'tierra0'];
const OSO_HOCICO = ['tierra0', 'tierra0', 'tierra1', 'arena1', 'arena2'];

function osoS(frame) {
    const arte = nuevo();
    const oy = balanceo(frame);
    const levA = frame === 1, levB = frame === 2;
    pataVertical(arte, 74, 97, PIES - (levB ? 0 : levA ? 2.8 : 0), 11, OSO_OSC, { garras: 'crema' });
    pataVertical(arte, 118, 97, PIES - (levA ? 0 : levB ? 2.8 : 0), 11, OSO_OSC, { garras: 'crema' });
    const cuerpo = parte((c) => {
        c.elipse(CX, 90 + oy, 26, 18.5, 'crema');
        c.disco(CX, 81 + oy, 16, 'crema');
    }, OSO, { radio: 13, dither: 0.32 });
    for (const [dx, dy] of [[-7, 98], [-2, 101], [3, 101], [8, 98], [0, 95], [-5, 92], [5, 92]]) {
        const x = Math.round(CX + dx), y = Math.round(dy + oy);
        if (cuerpo.hay(x, y)) {
            cuerpo.px(x, y, 'tierra0');
            cuerpo.px(x + 1, y, 'tierra0');
            cuerpo.px(x, y + 1, 'pelo0');
        }
    }
    pegar(arte, cuerpo);
    pataVertical(arte, 82, 100, PIES - (levA ? 2.8 : 0), 11.5, OSO, { garras: 'crema' });
    pataVertical(arte, 110, 100, PIES - (levB ? 2.8 : 0), 11.5, OSO, { garras: 'crema' });
    for (const s of [-1, 1]) {
        const e = parte((c) => c.disco(CX + s * 13.5, 55 + oy, 5.3, 'crema'), OSO, { radio: 3.8, dither: 0.25 });
        e.disco(CX + s * 13.5, 55.6 + oy, 2.5, 'tierra0');
        pegar(arte, e, 'tinta');
    }
    const cabeza = parte((c) => c.elipse(CX, 68 + oy, 15, 13.2, 'crema'), OSO, { radio: 9, dither: 0.32 });
    pegar(arte, cabeza);
    const hocico = parte((c) => c.elipse(CX, 74.6 + oy, 7.4, 5.8, 'crema'), OSO_HOCICO, { radio: 4.2, dither: 0.28 });
    hocico.elipse(CX, 71.8 + oy, 2.8, 2.2, 'tinta');
    hocico.px(Math.round(CX - 1), Math.round(70.8 + oy), 'pelo0');
    hocico.px(Math.round(CX), Math.round(76.2 + oy), 'tinta');
    for (const [dx, dy] of [[-1, 1.4], [-2, 1.8], [-3, 1.2], [1, 1.4], [2, 1.8], [3, 1.2]]) {
        hocico.px(Math.round(CX + dx), Math.round(76.2 + oy + dy), 'tierra0');
    }
    pegar(arte, hocico, 'tinta');
    for (const s of [-1, 1]) {
        ojoAnimal(arte, CX + s * 7, 66.2 + oy);
        for (let k = 0; k < 4; k++) {
            arte.px(Math.round(CX + s * (4.2 + k)), Math.round(63.4 + oy - k * 0.3), 'tinta');
        }
    }
    return arte;
}

function osoN(frame) {
    const arte = nuevo();
    const oy = balanceo(frame);
    const levA = frame === 1, levB = frame === 2;
    pataVertical(arte, 78, 100, PIES - (levA ? 2.8 : 0), 12, OSO, { garras: 'crema' });
    pataVertical(arte, 114, 100, PIES - (levB ? 2.8 : 0), 12, OSO, { garras: 'crema' });
    const cuerpo = parte((c) => {
        c.elipse(CX, 88 + oy, 26.5, 19.5, 'crema');
        c.disco(CX, 80 + oy, 16, 'crema');
    }, OSO, { radio: 13, dither: 0.32 });
    for (const [dx, dy] of [[-11, 90], [-4, 97], [4, 97], [11, 90], [-9, 101], [0, 104], [9, 101], [-16, 96], [16, 96]]) {
        const x = Math.round(CX + dx), y = Math.round(dy + oy);
        if (cuerpo.hay(x, y)) {
            cuerpo.px(x, y, 'pelo0');
            cuerpo.px(x + 1, y + 1, 'pelo0');
            cuerpo.px(x - 1, y + 1, 'tierra0');
        }
    }
    pegar(arte, cuerpo);
    const rabo = parte((c) => c.disco(CX, 79 + oy, 4.2, 'crema'), OSO, { radio: 3, dither: 0.25 });
    pegar(arte, rabo, 'tinta');
    for (const s of [-1, 1]) {
        const e = parte((c) => c.disco(CX + s * 13.5, 51 + oy, 5.3, 'crema'), OSO, { radio: 3.8, dither: 0.25 });
        e.disco(CX + s * 13.5, 51.6 + oy, 2.5, 'tierra0');
        pegar(arte, e, 'tinta');
    }
    const nuca = parte((c) => c.elipse(CX, 64 + oy, 14, 11, 'crema'), OSO, { radio: 8, dither: 0.32 });
    pegar(arte, nuca);
    return arte;
}

function osoLateral(frame, dir) {
    const arte = nuevo();
    const X = (v) => CX + dir * v;
    const oy = balanceo(frame);
    const [dxFH, levFH] = paso(frame, true);
    const [dxFF, levFF] = paso(frame, false);
    const [dxNH, levNH] = paso(frame, true);
    const [dxNF, levNF] = paso(frame, false);
    const rabo = parte((c) => c.disco(X(-25.5), 82 + oy, 3.8, 'crema'), OSO, { radio: 3, dither: 0.25 });
    pegar(arte, rabo, 'tinta');
    pataLateral(arte, X(-15) + dir * dxFH, 94, PIES - levFH, 10.5, OSO_OSC, dir, { garras: 'crema' });
    pataLateral(arte, X(8) + dir * dxFF, 94, PIES - levFF, 10.5, OSO_OSC, dir, { garras: 'crema' });
    const cuerpo = parte((c) => {
        c.elipse(X(-1), 83 + oy, 24.5, 17.5, 'crema');
        c.disco(X(5), 73 + oy, 12.5, 'crema');
    }, OSO, { radio: 13, dither: 0.32 });
    for (const [f, y] of [[-17, 71], [-10, 68], [-3, 66], [4, 66], [10, 69], [-12, 82], [-4, 80], [2, 81]]) {
        const x = Math.round(X(f)), yy = Math.round(y + oy);
        if (cuerpo.hay(x, yy)) {
            cuerpo.px(x, yy, 'tierra1');
            cuerpo.px(x - 1, yy + 1, 'tierra0');
        }
    }
    pegar(arte, cuerpo);
    pataLateral(arte, X(-10) + dir * dxNH, 95, PIES - levNH, 11.5, OSO, dir, { garras: 'crema' });
    pataLateral(arte, X(13) + dir * dxNF, 95, PIES - levNF, 11.5, OSO, dir, { garras: 'crema' });
    const ef = parte((c) => c.disco(X(7.5), 57 + oy, 4.6, 'crema'), OSO_OSC, { radio: 3.4, dither: 0.25 });
    pegar(arte, ef, 'tinta');
    const cabeza = parte((c) => c.elipse(X(15.5), 69 + oy, 12, 12.2, 'crema'), OSO, { radio: 8.5, dither: 0.32 });
    pegar(arte, cabeza);
    const en = parte((c) => c.disco(X(11.5), 56.5 + oy, 5.2, 'crema'), OSO, { radio: 3.8, dither: 0.25 });
    en.disco(X(11.5), 57.2 + oy, 2.5, 'tierra0');
    pegar(arte, en, 'tinta');
    const hocico = parte((c) => c.elipse(X(22.2), 75 + oy, 6.4, 5.2, 'crema'), OSO_HOCICO, { radio: 4.2, dither: 0.28 });
    hocico.elipse(X(25.4), 72.2 + oy, 2.5, 2.0, 'tinta');
    hocico.px(Math.round(X(24.6)), Math.round(71.2 + oy), 'pelo0');
    for (const [fx, fy] of [[20.8, 78.2], [22.4, 78.8], [24.0, 78.6], [25.4, 77.8]]) {
        hocico.px(Math.round(X(fx)), Math.round(fy + oy), 'tierra0');
    }
    pegar(arte, hocico, 'tinta');
    ojoAnimal(arte, X(18.2), 68.4 + oy);
    for (let k = 0; k < 4; k++) {
        arte.px(Math.round(X(15.0 + k * 0.9)), Math.round(65.2 + oy + k * 0.2), 'tinta');
    }
    return arte;
}

export function hojaOso() {
    return hojaDe((d, f) => (d === 2 ? osoS(f) : d === 0 ? osoN(f) : osoLateral(f, d === 1 ? 1 : -1)));
}
