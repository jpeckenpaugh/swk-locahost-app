/**
 * LA TABLA DE BANDERAS DEL CLIENTE: `client/jetyum/assets/objetos.json`.
 *
 *     node tools/generar-banderas.mjs        (también lo hace npm run arte:importar)
 *
 * El cliente necesita saber, SIN preguntar al servidor, qué se puede arrastrar, qué es un
 * contenedor, en qué ranura va cada cosa...: lo mismo que hace `Tibia.dat` con el cliente de Tibia.
 * Esas propiedades son las de `data/items/items.xml`, y esta tabla es su COPIA para el navegador:
 * de cada objeto, las banderas que TIENE (`pickupable`, `blocksSolid`, `isContainer`...) y las de
 * texto (`slotType`, `weaponType`, `containerSize`). Una ausente significa que no la tiene, igual
 * que el valor por defecto del motor. Además copia `descripcion` (el atributo `description`) y
 * `valores` (ataque, defensa, armadura, peso, alcance, huecos y tipo) para los globos del ratón.
 *
 * QUÉ BANDERAS SON lo decide `FLAG_DEFAULTS` del motor (engine/world/item.js), importada y no
 * copiada: si el motor aprende una, esta tabla la copia sola. Hay que volver a generarla al cambiar
 * items.xml (las pruebas lo comprueban).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import itemModule from '../engine/world/item.js';

const { FLAG_DEFAULTS } = itemModule;

/** Las claves que se copian y NO son sí/no: la ranura, el tipo de arma y los huecos. */
export const CLAVES_DE_TEXTO = ['slotType', 'weaponType', 'containerSize'];

/**
 * Las banderas sí/no que el cliente necesita y NO están en `FLAG_DEFAULTS` (el motor las lee aparte,
 * como atributos sueltos de items.xml): `rune` -una runa, que se lanza sobre algo- y `useWith` -una
 * herramienta que se usa SOBRE algo: la cuerda, la pala, el pico-. Con ellas el cliente sabe que al
 * usarlas hay que elegir con la cruz sobre qué, sin preguntar al servidor.
 */
export const CLAVES_SI_NO = ['rune', 'useWith'];

/**
 * Los atributos numéricos que el cliente enseña en los globos de objeto. `containerSize` viaja
 * además como texto en `banderas` para no romper la forma anterior; en `valores` va como número.
 */
export const CLAVES_NUMERICAS = ['attack', 'defense', 'armor', 'weight', 'range', 'containerSize'];

/** Los atributos de texto que el cliente enseña en los globos de objeto. */
export const CLAVES_VALOR_TEXTO = ['slotType', 'weaponType'];

/** El orden fijo de `valores`, para que la salida sea siempre la misma. */
export const CLAVES_VALOR = [...CLAVES_NUMERICAS, ...CLAVES_VALOR_TEXTO];

/** El atributo de texto libre con la descripción del objeto. */
export const CLAVE_DESCRIPCION = 'description';

function desescaparXml(texto) {
    return String(texto).replace(/&(?:#x([0-9a-fA-F]+)|#(\d+)|([a-zA-Z]+));/g,
        (todo, hex, dec, nombre) => {
            if (hex) return String.fromCodePoint(parseInt(hex, 16));
            if (dec) return String.fromCodePoint(parseInt(dec, 10));
            const tabla = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
            return Object.prototype.hasOwnProperty.call(tabla, nombre) ? tabla[nombre] : todo;
        });
}

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SALIDA = path.join(RAIZ, 'client', 'jetyum', 'assets', 'objetos.json');
const ITEMS = path.join(RAIZ, 'data', 'items', 'items.xml');

/** Lee las banderas, la descripción y los valores que declara el cuerpo de un `<item>`. */
function leerAtributosItem(cuerpo) {
    const banderas = {};
    const valores = {};
    const crudos = new Map();
    let descripcion = '';
    const atributo = /<attribute\s+key="([^"]+)"\s+value="([^"]*)"\s*\/>/g;
    let m;
    while ((m = atributo.exec(cuerpo)) !== null) {
        const [, clave, valor] = m;
        if (Object.prototype.hasOwnProperty.call(FLAG_DEFAULTS, clave) || CLAVES_SI_NO.includes(clave)) {
            if (valor === '1' || valor === 'true') {
                banderas[clave] = true;
            }
        } else if (CLAVES_DE_TEXTO.includes(clave)) {
            banderas[clave] = valor;
        }
        if (CLAVE_DESCRIPCION === clave) {
            descripcion = desescaparXml(valor);
        }
        if (CLAVES_VALOR.includes(clave)) {
            crudos.set(clave, valor);
        }
    }
    for (const clave of CLAVES_VALOR) {
        if (!crudos.has(clave)) {
            continue;
        }
        const valor = crudos.get(clave);
        if (CLAVES_NUMERICAS.includes(clave)) {
            const numero = Number(valor);
            valores[clave] = valor.trim() !== '' && Number.isFinite(numero) ? numero : valor;
        } else {
            valores[clave] = String(valor);
        }
    }
    return { banderas, descripcion, valores };
}

/** Las banderas que declara el cuerpo de un `<item>`. */
export function leerBanderas(cuerpo) {
    return leerAtributosItem(cuerpo).banderas;
}

/** La descripción y los valores numéricos/texto que declara el cuerpo de un `<item>`. */
export function leerExtras(cuerpo) {
    const { descripcion, valores } = leerAtributosItem(cuerpo);
    return { descripcion, valores };
}

/** Los objetos de items.xml con sus banderas (`fromid`/`toid` incluidos). */
export function leerItems(xml) {
    const lista = [];
    const elemento = /<item\b([^>]*?)(?:\/>|>([\s\S]*?)<\/item>)/g;
    let bloque;
    while ((bloque = elemento.exec(xml)) !== null) {
        const cabecera = bloque[1];
        const attr = (nombre) => {
            const m = cabecera.match(new RegExp('\\b' + nombre + '="([^"]*)"'));
            return m ? m[1] : null;
        };
        const desde = attr('fromid') || attr('id');
        const hasta = attr('toid') || desde;
        if (!desde) {
            continue;
        }
        const { banderas, descripcion, valores } = leerAtributosItem(bloque[2] || '');
        for (let id = Number(desde); id <= Number(hasta); id += 1) {
            lista.push({ id, nombre: attr('name') || '', banderas, descripcion, valores });
        }
    }
    return lista;
}

export function generar(opciones) {
    const o = opciones || {};
    const items = leerItems(fs.readFileSync(o.items || ITEMS, 'utf8'));
    const tabla = {};
    let conDescripcion = 0;
    let conValores = 0;
    items.forEach((item) => {
        const extras = {};
        if (item.descripcion) {
            extras.descripcion = item.descripcion;
            conDescripcion += 1;
        }
        if (item.valores && Object.keys(item.valores).length > 0) {
            extras.valores = item.valores;
            conValores += 1;
        }
        if (Object.keys(item.banderas).length > 0 || Object.keys(extras).length > 0) {
            tabla[item.id] = { banderas: item.banderas, ...extras };
        }
    });
    const datos = {
        _comment: [
            'LAS BANDERAS, VALORES Y DESCRIPCIONES DE CADA OBJETO PARA EL CLIENTE: la copia de data/items/items.xml.',
            'Cada entrada lleva `banderas` y, si los declara, `descripcion` y `valores` (attack, defense, armor, weight, range, containerSize, slotType, weaponType).',
            'NO SE EDITA A MANO: lo genera tools/generar-banderas.mjs.'
        ],
        format: 'jetyum-banderas',
        version: 1,
        items: tabla
    };
    const salida = o.salida || SALIDA;
    fs.mkdirSync(path.dirname(salida), { recursive: true });
    fs.writeFileSync(salida, JSON.stringify(datos, null, 1) + '\n');
    return { objetos: items.length, conBanderas: Object.keys(tabla).length, conDescripcion, conValores, salida };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const r = generar();
    console.log('escrito ' + path.relative(RAIZ, r.salida) + ': ' + r.conBanderas + ' objetos (' +
        r.conDescripcion + ' con descripcion, ' + r.conValores + ' con valores) de ' + r.objetos);
}
