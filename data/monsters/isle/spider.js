'use strict';

/**
 * Spider — a fast, fragile ambusher of the southern grove.
 *
 * Original creature for Wukong Isle. It has the lowest health of the hostile
 * creatures and moves quickly, but its bite is light.
 */

module.exports = {
    type: 'monster',
    name: 'Spider',
    family: 'spider',
    tags: ['spider', 'arachnid', 'hostile'],

    description: 'a dark island spider',
    experience: 8,
    health: 20,
    maxHealth: 20,
    race: 'blood',
    corpse: 40205,   // beast remains
    speed: 88,
    manaCost: 150,

    outfit: {
        lookType: 512,
        head: 36,
        body: 28,
        legs: 44,
        feet: 52,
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
        { name: 'melee', interval: 2000, chance: 80, minDamage: 0, maxDamage: -4 }
    ],

    defenses: {
        defense: 1,
        armor: 0
    },

    elements: [
        { type: 'earth', percent: 10 }
    ],

    immunities: [],

    voices: {
        interval: 5000,
        chance: 12,
        lines: [
            { text: 'Skitter-skitter.', yell: false },
            { text: 'Chk-chk.', yell: false }
        ]
    },

    loot: [
        { id: 40204, chance: 30000, maxCount: 1 }   // jade coin (30 %)
    ]
};
