/**
 * Ficha de Workill (issue #55): el más grandote y el más lento de los que pegan fuerte. Llega en moto,
 * se tira con la panza, en el X-ray prende fuego al otro con birra y un cigarro, y al ganar se ríe.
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
  id: 'workill',
  nombre: 'Workill',
  rol: 'Programador, vicio de los jueguitos y la birra',
  stats: {
    velocidad: 5,
    fuerza: 9,
    aguante: 9,
  },
  // Más lento que Thiago; a cambio, llega más lejos con el cuerpo y agarra más fuerte que nadie.
  ataques: {
    punch_light: ataque({
      startup: 6,
      active: 4,
      recovery: 11,
      damage: 5,
      pushback: 0.6,
      hitstun: 13,
      blockstun: 9,
      hitbox: { x: 0.42, y: 1.28, w: 0.82, h: 0.36 },
    }),
    punch_heavy: ataque({
      startup: 11,
      active: 5,
      recovery: 21,
      damage: 11,
      pushback: 2.0,
      hitstun: 23,
      blockstun: 16,
      heavy: true,
      hitbox: { x: 0.42, y: 1.32, w: 0.96, h: 0.42 },
    }),
    kick_light: ataque({
      startup: 8,
      active: 4,
      recovery: 13,
      damage: 6,
      pushback: 0.9,
      hitstun: 15,
      blockstun: 10,
      // Baja hasta la cabeza del agachado: es el golpe rápido para sacarlo de ahí.
      hitbox: { x: 0.45, y: 0.7, w: 0.92, h: 0.62 },
    }),
    kick_heavy: ataque({
      startup: 14,
      active: 6,
      recovery: 26,
      damage: 12,
      pushback: 2.7,
      hitstun: 25,
      blockstun: 18,
      heavy: true,
      hitbox: { x: 0.45, y: 1.42, w: 1.0, h: 0.48 },
    }),
    crouch_punch: ataque({
      startup: 9,
      active: 4,
      recovery: 19,
      damage: 8,
      pushback: 0.3,
      hitstun: 26,
      blockstun: 12,
      // Sale desde abajo: levanta al agachado y también baja al que viene saltando.
      hitbox: { x: 0.32, y: 0.55, w: 0.72, h: 1.2 },
    }),
    crouch_kick: ataque({
      startup: 11,
      active: 5,
      recovery: 21,
      damage: 6,
      pushback: 0.6,
      hitstun: 22,
      blockstun: 11,
      level: 'low',
      knockdown: true,
      hitbox: { x: 0.42, y: 0.05, w: 0.98, h: 0.4 },
    }),
    grab: ataque({
      startup: 5,
      active: 3,
      recovery: 23,
      damage: 14,
      pushback: 0.2,
      hitstun: 0,
      blockstun: 0,
      knockdown: true,
      hitbox: { x: 0.25, y: 1.12, w: 0.64, h: 0.78 },
    }),
    special: ataque({
      // Panzazo: se tira con toda la panza, empuja lejos y tira al piso; castigable si lo bloquean.
      startup: 15,
      active: 9,
      recovery: 27,
      damage: 10,
      pushback: 1.6,
      hitstun: 28,
      blockstun: 15,
      heavy: true,
      knockdown: true,
      advance: 0.062,
      hitbox: { x: 0.25, y: 0.75, w: 0.68, h: 0.75 },
    }),
  },
  especial: {
    nombre: 'Panzazo',
    descripcion: 'Toma carrera y le mete la panza de lleno: el otro termina en el piso.',
    ranura: 'special',
    pose: 'panzazo',
    // ↓ → + puño (J o K).
    entrada: { motion: ['down', 'forward'], button: 'punch' },
  },
  xray: {
    nombre: 'Flambeado a la birra',
    descripcion:
      'Lo agarra de la remera, le vacía una lata de birra en la cabeza y, con un tincazo, le tira el cigarro prendido. Con las llamas se prende otro.',
    animaciones: ['xray_grab', 'xray_beer', 'xray_flick', 'xray_fire', 'xray_finish'],
    // Cinemática: está en `xray.ts`.
    guion: XRAY,
  },
  frases: {
    intro: ['Ya tamo ready.'],
    victoria: ['Chupame el pingo.'],
    derrota: ['Pará que prendo un pucho y vuelvo.'],
    golpe: ['¡Chupame el pingo!', '¡La cajetuda de tu hermana!'],
    especial: ['¡Panzazo!'],
  },
  // Llega en moto, sin casco: está en `entrada.ts`.
  entrada: ENTRADA,
  final: {
    texto:
      'Workill se prende un pucho, larga el humo y se le ríe en la cara al que quedó en el piso.',
    // Escena actuada: está en `final.ts`.
    guion: FINAL,
  },
  colores: {
    primario: '#17171a',
    secundario: '#1d1e23',
    piel: '#cf9f80',
    pelo: '#120f0e',
    acento: '#ff4d4d',
  },
  jugable: true,
};

export default definirFicha(ficha);
