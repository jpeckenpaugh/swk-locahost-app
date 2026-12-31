'use strict';

/**
 * Scorpion — an armored stinger that hides beneath southern stones.
 *
 * Original creature for Wukong Isle. Slow to start but harder to hurt than
 * the snake, and it pays a little better in jade coins.
 */

module.exports = {
    type: 'monster',
    name: 'Scorpion',
    family: 'scorpion',
    tags: ['scorpion', 'arachnid', 'hostile'],

    description: 'a brown island scorpion',
    experience: 12,
    health: 32,
    maxHealth: 32,
    race: 'blood',
    corpse: 40205,   // beast remains
    speed: 78,
    manaCost: 150,

    outfit: {
        lookType: 511,
        head: 106,
        body: 96,
        legs: 76,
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
        { name: 'melee', interval: 2000, chance: 80, minDamage: 0, maxDamage: -7 }
    ],

    defenses: {
        defense: 2,
        armor: 1
    },

    elements: [
        { type: 'earth', percent: 10 }
    ],

    immunities: [],

    voices: {
        interval: 5000,
        chance: 12,
        lines: [
            { text: 'Click-click.', yell: false },
            { text: 'Tssssk.', yell: false }
        ]
    },

    loot: [
        { id: 40204, chance: 40000, maxCount: 1 }   // jade coin (40 %)
    ]
};
