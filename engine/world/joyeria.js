'use strict';

/**
 * JOYAS, ENCASTRE Y BONUS DE EQUIPO.
 *
 * Las joyas (items con `jewel: 1` en items.xml) se incrustan en anillos, collares, coronas,
 * petos y demás piezas de armadura con «usar con»: clic derecho en la joya y clic en la pieza.
 * La pieza guarda en sus atributos de instancia `socketedJewels` la lista de joyas incrustadas
 * (se persiste con el personaje) y `recomputeEquipment` suma los bonus que dan.
 *
 * Los bonus que el motor entiende hoy:
 *
 *   bonusArmor             suma a la armadura
 *   bonusPoisonProtection  % de protección al veneno (0-100; 100 = inmune); también reduce el daño
 *                          de tierra/veneno y el valor de la condición `veneno`
 *   bonusMana              suma al maná máximo
 *   bonusMagicLevel        suma al nivel mágico efectivo (hechizos y requisitos de runas)
 *   bonusHealth            suma a la vida máxima
 *
 * Están tanto en las piezas bendecidas como en las joyas; por eso se agregan igual.
 */

const BONUS_KEYS = ['bonusArmor', 'bonusPoisonProtection', 'bonusMana', 'bonusMagicLevel', 'bonusHealth'];
const SOCKET_SLOTS = new Set(['ring', 'necklace', 'head', 'body', 'legs', 'feet']);
const DEFAULT_SOCKET_LIMIT = 2;

function numero(v) {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
}

function listaJoyas(attrs) {
    const raw = attrs && attrs.socketedJewels;
    if (Array.isArray(raw)) {
        return raw.map(Number).filter((n) => Number.isInteger(n) && n > 0);
    }
    if (typeof raw === 'string' && raw.trim() !== '') {
        return raw.split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0);
    }
    return [];
}

const joyeria = {
    /** ¿Es esta joya incrustable? */
    esJoya(typeId) {
        const def = this.itemTypes && this.itemTypes.get(Number(typeId));
        return !!(def && def.attributes && Number(def.attributes.jewel) === 1);
    },

    /** Cuántas joyas admite una pieza: `socketLimit` de items.xml o 2 por defecto. */
    limiteDeSocket(typeId) {
        const def = this.itemTypes && this.itemTypes.get(Number(typeId));
        const raw = def && def.attributes && def.attributes.socketLimit;
        const n = Math.trunc(Number(raw));
        return Number.isFinite(n) && n > 0 ? n : DEFAULT_SOCKET_LIMIT;
    },

    /** ¿Se le pueden incrustar joyas a este objeto? (anillo, collar, cabeza, torso, piernas o pies) */
    aceptaJoyas(typeId) {
        if (!this.slotOf) {
            return false;
        }
        const slot = this.slotOf(typeId);
        return SOCKET_SLOTS.has(String(slot || '').toLowerCase());
    },

    /** Las joyas incrustadas en una entrada o en unos atributos (`socketedJewels`). */
    joyasIncrustadas(attrs) {
        return listaJoyas(attrs);
    },

    /** Suma los bonus de una definición y de sus atributos de instancia (incluidas las joyas). */
    bonificacionesDeObjeto(typeId, attrs) {
        const total = { bonusArmor: 0, bonusPoisonProtection: 0, bonusMana: 0, bonusMagicLevel: 0, bonusHealth: 0 };
        const def = this.itemTypes && this.itemTypes.get(Number(typeId));
        if (def && def.attributes) {
            BONUS_KEYS.forEach((k) => { total[k] += numero(def.attributes[k]); });
        }
        listaJoyas(attrs).forEach((jewelId) => {
            const jdef = this.itemTypes && this.itemTypes.get(jewelId);
            if (!jdef || !jdef.attributes || Number(jdef.attributes.jewel) !== 1) {
                return;
            }
            BONUS_KEYS.forEach((k) => { total[k] += numero(jdef.attributes[k]); });
        });
        // Un objeto puede llevar además bonus escritos en su instancia (scripts, botín...).
        if (attrs && typeof attrs === 'object') {
            BONUS_KEYS.forEach((k) => {
                if (attrs[k] !== undefined) {
                    total[k] += numero(attrs[k]);
                }
            });
        }
        return total;
    },

    /** Los bonus que aporta una joya concreta. */
    bonificacionesDeJoya(typeId) {
        const def = this.itemTypes && this.itemTypes.get(Number(typeId));
        const total = { bonusArmor: 0, bonusPoisonProtection: 0, bonusMana: 0, bonusMagicLevel: 0, bonusHealth: 0 };
        if (def && def.attributes && Number(def.attributes.jewel) === 1) {
            BONUS_KEYS.forEach((k) => { total[k] += numero(def.attributes[k]); });
        }
        return total;
    },

    /**
     * NIVEL MÁGICO EFECTIVO: el entrenado más el que dan las joyas y piezas bendecidas.
     * Los hechizos, las runas y la ventana de skills leen este número; el entrenamiento
     * (`player.magicLevel`) sigue siendo el de siempre.
     */
    magicLevelOf(player) {
        if (!player) {
            return 0;
        }
        return Math.max(0, numero(player.magicLevel) + numero(player.bonusMagicLevel));
    },

    /** Protección al veneno (0-100) de una criatura/objeto; los jugadores la reciben de su equipo. */
    poisonProtectionOf(creature) {
        if (!creature) {
            return 0;
        }
        return Math.max(0, Math.min(100, numero(creature.poisonProtection)));
    },

    /**
     * INCRUSTA una joya en una pieza del inventario del jugador.
     *
     * Valida que ambas entradas sigan siendo suyas, que la joya sea una joya, que la pieza acepte
     * joyas, que quede alguna ranura y que no sea la misma entrada. Guarda la joya en
     * `socketedJewels`, gasta una unidad de la joya y recalcula el equipo (aplicando ya el bonus).
     *
     * @returns {{ok: boolean, reason?: string, jewelId?: number, targetId?: number,
     *            sockets?: number, maxSockets?: number, bonuses?: Object}}
     */
    combinarJoya(player, targetEntry, jewelEntry) {
        const fallo = (reason) => ({ ok: false, reason: reason });
        if (!player || !targetEntry || !jewelEntry) {
            return fallo('noItem');
        }
        if (targetEntry === jewelEntry) {
            return fallo('sameItem');
        }
        if (typeof this.tieneEntrada !== 'function' || !this.tieneEntrada(player, targetEntry)) {
            return fallo('noTarget');
        }
        if (!this.tieneEntrada(player, jewelEntry)) {
            return fallo('noJewel');
        }
        if (!this.esJoya(jewelEntry.typeId)) {
            return fallo('notJewel');
        }
        if (!this.aceptaJoyas(targetEntry.typeId)) {
            return fallo('incompatible');
        }
        const maxSockets = this.limiteDeSocket(targetEntry.typeId);
        const joyas = listaJoyas(targetEntry.attributes);
        if (joyas.length >= maxSockets) {
            return fallo('full');
        }
        const jewelId = Number(jewelEntry.typeId);
        const targetId = Number(targetEntry.typeId);
        const nuevaLista = joyas.concat([jewelId]);
        targetEntry.attributes = {
            ...(targetEntry.attributes || {}),
            socketedJewels: nuevaLista
        };
        const gastada = this.consumeEntry(player, jewelEntry, 1);
        if (!gastada) {
            // Se deshace si por lo que fuera la joya no se pudo gastar.
            if (joyas.length === 0) {
                delete targetEntry.attributes.socketedJewels;
            } else {
                targetEntry.attributes.socketedJewels = joyas;
            }
            return fallo('noJewel');
        }
        this.recomputeEquipment(player);
        if (this.emit) {
            this.emit('onInventoryChange', player);
        }
        return {
            ok: true,
            jewelId: jewelId,
            targetId: targetId,
            sockets: nuevaLista.length,
            maxSockets: maxSockets,
            bonuses: this.bonificacionesDeJoya(jewelId)
        };
    }
};

module.exports = { joyeria, BONUS_KEYS, SOCKET_SLOTS, DEFAULT_SOCKET_LIMIT };
