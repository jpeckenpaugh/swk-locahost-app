'use strict';

/**
 * FAMILIAS DE MONSTRUOS Y CRIATURAS ESPECIALES.
 *
 * Varias criaturas comparten reglas que no son de un monstruo concreto:
 *
 *   - las ratas y ratones forman la familia `rat` (Plaga y Revivir buscan parientes);
 *   - un monstruo puede tener una VIDA LIMITADA (`lifespanMs`): al agotarse desaparece sin
 *     botín, sin experiencia y sin pasar por el entierro de una muerte;
 *   - Chamo transforma al monstruo en otra forma (mismo id, otro aspecto y otras estadísticas);
 *   - dos Skelerats pueden FUSIONARSE en el siguiente escalón (desaparecen los dos y nace uno
 *     nuevo, con más vida, más daño y más tiempo de vida);
 *   - un cadáver puede DESTRUIRSE al ser revivido.
 *
 * Se mezcla en `World` (`Object.assign(World.prototype, familias)`) para no seguir engordando
 * `world.js`. Todas las reglas viven aquí; `monstruos.js` (los hechizos de los monstruos) sólo
 * decide cuándo se intentan.
 */

const { normalizeOutfit } = require('./outfit');
const { EFECTO } = require('../../shared/js/efectos.mjs');

const familias = {
    /**
     * La familia de un monstruo o de su definición. Se acepta cualquiera de los dos porque unas
     * veces se pregunta por la criatura viva y otras por la ficha del monstruo.
     */
    familiaDe(monstruoODefinicion) {
        if (!monstruoODefinicion) {
            return null;
        }
        const def = monstruoODefinicion.monsterType || monstruoODefinicion;
        if (def.family) {
            return String(def.family).toLowerCase();
        }
        if (Array.isArray(def.tags) && def.tags.length) {
            return String(def.tags[0]).toLowerCase();
        }
        return null;
    },

    /** ¿Es de esta familia? Mira `family` y `tags` (en minúsculas). */
    esDeFamilia(monstruoODefinicion, familia) {
        const buscada = String(familia || '').toLowerCase();
        if (!buscada || !monstruoODefinicion) {
            return false;
        }
        const def = monstruoODefinicion.monsterType || monstruoODefinicion;
        if (String(def.family || '').toLowerCase() === buscada) {
            return true;
        }
        return Array.isArray(def.tags) &&
            def.tags.some((tag) => String(tag).toLowerCase() === buscada);
    },

    /** ¿Es una criatura (o ficha) de la familia de las ratas? */
    esRata(monstruoODefinicion) {
        return this.esDeFamilia(monstruoODefinicion, 'rat');
    },

    /**
     * Programa la desaparición de un monstruo con `lifespanMs` (Skelerats, cualquier otro
     * temporal del datapack). El reloj es el del mundo y el aviso va por el planificador, así
     * que las pruebas con reloj fijo lo pueden avanzar sin esperar de verdad.
     *
     * @returns {Object|null} el evento programado, o null si no es temporal
     */
    programarVidaTemporal(monstruo, definicion) {
        if (!monstruo || !this.scheduler) {
            return null;
        }
        const def = definicion || monstruo.monsterType || {};
        const ms = Number(def.lifespanMs);
        if (!(ms > 0)) {
            return null;
        }
        this.cancelarVidaTemporal(monstruo);
        monstruo.expiresAt = this.now() + ms;
        monstruo.lifespanMs = ms;
        const id = monstruo.id;
        monstruo.expireHandle = this.scheduler.schedule(ms, () => {
            monstruo.expireHandle = null;
            const vivo = this.getMonster(id);
            if (!vivo || vivo.removed || (vivo.isDead && vivo.isDead())) {
                return;
            }
            if (this.sendMagicEffect) {
                this.sendMagicEffect(vivo.position, EFECTO.POFF);
            }
            this.desvanecerMonstruo(id);
        }, 'lifespan-' + id);
        return monstruo.expireHandle;
    },

    /** Cancela la desaparición programada de un monstruo. */
    cancelarVidaTemporal(monstruo) {
        if (monstruo && monstruo.expireHandle && this.scheduler) {
            this.scheduler.cancel(monstruo.expireHandle);
            monstruo.expireHandle = null;
        }
    },

    /**
     * Quita un monstruo del mundo SIN considerarlo una muerte: no hay cuerpo, botín,
     * experiencia ni `onDeath`/`onKill`. Si tenía un spawn de mapa, se avisa al gestor de spawns
     * por `onMonsterDeath` para que su hueco no quede ocupado para siempre.
     *
     * @returns {boolean} si existía
     */
    desvanecerMonstruo(id) {
        const monstruo = typeof id === 'object' ? id : this.getMonster(Number(id));
        if (!monstruo || !this.getMonster(monstruo.id)) {
            return false;
        }
        const teniaSpawn = !!monstruo.spawn;
        const spawn = monstruo.spawn;
        this.removeMonster(monstruo.id);
        if (teniaSpawn) {
            // El gestor de spawns escucha aquí y programa la reaparición de ESTE hueco.
            this.emit('onMonsterDeath', monstruo, null);
        }
        if (spawn && spawn.activeMonsterId === monstruo.id) {
            spawn.activeMonsterId = null;
        }
        return true;
    },

    /**
     * TRANSFORMA un monstruo en otra forma (Chamo). Conserva su id, su posición y su relación
     * con el mundo; cambia su ficha, su aspecto, su vida (se cura al máximo de la forma nueva) y
     * su velocidad. La forma puede ser el NOMBRE de otro monstruo del registro o una definición
     * incrustada en la habilidad.
     *
     * @returns {boolean} si se transformó
     */
    transformarMonstruo(monstruo, forma) {
        if (!monstruo || !this.getMonster(monstruo.id) || (monstruo.isDead && monstruo.isDead())) {
            return false;
        }
        const base = monstruo.monsterType || {};
        let nueva = typeof forma === 'string' ? this.monsterTypes.get(forma) : forma;
        if (!nueva || typeof nueva !== 'object') {
            return false;
        }
        // Lo que la forma no declara se hereda de la ficha anterior (botín, experiencia,
        // familia, banderas de comportamiento, cuerpo...). Así una forma de Chamo no tiene que
        // repetir medio monstruo.
        nueva = { ...base, ...nueva };
        if (nueva.maxHealth === undefined) {
            nueva.maxHealth = nueva.health !== undefined ? nueva.health : Number(base.maxHealth) || 1;
        }
        if (nueva.health === undefined) {
            nueva.health = nueva.maxHealth;
        }
        nueva.name = nueva.name || base.name || monstruo.name;
        monstruo.monsterType = nueva;
        monstruo.name = nueva.name;
        monstruo.maxHealth = Math.max(1, Number(nueva.maxHealth) || Number(nueva.health) || 1);
        monstruo.health = monstruo.maxHealth;
        const velocidad = Number(nueva.speed);
        if (Number.isFinite(velocidad) && velocidad > 0) {
            monstruo.speed = velocidad;
            monstruo.baseSpeed = velocidad;
        }
        if (nueva.outfit) {
            monstruo.outfit = normalizeOutfit(nueva.outfit);
        }
        monstruo.path = null;
        monstruo.pathGoal = null;
        monstruo.isChamoForm = true;
        return true;
    },

    /**
     * FUSIONA dos Skelerats (o dos monstruos de la misma familia) en `tipoFinal`. Los dos viejos
     * desaparecen sin muerte (sin botín ni experiencia) y nace uno nuevo en una casilla libre.
     * El nuevo NO se ata a ningún spawn del mapa; el hueco de los viejos, si lo tenían, se
     * libera para que el gestor de spawns los reponga cuando toque.
     *
     * @returns {Monster|null} el monstruo nuevo, o null si no había sitio o el tipo no existe
     */
    fusionarMonstruos(a, b, tipoFinal) {
        if (!a || !b || a === b) {
            return null;
        }
        if (!this.getMonster(a.id) || !this.getMonster(b.id)) {
            return null;
        }
        if ((a.isDead && a.isDead()) || (b.isDead && b.isDead())) {
            return null;
        }
        if (typeof tipoFinal !== 'string') {
            return null;
        }
        const definicion = this.monsterTypes.get(tipoFinal);
        if (!definicion) {
            return null;
        }
        if (a.position.z !== b.position.z) {
            return null;
        }
        const posA = { x: a.position.x, y: a.position.y, z: a.position.z };
        const posB = { x: b.position.x, y: b.position.y, z: b.position.z };
        const origenA = posA;

        // Se retiran los dos para liberar sus casillas y sus huecos de spawn.
        this.desvanecerMonstruo(a);
        this.desvanecerMonstruo(b);

        const libre = (p) => p && this.map && this.map.isWalkable(p.x, p.y, p.z) &&
            !this.hasCreatureAt(p.x, p.y, p.z);
        let destino = null;
        if (libre(posA)) {
            destino = posA;
        } else if (libre(posB)) {
            destino = posB;
        } else if (this.freeTileNear(posA, null, 3)) {
            destino = this.freeTileNear(posA, null, 3);
        } else if (this.freeTileNear(posB, null, 3)) {
            destino = this.freeTileNear(posB, null, 3);
        }
        if (!destino) {
            return null;
        }

        const nuevo = this.createMonster(tipoFinal, destino, null);
        if (!nuevo) {
            return null;
        }
        nuevo.mergedFrom = (Number(a.mergedFrom) || 1) + (Number(b.mergedFrom) || 1);
        nuevo.isMerged = true;
        if (this.sendMagicEffect) {
            this.sendMagicEffect(origenA, EFECTO.MAGIA_AZUL);
            this.sendMagicEffect(posB, EFECTO.MAGIA_AZUL);
            this.sendMagicEffect(destino, EFECTO.MAGIA_AZUL);
        }
        return nuevo;
    },

    /**
     * Destruye un objeto del mundo con lo que lleve dentro. Se usa al consumir un cadáver para
     * revivirlo. Devuelve si existía.
     */
    destruirObjeto(item) {
        if (!item || !this.items.has(Number(item.instanceId))) {
            return false;
        }
        if (typeof this._forgetContents === 'function') {
            this._forgetContents(item);
        }
        return this.removeItem(item.instanceId);
    },

    /** El punto de vida de un monstruo temporal: cuánto le queda (0 si no es temporal). */
    vidaRestanteDe(monstruo) {
        if (!monstruo || !(Number(monstruo.expiresAt) > 0)) {
            return 0;
        }
        return Math.max(0, Number(monstruo.expiresAt) - this.now());
    }
};

module.exports = { familias };
