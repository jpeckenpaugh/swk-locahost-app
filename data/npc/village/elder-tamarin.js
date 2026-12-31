'use strict';

/**
 * Elder Tamarin — the patient elder of the monkey village.
 *
 * Original dialogue for Wukong Isle. The order of `keywords` matters: the
 * first matching entry wins, so greetings come first and the farewell comes
 * last among the entries that matter. Greetings advance “The Tide Pearl”
 * quest through the shared helper in `data/quests/tide.js`.
 */

const tide = require('../../quests/tide.js');

module.exports = {

    type: 'npc',
    name: 'Elder Tamarin',

    default: (npc, player) => {
        npc.say('I did not catch that, ' + player.getName() + '. Ask me about the "village", the "regions", "monsters", or Wukong\'s "gear".');
    },

    keywords: [
        {
            words: ['hello', 'hi', 'hey', 'greetings', 'good morning', 'good day', 'morning', 'peace', 'salutations'],
            greeting: true,
            say: (npc, player) => {
                const fallback = 'Welcome, ' + player.getName() +
                    '. I am Elder Tamarin, keeper of the village stories. Ask me about the "village", the "regions", or "monsters" if you are heading out.';
                npc.say(tide.elderGreetingText(player, fallback));
            }
        },
        {
            words: ['quest', 'quests', 'mission', 'missions', 'task', 'tide', 'tide pearl', 'pearl', 'elder', 'reward', 'rewards'],
            say: (npc, player) => {
                const fallback = 'Elder Tamarin: “The Tide Pearl is our village treasure. Ask me how you can help.”';
                npc.say(tide.elderGreetingText(player, fallback));
            }
        },
        {
            words: ['staff', 'ruyi', 'ruyi staff', 'weapon', 'weapons', 'club'],
            say: (npc) => {
                npc.say('The Ruyi staff is yours to carry, Sun Wukong. It strikes hard and guards well, but even a good staff needs a steady hand. Keep it in your "hand" and let your "gourd" guard the other side.');
            }
        },
        {
            words: ['gourd', 'magic gourd', 'shield', 'offhand'],
            say: (npc) => {
                npc.say('Your magic gourd is a fine shield. Hold it high and blows will glance away, though it will not stop every sting or bite.');
            }
        },
        {
            words: ['pebbles', 'river pebbles', 'stone', 'stones', 'ammo', 'ammunition'],
            say: (npc) => {
                npc.say('River pebbles are small but useful. Keep a pouch of them ready in your ammunition slot, and save a few for the stubborn crabs on the north beach.');
            }
        },
        {
            words: ['peaches', 'peach', 'bananas', 'banana', 'food'],
            say: (npc) => {
                npc.say('Peaches and bananas grow in the grove. They are a monkey\'s fare: simple, sweet, and worth carrying on a long walk.');
            }
        },
        {
            words: ['jade', 'jade coin', 'jade coins', 'coin', 'coins', 'money', 'currency'],
            say: (npc) => {
                npc.say('Jade coins are the island\'s currency. The creatures here sometimes carry one or two, so a careful hunter never goes completely broke.');
            }
        },
        {
            words: ['gear', 'equipment', 'equip', 'armor', 'armour', 'outfit', 'items', 'inventory'],
            say: (npc) => {
                npc.say('A monkey prepares before wandering. Golden fillet, chain vest, tiger-skin kilt, cloud-walking boots, jade prayer beads, the Ruyi "staff", the magic "gourd", and a pouch of river "pebbles" — carry them all and you will walk farther than you could bare-handed.');
            }
        },
        {
            words: ['village', 'home', 'monkeys', 'people', 'elder', 'tamarin'],
            say: (npc) => {
                npc.say('This is our village, a quiet ring of huts close to the temple. Keeper Mango keeps the stores and Pip watches the paths. Stay awhile and listen before you set out.');
            }
        },
        {
            words: ['north', 'north beach', 'beach', 'shore', 'sea', 'coast'],
            say: (npc) => {
                npc.say('North takes you down to the beach. Nagas coil in the wet sand and crabs snap at anything near the waterline. Near the naga shrine, a tidal pool descends into the Tide Grotto; mind your footing and do not let them surround you.');
            }
        },
        {
            words: ['south', 'south woods', 'danger', 'dangerous', 'snakes', 'snake', 'scorpions', 'scorpion', 'spiders', 'spider'],
            say: (npc) => {
                npc.say('The south is the dangerous quarter. Snakes hiss through the grass, scorpions click under the stones, and spiders drop from the branches. Go slowly, and only when your gear is ready.');
            }
        },
        {
            words: ['east', 'east meadow', 'meadow', 'pigs', 'pig', 'bulls', 'bull'],
            say: (npc) => {
                npc.say('East is friendly ground. Pigs root around the meadow and bulls graze nearby. They mean you no harm, so leave them in peace; above the trees, the Canopy Walk winds through the leaves.');
            }
        },
        {
            words: ['west', 'west woods', 'lions', 'lion', 'bears', 'bear'],
            say: (npc) => {
                npc.say('West belongs to the great beasts: lions doze in the shade and bears amble through the trees. Above them rise the Lion Savanna and Lion Peak, while the bear caves — Bear Den, Bear Hollow and the Deep Den — sleep beneath the western cliffs.');
            }
        },
        {
            words: ['regions', 'region', 'directions', 'direction', 'map', 'where', 'island', 'around', 'paths'],
            say: (npc) => {
                npc.say('The island has four surface quarters around the elevated village, ringed by the Village Cliffs. North is the beach with nagas and crabs, and below it the Tide Grotto and Sunken Reef; south is dangerous, with snakes, scorpions and spiders; east is friendly meadow with pigs and bulls, with the Canopy Walk above the trees; west is the calm wood of lions and bears, rising to the Lion Savanna and Lion Peak, with the bear caves beneath.');
            }
        },
        {
            words: ['monsters', 'monster', 'creatures', 'creature', 'enemies', 'foes', 'hazards', 'wildlife'],
            say: (npc) => {
                npc.say('Not every creature here is a foe. The pigs and bulls to the east, and the lions and bears to the west, are peaceful. Only the snakes, scorpions, spiders, nagas and crabs will trouble a traveler.');
            }
        },
        {
            words: ['canopy', 'canopy walk', 'cave', 'caves', 'bear den', 'bear hollow', 'deep den', 'grotto', 'tide grotto', 'sunken reef', 'peak', 'lion peak', 'lion savanna', 'stairs', 'stone steps', 'steps', 'climb', 'climbing vine', 'vine', 'tidal pool', 'highland', 'highland paths', 'village cliffs'],
            say: (npc) => {
                npc.say('Stone stairs and climbing vines link the levels. The elevated village sits above the Village Cliffs; the Canopy Walk spans the eastern trees; the Lion Savanna and Lion Peak rise to the west; the bear caves — Bear Den, Bear Hollow and the Deep Den — lie beneath the western cliffs; and the tidal pool on the north beach leads down into the Tide Grotto and the Sunken Reef.');
            }
        },
        {
            words: ['help', 'hint', 'hints', 'advice', 'tips', 'guide', 'how'],
            say: (npc) => {
                npc.say('Keep your gear equipped, carry peaches or bananas for the road, and head south carefully. Ask me about "north", "south", "east" or "west", or about the "canopy", "caves", "peak" or "grotto" before you choose a path.');
            }
        },
        {
            words: ['farewell', 'goodbye', 'bye', 'see you', 'until next time', 'later', 'take care'],
            farewell: true,
            say: (npc, player) => {
                npc.say('Walk safely, ' + player.getName() + '. Return to the village whenever you need rest or counsel.');
            }
        }
    ]
};
