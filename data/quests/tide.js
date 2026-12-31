'use strict';

/**
 * THE TIDE PEARL — quest state helper (Wukong Isle).
 *
 * This module lives outside `data/scripts/` on purpose: the content loader
 * only scans `data/scripts/`, so this is a plain CommonJS helper shared by the
 * quest definition, its login/kill events, and the village NPC dialogue.
 *
 * Storages used (all numeric, as the engine expects):
 *   tide.quest       0/1   quest started (startValue in the quest diary is 1)
 *   tide.village     0..3  villagers met: Elder Tamarin, Keeper Mango, Pip
 *   tide.met.elder   0/1   met Elder Tamarin
 *   tide.met.mango   0/1   met Keeper Mango
 *   tide.met.pip     0/1   met Pip
 *   tide.snakes      0..3  snakes culled in the Southern Wilds
 *   tide.scorpions   0..2  scorpions culled in the Southern Wilds
 *   tide.spiders     0..1  spiders culled in the Southern Wilds
 *   tide.pearl       0/1   Tide Pearl recovered from a naga or crab
 *   tide.done        0/1   Tide Pearl returned to Elder Tamarin
 *
 * The helper only calls player methods that exist, so simple mocks can drive
 * the whole quest flow in content verification.
 */

const { EFECTO } = require('../../shared/js/efectos.mjs');

const QUEST_STORAGE = 'tide.quest';
const VILLAGE_STORAGE = 'tide.village';
const SNAKES_STORAGE = 'tide.snakes';
const SCORPIONS_STORAGE = 'tide.scorpions';
const SPIDERS_STORAGE = 'tide.spiders';
const PEARL_STORAGE = 'tide.pearl';
const DONE_STORAGE = 'tide.done';

const PEARL_ITEM = 40309;
const CIRCLET_ITEM = 40310;
const REWARD_MONEY = 15;

const MAX = { snakes: 3, scorpions: 2, spiders: 1 };

const VILLAGERS = [
    { key: 'elder', name: 'Elder Tamarin' },
    { key: 'mango', name: 'Keeper Mango' },
    { key: 'pip', name: 'Pip' }
];

const SOUTH_MONSTERS = {
    snake: { key: 'snakes', storage: SNAKES_STORAGE, max: MAX.snakes, label: 'Snakes' },
    scorpion: { key: 'scorpions', storage: SCORPIONS_STORAGE, max: MAX.scorpions, label: 'Scorpions' },
    spider: { key: 'spiders', storage: SPIDERS_STORAGE, max: MAX.spiders, label: 'Spiders' }
};

// ---------------------------------------------------------------------------
// Tolerant accessors for both real player wrappers and small test mocks
// ---------------------------------------------------------------------------

function getStore(player, key) {
    if (!player) {
        return null;
    }
    if (typeof player.getStorageValue === 'function') {
        try {
            const value = player.getStorageValue(key);
            return value === undefined || value === null ? null : value;
        } catch (error) {
            // fall through to the Map fallback below
        }
    }
    if (player.storages instanceof Map) {
        const value = player.storages.get(String(key));
        return value === undefined || value === null ? null : value;
    }
    return null;
}

function setStore(player, key, value) {
    if (!player) {
        return false;
    }
    if (typeof player.setStorageValue === 'function') {
        try {
            const result = player.setStorageValue(key, value);
            if (result !== false) {
                return true;
            }
        } catch (error) {
            // fall through to the Map fallback below
        }
    }
    if (!(player.storages instanceof Map)) {
        player.storages = new Map();
    }
    player.storages.set(String(key), value);
    return true;
}

function sayTo(player, text) {
    if (player && typeof player.sendTextMessage === 'function') {
        player.sendTextMessage(text);
    }
}

function magicEffect(player) {
    if (player && typeof player.sendMagicEffect === 'function') {
        player.sendMagicEffect(EFECTO.MAGIA_AZUL);
    }
}

function playerName(player) {
    if (player && typeof player.getName === 'function') {
        const name = player.getName();
        if (name) {
            return String(name);
        }
    }
    return 'Sun Wukong';
}

function clampInt(value, max) {
    const n = Number(value);
    const safe = Number.isFinite(n) ? Math.trunc(n) : 0;
    return Math.max(0, Math.min(max, safe));
}

function countItem(player, typeId) {
    if (player && typeof player.getItemCount === 'function') {
        try {
            const count = Number(player.getItemCount(typeId));
            return Number.isFinite(count) ? Math.max(0, count) : 0;
        } catch (error) {
            return 0;
        }
    }
    return 0;
}

function removeItem(player, typeId, count) {
    if (player && typeof player.removeItem === 'function') {
        try {
            return player.removeItem(typeId, count);
        } catch (error) {
            return false;
        }
    }
    return false;
}

function addItem(player, typeId, count) {
    if (player && typeof player.addItem === 'function') {
        try {
            const result = player.addItem(typeId, count);
            if (result === undefined || result === null) {
                return { ok: true };
            }
            if (typeof result === 'object') {
                return { ok: result.ok === true, reason: result.reason };
            }
            return { ok: result === true };
        } catch (error) {
            return { ok: false, reason: 'error' };
        }
    }
    return { ok: true };
}

function addMoney(player, amount) {
    if (player && typeof player.addMoney === 'function') {
        try {
            return player.addMoney(amount);
        } catch (error) {
            return false;
        }
    }
    return false;
}

function isMet(player, key) {
    const flag = getStore(player, 'tide.met.' + key);
    return flag !== null && Number(flag) >= 1;
}

function remainingVillagers(player) {
    return VILLAGERS.filter((villager) => !isMet(player, villager.key));
}

function listNames(villagers) {
    const names = villagers.map((villager) => villager.name);
    if (names.length === 0) {
        return '';
    }
    if (names.length === 1) {
        return names[0];
    }
    if (names.length === 2) {
        return names[0] + ' and ' + names[1];
    }
    return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
}

// ---------------------------------------------------------------------------
// Quest API
// ---------------------------------------------------------------------------

/**
 * Starts the quest on login if it has never been started.
 * @returns {boolean} true when the quest was started by this call.
 */
function ensureQuest(player) {
    if (!player) {
        return false;
    }
    const current = getStore(player, QUEST_STORAGE);
    if (current === null) {
        setStore(player, QUEST_STORAGE, 1);
        setStore(player, VILLAGE_STORAGE, 0);
        sayTo(player, 'New quest: “The Tide Pearl”. Speak with the villagers of Wukong Village.');
        return true;
    }
    return false;
}

/**
 * Marks a villager as met during the first mission.
 * @param {'elder'|'mango'|'pip'} key
 * @returns {{met: boolean, count: number, villageComplete: boolean}}
 */
function meetVillager(player, key) {
    const villagerKey = String(key || '').toLowerCase();
    const current = clampInt(getStore(player, VILLAGE_STORAGE), 3);
    if (!player || !VILLAGERS.some((villager) => villager.key === villagerKey)) {
        return { met: false, count: current, villageComplete: current >= 3 };
    }

    const quest = getStore(player, QUEST_STORAGE);
    const done = getStore(player, DONE_STORAGE);
    const active = quest !== null && Number(quest) >= 1 &&
        !(done !== null && Number(done) >= 1);
    if (!active) {
        return { met: false, count: current, villageComplete: current >= 3 };
    }
    if (isMet(player, villagerKey)) {
        return { met: false, count: current, villageComplete: current >= 3 };
    }

    setStore(player, 'tide.met.' + villagerKey, 1);
    const before = current;
    const count = Math.min(3, before + 1);
    setStore(player, VILLAGE_STORAGE, count);

    if (count >= 3) {
        // All three villagers have been heard: open the three southern hunts.
        setStore(player, SNAKES_STORAGE, 0);
        setStore(player, SCORPIONS_STORAGE, 0);
        setStore(player, SPIDERS_STORAGE, 0);
        if (before < 3) {
            sayTo(player, 'Elder Tamarin: “The southern wilds have grown bold. Cull the serpents, scorpions and spiders there.”');
        }
    }

    return { met: true, count: count, villageComplete: count >= 3 };
}

/** Current southern hunt counters, clamped to their quest maxima. */
function southProgress(player) {
    const snakes = clampInt(getStore(player, SNAKES_STORAGE), MAX.snakes);
    const scorpions = clampInt(getStore(player, SCORPIONS_STORAGE), MAX.scorpions);
    const spiders = clampInt(getStore(player, SPIDERS_STORAGE), MAX.spiders);
    return {
        snakes: snakes,
        scorpions: scorpions,
        spiders: spiders,
        done: snakes >= MAX.snakes && scorpions >= MAX.scorpions && spiders >= MAX.spiders
    };
}

/**
 * Handles a monster kill for the quest. Snake/Scorpion/Spider count towards the
 * southern hunt; Naga/Crab can yield the Tide Pearl once the south is cleared.
 * @returns {boolean} whether the kill was relevant to the quest.
 */
function onMonsterKill(player, monsterName) {
    if (!player) {
        return false;
    }
    const quest = getStore(player, QUEST_STORAGE);
    if (quest === null || Number(quest) < 1) {
        return false;
    }
    const village = clampInt(getStore(player, VILLAGE_STORAGE), 3);
    if (village < 3) {
        return false;
    }
    const doneValue = getStore(player, DONE_STORAGE);
    if (doneValue !== null && Number(doneValue) >= 1) {
        return false;
    }

    const name = String(monsterName || '').trim().toLowerCase();
    if (!name) {
        return false;
    }

    const south = SOUTH_MONSTERS[name];
    if (south) {
        const before = southProgress(player);
        const current = before[south.key];
        if (current < south.max) {
            const next = current + 1;
            setStore(player, south.storage, next);
            sayTo(player, south.label + ' culled: ' + next + ' of ' + south.max + '.');
            const after = southProgress(player);
            if (!before.done && after.done) {
                if (getStore(player, PEARL_STORAGE) === null) {
                    setStore(player, PEARL_STORAGE, 0);
                }
                sayTo(player, 'The southern wilds are quieter. A naga or crab on the north beach may hold the stolen Tide Pearl.');
            }
        }
        return true;
    }

    if (name === 'naga' || name === 'crab') {
        const progress = southProgress(player);
        if (!progress.done) {
            return false;
        }
        const pearl = getStore(player, PEARL_STORAGE);
        if (pearl === null || Number(pearl) !== 0) {
            return false;
        }
        if (doneValue !== null && Number(doneValue) !== 0) {
            return false;
        }

        const added = addItem(player, PEARL_ITEM, 1);
        if (!added.ok) {
            sayTo(player, 'The Tide Pearl slips free, but your backpack is full. Make room and hunt another naga or crab.');
            return true;
        }
        setStore(player, PEARL_STORAGE, 1);
        setStore(player, DONE_STORAGE, 0);
        magicEffect(player);
        sayTo(player, 'A luminous Tide Pearl tumbles free! Return it to Elder Tamarin.');
        return true;
    }

    return false;
}

/**
 * State-aware greeting for Elder Tamarin. Advances meeting the elder, turns in
 * the Tide Pearl (removing it, granting the Sunforged Circlet and 15 jade
 * coins), or returns the next useful hint.
 */
function elderGreetingText(player, fallbackGreeting) {
    if (!player) {
        return fallbackGreeting || '';
    }
    const fallback = fallbackGreeting ||
        'Elder Tamarin: “Welcome to Wukong Village, traveler.”';

    meetVillager(player, 'elder');
    if (getStore(player, QUEST_STORAGE) === null) {
        ensureQuest(player);
        meetVillager(player, 'elder');
    }

    const quest = getStore(player, QUEST_STORAGE);
    if (quest === null || Number(quest) < 1) {
        return fallback;
    }

    const doneValue = getStore(player, DONE_STORAGE);
    const completed = doneValue !== null && Number(doneValue) >= 1;
    const pearl = getStore(player, PEARL_STORAGE);
    const hasPearlStage = pearl !== null && Number(pearl) >= 1;

    if (completed) {
        return 'Elder Tamarin: “The Tide Pearl is home, the Tide Grotto beneath the north beach is quiet again, and the village rests easy. Thank you, ' + playerName(player) + '.”';
    }

    if (hasPearlStage) {
        if (countItem(player, PEARL_ITEM) >= 1) {
            removeItem(player, PEARL_ITEM, 1);
            const reward = addItem(player, CIRCLET_ITEM, 1);
            addMoney(player, REWARD_MONEY);
            setStore(player, DONE_STORAGE, 1);
            magicEffect(player);
            sayTo(player, 'Quest complete: “The Tide Pearl”. You receive the Sunforged Circlet and 15 jade coins.');
            if (!reward.ok) {
                sayTo(player, 'Your backpack is full, so the Sunforged Circlet could not fit; make room for it.');
                return 'Elder Tamarin: “You found it! The Tide Pearl sings again — thank you, ' + playerName(player) + '. Make room in your pack for the Sunforged Circlet.”';
            }
            return 'Elder Tamarin: “You found it! The Tide Pearl sings again — thank you, ' + playerName(player) + '. Wear the Sunforged Circlet with honor.”';
        }
        return 'Elder Tamarin: “You carry the hope of the Tide Pearl, but not the pearl itself. Bring the Tide Pearl from the Tide Grotto to me, ' + playerName(player) + '.”';
    }

    const village = clampInt(getStore(player, VILLAGE_STORAGE), 3);
    if (village < 3) {
        const remaining = remainingVillagers(player);
        const who = remaining.length > 0 ? listNames(remaining) : 'Keeper Mango and Pip';
        return 'Elder Tamarin: “The Tide Pearl is not lost yet. The village must stand together first: speak with ' + who + ' as well, ' + playerName(player) + '.”';
    }

    const progress = southProgress(player);
    if (!progress.done) {
        return 'Elder Tamarin: “To find the Tide Pearl, quiet the southern wilds. Cull the snakes (' +
            progress.snakes + ' of 3), scorpions (' + progress.scorpions + ' of 2) and spiders (' +
            progress.spiders + ' of 1) there.”';
    }

    return 'Elder Tamarin: “The south is quiet, but the Tide Pearl is still missing. Find the tidal pool near the naga shrine on the north beach and descend into the Tide Grotto; crabs (or nagas) there may hold the Tide Pearl.”';
}

/** Short state-aware hint for Keeper Mango, Pip, or anyone asking about the quest. */
function hintFor(player, npcKey) {
    if (!player) {
        return 'The Tide Pearl is our village treasure. Ask Elder Tamarin about it.';
    }
    const quest = getStore(player, QUEST_STORAGE);
    if (quest === null || Number(quest) < 1) {
        return 'The Tide Pearl? Speak with Elder Tamarin in Wukong Village — he knows the old stories.';
    }
    const doneValue = getStore(player, DONE_STORAGE);
    if (doneValue !== null && Number(doneValue) >= 1) {
        return 'The Tide Pearl is safe in Wukong Village and the Tide Grotto beneath the north beach is quiet again. The east meadow and west woods are peaceful.';
    }
    const pearl = getStore(player, PEARL_STORAGE);
    if (pearl !== null && Number(pearl) >= 1) {
        return 'You have the Tide Pearl! Bring it to Elder Tamarin in Wukong Village to finish the quest.';
    }
    const village = clampInt(getStore(player, VILLAGE_STORAGE), 3);
    if (village < 3) {
        const remaining = remainingVillagers(player);
        const who = remaining.length > 0 ? listNames(remaining) : 'the villagers';
        return 'The Tide Pearl is tied to our village. Speak with ' + who +
            '; then look to the southern wilds, the north beach and the Tide Grotto below it, while the east meadow and west woods stay peaceful.';
    }
    const progress = southProgress(player);
    if (!progress.done) {
        return 'The Tide Pearl was stolen by the creatures of the southern wilds. Hunt snakes (' +
            progress.snakes + '/3), scorpions (' + progress.scorpions + '/2) and spiders (' +
            progress.spiders + '/1) there.';
    }
    return 'The southern wilds are quiet. Find the tidal pool near the naga shrine on the north beach and descend into the Tide Grotto; crabs (or nagas) there may hold the Tide Pearl. The east meadow and west woods are peaceful.';
}

module.exports = {
    QUEST_STORAGE,
    VILLAGE_STORAGE,
    SNAKES_STORAGE,
    SCORPIONS_STORAGE,
    SPIDERS_STORAGE,
    PEARL_STORAGE,
    DONE_STORAGE,
    PEARL_ITEM,
    CIRCLET_ITEM,
    REWARD_MONEY,
    MAX,
    VILLAGERS,
    ensureQuest,
    meetVillager,
    southProgress,
    onMonsterKill,
    elderGreetingText,
    hintFor
};
