'use strict';

/**
 * THE TIDE PEARL — creature events (Wukong Isle).
 *
 * login: starts the quest and opens the first mission the first time the
 *        character enters the world.
 * kill:  feeds defeated monsters into the quest helper (southern culls and
 *        the Tide Pearl drop from a naga or crab).
 */

const tide = require('../../quests/tide.js');

module.exports = [
    {
        type: 'event',
        event: 'login',
        onLogin(player) {
            if (!player) {
                return false;
            }
            tide.ensureQuest(player);
            return true;
        }
    },
    {
        type: 'event',
        event: 'kill',
        onKill(player, monster) {
            if (!player || !monster) {
                return false;
            }
            if (typeof player.isPlayer === 'function' && !player.isPlayer()) {
                return false;
            }
            if (typeof monster.getName !== 'function') {
                return false;
            }
            const name = monster.getName();
            if (!name) {
                return false;
            }
            tide.onMonsterKill(player, String(name));
            return true;
        }
    }
];
