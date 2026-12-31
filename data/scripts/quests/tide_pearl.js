'use strict';

/**
 * THE TIDE PEARL — quest diary definition (Wukong Isle).
 *
 * The diary is computed from player storages, exactly like TFS quests.xml:
 * this module only declares the missions and their ranges. The story progress
 * is moved by `data/quests/tide.js`, its login/kill event module, and the
 * village NPCs.
 *
 * Missions stay hidden in the diary while their storage is null or below
 * `startValue`; once the village is met, the three southern hunt counters are
 * opened at 0, then the pearl mission, then the return mission.
 */

module.exports = {
    type: 'quest',
    name: 'The Tide Pearl',
    storage: 'tide.quest',
    startValue: 1,
    missions: [
        {
            name: 'Wake the Village',
            storage: 'tide.village',
            startValue: 0,
            endValue: 3,
            description: (v) => {
                const met = Math.max(0, Math.min(3, Number(v) || 0));
                return 'Speak with Elder Tamarin, Keeper Mango and Pip in Wukong Village. (Met ' + met + ' of 3.)';
            }
        },
        {
            name: 'Serpents in the Grass',
            storage: 'tide.snakes',
            startValue: 0,
            endValue: 3,
            description: (v) => {
                const n = Math.max(0, Math.min(3, Number(v) || 0));
                return n >= 3
                    ? 'The snakes of the Southern Wilds have been driven back.'
                    : 'Cull the snakes in the Southern Wilds. (' + n + ' of 3)';
            }
        },
        {
            name: 'Stingers in the Dunes',
            storage: 'tide.scorpions',
            startValue: 0,
            endValue: 2,
            description: (v) => {
                const n = Math.max(0, Math.min(2, Number(v) || 0));
                return n >= 2
                    ? 'The scorpions of the Southern Wilds have been driven back.'
                    : 'Cull the scorpions in the Southern Wilds. (' + n + ' of 2)';
            }
        },
        {
            name: 'Shadows in the Weave',
            storage: 'tide.spiders',
            startValue: 0,
            endValue: 1,
            description: (v) => {
                const n = Math.max(0, Math.min(1, Number(v) || 0));
                return n >= 1
                    ? 'The weaving spider of the Southern Wilds has been dealt with.'
                    : 'Deal with the spider lurking in the Southern Wilds. (' + n + ' of 1)';
            }
        },
        {
            name: 'The Stolen Tide Pearl',
            storage: 'tide.pearl',
            startValue: 0,
            endValue: 1,
            description: 'Recover the Tide Pearl from the naga and crabs on the north beach.'
        },
        {
            name: 'Return to Elder Tamarin',
            storage: 'tide.done',
            startValue: 0,
            endValue: 1,
            description: 'Bring the Tide Pearl back to Elder Tamarin in Wukong Village.'
        }
    ]
};
