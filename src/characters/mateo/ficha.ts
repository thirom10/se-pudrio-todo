/**
 * Ficha de Mateo (issue #43): equilibrado, gestor y adicto al helado. Empuja con la palma como un
 * luchador de sumo, en el X-ray le pega con una Biblia y al ganar se tira a dormir la siesta.
 *
 * Unidades del motor (`src/engine/types.ts`): 1 tick = 1/60 s, distancias en metros medidos
 * desde los pies mirando hacia la derecha, daño sobre 100 puntos de vida.
 */
import { ataque, definirFicha } from '../ficha';
import type { Ficha } from '../ficha';
import { ENTRADA } from './entrada';
import { FINAL } from './final';
import { XRAY } from './xray';

const ficha: Ficha = {
  id: 'mateo',
  nombre: 'Mateo',
  rol: 'Gestor y adicto al helado',
  stats: {
    velocidad: 7,
    fuerza: 7,
    aguante: 7,
  },
  // Todo en el medio entre Juan (rápido) y Thiago (pesado).
  ataques: {
    punch_light: ataque({
      startup: 5,
      active: 4,
      recovery: 9,
      damage: 5,
      pushback: 0.4,
      hitstun: 12,
      blockstun: 8,
      hitbox: { x: 0.37, y: 1.32, w: 0.78, h: 0.32 },
    }),
    punch_heavy: ataque({
      startup: 9,
      active: 4,
      recovery: 17,
      damage: 10,
      pushback: 1.5,
      hitstun: 19,
      blockstun: 13,
      heavy: true,
      hitbox: { x: 0.37, y: 1.38, w: 0.9, h: 0.37 },
    }),
    kick_light: ataque({
      startup: 7,
      active: 4,
      recovery: 11,
      damage: 7,
      pushback: 0.7,
      hitstun: 14,
      blockstun: 9,
      // Baja hasta la cabeza del agachado: es el golpe rápido para sacarlo de ahí.
      hitbox: { x: 0.42, y: 0.7, w: 0.9, h: 0.62 },
    }),
    kick_heavy: ataque({
      startup: 12,
      active: 6,
      recovery: 22,
      damage: 12,
      pushback: 2.2,
      hitstun: 22,
      blockstun: 16,
      heavy: true,
      hitbox: { x: 0.42, y: 1.45, w: 1.0, h: 0.42 },
    }),
    crouch_punch: ataque({
      startup: 8,
      active: 4,
      recovery: 17,
      damage: 8,
      pushback: 0.25,
      hitstun: 25,
      blockstun: 11,
      // Sale desde abajo: levanta al agachado y también baja al que viene saltando.
      hitbox: { x: 0.29, y: 0.55, w: 0.68, h: 1.19 },
    }),
    crouch_kick: ataque({
      startup: 9,
      active: 4,
      recovery: 18,
      damage: 7,
      pushback: 0.5,
      hitstun: 21,
      blockstun: 10,
      level: 'low',
      knockdown: true,
      hitbox: { x: 0.37, y: 0.05, w: 0.95, h: 0.37 },
    }),
    grab: ataque({
      startup: 5,
      active: 3,
      recovery: 20,
      damage: 10,
      pushback: 0.15,
      hitstun: 0,
      blockstun: 0,
      knockdown: true,
      hitbox: { x: 0.22, y: 1.12, w: 0.55, h: 0.72 },
    }),
    special: ataque({
      // Palmazo de sumo: no tira, pero lo manda bien lejos; castigable si lo bloquean.
      startup: 11,
      active: 5,
      recovery: 23,
      damage: 10,
      pushback: 3.2,
      hitstun: 26,
      blockstun: 15,
      heavy: true,
      advance: 0.05,
      hitbox: { x: 0.35, y: 1.0, w: 0.85, h: 0.6 },
    }),
  },
  especial: {
    nombre: 'Palmazo de sumo',
    descripcion: 'Se planta, abre la mano y lo saca del dojo de un solo empujón.',
    ranura: 'special',
    pose: 'palma',
    // ↓ → + puño (J o K).
    entrada: { motion: ['down', 'forward'], button: 'punch' },
  },
  xray: {
    nombre: 'La palabra del Señor',
    descripcion:
      'Lo agarra de las piernas y lo tira de espaldas, le pega una patada donde más duele y, saltando desde el cielo, le estampa una Biblia en la cara.',
    animaciones: ['xray_grab', 'xray_kick', 'xray_bible', 'xray_finish'],
    // Cinemática: está en `xray.ts`.
    guion: XRAY,
  },
  frases: {
    intro: [
      'La típica: se cae todo justo cuando me iba a dormir la siesta.',
      'Mmmm… reksai.',
      'Por eso te gorrean.',
    ],
    victoria: ['gg ez, ahora puedo dormir la siesta en paz.'],
    derrota: ['Mal ahí. Se me derritió el helado.'],
    golpe: ['¡Mal ahí!', 'La típica.', 'Mmmm, reksai.'],
    especial: ['¡Por eso te gorrean!'],
  },
  // Cae de un avión montado en un tiburón: está en `entrada.ts`.
  entrada: ENTRADA,
  final: {
    texto:
      'Mateo chasquea los dedos y le cae una cama del cielo. Se tira a dormir la siesta y baja Jesús ' +
      'a tocarle un tema de jazz en trompeta.',
    personajes: ['jesus'],
    // Escena actuada: está en `final.ts`.
    guion: FINAL,
  },
  colores: {
    primario: '#7d818f',
    secundario: '#575b66',
    piel: '#cf9d7b',
    pelo: '#644a31',
    acento: '#a3e635',
  },
  jugable: true,
};

export default definirFicha(ficha);
