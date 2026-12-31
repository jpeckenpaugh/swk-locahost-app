'use strict';

/**
 * Keeper Mango — the village storekeeper.
 *
 * Original dialogue for Wukong Isle. Speaks about supplies, gear and the
 * island's routes in a practical, cheerful voice. Greetings record meeting
 * Mango for “The Tide Pearl” quest and offer a state-aware hint.
 */

const tide = require('../../quests/tide.js');

module.exports = {

    type: 'npc',
    name: 'Keeper Mango',

    default: (npc, player) => {
        npc.say('Hmm? Try "hello" first, ' + player.getName() + ', then ask about "gear", "peaches", "bananas", "jade coins", or the "regions".');
    },

    keywords: [
        {
            words: ['hello', 'hi', 'hey', 'greetings', 'good morning', 'good day', 'morning', 'well met'],
            greeting: true,
            say: (npc, player) => {
                const greeting = 'Hello there, ' + player.getName() +
                    '! Keeper Mango at your service. Looking for "gear", "peaches", "bananas", or news of the "regions"?';
                tide.meetVillager(player, 'mango');
                npc.say(greeting + ' ' + tide.hintFor(player, 'mango'));
            }
        },
        {
            words: ['quest', 'quests', 'mission', 'missions', 'task', 'tide', 'tide pearl', 'pearl', 'elder', 'reward', 'rewards'],
            say: (npc, player) => {
                tide.meetVillager(player, 'mango');
                npc.say('Keeper Mango: “' + tide.hintFor(player, 'mango') + '”');
            }
        },
        {
            words: ['staff', 'ruyi', 'ruyi staff', 'weapon', 'weapons', 'club'],
            say: (npc) => {
                npc.say('The Ruyi staff is a beauty. Solid in the hand, good for a swing and good for a parry. Keep it equipped and you will not regret it.');
            }
        },
        {
            words: ['gourd', 'magic gourd', 'shield', 'offhand'],
            say: (npc) => {
                npc.say('That magic gourd makes a steady shield. Swing with one hand and let the gourd catch what comes back at you.');
            }
        },
        {
            words: ['pebbles', 'river pebbles', 'stone', 'stones', 'ammo', 'ammunition'],
            say: (npc) => {
                npc.say('River pebbles, hm? I keep a hundred in your pouch whenever you set out. They are light in the hand and handy when something snaps at your ankles.');
            }
        },
        {
            words: ['peaches', 'peach', 'bananas', 'banana', 'food', 'hungry', 'eat'],
            say: (npc) => {
                npc.say('Peaches and bananas are the best provisions on the island. Sweet, filling, and they travel well in a backpack. Take some from the grove when you pass.');
            }
        },
        {
            words: ['jade', 'jade coin', 'jade coins', 'coin', 'coins', 'money', 'currency', 'trade', 'buy', 'sell', 'shop'],
            say: (npc) => {
                npc.say('Jade coins are what we trade in. You will find a few on your travels, and the creatures down south and by the shore often carry one. Spend them wisely.');
            }
        },
        {
            words: ['gear', 'equipment', 'equip', 'armor', 'armour', 'outfit', 'items', 'inventory', 'kit'],
            say: (npc) => {
                npc.say('Your kit is all here: golden fillet on your head, golden chain vest, tiger-skin kilt, cloud-walking boots, jade prayer beads, the Ruyi "staff", the magic "gourd", and a pouch of "pebbles". Everything a traveling monkey could want.');
            }
        },
        {
            words: ['village', 'home', 'monkeys', 'people', 'store', 'stores', 'mango', 'keeper'],
            say: (npc) => {
                npc.say('The village is small but sturdy. Elder Tamarin gives the advice, Pip runs ahead on the paths, and I make sure everyone has what they need before leaving.');
            }
        },
        {
            words: ['north', 'north beach', 'beach', 'shore', 'sea', 'coast'],
            say: (npc) => {
                npc.say('North leads to the beach. Watch for nagas near the surf and crabs scuttling over the sand. Near the naga shrine, a tidal pool drops into the Tide Grotto; bring a good shield and do not rush them.');
            }
        },
        {
            words: ['south', 'south woods', 'danger', 'dangerous', 'snakes', 'snake', 'scorpions', 'scorpion', 'spiders', 'spider'],
            say: (npc) => {
                npc.say('South is no place for a careless monkey. Snakes, scorpions and spiders all live there. If you go, go with full "gear" and a few "peaches" in your pack.');
            }
        },
        {
            words: ['east', 'east meadow', 'meadow', 'pigs', 'pig', 'bulls', 'bull'],
            say: (npc) => {
                npc.say('East is the friendly meadow. Pigs snuffle about and bulls graze in peace. You will not need your staff there, and above the trees the Canopy Walk keeps watch over the canopy.');
            }
        },
        {
            words: ['west', 'west woods', 'lions', 'lion', 'bears', 'bear'],
            say: (npc) => {
                npc.say('West is where the lions and bears live. Big, calm creatures — do not poke them and they will let you pass. Higher up are the Lion Savanna and Lion Peak, and beneath the cliffs lie the bear caves: Bear Den, Bear Hollow and the Deep Den.');
            }
        },
        {
            words: ['regions', 'region', 'directions', 'direction', 'map', 'where', 'island', 'around', 'paths', 'way'],
            say: (npc) => {
                npc.say('From the elevated village above the Village Cliffs: north is the beach for nagas and crabs, with the Tide Grotto and Sunken Reef below; south is the dangerous ground for snakes, scorpions and spiders; east is the friendly meadow for pigs and bulls, beneath the Canopy Walk; west is the wood of lions and bears, rising to the Lion Savanna and Lion Peak and dropping into the bear caves.');
            }
        },
        {
            words: ['monsters', 'monster', 'creatures', 'creature', 'enemies', 'foes', 'hazards', 'wildlife'],
            say: (npc) => {
                npc.say('Only the snakes, scorpions, spiders, nagas and crabs are dangerous. The pigs and bulls to the east and the lions and bears to the west are peaceful neighbors.');
            }
        },
        {
            words: ['canopy', 'canopy walk', 'cave', 'caves', 'bear den', 'bear hollow', 'deep den', 'grotto', 'tide grotto', 'sunken reef', 'peak', 'lion peak', 'lion savanna', 'stairs', 'stone steps', 'steps', 'climb', 'climbing vine', 'vine', 'tidal pool', 'highland', 'highland paths', 'village cliffs'],
            say: (npc) => {
                npc.say('Use the stone stairs, climb the vines or step into a tidal pool to change levels. The Canopy Walk is above the eastern trees, the Lion Savanna and Lion Peak are west above the woods, the bear caves are under the western cliffs, and the tidal pool by the northern naga shrine leads down to the Tide Grotto and Sunken Reef.');
            }
        },
        {
            words: ['help', 'hint', 'hints', 'advice', 'tips', 'guide', 'how'],
            say: (npc) => {
                npc.say('Check your "gear" before you leave, keep some "peaches" or "bananas" handy, and carry your "jade coins" lightly. Ask me about any direction, or about the "canopy", "caves", "peak" or "grotto", and I will tell you what lives there.');
            }
        },
        {
            words: ['farewell', 'goodbye', 'bye', 'see you', 'until next time', 'later', 'take care'],
            farewell: true,
            say: (npc, player) => {
                npc.say('Off you go, ' + player.getName() + '. Come back safe and tell me what you found!');
            }
        }
    ]
};
