'use strict';

/**
 * Pip — a lively young scout of the monkey village.
 *
 * Original dialogue for Wukong Isle. Pip knows the paths and loves to talk
 * about the creatures on each side of the island. Greetings record meeting
 * Pip for “The Tide Pearl” quest and offer a state-aware hint.
 */

const tide = require('../../quests/tide.js');

module.exports = {

    type: 'npc',
    name: 'Pip',

    default: (npc, player) => {
        npc.say('Huh? Say "hello" first, ' + player.getName() + '! Then ask me about "village", "regions", "monsters", or "gear".');
    },

    keywords: [
        {
            words: ['hello', 'hi', 'hey', 'greetings', 'good morning', 'good day', 'morning', 'yo'],
            greeting: true,
            say: (npc, player) => {
                const greeting = 'Oh! Hi, ' + player.getName() +
                    '! I am Pip, the village scout. I know every path around here. Want to hear about the "regions" or the "monsters"?';
                tide.meetVillager(player, 'pip');
                npc.say(greeting + ' ' + tide.hintFor(player, 'pip'));
            }
        },
        {
            words: ['quest', 'quests', 'mission', 'missions', 'task', 'tide', 'tide pearl', 'pearl', 'elder', 'reward', 'rewards'],
            say: (npc, player) => {
                tide.meetVillager(player, 'pip');
                npc.say('Pip: “' + tide.hintFor(player, 'pip') + '”');
            }
        },
        {
            words: ['staff', 'ruyi', 'ruyi staff', 'weapon', 'weapons', 'club'],
            say: (npc) => {
                npc.say('Whoa, the Ruyi staff! I saw you carrying it. It looks like it could knock a coconut clean off a palm. Keep it in your hand and you will be fine.');
            }
        },
        {
            words: ['gourd', 'magic gourd', 'shield', 'offhand'],
            say: (npc) => {
                npc.say('That gourd is clever. It floats right by your side like a shield. I bet it has caught a few surprises already!');
            }
        },
        {
            words: ['pebbles', 'river pebbles', 'stone', 'stones', 'ammo', 'ammunition'],
            say: (npc) => {
                npc.say('River pebbles! I skip them across the water when nobody is looking. You keep a hundred in your ammunition slot — that should be plenty for the crabs.');
            }
        },
        {
            words: ['peaches', 'peach', 'bananas', 'banana', 'food'],
            say: (npc) => {
                npc.say('Peaches and bananas! My favorite. The grove is full of them. I always pocket a couple before I go scouting.');
            }
        },
        {
            words: ['jade', 'jade coin', 'jade coins', 'coin', 'coins', 'money', 'currency'],
            say: (npc) => {
                npc.say('Jade coins are shiny and round. I found one near the ruins once! The snakes and scorpions in the south sometimes carry them too.');
            }
        },
        {
            words: ['gear', 'equipment', 'equip', 'armor', 'armour', 'outfit', 'items', 'inventory', 'kit'],
            say: (npc) => {
                npc.say('You have the whole set! Golden fillet, golden chain vest, tiger-skin kilt, cloud-walking boots, jade prayer beads, the Ruyi "staff", the magic "gourd", and river "pebbles". Nobody on the island is better dressed for a walk.');
            }
        },
        {
            words: ['village', 'home', 'monkeys', 'people', 'pip', 'scout'],
            say: (npc) => {
                npc.say('This village is the best! Elder Tamarin tells the old stories, Keeper Mango has the supplies, and I run the paths to see what is new.');
            }
        },
        {
            words: ['north', 'north beach', 'beach', 'shore', 'sea', 'coast'],
            say: (npc) => {
                npc.say('North is the beach! The sand is lovely, but nagas slither out of the surf and crabs pinch at your toes. Watch for the tidal pool by the naga shrine — it slides down into the Tide Grotto!');
            }
        },
        {
            words: ['south', 'south woods', 'danger', 'dangerous', 'snakes', 'snake', 'scorpions', 'scorpion', 'spiders', 'spider'],
            say: (npc) => {
                npc.say('South is scary! Snakes hiss in the grass, scorpions hide under rocks, and spiders hang in the trees. I do not go there without my "gear" and a lot of courage.');
            }
        },
        {
            words: ['east', 'east meadow', 'meadow', 'pigs', 'pig', 'bulls', 'bull'],
            say: (npc) => {
                npc.say('East is the meadow. The pigs are funny and the bulls are gentle. They will not hurt you — just do not startle them. Up in the trees, the Canopy Walk is a great place to scout from!');
            }
        },
        {
            words: ['west', 'west woods', 'lions', 'lion', 'bears', 'bear'],
            say: (npc) => {
                npc.say('West is the deep wood. Lions nap under the trees and bears shuffle along the path. Above them are the Lion Savanna and Lion Peak, and below are the bear caves — Bear Den, Bear Hollow and the Deep Den. They are friendly if you keep your distance.');
            }
        },
        {
            words: ['regions', 'region', 'directions', 'direction', 'map', 'where', 'island', 'around', 'paths', 'way'],
            say: (npc) => {
                npc.say('Easy! The village sits elevated above the Village Cliffs. North is the beach with nagas and crabs, and below it the Tide Grotto and Sunken Reef; south is the dangerous part with snakes, scorpions and spiders; east is the friendly meadow with pigs and bulls under the Canopy Walk; west is the wood with lions and bears, with the Lion Savanna and Lion Peak above and the bear caves below.');
            }
        },
        {
            words: ['monsters', 'monster', 'creatures', 'creature', 'enemies', 'foes', 'hazards', 'wildlife'],
            say: (npc) => {
                npc.say('The dangerous ones are snakes, scorpions, spiders in the south and nagas, crabs to the north. The pigs and bulls east and the lions and bears west are friends — well, calm neighbors.');
            }
        },
        {
            words: ['canopy', 'canopy walk', 'cave', 'caves', 'bear den', 'bear hollow', 'deep den', 'grotto', 'tide grotto', 'sunken reef', 'peak', 'lion peak', 'lion savanna', 'stairs', 'stone steps', 'steps', 'climb', 'climbing vine', 'vine', 'tidal pool', 'highland', 'highland paths', 'village cliffs'],
            say: (npc) => {
                npc.say('Just climb the stone stairs or a climbing vine, or step into a tidal pool! The Canopy Walk runs through the eastern treetops, the Lion Savanna and Lion Peak overlook the western woods, the bear caves hide under the western cliffs, and the tidal pool by the naga shrine drops into the Tide Grotto and Sunken Reef.');
            }
        },
        {
            words: ['help', 'hint', 'hints', 'advice', 'tips', 'guide', 'how'],
            say: (npc) => {
                npc.say('Look at your "gear", grab some "peaches" or "bananas", and ask me about "north", "south", "east" or "west" — or "canopy", "caves", "peak" or "grotto"! I can also tell you about "jade coins"!');
            }
        },
        {
            words: ['farewell', 'goodbye', 'bye', 'see you', 'until next time', 'later', 'take care'],
            farewell: true,
            say: (npc, player) => {
                npc.say('Bye, ' + player.getName() + '! Come find me when you get back — I want to hear everything!');
            }
        }
    ]
};
