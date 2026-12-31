/**
 * OBJETOS DEL MAPA (celdas de 128x128; el objeto se apoya en el cuadrado de 64x64 de abajo a la
 * derecha y crece hacia arriba y hacia la izquierda).
 *
 * Siete piezas originales de isla: palmera, bananero, arbusto florido, roca con musgo, manojo de
 * flores silvestres, pilar antiguo y cartel de madera. Todo se dibuja con formas y color plano;
 * el borde exterior se añade al final en un solo pase para que la silueta quede limpia.
 */

import { Lienzo, rng, bezier } from './lienzo.mjs';

/** Añade un borde de 1 px alrededor de toda la silueta (las zonas interiores no se tocan). */
function contornear(arte, color = 'tinta') {
    const l = new Lienzo(arte.w, arte.h);
    l.poner(arte.contorno(color));
    l.poner(arte);
    return l;
}

/** Pega una capa con un cerco de 1 px de `color` alrededor (separa una pieza de otra). */
function pegarConCerco(destino, capa, color = 'tinta') {
    destino.poner(capa.contorno(color));
    destino.poner(capa);
}

/** Mata de hierba decorativa: briznas curvas que salen de (x, y). */
function mataPropia(capa, x, y, r, n = 5, alto = 8, tono = 'normal') {
    const claras = tono === 'seca' ? ['arena2', 'hoja4', 'arena1'] : ['hoja4', 'hoja5', 'hoja4'];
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

/** Hoja pequeña elíptica (para arbustos y enredaderas). */
function hojita(capa, x, y, ang, largo, ancho, colores) {
    const rad = (ang * Math.PI) / 180;
    const dx = (Math.cos(rad) * largo) / 2;
    const dy = (Math.sin(rad) * largo) / 2;
    capa.trazo([[x - dx, y - dy], [x + dx, y + dy]], colores[0], ancho);
    // Mitad inferior-derecha en sombra.
    const [ox, oy] = [0.8, 0.9];
    capa.trazo([[x - dx * 0.7 + ox, y - dy * 0.7 + oy], [x + dx * 0.8 + ox, y + dy * 0.8 + oy]], colores[1], Math.max(1, ancho - 1));
    if (colores[2]) {
        capa.px(Math.round(x - dx * 0.45 - ox * 0.6), Math.round(y - dy * 0.45 - oy * 0.6), colores[2]);
    }
    // Nervio central.
    capa.linea(x - dx * 0.85, y - dy * 0.85, x + dx * 0.85, y + dy * 0.85, colores[1], 1);
}

/** Flor redonda de pétalos carnos (para arbustos y flores silvestres). */
function florRedonda(capa, cx, cy, tipo, radio = 5) {
    const paletas = {
        rosa: { petalo: 'rosa', sombra: 'rojo1', luz: 'crema', centro: 'oro3', borde: 'rojo0' },
        roja: { petalo: 'rojo1', sombra: 'rojo0', luz: 'rosa', centro: 'crema', borde: 'rojo0' },
        blanca: { petalo: 'crema', sombra: 'piedra3', luz: 'crema', centro: 'oro2', borde: 'piedra1' },
        amarilla: { petalo: 'oro2', sombra: 'oro1', luz: 'oro3', centro: 'oro0', borde: 'oro0' },
        coral: { petalo: 'rojo2', sombra: 'rojo0', luz: 'oro3', centro: 'oro2', borde: 'rojo0' }
    };
    const p = paletas[tipo] || paletas.rosa;
    const n = 5;
    // Pétalos de atrás hacia delante (los de abajo-derecha primero).
    const petalos = [];
    for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + 0.35;
        petalos.push({ a, x: cx + Math.cos(a) * radio * 0.78, y: cy + Math.sin(a) * radio * 0.78 });
    }
    petalos.sort((a, b) => (Math.cos(a.a - 0.8) + Math.sin(a.a - 0.8)) - (Math.cos(b.a - 0.8) + Math.sin(b.a - 0.8)));
    // Sombra de fondo (cerco oscuro de los pétalos).
    for (const q of petalos) {
        capa.disco(q.x, q.y, radio * 0.62 + 0.8, p.borde);
    }
    for (const q of petalos) {
        const luz = -(Math.cos(q.a - 0.8) + Math.sin(q.a - 0.8));
        capa.disco(q.x, q.y, radio * 0.6, luz > 0.1 ? p.petalo : p.petalo);
        // Sombra en el lado que mira abajo-derecha del pétalo.
        capa.disco(q.x + radio * 0.22, q.y + radio * 0.24, radio * 0.42, luz < 0.35 ? p.sombra : p.petalo);
        capa.disco(q.x, q.y, radio * 0.36, luz > -0.2 ? p.petalo : p.petalo);
        if (luz > 0.4) {
            capa.disco(q.x - 0.6, q.y - 0.7, Math.max(0.8, radio * 0.24), p.luz === 'crema' && tipo !== 'blanca' ? p.petalo : p.luz);
        }
    }
    // Centro.
    capa.disco(cx, cy, radio * 0.42 + 0.4, p.sombra === 'rojo1' && tipo === 'rosa' ? 'rojo0' : p.borde);
    capa.disco(cx, cy, radio * 0.38, p.centro);
    capa.px(cx - 1, cy - 1, p.centro === 'crema' ? 'crema' : 'oro3');
}

// ---------------------------------------------------------------------------
// 40101 · PALMERA
// ---------------------------------------------------------------------------

function frondaPalma(capa, cx, cy, ang, largo, caida, ancho = 0.3) {
    const rad = (ang * Math.PI) / 180;
    const p0 = [cx, cy];
    const p1 = [cx + Math.cos(rad) * largo * 0.5, cy + Math.sin(rad) * largo * 0.5 - largo * 0.08];
    const p2 = [cx + Math.cos(rad) * largo, cy + Math.sin(rad) * largo + caida];
    const espina = bezier([p0, p1, p2], 64);
    const Lmax = largo * ancho;
    for (let i = 4; i < espina.length - 1; i += 2) {
        const t = i / (espina.length - 1);
        const [x, y] = espina[i];
        const [xn, yn] = espina[i + 1];
        let tx = xn - x, ty = yn - y;
        const tl = Math.hypot(tx, ty) || 1;
        tx /= tl; ty /= tl;
        const perfil = Math.sin(Math.PI * Math.pow(t, 0.7));
        const len = Lmax * perfil + 1.2;
        for (const s of [-1, 1]) {
            const nx = -ty * s, ny = tx * s;
            let ox = nx + tx * 0.72, oy = ny + ty * 0.72 + 0.24;
            const ol = Math.hypot(ox, oy) || 1;
            ox /= ol; oy /= ol;
            const luz = -(ox * 0.7 + oy * 0.7);
            const claro = luz > 0.12;
            const base = claro ? 'hoja3' : 'hoja1';
            const medio = claro ? 'hoja3' : 'hoja2';
            const punta = claro ? 'hoja5' : 'hoja3';
            for (let d = 1; d <= len; d++) {
                const px = Math.round(x + ox * d);
                const py = Math.round(y + oy * d);
                capa.px(px, py, base);
                if (d > len * 0.3 && d < len * 0.86) {
                    // Engrosar un poco la brizna por el lado de la luz o la sombra.
                    capa.px(px + (claro ? 0 : 1), py + (claro ? 0 : 0), medio);
                    if (!claro) {
                        capa.px(px + 1, py, medio);
                    }
                }
                if (d > len - 2.2) {
                    capa.px(px, py, punta);
                }
            }
        }
    }
    // Espina central: luz arriba, sombra abajo.
    for (let i = 0; i < espina.length; i++) {
        const [x, y] = espina[i];
        capa.px(x, y, 'hoja4');
        if (i < espina.length * 0.86) {
            capa.px(x, y + 1, 'hoja1');
        }
        if (i % 7 === 0 && i > 6 && i < espina.length * 0.8) {
            capa.px(x - 1, y - 1, 'hoja5');
        }
    }
}

export function palma() {
    const arte = new Lienzo(128, 128);
    const cx = 84, cy = 47;
    // Frondas del fondo (las que nacen detrás del tronco).
    for (const [ang, largo, caida, ancho] of [[-132, 39, 15, 0.3], [-86, 44, 10, 0.32], [-40, 39, 16, 0.3], [68, 26, 14, 0.28], [120, 26, 15, 0.28]]) {
        frondaPalma(arte, cx, cy + 2, ang, largo, caida, ancho);
    }
    // Tronco curvo y anillado.
    const espina = bezier([[103, 118], [106, 97], [99, 69], [86, 48]], 48);
    const tronco = new Lienzo(128, 128);
    for (let i = 0; i < espina.length; i++) {
        const t = i / (espina.length - 1);
        tronco.disco(espina[i][0], espina[i][1], 6.4 - 2.6 * t, 'crema');
    }
    tronco.volumen(['tierra0', 'tierra1', 'tierra2', 'arena1'], { radio: 6, dither: 0.45 });
    for (let i = 3; i < espina.length - 3; i += 4) {
        const [x, y] = espina[i];
        const [xn, yn] = espina[i + 1];
        let tx = xn - x, ty = yn - y;
        const tl = Math.hypot(tx, ty) || 1;
        tx /= tl; ty /= tl;
        const nx = -ty, ny = tx;
        const t = i / (espina.length - 1);
        const r = 6.4 - 2.6 * t;
        for (let k = -r + 1.2; k <= r - 0.8; k += 1) {
            const px = Math.round(x + nx * k + tx * 0.3 * k);
            const py = Math.round(y + ny * k + ty * 0.3 * k + 0.5);
            tronco.px(px, py, k < -r * 0.05 ? 'tierra1' : 'tierra0');
            tronco.px(px, py - 1, k < -r * 0.25 ? 'arena1' : 'tierra2');
        }
    }
    arte.poner(tronco);
    // Coconos bajo la corona.
    for (const [x, y, r] of [[81, 56, 4.5], [90, 59, 4.8], [85, 64, 4.2]]) {
        const c = new Lienzo(128, 128);
        c.elipseVolumen(x, y, r, r, ['tierra0', 'tierra1', 'tierra2', 'arena1'], { radio: 4 });
        c.px(Math.round(x - r * 0.45), Math.round(y - r * 0.45), 'arena2');
        c.px(Math.round(x), Math.round(y + 0.5), 'tierra0');
        c.px(Math.round(x + 0.5), Math.round(y + 1.5), 'tierra0');
        pegarConCerco(arte, c);
    }
    // Frondas delanteras, con las puntas cayendo.
    for (const [ang, largo, caida, ancho] of [[-167, 36, 21, 0.3], [-5, 38, 22, 0.3], [34, 29, 19, 0.28], [146, 31, 20, 0.28]]) {
        frondaPalma(arte, cx, cy + 3, ang, largo, caida, ancho);
    }
    // Dos cocos asoman por delante, bajo las frondas.
    for (const [x, y, r] of [[89, 60, 4.4], [97, 63, 4.0]]) {
        const c = new Lienzo(128, 128);
        c.elipseVolumen(x, y, r, r, ['tierra0', 'tierra1', 'tierra2', 'arena1'], { radio: 4 });
        c.px(Math.round(x - r * 0.45), Math.round(y - r * 0.45), 'arena2');
        c.px(Math.round(x + 0.5), Math.round(y + 0.5), 'tierra0');
        c.px(Math.round(x + 1), Math.round(y + 1.5), 'tierra0');
        pegarConCerco(arte, c);
    }
    // Matas en la base.
    const r = rng(5101);
    mataPropia(arte, 104, 121, r, 5, 7);
    mataPropia(arte, 96, 121, r, 4, 5);
    mataPropia(arte, 110, 121, r, 3, 5);
    return contornear(arte);
}

// ---------------------------------------------------------------------------
// 40102 · BANANERO
// ---------------------------------------------------------------------------

/** Hoja ancha de plátano con nervio central, nervios laterales y rasgaduras. */
function hojaPlatano(capa, control, anchoMax, opciones = {}) {
    const pts = bezier(control, 64);
    const n = pts.length;
    const izq = [], der = [], norm = [];
    for (let i = 0; i < n; i++) {
        const t = i / (n - 1);
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
        let tx = b[0] - a[0], ty = b[1] - a[1];
        const tl = Math.hypot(tx, ty) || 1;
        tx /= tl; ty /= tl;
        const nx = -ty, ny = tx;
        norm.push([nx, ny]);
        const perfil = Math.pow(Math.sin(Math.PI * Math.min(1, Math.pow(t, 0.6))), 0.7);
        const w = Math.max(0.5, anchoMax * perfil);
        izq.push([pts[i][0] + nx * w, pts[i][1] + ny * w]);
        der.push([pts[i][0] - nx * w, pts[i][1] - ny * w]);
    }
    const m = Math.floor(n / 2);
    const lados = opciones.lados || ['hoja3', 'hoja2', 'hoja1'];
    const litIzq = (norm[m][0] * -0.7 + norm[m][1] * -0.7) > 0;
    const eLit = litIzq ? izq : der;
    const eOsc = litIzq ? der : izq;
    const hoja = new Lienzo(capa.w, capa.h);
    hoja.poligono(izq.concat(der.slice().reverse()), lados[1]);
    hoja.poligono(eLit.concat(pts.slice().reverse()), lados[0]);
    const mezcla = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
    // Banda oscura en el borde que no recibe la luz.
    const eOscIn = eOsc.map((p, i) => mezcla(p, pts[i], 0.52));
    hoja.poligono(eOsc.concat(eOscIn.slice().reverse()), lados[2]);
    // Franja de luz en el borde iluminado.
    if (opciones.brillo !== false) {
        const eLitIn = eLit.map((p, i) => mezcla(p, pts[i], 0.78));
        hoja.poligono(eLit.concat(eLitIn.slice().reverse()), lados[0] === 'hoja3' ? 'hoja4' : lados[0]);
    }
    // Nervios laterales.
    for (let i = 9; i < n - 7; i += 5) {
        hoja.linea(pts[i][0], pts[i][1], eLit[i][0], eLit[i][1], lados[0] === 'hoja3' ? 'hoja4' : lados[0], 1);
        hoja.linea(pts[i][0], pts[i][1], eOsc[i][0], eOsc[i][1], lados[2], 1);
    }
    // Nervio central.
    for (let i = 0; i < n; i++) {
        const [x, y] = pts[i];
        hoja.px(x, y, 'hoja4');
        if (i > 4 && i < n - 4) {
            hoja.px(x - Math.round(norm[i][0] * 1.2), y - Math.round(norm[i][1] * 1.2), 'hoja1');
            hoja.px(x + Math.round(norm[i][0] * 1.2), y + Math.round(norm[i][1] * 1.2), 'hoja1');
        }
    }
    // Rasgaduras: cuñas que entran desde el borde hasta parte de la hoja.
    for (const rasg of (opciones.rasgaduras || [])) {
        const [t0, t1, lado, prof] = rasg;
        const i0 = Math.max(2, Math.floor(t0 * (n - 1)));
        const i1 = Math.min(n - 3, Math.floor(t1 * (n - 1)));
        const edge = lado === 1 ? eLit : eOsc;
        const pA = edge[i0], pB = edge[i1];
        const mid = [(pA[0] + pB[0]) / 2, (pA[1] + pB[1]) / 2];
        const pS = pts[Math.floor((i0 + i1) / 2)];
        const punta = mezcla(mid, pS, prof);
        const qA = [pA[0] + (pS[0] - pA[0]) * 0.18, pA[1] + (pS[1] - pA[1]) * 0.18];
        const qB = [pB[0] + (pS[0] - pB[0]) * 0.18, pB[1] + (pS[1] - pB[1]) * 0.18];
        hoja.borrarPoligono([pA, pB, qB, punta, qA]);
    }
    capa.poner(hoja.contorno('hoja0'));
    capa.poner(hoja);
}

export function bananero() {
    const arte = new Lienzo(128, 128);
    // Hojas altas del fondo.
    hojaPlatano(arte, [[93, 66], [86, 42], [74, 22], [58, 16]], 9.5, { rasgaduras: [[0.38, 0.48, 1, 0.5]], lados: ['hoja3', 'hoja2', 'hoja1'] });
    hojaPlatano(arte, [[96, 66], [102, 40], [111, 22], [122, 18]], 9.5, { rasgaduras: [[0.42, 0.52, 1, 0.45]], lados: ['hoja3', 'hoja2', 'hoja1'] });
    // Tronco (seudotallo) con vainas.
    const espina = bezier([[99, 118], [98, 102], [97, 85], [95, 66]], 48);
    const tronco = new Lienzo(128, 128);
    for (let i = 0; i < espina.length; i++) {
        const t = i / (espina.length - 1);
        tronco.disco(espina[i][0], espina[i][1], 7.2 - 2.9 * t, 'crema');
    }
    tronco.volumen(['hoja0', 'hoja1', 'hoja2', 'hoja3', 'hoja4'], { radio: 7, dither: 0.45 });
    for (let i = 4; i < espina.length - 4; i += 5) {
        const [x, y] = espina[i];
        const t = i / (espina.length - 1);
        const r = 7.2 - 2.9 * t;
        for (let k = -r + 1.5; k <= r - 1.2; k += 1) {
            const px = Math.round(x + k);
            const py = Math.round(y + Math.abs(k) * 0.22);
            tronco.px(px, py, k > r * 0.1 ? 'hoja0' : 'hoja1');
            tronco.px(px, py - 1, k < -r * 0.1 ? 'hoja4' : 'hoja2');
        }
    }
    // Vainas secas en la base.
    tronco.rect(93, 110, 3, 8, 'tierra1');
    tronco.rect(102, 112, 2, 6, 'tierra0');
    arte.poner(tronco);
    // Hojas que caen a los lados.
    hojaPlatano(arte, [[92, 70], [74, 54], [52, 54], [38, 71]], 10.5, { rasgaduras: [[0.35, 0.45, -1, 0.5], [0.6, 0.68, 1, 0.4]], lados: ['hoja3', 'hoja2', 'hoja1'] });
    hojaPlatano(arte, [[97, 72], [112, 56], [122, 62], [125, 80]], 9.5, { rasgaduras: [[0.4, 0.5, 1, 0.45]], lados: ['hoja3', 'hoja2', 'hoja1'] });
    // Hoja joven enrollada (lápiz) saliendo del cogollo.
    hojaPlatano(arte, [[95, 68], [97, 52], [100, 38], [103, 28]], 4.2, { brillo: false, lados: ['hoja4', 'hoja2', 'hoja1'] });
    // Ramillete de plátanos colgando a la derecha del tronco.
    const racimo = new Lienzo(128, 128);
    racimo.trazo([[99, 73], [102, 77], [105, 80]], 'tierra1', 3);
    // Cada dedo: [x0, y0, x1, y1, curva]
    const dedos = [
        [112, 83, 116, 94, 2.4],
        [106, 82, 108, 95, 1.2],
        [100, 82, 99, 94, -1.4],
        [111, 90, 113, 101, 2.0],
        [105, 90, 105, 102, 0.0],
        [100, 89, 98, 100, -1.6]
    ];
    for (const [x0, y0, x1, y1, curva] of dedos) {
        const pts = bezier([[x0, y0], [x0 + curva, y0 + 3.5], [x1 - curva * 0.5, y1 - 3.5], [x1, y1]], 20);
        const dedo = new Lienzo(128, 128);
        for (const [px, py] of pts) {
            dedo.disco(px, py, 2.15, 'crema');
        }
        dedo.volumen(['oro0', 'oro1', 'oro2', 'oro3'], { radio: 2.6, dither: 0.15 });
        dedo.rect(Math.round(x1) - 1, Math.round(y1), 2, 1, 'tierra1');
        pegarConCerco(racimo, dedo, 'tierra0');
    }
    pegarConCerco(arte, racimo);
    // Matas en la base.
    const r = rng(5207);
    mataPropia(arte, 97, 121, r, 4, 7);
    mataPropia(arte, 105, 121, r, 4, 6);
    mataPropia(arte, 90, 121, r, 3, 5, 'seca');
    return contornear(arte);
}

// ---------------------------------------------------------------------------
// 40103 · ARBUSTO FLORIDO
// ---------------------------------------------------------------------------

export function arbusto() {
    const arte = new Lienzo(128, 128);
    // Lóbulos de follaje: primero los del fondo, luego los iluminados.
    const lobulos = [
        [112, 100, 15, 15, ['hoja0', 'hoja1', 'hoja1', 'hoja2']],
        [80, 100, 15, 15, ['hoja0', 'hoja1', 'hoja2', 'hoja3']],
        [75, 108, 12, 9, ['hoja0', 'hoja1', 'hoja1', 'hoja2']],
        [97, 109, 24, 12, ['hoja0', 'hoja1', 'hoja1', 'hoja2']],
        [107, 91, 11, 10, ['hoja0', 'hoja1', 'hoja2', 'hoja3']],
        [95, 88, 19, 17, ['hoja0', 'hoja1', 'hoja2', 'hoja3']]
    ];
    for (const [x, y, rx, ry, rampa] of lobulos) {
        arte.elipseVolumen(x, y, rx, ry, rampa, { radio: 8, brillo: 0.04 });
    }
    // Textura de hojas: hojitas repartidas por todo el arbusto.
    const r = rng(5301);
    const zonas = [];
    for (let i = 0; i < 26; i++) {
        const ang = r() * Math.PI * 2;
        const rr = Math.sqrt(r()) * 0.86;
        const x = 96 + Math.cos(ang) * 27 * rr;
        const y = 97 + Math.sin(ang) * 23 * rr;
        zonas.push([x, y]);
    }
    for (const [x, y] of zonas) {
        if (!arte.hay(Math.round(x), Math.round(y))) {
            continue;
        }
        const luz = (96 - x) / 30 + (97 - y) / 26;
        const oscuro = luz < -0.2;
        const claro = luz > 0.25;
        hojita(arte, x, y, r() * 360, 7 + r() * 3, 3.2,
            claro ? ['hoja3', 'hoja2', 'hoja4'] : oscuro ? ['hoja2', 'hoja1'] : ['hoja3', 'hoja1', 'hoja4']);
    }
    // Algunos huecos oscuros entre hojas para dar profundidad.
    for (let i = 0; i < 5; i++) {
        const x = Math.round(84 + r() * 26);
        const y = Math.round(98 + r() * 12);
        if (arte.hay(x, y)) {
            arte.px(x, y, 'hoja0');
            arte.px(x + 1, y, 'hoja0');
            arte.px(x, y + 1, 'hoja1');
        }
    }
    // Flores: racimos de 5-6 pétalos, más claras arriba-izquierda.
    const flores = [
        [84, 84, 'rosa', 5.2], [104, 80, 'rosa', 4.6], [119, 94, 'roja', 4.2],
        [73, 101, 'roja', 4.4], [94, 95, 'rosa', 5.4], [112, 105, 'blanca', 4.6],
        [84, 112, 'blanca', 4.0], [101, 113, 'roja', 4.2], [67, 111, 'rosa', 3.6]
    ];
    const floresCapa = new Lienzo(128, 128);
    for (const [x, y, tipo, radio] of flores) {
        florRedonda(floresCapa, x, y, tipo, radio);
    }
    // Capullos pequeños.
    for (const [x, y, tipo] of [[92, 76, 'rosa'], [118, 108, 'rosa'], [77, 93, 'roja'], [104, 98, 'rosa']]) {
        const cap = tipo === 'rosa' ? 'rosa' : 'rojo1';
        floresCapa.disco(x, y, 2.2, 'hoja0');
        floresCapa.disco(x, y, 1.7, cap);
        floresCapa.px(x - 1, y - 1, 'crema');
    }
    pegarConCerco(arte, floresCapa, 'hoja0');
    // Hojitas asomando en la base.
    for (const [x, y, ang, l] of [[72, 120, 200, 7], [88, 121, 150, 6], [104, 120, 30, 7], [117, 119, 10, 6]]) {
        hojita(arte, x, y, ang, l, 3, ['hoja3', 'hoja1', 'hoja4']);
    }
    return contornear(arte);
}

// ---------------------------------------------------------------------------
// 40104 · ROCA CON MUSGO
// ---------------------------------------------------------------------------

export function roca() {
    const arte = new Lienzo(128, 128);
    // Piedra pequeña pegada por la izquierda.
    const piedra = new Lienzo(128, 128);
    const p2 = [[62, 119], [63, 109], [69, 101], [78, 98], [86, 103], [88, 113], [84, 121], [70, 122]];
    piedra.poligono(p2, 'crema');
    piedra.volumen(['gris0', 'gris1', 'gris2', 'gris3', 'gris4'], { radio: 6, dither: 0.45 });
    piedra.linea(69, 102, 78, 99, 'gris4', 1);
    piedra.px(72, 118, 'hoja2'); piedra.px(73, 118, 'hoja3'); piedra.px(73, 117, 'hoja2');
    arte.poner(piedra.contorno('tinta'));
    arte.poner(piedra);
    // Roca principal.
    const boulder = new Lienzo(128, 128);
    const poli = [
        [67, 115], [65, 103], [70, 90], [81, 78], [96, 69], [111, 72], [122, 84],
        [127, 100], [124, 114], [116, 121], [100, 123], [80, 123], [72, 120]
    ];
    boulder.poligono(poli, 'crema');
    boulder.volumen(['gris0', 'gris1', 'gris2', 'gris3', 'gris4'], { radio: 11, dither: 0.55, sesgo: 0.02 });
    // Facetas planas: plano superior iluminado y cara derecha en sombra.
    const facetas = new Lienzo(128, 128);
    facetas.poligono([[73, 91], [81, 79], [96, 70], [110, 73], [116, 81], [104, 86], [88, 91], [79, 99]], 'gris3');
    facetas.poligono([[105, 87], [116, 81], [122, 85], [126, 100], [123, 112], [114, 117], [111, 103], [107, 93]], 'gris1');
    // Solo se aplican dentro de la roca.
    for (let y = 0; y < 128; y++) {
        for (let x = 0; x < 128; x++) {
            const c = facetas.colorEn(x, y);
            if (c && boulder.hay(x, y)) {
                if (c[0] === 0xae) {
                    // Plano superior: gris medio-claro con vetas claras dispersas.
                    boulder.px(x, y, (x * 5 + y * 3) % 11 === 0 ? 'gris4' : 'gris3');
                } else {
                    // Cara en sombra: gris oscuro con tramado fino.
                    boulder.px(x, y, (x + y) % 3 === 0 ? 'gris2' : 'gris1');
                }
            }
        }
    }
    // Aristas: cresta superior iluminada y pliegues.
    boulder.trazo([[81, 79], [96, 70], [110, 73], [116, 81]], 'gris4', 2);
    boulder.trazo([[116, 81], [105, 86], [88, 91], [79, 99]], 'gris2', 1);
    boulder.trazo([[106, 86], [111, 103], [114, 117]], 'gris0', 1);
    boulder.trazo([[116, 81], [122, 85], [126, 100]], 'gris0', 1);
    // Grietas quebradizas.
    const grietas = [
        [[91, 76], [95, 82], [93, 88], [98, 93], [96, 100], [101, 106]],
        [[108, 80], [106, 87], [110, 92], [108, 98]],
        [[74, 98], [79, 102], [78, 108], [82, 112]]
    ];
    for (const g of grietas) {
        for (let k = 0; k < g.length - 1; k++) {
            const [x0, y0] = g[k], [x1, y1] = g[k + 1];
            boulder.linea(x0, y0, x1, y1, 'gris0', 1);
            boulder.linea(x0 + 1, y0, x1 + 1, y1, 'gris1', 1);
        }
    }
    // Motas y desconchones.
    const r = rng(5401);
    for (let i = 0; i < 16; i++) {
        const x = Math.round(70 + r() * 52);
        const y = Math.round(74 + r() * 44);
        if (!boulder.hay(x, y)) {
            continue;
        }
        boulder.px(x, y, r() > 0.5 ? 'gris3' : 'gris1');
        if (r() > 0.6) {
            boulder.px(x + 1, y, 'gris2');
        }
    }
    arte.poner(boulder.contorno('tinta'));
    arte.poner(boulder);
    // Musgo: colchones verdes sobre la cresta y por la cara izquierda.
    const musgo = new Lienzo(128, 128);
    const manchas = [
        [80, 82, 9, 4], [90, 74, 8, 4], [100, 71, 7, 3], [72, 93, 5, 4],
        [68, 104, 4, 5], [76, 111, 7, 4], [119, 79, 5, 3], [109, 77, 4, 2],
        [120, 108, 5, 3], [88, 118, 6, 3], [104, 119, 5, 2]
    ];
    const rm = rng(5450);
    for (const [x, y, rx, ry] of manchas) {
        musgo.elipse(x, y, rx, ry, 'hoja1');
        musgo.elipse(x - 0.8, y - 0.9, rx * 0.82, ry * 0.78, 'hoja2');
        musgo.elipse(x - 1.4, y - 1.4, rx * 0.5, ry * 0.45, 'hoja3');
        for (let k = 0; k < 5; k++) {
            const px = Math.round(x + (rm() - 0.5) * rx * 1.6);
            const py = Math.round(y + (rm() - 0.5) * ry * 1.5);
            if (musgo.hay(px, py)) {
                musgo.px(px, py, rm() > 0.45 ? 'hoja4' : 'hoja1');
            }
        }
    }
    // Solo el musgo que cae sobre la roca o el suelo (no fuera de la silueta).
    for (let y = 0; y < 128; y++) {
        for (let x = 0; x < 128; x++) {
            if (musgo.hay(x, y) && !boulder.hay(x, y) && !piedra.hay(x, y)) {
                musgo.borrar(x, y);
            }
        }
    }
    arte.poner(musgo);
    // Helechos y hierbas en la base izquierda.
    const matas = new Lienzo(128, 128);
    mataPropia(matas, 68, 122, rm, 5, 9);
    mataPropia(matas, 84, 122, rm, 4, 7);
    mataPropia(matas, 118, 121, rm, 4, 8);
    arte.poner(matas);
    return contornear(arte);
}

// ---------------------------------------------------------------------------
// 40105 · FLORES SILVESTRES
// ---------------------------------------------------------------------------

export function floresSilvestres() {
    const arte = new Lienzo(128, 128);
    const r = rng(5501);
    // Hojas largas y hierba en la base.
    const base = 120;
    for (const [x, n, alto] of [[78, 5, 13], [90, 4, 10], [104, 5, 12], [116, 4, 10]]) {
        mataPropia(arte, x, base, r, n, alto);
    }
    for (const [x, y, ang, l] of [[84, 118, 220, 12], [100, 119, 300, 11], [110, 118, 240, 10], [92, 120, 330, 9], [74, 119, 180, 9]]) {
        hojita(arte, x, y, ang, l, 4, ['hoja3', 'hoja1', 'hoja4']);
    }
    // Tallos y flores.
    const flores = [
        [82, 103, 'rosa', 5.4], [97, 96, 'amarilla', 5.2], [112, 101, 'blanca', 5.0],
        [103, 110, 'roja', 4.8], [118, 112, 'coral', 4.4], [89, 112, 'rosa', 4.0]
    ];
    const tallos = new Lienzo(128, 128);
    for (const [x, y] of flores) {
        const x0 = Math.round(x + (96 - x) * 0.25);
        tallos.linea(x0, base - 2, x, y + 2, 'hoja2', 2);
        tallos.px(x0 - 1, base - 3, 'hoja1');
        tallos.px(x0 - 1, base - 2, 'hoja1');
    }
    arte.poner(tallos);
    // Hojas pequeñas en los tallos.
    for (const [x, y, ang] of [[88, 108, 210], [104, 104, 320], [110, 109, 20], [95, 114, 160], [106, 96, 330]]) {
        hojita(arte, x, y, ang, 7, 3, ['hoja3', 'hoja1', 'hoja4']);
    }
    const capaFlores = new Lienzo(128, 128);
    for (const [x, y, tipo, radio] of flores) {
        florRedonda(capaFlores, x, y, tipo, radio);
    }
    // Capullos.
    for (const [x, y, col] of [[75, 111, 'rosa'], [107, 117, 'oro2'], [84, 96, 'oro2']]) {
        capaFlores.disco(x, y, 2.2, 'hoja0');
        capaFlores.disco(x, y, 1.7, col);
        capaFlores.px(x - 1, y - 1, 'crema');
    }
    pegarConCerco(arte, capaFlores, 'hoja0');
    return contornear(arte);
}

// ---------------------------------------------------------------------------
// 40106 · PILAR DE PIEDRA ANTIGUO
// ---------------------------------------------------------------------------

export function pilar() {
    const arte = new Lienzo(128, 128);
    // Masa de piedra: basa en dos escalones, fuste y capitel.
    const masa = new Lienzo(128, 128);
    // Escalón inferior y superior.
    masa.rect(70, 112, 46, 10, 'crema');
    masa.rect(75, 105, 36, 8, 'crema');
    // Fuste (se estrecha un poco arriba).
    masa.poligono([[80, 104], [80, 46], [82, 44], [106, 44], [107, 46], [107, 104]], 'crema');
    // Capitel: collarino, bloque y cornisa.
    masa.rect(77, 38, 33, 7, 'crema');
    masa.rect(74, 30, 39, 9, 'crema');
    masa.rect(72, 25, 43, 6, 'crema');
    // Rotura en la esquina superior derecha (desconchón).
    masa.borrarPoligono([[101, 22], [122, 22], [119, 31], [112, 34], [108, 31], [103, 30]]);
    masa.volumen(['piedra0', 'piedra1', 'piedra2', 'piedra3', 'piedra4'], { radio: 9, dither: 0.5, sesgo: 0.02 });
    // Caras planas: la derecha del fuste queda en sombra.
    for (let y = 48; y <= 104; y++) {
        for (let x = 100; x <= 108; x++) {
            if (masa.hay(x, y) && x >= 101) {
                masa.px(x, y, x === 101 ? 'piedra1' : 'piedra2');
            }
        }
    }
    arte.poner(masa);
    // Biseles: luces arriba-izquierda y sombras abajo-derecha.
    arte.rect(72, 25, 32, 1, 'piedra4');
    arte.rect(72, 25, 1, 6, 'piedra3');
    arte.rect(74, 30, 30, 1, 'piedra4');
    arte.rect(77, 38, 26, 1, 'piedra4');
    arte.rect(70, 112, 40, 1, 'piedra4');
    arte.rect(70, 112, 1, 9, 'piedra3');
    arte.rect(75, 105, 30, 1, 'piedra4');
    arte.rect(115, 113, 1, 9, 'piedra0');
    arte.rect(70, 121, 46, 1, 'piedra0');
    arte.rect(110, 106, 1, 7, 'piedra0');
    arte.rect(75, 112, 36, 1, 'piedra0');
    // Estrías del fuste (acanaladuras verticales).
    for (const x of [86, 92, 98, 104]) {
        for (let y = 52; y <= 102; y++) {
            if (y >= 62 && y <= 90) {
                continue; // deja libre el panel tallado
            }
            arte.px(x, y, 'piedra1');
            arte.px(x + 1, y, 'piedra3');
            if (y % 9 === 0) {
                arte.px(x, y, 'piedra0');
            }
        }
    }
    // Bandas horizontales del panel tallado.
    for (let x = 81; x <= 100; x++) {
        arte.px(x, 58, 'piedra1');
        arte.px(x, 59, 'piedra4');
        arte.px(x, 60, 'piedra2');
        arte.px(x, 92, 'piedra1');
        arte.px(x, 93, 'piedra4');
        arte.px(x, 94, 'piedra2');
    }
    // Glifo tallado: espiral solar y olas (símbolos originales, no texto).
    const tinta = (x, y) => {
        if (x >= 82 && x <= 100) {
            arte.px(Math.round(x), Math.round(y), 'piedra1');
            arte.px(Math.round(x) + 1, Math.round(y) + 1, 'piedra4');
        }
    };
    for (let s = 0; s <= 160; s++) {
        const u = s / 160;
        const ang = u * Math.PI * 2.6;
        const rr = 1.2 + u * 6.2;
        tinta(91 + Math.cos(ang) * rr, 71 + Math.sin(ang) * rr * 0.95);
    }
    // Olas debajo de la espiral.
    for (let k = 0; k < 2; k++) {
        const y0 = 82 + k * 4;
        for (let x = 84; x <= 98; x++) {
            const y = y0 + Math.round(1.4 * Math.sin((x + k * 3) * 0.9));
            tinta(x, y);
        }
    }
    // Grietas: una nace del desconchón y baja por el capitel; otra cruza la basa.
    for (const g of [
        [[104, 30], [102, 36], [103, 42], [100, 48], [101, 54]],
        [[106, 36], [108, 39], [107, 43]],
        [[77, 110], [80, 113], [79, 117], [82, 120]],
        [[106, 108], [103, 111], [105, 115], [102, 119]]
    ]) {
        for (let k = 0; k < g.length - 1; k++) {
            arte.linea(g[k][0], g[k][1], g[k + 1][0], g[k + 1][1], 'piedra0', 1);
            arte.linea(g[k][0] + 1, g[k][1], g[k + 1][0] + 1, g[k + 1][1], 'piedra2', 1);
        }
    }
    // Desconchones pequeños en aristas.
    for (const [x, y, w] of [[80, 70, 2], [80, 84, 3], [107, 66, 1], [73, 112, 2], [111, 30, 3], [86, 122, 2]]) {
        for (let k = 0; k < w; k++) {
            arte.borrar(x + k, y);
        }
        arte.px(x, y + 1, 'piedra3');
    }
    // Musgo en la basa y en las juntas.
    const musgo = new Lienzo(128, 128);
    const manchas = [
        [73, 113, 6, 3], [80, 117, 5, 2], [109, 114, 6, 3], [83, 107, 5, 2],
        [97, 106, 4, 2], [76, 120, 5, 2], [104, 46, 3, 2], [100, 56, 2, 2]
    ];
    const rm = rng(5601);
    for (const [x, y, rx, ry] of manchas) {
        musgo.elipse(x, y, rx, ry, 'hoja1');
        musgo.elipse(x - 0.7, y - 0.8, rx * 0.8, ry * 0.72, 'hoja2');
        musgo.elipse(x - 1.2, y - 1.2, rx * 0.45, ry * 0.4, 'hoja3');
        for (let k = 0; k < 4; k++) {
            const px = Math.round(x + (rm() - 0.5) * rx * 1.5);
            const py = Math.round(y + (rm() - 0.5) * ry * 1.4);
            if (musgo.hay(px, py)) {
                musgo.px(px, py, rm() > 0.5 ? 'hoja4' : 'hoja1');
            }
        }
    }
    for (let y = 0; y < 128; y++) {
        for (let x = 0; x < 128; x++) {
            if (musgo.hay(x, y) && !arte.hay(x, y)) {
                musgo.borrar(x, y);
            }
        }
    }
    arte.poner(musgo);
    // Enredadera con hojas trepando por el lado izquierdo.
    const hiedra = [];
    for (let s = 0; s <= 60; s++) {
        const u = s / 60;
        const x = 77 - Math.sin(u * Math.PI * 1.3) * 2.2 + Math.sin(u * 9) * 0.9;
        const y = 110 - u * 44;
        hiedra.push([x, y]);
    }
    for (let i = 0; i < hiedra.length; i++) {
        const [x, y] = hiedra[i];
        arte.px(Math.round(x), Math.round(y), i % 3 === 0 ? 'hoja3' : 'hoja1');
    }
    for (let k = 0; k < 9; k++) {
        const [x, y] = hiedra[Math.floor((k + 0.5) * 6.4)];
        const lado = k % 2 === 0 ? -1 : 1;
        hojita(arte, x + lado * 3.6, y, lado > 0 ? 30 : 150, 7, 3.4, ['hoja3', 'hoja1', 'hoja4']);
        arte.px(Math.round(x), Math.round(y), 'hoja3');
    }
    // Matas en la base.
    mataPropia(arte, 69, 122, rm, 4, 7);
    mataPropia(arte, 116, 122, rm, 4, 6);
    return contornear(arte);
}

// ---------------------------------------------------------------------------
// 40107 · CARTEL DE MADERA
// ---------------------------------------------------------------------------

export function cartel() {
    const arte = new Lienzo(128, 128);
    // Poste con la punta tallada.
    const poste = new Lienzo(128, 128);
    poste.poligono([[96, 122], [96, 60], [99, 53], [102, 60], [103, 122]], 'crema');
    poste.volumen(['tierra0', 'tierra1', 'tierra2', 'arena1'], { radio: 4, dither: 0.4 });
    // Vetas verticales y un nudo.
    for (const [x, y0, y1] of [[98, 58, 70], [100, 64, 84], [98, 88, 104], [100, 100, 116], [99, 60, 66]]) {
        for (let y = y0; y <= y1; y++) {
            poste.px(x, y, 'tierra1');
        }
    }
    poste.elipse(99, 110, 2, 1.4, 'tierra0');
    poste.px(99, 109, 'tierra2');
    poste.linea(101, 112, 100, 121, 'tierra0', 1);
    arte.poner(poste.contorno('tinta'));
    arte.poner(poste);

    // Tabla superior con forma de flecha que apunta a la derecha.
    const tabla1 = new Lienzo(128, 128);
    const t1 = [[62, 62], [65, 59], [105, 59], [122, 72], [105, 85], [65, 85], [62, 82]];
    tabla1.poligono(t1, 'crema');
    tabla1.volumen(['tierra0', 'tierra1', 'tierra2', 'arena1', 'arena2'], { radio: 6, dither: 0.45 });
    // Vetas horizontales de la madera.
    for (const [x0, x1, y] of [[65, 104, 63], [68, 100, 67], [66, 118, 72], [70, 102, 77], [65, 98, 81]]) {
        for (let x = x0; x <= x1; x++) {
            if (tabla1.hay(x, y) && (x + y) % 7 !== 0) {
                tabla1.px(x, y, y === 63 || y === 81 ? 'tierra0' : 'tierra1');
            }
            if (tabla1.hay(x, y - 1) && (x * 3 + y) % 5 === 0) {
                tabla1.px(x, y - 1, 'arena1');
            }
        }
    }
    // Borde superior iluminado e inferior en sombra.
    for (let x = 65; x <= 106; x++) {
        if (tabla1.hay(x, 59)) {
            tabla1.px(x, 59, 'arena2');
        }
        if (tabla1.hay(x, 84)) {
            tabla1.px(x, 84, 'tierra0');
        }
    }
    // Icono tallado: sol y olas (original, sin texto).
    const grabar = (l, x, y) => {
        for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
            if (l.hay(Math.round(x) + dx, Math.round(y) + dy)) {
                l.px(Math.round(x) + dx, Math.round(y) + dy, 'tierra0');
            }
        }
    };
    for (let s = 0; s <= 48; s++) {
        const a = (s / 48) * Math.PI * 2;
        grabar(tabla1, 74 + Math.cos(a) * 5, 72 + Math.sin(a) * 5);
    }
    for (let s = 0; s <= 20; s++) {
        const a = (s / 20) * Math.PI * 2;
        grabar(tabla1, 74 + Math.cos(a) * 1.8, 72 + Math.sin(a) * 1.8);
    }
    for (const [y0, x0, x1] of [[68, 85, 102], [74, 84, 100]]) {
        for (let x = x0; x <= x1; x++) {
            const y = y0 + Math.round(1.5 * Math.sin((x - x0) * 0.75));
            grabar(tabla1, x, y);
            if (x > x0 + Math.floor((x1 - x0) * 0.35) && x < x1 - Math.floor((x1 - x0) * 0.35)) {
                grabar(tabla1, x, y + 4);
            }
        }
    }
    // Desconchones en el borde de la tabla.
    for (const [x, y] of [[64, 60], [66, 85], [110, 60], [118, 77]]) {
        if (tabla1.hay(x, y)) {
            tabla1.px(x, y, 'tierra0');
        }
    }
    pegarConCerco(arte, tabla1);

    // Tabla inferior más pequeña, algo ladeada, con una moneda de jade tallada.
    const tabla2 = new Lienzo(128, 128);
    tabla2.poligono([[80, 91], [83, 88], [114, 89], [116, 92], [116, 101], [113, 104], [82, 103], [79, 100]], 'crema');
    tabla2.volumen(['tierra0', 'tierra1', 'tierra2', 'arena1', 'arena2'], { radio: 5, dither: 0.45 });
    for (const [x0, x1, y] of [[82, 113, 92], [83, 112, 99]]) {
        for (let x = x0; x <= x1; x++) {
            if (tabla2.hay(x, y) && (x * 2 + y) % 6 !== 0) {
                tabla2.px(x, y, 'tierra1');
            }
        }
    }
    for (let x = 82; x <= 113; x++) {
        if (tabla2.hay(x, 89)) {
            tabla2.px(x, 89, 'arena2');
        }
        if (tabla2.hay(x, 102)) {
            tabla2.px(x, 102, 'tierra0');
        }
    }
    // Moneda con agujero cuadrado.
    for (let s = 0; s <= 60; s++) {
        const a = (s / 60) * Math.PI * 2;
        grabar(tabla2, 97 + Math.cos(a) * 4.6, 96 + Math.sin(a) * 4.6);
    }
    for (let y = 94; y <= 98; y++) {
        for (let x = 95; x <= 99; x++) {
            if ((x === 95 || x === 99) && (y === 94 || y === 98)) {
                continue;
            }
            grabar(tabla2, x, y);
        }
    }
    pegarConCerco(arte, tabla2);

    // Clavos en la unión con el poste.
    for (const [x, y] of [[99, 61], [99, 83], [99, 91], [99, 102]]) {
        arte.px(x, y, 'piedra2');
        arte.px(x + 1, y, 'piedra1');
        arte.px(x, y + 1, 'piedra0');
        arte.px(x - 1, y, 'piedra3');
    }
    // Musgo en la base del poste y hierba alrededor.
    const rm = rng(5701);
    const musgo = new Lienzo(128, 128);
    for (const [x, y, rx, ry] of [[96, 119, 4, 3], [102, 121, 3, 2]]) {
        musgo.elipse(x, y, rx, ry, 'hoja1');
        musgo.elipse(x - 0.5, y - 0.6, rx * 0.75, ry * 0.7, 'hoja2');
        musgo.px(x - 1, y - 1, 'hoja3');
    }
    for (let y = 0; y < 128; y++) {
        for (let x = 0; x < 128; x++) {
            if (musgo.hay(x, y) && !arte.hay(x, y)) {
                musgo.borrar(x, y);
            }
        }
    }
    arte.poner(musgo);
    mataPropia(arte, 92, 122, rm, 4, 7);
    mataPropia(arte, 106, 122, rm, 4, 8);
    mataPropia(arte, 101, 122, rm, 3, 5);
    // Piedrecita junto al poste.
    arte.rect(86, 119, 4, 3, 'piedra2');
    arte.rect(86, 119, 3, 1, 'piedra3');
    arte.px(89, 121, 'piedra1');
    return contornear(arte);
}

export const OBJETOS = {
    palma,
    bananero,
    arbusto,
    roca,
    floresSilvestres,
    pilar,
    cartel
};
