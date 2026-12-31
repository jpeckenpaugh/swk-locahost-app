'use strict';

/**
 * REGIONS — announces the named area of the vertical island as a player moves
 * into it (Wukong Isle).
 *
 * Classification by floor (z) and position:
 *   z >= 8  west (x < 40):  z10 Deep Den, z9 Bear Hollow, else Bear Den
 *           east (x >= 40): z9 Sunken Reef, else Tide Grotto
 *   z === 7 max(|x-48|,|y-48|) <= 13 -> Village Cliffs; otherwise the surface
 *           quarters: y<=32 North Beach, y>=64 Southern Wilds, x>=64 East
 *           Meadow, x<=32 West Woods, else Island Paths
 *   z === 6 x<=34 Lion Savanna; central town footprint -> Wukong Village;
 *           elsewhere -> Highland Paths
 *   z === 5 x<=34 Lion Peak; else Canopy Walk
 *   z < 5 or any other floor -> Highland Paths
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
    PATHS: 'Island Paths',
    CLIFFS: 'Village Cliffs',
    HIGHLAND: 'Highland Paths',
    LION_SAVANNA: 'Lion Savanna',
    LION_PEAK: 'Lion Peak',
    CANOPY_WALK: 'Canopy Walk',
    BEAR_DEN: 'Bear Den',
    BEAR_HOLLOW: 'Bear Hollow',
    DEEP_DEN: 'Deep Den',
    TIDE_GROTTO: 'Tide Grotto',
    SUNKEN_REEF: 'Sunken Reef'
};

/**
 * Stable numeric codes for storage fallback. Existing regions keep their
 * historical codes 1-6; the vertical floor regions use 7-16.
 */
const REGION_CODES = {
    'Wukong Village': 1,
    'North Beach': 2,
    'Southern Wilds': 3,
    'East Meadow': 4,
    'West Woods': 5,
    'Island Paths': 6,
    'Village Cliffs': 7,
    'Highland Paths': 8,
    'Lion Savanna': 9,
    'Lion Peak': 10,
    'Canopy Walk': 11,
    'Bear Den': 12,
    'Bear Hollow': 13,
    'Deep Den': 14,
    'Tide Grotto': 15,
    'Sunken Reef': 16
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

/**
 * Region name for a map position. `z` defaults to the surface floor (7) so
 * older two-argument callers still work.
 */
function regionAt(x, y, z) {
    const px = Number(x);
    const py = Number(y);
    if (!Number.isFinite(px) || !Number.isFinite(py)) {
        return null;
    }
    const rawZ = z === undefined || z === null || z === '' ? 7 : Number(z);
    if (!Number.isFinite(rawZ)) {
        return REGIONS.HIGHLAND;
    }
    const pz = rawZ;

    if (pz >= 8) {
        if (px < 40) {
            if (pz === 10) {
                return REGIONS.DEEP_DEN;
            }
            if (pz === 9) {
                return REGIONS.BEAR_HOLLOW;
            }
            return REGIONS.BEAR_DEN;
        }
        if (pz === 9) {
            return REGIONS.SUNKEN_REEF;
        }
        return REGIONS.TIDE_GROTTO;
    }

    if (pz === 7) {
        if (Math.max(Math.abs(px - 48), Math.abs(py - 48)) <= 13) {
            return REGIONS.CLIFFS;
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

    if (pz === 6) {
        if (px <= 34) {
            return REGIONS.LION_SAVANNA;
        }
        if (Math.max(Math.abs(px - 48), Math.abs(py - 48)) <= 10) {
            return REGIONS.VILLAGE;
        }
        return REGIONS.HIGHLAND;
    }

    if (pz === 5) {
        if (px <= 34) {
            return REGIONS.LION_PEAK;
        }
        return REGIONS.CANOPY_WALK;
    }

    return REGIONS.HIGHLAND;
}

function regionOfPlayer(player) {
    if (!player) {
        return null;
    }
    if (typeof player.getPosition === 'function') {
        const pos = player.getPosition();
        if (pos) {
            return regionAt(pos.x, pos.y, pos.z);
        }
    }
    if (player.position) {
        return regionAt(player.position.x, player.position.y, player.position.z);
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

    REGIONS,
    REGION_CODES,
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
