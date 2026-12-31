'use strict';

/**
 * Snake — a quick, thin pest of the southern grass.
 *
 * Original creature for Wukong Isle. Its bite is weak, but it darts in fast;
 * a level-1 Wukong with his full gear can trade blows safely.
 */

module.exports = {
    type: 'monster',
    name: 'Snake',
    family: 'snake',
    tags: ['snake', 'reptile', 'hostile'],

    description: 'a green island snake',
    experience: 8,
    health: 24,
    maxHealth: 24,
    race: 'blood',
    corpse: 40205,   // beast remains
    speed: 70,
    manaCost: 150,

    outfit: {
        lookType: 510,
        head: 72,
        body: 108,
        legs: 84,
        feet: 40,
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
        { name: 'melee', interval: 2000, chance: 80, minDamage: 0, maxDamage: -5 }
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
            { text: 'Hsssss...', yell: false },
            { text: 'Ssss-tk!', yell: false }
        ]
    },

    loot: [
        { id: 40204, chance: 35000, maxCount: 1 }   // jade coin (35 %)
    ]
};
