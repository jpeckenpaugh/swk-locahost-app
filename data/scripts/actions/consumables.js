'use strict';

/**
 * CONSUMABLES — peach, banana and the magic gourd (Wukong Isle).
 *
 * Right-click or hotkey an item in the backpack (or on the ground):
 *   40202 peach        heals up to 35 HP, consumed
 *   40203 banana       heals up to 20 HP and restores up to 10 mana, consumed
 *   40307 magic gourd  sips up to 40 HP without being consumed, 60 s cooldown
 *
 * The gourd's cooldown is per player id on the world clock (`Game.now()`),
 * like the potion exhaust in Jetyum. Every handler returns true once it has
 * handled the use so the engine does not fall through to another action.
 *
 * NOTE: there is deliberately no `comida.js` here; the engine has a special
 * optional hook for that legacy file and Wukong uses this module instead.
 */

const { EFECTO } = require('../../../shared/js/efectos.mjs');

const PEACH = 40202;
const BANANA = 40203;
const GOURD = 40307;
const GOURD_COOLDOWN_MS = 60 * 1000;

/** playerId -> world-clock timestamp when the gourd can be sipped again. */
const gourdReadyAt = new Map();

function healthOf(player) {
    return player && typeof player.getHealth === 'function' ? Number(player.getHealth()) || 0 : 0;
}

function maxHealthOf(player) {
    return player && typeof player.getMaxHealth === 'function' ? Number(player.getMaxHealth()) || 0 : 0;
}

function manaOf(player) {
    return player && typeof player.getMana === 'function' ? Number(player.getMana()) || 0 : 0;
}

function maxManaOf(player) {
    return player && typeof player.getMaxMana === 'function' ? Number(player.getMaxMana()) || 0 : 0;
}

function worldNow() {
    if (typeof Game !== 'undefined' && Game && typeof Game.now === 'function') {
        return Number(Game.now()) || 0;
    }
    return Date.now();
}

function playerId(player) {
    if (player && typeof player.getId === 'function') {
        return Number(player.getId());
    }
    return player && player.id !== undefined ? Number(player.id) : 0;
}

function cancel(player, message) {
    if (player && typeof player.sendCancelMessage === 'function') {
        player.sendCancelMessage(message);
    }
}

function magicEffect(player) {
    if (player && typeof player.sendMagicEffect === 'function') {
        player.sendMagicEffect(EFECTO.MAGIA_AZUL);
    }
}

function say(player, message) {
    if (player && typeof player.say === 'function') {
        player.say(message);
    }
}

function text(player, message) {
    if (player && typeof player.sendTextMessage === 'function') {
        player.sendTextMessage(message);
    }
}

function heal(player, amount) {
    const antes = healthOf(player);
    if (player && typeof player.addHealth === 'function') {
        player.addHealth(amount);
    }
    return Math.max(0, healthOf(player) - antes);
}

function restoreMana(player, amount) {
    const antes = manaOf(player);
    if (player && typeof player.addMana === 'function') {
        player.addMana(amount);
    }
    return Math.max(0, manaOf(player) - antes);
}

function consume(item, count) {
    if (item && typeof item.remove === 'function') {
        item.remove(count);
    }
}

module.exports = {
    type: 'action',
    ids: [PEACH, BANANA, GOURD],

    onUse(player, item, fromPosition, target, toPosition, isHotkey) {
        const itemId = item && typeof item.getId === 'function' ? Number(item.getId()) : 0;

        if (itemId === PEACH) {
            if (healthOf(player) >= maxHealthOf(player)) {
                cancel(player, 'You are already full of health.');
                return true;
            }
            const healed = heal(player, 35);
            magicEffect(player);
            say(player, 'Sweet and restoring.');
            if (healed > 0) {
                text(player, 'You recover ' + healed + ' health.');
            }
            consume(item, 1);
            return true;
        }

        if (itemId === BANANA) {
            const fullHealth = healthOf(player) >= maxHealthOf(player);
            const fullMana = manaOf(player) >= maxManaOf(player);
            if (fullHealth && fullMana) {
                cancel(player, 'You are already full of health and mana.');
                return true;
            }
            const healed = fullHealth ? 0 : heal(player, 20);
            const manaRestored = fullMana ? 0 : restoreMana(player, 10);
            magicEffect(player);
            say(player, 'A ripe, energizing bite.');
            if (healed > 0 || manaRestored > 0) {
                text(player, 'You recover ' + healed + ' health and ' + manaRestored + ' mana.');
            }
            consume(item, 1);
            return true;
        }

        if (itemId === GOURD) {
            if (healthOf(player) >= maxHealthOf(player)) {
                cancel(player, 'You are already full of health.');
                return true;
            }
            const now = worldNow();
            const id = playerId(player);
            const readyAt = gourdReadyAt.get(id) || 0;
            if (now < readyAt) {
                cancel(player, 'The gourd needs a moment to refill.');
                return true;
            }
            gourdReadyAt.set(id, now + GOURD_COOLDOWN_MS);
            const healed = heal(player, 40);
            magicEffect(player);
            say(player, 'The gourd\'s draught warms you.');
            if (healed > 0) {
                text(player, 'The magic gourd restores ' + healed + ' health.');
            }
            return true;
        }

        return false;
    }
};
