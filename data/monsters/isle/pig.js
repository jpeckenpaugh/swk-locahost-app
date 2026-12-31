'use strict';

/**
 * Pig — a peaceful meadow forager of the eastern meadow.
 *
 * Original creature for Wukong Isle. Friendly wildlife: it never attacks and
 * cannot be attacked (`hostile: false`, `attackable: false`). It wanders a few
 * tiles around its home and offers no loot or experience.
 */

module.exports = {
    type: 'monster',
    name: 'Pig',
    family: 'pig',
    tags: ['pig', 'meadow', 'friendly', 'passive'],

    description: 'a round meadow pig',
    experience: 0,
    health: 40,
    maxHealth: 40,
    race: 'blood',
    corpse: 40205,   // beast remains
    speed: 55,
    manaCost: 0,

    outfit: {
        lookType: 515,
        head: 112,
        body: 118,
        legs: 96,
        feet: 62,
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
        defense: 1,
        armor: 0
    },

    elements: [],
    immunities: [],

    voices: {
        interval: 7000,
        chance: 10,
        lines: [
            { text: 'Oink.', yell: false },
            { text: 'Snort-snort.', yell: false }
        ]
    },

    loot: []
};
