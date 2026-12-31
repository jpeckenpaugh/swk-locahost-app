/**
 * BICHOS Y SERPIENTES DE LA ISLA: serpiente (510), escorpión (511), araña (512), naga (513) y
 * cangrejo (514). Hojas 384x512 (3 fotogramas x 4 direcciones, celdas de 128x128), vista
 * oblicua 3/4 picada, base apoyada cerca de y = 112. Paleta cerrada de 48 colores.
 */

import { Lienzo, bezier } from './lienzo.mjs';
import { nuevo, pegar, contornear, hojaDe, parte, trazoVol, ojoAnimal, calcar } from './cuadrupedos.mjs';

const PIES = 112;
const CX = 96;

/** Curva de Catmull-Rom que pasa por todos los puntos de control (espinas de serpiente). */
function catmull(puntos, pasos = 10) {
    const P = [puntos[0], ...puntos, puntos[puntos.length - 1]];
    const out = [];
    for (let i = 1; i < P.length - 2; i++) {
        const p0 = P[i - 1], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2];
        for (let s = 0; s < pasos; s++) {
            const t = s / pasos, t2 = t * t, t3 = t2 * t;
            const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
            const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
            out.push([x, y]);
        }
    }
    out.push(puntos[puntos.length - 1]);
    return out;
}

// ---------------------------------------------------------------------------
// 510 · SERPIENTE
// ---------------------------------------------------------------------------

const SERP = ['hoja0', 'hoja1', 'hoja2', 'hoja3', 'hoja4'];
const SERP_OSC = ['hoja0', 'hoja0', 'hoja1', 'hoja1', 'hoja2'];

/** Cuerpo de serpiente: espina con grosor decreciente y patrón de bandas y sillas. */
function cuerpoSerpiente(arte, espina, r0, r1, opciones = {}) {
    const pts = catmull(espina, 8);
    const c = nuevo();
    const rs = [];
    for (let i = 0; i < pts.length; i++) {
        const t = i / (pts.length - 1);
        const perfil = 0.82 + 0.18 * Math.sin(Math.PI * Math.min(1, t * 1.15));
        const r = r0 + (r1 - r0) * Math.pow(t, 0.9);
        const rr = Math.max(1.2, r * perfil);
        rs.push(rr);
        c.disco(pts[i][0], pts[i][1], rr, 'crema');
    }
    c.volumen(SERP, { radio: Math.max(3.5, r0 * 0.85), dither: 0.3, sesgo: 0.04 });
    // Patrón: bandas oscuras y sillas claras-oliva recorriendo el lomo.
    for (let i = 2; i < pts.length - 1; i++) {
        const [x, y] = pts[i];
        const [xn, yn] = pts[i + 1];
        let tx = xn - x, ty = yn - y;
        const tl = Math.hypot(tx, ty) || 1;
        tx /= tl; ty /= tl;
        const nx = -ty, ny = tx;
        const r = rs[i];
        const fase = i % 15;
        if (fase < 4) {
            // banda oscura
            for (let k = -Math.ceil(r); k <= Math.ceil(r); k++) {
                const px = Math.round(x + nx * k), py = Math.round(y + ny * k);
                if (c.hay(px, py)) {
                    c.px(px, py, k < -r * 0.15 ? 'hoja1' : 'hoja0');
                }
            }
        } else if (fase >= 7 && fase <= 11) {
            // silla oliva con rombo dorado en el centro
            for (let k = -Math.ceil(r * 0.7); k <= Math.ceil(r * 0.7); k++) {
                const px = Math.round(x + nx * k), py = Math.round(y + ny * k);
                if (c.hay(px, py)) {
                    c.px(px, py, Math.abs(k) <= r * 0.36 ? (Math.abs(k) <= r * 0.2 ? 'oro2' : 'oro1') : 'hoja4');
                }
            }
        }
    }
    // Brillo del lomo (línea continua suave desplazada a la luz).
    if (opciones.brillo !== false) {
        for (let i = 4; i < pts.length - 6; i += 2) {
            const [x, y] = pts[i];
            const px = Math.round(x - 1), py = Math.round(y - 1);
            if (c.hay(px, py)) {
                c.px(px, py, i % 6 === 0 && i % 12 !== 0 ? 'hoja4' : (c.colorEn(px, py)[0] === 0x14 ? 'hoja2' : 'hoja3'));
            }
        }
    }
    if (opciones.cerco === null) {
        arte.poner(c);
    } else {
        pegar(arte, c, 'tinta');
    }
    return c;
}

/** Cabeza de serpiente: tipo 'S' (mira al espectador), 'N' (de espaldas), 'E'/'W' (perfil). */
function cabezaSerpiente(arte, hx, hy, tipo, lengua, oy = 0) {
    const y = hy + oy;
    if (tipo === 'S') {
        const c = parte((m) => {
            m.elipse(hx, y, 7.4, 5.6, 'crema');
            m.elipse(hx, y + 2.2, 5.2, 3.4, 'crema');
        }, SERP, { radio: 5.5, dither: 0.28, sesgo: 0.06 });
        // manchas de la frente
        c.px(Math.round(hx - 2), Math.round(y - 2.4), 'hoja1');
        c.px(Math.round(hx + 1), Math.round(y - 2.8), 'hoja1');
        c.px(Math.round(hx + 2), Math.round(y - 1.4), 'hoja4');
        // ojos dorados con pupila rasgada
        for (const s of [-1, 1]) {
            c.disco(hx + s * 3.5, y - 1.4, 2.4, 'hoja0');
            c.elipse(hx + s * 3.5, y - 1.4, 2.1, 1.9, 'oro2');
            c.px(Math.round(hx + s * 3.5), Math.round(y - 1.4), 'tinta');
            c.px(Math.round(hx + s * 3.5), Math.round(y - 2.2), 'tinta');
            c.px(Math.round(hx + s * 3.5 - 0.8), Math.round(y - 2.2), 'crema');
        }
        // cejas y nariz
        c.px(Math.round(hx - 5), Math.round(y - 3.6), 'hoja0');
        c.px(Math.round(hx - 4), Math.round(y - 4.0), 'hoja0');
        c.px(Math.round(hx + 5), Math.round(y - 3.6), 'hoja0');
        c.px(Math.round(hx + 4), Math.round(y - 4.0), 'hoja0');
        c.px(Math.round(hx - 2), Math.round(y + 2.6), 'hoja0');
        c.px(Math.round(hx + 2), Math.round(y + 2.6), 'hoja0');
        // boca
        for (let k = -3; k <= 3; k++) {
            c.px(Math.round(hx + k), Math.round(y + 4.2 + (Math.abs(k) === 3 ? -0.6 : 0)), 'hoja0');
        }
        pegar(arte, c, 'tinta');
        if (lengua > 0) {
            const t = new Lienzo(128, 128);
            const cy = Math.round(y + 4.6);
            for (let k = 0; k <= lengua; k++) {
                t.px(Math.round(hx), cy + k, 'rojo1');
            }
            t.px(Math.round(hx - 1), cy + lengua + 1, 'rojo1');
            t.px(Math.round(hx - 2), cy + lengua + 2, 'rojo0');
            t.px(Math.round(hx + 1), cy + lengua + 1, 'rojo1');
            t.px(Math.round(hx + 2), cy + lengua + 2, 'rojo0');
            pegar(arte, t, 'tinta');
        }
    } else if (tipo === 'N') {
        const c = parte((m) => {
            m.elipse(hx, y, 6.8, 5.2, 'crema');
        }, SERP, { radio: 5, dither: 0.28, sesgo: 0.05 });
        // escamas de la nuca
        c.px(Math.round(hx - 3), Math.round(y - 1), 'hoja1');
        c.px(Math.round(hx), Math.round(y - 2), 'hoja1');
        c.px(Math.round(hx + 3), Math.round(y - 1), 'hoja1');
        c.px(Math.round(hx - 1), Math.round(y + 1), 'hoja4');
        c.px(Math.round(hx + 2), Math.round(y + 1.6), 'hoja1');
        pegar(arte, c, 'tinta');
    } else {
        const dir = tipo === 'E' ? 1 : -1;
        const X = (v) => hx + dir * v;
        const c = parte((m) => {
            m.elipse(hx, y, 7.6, 5.2, 'crema');
            m.elipse(X(4.4), y + 1.0, 4.0, 3.4, 'crema');
        }, SERP, { radio: 5.2, dither: 0.28, sesgo: 0.05 });
        // mancha dorsal
        c.px(Math.round(X(-2)), Math.round(y - 2.6), 'hoja1');
        c.px(Math.round(X(-1)), Math.round(y - 2.2), 'hoja1');
        c.px(Math.round(X(0.6)), Math.round(y - 2.8), 'hoja4');
        // ojo
        c.disco(X(2.6), y - 1.4, 2.4, 'hoja0');
        c.elipse(X(2.8), y - 1.4, 2.0, 1.8, 'oro2');
        c.px(Math.round(X(2.8)), Math.round(y - 1.4), 'tinta');
        c.px(Math.round(X(2.8)), Math.round(y - 2.2), 'tinta');
        c.px(Math.round(X(2.2)), Math.round(y - 2.0), 'crema');
        // ceja y nariz
        c.px(Math.round(X(0.6)), Math.round(y - 3.6), 'hoja0');
        c.px(Math.round(X(1.6)), Math.round(y - 3.8), 'hoja0');
        c.px(Math.round(X(6.6)), Math.round(y + 0.2), 'hoja0');
        // boca
        for (let k = 0; k < 5; k++) {
            c.px(Math.round(X(2.2 + k)), Math.round(y + 3.6 - (k === 4 ? 0.6 : 0)), 'hoja0');
        }
        pegar(arte, c, 'tinta');
        if (lengua > 0) {
            const t = new Lienzo(128, 128);
            for (let k = 0; k <= lengua; k++) {
                t.px(Math.round(X(6.4 + k)), Math.round(y + 4.0 + k * 0.25), 'rojo1');
            }
            const ex = Math.round(X(6.4 + lengua));
            const ey = Math.round(y + 4.0 + lengua * 0.25);
            t.px(ex + dir, ey + 1, 'rojo1');
            t.px(ex + dir * 2, ey + 2, 'rojo0');
            t.px(ex, ey + 1, 'rojo1');
            t.px(ex - dir, ey + 2, 'rojo0');
            pegar(arte, t, 'tinta');
        }
    }
}

function serpienteS(frame) {
    const arte = nuevo();
    const w = [0, 2.2, -2.2][frame];
    const oy = frame === 1 ? -1 : 0;
    const espina = [
        [72, 72 + oy], [82 + w * 0.3, 63 + oy], [97 + w * 0.2, 61 + oy], [111 - w * 0.2, 65 + oy],
        [116, 75 + oy], [108 + w * 0.2, 84 + oy], [95, 81 + oy], [84 - w * 0.2, 85 + oy],
        [80.5 + w * 0.3, 93 + oy], [87 + w * 0.4, 99 + oy]
    ];
    cuerpoSerpiente(arte, espina, 1.8, 5.6, { cerco: null });
    cabezaSerpiente(arte, 97 + w * 0.5, 100, 'S', frame === 1 ? 4 : frame === 2 ? 2 : 0, oy);
    return arte;
}

function serpienteN(frame) {
    const arte = nuevo();
    const w = [0, 2.2, -2.2][frame];
    const oy = frame === 1 ? -1 : 0;
    // De espaldas: la cola queda abajo y la cabeza arriba, mirando al norte.
    const espina = [
        [74, 102 + oy], [84 + w * 0.3, 106 + oy], [99 + w * 0.2, 104 + oy], [111 - w * 0.2, 97 + oy],
        [115, 87 + oy], [107 + w * 0.2, 79 + oy], [93, 80 + oy], [84.5 - w * 0.2, 75 + oy],
        [86 + w * 0.3, 69 + oy], [94 + w * 0.4, 65 + oy]
    ];
    cuerpoSerpiente(arte, espina, 1.8, 5.6, { cerco: null });
    cabezaSerpiente(arte, 95 + w * 0.5, 61, 'N', 0, oy);
    return arte;
}

function serpienteLateral(frame, dir) {
    const arte = nuevo();
    const X = (v) => CX + dir * v;
    const w = [0, 2.4, -2.4][frame];
    const oy = frame === 1 ? -1 : 0;
    const espina = [
        [X(-27), 94 + oy], [X(-16), 88 + oy], [X(-3) + w * 0.4, 92 + oy], [X(9) - w * 0.3, 97 + oy],
        [X(16), 92 + oy], [X(17) + w * 0.3, 85 + oy], [X(13), 80 + oy]
    ];
    cuerpoSerpiente(arte, espina, 1.8, 5.4, { cerco: null });
    cabezaSerpiente(arte, X(16) + w * 0.4, 75, dir > 0 ? 'E' : 'W', frame === 1 ? 4 : frame === 2 ? 2 : 0, oy);
    return arte;
}

export function hojaSerpiente() {
    return hojaDe((d, f) => (d === 2 ? serpienteS(f) : d === 0 ? serpienteN(f) : serpienteLateral(f, d === 1 ? 1 : -1)));
}

// ---------------------------------------------------------------------------
// 511 · ESCORPIÓN
// ---------------------------------------------------------------------------

const ESC = ['tinta', 'tierra0', 'tierra0', 'rojo0', 'tierra1', 'tierra1'];
const ESC_OSC = ['tinta', 'tinta', 'tierra0', 'tierra0', 'tierra0'];
const AGUIJON = ['tierra0', 'oro0', 'oro1', 'oro2', 'oro3'];

function pinzaEscorpion(arte, pcx, pcy, lado, apertura, rampa = ESC) {
    // Lado -1: pinza izquierda (abre hacia la derecha); +1: pinza derecha (abre hacia la izquierda).
    const c = parte((m) => m.elipse(pcx, pcy, 5.6, 4.6, 'crema'), rampa, { radio: 4, dither: 0.25 });
    // dedo fijo (interior)
    const fijo = catmull([[pcx - lado * 2.4, pcy + 3.0], [pcx + lado * 1.6, pcy + 4.6], [pcx + lado * 5.4, pcy + 5.6]], 6);
    for (const [x, y] of fijo) {
        c.disco(x, y, 1.7, 'crema');
    }
    // dedo móvil (exterior, se abre con `apertura`)
    const movil = catmull([[pcx - lado * 2.2, pcy - 2.4], [pcx + lado * 0.8, pcy - 0.4 - apertura * 1.4], [pcx + lado * 4.6, pcy + 2.0 - apertura * 2.2]], 6);
    for (const [x, y] of movil) {
        c.disco(x, y, 1.7, 'crema');
    }
    // volumen del conjunto y brillo ámbar en las pinzas
    c.volumen(rampa, { radio: 4, dither: 0.25, sesgo: 0.04 });
    for (const [x, y] of movil) {
        if (c.hay(Math.round(x), Math.round(y) - 1)) {
            c.px(Math.round(x), Math.round(y) - 1, rampa === ESC_OSC ? 'rojo0' : 'rojo1');
        }
    }
    for (let k = 0; k < 3; k++) {
        const [x, y] = fijo[Math.min(fijo.length - 1, 2 + k * 2)];
        if (c.hay(Math.round(x), Math.round(y))) {
            c.px(Math.round(x), Math.round(y), rampa === ESC_OSC ? 'rojo0' : 'oro1');
            if (c.hay(Math.round(x), Math.round(y) + 1)) {
                c.px(Math.round(x), Math.round(y) + 1, rampa === ESC_OSC ? 'tierra0' : 'oro0');
            }
        }
    }
    pegar(arte, c, 'tinta');
}

function pataBicho(arte, puntos, r0, r1, rampa, opciones = {}) {
    const c = nuevo();
    const pts = catmull(puntos, 7);
    for (let i = 0; i < pts.length; i++) {
        const t = i / (pts.length - 1);
        c.disco(pts[i][0], pts[i][1], r0 + (r1 - r0) * t, 'crema');
    }
    c.volumen(rampa, { radio: Math.max(2, r0 + 0.8), dither: 0.22, sesgo: opciones.sesgo || 0 });
    if (opciones.rodilla !== undefined) {
        const k = Math.floor(pts.length * opciones.rodilla);
        c.px(Math.round(pts[k][0]), Math.round(pts[k][1]), opciones.luzRodilla || 'rojo1');
    }
    pegar(arte, c, 'tinta');
    return c;
}

function escorpionS(frame) {
    const arte = nuevo();
    const oy = frame === 1 ? -1 : 0;
    const w = [0, 1.2, -1.2][frame];
    const apertura = [0.4, 1.3, 0.2][frame];
    // Cola arqueada por encima (detrás del cuerpo)
    const sway = [0, -2.2, 2.2][frame];
    const colaPts = [
        [CX, 82 + oy], [CX - 1.5, 77 + oy], [CX - 6, 72 + oy], [CX - 8.5 + sway * 0.4, 66 + oy],
        [CX - 5 + sway * 0.8, 61 + oy], [CX + 1 + sway, 60 + oy], [CX + 5 + sway, 64 + oy], [CX + 5.5 + sway, 69 + oy]
    ];
    // Segmentos de la cola
    const cola = nuevo();
    const pts = catmull(colaPts, 8);
    for (let i = 0; i < pts.length; i++) {
        const t = i / (pts.length - 1);
        cola.disco(pts[i][0], pts[i][1], 4.2 - t * 1.9, 'crema');
    }
    cola.volumen(ESC, { radio: 4, dither: 0.22, sesgo: 0.04 });
    for (let i = 4; i < pts.length - 3; i += 6) {
        const [x, y] = pts[i];
        for (let k = -2; k <= 2; k++) {
            if (cola.hay(Math.round(x + k), Math.round(y + 1))) {
                cola.px(Math.round(x + k), Math.round(y + 1), 'tierra0');
            }
            if (cola.hay(Math.round(x + k), Math.round(y - 1))) {
                cola.px(Math.round(x + k), Math.round(y - 1), 'rojo1');
            }
        }
    }
    pegar(arte, cola, 'tinta');
    // Aguijón
    const ag = new Lienzo(128, 128);
    const ax = CX + 5.5 + sway, ay = 69 + oy;
    ag.disco(ax, ay + 1.5, 3.0, 'crema');
    for (const [x, y] of catmull([[ax + 0.5, ay + 2.6], [ax + 1.6, ay + 6.0], [ax - 1.6, ay + 9.0]], 6)) {
        ag.disco(x, y, 1.5, 'crema');
    }
    ag.volumen(AGUIJON, { radio: 2.4, dither: 0.2, sesgo: 0.06 });
    ag.px(Math.round(ax - 2), Math.round(ay + 9), 'tierra0');
    pegar(arte, ag, 'tinta');
    // Patas (4 pares)
    const faseA = frame === 1, faseB = frame === 2;
    for (const lado of [-1, 1]) {
        const baseX = CX + lado * 6.2;
        const patas = [
            { y: 89, kx: 15, ky: -4, fx: 20, fy: 1, grupo: 1 },
            { y: 92.5, kx: 18, ky: -1.5, fx: 23, fy: 4, grupo: 0 },
            { y: 96, kx: 18, ky: 2.5, fx: 22, fy: 8, grupo: 1 },
            { y: 99.5, kx: 15, ky: 6, fx: 18, fy: 11, grupo: 0 }
        ];
        for (const p of patas) {
            let dx = 0, dy = 0, dyK = 0;
            const mueve = p.grupo === 1 ? faseA : faseB;
            if (frame !== 0 && mueve) {
                dx = lado * 1.2;
                dy = -1.8;
                dyK = -1.2;
            } else if (frame !== 0) {
                dx = -lado * 0.8;
                dy = 1.0;
            }
            // Las patas traseras se dibujan por detrás del cuerpo; las delanteras por delante.
            pataBicho(arte, [
                [baseX + lado * w * 0.3, p.y + oy],
                [CX + lado * p.kx + dx * 0.5, p.y + p.ky + oy + dyK],
                [CX + lado * p.fx + dx, p.y + p.fy + oy + dy]
            ], 2.2, 1.3, p.grupo === 1 ? ESC : ESC_OSC, { rodilla: 0.5, luzRodilla: 'rojo1' });
        }
    }
    // Cuerpo: abdomen detrás y cefalotórax delante
    const abd = parte((m) => m.elipse(CX + w * 0.4, 86 + oy, 9.2, 6.6, 'crema'), ESC, { radio: 6, dither: 0.25 });
    for (const [dx, dy] of [[-4, -1.5], [-1, -2.6], [2, -2.6], [5, -1.2], [-2, 1.2], [1, 1.4], [4, 1.2]]) {
        abd.px(Math.round(CX + w * 0.4 + dx), Math.round(86 + oy + dy), 'rojo1');
    }
    pegar(arte, abd, 'tinta');
    const cef = parte((m) => {
        m.elipse(CX + w * 0.5, 94 + oy, 7.4, 5.0, 'crema');
        m.disco(CX - 4.5 + w * 0.5, 96.5 + oy, 2.4, 'crema');
        m.disco(CX + 4.5 + w * 0.5, 96.5 + oy, 2.4, 'crema');
    }, ESC, { radio: 5, dither: 0.25, sesgo: 0.05 });
    // ojos
    for (const s of [-1, 1]) {
        cef.px(Math.round(CX + w * 0.5 + s * 2.8), Math.round(93.6 + oy), 'oro2');
        cef.px(Math.round(CX + w * 0.5 + s * 2.8), Math.round(94.6 + oy), 'tinta');
        cef.px(Math.round(CX + w * 0.5 + s * 4.2), Math.round(93.2 + oy), 'oro1');
    }
    pegar(arte, cef, 'tinta');
    // Pinzas delanteras
    for (const lado of [-1, 1]) {
        pataBicho(arte, [
            [CX + lado * 6 + w * 0.5, 95 + oy], [CX + lado * 11.5, 98 + oy], [CX + lado * 14.5, 101 + oy]
        ], 2.8, 2.3, ESC, { rodilla: 0.55, luzRodilla: 'rojo1' });
        pinzaEscorpion(arte, CX + lado * 17.5 + w, 102.5 + oy, lado === -1 ? -1 : 1, apertura);
    }
    return arte;
}

function escorpionN(frame) {
    const arte = nuevo();
    const oy = frame === 1 ? -1 : 0;
    const w = [0, 1.2, -1.2][frame];
    const apertura = [0.4, 1.3, 0.2][frame];
    const sway = [0, 2.2, -2.2][frame];
    // Cabeza y pinzas al fondo (arriba)
    const cef = parte((m) => {
        m.elipse(CX + w * 0.4, 84 + oy, 7.4, 4.8, 'crema');
        m.disco(CX - 4.2 + w * 0.4, 82 + oy, 2.3, 'crema');
        m.disco(CX + 4.2 + w * 0.4, 82 + oy, 2.3, 'crema');
    }, ESC, { radio: 5, dither: 0.25, sesgo: 0.05 });
    pegar(arte, cef, 'tinta');
    for (const lado of [-1, 1]) {
        pataBicho(arte, [
            [CX + lado * 6 + w * 0.5, 83 + oy], [CX + lado * 11.5, 80 + oy], [CX + lado * 14.5, 77 + oy]
        ], 2.8, 2.3, ESC, { rodilla: 0.55, luzRodilla: 'rojo1' });
        pinzaEscorpion(arte, CX + lado * 17 + w, 75.5 + oy, lado, apertura);
    }
    // Patas (4 pares) alrededor del cuerpo
    const faseA = frame === 1, faseB = frame === 2;
    for (const lado of [-1, 1]) {
        const patas = [
            { y: 82, kx: 14, ky: -3, fx: 19, fy: 0, grupo: 0 },
            { y: 86, kx: 18, ky: -1, fx: 23, fy: 2, grupo: 1 },
            { y: 90, kx: 18, ky: 3, fx: 23, fy: 6, grupo: 0 },
            { y: 94, kx: 15, ky: 6, fx: 19, fy: 10, grupo: 1 }
        ];
        for (const p of patas) {
            let dx = 0, dy = 0;
            const mueve = p.grupo === 1 ? faseA : faseB;
            if (frame !== 0 && mueve) {
                dx = lado * 1.2;
                dy = 1.6;
            } else if (frame !== 0) {
                dx = -lado * 0.8;
                dy = -1.0;
            }
            pataBicho(arte, [
                [CX + lado * 6.4, p.y + oy],
                [CX + lado * p.kx + dx * 0.5, p.y + p.ky + oy],
                [CX + lado * p.fx + dx, p.y + p.fy + oy + dy]
            ], 2.2, 1.3, ESC, { rodilla: 0.5, luzRodilla: 'rojo1' });
        }
    }
    // Abdomen detrás (abajo)
    const abd = parte((m) => m.elipse(CX + w * 0.4, 91.5 + oy, 9.2, 6.6, 'crema'), ESC, { radio: 6, dither: 0.25 });
    for (const [dx, dy] of [[-4, -1], [-1, -2.2], [2, -2.2], [5, -0.8], [-2, 2.0], [1, 2.2], [4, 2.0]]) {
        abd.px(Math.round(CX + w * 0.4 + dx), Math.round(91.5 + oy + dy), 'rojo1');
    }
    pegar(arte, abd, 'tinta');
    // Cola arqueada saliendo por la derecha (visible desde atrás)
    const cola = nuevo();
    const pts = catmull([
        [CX + 1, 95 + oy], [CX + 6 + w * 0.4, 101 + oy], [CX + 13 + sway * 0.3, 103 + oy],
        [CX + 18 + sway * 0.6, 98 + oy], [CX + 19 + sway, 91 + oy], [CX + 14 + sway, 87 + oy]
    ], 8);
    for (let i = 0; i < pts.length; i++) {
        const t = i / (pts.length - 1);
        cola.disco(pts[i][0], pts[i][1], 4.2 - t * 2.0, 'crema');
    }
    cola.volumen(ESC, { radio: 4, dither: 0.22, sesgo: 0.04 });
    for (let i = 4; i < pts.length - 3; i += 6) {
        const [x, y] = pts[i];
        for (let k = -2; k <= 2; k++) {
            if (cola.hay(Math.round(x + k), Math.round(y + 1))) {
                cola.px(Math.round(x + k), Math.round(y + 1), 'tierra0');
            }
            if (cola.hay(Math.round(x + k), Math.round(y - 1))) {
                cola.px(Math.round(x + k), Math.round(y - 1), 'rojo1');
            }
        }
    }
    pegar(arte, cola, 'tinta');
    const ag = new Lienzo(128, 128);
    const ax = CX + 12.6 + sway, ay = 86 + oy;
    ag.disco(ax, ay, 3.0, 'crema');
    for (const [x, y] of catmull([[ax - 1.2, ay - 0.6], [ax - 4.2, ay - 0.8], [ax - 6.4, ay + 2.0]], 6)) {
        ag.disco(x, y, 1.5, 'crema');
    }
    ag.volumen(AGUIJON, { radio: 2.4, dither: 0.2, sesgo: 0.06 });
    ag.px(Math.round(ax - 6.4), Math.round(ay + 2.0), 'tierra0');
    pegar(arte, ag, 'tinta');
    return arte;
}

function escorpionLateral(frame, dir) {
    const arte = nuevo();
    const X = (v) => CX + dir * v;
    const oy = frame === 1 ? -1 : 0;
    const apertura = [0.4, 1.3, 0.2][frame];
    const sway = [0, -2.2, 2.2][frame];
    // Cola arqueada sobre el lomo hacia delante
    const cola = nuevo();
    const pts = catmull([
        [X(-17), 91 + oy], [X(-22), 83 + oy], [X(-19 + sway * 0.3, 73 + oy)], [X(-10 + sway * 0.5, 67 + oy)],
        [X(0 + sway * 0.8, 66 + oy)], [X(7 + sway, 71 + oy)], [X(8 + sway, 77 + oy)]
    ], 8);
    for (let i = 0; i < pts.length; i++) {
        const t = i / (pts.length - 1);
        cola.disco(pts[i][0], pts[i][1], 4.4 - t * 2.1, 'crema');
    }
    cola.volumen(ESC, { radio: 4.2, dither: 0.22, sesgo: 0.04 });
    for (let i = 4; i < pts.length - 3; i += 6) {
        const [x, y] = pts[i];
        for (let k = -2; k <= 2; k++) {
            if (cola.hay(Math.round(x + k), Math.round(y + 1))) {
                cola.px(Math.round(x + k), Math.round(y + 1), 'tierra0');
            }
            if (cola.hay(Math.round(x + k), Math.round(y - 1))) {
                cola.px(Math.round(x + k), Math.round(y - 1), 'rojo1');
            }
        }
    }
    pegar(arte, cola, 'tinta');
    // Aguijón
    const ag = new Lienzo(128, 128);
    const ax = X(8) + sway, ay = 77 + oy;
    ag.disco(ax, ay + 1.5, 3.1, 'crema');
    for (const [x, y] of catmull([[ax, ay + 3], [ax - dir * 0.6, ay + 6.6], [ax - dir * 3.4, ay + 8.8]], 6)) {
        ag.disco(x, y, 1.5, 'crema');
    }
    ag.volumen(AGUIJON, { radio: 2.4, dither: 0.2, sesgo: 0.06 });
    ag.px(Math.round(ax - dir * 3.4), Math.round(ay + 8.8), 'tierra0');
    pegar(arte, ag, 'tinta');
    // Patas lejanas
    const faseA = frame === 1, faseB = frame === 2;
    for (let k = 0; k < 4; k++) {
        const x = X(-10 + k * 5.5);
        let pasoX = 0;
        const mueve = (k % 2 === 0) ? faseA : faseB;
        if (frame !== 0) {
            pasoX = (mueve ? 2 : -1.6) * dir;
        }
        pataBicho(arte, [
            [x, 90 + oy], [x - dir * 2.5 + pasoX * 0.4, 83 + oy], [x + pasoX, 86 + oy]
        ], 2.1, 1.3, ESC_OSC, { rodilla: 0.5, luzRodilla: 'rojo0' });
    }
    // Cuerpo: abdomen atrás y cefalotórax delante
    const abd = parte((m) => m.elipse(X(-8), 93 + oy, 10, 7.4, 'crema'), ESC, { radio: 6.5, dither: 0.25 });
    for (const [f, dy] of [[-12, -2.5], [-8, -3.4], [-4, -2.6], [-11, 1.6], [-7, 2.2], [-3, 1.6]]) {
        abd.px(Math.round(X(f)), Math.round(93 + oy + dy), 'rojo1');
    }
    pegar(arte, abd, 'tinta');
    const cef = parte((m) => m.elipse(X(6), 92 + oy, 8.6, 5.8, 'crema'), ESC, { radio: 5.4, dither: 0.25, sesgo: 0.05 });
    cef.px(Math.round(X(10)), Math.round(90.6 + oy), 'oro2');
    cef.px(Math.round(X(10)), Math.round(91.6 + oy), 'tinta');
    cef.px(Math.round(X(8)), Math.round(89.6 + oy), 'oro1');
    pegar(arte, cef, 'tinta');
    // Pinza lejana (arriba) y cercana
    pataBicho(arte, [[X(9), 88 + oy], [X(15), 86 + oy], [X(19), 88 + oy]], 2.5, 2.1, ESC_OSC, { rodilla: 0.5, luzRodilla: 'rojo0' });
    pinzaEscorpion(arte, X(23), 90 + oy, 1, apertura * 0.8, ESC_OSC);
    // Patas cercanas
    for (let k = 0; k < 4; k++) {
        const x = X(-11 + k * 5.6);
        let pasoX = 0, lev = 0;
        const mueve = (k % 2 === 1) ? faseA : faseB;
        if (frame !== 0) {
            if (mueve) {
                pasoX = 2.2 * dir;
                lev = -1.4;
            } else {
                pasoX = -1.6 * dir;
            }
        }
        pataBicho(arte, [
            [x, 96 + oy], [x - dir * 2 + pasoX * 0.4, 103 + oy + lev * 0.5], [x + 1 + pasoX, 108 + oy + lev]
        ], 2.3, 1.4, ESC, { rodilla: 0.5, luzRodilla: 'rojo1' });
    }
    // Pinza cercana
    pataBicho(arte, [[X(8), 95 + oy], [X(14), 98 + oy], [X(18), 100 + oy]], 2.9, 2.4, ESC, { rodilla: 0.5, luzRodilla: 'rojo1' });
    pinzaEscorpion(arte, X(22), 102 + oy, 1, apertura);
    return arte;
}

export function hojaEscorpion() {
    return hojaDe((d, f) => (d === 2 ? escorpionS(f) : d === 0 ? escorpionN(f) : escorpionLateral(f, d === 1 ? 1 : -1)));
}

// ---------------------------------------------------------------------------
// 512 · ARAÑA
// ---------------------------------------------------------------------------

const ARA = ['tinta', 'tinta', 'pelo0', 'piedra0', 'piedra1'];
const ARA_OSC = ['tinta', 'tinta', 'tinta', 'pelo0', 'pelo0'];
const ARA_PATA = ['tinta', 'tinta', 'pelo0', 'pelo0', 'piedra0'];

function pataArana(arte, puntos, r0, r1, rampa = ARA_PATA, rodilla = 0.5) {
    const c = nuevo();
    const pts = catmull(puntos, 8);
    for (let i = 0; i < pts.length; i++) {
        const t = i / (pts.length - 1);
        c.disco(pts[i][0], pts[i][1], r0 + (r1 - r0) * t, 'crema');
    }
    c.volumen(rampa, { radio: Math.max(2, r0 + 0.6), dither: 0.2, sesgo: 0.03 });
    const k = Math.floor(pts.length * rodilla);
    c.px(Math.round(pts[k][0]), Math.round(pts[k][1]), 'piedra1');
    c.px(Math.round(pts[k][0]), Math.round(pts[k][1]) + 1, 'piedra0');
    pegar(arte, c, 'tinta');
    return c;
}

/** Patas de araña en vista frontal/trasera (S/N). */
function patasAranaFrontales(arte, frame, faseA, atras = false) {
    const lados = [-1, 1];
    const patas = [
        { ay: -4, ky: -11, fx: 22, fy: -4 },
        { ay: -1.5, ky: -4, fx: 27, fy: 1 },
        { ay: 1.5, ky: 4, fx: 26, fy: 8 },
        { ay: 4.5, ky: 9, fx: 20, fy: 13 }
    ];
    patas.forEach((p, idx) => {
        for (const lado of lados) {
            const grupo = idx % 2 === 0 ? 1 : 0;
            const mueve = grupo === 1 ? faseA : !faseA;
            let dx = 0, dy = 0;
            if (frame !== 0) {
                if (mueve) { dx = lado * 1.6; dy = -2.2; } else { dx = -lado * 1.2; dy = 0.8; }
            }
            const by = (atras ? 86 : 94) + p.ay * 0.3;
            // rodilla más alta (arriba) para las patas delanteras y más baja para las traseras
            const signo = atras ? 1 : -1;
            pataArana(arte, [
                [CX + lado * (atras ? 5 : 6), by],
                [CX + lado * (14 + Math.abs(p.ky) * 0.35) + dx * 0.4, by + signo * 2 + p.ky * (atras ? -0.45 : 0.52)],
                [CX + lado * p.fx + dx, (atras ? 98 : 92) + p.fy + dy]
            ], 2.5, 1.3, grupo === 1 ? ARA_PATA : ARA_OSC, 0.5);
        }
    });
}

function ojazosArana(arte, ys, xs) {
    // Ojos brillantes: dos grandes dorados + cuatro pequeños ámbar.
    for (const s of [-1, 1]) {
        arte.disco(CX + s * 3.4, ys, 2.6, 'tinta');
        arte.disco(CX + s * 3.4, ys, 2.2, 'oro3');
        arte.disco(CX + s * 3.4 + 0.2, ys + 0.3, 1.3, 'tinta');
        arte.px(Math.round(CX + s * 3.4 - 0.9), Math.round(ys - 1), 'crema');
        arte.disco(CX + s * 6.6, ys - 1.6, 1.3, 'tinta');
        arte.disco(CX + s * 6.6, ys - 1.6, 0.9, 'oro2');
        arte.disco(CX + s * 2.0, ys - 3.6, 1.1, 'tinta');
        arte.disco(CX + s * 2.0, ys - 3.6, 0.8, 'rojo2');
    }
    void xs;
}

/** Marcas del abdomen: chevrones y manchas violeta-rojizas. */
function marcasAbdomen(capa, cx, cy, rx, ry, esc = 1) {
    // chevrones rojizos
    for (const [dy, w] of [[-4, 4], [0, 5.5], [4.5, 4.5], [8, 2.4]]) {
        for (let k = -Math.round(w * esc); k <= Math.round(w * esc); k++) {
            const x = Math.round(cx + k);
            const y = Math.round(cy + dy * esc + Math.abs(k) * 0.42);
            if (capa.hay(x, y)) {
                capa.px(x, y, 'rojo0');
                if (capa.hay(x, y + 1) && Math.abs(k) < w * esc * 0.7) {
                    capa.px(x, y + 1, 'rojo1');
                }
            }
        }
    }
    // motas claras
    for (const [dx, dy] of [[-6, 1], [6, 1], [-3, 6], [4, 6], [0, -7]]) {
        const x = Math.round(cx + dx * esc), y = Math.round(cy + dy * esc);
        if (capa.hay(x, y)) {
            capa.px(x, y, 'piedra2');
        }
    }
}

function aranaS(frame) {
    const arte = nuevo();
    const oy = frame === 1 ? -1 : 0;
    const w = [0, 1.6, -1.6][frame];
    const faseA = frame === 1, faseB = frame === 2;
    // Patas (4 pares, de atrás hacia delante)
    const patas = [
        { ax: 90, ay: 92, kx: 79, ky: 83, fx: 72, fy: 86, grupo: 1 },
        { ax: 89, ay: 94.5, kx: 75, ky: 92, fx: 68, fy: 96, grupo: 0 },
        { ax: 89, ay: 97.5, kx: 75, ky: 102, fx: 69, fy: 107, grupo: 1 },
        { ax: 90, ay: 100, kx: 79, ky: 106, fx: 75, fy: 110, grupo: 0 }
    ];
    for (let i = patas.length - 1; i >= 0; i--) {
        const p = patas[i];
        for (const lado of [-1, 1]) {
            const mueve = p.grupo === 1 ? faseA : faseB;
            let dx = 0, dy = 0;
            if (frame !== 0) {
                if (mueve) { dx = lado * 2.0; dy = -2.2; } else { dx = -lado * 1.2; dy = 0.8; }
            }
            const ax = (lado < 0 ? 192 - p.ax : p.ax) + w * 0.4;
            const kx = (lado < 0 ? 192 - p.kx : p.kx) + w * 0.5 + dx * 0.4;
            const fx = (lado < 0 ? 192 - p.fx : p.fx) + w * 0.3 + dx;
            pataArana(arte, [
                [ax, p.ay + oy],
                [kx, p.ky + oy],
                [fx, p.fy + oy + dy]
            ], 2.6, 1.4, p.grupo === 1 ? ARA_PATA : ARA_OSC, 0.5);
        }
    }
    // Abdomen grande con marcas
    const abd = parte((m) => m.elipse(CX + w * 0.5, 85 + oy, 12.6, 10.6, 'crema'), ARA, { radio: 9, dither: 0.35, sesgo: 0.05 });
    marcasAbdomen(abd, CX + w * 0.5, 85 + oy, 12.6, 10.6, 1);
    for (let k = 0; k < 8; k++) {
        const a = (-0.2 + k * 0.34) * Math.PI;
        const x = Math.round(CX + w * 0.5 + Math.cos(a) * 13.2);
        const y = Math.round(85 + oy - Math.sin(a) * 11.0);
        if (abd.hay(x, y)) {
            abd.px(x, y, 'piedra1');
        }
    }
    pegar(arte, abd, 'tinta');
    // Cefalotórax
    const cef = parte((m) => {
        m.elipse(CX + w * 0.5, 97 + oy, 7.4, 5.4, 'crema');
        m.disco(CX - 4 + w * 0.5, 98.6 + oy, 2.6, 'crema');
        m.disco(CX + 4 + w * 0.5, 98.6 + oy, 2.6, 'crema');
    }, ARA, { radio: 5.5, dither: 0.3, sesgo: 0.06 });
    for (const s of [-1, 1]) {
        cef.disco(CX + w * 0.5 + s * 2.2, 102.0 + oy, 1.9, 'tinta');
        cef.px(Math.round(CX + w * 0.5 + s * 2.8), Math.round(104.0 + oy), 'piedra1');
        cef.px(Math.round(CX + w * 0.5 + s * 2.8), Math.round(105.0 + oy), 'piedra0');
    }
    pegar(arte, cef, 'tinta');
    const ojos = new Lienzo(128, 128);
    ojazosArana(ojos, 95.2 + oy, null);
    arte.poner(ojos);
    return arte;
}

function aranaN(frame) {
    const arte = nuevo();
    const oy = frame === 1 ? -1 : 0;
    const w = [0, 1.6, -1.6][frame];
    const faseA = frame === 1, faseB = frame === 2;
    // Cefalotórax al fondo (arriba) con pedipalpos
    const cef = parte((m) => {
        m.elipse(CX + w * 0.4, 81.5 + oy, 7.2, 5.0, 'crema');
        m.disco(CX - 4 + w * 0.4, 79.6 + oy, 2.4, 'crema');
        m.disco(CX + 4 + w * 0.4, 79.6 + oy, 2.4, 'crema');
    }, ARA, { radio: 5, dither: 0.3, sesgo: 0.05 });
    for (const s of [-1, 1]) {
        cef.disco(CX + w * 0.4 + s * 2.4, 76.8 + oy, 1.8, ARA[2]);
        cef.px(Math.round(CX + w * 0.4 + s * 2.6), Math.round(75.2 + oy), 'piedra1');
    }
    pegar(arte, cef, 'tinta');
    // Patas
    const patas = [
        { ax: 90, ay: 83, kx: 79, ky: 74, fx: 72, fy: 77, grupo: 0 },
        { ax: 89, ay: 85.5, kx: 75, ky: 83, fx: 68, fy: 88, grupo: 1 },
        { ax: 89, ay: 88.5, kx: 75, ky: 93, fx: 69, fy: 98, grupo: 0 },
        { ax: 90, ay: 91, kx: 79, ky: 98, fx: 75, fy: 102, grupo: 1 }
    ];
    for (let i = patas.length - 1; i >= 0; i--) {
        const p = patas[i];
        for (const lado of [-1, 1]) {
            const mueve = p.grupo === 1 ? faseA : faseB;
            let dx = 0, dy = 0;
            if (frame !== 0) {
                if (mueve) { dx = lado * 2.0; dy = 2.2; } else { dx = -lado * 1.2; dy = -0.8; }
            }
            const ax = (lado < 0 ? 192 - p.ax : p.ax) + w * 0.4;
            const kx = (lado < 0 ? 192 - p.kx : p.kx) + dx * 0.4;
            const fx = (lado < 0 ? 192 - p.fx : p.fx) + dx;
            pataArana(arte, [
                [ax, p.ay + oy],
                [kx, p.ky + oy],
                [fx, p.fy + oy + dy]
            ], 2.6, 1.4, p.grupo === 1 ? ARA_OSC : ARA_PATA, 0.5);
        }
    }
    // Abdomen (abajo, lo más grande) con marcas y hileras
    const abd = parte((m) => m.elipse(CX + w * 0.5, 92.5 + oy, 12.8, 11.0, 'crema'), ARA, { radio: 9, dither: 0.35, sesgo: 0.05 });
    marcasAbdomen(abd, CX + w * 0.5, 92.5 + oy, 12.8, 11.0, 1);
    for (const s of [-1, 1]) {
        abd.disco(CX + w * 0.5 + s * 2.2, 104.4 + oy, 1.6, 'tinta');
        abd.px(Math.round(CX + w * 0.5 + s * 2.2), Math.round(104 + oy), 'piedra1');
    }
    pegar(arte, abd, 'tinta');
    return arte;
}

function aranaLateral(frame, dir) {
    const arte = nuevo();
    const X = (v) => CX + dir * v;
    const oy = frame === 1 ? -1 : 0;
    const faseA = frame === 1, faseB = frame === 2;
    // Patas lejanas (hacia arriba)
    const lejanas = [
        { bx: -17, ky: -17, tx: 3, fx: 6, fy: 66 },
        { bx: -9, ky: -20, tx: 4, fx: 8, fy: 64 },
        { bx: -2, ky: -19, tx: 4, fx: 8, fy: 65 },
        { bx: 5, ky: -15, tx: 3, fx: 8, fy: 68 }
    ];
    lejanas.forEach((p, k) => {
        const mueve = (k % 2 === 0) ? faseA : faseB;
        const dx = frame === 0 ? 0 : (mueve ? 2.2 : -1.6) * dir;
        const dy = frame !== 0 && mueve ? -1.8 : 0;
        pataArana(arte, [
            [X(p.bx), 88 + oy],
            [X(p.bx + p.tx - 3) + dx * 0.4, 88 + oy + p.ky],
            [X(p.bx + p.tx) + dx, p.fy + oy + dy]
        ], 2.5, 1.4, ARA_OSC, 0.5);
    });
    // Abdomen detrás
    const abd = parte((m) => m.elipse(X(-11), 92 + oy, 13.0, 10.4, 'crema'), ARA, { radio: 9, dither: 0.35, sesgo: 0.05 });
    marcasAbdomen(abd, X(-11), 92 + oy, 13.0, 10.4, 1);
    pegar(arte, abd, 'tinta');
    // Cefalotórax delante
    const cef = parte((m) => {
        m.elipse(X(4.6), 94.4 + oy, 8.0, 6.0, 'crema');
        m.disco(X(9), 96.6 + oy, 2.8, 'crema');
    }, ARA, { radio: 5.5, dither: 0.3, sesgo: 0.06 });
    cef.disco(X(8.8), 99.6 + oy, 1.9, 'tinta');
    cef.px(Math.round(X(10.4)), Math.round(101.0 + oy), 'piedra1');
    cef.px(Math.round(X(11.0)), Math.round(102.0 + oy), 'piedra0');
    pegar(arte, cef, 'tinta');
    // Ojos brillantes (perfil)
    const ojos = new Lienzo(128, 128);
    for (const [fx, fy, r, col] of [[8.6, 91.2, 2.2, 'oro3'], [5.8, 91.8, 1.6, 'oro3'], [10.4, 92.8, 1.1, 'oro2'], [4.4, 90.2, 1.0, 'rojo2'], [3.8, 93.4, 0.9, 'oro1']]) {
        ojos.disco(X(fx), fy + oy, r + 0.6, 'tinta');
        ojos.disco(X(fx), fy + oy, r, col);
        if (r > 1.4) {
            ojos.px(Math.round(X(fx)) + 1, Math.round(fy + oy) + 1, 'tinta');
            ojos.px(Math.round(X(fx)) - 1, Math.round(fy + oy) - 1, 'crema');
        }
    }
    arte.poner(ojos);
    // Patas cercanas (hacia abajo)
    const cercanas = [
        { bx: -15, kx: -3, ky: 12, fx: 3, fy: 108 },
        { bx: -8, kx: -3, ky: 14, fx: 3, fy: 110 },
        { bx: -1, kx: -2, ky: 14, fx: 3, fy: 110 },
        { bx: 5, kx: 0, ky: 11, fx: 3, fy: 109 }
    ];
    cercanas.forEach((p, k) => {
        const mueve = (k % 2 === 1) ? faseA : faseB;
        const dx = frame === 0 ? 0 : (mueve ? 2.4 : -1.8) * dir;
        const dy = frame !== 0 && mueve ? -2.0 : 0;
        pataArana(arte, [
            [X(p.bx), 97 + oy],
            [X(p.bx + p.kx) + dx * 0.4, 97 + oy + p.ky],
            [X(p.bx + p.kx + p.fx) + dx, p.fy + oy + dy]
        ], 2.5, 1.4, ARA_PATA, 0.5);
    });
    return arte;
}

export function hojaArana() {
    return hojaDe((d, f) => (d === 2 ? aranaS(f) : d === 0 ? aranaN(f) : aranaLateral(f, d === 1 ? 1 : -1)));
}

// ---------------------------------------------------------------------------
// 514 · CANGREJO
// ---------------------------------------------------------------------------

const CANG = ['rojo0', 'rojo0', 'rojo0', 'rojo1', 'rojo1', 'rojo2'];
const CANG_OSC = ['rojo0', 'rojo0', 'rojo0', 'rojo0', 'rojo1'];
const CANG_PATA = ['tierra0', 'rojo0', 'rojo0', 'rojo1', 'rojo1'];

function pinzaCangrejo(arte, px, py, lado, apertura, rampa = CANG, opciones = {}) {
    // Lado -1: pinza a la izquierda del espectador; +1: a la derecha. Los dedos miran hacia dentro/abajo.
    const c = parte((m) => {
        m.elipse(px, py, 5.6, 4.8, 'crema');
        m.disco(px + lado * 1.2, py - 1.4, 3.6, 'crema');
    }, rampa, { radio: 4, dither: 0.28, sesgo: 0.05 });
    // dedo fijo (inferior)
    const fijo = catmull([[px + lado * 2.4, py + 3.0], [px - lado * 1.4, py + 5.0], [px - lado * 4.8, py + 5.8]], 6);
    // dedo móvil (superior, se abre con `apertura`)
    const movil = catmull([[px + lado * 2.2, py - 2.4], [px - lado * 1.0, py - 0.6 - apertura * 1.3], [px - lado * 4.6, py + 1.6 - apertura * 2.4]], 6);
    for (const pts of [fijo, movil]) {
        for (let i = 0; i < pts.length; i++) {
            const t = i / (pts.length - 1);
            c.disco(pts[i][0], pts[i][1], 2.2 - t * 0.7, 'crema');
        }
    }
    c.volumen(rampa, { radio: 4.2, dither: 0.28, sesgo: 0.05 });
    // brillos y puntas oscuras
    for (const [x, y] of fijo) {
        if (c.hay(Math.round(x), Math.round(y) - 1)) {
            c.px(Math.round(x), Math.round(y) - 1, rampa === CANG_OSC ? 'rojo0' : 'oro2');
        }
    }
    c.px(Math.round(movil[movil.length - 1][0]), Math.round(movil[movil.length - 1][1]), 'rojo0');
    c.px(Math.round(fijo[fijo.length - 1][0]), Math.round(fijo[fijo.length - 1][1]), 'rojo0');
    if (!opciones.sinBrillo) {
        c.px(Math.round(px + lado * 1.6), Math.round(py - 3.4), 'oro2');
        c.px(Math.round(px + lado * 2.4), Math.round(py - 2.4), 'oro2');
    }
    pegar(arte, c, 'tinta');
}

function caparazonCangrejo(cx, cy, rx, ry) {
    const c = parte((m) => {
        m.elipse(cx, cy, rx, ry, 'crema');
        m.disco(cx - rx * 0.5, cy + ry * 0.35, rx * 0.36, 'crema');
        m.disco(cx + rx * 0.5, cy + ry * 0.35, rx * 0.36, 'crema');
    }, CANG, { radio: ry * 0.85, dither: 0.32, sesgo: 0.04 });
    // Motas y brillos del caparazón
    for (const [dx, dy, col] of [[-0.45, -0.25, 'oro2'], [-0.2, -0.5, 'oro2'], [0.15, -0.4, 'oro1'], [0.45, -0.15, 'oro1'], [-0.6, 0.2, 'rojo2'], [0.6, 0.25, 'rojo2'], [0, -0.05, 'rojo2']]) {
        const x = Math.round(cx + dx * rx), y = Math.round(cy + dy * ry);
        if (c.hay(x, y)) {
            c.px(x, y, col);
            if (col === 'oro2' && c.hay(x + 1, y)) {
                c.px(x + 1, y, 'oro2');
            }
        }
    }
    // borde inferior claro (vientre asomando)
    for (let x = Math.round(cx - rx * 0.7); x <= Math.round(cx + rx * 0.7); x++) {
        for (let y = Math.round(cy + ry * 0.4); y <= Math.round(cy + ry + 1); y++) {
            if (c.hay(x, y) && !c.hay(x, y + 1)) {
                c.px(x, y, 'crema');
                if (c.hay(x, y - 1)) {
                    c.px(x, y - 1, 'arena2');
                }
            }
        }
    }
    return c;
}

function patasCangrejoS(arte, frame, ladoBase = 0) {
    // Tres patas por lado en vistas S/N. `ladoBase` = 0: las izq levantan en frame1; 1: al revés.
    const faseA = frame === 1, faseB = frame === 2;
    for (const lado of [-1, 1]) {
        const patas = [
            { ax: 11, ay: 93, kx: 17, ky: 2, fx: 21, fy: 6 },
            { ax: 13, ay: 95, kx: 20, ky: 5, fx: 24, fy: 9 },
            { ax: 11, ay: 97, kx: 17, ky: 8, fx: 21, fy: 11.5 }
        ];
        patas.forEach((p, idx) => {
            const grupo = (idx + ladoBase) % 2;
            const mueve = lado === -1 ? (grupo === 0 ? faseA : faseB) : (grupo === 0 ? faseB : faseA);
            let dx = 0, dy = 0;
            if (frame !== 0) {
                if (mueve) {
                    dx = lado * 2.0;
                    dy = -2.2;
                } else {
                    dx = -lado * 0.8;
                    dy = 0.6;
                }
            }
            trazoVol(arte, [
                [CX + lado * p.ax, p.ay + oyCang(frame)],
                [CX + lado * p.kx + dx * 0.5, p.ay + p.ky - 2.6 + oyCang(frame)],
                [CX + lado * p.fx + dx, p.ay + p.fy + oyCang(frame) + dy]
            ], [2.5, 1.5], CANG_PATA, { radio: 2.6, cerco: 'tinta' });
        });
    }
}

function oyCang(frame) {
    return frame === 0 ? 0 : -1;
}

function cangrejoS(frame) {
    const arte = nuevo();
    const oy = oyCang(frame);
    const w = [0, 1.6, -1.6][frame];
    const apertura = [0.3, 1.1, 0.1][frame];
    // Patas
    patasCangrejoS(arte, frame);
    // Caparazón
    const cap = caparazonCangrejo(CX + w * 0.5, 93 + oy, 16, 10.5);
    pegar(arte, cap, 'tinta');
    // Ojos en pedúnculos
    for (const s of [-1, 1]) {
        const ex = CX + s * 5.4 + w * 0.5, ey = 80 + oy;
        trazoVol(arte, [[CX + s * 5 + w * 0.5, 86 + oy], [ex, 84 + oy], [ex + s * 0.6, ey + 2]], [2.0, 1.6], CANG_PATA, { radio: 2.2, cerco: 'tinta' });
        const ojo = parte((m) => m.disco(ex + s * 0.6, ey, 2.7, 'crema'), ['piedra2', 'piedra3', 'crema', 'crema', 'crema'], { radio: 2.4, dither: 0.15 });
        ojo.disco(ex + s * 0.9, ey + 0.3, 1.4, 'tinta');
        ojo.px(Math.round(ex + s * 0.6 - 0.8), Math.round(ey - 0.8), 'crema');
        pegar(arte, ojo, 'tinta');
    }
    // Pinzas grandes
    for (const lado of [-1, 1]) {
        trazoVol(arte, [
            [CX + lado * 12 + w * 0.5, 94 + oy], [CX + lado * 19 + w * 0.6, 96 + oy], [CX + lado * 22 + w * 0.6, 99 + oy]
        ], [3.2, 2.7], CANG, { radio: 3, cerco: 'tinta' });
        pinzaCangrejo(arte, CX + lado * 24 + w * 0.8, 100.5 + oy, lado, apertura);
    }
    // Boca (maxilípedos)
    for (let k = -2; k <= 2; k++) {
        arte.px(Math.round(CX + k + w * 0.5), Math.round(104 + oy), k % 2 === 0 ? 'arena2' : 'crema');
        arte.px(Math.round(CX + k + w * 0.5), Math.round(105 + oy), 'tierra1');
    }
    return arte;
}

function cangrejoN(frame) {
    const arte = nuevo();
    const oy = oyCang(frame);
    const w = [0, 1.6, -1.6][frame];
    const apertura = [0.3, 1.1, 0.1][frame];
    patasCangrejoS(arte, frame, 1);
    // Pinzas asomando por delante (arriba)
    for (const lado of [-1, 1]) {
        trazoVol(arte, [
            [CX + lado * 12 + w * 0.5, 88 + oy], [CX + lado * 18 + w * 0.6, 85 + oy], [CX + lado * 21 + w * 0.6, 82 + oy]
        ], [3.2, 2.7], CANG_OSC, { radio: 3, cerco: 'tinta' });
        pinzaCangrejo(arte, CX + lado * 23.5 + w * 0.8, 79 + oy, lado, apertura, CANG_OSC, { sinBrillo: true });
    }
    // Caparazón (dorso)
    const cap = caparazonCangrejo(CX + w * 0.5, 94 + oy, 16.5, 11);
    pegar(arte, cap, 'tinta');
    return arte;
}

function cangrejoLateral(frame, dir) {
    const arte = nuevo();
    const X = (v) => CX + dir * v;
    const oy = oyCang(frame);
    const w = [0, 1.4, -1.4][frame];
    const apertura = [0.3, 1.1, 0.1][frame];
    const faseA = frame === 1, faseB = frame === 2;
    // Pinza lejana (arriba)
    trazoVol(arte, [[X(4), 86 + oy], [X(10), 83 + oy], [X(14), 84 + oy]], [2.8, 2.4], CANG_OSC, { radio: 2.8, cerco: 'tinta' });
    pinzaCangrejo(arte, X(18), 85 + oy, 1, apertura * 0.8, CANG_OSC, { sinBrillo: true });
    // Patas lejanas
    for (let k = 0; k < 3; k++) {
        const bx = X(-11 + k * 7);
        const mueve = (k % 2 === 0) ? faseA : faseB;
        let dx = 0, dy = 0;
        if (frame !== 0) {
            if (mueve) { dx = 2.2 * dir; dy = -1.8; } else { dx = -1.4 * dir; }
        }
        trazoVol(arte, [[bx, 88 + oy], [bx - dir * 2 + dx * 0.4, 80 + oy], [bx + dx, 84 + oy + dy]], [2.3, 1.5], CANG_OSC, { radio: 2.4, cerco: 'tinta' });
    }
    // Caparazón
    const cap = caparazonCangrejo(X(-1) + w * 0.4, 90 + oy, 15.5, 11.5);
    pegar(arte, cap, 'tinta');
    // Ojos en pedúnculos (arriba, mirando al frente)
    for (const [fx, fy, s] of [[5.5, 4.5, 1], [11, 5.5, 1]]) {
        const ex = X(fx + 2.2), ey = 79.5 + fy + oy;
        trazoVol(arte, [[X(fx), 86 + oy], [X(fx + 1.2), 83 + oy], [ex, ey + 2]], [2.0, 1.6], CANG_PATA, { radio: 2.2, cerco: 'tinta' });
        const ojo = parte((m) => m.disco(ex, ey, 2.6, 'crema'), ['piedra2', 'piedra3', 'crema', 'crema', 'crema'], { radio: 2.4, dither: 0.15 });
        ojo.disco(ex + dir * 0.5, ey + 0.3, 1.4, 'tinta');
        ojo.px(Math.round(ex - 0.8), Math.round(ey - 0.8), 'crema');
        pegar(arte, ojo, 'tinta');
        void s;
    }
    // Patas cercanas
    for (let k = 0; k < 3; k++) {
        const bx = X(-10 + k * 7);
        const mueve = (k % 2 === 1) ? faseA : faseB;
        let dx = 0, dy = 0;
        if (frame !== 0) {
            if (mueve) { dx = 2.2 * dir; dy = -1.8; } else { dx = -1.4 * dir; }
        }
        trazoVol(arte, [[bx, 96 + oy], [bx + dx * 0.4, 104 + oy], [bx + dx + dir * 1.5, 109 + oy + dy]], [2.6, 1.6], CANG_PATA, { radio: 2.6, cerco: 'tinta' });
    }
    // Pinza cercana
    trazoVol(arte, [[X(8), 93 + oy], [X(14), 96 + oy], [X(18), 97 + oy]], [3.2, 2.7], CANG, { radio: 3, cerco: 'tinta' });
    pinzaCangrejo(arte, X(22.5), 98 + oy, 1, apertura);
    // Boca
    for (let k = 0; k < 3; k++) {
        arte.px(Math.round(X(13 + k)), Math.round(95.5 + oy + k * 0.2), k % 2 === 0 ? 'crema' : 'arena2');
    }
    return arte;
}

export function hojaCangrejo() {
    return hojaDe((d, f) => (d === 2 ? cangrejoS(f) : d === 0 ? cangrejoN(f) : cangrejoLateral(f, d === 1 ? 1 : -1)));
}

// ---------------------------------------------------------------------------
// 513 · NAGA
// ---------------------------------------------------------------------------

const NAGA = ['hoja0', 'hoja1', 'jade0', 'jade1', 'hoja4'];
const NAGA_OSC = ['hoja0', 'hoja0', 'hoja1', 'hoja1', 'jade0'];
const NAGA_PIEL = ['hoja0', 'hoja1', 'jade0', 'jade1', 'hoja4'];
const NAGA_BELLY = ['tierra0', 'arena1', 'arena2', 'crema', 'crema'];
const ORO = ['oro0', 'oro1', 'oro2', 'oro2', 'oro3'];

/** Escamas decorativas de la naga (comillas verde claro). */
function escamasNaga(capa, x0, y0, x1, y1, col = 'jade1') {
    for (let y = Math.round(y0); y <= Math.round(y1); y += 3) {
        for (let x = Math.round(x0); x <= Math.round(x1); x += 3) {
            const xx = x + (Math.floor(y / 3) % 2 ? 1 : 0);
            if (capa.hay(xx, y) && capa.hay(xx + 1, y + 1)) {
                capa.px(xx, y, col);
            }
        }
    }
}

/** Anillo o brazalete dorado alrededor de un punto. */
function brazalete(arte, x, y, rx, ry, horizontal = true) {
    const c = parte((m) => {
        if (horizontal) {
            m.elipse(x, y, rx, ry, 'crema');
        } else {
            m.rectRedondo(x - rx, y - ry, rx * 2, ry * 2, 2, 'crema');
        }
    }, ORO, { radio: 2.6, dither: 0.2, sesgo: 0.05 });
    pegar(arte, c, 'tinta');
}

/** Cabeza de la naga con capucha de cobra y corona. tipo: 'S' | 'N' | 'E' | 'W'. */
function cabezaNaga(arte, tipo, oy, lengua, frame) {
    const dir = tipo === 'E' ? 1 : tipo === 'W' ? -1 : 0;
    const X = (v) => CX + dir * v;
    const fase = frame === 1 ? -1 : frame === 2 ? 1 : 0;

    // Capucha de cobra (detrás de la cabeza)
    const capucha = nuevo();
    const lateral = tipo === 'E' || tipo === 'W';
    const hcx = lateral ? X(-5) : CX;
    const hrx = lateral ? 15.5 : 21;
    capucha.elipse(hcx, 55 + oy, hrx, 16.5, 'crema');
    capucha.disco(hcx - (lateral ? 10.5 : 16), 62 + oy, 8.5, 'crema');
    capucha.disco(hcx + (lateral ? 10.5 : 16), 62 + oy, 8.5, 'crema');
    capucha.volumen(NAGA, { radio: 10, dither: 0.35, sesgo: 0.02 });
    // borde dorado de la capucha
    for (let a = 0; a < 360; a += 3) {
        const ang = (a * Math.PI) / 180;
        const x = Math.round(hcx + Math.cos(ang) * (hrx - 0.6));
        const y = Math.round(55 + oy + Math.sin(ang) * 16);
        if (capucha.hay(x, y) && !capucha.hay(x + Math.round(Math.cos(ang) * 1.6), y + Math.round(Math.sin(ang) * 1.6))) {
            capucha.px(x, y, Math.sin(ang) < 0.2 ? 'oro2' : 'oro1');
        }
    }
    // escamas de la capucha
    escamasNaga(capucha, hcx - hrx + 2, 44 + oy, hcx + hrx - 2, 66 + oy, 'jade1');
    // Ocelos / marcas de la capucha
    const ocelos = tipo === 'S' || tipo === 'N' ? (tipo === 'S' ? [hcx - 12, hcx + 12] : [hcx - 13, hcx + 13]) : [X(-9)];
    for (const ox of ocelos) {
        const oy2 = 54 + oy;
        if (capucha.hay(Math.round(ox), Math.round(oy2))) {
            capucha.disco(ox, oy2, 4.6, 'oro1');
            capucha.disco(ox, oy2, 3.6, 'oro2');
            capucha.disco(ox, oy2, 2.4, 'tinta');
            capucha.disco(ox, oy2, 1.5, 'rojo1');
            capucha.px(Math.round(ox - 2), Math.round(oy2 - 2), 'oro3');
        }
    }
    if (tipo === 'N') {
        // línea dorsal oscura en la capucha vista de espaldas
        for (let yy = 40; yy <= 70; yy++) {
            for (let k = -1; k <= 1; k++) {
                if (capucha.hay(CX + k, yy + oy)) {
                    capucha.px(CX + k, yy + oy, k === 0 ? 'hoja0' : 'hoja1');
                }
            }
        }
        for (let yy = 44; yy <= 68; yy += 6) {
            if (capucha.hay(CX, yy + oy)) {
                capucha.px(CX, yy + oy, 'jade1');
                capucha.px(CX - 1, yy + 1 + oy, 'jade1');
            }
        }
    }
    pegar(arte, capucha, 'tinta');

    // Cabeza
    if (tipo === 'S') {
        const c = parte((m) => {
            m.elipse(CX, 51 + oy, 9.2, 8.0, 'crema');
            m.elipse(CX, 56.6 + oy, 5.6, 4.4, 'crema');
        }, NAGA, { radio: 6, dither: 0.3, sesgo: 0.05 });
        // frente más clara
        for (let k = -3; k <= 3; k++) {
            if (c.hay(CX + k, 55 + oy)) {
                c.px(CX + k, 55 + oy, 'jade1');
                c.px(CX + k, 56 + oy, 'jade1');
            }
        }
        // ojos dorados con pupila rasgada
        for (const s of [-1, 1]) {
            c.disco(CX + s * 4.8, 50.4 + oy, 2.9, 'hoja0');
            c.elipse(CX + s * 4.8, 50.4 + oy, 2.5, 2.2, 'oro2');
            c.px(Math.round(CX + s * 4.8), Math.round(50.4 + oy), 'tinta');
            c.px(Math.round(CX + s * 4.8), Math.round(49.4 + oy), 'tinta');
            c.px(Math.round(CX + s * 4.8 - 0.9), Math.round(49.4 + oy), 'crema');
        }
        // cejas
        for (const s of [-1, 1]) {
            for (let k = 0; k < 4; k++) {
                c.px(Math.round(CX + s * (2.6 + k)), Math.round(46.4 + oy - k * 0.4), 'hoja0');
            }
        }
        // nariz y boca
        c.px(CX - 1, 56 + oy, 'hoja0');
        c.px(CX + 1, 56 + oy, 'hoja0');
        for (let k = -3; k <= 3; k++) {
            c.px(CX + k, 60 + oy + (Math.abs(k) === 3 ? -1 : 0), 'hoja0');
        }
        pegar(arte, c, 'tinta');
        // lengua bífida
        if (lengua > 0) {
            const t = new Lienzo(128, 128);
            const y0 = 60 + oy;
            for (let k = 1; k <= lengua; k++) {
                t.px(CX, y0 + k, 'rojo1');
            }
            t.px(CX - 1, y0 + lengua + 1, 'rojo1');
            t.px(CX - 2, y0 + lengua + 2, 'rojo0');
            t.px(CX + 1, y0 + lengua + 1, 'rojo1');
            t.px(CX + 2, y0 + lengua + 2, 'rojo0');
            pegar(arte, t, 'tinta');
        }
    } else if (tipo === 'N') {
        const c = parte((m) => m.elipse(CX, 51 + oy, 8.6, 7.4, 'crema'), NAGA, { radio: 6, dither: 0.3, sesgo: 0.05 });
        escamasNaga(c, CX - 7, 46 + oy, CX + 7, 56 + oy, 'jade1');
        c.px(CX, 50 + oy, 'hoja1');
        c.px(CX - 2, 51 + oy, 'hoja1');
        c.px(CX + 2, 51 + oy, 'hoja1');
        pegar(arte, c, 'tinta');
    } else {
        // Perfil E/W
        const c = parte((m) => {
            m.elipse(X(2.6), 50.6 + oy, 9.6, 7.6, 'crema');
            m.elipse(X(10.8), 54.4 + oy, 5.4, 4.3, 'crema');
        }, NAGA, { radio: 6, dither: 0.3, sesgo: 0.05 });
        for (const [fx, fy] of [[8.4, 53.2], [9.4, 54.2], [7.2, 53.8]]) {
            if (c.hay(Math.round(X(fx)), Math.round(fy + oy))) {
                c.px(Math.round(X(fx)), Math.round(fy + oy), 'jade1');
            }
        }
        // ojo
        c.disco(X(5.4), 50.2 + oy, 2.9, 'hoja0');
        c.elipse(X(5.6), 50.2 + oy, 2.4, 2.1, 'oro2');
        c.px(Math.round(X(5.6)), Math.round(50.2 + oy), 'tinta');
        c.px(Math.round(X(5.6)), Math.round(49.2 + oy), 'tinta');
        c.px(Math.round(X(5.0)), Math.round(49.4 + oy), 'crema');
        // ceja
        for (let k = 0; k < 5; k++) {
            c.px(Math.round(X(1.8 + k)), Math.round(46.0 + oy + k * 0.25), 'hoja0');
        }
        // nariz y boca
        c.px(Math.round(X(12.6)), Math.round(52.6 + oy), 'hoja0');
        for (let k = 0; k < 6; k++) {
            c.px(Math.round(X(5.6 + k)), Math.round(58.0 + oy - (k > 4 ? 1 : 0)), 'hoja0');
        }
        pegar(arte, c, 'tinta');
        if (lengua > 0) {
            const t = new Lienzo(128, 128);
            const y0 = 58 + oy;
            for (let k = 0; k <= lengua; k++) {
                t.px(Math.round(X(12 + k)), Math.round(y0 + 1 + k * 0.3), 'rojo1');
            }
            const ex = Math.round(X(12 + lengua));
            const ey = Math.round(y0 + 1 + lengua * 0.3);
            t.px(ex + dir, ey + 1, 'rojo1');
            t.px(ex + dir * 2, ey + 2, 'rojo0');
            t.px(ex, ey + 1, 'rojo1');
            t.px(ex - dir, ey + 2, 'rojo0');
            pegar(arte, t, 'tinta');
        }
    }

    // Corona de oro
    const cor = nuevo();
    if (tipo === 'S' || tipo === 'N') {
        // banda
        const pts = bezier([[CX - 8, 44.6 + oy], [CX, 40.6 + oy], [CX + 8, 44.6 + oy]], 40);
        for (const [x, y] of pts) {
            const xi = Math.round(x), yi = Math.round(y);
            cor.px(xi, yi - 1, 'oro3');
            cor.px(xi, yi, 'oro2');
            cor.px(xi, yi + 1, 'oro1');
        }
        // puntas
        cor.poligono([[CX - 4.6, 41 + oy], [CX, 32.5 + oy], [CX + 4.6, 41 + oy]], 'crema');
        cor.poligono([[CX - 9.4, 44.6 + oy], [CX - 7.6, 37.6 + oy], [CX - 4.6, 42.6 + oy]], 'crema');
        cor.poligono([[CX + 9.4, 44.6 + oy], [CX + 7.6, 37.6 + oy], [CX + 4.6, 42.6 + oy]], 'crema');
        cor.volumen(['oro0', 'oro1', 'oro2', 'oro2', 'oro3'], { radio: 3, dither: 0.22, sesgo: 0.08 });
        // gema central
        cor.disco(CX, 41.6 + oy, 2.1, 'tinta');
        cor.disco(CX, 41.6 + oy, 1.5, 'rojo1');
        cor.px(CX - 1, Math.round(40.6 + oy), 'rojo2');
        if (tipo === 'S') {
            cor.px(CX, Math.round(38 + oy), 'crema');
        }
    } else {
        for (const [fx, fy, w, col] of [[0, 44, 2.4, 'oro2'], [4.5, 42.4, 2.6, 'oro2'], [-3.6, 45.4, 2.2, 'oro1']]) {
            for (let k = -1; k <= 1; k++) {
                cor.px(Math.round(X(fx + k * 0.5)), Math.round(fy + oy + k * 0.6), col === 'oro2' ? (k < 0 ? 'oro3' : 'oro1') : 'oro1');
            }
        }
        // puntas
        cor.poligono([[X(-2), 44 + oy], [X(1.6), 33.5 + oy], [X(5.4), 43.4 + oy]], 'crema');
        cor.poligono([[X(-8.6), 45.4 + oy], [X(-5.6), 38 + oy], [X(-2.6), 44 + oy]], 'crema');
        cor.poligono([[X(6), 43.4 + oy], [X(9), 36.6 + oy], [X(11), 42.4 + oy]], 'crema');
        cor.volumen(['oro0', 'oro1', 'oro2', 'oro2', 'oro3'], { radio: 3, dither: 0.22, sesgo: 0.08 });
        cor.disco(X(2.2), 42 + oy, 1.8, 'rojo1');
        cor.px(Math.round(X(1.6)), Math.round(41.2 + oy), 'rojo2');
        cor.px(Math.round(X(1.6)), Math.round(36 + oy), 'crema');
    }
    pegar(arte, cor, 'tinta');
    void fase;
}

/** Cola enrollada con placas ventrales claras. */
function colaNaga(arte, cx, cy, rx, ry, opciones = {}) {
    const c = parte((m) => m.elipse(cx, cy, rx, ry, 'crema'), opciones.ramp || NAGA, { radio: ry + 2, dither: 0.32, sesgo: 0.04 });
    escamasNaga(c, cx - rx, cy - ry, cx + rx, cy + ry, 'jade1');
    if (opciones.escamasDorso) {
        for (let k = -Math.floor(rx * 0.7); k <= Math.floor(rx * 0.7); k += 5) {
            for (let yy = Math.round(cy - ry * 0.7); yy <= Math.round(cy + ry * 0.25); yy++) {
                if (c.hay(cx + k + Math.round((yy - cy) * 0.2), yy)) {
                    c.px(cx + k + Math.round((yy - cy) * 0.2), yy, 'hoja1');
                }
            }
        }
    }
    if (opciones.placas) {
        // placas ventrales claras en la cara que mira al espectador
        const filas = opciones.placas.filas || 3;
        const y0 = opciones.placas.y0 !== undefined ? opciones.placas.y0 : cy - 3.5;
        const semi = opciones.placas.semi || rx * 0.55;
        for (let f = 0; f < filas; f++) {
            const yy = y0 + f * 3.6;
            const mitad = semi * (1 - Math.abs(f - (filas - 1) / 2) * 0.12);
            for (let k = -Math.round(mitad); k <= Math.round(mitad); k++) {
                const x = Math.round(cx + k + (opciones.placas.desvio || 0));
                const y = Math.round(yy + (k * k) / (mitad * 2.4));
                if (c.hay(x, y)) {
                    c.px(x, y, f % 2 === 0 ? 'crema' : 'arena2');
                    if (c.hay(x, y - 1) && f === 0) {
                        c.px(x, y - 1, 'crema');
                    }
                    if (c.hay(x, y + 1)) {
                        c.px(x, y + 1, 'arena1');
                    }
                }
            }
        }
    }
    return c;
}

function nagaS(frame) {
    const arte = nuevo();
    const oy = frame === 1 ? -1 : 0;
    const w = [0, 1.2, -1.2][frame];
    const lengua = frame === 1 ? 5 : frame === 2 ? 2 : 0;
    // Punta de la cola saliendo por la derecha
    const curl = [0, 2.2, -1.8][frame];
    trazoVol(arte, [[CX + 19, 104 + oy], [CX + 26, 100 + oy], [CX + 28 + curl * 0.4, 92 + oy], [CX + 23 + curl, 87 + oy]], [4.4, 2.0], NAGA, { radio: 4.4 });
    // Cola enrollada (dos vueltas)
    const coilAbajo = colaNaga(arte, CX, 105 + oy, 23, 8.0, { ramp: NAGA_OSC, escamasDorso: true });
    pegar(arte, coilAbajo, 'tinta');
    const coilArriba = colaNaga(arte, CX + w * 0.4, 98.5 + oy, 17.5, 7.6, { placas: { filas: 3, y0: 95.6 + oy, semi: 9 } });
    pegar(arte, coilArriba, 'tinta');
    // Torso musculoso
    const torso = parte((m) => {
        m.poligono([[82, 66 + oy], [110, 66 + oy], [112, 78 + oy], [105, 93 + oy], [87, 93 + oy], [80, 78 + oy]], 'crema');
        m.disco(83, 70 + oy, 5.2, 'crema');
        m.disco(109, 70 + oy, 5.2, 'crema');
    }, NAGA, { radio: 8, dither: 0.34, sesgo: 0.04 });
    // escamas a los lados
    escamasNaga(torso, 82, 70 + oy, 90, 90 + oy, 'jade1');
    escamasNaga(torso, 102, 70 + oy, 110, 90 + oy, 'jade1');
    // placas ventrales del abdomen
    for (let f = 0; f < 4; f++) {
        const yy = 78.5 + f * 3.7 + oy;
        const semi = 5.6 - Math.abs(f - 1.5) * 0.7;
        for (let k = -Math.round(semi); k <= Math.round(semi); k++) {
            const x = Math.round(CX + k);
            const y = Math.round(yy + (k * k) / (semi * 3.2));
            if (torso.hay(x, y)) {
                torso.px(x, y, f % 2 === 0 ? 'crema' : 'arena2');
                if (torso.hay(x, y + 1)) {
                    torso.px(x, y + 1, 'arena1');
                }
            }
        }
    }
    // pectorales
    for (const s of [-1, 1]) {
        for (let k = 0; k < 5; k++) {
            const x = Math.round(CX + s * (2.5 + k));
            const y = Math.round(73.6 + oy + Math.abs(k - 2) * -0.3);
            if (torso.hay(x, y)) {
                torso.px(x, y, 'hoja1');
            }
        }
    }
    pegar(arte, torso, 'tinta');
    // Collar de oro con colgante
    const collar = nuevo();
    for (let k = -9; k <= 9; k++) {
        const y = 68.6 + oy + Math.round((1 - Math.abs(k) / 9) * 4.4);
        collar.px(CX + k, y, 'oro3');
        collar.px(CX + k, y + 1, 'oro2');
        collar.px(CX + k, y + 2, 'oro1');
    }
    collar.disco(CX, 76.4 + oy, 2.6, 'oro2');
    collar.disco(CX, 76.4 + oy, 1.6, 'jade1');
    collar.px(CX - 1, Math.round(75.4 + oy), 'crema');
    pegar(arte, collar, 'tinta');
    // Brazos con brazaletes y garras
    for (const s of [-1, 1]) {
        const brazo = nuevo();
        const manoY = 91 + oy - (frame === 1 ? (s < 0 ? 2 : 0) : frame === 2 ? (s > 0 ? 2 : 0) : 0);
        const manoX = CX + s * (16 + (frame === 1 && s < 0 ? 1 : frame === 2 && s > 0 ? 1 : 0));
        const curva = catmull([[CX + s * 13, 70 + oy], [CX + s * 19, 77 + oy], [CX + s * 17.5, 84 + oy], [manoX, manoY]], 7);
        for (let i = 0; i < curva.length; i++) {
            const t = i / (curva.length - 1);
            brazo.disco(curva[i][0], curva[i][1], 4.3 - t * 1.2, 'crema');
        }
        brazo.volumen(NAGA, { radio: 4.4, dither: 0.3, sesgo: 0.04 });
        escamasNaga(brazo, CX + s * 13 - 5, 72 + oy, CX + s * 19 + 5, 84 + oy, 'jade1');
        // garras
        for (let c = -1; c <= 1; c++) {
            brazo.px(Math.round(manoX + c * 1.6), Math.round(manoY + 4), 'crema');
            brazo.px(Math.round(manoX + c * 1.6), Math.round(manoY + 5), 'crema');
        }
        pegar(arte, brazo, 'tinta');
        brazalete(arte, CX + s * 17.6, 79.4 + oy, 4.6, 2.6);
        brazalete(arte, manoX - s * 0.4, manoY - 2.2, 3.7, 2.2);
    }
    // Cabeza con capucha y corona
    cabezaNaga(arte, 'S', oy, lengua, frame);
    // rojo de la boca al final
    return arte;
}

function nagaN(frame) {
    const arte = nuevo();
    const oy = frame === 1 ? -1 : 0;
    const w = [0, 1.2, -1.2][frame];
    // Punta de la cola saliendo por la izquierda
    const curl = [0, -2.2, 1.8][frame];
    trazoVol(arte, [[CX - 19, 104 + oy], [CX - 26, 100 + oy], [CX - 28 + curl * 0.4, 92 + oy], [CX - 23 + curl, 87 + oy]], [4.4, 2.0], NAGA, { radio: 4.4 });
    const coilAbajo = colaNaga(arte, CX, 105 + oy, 23, 8.0, { ramp: NAGA_OSC, escamasDorso: true });
    pegar(arte, coilAbajo, 'tinta');
    const coilArriba = colaNaga(arte, CX + w * 0.4, 98.5 + oy, 17.5, 7.6, { escamasDorso: true });
    pegar(arte, coilArriba, 'tinta');
    // Espalda musculosa con cresta dorsal
    const torso = parte((m) => {
        m.poligono([[82, 66 + oy], [110, 66 + oy], [112, 78 + oy], [105, 93 + oy], [87, 93 + oy], [80, 78 + oy]], 'crema');
        m.disco(83, 70 + oy, 5.2, 'crema');
        m.disco(109, 70 + oy, 5.2, 'crema');
    }, NAGA_OSC, { radio: 8, dither: 0.34, sesgo: 0.04 });
    escamasNaga(torso, 82, 70 + oy, 110, 92 + oy, 'jade1');
    // cresta dorsal: placas doradas y verdes
    for (let yy = 68; yy <= 91; yy += 4.5) {
        const y = Math.round(yy + oy);
        for (let k = -1; k <= 1; k++) {
            if (torso.hay(CX + k, y)) {
                torso.px(CX + k, y, k === 0 ? ((Math.round(yy) % 2 === 0) ? 'oro2' : 'jade1') : 'hoja1');
            }
        }
    }
    pegar(arte, torso, 'tinta');
    // Cinturón dorado entre torso y cola
    brazalete(arte, CX, 92 + oy, 9.5, 2.2);
    // Brazos
    for (const s of [-1, 1]) {
        const brazo = nuevo();
        const manoY = 91 + oy - (frame === 1 ? (s > 0 ? 2 : 0) : frame === 2 ? (s < 0 ? 2 : 0) : 0);
        const manoX = CX + s * (16 + (frame === 1 && s > 0 ? 1 : frame === 2 && s < 0 ? 1 : 0));
        const curva = catmull([[CX + s * 13, 70 + oy], [CX + s * 19, 77 + oy], [CX + s * 17.5, 84 + oy], [manoX, manoY]], 7);
        for (let i = 0; i < curva.length; i++) {
            const t = i / (curva.length - 1);
            brazo.disco(curva[i][0], curva[i][1], 4.3 - t * 1.2, 'crema');
        }
        brazo.volumen(NAGA, { radio: 4.4, dither: 0.3, sesgo: 0.04 });
        escamasNaga(brazo, CX + s * 13 - 5, 72 + oy, CX + s * 19 + 5, 84 + oy, 'jade1');
        pegar(arte, brazo, 'tinta');
        brazalete(arte, CX + s * 17.6, 79.4 + oy, 4.6, 2.6);
        brazalete(arte, manoX - s * 0.4, manoY - 2.2, 3.7, 2.2);
    }
    cabezaNaga(arte, 'N', oy, 0, frame);
    return arte;
}

function nagaLateral(frame, dir) {
    const arte = nuevo();
    const X = (v) => CX + dir * v;
    const oy = frame === 1 ? -1 : 0;
    const w = [0, 1.4, -1.4][frame];
    const lengua = frame === 1 ? 5 : frame === 2 ? 2 : 0;
    // Punta de la cola saliendo por detrás
    const curl = [0, -2.2, 1.8][frame];
    trazoVol(arte, [[X(-16), 104 + oy], [X(-24), 101 + oy], [X(-28 + curl * 0.4, 94 + oy)], [X(-24 + curl, 88 + oy)]], [4.4, 2.0], NAGA, { radio: 4.4 });
    // Cola enrollada
    const coilAbajo = colaNaga(arte, X(-3), 105 + oy, 22, 8.0, { ramp: NAGA_OSC, escamasDorso: true });
    pegar(arte, coilAbajo, 'tinta');
    const coilArriba = colaNaga(arte, X(2) + w * 0.4, 98.5 + oy, 17.5, 7.6, { placas: { filas: 3, y0: 95.6 + oy, semi: 7.5, desvio: dir * 3 } });
    pegar(arte, coilArriba, 'tinta');
    // Brazo lejano (asoma por detrás del torso)
    trazoVol(arte, [[X(-4), 70 + oy], [X(-11), 75 + oy], [X(-10), 84 + oy]], [4.0, 3.0], NAGA_OSC, { radio: 4, cerco: 'tinta' });
    // Torso de perfil
    const torso = parte((m) => {
        m.poligono([[X(-8.5), 67 + oy], [X(7.5), 66 + oy], [X(10.5), 78 + oy], [X(8.5), 93 + oy], [X(-7), 93 + oy], [X(-9.5), 79 + oy]], 'crema');
        m.disco(X(1), 70 + oy, 6.2, 'crema');
        m.disco(X(8), 76 + oy, 3.6, 'crema');
    }, NAGA, { radio: 8, dither: 0.34, sesgo: 0.04 });
    escamasNaga(torso, X(-8), 70 + oy, X(6), 90 + oy, 'jade1');
    // placas ventrales al frente
    for (let f = 0; f < 4; f++) {
        const yy = 77.5 + f * 3.7 + oy;
        for (let k = 0; k < 5; k++) {
            const x = Math.round(X(7.6 + k * 0.5) - dir * (f * 0.25));
            const y = Math.round(yy - k * 0.25);
            if (torso.hay(x, y)) {
                torso.px(x, y, f % 2 === 0 ? 'crema' : 'arena2');
                if (torso.hay(x - dir, y + 1)) {
                    torso.px(x - dir, y + 1, 'arena1');
                }
            }
        }
    }
    pegar(arte, torso, 'tinta');
    // Collar de oro
    const collar = nuevo();
    for (let k = 0; k <= 10; k++) {
        const u = k / 10;
        const x = Math.round(X(-7 + u * 15));
        const y = Math.round(68.4 + oy + Math.sin(u * Math.PI * 0.85) * 4.6);
        collar.px(x, y, 'oro3');
        collar.px(x, y + 1, 'oro2');
        collar.px(x, y + 2, 'oro1');
    }
    collar.disco(X(8.4), 75 + oy, 2.5, 'oro2');
    collar.disco(X(8.4), 75 + oy, 1.5, 'jade1');
    collar.px(Math.round(X(7.6)), Math.round(74 + oy), 'crema');
    pegar(arte, collar, 'tinta');
    // Brazo cercano (con brazalete y garras)
    const brazo = nuevo();
    const hx = X(14 + (frame === 1 ? 1 : 0)), hy = 88 + oy - (frame === 1 ? 3 : 0);
    const curva = catmull([[X(2), 70 + oy], [X(9), 77 + oy], [X(12), 80 + oy], [hx, hy]], 7);
    for (let i = 0; i < curva.length; i++) {
        const t = i / (curva.length - 1);
        brazo.disco(curva[i][0], curva[i][1], 4.5 - t * 1.3, 'crema');
    }
    brazo.volumen(NAGA, { radio: 4.4, dither: 0.3, sesgo: 0.04 });
    escamasNaga(brazo, X(0), 72 + oy, X(12), 86 + oy, 'jade1');
    for (let c = -1; c <= 1; c++) {
        brazo.px(Math.round(hx + c * 1.5), Math.round(hy + 4), 'crema');
        brazo.px(Math.round(hx + c * 1.5), Math.round(hy + 5), 'crema');
    }
    pegar(arte, brazo, 'tinta');
    brazalete(arte, X(9.4), 79.6 + oy, 2.6, 4.6, false);
    brazalete(arte, hx, hy - 2.2, 3.8, 2.2);
    // Cabeza con capucha y corona
    cabezaNaga(arte, dir > 0 ? 'E' : 'W', oy, lengua, frame);
    return arte;
}

export function hojaNaga() {
    return hojaDe((d, f) => (d === 2 ? nagaS(f) : d === 0 ? nagaN(f) : nagaLateral(f, d === 1 ? 1 : -1)));
}
