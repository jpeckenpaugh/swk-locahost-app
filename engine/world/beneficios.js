'use strict';

/**
 * REPARTO DE BENEFICIOS ENTRE ALIADOS: curas, comida, pociones y hechizos de apoyo.
 *
 * Las acciones de un jugador (curar, comer, beber una poción, lanzar `utani hur`, `utevo lux`
 * o `exana pox`) pueden alcanzar también a sus compañeros de grupo o de gremio que estén cerca.
 * Las reglas viven aquí, en el mundo, y no en cada script:
 *
 *   - quien comparte tiene que ser un JUGADOR (un monstruo o un NPC nunca reparte);
 *   - el ancla es la criatura sobre la que se aplica el efecto principal (el lanzador en los
 *     hechizos sobre uno mismo, el objetivo en una poción o una cura apuntada);
 *   - sólo se comparte si el ancla es aliada de quien comparte: el mismo personaje, del mismo
 *     grupo o del mismo gremio (y las criaturas marcadas explícitamente como amistosas);
 *   - los receptores están a `benefitShareRange` casillas o menos en la misma planta, con línea
 *     de visión, vivos, y nunca se comparte a un NPC;
 *   - el efecto principal se aplica SIEMPRE, aunque no haya nadie a quien compartir;
 *   - el reparto es de UN SOLO SALTO: el receptor no vuelve a repartir a los que tenga cerca.
 *
 * Se mezcla en `World` (`Object.assign(World.prototype, beneficios)`), como `extras.js` o
 * `reglas.js`.
 */

const { lineaDeVision } = require('./areas');

/** Alcance por defecto del reparto (casillas, Chebyshev) si `config.js` no dice otro. */
const ALCANCE_BENEFICIO_POR_DEFECTO = 3;

function esJugador(creature) {
    return !!(creature && ((creature.isPlayer && creature.isPlayer()) || creature.kind === 'player'));
}

function esNpc(creature) {
    return !!(creature && (creature.kind === 'npc' || (creature.isNpc && creature.isNpc())));
}

function estaMuerta(creature) {
    if (!creature) {
        return true;
    }
    if (creature.removed === true) {
        return true;
    }
    if (typeof creature.isDead === 'function') {
        return !!creature.isDead();
    }
    return Number(creature.health) <= 0;
}

function esAmistosaExplicita(creature) {
    if (!creature) {
        return false;
    }
    if (creature.friendly === true) {
        return true;
    }
    if (typeof creature.isFriendly === 'function') {
        return !!creature.isFriendly();
    }
    return creature.isFriendly === true;
}

const beneficios = {
    // -----------------------------------------------------------------------
    // Reglas del reparto
    // -----------------------------------------------------------------------

    /**
     * ¿Puede `source` repartir un beneficio con `target`?
     *
     * `source` tiene que ser un jugador vivo. `target` es friendo si es el mismo, si es un
     * jugador del mismo grupo o del mismo gremio, o si lleva la marca explícita de criatura
     * amistosa (`friendly` / `isFriendly`, para invocaciones o futuros acompañantes). Los NPC
     * quedan fuera siempre; los monstruos sólo entran si están marcados como amistosos.
     *
     * @param {Object} source criatura que comparte (cruda del mundo)
     * @param {Object} target criatura que recibiría (cruda del mundo)
     * @param {Object} [opts] `isFriendly(source, target)` como gancho, `allowFriendly: false` para
     *        no aceptar marcas explícitas
     * @returns {boolean}
     */
    isFriendlyForSharing(source, target, opts) {
        const o = opts || {};
        if (!source || !target) {
            return false;
        }
        if (estaMuerta(source) || estaMuerta(target)) {
            return false;
        }
        if (!esJugador(source)) {
            return false;
        }
        if (typeof o.isFriendly === 'function' && o.isFriendly(source, target)) {
            return true;
        }
        const mismo = source === target || (source.id !== undefined && source.id === target.id);
        if (mismo) {
            return true;
        }
        if (esNpc(target)) {
            return false;
        }
        const explicita = o.allowFriendly !== false && esAmistosaExplicita(target);
        if (esJugador(target)) {
            // En utopía todos los jugadores son aliados para compartir beneficios cercanos.
            if (this.utopia === true) {
                return true;
            }
            if (this.sameParty && this.sameParty(source, target)) {
                return true;
            }
            const a = source.gremio;
            const b = target.gremio;
            if (a && b && a.guildId !== undefined && a.guildId !== null &&
                    b.guildId !== undefined && b.guildId !== null &&
                    Number(a.guildId) === Number(b.guildId)) {
                return true;
            }
            return explicita;
        }
        // Monstruos y otras criaturas: fuera salvo que se marquen explícitamente como amistosas.
        return explicita;
    },

    /** El alcance configurado (`benefitShareRange`), con 3 casillas por defecto. */
    _beneficioAlcance(source) {
        const n = Number(source?.unrestrictedSpells
            ? this.divineBenefitShareRange ?? this.benefitShareRange : this.benefitShareRange);
        return Number.isFinite(n) && n >= 0 ? n : ALCANCE_BENEFICIO_POR_DEFECTO;
    },

    // -----------------------------------------------------------------------
    // Encontrar receptores y aplicar
    // -----------------------------------------------------------------------

    /**
     * LAS CRIATURAS ALIADAS QUE RECIBEN UN BENEFICIO alrededor de `anchor`.
     *
     * No incluye al ancla. Sí puede incluir a `source` si `source` no es el ancla, está dentro
     * del alcance y es aliado de sí mismo. Misma planta, distancia Chebyshev <= alcance, línea
     * de visión (`lineaDeVision`) y sin duplicados. Si el ancla no es aliada de `source`, no hay
     * receptores: el beneficio se queda en el efecto principal.
     *
     * @param {Object} source criatura que comparte
     * @param {Object} anchor criatura del efecto principal
     * @param {Object} [opts] `range`, `filter(target)` y lo que entiende `isFriendlyForSharing`
     * @returns {Array<Object>} criaturas crudas
     */
    benefitTargets(source, anchor, opts) {
        const o = opts || {};
        if (!source || !anchor || !this.isFriendlyForSharing(source, anchor, o)) {
            return [];
        }
        if (!this.map || !anchor.position) {
            return [];
        }
        const rango = o.range !== undefined
            ? Math.max(0, Number(o.range) || 0)
            : this._beneficioAlcance(source);
        const anclaPos = anchor.position;
        const vistos = new Set([anchor.id]);
        const lista = [];

        if (this.creatures && typeof this.creatures.forEach === 'function') {
            this.creatures.forEach((c) => {
                if (!c || vistos.has(c.id)) {
                    return;
                }
                if (estaMuerta(c)) {
                    return;
                }
                if (!this.isFriendlyForSharing(source, c, o)) {
                    return;
                }
                const p = c.position;
                if (!p || p.z !== anclaPos.z) {
                    return;
                }
                const distancia = Math.max(Math.abs(p.x - anclaPos.x), Math.abs(p.y - anclaPos.y));
                if (distancia > rango) {
                    return;
                }
                if (!lineaDeVision(this.map, anclaPos, p)) {
                    return;
                }
                if (typeof o.filter === 'function' && !o.filter(c)) {
                    return;
                }
                vistos.add(c.id);
                lista.push(c);
            });
        }

        // Orden estable: primero los más cercanos y, a igualdad, por id.
        lista.sort((a, b) => {
            const da = Math.max(Math.abs(a.position.x - anclaPos.x), Math.abs(a.position.y - anclaPos.y));
            const db = Math.max(Math.abs(b.position.x - anclaPos.x), Math.abs(b.position.y - anclaPos.y));
            return da - db || a.id - b.id;
        });
        return lista;
    },

    /**
     * APLICA UN BENEFICIO AL ANCLA Y, SI PROCEDE, A SUS ALIADOS CERCANOS.
     *
     * `applyFn(target, info)` recibe cada criatura cruda y `{ isPrimary, shared }`. El ancla se
     * aplica SIEMPRE y una sola vez; los receptores son los de `benefitTargets`. El resultado es
     * `[{ target, isPrimary, result }]`, con el ancla primero.
     *
     * El guardia `_sharingBenefit` en `source` impide que un receptor vuelva a repartir lo que
     * acaba de recibir (un solo salto). Se restaura en `finally` aunque el callback falle.
     *
     * @param {Object} source criatura que comparte
     * @param {Object} anchor criatura del efecto principal
     * @param {Function} applyFn `(target, info) => result`
     * @param {Object} [opts] opciones de `benefitTargets`
     * @returns {Array<{target: Object, isPrimary: boolean, result: *}>}
     */
    applySharedBenefit(source, anchor, applyFn, opts) {
        if (!anchor || typeof applyFn !== 'function') {
            return [];
        }
        // Ya estamos dentro de un reparto: sólo el principal, para no encadenar saltos.
        if (source && source._sharingBenefit === true) {
            return [{
                target: anchor,
                isPrimary: true,
                result: applyFn(anchor, { isPrimary: true, shared: false })
            }];
        }

        const tenia = !!(source && Object.prototype.hasOwnProperty.call(source, '_sharingBenefit'));
        const anterior = source ? source._sharingBenefit : undefined;
        if (source) {
            source._sharingBenefit = true;
        }

        try {
            const afectados = [{
                target: anchor,
                isPrimary: true,
                result: applyFn(anchor, { isPrimary: true, shared: false })
            }];
            if (source && this.isFriendlyForSharing(source, anchor, opts)) {
                const otros = this.benefitTargets(source, anchor, opts);
                for (const target of otros) {
                    afectados.push({
                        target: target,
                        isPrimary: false,
                        result: applyFn(target, { isPrimary: false, shared: true })
                    });
                }
            }
            return afectados;
        } finally {
            if (source) {
                if (tenia) {
                    source._sharingBenefit = anterior;
                } else {
                    delete source._sharingBenefit;
                }
            }
        }
    }
};

module.exports = { beneficios, ALCANCE_BENEFICIO_POR_DEFECTO };
