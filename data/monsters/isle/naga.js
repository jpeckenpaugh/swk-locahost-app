'use strict';

/**
 * Naga — a coiled serpent-folk guardian of the northern shore.
 *
 * Original creature for Wukong Isle. The toughest of the hostile creatures:
 * better defenses and the hardest bite, with up to two jade coins.
 */

module.exports = {
    type: 'monster',
    name: 'Naga',
    family: 'naga',
    tags: ['naga', 'serpent', 'shore', 'hostile'],

    description: 'a scaled naga from the northern surf',
    experience: 22,
    health: 50,
    maxHealth: 50,
    race: 'blood',
    corpse: 40205,   // beast remains
    speed: 90,
    manaCost: 250,

    outfit: {
        lookType: 513,
        head: 84,
        body: 116,
        legs: 68,
        feet: 48,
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
        { name: 'melee', interval: 2000, chance: 80, minDamage: 0, maxDamage: -9 }
    ],

    defenses: {
        defense: 3,
        armor: 2
    },

    elements: [
        { type: 'earth', percent: 20 }
    ],

    immunities: [],

    voices: {
        interval: 6000,
        chance: 12,
        lines: [
            { text: 'Sssso... a visitor.', yell: false },
            { text: 'The tide takesss all.', yell: false }
        ]
    },

    loot: [
        { id: 40204, chance: 60000, maxCount: 2 }   // jade coin (60 %, up to 2)
    ]
};
