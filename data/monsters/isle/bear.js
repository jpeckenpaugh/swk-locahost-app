'use strict';

/**
 * Bear — a heavy, good-natured forest wanderer of the western wood.
 *
 * Original creature for Wukong Isle. Friendly wildlife: calm and immovable,
 * never attacks, and cannot be attacked or pushed.
 */

module.exports = {
    type: 'monster',
    name: 'Bear',
    family: 'bear',
    tags: ['bear', 'wood', 'friendly', 'passive'],

    description: 'a broad brown island bear',
    experience: 0,
    health: 100,
    maxHealth: 100,
    race: 'blood',
    corpse: 40205,   // beast remains
    speed: 48,
    manaCost: 0,

    outfit: {
        lookType: 518,
        head: 74,
        body: 66,
        legs: 58,
        feet: 52,
        addons: 0
    },

    changeTarget: { interval: 4000, chance: 0 },

    strategiesTarget: {
        nearest: 100,
        health: 100,
        damage: 100,
        random: 0
    },

    flags: {
        summonable: false,
        attackable: false,
        hostile: false,
        convinceable: false,
        pushable: false,
        rewardBoss: false,
        illusionable: true,
        canPushItems: false,
        canPushCreatures: false,
        staticAttackChance: 90,
        targetDistance: 1,
        runHealth: 0,
        healthHidden: false,
        isBlockable: false,
        canWalkOnEnergy: false,
        canWalkOnFire: false,
        canWalkOnPoison: false
    },

    attacks: [],

    defenses: {
        defense: 3,
        armor: 2
    },

    elements: [],
    immunities: [],

    voices: {
        interval: 9000,
        chance: 10,
        lines: [
            { text: 'Grrr-oom.', yell: false },
            { text: 'Hmph.', yell: false }
        ]
    },

    loot: []
};
