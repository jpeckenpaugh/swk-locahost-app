'use strict';

/**
 * FLOOR TRAVERSAL — stone steps, climbing vines and tidal pools (Wukong Isle).
 *
 * The vertical island marks each traversal tile with a map-item attribute
 * `teleportDestination: { x, y, z }`. Stepping onto one moves the player to
 * that destination. Only players travel this way: monsters and other creatures
 * ignore traversal tiles.
 *
 *   40115 stone steps   "You take the stone steps."
 *   40116 climbing vine "You climb the vine."
 *   40117 tidal pool    "You slip into the tidal pool."
 */

const STONE_STEPS = 40115;
const CLIMBING_VINE = 40116;
const TIDAL_POOL = 40117;

const MESSAGES = {
    40115: 'You take the stone steps.',
    40116: 'You climb the vine.',
    40117: 'You slip into the tidal pool.'
};

function itemIdOf(item) {
    if (item && typeof item.getId === 'function') {
        const id = Number(item.getId());
        if (Number.isFinite(id)) {
            return id;
        }
    }
    if (item && item.id !== undefined) {
        const id = Number(item.id);
        if (Number.isFinite(id)) {
            return id;
        }
    }
    if (item && item.typeId !== undefined) {
        const id = Number(item.typeId);
        if (Number.isFinite(id)) {
            return id;
        }
    }
    return 0;
}

function destinationOf(item) {
    if (!item || typeof item.getAttribute !== 'function') {
        return null;
    }
    try {
        const dest = item.getAttribute('teleportDestination');
        if (!dest || typeof dest !== 'object') {
            return null;
        }
        const x = Number(dest.x);
        const y = Number(dest.y);
        const z = Number(dest.z);
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
            return null;
        }
        return { x: x, y: y, z: z };
    } catch (error) {
        return null;
    }
}

module.exports = {
    type: 'movement',
    event: 'stepin',
    ids: [STONE_STEPS, CLIMBING_VINE, TIDAL_POOL],

    onStepIn(creature, item, position, fromPosition) {
        if (!creature || !creature.isPlayer || !creature.isPlayer()) {
            return true;
        }
        const id = itemIdOf(item);
        const dest = destinationOf(item);
        if (!dest) {
            if (typeof creature.sendTextMessage === 'function') {
                creature.sendTextMessage('The way onward is unclear.');
            }
            return true;
        }
        if (typeof creature.teleportTo === 'function') {
            try {
                creature.teleportTo({ x: dest.x, y: dest.y, z: dest.z });
            } catch (error) {
                // A failed teleport must not break the step; fall through to the message.
            }
        }
        if (typeof creature.sendTextMessage === 'function') {
            creature.sendTextMessage(MESSAGES[id] || 'You move to another level.');
        }
        return true;
    }
};
