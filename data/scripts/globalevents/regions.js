'use strict';

/**
 * REGIONS — announces the named quarter of the island as a player walks into
 * it (Wukong Isle).
 *
 * The world is split into simple rectangles around the village at (48,48):
 *   Wukong Village   max(|x-48|, |y-48|) <= 10
 *   North Beach      y <= 32
 *   Southern Wilds   y >= 64
 *   East Meadow      x >= 64
 *   West Woods       x <= 32
 *   Island Paths     everything else
 *
 * `region.current` is stored on the player; an in-memory cache also remembers
 * the last announced region per player so a numeric-coerced storage value
 * never causes the announcement to repeat every second. The first think
 * announces the current region once, then only changes are announced.
 */

const REGIONS = {
    VILLAGE: 'Wukong Village',
    NORTH: 'North Beach',
    SOUTH: 'Southern Wilds',
    EAST: 'East Meadow',
    WEST: 'West Woods',
    PATHS: 'Island Paths'
};

/** Numeric fallback codes when a real storage wrapper coerces strings to NaN. */
const REGION_CODES = {
    'Wukong Village': 1,
    'North Beach': 2,
    'Southern Wilds': 3,
    'East Meadow': 4,
    'West Woods': 5,
    'Island Paths': 6
};

/** playerId -> last region name announced. */
const lastRegion = new Map();
/** Narrow fallback for mocks/players without a usable id. */
const lastRegionByPlayer = new WeakMap();

function rememberRegion(player, id, region) {
    if (id !== null && id !== undefined) {
        lastRegion.set(id, region);
    }
    if (player && typeof player === 'object') {
        lastRegionByPlayer.set(player, region);
    }
}

function rememberedRegion(player, id) {
    if (id !== null && id !== undefined && lastRegion.has(id)) {
        return lastRegion.get(id);
    }
    if (player && typeof player === 'object' && lastRegionByPlayer.has(player)) {
        return lastRegionByPlayer.get(player);
    }
    return null;
}

function regionAt(x, y) {
    const px = Number(x);
    const py = Number(y);
    if (!Number.isFinite(px) || !Number.isFinite(py)) {
        return null;
    }
    if (Math.max(Math.abs(px - 48), Math.abs(py - 48)) <= 10) {
        return REGIONS.VILLAGE;
    }
    if (py <= 32) {
        return REGIONS.NORTH;
    }
    if (py >= 64) {
        return REGIONS.SOUTH;
    }
    if (px >= 64) {
        return REGIONS.EAST;
    }
    if (px <= 32) {
        return REGIONS.WEST;
    }
    return REGIONS.PATHS;
}

function regionOfPlayer(player) {
    if (!player) {
        return null;
    }
    if (typeof player.getPosition === 'function') {
        const pos = player.getPosition();
        if (pos) {
            return regionAt(pos.x, pos.y);
        }
    }
    if (player.position) {
        return regionAt(player.position.x, player.position.y);
    }
    return null;
}

function playerIdOf(player) {
    if (typeof player.getId === 'function') {
        return player.getId();
    }
    return player.id !== undefined ? player.id : null;
}

function storedRegion(player) {
    if (typeof player.getStorageValue !== 'function') {
        return null;
    }
    try {
        const value = player.getStorageValue('region.current');
        return typeof value === 'string' && value ? value : null;
    } catch (error) {
        return null;
    }
}

function storeRegion(player, region) {
    if (typeof player.setStorageValue !== 'function') {
        return;
    }
    try {
        player.setStorageValue('region.current', region);
        // The real player wrapper stores numeric storages; if the write was
        // coerced to NaN, write a stable numeric code instead so saving the
        // character never produces a broken storage row. Test mocks that keep
        // the string untouched keep the region name as-is.
        if (typeof player.getStorageValue === 'function') {
            const readBack = player.getStorageValue('region.current');
            if (typeof readBack === 'number' && Number.isNaN(readBack)) {
                player.setStorageValue('region.current', REGION_CODES[region] || 0);
            }
        }
    } catch (error) {
        // A storage failure must not interrupt region announcements.
    }
}

module.exports = {
    type: 'globalevent',
    name: 'regions',
    event: 'think',
    interval: 1000,

    regionAt,

    onThink() {
        if (typeof Game === 'undefined' || !Game || typeof Game.getPlayers !== 'function') {
            return;
        }
        const players = Game.getPlayers();
        if (!Array.isArray(players)) {
            return;
        }
        players.forEach((player) => {
            if (!player) {
                return;
            }
            const region = regionOfPlayer(player);
            if (!region) {
                return;
            }
            const id = playerIdOf(player);
            let previous = storedRegion(player);
            if (previous === null || previous === undefined) {
                previous = rememberedRegion(player, id);
            }
            if (previous === region) {
                rememberRegion(player, id, region);
                return;
            }
            storeRegion(player, region);
            if (typeof player.sendTextMessage === 'function') {
                player.sendTextMessage('Entering: ' + region);
            }
            rememberRegion(player, id, region);
        });
    }
};
