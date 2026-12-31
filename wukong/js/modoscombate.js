/**
 * LOS MODOS DE COMBATE, como los botones de Tibia junto al equipo:
 *
 *   - ofensivo / equilibrado / defensivo (uno de los tres): cuánto pegas y cuánto te defiendes
 *   - perseguir: ir detrás del objetivo cuando se aleja
 *   - modo seguro: no poder atacar por error a un jugador sin calavera (puesto de serie)
 *
 * Se mandan al motor (`CLIENT.FIGHT_MODES`) al entrar al mundo y cada vez que cambian, y se
 * recuerdan en este navegador. Lo que significan lo decide el motor: aquí sólo se eligen.
 */

import { CLIENT } from '../../../shared/js/protocol.mjs';

export const MODO = { OFENSIVO: 1, EQUILIBRADO: 2, DEFENSIVO: 3 };

/** Los del motor: equilibrado, sin perseguir, con el modo seguro y la intuición apagados. */
function conJsonDeModos(obj) {
    // La intuición viaja en su propio mensaje y se guarda aparte; `toJSON` mantiene el JSON de los
    // modos de combate con los tres campos de siempre (compatibilidad con clientes/pruebas viejos).
    Object.defineProperty(obj, 'toJSON', {
        value() {
            return { modo: this.modo, perseguir: this.perseguir, seguro: this.seguro };
        },
        enumerable: false
    });
    return obj;
}

export const POR_DEFECTO = Object.freeze(conJsonDeModos({
    modo: MODO.EQUILIBRADO, perseguir: false, seguro: true, intuicion: false
}));

const CLAVE = 'jetyum.modosCombate';

/** Unos modos válidos a partir de lo que sea (lo guardado puede venir roto o ser de otra versión). */
export function normalizar(datos) {
    const d = datos && typeof datos === 'object' ? datos : {};
    const modo = Number(d.modo);
    return conJsonDeModos({
        modo: modo === MODO.OFENSIVO || modo === MODO.DEFENSIVO ? modo : MODO.EQUILIBRADO,
        perseguir: d.perseguir === true,
        seguro: d.seguro !== false,
        intuicion: d.intuicion === true
    });
}

/** El mensaje: `[FIGHT_MODES, modo, perseguir, seguro]`, con 1 y 0. */
export function mensajeModosCombate(modos) {
    const m = normalizar(modos);
    return [CLIENT.FIGHT_MODES, m.modo, m.perseguir ? 1 : 0, m.seguro ? 1 : 0];
}

/** El mensaje de la intuición: `[INTUITION, activo]`, con 1 y 0. */
export function mensajeIntuicion(valor) {
    const m = valor && typeof valor === 'object' ? valor.intuicion === true : valor === true || Number(valor) === 1;
    return [CLIENT.INTUITION, m ? 1 : 0];
}

function leer(key = CLAVE, defaults = {}) {
    try {
        return normalizar({ ...defaults, ...JSON.parse(localStorage.getItem(key)) });
    } catch (e) {
        return normalizar(defaults);
    }
}

function guardar(modos, key = CLAVE) {
    try {
        // Objeto plano: el `toJSON` de `normalizar` no debe ocultar la intuición al guardarla.
        localStorage.setItem(key, JSON.stringify({
            modo: modos.modo,
            perseguir: modos.perseguir,
            seguro: modos.seguro,
            intuicion: modos.intuicion === true
        }));
    } catch (e) {
        // Sin almacenamiento: duran lo que la pestaña.
    }
}

/**
 * Los botones (están en index.html, junto al equipo): `[data-modo-combate]` con 1, 2 o 3,
 * `[data-perseguir]`, `[data-seguro]` y `[data-intuicion]`.
 *
 * @param {Object} o
 * @param {HTMLElement} o.raiz donde están los botones
 * @param {Function} o.enviar (mensaje) => lo manda al motor, si hay conexión
 */
export function crearModosCombate(o) {
    let key = CLAVE;
    let modos = leer();
    let utopia = o.utopia === true;

    const enUtopia = () => utopia || (typeof document !== 'undefined' && document.body &&
        document.body.classList.contains('utopia'));

    function aplicarUtopia(activa) {
        utopia = activa === true;
        if (typeof document !== 'undefined' && document.body) {
            document.body.classList.toggle('utopia', utopia);
        }
        const boton = o.raiz && o.raiz.querySelector('[data-seguro]');
        if (boton) {
            if (utopia) {
                boton.setAttribute('aria-hidden', 'true');
                boton.tabIndex = -1;
            } else {
                boton.removeAttribute('aria-hidden');
                boton.removeAttribute('tabindex');
            }
        }
    }

    function pintar() {
        if (!o.raiz) {
            return;
        }
        o.raiz.querySelectorAll('[data-modo-combate]').forEach((b) => {
            const puesto = Number(b.dataset.modoCombate) === modos.modo;
            b.classList.toggle('activo', puesto);
            b.setAttribute('aria-pressed', puesto ? 'true' : 'false');
        });
        [['[data-perseguir]', modos.perseguir], ['[data-seguro]', modos.seguro],
            ['[data-intuicion]', modos.intuicion]].forEach(([selector, puesto]) => {
            const b = o.raiz.querySelector(selector);
            if (b) {
                b.classList.toggle('activo', puesto);
                b.setAttribute('aria-pressed', puesto ? 'true' : 'false');
            }
        });
    }

    function enviarModos() {
        if (typeof o.enviar === 'function') {
            o.enviar(mensajeModosCombate(modos));
        }
    }

    function enviarIntuicion() {
        if (typeof o.enviar === 'function') {
            o.enviar(mensajeIntuicion(modos.intuicion));
        }
    }

    /** Manda todo lo que elige este panel (modos de combate e intuición). */
    function enviar() {
        enviarModos();
        enviarIntuicion();
    }

    function cambiar(nuevos) {
        modos = normalizar({ ...modos, ...nuevos });
        guardar(modos, key);
        pintar();
        enviarModos();
    }

    function cambiarIntuicion(activa) {
        modos = normalizar({ ...modos, intuicion: activa === true });
        guardar(modos, key);
        pintar();
        enviarIntuicion();
    }

    if (o.raiz) {
        o.raiz.addEventListener('click', (e) => {
            const boton = e.target.closest('button');
            if (!boton) {
                return;
            }
            if (boton.dataset.modoCombate) {
                cambiar({ modo: Number(boton.dataset.modoCombate) });
            } else if (boton.hasAttribute('data-perseguir')) {
                cambiar({ perseguir: !modos.perseguir });
            } else if (boton.hasAttribute('data-seguro')) {
                if (enUtopia()) {
                    return;
                }
                cambiar({ seguro: !modos.seguro });
            } else if (boton.hasAttribute('data-intuicion')) {
                cambiarIntuicion(!modos.intuicion);
            }
        });
    }
    if (o.utopia !== undefined) {
        aplicarUtopia(o.utopia === true);
    }
    pintar();

    return {
        enviar,
        syncIntuition(active) {
            if (modos.intuicion === active) return;
            modos = normalizar({ ...modos, intuicion: active });
            pintar();
        },
        selectPlayer(name, snapshot) {
            key = CLAVE + '.' + name;
            modos = snapshot ? normalizar(snapshot) : leer(key, { perseguir: true, intuicion: true });
            pintar();
        },
        enviarModos,
        enviarIntuicion,
        cambiar,
        cambiarIntuicion,
        aplicarUtopia,
        modos: () => ({ ...modos })
    };
}
