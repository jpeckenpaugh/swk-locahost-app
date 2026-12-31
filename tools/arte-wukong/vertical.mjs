/**
 * LA ISLA VERTICAL: acantilados, pasos, enredaderas, pozas de marea, hongos luminosos y
 * arrecifes de coral (celdas de 128x128; el objeto se apoya en el cuadrado de 64x64 de abajo a
 * la derecha y crece hacia arriba y hacia la izquierda).
 *
 *   40114 cliff outcrop     — cresta de acantilado en capas con musgo y matas.
 *   40115 stone steps       — escalera de losas gastadas (4 peldaños) para atravesar desniveles.
 *   40116 climbing vine     — enredadera selvática gruesa con hojas y zarcillos para trepar.
 *   40117 tidal pool        — poza de marea arremolinada con espuma (4 fotogramas en bucle).
 *   40118 glowing mushroom  — racimo de hongos bioluminiscentes azul-teal de cueva.
 *   40119 coral spire       — surtidor de coral y algas de la gruta de marea.
 *
 * Arte original por código, paleta cerrada de 48 colores.
 */

import { Lienzo, bezier, rng } from './lienzo.mjs';

function nuevo() {
    return new Lienzo(128, 128);
}

function contornear(arte, color = 'tinta') {
    const l = nuevo();
    l.poner(arte.contorno(color));
    l.poner(arte);
    return l;
}

function pegarConCerco(destino, capa, color = 'tinta') {
    if (color) {
        destino.poner(capa.contorno(color));
    }
    destino.poner(capa);
}

function desplazar(arte, dx, dy) {
    const r = new Lienzo(arte.w, arte.h);
    r.poner(arte, dx, dy);
    return r;
}

function vol(capa, rampa, opciones = {}) {
    capa.volumen(rampa, {
        radio: opciones.radio || 5,
        dither: opciones.dither === undefined ? 0.32 : opciones.dither,
        sesgo: opciones.sesgo || 0
    });
    return capa;
}

function trazo(capa, puntos, r0, r1, color = 'crema', pasos = 24) {
    const b = bezier(puntos, pasos);
    for (let i = 0; i < b.length; i++) {
        const t = i / (b.length - 1);
        const rr = typeof r0 === 'function' ? r0(t) : r0 + (r1 - r0) * t;
        capa.disco(b[i][0], b[i][1], rr, color);
    }
    return b;
}

/** Rama / tallo con volumen y contorno opcional. */
function rama(destino, puntos, r0, r1, rampa, opciones = {}) {
    const c = nuevo();
    const b = trazo(c, puntos, r0, r1, 'crema', opciones.pasos || 26);
    vol(c, rampa, { radio: opciones.radio || Math.max(2.6, r0 + 1.2), dither: opciones.dither === undefined ? 0.28 : opciones.dither, sesgo: opciones.sesgo || 0.05 });
    if (opciones.cerco === null) {
        destino.poner(c);
    } else {
        pegarConCerco(destino, c, opciones.cerco === undefined ? 'tinta' : opciones.cerco);
    }
    return { capa: c, pts: b };
}

/** Pinta un polígono solo donde la capa base ya tiene píxeles (caras de roca, etc.). */
function pintarEn(base, puntos, color) {
    const m = new Lienzo(128, 128);
    m.poligono(puntos, 'crema');
    for (let y = 0; y < 128; y++) {
        for (let x = 0; x < 128; x++) {
            if (m.hay(x, y) && base.hay(x, y)) {
                base.px(x, y, color);
            }
        }
    }
    return base;
}

function mataPropia(capa, x, y, r, n = 5, alto = 8, tono = 'normal') {
    const claras = tono === 'seca' ? ['arena2', 'oro2', 'arena1'] : ['hoja4', 'hoja5', 'hoja4'];
    const medias = tono === 'seca' ? ['arena1', 'hoja3'] : ['hoja3', 'hoja3', 'hoja2'];
    for (let i = 0; i < n; i++) {
        const incl = (i - (n - 1) / 2) * (1.6 + r() * 0.5) + (r() - 0.5) * 1.5;
        const h = alto * (0.65 + r() * 0.5);
        const x0 = x + (r() - 0.5) * 5;
        for (let s = 1; s <= h; s++) {
            const t = s / h;
            const px = Math.round(x0 + incl * t * t);
            const py = Math.round(y - s);
            const col = t > 0.66 ? claras[Math.floor(r() * claras.length)] : t > 0.3 ? medias[Math.floor(r() * medias.length)] : 'hoja1';
            capa.px(px, py, col);
        }
    }
}

/** Hoja grande de enredadera: elipse afilada a lo largo de un eje con nervio central. */
function hojaGrande(destino, x, y, ang, largo, ancho, semilla = 0) {
    const rad = (ang * Math.PI) / 180;
    const ux = Math.cos(rad), uy = Math.sin(rad);
    const px = -uy, py = ux;
    const c = nuevo();
    const pasos = 26;
    for (let i = 0; i <= pasos; i++) {
        const t = i / pasos;
        const perfil = Math.pow(Math.sin(Math.PI * Math.min(1, Math.pow(t, 0.72))), 0.72);
        const r = Math.max(0.7, ancho * 0.5 * perfil);
        c.disco(x + ux * largo * t, y + uy * largo * t, r, 'crema');
    }
    vol(c, ['hoja0', 'hoja1', 'hoja2', 'hoja3', 'hoja4'], { radio: Math.max(4, ancho * 0.55), dither: 0.32, sesgo: 0.05 });
    // mitades: lado iluminado y lado en sombra
    for (let i = 2; i < pasos; i++) {
        const t = i / pasos;
        const perfil = Math.pow(Math.sin(Math.PI * Math.min(1, Math.pow(t, 0.72))), 0.72);
        const r = Math.max(0.7, ancho * 0.5 * perfil);
        const cx = x + ux * largo * t, cy = y + uy * largo * t;
        for (let k = 1; k <= Math.ceil(r); k++) {
            // lado en sombra (abajo-derecha)
            if (px * 0.7 + py * 0.7 < 0) {
                const sx = Math.round(cx + px * k), sy = Math.round(cy + py * k);
                if (c.hay(sx, sy)) c.px(sx, sy, k > r * 0.55 ? 'hoja1' : 'hoja2');
            }
            // lado iluminado (arriba-izquierda)
            if (px * -0.7 + py * -0.7 < 0) {
                const sx = Math.round(cx - px * k), sy = Math.round(cy - py * k);
                if (c.hay(sx, sy) && k < r * 0.6) c.px(sx, sy, 'hoja3');
            }
        }
    }
    // nervio central y venas
    for (let i = 2; i < pasos - 1; i++) {
        const t = i / pasos;
        const cx = Math.round(x + ux * largo * t), cy = Math.round(y + uy * largo * t);
        if (c.hay(cx, cy)) c.px(cx, cy, i % 4 === 0 ? 'hoja4' : 'hoja2');
        if (i % 6 === 3) {
            for (let k = 1; k <= Math.floor(ancho * 0.3); k++) {
                const ax = Math.round(cx + px * k), ay = Math.round(cy + py * k);
                if (c.hay(ax, ay)) c.px(ax, ay, 'hoja1');
                const bx = Math.round(cx - px * k), by = Math.round(cy - py * k);
                if (c.hay(bx, by)) c.px(bx, by, 'hoja2');
            }
        }
    }
    // brillo en la punta
    const hx = Math.round(x + ux * largo * 0.45 - uy * ancho * 0.18);
    const hy = Math.round(y + uy * largo * 0.45 + ux * ancho * 0.18);
    if (c.hay(hx, hy)) c.px(hx, hy, 'hoja4');
    if (c.hay(hx + 1, hy)) c.px(hx + 1, hy, 'hoja3');
    void semilla;
    pegarConCerco(destino, c, 'hoja0');
}

// ---------------------------------------------------------------------------
// 40114 · CRESTA DE ACANTILADO
// ---------------------------------------------------------------------------

export function crestaAcantilado() {
    const arte = nuevo();
    const r = rng(40114);
    const roca = nuevo();
    roca.poligono([
        [64, 122], [56, 112], [58, 100], [52, 88], [58, 80], [60, 64], [67, 58], [70, 42],
        [79, 36], [83, 22], [88, 14], [93, 26], [98, 22], [104, 34], [106, 50], [112, 44],
        [116, 58], [120, 70], [123, 88], [123, 104], [119, 114], [117, 122]
    ], 'crema');
    roca.disco(78, 112, 14, 'crema');
    roca.disco(102, 114, 13, 'crema');
    vol(roca, ['gris0', 'gris1', 'gris2', 'gris3', 'gris4'], { radio: 12, dither: 0.45, sesgo: 0.0 });

    // Caras planas: izquierda iluminada, derecha en sombra, base quebrada
    pintarEn(roca, [[88, 14], [83, 22], [79, 36], [70, 42], [67, 58], [60, 64], [58, 80], [66, 86], [76, 78], [78, 58], [84, 46], [86, 30], [93, 26]], 'gris3');
    pintarEn(roca, [[88, 14], [83, 22], [79, 36], [82, 42], [86, 30]], 'gris4');
    pintarEn(roca, [[67, 58], [60, 64], [58, 80], [64, 78], [72, 68], [74, 58]], 'gris4');
    pintarEn(roca, [[58, 80], [52, 88], [58, 100], [66, 104], [72, 92], [66, 86]], 'gris3');
    pintarEn(roca, [[54, 88], [58, 96], [60, 100], [68, 98], [64, 88], [60, 84]], 'gris4');
    pintarEn(roca, [[93, 26], [98, 22], [104, 34], [106, 50], [112, 44], [116, 58], [120, 70], [123, 88], [112, 92], [104, 78], [100, 58], [94, 44]], 'gris1');
    pintarEn(roca, [[106, 50], [112, 44], [116, 58], [119, 68], [113, 66], [107, 58]], 'gris2');
    pintarEn(roca, [[120, 70], [123, 88], [123, 104], [116, 108], [110, 92], [114, 80]], 'gris2');
    pintarEn(roca, [[112, 92], [123, 90], [123, 106], [116, 108], [108, 102]], 'gris0');
    pintarEn(roca, [[66, 104], [72, 92], [84, 96], [90, 108], [88, 122], [64, 122]], 'gris2');
    pintarEn(roca, [[84, 96], [98, 98], [104, 110], [100, 122], [88, 122], [90, 108]], 'gris3');
    pintarEn(roca, [[98, 98], [108, 102], [116, 110], [117, 122], [100, 122], [104, 110]], 'gris1');

    // Estratos escalonados (repisas) horizontales
    for (const [y0, xa, xb] of [[44, 66, 86], [58, 58, 82], [72, 54, 80], [88, 52, 74], [102, 58, 82], [66, 104, 122], [82, 108, 123], [98, 104, 122]]) {
        for (let x = xa; x <= xb; x++) {
            const yy = Math.round(y0 + Math.sin(x * 0.55 + y0) * 1.2);
            if (!roca.hay(x, yy)) continue;
            const esIzq = x < 92;
            roca.px(x, yy, esIzq ? 'gris0' : 'tinta');
            if (roca.hay(x, yy - 1)) roca.px(x, yy - 1, esIzq ? 'gris4' : 'gris2');
            if (roca.hay(x, yy + 1) && ((x + yy) % 3 !== 0)) roca.px(x, yy + 1, esIzq ? 'gris3' : 'gris2');
            if (roca.hay(x, yy + 2) && (x % 2 === 0)) roca.px(x, yy + 2, 'gris1');
        }
    }
    // Aristas verticales iluminadas y grietas
    for (const pts of [[[88, 14], [86, 30], [84, 46], [78, 58], [76, 78]], [[58, 80], [66, 86], [72, 92]], [[93, 26], [94, 44], [100, 58]], [[104, 34], [106, 50]], [[84, 96], [90, 108], [88, 120]]]) {
        for (let k = 0; k < pts.length - 1; k++) {
            roca.linea(pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], 'gris4', 2);
            roca.linea(pts[k][0] + 2, pts[k][1], pts[k + 1][0] + 2, pts[k + 1][1], 'gris0', 1);
        }
    }
    for (const g of [[[92, 40], [96, 48], [94, 58], [98, 66]], [[110, 52], [108, 60], [112, 66]], [[116, 80], [112, 90], [114, 100]], [[70, 94], [74, 102], [72, 110]], [[100, 102], [102, 112], [100, 118]]]) {
        for (let k = 0; k < g.length - 1; k++) {
            roca.linea(g[k][0], g[k][1], g[k + 1][0], g[k + 1][1], 'gris0', 1);
            roca.linea(g[k][0] + 1, g[k][1], g[k + 1][0] + 1, g[k + 1][1], 'gris2', 1);
        }
    }
    // Desconchones y motas
    for (let i = 0; i < 20; i++) {
        const x = Math.round(58 + r() * 62), y = Math.round(20 + r() * 98);
        if (roca.hay(x, y)) {
            roca.px(x, y, r() > 0.5 ? 'gris4' : 'gris0');
        }
    }
    pegarConCerco(arte, roca, 'tinta');

    // Musgo en tiras sobre repisas y cumbres
    const musgo = nuevo();
    const tiras = [
        [86, 20, 7, 2.8], [100, 26, 5, 2.4], [74, 37, 6, 2.6], [64, 60, 6, 2.6], [60, 76, 5, 2.4],
        [56, 90, 5, 2.4], [82, 86, 5, 2.2], [112, 48, 5, 2.4], [114, 64, 4, 2.2], [72, 104, 6, 2.6],
        [96, 100, 6, 2.4], [118, 108, 4, 2.2]
    ];
    for (const [x, y, rx, ry] of tiras) {
        musgo.elipse(x, y, rx, ry, 'hoja1');
        musgo.elipse(x - 0.6, y - 0.6, rx * 0.84, ry * 0.72, 'hoja2');
        musgo.elipse(x - 1.0, y - 0.9, rx * 0.5, ry * 0.42, 'hoja3');
        if (r() > 0.3) musgo.px(Math.round(x - rx * 0.2), Math.round(y - 0.6), 'hoja4');
        // briznas colgantes
        for (let k = 0; k < 2; k++) {
            const px = Math.round(x - rx * 0.5 + k * 3);
            for (let d = 1; d <= 2 + (k % 2); d++) {
                if (Math.abs(px - x) < rx * 0.8) musgo.px(px, Math.round(y + ry * 0.7 + d), d === 1 ? 'hoja2' : 'hoja1');
            }
        }
    }
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
        if (musgo.hay(x, y) && !roca.hay(x, y)) musgo.borrar(x, y);
    }
    arte.poner(musgo);

    // Matas y florecillas en repisas y base
    const matas = new Lienzo(128, 128);
    mataPropia(matas, 61, 122, r, 4, 8);
    mataPropia(matas, 120, 122, r, 4, 7);
    mataPropia(matas, 74, 50, r, 3, 6);
    mataPropia(matas, 102, 40, r, 3, 5);
    arte.poner(matas.contorno('hoja0'));
    arte.poner(matas);
    for (const [x, y, c] of [[59, 118, 'rosa'], [122, 118, 'oro2'], [74, 48, 'crema'], [68, 96, 'rosa'], [112, 56, 'oro2']]) {
        arte.px(x, y, c);
        arte.px(x + 1, y, c);
    }
    return desplazar(contornear(arte), 0, -1);
}

// ---------------------------------------------------------------------------
// 40115 · ESCALERA DE PIEDRA
// ---------------------------------------------------------------------------

export function escaleraPiedra() {
    const arte = nuevo();
    const r = rng(40115);
    // Cuatro peldaños de atrás (arriba) hacia delante (abajo)
    const peldaños = [
        { x: 76, w: 38, y: 74, h: 9, riser: 8 },
        { x: 73, w: 44, y: 84, h: 9.5, riser: 8 },
        { x: 70, w: 50, y: 95, h: 10, riser: 8 },
        { x: 66, w: 57, y: 106.5, h: 10.5, riser: 9 }
    ];
    // losa lateral izquierda / derecha de mampostería baja (opcional, da volumen)
    for (let k = peldaños.length - 1; k >= 0; k--) {
        const p = peldaños[k];
        const capa = nuevo();
        // huella (superficie superior)
        capa.rectRedondo(p.x, p.y, p.w, p.h, 2.2, 'crema');
        vol(capa, ['piedra2', 'piedra3', 'piedra3', 'piedra4', 'crema'], { radio: 4.4, dither: 0.3, sesgo: 0.08 });
        // contrahuella (frente vertical en sombra)
        const riser = nuevo();
        riser.rectRedondo(p.x + 1, p.y + p.h - 1, p.w - 2, p.riser + 1, 2, 'crema');
        vol(riser, ['piedra0', 'piedra1', 'piedra1', 'piedra2', 'piedra2'], { radio: 3.4, dither: 0.28, sesgo: -0.06 });
        // borde del peldaño: luz en la arista delantera con muescas
        for (let x = Math.round(p.x + 2); x <= Math.round(p.x + p.w - 3); x++) {
            if (r() > 0.12) {
                riser.px(x, Math.round(p.y + p.h - 1), 'piedra4');
            }
            if (r() > 0.3) {
                riser.px(x, Math.round(p.y + p.h), 'piedra2');
            }
        }
        // sombra en la base de la contrahuella
        for (let x = Math.round(p.x + 1); x <= Math.round(p.x + p.w - 2); x++) {
            riser.px(x, Math.round(p.y + p.h + p.riser - 1), 'piedra0');
            if (x < p.x + p.w * 0.55) riser.px(x, Math.round(p.y + p.h + p.riser - 2), 'piedra1');
        }
        // grietas y desgaste en la huella
        for (let i = 0; i < 3; i++) {
            const gx = Math.round(p.x + 5 + r() * (p.w - 12));
            const gy = Math.round(p.y + 2 + r() * (p.h - 5));
            capa.px(gx, gy, 'piedra2');
            capa.px(gx + 1, gy, 'piedra1');
            if (r() > 0.5) capa.px(gx + 1, gy + 1, 'piedra1');
            if (r() > 0.4) capa.px(gx - 1, gy - 1, 'crema');
        }
        // esquinas desconchadas
        if (k % 2 === 0) {
            capa.borrar(Math.round(p.x), Math.round(p.y + p.h - 1));
            capa.px(Math.round(p.x) + 1, Math.round(p.y + p.h - 1), 'piedra2');
        } else {
            capa.borrar(Math.round(p.x + p.w - 1), Math.round(p.y + p.h - 1));
        }
        capa.poner(riser);
        // musgo en las juntas de la izquierda
        if (k < 3) {
            for (const [mx, my] of [[p.x + 2, p.y + p.h + 1], [p.x + 3, p.y + p.h + 1], [p.x + 3, p.y + p.h + 2], [p.x + p.w - 3, p.y + p.h + 1]]) {
                if (r() > 0.3) {
                    capa.px(Math.round(mx), Math.round(my), my % 2 === 0 ? 'hoja2' : 'hoja3');
                }
            }
        }
        pegarConCerco(arte, capa, 'tinta');
    }
    // Hierbajos y piedrecillas alrededor
    const base = new Lienzo(128, 128);
    mataPropia(base, 63, 122, r, 3, 6);
    mataPropia(base, 120, 122, r, 3, 6);
    mataPropia(base, 70, 84, r, 2, 4);
    base.px(118, 84, 'hoja2'); base.px(119, 84, 'hoja3'); base.px(116, 88, 'hoja2');
    base.rect(63, 112, 3, 3, 'piedra2'); base.px(63, 112, 'piedra4'); base.px(65, 114, 'piedra1');
    arte.poner(base.contorno('tinta'));
    arte.poner(base);
    return desplazar(contornear(arte), 0, -1);
}

// ---------------------------------------------------------------------------
// 40116 · ENREDADERA PARA TREPAR
// ---------------------------------------------------------------------------

export function enredadera() {
    const arte = nuevo();
    const r = rng(40116);
    const VERDE = ['tierra0', 'hoja0', 'hoja1', 'hoja2', 'hoja3'];

    // Enredadera fina que serpentea alrededor (detrás)
    const fina = nuevo();
    const serp = catmullSimple([
        [102, 121], [96, 112], [88, 104], [86, 94], [96, 88], [108, 82], [110, 72], [100, 64], [88, 58],
        [84, 48], [94, 42], [108, 36], [108, 26], [98, 20], [92, 14]
    ]);
    for (let i = 0; i < serp.length; i++) {
        const t = i / (serp.length - 1);
        fina.disco(serp[i][0], serp[i][1], 2.1 - t * 0.7, 'crema');
    }
    vol(fina, ['tierra0', 'hoja0', 'hoja1', 'hoja2', 'hoja3'], { radio: 2.2, dither: 0.25, sesgo: 0.05 });
    pegarConCerco(arte, fina, 'tinta');

    // Enredadera principal gruesa
    const principal = nuevo();
    const espina = bezier([[103, 121], [86, 104], [110, 84], [90, 64], [108, 44], [96, 26], [99, 12]], 60);
    for (let i = 0; i < espina.length; i++) {
        const t = i / (espina.length - 1);
        principal.disco(espina[i][0], espina[i][1], 7.4 - t * 3.2, 'crema');
    }
    vol(principal, VERDE, { radio: 5, dither: 0.32, sesgo: 0.05 });
    // bandas trenzadas (giros de la cuerda vegetal)
    for (let i = 4; i < espina.length - 3; i += 4) {
        const [x, y] = espina[i];
        const [xn, yn] = espina[i + 1];
        let tx = xn - x, ty = yn - y;
        const tl = Math.hypot(tx, ty) || 1;
        tx /= tl; ty /= tl;
        const nx = -ty, ny = tx;
        const rr = 7.4 - (i / (espina.length - 1)) * 3.2;
        for (let k = -rr + 1; k <= rr - 1; k++) {
            const px = Math.round(x + nx * k + tx * k * 0.5), py = Math.round(y + ny * k + ty * k * 0.5);
            if (principal.hay(px, py)) {
                principal.px(px, py, k < -rr * 0.25 ? 'hoja3' : (k > rr * 0.35 ? 'hoja0' : 'tierra0'));
                if (k < -rr * 0.55 && principal.hay(px, py - 1)) principal.px(px, py - 1, 'hoja4');
            }
        }
    }
    // luz longitudinal
    for (let i = 3; i < espina.length - 4; i += 2) {
        const [x, y] = espina[i];
        if (principal.hay(Math.round(x) - 2, Math.round(y) - 2)) {
            principal.px(Math.round(x) - 2, Math.round(y) - 2, 'hoja3');
        }
    }
    pegarConCerco(arte, principal, 'tinta');

    // Zarcillos enrollados
    for (const [cx, cy, s, r0] of [[83, 108, 1, 5], [113, 64, -1, 4.6], [86, 52, 1, 4.4], [109, 22, -1, 3.8]]) {
        const c = nuevo();
        const pts = [];
        for (let k = 0; k <= 28; k++) {
            const t = k / 28;
            const ang = t * Math.PI * 3.4 * s + 0.6;
            const rr = 0.6 + t * r0;
            pts.push([cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr * 0.9]);
        }
        for (let k = 0; k < pts.length; k++) {
            const rr = 1.9 - (k / pts.length) * 0.7;
            c.disco(pts[k][0], pts[k][1], rr, 'crema');
        }
        vol(c, ['hoja0', 'hoja1', 'hoja2', 'hoja3', 'hoja4'], { radio: 2.2, dither: 0.25, sesgo: 0.06 });
        pegarConCerco(arte, c, 'tinta');
    }

    // Hojas grandes alternas (de abajo hacia arriba)
    const hojas = [
        [96, 105, 150, 14, 7.5],
        [110, 110, 20, 12, 6.5],
        [86, 98, 200, 20, 10.0],
        [106, 86, 330, 17, 9.0],
        [88, 72, 210, 20, 10.0],
        [105, 58, 325, 17, 8.6],
        [84, 48, 220, 17, 8.2],
        [104, 34, 320, 14, 7.0],
        [95, 22, 265, 14, 7.0],
        [75, 112, 185, 10, 5.2]
    ];
    hojas.forEach(([x, y, ang, largo, ancho], i) => hojaGrande(arte, x, y, ang, largo, ancho, i));

    // Matas y raicillas en la base
    const base = new Lienzo(128, 128);
    mataPropia(base, 100, 122, r, 5, 8);
    mataPropia(base, 110, 122, r, 3, 6);
    base.px(88, 120, 'hoja2'); base.px(89, 119, 'hoja3');
    arte.poner(base.contorno('hoja0'));
    arte.poner(base);
    // florecillas diminutas
    for (const [x, y, c] of [[82, 88, 'rosa'], [112, 74, 'oro2'], [88, 60, 'rosa'], [98, 40, 'crema']]) {
        arte.px(x, y, c); arte.px(x + 1, y, c); arte.px(x, y + 1, c === 'rosa' ? 'rojo1' : 'oro1');
    }
    return desplazar(contornear(arte), 0, -1);
}

/** Catmull-Rom simple para curvas que pasan por todos los puntos (enredadera fina). */
function catmullSimple(puntos, pasos = 8) {
    const P = [puntos[0], ...puntos, puntos[puntos.length - 1]];
    const out = [];
    for (let i = 1; i < P.length - 2; i++) {
        const p0 = P[i - 1], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2];
        for (let s = 0; s < pasos; s++) {
            const t = s / pasos, t2 = t * t, t3 = t2 * t;
            out.push([
                0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
                0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
            ]);
        }
    }
    out.push(puntos[puntos.length - 1]);
    return out;
}

// ---------------------------------------------------------------------------
// 40117 · POZA DE MAREA (4 fotogramas en bucle)
// ---------------------------------------------------------------------------

export function pozaMarea(fotograma) {
    const arte = nuevo();
    const fase = (fotograma / 4) * Math.PI * 2;
    const CX = 95, CY = 96;
    // Máscara de la poza: elipse con lóbulos
    const mascara = nuevo();
    mascara.elipse(CX, CY, 26, 19.5, 'crema');
    mascara.disco(77, 102, 9.5, 'crema');
    mascara.disco(113, 91, 8.5, 'crema');
    mascara.disco(98, 112, 8.5, 'crema');
    mascara.disco(84, 82, 10, 'crema');
    // Borde de arena mojada alrededor
    const borde = nuevo();
    borde.elipse(CX, CY, 29.5, 22.5, 'crema');
    borde.disco(76, 103, 12, 'crema');
    borde.disco(114, 90, 11, 'crema');
    borde.disco(98, 114, 11, 'crema');
    borde.disco(83, 80, 12.5, 'crema');
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
        if (mascara.hay(x, y)) borde.borrar(x, y);
    }
    for (let y = 0; y < 128; y++) {
        for (let x = 0; x < 128; x++) {
            if (!borde.hay(x, y)) continue;
            const d = (x + y) % 2 === 0;
            borde.px(x, y, d ? 'arena0' : 'agua2');
        }
    }
    // Cuerpo de agua con gradiente radial y tramado ordenado
    const agua = nuevo();
    for (let y = 0; y < 128; y++) {
        for (let x = 0; x < 128; x++) {
            if (!mascara.hay(x, y)) continue;
            const nx = (x - CX) / 26, ny = (y - CY) / 19.5;
            const r = Math.min(1.35, Math.hypot(nx, ny));
            const b = (((x + 2 * y) % 4) === 0 ? 0.05 : -0.04);
            let col;
            if (r + b < 0.3) col = 'agua0';
            else if (r + b < 0.52) col = 'agua1';
            else if (r + b < 0.74) col = 'agua2';
            else if (r + b < 0.93) col = 'agua3';
            else col = 'agua4';
            agua.px(x, y, col);
        }
    }
    // Remolino: 3 brazos espirales que giran con el fotograma
    for (let brazo = 0; brazo < 3; brazo++) {
        for (let k = 0; k <= 110; k++) {
            const u = k / 110;
            const ang = fase + (brazo * Math.PI * 2) / 3 + u * 2.1;
            const rr = 4 + u * 23;
            const x = Math.round(CX + Math.cos(ang) * rr);
            const y = Math.round(CY + Math.sin(ang) * rr * 0.76);
            if (!agua.hay(x, y)) continue;
            const espuma = k > 62 && (k % 7 < 4 || k > 96);
            const col = espuma ? (k % 9 === 0 || k > 100 ? 'crema' : 'agua4') : (u < 0.35 ? 'agua3' : 'agua4');
            agua.px(x, y, col);
            if (u > 0.3) agua.px(x + 1, y, espuma ? 'agua4' : 'agua3');
            if (agua.hay(x + 1, y + 1) && !espuma) agua.px(x + 1, y + 1, 'agua2');
            if (agua.hay(x, y + 1) && !espuma) agua.px(x, y + 1, 'agua1');
        }
    }
    // Ojo del remolino
    for (let y = CY - 5; y <= CY + 5; y++) {
        for (let x = CX - 6; x <= CX + 6; x++) {
            if (!agua.hay(x, y)) continue;
            const dx = (x - CX) / 5.4, dy = (y - (CY + 0.5)) / 4.2;
            const d = Math.hypot(dx, dy);
            if (d < 0.45) agua.px(x, y, 'agua0');
            else if (d < 0.74) agua.px(x, y, 'agua1');
            else if (d < 0.95) agua.px(x, y, ((x + y) & 1) === 0 ? 'agua3' : 'agua2');
        }
    }
    // Espiral luminosa en el ojo girando con la fase
    for (let k = 0; k < 14; k++) {
        const ang = fase + k * 0.42;
        const rr = 1.2 + k * 0.22;
        const x = Math.round(CX + Math.cos(ang) * rr), y = Math.round(CY + 0.5 + Math.sin(ang) * rr * 0.78);
        if (agua.hay(x, y)) agua.px(x, y, k < 4 ? 'crema' : 'agua4');
    }
    // Espuma en el borde (arcos que respiran con el fotograma)
    for (let a = 0; a < 360; a += 2) {
        const ang = (a * Math.PI) / 180;
        const pulso = Math.sin(ang * 3 + fase * 2) * 1.3;
        const rrX = 24.3 + pulso, rrY = 17.8 + pulso * 0.8;
        const x = Math.round(CX + Math.cos(ang) * rrX), y = Math.round(CY + Math.sin(ang) * rrY);
        if (mascara.hay(x, y) && agua.hay(x, y) && (Math.sin(ang * 5 + fase) > -0.1 || Math.cos(ang * 2 - fase) > 0.55)) {
            agua.px(x, y, 'crema');
            if (agua.hay(x, y + 1)) agua.px(x, y + 1, 'agua4');
        }
    }
    // Burbujas orbitando
    for (const [a0, radX, radY, vel] of [[0.4, 15, 11, 1], [2.6, 18, 13, -1], [4.4, 12, 9, 1], [5.4, 20, 14, -1]]) {
        const ang = a0 + fase * vel;
        const x = Math.round(CX + Math.cos(ang) * radX), y = Math.round(CY + Math.sin(ang) * radY * 0.8);
        if (agua.hay(x, y)) {
            agua.px(x, y, 'crema');
            agua.px(x + 1, y, 'agua4');
            agua.px(x, y + 1, 'agua4');
        }
    }
    // Borde oscuro del agua sobre la arena (se pinta antes de pegar el borde)
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
        if (mascara.hay(x, y)) continue;
        if (mascara.hay(x, y - 1) || mascara.hay(x - 1, y) || mascara.hay(x, y + 1) || mascara.hay(x + 1, y)) {
            if (borde.hay(x, y)) borde.px(x, y, 'agua1');
        }
    }
    arte.poner(borde);
    arte.poner(agua);
    // Conchita y piedra en el borde de arena
    for (const [x, y, c] of [[67, 112, 'crema'], [68, 112, 'crema'], [67, 113, 'rosa'], [68, 113, 'piel2'], [118, 82, 'gris3'], [119, 82, 'gris2'], [118, 83, 'gris1'], [119, 83, 'gris0']]) {
        arte.px(x, y, c);
    }
    return arte;
}

// ---------------------------------------------------------------------------
// 40118 · HONGOS LUMINOSOS
// ---------------------------------------------------------------------------

/** Un hongo bioluminiscente: tallo pálido y sombrero teal con motas de luz. */
function hongo(arte, x, baseY, alto, rx, ry, faseLuz = 0) {
    // Tallo
    const tallo = nuevo();
    tallo.poligono([[x - 1.8, baseY], [x - 2.2, baseY - alto * 0.4], [x - 1.5, baseY - alto], [x + 1.5, baseY - alto], [x + 2.2, baseY - alto * 0.4], [x + 1.8, baseY]], 'crema');
    tallo.disco(x, baseY - alto + 1, 3.4, 'crema');
    vol(tallo, ['agua1', 'agua2', 'agua3', 'agua4', 'crema'], { radio: 3, dither: 0.28, sesgo: 0.08 });
    pegarConCerco(arte, tallo, 'tinta');
    // Sombrero (semicúpula)
    const cap = nuevo();
    const cy = baseY - alto + 1;
    for (let yy = -Math.ceil(ry); yy <= 3; yy++) {
        for (let xx = -Math.ceil(rx); xx <= Math.ceil(rx); xx++) {
            if (yy > 2) continue;
            const nx = xx / rx, ny = yy / ry;
            if (ny <= 0.32 && nx * nx + ny * ny <= 1) {
                cap.px(x + xx, cy + yy, 'crema');
            }
        }
    }
    // borde ondulado inferior
    for (let xx = -Math.ceil(rx) + 1; xx <= Math.ceil(rx) - 1; xx++) {
        if (Math.abs(xx) % 3 !== 0 || Math.abs(xx) < rx * 0.6) {
            cap.px(x + xx, cy + 3, 'crema');
        }
    }
    vol(cap, ['agua0', 'agua1', 'agua2', 'agua3', 'agua4', 'crema'], { radio: Math.max(3.4, rx * 0.8), dither: 0.32, sesgo: 0.1 });
    // láminas bajo el sombrero
    for (let xx = -Math.round(rx * 0.8); xx <= Math.round(rx * 0.8); xx++) {
        for (let yy = 3; yy <= 5; yy++) {
            if (cap.hay(x + xx, cy + yy)) {
                const dentro = Math.abs(xx) < rx * 0.82 - (yy - 3) * 1.2;
                if (dentro) {
                    cap.px(x + xx, cy + yy, (xx + yy) % 2 === 0 ? 'agua2' : 'agua1');
                }
            }
        }
    }
    // motas luminosas
    const motas = [[-0.5, -0.35, 2], [0.1, -0.6, 1.6], [0.5, -0.15, 1.8], [-0.15, -0.05, 1.4], [0.28, 0.2, 1.2], [-0.7, 0.1, 1.1]];
    for (const [fx, fy, rr] of motas) {
        const mx = x + fx * rx, my = cy + fy * ry + 0.4;
        cap.disco(mx, my, rr + 0.9, 'agua4');
        cap.disco(mx - 0.2, my - 0.2, rr, 'crema');
        if (faseLuz > 0 && rr > 1.5) cap.px(Math.round(mx), Math.round(my), 'hoja4');
    }
    // brillo de borde superior izquierdo
    for (let xx = -Math.round(rx * 0.8); xx <= -Math.round(rx * 0.2); xx++) {
        const yy = Math.round(-ry * Math.sqrt(Math.max(0, 1 - (xx / rx) * (xx / rx))));
        if (cap.hay(x + xx, cy + yy)) cap.px(x + xx, cy + yy, 'crema');
        if (cap.hay(x + xx, cy + yy + 1) && xx < -rx * 0.4) cap.px(x + xx, cy + yy + 1, 'crema');
    }
    pegarConCerco(arte, cap, 'tinta');
}

export function hongosLuminosos() {
    const arte = nuevo();
    const r = rng(40118);
    // Musgo y tierra de la base
    const base = nuevo();
    base.elipse(95, 116, 22, 7, 'crema');
    base.disco(76, 114, 6, 'crema');
    base.disco(116, 115, 6, 'crema');
    vol(base, ['hoja0', 'hoja0', 'hoja1', 'hoja2', 'hoja3'], { radio: 6, dither: 0.35, sesgo: 0.04 });
    // piedritas
    for (const [x, y] of [[72, 114], [112, 111], [121, 117], [67, 118]]) {
        base.rect(x, y, 3, 2, 'gris2');
        base.px(x, y, 'gris4'); base.px(x + 2, y + 1, 'gris0');
    }
    pegarConCerco(arte, base, 'tinta');
    // Hongos de atrás a delante
    hongo(arte, 112, 113, 15, 8.4, 6.2, 1);
    hongo(arte, 81, 114, 17, 9.6, 7.0, 1);
    hongo(arte, 71, 118, 9, 5.4, 4.0, 0);
    hongo(arte, 97, 114, 31, 14.2, 10.2, 1);
    hongo(arte, 105, 119, 10, 6.4, 4.6, 1);
    // motas de luz flotando
    for (const [x, y, c] of [[104, 74, 'agua4'], [105, 73, 'crema'], [86, 86, 'hoja4'], [118, 86, 'crema'], [72, 92, 'agua4'], [70, 91, 'crema'], [93, 62, 'agua4'], [94, 61, 'crema'], [122, 100, 'hoja4'], [64, 104, 'agua4'], [112, 66, 'hoja4'], [79, 104, 'crema']]) {
        arte.px(x, y, c);
    }
    void r;
    return contornear(arte);
}

// ---------------------------------------------------------------------------
// 40119 · SURTIDOR DE CORAL
// ---------------------------------------------------------------------------

export function coralSpire() {
    const arte = nuevo();
    const r = rng(40119);
    const TEAL = ['hoja0', 'jade0', 'jade1', 'hoja4', 'crema'];
    const ROSA = ['rojo0', 'rojo1', 'rojo2', 'rosa', 'crema'];
    const NARANJA = ['oro0', 'oro1', 'oro2', 'oro3', 'crema'];
    const ALGA = ['hoja0', 'hoja0', 'jade0', 'hoja1', 'hoja2'];

    // Algas de fondo
    rama(arte, [[63, 118], [58, 106], [62, 94], [58, 82], [61, 72]], 2.8, 1.5, ALGA, { radio: 2.8, cerco: 'tinta' });
    rama(arte, [[122, 118], [124, 106], [120, 96], [122, 86]], 2.6, 1.4, ALGA, { radio: 2.6, cerco: 'tinta' });
    rama(arte, [[86, 100], [82, 88], [86, 78]], 2.2, 1.3, ALGA, { radio: 2.4, cerco: 'tinta' });

    // Roca base
    const roca = nuevo();
    roca.elipse(96, 113, 25, 8.5, 'crema');
    roca.disco(84, 110, 10, 'crema');
    roca.disco(109, 110, 9, 'crema');
    roca.elipse(95, 117, 22, 5.5, 'crema');
    vol(roca, ['gris0', 'gris1', 'gris2', 'gris3', 'gris4'], { radio: 8, dither: 0.4, sesgo: 0.04 });
    for (let i = 0; i < 26; i++) {
        const x = Math.round(68 + r() * 54), y = Math.round(105 + r() * 15);
        if (roca.hay(x, y)) {
            const p = r();
            if (p > 0.62) {
                roca.px(x, y, p > 0.82 ? 'jade1' : 'jade0');
                if (roca.hay(x + 1, y)) roca.px(x + 1, y, 'hoja2');
            } else if (p > 0.5) {
                roca.px(x, y, 'crema');
                if (roca.hay(x + 1, y + 1)) roca.px(x + 1, y + 1, 'jade0');
            }
        }
    }
    pegarConCerco(arte, roca, 'tinta');

    // Coral naranja (detrás, a la derecha)
    rama(arte, [[112, 112], [116, 102], [114, 92], [119, 82]], 3.2, 1.8, NARANJA, { radio: 3.2, cerco: 'tinta' });
    rama(arte, [[116, 102], [122, 97], [123, 89]], 2.4, 1.4, NARANJA, { radio: 2.6, cerco: 'tinta' });
    rama(arte, [[114, 92], [109, 86]], 2.2, 1.3, NARANJA, { radio: 2.4, cerco: 'tinta' });

    // Coral rosa (izquierda)
    rama(arte, [[76, 113], [71, 101], [65, 90], [64, 78]], 3.8, 2.0, ROSA, { radio: 3.8, cerco: 'tinta' });
    rama(arte, [[71, 101], [79, 93], [81, 83]], 2.8, 1.6, ROSA, { radio: 2.8, cerco: 'tinta' });
    rama(arte, [[66, 92], [59, 87], [57, 79]], 2.5, 1.4, ROSA, { radio: 2.6, cerco: 'tinta' });
    rama(arte, [[64, 84], [69, 75]], 2.2, 1.4, ROSA, { radio: 2.4, cerco: 'tinta' });
    rama(arte, [[79, 93], [86, 90]], 2.0, 1.3, ROSA, { radio: 2.4, cerco: 'tinta' });

    // Espiral principal teal
    rama(arte, [[96, 111], [94, 94], [98, 76], [94, 58], [96, 40], [99, 24]], 5.4, 2.6, TEAL, { radio: 5.2, cerco: 'tinta' });
    rama(arte, [[95, 88], [86, 78], [80, 64], [82, 50]], 4.0, 2.0, TEAL, { radio: 3.8, cerco: 'tinta' });
    rama(arte, [[96, 79], [106, 69], [112, 56], [110, 44]], 4.0, 2.0, TEAL, { radio: 3.8, cerco: 'tinta' });
    rama(arte, [[95, 64], [88, 54], [86, 42]], 3.0, 1.8, TEAL, { radio: 3.0, cerco: 'tinta' });
    rama(arte, [[97, 52], [103, 42], [102, 32]], 2.8, 1.6, TEAL, { radio: 2.8, cerco: 'tinta' });
    rama(arte, [[86, 78], [77, 80]], 2.2, 1.4, TEAL, { radio: 2.4, cerco: 'tinta' });
    rama(arte, [[106, 69], [115, 72]], 2.2, 1.4, TEAL, { radio: 2.4, cerco: 'tinta' });
    rama(arte, [[94, 58], [102, 59]], 2.0, 1.3, TEAL, { radio: 2.2, cerco: 'tinta' });

    // Pólipos luminosos y puntas de coral
    for (const [x, y, c] of [[99, 23, 'crema'], [98, 24, 'hoja4'], [82, 49, 'crema'], [81, 50, 'hoja4'], [110, 43, 'crema'], [86, 41, 'crema'], [102, 31, 'crema'], [64, 77, 'crema'], [57, 78, 'crema'], [81, 82, 'crema'], [86, 90, 'rosa'], [119, 81, 'crema'], [123, 88, 'crema'], [109, 86, 'crema'], [77, 80, 'crema'], [115, 72, 'hoja4']]) {
        arte.px(x, y, c);
        if (arte.hay(x, y + 1)) arte.px(x, y + 1, c === 'crema' ? 'hoja4' : 'crema');
    }
    for (let i = 0; i < 18; i++) {
        const x = Math.round(80 + r() * 34), y = Math.round(34 + r() * 70);
        if (arte.hay(x, y)) {
            const c = arte.colorEn(x, y);
            if (c && c[0] >= 0x14 && c[1] > 0x60) {
                arte.px(x, y, r() > 0.5 ? 'hoja4' : 'jade1');
            }
        }
    }
    // Burbujas
    for (const [x, y] of [[84, 36], [108, 28], [72, 64], [116, 62], [88, 20], [67, 98], [105, 50]]) {
        for (const [dx, dy, c] of [[0, 0, 'agua4'], [1, 0, 'agua4'], [0, 1, 'agua4'], [1, 1, 'crema']]) {
            arte.px(x + dx, y + dy, c);
        }
    }
    // Estrellita de mar sobre la roca
    for (const [dx, dy, c] of [[0, -2, 'rosa'], [0, -1, 'rosa'], [-2, 0, 'rojo1'], [-1, 0, 'rosa'], [0, 0, 'crema'], [1, 0, 'rosa'], [2, 0, 'rojo1'], [0, 1, 'rosa'], [0, 2, 'rojo1'], [-1, -1, 'rojo1'], [1, -1, 'rojo1'], [-1, 1, 'rojo1'], [1, 1, 'rojo1']]) {
        arte.px(100 + dx, 118 + dy, c);
    }
    return contornear(arte);
}

export const VERTICAL = {
    crestaAcantilado,
    escaleraPiedra,
    enredadera,
    pozaMarea,
    hongosLuminosos,
    coralSpire
};
