/**
 * LIENZO Y PALETA PARA EL ARTE ORIGINAL DE WUKONG.
 *
 * Todo el dibujo es procedural, pixel a pixel, con bordes duros (alfa 0 o 255) y una paleta
 * cerrada de 48 colores. No se lee ni se copia ninguna imagen: solo se escriben PNG nuevos.
 */

import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const PNG = require('../../editor/lib/png.js');

// ---------------------------------------------------------------------------
// Paleta cerrada (48 colores), cálida y coherente, con luz desde arriba-izquierda
// ---------------------------------------------------------------------------

export const PALETA = {
    tinta: '#1b1210',

    // agua profunda (6)
    agua0: '#0c3554',
    agua1: '#124e70',
    agua2: '#196b8b',
    agua3: '#2589a3',
    agua4: '#4fb4c2',
    agua5: '#9fe2e2',

    // arena, tierra y madera (7)
    arena0: '#a87c4c',
    arena1: '#cfa670',
    arena2: '#e4c58c',
    arena3: '#f6e3b4',
    tierra0: '#5d3c24',
    tierra1: '#7d5330',
    tierra2: '#a06f40',

    // piedra cálida de templo (5)
    piedra0: '#46423c',
    piedra1: '#67625a',
    piedra2: '#8a8478',
    piedra3: '#b0a996',
    piedra4: '#d6cfb8',

    // vegetación (6)
    hoja0: '#144a2e',
    hoja1: '#1f6636',
    hoja2: '#2f8a42',
    hoja3: '#4fb04a',
    hoja4: '#82d05a',
    hoja5: '#b8e87a',

    // rojos y rosas (4)
    rojo0: '#8f1f36',
    rojo1: '#cf3c54',
    rojo2: '#ef604a',
    rosa: '#ff9fb0',

    // oro, ámbar y crema (5)
    oro0: '#8c5a12',
    oro1: '#c0861e',
    oro2: '#efbd3a',
    oro3: '#ffe58a',
    crema: '#fff4d6',

    // pelaje de mono (4)
    pelo0: '#4b2a18',
    pelo1: '#74431f',
    pelo2: '#a15f2e',
    pelo3: '#d08b48',

    // piel (3)
    piel0: '#b57e55',
    piel1: '#e0af7c',
    piel2: '#f8d9ac',

    // jade (2 + verdes de la paleta)
    jade0: '#1f7360',
    jade1: '#45b992',

    // piedra fría de las rocas (5)
    gris0: '#3c444b',
    gris1: '#566269',
    gris2: '#7d8a90',
    gris3: '#aebbb9',
    gris4: '#d5ded8'
};

const RGB = {};
for (const [nombre, hex] of Object.entries(PALETA)) {
    RGB[nombre] = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

export const NOMBRES_PALETA = Object.keys(PALETA);

/** Devuelve [r,g,b] de un nombre de la paleta, de un '#rrggbb' o de un [r,g,b]. */
export function rgbDe(color) {
    if (Array.isArray(color)) {
        return color;
    }
    if (Object.prototype.hasOwnProperty.call(RGB, color)) {
        return RGB[color];
    }
    const m = /^#([0-9a-fA-F]{6})$/.exec(String(color));
    if (m) {
        const n = parseInt(m[1], 16);
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    throw new Error('color desconocida: ' + color);
}

// ---------------------------------------------------------------------------
// Azar determinista
// ---------------------------------------------------------------------------

/** Mulberry32: generador pequeño, rápido y determinista. */
export function rng(seed) {
    let a = (seed >>> 0) || 1;
    const f = () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.entero = (min, max) => min + Math.floor(f() * (max - min + 1));
    f.elegir = (lista) => lista[Math.floor(f() * lista.length)];
    f.rango = (min, max) => min + f() * (max - min);
    return f;
}

/** Ruido de valor periódico en una rejilla de `celdas`x`celdas` (para texturas que enlazan). */
export function ruidoPeriodico(seed, celdas) {
    const r = rng(seed);
    const g = new Float32Array(celdas * celdas);
    for (let i = 0; i < g.length; i++) {
        g[i] = r();
    }
    const suave = (t) => t * t * (3 - 2 * t);
    return (x, y, ancho = 64, alto = 64) => {
        const fx = (((x / ancho) % 1) + 1) % 1 * celdas;
        const fy = (((y / alto) % 1) + 1) % 1 * celdas;
        const x0 = Math.floor(fx) % celdas;
        const y0 = Math.floor(fy) % celdas;
        const x1 = (x0 + 1) % celdas;
        const y1 = (y0 + 1) % celdas;
        const tx = suave(fx - Math.floor(fx));
        const ty = suave(fy - Math.floor(fy));
        const a = g[y0 * celdas + x0];
        const b = g[y0 * celdas + x1];
        const c = g[y1 * celdas + x0];
        const d = g[y1 * celdas + x1];
        return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
    };
}

/** Ruido fractal periódico: suma de octavas de ruidoPeriodico, en [0,1]. */
export function ruidoFractal(seed, celdas, octavas = 3) {
    const capas = [];
    for (let o = 0; o < octavas; o++) {
        capas.push({ f: ruidoPeriodico(seed + o * 1013, Math.max(1, Math.round(celdas * Math.pow(2, o)))), peso: Math.pow(0.5, o) });
    }
    const total = capas.reduce((s, c) => s + c.peso, 0);
    return (x, y, ancho = 64, alto = 64) => {
        let v = 0;
        for (const c of capas) {
            v += c.f(x, y, ancho, alto) * c.peso;
        }
        return v / total;
    };
}

/** Ruido blanco determinista por píxel (para grano fino). */
export function grano(seed) {
    const r = rng(seed);
    const tabla = new Float32Array(64 * 64);
    for (let i = 0; i < tabla.length; i++) {
        tabla[i] = r();
    }
    return (x, y) => tabla[(((y % 64) + 64) % 64) * 64 + (((x % 64) + 64) % 64)];
}

// ---------------------------------------------------------------------------
// Lienzo RGBA con bordes duros
// ---------------------------------------------------------------------------

const dentro = (v, min, max) => v >= min && v <= max;

export class Lienzo {
    constructor(w, h) {
        this.w = w;
        this.h = h;
        this.d = new Uint8Array(w * h * 4);
    }

    /** Pone un píxel opaco. */
    px(x, y, color) {
        x = Math.round(x);
        y = Math.round(y);
        if (!dentro(x, 0, this.w - 1) || !dentro(y, 0, this.h - 1)) {
            return this;
        }
        const [r, g, b] = rgbDe(color);
        const i = (y * this.w + x) * 4;
        this.d[i] = r;
        this.d[i + 1] = g;
        this.d[i + 2] = b;
        this.d[i + 3] = 255;
        return this;
    }

    /** Borra un píxel (lo deja transparente). */
    borrar(x, y) {
        x = Math.round(x);
        y = Math.round(y);
        if (dentro(x, 0, this.w - 1) && dentro(y, 0, this.h - 1)) {
            const i = (y * this.w + x) * 4;
            this.d[i] = 0;
            this.d[i + 1] = 0;
            this.d[i + 2] = 0;
            this.d[i + 3] = 0;
        }
        return this;
    }

    hay(x, y) {
        x = Math.round(x);
        y = Math.round(y);
        return dentro(x, 0, this.w - 1) && dentro(y, 0, this.h - 1) && this.d[(y * this.w + x) * 4 + 3] > 0;
    }

    colorEn(x, y) {
        x = Math.round(x);
        y = Math.round(y);
        if (!dentro(x, 0, this.w - 1) || !dentro(y, 0, this.h - 1)) {
            return null;
        }
        const i = (y * this.w + x) * 4;
        return this.d[i + 3] > 0 ? [this.d[i], this.d[i + 1], this.d[i + 2]] : null;
    }

    rect(x, y, w, h, color) {
        for (let j = Math.round(y); j < Math.round(y + h); j++) {
            for (let i = Math.round(x); i < Math.round(x + w); i++) {
                this.px(i, j, color);
            }
        }
        return this;
    }

    /** Rectángulo de esquinas redondeadas (radio r en píxeles). */
    rectRedondo(x, y, w, h, r, color) {
        for (let j = 0; j < h; j++) {
            for (let i = 0; i < w; i++) {
                const dx = i < r ? r - i : i >= w - r ? i - (w - r - 1) : 0;
                const dy = j < r ? r - j : j >= h - r ? j - (h - r - 1) : 0;
                if (dx * dx + dy * dy <= r * r + r * 0.5) {
                    this.px(x + i, y + j, color);
                }
            }
        }
        return this;
    }

    /** Contorno de un rectángulo redondeado. */
    marcoRedondo(x, y, w, h, r, color) {
        const interior = new Lienzo(w, h);
        interior.rectRedondo(0, 0, w, h, r, color);
        const dentroR = new Lienzo(w, h);
        dentroR.rectRedondo(1, 1, w - 2, h - 2, Math.max(0, r - 1), color);
        for (let j = 0; j < h; j++) {
            for (let i = 0; i < w; i++) {
                if (interior.hay(i, j) && !dentroR.hay(i, j)) {
                    this.px(x + i, y + j, color);
                }
            }
        }
        return this;
    }

    /** Línea de Bresenham con grosor en píxeles (cuadrado). */
    linea(x0, y0, x1, y1, color, grosor = 1) {
        x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
        const dx = Math.abs(x1 - x0);
        const dy = -Math.abs(y1 - y0);
        const sx = x0 < x1 ? 1 : -1;
        const sy = y0 < y1 ? 1 : -1;
        let err = dx + dy;
        const off = Math.floor((grosor - 1) / 2);
        for (;;) {
            for (let j = 0; j < grosor; j++) {
                for (let i = 0; i < grosor; i++) {
                    this.px(x0 - off + i, y0 - off + j, color);
                }
            }
            if (x0 === x1 && y0 === y1) {
                break;
            }
            const e2 = 2 * err;
            if (e2 >= dy) { err += dy; x0 += sx; }
            if (e2 <= dx) { err += dx; y0 += sy; }
        }
        return this;
    }

    /** Polilínea gruesa con pincel redondo (el grosor es el diámetro aproximado). */
    trazo(puntos, color, grosor = 2) {
        const r = Math.max(0.5, (grosor - 1) / 2);
        for (let k = 0; k < puntos.length - 1; k++) {
            const [ax, ay] = puntos[k];
            const [bx, by] = puntos[k + 1];
            const pasos = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 2));
            for (let s = 0; s <= pasos; s++) {
                const x = ax + (bx - ax) * (s / pasos);
                const y = ay + (by - ay) * (s / pasos);
                if (grosor <= 1.2) {
                    this.px(Math.round(x), Math.round(y), color);
                } else {
                    this.disco(x, y, r, color);
                }
            }
        }
        return this;
    }

    /** Disco relleno de radio r centrado en (cx, cy) (coordenadas continuas). */
    disco(cx, cy, r, color) {
        const x0 = Math.floor(cx - r);
        const x1 = Math.ceil(cx + r);
        const y0 = Math.floor(cy - r);
        const y1 = Math.ceil(cy + r);
        for (let y = y0; y <= y1; y++) {
            for (let x = x0; x <= x1; x++) {
                const dx = x - cx;
                const dy = y - cy;
                if (dx * dx + dy * dy <= r * r + 0.25) {
                    this.px(x, y, color);
                }
            }
        }
        return this;
    }

    /** Elipse rellena: centro continuo, radios continuos. */
    elipse(cx, cy, rx, ry, color) {
        if (rx <= 0 || ry <= 0) {
            return this;
        }
        const x0 = Math.floor(cx - rx);
        const x1 = Math.ceil(cx + rx);
        const y0 = Math.floor(cy - ry);
        const y1 = Math.ceil(cy + ry);
        for (let y = y0; y <= y1; y++) {
            for (let x = x0; x <= x1; x++) {
                const dx = (x - cx) / rx;
                const dy = (y - cy) / ry;
                if (dx * dx + dy * dy <= 1.0) {
                    this.px(x, y, color);
                }
            }
        }
        return this;
    }

    /** Elipse con volumen: banda de luz (arriba-izquierda) a sombra (abajo-derecha). */
    elipseVolumen(cx, cy, rx, ry, ramp, opciones = {}) {
        const luz = opciones.luz || [-0.72, -0.72];
        const sesgo = opciones.sesgo || 0;
        const n = ramp.length;
        for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
            for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
                const nx = (x - cx) / rx;
                const ny = (y - cy) / ry;
                const r2 = nx * nx + ny * ny;
                if (r2 > 1.0) {
                    continue;
                }
                // Iluminación difusa + un poco de luz de borde en el lado iluminado.
                const dif = -(nx * luz[0] + ny * luz[1]) * 0.5 + 0.5;
                const borde = (1 - Math.sqrt(r2)) * 0.10;
                const v = Math.max(0, Math.min(1, dif * 0.92 + borde + sesgo * 0.5 + (opciones.brillo || 0)));
                let k = Math.floor(v * n);
                k = Math.max(0, Math.min(n - 1, k));
                this.px(x, y, ramp[k]);
            }
        }
        return this;
    }

    /** Polígono relleno (regla par-impar, muestreo por centros de píxel). */
    poligono(puntos, color) {
        let minY = Infinity;
        let maxY = -Infinity;
        let minX = Infinity;
        let maxX = -Infinity;
        for (const [x, y] of puntos) {
            minX = Math.min(minX, x); maxX = Math.max(maxX, x);
            minY = Math.min(minY, y); maxY = Math.max(maxY, y);
        }
        for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
            const cy = y + 0.5;
            const cortes = [];
            for (let i = 0; i < puntos.length; i++) {
                const [x0, y0] = puntos[i];
                const [x1, y1] = puntos[(i + 1) % puntos.length];
                if ((y0 <= cy && y1 > cy) || (y1 <= cy && y0 > cy)) {
                    cortes.push(x0 + ((cy - y0) / (y1 - y0)) * (x1 - x0));
                }
            }
            cortes.sort((a, b) => a - b);
            for (let k = 0; k + 1 < cortes.length; k += 2) {
                const xa = Math.round(cortes[k]);
                const xb = Math.round(cortes[k + 1]) - 1;
                for (let x = xa; x <= xb; x++) {
                    this.px(x, y, color);
                }
            }
        }
        return this;
    }

    /** Polígono relleno con volumen (degrada según la normal aproximada arriba-izquierda). */
    poligonoVolumen(puntos, ramp, opciones = {}) {
        const luz = opciones.luz || [-0.72, -0.72];
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (const [x, y] of puntos) {
            minX = Math.min(minX, x); maxX = Math.max(maxX, x);
            minY = Math.min(minY, y); maxY = Math.max(maxY, y);
        }
        const cx = (minX + maxX) / 2;
        const cy = (minY + maxY) / 2;
        const rx = Math.max(1, (maxX - minX) / 2);
        const ry = Math.max(1, (maxY - minY) / 2);
        const mascara = new Lienzo(this.w, this.h);
        mascara.poligono(puntos, 'tinta');
        const n = ramp.length;
        for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
            for (let x = Math.floor(minX); x <= Math.ceil(maxX); x++) {
                if (!mascara.hay(x, y)) {
                    continue;
                }
                const nx = Math.max(-1, Math.min(1, (x - cx) / rx));
                const ny = Math.max(-1, Math.min(1, (y - cy) / ry));
                const dif = Math.max(0, -(nx * luz[0] + ny * luz[1]) * 0.5 + 0.5);
                const v = Math.max(0, Math.min(1, dif + (opciones.sesgo || 0)));
                const k = Math.max(0, Math.min(n - 1, Math.floor(v * n)));
                this.px(x, y, ramp[k]);
            }
        }
        return this;
    }

    /** Copia este lienzo sobre `otro` en (dx, dy); lo opaco pisa lo que hubiera. */
    poner(otro, dx = 0, dy = 0, opciones = {}) {
        for (let y = 0; y < otro.h; y++) {
            const ty = dy + y;
            if (ty < 0 || ty >= this.h) {
                continue;
            }
            for (let x = 0; x < otro.w; x++) {
                const tx = dx + x;
                if (tx < 0 || tx >= this.w) {
                    continue;
                }
                const s = (y * otro.w + x) * 4;
                if (otro.d[s + 3] === 0) {
                    continue;
                }
                const d = (ty * this.w + tx) * 4;
                if (opciones.soloVacio && this.d[d + 3] > 0) {
                    continue;
                }
                this.d[d] = otro.d[s];
                this.d[d + 1] = otro.d[s + 1];
                this.d[d + 2] = otro.d[s + 2];
                this.d[d + 3] = 255;
            }
        }
        return this;
    }

    /** Pega `otro` repitiendo en los 9 alrededores (para decoración que enlaza en suelos). */
    ponerEnvuelto(otro, dx, dy, periodo = 64) {
        for (let oy = -periodo; oy <= periodo; oy += periodo) {
            for (let ox = -periodo; ox <= periodo; ox += periodo) {
                this.poner(otro, Math.round(dx + ox), Math.round(dy + oy));
            }
        }
        return this;
    }

    recortar(x, y, w, h) {
        const r = new Lienzo(w, h);
        for (let j = 0; j < h; j++) {
            for (let i = 0; i < w; i++) {
                const sx = x + i;
                const sy = y + j;
                if (!dentro(sx, 0, this.w - 1) || !dentro(sy, 0, this.h - 1)) {
                    continue;
                }
                const s = (sy * this.w + sx) * 4;
                const d = (j * w + i) * 4;
                r.d[d] = this.d[s]; r.d[d + 1] = this.d[s + 1]; r.d[d + 2] = this.d[s + 2]; r.d[d + 3] = this.d[s + 3];
            }
        }
        return r;
    }

    copia() {
        const r = new Lienzo(this.w, this.h);
        r.d.set(this.d);
        return r;
    }

    espejoX() {
        const r = new Lienzo(this.w, this.h);
        for (let y = 0; y < this.h; y++) {
            for (let x = 0; x < this.w; x++) {
                const s = (y * this.w + (this.w - 1 - x)) * 4;
                const d = (y * this.w + x) * 4;
                r.d[d] = this.d[s]; r.d[d + 1] = this.d[s + 1]; r.d[d + 2] = this.d[s + 2]; r.d[d + 3] = this.d[s + 3];
            }
        }
        return r;
    }

    /** Un píxel de borde alrededor de lo opaco (crece la silueta 1 px). */
    contorno(color = 'tinta') {
        const r = this.copia();
        for (let y = 0; y < this.h; y++) {
            for (let x = 0; x < this.w; x++) {
                if (this.hay(x, y)) {
                    continue;
                }
                if (this.hay(x - 1, y) || this.hay(x + 1, y) || this.hay(x, y - 1) || this.hay(x, y + 1)) {
                    r.px(x, y, color);
                }
            }
        }
        return r;
    }

    /** Sustituye un color exacto por otro dentro del lienzo. */
    cambiar(de, a) {
        const A = rgbDe(de);
        const B = rgbDe(a);
        for (let i = 0; i < this.d.length; i += 4) {
            if (this.d[i + 3] > 0 && this.d[i] === A[0] && this.d[i + 1] === A[1] && this.d[i + 2] === A[2]) {
                this.d[i] = B[0]; this.d[i + 1] = B[1]; this.d[i + 2] = B[2];
            }
        }
        return this;
    }

    /** Oscurece o aclara todo lo opaco mezclándolo con un color (factor 0..1). */
    tinte(color, factor) {
        const C = rgbDe(color);
        for (let i = 0; i < this.d.length; i += 4) {
            if (this.d[i + 3] === 0) {
                continue;
            }
            for (let k = 0; k < 3; k++) {
                this.d[i + k] = Math.round(this.d[i + k] * (1 - factor) + C[k] * factor);
            }
        }
        return this;
    }

    caja() {
        let x0 = this.w, y0 = this.h, x1 = -1, y1 = -1;
        for (let y = 0; y < this.h; y++) {
            for (let x = 0; x < this.w; x++) {
                if (this.hay(x, y)) {
                    x0 = Math.min(x0, x); y0 = Math.min(y0, y);
                    x1 = Math.max(x1, x); y1 = Math.max(y1, y);
                }
            }
        }
        return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
    }

    /** Colores distintos usados (para comprobar que la paleta está cerrada). */
    colores() {
        const s = new Set();
        for (let i = 0; i < this.d.length; i += 4) {
            if (this.d[i + 3] > 0) {
                s.add('#' + [this.d[i], this.d[i + 1], this.d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join(''));
            }
        }
        return s;
    }

    /**
     * Sombrea como volumen lo que ya esté dibujado en el lienzo (cualquier color opaco sirve de
     * máscara). Marcha hacia la luz y hacia la sombra desde cada píxel: los bordes que miran a la
     * luz toman el tono claro de la rampa, los que miran abajo-derecha el oscuro, y el interior
     * el intermedio, con un poco de trama ordenada para que las transiciones no sean escalones.
     */
    volumen(rampa, opciones = {}) {
        const luz = opciones.luz || [-0.7071, -0.7071];
        const radio = opciones.radio || 5;
        const sesgo = opciones.sesgo || 0;
        const dither = opciones.dither === undefined ? 0.4 : opciones.dither;
        const w = this.w;
        const h = this.h;
        const mascara = new Uint8Array(w * h);
        for (let i = 0; i < w * h; i++) {
            mascara[i] = this.d[i * 4 + 3] ? 1 : 0;
        }
        const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
        const n = rampa.length;
        const paso = (x, y, dx, dy) => {
            for (let s = 1; s <= radio; s++) {
                const px = Math.round(x + dx * s);
                const py = Math.round(y + dy * s);
                if (px < 0 || py < 0 || px >= w || py >= h || !mascara[py * w + px]) {
                    return s - 1;
                }
            }
            return radio;
        };
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                if (!mascara[y * w + x]) {
                    continue;
                }
                const dl = paso(x, y, luz[0], luz[1]);
                const ds = paso(x, y, -luz[0], -luz[1]);
                const v = Math.max(0, Math.min(1, 0.5 + 0.5 * (ds - dl) / radio + sesgo));
                const v2 = v * n;
                const umbral = (bayer[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
                let k = Math.floor(v2 + dither * (umbral - 0.5));
                k = Math.max(0, Math.min(n - 1, k));
                const [r, g, b] = rgbDe(rampa[k]);
                const i = (y * w + x) * 4;
                this.d[i] = r; this.d[i + 1] = g; this.d[i + 2] = b;
            }
        }
        return this;
    }

    /** Deja solo lo que cae dentro de un polígono (recorta el resto). */
    recortarPoligono(puntos) {
        const m = new Lienzo(this.w, this.h);
        m.poligono(puntos, 'tinta');
        for (let y = 0; y < this.h; y++) {
            for (let x = 0; x < this.w; x++) {
                if (!m.hay(x, y)) {
                    this.borrar(x, y);
                }
            }
        }
        return this;
    }

    /** Borra lo que cae dentro de un polígono. */
    borrarPoligono(puntos) {
        const m = new Lienzo(this.w, this.h);
        m.poligono(puntos, 'tinta');
        for (let y = 0; y < this.h; y++) {
            for (let x = 0; x < this.w; x++) {
                if (m.hay(x, y)) {
                    this.borrar(x, y);
                }
            }
        }
        return this;
    }

    /** Vuelca el lienzo en un PNG RGBA. */
    guardar(ruta) {
        fs.mkdirSync(path.dirname(ruta), { recursive: true });
        fs.writeFileSync(ruta, PNG.encode(this.w, this.h, Buffer.from(this.d.buffer, this.d.byteOffset, this.d.byteLength)));
        return this;
    }

    /** Aumenta al vecino más cercano (para vistas previas). */
    ampliar(zoom) {
        const r = new Lienzo(this.w * zoom, this.h * zoom);
        for (let y = 0; y < this.h; y++) {
            for (let x = 0; x < this.w; x++) {
                const s = (y * this.w + x) * 4;
                if (this.d[s + 3] === 0) {
                    continue;
                }
                for (let j = 0; j < zoom; j++) {
                    for (let i = 0; i < zoom; i++) {
                        const d = ((y * zoom + j) * r.w + (x * zoom + i)) * 4;
                        r.d[d] = this.d[s]; r.d[d + 1] = this.d[s + 1]; r.d[d + 2] = this.d[s + 2]; r.d[d + 3] = 255;
                    }
                }
            }
        }
        return r;
    }

    /** Fondo de tablero de ajedrez (vista previa). */
    static tablero(w, h, a = 'piedra3', b = 'piedra4', lado = 8) {
        const l = new Lienzo(w, h);
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                l.px(x, y, (Math.floor(x / lado) + Math.floor(y / lado)) % 2 === 0 ? a : b);
            }
        }
        return l;
    }
}

// ---------------------------------------------------------------------------
// Curvas y formas auxiliares
// ---------------------------------------------------------------------------

/** Puntos de una curva de Bézier (lineal, cuadrática o cúbica) muestreada en `pasos`. */
export function bezier(puntos, pasos = 24) {
    const salida = [];
    const n = puntos.length - 1;
    for (let s = 0; s <= pasos; s++) {
        const t = s / pasos;
        let x = 0, y = 0;
        for (let i = 0; i <= n; i++) {
            const c = binomial(n, i) * Math.pow(t, i) * Math.pow(1 - t, n - i);
            x += puntos[i][0] * c;
            y += puntos[i][1] * c;
        }
        salida.push([x, y]);
    }
    return salida;
}

function binomial(n, k) {
    let r = 1;
    for (let i = 1; i <= k; i++) {
        r = r * (n - i + 1) / i;
    }
    return r;
}

/** Puntos a lo largo de una polilínea, a distancia aproximada `paso`. */
export function muestrear(polilinea, paso) {
    const salida = [polilinea[0]];
    let acum = 0;
    for (let k = 0; k < polilinea.length - 1; k++) {
        const [ax, ay] = polilinea[k];
        const [bx, by] = polilinea[k + 1];
        const largo = Math.hypot(bx - ax, by - ay);
        if (largo < 1e-6) {
            continue;
        }
        let d = paso - acum;
        while (d <= largo) {
            const t = d / largo;
            salida.push([ax + (bx - ax) * t, ay + (by - ay) * t]);
            d += paso;
        }
        acum = (acum + largo) % paso;
    }
    return salida;
}

/** Interpola un valor en una lista de fotogramas clave [[t, v], ...]. */
export function clave(t, puntos) {
    if (t <= puntos[0][0]) {
        return puntos[0][1];
    }
    for (let i = 0; i < puntos.length - 1; i++) {
        const [t0, v0] = puntos[i];
        const [t1, v1] = puntos[i + 1];
        if (t <= t1) {
            const u = (t - t0) / (t1 - t0);
            return v0 + (v1 - v0) * u;
        }
    }
    return puntos[puntos.length - 1][1];
}

export { PNG };
