'use strict';

/**
 * CLIMBING VINE — using a vine (right-click / hotkey) works like stepping on
 * it (Wukong Isle).
 *
 * The map item carries `teleportDestination: { x, y, z }`; if present the
 * player is moved there with the same message as the step-in movement.
 */

const CLIMBING_VINE = 40116;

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
    type: 'action',
    ids: [CLIMBING_VINE],

    onUse(player, item, fromPosition, target, toPosition, isHotkey) {
        if (!player) {
            return true;
        }
        const dest = destinationOf(item);
        if (!dest) {
            if (typeof player.sendTextMessage === 'function') {
                player.sendTextMessage('The vine sways, but there is no safe way up.');
            }
            return true;
        }
        if (typeof player.teleportTo === 'function') {
            try {
                player.teleportTo({ x: dest.x, y: dest.y, z: dest.z });
            } catch (error) {
                // A failed teleport must not break the action; still report the attempt.
            }
        }
        if (typeof player.sendTextMessage === 'function') {
            player.sendTextMessage('You climb the vine.');
        }
        return true;
    }
};
