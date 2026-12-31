'use strict';

/**
 * GRUPOS de acceso de Wukong Isle (ids como en el motor: 1 jugador ... 6 god).
 *
 * Sun Wukong se siembra en el grupo 1 (player). Los grupos superiores se
 * conservan para que el motor y sus comandos de administración sigan teniendo
 * la misma tabla genérica.
 */

module.exports = [
    { id: 1, name: 'player', access: false },
    { id: 2, name: 'tutor', access: false },
    { id: 3, name: 'senior tutor', access: false },
    { id: 4, name: 'gamemaster', access: true },
    { id: 5, name: 'community manager', access: true },
    { id: 6, name: 'god', access: true }
];
