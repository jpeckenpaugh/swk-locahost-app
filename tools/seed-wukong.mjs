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
 *   - su mochila de viajero (40201) equipada en la ranura `backpack`.
 *
 * Es IDEMPOTENTE: volver a ejecutarlo no duplica nada, no pisa la posición ni el
 * progreso del personaje y repara la mochila si faltara. Funciona aunque el
 * archivo de base de datos no exista todavía (se crea con el esquema completo).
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

    // La mochila de viajero equipada en la ranura `backpack`. Si faltara, se
    // vuelve a poner; si estuviera guardada en otra ranura, se vuelve a equipar.
    const equipada = db.db.prepare(
        "SELECT id FROM player_items WHERE player_id = ? AND slot = 'backpack' AND item_type = ? LIMIT 1"
    ).get(Number(row.id), MOCHILA);
    let mochilaReparada = false;
    if (!equipada) {
        const existente = db.db.prepare(
            'SELECT id FROM player_items WHERE player_id = ? AND item_type = ? ORDER BY id LIMIT 1'
        ).get(Number(row.id), MOCHILA);
        if (existente) {
            db.db.prepare(
                "UPDATE player_items SET slot = 'backpack', position = 0, count = 1 WHERE id = ?"
            ).run(Number(existente.id));
        } else {
            db.db.prepare(
                'INSERT INTO player_items (player_id, slot, position, item_type, count) VALUES (?, ?, 0, ?, 1)'
            ).run(Number(row.id), 'backpack', MOCHILA);
        }
        mochilaReparada = true;
    }

    console.log(
        (cuentaNueva ? '[cuenta nueva]' : '[cuenta existente]') + ' ' + account.name +
        ' | ' + (personajeNuevo ? '[personaje nuevo]' : '[personaje existente]') + ' ' + NOMBRE_PERSONAJE +
        ' (' + VOCACION + ', nivel ' + Number(row.level) + ', sexo ' + SEXO + ', grupo ' + GRUPO +
        ', pos ' + tx + ',' + ty + ',' + tz + ')' +
        (mochilaReparada ? ' | mochila ' + MOCHILA + ' equipada' : ' | mochila ' + MOCHILA + ' ya equipada')
    );
} finally {
    db.close();
}
