/**
 * ICONOS DE INVENTARIO (64x64, el dibujo ocupa unos 44 px centrados) Y FAVICONO.
 *
 * Son también lo que se ve en el suelo cuando el objeto está tirado, así que la silueta
 * tiene que leerse a la primera: mochila de viajero, melocotón, plátano y moneda de jade.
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

/** Pinta una máscara (cualquier color opaco) con una rampa de volumen. */
function deVolumen(mask, rampa, opciones) {
    mask.volumen(rampa, opciones);
    return mask;
}

// ---------------------------------------------------------------------------
// 40201 · MOCHILA DE VIAJERO
// ---------------------------------------------------------------------------

export function mochila() {
    const arte = new Lienzo(64, 64);

    // Asa superior (se asoma por detrás de la solapa).
    const asa = new Lienzo(64, 64);
    asa.trazo(bezier([[24, 25], [24, 13], [32, 10], [40, 13], [40, 25]], 28), 'crema', 4);
    deVolumen(asa, ['tierra0', 'tierra1', 'tierra2', 'arena1', 'arena2'], { radio: 3, dither: 0.3 });
    arte.poner(asa.contorno('tinta'));
    arte.poner(asa);

    // Cuerpo de cuero.
    const cuerpo = new Lienzo(64, 64);
    cuerpo.rectRedondo(15, 23, 34, 32, 7, 'crema');
    deVolumen(cuerpo, ['tierra0', 'tierra1', 'tierra1', 'tierra2', 'arena1'], { radio: 7, dither: 0.45 });

    // Panel de tejido trenzado en el frente.
    const tejido = new Lienzo(64, 64);
    const panel = new Lienzo(64, 64);
    panel.rectRedondo(20, 32, 24, 18, 3, 'crema');
    for (let y = 30; y < 54; y++) {
        for (let x = 18; x < 48; x++) {
            if (!panel.hay(x, y) || !cuerpo.hay(x, y)) {
                continue;
            }
            const trama = (Math.floor(x / 2) + Math.floor(y / 2)) % 2;
            let col = trama === 0 ? 'arena1' : 'arena2';
            if (y > 46) {
                col = trama === 0 ? 'tierra2' : 'arena1';
            }
            tejido.px(x, y, col);
            // Bordes del panel: costura oscura arriba-izquierda y luz abajo-derecha.
            const bordeX = x === 20 || x === 43;
            const bordeY = y === 32 || y === 49;
            if (bordeX || bordeY) {
                const claro = (bordeX && x === 43) || (bordeY && y === 49);
                tejido.px(x, y, claro ? 'arena3' : 'tierra1');
            }
        }
    }
    // Puntadas del panel.
    for (let x = 22; x <= 41; x += 3) {
        tejido.px(x, 34, 'arena3');
        tejido.px(x, 48, 'tierra1');
    }
    cuerpo.poner(tejido);

    // Bolsillos laterales.
    for (const [bx, by] of [[9, 34], [46, 34]]) {
        const bolsillo = new Lienzo(64, 64);
        bolsillo.rectRedondo(bx, by, 9, 16, 3, 'crema');
        deVolumen(bolsillo, ['tierra0', 'tierra1', 'tierra2', 'arena1', 'arena2'], { radio: 4, dither: 0.35 });
        // Solapa del bolsillo.
        bolsillo.rect(bx + 1, by + 1, 7, 4, 'tierra2');
        bolsillo.rect(bx + 1, by + 1, 7, 1, 'arena2');
        bolsillo.rect(bx + 1, by + 4, 7, 1, 'tierra0');
        bolsillo.px(bx + 4, by + 5, 'oro2');
        bolsillo.px(bx + 4, by + 6, 'oro1');
        conCerco(arte, bolsillo);
    }
    conCerco(arte, cuerpo);

    // Solapa redondeada con punta inferior.
    const solapa = new Lienzo(64, 64);
    solapa.poligono([
        [13, 30], [15, 23], [21, 18], [32, 16], [43, 18], [49, 23], [51, 30],
        [51, 33], [44, 36], [37, 39], [32, 43], [27, 39], [20, 36], [13, 33]
    ], 'crema');
    deVolumen(solapa, ['tierra0', 'tierra1', 'tierra2', 'arena1', 'arena2'], { radio: 6, dither: 0.42 });
    // Puntadas siguiendo el borde de la solapa.
    const bordeSolapa = bezier([[15, 31], [22, 35], [28, 38], [32, 40]], 26);
    const bordeSolapa2 = bezier([[32, 40], [36, 38], [42, 35], [49, 31]], 26);
    for (let i = 1; i < bordeSolapa.length - 1; i += 3) {
        solapa.px(Math.round(bordeSolapa[i][0]), Math.round(bordeSolapa[i][1] - 1), 'crema');
        solapa.px(Math.round(bordeSolapa2[i][0]), Math.round(bordeSolapa2[i][1] - 1), 'crema');
    }
    // Brillo del borde superior de la solapa.
    for (let x = 19; x <= 45; x++) {
        const y = Math.round(18 + Math.pow((x - 32) / 13, 2) * 3);
        if (solapa.hay(x, y) && solapa.hay(x, y - 1)) {
            solapa.px(x, y, 'arena2');
        }
    }
    conCerco(arte, solapa);

    // Correas verticales con hebillas doradas.
    for (const [sx, bx] of [[21, 20], [39, 38]]) {
        const correa = new Lienzo(64, 64);
        correa.rectRedondo(sx, 19, 4, 29, 2, 'crema');
        deVolumen(correa, ['tierra0', 'tierra1', 'tierra2', 'arena1'], { radio: 2, dither: 0.2 });
        conCerco(arte, correa);
        // Hebilla.
        const hb = new Lienzo(64, 64);
        hb.rect(bx, 32, 6, 6, 'oro2');
        hb.rect(bx, 32, 4, 2, 'oro3');
        hb.rect(bx + 4, 36, 2, 2, 'oro1');
        hb.rect(bx + 2, 34, 2, 2, 'oro0');
        hb.px(bx, 37, 'oro0');
        conCerco(arte, hb);
        // Punta de la correa con ojales.
        arte.rect(sx + 1, 40, 2, 1, 'tierra0');
        arte.rect(sx + 1, 43, 2, 1, 'tierra0');
    }

    // Cierre central: broche redondo de jade engastado en oro.
    const broche = new Lienzo(64, 64);
    broche.disco(32, 41, 4.6, 'oro1');
    broche.disco(32, 41, 3.8, 'oro2');
    broche.disco(31.4, 40.4, 2.2, 'oro3');
    broche.disco(32, 41, 1.8, 'jade1');
    broche.px(31, 40, 'hoja5');
    broche.px(32, 42, 'jade0');
    arte.poner(broche.contorno('tinta'));
    arte.poner(broche);

    return contornear(arte);
}

// ---------------------------------------------------------------------------
// 40202 · MELOCOTÓN
// ---------------------------------------------------------------------------

export function melocoton() {
    const arte = new Lienzo(64, 64);

    // Hoja grande en la parte superior derecha.
    const hoja = new Lienzo(64, 64);
    const bordeSup = bezier([[34, 17], [39, 7], [50, 5], [56, 12]], 30);
    const bordeInf = bezier([[56, 12], [52, 18], [42, 20], [34, 17]], 30);
    hoja.poligono(bordeSup.concat(bordeInf.slice(1, -1)), 'crema');
    hoja.volumen(['hoja0', 'hoja1', 'hoja2', 'hoja3', 'hoja4'], { radio: 5, dither: 0.4 });
    // Nervio central y nervios laterales.
    for (let i = 0; i < bordeSup.length; i += 1) {
        if (i < bordeSup.length * 0.86) {
            hoja.px(Math.round(bordeSup[i][0] * 0.5 + bordeInf[Math.min(bordeInf.length - 1, i + 10)][0] * 0.5), Math.round(bordeSup[i][1] * 0.5 + bordeInf[Math.min(bordeInf.length - 1, i + 10)][1] * 0.5), 'hoja4');
        }
    }
    for (const k of [8, 14, 20]) {
        const a = bordeSup[k], b = bordeInf[Math.min(bordeInf.length - 1, k + 10)];
        const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
        hoja.linea(mx, my, mx + 2, my - 3, 'hoja4', 1);
        hoja.linea(mx, my, mx + 2, my + 2, 'hoja1', 1);
    }
    // Tallo.
    const tallo = new Lienzo(64, 64);
    tallo.trazo([[32, 22], [33, 18], [34, 15]], 'crema', 3);
    deVolumen(tallo, ['tierra0', 'tierra1', 'tierra2', 'arena1'], { radio: 2, dither: 0.2 });
    arte.poner(hoja.contorno('tinta'));
    arte.poner(hoja);
    arte.poner(tallo.contorno('tinta'));
    arte.poner(tallo);

    // Cuerpo del melocotón: dos lóbulos que dejan una hendidura arriba y abajo.
    const fruta = new Lienzo(64, 64);
    fruta.elipse(25.5, 36.5, 11.4, 16.8, 'crema');
    fruta.elipse(36.5, 36.5, 11.4, 16.8, 'crema');
    fruta.volumen(['rojo0', 'rojo1', 'rojo1', 'rojo2', 'oro3', 'crema'], { radio: 11, dither: 0.4, sesgo: 0.02 });
    // Rubor rojizo en el lóbulo derecho (manchitas ordenadas).
    for (let y = 20; y < 54; y++) {
        for (let x = 30; x < 50; x++) {
            if (!fruta.hay(x, y)) {
                continue;
            }
            const d = Math.hypot((x - 40) / 7.5, (y - 38) / 12);
            if (d < 1 && ((x + y) % 2 === 0 || d < 0.55)) {
                fruta.px(x, y, d < 0.35 ? 'rojo1' : 'rojo2');
            }
        }
    }
    // Hendidura central.
    const pliegue = bezier([[32, 21], [28, 32], [32, 41], [35, 47], [33, 52]], 44);
    for (let i = 0; i < pliegue.length; i++) {
        const [x, y] = pliegue[i];
        fruta.px(Math.round(x), Math.round(y), i < 6 ? 'rojo0' : 'rojo1');
        if (i > 3 && i < pliegue.length - 2) {
            fruta.px(Math.round(x) - 1, Math.round(y), 'oro3');
            fruta.px(Math.round(x) + 1, Math.round(y), 'rojo0');
        }
    }
    // Brillo suave en el lóbulo izquierdo.
    for (let y = 24; y <= 34; y++) {
        for (let x = 18; x <= 26; x++) {
            const d = Math.hypot((x - 22) / 4.4, (y - 29) / 6);
            if (d < 1 && fruta.hay(x, y) && (x + y) % 2 === 0) {
                fruta.px(x, y, 'crema');
            }
        }
    }
    // Puntitos de la piel.
    const r = rng(6202);
    for (let i = 0; i < 14; i++) {
        const x = 16 + Math.floor(r() * 32);
        const y = 23 + Math.floor(r() * 28);
        if (fruta.hay(x, y)) {
            const c = fruta.colorEn(x, y);
            if (c && c[0] > 200) {
                fruta.px(x, y, 'oro3');
            }
        }
    }
    conCerco(arte, fruta);
    return contornear(arte);
}

// ---------------------------------------------------------------------------
// 40203 · PLÁTANO
// ---------------------------------------------------------------------------

export function platano() {
    const arte = new Lienzo(64, 64);
    const espina = bezier([[17, 30], [22, 51], [42, 50], [48, 25]], 80);
    const cuerpo = new Lienzo(64, 64);
    for (let i = 0; i < espina.length; i++) {
        const t = i / (espina.length - 1);
        const r = 1.5 + 3.7 * Math.pow(Math.sin(Math.PI * t), 0.55);
        cuerpo.disco(espina[i][0], espina[i][1], r, 'crema');
    }
    cuerpo.volumen(['oro0', 'oro1', 'oro2', 'oro3', 'crema'], { radio: 7, dither: 0.32 });
    // Arista interior (la cara de dentro de la curva, en sombra).
    for (let i = 10; i < espina.length - 10; i++) {
        const [x, y] = espina[i];
        const [xn, yn] = espina[Math.min(espina.length - 1, i + 1)];
        let tx = xn - x, ty = yn - y;
        const tl = Math.hypot(tx, ty) || 1;
        tx /= tl; ty /= tl;
        // Hacia dentro de la curva (el centro de curvatura queda arriba-derecha).
        const dentroX = -ty, dentroY = tx;
        if (i % 2 === 0) {
            cuerpo.px(Math.round(x + dentroX * 2.2), Math.round(y + dentroY * 0.5), 'oro1');
        }
        if (i % 3 === 0) {
            cuerpo.px(Math.round(x - dentroX * 2.4 - 1), Math.round(y - dentroY * 1.6), 'crema');
        }
    }
    // Brillo alargado en la parte alta de la curva.
    for (const [x, y] of [[26, 46], [29, 47], [32, 48], [35, 48], [38, 47], [41, 46]]) {
        if (cuerpo.hay(x, y)) {
            cuerpo.px(x, y, 'crema');
            cuerpo.px(x, y + 1, 'oro3');
        }
    }
    conCerco(arte, cuerpo);
    // Rabo (arriba a la izquierda) y punta (arriba a la derecha).
    const rabo = new Lienzo(64, 64);
    rabo.trazo([[16, 29], [13, 24], [12, 20]], 'crema', 3);
    deVolumen(rabo, ['tierra0', 'tierra1', 'tierra2', 'arena1'], { radio: 2, dither: 0.2 });
    arte.poner(rabo.contorno('tinta'));
    arte.poner(rabo);
    const punta = new Lienzo(64, 64);
    punta.trazo([[48, 25], [50, 20]], 'crema', 2.6);
    deVolumen(punta, ['tierra0', 'tierra1', 'tierra2'], { radio: 2, dither: 0.2 });
    arte.poner(punta.contorno('tinta'));
    arte.poner(punta);
    return contornear(arte);
}

// ---------------------------------------------------------------------------
// 40204 · MONEDA DE JADE
// ---------------------------------------------------------------------------

export function monedaJade() {
    const arte = new Lienzo(64, 64);
    const cx = 32, cy = 32;
    const moneda = new Lienzo(64, 64);
    moneda.disco(cx, cy, 20.6, 'crema');
    moneda.volumen(['hoja0', 'hoja1', 'jade0', 'jade0', 'jade1', 'hoja4'], { radio: 14, dither: 0.42, sesgo: 0.03 });

    // Cerco exterior en relieve: luz arriba-izquierda, sombra abajo-derecha.
    for (let y = 0; y < 64; y++) {
        for (let x = 0; x < 64; x++) {
            if (!moneda.hay(x, y)) {
                continue;
            }
            const dx = x - cx, dy = y - cy;
            const d = Math.hypot(dx, dy);
            const luz = (dx + dy) / (d || 1); // negativo arriba-izquierda
            if (d > 17.6 && d <= 18.6) {
                moneda.px(x, y, luz < 0 ? 'hoja1' : 'hoja4');
            } else if (d > 18.6 && d <= 20.7) {
                if (luz < -0.45) {
                    moneda.px(x, y, (d > 19.2 && (x + y) % 2 === 0) ? 'hoja4' : 'jade1');
                } else if (luz > 0.45) {
                    moneda.px(x, y, 'hoja0');
                }
            }
            // Anillo interior (entre el cerco y el agujero).
            if (d > 15.6 && d <= 16.6 && luz > 0.2) {
                moneda.px(x, y, 'hoja5');
            }
        }
    }
    // Muescas talladas en los cuatro puntos cardinales (marcas originales).
    const marcas = [[0, -17], [0, 17], [-17, 0], [17, 0], [-12, -12], [12, 12], [-12, 12], [12, -12]];
    for (const [dx, dy] of marcas) {
        moneda.px(cx + dx, cy + dy, 'hoja1');
        moneda.px(cx + dx + 1, cy + dy, 'jade1');
        moneda.px(cx + dx, cy + dy + 1, 'hoja1');
        moneda.px(cx + dx - 1, cy + dy, 'hoja4');
    }
    // Agujero cuadrado central con las esquinas redondeadas.
    const agujero = (x, y) => {
        const dx = Math.abs(x - 31.5), dy = Math.abs(y - 31.5);
        return dx <= 4.2 && dy <= 4.2 && dx + dy <= 7.4;
    };
    const borde = (x, y) => {
        const dx = Math.abs(x - 31.5), dy = Math.abs(y - 31.5);
        return dx <= 6.4 && dy <= 6.4 && dx + dy <= 10.4;
    };
    // Marco del agujero: luz y sombra opuestas.
    for (let y = 24; y <= 40; y++) {
        for (let x = 24; x <= 40; x++) {
            if (!borde(x, y) || agujero(x, y)) {
                continue;
            }
            const luz = (x - 31.5) + (y - 31.5);
            moneda.px(x, y, luz < 0 ? 'hoja5' : luz > 6 ? 'hoja0' : 'hoja1');
        }
    }
    for (let y = 26; y <= 38; y++) {
        for (let x = 26; x <= 38; x++) {
            if (agujero(x, y)) {
                moneda.borrar(x, y);
            }
        }
    }
    // Brillos: arco especular arriba-izquierda y un destello.
    for (let a = 195; a <= 235; a += 2) {
        const rad = (a * Math.PI) / 180;
        const x = Math.round(cx + Math.cos(rad) * 13.6);
        const y = Math.round(cy + Math.sin(rad) * 13.6);
        moneda.px(x, y, 'crema');
        moneda.px(x, y + 1, 'hoja5');
    }
    moneda.px(17, 22, 'crema');
    moneda.px(18, 22, 'crema');
    moneda.px(17, 23, 'hoja5');
    // Alguna mota de jade más oscura para que no quede plano.
    const r = rng(6404);
    for (let i = 0; i < 12; i++) {
        const a = r() * Math.PI * 2;
        const rr = 8 + r() * 7;
        const x = Math.round(cx + Math.cos(a) * rr);
        const y = Math.round(cy + Math.sin(a) * rr);
        if (moneda.hay(x, y)) {
            const c = moneda.colorEn(x, y);
            if (c && c[1] > 80) {
                moneda.px(x, y, r() > 0.5 ? 'jade0' : 'jade1');
            }
        }
    }
    arte.poner(moneda);
    return contornear(arte);
}

// ---------------------------------------------------------------------------
// FAVICONO: emblema redondo con la cara de Wukong
// ---------------------------------------------------------------------------

export function favicon() {
    const arte = new Lienzo(64, 64);
    const cx = 32, cy = 33;

    // Medallón dorado.
    const medallon = new Lienzo(64, 64);
    medallon.disco(cx, cy, 29.2, 'crema');
    medallon.volumen(['oro0', 'oro1', 'oro1', 'oro2', 'oro3', 'crema'], { radio: 10, dither: 0.35 });
    for (let y = 0; y < 64; y++) {
        for (let x = 0; x < 64; x++) {
            const dx = x - cx, dy = y - cy;
            const d = Math.hypot(dx, dy);
            if (d > 25.4 && d <= 29.2) {
                const luz = (dx + dy) / (d || 1);
                if (d > 27.6) {
                    medallon.px(x, y, luz < 0 ? 'oro3' : luz > 0.35 ? 'oro0' : 'oro1');
                } else if (d <= 26.4) {
                    medallon.px(x, y, luz < -0.1 ? 'oro1' : luz > 0.4 ? 'oro0' : 'oro1');
                }
            }
        }
    }
    // Fondo rojo con rayos de sol.
    for (let y = 0; y < 64; y++) {
        for (let x = 0; x < 64; x++) {
            const dx = x - cx, dy = y - cy;
            const d = Math.hypot(dx, dy);
            if (d <= 25.4) {
                const ang = Math.atan2(dy, dx);
                const rayo = Math.floor(((ang + Math.PI) / (Math.PI * 2)) * 16) % 2 === 0;
                let col = rayo ? 'rojo1' : 'rojo0';
                if (d < 12) {
                    col = rayo ? 'rojo2' : 'rojo1';
                }
                if (Math.abs(d - 25.4) < 1.2) {
                    col = 'rojo0';
                }
                medallon.px(x, y, col);
            }
        }
    }
    arte.poner(medallon);

    // Orejas.
    for (const [ox, oy] of [[12, 36], [52, 36]]) {
        arte.disco(ox, oy, 6.6, 'tinta');
        arte.disco(ox, oy, 5.8, 'piel0');
        arte.disco(ox - 0.4, oy - 0.4, 4.8, 'piel1');
        arte.disco(ox - 1.2, oy - 1.4, 2.2, 'piel2');
        arte.disco(ox + 1.2, oy + 1.2, 2.0, 'piel0');
    }

    // Cabeza de mono con pelaje.
    const cabeza = new Lienzo(64, 64);
    cabeza.elipse(32, 35, 19, 18, 'crema');
    cabeza.volumen(['pelo0', 'pelo0', 'pelo1', 'pelo2', 'pelo3', 'piel0'], { radio: 8, dither: 0.35 });
    arte.poner(cabeza);
    // Mechón de pelo en la coronilla.
    for (const [x, y] of [[29, 16], [30, 15], [31, 14], [32, 13], [33, 14], [34, 15], [35, 16], [32, 15], [33, 16]]) {
        arte.px(x, y, 'pelo3');
        arte.px(x + 1, y + 1, 'pelo2');
    }
    arte.px(31, 14, 'pelo3');
    arte.px(34, 13, 'pelo2');

    // Cara clara (forma de corazón).
    const cara = new Lienzo(64, 64);
    cara.elipse(26, 34, 9.4, 9.2, 'piel0');
    cara.elipse(38, 34, 9.4, 9.2, 'piel0');
    cara.elipse(32, 41, 11.2, 10, 'piel0');
    cara.elipse(25.4, 33.4, 8.6, 8.4, 'piel1');
    cara.elipse(37.4, 33.4, 8.6, 8.4, 'piel1');
    cara.elipse(31.4, 40.2, 10.2, 9, 'piel1');
    // Luz en la frente y mejillas.
    cara.elipse(25, 29, 5.4, 3.2, 'piel2');
    cara.elipse(20.6, 38, 2.4, 3.2, 'piel2');
    cara.elipse(40.6, 38.6, 2.0, 2.6, 'piel2');
    arte.poner(cara);

    // Hocico.
    arte.elipse(32, 43.4, 7.2, 5.6, 'piel0');
    arte.elipse(31.6, 42.8, 6.6, 5.2, 'piel2');
    // Boquita.
    for (const [x, y] of [[28, 45], [29, 46], [30, 47], [31, 47], [32, 47], [33, 47], [34, 47], [35, 46], [36, 45]]) {
        arte.px(x, y, 'tierra1');
    }
    arte.px(29, 44, 'piel0');
    arte.px(30, 43, 'piel0');
    arte.px(34, 43, 'piel0');
    arte.px(35, 44, 'piel0');
    // Ojos grandes y expresivos.
    for (const ox of [26, 38]) {
        arte.elipse(ox, 33.2, 4.1, 4.6, 'tinta');
        arte.elipse(ox, 33.2, 3.4, 3.9, 'crema');
        arte.elipse(ox + (ox > 32 ? 0.4 : -0.2), 33.8, 2.1, 2.6, 'pelo0');
        arte.disco(ox + (ox > 32 ? 0.2 : -0.4), 33.4, 1.3, 'tinta');
        arte.px(ox - 1, 31, 'crema');
        arte.px(ox - 2, 32, 'crema');
    }
    // Cejas.
    for (const [x, y] of [[21, 27], [22, 27], [23, 28], [24, 28], [25, 28], [26, 28], [27, 29], [28, 29], [36, 29], [37, 29], [38, 28], [39, 28], [40, 28], [41, 28], [42, 27], [43, 27]]) {
        arte.px(x, y, 'pelo0');
        arte.px(x, y + 1, 'pelo1');
    }

    // Diadema dorada y su ornamento frontal.
    const diadema = bezier([[15, 29], [22, 23], [42, 23], [49, 29]], 36);
    for (let i = 0; i < diadema.length; i++) {
        const [x, y] = diadema[i];
        arte.px(Math.round(x), Math.round(y), 'oro2');
        arte.px(Math.round(x), Math.round(y) - 1, 'oro3');
        arte.px(Math.round(x), Math.round(y) + 1, 'oro1');
        arte.px(Math.round(x), Math.round(y) + 2, 'oro0');
        if (i % 6 === 0) {
            arte.px(Math.round(x), Math.round(y) - 1, 'crema');
        }
    }
    // Ornamento central: doble voluta dorada.
    const voluta = [[29, 25], [28, 23], [28, 20], [30, 18], [32, 18], [34, 19], [35, 21], [34, 23], [32, 23], [31, 21], [32, 20]];
    for (let k = 0; k < voluta.length; k++) {
        const [x, y] = voluta[k];
        arte.px(x, y, 'oro3');
        arte.px(x - 1, y, 'oro2');
        arte.px(x, y + 1, 'oro1');
    }
    arte.px(31, 17, 'crema');
    arte.px(36, 22, 'oro3');
    arte.px(27, 22, 'oro3');

    // Borde exterior del medallón en tinta.
    const final = new Lienzo(64, 64);
    final.poner(arte.contorno('tinta'));
    final.poner(arte);
    return final;
}

export const INVENTARIO = {
    mochila: { id: 40201, nombre: "traveler's backpack", dibujo: mochila },
    melocoton: { id: 40202, nombre: 'peach', dibujo: melocoton },
    platano: { id: 40203, nombre: 'banana', dibujo: platano },
    monedaJade: { id: 40204, nombre: 'jade coin', dibujo: monedaJade }
};
