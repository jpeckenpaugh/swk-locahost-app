/**
 * CONSTRUCCIONES Y LUGARES DE LA ISLA (celdas de 128x128; el objeto se apoya en el cuadrado
 * de 64x64 de abajo a la derecha y crece hacia arriba y hacia la izquierda).
 *
 *   40108 thatched hut       — cabaña de aldea con marco de madera, techo de paja por capas,
 *                              puerta redonda con cortina roja, ventana y farolillo.
 *   40109 village campfire   — corro de piedras, troncos y llamas anaranjadas con chispas.
 *   40110 naga shrine        — altar de piedra marina con serpiente enrollada tallada, almejas,
 *                              coral, algas y cuenco con perla luminosa.
 *   40111 webbed nest        — nido de araña: raíces oscuras, telaraña pálida, sacos y huevos.
 *   40112 great beast den    — roca enorme con musgo, boca de cueva, zarpazos y huesos.
 *   40113 pasture arch       — arco de entrada rústico con viga arqueada, sol tallado, campana
 *                              dorada y enredadera florida.
 *
 * Arte original por código, paleta cerrada de 48 colores, contorno exterior en tinta.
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

function vol(capa, rampa, opciones = {}) {
    capa.volumen(rampa, {
        radio: opciones.radio || 5,
        dither: opciones.dither === undefined ? 0.32 : opciones.dither,
        sesgo: opciones.sesgo || 0
    });
    return capa;
}

/** Trazo de discos con anchura variable a lo largo de una curva de Bézier. */
function trazo(capa, puntos, r0, r1, color = 'crema', pasos = 20) {
    const b = bezier(puntos, pasos);
    for (let i = 0; i < b.length; i++) {
        const t = i / (b.length - 1);
        const rr = typeof r0 === 'function' ? r0(t) : r0 + (r1 - r0) * t;
        capa.disco(b[i][0], b[i][1], rr, color);
    }
    return b;
}

/** Trazo con volumen y contorno. */
function trazoVol(destino, puntos, r0, r1, rampa, opciones = {}) {
    const c = nuevo();
    trazo(c, puntos, r0, r1, 'crema', opciones.pasos || 22);
    vol(c, rampa, { radio: opciones.radio || 3.2, dither: opciones.dither === undefined ? 0.28 : opciones.dither, sesgo: opciones.sesgo || 0 });
    pegarConCerco(destino, c, opciones.cerco === undefined ? 'tinta' : opciones.cerco);
    return c;
}

/** Mata de hierba decorativa. */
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

/** Hoja pequeña elíptica. */
function hojita(capa, x, y, ang, largo, ancho, colores) {
    const rad = (ang * Math.PI) / 180;
    const dx = (Math.cos(rad) * largo) / 2;
    const dy = (Math.sin(rad) * largo) / 2;
    capa.trazo([[x - dx, y - dy], [x + dx, y + dy]], colores[0], ancho);
    capa.trazo([[x - dx * 0.7 + 0.8, y - dy * 0.7 + 0.9], [x + dx * 0.8 + 0.8, y + dy * 0.8 + 0.9]], colores[1], Math.max(1, ancho - 1));
    if (colores[2]) {
        capa.px(Math.round(x - dx * 0.45 - 0.5), Math.round(y - dy * 0.45 - 0.5), colores[2]);
    }
    capa.linea(x - dx * 0.85, y - dy * 0.85, x + dx * 0.85, y + dy * 0.85, colores[1], 1);
}

/** Flor redonda de pétalos. */
function florRedonda(capa, cx, cy, tipo, radio = 4.2) {
    const paletas = {
        rosa: { petalo: 'rosa', sombra: 'rojo1', luz: 'crema', centro: 'oro3', borde: 'rojo0' },
        roja: { petalo: 'rojo1', sombra: 'rojo0', luz: 'rosa', centro: 'crema', borde: 'rojo0' },
        blanca: { petalo: 'crema', sombra: 'piedra3', luz: 'crema', centro: 'oro2', borde: 'piedra1' },
        amarilla: { petalo: 'oro2', sombra: 'oro1', luz: 'oro3', centro: 'oro0', borde: 'oro0' }
    };
    const p = paletas[tipo] || paletas.rosa;
    const petalos = [];
    for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.35;
        petalos.push({ a, x: cx + Math.cos(a) * radio * 0.78, y: cy + Math.sin(a) * radio * 0.78 });
    }
    petalos.sort((a, b) => (Math.cos(a.a - 0.8) + Math.sin(a.a - 0.8)) - (Math.cos(b.a - 0.8) + Math.sin(b.a - 0.8)));
    for (const q of petalos) {
        capa.disco(q.x, q.y, radio * 0.62 + 0.8, p.borde);
    }
    for (const q of petalos) {
        const luz = -(Math.cos(q.a - 0.8) + Math.sin(q.a - 0.8));
        capa.disco(q.x, q.y, radio * 0.6, p.petalo);
        capa.disco(q.x + radio * 0.22, q.y + radio * 0.24, radio * 0.42, luz < 0.35 ? p.sombra : p.petalo);
        capa.disco(q.x, q.y, radio * 0.36, p.petalo);
        if (luz > 0.4) {
            capa.disco(q.x - 0.6, q.y - 0.7, Math.max(0.8, radio * 0.24), p.luz);
        }
    }
    capa.disco(cx, cy, radio * 0.42 + 0.4, p.borde);
    capa.disco(cx, cy, radio * 0.38, p.centro);
    capa.px(Math.round(cx - 1), Math.round(cy - 1), p.luz === 'crema' ? 'crema' : 'oro3');
}

/** Hueso con nudillos. */
function hueso(arte, x0, y0, x1, y1, grosor) {
    const c = nuevo();
    const dx = x1 - x0, dy = y1 - y0;
    const largo = Math.hypot(dx, dy) || 1;
    const ux = dx / largo, uy = dy / largo;
    const px = -uy, py = ux;
    const r = grosor / 2;
    trazo(c, [[x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2], [x1, y1]], r, r, 'crema', 14);
    for (const [bx, by] of [[x0, y0], [x1, y1]]) {
        c.disco(bx + px * r * 0.8, by + py * r * 0.8, r * 0.84, 'crema');
        c.disco(bx - px * r * 0.8, by - py * r * 0.8, r * 0.84, 'crema');
    }
    vol(c, ['piedra2', 'piedra3', 'piedra3', 'piedra4', 'crema'], { radio: 3, dither: 0.25, sesgo: 0.06 });
    pegarConCerco(arte, c, 'tinta');
}

// ---------------------------------------------------------------------------
// 40108 · CABAÑA DE PAJA
// ---------------------------------------------------------------------------

export function cabana() {
    const arte = nuevo();
    const r = rng(40108);

    // Cimiento de piedra
    const cimiento = nuevo();
    cimiento.rectRedondo(58, 112, 66, 10, 3, 'crema');
    vol(cimiento, ['piedra1', 'piedra2', 'piedra2', 'piedra3', 'piedra4'], { radio: 4, dither: 0.35, sesgo: 0.04 });
    for (let x = 62; x < 122; x += 7) {
        cimiento.rect(x, 114, 1, 7, 'piedra1');
        cimiento.px(x + 2, 113, 'piedra4');
    }
    cimiento.rect(58, 121, 66, 1, 'piedra0');
    pegarConCerco(arte, cimiento, 'tinta');

    // Pared de barro y cañas
    const pared = nuevo();
    pared.rectRedondo(68, 84, 52, 30, 2, 'crema');
    vol(pared, ['arena0', 'arena1', 'arena1', 'arena2', 'arena3'], { radio: 7, dither: 0.35, sesgo: 0.03 });
    // cañas horizontales
    for (let y = 90; y < 112; y += 5) {
        for (let x = 70; x < 118; x++) {
            if (pared.hay(x, y)) {
                pared.px(x, y, (x + y) % 4 === 0 ? 'arena1' : 'arena2');
                if (pared.hay(x, y - 1) && x % 3 === 0) pared.px(x, y - 1, 'arena3');
            }
        }
    }
    // sombra bajo el techo
    for (let y = 86; y <= 90; y++) {
        for (let x = 68; x <= 120; x++) {
            if (pared.hay(x, y) && !pared.hay(x, y - 1) === false) { /* noop */ }
        }
    }
    pegarConCerco(arte, pared, 'tinta');

    // Marco de madera: postes y viga
    const postes = [
        [67, 82, 7, 33], [91, 82, 6, 33], [114, 82, 7, 33]
    ];
    for (const [x, y, w, h] of postes) {
        const p = nuevo();
        p.rectRedondo(x, y, w, h, 2.4, 'crema');
        vol(p, ['tierra0', 'tierra1', 'tierra1', 'tierra2', 'arena1'], { radio: 3.2, dither: 0.28, sesgo: 0.05 });
        for (let yy = y + 4; yy < y + h - 3; yy += 6) {
            p.px(x + 2, yy, 'tierra0');
            p.px(x + 2, yy + 1, 'arena1');
        }
        pegarConCerco(arte, p, 'tinta');
    }
    const viga = nuevo();
    viga.rectRedondo(62, 80, 64, 8, 2.6, 'crema');
    vol(viga, ['tierra0', 'tierra1', 'tierra1', 'tierra2', 'arena1'], { radio: 3.6, dither: 0.28, sesgo: 0.05 });
    for (let x = 66; x < 122; x += 8) {
        viga.px(x, 82, 'tierra0');
        viga.px(x + 3, 81, 'arena2');
        viga.px(x + 5, 85, 'tierra0');
    }
    pegarConCerco(arte, viga, 'tinta');

    // Ventana redonda a la izquierda (con luz cálida)
    const ventana = nuevo();
    ventana.disco(79, 96, 6.6, 'crema');
    vol(ventana, ['tierra0', 'tierra1', 'tierra2', 'arena1', 'arena2'], { radio: 3, dither: 0.25 });
    ventana.disco(79, 96, 4.8, 'crema');
    vol(ventana, ['tierra1', 'rojo1', 'oro1', 'oro2', 'oro3'], { radio: 3, dither: 0.25, sesgo: 0.06 });
    for (const [dx, dy] of [[0, 0], [-4, 0], [4, 0], [0, -4], [0, 4]]) {
        ventana.px(79 + dx, 96 + dy, 'tierra1');
    }
    ventana.linea(75, 96, 83, 96, 'tierra1', 1);
    ventana.linea(79, 92, 79, 100, 'tierra1', 1);
    ventana.px(77, 94, 'crema');
    pegarConCerco(arte, ventana, 'tinta');

    // Puerta redonda con cortina roja y luz interior
    const marco = nuevo();
    marco.rect(85, 92, 22, 23, 'crema');
    marco.disco(96, 92, 11, 'crema');
    vol(marco, ['tierra0', 'tierra1', 'tierra2', 'tierra2', 'arena1'], { radio: 4.4, dither: 0.28, sesgo: 0.05 });
    pegarConCerco(arte, marco, 'tinta');
    const hueco = nuevo();
    hueco.rect(89, 94, 14, 21, 'crema');
    hueco.disco(96, 94, 7, 'crema');
    vol(hueco, ['tinta', 'tinta', 'tierra0', 'tierra0', 'tierra1'], { radio: 5, dither: 0.3 });
    // resplandor interior abajo
    for (let y = 107; y <= 113; y++) {
        for (let x = 91; x <= 101; x++) {
            if (hueco.hay(x, y) && ((x + y) % 3 !== 0 || y >= 110)) {
                hueco.px(x, y, y >= 111 ? 'oro1' : 'rojo0');
            }
        }
    }
    hueco.px(96, 111, 'oro2');
    hueco.px(95, 112, 'oro2');
    hueco.px(97, 112, 'oro1');
    pegarConCerco(arte, hueco, 'tinta');
    // Cortina roja recogida a la derecha con cordón dorado
    const cortina = nuevo();
    cortina.poligono([[97, 88], [103, 91], [104, 100], [102, 106], [103, 114], [99, 114], [98, 106], [96, 99], [95, 92]], 'crema');
    vol(cortina, ['rojo0', 'rojo0', 'rojo1', 'rojo1', 'rojo2'], { radio: 3.6, dither: 0.28, sesgo: 0.05 });
    for (let k = 0; k < 4; k++) {
        cortina.px(99 + k, 96 + k * 2, 'rojo0');
        cortina.px(100 + (k % 2), 92 + k * 2, 'rojo2');
    }
    cortina.linea(97, 102, 104, 100, 'oro2', 2);
    cortina.linea(98, 101, 103, 100, 'oro3', 1);
    pegarConCerco(arte, cortina, 'tinta');
    // Escalón de entrada
    const umbral = nuevo();
    umbral.rectRedondo(86, 113, 20, 6, 2.2, 'crema');
    vol(umbral, ['piedra1', 'piedra2', 'piedra3', 'piedra3', 'piedra4'], { radio: 3, dither: 0.28, sesgo: 0.05 });
    umbral.rect(86, 113, 18, 1, 'piedra4');
    pegarConCerco(arte, umbral, 'tinta');

    // Farolillo colgante
    const farol = nuevo();
    farol.linea(110, 86, 110, 90, 'tierra1', 1);
    farol.elipse(110, 95, 4.6, 5.4, 'crema');
    vol(farol, ['rojo0', 'oro1', 'oro2', 'oro2', 'oro3'], { radio: 3.4, dither: 0.22, sesgo: 0.08 });
    farol.rect(107, 89, 7, 2, 'rojo1');
    farol.rect(107, 100, 7, 2, 'rojo0');
    farol.px(107, 89, 'rojo2');
    farol.rect(110, 102, 1, 3, 'rojo1');
    farol.px(109, 94, 'crema');
    farol.px(110, 94, 'crema');
    farol.px(108, 95, 'crema');
    pegarConCerco(arte, farol, 'tinta');
    for (const [x, y, c] of [[115, 93, 'oro3'], [116, 96, 'oro2'], [104, 91, 'oro2'], [103, 99, 'oro3']]) {
        arte.px(x, y, c);
    }

    // Techo de paja por capas (gran plano superior inclinado hacia delante)
    const techo = nuevo();
    techo.poligono([[64, 28], [103, 28], [113, 54], [118, 77], [107, 84], [96, 87], [78, 86], [58, 82], [46, 77], [54, 50]], 'crema');
    techo.disco(56, 78, 8, 'crema');
    techo.disco(115, 75, 6.0, 'crema');
    techo.disco(70, 34, 8, 'crema');
    techo.disco(100, 34, 8, 'crema');
    vol(techo, ['tierra1', 'oro1', 'arena1', 'arena2', 'arena3'], { radio: 12, dither: 0.38, sesgo: 0.02 });
    // hileras de paja (arcos escalonados)
    for (const [y0, curva, colOsc, colLuz] of [[40, 5, 'tierra1', 'arena3'], [51, 7, 'oro1', 'arena2'], [62, 8, 'tierra1', 'arena3'], [73, 8, 'oro1', 'arena2']]) {
        for (let x = 44; x <= 121; x++) {
            const y = Math.round(y0 + Math.sin(((x - 44) / 77) * Math.PI) * curva + ((x * 7 + y0) % 5 === 0 ? 1 : 0));
            if (techo.hay(x, y)) {
                techo.px(x, y, colOsc);
                if (techo.hay(x, y - 1) && (x + y0) % 3 !== 0) {
                    techo.px(x, y - 1, colLuz);
                }
            }
        }
    }
    // briznas verticales
    for (let i = 0; i < 46; i++) {
        const x = 50 + Math.floor(r() * 68), y = 34 + Math.floor(r() * 46);
        if (techo.hay(x, y) && techo.hay(x, y + 2)) {
            const luz = (96 - x) + (66 - y) > 0;
            techo.px(x, y, luz ? 'arena3' : 'oro1');
            techo.px(x, y + 1, luz ? 'arena2' : 'tierra2');
        }
    }
    // alero inferior irregular (flecos de paja)
    for (let x = 48; x <= 117; x += 3) {
        let yb = 88;
        while (yb > 60 && !techo.hay(x, yb)) {
            yb--;
        }
        if (yb < 70) {
            continue;
        }
        const largo = 2 + Math.floor(r() * 4);
        for (let k = 1; k <= largo; k++) {
            const col = k === largo ? 'oro1' : k % 2 === 0 ? 'arena2' : 'arena1';
            techo.px(x + (k > 2 ? (x % 2 === 0 ? 1 : -1) : 0), yb + k, col);
        }
    }
    pegarConCerco(arte, techo, 'tinta');

    // Bambú del caballete con ataduras
    const caballete = nuevo();
    trazo(caballete, [[62, 28], [84, 24], [106, 28]], 3.6, 3.6, 'crema', 22);
    vol(caballete, ['hoja1', 'hoja2', 'hoja3', 'arena1', 'arena2'], { radio: 3.2, dither: 0.28, sesgo: 0.06 });
    for (const x of [71, 84, 97]) {
        caballete.rect(x, 21, 2, 11, 'tierra1');
        caballete.px(x, 23, 'arena1');
        caballete.px(x + 1, 26, 'tierra0');
    }
    pegarConCerco(arte, caballete, 'tinta');

    // Banderín rojo en el extremo del caballete
    const asta = new Lienzo(128, 128);
    asta.linea(107, 12, 107, 27, 'tierra1', 2);
    pegarConCerco(arte, asta, 'tinta');
    const banderin = new Lienzo(128, 128);
    banderin.poligono([[108, 12], [120, 15], [113, 19], [119, 24], [108, 24]], 'crema');
    vol(banderin, ['rojo0', 'rojo0', 'rojo1', 'rojo1', 'rojo2'], { radio: 3, dither: 0.25, sesgo: 0.08 });
    banderin.px(111, 17, 'oro3');
    banderin.px(112, 17, 'oro2');
    pegarConCerco(arte, banderin, 'tinta');

    // Hojas verdes asomando en el alero
    const hojas = new Lienzo(128, 128);
    hojita(hojas, 53, 79, 160, 13, 4.4, ['hoja2', 'hoja1', 'hoja4']);
    hojita(hojas, 48, 82, 195, 10, 3.8, ['hoja3', 'hoja2', 'hoja4']);
    hojita(hojas, 114, 71, 25, 11, 4, ['hoja3', 'hoja1', 'hoja4']);
    pegarConCerco(arte, hojas, 'tinta');

    // Hierba y musgo en la base
    const base = new Lienzo(128, 128);
    mataPropia(base, 59, 123, r, 4, 8);
    mataPropia(base, 119, 123, r, 4, 7);
    mataPropia(base, 54, 122, r, 3, 6);
    for (const [x, y, c] of [[62, 119, 'hoja2'], [63, 119, 'hoja3'], [113, 120, 'hoja2'], [114, 121, 'hoja1'], [70, 121, 'hoja2']]) {
        base.px(x, y, c);
    }
    arte.poner(base.contorno('hoja0'));
    arte.poner(base);

    return contornear(arte);
}

// ---------------------------------------------------------------------------
// 40109 · HOGUERA DE LA ALDEA
// ---------------------------------------------------------------------------

/** Forma de lengua de llama (polígono con lengüetas) escalada sobre la base. */
function formaLlama(capa, cx, baseY, alto, ancho, escala, color) {
    const w = (ancho * escala) / 2;
    const a = alto * escala;
    const pts = [
        [cx, baseY],
        [cx - w, baseY - a * 0.2],
        [cx - w * 0.86, baseY - a * 0.42],
        [cx - w * 0.5, baseY - a * 0.56],
        [cx - w * 0.34, baseY - a * 0.76],
        [cx - w * 0.2, baseY - a * 0.64],
        [cx + w * 0.02, baseY - a],
        [cx + w * 0.24, baseY - a * 0.68],
        [cx + w * 0.2, baseY - a * 0.8],
        [cx + w * 0.52, baseY - a * 0.56],
        [cx + w * 0.6, baseY - a * 0.68],
        [cx + w * 0.86, baseY - a * 0.4],
        [cx + w, baseY - a * 0.2]
    ];
    capa.poligono(pts, color);
}

export function hoguera() {
    const arte = nuevo();
    const r = rng(40109);

    // Corro de piedras: las de atrás primero
    const piedras = [];
    const n = 10;
    for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2 + 0.25;
        const x = 95 + Math.cos(ang) * 23;
        const y = 108 + Math.sin(ang) * 11;
        piedras.push({ x, y, frente: Math.sin(ang) });
    }
    piedras.sort((a, b) => a.frente - b.frente);
    // tierra quemada y ceniza dentro del corro
    const ceniza = nuevo();
    ceniza.elipse(95, 108, 19, 8.2, 'crema');
    vol(ceniza, ['tinta', 'tinta', 'tierra0', 'tierra0', 'tierra1'], { radio: 5, dither: 0.35 });
    for (let i = 0; i < 26; i++) {
        const x = Math.round(78 + r() * 36), y = Math.round(101 + r() * 12);
        if (ceniza.hay(x, y)) {
            const p = r();
            ceniza.px(x, y, p > 0.8 ? 'oro2' : p > 0.62 ? 'rojo2' : p > 0.4 ? 'tierra1' : 'tinta');
        }
    }
    arte.poner(ceniza);
    for (const p of piedras) {
        if (p.frente > 0.1) {
            continue;
        }
        const c = nuevo();
        c.elipse(p.x, p.y, 5.3, 4.0, 'crema');
        vol(c, p.x < 96 ? ['gris0', 'gris1', 'gris2', 'gris3', 'gris4'] : ['piedra1', 'piedra2', 'piedra3', 'piedra4', 'crema'], { radio: 3.2, dither: 0.3, sesgo: 0.06 });
        pegarConCerco(arte, c, 'tinta');
    }

    // Troncos cruzados
    const troncos = [
        [[80, 108], [96, 105], [111, 103], 4.2],
        [[82, 102], [97, 107], [112, 111], 4.2],
        [[87, 112], [96, 108], [106, 104], 3.6]
    ];
    for (const [a, b, c2, g] of troncos) {
        const c = nuevo();
        trazo(c, [a, b, c2], g, g, 'crema', 20);
        vol(c, ['tinta', 'tierra0', 'tierra1', 'tierra2', 'arena1'], { radio: 3.6, dither: 0.3, sesgo: 0.05 });
        // vetas y punta quemada
        for (let k = 0; k < 10; k++) {
            const x = Math.round(a[0] + (c2[0] - a[0]) * (k / 10));
            const y = Math.round(a[1] + (c2[1] - a[1]) * (k / 10));
            if (c.hay(x, y)) c.px(x, y, k > 3 && k < 7 ? 'tinta' : 'tierra0');
        }
        pegarConCerco(arte, c, 'tinta');
    }

    // Llamas por capas (de fuera hacia dentro)
    const llama = nuevo();
    formaLlama(llama, 96, 106, 46, 30, 1.0, 'rojo1');
    // lengüeta lateral izquierda y derecha
    llama.poligono([[82, 104], [77, 86], [84, 92], [88, 82], [91, 100]], 'rojo1');
    llama.poligono([[106, 104], [111, 90], [105, 95], [103, 86], [100, 102]], 'rojo1');
    formaLlama(llama, 95, 106, 43, 27, 0.82, 'rojo2');
    llama.poligono([[84, 104], [79, 89], [86, 96], [90, 88], [92, 102]], 'rojo2');
    formaLlama(llama, 95, 106, 38, 23, 0.66, 'oro1');
    formaLlama(llama, 94, 106, 33, 19, 0.54, 'oro2');
    formaLlama(llama, 94, 106, 27, 15, 0.4, 'oro3');
    formaLlama(llama, 93, 105, 18, 10, 0.27, 'crema');
    pegarConCerco(arte, llama, 'tinta');

    // Chispas y ascuas flotantes
    for (const [x, y, c] of [[86, 70, 'oro2'], [108, 66, 'oro3'], [76, 80, 'rojo2'], [116, 78, 'oro2'], [96, 54, 'oro3'], [90, 60, 'oro2'], [102, 58, 'rojo2'], [119, 70, 'oro2'], [74, 92, 'oro2']]) {
        arte.px(x, y, c);
    }

    // Piedras de delante (con reflejo cálido)
    for (const p of piedras) {
        if (p.frente <= 0.1) {
            continue;
        }
        const c = nuevo();
        c.elipse(p.x, p.y, 5.6, 4.3, 'crema');
        vol(c, ['gris0', 'gris1', 'gris2', 'gris3', 'gris4'], { radio: 3.4, dither: 0.3, sesgo: 0.06 });
        // luz de la hoguera en el borde interior
        const bx = Math.round(p.x + (p.x < 95 ? 1.6 : -1.6)), by = Math.round(p.y - 2.4);
        if (c.hay(bx, by)) c.px(bx, by, 'oro2');
        if (c.hay(bx + 1, by + 1)) c.px(bx + 1, by + 1, 'rojo2');
        pegarConCerco(arte, c, 'tinta');
    }
    for (const [x, y, c] of [[80, 117, 'oro2'], [107, 118, 'rojo2'], [99, 120, 'oro2'], [90, 118, 'oro3']]) {
        arte.px(x, y, c);
    }
    return contornear(arte);
}

// ---------------------------------------------------------------------------
// 40110 · SANTUARIO NAGA
// ---------------------------------------------------------------------------

export function santuarioNaga() {
    const arte = nuevo();
    const r = rng(40110);
    const PIEDRA_MAR = ['gris0', 'gris1', 'gris2', 'gris3', 'gris4'];

    // Escalón inferior
    const paso1 = nuevo();
    paso1.rectRedondo(56, 112, 68, 11, 3, 'crema');
    vol(paso1, PIEDRA_MAR, { radio: 5, dither: 0.38, sesgo: 0.03 });
    for (const [x, y, w] of [[64, 114, 7], [84, 115, 9], [102, 113, 6], [114, 116, 5]]) {
        paso1.rect(x, y, w, 1, 'gris1');
        paso1.px(x, y - 1, 'gris4');
    }
    paso1.rect(56, 121, 68, 1, 'gris0');
    pegarConCerco(arte, paso1, 'tinta');

    // Escalón superior
    const paso2 = nuevo();
    paso2.rectRedondo(63, 104, 54, 9, 2.6, 'crema');
    vol(paso2, PIEDRA_MAR, { radio: 4.4, dither: 0.38, sesgo: 0.05 });
    paso2.rect(63, 104, 50, 1, 'gris4');
    paso2.rect(63, 112, 54, 1, 'gris0');
    for (const x of [74, 96, 110]) {
        paso2.rect(x, 105, 1, 7, 'gris1');
    }
    pegarConCerco(arte, paso2, 'tinta');

    // Estela de piedra marina con remate arqueado
    const estela = nuevo();
    estela.poligono([[79, 106], [79, 52], [84, 43], [96, 35], [108, 43], [113, 52], [113, 106]], 'crema');
    estela.disco(86, 48, 7, 'crema');
    estela.disco(106, 48, 7, 'crema');
    vol(estela, PIEDRA_MAR, { radio: 11, dither: 0.4, sesgo: 0.02 });
    // vetas y grietas
    for (const g of [[[84, 58], [86, 64], [84, 70]], [[108, 84], [105, 92], [106, 100]], [[82, 98], [84, 103]]]) {
        for (let k = 0; k < g.length - 1; k++) {
            estela.linea(g[k][0], g[k][1], g[k + 1][0], g[k + 1][1], 'gris0', 1);
            estela.linea(g[k][0] + 1, g[k][1], g[k + 1][0] + 1, g[k + 1][1], 'gris2', 1);
        }
    }
    // marco tallado
    for (const [x, y] of [[82, 105], [82, 60], [86, 47], [96, 39], [106, 47], [110, 60], [110, 105]]) {
        estela.px(x, y, 'gris1');
        estela.px(x + 1, y, 'gris3');
    }
    // Serpiente enrollada en relieve (espiral con cabeza)
    const serp = [];
    for (let k = 0; k <= 150; k++) {
        const u = k / 150;
        const ang = u * Math.PI * 3.9 + 0.4;
        const rr = 1.6 + u * 9.4;
        serp.push([96 + Math.cos(ang) * rr, 72 + Math.sin(ang) * rr * 0.96]);
    }
    for (let k = 0; k < serp.length; k++) {
        const [x, y] = serp[k];
        const xi = Math.round(x), yi = Math.round(y);
        estela.px(xi, yi, 'gris0');
        estela.px(xi + 1, yi, 'gris1');
        estela.px(xi + 1, yi + 1, 'gris4');
        if (k % 16 === 0) {
            estela.px(xi, yi, 'jade1');
            estela.px(xi + 1, yi + 1, 'hoja4');
        }
    }
    // Cabeza de serpiente en la parte alta de la espiral (mira a la izquierda)
    const cabeza = new Lienzo(128, 128);
    cabeza.elipse(87, 59, 5.6, 4.0, 'crema');
    vol(cabeza, ['gris0', 'gris1', 'gris2', 'gris3', 'gris4'], { radio: 2.6, dither: 0.2, sesgo: 0.08 });
    cabeza.px(84, 58, 'jade1');
    cabeza.px(84, 59, 'crema');
    cabeza.px(82, 61, 'gris0');
    estela.poner(cabeza);
    // Olas talladas bajo la espiral
    for (let k = 0; k < 2; k++) {
        const y0 = 87 + k * 5;
        for (let x = 85; x <= 107; x++) {
            const y = y0 + Math.round(1.5 * Math.sin((x + k * 4) * 0.8));
            if (estela.hay(x, y)) {
                estela.px(x, y, 'gris0');
                estela.px(x, y + 1, 'gris4');
            }
        }
    }
    // Glifos luminosos diminutos
    for (const [x, y] of [[78, 48], [78, 52], [114, 60], [114, 64], [80, 90], [112, 88]]) {
        if (estela.hay(x, y)) {
            estela.px(x, y, 'jade1');
            estela.px(x, y + 1, 'hoja4');
        }
    }
    pegarConCerco(arte, estela, 'tinta');

    // Algas y percebes en la estela y escalones
    for (let i = 0; i < 22; i++) {
        const x = Math.round(78 + r() * 38), y = Math.round(92 + r() * 26);
        if (arte.hay(x, y)) {
            const p = r();
            if (p > 0.55) {
                arte.px(x, y, p > 0.8 ? 'jade1' : 'jade0');
            }
        }
    }
    for (const [x, y] of [[66, 108], [70, 116], [100, 108], [108, 117], [80, 118], [118, 112]]) {
        arte.px(x, y, 'crema');
        arte.px(x + 1, y, 'jade1');
        arte.px(x, y + 1, 'jade0');
    }

    // Cuenco con perla luminosa al pie de la estela
    const cuenco = nuevo();
    cuenco.elipse(96, 103.5, 13, 5.8, 'crema');
    cuenco.rectRedondo(84, 100, 24, 7, 2.4, 'crema');
    vol(cuenco, ['gris0', 'gris1', 'gris2', 'gris3', 'gris4'], { radio: 4, dither: 0.32, sesgo: 0.05 });
    cuenco.elipse(96, 100.6, 10, 3.2, 'agua1');
    cuenco.elipse(96, 100.8, 8.6, 2.2, 'agua2');
    pegarConCerco(arte, cuenco, 'tinta');
    // Halo de la perla
    for (let a = 0; a < 360; a += 18) {
        const ang = (a * Math.PI) / 180;
        const x = Math.round(96 + Math.cos(ang) * 8.6), y = Math.round(95 + Math.sin(ang) * 6.6);
        if (arte.hay(x, y)) arte.px(x, y, 'jade1');
    }
    const perla = nuevo();
    perla.disco(96, 94.6, 4.8, 'crema');
    vol(perla, ['agua1', 'agua2', 'agua3', 'agua4', 'crema'], { radio: 4, dither: 0.22, sesgo: 0.1 });
    perla.px(94, 92, 'crema');
    perla.px(95, 92, 'crema');
    perla.px(93, 93, 'crema');
    perla.px(98, 97, 'jade1');
    pegarConCerco(arte, perla, 'tinta');
    for (const [x, y, c] of [[88, 90, 'hoja4'], [105, 91, 'jade1'], [84, 96, 'jade1'], [108, 97, 'agua4'], [96, 85, 'crema']]) {
        arte.px(x, y, c);
    }

    // Arroyos que rebosan del cuenco por el escalón
    for (const [x0, y0, len] of [[89, 108, 9], [102, 108, 11], [96, 109, 6]]) {
        for (let k = 0; k < len; k++) {
            const x = x0 + (k % 3 === 2 ? 1 : 0), y = y0 + k;
            if (arte.hay(x, y)) {
                arte.px(x, y, k % 2 === 0 ? 'agua3' : 'agua4');
            }
        }
    }
    for (const [x, y, c] of [[89, 120, 'crema'], [103, 121, 'crema'], [91, 114, 'agua4']]) {
        arte.px(x, y, c);
    }

    // Coral rosa a la izquierda y ramita a la derecha
    const coral = (puntos, r0, r1) => {
        const c = nuevo();
        trazo(c, puntos, r0, r1, 'crema', 20);
        vol(c, ['rojo0', 'rojo0', 'rojo1', 'rojo1', 'rojo2'], { radio: 3, dither: 0.25, sesgo: 0.06 });
        pegarConCerco(arte, c, 'tinta');
    };
    coral([[68, 113], [66, 103], [69, 94], [68, 88]], 3.2, 2.0);
    coral([[67, 102], [61, 97], [59, 92]], 2.4, 1.6);
    coral([[68, 98], [75, 93], [77, 89]], 2.4, 1.6);
    coral([[118, 115], [119, 107], [117, 100]], 2.6, 1.6);
    coral([[118, 109], [121.5, 104]], 2.0, 1.4);
    for (const [x, y] of [[68, 87], [59, 91], [77, 88], [117, 99], [121, 103]]) {
        arte.px(x, y, 'rosa');
        arte.px(x, y - 1, 'crema');
    }

    // Hierbas marinas
    const algas = nuevo();
    for (const [pts, r0] of [[[[60, 118], [56, 108], [59, 100], [56, 92]], 2.2], [[[62, 117], [64, 108], [61, 101]], 1.8], [[[119, 119], [121, 110], [118, 103]], 2.0], [[[78, 119], [76, 112], [79, 107]], 1.6]]) {
        trazo(algas, pts, r0, 1.2, 'crema', 18);
    }
    vol(algas, ['hoja0', 'hoja0', 'jade0', 'jade1', 'hoja3'], { radio: 2.4, dither: 0.25, sesgo: 0.05 });
    pegarConCerco(arte, algas, 'tinta');

    // Hierba y conchas en la base
    mataPropia(arte, 55, 122, r, 3, 6);
    mataPropia(arte, 122, 122, r, 3, 6);
    for (const [x, y] of [[113, 120], [75, 109]]) {
        arte.px(x, y, 'crema');
        arte.px(x + 1, y, 'rosa');
        arte.px(x, y + 1, 'piedra3');
    }
    return contornear(arte);
}

// ---------------------------------------------------------------------------
// 40111 · NIDO DE TELARAÑA
// ---------------------------------------------------------------------------

export function nidoTelarana() {
    const arte = nuevo();
    const r = rng(40111);

    // Raíces / ramas oscuras que sujetan la telaraña
    const ramas = nuevo();
    const ramasPts = [
        [[64, 119], [58, 104], [60, 84], [70, 66], [76, 58]],
        [[118, 119], [116, 104], [116, 86], [111, 72], [105, 62]],
        [[66, 119], [84, 117], [104, 118], [118, 119]],
        [[96, 118], [100, 108]],
        [[76, 58], [84, 52]],
        [[105, 62], [101, 53]],
        [[80, 96], [68, 90]],
        [[111, 96], [119, 90]]
    ];
    for (const pts of ramasPts) {
        trazo(ramas, pts, 3.4, 2.0, 'crema', 20);
    }
    vol(ramas, ['tinta', 'tinta', 'pelo0', 'tierra0', 'tierra1'], { radio: 3.6, dither: 0.3, sesgo: 0.04 });
    pegarConCerco(arte, ramas, 'tinta');

    // Telaraña: radios y anillos colgantes
    const tela = new Lienzo(128, 128);
    const cx = 94, cy = 84;
    const anclas = [
        [66, 64], [80, 52], [96, 46], [110, 54], [118, 68], [121, 88], [116, 107], [102, 117], [84, 117], [64, 110], [57, 92], [58, 76]
    ];
    const radios = anclas.map(([x, y]) => {
        const pts = [];
        for (let k = 0; k <= 10; k++) {
            const t = k / 10;
            pts.push([cx + (x - cx) * t, cy + (y - cy) * t]);
        }
        return pts;
    });
    for (let i = 0; i < radios.length; i++) {
        for (const [x, y] of radios[i]) {
            const xi = Math.round(x), yi = Math.round(y);
            if ((xi + yi) % 2 === 0) {
                tela.px(xi, yi, i % 3 === 0 ? 'crema' : 'piedra3');
            }
        }
    }
    // anillos concéntricos con caída entre radios
    for (const frac of [0.38, 0.62, 0.82]) {
        for (let i = 0; i < radios.length; i++) {
            const a = radios[i][Math.round(frac * 10)];
            const b = radios[(i + 1) % radios.length][Math.round(frac * 10)];
            const pasos = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
            for (let s = 0; s <= pasos; s++) {
                const t = s / Math.max(1, pasos);
                const x = a[0] + (b[0] - a[0]) * t;
                const y = a[1] + (b[1] - a[1]) * t + Math.sin(Math.PI * t) * (3.2 + frac * 2.4);
                if (Math.round(x) % 2 === 0 || frac < 0.6) {
                    tela.px(Math.round(x), Math.round(y), frac > 0.7 ? 'piedra3' : 'piedra4');
                }
            }
        }
    }
    // hebras sueltas
    for (const [x0, y0, x1, y1] of [[70, 66, 64, 56], [116, 68, 122, 60], [60, 86, 54, 80], [114, 104, 122, 100]]) {
        tela.linea(x0, y0, x1, y1, 'piedra3', 1);
    }
    arte.poner(tela);
    arte.poner(tela.contorno('pelo0'));

    // Cúmulo de sacos oscuros
    const sacos = nuevo();
    sacos.elipse(90, 101, 15, 12.5, 'crema');
    sacos.elipse(107, 99, 13, 11.5, 'crema');
    sacos.elipse(97, 89, 12.5, 10.5, 'crema');
    sacos.elipse(113, 109, 9, 8, 'crema');
    sacos.elipse(79, 110, 9.5, 8.5, 'crema');
    sacos.elipse(99, 110, 12, 8, 'crema');
    vol(sacos, ['tinta', 'tinta', 'pelo0', 'tierra0', 'tierra1'], { radio: 8, dither: 0.36, sesgo: 0.03 });
    // madejas y brillos
    for (let i = 0; i < 10; i++) {
        const x = Math.round(70 + r() * 48), y = Math.round(84 + r() * 34);
        if (sacos.hay(x, y) && sacos.hay(x + 3, y - 2)) {
            sacos.linea(x, y, x + 3, y - 2, i % 3 === 0 ? 'piedra1' : 'pelo0', 1);
        }
    }
    for (const [x, y, c] of [[84, 92, 'piedra1'], [85, 91, 'piedra1'], [102, 86, 'piedra1'], [109, 95, 'tierra1'], [88, 104, 'tierra1'], [112, 104, 'pelo0']]) {
        sacos.px(x, y, c);
    }
    pegarConCerco(arte, sacos, 'tinta');

    // Huevos/sacos pálidos en primer plano
    const huevos = [
        [87, 107, 6.2, 7.6], [99, 109, 6.6, 8.2], [109, 104, 5.2, 6.6]
    ];
    for (const [x, y, rx, ry] of huevos) {
        const c = nuevo();
        c.elipse(x, y, rx, ry, 'crema');
        vol(c, ['piedra2', 'piedra3', 'piedra3', 'piedra4', 'crema'], { radio: 4, dither: 0.3, sesgo: 0.06 });
        // interior amarillento y hebras
        c.elipse(x + 0.4, y + 1.2, rx * 0.45, ry * 0.4, 'oro2');
        c.px(Math.round(x - rx * 0.4), Math.round(y - ry * 0.4), 'crema');
        c.px(Math.round(x - rx * 0.4 + 0.6), Math.round(y - ry * 0.4), 'crema');
        for (const k of [-0.4, 0.25]) {
            c.linea(x - rx, y + k * ry - 1, x + rx, y - k * ry + 2, 'piedra2', 1);
        }
        pegarConCerco(arte, c, 'tinta');
    }

    // Capullos colgantes
    for (const [x, y] of [[72, 70], [110, 72], [62, 86]]) {
        const c = nuevo();
        c.linea(x, y - 9, x, y - 4, 'piedra3', 1);
        c.elipse(x, y, 3.6, 5.0, 'crema');
        vol(c, ['piedra2', 'piedra3', 'piedra3', 'piedra4', 'crema'], { radio: 3, dither: 0.25, sesgo: 0.06 });
        c.linea(x - 2, y - 2, x + 2, y + 1, 'piedra2', 1);
        c.linea(x - 2, y + 1, x + 2, y - 1, 'piedra2', 1);
        pegarConCerco(arte, c, 'tinta');
    }

    // Ojos diminutos en la grieta entre sacos
    for (const [x, y] of [[92, 96], [97, 96]]) {
        arte.px(x, y, 'oro2');
        arte.px(x, y + 1, 'rojo2');
    }

    // Hebras claras envolviendo los sacos
    const hebras = new Lienzo(128, 128);
    for (const [x0, y0, x1, y1] of [[72, 96, 96, 86], [98, 84, 120, 100], [84, 114, 110, 96], [76, 102, 104, 112], [100, 90, 116, 108]]) {
        hebras.linea(x0, y0, x1, y1, 'piedra3', 1);
        hebras.linea(x0 + 1, y0, x1 + 1, y1, 'piedra4', 1);
    }
    for (const [x, y] of [[88, 94], [106, 96], [96, 102], [82, 106], [112, 104]]) {
        hebras.px(x, y, 'crema');
        hebras.px(x + 1, y + 1, 'piedra3');
    }
    arte.poner(hebras);

    // Hierba oscura y hongos en la base
    const base = new Lienzo(128, 128);
    mataPropia(base, 62, 122, r, 3, 6);
    mataPropia(base, 120, 122, r, 4, 7);
    base.px(78, 121, 'hoja2'); base.px(79, 120, 'hoja3'); base.px(106, 121, 'hoja1');
    arte.poner(base);
    return contornear(arte);
}

// ---------------------------------------------------------------------------
// 40112 · GUARIDA DE LA GRAN BESTIA
// ---------------------------------------------------------------------------

export function guaridaBestia() {
    const arte = nuevo();
    const r = rng(40112);

    // Masa rocosa
    const roca = nuevo();
    roca.elipse(92, 72, 32, 27, 'crema');
    roca.elipse(70, 88, 17, 19, 'crema');
    roca.elipse(109, 90, 14, 17, 'crema');
    roca.elipse(91, 104, 30, 16, 'crema');
    roca.elipse(76, 104, 15, 13, 'crema');
    roca.elipse(108, 104, 15, 13, 'crema');
    vol(roca, ['gris0', 'gris1', 'gris2', 'gris3', 'gris4'], { radio: 15, dither: 0.5, sesgo: 0.02 });
    // aristas iluminadas y grietas
    for (const pts of [[[68, 76], [78, 60], [92, 48], [106, 48], [118, 60]], [[70, 88], [74, 98], [70, 104]], [[108, 52], [116, 68], [116, 84]]]) {
        for (let k = 0; k < pts.length - 1; k++) {
            roca.linea(pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], 'gris4', 2);
            if (k > 0) roca.linea(pts[k][0] + 2, pts[k][1] + 2, pts[k + 1][0] + 2, pts[k + 1][1] + 2, 'gris3', 1);
        }
    }
    for (const g of [[[86, 50], [84, 58], [88, 64], [86, 72]], [[104, 46], [106, 54], [102, 60]], [[60, 86], [64, 92], [62, 100]], [[115, 78], [118, 86], [116, 94]]]) {
        for (let k = 0; k < g.length - 1; k++) {
            roca.linea(g[k][0], g[k][1], g[k + 1][0], g[k + 1][1], 'gris0', 1);
            roca.linea(g[k][0] + 1, g[k][1], g[k + 1][0] + 1, g[k + 1][1], 'gris2', 1);
        }
    }
    // motas y musgo ralo
    for (let i = 0; i < 30; i++) {
        const x = Math.round(58 + r() * 64), y = Math.round(52 + r() * 60);
        if (roca.hay(x, y)) {
            roca.px(x, y, r() > 0.5 ? 'gris3' : 'gris1');
        }
    }
    pegarConCerco(arte, roca, 'tinta');

    // Musgo espeso en la coronilla y los hombros
    const musgo = nuevo();
    const manchas = [
        [84, 51, 15, 5.5], [102, 56, 9, 4.2], [68, 76, 6.5, 8], [117, 78, 5.5, 7],
        [64, 104, 6, 5], [114, 107, 4.6, 4.0], [90, 44, 8, 3]
    ];
    for (const [x, y, rx, ry] of manchas) {
        musgo.elipse(x, y, rx, ry, 'hoja1');
        musgo.elipse(x - 0.8, y - 0.9, rx * 0.84, ry * 0.8, 'hoja2');
        musgo.elipse(x - 1.4, y - 1.5, rx * 0.52, ry * 0.46, 'hoja3');
        for (let k = 0; k < 6; k++) {
            const px = Math.round(x + (r() - 0.5) * rx * 1.7), py = Math.round(y + (r() - 0.5) * ry * 1.6);
            if (musgo.hay(px, py)) {
                musgo.px(px, py, r() > 0.45 ? 'hoja4' : 'hoja1');
            }
        }
    }
    // el musgo solo cubre la roca
    for (let y = 0; y < 128; y++) {
        for (let x = 0; x < 128; x++) {
            if (musgo.hay(x, y) && !roca.hay(x, y)) {
                musgo.borrar(x, y);
            }
        }
    }
    arte.poner(musgo);

    // Boca de la cueva: labio de roca, interior oscuro, estalactitas y ojos
    const labio = nuevo();
    labio.rect(80, 94, 32, 28, 'crema');
    labio.disco(96, 96, 16, 'crema');
    vol(labio, ['gris0', 'gris1', 'gris2', 'gris3', 'gris4'], { radio: 5.5, dither: 0.3, sesgo: 0.05 });
    pegarConCerco(arte, labio, 'tinta');
    const boca = nuevo();
    boca.rect(84, 98, 24, 24, 'crema');
    boca.disco(96, 99, 12, 'crema');
    vol(boca, ['tinta', 'tinta', 'tinta', 'pelo0', 'tierra0'], { radio: 9, dither: 0.25, sesgo: -0.05 });
    pegarConCerco(arte, boca, 'tinta');
    // estalactitas en el borde superior
    for (const [x, y, l] of [[88, 97, 5], [92, 95, 7], [97, 95, 6], [101, 97, 5], [86, 100, 3]]) {
        const c = nuevo();
        c.poligono([[x - 2.2, y], [x + 2.2, y], [x, y + l]], 'crema');
        vol(c, ['gris0', 'gris1', 'gris2', 'gris3', 'gris4'], { radio: 2.4, dither: 0.25, sesgo: 0.06 });
        pegarConCerco(arte, c, 'tinta');
    }
    // ojos que acechan en la oscuridad
    for (const [x, y] of [[92, 107], [100, 107]]) {
        arte.px(x, y, 'oro2');
        arte.px(x + 1, y, 'oro2');
        arte.px(x, y + 1, 'rojo2');
        arte.px(x + 1, y + 1, 'rojo2');
    }
    arte.px(92, 107, 'oro3');
    arte.px(100, 107, 'oro3');

    // Zarpazos en la roca
    for (const [x0, y0, dx, dy] of [[64, 84, 9, -9], [68, 88, 9, -9], [72, 92, 9, -9], [110, 82, 8, -8], [114, 86, 8, -8]]) {
        for (let k = 0; k <= 9; k++) {
            const x = Math.round(x0 + (dx * k) / 9), y = Math.round(y0 + (dy * k) / 9);
            if (roca.hay(x, y) && !musgo.hay(x, y)) {
                arte.px(x, y, 'gris0');
                if (arte.hay(x + 1, y)) arte.px(x + 1, y, 'gris4');
            }
        }
    }

    // Musgo colgante y enredadera en el lado izquierdo
    const enredadera = nuevo();
    for (const [pts, r0] of [[[[64, 66], [62, 76], [66, 88], [64, 98]], 2.2], [[[72, 60], [70, 68], [74, 76]], 1.9]]) {
        trazo(enredadera, pts, r0, 1.4, 'crema', 18);
    }
    vol(enredadera, ['hoja0', 'hoja1', 'hoja2', 'hoja3', 'hoja4'], { radio: 2.6, dither: 0.3, sesgo: 0.05 });
    pegarConCerco(arte, enredadera, 'tinta');
    for (const [x, y, a] of [[62, 74, 160], [66, 86, 20], [63, 94, 190], [72, 68, 130], [74, 78, 30]]) {
        const h = new Lienzo(128, 128);
        hojita(h, x, y, a, 7, 3.2, ['hoja3', 'hoja1', 'hoja4']);
        pegarConCerco(arte, h, 'hoja0');
    }

    // Huesos y calavera con cuernos junto a la entrada
    const huesos = new Lienzo(128, 128);
    hueso(huesos, 74, 118, 88, 112, 4.0);
    hueso(huesos, 78, 109, 86, 120, 3.6);
    hueso(huesos, 64, 112, 72, 117, 3.0);
    arte.poner(huesos);
    // calavera de gran bestia (a la derecha)
    const craneo = nuevo();
    craneo.elipse(115, 109, 6.8, 5.4, 'crema');
    craneo.rectRedondo(112, 111, 6, 6, 1.6, 'crema');
    vol(craneo, ['piedra2', 'piedra3', 'piedra3', 'piedra4', 'crema'], { radio: 3.6, dither: 0.28, sesgo: 0.06 });
    craneo.px(112, 108, 'tinta');
    craneo.px(113, 108, 'tinta');
    craneo.px(117, 108, 'tinta');
    craneo.px(118, 108, 'tinta');
    craneo.px(115, 113, 'tinta');
    craneo.px(115, 115, 'tinta');
    craneo.px(113, 115, 'piedra3');
    craneo.px(117, 115, 'piedra3');
    pegarConCerco(arte, craneo, 'tinta');
    // cuernos de la calavera
    const cuernos = new Lienzo(128, 128);
    trazo(cuernos, [[111, 104], [107, 100], [104, 95]], 2.6, 1.4, 'crema', 12);
    trazo(cuernos, [[119, 104], [122, 100], [122.5, 95.5]], 2.6, 1.4, 'crema', 12);
    vol(cuernos, ['tierra1', 'arena1', 'piedra4', 'crema', 'crema'], { radio: 2.6, dither: 0.2 });
    pegarConCerco(arte, cuernos, 'tinta');

    // vegetación en la base
    const base = new Lienzo(128, 128);
    mataPropia(base, 56, 122, r, 4, 8);
    mataPropia(base, 71, 122, r, 4, 7);
    mataPropia(base, 117, 122, r, 4, 8);
    mataPropia(base, 88, 121, r, 3, 5);
    base.px(60, 118, 'hoja2'); base.px(61, 118, 'hoja3'); base.px(121, 116, 'hoja2');
    arte.poner(base.contorno('hoja0'));
    arte.poner(base);
    // florecillas
    for (const [x, y, c] of [[54, 112, 'rosa'], [121, 112, 'oro2'], [68, 116, 'crema']]) {
        arte.px(x, y, c);
        arte.px(x + 1, y, c);
    }
    return contornear(arte);
}

// ---------------------------------------------------------------------------
// 40113 · ARCO DEL PRADO
// ---------------------------------------------------------------------------

export function arcoPrado() {
    const arte = nuevo();
    const r = rng(40113);
    const MADERA = ['tierra0', 'tierra1', 'tierra2', 'arena1', 'arena2'];
    const CXA = 90;

    // Postes
    for (const [px, ancho] of [[65, 9], [105, 9]]) {
        const p = nuevo();
        p.rectRedondo(px, 62, ancho, 60, 3.2, 'crema');
        p.disco(px + ancho / 2, 64, ancho / 2 + 0.4, 'crema');
        vol(p, MADERA, { radio: 4.4, dither: 0.32, sesgo: 0.05 });
        for (let yy = 68; yy < 118; yy += 7) {
            p.px(px + 2, yy, 'tierra0');
            p.px(px + 3, yy + 1, 'arena1');
            p.px(px + 6, yy + 3, 'tierra1');
        }
        for (const yb of [66, 70]) {
            for (let x = px - 1; x <= px + ancho; x++) {
                if (p.hay(x, yb)) {
                    p.px(x, yb, (x + yb) % 2 === 0 ? 'arena2' : 'arena1');
                    p.px(x, yb + 1, 'tierra1');
                }
            }
        }
        pegarConCerco(arte, p, 'tinta');
    }

    // Viga arqueada
    const viga = nuevo();
    trazo(viga, [[58, 61], [73, 52], [89, 50], [105, 52], [118, 61]], 5.2, 5.2, 'crema', 30);
    vol(viga, MADERA, { radio: 5.4, dither: 0.32, sesgo: 0.04 });
    for (let k = 0; k < 3; k++) {
        for (let x = 62; x <= 117; x++) {
            const t = (x - 62) / 55;
            const y = Math.round(59 - Math.sin(t * Math.PI) * 7 + (k - 1) * 3);
            if (viga.hay(x, y) && (x + k) % 5 !== 0) {
                viga.px(x, y, k === 0 ? 'tierra0' : k === 2 ? 'arena2' : 'tierra1');
            }
        }
    }
    pegarConCerco(arte, viga, 'tinta');
    for (const [x, y] of [[58, 61], [117.5, 61]]) {
        const e = nuevo();
        e.disco(x, y, 6.0, 'crema');
        vol(e, MADERA, { radio: 4, dither: 0.3, sesgo: 0.05 });
        e.disco(x - 1, y - 1, 2.4, 'arena2');
        pegarConCerco(arte, e, 'tinta');
    }

    // Tejadillo de paja sobre la viga
    const teja = nuevo();
    teja.poligono([[61, 44], [71, 40], [89, 38], [107, 40], [117, 45], [114, 52], [89, 46], [63, 52]], 'crema');
    vol(teja, ['tierra1', 'oro1', 'arena1', 'arena2', 'arena3'], { radio: 5, dither: 0.35, sesgo: 0.04 });
    for (const yb of [43, 48]) {
        for (let x = 61; x <= 117; x++) {
            const t = (x - 61) / 56;
            const y = Math.round(yb - Math.sin(t * Math.PI) * 6 + ((x * 3 + yb) % 4 === 0 ? 1 : 0));
            if (teja.hay(x, y)) {
                teja.px(x, y, yb === 43 ? 'tierra1' : 'oro1');
                if (teja.hay(x, y - 1) && x % 3 === 0) teja.px(x, y - 1, 'arena3');
            }
        }
    }
    pegarConCerco(arte, teja, 'tinta');
    // Bambú del caballete
    const bambu = nuevo();
    trazo(bambu, [[63, 42], [76, 37], [89, 35], [102, 37], [115, 43]], 2.6, 2.6, 'crema', 26);
    vol(bambu, ['hoja1', 'hoja2', 'hoja3', 'arena1', 'arena2'], { radio: 2.6, dither: 0.25, sesgo: 0.06 });
    for (const x of [73, 89, 105]) {
        bambu.rect(x, 32, 2, 8, 'tierra1');
    }
    pegarConCerco(arte, bambu, 'tinta');

    // Sol tallado en el centro de la viga
    const sol = nuevo();
    for (let a = 0; a < 12; a++) {
        const ang = (a / 12) * Math.PI * 2 + 0.2;
        const r0 = 5.2, r1 = a % 2 === 0 ? 9.0 : 7.2;
        for (let k = Math.ceil(r0); k <= Math.round(r1); k++) {
            sol.px(Math.round(CXA + Math.cos(ang) * k), Math.round(56 + Math.sin(ang) * k * 0.92), a % 3 === 0 ? 'oro3' : 'oro2');
        }
    }
    sol.disco(CXA, 56, 4.6, 'oro1');
    sol.disco(CXA, 56, 3.8, 'oro2');
    sol.disco(CXA - 0.6, 55.4, 2.6, 'oro3');
    sol.px(CXA - 2, 54, 'crema');
    sol.px(CXA - 1, 54, 'crema');
    pegarConCerco(arte, sol, 'tierra0');

    // Campana dorada colgante con lazo rojo
    const cuerda = new Lienzo(128, 128);
    cuerda.linea(CXA, 62, CXA, 69, 'tierra1', 2);
    pegarConCerco(arte, cuerda, 'tinta');
    const campana = nuevo();
    campana.elipse(CXA, 74, 5.2, 5.4, 'crema');
    campana.rect(CXA - 5, 74, 10, 5, 'crema');
    campana.rect(CXA - 7, 79, 14, 2.4, 'crema');
    vol(campana, ['oro0', 'oro1', 'oro2', 'oro2', 'oro3'], { radio: 3.4, dither: 0.25, sesgo: 0.08 });
    campana.px(CXA - 4, 73, 'crema');
    campana.px(CXA - 3, 72, 'crema');
    campana.rect(CXA - 7, 81, 14, 1, 'oro0');
    campana.disco(CXA, 84.6, 1.9, 'tierra1');
    campana.px(CXA - 1, 84, 'arena1');
    pegarConCerco(arte, campana, 'tinta');
    for (const s of [-1, 1]) {
        const c = nuevo();
        c.elipse(CXA + s * 4.6, 68.6, 3.0, 2.2, 'crema');
        vol(c, ['rojo0', 'rojo0', 'rojo1', 'rojo1', 'rojo2'], { radio: 2, dither: 0.2 });
        pegarConCerco(arte, c, 'tinta');
    }
    arte.rect(CXA - 1, 68, 3, 3, 'rojo1');
    arte.px(CXA - 1, 68, 'rojo2');
    arte.px(CXA + 1, 70, 'rojo0');

    // Enredadera con flores por el poste derecho y la viga
    const enredadera = nuevo();
    const curva = bezier([[111, 118], [107, 104], [115, 92], [108, 80], [103, 70], [91, 62], [79, 58]], 40);
    for (let i = 0; i < curva.length; i++) {
        const [x, y] = curva[i];
        enredadera.px(Math.round(x), Math.round(y), i % 3 === 0 ? 'hoja3' : 'hoja2');
        if (i % 7 === 0) enredadera.px(Math.round(x) + 1, Math.round(y) + 1, 'hoja1');
    }
    pegarConCerco(arte, enredadera, 'hoja0');
    const flores = new Lienzo(128, 128);
    const hojas = new Lienzo(128, 128);
    const puntos = [[111, 114, 160], [108, 104, 20], [114, 94, 170], [109, 84, 35], [105, 74, 150], [96, 66, 10], [81, 58, 165], [69, 84, 150], [67, 96, 40], [70, 108, 170], [65, 116, 220]];
    puntos.forEach(([x, y, a], i) => {
        hojita(hojas, x, y, a, 8, 3.6, ['hoja3', 'hoja1', 'hoja4']);
        if (i % 3 === 1) {
            florRedonda(flores, x + (i % 2 === 0 ? 2 : -2), y - 3, i % 2 === 0 ? 'rosa' : 'amarilla', 2.7);
        }
    });
    pegarConCerco(arte, hojas, 'hoja0');
    pegarConCerco(arte, flores, 'hoja0');

    // Hierba, piedrecitas y flores en la base
    const base = new Lienzo(128, 128);
    mataPropia(base, 63, 123, r, 4, 8);
    mataPropia(base, 81, 123, r, 4, 7);
    mataPropia(base, 100, 123, r, 3, 6);
    mataPropia(base, 116, 123, r, 3, 7);
    base.rect(76, 119, 4, 3, 'piedra2');
    base.px(76, 119, 'piedra4');
    base.px(79, 121, 'piedra1');
    arte.poner(base.contorno('hoja0'));
    arte.poner(base);
    for (const [x, y, c] of [[85, 118, 'rosa'], [87, 117, 'oro2'], [60, 116, 'crema'], [119, 118, 'rosa']]) {
        arte.px(x, y, c);
    }
    return contornear(arte);
}

export const ESTRUCTURAS = {
    cabana,
    hoguera,
    santuarioNaga,
    nidoTelarana,
    guaridaBestia,
    arcoPrado
};
