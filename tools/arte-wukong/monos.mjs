/**
 * LOS TRES MONOS DE LA ISLA (PNJ): mismo muñeco de 68 px que Wukong, otro look.
 *
 *   501 Elder Monkey   — mono anciano de pelaje gris/blanco, barba y cejas blancas, túnica teal
 *                        índigo con cenefa dorada, diadema sencilla sin voluta y bastón de madera.
 *   502 Village Monkey — mono castaño anaranjado con túnica verde de aldea y ribetes amarillos.
 *   503 Scout Monkey   — mono joven de pelaje rojizo, túnica azul, bufanda roja, bolsa de viaje y
 *                        pantalón de lona.
 *
 * Todas las hojas son 384x512 (3 fotogramas x 4 direcciones, celdas de 128x128) y usan la misma
 * paleta cerrada de 48 colores.
 */

import { hojaMono } from './wukong.mjs';

export const MONOS = {
    elder: {
        nombre: 'elder_monkey',
        aspecto: 501,
        nameLift: 24,
        look: {
            pelo: ['piedra1', 'piedra2', 'piedra3', 'piedra4', 'crema'],
            piel: ['piel0', 'piel1', 'piel1', 'piel2'],
            pielClara: ['piel0', 'piel1', 'piel2', 'piel2'],
            pielOsc: ['piel0', 'piel0', 'piel1', 'piel1'],
            tunic: ['agua0', 'agua0', 'agua1', 'agua1', 'agua2'],
            tunicOsc: ['agua0', 'agua0', 'agua0', 'agua0', 'agua1'],
            pants: ['agua0', 'agua0', 'agua1', 'agua1', 'agua2', 'agua3'],
            pantsOsc: ['agua0', 'agua0', 'agua0', 'agua1', 'agua2'],
            boots: ['tierra0', 'tierra0', 'tierra1', 'tierra1', 'tierra2'],
            bootsOsc: ['tierra0', 'tierra0', 'tierra0', 'tierra1', 'tierra1'],
            escote: ['piedra2', 'piedra4', 'crema'],
            cuello: 'agua0',
            cejas: ['crema', 'piedra3'],
            cejaLargo: 6,
            cejaLargoLat: 7,
            cejaAlto: 3,
            diadema: { rampa: ['oro2', 'oro1', 'oro0', 'oro0'], cresta: false, broche: true },
            emblemaFrente: false,
            emblemaEspalda: true,
            baston: 'madera',
            bastonTop: 72,
            barba: ['piedra2', 'piedra3', 'piedra3', 'piedra4', 'crema']
        }
    },
    village: {
        nombre: 'village_monkey',
        aspecto: 502,
        nameLift: 24,
        look: {
            pelo: ['tierra0', 'pelo1', 'pelo2', 'pelo3', 'arena1'],
            piel: ['piel0', 'piel1', 'piel1', 'piel2'],
            pielClara: ['piel0', 'piel1', 'piel2', 'piel2'],
            pielOsc: ['piel0', 'piel0', 'piel1', 'piel1'],
            tunic: ['hoja0', 'hoja1', 'hoja1', 'hoja2', 'hoja3'],
            tunicOsc: ['hoja0', 'hoja0', 'hoja0', 'hoja1', 'hoja1'],
            pants: ['tierra0', 'tierra1', 'tierra1', 'tierra2', 'tierra2', 'arena1'],
            pantsOsc: ['tierra0', 'tierra0', 'tierra1', 'tierra1', 'tierra2'],
            boots: ['tierra0', 'tierra1', 'tierra1', 'tierra2', 'arena1'],
            bootsOsc: ['tierra0', 'tierra0', 'tierra1', 'tierra1', 'tierra2'],
            escote: ['oro1', 'oro2', 'oro3'],
            cuello: 'hoja0',
            cejas: ['tierra0', 'pelo1'],
            diadema: null,
            emblemaFrente: false,
            emblemaEspalda: false,
            baston: null
        }
    },
    scout: {
        nombre: 'scout_monkey',
        aspecto: 503,
        nameLift: 24,
        look: {
            pelo: ['tierra0', 'rojo0', 'pelo2', 'rojo2', 'oro2'],
            piel: ['piel0', 'piel1', 'piel1', 'piel2'],
            pielClara: ['piel0', 'piel1', 'piel2', 'piel2'],
            pielOsc: ['piel0', 'piel0', 'piel1', 'piel1'],
            tunic: ['agua1', 'agua2', 'agua2', 'agua3', 'agua4'],
            tunicOsc: ['agua0', 'agua1', 'agua1', 'agua2', 'agua2'],
            pants: ['tierra0', 'tierra1', 'tierra1', 'tierra2', 'tierra2', 'arena1'],
            pantsOsc: ['tierra0', 'tierra0', 'tierra1', 'tierra1', 'tierra2'],
            boots: ['tierra0', 'tierra1', 'tierra1', 'tierra2', 'arena1'],
            bootsOsc: ['tierra0', 'tierra0', 'tierra1', 'tierra1', 'tierra2'],
            escote: ['rojo0', 'rojo1', 'rojo2'],
            cuello: 'agua1',
            cejas: ['rojo0', 'tierra1'],
            diadema: null,
            emblemaFrente: false,
            emblemaEspalda: false,
            baston: null,
            bufanda: ['rojo0', 'rojo0', 'rojo1', 'rojo1', 'rojo2'],
            bolsa: true
        }
    }
};

/** Devuelve { hoja, celdas } del PNJ mono indicado ('elder' | 'village' | 'scout'). */
export function hojaMonoNPC(clave) {
    const def = MONOS[clave];
    if (!def) {
        throw new Error('mono desconocido: ' + clave);
    }
    return hojaMono(def.look);
}
