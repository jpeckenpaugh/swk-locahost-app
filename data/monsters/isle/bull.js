'use strict';

/**
 * Bull — a broad, placid grazer of the eastern meadow.
 *
 * Original creature for Wukong Isle. Friendly wildlife: never attacks and
 * cannot be attacked, though it is sturdy enough to shrug off a shove.
 */

module.exports = {
    type: 'monster',
    name: 'Bull',
    family: 'bull',
    tags: ['bull', 'meadow', 'friendly', 'passive'],

    description: 'a sturdy meadow bull',
    experience: 0,
    health: 80,
    maxHealth: 80,
    race: 'blood',
    corpse: 40205,   // beast remains
    speed: 50,
    manaCost: 0,

    outfit: {
        lookType: 516,
        head: 88,
        body: 72,
        legs: 60,
        feet: 44,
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

    attacks: [],

    defenses: {
        defense: 2,
        armor: 1
    },

    elements: [],
    immunities: [],

    voices: {
        interval: 8000,
        chance: 10,
        lines: [
            { text: 'Mmmooo.', yell: false },
            { text: 'Hufff.', yell: false }
        ]
    },

    loot: []
};
