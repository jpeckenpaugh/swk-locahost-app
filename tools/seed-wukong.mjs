#!/usr/bin/env node
/**
 * SIEMBRA DE WUKONG: deja la base de datos lista con el único personaje del mundo.
 *
 *     node tools/seed-wukong.mjs               (o npm run seed)
 *     node tools/seed-wukong.mjs --db=ruta.db  (o WUKONG_DB=ruta.db)
 *
 * Crea, si faltan:
 *   - la cuenta `wukong` con contraseña `wukong`;
 *   - el personaje `Sun Wukong`, vocación `Monkey`, nivel 1, sexo masculino,
 *     grupo 1, ciudad 1, en el templo del mapa de la isla;
 *   - su mochila de viajero (40201) equipada en la ranura `backpack`;
 *   - las ocho piezas de equipo de Wukong, cada una en su ranura:
 *       `head`=40301 golden fillet, `body`=40302 golden chain vest,
 *       `legs`=40303 tiger-skin kilt, `feet`=40304 cloud-walking boots,
 *       `necklace`=40305 jade prayer beads, `hand`=40306 ruyi staff,
 *       `shield`=40307 magic gourd y `ammo`=40308 river pebbles (×100).
 *
 * Es IDEMPOTENTE: volver a ejecutarlo no duplica nada, no pisa la posición ni el
 * progreso del personaje y no borra objetos del jugador. Si una ranura falta o
 * tiene el objeto equivocado, la repara (moviendo lo que hubiera a la mochila
 * para no perderlo) y restablece la cantidad correcta. Funciona aunque el
 * archivo de base de datos no exista todavía (se crea con el esquema completo)
 * y repara bases antiguas que sólo tenían la mochila.
 */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const { Database } = require('../engine/persistence/database.js');
const { experienceForLevel } = require('../engine/world/experience.js');
const config = require('../config.js');
const vocaciones = require('../data/XML/vocations.js');

const NOMBRE_CUENTA = 'wukong';
const CLAVE_CUENTA = 'wukong';
const NOMBRE_PERSONAJE = 'Sun Wukong';
const VOCACION = 'Monkey';
const GRUPO = 1;
const NIVEL = 1;
const SEXO = 'male';
const ASPECTO = 500;
const COLORES = { head: 78, body: 69, legs: 58, feet: 115 };
const MOCHILA = Number(config.newPlayerContainerId) || 40201;

/**
 * Equipo obligatorio de Sun Wukong: ranura, objeto y cantidad exacta.
 * `position` se deja en 0, como hacía el sembrador original con la mochila.
 */
const EQUIPO_REQUERIDO = [
    { slot: 'backpack', item: MOCHILA, count: 1, nombre: 'mochila' },
    { slot: 'head', item: 40301, count: 1, nombre: 'golden fillet' },
    { slot: 'body', item: 40302, count: 1, nombre: 'golden chain vest' },
    { slot: 'legs', item: 40303, count: 1, nombre: 'tiger-skin kilt' },
    { slot: 'feet', item: 40304, count: 1, nombre: 'cloud-walking boots' },
    { slot: 'necklace', item: 40305, count: 1, nombre: 'jade prayer beads' },
    { slot: 'hand', item: 40306, count: 1, nombre: 'ruyi staff' },
    { slot: 'shield', item: 40307, count: 1, nombre: 'magic gourd' },
    { slot: 'ammo', item: 40308, count: 100, nombre: 'river pebbles' }
];

function argValor(nombre) {
    const args = process.argv.slice(2);
    for (let i = 0; i < args.length; i += 1) {
        if (args[i].startsWith(nombre + '=')) {
            return args[i].slice(nombre.length + 1);
        }
        if (args[i] === nombre && args[i + 1]) {
            return args[i + 1];
        }
    }
    return null;
}

/** El templo del mapa activo, con [24,24,7] como último recurso. */
function leerTemplo() {
    const mapaRel = config.mapFile
        ? config.mapFile
        : path.join(config.worldDirectory || 'data/world', (config.mapName || 'island') + '.map.json');
    const mapaRuta = path.resolve(ROOT, mapaRel);
    if (!fs.existsSync(mapaRuta)) {
        console.warn('aviso: no existe ' + mapaRel + '; se usa el templo por defecto [24,24,7]');
        return [24, 24, 7];
    }
    try {
        const mapa = JSON.parse(fs.readFileSync(mapaRuta, 'utf8'));
        const ciudad = (mapa.towns || []).find((t) => Number(t.id) === Number(config.newPlayerTownId || 1));
        if (ciudad && Array.isArray(ciudad.temple)) {
            return ciudad.temple.map(Number);
        }
        if (mapa.waypoints && Array.isArray(mapa.waypoints.temple)) {
            return mapa.waypoints.temple.map(Number);
        }
    } catch (error) {
        console.warn('aviso: no se pudo leer ' + mapaRel + ': ' + error.message);
    }
    return [24, 24, 7];
}

const dbPath = path.resolve(
    argValor('--db') || process.env.WUKONG_DB || path.join(ROOT, config.databaseFile || 'data/wukong.db')
);
const [tx, ty, tz] = leerTemplo();

const vocLista = Array.isArray(vocaciones) ? vocaciones : Object.values(vocaciones);
const vocDef = vocLista.find((v) => v && String(v.name).toLowerCase() === VOCACION.toLowerCase());
if (!vocDef) {
    console.error('No existe la vocación "' + VOCACION + '" en data/XML/vocations.js');
    process.exit(1);
}

fs.mkdirSync(path.dirname(dbPath), { recursive: true });
const db = new Database({ file: dbPath }).open();

/**
 * Mueve una fila a la mochila (`inside`) sin borrarla, para no perder un objeto
 * del jugador que estorbaba en una ranura obligatoria.
 */
function moverAInside(playerId, rowId) {
    const max = db.db.prepare(
        "SELECT COALESCE(MAX(position), -1) AS max FROM player_items WHERE player_id = ? AND slot = 'inside'"
    ).get(playerId);
    const siguiente = Number(max && max.max >= 0 ? max.max : -1) + 1;
    db.db.prepare(
        "UPDATE player_items SET slot = 'inside', position = ? WHERE id = ?"
    ).run(siguiente, rowId);
}

/**
 * Garantiza que `spec.slot` contenga `spec.item` con la cantidad exacta.
 *
 * - Si ya está el objeto correcto en la ranura, sólo corrige la cantidad si hace falta.
 * - Si el objeto está en otra ranura (o dentro de la mochila), lo mueve a su ranura.
 * - Si no está, lo inserta. Cualquier otro objeto que ocupara la ranura se conserva
 *   moviéndolo a `inside` (nunca se sobrescribe ni se borra).
 *
 * @returns {'added'|'repaired'|'ok'}
 */
function asegurarRanura(playerId, spec) {
    const filas = db.db.prepare(
        'SELECT id, item_type, count FROM player_items WHERE player_id = ? AND slot = ? ORDER BY id'
    ).all(playerId, spec.slot);
    const exacta = filas.find((fila) => Number(fila.item_type) === spec.item);

    if (exacta) {
        if (Number(exacta.count) !== spec.count) {
            db.db.prepare('UPDATE player_items SET count = ? WHERE id = ?')
                .run(spec.count, Number(exacta.id));
            return 'repaired';
        }
        return 'ok';
    }

    // La ranura existe pero contiene otro objeto: se guarda en la mochila antes de
    // colocar el equipo obligatorio, para no perder nada del jugador.
    let movioAlgo = false;
    filas.forEach((fila) => {
        moverAInside(playerId, Number(fila.id));
        movioAlgo = true;
    });

    const existente = db.db.prepare(
        'SELECT id FROM player_items WHERE player_id = ? AND item_type = ? ORDER BY id LIMIT 1'
    ).get(playerId, spec.item);

    if (existente) {
        db.db.prepare(
            'UPDATE player_items SET slot = ?, position = 0, count = ? WHERE id = ?'
        ).run(spec.slot, spec.count, Number(existente.id));
        return 'repaired';
    }

    db.db.prepare(
        'INSERT INTO player_items (player_id, slot, position, item_type, count) VALUES (?, ?, 0, ?, ?)'
    ).run(playerId, spec.slot, spec.item, spec.count);
    return movioAlgo ? 'repaired' : 'added';
}

try {
    let account = db.findAccount(NOMBRE_CUENTA);
    let cuentaNueva = false;
    if (!account) {
        account = db.createAccount({ name: NOMBRE_CUENTA, password: CLAVE_CUENTA });
        cuentaNueva = true;
    }

    let row = db.findCharacterByName(NOMBRE_PERSONAJE);
    let personajeNuevo = false;
    if (!row) {
        const maxHealth = 150 + Number(vocDef.gainHp || 0) * (NIVEL - 1);
        row = db.createCharacter(account.id, NOMBRE_PERSONAJE, {
            x: Number(tx),
            y: Number(ty),
            z: Number(tz),
            level: NIVEL,
            experience: experienceForLevel(NIVEL),
            townId: Number(config.newPlayerTownId) || 1,
            vocation: VOCACION,
            sex: SEXO,
            maxHealth
        });
        personajeNuevo = true;
    } else if (row.account_id !== account.id) {
        throw new Error('El personaje "' + NOMBRE_PERSONAJE + '" ya existe pero pertenece a otra cuenta.');
    }

    // Asegura los datos de presentación y acceso del mono (sin tocar nivel, progreso
    // ni posición si el personaje ya existía).
    db.db.prepare(
        `UPDATE players SET vocation = ?, sex = ?, group_id = ?,
            looktype = ?, lookhead = ?, lookbody = ?, looklegs = ?, lookfeet = ?, lookaddons = 0
         WHERE id = ?`
    ).run(
        VOCACION, SEXO, GRUPO,
        ASPECTO, COLORES.head, COLORES.body, COLORES.legs, COLORES.feet,
        Number(row.id)
    );

    // Equipo completo (mochila + 8 piezas) de forma idempotente y reparadora.
    const playerId = Number(row.id);
    const nuevos = [];
    const reparados = [];
    EQUIPO_REQUERIDO.forEach((spec) => {
        const estado = asegurarRanura(playerId, spec);
        if (estado === 'added') {
            nuevos.push(spec.slot + '=' + spec.item);
        } else if (estado === 'repaired') {
            reparados.push(spec.slot + '=' + spec.item);
        }
    });

    const mochilaEstado = nuevos.includes('backpack=' + MOCHILA)
        ? 'mochila ' + MOCHILA + ' equipada'
        : (reparados.includes('backpack=' + MOCHILA)
            ? 'mochila ' + MOCHILA + ' reparada'
            : 'mochila ' + MOCHILA + ' ya equipada');
    const equipoEstado = 'equipo ' + EQUIPO_REQUERIDO.length + '/' + EQUIPO_REQUERIDO.length +
        (nuevos.length > 0 ? ' | añadido ' + nuevos.join(', ') : '') +
        (reparados.length > 0 ? ' | reparado ' + reparados.join(', ') : '') +
        (nuevos.length === 0 && reparados.length === 0 ? ' | ya completo' : '');

    console.log(
        (cuentaNueva ? '[cuenta nueva]' : '[cuenta existente]') + ' ' + account.name +
        ' | ' + (personajeNuevo ? '[personaje nuevo]' : '[personaje existente]') + ' ' + NOMBRE_PERSONAJE +
        ' (' + VOCACION + ', nivel ' + Number(row.level) + ', sexo ' + SEXO + ', grupo ' + GRUPO +
        ', pos ' + tx + ',' + ty + ',' + tz + ')' +
        ' | ' + mochilaEstado + ' | ' + equipoEstado
    );
} finally {
    db.close();
}
