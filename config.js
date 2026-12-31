'use strict';

/**
 * Configuración de Wukong Isle.
 *
 * Un mundo insular original y de un solo jugador sobre el motor Jetyum. Todo lo
 * que hay aquí son rutas, puertos y reglas del motor; los datos del mundo viven
 * en `data/` (mapa, objetos y arte propios de Wukong).
 *
 * No hay efectos secundarios al cargarse: el motor lee este objeto y nada más.
 */

const ENTORNO = process.env.NODE_ENV || 'development';
const ES_DESARROLLO = ENTORNO !== 'production';

module.exports = {

    // -----------------------------------------------------------------------
    // Identidad
    // -----------------------------------------------------------------------
    serverName: 'Wukong Isle',
    defaultLanguage: 'en',

    // Este mundo es de un solo jugador y sin combate entre jugadores.
    worldType: 'no-pvp',
    protectionLevel: 1,

    // Utopía: sin daño entre jugadores, beneficios compartidos, velocidad ×2 y
    // capacidad ×4. Refuerza el carácter tranquilo de la isla.
    utopia: true,

    // Curación automática por intuición: fracción de vida por debajo de la cual
    // se considera que hay que curarse.
    intuitionHealBelow: 0.5,

    // Muerte suave: al llegar a 0 de vida el personaje no muere ni reaparece en el
    // templo; recibe un escudo, se estabiliza su vida y es llevado a una casilla
    // segura cercana.
    softDeath: true,
    softDeathDurationMs: 10000,
    softDeathHealthFraction: 0.30,
    softDeathManaBoostFraction: 0.50,
    softDeathSafeRadius: 10,
    softDeathSearchRadius: 20,

    // Comodidades de combate y botín.
    autoRefillAmmo: true,
    autoLootToHelpers: true,
    lootShareMode: 'copy',
    // Sin objetos comunes de botín heredados: la isla no reparte botín de otros mundos.
    commonLootItems: [],

    pzLocked: 60 * 1000,
    utopiaPzLocked: 10 * 1000,

    // -----------------------------------------------------------------------
    // Rutas
    // -----------------------------------------------------------------------
    dataDirectory: 'data',
    clientDirectory: 'client',

    itemsXml: 'data/items/items.xml',
    vocationsXml: 'data/XML/vocations.js',
    outfitsXml: 'data/XML/outfits.js',
    mountsXml: 'data/XML/mounts.js',
    groupsXml: 'data/XML/groups.js',

    npcDirectory: 'data/npc',
    scriptsDirectory: 'data/scripts',
    monstersDirectory: 'data/monsters',
    worldDirectory: 'data/world',

    // El mapa se resuelve como <worldDirectory>/<mapName>.map.json.
    mapName: 'island',
    mapFile: null,

    // -----------------------------------------------------------------------
    // Lo que el motor envía al cliente
    // -----------------------------------------------------------------------
    visibleTilesX: 21,
    visibleTilesY: 11,
    viewFloorsBelow: 2,
    viewFloorsAbove: 2,

    // -----------------------------------------------------------------------
    // Red
    // -----------------------------------------------------------------------
    ip: '127.0.0.1',
    loginProtocolPort: 7171,
    gameProtocolPort: 7172,
    enginePort: 8081,
    webPort: 8000,
    // Puerto con el que el navegador abre la web; el servidor de juego en modo
    // local comprueba que el Origin sea http://localhost:<localWebPort>.
    localWebPort: 8000,
    maxPlayers: 10,
    // Modo de un solo jugador: el cliente lista los personajes locales y entra
    // sin cuenta ni contraseña. En este mundo sólo existe Sun Wukong.
    localPlayerMode: true,

    maxPacketsPerSecond: 50,
    maxMessageBytes: 64 * 1024,

    talkSpamMessages: 6,
    talkSpamWindowMs: 5000,

    chatChannels: {
        juego: { level: 1 },
        comercio: { level: 1, cooldownMs: 2 * 60 * 1000 },
        ayuda: { level: 1 }
    },
    vipLimit: 20,

    // -----------------------------------------------------------------------
    // Persistencia
    // -----------------------------------------------------------------------
    useDatabase: true,
    databaseFile: 'data/wukong.db',
    autoCreateAccounts: false,
    autoCreateCharacters: false,
    autosaveIntervalMs: 60000,

    // -----------------------------------------------------------------------
    // Muerte del jugador
    // -----------------------------------------------------------------------
    deathLosePercent: 0,
    deathDropInventory: false,
    deathItemLoss: false,
    // La muerte suave está activa; usamos las «bestias» (beast remains, 40205)
    // como cuerpo genérico de monstruos y jugadores. El depósito sigue usando
    // la banana (40203), que es un objeto válido y propio de la isla.
    corpseFallbackId: 40205,
    corpseFallbackDuration: 120,
    corpseDuration: 60,
    playerCorpseId: 40205,

    // -----------------------------------------------------------------------
    // Scripting
    // -----------------------------------------------------------------------
    scriptingEnabled: true,
    showScriptsLogInConsole: true,
    scriptErrorPolicy: 'abort',

    // -----------------------------------------------------------------------
    // Mundo
    // -----------------------------------------------------------------------
    defaultWorldLight: { level: 250, color: 215 },
    dayCycleMinutes: 60,
    depotItemId: 40203,

    housePriceEachSQM: 1000,
    houseLevel: 1,
    houseRentPeriod: 'monthly',
    bedItems: [],

    guildCreateLevel: 8,
    banDays: 7,

    redSkullKills: 3,
    redSkullTime: 24 * 60 * 60 * 1000,
    whiteSkullTime: 15 * 60 * 1000,
    expShareRange: 30,
    benefitShareRange: 3,
    tickIntervalMs: 50,

    // -----------------------------------------------------------------------
    // Jugador nuevo
    // -----------------------------------------------------------------------
    newPlayerLevel: 1,
    newPlayerTownId: 1,
    // La mochila de viajero (40201) es el contenedor inicial de Sun Wukong.
    newPlayerContainerId: 40201,
    // Apariencia inicial: el mono Sun Wukong (lookType 500), para ambos sexos.
    starterLooks: {
        '1/male': 500,
        '1/female': 500
    },

    // -----------------------------------------------------------------------
    // Moneda propia de Wukong (jade coin, 40204). El motor recibe estos ids por
    // config.js en lugar de usar las monedas heredadas de Tibia.
    // -----------------------------------------------------------------------
    moneyItemId: 40204,
    coinTypes: [
        { id: 40204, value: 1 }
    ],

    // -----------------------------------------------------------------------
    // Atributos
    // -----------------------------------------------------------------------
    attributes: {
        enabled: false
    },

    // -----------------------------------------------------------------------
    // Rates
    // -----------------------------------------------------------------------
    rateExperience: 1,
    rateSkill: 1,
    rateMagic: 1,
    rateLoot: 1,
    rateSpawn: 1,
    respawnPlayerRadius: 12,
    respawnSpeedPerPlayer: 0.5,
    respawnSpeedMax: 5,

    // -----------------------------------------------------------------------
    // Etapas de experiencia
    // -----------------------------------------------------------------------
    experienceStages: [
        { minlevel: 1, maxlevel: 50, multiplier: 100 },
        { minlevel: 51, maxlevel: 100, multiplier: 50 },
        { minlevel: 101, maxlevel: 150, multiplier: 25 },
        { minlevel: 151, maxlevel: 0, multiplier: 10 }
    ]
};
