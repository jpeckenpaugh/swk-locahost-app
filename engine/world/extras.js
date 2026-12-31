'use strict';

/**
 * LO QUE EL MUNDO SABE HACER PARA LOS SCRIPTS Y PARA EL JUEGO EN GRUPO, aparte de `world.js`:
 *
 *   - curar a cualquier criatura, y dar y quitar objetos con todas las reglas (mochila, huecos,
 *     peso), para `player.addItem` / `player.removeItem`;
 *   - gastar lo que se usa desde la mochila (comer, beber una poción);
 *   - la LUZ: la del mundo (día y noche) y la que lleva cada jugador;
 *   - los GRUPOS (party): invitar, entrar, salir y repartir la experiencia;
 *   - las CALAVERAS: blanca al atacar a quien no la lleva, roja al matar a demasiados;
 *   - los MENSAJES PRIVADOS y de grupo;
 *   - el DEPÓSITO: un cofre con lo de cada jugador, uno por ciudad, que se guarda con él (lo que
 *     LLEGA al depósito -el correo, lo de una casa perdida- está en `correo.js`).
 *
 * Se mezcla en `World` (`Object.assign(World.prototype, extras)`): son métodos del mundo, pero en
 * un archivo propio para que `world.js` no siga creciendo.
 */

const { SLOT_INSIDE } = require('../../shared/js/protocol.mjs');
const { Item } = require('./item');

/** Huecos del depósito de cada jugador. */
const HUECOS_DEPOSITO = 30;
/** Cuánto dura la calavera blanca desde el último ataque (como el «pz lock» de Tibia): 15 min. */
const DURA_CALAVERA_BLANCA = 15 * 60 * 1000;
/** Muertes injustas en 24 h que dan la calavera roja, y cuánto dura. */
const MUERTES_PARA_ROJA = 3;
const DURA_CALAVERA_ROJA = 24 * 60 * 60 * 1000;
/** Hasta dónde se reparte la experiencia del grupo (casillas, en la misma planta). */
const ALCANCE_GRUPO = 30;
/** En utopía, toda runa conjurada sale llena con 100 cargas (en vez de las cargas del conjuro). */
const CARGAS_RUNA_UTOPIA = 100;

const extras = {
    // -----------------------------------------------------------------------
    // Curar, dar y quitar
    // -----------------------------------------------------------------------

    /** Cura (o hiere, en negativo, sin matar) a cualquier criatura. Devuelve lo que cambió. */
    healCreature(creature, amount) {
        if (!creature || (creature.isDead && creature.isDead())) {
            return 0;
        }
        const antes = creature.health;
        creature.health = Math.max(1, Math.min(creature.maxHealth, creature.health + Math.trunc(Number(amount) || 0)));
        const cambio = creature.health - antes;
        if (cambio !== 0) {
            this.emit('onHealthChange', creature, cambio);
        }
        return cambio;
    },

    /**
     * Le da objetos a un jugador con TODAS las reglas: que exista, que lleve mochila, que quepa
     * en sus huecos y que pueda con el peso. `player.addItem` de los scripts.
     *
     * @returns {{ok: boolean, reason?: string}}
     */
    addItemTo(player, typeId, count, attributes) {
        const id = Number(typeId);
        const cuantos = Math.max(1, Math.trunc(Number(count) || 1));
        if (!this.itemTypes.has(id)) {
            return { ok: false, reason: 'unknownItem' };
        }
        if (!this.hasContainer(player)) {
            return { ok: false, reason: 'noContainer' };
        }
        if (!this.fitsInBackpack(player, id, 0, cuantos)) {
            return { ok: false, reason: 'backpackFull', slots: this.backpackCapacity(player) };
        }
        const peso = this.weightOfItem(id, cuantos);
        if (!this.canCarry(player, peso)) {
            return { ok: false, reason: 'tooHeavy', weight: peso, free: this.capacityOf(player) - this.weightOf(player) };
        }
        this._addToContainer(player, id, cuantos, attributes || null);
        this.emit('onInventoryChange', player);
        return { ok: true };
    },

    /** Le quita objetos, SÓLO si tiene todos los que se piden (como `removeItem` de TFS). */
    removeItemFrom(player, typeId, count) {
        const cuantos = Math.max(1, Math.trunc(Number(count) || 1));
        if (this.countOf(player, typeId) < cuantos) {
            return false;
        }
        this.takeItem(player, typeId, cuantos);
        this.recomputeEquipment(player);
        this.emit('onInventoryChange', player);
        return true;
    },

    /**
     * Gasta `count` de una entrada del inventario (la poción que se bebe). Devuelve si pudo. La
     * entrada puede estar en cualquier sitio de lo que lleva: puesta, en la mochila o dentro de una
     * bolsa de la mochila (`contenedores.js`).
     */
    consumeEntry(player, entry, count) {
        const cuantos = Math.max(1, Math.trunc(Number(count) || 1));
        if (!player || !entry || !this.tieneEntrada(player, entry) || entry.count < cuantos) {
            return false;
        }
        entry.count -= cuantos;
        if (entry.count <= 0) {
            this._desprenderEntrada(player, entry);
        }
        this.recomputeEquipment(player);
        this.emit('onInventoryChange', player);
        return true;
    },

    // -----------------------------------------------------------------------
    // Runas
    // -----------------------------------------------------------------------

    /** Las cargas que le quedan a una runa: las suyas, o las de su tipo (`charges` de items.xml). */
    runeCharges(entry) {
        if (!entry) {
            return 0;
        }
        const propias = entry.attributes && entry.attributes.charges;
        if (propias !== undefined && propias !== null) {
            return Number(propias);
        }
        const def = this.itemTypes.get(Number(entry.typeId));
        return def && def.attributes && def.attributes.charges !== undefined ? Number(def.attributes.charges) : 1;
    },

    /**
     * Gasta una carga de una runa; con la última, la runa desaparece (como en Tibia). Si la runa
     * agotada estaba en la ranura `ammo`, se recarga sola con otra del mismo tipo que lleve en la
     * mochila (o en una bolsa de dentro), salvo que `autoRefillAmmo` sea `false`.
     */
    spendRuneCharge(player, entry) {
        if (!player || !entry) {
            return false;
        }
        const quedan = this.runeCharges(entry) - 1;
        if (quedan > 0) {
            entry.attributes = { ...(entry.attributes || {}), charges: quedan };
            this.emit('onInventoryChange', player);
            return true;
        }
        // La última carga: se mira el sitio y el tipo ANTES de quitar la entrada.
        const enMunicion = entry.slot === 'ammo';
        const typeId = Number(entry.typeId);
        const eraRuna = this._esTipoDeRuna(typeId, entry);
        const seAcaba = entry.count <= 1;
        if (!this.tieneEntrada(player, entry) || entry.count < 1) {
            return false;
        }
        entry.count -= 1;
        if (entry.count <= 0) {
            this._desprenderEntrada(player, entry);
            // Sólo se recarga una runa agotada que estaba en la munición.
            if (enMunicion && eraRuna && seAcaba && this.autoRefillAmmo !== false) {
                this._recargarMunicion(player, typeId, entry);
            }
        }
        this.recomputeEquipment(player);
        this.emit('onInventoryChange', player);
        return true;
    },

    /** ¿Es un tipo de runa con cargas? (sólo las runas recargan la munición). */
    _esTipoDeRuna(typeId, entry) {
        const def = this.itemTypes.get(Number(typeId));
        if (!def || !def.attributes || Number(def.attributes.rune) !== 1) {
            return false;
        }
        return def.attributes.charges !== undefined ||
            !!(entry && entry.attributes && entry.attributes.charges !== undefined);
    },

    /**
     * Busca otra runa del mismo tipo que lleve el jugador en la mochila (o en una bolsa de dentro)
     * y la pone en la ranura `ammo`. No gasta ni apila: mueve la entrada entera, conservando sus
     * cargas y atributos. Prefiere lo que está directamente en la mochila.
     *
     * @returns {Object|null} la entrada que pasó a la munición, o null si no había ninguna
     */
    _recargarMunicion(player, typeId, agotada) {
        const id = Number(typeId);
        const entradas = this.todasLasEntradas(player).map((t) => t.entry);
        const candidatas = entradas.filter((e) => e !== agotada && e.typeId === id && e.slot === SLOT_INSIDE && !e.attributes?.intuition);
        if (candidatas.length === 0) {
            return null;
        }
        const directa = candidatas.find((e) => player.inventory.indexOf(e) !== -1);
        const elegida = directa || candidatas[0];
        if (player.inventory.indexOf(elegida) === -1) {
            this._desprenderEntrada(player, elegida);
            elegida.position = player.inventory.length;
            player.inventory.push(elegida);
        }
        elegida.slot = 'ammo';
        return elegida;
    },

    /**
     * CONJURA: si lleva una runa en blanco (`de`), se convierte en la runa `a` con `cargas` en el
     * mismo sitio; si no, la Luz crea directamente la runa encantada en la mochila (la regla de
     * auto-spawn: ya no hace falta comprar ni llevar runas en blanco). En utopía (`this.utopia`),
     * la runa sale con 100 cargas (`CARGAS_RUNA_UTOPIA`). Si la ranura `ammo` está vacía y la runa
     * es apta para munición (`slotType: ammo`), se equipa allí directamente. Devuelve `{ ok, entry }`.
     */
    conjureRune(player, de, a, cargas, intuition = false) {
        const idRuna = Number(a);
        if (!this.itemTypes.has(idRuna)) {
            return { ok: false, reason: 'unknownItem' };
        }
        // En utopía las runas conjuradas salen al máximo de 100 cargas por runa.
        const cantidadCargas = this.utopia === true ? CARGAS_RUNA_UTOPIA : Number(cargas);
        const atributos = cantidadCargas > 0 ? { charges: cantidadCargas } : null;
        const blanca = !intuition && (player.inventory || []).find((e) => e.typeId === Number(de));
        let nueva;
        if (intuition) {
            // Intuition fills only the empty equipment slot, even with a full backpack.
            if (this.slotOf(idRuna) !== 'ammo' || this.equippedIn(player, 'ammo')) {
                return { ok: false, reason: 'invalidSlot' };
            }
            if (!this.canCarry(player, this.weightOfItem(idRuna, 1))) {
                return { ok: false, reason: 'tooHeavy' };
            }
            nueva = { slot:'ammo', position:player.inventory.length, typeId:idRuna, count:1, attributes:atributos };
            player.inventory.push(nueva);
        } else if (blanca) {
            if (blanca.count > 1) {
                blanca.count -= 1;
                nueva = this._addToContainer(player, idRuna, 1, atributos);
            } else {
                blanca.typeId = idRuna;
                blanca.attributes = atributos;
                nueva = blanca;
            }
        } else {
            if (!this.hasContainer(player)) {
                return { ok: false, reason: 'noContainer' };
            }
            if (!this.fitsInBackpack(player, idRuna, 0, 1)) {
                return { ok: false, reason: 'backpackFull' };
            }
            const peso = this.weightOfItem(idRuna, 1);
            if (!this.canCarry(player, peso)) {
                return { ok: false, reason: 'tooHeavy' };
            }
            nueva = this._addToContainer(player, idRuna, 1, atributos);
        }
        // Regla de munición: una runa de ranura `ammo` (como «adori» / Light Magic Missile) que se
        // genera con la ranura `ammo` vacía va directamente equipada a esa ranura, no a la mochila.
        // Si ya hay otra runa, flechas o balas puestas, se queda en la mochila como antes.
        if (!intuition && this.slotOf(idRuna) === 'ammo' && !this.equippedIn(player, 'ammo')) {
            nueva.slot = 'ammo';
        }
        this.recomputeEquipment(player);
        this.emit('onInventoryChange', player);
        // Crear runas cuenta para los puntos de atributo de la magia (logros.js).
        if (this.avisarLogros) {
            this.avisarLogros(player, require('./logros').runa(player, this.atributosConf));
        }
        return { ok: true, entry: nueva };
    },

    /** Le da dinero, en las monedas más grandes (1234 → 12 de platino y 34 de oro), si le cabe. */
    addMoneyTo(player, amount) {
        const n = Math.trunc(Number(amount) || 0);
        if (n <= 0 || !this.hasContainer(player) || !this.cabeDinero(player, n)) {
            return false;
        }
        const peso = this.monedasPara(n).reduce((t, [id, c]) => t + this.weightOfItem(id, c), 0);
        if (!this.canCarry(player, peso)) {
            return false;
        }
        this.darDinero(player, n);
        this.emit('onInventoryChange', player);
        return true;
    },

    /** Le cobra dinero, sólo si lo tiene todo (con las monedas que haga falta, y le da el cambio). */
    removeMoneyFrom(player, amount) {
        const n = Math.trunc(Number(amount) || 0);
        if (n <= 0 || !this.canPayMoney(player, n)) {
            return false;
        }
        const copia = this._copiaInventario(player);
        this.pagarDinero(player, n);
        // El cambio tiene que caber; si no, no se cobra.
        if (this.contentsOf(player).length > Math.max(this.backpackCapacity(player), copia.filter((e) => e.slot === 'inside').length)) {
            this._restaurarInventario(player, copia);
            return false;
        }
        this.recomputeEquipment(player);
        this.emit('onInventoryChange', player);
        return true;
    },

    // -----------------------------------------------------------------------
    // Luz
    // -----------------------------------------------------------------------

    /**
     * LA LUZ DEL MUNDO, de 0 (noche cerrada) a 255 (pleno día). Un día dura `dayCycleMs` (una
     * hora real por defecto): amanece, es de día, atardece y es de noche, con transiciones suaves.
     */
    worldLight() {
        const ciclo = this.dayCycleMs || 60 * 60 * 1000;
        const t = ((this.now() % ciclo) + ciclo) % ciclo / ciclo;   // 0..1: 0 = medianoche
        const sol = Math.max(0, Math.sin((t - 0.25) * 2 * Math.PI) * 0.5 + 0.5);
        const noche = this.nightLight === undefined ? 40 : this.nightLight;
        const dia = this.dayLight === undefined ? 255 : this.dayLight;
        return Math.round(noche + (dia - noche) * Math.min(1, sol * 1.6));
    },

    /** La hora del día del mundo, «HH:MM» (para `Game.getWorldHour`). */
    worldHour() {
        const ciclo = this.dayCycleMs || 60 * 60 * 1000;
        const minutos = Math.floor((((this.now() % ciclo) + ciclo) % ciclo) / ciclo * 24 * 60);
        return String(Math.floor(minutos / 60)).padStart(2, '0') + ':' + String(minutos % 60).padStart(2, '0');
    },

    /** La luz que lleva una criatura, en casillas: la mayor de su equipo (`lightLevel`) y sus condiciones. */
    lightOf(creature) {
        let luz = this.condiciones ? this.condiciones.luzDe(creature) : 0;
        if (creature && creature.isPlayer && creature.isPlayer()) {
            this.equipmentOf(creature).forEach((entry) => {
                const def = this.itemTypes.get(entry.typeId);
                const nivel = Number(def && def.attributes && def.attributes.lightLevel) || 0;
                luz = Math.max(luz, nivel);
            });
        }
        return luz;
    },

    // -----------------------------------------------------------------------
    // Grupos
    // -----------------------------------------------------------------------

    /** El grupo de un jugador: `{ leader, members: [jugadores], invited: Set<id> }`, o null. */
    partyOf(player) {
        if (!player || !player.partyLeaderId || !this.parties) {
            return null;
        }
        return this.parties.get(player.partyLeaderId) || null;
    },

    /** El líder invita a alguien (si no tiene grupo, se crea con él dentro). */
    partyInvite(leader, target) {
        if (!leader || !target || leader === target) {
            return { ok: false, reason: 'badTarget' };
        }
        if (!this.parties) {
            this.parties = new Map();
        }
        let grupo = this.partyOf(leader);
        if (grupo && grupo.leader !== leader) {
            return { ok: false, reason: 'notLeader' };
        }
        if (this.partyOf(target)) {
            return { ok: false, reason: 'alreadyInParty' };
        }
        if (!grupo) {
            grupo = { leader: leader, members: [leader], invited: new Set() };
            this.parties.set(leader.id, grupo);
            leader.partyLeaderId = leader.id;
        }
        grupo.invited.add(target.id);
        this.emit('onPartyChange', grupo);
        return { ok: true };
    },

    /** Entra en el grupo de quien le invitó. */
    partyJoin(player, leader) {
        const grupo = this.partyOf(leader);
        if (!grupo || grupo.leader !== leader || !grupo.invited.has(player.id)) {
            return { ok: false, reason: 'notInvited' };
        }
        if (this.partyOf(player)) {
            return { ok: false, reason: 'alreadyInParty' };
        }
        grupo.invited.delete(player.id);
        grupo.members.push(player);
        player.partyLeaderId = leader.id;
        this.emit('onPartyChange', grupo);
        return { ok: true };
    },

    /** Sale del grupo. Si sale el líder, manda el siguiente; si queda uno solo, se deshace. */
    partyLeave(player) {
        const grupo = this.partyOf(player);
        if (!grupo) {
            return { ok: false, reason: 'notInParty' };
        }
        grupo.members = grupo.members.filter((m) => m !== player);
        player.partyLeaderId = null;
        this.parties.delete(grupo.leader.id);
        const antes = [player];
        if (grupo.members.length <= 1) {
            grupo.members.forEach((m) => { m.partyLeaderId = null; antes.push(m); });
            grupo.members = [];
        } else {
            grupo.leader = grupo.leader === player ? grupo.members[0] : grupo.leader;
            grupo.members.forEach((m) => { m.partyLeaderId = grupo.leader.id; });
            this.parties.set(grupo.leader.id, grupo);
        }
        this.emit('onPartyChange', grupo, antes);
        return { ok: true };
    },

    /** Los del grupo de un jugador que están cerca (con él), para repartir la experiencia. */
    partyMembersNear(player) {
        const grupo = this.partyOf(player);
        // Sin grupo, o con la experiencia compartida apagada (`party.setSharedExperience(false)`), cada uno la suya.
        if (!grupo || grupo.compartir === false) {
            return [player];
        }
        return grupo.members.filter((m) => this.players.has(m.id) && !m.isDead() &&
            m.position.z === player.position.z &&
            Math.max(Math.abs(m.position.x - player.position.x), Math.abs(m.position.y - player.position.y)) <=
                (Number(this.expShareRange) || ALCANCE_GRUPO));
    },

    /** ¿Van juntos? (los del mismo grupo no se ponen calavera al pegarse por error). */
    sameParty(a, b) {
        return !!(a && b && a.partyLeaderId && a.partyLeaderId === b.partyLeaderId);
    },

    // -----------------------------------------------------------------------
    // Calaveras (PvP)
    // -----------------------------------------------------------------------

    /** La calavera de un jugador: '', 'blanca' o 'roja' (caducada, ''). */
    skullOf(player) {
        if (!player || !player.skull) {
            return '';
        }
        if (player.skullUntil && this.now() >= player.skullUntil) {
            player.skull = '';
            player.skullUntil = 0;
            this.emit('onSkullChange', player);
            return '';
        }
        return player.skull;
    },

    /**
     * UN JUGADOR ATACA A OTRO. Si el otro no lleva calavera (y no van juntos), el que ataca se
     * pone la blanca (o la renueva): es lo que avisa a los demás de que ese jugador es peligroso.
     */
    notePvpAttack(attacker, target) {
        if (!attacker || !target || attacker === target || this.sameParty(attacker, target)) {
            return;
        }
        if (this.skullOf(target)) {
            return;   // pegar a quien lleva calavera está justificado
        }
        if (this.skullOf(attacker) !== 'roja') {
            const nueva = attacker.skull !== 'blanca';
            attacker.skull = 'blanca';
            attacker.skullUntil = this.now() + (Number(this.whiteSkullTime) || DURA_CALAVERA_BLANCA);
            if (nueva) {
                this.emit('onSkullChange', attacker);
            }
        }
    },

    /** UN JUGADOR MATA A OTRO sin calavera: muerte injusta. Demasiadas en 24 h, calavera roja. */
    notePvpKill(killer, victim) {
        if (!killer || !victim || killer === victim || this.sameParty(killer, victim) || this.skullOf(victim)) {
            return;
        }
        const ahora = this.now();
        const duraRoja = Number(this.redSkullTime) || DURA_CALAVERA_ROJA;
        killer.unjustifiedKills = (killer.unjustifiedKills || []).filter((t) => ahora - t < duraRoja);
        killer.unjustifiedKills.push(ahora);
        if (killer.unjustifiedKills.length >= (this.redSkullKills || MUERTES_PARA_ROJA)) {
            killer.skull = 'roja';
            killer.skullUntil = ahora + duraRoja;
            this.emit('onSkullChange', killer);
            this.sendTextMessage(killer.id, 'Llevas la calavera roja: has matado a demasiados inocentes.');
        }
    },

    // -----------------------------------------------------------------------
    // Mensajes privados
    // -----------------------------------------------------------------------

    /** Un jugador conectado por su nombre (sin mayúsculas), o null. */
    playerByName(name) {
        const buscado = String(name || '').trim().toLowerCase();
        for (const player of this.players.values()) {
            if (player.name.toLowerCase() === buscado) {
                return player;
            }
        }
        return null;
    },

    /**
     * Un mensaje privado (canal 'privado') o al grupo (canal 'grupo'). La capa de red lo entrega.
     * @returns {{ok: boolean, reason?: string, to?: Array}}
     */
    sendPrivateMessage(from, toName, text, canal) {
        const texto = String(text || '').slice(0, 255).trim();
        if (!texto) {
            return { ok: false, reason: 'empty' };
        }
        if (canal === 'grupo') {
            const grupo = this.partyOf(from);
            if (!grupo) {
                return { ok: false, reason: 'notInParty' };
            }
            grupo.members.forEach((m) => this.emit('onPrivateMessage', m, from.name, texto, 'grupo'));
            return { ok: true, to: grupo.members };
        }
        const destino = this.playerByName(toName);
        if (!destino) {
            return { ok: false, reason: 'notOnline' };
        }
        this.emit('onPrivateMessage', destino, from.name, texto, 'privado');
        return { ok: true, to: [destino] };
    },

    // -----------------------------------------------------------------------
    // Depósito
    // -----------------------------------------------------------------------

    /**
     * EL DEPÓSITO DE UN JUGADOR EN UNA CIUDAD: un contenedor que sólo es suyo, el mismo en todos los
     * cofres de depósito de esa ciudad, y OTRO en cada ciudad (como en Tibia: lo que dejas en una
     * ciudad no se saca en otra). La ciudad la dice el cofre (`ciudadDeCofre`); sin cofre, `ciudad`,
     * y sin ninguno de los dos, la del jugador (`ciudadDelJugador`).
     *
     * Por dentro es un objeto contenedor (así sirven la ventana, arrastrar y coger) sin casilla
     * propia: toma la del cofre que se abrió, para que «estar al lado» funcione. Se monta la primera
     * vez que hace falta y vive en `player.depotItems` (ciudad -> objeto) hasta que sale.
     *
     * Lo que hay dentro se guarda con el personaje (`player.depositos`, `{ idDeCiudad: [árboles] }`),
     * COMO ÁRBOL: una bolsa guardada en el depósito vuelve con lo suyo dentro (`objetoParaGuardar` /
     * `objetoDesdeGuardado` de `contenedores.js`). Un depósito guardado antes no trae `contents` y se
     * carga igual, y uno de cuando había UN depósito por jugador (`player.deposito`) es el de su
     * ciudad (`_depositosDe`).
     */
    depotOf(player, cofre, ciudad) {
        const id = ciudad !== undefined && ciudad !== null ? Number(ciudad)
            : (cofre ? this.ciudadDeCofre(cofre, player) : this.ciudadDelJugador(player));
        if (!(player.depotItems instanceof Map)) {
            player.depotItems = new Map();
        }
        let deposito = player.depotItems.get(id);
        if (!deposito) {
            const def = this.itemTypes.get(cofre ? cofre.typeId : 0) || this.itemTypes.get(this.depotItemId);
            if (!def) {
                return null;
            }
            deposito = new Item(def, { count: 1 });
            deposito.instanceId = this._allocateItemId();
            deposito.attributes = { ...(deposito.attributes || {}), containerSize: HUECOS_DEPOSITO, depot: 1 };
            deposito.isDepot = true;
            deposito.ownerId = player.id;
            deposito.townId = id;
            deposito.contents = [];
            (this._depositosDe(player)[String(id)] || []).forEach((guardado) => {
                // Cada cosa con su árbol, tal cual se guardó (las pilas ya venían de 100 como mucho).
                const dentro = guardado && guardado.contents
                    ? this.objetoDesdeGuardado(guardado, deposito) : null;
                if (dentro) {
                    deposito.contents.push(dentro);
                    return;
                }
                const suelto = guardado ? this.addToGroundContainer(deposito, guardado.typeId, guardado.count) : null;
                if (suelto && guardado.attributes) {
                    suelto.attributes = { ...guardado.attributes };
                }
            });
            this.items.set(deposito.instanceId, deposito);
            player.depotItems.set(id, deposito);
        }
        if (cofre && cofre.position) {
            deposito.position = cofre.position;
        }
        return deposito;
    },

    /**
     * LOS DEPÓSITOS GUARDADOS de un jugador, `{ idDeCiudad: [árboles] }`, creados si no los tiene.
     * Un personaje de cuando había un solo depósito trae `player.deposito` y no `player.depositos`:
     * aquel es el de su ciudad. Si trae los dos manda `depositos` (`deposito` es sólo su copia).
     */
    _depositosDe(player) {
        if (!player.depositos || typeof player.depositos !== 'object' || Array.isArray(player.depositos)) {
            player.depositos = {};
            if (Array.isArray(player.deposito) && player.deposito.length > 0) {
                player.depositos[String(this.ciudadDelJugador(player))] = player.deposito.slice();
            }
        }
        return player.depositos;
    },

    /**
     * Lo que hay en los depósitos, listo para guardar (lo llama el repositorio al guardar): pone al
     * día `player.depositos` con los que estén montados y devuelve EL DE SU CIUDAD, que es lo que
     * devolvía cuando había uno solo (y lo que queda en `player.deposito`, su copia).
     */
    depotSnapshot(player) {
        const depositos = this._depositosDe(player);
        if (player.depotItems instanceof Map) {
            player.depotItems.forEach((deposito, ciudad) => {
                depositos[String(ciudad)] = this.contentsOfItem(deposito).map((item) => this.objetoParaGuardar(item));
            });
        }
        // Una ciudad sin nada no se guarda: el JSON del progreso no crece con depósitos vacíos.
        Object.keys(depositos).forEach((clave) => {
            if (!Array.isArray(depositos[clave]) || depositos[clave].length === 0) {
                delete depositos[clave];
            }
        });
        player.deposito = depositos[String(this.ciudadDelJugador(player))] || [];
        return player.deposito;
    },

    /** ¿Es un cofre de depósito? (el objeto de `depotItemId`, o uno con el atributo `depot`). */
    isDepot(item) {
        return !!(item && (item.typeId === this.depotItemId ||
            (item.attributes && Number(item.attributes.depot) === 1)));
    },

    /**
     * DE QUÉ CIUDAD ES UN COFRE DE DEPÓSITO: la de su atributo `townId` si lo tiene (el mapa lo
     * puede decir); si no, la del templo más cercano en su planta; si no hay ninguno en su planta,
     * la del más cercano en cualquiera. Un mapa sin ciudades no tiene más que una: la del jugador.
     */
    ciudadDeCofre(cofre, player) {
        const propia = cofre && cofre.attributes ? Number(cofre.attributes.townId) : 0;
        if (propia > 0) {
            return propia;
        }
        const ciudades = ((this.map && this.map.towns) || []).filter((t) => t && t.temple);
        const donde = cofre ? (this.posicionDeObjeto ? this.posicionDeObjeto(cofre) : null) || cofre.position : null;
        if (!donde || ciudades.length === 0) {
            return this.ciudadDelJugador(player);
        }
        const distancia = (t) => Math.hypot(t.temple.x - donde.x, t.temple.y - donde.y);
        const cercana = (lista) => lista.reduce((mejor, t) => (!mejor || distancia(t) < distancia(mejor) ? t : mejor), null);
        const enSuPlanta = ciudades.filter((t) => t.temple.z === donde.z);
        return (cercana(enSuPlanta) || cercana(ciudades)).id;
    },

    /** La ciudad de un jugador para su depósito: la suya (`townOf`) o, si el mapa no tiene, la 1. */
    ciudadDelJugador(player) {
        const ciudad = this.townOf ? this.townOf(player) : null;
        return ciudad ? Number(ciudad.id) : (Number(player && player.townId) || 1);
    },

    /** Al salir, los depósitos se olvidan del mundo (sus objetos se guardan en `player.depositos`). */
    forgetDepot(player) {
        if (player && player.depotItems instanceof Map) {
            this.depotSnapshot(player);
            player.depotItems.forEach((deposito) => {
                this.contentsOfItem(deposito).forEach((item) => this._olvidarObjeto(item));
                this.items.delete(deposito.instanceId);
            });
            player.depotItems = null;
        }
    },

    /** La entrada `index` del inventario de un jugador (para usarla), o null. */
    inventoryEntry(player, index) {
        const entry = player && player.inventory ? player.inventory[Number(index)] : null;
        return entry || null;
    },

    // -----------------------------------------------------------------------
    // Teletransporte asistido (`/trae`, `/regress` y el reencuentro de `/follow`)
    // -----------------------------------------------------------------------

    /**
     * La casilla transitable y libre más cercana a `center` (misma planta) a la que `creature`
     * puede ser teletransportada: dentro del mapa, sin criaturas, y respetando el acceso a casas.
     * Busca en anillos de 0 a `radio` casillas (2 por defecto).
     *
     * @returns {{x:number,y:number,z:number}|null}
     */
    findFreeTeleportTile(center, creature, radio) {
        if (!this.map || !center) {
            return null;
        }
        const x0 = Number(center.x);
        const y0 = Number(center.y);
        const z = Number(center.z);
        if (!Number.isFinite(x0) || !Number.isFinite(y0) || !Number.isFinite(z)) {
            return null;
        }
        const max = Number.isFinite(Number(radio)) ? Math.max(0, Math.trunc(Number(radio))) : 2;
        const libre = (x, y) => {
            if (!this.map.inBounds(x, y, z) || !this.map.isWalkable(x, y, z)) {
                return false;
            }
            if (this.getCreaturesAt(x, y, z).length > 0) {
                return false;
            }
            if (typeof this.salidaDeCasaPara === 'function') {
                const salida = this.salidaDeCasaPara(creature, { x: x, y: y, z: z });
                if (salida && !(salida.x === x && salida.y === y && salida.z === z)) {
                    return false;
                }
            }
            return true;
        };
        for (let r = 0; r <= max; r += 1) {
            for (let dy = -r; dy <= r; dy += 1) {
                for (let dx = -r; dx <= r; dx += 1) {
                    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) {
                        continue;
                    }
                    if (libre(x0 + dx, y0 + dy)) {
                        return { x: x0 + dx, y: y0 + dy, z: z };
                    }
                }
            }
        }
        return null;
    },

    /**
     * Teletransporta a `creature` a la casilla libre más cercana a `center`. Devuelve la posición
     * final, o null si no había ninguna válida.
     *
     * @returns {{x:number,y:number,z:number}|null}
     */
    teleportCreatureNear(creature, center, radio) {
        if (!creature || !center) {
            return null;
        }
        const destino = this.findFreeTeleportTile(center, creature, radio);
        if (!destino) {
            return null;
        }
        if (creature.isPlayer && creature.isPlayer()) {
            if (!this.teleportPlayer(creature.id, destino.x, destino.y, destino.z)) {
                return null;
            }
            return { x: creature.position.x, y: creature.position.y, z: creature.position.z };
        }
        const r = this.teleportCreature(creature, destino);
        return r && r.moved ? { x: r.to.x, y: r.to.y, z: r.to.z } : null;
    },

    /**
     * Casilla transitable y libre más cercana a `origen` (misma planta) que no tiene ningún
     * monstruo hostil a `safeRadius` casillas o menos. Se prefieren las casillas de zona de
     * protección del mismo anillo. Evita escaleras/teleports/pasos con `blocksPathfind` para no
     * encadenar otro movimiento al entrar. Si no encuentra ninguna dentro de `searchRadius`,
     * recurre a la casilla libre más cercana del templo del jugador.
     */
    findSoftDeathSafeTile(origin, creature, options) {
        if (!this.map || !origin) {
            return null;
        }
        const o = options || {};
        const radioSeguro = Number.isFinite(Number(o.safeRadius))
            ? Math.max(0, Math.trunc(Number(o.safeRadius)))
            : (Number.isFinite(Number(this.softDeathSafeRadius)) ? Math.max(0, Math.trunc(Number(this.softDeathSafeRadius))) : 10);
        const radioMax = Number.isFinite(Number(o.searchRadius))
            ? Math.max(0, Math.trunc(Number(o.searchRadius)))
            : (Number.isFinite(Number(this.softDeathSearchRadius)) ? Math.max(0, Math.trunc(Number(this.softDeathSearchRadius))) : 20);
        const x0 = Number(origin.x);
        const y0 = Number(origin.y);
        const z = Number(origin.z);
        if (!Number.isFinite(x0) || !Number.isFinite(y0) || !Number.isFinite(z)) {
            return null;
        }

        const hostiles = [];
        const coleccion = this.monsters || this.creatures;
        if (coleccion && typeof coleccion.forEach === 'function') {
            coleccion.forEach((c) => {
                if (!c || c === creature || c.removed === true || !c.position || c.position.z !== z) {
                    return;
                }
                if (typeof c.isDead === 'function' ? c.isDead() : Number(c.health) <= 0) {
                    return;
                }
                const flags = (c.monsterType && c.monsterType.flags) || {};
                const hostil = flags.hostile === true ||
                    !!(c.monsterType && c.monsterType.hostile === true);
                if (hostil) {
                    hostiles.push({ x: c.position.x, y: c.position.y });
                }
            });
        }
        const sinHostiles = (x, y) => !hostiles.some((h) =>
            Math.max(Math.abs(h.x - x), Math.abs(h.y - y)) <= radioSeguro);
        const peligrosa = (x, y) => {
            const tile = this.map.getTile(x, y, z);
            const ground = this.map.getGround(x, y, z);
            const items = [ground].concat(tile ? tile.getItems() : []);
            return items.some((item) => item && (
                item.hasFlag && item.hasFlag('blocksPathfind') ||
                item.getAttribute && (item.getAttribute('floorchange') !== undefined ||
                    item.getAttribute('teleportDestination') !== undefined ||
                    item.getAttribute('teleport') !== undefined)
            ));
        };
        const libre = (x, y) => {
            if (!this.map.inBounds(x, y, z) || !this.map.isWalkable(x, y, z)) {
                return false;
            }
            const criaturas = this.getCreaturesAt(x, y, z);
            if (!criaturas.every((c) => c === creature)) {
                return false;
            }
            if (typeof this.salidaDeCasaPara === 'function') {
                const salida = this.salidaDeCasaPara(creature, { x: x, y: y, z: z });
                if (salida && !(salida.x === x && salida.y === y && salida.z === z)) {
                    return false;
                }
            }
            return !peligrosa(x, y);
        };

        for (let r = 0; r <= radioMax; r += 1) {
            let primero = null;
            for (let dy = -r; dy <= r; dy += 1) {
                for (let dx = -r; dx <= r; dx += 1) {
                    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) {
                        continue;
                    }
                    const x = x0 + dx;
                    const y = y0 + dy;
                    if (!libre(x, y) || !sinHostiles(x, y)) {
                        continue;
                    }
                    const candidato = { x: x, y: y, z: z };
                    const tile = this.map.getTile(x, y, z);
                    if (tile && tile.isProtectionZone && tile.isProtectionZone()) {
                        return candidato;
                    }
                    if (!primero) {
                        primero = candidato;
                    }
                }
            }
            if (primero) {
                return primero;
            }
        }

        const templo = typeof this.templeOf === 'function' ? this.templeOf(creature) : null;
        if (templo) {
            return this.findFreeTeleportTile(templo, creature, 5);
        }
        return null;
    },

    // -----------------------------------------------------------------------
    // Puertas: abrir al chocar (auto-open)
    // -----------------------------------------------------------------------

    /**
     * La tabla cerrada -> abierta de las puertas, sacada de `items.xml` con la misma regla que
     * `data/scripts/actions/puertas/puertas.js`: las puertas van en grupos de dos cerradas y una
     * abierta (la abierta se pisa y va encima de las criaturas), más la pareja suelta del muro HD.
     * Se calcula una vez y se guarda en el mundo.
     */
    getDoorOpenMap() {
        if (this._doorOpenMap) {
            return this._doorOpenMap;
        }
        const abrir = new Map();
        let cerradas = [];
        const definiciones = this.itemTypes || new Map();
        for (let id = 100; id <= 13000; id += 1) {
            const def = definiciones.get(id);
            if (!def || def.name !== 'door') {
                if (cerradas.length > 0 && def) {
                    cerradas = [];
                }
                continue;
            }
            const attrs = def.attributes || {};
            const esAbierta = attrs.alwaysOnTop !== undefined && attrs.blocksSolid === undefined;
            if (esAbierta) {
                if (cerradas.length >= 1 && cerradas.length <= 2 &&
                        cerradas[cerradas.length - 1] === id - 1) {
                    cerradas.forEach((c) => abrir.set(c, id));
                }
                cerradas = [];
            } else {
                cerradas.push(id);
                if (cerradas.length > 2) {
                    cerradas.shift();
                }
            }
        }
        this._doorOpenMap = abrir;
        return abrir;
    },

    /**
     * Si la casilla de destino tiene una puerta cerrada que este jugador puede abrir (no está
     * bloqueada con `locked`/llave y, si es puerta de casa, tiene acceso), la transforma en su
     * puerta abierta. Devuelve true si abrió alguna.
     */
    tryOpenDoorOnCollision(creature, to) {
        if (!this.map || !creature || !to || !this.itemTypes) {
            return false;
        }
        const tile = this.map.getTile(to.x, to.y, to.z);
        if (!tile || this.getCreaturesAt(to.x, to.y, to.z).length > 0) {
            return false;
        }
        const abrir = this.getDoorOpenMap();
        for (const item of tile.getItems()) {
            if (!item || !item.blocksSolid) {
                continue;
            }
            const def = this.itemTypes.get(Number(item.typeId));
            const esPuerta = (def && /\bdoor\b/i.test(String(def.name || ''))) ||
                !!(item.attributes && item.attributes.doorId !== undefined);
            if (!esPuerta) {
                continue;
            }
            const abiertaId = abrir.get(Number(item.typeId));
            if (!abiertaId) {
                continue;
            }
            // Puertas con cerradura/llave/nivel no se abren solas.
            const attr = (clave) => (typeof item.getAttribute === 'function'
                ? item.getAttribute(clave) : (item.attributes ? item.attributes[clave] : undefined));
            const bloqueada = [attr('locked'), attr('key'), attr('requiredKey'), attr('levelDoor')]
                .some((valor) => valor !== undefined && valor !== null && valor !== false &&
                    valor !== 0 && valor !== '0' && valor !== 'false');
            if (bloqueada) {
                continue;
            }
            const puertaCasa = typeof this.houseDoorAt === 'function'
                ? this.houseDoorAt(to.x, to.y, to.z) : null;
            if (puertaCasa && typeof this.canUseHouseDoor === 'function' &&
                    !this.canUseHouseDoor(creature, puertaCasa.casa, puertaCasa.puerta)) {
                continue;
            }
            const casaId = tile.houseId || 0;
            const casa = casaId && this.casas ? this.casas.get(casaId) : null;
            if (casa && typeof this.canEnterHouse === 'function' &&
                    !this.canEnterHouse(creature, casa)) {
                continue;
            }
            const uid = this.adoptItem(item);
            if (this.transformItem(uid, abiertaId)) {
                return true;
            }
        }
        return false;
    }
};

module.exports = { extras, HUECOS_DEPOSITO, SLOT_INSIDE };
