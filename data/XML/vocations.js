'use strict';

/**
 * VOCACIONES de Wukong Isle.
 *
 * Mismo formato que `data/XML/vocations.js` del motor (una lista de objetos que
 * `engine/data/definiciones.js` normaliza al arrancar). Sólo hay dos entradas:
 *
 *   0  None    la vocación vacía que el motor usa como base.
 *   1  Monkey  la única vocación jugable: Sun Wukong, el mono de la isla.
 *
 * No hay promociones ni más clases: es un mundo de un solo personaje.
 */

const formula = (cambios) => ({
    meleeDamage: 1.0, distDamage: 1.0, wandDamage: 1.0, magDamage: 1.0, magHealingDamage: 1.0,
    defense: 1.0, magDefense: 1.0, armor: 1.0,
    ...cambios
});

const skills = (fist, club, sword, axe, distance, shielding, fishing) =>
    ({ fist, club, sword, axe, distance, shielding, fishing });

module.exports = [
    {
        id: 0, clientId: 0, name: 'None', description: 'none', needPremium: false, fromVoc: 0,
        gainCap: 5, gainHp: 5, gainMana: 5,
        gainHpTicks: 6, gainHpAmount: 1, gainManaTicks: 6, gainManaAmount: 1,
        manaMultiplier: 4.0, attackSpeed: 2000, baseSpeed: 220, soulMax: 100, gainSoulTicks: 120,
        formula: formula({}),
        skills: skills(1.5, 1.5, 1.5, 1.5, 1.5, 1.5, 1.5)
    },
    {
        // El mono: equilibrado en todo, ágil y sin inclinaciones mágicas ni de armas.
        id: 1, clientId: 1, name: 'Monkey', description: 'a monkey', needPremium: false, fromVoc: 1,
        gainCap: 15, gainHp: 10, gainMana: 10,
        gainHpTicks: 8, gainHpAmount: 1, gainManaTicks: 6, gainManaAmount: 1,
        manaMultiplier: 1.6, attackSpeed: 2000, baseSpeed: 220, soulMax: 100, gainSoulTicks: 120,
        formula: formula({ meleeDamage: 1.05, defense: 1.05 }),
        skills: skills(1.4, 1.4, 1.4, 1.4, 1.4, 1.4, 1.4)
    }
];
