'use strict';

/**
 * Crab — a pinch-happy shoreline scavenger.
 *
 * Original creature for Wukong Isle. Slow and heavily shelled, but its claws
 * are not much of a threat to a geared monkey.
 */

module.exports = {
    type: 'monster',
    name: 'Crab',
    family: 'crab',
    tags: ['crab', 'shore', 'hostile'],

    description: 'a red-clawed island crab',
    experience: 14,
    health: 36,
    maxHealth: 36,
    race: 'blood',
    corpse: 40205,   // beast remains
    speed: 65,
    manaCost: 150,

    outfit: {
        lookType: 514,
        head: 118,
        body: 98,
        legs: 108,
        feet: 72,
        addons: 0
    },

    changeTarget: { interval: 4000, chance: 20 },

    strategiesTarget: {
        nearest: 100,
        health: 100,
        damage: 100,
        random: 0
    },

    flags: {
        summonable: true,
        attackable: true,
        hostile: true,
        convinceable: true,
        pushable: true,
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

    attacks: [
        { name: 'melee', interval: 2000, chance: 80, minDamage: 0, maxDamage: -6 }
    ],

    defenses: {
        defense: 4,
        armor: 2
    },

    elements: [
        { type: 'ice', percent: 10 }
    ],

    immunities: [],

    voices: {
        interval: 5000,
        chance: 12,
        lines: [
            { text: 'Clack-clack.', yell: false },
            { text: 'Snip-snip.', yell: false }
        ]
    },

    loot: [
        { id: 40204, chance: 40000, maxCount: 1 }   // jade coin (40 %)
    ]
};
