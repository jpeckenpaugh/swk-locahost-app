/**
 * SUELOS ORIGINALES DE WUKONG (celdas de 64x64, todos enlazan por los cuatro lados).
 *
 * Cada función devuelve un Lienzo de 64x64. Las texturas base usan ruido periódico (se calcula
 * sobre un toro de 64x64) y los detalles (matas, flores, piedrecitas, ondas) se dibujan con
 * `ponerEnvuelto`, que repite cada detalle en los bordes para que el mosaico no tenga costuras.
 */

import { Lienzo, rng, ruidoPeriodico, ruidoFractal, grano } from './lienzo.mjs';

const T = 64;
const mod = (v) => ((v % T) + T) % T;

/** Rellena un lienzo de 64x64 con una rampa de color según un campo de ruido. */
function rellenarRuido(l, campo, rampa, cortes) {
    for (let y = 0; y < T; y++) {
        for (let x = 0; x < T; x++) {
            const v = campo(x, y);
            let k = 0;
            while (k < cortes.length && v > cortes[k]) {
                k++;
            }
            l.px(x, y, rampa[Math.min(k, rampa.length - 1)]);
        }
    }
}

/** Pone un píxel con coordenadas envolventes. */
function px(l, x, y, c) {
    l.px(mod(x), mod(y), c);
}

/** Pega una capa pequeña centrada en (x, y) con repetición envolvente. */
function sello(l, capa, x, y) {
    l.ponerEnvuelto(capa, Math.round(x - capa.w / 2), Math.round(y - capa.h / 2), T);
}

// ---------------------------------------------------------------------------
// AGUA PROFUNDA (4 fotogramas en bucle)
// ---------------------------------------------------------------------------

function aguaFotograma(f) {
    const l = new Lienzo(T, T);
    const t = (f / 4) * Math.PI * 2;
    const fbmA = ruidoFractal(4101, 2, 2);
    const fbmB = ruidoPeriodico(4102, 4);
    const fbmC = ruidoPeriodico(4103, 3);
    const dxA = Math.round(2 * Math.sin(t));
    const dyA = Math.round(1.5 * Math.cos(t));
    // Masa de agua: manchas amplias y suaves que respiran con la marea (sin costuras).
    for (let y = 0; y < T; y++) {
        for (let x = 0; x < T; x++) {
            const a = fbmA(mod(x + dxA), mod(y + dyA));
            const b = fbmB(mod(x - dxA * 2), mod(y + dyA * 2));
            const c = fbmC(mod(x + dxA), mod(y - dyA));
            const v = a * 0.45 + b * 0.33 + c * 0.22;
            let col = 'agua2';
            if (v < 0.385) col = 'agua0';
            else if (v < 0.465) col = 'agua1';
            else if (v < 0.575) col = 'agua2';
            else col = 'agua3';
            l.px(x, y, col);
        }
    }
    // Crestas de olas: segmentos horizontales ondulados que viajan de lado a lado.
    // La fase avanza un cuarto de ciclo por fotograma: en 4 fotogramas el bucle cierra.
    const r = rng(4110);
    const celdas = [];
    for (let gy = 0; gy < 3; gy++) {
        for (let gx = 0; gx < 4; gx++) {
            celdas.push({
                x: gx * 16 + 6 + (gy % 2) * 8 + Math.floor(r() * 5),
                y: gy * 21 + 7 + Math.floor(r() * 8),
                largo: 6 + Math.floor(r() * 6),
                dir: r() > 0.5 ? 1 : -1,
                fase: r() * Math.PI * 2,
                faseY: r() * Math.PI * 2,
                brillo: r()
            });
        }
    }
    const fase = (f / 4) * Math.PI * 2;
    for (const c of celdas) {
        const cy = Math.round(c.y + 1.2 * Math.sin(fase + c.faseY));
        for (let k = 0; k < c.largo; k++) {
            const u = k - (c.largo - 1) / 2;
            // La ondulación viaja en horizontal: la cresta aparece, se desplaza y se apaga.
            const onda = Math.sin(u * 0.85 + c.fase + c.dir * fase);
            if (onda < -0.15) {
                continue;
            }
            const y = cy + Math.round(0.75 * Math.sin(u * 0.55 + c.fase * 2 + c.dir * fase));
            const x = Math.round(c.x + u);
            const fuerte = onda > 0.55;
            const color = fuerte ? (c.brillo > 0.72 ? 'agua5' : 'agua4') : 'agua3';
            px(l, x, y, color);
            if (fuerte) {
                px(l, x, y + 1, 'agua2');
                if (onda > 0.82) {
                    px(l, x, y - 1, 'agua2');
                }
            }
        }
    }
    // Destellos puntuales que parpadean con el pulso de la luz.
    const chispas = [
        { x: 12, y: 18, fase: 0.2 }, { x: 46, y: 30, fase: 2.1 }, { x: 28, y: 52, fase: 4.0 }, { x: 54, y: 8, fase: 5.2 }
    ];
    for (const c of chispas) {
        const p = Math.sin(2 * fase + c.fase);
        if (p > 0.25) {
            px(l, c.x, c.y, 'agua5');
            px(l, c.x + 1, c.y, 'agua4');
            if (p > 0.8) {
                px(l, c.x, c.y - 1, 'agua4');
                px(l, c.x, c.y + 1, 'agua4');
            }
        }
    }
    return l;
}

// ---------------------------------------------------------------------------
// ARENA (4 variantes)
// ---------------------------------------------------------------------------

function arena(variante) {
    const seed = 4200 + variante * 37;
    const l = new Lienzo(T, T);
    const fbm = ruidoFractal(seed, 3, 3);
    const gr = grano(seed + 1);
    rellenarRuido(l, (x, y) => fbm(x, y) + (gr(x, y) - 0.5) * 0.035, ['arena1', 'arena2', 'arena3'], [0.45, 0.63]);
    // Grano fino: motas claras y oscuras.
    for (let y = 0; y < T; y++) {
        for (let x = 0; x < T; x++) {
            const g = gr(x + 11, y + 7);
            if (g > 0.965) px(l, x, y, 'arena3');
            else if (g < 0.035) px(l, x, y, 'arena1');
        }
    }
    const r = rng(seed + 2);
    // Ondas de viento: arcos largos y suaves.
    const ondas = 3 + (variante % 2);
    for (let i = 0; i < ondas; i++) {
        const base = 8 + i * (T / ondas) + r() * 5;
        const fase = r() * T;
        const amp = 1.6 + r() * 1.2;
        const periodo = 28 + r() * 12;
        const x0 = Math.floor(r() * T);
        const x1 = x0 + 30 + Math.floor(r() * 18);
        for (let x = x0; x <= x1; x++) {
            const u = (x - x0) / (x1 - x0);
            const envol = Math.sin(Math.PI * u);
            const y = Math.round(base + amp * Math.sin(((x + fase) / periodo) * Math.PI * 2) * envol);
            if (envol > 0.35) {
                px(l, x, y, 'arena1');
                if (envol > 0.7) px(l, x, y - 1, 'arena3');
            }
        }
    }
    // Piedrecitas y conchitas.
    const piedras = 4 + (variante % 2);
    for (let i = 0; i < piedras; i++) {
        const x = Math.floor(r() * T);
        const y = Math.floor(r() * T);
        const grande = r() > 0.55;
        const c = new Lienzo(7, 7);
        if (grande) {
            c.rect(2, 3, 3, 2, 'arena1');
            c.px(2, 2, 'arena2'); c.px(3, 2, 'arena3'); c.px(4, 2, 'arena2');
            c.px(2, 3, 'arena2'); c.px(3, 3, 'arena1');
            c.px(3, 4, 'arena0'); c.px(4, 4, 'arena0'); c.px(4, 3, 'arena1');
            c.px(1, 4, 'arena1');
        } else {
            c.px(3, 3, 'arena2'); c.px(4, 3, 'arena3'); c.px(3, 4, 'arena0'); c.px(4, 4, 'arena1');
        }
        sello(l, c, x, y);
    }
    // Concha diminuta en dos variantes.
    if (variante === 1 || variante === 3) {
        const c = new Lienzo(7, 7);
        c.px(3, 2, 'arena3'); c.px(2, 3, 'crema'); c.px(3, 3, 'arena3'); c.px(4, 3, 'arena3');
        c.px(2, 4, 'arena1'); c.px(3, 4, 'arena0'); c.px(4, 4, 'arena1'); c.px(5, 4, 'arena1');
        c.px(3, 5, 'arena0');
        sello(l, c, 14 + variante * 17, 40 + variante * 6);
    }
    return l;
}

// ---------------------------------------------------------------------------
// PASTO ISLEÑO (4 variantes) y PASTO FLORIDO (2 variantes)
// ---------------------------------------------------------------------------

/** Mata de hierba: 3-5 briznas inclinadas con la punta clara y la base oscura. */
function mataHierba(r, tono = 'normal') {
    const c = new Lienzo(11, 11);
    const briznas = 3 + Math.floor(r() * 3);
    const baseX = 5;
    const baseY = 8;
    const claras = tono === 'seco' ? ['hoja4', 'arena2', 'hoja3'] : ['hoja4', 'hoja4', 'hoja3', 'hoja5'];
    const medias = ['hoja3', 'hoja2', 'hoja3'];
    const oscuras = ['hoja1', 'hoja0', 'hoja1'];
    for (let i = 0; i < briznas; i++) {
        const inclina = (i - (briznas - 1) / 2) * (1.5 + r() * 0.5) + (r() - 0.5);
        const alto = 3 + Math.floor(r() * 3.2);
        const x0 = baseX + Math.round((r() - 0.5) * 3);
        let x = x0;
        let y = baseY;
        for (let s = 1; s <= alto; s++) {
            x = x0 + Math.round((inclina * s) / alto);
            y = baseY - s;
            const col = s === alto ? claras[Math.floor(r() * claras.length)] : s >= alto - 1 ? medias[Math.floor(r() * medias.length)] : oscuras[Math.floor(r() * oscuras.length)];
            c.px(x, y, col);
        }
    }
    // Base más tupida.
    c.px(baseX - 1, baseY, 'hoja1');
    c.px(baseX, baseY, 'hoja2');
    c.px(baseX + 1, baseY, 'hoja1');
    return c;
}

function basePasto(seed, calma = false) {
    const l = new Lienzo(T, T);
    const fbm = ruidoFractal(seed, 3, 3);
    const gr = grano(seed + 1);
    rellenarRuido(l, (x, y) => fbm(x, y) + (gr(x, y) - 0.5) * 0.04, ['hoja1', 'hoja2', 'hoja2', 'hoja3'], [0.44, 0.56, 0.68]);
    // Matitas de textura baja (solo 2-3 px) para que el fondo no sea plano.
    for (let y = 0; y < T; y++) {
        for (let x = 0; x < T; x++) {
            const g = gr(x + 5, y + 9);
            if (g > 0.955) px(l, x, y, 'hoja3');
            else if (g < 0.045) px(l, x, y, 'hoja1');
        }
    }
    const r = rng(seed + 2);
    const n = calma ? 7 : 11;
    for (let i = 0; i < n; i++) {
        const capa = mataHierba(r, i === 0 && calma ? 'seco' : 'normal');
        const x = Math.floor(r() * T);
        const y = Math.floor(r() * T);
        sello(l, capa, x, y + 2);
    }
    return l;
}

function pasto(variante) {
    return basePasto(4300 + variante * 53);
}

/** Flor de 5 pétalos de unos 7 px. */
function flor(cx, cy, tipo, tam = 1) {
    const c = new Lienzo(13, 13);
    const paletas = {
        rosa: { petalo: 'rosa', sombra: 'rojo1', luz: 'crema', centro: 'oro3' },
        roja: { petalo: 'rojo1', sombra: 'rojo0', luz: 'rosa', centro: 'crema' },
        blanca: { petalo: 'crema', sombra: 'piedra3', luz: 'crema', centro: 'oro2' },
        amarilla: { petalo: 'oro2', sombra: 'oro1', luz: 'oro3', centro: 'oro0' },
        lila: { petalo: 'rosa', sombra: 'rojo1', luz: 'crema', centro: 'oro2' }
    };
    const p = paletas[tipo] || paletas.rosa;
    const x = 6;
    const y = 6;
    if (tam >= 2) {
        // Flor grande (para el arbusto y el manojo de flores silvestres): 9-11 px.
        const petalos = [[0, -4], [-4, -2], [4, -2], [-3, 3], [3, 3], [0, 4]];
        for (const [dx, dy] of petalos) {
            c.rect(x + dx - 1, y + dy - 1, 3, 3, p.petalo);
            c.px(x + dx, y + dy, p.luz);
            // sombra en el lado inferior-derecho de cada pétalo
            c.px(x + dx + 1, y + dy + 1, p.sombra);
            c.px(x + dx, y + dy + 1, p.sombra);
        }
        c.rect(x - 2, y - 2, 5, 5, p.sombra);
        c.rect(x - 1, y - 1, 3, 3, p.petalo);
        c.rect(x - 1, y - 1, 2, 2, p.centro);
        c.px(x + 1, y + 1, p.sombra);
    } else {
        // Flor pequeña de 5 pétalos: 5x5 con centro.
        c.px(x, y - 2, p.petalo); c.px(x, y + 2, p.sombra);
        c.px(x - 2, y - 1, p.petalo); c.px(x - 2, y, p.sombra);
        c.px(x + 2, y - 1, p.petalo); c.px(x + 2, y, p.sombra);
        c.px(x - 1, y + 1, p.petalo); c.px(x + 1, y + 1, p.petalo);
        c.px(x, y - 1, p.luz); c.px(x - 1, y - 1, p.petalo); c.px(x + 1, y - 1, p.petalo);
        c.px(x - 1, y, p.petalo); c.px(x, y, p.centro); c.px(x + 1, y, p.sombra);
        c.px(x - 1, y + 2, 'hoja2'); c.px(x + 1, y + 2, 'hoja2');
    }
    return c;
}

function pastoFlorido(variante) {
    const l = basePasto(4400 + variante * 71, true);
    const r = rng(4450 + variante * 19);
    const tipos = variante === 0 ? ['rosa', 'blanca', 'amarilla', 'rosa', 'roja', 'blanca'] : ['amarilla', 'rosa', 'roja', 'blanca', 'rosa', 'amarilla'];
    for (let i = 0; i < 7; i++) {
        const capa = flor(0, 0, tipos[i % tipos.length], 1);
        // Hojitas alrededor de la flor.
        if (i % 2 === 0) {
            capa.px(1, 9, 'hoja3'); capa.px(2, 9, 'hoja4'); capa.px(10, 8, 'hoja2');
        } else {
            capa.px(2, 8, 'hoja2'); capa.px(3, 9, 'hoja4');
        }
        const x = 6 + Math.floor(r() * 52);
        const y = 6 + Math.floor(r() * 52);
        sello(l, capa, x, y);
    }
    // Alguna florecilla mínima de 2 px para rellenar.
    for (let i = 0; i < 6; i++) {
        const x = Math.floor(r() * T);
        const y = Math.floor(r() * T);
        const col = r() > 0.5 ? 'rosa' : 'crema';
        px(l, x, y, col);
        px(l, x + 1, y, col);
        px(l, x, y + 1, 'hoja1');
    }
    return l;
}

// ---------------------------------------------------------------------------
// CAMINO DE TIERRA (2 variantes)
// ---------------------------------------------------------------------------

function camino(variante) {
    const seed = 4500 + variante * 47;
    const l = new Lienzo(T, T);
    const fbm = ruidoFractal(seed, 3, 3);
    const gr = grano(seed + 3);
    rellenarRuido(l, (x, y) => fbm(x, y) + (gr(x, y) - 0.5) * 0.05, ['tierra1', 'tierra2', 'tierra2', 'arena0', 'arena1'], [0.4, 0.5, 0.62, 0.74]);
    for (let y = 0; y < T; y++) {
        for (let x = 0; x < T; x++) {
            const g = gr(x + 13, y + 3);
            if (g > 0.97) px(l, x, y, 'arena1');
            else if (g < 0.04) px(l, x, y, 'tierra0');
        }
    }
    const r = rng(seed + 5);
    // Rodadas: dos surcos suaves y oscuros con un borde claro.
    for (let i = 0; i < 2; i++) {
        const base = 16 + i * 30 + r() * 6;
        const fase = r() * T;
        const x0 = Math.floor(r() * T);
        for (let x = x0; x < x0 + 44; x++) {
            const u = (x - x0) / 44;
            const env = Math.sin(Math.PI * u);
            const y = Math.round(base + 2.2 * Math.sin(((x + fase) / 26) * Math.PI * 2) * env);
            if (env > 0.25) {
                px(l, x, y, 'tierra0');
                px(l, x, y + 1, 'tierra1');
                px(l, x, y - 1, 'arena0');
            }
        }
    }
    // Piedrecitas de tierra (con brillo arriba-izquierda y sombra abajo-derecha).
    const piedras = 7 + variante * 2;
    for (let i = 0; i < piedras; i++) {
        const x = Math.floor(r() * T);
        const y = Math.floor(r() * T);
        const tipo = Math.floor(r() * 3);
        const c = new Lienzo(9, 9);
        if (tipo === 0) {
            c.rect(3, 3, 4, 3, 'piedra2');
            c.rect(3, 3, 3, 2, 'piedra3');
            c.px(3, 3, 'piedra4'); c.px(5, 5, 'piedra1'); c.px(6, 5, 'piedra1'); c.px(4, 6, 'tierra0'); c.px(5, 6, 'tierra0');
        } else if (tipo === 1) {
            c.rect(3, 4, 3, 2, 'arena0');
            c.px(3, 4, 'arena2'); c.px(4, 4, 'arena1'); c.px(5, 5, 'tierra0'); c.px(4, 6, 'tierra0');
        } else {
            c.px(4, 4, 'piedra3'); c.px(5, 4, 'piedra2'); c.px(4, 5, 'piedra2'); c.px(5, 5, 'piedra1'); c.px(5, 6, 'tierra0'); c.px(6, 5, 'tierra0');
        }
        sello(l, c, x, y);
    }
    // Huellas: dos pares de pisadas pequeñas.
    for (let i = 0; i < 2 + variante; i++) {
        const x = 8 + Math.floor(r() * 46);
        const y = 8 + Math.floor(r() * 46);
        const c = new Lienzo(9, 9);
        c.rect(3, 3, 2, 3, 'tierra0'); c.px(4, 2, 'tierra0'); c.px(3, 6, 'tierra0');
        c.px(3, 3, 'arena1'); c.px(2, 2, 'arena0');
        c.px(6, 6, 'tierra0'); c.px(7, 6, 'tierra0'); c.px(6, 5, 'tierra0'); c.px(6, 5, 'tierra0');
        sello(l, c, x, y);
    }
    // Briznas secas y hojas caídas.
    for (let i = 0; i < 4; i++) {
        const x = Math.floor(r() * T);
        const y = Math.floor(r() * T);
        px(l, x, y, 'hoja2'); px(l, x + 1, y, 'hoja3'); px(l, x + 1, y + 1, 'hoja1');
        px(l, x + 3, y - 2, 'arena2');
    }
    return l;
}

// ---------------------------------------------------------------------------
// LOSA DE TEMPLO (2 variantes): losas grandes de 30x30 con juntas y musgo
// ---------------------------------------------------------------------------

function losaTemplo(variante) {
    const l = new Lienzo(T, T);
    const gr = grano(4700 + variante * 31);
    const fbm = ruidoFractal(4705 + variante * 31, 4, 2);
    // Juntas: bandas horizontales en y=0..1 y y=32..33; verticales alternas según la variante.
    const jx = variante === 0 ? [[0, 32], [16, 48]] : [[16, 48], [0, 32]];
    // Devuelve {junta, losa (0..3), borde:'arriba'|'izq'|'abajo'|'der'|null}
    const analizar = (x, y) => {
        const banda = y < 32 ? 0 : 1;
        const fila = y - banda * 32; // 0..31
        if (fila < 2) {
            // Junta horizontal (las dos primeras filas de la banda).
            const vertical = jx[banda].some((jx0) => mod(x - jx0) < 2);
            return { junta: true, interseccion: vertical, losa: -1, banda, fila, col: 0, borde: null };
        }
        const xs = jx[banda].map((v) => mod(v));
        // ¿Dentro de una junta vertical?
        for (let k = 0; k < 2; k++) {
            if (mod(x - xs[k]) < 2) {
                return { junta: true, interseccion: false, losa: -1, banda, fila, col: k, borde: null };
            }
        }
        // Determina la losa (entre qué dos juntas verticales está).
        let col = 0;
        let distIzq = 99;
        let distDer = 99;
        let distArriba = fila - 1;
        let distAbajo = 31 - fila;
        for (let k = 0; k < 2; k++) {
            const dIzq = mod(x - (xs[k] + 1));
            const dDer = mod(xs[(k + 1) % 2] + 1 - x);
            if (dIzq < distIzq) {
                distIzq = dIzq;
                col = k;
            }
            if (dDer < distDer) {
                distDer = dDer;
            }
        }
        return {
            junta: false, interseccion: false, losa: banda * 2 + col, banda, fila, col,
            dist: { izq: distIzq, der: distDer, arriba: distArriba, abajo: distAbajo }
        };
    };
    for (let y = 0; y < T; y++) {
        for (let x = 0; x < T; x++) {
            const a = analizar(x, y);
            if (a.junta) {
                // Junta de mortero: oscura con algún grano claro.
                let c = 'piedra1';
                if (a.interseccion) c = 'piedra0';
                else {
                    const g = gr(x * 3 + 1, y * 5 + 2);
                    if (g > 0.72) c = 'piedra2';
                    else if (g < 0.2) c = 'piedra0';
                }
                // Musgo en las juntas: manchas verdes con ruido.
                const m = fbm(x, y);
                if (m > 0.56 && ((a.fila >= 1 && a.fila <= 2) || a.interseccion)) {
                    c = m > 0.63 ? 'hoja2' : 'hoja1';
                }
                l.px(x, y, c);
                continue;
            }
            const { borde, dist } = a;
            // Tono base de la losa (cada losa un poco distinta).
            const tonos = [
                ['piedra2', 'piedra3', 'piedra4'], ['piedra2', 'piedra3', 'piedra4'],
                ['piedra2', 'piedra3', 'piedra3'], ['piedra2', 'piedra3', 'piedra4']
            ];
            const rampa = tonos[a.losa % 4];
            const n = fbm(x + a.losa * 13, y - a.losa * 7);
            const g = gr(x + 17, y + 29);
            let col = rampa[1];
            if (n + (g - 0.5) * 0.06 > 0.6) col = rampa[2];
            else if (n + (g - 0.5) * 0.06 < 0.42) col = rampa[0];
            // Bisel: luz arriba-izquierda, sombra abajo-derecha.
            const di = dist.izq;
            const dd = dist.der;
            const da = dist.arriba;
            const db = dist.abajo;
            if (da === 0) col = 'piedra4';
            else if (di === 0) col = rampa[2] === 'piedra4' ? 'piedra4' : 'piedra3';
            else if ((da === 1 || di === 1) && n > 0.35) col = 'piedra4';
            if (db === 0) col = 'piedra1';
            else if (dd === 0) col = 'piedra1';
            else if ((db === 1 || dd === 1) && n < 0.62) col = 'piedra2';
            l.px(x, y, col);
        }
    }
    // Grietas: recorridos quebradizos que nacen en una junta y se meten en la losa.
    const grietas = variante === 0
        ? [[[20, 20], [22, 22], [23, 25], [26, 27], [27, 30]], [[44, 46], [46, 48], [45, 50], [47, 52], [47, 56]], [[58, 12], [56, 14], [56, 17], [53, 19]]]
        : [[[8, 7], [10, 9], [11, 12], [14, 13], [15, 16]], [[34, 40], [37, 42], [38, 45], [41, 46]], [[26, 54], [29, 53], [31, 55], [34, 54], [35, 57]]];
    for (const g of grietas) {
        for (let k = 0; k < g.length - 1; k++) {
            const [x0, y0] = g[k];
            const [x1, y1] = g[k + 1];
            const pasos = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
            for (let s = 0; s <= pasos; s++) {
                const x = Math.round(x0 + ((x1 - x0) * s) / Math.max(1, pasos));
                const y = Math.round(y0 + ((y1 - y0) * s) / Math.max(1, pasos));
                px(l, x, y, 'piedra1');
                px(l, x, y + 1, 'piedra2');
            }
        }
    }
    // Esquinas desconchadas: un par de mordiscos claros junto a las juntas.
    const r = rng(4750 + variante);
    for (let i = 0; i < 4; i++) {
        const x = Math.floor(r() * T);
        const y = Math.floor(r() * T);
        if (analizar(x, y).junta) {
            continue;
        }
        px(l, x, y, 'piedra2'); px(l, x, y + 1, 'piedra1'); px(l, x, y - 1, 'piedra4');
    }
    // Musgo que invade alguna losa desde la junta, y líquenes claros.
    for (let i = 0; i < 3; i++) {
        const x = Math.floor(r() * T);
        const y = Math.floor(r() * T);
        const capa = new Lienzo(9, 7);
        capa.rect(2, 3, 5, 2, 'hoja1');
        capa.rect(3, 2, 4, 2, 'hoja2');
        capa.px(4, 2, 'hoja3'); capa.px(5, 2, 'hoja3'); capa.px(3, 3, 'hoja2');
        capa.px(5, 4, 'hoja1'); capa.px(6, 4, 'hoja1'); capa.px(2, 4, 'hoja1');
        sello(l, capa, x, y);
    }
    for (let i = 0; i < 5; i++) {
        const x = Math.floor(r() * T);
        const y = Math.floor(r() * T);
        if (analizar(x, y).junta) {
            continue;
        }
        px(l, x, y, 'piedra4'); px(l, x + 1, y, 'piedra3'); px(l, x, y - 1, 'piedra3');
    }
    return l;
}

// ---------------------------------------------------------------------------
// MUSGO DE JUNGLA (2 variantes): suelo teal-verde profundo, sombra moteada y hojas caídas
// ---------------------------------------------------------------------------

/** Hoja caída de 5-7 px con peciolo y nervio (para suelos del bosque). */
function hojitaCaida(l, x, y, r, tipo) {
    const pal = {
        roja: ['rojo1', 'rojo2', 'rojo0'],
        oro: ['oro1', 'oro2', 'oro3'],
        ambar: ['arena0', 'arena1', 'arena2'],
        marron: ['tierra1', 'tierra2', 'arena0'],
        verde: ['hoja1', 'hoja3', 'hoja4'],
        jade: ['jade0', 'jade1', 'hoja4']
    }[tipo];
    const c = new Lienzo(9, 9);
    const dir = r() > 0.5 ? 1 : -1;
    if (r() > 0.5) {
        c.rect(2, 4, 4, 2, pal[1]);
        c.px(6, dir > 0 ? 3 : 4, pal[1]);
        c.px(2, 4, pal[2]); c.px(3, 4, pal[2]);
        c.px(4, 5, pal[0]); c.px(5, 5, pal[0]); c.px(6, 5, pal[0]);
        c.px(4, 4, pal[2]);
    } else {
        c.rect(4, 2, 2, 4, pal[1]);
        c.px(dir > 0 ? 5 : 4, 6, pal[1]);
        c.px(4, 2, pal[2]); c.px(4, 3, pal[2]);
        c.px(5, 4, pal[0]); c.px(5, 5, pal[0]);
        c.px(4, 6, pal[0]);
    }
    sello(l, c, x, y);
}

/** Ramita fina de 6-9 px. */
function ramita(l, x, y, r) {
    const c = new Lienzo(11, 11);
    const ang = r() * Math.PI * 2;
    const lx = Math.cos(ang), ly = Math.sin(ang);
    for (let k = -3; k <= 3; k++) {
        c.px(Math.round(5 + lx * k), Math.round(5 + ly * k), 'tierra0');
        if (k > -2 && k < 2) c.px(Math.round(5 + lx * k), Math.round(5 + ly * k) - 1, 'tierra1');
    }
    const bx = Math.round(5 + lx * 2 - ly * 2), by = Math.round(5 + ly * 2 + lx * 2);
    c.px(bx, by, 'tierra1');
    sello(l, c, x, y);
}

function musgoJungla(variante) {
    const seed = 4800 + variante * 61;
    const l = new Lienzo(T, T);
    const fbmA = ruidoFractal(seed, 2, 3);
    const fbmLuz = ruidoFractal(seed + 21, 2, 2);
    const gr = grano(seed + 1);
    const gr2 = grano(seed + 17);
    const r = rng(seed + 2);
    for (let y = 0; y < T; y++) {
        for (let x = 0; x < T; x++) {
            const a = fbmA(x, y);
            const luz = fbmLuz(x, y);
            const b = ((x + y) & 1) ? 0.018 : -0.018;
            let col;
            if (a < 0.41) col = 'jade0';
            else if (a < 0.48) col = a + b < 0.45 ? 'hoja0' : 'jade0';
            else if (a < 0.56) col = a + b < 0.52 ? 'jade0' : 'hoja1';
            else if (a < 0.64) col = a + b < 0.6 ? 'hoja1' : 'hoja1';
            else col = 'hoja2';
            if (a < 0.44 && gr2(x, y) > 0.6) col = 'hoja0';
            // celajes de musgo más vivo (manchas suaves con borde tramado)
            const c = ((x + 2 * y) % 4 === 0) ? 0.022 : -0.012;
            if (luz > 0.59) {
                if (luz + c > 0.62) col = a > 0.54 ? 'hoja2' : 'hoja1';
                if (luz + c > 0.68) col = 'hoja2';
                if (luz + c > 0.73) col = 'hoja3';
                if (luz + c > 0.78) col = gr(x + 3, y + 7) > 0.45 ? 'hoja4' : 'hoja3';
            }
            // sombras hondas
            if (luz < 0.37) {
                if (luz + c < 0.34) col = 'jade0';
                if (luz + c < 0.30) col = (a < 0.5 || gr2(x + 3, y + 1) > 0.5) ? 'hoja0' : 'jade0';
            }
            l.px(x, y, col);
        }
    }
    // Matitas de musgo esponjoso
    for (let i = 0; i < 7; i++) {
        const c = new Lienzo(11, 8);
        const ancho = 5 + Math.floor(r() * 3);
        c.rect(3, 4, ancho, 2, 'hoja2');
        c.rect(3, 3, ancho - 1, 1, 'hoja2');
        c.px(4, 3, 'hoja3'); c.px(5, 3, 'hoja4'); c.px(6, 3, 'hoja3');
        c.px(4, 5, 'jade1');
        c.rect(2, 6, ancho + 1, 1, 'jade0');
        c.px(3 + ancho, 6, 'hoja0');
        sello(l, c, Math.floor(r() * T), Math.floor(r() * T));
    }
    // Hojarasca y ramitas
    const tipos = ['verde', 'ambar', 'marron', 'jade'];
    for (let i = 0; i < 5; i++) {
        hojitaCaida(l, Math.floor(r() * T), Math.floor(r() * T), r, tipos[(i + variante * 2) % tipos.length]);
    }
    ramita(l, Math.floor(r() * T), Math.floor(r() * T), r);
    if (variante === 1) {
        hojitaCaida(l, Math.floor(r() * T), Math.floor(r() * T), r, 'ambar');
        for (const [x, y] of [[18, 44], [47, 21]]) {
            px(l, x, y, 'crema'); px(l, x + 1, y, 'hoja4'); px(l, x, y + 1, 'hoja3');
        }
    }
    return l;
}

// ---------------------------------------------------------------------------
// PASTO DE SABANA (2 variantes): dorado seco con matas claras y olivo disperso
// ---------------------------------------------------------------------------

function sabana(variante) {
    const seed = 4900 + variante * 43;
    const l = new Lienzo(T, T);
    const fbm = ruidoFractal(seed, 3, 3);
    const gr = grano(seed + 1);
    const gr2 = grano(seed + 17);
    const r = rng(seed + 2);
    for (let y = 0; y < T; y++) {
        for (let x = 0; x < T; x++) {
            const v = fbm(x, y);
            const b = ((x + 2 * y) % 4 === 0) ? 0.014 : -0.01;
            let col;
            if (v < 0.39) col = v + b < 0.36 ? 'oro1' : 'arena1';
            else if (v < 0.49) col = v + b < 0.44 ? 'arena1' : 'arena2';
            else if (v < 0.64) col = 'arena2';
            else if (v < 0.77) col = v + b < 0.7 ? 'arena2' : 'arena3';
            else col = 'arena3';
            l.px(x, y, col);
        }
    }
    // grano de paja (muy disperso)
    for (let y = 0; y < T; y++) {
        for (let x = 0; x < T; x++) {
            const g = gr(x + 13, y + 7);
            if (g > 0.965) px(l, x, y, 'arena3');
            else if (g < 0.032) px(l, x, y, 'oro1');
        }
    }
    // Ondas de viento secas
    for (let i = 0; i < 2; i++) {
        const base = 12 + i * 30 + r() * 8;
        const fase = r() * T;
        const x0 = Math.floor(r() * T);
        const x1 = x0 + 24 + Math.floor(r() * 16);
        for (let x = x0; x <= x1; x++) {
            const u = (x - x0) / (x1 - x0);
            const env = Math.sin(Math.PI * u);
            const y = Math.round(base + 2.2 * Math.sin(((x + fase) / 26) * Math.PI * 2) * env);
            if (env > 0.4) {
                px(l, x, y, 'oro2');
                if (env > 0.7) px(l, x, y - 1, 'arena3');
            }
        }
    }
    // Briznas sueltas: mezcla de hierba oliva y paja
    for (let i = 0; i < 34; i++) {
        const x = Math.floor(r() * T), y = Math.floor(r() * T);
        const verde = i % 5 < 2;
        const col = verde ? (i % 3 === 0 ? 'hoja3' : 'hoja2') : (i % 3 === 0 ? 'oro2' : 'arena3');
        const base = verde ? (i % 3 === 0 ? 'hoja2' : 'hoja1') : 'oro1';
        px(l, x, y, base);
        px(l, x, y - 1, col);
        if (r() > 0.35) {
            px(l, x + 1, y - 2, col);
            if (r() > 0.5) px(l, x + 2, y - 3, verde ? 'hoja4' : 'arena3');
        }
    }
    // Matas de hierba seca (verde oliva y dorado)
    for (let i = 0; i < 7; i++) {
        const x = Math.floor(r() * T), y = Math.floor(r() * T);
        const capa = new Lienzo(13, 11);
        const briznas = 3 + Math.floor(r() * 3);
        for (let k = 0; k < briznas; k++) {
            const inc = (k - (briznas - 1) / 2) * 1.9 + (r() - 0.5);
            const alto = 4 + Math.floor(r() * 4);
            const verde = (k + i) % 2 === 0;
            for (let s = 1; s <= alto; s++) {
                const xx = 6 + Math.round((inc * s) / alto);
                const col = s === alto ? (verde ? (k % 2 === 0 ? 'hoja4' : 'hoja3') : 'oro3') : s > 1 ? (verde ? 'hoja3' : 'oro2') : (verde ? 'hoja2' : 'arena1');
                capa.px(xx, 8 - s, col);
            }
        }
        capa.px(6, 8, 'oro1'); capa.px(5, 8, 'tierra2'); capa.px(7, 8, 'hoja1');
        sello(l, capa, x, y + 1);
    }
    // Piedrecillas y ramitas
    for (let i = 0; i < 2; i++) {
        const c = new Lienzo(7, 7);
        c.rect(3, 3, 3, 2, 'piedra2');
        c.px(3, 3, 'piedra4'); c.px(4, 3, 'piedra3'); c.px(5, 4, 'piedra1'); c.px(4, 5, 'arena0');
        sello(l, c, Math.floor(r() * T), Math.floor(r() * T));
    }
    ramita(l, Math.floor(r() * T), Math.floor(r() * T), r);
    if (variante === 1) {
        const c = new Lienzo(7, 7);
        c.px(3, 2, 'oro3'); c.px(2, 3, 'oro3'); c.px(4, 3, 'oro3'); c.px(3, 4, 'oro2'); c.px(3, 3, 'tierra1');
        c.px(3, 5, 'hoja2'); c.px(4, 4, 'hoja3');
        sello(l, c, 44, 17);
    }
    return l;
}

// ---------------------------------------------------------------------------
// BOSQUE ÁMBAR (2 variantes): hojarasca otoñal cálida
// ---------------------------------------------------------------------------

function bosqueAmbar(variante) {
    const seed = 5000 + variante * 53;
    const l = new Lienzo(T, T);
    const fbm = ruidoFractal(seed, 3, 3);
    const fbmLuz = ruidoFractal(seed + 7, 2, 2);
    const gr = grano(seed + 1);
    const r = rng(seed + 2);
    rellenarRuido(l, (x, y) => fbm(x, y) + (gr(x, y) - 0.5) * 0.05, ['tierra1', 'tierra2', 'tierra2', 'arena0', 'arena1'], [0.41, 0.5, 0.62, 0.74]);
    // Claros cálidos y sombras
    for (let y = 0; y < T; y++) {
        for (let x = 0; x < T; x++) {
            const luz = fbmLuz(x, y);
            const g = gr(x + 17, y + 5);
            if (luz > 0.63 && g > 0.55) {
                const c = l.colorEn(x, y);
                // aclarar un punto las zonas iluminadas
                if (c && c[0] === 0x7d && c[1] === 0x53) l.px(x, y, 'tierra2');
                else if (c && c[0] === 0xa0 && c[1] === 0x6f) l.px(x, y, 'arena0');
                else if (c && c[0] === 0xa8 && c[1] === 0x7c) l.px(x, y, 'arena1');
            } else if (luz < 0.38 && g < 0.5) {
                const c = l.colorEn(x, y);
                if (c && c[0] === 0xa0 && c[1] === 0x6f) l.px(x, y, 'tierra1');
                else if (c && c[0] === 0x7d && c[1] === 0x53) l.px(x, y, 'tierra0');
            }
        }
    }
    for (let y = 0; y < T; y++) {
        for (let x = 0; x < T; x++) {
            const g = gr(x + 23, y + 9);
            if (g > 0.978) px(l, x, y, 'arena1');
            else if (g < 0.022) px(l, x, y, 'tierra0');
        }
    }
    // Hojarasca: hojas rojas, doradas, ámbar y marrones
    const tipos = ['roja', 'oro', 'ambar', 'marron', 'oro', 'roja', 'ambar', 'marron', 'verde'];
    for (let i = 0; i < 16; i++) {
        hojitaCaida(l, Math.floor(r() * T), Math.floor(r() * T), r, tipos[(i + variante * 3) % tipos.length]);
    }
    // Ramitas y piedrecillas
    ramita(l, Math.floor(r() * T), Math.floor(r() * T), r);
    ramita(l, Math.floor(r() * T), Math.floor(r() * T), r);
    for (let i = 0; i < 2; i++) {
        const c = new Lienzo(7, 7);
        c.rect(3, 3, 3, 2, 'piedra2');
        c.px(3, 3, 'piedra4'); c.px(4, 3, 'piedra3'); c.px(5, 4, 'piedra1'); c.px(4, 5, 'tierra0');
        sello(l, c, Math.floor(r() * T), Math.floor(r() * T));
    }
    // Setitas de otoño en la variante 1
    if (variante === 1) {
        const hongo = (x, y, grande) => {
            const c = new Lienzo(9, 9);
            const r0 = grande ? 4 : 3;
            c.elipse(4, 3, r0, r0 * 0.62, 'rojo2');
            c.rect(3 + (grande ? 1 : 0), 4, 2 - (grande ? 1 : 0), 3, 'crema');
            c.px(3, 2, 'crema'); c.px(5, 3, 'crema'); c.px(4, 2, 'rojo1'); c.px(2, 4, 'rojo1');
            sello(l, c, x, y);
        };
        hongo(22, 30, true);
        hongo(28, 33, false);
    }
    return l;
}

// ---------------------------------------------------------------------------
// SUELO DE CUEVA (2 variantes): piedra gris-marrón áspera con guijarros y raíces
// ---------------------------------------------------------------------------

/** Rellena la capa con una rampa aplicando tramado ordenado en los cortes. */
function rellenarRampa(l, campo, rampa, cortes, dither = 0.02) {
    const n = rampa.length;
    for (let y = 0; y < T; y++) {
        for (let x = 0; x < T; x++) {
            const b = ((x + 2 * y) % 4 === 0 ? dither : -dither * 0.7);
            const v = campo(x, y) + b;
            let k = 0;
            while (k < cortes.length && v > cortes[k]) {
                k++;
            }
            l.px(x, y, rampa[Math.min(k, n - 1)]);
        }
    }
}

/** Normaliza un campo de ruido periódico a media y desviación fijas (tono estable entre variantes). */
function normalizarRuido(fn, mediaObj = 0.5, desvObj = 0.14) {
    const vals = new Float32Array(T * T);
    let suma = 0, suma2 = 0;
    for (let y = 0; y < T; y++) {
        for (let x = 0; x < T; x++) {
            const v = fn(x, y);
            vals[y * T + x] = v;
            suma += v;
            suma2 += v * v;
        }
    }
    const n = T * T;
    const media = suma / n;
    const desv = Math.sqrt(Math.max(1e-6, suma2 / n - media * media));
    return (x, y) => mediaObj + ((vals[y * T + x] - media) * (desvObj / desv));
}

function sueloCueva(variante) {
    const seed = 5100 + variante * 59;
    const l = new Lienzo(T, T);
    const fbmA = ruidoFractal(seed, 3, 3);
    const fbmB = ruidoPeriodico(seed + 7, 2);
    const gr = grano(seed + 1);
    const r = rng(seed + 3);
    const campo = (x, y) => fbmA(x, y) * 0.7 + fbmB(x, y) * 0.3;
    rellenarRampa(l, campo, ['piedra0', 'gris1', 'piedra1', 'tierra2', 'piedra2', 'piedra3'], [0.33, 0.45, 0.55, 0.64, 0.74], 0.034);
    // vetas cálidas y sombras hondas
    for (let y = 0; y < T; y++) {
        for (let x = 0; x < T; x++) {
            const v = campo(x, y);
            const umbral = (((x & 1) + 2 * (y & 1)) / 4);
            if (v > 0.62 && umbral < (v - 0.62) * 2.2) px(l, x, y, 'arena0');
            if (v < 0.4 && umbral < (0.4 - v) * 2.4) px(l, x, y, 'piedra0');
            const g = gr(x + 13, y + 5);
            if (g > 0.972) px(l, x, y, 'piedra3');
            else if (g < 0.028) px(l, x, y, 'piedra0');
        }
    }
    // Grietas quebradizas
    for (let i = 0; i < 2; i++) {
        let x = Math.floor(r() * T), y = Math.floor(r() * T);
        const largo = 12 + Math.floor(r() * 10);
        let dx = r() > 0.5 ? 1 : -1;
        for (let k = 0; k < largo; k++) {
            px(l, x, y, 'gris0');
            px(l, x, y + 1, 'piedra0');
            if (k % 3 === 0) px(l, x, y - 1, 'piedra3');
            x += dx;
            if (r() > 0.6) y += r() > 0.5 ? 1 : -1;
            if (r() > 0.8) dx = -dx;
        }
    }
    // Guijarros con brillo arriba-izquierda
    for (let i = 0; i < 6; i++) {
        const c = new Lienzo(9, 9);
        const a = 3 + (i % 2);
        c.rect(3, 4, a + 1, 2, 'piedra2');
        c.px(3, 3, 'piedra3'); c.px(4, 3, 'gris3'); c.px(5, 3, 'piedra3');
        c.px(3 + a, 5, 'gris0'); c.px(4 + (i % 2), 6, 'piedra0'); c.px(3, 5, 'gris1');
        if (i % 3 === 0) c.px(3, 3, 'piedra4');
        sello(l, c, Math.floor(r() * T), Math.floor(r() * T));
    }
    // Raicillas que se cuelan entre las piedras
    for (let i = 0; i < 2; i++) {
        const c = new Lienzo(17, 13);
        const x0 = 3 + Math.floor(r() * 3), y0 = 3;
        for (let k = 0; k < 11; k++) {
            const xx = Math.round(x0 + k * 0.9 + Math.sin(k * 0.9 + i) * 1.6);
            const yy = Math.round(y0 + k * 0.55 + Math.cos(k * 0.8) * 1.1);
            c.px(xx, yy, 'tierra2');
            c.px(xx, yy + 1, 'tierra0');
            if (k % 4 === 1) c.px(xx + 1, yy - 1, 'arena1');
            if (k % 5 === 3) c.px(xx, yy + 2, 'tierra1');
        }
        sello(l, c, Math.floor(r() * T), Math.floor(r() * T));
    }
    // Liquen pálido escaso
    for (let i = 0; i < 3; i++) {
        const x = Math.floor(r() * T), y = Math.floor(r() * T);
        px(l, x, y, 'hoja2'); px(l, x + 1, y, 'hoja3'); px(l, x, y + 1, 'piedra3');
    }
    return l;
}

// ---------------------------------------------------------------------------
// ROCA DE CUEVA (2 variantes): roca oscura impasable con bloques y grietas
// ---------------------------------------------------------------------------

function rocaCueva(variante) {
    const seed = 5200 + variante * 67;
    const l = new Lienzo(T, T);
    const fbm = ruidoFractal(seed, 3, 3);
    const gr = grano(seed + 1);
    const r = rng(seed + 3);
    // Fondo de roca oscura (las grietas entre las lajas)
    rellenarRampa(l, fbm, ['tinta', 'gris0', 'piedra0', 'gris0', 'piedra1'], [0.32, 0.46, 0.6, 0.74], 0.03);
    // Grandes lajas angulosas que cubren casi todo
    for (let i = 0; i < 7; i++) {
        const c = new Lienzo(46, 42);
        const w = 24 + Math.floor(r() * 10), h = 19 + Math.floor(r() * 9);
        const x0 = 9 + Math.floor(r() * 2), y0 = 10 + Math.floor(r() * 2);
        const p = () => Math.floor((r() - 0.5) * 5);
        const pts = [
            [x0 + 4 + p(), y0 + p()], [x0 + w - 6 + p(), y0 + p()], [x0 + w + p(), y0 + 5 + p()],
            [x0 + w + p(), y0 + h - 5 + p()], [x0 + w - 5 + p(), y0 + h + p()], [x0 + 5 + p(), y0 + h + p()],
            [x0 + p(), y0 + h - 5 + p()], [x0 + p(), y0 + 5 + p()]
        ];
        c.poligono(pts, 'crema');
        c.volumen(['tinta', 'piedra0', 'gris0', 'gris1', 'piedra1', 'gris1'], { radio: 8, dither: 0.42, sesgo: 0.05 });
        // bisel: luz arriba-izquierda, sombra abajo-derecha
        const copia = c.copia();
        for (let y = 0; y < 42; y++) {
            for (let x = 0; x < 46; x++) {
                if (!copia.hay(x, y)) continue;
                const luz = !copia.hay(x, y - 1) || !copia.hay(x - 1, y);
                const sombra = !copia.hay(x, y + 1) || !copia.hay(x + 1, y);
                if (luz && !sombra) c.px(x, y, (x + y) % 3 === 0 ? 'piedra2' : 'gris2');
                else if (sombra && !luz) c.px(x, y, 'tinta');
            }
        }
        // grieta interna ocasional
        if (i % 2 === 0) {
            let gx = x0 + 8 + Math.floor(r() * (w - 16)), gy = y0 + 4;
            for (let k = 0; k < h - 8; k++) {
                if (c.hay(gx, gy + k)) c.px(gx, gy + k, 'tinta');
                if (k % 4 === 2) gx += r() > 0.5 ? 1 : -1;
            }
        }
        sello(l, c, Math.floor(r() * T), Math.floor(r() * T));
    }
    // Motas de mineral
    for (let i = 0; i < 8; i++) {
        const x = Math.floor(r() * T), y = Math.floor(r() * T);
        px(l, x, y, i % 3 === 0 ? 'piedra3' : 'piedra2');
        if (i % 4 === 0) px(l, x, y, 'gris3');
    }
    for (let y = 0; y < T; y++) {
        for (let x = 0; x < T; x++) {
            const g = gr(x + 17, y + 9);
            if (g > 0.975) px(l, x, y, 'piedra1');
            else if (g < 0.03) px(l, x, y, 'tinta');
        }
    }
    return l;
}

// ---------------------------------------------------------------------------
// ARENA DE FONDO MARINO (2 variantes): arena húmeda con tinte teal, conchitas
// ---------------------------------------------------------------------------

function arenaFondoMarino(variante) {
    const seed = 5300 + variante * 47;
    const l = new Lienzo(T, T);
    const fbm = normalizarRuido(ruidoFractal(seed, 3, 3), 0.5, 0.14);
    const fbmT = normalizarRuido(ruidoPeriodico(seed + 9, 2), 0.5, 0.16);
    const gr = grano(seed + 1);
    const r = rng(seed + 3);
    rellenarRampa(l, fbm, ['agua2', 'arena0', 'arena1', 'arena2'], [0.35, 0.5, 0.66], 0.034);
    const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let y = 0; y < T; y++) {
        for (let x = 0; x < T; x++) {
            const t = fbmT(x, y);
            const umbral = (bayer[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
            const c = l.colorEn(x, y);
            if (!c) continue;
            // Velo teal del agua sobre la arena húmeda (dither ordenado)
            const d = Math.min(1, Math.max(0, (t - 0.38) * 3.0));
            if (umbral < d * 0.62) {
                l.px(x, y, c[0] > 0xd0 ? 'agua3' : (c[0] > 0xa0 ? 'agua2' : 'agua1'));
            } else if (t < 0.34) {
                const e = Math.min(1, (0.34 - t) * 3.0);
                if (umbral < e * 0.4) l.px(x, y, c[0] > 0xb0 ? 'arena0' : 'agua2');
            }
            const g = gr(x + 11, y + 19);
            if (g > 0.97) px(l, x, y, 'agua4');
            else if (g < 0.03) px(l, x, y, 'agua1');
            else if (g > 0.94 && (x + 2 * y) % 5 === 0) px(l, x, y, 'arena2');
        }
    }
    // Ondas suaves de arena
    for (let i = 0; i < 3; i++) {
        const base = 8 + i * 21 + r() * 5;
        const fase = r() * T;
        const x0 = Math.floor(r() * T), x1 = x0 + 26 + Math.floor(r() * 16);
        for (let x = x0; x <= x1; x++) {
            const u = (x - x0) / (x1 - x0);
            const env = Math.sin(Math.PI * u);
            const y = Math.round(base + 2.0 * Math.sin(((x + fase) / 24) * Math.PI * 2) * env);
            if (env > 0.35) {
                px(l, x, y, 'agua3');
                if (env > 0.65) px(l, x, y - 1, 'arena2');
            }
        }
    }
    // Conchitas y guijarros
    for (let i = 0; i < 3; i++) {
        const c = new Lienzo(9, 9);
        if (i % 2 === 0) {
            c.px(4, 3, 'crema'); c.px(3, 4, 'crema'); c.px(5, 4, 'crema'); c.px(4, 4, 'rosa');
            c.px(3, 5, 'piel2'); c.px(5, 5, 'arena1'); c.px(4, 5, 'arena1'); c.px(4, 6, 'agua2');
        } else {
            c.rect(3, 4, 4, 2, 'gris2');
            c.px(3, 4, 'gris4'); c.px(4, 4, 'gris3'); c.px(6, 5, 'gris0'); c.px(4, 6, 'agua1');
        }
        sello(l, c, Math.floor(r() * T), Math.floor(r() * T));
    }
    for (const [x, y] of [[14, 16], [40, 34], [52, 52]]) {
        px(l, x, y, 'agua4'); px(l, x + 1, y, 'crema');
    }
    return l;
}

// ---------------------------------------------------------------------------
// MUSGO DE MAREA (2 variantes): algas y musgo teal oscuro bajo el agua
// ---------------------------------------------------------------------------

function musgoMarea(variante) {
    const seed = 5400 + variante * 53;
    const l = new Lienzo(T, T);
    const fbm = ruidoFractal(seed, 3, 3);
    const fbmL = ruidoFractal(seed + 13, 2, 2);
    const gr = grano(seed + 1);
    const r = rng(seed + 3);
    const campo = (x, y) => fbm(x, y) * 0.62 + fbmL(x, y) * 0.38;
    rellenarRampa(l, campo, ['agua1', 'hoja0', 'jade0', 'hoja1', 'jade1'], [0.36, 0.47, 0.58, 0.7], 0.036);
    const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let y = 0; y < T; y++) {
        for (let x = 0; x < T; x++) {
            const v = campo(x, y);
            const umbral = (bayer[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
            const c = l.colorEn(x, y);
            if (!c) continue;
            // claros de alga viva
            if (v > 0.64) {
                const d = Math.min(1, (v - 0.64) * 3.6);
                if (umbral < d * 0.5) {
                    l.px(x, y, c[1] > 0x60 ? 'jade1' : 'hoja2');
                }
                if (v > 0.78 && umbral < (v - 0.78) * 2.4) l.px(x, y, 'hoja3');
            }
            // hondonadas azul profundo
            if (v < 0.36) {
                const d = Math.min(1, (0.36 - v) * 3.8);
                if (umbral < d * 0.55) l.px(x, y, 'agua0');
            }
            const g = gr(x + 9, y + 21);
            if (g > 0.972) px(l, x, y, 'jade1');
            else if (g < 0.028) px(l, x, y, 'agua0');
        }
    }
    // Cáusticas de agua: arcos tenues azul claro
    for (let i = 0; i < 5; i++) {
        const cx = Math.floor(r() * T), cy = Math.floor(r() * T);
        const largo = 5 + Math.floor(r() * 5);
        for (let k = -largo; k <= largo; k++) {
            const y = cy + Math.round((k * k) / (largo * 1.8));
            if (Math.abs(k) < largo - 1) px(l, cx + k, y, 'agua2');
            if (Math.abs(k) < largo - 2) px(l, cx + k, y - 1, 'agua3');
        }
    }
    // Matitas de alga
    for (let i = 0; i < 6; i++) {
        const c = new Lienzo(9, 9);
        c.px(4, 5, 'hoja0'); c.px(4, 4, 'jade0'); c.px(4, 3, 'jade1'); c.px(5, 3, 'hoja2');
        c.px(3, 5, 'jade0'); c.px(5, 5, 'hoja1'); c.px(3, 4, 'hoja1'); c.px(5, 6, 'agua0');
        if (i % 2 === 0) c.px(4, 2, 'hoja3');
        sello(l, c, Math.floor(r() * T), Math.floor(r() * T));
    }
    for (let i = 0; i < 4; i++) {
        px(l, Math.floor(r() * T), Math.floor(r() * T), 'agua4');
        px(l, Math.floor(r() * T), Math.floor(r() * T), 'jade1');
    }
    return l;
}

// ---------------------------------------------------------------------------
// TARIMA DE MADERA (2 variantes): tablones / bambú desgastados
// ---------------------------------------------------------------------------

function tablonesCanopia(variante) {
    const seed = 5500 + variante * 41;
    const l = new Lienzo(T, T);
    const gr = grano(seed + 1);
    const r = rng(seed + 3);
    // 4 tablones horizontales de 14 px + junta de 2 px (y=0..1, 16..17, 32..33, 48..49)
    const tonos = [
        ['tierra1', 'tierra2', 'arena1', 'arena2'],
        ['tierra1', 'tierra1', 'tierra2', 'arena1'],
        ['tierra0', 'tierra1', 'tierra2', 'arena1'],
        ['tierra1', 'tierra2', 'tierra2', 'arena2']
    ];
    const juntas = variante === 0 ? [18, 44, 8, 30] : [38, 12, 52, 22];
    for (let fila = 0; fila < 4; fila++) {
        const y0 = fila * 16 + 2;
        const y1 = fila * 16 + 15;
        for (let y = y0; y <= y1; y++) {
            for (let x = 0; x < T; x++) {
                // espacio de junta vertical en el tablón
                let esJunta = Math.abs(x - juntas[fila]) <= 0;
                if (variante === 1 && fila === 2) {
                    esJunta = esJunta || Math.abs(x - ((juntas[fila] + 24) % T)) <= 0;
                }
                let col = tonos[fila][1];
                const veta = Math.sin((x + fila * 13) * 0.33 + y * 1.1);
                if (veta > 0.55) col = tonos[fila][2];
                else if (veta < -0.6) col = tonos[fila][0];
                // tablón grisáceo desgastado
                if (variante === 1 && fila === 2) {
                    col = veta > 0.4 ? 'gris2' : veta < -0.5 ? 'gris1' : 'gris1';
                    if (veta > 0.1 && veta < 0.55) col = 'gris2';
                }
                // sombra en el borde inferior, luz arriba
                if (y === y1) col = 'tierra0';
                else if (y === y1 - 1) col = tonos[fila][0];
                else if (y === y0) col = tonos[fila][3];
                else if (y === y0 + 1 && (x + fila) % 3 !== 0) col = tonos[fila][2];
                if (esJunta) col = y === y1 ? 'tierra0' : 'tierra0';
                if (esJunta && y === y0) col = 'arena1';
                l.px(x, y, col);
            }
        }
        // juntas horizontales (fondo oscuro)
        for (const y of [fila * 16, fila * 16 + 1]) {
            for (let x = 0; x < T; x++) {
                l.px(x, (y + T) % T, y % 16 === 0 ? (x % 4 === 0 ? 'tierra1' : 'tierra0') : 'tinta');
            }
        }
        // clavos junto a las juntas
        for (const [nx, ny] of [[juntas[fila] - 2, y0 + 2], [juntas[fila] + 2, y0 + 2], [juntas[fila] - 2, y1 - 2], [juntas[fila] + 2, y1 - 2]]) {
            const xx = (nx + T) % T, yy = ny;
            l.px(xx, yy, gr(xx, yy) > 0.5 ? 'gris2' : 'piedra2');
            l.px(xx, yy + 1, 'tierra0');
        }
    }
    // Vetas y grietas finas
    for (let i = 0; i < 8; i++) {
        const fila = Math.floor(r() * 4);
        const x = Math.floor(r() * T);
        const y = fila * 16 + 4 + Math.floor(r() * 8);
        const largo = 4 + Math.floor(r() * 6);
        for (let k = 0; k < largo; k++) {
            const xx = (x + k) % T;
            if (l.hay(xx, y)) l.px(xx, y, 'tierra1');
        }
    }
    // Musgo en las juntas y esquinas (hoja2/3)
    const musgo = [[6, 15], [7, 15], [33, 31], [34, 31], [52, 47], [12, 63], [13, 63]];
    for (const [mx, my] of musgo) {
        if (r() > 0.35) {
            l.px(mx, my, 'hoja2');
            l.px(mx + 1, my, 'hoja3');
            l.px(mx, (my + 1) % T, 'hoja1');
        }
    }
    if (variante === 1) {
        // parche de reparación con tablón atravesado
        for (let k = 0; k < 12; k++) {
            l.px((26 + k) % T, 38 + (k % 2 === 0 ? 0 : 1), 'arena2');
        }
        l.px(26, 41, 'tierra0');
    }
    return l;
}

// ---------------------------------------------------------------------------
// PUENTE DE CUERDA (1 variante): tablones sobre abismo y cuerdas laterales
// ---------------------------------------------------------------------------

function puenteCuerda() {
    const l = new Lienzo(T, T);
    const r = rng(5601);
    // Fondo oscuro entre los tablones (abismo / agua profunda)
    for (let y = 0; y < T; y++) {
        for (let x = 0; x < T; x++) {
            let col = 'agua0';
            if (((x + 2 * y) % 4 === 0) && (x > 10 && x < 54)) col = 'hoja0';
            if (x < 8 || x > 56) col = 'hoja0';
            l.px(x, y, col);
        }
    }
    // Cuerdas laterales gruesas (twist de dos cabos)
    for (const x0 of [2, 54]) {
        for (let y = 0; y < T; y++) {
            for (let k = 0; k < 7; k++) {
                const x = x0 + k;
                const giro = ((y + k * 2) % 8);
                let col = 'tierra1';
                if (giro < 2) col = 'arena1';
                else if (giro < 4) col = 'tierra2';
                else if (giro < 6) col = 'tierra1';
                else col = 'tierra0';
                if (k === 0 || k === 6) col = giro < 3 ? 'arena2' : 'tierra0';
                l.px(x, y, col);
            }
        }
        // nudos gruesos cada 32 px
        for (const ny of [8, 40]) {
            for (let dy = -2; dy <= 2; dy++) {
                for (let dx = -1; dx <= 7; dx++) {
                    const x = x0 + dx, y = (ny + dy + T) % T;
                    l.px(x, y, dy <= -1 ? 'arena1' : dy === 0 ? 'tierra2' : 'tierra0');
                }
            }
            l.px(x0 + 3, (ny - 1 + T) % T, 'arena2');
            l.px(x0 + 4, (ny - 1 + T) % T, 'arena2');
            l.px(x0, (ny + 2 + T) % T, 'tinta');
            l.px(x0 + 6, (ny + 2 + T) % T, 'tinta');
        }
    }
    // Cuerda de amarre horizontal bajo los tablones (se ve en los huecos)
    for (const y of [7, 18, 29, 40, 51, 62]) {
        for (let x = 8; x <= 55; x++) {
            l.px(x, y, l.hay(x, y) && (l.colorEn(x, y)[0] === 0x0c) ? 'tierra1' : 'tierra0');
        }
    }
    // Tablones atravesados (6 slats, 5-6 px de alto, huecos de 4-5 px)
    const slats = [[1, 5], [12, 5], [23, 5], [34, 5], [45, 5], [56, 6]];
    const tonos = [['tierra0', 'tierra1', 'tierra2', 'arena1'], ['tierra0', 'tierra1', 'arena1', 'arena2'], ['tierra0', 'tierra1', 'tierra2', 'arena1']];
    slats.forEach(([y0, h], i) => {
        const t = tonos[i % 3];
        const xa = 10 + (i % 2), xb = 52 - (i % 3);
        for (let y = y0; y < y0 + h; y++) {
            for (let x = xa; x <= xb; x++) {
                let col = t[1];
                const v = (x + i * 5 + (y - y0) * 2) % 11;
                if (v === 0 || v === 4) col = t[2];
                if (v === 7) col = t[0];
                if (y === y0) col = t[3];
                if (y === y0 + h - 1) col = t[0];
                // extremos irregulares
                if ((x === xa && i % 2 === 0) || (x === xb && i % 3 === 0)) col = t[0];
                l.px(x, y, col);
            }
        }
        // clavos en los extremos
        for (const x of [xa + 2, xb - 2]) {
            l.px(x, y0 + 2, 'gris3');
            l.px(x, y0 + 3, 'piedra1');
        }
        // sombra bajo el tablón
        for (let x = xa; x <= xb; x++) {
            const yy = (y0 + h) % T;
            if (l.hay(x, yy) && l.colorEn(x, yy)[0] === 0x0c) l.px(x, yy, 'tinta');
        }
    });
    // Briznas de cuerda sueltas
    for (const [x, y] of [[9, 10], [9, 11], [53, 30], [53, 31], [9, 43], [8, 54]]) {
        if (l.hay(x, y)) l.px(x, y, 'arena1');
    }
    return l;
}

// ---------------------------------------------------------------------------
// ROCA DE ACANTILADO (2 variantes): piedra clara cálida de losas elevadas
// ---------------------------------------------------------------------------

function rocaAcantilado(variante) {
    const seed = 5700 + variante * 61;
    const l = new Lienzo(T, T);
    const fbm = ruidoFractal(seed, 3, 3);
    const fbmW = ruidoPeriodico(seed + 9, 2);
    const gr = grano(seed + 1);
    const r = rng(seed + 3);
    rellenarRampa(l, fbm, ['piedra1', 'piedra2', 'piedra3', 'piedra3', 'piedra4', 'crema'], [0.34, 0.46, 0.58, 0.7, 0.82], 0.024);
    // Estratos: bandas horizontales suaves con luz y sombra
    for (let i = 0; i < 4; i++) {
        const y0 = 6 + i * 15 + (variante ? 4 : 0);
        const fase = r() * T;
        for (let x = 0; x < T; x++) {
            const y = Math.round(y0 + 2.4 * Math.sin(((x + fase) / 32) * Math.PI * 2));
            px(l, x, y, 'piedra1');
            px(l, x, y + 1, 'piedra2');
            if ((x + i) % 5 !== 0) px(l, x, y - 1, 'piedra4');
        }
    }
    // Manchas arenosas cálidas
    for (let y = 0; y < T; y++) {
        for (let x = 0; x < T; x++) {
            const t = fbmW(x + 11, y + 17);
            if (t > 0.6) {
                const d = Math.min(1, (t - 0.6) * 4.6);
                const umbral = ((x & 1) + 2 * (y & 1)) / 4;
                if (umbral < d * 0.55) {
                    const c = l.colorEn(x, y);
                    if (c && c[0] > 0xa8) l.px(x, y, (x + y) & 1 ? 'arena2' : 'arena1');
                }
            }
        }
    }
    // Grietas quebradizas
    for (let i = 0; i < 2 + variante; i++) {
        let x = Math.floor(r() * T), y = Math.floor(r() * T);
        const largo = 12 + Math.floor(r() * 10);
        let dx = r() > 0.5 ? 1 : -1;
        for (let k = 0; k < largo; k++) {
            px(l, x, y, 'piedra1');
            px(l, x, y + 1, 'piedra0');
            if (k % 3 === 1) px(l, x, y - 1, 'crema');
            x += dx;
            if (r() > 0.55) y += r() > 0.5 ? 1 : -1;
            if (r() > 0.82) dx = -dx;
        }
    }
    // Desconchones y motas
    for (let i = 0; i < 10; i++) {
        const x = Math.floor(r() * T), y = Math.floor(r() * T);
        px(l, x, y, i % 2 === 0 ? 'crema' : 'piedra2');
        if (i % 3 === 0) px(l, x + 1, y, 'piedra3');
    }
    // Grano
    for (let y = 0; y < T; y++) {
        for (let x = 0; x < T; x++) {
            const g = gr(x + 29, y + 7);
            if (g > 0.975) px(l, x, y, 'crema');
            else if (g < 0.03) px(l, x, y, 'piedra1');
        }
    }
    // Musgo ralo en las grietas
    for (const [x, y] of [[12, 22], [13, 22], [13, 23], [44, 40], [45, 40], [45, 41], [30, 54], [31, 55]]) {
        px(l, x + (variante ? 7 : 0), y + (variante ? 3 : 0), 'hoja2');
        px(l, x + 1 + (variante ? 7 : 0), y + (variante ? 3 : 0), 'hoja3');
    }
    return l;
}

// ---------------------------------------------------------------------------
// API del módulo
// ---------------------------------------------------------------------------

export const SUELOS = {
    agua: (f) => aguaFotograma(f),
    arena,
    pasto,
    pastoFlorido,
    camino,
    losaTemplo,
    musgoJungla,
    sabana,
    bosqueAmbar,
    sueloCueva,
    rocaCueva,
    arenaFondoMarino,
    musgoMarea,
    tablonesCanopia,
    puenteCuerda,
    rocaAcantilado
};
