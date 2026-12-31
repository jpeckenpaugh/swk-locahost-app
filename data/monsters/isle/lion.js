'use strict';

/**
 * Lion — a golden maned lounger of the western wood.
 *
 * Original creature for Wukong Isle. Friendly wildlife: it watches the path
 * with lazy eyes and never attacks. It cannot be attacked or pushed.
 */

module.exports = {
    type: 'monster',
    name: 'Lion',
    family: 'lion',
    tags: ['lion', 'wood', 'friendly', 'passive'],

    description: 'a golden-maned island lion',
    experience: 0,
    health: 90,
    maxHealth: 90,
    race: 'blood',
    corpse: 40205,   // beast remains
    speed: 62,
    manaCost: 0,

    outfit: {
        lookType: 517,
        head: 124,
        body: 118,
        legs: 96,
        feet: 60,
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
        armor: 1
    },

    elements: [],
    immunities: [],

    voices: {
        interval: 9000,
        chance: 10,
        lines: [
            { text: 'Rrrowr.', yell: false },
            { text: 'Hrrrmm.', yell: false }
        ]
    },

    loot: []
};
